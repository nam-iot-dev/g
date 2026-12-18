import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookMarked,
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Flame,
  FolderPlus,
  Gamepad2,
  Gauge,
  Headphones,
  Heart,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  PenLine,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  Share2,
  SkipBack,
  SkipForward,
  Sparkles,
  Subtitles,
  Trash2,
  Type,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { READING_ARTICLES, type ReadingArticle } from '../data/readingArticlesData';
import { lookupLocalVideoGlossary } from '../data/videoGlossary';
import { CURATED_VIDEOS } from '../data/videosData';
import type {
  CefrLevel,
  ContextAnalysisResult,
  DailyGoal,
  DefinedWordResult,
  IdentifiedCandidate,
  PronunciationCoachResult,
  SavedVideoNote,
  SpeechSpeed,
  SubtitleCue,
  VideoLesson,
  VideoPlaybackRate,
  VideoStepMode,
  VideoSubtitleMode,
  VocabCard,
  Wordbook,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { getWordIpa, lookupWordInstant } from '../utils/ipaLookup';
import { compareEnglishSentences, tokenizeReadingPassage } from '../utils/practiceLogic';
import { defineWordFast } from '../utils/quickDefineClient';
import { playCelebrateSfx, playCorrectSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord, stopSpeaking, type EnglishAccent } from '../utils/speech';
import { getCardMasteryTier } from '../utils/wordbookLogic';
import {
  buildListeningCloze,
  computeReadingFamiliarity,
  extractSafeYouTubeId,
  extractVideoKeyVocabulary,
  filterVideosByCriteria,
  findActiveSubtitleIndex,
  formatPlaybackTime,
  getVideoSpeakers,
  isNonStudioMusicTitle,
  isTimePastAbLoop,
  mergeSubtitleChunks,
  parsePassageToReadParagraphs,
  shouldAutoFetchNextChunk,
  type YouTubeSearchItem,
} from '../utils/videoLogic';
import { loadYouTubeIframeApi, type YTPlayerInstance } from '../utils/youtubeApi';
import { EjoyYoutubeClipBar } from './EjoyYoutubeClipBar';

const VIDEO_NOTES_STORAGE_KEY = 'lingualens_video_notes_v1';
const RECENT_VIDEOS_STORAGE_KEY = 'lingualens_recent_videos_v1';
const COMPLETED_READS_STORAGE_KEY = 'lingualens_completed_reads_v1';
const CUSTOM_READS_STORAGE_KEY = 'lingualens_custom_reads_v1';

function loadCustomReadArticles(): ReadingArticle[] {
  try {
    const raw = localStorage.getItem(CUSTOM_READS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ReadingArticle[]) : [];
  } catch {
    return [];
  }
}

function saveCustomReadArticles(articles: ReadingArticle[]): void {
  try {
    localStorage.setItem(CUSTOM_READS_STORAGE_KEY, JSON.stringify(articles));
  } catch {
    // Ignore quota errors
  }
}

function loadCompletedReadIds(): string[] {
  try {
    const raw = localStorage.getItem(COMPLETED_READS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveCompletedReadIds(ids: string[]): void {
  try {
    localStorage.setItem(COMPLETED_READS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore quota errors
  }
}

function loadVideoNotes(): SavedVideoNote[] {
  try {
    const raw = localStorage.getItem(VIDEO_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedVideoNote[]) : [];
  } catch {
    return [];
  }
}

function saveVideoNotes(notes: SavedVideoNote[]): void {
  try {
    localStorage.setItem(VIDEO_NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore quota errors
  }
}

function loadRecentVideoIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_VIDEOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveRecentVideoIds(ids: string[]): void {
  try {
    localStorage.setItem(RECENT_VIDEOS_STORAGE_KEY, JSON.stringify(ids.slice(0, 10)));
  } catch {
    // Ignore quota errors
  }
}

function formatSrtTimestamp(sec: number): string {
  const safe = Math.max(0, sec);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    0: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VideoTabProps {
  cards: VocabCard[];
  wordbooks: Wordbook[];
  customVideos: VideoLesson[];
  completedVideoIds: string[];
  currentStreak: number;
  todayCount: number;
  dailyGoal: DailyGoal;
  dueCount: number;
  defaultSpeechSpeed: SpeechSpeed;
  initialVideoId?: string | null;
  onClearInitialVideo?: () => void;
  initialSearchQuery?: string | null;
  onClearInitialSearchQuery?: () => void;
  initialYoutubeUrl?: string | null;
  onClearInitialYoutubeUrl?: () => void;
  initialReadUrl?: string | null;
  onClearInitialReadUrl?: () => void;
  onOpenExtensionStudio?: () => void;
  onAddCustomVideo: (video: VideoLesson) => void;
  onRemoveCustomVideo?: (videoId: string) => void;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onSaveBatchCards?: (candidates: IdentifiedCandidate[]) => void;
  onCompleteVideo: (videoId: string) => void;
  onRecordSkillPractice: (skill: 'dictation' | 'reading' | 'speaking') => void;
  onGoToCapture: () => void;
  onGoToReview: () => void;
  onNoVoice: () => void;
  onNotifyInfo: (text: string) => void;
}

const CHANNEL_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'Tất cả chủ đề' },
  { id: 'TED & Truyền cảm hứng', label: 'TED & YouTube' },
  { id: 'Giao tiếp hằng ngày', label: 'Giao tiếp' },
  { id: 'Đời sống', label: 'Đời sống' },
  { id: 'Ẩm thực', label: 'Ẩm thực' },
  { id: 'Công sở', label: 'Công sở' },
  { id: 'Du lịch', label: 'Du lịch' },
  { id: 'Phát âm chuẩn', label: 'Phát âm chuẩn' },
  { id: 'custom', label: 'Video của tôi' },
];

type SubFontSize = 'sm' | 'md' | 'lg';

type LiveYouTubeSearchResult = YouTubeSearchItem & {
  hasCuratedSubs?: boolean;
  isTedTalk?: boolean;
};

export function VideoTab({
  cards,
  wordbooks,
  customVideos,
  completedVideoIds,
  defaultSpeechSpeed,
  initialVideoId,
  onClearInitialVideo,
  initialSearchQuery,
  onClearInitialSearchQuery,
  initialYoutubeUrl,
  onClearInitialYoutubeUrl,
  initialReadUrl,
  onClearInitialReadUrl,
  onAddCustomVideo,
  onRemoveCustomVideo,
  onSaveVocabToDeck,
  onSaveBatchCards,
  onCompleteVideo,
  onRecordSkillPractice,
  onNoVoice,
  onNotifyInfo,
}: VideoTabProps) {
  const [liveCuesByVideoId, setLiveCuesByVideoId] = useState<Record<string, SubtitleCue[]>>({});
  const [videoChunkMetaByVideoId, setVideoChunkMetaByVideoId] = useState<
    Record<
      string,
      {
        transcribedUntilSec?: number;
        hasMoreChunks?: boolean;
        transcriptSource?: string;
      }
    >
  >({});

  const allVideos = useMemo(
    () =>
      [...customVideos, ...CURATED_VIDEOS].map((video) => {
        const overrideCues = liveCuesByVideoId[video.id];
        const chunkMeta = videoChunkMetaByVideoId[video.id];
        if ((!overrideCues || overrideCues.length === 0) && !chunkMeta) return video;
        const effectiveCues =
          overrideCues && overrideCues.length > 0 ? overrideCues : video.cues;
        const lastEnd = effectiveCues[effectiveCues.length - 1]?.endSec ?? video.durationSec;
        return {
          ...video,
          cues: effectiveCues,
          durationSec: Math.max(video.durationSec, lastEnd),
          transcribedUntilSec: chunkMeta?.transcribedUntilSec ?? video.transcribedUntilSec,
          hasMoreChunks: chunkMeta?.hasMoreChunks ?? video.hasMoreChunks,
          transcriptSource: chunkMeta?.transcriptSource ?? video.transcriptSource,
        };
      }),
    [customVideos, liveCuesByVideoId, videoChunkMetaByVideoId],
  );

  // Library filter & quick paste state
  const [hubMode, setHubMode] = useState<'cinema' | 'read' | 'reels'>('cinema');
  const [customArticles, setCustomArticles] = useState<ReadingArticle[]>(() =>
    loadCustomReadArticles(),
  );
  const allArticles = useMemo(
    () => [...customArticles, ...READING_ARTICLES],
    [customArticles],
  );
  const [showCustomReadModal, setShowCustomReadModal] = useState(false);
  const [customReadMode, setCustomReadMode] = useState<'url' | 'paste'>('url');
  const [customReadUrl, setCustomReadUrl] = useState('');
  const [readUrlError, setReadUrlError] = useState<string | null>(null);
  const [customReadTitle, setCustomReadTitle] = useState('');
  const [customReadText, setCustomReadText] = useState('');
  const [customReadAutoTranslate, setCustomReadAutoTranslate] = useState(true);
  const [customReadCreating, setCustomReadCreating] = useState(false);
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);
  const [readLevelFilter, setReadLevelFilter] = useState<'all' | CefrLevel>('all');
  const [readShowIpa, setReadShowIpa] = useState(true);
  const [readSubMode, setReadSubMode] = useState<'dual' | 'blur-vi' | 'en'>('dual');
  const [readRevealedIds, setReadRevealedIds] = useState<Record<string, boolean>>({});
  const [readPlayingParaIdx, setReadPlayingParaIdx] = useState<number | null>(null);
  const [readSpeed, setReadSpeed] = useState<0.75 | 1>(defaultSpeechSpeed === 'slow' ? 0.75 : 1);
  const [readLookupWord, setReadLookupWord] = useState<DefinedWordResult | null>(null);
  const [readLookupLoading, setReadLookupLoading] = useState(false);
  const [readLookupToken, setReadLookupToken] = useState<string | null>(null);
  const [readLookupParaVi, setReadLookupParaVi] = useState('');
  const [completedArticleIds, setCompletedArticleIds] = useState<string[]>(() =>
    loadCompletedReadIds(),
  );
  const readAutoPlayRef = useRef(false);

  useEffect(() => {
    saveCustomReadArticles(customArticles);
  }, [customArticles]);
  const [reelIndex, setReelIndex] = useState(0);
  const [reelWordFocus, setReelWordFocus] = useState<string | null>(null);
  const [shortsYtPlaying, setShortsYtPlaying] = useState(false);
  const [videoCombo, setVideoCombo] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | CefrLevel>('all');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [quickYtUrl, setQuickYtUrl] = useState('');
  const [loadingNextChunk, setLoadingNextChunk] = useState(false);
  const [ytSearchResults, setYtSearchResults] = useState<LiveYouTubeSearchResult[]>([]);
  const [ytSearchQueryLabel, setYtSearchQueryLabel] = useState('');
  const [ytSearchLoading, setYtSearchLoading] = useState(false);
  const [ytCuesUpgrading, setYtCuesUpgrading] = useState(false);
  const [showAllNotesModal, setShowAllNotesModal] = useState(false);
  const [showYoutubeSearchBox, setShowYoutubeSearchBox] = useState(false);

  // Authentic 4-screen eJOY flow: Home -> Detail Hub -> Black Player -> White Lookup Sheet
  const [videoScreen, setVideoScreen] = useState<'detail' | 'player'>('detail');
  const [detailTab, setDetailTab] = useState<'fluency' | 'analytics' | 'vocab'>('fluency');
  const [favoriteVideoIds, setFavoriteVideoIds] = useState<string[]>([]);
  const [dictSheetLangTab, setDictSheetLangTab] = useState<'en' | 'vi' | 'ai'>('vi');
  const [dictShowFull, setDictShowFull] = useState(false);

  // eJOY Cinema Player state
  const [stepMode, setStepMode] = useState<VideoStepMode>('watch');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<VideoPlaybackRate>(
    defaultSpeechSpeed === 'slow' ? 0.75 : 1,
  );
  const [loopCue, setLoopCue] = useState(false);
  const [autoPauseCue, setAutoPauseCue] = useState(false);
  const [autoPausedCueLabel, setAutoPausedCueLabel] = useState(false);
  const [loopStartSec, setLoopStartSec] = useState<number | null>(null);
  const [loopEndSec, setLoopEndSec] = useState<number | null>(null);
  const [subMode, setSubMode] = useState<VideoSubtitleMode>('dual');
  const [showSubIpa, setShowSubIpa] = useState(true);
  const [showSubSettings, setShowSubSettings] = useState(false);
  const [dictAccent, setDictAccent] = useState<EnglishAccent>('US');
  const [phraseMode, setPhraseMode] = useState(false);
  const [phraseTokens, setPhraseTokens] = useState<string[]>([]);
  const [blurViRevealed, setBlurViRevealed] = useState(false);
  const [subFontSize, setSubFontSize] = useState<SubFontSize>('md');
  const [autoScrollTranscript, setAutoScrollTranscript] = useState(true);
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const [vocabQuizActive, setVocabQuizActive] = useState(false);
  const [vocabQuizIdx, setVocabQuizIdx] = useState(0);
  const [vocabQuizChoice, setVocabQuizChoice] = useState<string | null>(null);
  const [vocabQuizScore, setVocabQuizScore] = useState(0);
  const [vocabQuizCombo, setVocabQuizCombo] = useState(0);
  const [generatingAiSubs, setGeneratingAiSubs] = useState(false);
  const [useYoutubeEmbed, setUseYoutubeEmbed] = useState(false);
  const [ytApiFallback, setYtApiFallback] = useState(false);
  const [ytEmbedErrorCode, setYtEmbedErrorCode] = useState<number | null>(null);
  const [recentVideoIds, setRecentVideoIds] = useState<string[]>(() => loadRecentVideoIds());

  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const ytClockRef = useRef<{ ytTime: number; perfMs: number; playing: boolean }>({
    ytTime: 0,
    perfMs: 0,
    playing: false,
  });
  const lastMonotonicYtRef = useRef(0);
  const pendingSeekRef = useRef<number | null>(null);
  const pendingPlayRef = useRef(false);
  const transcriptListRef = useRef<HTMLDivElement | null>(null);
  const activeCueItemRef = useRef<HTMLDivElement | null>(null);
  const manualTranscriptScrollPauseUntilRef = useRef(0);
  const lastAutoScrolledCueKeyRef = useRef('');
  const lastSpokenCueRef = useRef<string | null>(null);
  const lastAutoPausedCueIdRef = useRef<string | null>(null);
  const wasPlayingBeforeLookupRef = useRef(false);
  const autoChunksLoadedRef = useRef<Record<string, number>>({});
  const autoChunkFailuresRef = useRef<Record<string, number>>({});
  const backfilledViVideosRef = useRef<Set<string>>(new Set());

  // Saved video notes
  const [videoNotes, setVideoNotes] = useState<SavedVideoNote[]>(() => loadVideoNotes());

  useEffect(() => {
    saveVideoNotes(videoNotes);
  }, [videoNotes]);

  // Tap-to-define eJOY floating dictionary & AI sentence analysis
  const [targetWordbookId, setTargetWordbookId] = useState<string>(
    wordbooks.find((w) => w.id === 'wb-video')?.id ?? wordbooks[0]?.id ?? 'wb-video',
  );
  const [selectedTapToken, setSelectedTapToken] = useState<string | null>(null);
  const [definedWord, setDefinedWord] = useState<DefinedWordResult | null>(null);
  const [defineLoading, setDefineLoading] = useState(false);
  const [defineError, setDefineError] = useState<string | null>(null);
  const [cueContextNote, setCueContextNote] = useState<ContextAnalysisResult | null>(null);
  const [cueContextLoading, setCueContextLoading] = useState(false);
  const [cueContextError, setCueContextError] = useState<string | null>(null);
  const [wordPopoverAnchor, setWordPopoverAnchor] = useState<{
    top: number;
    bottom: number;
    left: number;
    right: number;
  } | null>(null);
  const wordPopoverRef = useRef<HTMLDivElement | null>(null);
  const lastPhraseAnchorRef = useRef<{
    top: number;
    bottom: number;
    left: number;
    right: number;
  } | null>(null);

  // Quiz step state
  const [quizCueIdx, setQuizCueIdx] = useState(0);
  const [quizSelectedOption, setQuizSelectedOption] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Shadowing step state + Live WebAudio mic meter + ELSA Coach
  const [shadowCueIdx, setShadowCueIdx] = useState(0);
  const [shadowTranscript, setShadowTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [micBars, setMicBars] = useState<number[]>(() => Array.from({ length: 12 }, () => 18));
  const [elsaCoachLoading, setElsaCoachLoading] = useState(false);
  const [elsaCoachError, setElsaCoachError] = useState<string | null>(null);
  const [elsaCoachResult, setElsaCoachResult] = useState<PronunciationCoachResult | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);

  // Roleplay step state
  const [roleSpeaker, setRoleSpeaker] = useState<string>('');
  const [roleCueIdx, setRoleCueIdx] = useState(0);
  const [roleInput, setRoleInput] = useState('');
  const [roleShowHint, setRoleShowHint] = useState(false);
  const [roleChecked, setRoleChecked] = useState(false);
  const [roleListening, setRoleListening] = useState(false);
  const [roleSpeechError, setRoleSpeechError] = useState<string | null>(null);
  const roleRecognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Write (Dictation) step state
  const [writeCueIdx, setWriteCueIdx] = useState(0);
  const [writeInput, setWriteInput] = useState('');
  const [writeChecked, setWriteChecked] = useState(false);

  // AI Speaking Coach state
  const [aiCoachLoading, setAiCoachLoading] = useState(false);
  const [aiCoachError, setAiCoachError] = useState<string | null>(null);
  const [aiCoachFeedback, setAiCoachFeedback] = useState<{
    feedbackVi: string;
    naturalAlternative: string;
  } | null>(null);

  const activeVideo = useMemo(
    () => (selectedVideoId ? allVideos.find((v) => v.id === selectedVideoId) ?? null : null),
    [allVideos, selectedVideoId],
  );

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('lingualens:cinema-player', { detail: { open: Boolean(activeVideo) } }),
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent('lingualens:cinema-player', { detail: { open: false } }),
      );
    };
  }, [activeVideo]);

  const effectiveDurationSec = useMemo(() => {
    if (!activeVideo) return 0;
    const lastCueEnd = activeVideo.cues[activeVideo.cues.length - 1]?.endSec ?? 0;
    return Math.max(activeVideo.durationSec, lastCueEnd);
  }, [activeVideo]);

  const speakers = useMemo(
    () => (activeVideo ? getVideoSpeakers(activeVideo.cues) : []),
    [activeVideo],
  );

  const activeCueIndex = useMemo(() => {
    if (!activeVideo) return -1;
    return findActiveSubtitleIndex(activeVideo.cues, currentTime);
  }, [activeVideo, currentTime]);

  const activeCue =
    activeVideo && activeCueIndex >= 0 ? activeVideo.cues[activeCueIndex] : null;

  const keyVocabulary = useMemo(() => {
    if (!activeVideo) return [];
    return extractVideoKeyVocabulary(activeVideo.cues, lookupLocalVideoGlossary, 14);
  }, [activeVideo]);

  const vocabQuizQuestion = useMemo(() => {
    if (keyVocabulary.length < 2) return null;
    const target = keyVocabulary[vocabQuizIdx % keyVocabulary.length];
    const targetHit = lookupLocalVideoGlossary(target.word);
    const correctVi = targetHit?.meaningVi || target.meaningVi;
    const fallbackDistractors = [
      'tăng tốc tiến độ',
      'kiểm tra lại chi tiết',
      'thay đổi góc nhìn',
      'giữ bình tĩnh',
    ];
    const pool = Array.from(
      new Set(
        [
          ...keyVocabulary
            .filter((item) => item.word !== target.word)
            .map((item) => lookupLocalVideoGlossary(item.word)?.meaningVi || item.meaningVi),
          ...fallbackDistractors,
        ].filter((meaning) => meaning && meaning !== correctVi),
      ),
    ).slice(0, 3);
    const rawOptions = [correctVi, ...pool];
    const rotateBy = vocabQuizIdx % rawOptions.length;
    const options = rawOptions.map((_, i) => rawOptions[(i + rotateBy) % rawOptions.length]);
    return {
      target,
      phonetic: targetHit?.phonetic || getWordIpa(target.word),
      correctVi,
      options,
    };
  }, [keyVocabulary, vocabQuizIdx]);

  const savedWordSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of cards) {
      if (c.lang === 'en') {
        set.add(c.word.trim().toLowerCase());
      }
    }
    return set;
  }, [cards]);

  const masteredWordSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of cards) {
      if (c.lang === 'en' && getCardMasteryTier(c) === 'mastered') {
        set.add(c.word.trim().toLowerCase());
      }
    }
    return set;
  }, [cards]);

  const notesForVideo = useMemo(() => {
    if (!activeVideo) return [];
    return videoNotes.filter((n) => n.videoId === activeVideo.id);
  }, [activeVideo, videoNotes]);

  const filteredTranscriptCues = useMemo(() => {
    if (!activeVideo) return [];
    const q = transcriptQuery.trim().toLowerCase();
    return activeVideo.cues
      .map((cue, index) => ({ cue, index }))
      .filter(({ cue }) => {
        if (!q) return true;
        return (
          cue.en.toLowerCase().includes(q) ||
          cue.vi.toLowerCase().includes(q) ||
          (cue.speaker?.toLowerCase().includes(q) ?? false)
        );
      });
  }, [activeVideo, transcriptQuery]);

  // Refs synced for YouTube high-precision polling timer
  const loopCueRef = useRef(loopCue);
  loopCueRef.current = loopCue;
  const autoPauseCueRef = useRef(autoPauseCue);
  autoPauseCueRef.current = autoPauseCue;
  const abLoopRef = useRef({ start: loopStartSec, end: loopEndSec });
  abLoopRef.current = { start: loopStartSec, end: loopEndSec };
  const activeVideoRef = useRef(activeVideo);
  activeVideoRef.current = activeVideo;
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;

  // Reset blur peek when moving to a new subtitle cue
  useEffect(() => {
    setBlurViRevealed(false);
  }, [activeCue?.id]);

  // Smoothly backfill ALL missing Vietnamese cue translations in 60-line batches so Vi never vanishes mid-song
  useEffect(() => {
    if (!activeVideo || activeVideo.cues.length === 0) return;
    const isGuide =
      activeVideo.cues.length === 1 && activeVideo.cues[0]?.id === 'live-guide-1';
    if (isGuide) return;
    if (backfilledViVideosRef.current.has(activeVideo.id)) return;
    const missingIndexes = activeVideo.cues
      .map((c, idx) => (!c.vi || !c.vi.trim() ? idx : -1))
      .filter((idx) => idx >= 0)
      .slice(0, 300);
    if (missingIndexes.length === 0) return;

    backfilledViVideosRef.current.add(activeVideo.id);
    const vidId = activeVideo.id;
    const snapshotCues = activeVideo.cues;
    let cancelled = false;

    const translateAllBatches = async () => {
      for (let start = 0; start < missingIndexes.length; start += 60) {
        if (cancelled) return;
        const targetSlice = missingIndexes.slice(start, start + 60);
        try {
          const res = await fetch('/api/translate-cues', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lines: targetSlice.map((idx) => snapshotCues[idx].en),
            }),
          });
          if (!res.ok || cancelled) continue;
          const data = (await res.json()) as { translations?: string[] } | null;
          if (!Array.isArray(data?.translations) || cancelled) continue;
          setLiveCuesByVideoId((prev) => {
            const base = prev[vidId] ?? snapshotCues;
            let changed = false;
            const next = base.map((c, idx) => {
              const pos = targetSlice.indexOf(idx);
              const tr = pos >= 0 ? String(data.translations?.[pos] || '').trim() : '';
              if (tr && !c.vi) {
                changed = true;
                return { ...c, vi: tr };
              }
              return c;
            });
            return changed ? { ...prev, [vidId]: next } : prev;
          });
        } catch {
          // Continue remaining batches safely
        }
      }
    };

    void translateAllBatches();
    return () => {
      cancelled = true;
    };
  }, [activeVideo]);

  // Real YouTube IFrame Player API integration + real-time 180ms subtitle/loop/auto-pause polling
  useEffect(() => {
    const ytId = activeVideo?.youtubeId;
    if (videoScreen !== 'player' || stepMode !== 'watch' || !ytId || !useYoutubeEmbed) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore destroy errors
        }
        ytPlayerRef.current = null;
      }
      if (ytMountRef.current) {
        ytMountRef.current.innerHTML = '';
      }
      return;
    }

    let cancelled = false;
    let pollTimer: number | null = null;
    ytReadyRef.current = false;
    setYtApiFallback(false);
    setYtEmbedErrorCode(null);

    void loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !ytMountRef.current) return;
      if (!YT?.Player) {
        setYtApiFallback(true);
        return;
      }

      ytMountRef.current.innerHTML = '';
      const slot = document.createElement('div');
      slot.className = 'w-full h-full';
      ytMountRef.current.appendChild(slot);

      try {
        const player = new YT.Player(slot, {
          videoId: ytId,
          width: '100%',
          height: '100%',
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            cc_load_policy: 0,
            cc_lang_pref: 'en',
            origin: typeof window !== 'undefined' ? window.location.origin : '',
            start: 0,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              ytReadyRef.current = true;
              try {
                ev.target.setPlaybackRate(playbackRate);
                if (pendingSeekRef.current !== null) {
                  const targetSec = pendingSeekRef.current;
                  pendingSeekRef.current = null;
                  ev.target.seekTo(targetSec, true);
                  lastMonotonicYtRef.current = targetSec;
                  ytClockRef.current = { ytTime: targetSec, perfMs: performance.now(), playing: false };
                  setCurrentTime(targetSec);
                }
                if (pendingPlayRef.current) {
                  pendingPlayRef.current = false;
                  ev.target.playVideo();
                  setIsPlaying(true);
                }
              } catch {
                // Ignore unsupported ready ops
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              const nowPerf = performance.now();
              if (ev.data === YT.PlayerState.PLAYING) {
                let ytNow = 0;
                try {
                  const t = ev.target.getCurrentTime?.();
                  if (typeof t === 'number' && !Number.isNaN(t)) ytNow = t;
                } catch {
                  ytNow = ytClockRef.current.ytTime;
                }
                if (Math.abs(ytNow - lastMonotonicYtRef.current) > 0.6) {
                  lastMonotonicYtRef.current = ytNow;
                }
                const smoothStart = ytNow;
                lastMonotonicYtRef.current = smoothStart;
                ytClockRef.current = { ytTime: smoothStart, perfMs: nowPerf, playing: true };
                setIsPlaying(true);
                setAutoPausedCueLabel(false);
              } else if (
                ev.data === YT.PlayerState.PAUSED ||
                ev.data === YT.PlayerState.ENDED
              ) {
                ytClockRef.current = { ...ytClockRef.current, perfMs: nowPerf, playing: false };
                setIsPlaying(false);
              }
            },
            onError: (ev) => {
              if (!cancelled) {
                ytReadyRef.current = false;
                const code = typeof ev?.data === 'number' ? ev.data : -1;
                setYtEmbedErrorCode(code);
                if (code !== 101 && code !== 150) {
                  setYtApiFallback(true);
                }
              }
            },
          },
        });
        ytPlayerRef.current = player;

        pollTimer = window.setInterval(() => {
          if (cancelled || !ytPlayerRef.current || !ytReadyRef.current) return;
          try {
            const rawYt = ytPlayerRef.current.getCurrentTime();
            const state = ytPlayerRef.current.getPlayerState();
            const vid = activeVideoRef.current;
            if (typeof rawYt === 'number' && !Number.isNaN(rawYt)) {
              const nowPerf = performance.now();
              const isYtPlaying = state === 1;
              const anchor = ytClockRef.current;

              // Follow YouTube playback accurately without clamping backward seeks or buffering resets
              let t = rawYt;
              if (
                !isYtPlaying ||
                !anchor.playing ||
                rawYt < lastMonotonicYtRef.current - 0.3 ||
                Math.abs(rawYt - lastMonotonicYtRef.current) > 1.2
              ) {
                ytClockRef.current = { ytTime: rawYt, perfMs: nowPerf, playing: isYtPlaying };
                lastMonotonicYtRef.current = rawYt;
                t = rawYt;
              } else {
                const elapsedSec = ((nowPerf - anchor.perfMs) / 1000) * playbackRateRef.current;
                const projected = anchor.ytTime + Math.max(0, elapsedSec);
                if (Math.abs(rawYt - anchor.ytTime) > 0.08) {
                  ytClockRef.current = { ytTime: rawYt, perfMs: nowPerf, playing: true };
                  t = rawYt;
                } else {
                  t = Math.max(lastMonotonicYtRef.current, Math.min(rawYt + 0.25, projected));
                }
                lastMonotonicYtRef.current = t;
              }

              const { start, end } = abLoopRef.current;
              if (isTimePastAbLoop(t, start, end) && start !== null) {
                ytPlayerRef.current.seekTo(start, true);
                lastMonotonicYtRef.current = start;
                ytClockRef.current = { ytTime: start, perfMs: nowPerf, playing: isYtPlaying };
                setCurrentTime(start);
                return;
              }

              if (vid) {
                const idx = findActiveSubtitleIndex(vid.cues, t);
                const cue = idx >= 0 ? vid.cues[idx] : undefined;
                if (cue && t >= cue.startSec - 0.1) {
                  if (loopCueRef.current && t >= Math.max(cue.startSec, cue.endSec - 0.05)) {
                    const targetSec = Math.max(0, cue.startSec);
                    ytPlayerRef.current.seekTo(targetSec, true);
                    lastMonotonicYtRef.current = targetSec;
                    ytClockRef.current = { ytTime: targetSec, perfMs: nowPerf, playing: isYtPlaying };
                    setCurrentTime(targetSec);
                    return;
                  }
                  if (
                    autoPauseCueRef.current &&
                    t >= Math.max(cue.startSec, cue.endSec - 0.06) &&
                    lastAutoPausedCueIdRef.current !== cue.id &&
                    isYtPlaying
                  ) {
                    lastAutoPausedCueIdRef.current = cue.id;
                    ytPlayerRef.current.pauseVideo();
                    lastMonotonicYtRef.current = t;
                    ytClockRef.current = { ytTime: t, perfMs: nowPerf, playing: false };
                    setIsPlaying(false);
                    setAutoPausedCueLabel(true);
                  }
                }
              }
              setCurrentTime((prev) => (Math.abs(prev - t) >= 0.03 ? t : prev));
            }
          } catch {
            // Ignore transient poll errors before ready
          }
        }, 45);
      } catch {
        setYtApiFallback(true);
      }
    });

    return () => {
      cancelled = true;
      ytReadyRef.current = false;
      ytClockRef.current = { ytTime: 0, perfMs: 0, playing: false };
      lastMonotonicYtRef.current = 0;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore destroy error
        }
        ytPlayerRef.current = null;
      }
      if (ytMountRef.current) {
        ytMountRef.current.innerHTML = '';
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVideo?.id, activeVideo?.youtubeId, videoScreen, stepMode, useYoutubeEmbed]);

  useEffect(() => {
    if (useYoutubeEmbed && ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // Ignore rate sync error
      }
    }
  }, [playbackRate, useYoutubeEmbed]);

  // Auto-scroll active subtitle strictly inside Black Transcript container ONLY on actual cue change
  useEffect(() => {
    if (videoScreen !== 'player' || !autoScrollTranscript || activeCueIndex < 0 || !activeVideo) {
      return;
    }
    const cueKey = `${activeVideo.id}:${activeCueIndex}`;
    if (lastAutoScrolledCueKeyRef.current === cueKey) return;
    if (Date.now() <= manualTranscriptScrollPauseUntilRef.current) return;

    const container = transcriptListRef.current;
    const child = activeCueItemRef.current;
    if (!container || !child || container.scrollHeight <= container.clientHeight) return;

    lastAutoScrolledCueKeyRef.current = cueKey;
    const cRect = container.getBoundingClientRect();
    const elRect = child.getBoundingClientRect();
    const relativeTop = elRect.top - cRect.top + container.scrollTop;
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    const desiredTop = Math.max(0, Math.min(maxScroll, relativeTop - 10));
    const delta = Math.abs(desiredTop - container.scrollTop);
    if (delta > 12) {
      container.scrollTo({
        top: desiredTop,
        behavior: delta > 420 ? 'auto' : 'smooth',
      });
    }
  }, [activeCueIndex, activeVideo, autoScrollTranscript, videoScreen]);

  // Simulated synchronized video timeline + TTS speech when playing non-YouTube or fallback audio mode
  useEffect(() => {
    if (!isPlaying || !activeVideo || useYoutubeEmbed) return;

    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.25 * playbackRate;
        if (isTimePastAbLoop(next, loopStartSec, loopEndSec) && loopStartSec !== null) {
          lastSpokenCueRef.current = null;
          return loopStartSec;
        }
        const cue = activeVideo.cues[findActiveSubtitleIndex(activeVideo.cues, prev)];
        if (loopCue && cue && next >= cue.endSec) {
          lastSpokenCueRef.current = null;
          return cue.startSec;
        }
        if (
          autoPauseCue &&
          cue &&
          next >= cue.endSec &&
          lastAutoPausedCueIdRef.current !== cue.id
        ) {
          lastAutoPausedCueIdRef.current = cue.id;
          setIsPlaying(false);
          setAutoPausedCueLabel(true);
          stopSpeaking();
          return cue.endSec;
        }
        if (next >= effectiveDurationSec) {
          setIsPlaying(false);
          stopSpeaking();
          return 0;
        }
        return next;
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [
    activeVideo,
    autoPauseCue,
    effectiveDurationSec,
    isPlaying,
    loopCue,
    loopEndSec,
    loopStartSec,
    playbackRate,
    useYoutubeEmbed,
  ]);

  // Speak active cue line automatically when entering a new cue in TTS mode
  useEffect(() => {
    if (!isPlaying || !activeCue || useYoutubeEmbed) return;
    if (lastSpokenCueRef.current === `${activeVideo?.id}-${activeCue.id}`) return;
    lastSpokenCueRef.current = `${activeVideo?.id}-${activeCue.id}`;
    speakEnglishWord(activeCue.en, playbackRate, { onError: () => undefined });
  }, [activeCue, activeVideo?.id, isPlaying, playbackRate, useYoutubeEmbed]);

  const stopMicMeter = useCallback(() => {
    if (micRafRef.current !== null) {
      window.cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (micAudioCtxRef.current) {
      void micAudioCtxRef.current.close().catch(() => undefined);
      micAudioCtxRef.current = null;
    }
    setMicBars(Array.from({ length: 12 }, () => 18));
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopMicMeter();
      recognitionRef.current?.stop();
      roleRecognitionRef.current?.stop();
    };
  }, [selectedVideoId, stopMicMeter]);

  const jumpToCue = useCallback(
    (cueIndex: number, shouldPlay = true) => {
      if (!activeVideo) return;
      const clamped = Math.max(0, Math.min(activeVideo.cues.length - 1, cueIndex));
      const cue = activeVideo.cues[clamped];
      if (!cue) return;
      lastSpokenCueRef.current = null;
      lastAutoPausedCueIdRef.current = null;
      setAutoPausedCueLabel(false);
      lastMonotonicYtRef.current = cue.startSec;
      ytClockRef.current = {
        ytTime: cue.startSec,
        perfMs: performance.now(),
        playing: Boolean(shouldPlay),
      };
      setCurrentTime(cue.startSec);
      if (useYoutubeEmbed && !ytApiFallback) {
        stopSpeaking();
        if (ytPlayerRef.current && ytReadyRef.current) {
          try {
            ytPlayerRef.current.seekTo?.(cue.startSec, true);
            if (shouldPlay) {
              ytPlayerRef.current.playVideo?.();
              setIsPlaying(true);
            }
          } catch {
            pendingSeekRef.current = cue.startSec;
            pendingPlayRef.current = shouldPlay;
          }
        } else {
          pendingSeekRef.current = cue.startSec;
          pendingPlayRef.current = shouldPlay;
        }
      } else if (shouldPlay) {
        speakEnglishWord(cue.en, playbackRate, { onError: onNoVoice });
      }
    },
    [activeVideo, onNoVoice, playbackRate, useYoutubeEmbed, ytApiFallback],
  );

  const toggleMainPlayback = useCallback(() => {
    if (!activeVideo) return;
    setAutoPausedCueLabel(false);
    if (useYoutubeEmbed && !ytApiFallback) {
      stopSpeaking();
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          if (isPlaying) {
            ytPlayerRef.current.pauseVideo?.();
            setIsPlaying(false);
          } else {
            ytPlayerRef.current.playVideo?.();
            setIsPlaying(true);
          }
          return;
        } catch {
          // Fall through cleanly without disabling YouTube embed
        }
      }
      pendingPlayRef.current = !isPlaying;
      setIsPlaying((p) => !p);
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      stopSpeaking();
    } else {
      lastSpokenCueRef.current = null;
      setIsPlaying(true);
    }
  }, [activeVideo, isPlaying, useYoutubeEmbed, ytApiFallback]);

  // eJOY Keyboard Shortcuts when in watch mode
  useEffect(() => {
    if (!activeVideo || stepMode !== 'watch') return;

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && (definedWord || defineLoading || defineError)) {
        ev.preventDefault();
        closeWordInspectorAndResume();
        return;
      }
      const target = ev.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      if (ev.code === 'Space') {
        ev.preventDefault();
        toggleMainPlayback();
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        jumpToCue(Math.max(0, activeCueIndex - 1), isPlaying);
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        jumpToCue(Math.min(activeVideo.cues.length - 1, activeCueIndex + 1), isPlaying);
      } else if (ev.key === 'r' || ev.key === 'R') {
        ev.preventDefault();
        setLoopCue((v) => !v);
      } else if (ev.key === 'p' || ev.key === 'P') {
        ev.preventDefault();
        setAutoPauseCue((v) => !v);
      } else if (ev.key === 'b' || ev.key === 'B') {
        ev.preventDefault();
        setSubMode((m) => (m === 'blur-vi' ? 'dual' : 'blur-vi'));
      } else if (ev.key === 's' || ev.key === 'S') {
        ev.preventDefault();
        setSubMode((m) =>
          m === 'dual' ? 'blur-vi' : m === 'blur-vi' ? 'en' : m === 'en' ? 'off' : 'dual',
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeCueIndex,
    activeVideo,
    defineError,
    defineLoading,
    definedWord,
    isPlaying,
    jumpToCue,
    stepMode,
    toggleMainPlayback,
  ]);

  // Dismiss floating word popover when clicking outside (except on another subtitle word)
  useEffect(() => {
    if (!definedWord && !defineLoading && !defineError) return;
    const handlePointerDown = (ev: PointerEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      if (wordPopoverRef.current?.contains(target)) return;
      if (target.closest('[data-word-tap="true"]')) return;
      closeWordInspectorAndResume();
    };
    window.addEventListener('pointerdown', handlePointerDown);
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  });

  const openVideo = (
    video: VideoLesson,
    options?: {
      skipAutoUpgrade?: boolean;
      initialScreen?: 'detail' | 'player';
      autoPlay?: boolean;
    },
  ) => {
    stopSpeaking();
    pendingSeekRef.current = null;
    pendingPlayRef.current = Boolean(options?.autoPlay);
    setSelectedVideoId(video.id);
    setVideoScreen(options?.initialScreen ?? 'detail');
    setDetailTab('fluency');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setRecentVideoIds((prev) => {
      const next = [video.id, ...prev.filter((id) => id !== video.id)].slice(0, 10);
      saveRecentVideoIds(next);
      return next;
    });
    setStepMode('watch');
    setIsPlaying(false);
    lastMonotonicYtRef.current = 0;
    ytClockRef.current = { ytTime: 0, perfMs: performance.now(), playing: false };
    setCurrentTime(0);
    lastSpokenCueRef.current = null;
    lastAutoPausedCueIdRef.current = null;
    wasPlayingBeforeLookupRef.current = false;
    setAutoPausedCueLabel(false);
    setLoopStartSec(null);
    setLoopEndSec(null);
    setTranscriptQuery('');
    setAutoScrollTranscript(true);
    setShowSubSettings(false);
    setDictSheetLangTab('vi');
    setDictShowFull(false);
    setVocabQuizActive(false);
    setVocabQuizIdx(0);
    setVocabQuizChoice(null);
    setVocabQuizScore(0);
    setVocabQuizCombo(0);
    setUseYoutubeEmbed(Boolean(video.youtubeId));
    setYtApiFallback(false);
    setYtEmbedErrorCode(null);
    setDefinedWord(null);
    setSelectedTapToken(null);
    setDefineError(null);
    setWordPopoverAnchor(null);
    setCueContextNote(null);
    setCueContextError(null);
    setQuizCueIdx(0);
    setQuizSelectedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
    setShadowCueIdx(0);
    setShadowTranscript('');
    const vidSpeakers = getVideoSpeakers(video.cues);
    setRoleSpeaker(vidSpeakers[1] ?? vidSpeakers[0] ?? 'Bạn');
    setRoleCueIdx(0);
    setRoleInput('');
    setRoleShowHint(false);
    setRoleChecked(false);
    setRoleSpeechError(null);
    setWriteCueIdx(0);
    setWriteInput('');
    setWriteChecked(false);
    setAiCoachFeedback(null);
    setAiCoachError(null);
    setElsaCoachResult(null);
    setElsaCoachError(null);
    setGeneratingAiSubs(false);
    setYtCuesUpgrading(false);

    // Upgrade only unverified short imports; curated/AI audio transcripts already stream remaining chunks in background
    const isLiveGuideOnly =
      video.cues.length === 1 && video.cues[0]?.id === 'live-guide-1';
    const hasVerifiedAiTranscript = video.transcriptSource === 'ai-audio-transcript';
    const hasStaleLiveLyrics =
      video.transcriptSource === 'synced-lyrics' &&
      isNonStudioMusicTitle(video.titleEn || video.titleVi);
    if (
      !options?.skipAutoUpgrade &&
      video.youtubeId &&
      !isLiveGuideOnly &&
      !hasVerifiedAiTranscript &&
      (video.cues.length < 12 || hasStaleLiveLyrics) &&
      !liveCuesByVideoId[video.id]
    ) {
      setYtCuesUpgrading(true);
      void fetch('/api/youtube-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urlOrId: video.youtubeId,
          title: video.titleEn || video.titleVi,
          durationSec: video.durationSec > 15 ? video.durationSec : undefined,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (
            Array.isArray(data?.cues) &&
            data.cues.length > 0 &&
            (data.cues.length > video.cues.length ||
              (hasStaleLiveLyrics && data?.source && data.source !== 'synced-lyrics'))
          ) {
            const fullCues: SubtitleCue[] = (
              data.cues as Array<{
                id?: string;
                startSec: number;
                endSec: number;
                speaker?: string;
                en: string;
                vi?: string;
                highlightNote?: string;
              }>
            ).map((c, i) => ({
              id: c.id || `yt-full-${i + 1}`,
              startSec: Number(c.startSec) || i * 5,
              endSec: Math.max(
                (Number(c.startSec) || i * 5) + 0.35,
                Number(c.endSec) || (i + 1) * 5,
              ),
              speaker: c.speaker,
              en: c.en,
              vi: c.vi || '',
              highlightNote: c.highlightNote,
            }));
            const serverDur =
              typeof data?.durationSec === 'number' && data.durationSec > 0
                ? data.durationSec
                : undefined;
            const transcribedUntilSec =
              typeof data?.transcribedUntilSec === 'number'
                ? data.transcribedUntilSec
                : undefined;
            const hasMoreChunks = Boolean(data?.hasMoreChunks);
            const transcriptSource =
              typeof data?.source === 'string' ? data.source : undefined;

            setLiveCuesByVideoId((prev) => ({
              ...prev,
              [video.id]: fullCues,
            }));
            setVideoChunkMetaByVideoId((prev) => ({
              ...prev,
              [video.id]: {
                transcribedUntilSec,
                hasMoreChunks,
                transcriptSource,
              },
            }));
            if (video.isCustom) {
              const lastCueEnd = fullCues[fullCues.length - 1]?.endSec ?? video.durationSec;
              onAddCustomVideo({
                ...video,
                cues: fullCues,
                durationSec: Math.max(video.durationSec, serverDur ?? 0, lastCueEnd),
                transcribedUntilSec,
                hasMoreChunks,
                transcriptSource,
              });
            }
          }
        })
        .catch(() => undefined)
        .finally(() => {
          setYtCuesUpgrading(false);
        });
    }
  };

  useEffect(() => {
    if (initialVideoId) {
      if (initialVideoId === '__reels__') {
        stopSpeaking();
        setSelectedVideoId(null);
        setHubMode('reels');
      } else {
        const target = allVideos.find((v) => v.id === initialVideoId);
        if (target) {
          setHubMode('cinema');
          openVideo(target);
        }
      }
      onClearInitialVideo?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialVideoId]);

  useEffect(() => {
    if (initialYoutubeUrl) {
      setHubMode('cinema');
      setQuickYtUrl(initialYoutubeUrl);
      void openYoutubeByUrlOrId(initialYoutubeUrl, undefined, {
        initialScreen: 'player',
        autoPlay: true,
      });
      onClearInitialYoutubeUrl?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialYoutubeUrl]);

  useEffect(() => {
    if (initialSearchQuery) {
      stopSpeaking();
      setSelectedVideoId(null);
      setHubMode('cinema');
      setChannelFilter('all');
      setSearchQuery(initialSearchQuery);
      onClearInitialSearchQuery?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSearchQuery]);

  const importArticleFromWebUrl = useCallback(
    async (targetUrl: string) => {
      const clean = targetUrl.trim();
      if (!clean) {
        setReadUrlError('Vui lòng dán đường dẫn bài báo tiếng Anh (https://...).');
        return;
      }
      setReadUrlError(null);
      setCustomReadCreating(true);
      setHubMode('read');
      try {
        const res = await fetch('/api/read-import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: clean }),
        });
        const data = (await res.json().catch(() => null)) as {
          titleEn?: string;
          titleVi?: string;
          level?: CefrLevel;
          categoryVi?: string;
          summaryVi?: string;
          keyWords?: string[];
          paragraphs?: { en: string; vi: string }[];
          message?: string;
        } | null;

        if (!res.ok || !data || !Array.isArray(data.paragraphs) || data.paragraphs.length === 0) {
          const errMsg =
            data?.message ||
            'Không trích xuất được bài báo từ URL này. Bạn có thể chuyển sang tab "Dán đoạn văn" để học ngay.';
          setReadUrlError(errMsg);
          setShowCustomReadModal(true);
          return;
        }

        const created: ReadingArticle = {
          id: `read-custom-${Date.now()}`,
          titleVi: data.titleVi || data.titleEn || 'Bài đọc từ Web',
          titleEn: data.titleEn || 'Web English Article',
          categoryVi: data.categoryVi || 'Bài báo Web',
          level: data.level === 'A2' || data.level === 'B1' || data.level === 'B2' ? data.level : 'B1',
          readMinutes: Math.max(1, Math.ceil(data.paragraphs.length / 2)),
          coverImageUrl: '/src/assets/images/unit_morning_scene_1796003443692.jpg',
          summaryVi:
            data.summaryVi ||
            `${data.paragraphs.length} đoạn trích từ web · Chạm bất kỳ từ nào để tra IPA & lưu thẻ.`,
          keyWords:
            Array.isArray(data.keyWords) && data.keyWords.length > 0
              ? data.keyWords.slice(0, 5)
              : ['reading', 'article', 'vocabulary'],
          paragraphs: data.paragraphs.map((p, idx) => ({
            id: `p-${idx + 1}`,
            en: String(p.en || ''),
            vi: String(p.vi || ''),
          })),
        };
        setCustomArticles((prev) => [created, ...prev]);
        setCustomReadUrl('');
        setShowCustomReadModal(false);
        setActiveArticleId(created.id);
        onNotifyInfo(`Đã nhập bài báo "${created.titleVi}" (${created.paragraphs.length} đoạn)!`);
      } catch {
        setReadUrlError('Lỗi kết nối máy chủ khi nhập bài viết.');
        setShowCustomReadModal(true);
      } finally {
        setCustomReadCreating(false);
      }
    },
    [onNotifyInfo],
  );

  useEffect(() => {
    if (initialReadUrl) {
      setCustomReadMode('url');
      setCustomReadUrl(initialReadUrl);
      void importArticleFromWebUrl(initialReadUrl);
      onClearInitialReadUrl?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialReadUrl]);

  const handleClosePlayer = () => {
    stopSpeaking();
    stopMicMeter();
    recognitionRef.current?.stop();
    roleRecognitionRef.current?.stop();
    setIsPlaying(false);
    setIsListening(false);
    setRoleListening(false);
    setWordPopoverAnchor(null);
    setSelectedVideoId(null);
  };

  const lookupTermOrPhrase = async (
    rawTerm: string,
    contextSentence: string,
    anchorRect?: { top: number; bottom: number; left: number; right: number } | null,
  ) => {
    const cleanWord = rawTerm.replace(/^[^A-Za-z]+|[^A-Za-z'\s-]+$/g, '').trim();
    if (!cleanWord) return;
    playTapSfx();
    if (anchorRect) {
      setWordPopoverAnchor({
        top: anchorRect.top,
        bottom: anchorRect.bottom,
        left: anchorRect.left,
        right: anchorRect.right,
      });
    }
    setSelectedTapToken(cleanWord);
    setDictSheetLangTab('vi');
    setDictShowFull(false);
    setDefineError(null);
    setCueContextNote(null);
    setCueContextError(null);

    // Authentic eJOY flow: auto-pause video when tapping any subtitle word & remember playing state
    let ytPlayingNow = false;
    try {
      ytPlayingNow = Boolean(useYoutubeEmbed && ytPlayerRef.current?.getPlayerState?.() === 1);
    } catch {
      ytPlayingNow = false;
    }
    if (isPlaying || ytPlayingNow) {
      wasPlayingBeforeLookupRef.current = true;
    }
    setIsPlaying(false);
    try {
      ytPlayerRef.current?.pauseVideo?.();
    } catch {
      // Ignore YT pause errors before ready
    }
    stopSpeaking();

    setDefineLoading(true);
    const resolved = await defineWordFast({
      word: cleanWord,
      contextSentence,
      fallbackExampleVi: activeCue?.vi || '',
      fallbackMeaningVi: activeCue?.vi ? `Theo ngữ cảnh câu: "${activeCue.vi}"` : '',
      onOptimistic: (opt) => {
        setDefinedWord(opt);
        speakEnglishWord(opt.word, playbackRate, { onError: () => undefined }, dictAccent);
      },
    });
    setDefinedWord(resolved);
    setDefineLoading(false);
    speakEnglishWord(resolved.word, playbackRate, { onError: () => undefined }, dictAccent);
  };

  const handleTapWord = async (
    word: string,
    contextSentence: string,
    ev?: React.MouseEvent<HTMLElement>,
  ) => {
    const cleanWord = word.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
    if (!cleanWord) return;
    const rect = ev?.currentTarget?.getBoundingClientRect();
    const anchor = rect
      ? { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }
      : undefined;
    if (ev?.altKey || ev?.shiftKey) {
      playTapSfx();
      if (anchor) lastPhraseAnchorRef.current = anchor;
      setPhraseMode(true);
      const baseTokens =
        phraseTokens.length > 0
          ? phraseTokens
          : selectedTapToken && selectedTapToken.toLowerCase() !== cleanWord.toLowerCase()
            ? [selectedTapToken]
            : [];
      const nextTokens = baseTokens.length >= 5 ? [cleanWord] : [...baseTokens, cleanWord];
      setPhraseTokens(nextTokens);
      if (nextTokens.length >= 2) {
        await lookupTermOrPhrase(nextTokens.join(' '), contextSentence, anchor);
      }
      return;
    }
    if (phraseMode) {
      playTapSfx();
      if (anchor) lastPhraseAnchorRef.current = anchor;
      setPhraseTokens((prev) => {
        if (prev.length >= 5) return [cleanWord];
        return [...prev, cleanWord];
      });
      return;
    }
    await lookupTermOrPhrase(cleanWord, contextSentence, anchor);
  };

  const closeWordInspectorAndResume = () => {
    setDefinedWord(null);
    setDefineError(null);
    setSelectedTapToken(null);
    setWordPopoverAnchor(null);
    if (wasPlayingBeforeLookupRef.current) {
      wasPlayingBeforeLookupRef.current = false;
      setAutoPausedCueLabel(false);
      if (useYoutubeEmbed && ytPlayerRef.current && !ytApiFallback) {
        try {
          ytPlayerRef.current.playVideo();
          setIsPlaying(true);
        } catch {
          // Ignore YT resume errors
        }
      } else {
        lastSpokenCueRef.current = null;
        setIsPlaying(true);
      }
    }
  };

  const handleExplainCueContext = async (sentence: string) => {
    setCueContextLoading(true);
    setCueContextError(null);
    try {
      const res = await fetch('/api/explain-context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sentence }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCueContextError(data?.message || 'Không phân tích được câu này.');
        setCueContextLoading(false);
        return;
      }
      setCueContextNote(data as ContextAnalysisResult);
      setCueContextLoading(false);
    } catch {
      setCueContextError('Lỗi kết nối khi phân tích ngữ cảnh.');
      setCueContextLoading(false);
    }
  };

  const handleAskSpeakingCoach = async (targetSentence: string, learnerInput: string) => {
    const clean = learnerInput.trim();
    if (!clean) return;
    setAiCoachLoading(true);
    setAiCoachError(null);
    setAiCoachFeedback(null);
    try {
      const res = await fetch('/api/coach-speaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSentence, learnerInput: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiCoachError(data?.message || 'Không kết nối được gia sư AI lúc này.');
      } else {
        setAiCoachFeedback({
          feedbackVi: data.feedbackVi || '',
          naturalAlternative: data.naturalAlternative || '',
        });
        onRecordSkillPractice('speaking');
      }
    } catch {
      setAiCoachError('Lỗi kết nối mạng khi hỏi gia sư AI.');
    } finally {
      setAiCoachLoading(false);
    }
  };

  const handleAskElsaCoach = async (targetSentence: string, spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean) return;
    setElsaCoachLoading(true);
    setElsaCoachError(null);
    setElsaCoachResult(null);
    try {
      const res = await fetch('/api/pronunciation-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSentence, spokenText: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setElsaCoachError(data?.message || 'Không phân tích được phát âm lúc này.');
      } else {
        setElsaCoachResult(data as PronunciationCoachResult);
        playCorrectSfx();
        onRecordSkillPractice('speaking');
      }
    } catch {
      setElsaCoachError('Lỗi kết nối mạng khi chấm phát âm AI.');
    } finally {
      setElsaCoachLoading(false);
    }
  };

  const openYoutubeByUrlOrId = async (
    urlOrId: string,
    hintedMeta?: {
      title?: string;
      author?: string;
      thumbnailUrl?: string;
      durationSec?: number;
    },
    launchOptions?: {
      initialScreen?: 'detail' | 'player';
      autoPlay?: boolean;
    },
  ) => {
    const ytId = extractSafeYouTubeId(urlOrId);
    if (!ytId) {
      onNotifyInfo('Liên kết YouTube chưa hợp lệ.');
      return;
    }

    const existing = allVideos.find(
      (v) =>
        v.youtubeId === ytId &&
        v.cues[0]?.id !== 'live-guide-1' &&
        v.cues.length >= 2 &&
        !(
          v.transcriptSource === 'synced-lyrics' &&
          isNonStudioMusicTitle(v.titleEn || v.titleVi)
        ),
    );
    if (existing) {
      setQuickYtUrl('');
      setYtSearchResults([]);
      setYtSearchQueryLabel('');
      openVideo(existing, launchOptions);
      return;
    }

    // Launch Cinema Player IMMEDIATELY (< 50ms) so the video starts playing without waiting 10-18s
    const existingCustom = customVideos.find((v) => v.youtubeId === ytId);
    const targetId = existingCustom?.id || `vid-yt-${ytId}-${Date.now()}`;
    const initialTitle = hintedMeta?.title?.trim() || existingCustom?.titleVi || `Video YouTube (${ytId})`;
    const initialAuthor = hintedMeta?.author?.trim() || existingCustom?.channelVi || 'Video cá nhân';
    const initialThumb =
      hintedMeta?.thumbnailUrl ||
      existingCustom?.coverImageUrl ||
      `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
    const initialDuration = Math.max(
      60,
      hintedMeta?.durationSec ?? existingCustom?.durationSec ?? 240,
    );

    const immediateVideo: VideoLesson = {
      id: targetId,
      titleVi: initialTitle,
      titleEn: hintedMeta?.title?.trim() || existingCustom?.titleEn || initialTitle,
      channelVi: initialAuthor,
      level: 'B1',
      durationSec: initialDuration,
      coverImageUrl: initialThumb,
      youtubeId: ytId,
      descriptionVi: 'Đang phát video và đồng bộ phụ đề song ngữ siêu tốc.',
      cues: [
        {
          id: 'live-guide-1',
          startSec: 0,
          endSec: initialDuration,
          speaker: 'Đang đồng bộ phụ đề',
          en: 'Syncing opening bilingual subtitles...',
          vi: 'Đang đồng bộ nhanh phụ đề song ngữ cho đoạn mở đầu...',
        },
      ],
      isCustom: true,
    };

    onAddCustomVideo(immediateVideo);
    setQuickYtUrl('');
    setYtSearchResults([]);
    setYtSearchQueryLabel('');
    openVideo(immediateVideo, { skipAutoUpgrade: true, ...launchOptions });
    setYtCuesUpgrading(true);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 32000);
    try {
      const res = await fetch('/api/youtube-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urlOrId: ytId,
          fastStart: true,
          title: hintedMeta?.title,
          author: hintedMeta?.author,
          durationSec: hintedMeta?.durationSec,
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      const fetchedTitle =
        typeof data?.titleVi === 'string' && data.titleVi.trim()
          ? data.titleVi.trim()
          : typeof data?.title === 'string' && data.title.trim()
            ? data.title.trim()
            : initialTitle;
      const thumb =
        typeof data?.thumbnailUrl === 'string' && data.thumbnailUrl
          ? data.thumbnailUrl
          : initialThumb;

      if (res.ok && Array.isArray(data?.cues) && data.cues.length > 0) {
        const cues = (
          data.cues as {
            id?: string;
            startSec: number;
            endSec: number;
            speaker?: string;
            en: string;
            vi?: string;
            highlightNote?: string;
          }[]
        ).map((c, i) => ({
          id: c.id || `yt-${i + 1}`,
          startSec: Number(c.startSec) || i * 5,
          endSec: Math.max((Number(c.startSec) || i * 5) + 0.35, Number(c.endSec) || (i + 1) * 5),
          speaker: c.speaker,
          en: c.en,
          vi: c.vi || '',
          highlightNote: c.highlightNote,
        }));
        const lastEnd = cues[cues.length - 1]?.endSec ?? cues.length * 5;
        const serverDur =
          typeof data?.durationSec === 'number' && data.durationSec > 0 ? data.durationSec : 0;
        const transcribedUntilSec =
          typeof data?.transcribedUntilSec === 'number' ? data.transcribedUntilSec : undefined;
        const hasMoreChunks = Boolean(data?.hasMoreChunks);
        const transcriptSource =
          typeof data?.source === 'string' ? data.source : undefined;
        const resolvedDuration = Math.max(15, serverDur, lastEnd, hintedMeta?.durationSec ?? 0);

        setLiveCuesByVideoId((prev) => ({
          ...prev,
          [targetId]: cues,
        }));
        setVideoChunkMetaByVideoId((prev) => ({
          ...prev,
          [targetId]: {
            transcribedUntilSec,
            hasMoreChunks,
            transcriptSource,
          },
        }));
        onAddCustomVideo({
          ...immediateVideo,
          titleVi: fetchedTitle,
          titleEn:
            typeof data?.titleEn === 'string' && data.titleEn.trim()
              ? data.titleEn.trim()
              : fetchedTitle,
          durationSec: resolvedDuration,
          coverImageUrl: thumb,
          descriptionVi:
            transcriptSource === 'ai-audio-transcript'
              ? 'Phụ đề song ngữ đồng bộ trực tiếp từ giọng nói video YouTube.'
              : 'Nhập tự động kèm phụ đề song ngữ chạy liên tục chuẩn eJOY.',
          cues,
          transcribedUntilSec,
          hasMoreChunks,
          transcriptSource,
        });
      }
    } catch {
      // Keep video open seamlessly in Cinema Player with native YouTube [CC] & AI tools
    } finally {
      clearTimeout(timer);
      if (activeVideoRef.current?.id === targetId || !activeVideoRef.current) {
        setYtCuesUpgrading(false);
      }
    }
  };

  const handleGenerateAiSubtitlesFromTime = async (customStartSec?: number) => {
    if (!activeVideo?.youtubeId || generatingAiSubs) return;
    const vidKey = activeVideo.id;
    const targetStart = Math.max(
      0,
      Math.floor(typeof customStartSec === 'number' ? customStartSec : currentTime),
    );
    setGeneratingAiSubs(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const res = await fetch('/api/youtube-transcribe-chunk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeId: activeVideo.youtubeId,
          title: activeVideo.titleEn || activeVideo.titleVi,
          startSec: targetStart,
          durationSec: activeVideo.durationSec > 60 ? activeVideo.durationSec : undefined,
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        onNotifyInfo(data?.message || 'Chưa tạo được phụ đề AI lúc này, thử lại sau nhé.');
        return;
      }
      const incoming = Array.isArray(data?.cues) ? (data.cues as SubtitleCue[]) : [];
      if (incoming.length === 0) {
        onNotifyInfo(
          'Đoạn này chưa nghe thấy lời thoại tiếng Anh rõ (có thể là đoạn nhạc). Thử tua tới lúc có người nói rồi bấm lại nhé.',
        );
        return;
      }
      const wasGuideOnly =
        activeVideo.cues.length === 1 && activeVideo.cues[0]?.id === 'live-guide-1';
      const nextCues = wasGuideOnly ? incoming : mergeSubtitleChunks(activeVideo.cues, incoming);
      const nextUntil =
        typeof data?.transcribedUntilSec === 'number'
          ? data.transcribedUntilSec
          : nextCues[nextCues.length - 1]?.endSec ?? targetStart + 180;
      const nextHasMore = Boolean(data?.hasMoreChunks);

      setLiveCuesByVideoId((prev) => ({ ...prev, [vidKey]: nextCues }));
      setVideoChunkMetaByVideoId((prev) => ({
        ...prev,
        [vidKey]: {
          transcribedUntilSec: nextUntil,
          hasMoreChunks: nextHasMore,
          transcriptSource: 'ai-audio-transcript',
        },
      }));
      if (activeVideo.isCustom) {
        onAddCustomVideo({
          ...activeVideo,
          cues: nextCues,
          durationSec: Math.max(activeVideo.durationSec, nextUntil),
          transcribedUntilSec: nextUntil,
          hasMoreChunks: nextHasMore,
          transcriptSource: 'ai-audio-transcript',
        });
      }
      if (wasGuideOnly && nextCues[0]) {
        setCurrentTime(nextCues[0].startSec);
      }
      playCorrectSfx();
      onNotifyInfo(
        `Đã tạo xong ${incoming.length} câu phụ đề song ngữ AI từ ${formatPlaybackTime(targetStart)}!`,
      );
    } catch {
      onNotifyInfo('Kết nối hơi chậm khi phân tích âm thanh YouTube, bạn bấm thử lại nhé.');
    } finally {
      clearTimeout(timer);
      setGeneratingAiSubs(false);
    }
  };

  const handleLoadNextYoutubeChunk = async (options?: {
    silent?: boolean;
    startAtSec?: number;
  }) => {
    if (!activeVideo?.youtubeId || loadingNextChunk) return;
    const silent = Boolean(options?.silent);
    const vidKey = activeVideo.id;
    const snapshotVideo = activeVideo;
    const lastCueEnd = snapshotVideo.cues[snapshotVideo.cues.length - 1]?.endSec ?? 0;
    const defaultStart = Math.max(0, snapshotVideo.transcribedUntilSec ?? Math.floor(lastCueEnd));
    const startSec =
      typeof options?.startAtSec === 'number' && Number.isFinite(options.startAtSec)
        ? Math.max(0, Math.floor(options.startAtSec))
        : defaultStart;
    setLoadingNextChunk(true);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);
      const res = await fetch('/api/youtube-transcribe-chunk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeId: snapshotVideo.youtubeId,
          title: snapshotVideo.titleEn || snapshotVideo.titleVi,
          startSec,
          durationSec: snapshotVideo.durationSec > 60 ? snapshotVideo.durationSec : undefined,
        }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      const data = await res.json();
      if (!res.ok) {
        autoChunkFailuresRef.current[vidKey] = (autoChunkFailuresRef.current[vidKey] ?? 0) + 1;
        if (!silent) {
          onNotifyInfo(data?.messageVi || 'Chưa tải thêm được phụ đề đoạn này.');
        }
        return;
      }
      const incoming = Array.isArray(data?.cues) ? (data.cues as SubtitleCue[]) : [];
      if (incoming.length === 0) {
        const hasMoreFromServer =
          Boolean(data?.hasMoreChunks) &&
          typeof data?.transcribedUntilSec === 'number' &&
          data.transcribedUntilSec > startSec;
        setVideoChunkMetaByVideoId((prev) => ({
          ...prev,
          [vidKey]: {
            ...prev[vidKey],
            ...(hasMoreFromServer
              ? {
                  transcribedUntilSec: Math.max(
                    prev[vidKey]?.transcribedUntilSec ?? 0,
                    data.transcribedUntilSec,
                  ),
                }
              : {}),
            hasMoreChunks: hasMoreFromServer,
          },
        }));
        if (!silent && !hasMoreFromServer) {
          onNotifyInfo('Đã hết nội dung thoại mới cho video này.');
        }
        return;
      }
      autoChunkFailuresRef.current[vidKey] = 0;
      autoChunksLoadedRef.current[vidKey] = (autoChunksLoadedRef.current[vidKey] ?? 0) + 1;
      const baseCues = liveCuesByVideoId[vidKey] ?? snapshotVideo.cues;
      const merged = mergeSubtitleChunks(baseCues, incoming);
      const serverUntil =
        typeof data?.transcribedUntilSec === 'number'
          ? data.transcribedUntilSec
          : merged[merged.length - 1]?.endSec ?? startSec + 120;
      const nextUntil = Math.max(snapshotVideo.transcribedUntilSec ?? 0, serverUntil);
      const nextHasMore = Boolean(data?.hasMoreChunks);
      setLiveCuesByVideoId((prev) => ({
        ...prev,
        [vidKey]: mergeSubtitleChunks(prev[vidKey] ?? snapshotVideo.cues, incoming),
      }));
      setVideoChunkMetaByVideoId((prev) => ({
        ...prev,
        [vidKey]: {
          transcribedUntilSec: nextUntil,
          hasMoreChunks: nextHasMore,
          transcriptSource: 'ai-audio-transcript',
        },
      }));
      if (snapshotVideo.isCustom) {
        onAddCustomVideo({
          ...snapshotVideo,
          cues: merged,
          durationSec: Math.max(snapshotVideo.durationSec, nextUntil),
          transcribedUntilSec: nextUntil,
          hasMoreChunks: nextHasMore,
          transcriptSource: 'ai-audio-transcript',
        });
      }
      if (!silent) {
        playCorrectSfx();
        onNotifyInfo(`Đã nạp thêm ${incoming.length} câu phụ đề song ngữ (đến ${formatPlaybackTime(nextUntil)})!`);
      }
    } catch {
      autoChunkFailuresRef.current[vidKey] = (autoChunkFailuresRef.current[vidKey] ?? 0) + 1;
      if (!silent) {
        onNotifyInfo('Mạng chậm khi nghe tiếp đoạn video. Bạn có thể bấm thử lại.');
      }
    } finally {
      setLoadingNextChunk(false);
    }
  };

  // Automatically continue transcribing remaining chunks in background (or jump to user's seek position)
  useEffect(() => {
    if (!activeVideo || stepMode !== 'watch') return;
    const isGuide =
      activeVideo.cues.length === 1 && activeVideo.cues[0]?.id === 'live-guide-1';
    const shouldLoad = shouldAutoFetchNextChunk({
      youtubeId: activeVideo.youtubeId,
      hasMoreChunks: activeVideo.hasMoreChunks,
      isLoadingNextChunk: loadingNextChunk,
      isLiveGuideOnly: isGuide,
      autoChunksLoadedCount: autoChunksLoadedRef.current[activeVideo.id] ?? 0,
      consecutiveFailures: autoChunkFailuresRef.current[activeVideo.id] ?? 0,
      maxAutoChunks: 20,
    });
    if (!shouldLoad) return;

    const coveredUntil =
      activeVideo.transcribedUntilSec ??
      activeVideo.cues[activeVideo.cues.length - 1]?.endSec ??
      0;
    const seekedAhead = currentTime > coveredUntil + 6;
    const targetStart = seekedAhead ? Math.max(0, Math.floor(currentTime) - 3) : undefined;
    const delayMs = seekedAhead ? 550 : 150;

    const timer = window.setTimeout(() => {
      void handleLoadNextYoutubeChunk({ silent: true, startAtSec: targetStart });
    }, delayMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeVideo?.id,
    activeVideo?.youtubeId,
    activeVideo?.hasMoreChunks,
    activeVideo?.transcribedUntilSec,
    loadingNextChunk,
    stepMode,
    Math.floor(currentTime / 5),
  ]);

  const runLiveYoutubeSearch = useCallback(
    async (rawQuery: string, signal?: AbortSignal) => {
      const clean = rawQuery.trim();
      if (!clean) return;
      setYtSearchLoading(true);
      setYtSearchQueryLabel(clean);
      try {
        const res = await fetch(`/api/youtube-search?q=${encodeURIComponent(clean)}`, {
          signal,
        });
        const data = await res.json();
        if (signal?.aborted) return;
        if (res.ok && Array.isArray(data?.youtubeResults)) {
          setYtSearchResults(data.youtubeResults as LiveYouTubeSearchResult[]);
        } else {
          setYtSearchResults([]);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setYtSearchResults([]);
      } finally {
        if (!signal?.aborted) {
          setYtSearchLoading(false);
        }
      }
    },
    [],
  );

  // Automatic 360ms debounced YouTube search when typing keywords directly into the search bar
  useEffect(() => {
    if (activeVideo || hubMode !== 'cinema') return;
    const raw = quickYtUrl.trim();
    if (!raw || raw.length < 2 || extractSafeYouTubeId(raw) || /^https?:\/\//i.test(raw)) {
      if (!raw) {
        setYtSearchQueryLabel('');
        setYtSearchResults([]);
        setYtSearchLoading(false);
      }
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void runLiveYoutubeSearch(raw, controller.signal);
    }, 360);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [quickYtUrl, activeVideo, hubMode, runLiveYoutubeSearch]);

  const handleQuickYoutubeSubmit = async (explicitInput?: string) => {
    const raw = (explicitInput ?? quickYtUrl).trim();
    if (!raw) return;

    const ytId = extractSafeYouTubeId(raw);
    if (ytId) {
      await openYoutubeByUrlOrId(raw, undefined, {
        initialScreen: 'player',
        autoPlay: true,
      });
      return;
    }

    await runLiveYoutubeSearch(raw);
  };

  const toggleSaveCueNote = (cueId: string, startSec: number, en: string, vi: string) => {
    if (!activeVideo) return;
    const existing = videoNotes.find(
      (n) => n.videoId === activeVideo.id && n.cueId === cueId,
    );
    if (existing) {
      setVideoNotes((prev) => prev.filter((n) => n.id !== existing.id));
      onNotifyInfo('Đã bỏ ghim câu khỏi Ghi chú.');
      return;
    }
    const note: SavedVideoNote = {
      id: `vnote-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      videoId: activeVideo.id,
      cueId,
      startSec,
      en,
      vi,
      createdAt: new Date().toISOString(),
    };
    setVideoNotes((prev) => [note, ...prev]);
    onNotifyInfo('Đã lưu câu vào mục Ghi chú.');
  };

  const handleSaveAllKeyVocab = () => {
    if (!activeVideo || keyVocabulary.length === 0) return;
    const toAdd: IdentifiedCandidate[] = keyVocabulary
      .filter((v) => !isCardInDeck(cards, v.word, 'en'))
      .map((v) => {
        const hit = lookupLocalVideoGlossary(v.word);
        return {
          lang: 'en',
          word: hit?.word ?? v.word,
          phonetic: hit?.phonetic ?? '',
          partOfSpeech: hit?.partOfSpeech ?? 'từ vựng',
          meaningVi: hit?.meaningVi ?? v.meaningVi,
          exampleEn: hit?.exampleEn || v.exampleEn,
          exampleVi: hit?.exampleVi || v.exampleVi,
          collocations: hit?.collocations,
          synonyms: hit?.synonyms,
          imageUrl: '',
          confidence: 1,
          originalWord: hit?.word ?? v.word,
          originalMeaningVi: hit?.meaningVi ?? v.meaningVi,
          wordbookId: targetWordbookId,
          sourceType: 'video',
          sourceTitle: activeVideo.titleVi,
        };
      });

    if (toAdd.length === 0) {
      onNotifyInfo('Tất cả từ vựng hay của video này đều đã có trong Sổ từ.');
      return;
    }

    if (onSaveBatchCards) {
      onSaveBatchCards(toAdd);
    } else {
      toAdd.forEach((cand) => onSaveVocabToDeck(cand));
    }
  };

  const hasSpeechRecognition =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition,
    );

  const startShadowMic = () => {
    const win = window as unknown as Record<string, unknown>;
    const Ctor = (win.SpeechRecognition || win.webkitSpeechRecognition) as
      | (new () => SpeechRecognitionLike)
      | undefined;
    if (!Ctor) {
      setSpeechError('Trình duyệt hiện tại chưa hỗ trợ micro trực tiếp.');
      return;
    }
    stopSpeaking();
    stopMicMeter();
    setSpeechError(null);
    setElsaCoachResult(null);
    setElsaCoachError(null);

    if (navigator?.mediaDevices?.getUserMedia) {
      void navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          micStreamRef.current = stream;
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (!AudioCtx) return;
          const ctx = new AudioCtx();
          micAudioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(dataArray);
            const bars = Array.from({ length: 12 }, (_, idx) => {
              const raw = dataArray[idx % dataArray.length] ?? 0;
              return Math.max(14, Math.min(100, Math.round((raw / 220) * 100)));
            });
            setMicBars(bars);
            micRafRef.current = window.requestAnimationFrame(tick);
          };
          tick();
        })
        .catch(() => undefined);
    }

    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript ?? '';
      setShadowTranscript(text);
      setIsListening(false);
      stopMicMeter();
      if (text.trim()) onRecordSkillPractice('speaking');
    };
    recognition.onerror = () => {
      setIsListening(false);
      stopMicMeter();
      setSpeechError('Không nghe rõ hoặc chưa có quyền micro. Bạn có thể gõ thử câu bên dưới.');
    };
    recognition.onend = () => {
      setIsListening(false);
      stopMicMeter();
    };
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const startRoleMic = () => {
    const win = window as unknown as Record<string, unknown>;
    const Ctor = (win.SpeechRecognition || win.webkitSpeechRecognition) as
      | (new () => SpeechRecognitionLike)
      | undefined;
    if (!Ctor) {
      setRoleSpeechError('Trình duyệt hiện tại chưa hỗ trợ micro trực tiếp.');
      return;
    }
    stopSpeaking();
    setRoleSpeechError(null);
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript ?? '';
      setRoleInput(text);
      setRoleChecked(true);
      setRoleListening(false);
      if (text.trim()) onRecordSkillPractice('speaking');
    };
    recognition.onerror = () => {
      setRoleListening(false);
      setRoleSpeechError('Không nghe rõ hoặc chưa có quyền micro. Bạn có thể gõ câu trả lời bên dưới.');
    };
    recognition.onend = () => setRoleListening(false);
    roleRecognitionRef.current = recognition;
    setRoleListening(true);
    recognition.start();
  };

  // =========================================================================
  // eJOY CINEMA VIDEO HUB VIEW
  // =========================================================================
  if (!activeVideo) {
    const filteredVideos = filterVideosByCriteria(
      allVideos,
      searchQuery,
      channelFilter,
      levelFilter,
    );
    const spotlightVideo =
      allVideos.find((v) => v.id === 'vid-yt-amy-cuddy') ??
      allVideos.find((v) => Boolean(v.youtubeId)) ??
      allVideos[0];

    return (
      <section
        aria-labelledby="video-hub-heading"
        className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-3rem)] flex flex-col px-3 py-2.5 md:px-8 md:py-5 space-y-3.5 md:space-y-5"
      >
        {/* Editorial Header: Underline Tabs (Watch / Read / Shorts) + Clean Utility Actions */}
        <header className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-2">
            <div className="flex items-center gap-6 overflow-x-auto">
              <h1 id="video-hub-heading" className="sr-only">
                Rạp Video YouTube song ngữ eJOY
              </h1>
              <div
                role="tablist"
                aria-label="Chế độ học liệu"
                className="flex items-center gap-5 shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={hubMode === 'cinema'}
                  onClick={() => {
                    playTapSfx();
                    readAutoPlayRef.current = false;
                    setReadPlayingParaIdx(null);
                    stopSpeaking();
                    setHubMode('cinema');
                  }}
                  className={`min-h-[40px] py-1.5 font-display-serif text-[18px] sm:text-[19px] font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    hubMode === 'cinema'
                      ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  Watch
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={hubMode === 'read'}
                  onClick={() => {
                    playTapSfx();
                    readAutoPlayRef.current = false;
                    setReadPlayingParaIdx(null);
                    stopSpeaking();
                    setHubMode('read');
                  }}
                  className={`min-h-[40px] py-1.5 font-display-serif text-[18px] sm:text-[19px] font-bold border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    hubMode === 'read'
                      ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <BookOpenText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Read</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={hubMode === 'reels'}
                  onClick={() => {
                    playTapSfx();
                    readAutoPlayRef.current = false;
                    setReadPlayingParaIdx(null);
                    stopSpeaking();
                    setHubMode('reels');
                  }}
                  className={`min-h-[40px] py-1.5 font-display-serif text-[18px] sm:text-[19px] font-bold border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    hubMode === 'reels'
                      ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <Zap className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] fill-current shrink-0" aria-hidden="true" />
                  <span>Shorts 15s</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAllNotesModal(true)}
                className="min-h-[38px] px-3 py-1 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <BookmarkCheck className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
                <span>Ghi chú ({videoNotes.length})</span>
              </button>
            </div>
          </div>

          {hubMode === 'read' && (() => {
            const activeArticle: ReadingArticle | null = activeArticleId
              ? allArticles.find((a) => a.id === activeArticleId) ?? null
              : null;

            const stopReadingAudio = () => {
              readAutoPlayRef.current = false;
              setReadPlayingParaIdx(null);
              stopSpeaking();
            };

            const playReadParagraphAt = (
              article: ReadingArticle,
              idx: number,
              speed: 0.75 | 1,
            ) => {
              const para = article.paragraphs[idx];
              if (!para) {
                stopReadingAudio();
                return;
              }
              readAutoPlayRef.current = true;
              setReadPlayingParaIdx(idx);
              speakEnglishWord(
                para.en,
                speed,
                {
                  onEnd: () => {
                    if (!readAutoPlayRef.current) return;
                    if (idx + 1 < article.paragraphs.length) {
                      playReadParagraphAt(article, idx + 1, speed);
                    } else {
                      readAutoPlayRef.current = false;
                      setReadPlayingParaIdx(null);
                    }
                  },
                  onError: () => {
                    readAutoPlayRef.current = false;
                    setReadPlayingParaIdx(null);
                    onNoVoice();
                  },
                },
                dictAccent,
              );
            };

            const handleTapReadWord = async (
              rawToken: string,
              paraEn: string,
              paraVi: string,
            ) => {
              const clean = rawToken.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '').trim();
              if (!clean) return;
              playTapSfx();
              stopReadingAudio();
              setReadLookupToken(clean);
              setReadLookupParaVi(paraVi);
              setReadLookupLoading(true);
              const resolved = await defineWordFast({
                word: clean,
                contextSentence: paraEn,
                fallbackMeaningVi: paraVi ? `Theo ngữ cảnh đoạn: "${paraVi}"` : '',
                fallbackExampleVi: paraVi,
                onOptimistic: (opt) => {
                  setReadLookupWord(opt);
                  speakEnglishWord(opt.word, readSpeed, { onError: () => undefined }, dictAccent);
                },
              });
              setReadLookupWord(resolved);
              setReadLookupLoading(false);
              speakEnglishWord(resolved.word, readSpeed, { onError: () => undefined }, dictAccent);
            };

            if (!activeArticle) {
              const visibleArticles =
                readLevelFilter === 'all'
                  ? allArticles
                  : allArticles.filter((a) => a.level === readLevelFilter);

              const handleCreateCustomRead = async () => {
                let paragraphs = parsePassageToReadParagraphs(customReadText);
                if (paragraphs.length === 0) {
                  onNotifyInfo('Hãy dán ít nhất 1 đoạn tiếng Anh để tạo bài đọc.');
                  return;
                }
                const missingVi = paragraphs.some((p) => !p.vi.trim());
                if (customReadAutoTranslate && missingVi) {
                  setCustomReadCreating(true);
                  try {
                    const needIdx = paragraphs
                      .map((p, idx) => (!p.vi.trim() ? idx : -1))
                      .filter((idx) => idx >= 0)
                      .slice(0, 30);
                    if (needIdx.length > 0) {
                      const res = await fetch('/api/translate-cues', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ lines: needIdx.map((idx) => paragraphs[idx].en) }),
                      }).catch(() => null);
                      if (res?.ok) {
                        const data = await res.json().catch(() => null);
                        if (Array.isArray(data?.translations)) {
                          paragraphs = paragraphs.map((p, idx) => {
                            const pos = needIdx.indexOf(idx);
                            return pos >= 0 && data.translations[pos]
                              ? { ...p, vi: String(data.translations[pos]).trim() }
                              : p;
                          });
                        }
                      }
                    }
                  } finally {
                    setCustomReadCreating(false);
                  }
                }
                const keywords = Array.from(
                  new Set(
                    paragraphs
                      .flatMap((p) => p.en.match(/[A-Za-z]{5,}/g) ?? [])
                      .map((w) => w.toLowerCase()),
                  ),
                ).slice(0, 5);
                const created: ReadingArticle = {
                  id: `read-custom-${Date.now()}`,
                  titleVi: customReadTitle.trim() || 'Bài đọc tiếng Anh của bạn',
                  titleEn: customReadTitle.trim() || 'Custom English Passage',
                  categoryVi: 'Bài tự dán',
                  level: 'B1',
                  readMinutes: Math.max(1, Math.ceil(paragraphs.length / 2)),
                  coverImageUrl: '/src/assets/images/unit_morning_scene_1796003443692.jpg',
                  summaryVi: `${paragraphs.length} đoạn văn tự nhập · Có sẵn phiên âm IPA từng từ và chạm tra cứu nhanh.`,
                  keyWords: keywords.length > 0 ? keywords : ['practice', 'reading', 'fluent'],
                  paragraphs,
                };
                setCustomArticles((prev) => [created, ...prev]);
                setCustomReadTitle('');
                setCustomReadText('');
                setShowCustomReadModal(false);
                setActiveArticleId(created.id);
                onNotifyInfo(`Đã tạo bài đọc "${created.titleVi}" (${paragraphs.length} đoạn)!`);
              };

              return (
                <div className="space-y-4 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display-serif text-[21px] sm:text-[23px] font-bold text-[#0F172A] dark:text-[#F1F5F9] [text-wrap:balance]">
                        Đọc báo &amp; Bài viết song ngữ (Read)
                      </h2>
                      <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                        Hiển thị IPA trực tiếp trên từng từ, chạm 1 giây tra nghĩa &amp; theo dõi độ quen từ vựng.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReadUrlError(null);
                          setShowCustomReadModal((v) => !v);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Nhập bài báo / Đoạn văn</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        {(['all', 'A2', 'B1', 'B2'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setReadLevelFilter(lvl)}
                            aria-pressed={readLevelFilter === lvl}
                            className={`min-h-[38px] px-3 py-1 rounded-xl text-[14px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                              readLevelFilter === lvl
                                ? 'bg-[#2563EB] text-white'
                                : 'border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
                            }`}
                          >
                            {lvl === 'all' ? 'Mọi cấp' : lvl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {showCustomReadModal && (
                    <div className="studio-card rounded-2xl p-4 sm:p-5 border border-[#2563EB]/35 dark:border-[#60A5FA]/35 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#0F172A]">
                          <button
                            type="button"
                            onClick={() => {
                              setCustomReadMode('url');
                              setReadUrlError(null);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              customReadMode === 'url'
                                ? 'bg-[#FFFFFF] dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                            }`}
                          >
                            Nhập link bài báo (URL)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCustomReadMode('paste');
                              setReadUrlError(null);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              customReadMode === 'paste'
                                ? 'bg-[#FFFFFF] dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                            }`}
                          >
                            Dán đoạn văn bản
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowCustomReadModal(false)}
                          aria-label="Đóng khung tạo bài đọc"
                          className="min-w-[34px] min-h-[34px] rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      {customReadMode === 'url' ? (
                        <div className="space-y-3">
                          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                            Dán đường dẫn bài báo tiếng Anh (Wikipedia, BBC, VOA, Medium, blog...). Hệ thống sẽ tách nội dung sạch, gắn phiên âm IPA và dịch song ngữ tự động.
                          </p>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="url"
                              value={customReadUrl}
                              onChange={(e) => setCustomReadUrl(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void importArticleFromWebUrl(customReadUrl);
                                }
                              }}
                              placeholder="https://en.wikipedia.org/wiki/Spaced_repetition"
                              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-[15px] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8]"
                            />
                            <button
                              type="button"
                              disabled={customReadCreating || !customReadUrl.trim()}
                              onClick={() => void importArticleFromWebUrl(customReadUrl)}
                              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-55 text-white text-[14px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
                            >
                              {customReadCreating ? 'Đang tách & dịch bài...' : 'Nhập bài & Đọc ngay'}
                            </button>
                          </div>
                          {readUrlError && (
                            <p className="text-[13px] font-medium text-[#E11D48] dark:text-[#FB7185]">
                              {readUrlError}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={customReadTitle}
                            onChange={(e) => setCustomReadTitle(e.target.value)}
                            placeholder="Tiêu đề bài đọc (ví dụ: TED Note / Email công việc)"
                            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-[15px] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8]"
                          />
                          <textarea
                            rows={4}
                            value={customReadText}
                            onChange={(e) => setCustomReadText(e.target.value)}
                            placeholder={
                              'Dán các câu hoặc đoạn tiếng Anh vào đây (mỗi dòng 1 đoạn; có thể kèm nghĩa Việt sau dấu |).\nVí dụ: Consistent practice beats occasional intensity.'
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-[15px] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8]"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <label className="inline-flex items-center gap-2 text-[14px] text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={customReadAutoTranslate}
                                onChange={(e) => setCustomReadAutoTranslate(e.target.checked)}
                                className="w-4 h-4 accent-[#2563EB]"
                              />
                              <span>Tự động dịch nghĩa tiếng Việt qua AI</span>
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setShowCustomReadModal(false)}
                                className="min-h-[40px] px-4 py-1.5 rounded-xl border border-[var(--border-hairline)] text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] cursor-pointer"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                disabled={customReadCreating}
                                onClick={() => void handleCreateCustomRead()}
                                className="min-h-[40px] px-5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-[14px] font-semibold cursor-pointer transition-colors"
                              >
                                {customReadCreating ? 'Đang dịch & tạo bài...' : 'Tạo & Đọc với IPA ngay'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {visibleArticles.map((art) => {
                      const isDone = completedArticleIds.includes(art.id);
                      const isCustomArt = art.id.startsWith('read-custom-');
                      return (
                        <div key={art.id} className="relative group">
                          <button
                            type="button"
                            onClick={() => {
                              playTapSfx();
                              stopReadingAudio();
                              setReadLookupWord(null);
                              setReadLookupToken(null);
                              setReadRevealedIds({});
                              setActiveArticleId(art.id);
                            }}
                            className="w-full h-full studio-card text-left rounded-2xl overflow-hidden hover:border-[#2563EB]/50 dark:hover:border-[#60A5FA]/50 transition-colors cursor-pointer flex flex-col"
                          >
                            <div className="relative w-full aspect-[16/9] bg-[#090D16] overflow-hidden">
                              <img
                                src={art.coverImageUrl}
                                alt={art.titleVi}
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 text-[12px] font-semibold text-white">
                                <span className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-xs">
                                  Read · {art.level}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-xs tabular-nums">
                                  {art.readMinutes} phút đọc
                                </span>
                              </div>
                              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                                <span className="text-[13px] font-semibold text-[#93C5FD]">
                                  {art.categoryVi}
                                </span>
                                {isDone && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#059669] text-white text-[12px] font-semibold">
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    Đã đọc
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                              <div className="space-y-1">
                                <h3 className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                                  {art.titleVi}
                                </h3>
                                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2">
                                  {art.summaryVi}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 text-[12px]">
                                {art.keyWords.slice(0, 3).map((kw, idx) => (
                                  <span key={kw} className="inline-flex items-baseline gap-1">
                                    {idx > 0 && (
                                      <span className="text-[#94A3B8] mr-1" aria-hidden="true">
                                        ·
                                      </span>
                                    )}
                                    <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                      {kw}
                                    </span>
                                    <span className="font-mono text-[#2563EB] dark:text-[#60A5FA]">
                                      {getWordIpa(kw)}
                                    </span>
                                  </span>
                                ))}
                              </div>
                            </div>
                          </button>
                          {isCustomArt && (
                            <button
                              type="button"
                              aria-label={`Xóa bài đọc ${art.titleVi}`}
                              onClick={() => {
                                setCustomArticles((prev) => prev.filter((item) => item.id !== art.id));
                                if (activeArticleId === art.id) setActiveArticleId(null);
                                onNotifyInfo('Đã xóa bài đọc tự tạo.');
                              }}
                              className="absolute top-3 right-3 z-10 min-w-[34px] min-h-[34px] rounded-xl bg-black/75 hover:bg-[#E11D48] text-white flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            }

            const readAlreadyDone = completedArticleIds.includes(activeArticle.id);
            const readWordSaved = readLookupWord
              ? isCardInDeck(cards, readLookupWord.word, 'en')
              : false;
            const readStats = computeReadingFamiliarity(
              activeArticle.paragraphs,
              savedWordSet,
              masteredWordSet,
            );

            return (
              <div className="space-y-4 pt-1">
                {/* Article Reader Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      stopReadingAudio();
                      setActiveArticleId(null);
                      setReadLookupWord(null);
                      setReadLookupToken(null);
                    }}
                    className="min-h-[42px] px-3 py-1.5 -ml-2 rounded-xl inline-flex items-center gap-1.5 text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[15px] font-semibold cursor-pointer transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Danh sách bài đọc</span>
                  </button>

                  <div className="flex items-center gap-3">
                    <span className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {activeArticle.level} · {activeArticle.readMinutes} phút
                    </span>
                    <button
                      type="button"
                      disabled={readAlreadyDone}
                      onClick={() => {
                        playCelebrateSfx();
                        setCompletedArticleIds((prev) => {
                          const next = prev.includes(activeArticle.id)
                            ? prev
                            : [...prev, activeArticle.id];
                          saveCompletedReadIds(next);
                          return next;
                        });
                        onRecordSkillPractice('reading');
                        onNotifyInfo('Hoàn thành bài đọc song ngữ (+10 XP)!');
                      }}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                        readAlreadyDone
                          ? 'bg-[#059669]/12 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] cursor-default'
                          : 'bg-[#059669] hover:bg-[#047857] text-white cursor-pointer'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>{readAlreadyDone ? 'Đã hoàn thành' : 'Đánh dấu đã đọc (+10 XP)'}</span>
                    </button>
                  </div>
                </div>

                {/* Reader Hero + Sticky Toolbar + LingQ Familiarity Meter */}
                <div className="studio-card rounded-3xl overflow-hidden">
                  <div className="relative h-44 sm:h-52 bg-[#090D16]">
                    <img
                      src={activeArticle.coverImageUrl}
                      alt={activeArticle.titleVi}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/15" />
                    <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
                      <p className="text-[13px] font-semibold text-[#93C5FD]">
                        {activeArticle.categoryVi}
                      </p>
                      <h2 className="font-display-serif text-[22px] sm:text-[26px] font-bold leading-snug [text-wrap:balance]">
                        {activeArticle.titleVi}
                      </h2>
                      <p className="text-[14px] text-white/75">{activeArticle.titleEn}</p>
                    </div>
                  </div>

                  {/* Word Familiarity Progress Bar */}
                  {(() => {
                    const knownRatioPct =
                      readStats.uniqueWords > 0
                        ? Math.round(
                            ((readStats.masteredCount + readStats.savedCount) /
                              readStats.uniqueWords) *
                              100,
                          )
                        : 0;
                    return (
                      <div className="px-4 py-2.5 bg-[#F8FAFC] dark:bg-[#0F172A] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-[13px]">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          <span>
                            <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{readStats.unknownCount}</strong> Từ mới
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#D97706] dark:text-[#FBBF24]">
                            <strong>{readStats.savedCount}</strong> Đang học
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#059669] dark:text-[#34D399]">
                            <strong>{readStats.masteredCount}</strong> Thành thạo
                          </span>
                        </div>
                        <div className="flex items-center gap-2 min-w-[140px]">
                          <div className="w-24 h-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                            <div
                              className="h-full bg-[#059669] dark:bg-[#34D399] transition-all"
                              style={{ width: `${knownRatioPct}%` }}
                            />
                          </div>
                          <span className="font-semibold text-[#059669] dark:text-[#34D399] tabular-nums">
                            {knownRatioPct}% đã quen
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Reader Controls Toolbar */}
                  <div className="px-4 py-3 bg-[#F8FAFC] dark:bg-[#0F172A] border-b border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (readPlayingParaIdx !== null) {
                          stopReadingAudio();
                        } else {
                          playReadParagraphAt(activeArticle, 0, readSpeed);
                        }
                      }}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {readPlayingParaIdx !== null ? (
                        <>
                          <Pause className="w-4 h-4" aria-hidden="true" />
                          <span>Dừng đọc bài</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                          <span>Nghe cả bài</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setReadSpeed((s) => (s === 1 ? 0.75 : 1))}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-semibold tabular-nums cursor-pointer hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]"
                    >
                      Tốc độ: {readSpeed}x
                    </button>

                    <button
                      type="button"
                      onClick={() => setReadShowIpa((v) => !v)}
                      aria-pressed={readShowIpa}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-[14px] font-semibold cursor-pointer transition-colors ${
                        readShowIpa
                          ? 'border-[#2563EB]/40 dark:border-[#60A5FA]/40 bg-[#2563EB]/10 dark:bg-[#60A5FA]/15 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {readShowIpa ? 'IPA trên từ: Bật' : 'IPA trên từ: Tắt'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setReadSubMode((m) =>
                          m === 'dual' ? 'blur-vi' : m === 'blur-vi' ? 'en' : 'dual',
                        )
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-semibold cursor-pointer hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]"
                    >
                      {readSubMode === 'dual'
                        ? 'Chế độ: Song ngữ'
                        : readSubMode === 'blur-vi'
                          ? 'Chế độ: Mờ Việt'
                          : 'Chế độ: Chỉ Anh'}
                    </button>
                  </div>

                  {/* Tap-to-Define Floating Card inside Reader */}
                  {(readLookupLoading || readLookupWord) && (
                    <div className="m-4 rounded-2xl border border-[#2563EB]/35 dark:border-[#60A5FA]/35 bg-[#FFFFFF] dark:bg-[#111827] p-4 space-y-2.5 shadow-md">
                      {readLookupLoading ? (
                        <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">Đang tra từ điển ngữ cảnh...</p>
                      ) : readLookupWord ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                {readLookupWord.word}
                              </span>
                              <span className="font-mono text-[15px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                                {readLookupWord.phonetic || getWordIpa(readLookupWord.word)}
                              </span>
                              {readLookupWord.partOfSpeech && (
                                <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                                  · {readLookupWord.partOfSpeech}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {(['US', 'UK'] as const).map((acc) => (
                                <button
                                  key={acc}
                                  type="button"
                                  onClick={() => {
                                    setDictAccent(acc);
                                    speakEnglishWord(
                                      readLookupWord.word,
                                      readSpeed,
                                      { onError: onNoVoice },
                                      acc,
                                    );
                                  }}
                                  className={`min-h-[36px] px-2.5 rounded-lg border text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                    dictAccent === acc
                                      ? 'border-[#2563EB]/40 dark:border-[#60A5FA]/40 bg-[#2563EB]/10 dark:bg-[#60A5FA]/15 text-[#2563EB] dark:text-[#60A5FA]'
                                      : 'border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
                                  }`}
                                >
                                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{acc}</span>
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => {
                                  setReadLookupWord(null);
                                  setReadLookupToken(null);
                                }}
                                aria-label="Đóng từ điển bài đọc"
                                className="min-w-[36px] min-h-[36px] rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <p className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {readLookupWord.meaningVi}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate max-w-md">
                              Ví dụ: {readLookupWord.exampleEn}
                            </span>
                            <button
                              type="button"
                              disabled={readWordSaved}
                              onClick={() => {
                                playCorrectSfx();
                                onSaveVocabToDeck({
                                  lang: 'en',
                                  word: readLookupWord.word,
                                  phonetic: readLookupWord.phonetic || getWordIpa(readLookupWord.word),
                                  partOfSpeech: readLookupWord.partOfSpeech,
                                  meaningVi: readLookupWord.meaningVi,
                                  exampleEn: readLookupWord.exampleEn,
                                  exampleVi: readLookupWord.exampleVi || readLookupParaVi,
                                  collocations: readLookupWord.collocations,
                                  synonyms: readLookupWord.synonyms,
                                  imageUrl: '',
                                  confidence: 1,
                                  originalWord: readLookupWord.word,
                                  originalMeaningVi: readLookupWord.meaningVi,
                                  wordbookId: targetWordbookId,
                                  sourceType: 'reading',
                                  sourceTitle: activeArticle.titleVi,
                                });
                              }}
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                                readWordSaved
                                  ? 'bg-[#FEF3C7] dark:bg-[#291D0B] text-[#D97706] dark:text-[#FBBF24] cursor-default'
                                  : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                              }`}
                            >
                              {readWordSaved ? (
                                <>
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                  <span>Đã lưu thẻ</span>
                                </>
                              ) : (
                                <>
                                  <BookMarked className="w-4 h-4" aria-hidden="true" />
                                  <span>Lưu thẻ (+15 XP)</span>
                                </>
                              )}
                            </button>
                          </div>
                        </>
                      ) : null}
                    </div>
                  )}

                  {/* Bilingual Paragraphs with Interactive Word-by-Word IPA Ruby */}
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {activeArticle.paragraphs.map((para, pIdx) => {
                      const isParaPlaying = readPlayingParaIdx === pIdx;
                      const isBlurred =
                        readSubMode === 'blur-vi' && !readRevealedIds[para.id];

                      return (
                        <div
                          key={para.id}
                          className={`p-4 sm:p-6 transition-colors space-y-2.5 ${
                            isParaPlaying
                              ? 'bg-[#2563EB]/[0.05] dark:bg-[#60A5FA]/[0.08]'
                              : 'bg-transparent'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex flex-wrap items-end gap-x-1.5 gap-y-2 leading-snug flex-1">
                              {(() => {
                                const tokens = tokenizeReadingPassage(para.en);
                                return tokens.map((tok, tIdx) => {
                                  if (!tok.isWord) {
                                    const trimmedSep = tok.text.trim();
                                    if (!trimmedSep) return null;
                                    if (tIdx > 0 && tokens[tIdx - 1]?.isWord) {
                                      return null;
                                    }
                                    return (
                                      <span
                                        key={`rd-sep-${para.id}-${tIdx}`}
                                        className="text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9] pb-0.5"
                                      >
                                        {trimmedSep}
                                      </span>
                                    );
                                  }
                                  const clean = tok.text.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
                                  const lower = clean.toLowerCase();
                                  const wordIpa = readShowIpa
                                    ? getWordIpa(clean).replace(/^\/|\/$/g, '')
                                    : '';
                                  const isPicked =
                                    readLookupToken?.toLowerCase() === lower;
                                  const isMastered = masteredWordSet.has(lower);
                                  const isSaved = savedWordSet.has(lower);
                                  const nextTok = tokens[tIdx + 1];
                                  const trailingPunct =
                                    nextTok && !nextTok.isWord ? nextTok.text.trim() : '';

                                  return (
                                    <span
                                      key={`rd-tok-${para.id}-${tIdx}`}
                                      className="inline-flex items-end whitespace-nowrap"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => void handleTapReadWord(tok.text, para.en, para.vi)}
                                        className={`inline-flex flex-col items-center px-1 py-0.5 rounded-md transition-colors cursor-pointer ${
                                          isPicked
                                            ? 'bg-[#2563EB] text-white'
                                            : isMastered
                                              ? 'bg-[#059669]/12 dark:bg-[#34D399]/15 hover:bg-[#059669]/20'
                                              : isSaved
                                                ? 'bg-[#FEF3C7] dark:bg-[#291D0B] hover:bg-[#D97706]/15'
                                                : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
                                        }`}
                                      >
                                        {wordIpa && (
                                          <span
                                            className={`text-[11px] font-mono leading-tight ${
                                              isPicked
                                                ? 'text-white/90'
                                                : 'text-[#2563EB] dark:text-[#60A5FA]'
                                            }`}
                                          >
                                            {wordIpa}
                                          </span>
                                        )}
                                        <span
                                          className={`text-[18px] sm:text-[19px] font-semibold leading-tight ${
                                            isPicked
                                              ? 'text-white'
                                              : isMastered
                                                ? 'text-[#059669] dark:text-[#34D399]'
                                                : 'text-[#0F172A] dark:text-[#F1F5F9]'
                                          }`}
                                        >
                                          {tok.text}
                                        </span>
                                      </button>
                                      {trailingPunct && (
                                        <span className="text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9] pb-0.5 select-none">
                                          {trailingPunct}
                                        </span>
                                      )}
                                    </span>
                                  );
                                });
                              })()}
                            </div>

                            <button
                              type="button"
                              onClick={() => playReadParagraphAt(activeArticle, pIdx, readSpeed)}
                              aria-label={`Nghe đoạn ${pIdx + 1}`}
                              className="min-w-[38px] min-h-[38px] rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] hover:border-[#2563EB]/40 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            >
                              <Volume2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>

                          {readSubMode !== 'en' && (
                            <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
                              <button
                                type="button"
                                onClick={() => {
                                  if (readSubMode === 'blur-vi') {
                                    setReadRevealedIds((prev) => ({
                                      ...prev,
                                      [para.id]: !prev[para.id],
                                    }));
                                  }
                                }}
                                className={`text-left text-[15px] leading-relaxed flex-1 transition-all ${
                                  readSubMode === 'blur-vi' ? 'cursor-pointer' : 'cursor-default'
                                } ${
                                  isBlurred
                                    ? 'text-[#94A3B8] blur-[4px] hover:blur-none select-none'
                                    : 'text-[#64748B] dark:text-[#94A3B8]'
                                }`}
                              >
                                {para.vi}
                              </button>
                              {readSubMode === 'blur-vi' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReadRevealedIds((prev) => ({
                                      ...prev,
                                      [para.id]: !prev[para.id],
                                    }))
                                  }
                                  aria-label={isBlurred ? 'Hiện nghĩa Việt' : 'Ẩn nghĩa Việt'}
                                  className="min-w-[34px] min-h-[34px] rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] flex items-center justify-center cursor-pointer"
                                >
                                  {isBlurred ? (
                                    <Eye className="w-4 h-4" aria-hidden="true" />
                                  ) : (
                                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {hubMode === 'reels' && (() => {
            const orderedVideosForReels = [...allVideos].sort(
              (a, b) => Number(Boolean(b.youtubeId)) - Number(Boolean(a.youtubeId)),
            );
            const reelItems = orderedVideosForReels.flatMap((v) =>
              v.cues.slice(0, 2).map((c) => ({ video: v, cue: c })),
            );
            const safeIdx = reelItems.length > 0 ? reelIndex % reelItems.length : 0;
            const currentReel = reelItems[safeIdx];
            if (!currentReel) return null;
            const focusedGlossary = reelWordFocus
              ? lookupWordInstant(reelWordFocus) ?? lookupLocalVideoGlossary(reelWordFocus)
              : null;
            const keyCandidate =
              reelWordFocus ||
              (currentReel.cue.en.match(/[A-Za-z]{4,}/g)?.find((w) => !savedWordSet.has(w.toLowerCase())) ??
                currentReel.cue.en.match(/[A-Za-z]{4,}/)?.[0] ??
                'speak');
            const isReelWordSaved = savedWordSet.has(keyCandidate.toLowerCase());
            const hasYtReel = Boolean(currentReel.video.youtubeId);

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center py-2">
                {/* Editorial Dark-Stage Shorts Card */}
                <div className="lg:col-span-6 lg:col-start-4 max-w-md mx-auto w-full rounded-[28px] overflow-hidden border border-white/15 bg-[#090D16] text-white shadow-xl relative">
                  <div className="relative min-h-[450px] sm:min-h-[500px] flex flex-col justify-between gap-3 p-4 sm:p-5 overflow-hidden">
                    <img
                      src={currentReel.video.coverImageUrl}
                      alt={currentReel.video.titleVi}
                      className="absolute inset-0 w-full h-full object-cover opacity-45 scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-[#090D16]/85 via-[#090D16]/45 to-[#090D16]" />

                    {/* Top HUD */}
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[12px] font-semibold shrink-0 ${
                            hasYtReel ? 'bg-[#E11D48] text-white' : 'bg-white/15 backdrop-blur-md text-white'
                          }`}
                        >
                          {hasYtReel ? 'YouTube' : 'Audio'}
                        </span>
                        <span className="text-[13px] font-medium text-white/85 truncate">
                          {currentReel.video.level} · {currentReel.video.channelVi}
                        </span>
                        <div className="flex items-end gap-0.5 h-4 px-1 shrink-0" aria-hidden="true">
                          <span className="w-1 h-4 rounded-full bg-[#60A5FA] animate-eq-bar" />
                          <span className="w-1 h-3 rounded-full bg-[#FBBF24] animate-eq-bar [animation-delay:0.2s]" />
                          <span className="w-1 h-4 rounded-full bg-[#34D399] animate-eq-bar [animation-delay:0.4s]" />
                        </div>
                      </div>

                      <div
                        key={`reel-combo-${videoCombo}`}
                        className="px-2.5 py-1 rounded-lg bg-[#FBBF24] text-[#0F172A] text-[12px] font-bold inline-flex items-center gap-1 animate-combo-pop tabular-nums whitespace-nowrap shrink-0"
                      >
                        <Flame className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                        <span>Combo x{Math.max(1, videoCombo)}</span>
                      </div>
                    </div>

                    {/* Inline Real YouTube Segment Embed when active */}
                    {hasYtReel && shortsYtPlaying && (
                      <div className="relative z-10 w-full aspect-video rounded-2xl overflow-hidden border border-white/20 bg-black shadow-lg">
                        <iframe
                          src={`https://www.youtube.com/embed/${currentReel.video.youtubeId}?start=${Math.floor(currentReel.cue.startSec)}&end=${Math.ceil(currentReel.cue.endSec)}&autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`}
                          title={currentReel.video.titleVi}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                        />
                      </div>
                    )}

                    {/* Center-Bottom Kinetic Subtitles */}
                    <div className={`relative z-10 space-y-2.5 my-auto ${shortsYtPlaying ? 'pt-1' : 'pt-8'}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[12px] font-semibold text-[#93C5FD]">
                          Chạm từng từ để nghe &amp; lưu thẻ
                        </p>
                        {hasYtReel && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                playTapSfx();
                                stopSpeaking();
                                setShortsYtPlaying((v) => !v);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              {shortsYtPlaying ? (
                                <>
                                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Ẩn video</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                  <span>Phát clip YouTube</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playTapSfx();
                                setHubMode('cinema');
                                openVideo(currentReel.video);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Mở Rạp phim
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="text-[22px] sm:text-[25px] font-bold leading-snug text-white drop-shadow">
                        {tokenizeReadingPassage(currentReel.cue.en).map((tok, i) => {
                          if (!tok.isWord) {
                            return <span key={`rk-sep-${i}`}>{tok.text}</span>;
                          }
                          const clean = tok.text.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
                          const lower = clean.toLowerCase();
                          const isSaved = savedWordSet.has(lower);
                          const isPicked = reelWordFocus?.toLowerCase() === lower;
                          return (
                            <button
                              key={`rk-${i}-${tok.text}`}
                              type="button"
                              onClick={() => {
                                playTapSfx();
                                setReelWordFocus(clean);
                                setVideoCombo((c) => c + 1);
                                speakEnglishWord(clean, playbackRate, { onError: onNoVoice }, dictAccent);
                              }}
                              className={`inline px-1 rounded-lg transition-transform active:scale-95 cursor-pointer underline underline-offset-4 ${
                                isPicked
                                  ? 'bg-[#2563EB] text-white decoration-white'
                                  : isSaved
                                    ? 'text-[#FBBF24] decoration-[#FBBF24] bg-[#FBBF24]/15'
                                    : 'decoration-white/40 hover:bg-white/20'
                              }`}
                            >
                              {tok.text}
                            </button>
                          );
                        })}
                      </div>

                      {currentReel.cue.vi && (
                        <p className="text-[15px] text-white/85 font-medium bg-black/45 rounded-xl px-3 py-2 border border-white/10">
                          {currentReel.cue.vi}
                        </p>
                      )}

                      {reelWordFocus && (() => {
                        const focusedAlreadySaved = savedWordSet.has(reelWordFocus.toLowerCase());
                        return (
                          <div className="rounded-xl bg-[#111827]/95 border border-[#60A5FA]/35 p-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] font-bold text-white">
                                {reelWordFocus}{' '}
                                <span className="font-mono text-[#60A5FA] font-medium">
                                  {focusedGlossary?.phonetic || getWordIpa(reelWordFocus)}
                                </span>
                              </p>
                              <p className="text-[14px] text-[#FBBF24] truncate">
                                {focusedGlossary?.meaningVi || currentReel.cue.vi || 'Chạm Lưu để thêm vào Sổ từ'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setDictAccent('US');
                                  speakEnglishWord(reelWordFocus, playbackRate, { onError: onNoVoice }, 'US');
                                }}
                                aria-label="Nghe phát âm Anh-Mỹ"
                                className="min-h-[34px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[12px] font-semibold cursor-pointer"
                              >
                                US
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDictAccent('UK');
                                  speakEnglishWord(reelWordFocus, playbackRate, { onError: onNoVoice }, 'UK');
                                }}
                                aria-label="Nghe phát âm Anh-Anh"
                                className="min-h-[34px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[12px] font-semibold cursor-pointer"
                              >
                                UK
                              </button>
                              <button
                                type="button"
                                disabled={focusedAlreadySaved}
                                onClick={() => {
                                  playCorrectSfx();
                                  setVideoCombo((c) => c + 1);
                                  onSaveVocabToDeck({
                                    lang: 'en',
                                    word: focusedGlossary?.word ?? reelWordFocus,
                                    phonetic: focusedGlossary?.phonetic || getWordIpa(reelWordFocus),
                                    partOfSpeech: focusedGlossary?.partOfSpeech ?? 'từ vựng',
                                    meaningVi: focusedGlossary?.meaningVi ?? currentReel.cue.vi,
                                    exampleEn: currentReel.cue.en,
                                    exampleVi: currentReel.cue.vi,
                                    imageUrl: '',
                                    confidence: 1,
                                    originalWord: focusedGlossary?.word ?? reelWordFocus,
                                    originalMeaningVi: focusedGlossary?.meaningVi ?? currentReel.cue.vi,
                                    wordbookId: targetWordbookId,
                                    sourceType: 'video',
                                    sourceTitle: currentReel.video.titleVi,
                                  });
                                }}
                                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  focusedAlreadySaved
                                    ? 'bg-[#34D399]/20 text-[#34D399] cursor-default'
                                    : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                                }`}
                              >
                                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{focusedAlreadySaved ? 'Đã lưu' : `Lưu "${reelWordFocus}"`}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Bottom Action Bar inside Reel */}
                    <div className="relative z-10 flex items-center justify-between gap-2 pt-3 border-t border-white/15">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSfx();
                          setVideoCombo((c) => c + 1);
                          speakEnglishWord(currentReel.cue.en, playbackRate, { onError: onNoVoice }, dictAccent);
                        }}
                        className="min-h-[42px] px-3 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white text-[14px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
                        <span>Nghe</span>
                      </button>

                      <button
                        type="button"
                        disabled={isReelWordSaved}
                        onClick={() => {
                          const hit = lookupWordInstant(keyCandidate) ?? lookupLocalVideoGlossary(keyCandidate);
                          playCorrectSfx();
                          setVideoCombo((c) => c + 1);
                          onSaveVocabToDeck({
                            lang: 'en',
                            word: hit?.word ?? keyCandidate,
                            phonetic: hit?.phonetic || getWordIpa(keyCandidate),
                            partOfSpeech: hit?.partOfSpeech ?? 'từ vựng',
                            meaningVi: hit?.meaningVi ?? currentReel.cue.vi,
                            exampleEn: currentReel.cue.en,
                            exampleVi: currentReel.cue.vi,
                            imageUrl: '',
                            confidence: 1,
                            originalWord: hit?.word ?? keyCandidate,
                            originalMeaningVi: hit?.meaningVi ?? currentReel.cue.vi,
                            wordbookId: targetWordbookId,
                            sourceType: 'video',
                            sourceTitle: currentReel.video.titleVi,
                          });
                        }}
                        className={`min-h-[42px] flex-1 min-w-0 px-3 py-2 rounded-xl text-[14px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                          isReelWordSaved
                            ? 'bg-[#FBBF24]/20 text-[#FBBF24] cursor-default'
                            : 'bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0F172A]'
                        }`}
                      >
                        <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {isReelWordSaved ? `Đã bắt "${keyCandidate}"` : `Bắt "${keyCandidate}" (+15 XP)`}
                        </span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Clip trước"
                          onClick={() => {
                            playTapSfx();
                            setReelWordFocus(null);
                            setShortsYtPlaying(false);
                            setReelIndex((i) => (i - 1 + reelItems.length) % reelItems.length);
                          }}
                          className="min-w-[40px] min-h-[40px] rounded-xl bg-white/12 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                        >
                          <ChevronUp className="w-5 h-5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="Clip tiếp theo"
                          onClick={() => {
                            playTapSfx();
                            setReelWordFocus(null);
                            setShortsYtPlaying(false);
                            setVideoCombo((c) => c + 1);
                            setReelIndex((i) => (i + 1) % reelItems.length);
                          }}
                          className="min-w-[40px] min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <ChevronDown className="w-5 h-5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3 bg-[#111827] border-t border-white/10 flex items-center justify-between gap-2 text-[14px]">
                    <span className="text-white/75 truncate tabular-nums">
                      Clip {safeIdx + 1}/{reelItems.length} · {currentReel.video.titleVi}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShortsYtPlaying(false);
                        setHubMode('cinema');
                        openVideo(currentReel.video);
                      }}
                      className="text-[#60A5FA] font-semibold whitespace-nowrap hover:underline cursor-pointer"
                    >
                      Mở full 5 bước →
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {hubMode === 'cinema' && (
          <div className="space-y-4">
            {/* Featured Hero Banner (matching Screenshot 1) */}
            {spotlightVideo &&
              searchQuery.trim() === '' &&
              channelFilter === 'all' &&
              levelFilter === 'all' && (
                <button
                  type="button"
                  onClick={() => openVideo(spotlightVideo)}
                  className="group relative w-full aspect-[16/9] sm:aspect-[21/9] rounded-2xl overflow-hidden bg-[#090D16] text-left cursor-pointer block shadow-md"
                >
                  <img
                    src={spotlightVideo.coverImageUrl}
                    alt={spotlightVideo.titleEn || spotlightVideo.titleVi}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 flex items-end justify-between gap-4 text-white">
                    <div className="space-y-1.5 min-w-0">
                      <h2 className="font-display-serif text-[18px] sm:text-[24px] font-bold leading-snug line-clamp-2 [text-wrap:balance]">
                        {spotlightVideo.titleEn || spotlightVideo.titleVi}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-[12px] sm:text-[13px] font-medium text-white/90">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#2563EB] text-white text-[11px] font-bold">
                          {spotlightVideo.level}
                        </span>
                        <span>{spotlightVideo.channelVi}</span>
                        <span aria-hidden="true">·</span>
                        <span className="px-2 py-0.5 rounded bg-[#0284C7] text-white text-[11px] font-semibold">
                          Sub song ngữ
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-black/75 text-white text-[12px] font-semibold tabular-nums shrink-0">
                      {formatPlaybackTime(spotlightVideo.durationSec)}
                    </span>
                  </div>
                </button>
              )}

            {/* Prominent Light-Blue "Search video on YouTube" Banner (matching Screenshot 1) */}
            <div className="rounded-2xl bg-[#E0F2FE] dark:bg-[#0F2942] border border-[#BAE6FD] dark:border-[#1E4976] overflow-hidden">
              {!showYoutubeSearchBox && !quickYtUrl && !ytSearchLoading && !ytSearchQueryLabel ? (
                <button
                  type="button"
                  onClick={() => setShowYoutubeSearchBox(true)}
                  className="w-full min-h-[58px] px-4 py-3 flex items-center justify-center gap-2.5 text-[#0F172A] dark:text-white font-semibold text-[16px] sm:text-[17px] cursor-pointer hover:bg-[#BAE6FD]/50 dark:hover:bg-[#1E4976]/50 transition-colors"
                >
                  <span>Tìm video trên</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#0F172A] dark:text-white">
                    <span className="inline-flex items-center justify-center w-7 h-5 rounded-[5px] bg-[#FF0000] text-white">
                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                    </span>
                    <span>YouTube</span>
                  </span>
                </button>
              ) : (
                <div className="p-3.5 sm:p-4 space-y-2.5 bg-white/90 dark:bg-[#0F172A]/95">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search
                        className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <label htmlFor="quick-yt-url" className="sr-only">
                        Tìm video YouTube bằng tên, bài hát hoặc chủ đề để học song ngữ
                      </label>
                      <input
                        id="quick-yt-url"
                        type="search"
                        autoFocus
                        value={quickYtUrl}
                        onChange={(e) => {
                          const val = e.target.value;
                          setQuickYtUrl(val);
                          if (/^https?:\/\//i.test(val.trim()) || extractSafeYouTubeId(val.trim())) {
                            setSearchQuery('');
                          } else {
                            setSearchQuery(val);
                          }
                          if (!val.trim()) {
                            setYtSearchQueryLabel('');
                            setYtSearchResults([]);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && quickYtUrl.trim()) {
                            e.preventDefault();
                            void handleQuickYoutubeSubmit();
                          }
                        }}
                        placeholder="Tìm video, TED Talk, bài hát hoặc dán link YouTube..."
                        className="w-full min-h-[44px] pl-10 pr-9 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] text-[15px] focus:outline-2 focus:outline-[#2563EB]"
                      />
                      <button
                        type="button"
                        aria-label="Đóng thanh tìm YouTube"
                        onClick={() => {
                          setQuickYtUrl('');
                          setSearchQuery('');
                          setYtSearchQueryLabel('');
                          setYtSearchResults([]);
                          setShowYoutubeSearchBox(false);
                        }}
                        className="min-w-[36px] min-h-[44px] flex items-center justify-center absolute right-0.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={!quickYtUrl.trim() || ytSearchLoading}
                      onClick={() => void handleQuickYoutubeSubmit()}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shrink-0 transition-colors"
                    >
                      {extractSafeYouTubeId(quickYtUrl.trim()) ? (
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      ) : (
                        <Search className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {ytSearchLoading
                          ? 'Đang tìm...'
                          : extractSafeYouTubeId(quickYtUrl.trim())
                            ? 'Mở xem ngay'
                            : 'Tìm trên YouTube'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    <span>Gợi ý:</span>
                    {[
                      { label: 'TED Talks', q: 'TED talk English' },
                      { label: 'BBC Learning English', q: 'BBC learning english' },
                      { label: 'Podcast', q: 'English podcast conversation' },
                      { label: 'IELTS Speaking', q: 'IELTS speaking band 8 interview' },
                    ].map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          setQuickYtUrl(sample.q);
                          setSearchQuery(sample.q);
                          void handleQuickYoutubeSubmit(sample.q);
                        }}
                        className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>

                  {(ytSearchLoading || ytSearchQueryLabel) && (() => {
                    const qLow = ytSearchQueryLabel.trim().toLowerCase();
                    const matchedLocal = qLow
                      ? allVideos.filter(
                          (v) =>
                            v.titleVi.toLowerCase().includes(qLow) ||
                            v.titleEn.toLowerCase().includes(qLow) ||
                            v.channelVi.toLowerCase().includes(qLow),
                        )
                      : [];
                    const localYtIds = new Set(
                      matchedLocal.map((v) => v.youtubeId).filter(Boolean),
                    );
                    const remoteFiltered = ytSearchResults.filter(
                      (item) => !localYtIds.has(item.videoId),
                    );

                    return (
                      <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-[14px]">
                          <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                            {ytSearchLoading
                              ? `Đang tìm "${ytSearchQueryLabel}" trên YouTube...`
                              : `Kết quả cho "${ytSearchQueryLabel}" (${matchedLocal.length + remoteFiltered.length} video)`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setYtSearchQueryLabel('');
                              setYtSearchResults([]);
                            }}
                            className="text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] text-[13px] font-semibold cursor-pointer"
                          >
                            Đóng
                          </button>
                        </div>

                        {!ytSearchLoading &&
                        matchedLocal.length === 0 &&
                        remoteFiltered.length === 0 ? (
                          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] py-2">
                            Không tìm thấy video khớp từ khóa này. Thử từ khóa tiếng Anh khác nhé.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
                            {matchedLocal.map((vid) => (
                              <button
                                key={`srch-loc-${vid.id}`}
                                type="button"
                                onClick={() => {
                                  setYtSearchQueryLabel('');
                                  setYtSearchResults([]);
                                  openVideo(vid);
                                }}
                                className="rounded-xl border border-[#2563EB]/35 dark:border-[#60A5FA]/35 bg-[#F8FAFC] dark:bg-[#0F172A] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] p-2 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                              >
                                <img
                                  src={vid.coverImageUrl}
                                  alt={vid.titleVi}
                                  referrerPolicy="no-referrer"
                                  className="w-24 aspect-video rounded-lg object-cover shrink-0 bg-[#090D16]"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-[#2563EB] text-white text-[10px] font-semibold">
                                    Song ngữ sẵn có
                                  </span>
                                  <p className="text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9] line-clamp-2 leading-snug">
                                    {vid.titleEn || vid.titleVi}
                                  </p>
                                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate tabular-nums">
                                    {vid.channelVi} · {formatPlaybackTime(vid.durationSec)}
                                  </p>
                                </div>
                              </button>
                            ))}

                            {remoteFiltered.map((item) => (
                              <button
                                key={`srch-yt-${item.videoId}`}
                                type="button"
                                onClick={() => void openYoutubeByUrlOrId(item.videoId, item)}
                                className="rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB]/45 dark:hover:border-[#60A5FA]/45 hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] p-2 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                              >
                                <img
                                  src={item.thumbnailUrl}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="w-24 aspect-video rounded-lg object-cover shrink-0 bg-[#090D16]"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                      item.isTedTalk
                                        ? 'bg-[#059669] text-white'
                                        : 'bg-[#2563EB]/12 dark:bg-[#60A5FA]/15 text-[#2563EB] dark:text-[#60A5FA]'
                                    }`}
                                  >
                                    {item.isTedTalk
                                      ? 'TED · Mở xem ngay'
                                      : 'YouTube · Mở xem ngay'}
                                  </span>
                                  <p className="text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9] line-clamp-2 leading-snug">
                                    {item.title}
                                  </p>
                                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate tabular-nums">
                                    {item.author} · {item.durationText}
                                  </p>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
          )}
        </header>

        {/* Recently Watched Shelf */}
        {hubMode === 'cinema' &&
          recentVideoIds.length > 0 &&
          searchQuery.trim() === '' &&
          channelFilter === 'all' &&
          levelFilter === 'all' && (() => {
            const recentList = recentVideoIds
              .map((id) => allVideos.find((v) => v.id === id))
              .filter((v): v is VideoLesson => Boolean(v));
            if (recentList.length === 0) return null;
            return (
              <div className="space-y-2">
                <h2 className="font-display-serif text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Đã xem gần đây
                </h2>
                <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
                  {recentList.map((vid) => (
                    <button
                      key={`recent-${vid.id}`}
                      type="button"
                      onClick={() => openVideo(vid)}
                      className="w-[168px] sm:w-[210px] text-left group cursor-pointer shrink-0 flex flex-col space-y-1.5"
                    >
                      <div className="relative aspect-video rounded-xl overflow-hidden bg-[#090D16] border border-[var(--border-hairline)]">
                        <img
                          src={vid.coverImageUrl}
                          alt={vid.titleVi}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[11px] font-semibold tabular-nums">
                          {formatPlaybackTime(vid.durationSec)}
                        </div>
                      </div>
                      <p className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] line-clamp-1 group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                        {vid.titleVi}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

        {/* Single Clean Category & Level Toolbar */}
        {hubMode === 'cinema' && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div
              role="group"
              aria-label="Lọc theo chủ đề video"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 lg:overflow-visible lg:flex-wrap flex-1 min-w-0"
            >
              {CHANNEL_FILTERS.filter((ch) => ch.id !== 'custom' || customVideos.length > 0).map((ch) => {
                const active = channelFilter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChannelFilter(ch.id)}
                    aria-pressed={active}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#2563EB] text-white'
                        : 'border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8] hover:border-[#2563EB]/45 dark:hover:border-[#60A5FA]/45 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    {ch.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Lọc video theo trình độ"
              className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#0F172A] border border-[var(--border-hairline)] shrink-0 self-start sm:self-auto"
            >
              {(['all', 'A1', 'A2', 'B1', 'B2'] as const).map((lvl) => {
                const active = levelFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    aria-pressed={active}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#FFFFFF] dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    {lvl === 'all' ? 'Mọi cấp' : lvl}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Clean 3-Column Gallery */}
        {hubMode === 'cinema' && (filteredVideos.length === 0 ? (
          <div className="studio-card rounded-2xl p-8 text-center space-y-3">
            <p className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Không tìm thấy video khớp bộ lọc hiện tại
            </p>
            <button
              type="button"
              onClick={() => {
                setQuickYtUrl('');
                setSearchQuery('');
                setChannelFilter('all');
                setLevelFilter('all');
              }}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold cursor-pointer transition-colors"
            >
              Xem tất cả {allVideos.length} video
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              <span className="font-display-serif text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                Thư viện bài học ({filteredVideos.length} bài)
              </span>
              <span className="text-[13px] tabular-nums">
                YouTube Gốc: {filteredVideos.filter((v) => Boolean(v.youtubeId)).length} · Hội thoại Audio: {filteredVideos.filter((v) => !v.youtubeId).length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVideos.map((video) => {
                const done = completedVideoIds.includes(video.id);
                const previewVocab = extractVideoKeyVocabulary(
                  video.cues,
                  lookupLocalVideoGlossary,
                  2,
                );
                return (
                  <div key={video.id} className="relative group">
                    <button
                      type="button"
                      onClick={() => openVideo(video)}
                      className="w-full h-full rounded-2xl studio-card text-left overflow-hidden hover:border-[#2563EB]/50 dark:hover:border-[#60A5FA]/50 transition-colors cursor-pointer flex flex-col"
                    >
                      <div className="relative w-full aspect-video bg-[#090D16] overflow-hidden">
                        <img
                          src={video.coverImageUrl}
                          alt={video.titleVi}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-semibold">
                          {video.level}
                        </div>
                        <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[12px] font-semibold tabular-nums">
                          {formatPlaybackTime(video.durationSec)}
                        </div>
                      </div>

                      <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h2 className="font-display-serif text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug line-clamp-2 group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                              {video.titleVi}
                            </h2>
                            {done && (
                              <CheckCircle2
                                className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-1"
                                aria-label="Đã hoàn thành"
                              />
                            )}
                          </div>
                          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2">
                            {video.descriptionVi}
                          </p>
                        </div>

                        <div className="space-y-1 pt-1">
                          {previewVocab.length > 0 && (
                            <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                              {previewVocab.map((item, idx) => (
                                <span key={item.word}>
                                  {idx > 0 && <span className="text-[#94A3B8] mx-1">·</span>}
                                  <strong className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                    {item.word}
                                  </strong>{' '}
                                  <span className="font-mono text-[#2563EB] dark:text-[#60A5FA]">
                                    {lookupLocalVideoGlossary(item.word)?.phonetic || getWordIpa(item.word)}
                                  </span>
                                </span>
                              ))}
                            </p>
                          )}
                          <p className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                            {video.youtubeId ? 'YouTube' : 'Audio'} · {video.channelVi} · {video.cues.length} câu
                          </p>
                        </div>
                      </div>
                    </button>
                    {video.isCustom && onRemoveCustomVideo && (
                      <button
                        type="button"
                        aria-label={`Xóa video ${video.titleVi}`}
                        onClick={() => {
                          if (selectedVideoId === video.id) handleClosePlayer();
                          onRemoveCustomVideo(video.id);
                        }}
                        className="absolute top-2.5 right-2.5 z-10 min-w-[30px] min-h-[30px] rounded-lg bg-black/75 hover:bg-[#E11D48] text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Saved Video Sentence Notes Across All Videos */}
        {showAllNotesModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="all-notes-title"
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] p-5 space-y-4 shadow-xl max-h-[85dvh] flex flex-col">
              <div className="flex items-center justify-between gap-3">
                <h2
                  id="all-notes-title"
                  className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  Câu hay đã ghim ({videoNotes.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAllNotesModal(false)}
                  aria-label="Đóng sổ ghi chú"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-y-auto divide-y divide-[var(--border-hairline)] pr-1 flex-1">
                {videoNotes.length === 0 ? (
                  <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8] text-center py-8">
                    Chưa có câu ghi chú nào. Khi xem video, bấm nút <strong>+</strong> cạnh câu thoại để lưu câu tâm đắc.
                  </p>
                ) : (
                  videoNotes.map((note) => {
                    const sourceVid = allVideos.find((v) => v.id === note.videoId);
                    return (
                      <div
                        key={note.id}
                        className="py-3 first:pt-0 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] truncate tabular-nums">
                            {sourceVid?.titleVi || 'Video YouTube'} · {formatPlaybackTime(note.startSec)}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {sourceVid && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowAllNotesModal(false);
                                  openVideo(sourceVid);
                                  pendingSeekRef.current = note.startSec;
                                  setCurrentTime(note.startSec);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#2563EB]/10 dark:bg-[#60A5FA]/15 text-[#2563EB] dark:text-[#60A5FA] text-[12px] font-semibold cursor-pointer"
                              >
                                Xem đoạn này
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label="Xóa câu ghi chú"
                              onClick={() =>
                                setVideoNotes((prev) => prev.filter((n) => n.id !== note.id))
                              }
                              className="p-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#E11D48] dark:hover:text-[#FB7185] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {note.en}
                        </p>
                        {note.vi && (
                          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">{note.vi}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // =========================================================================
  // INTERACTIVE eJOY 5-STEP VIDEO PLAYER VIEW
  // =========================================================================
  const definedAlreadySaved = definedWord
    ? isCardInDeck(cards, definedWord.word, 'en')
    : false;

  const quizCue = activeVideo.cues[quizCueIdx % activeVideo.cues.length];
  const quizCloze = buildListeningCloze(
    quizCue.en,
    activeVideo.cues.flatMap((c) => c.en.match(/[A-Za-z]{4,}/g) ?? []),
  );

  const shadowCue = activeVideo.cues[shadowCueIdx % activeVideo.cues.length];
  const shadowDiff = shadowTranscript.trim()
    ? compareEnglishSentences(shadowCue.en, shadowTranscript)
    : null;

  const roleCue = activeVideo.cues[roleCueIdx % activeVideo.cues.length];
  const isUserRoleTurn =
    speakers.length <= 1 || !roleCue.speaker || roleCue.speaker === roleSpeaker;
  const roleDiff =
    roleChecked && roleInput.trim() ? compareEnglishSentences(roleCue.en, roleInput) : null;

  const writeCue = activeVideo.cues[writeCueIdx % activeVideo.cues.length];
  const writeDiff = writeChecked ? compareEnglishSentences(writeCue.en, writeInput) : null;

  const isLiveGuideOnly =
    activeVideo.cues.length === 1 && activeVideo.cues[0]?.id === 'live-guide-1';

  const seekPlaybackTo = (sec: number, autoPlay = false) => {
    const safeSec = Math.max(0, Math.min(sec, Math.max(effectiveDurationSec, sec)));
    lastSpokenCueRef.current = null;
    lastAutoPausedCueIdRef.current = null;
    setAutoPausedCueLabel(false);
    setCurrentTime(safeSec);
    if (useYoutubeEmbed && !ytApiFallback) {
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.seekTo(safeSec, true);
          lastMonotonicYtRef.current = safeSec;
          ytClockRef.current = {
            ytTime: safeSec,
            perfMs: performance.now(),
            playing: autoPlay || isPlaying,
          };
          if (autoPlay) {
            ytPlayerRef.current.playVideo();
            setIsPlaying(true);
          }
        } catch {
          pendingSeekRef.current = safeSec;
          if (autoPlay) pendingPlayRef.current = true;
        }
      } else {
        pendingSeekRef.current = safeSec;
        if (autoPlay) pendingPlayRef.current = true;
      }
    } else if (autoPlay) {
      setIsPlaying(true);
    }
  };

  const renderAlignedTranscriptEnglish = (cue: SubtitleCue, isActive: boolean) => {
    const tokens = tokenizeReadingPassage(cue.en);
    const activeWordsClass =
      subFontSize === 'lg'
        ? 'text-[19px] sm:text-[21px]'
        : subFontSize === 'sm'
          ? 'text-[15px] sm:text-[16px]'
          : 'text-[17px] sm:text-[18px]';
    const inactiveWordsClass =
      subFontSize === 'lg'
        ? 'text-[17px] sm:text-[18px]'
        : subFontSize === 'sm'
          ? 'text-[14px]'
          : 'text-[15px] sm:text-[16px]';

    if (isActive && showSubIpa) {
      return (
        <div className="flex flex-wrap items-end gap-x-1.5 gap-y-1.5 leading-snug">
          {tokens.map((tok, idx) => {
            if (!tok.isWord) {
              const trimmed = tok.text.trim();
              if (!trimmed) return null;
              if (idx > 0 && tokens[idx - 1]?.isWord) return null;
              return (
                <span
                  key={`sep-${cue.id}-${idx}`}
                  className={`${activeWordsClass} font-medium text-[#F5B82E]`}
                >
                  {trimmed}
                </span>
              );
            }
            const cleanToken = tok.text.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
            const lowerToken = cleanToken.toLowerCase();
            const wordIpa = getWordIpa(cleanToken).replace(/^\/|\/$/g, '');
            const isSelected =
              (selectedTapToken && lowerToken === selectedTapToken.toLowerCase()) ||
              (phraseMode && phraseTokens.some((pt) => pt.toLowerCase() === lowerToken));
            const nextTok = tokens[idx + 1];
            const trailingPunct = nextTok && !nextTok.isWord ? nextTok.text.trim() : '';

            return (
              <span
                key={`tok-${cue.id}-${idx}`}
                className="inline-flex flex-col items-start"
              >
                <span className="text-[11px] sm:text-[12px] font-mono text-[#3B82F6] leading-tight whitespace-nowrap select-none">
                  {wordIpa || '\u00A0'}
                </span>
                <span className="inline-flex items-baseline whitespace-nowrap">
                  <button
                    type="button"
                    data-word-tap="true"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      void handleTapWord(tok.text, cue.en, ev);
                    }}
                    className={`inline text-left ${activeWordsClass} font-medium leading-tight rounded-[4px] transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#FACC15] text-[#000000] px-1'
                        : 'text-[#F5B82E] hover:bg-white/12'
                    }`}
                  >
                    {tok.text}
                  </button>
                  {trailingPunct && (
                    <span className={`${activeWordsClass} font-medium text-[#F5B82E] select-none`}>
                      {trailingPunct}
                    </span>
                  )}
                </span>
              </span>
            );
          })}
        </div>
      );
    }

    return (
      <div
        className={`leading-snug ${
          isActive ? `${activeWordsClass} font-medium text-[#F5B82E]` : `${inactiveWordsClass} text-[#9A7B2C]`
        }`}
      >
        {tokens.map((tok, idx) => {
          if (!tok.isWord) {
            return <span key={`sep-plain-${cue.id}-${idx}`}>{tok.text}</span>;
          }
          const cleanToken = tok.text.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
          const lowerToken = cleanToken.toLowerCase();
          const isSelected =
            (selectedTapToken && lowerToken === selectedTapToken.toLowerCase()) ||
            (phraseMode && phraseTokens.some((pt) => pt.toLowerCase() === lowerToken));
          return (
            <button
              key={`tok-plain-${cue.id}-${idx}`}
              type="button"
              data-word-tap="true"
              onClick={(ev) => {
                ev.stopPropagation();
                void handleTapWord(tok.text, cue.en, ev);
              }}
              className={`inline px-0 rounded-[4px] transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#FACC15] text-[#000000] px-0.5'
                  : isActive
                    ? 'text-[#F5B82E] hover:bg-white/12'
                    : 'text-[#9A7B2C] hover:text-[#F5B82E]'
              }`}
            >
              {tok.text}
            </button>
          );
        })}
      </div>
    );
  };

  // =========================================================================
  // SCREEN 2: VIDEO DETAIL HUB (Matching eJOY Screenshot 2)
  // =========================================================================
  if (videoScreen === 'detail') {
    const isFav = favoriteVideoIds.includes(activeVideo.id);
    const detailVocabStats = computeReadingFamiliarity(
      activeVideo.cues.map((c) => ({ en: c.en })),
      savedWordSet,
      masteredWordSet,
    );
    const knownPct =
      detailVocabStats.uniqueWords > 0
        ? Math.round(
            ((detailVocabStats.masteredCount + detailVocabStats.savedCount) /
              detailVocabStats.uniqueWords) *
              100,
          )
        : 0;

    return (
      <section
        aria-labelledby="player-video-title"
        className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-3rem)] max-w-4xl mx-auto w-full pb-8"
      >
        <div className="bg-white dark:bg-[#111827] md:mt-4 md:rounded-3xl md:border md:border-[var(--border-hairline)] overflow-hidden shadow-sm">
          {/* Top 16:9 Preview Header */}
          <div className="relative w-full aspect-video bg-[#090D16] overflow-hidden">
            <img
              src={activeVideo.coverImageUrl}
              alt={activeVideo.titleEn || activeVideo.titleVi}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/45" />

            {/* Top Overlay Actions */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleClosePlayer}
                aria-label="Quay lại thư viện Video"
                className="min-w-[40px] min-h-[40px] rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-6 h-6" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onAddCustomVideo(activeVideo);
                    onNotifyInfo('Đã lưu video vào danh sách học của bạn.');
                  }}
                  aria-label="Lưu video vào thư mục"
                  className="min-w-[38px] min-h-[38px] rounded-full bg-black/45 hover:bg-black/65 text-[#60A5FA] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <FolderPlus className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFavoriteVideoIds((prev) =>
                      prev.includes(activeVideo.id)
                        ? prev.filter((x) => x !== activeVideo.id)
                        : [...prev, activeVideo.id],
                    )
                  }
                  aria-label={isFav ? 'Bỏ yêu thích video' : 'Yêu thích video'}
                  className="min-w-[38px] min-h-[38px] rounded-full bg-black/45 hover:bg-black/65 text-[#60A5FA] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Heart
                    className={`w-5 h-5 ${isFav ? 'fill-current text-[#F43F5E]' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = activeVideo.youtubeId
                      ? `https://www.youtube.com/watch?v=${activeVideo.youtubeId}`
                      : window.location.href;
                    void navigator.clipboard?.writeText(shareUrl);
                    onNotifyInfo('Đã sao chép liên kết video.');
                  }}
                  aria-label="Chia sẻ video"
                  className="min-w-[38px] min-h-[38px] rounded-full bg-black/45 hover:bg-black/65 text-[#60A5FA] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Share2 className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Centered Crisp Play Button */}
            <button
              type="button"
              onClick={() => {
                playTapSfx();
                pendingPlayRef.current = true;
                setStepMode('watch');
                setVideoScreen('player');
              }}
              aria-label="Bắt đầu xem video và học phụ đề"
              className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-white/90 hover:bg-white text-[#0F172A] flex items-center justify-center shadow-2xl cursor-pointer transition-transform active:scale-95"
            >
              <Play className="w-7 h-7 fill-current ml-0.5" aria-hidden="true" />
            </button>

            {/* Bottom CC + Duration */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-[13px] font-semibold">
              <span className="px-2 py-0.5 rounded bg-black/65 uppercase tracking-wider text-[11px]">
                CC
              </span>
              <span className="px-2 py-0.5 rounded bg-black/75 tabular-nums">
                {formatPlaybackTime(effectiveDurationSec)}
              </span>
            </div>
          </div>

          {/* Title & Description */}
          <div className="px-4 sm:px-6 pt-4 pb-3 space-y-1.5">
            <h1
              id="player-video-title"
              className="text-[20px] sm:text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug"
            >
              {activeVideo.titleEn || activeVideo.titleVi}
            </h1>
            <p className="text-[14px] text-[#475569] dark:text-[#94A3B8] line-clamp-2">
              {activeVideo.channelVi} · {activeVideo.titleVi}
            </p>
          </div>

          {/* 3 Clean Underline Tabs: Fluency | Vocab Analytics | Vocab (N) */}
          <div
            role="tablist"
            aria-label="Chi tiết bài học video"
            className="grid grid-cols-3 border-b border-[var(--border-hairline)] px-2 sm:px-4"
          >
            {(
              [
                { id: 'fluency', label: 'Fluency' },
                { id: 'analytics', label: 'Vocab Analytics' },
                { id: 'vocab', label: `Vocab (${keyVocabulary.length})` },
              ] as const
            ).map((t) => {
              const active = detailTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDetailTab(t.id)}
                  className={`min-h-[44px] px-2 py-2 text-[14px] sm:text-[15px] font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          <div className="p-4 sm:p-6 space-y-6">
            {detailTab === 'fluency' && (
              <>
                {/* Full video range-preview card (matching Screenshot 2) */}
                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    pendingPlayRef.current = true;
                    setStepMode('watch');
                    setVideoScreen('player');
                  }}
                  className="w-full text-left rounded-2xl border border-[var(--border-hairline)] bg-white dark:bg-[#0F172A] p-3.5 shadow-sm hover:border-[#2563EB]/50 transition-colors cursor-pointer space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Full video
                    </span>
                    <div className="flex items-center gap-2 text-[#64748B]">
                      <span className="w-7 h-7 rounded-full border border-[#BAE6FD] bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                        <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span className="w-7 h-7 rounded-full border border-[#FED7AA] bg-[#FFF7ED] text-[#EA580C] flex items-center justify-center">
                        <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span className="w-7 h-7 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] text-[#7C3AED] flex items-center justify-center">
                        <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <span className="w-7 h-7 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>

                  {/* Filmstrip Trim Preview with Yellow Handles */}
                  <div className="relative h-14 rounded-lg overflow-hidden border-y-2 border-[#FACC15] bg-[#090D16] flex items-stretch">
                    <span className="w-3.5 bg-[#FACC15] text-[#0F172A] flex items-center justify-center text-[10px] font-bold shrink-0">
                      ||
                    </span>
                    <div className="flex-1 grid grid-cols-3 overflow-hidden">
                      {[0, 1, 2].map((stripIdx) => (
                        <img
                          key={stripIdx}
                          src={activeVideo.coverImageUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ))}
                    </div>
                    <span className="w-3.5 bg-[#FACC15] text-[#0F172A] flex items-center justify-center text-[10px] font-bold shrink-0">
                      ||
                    </span>
                  </div>
                </button>

                {/* LEARNING STEPS 5-Step Row (matching Screenshot 2) */}
                <div className="space-y-3">
                  <h2 className="text-[14px] font-semibold tracking-wide text-[#475569] dark:text-[#94A3B8] uppercase">
                    LEARNING STEPS
                  </h2>
                  <div className="flex items-center justify-between gap-1 overflow-x-auto pb-1">
                    {(
                      [
                        { id: 'watch', label: 'Listen', icon: Headphones, autoPlay: true },
                        { id: 'quiz', label: 'Quiz', icon: Gamepad2, autoPlay: false },
                        { id: 'shadow', label: 'Shadow', icon: Mic, autoPlay: false },
                        { id: 'write', label: 'Write', icon: PenLine, autoPlay: false },
                        { id: 'roleplay', label: 'Role play', icon: Users, autoPlay: false },
                      ] as const
                    ).map((step, idx, arr) => {
                      const Icon = step.icon;
                      return (
                        <div key={step.id} className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              playTapSfx();
                              stopSpeaking();
                              pendingPlayRef.current = step.autoPlay;
                              setStepMode(step.id);
                              setVideoScreen('player');
                            }}
                            className="flex flex-col items-center gap-2 group cursor-pointer"
                          >
                            <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-sm group-hover:border-[#2563EB] group-hover:text-[#2563EB] text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center transition-colors">
                              <Icon className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                            </span>
                            <span className="text-[13px] font-medium text-[#334155] dark:text-[#CBD5E1] group-hover:text-[#2563EB]">
                              {step.label}
                            </span>
                          </button>
                          {idx < arr.length - 1 && (
                            <ArrowRight
                              className="w-3.5 h-3.5 text-[#94A3B8] mb-5 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {detailTab === 'analytics' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Độ quen từ vựng trong video
                    </span>
                    <span className="text-[15px] font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                      {knownPct}% đã biết
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#059669] dark:bg-[#34D399] transition-all"
                      style={{ width: `${knownPct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
                    <div className="rounded-xl bg-white dark:bg-[#111827] p-3 border border-[var(--border-hairline)]">
                      <p className="text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {detailVocabStats.unknownCount}
                      </p>
                      <p className="text-[12px] text-[#64748B]">Từ mới</p>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#111827] p-3 border border-[var(--border-hairline)]">
                      <p className="text-[20px] font-bold text-[#D97706] dark:text-[#FBBF24]">
                        {detailVocabStats.savedCount}
                      </p>
                      <p className="text-[12px] text-[#64748B]">Đang học</p>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#111827] p-3 border border-[var(--border-hairline)]">
                      <p className="text-[20px] font-bold text-[#059669] dark:text-[#34D399]">
                        {detailVocabStats.masteredCount}
                      </p>
                      <p className="text-[12px] text-[#64748B]">Thành thạo</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSaveAllKeyVocab}
                    disabled={keyVocabulary.length === 0}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer"
                  >
                    Lưu toàn bộ {keyVocabulary.length} từ khóa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      pendingPlayRef.current = true;
                      setStepMode('watch');
                      setVideoScreen('player');
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer"
                  >
                    Vào xem &amp; tra từng từ →
                  </button>
                </div>
              </div>
            )}

            {detailTab === 'vocab' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={keyVocabulary.length < 2}
                    onClick={() => {
                      playTapSfx();
                      setVocabQuizActive((v) => !v);
                      setVocabQuizChoice(null);
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      vocabQuizActive
                        ? 'bg-[#0F172A] dark:bg-[#F1F5F9] text-white dark:text-[#0F172A]'
                        : 'border border-[#2563EB]/40 text-[#2563EB] dark:text-[#60A5FA]'
                    }`}
                  >
                    <Zap className="w-4 h-4" aria-hidden="true" />
                    <span>{vocabQuizActive ? 'Xem danh sách' : 'Ôn nhanh từ video'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAllKeyVocab}
                    disabled={keyVocabulary.length === 0}
                    className="duo-btn-blue min-h-[40px] px-3.5 py-1.5 rounded-xl disabled:opacity-45 text-[14px] font-semibold cursor-pointer"
                  >
                    Lưu tất cả vào Sổ từ
                  </button>
                </div>

                {vocabQuizActive && vocabQuizQuestion ? (
                  <div className="rounded-xl border border-[#2563EB]/30 bg-[#F8FAFC] dark:bg-[#0F172A] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                      <span className="text-[#2563EB] tabular-nums">
                        Câu {(vocabQuizIdx % keyVocabulary.length) + 1}/{keyVocabulary.length}
                      </span>
                      <span className="text-[#D97706] tabular-nums">
                        Đúng: {vocabQuizScore} · Combo x{vocabQuizCombo}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {vocabQuizQuestion.target.word}
                        </p>
                        <p className="text-[14px] font-mono text-[#2563EB]">
                          {vocabQuizQuestion.phonetic}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Nghe phát âm ${vocabQuizQuestion.target.word}`}
                        onClick={() =>
                          speakEnglishWord(vocabQuizQuestion.target.word, playbackRate, {
                            onError: onNoVoice,
                          })
                        }
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="space-y-2">
                      {vocabQuizQuestion.options.map((opt) => {
                        const chosen = vocabQuizChoice === opt;
                        const isRight = opt === vocabQuizQuestion.correctVi;
                        const answered = vocabQuizChoice !== null;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={answered}
                            onClick={() => {
                              setVocabQuizChoice(opt);
                              if (isRight) {
                                playCorrectSfx();
                                setVocabQuizScore((s) => s + 1);
                                setVocabQuizCombo((c) => c + 1);
                              } else {
                                playWrongSfx();
                                setVocabQuizCombo(0);
                              }
                            }}
                            className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-[15px] font-semibold cursor-pointer ${
                              !answered
                                ? 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9]'
                                : isRight
                                  ? 'border-[#059669] bg-[#059669]/12 text-[#059669]'
                                  : chosen
                                    ? 'border-[#E11D48] bg-[#E11D48]/10 text-[#E11D48]'
                                    : 'border-[var(--border-hairline)] opacity-55'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {vocabQuizChoice !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setVocabQuizChoice(null);
                          setVocabQuizIdx((i) => i + 1);
                        }}
                        className="min-h-[40px] w-full rounded-xl bg-[#2563EB] text-white text-[14px] font-semibold cursor-pointer"
                      >
                        Câu tiếp →
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {keyVocabulary.length === 0 ? (
                      <p className="text-[14px] text-[#64748B] py-6 text-center">
                        Chạm trực tiếp vào bất kỳ từ nào khi xem video để tra và lưu từ vựng.
                      </p>
                    ) : (
                      keyVocabulary.map((item) => {
                        const already = isCardInDeck(cards, item.word, 'en');
                        const hit = lookupLocalVideoGlossary(item.word);
                        return (
                          <div key={item.word} className="py-3 flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="text-[17px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                  {item.word}
                                </span>
                                <span className="text-[13px] font-mono text-[#2563EB]">
                                  {hit?.phonetic || getWordIpa(item.word)}
                                </span>
                              </div>
                              <p className="text-[14px] text-[#0F172A] dark:text-[#F1F5F9]">
                                {item.meaningVi}
                              </p>
                              <p className="text-[13px] text-[#64748B] line-clamp-1">
                                {item.exampleEn}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  speakEnglishWord(item.word, playbackRate, { onError: onNoVoice })
                                }
                                aria-label={`Nghe ${item.word}`}
                                className="min-w-[36px] min-h-[36px] rounded-lg border border-[var(--border-hairline)] flex items-center justify-center cursor-pointer"
                              >
                                <Volume2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={already}
                                onClick={() =>
                                  onSaveVocabToDeck({
                                    lang: 'en',
                                    word: hit?.word ?? item.word,
                                    phonetic: hit?.phonetic ?? '',
                                    partOfSpeech: hit?.partOfSpeech ?? 'từ vựng',
                                    meaningVi: hit?.meaningVi ?? item.meaningVi,
                                    exampleEn: hit?.exampleEn || item.exampleEn,
                                    exampleVi: hit?.exampleVi || item.exampleVi,
                                    imageUrl: '',
                                    confidence: 1,
                                    originalWord: hit?.word ?? item.word,
                                    originalMeaningVi: hit?.meaningVi ?? item.meaningVi,
                                    wordbookId: targetWordbookId,
                                    sourceType: 'video',
                                    sourceTitle: activeVideo.titleVi,
                                  })
                                }
                                className={`min-h-[36px] px-3 rounded-lg text-[13px] font-semibold ${
                                  already
                                    ? 'bg-[#059669]/12 text-[#059669] cursor-default'
                                    : 'bg-[#2563EB] text-white cursor-pointer'
                                }`}
                              >
                                {already ? 'Đã lưu' : 'Lưu'}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="player-video-title"
      className={
        stepMode === 'watch'
          ? 'fixed inset-0 z-40 md:relative md:inset-auto md:z-auto md:min-h-[calc(100dvh-3.75rem)] bg-[#000000] text-white flex flex-col pb-[env(safe-area-inset-bottom)] md:pb-0'
          : 'min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-3rem)] flex flex-col px-3 py-2.5 md:px-6 md:py-4 space-y-3'
      }
    >
      {/* NON-WATCH STEPS HEADER (Quiz / Shadow / Role play / Write) */}
      {stepMode !== 'watch' && (
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 max-w-4xl mx-auto w-full">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setIsPlaying(false);
                setVideoScreen('detail');
              }}
              className="min-h-[38px] px-2.5 py-1 rounded-xl inline-flex items-center gap-1.5 text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[14px] font-semibold cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Chi tiết</span>
            </button>
            <h1
              id="player-video-title"
              className="font-display-serif text-[16px] sm:text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate"
            >
              {activeVideo.titleEn || activeVideo.titleVi}
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="5 bước luyện video"
            className="flex overflow-x-auto gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#111827] border border-[var(--border-hairline)] min-w-0"
          >
            {(
              [
                { id: 'watch', label: 'Listen', icon: Headphones },
                { id: 'quiz', label: 'Quiz', icon: Gamepad2 },
                { id: 'shadow', label: 'Shadow', icon: Mic },
                { id: 'write', label: 'Write', icon: PenLine },
                { id: 'roleplay', label: 'Role play', icon: Users },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = stepMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    stopSpeaking();
                    setIsPlaying(false);
                    setAiCoachFeedback(null);
                    setAiCoachError(null);
                    setStepMode(tab.id);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SCREEN 3: PURE BLACK eJOY ACTIVE WATCH PLAYER (Matching Screenshot 3 & 4) */}
      {stepMode === 'watch' && (
        <div className="flex-1 min-h-0 flex flex-col max-w-6xl mx-auto w-full bg-[#000000] text-white">
          <h1 id="player-video-title" className="sr-only">
            {activeVideo.titleEn || activeVideo.titleVi}
          </h1>

          {/* Top Bar: Done · Current Time · Blue Scrub Slider · Cue Counter */}
          <div className="h-12 px-3 sm:px-4 bg-[#000000] border-b border-[#1C1C1E] flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setIsPlaying(false);
                try {
                  ytPlayerRef.current?.pauseVideo?.();
                } catch {
                  // Ignore YT pause errors
                }
                setDefinedWord(null);
                setSelectedTapToken(null);
                setVideoScreen('detail');
              }}
              className="min-h-[36px] pr-2 text-[17px] font-medium text-white hover:text-[#60A5FA] cursor-pointer shrink-0 transition-colors"
            >
              Done
            </button>

            <span className="text-[13px] font-medium text-white/90 tabular-nums shrink-0">
              {formatPlaybackTime(currentTime)}
            </span>

            <label htmlFor="video-scrubber" className="sr-only">
              Thanh thời gian video
            </label>
            <input
              id="video-scrubber"
              type="range"
              min={0}
              max={Math.max(1, effectiveDurationSec)}
              step={0.5}
              value={Math.min(currentTime, Math.max(1, effectiveDurationSec))}
              onChange={(e) => seekPlaybackTo(Number(e.target.value), false)}
              className="flex-1 h-1 accent-[#2563EB] cursor-pointer"
            />

            <span className="text-[13px] font-medium text-white/90 tabular-nums shrink-0">
              {Math.max(1, activeCueIndex + 1)}/{activeVideo.cues.length}
            </span>
          </div>

          {/* Main Responsive Black Theater: Mobile stacked (Video -> AutoScroll -> Transcript), Desktop 2-col */}
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
            {/* Clean 16:9 YouTube Video (NO subtitles blocking video picture!) */}
            <div className="lg:col-span-7 flex flex-col bg-[#000000]">
              {activeVideo.youtubeId && useYoutubeEmbed ? (
                <div className="relative w-full aspect-video bg-[#000000]">
                  {ytEmbedErrorCode === 101 || ytEmbedErrorCode === 150 ? (
                    <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3">
                      <img
                        src={activeVideo.coverImageUrl}
                        alt={activeVideo.titleVi}
                        className="absolute inset-0 w-full h-full object-cover opacity-35"
                      />
                      <div className="absolute inset-0 bg-[#000000]/75" />
                      <div className="relative z-10 max-w-md space-y-2.5">
                        <p className="text-[16px] font-semibold text-white">
                          Chủ kênh này chỉ cho phát hình trực tiếp trên YouTube
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <a
                            href={`https://www.youtube.com/watch?v=${activeVideo.youtubeId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[14px] font-semibold inline-flex items-center gap-1.5"
                          >
                            Mở trên YouTube ↗
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setUseYoutubeEmbed(false);
                              setYtEmbedErrorCode(null);
                              setIsPlaying(true);
                            }}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer"
                          >
                            Nghe giọng đọc kèm phụ đề
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : ytApiFallback ? (
                    <iframe
                      src={`https://www.youtube.com/embed/${activeVideo.youtubeId}?rel=0&modestbranding=1&playsinline=1&cc_load_policy=0&enablejsapi=1`}
                      title={activeVideo.titleVi}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  ) : (
                    <div ref={ytMountRef} className="w-full h-full" />
                  )}

                  {autoPausedCueLabel && (
                    <div className="absolute top-3 right-3 z-10">
                      <button
                        type="button"
                        onClick={toggleMainPlayback}
                        className="min-h-[36px] px-3 py-1 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold shadow-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>Tiếp tục</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative w-full aspect-video overflow-hidden bg-black">
                  <img
                    src={activeVideo.coverImageUrl}
                    alt={activeVideo.titleVi}
                    className={`w-full h-full object-cover transition-transform duration-700 ${
                      isPlaying ? 'scale-105' : 'scale-100'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <button
                    type="button"
                    onClick={toggleMainPlayback}
                    aria-label={isPlaying ? 'Tạm dừng' : 'Phát audio'}
                    className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-white/90 text-[#0F172A] flex items-center justify-center shadow-xl cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-6 h-6" aria-hidden="true" />
                    ) : (
                      <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}

              {/* Subtle Desktop Micro-Transport Bar */}
              <div className="hidden lg:flex items-center justify-between gap-3 px-4 py-2.5 bg-[#09090B] border-t border-[#1C1C1E] text-[13px] text-white/80">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    aria-label="Câu trước"
                    onClick={() => jumpToCue(Math.max(0, activeCueIndex - 1), true)}
                    className="min-w-[32px] min-h-[32px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
                    onClick={toggleMainPlayback}
                    className="min-w-[36px] min-h-[32px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Câu sau"
                    onClick={() =>
                      jumpToCue(Math.min(activeVideo.cues.length - 1, activeCueIndex + 1), true)
                    }
                    className="min-w-[32px] min-h-[32px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="truncate font-medium pl-1">
                    {activeVideo.titleEn || activeVideo.titleVi}
                  </span>
                </div>
                <span className="text-[12px] text-white/55 shrink-0">
                  Bấm từ bất kỳ để tra · Giữ Shift + bấm nhiều từ để tra cụm
                </span>
              </div>
            </div>

            {/* Right / Lower Column: Auto scroll Row + Pure Black Scrolling Transcript */}
            <div className="lg:col-span-5 flex flex-col min-h-0 lg:border-l lg:border-[#1C1C1E] bg-[#000000]">
              {/* Auto scroll [On] Row (matching Screenshot 3) */}
              <div className="px-3.5 sm:px-4 py-2 bg-[#000000] border-y border-[#1C1C1E] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0 text-[12px]">
                  {(ytCuesUpgrading || loadingNextChunk) ? (
                    <span className="inline-flex items-center gap-1.5 text-[#60A5FA] font-medium truncate">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      <span>
                        {ytCuesUpgrading ? 'Đang đồng bộ phụ đề...' : 'Đang nạp đoạn tiếp...'}
                      </span>
                    </span>
                  ) : isLiveGuideOnly && activeVideo.youtubeId ? (
                    <button
                      type="button"
                      disabled={generatingAiSubs}
                      onClick={() =>
                        void handleGenerateAiSubtitlesFromTime(
                          currentTime > 5 ? Math.floor(currentTime) : 0,
                        )
                      }
                      className="text-[#60A5FA] font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{generatingAiSubs ? 'Đang tạo phụ đề...' : 'Tạo phụ đề AI'}</span>
                    </button>
                  ) : activeVideo.hasMoreChunks && activeVideo.youtubeId ? (
                    <button
                      type="button"
                      onClick={() => void handleLoadNextYoutubeChunk()}
                      className="text-[#60A5FA] font-medium hover:underline cursor-pointer truncate"
                    >
                      + Nạp thêm từ {formatPlaybackTime(activeVideo.transcribedUntilSec ?? activeVideo.cues[activeVideo.cues.length - 1]?.endSec ?? 0)}
                    </button>
                  ) : (
                    <span className="text-white/45 truncate">
                      {activeCue?.speaker || 'Chạm từng từ để tra nghĩa'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={autoScrollTranscript}
                  onClick={() => setAutoScrollTranscript((v) => !v)}
                  className="inline-flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <span className="text-[13px] font-medium text-white/75">Auto scroll</span>
                  <span
                    className={`relative inline-flex items-center w-11 h-6 rounded-full transition-colors ${
                      autoScrollTranscript ? 'bg-[#2563EB]' : 'bg-[#3F3F46]'
                    }`}
                  >
                    <span
                      className={`absolute left-1 text-[9px] font-bold text-white transition-opacity ${
                        autoScrollTranscript ? 'opacity-100' : 'opacity-0'
                      }`}
                    >
                      On
                    </span>
                    <span
                      className={`inline-block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        autoScrollTranscript ? 'translate-x-[22px]' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Optional Phrase Selection Strip */}
              {phraseMode && (
                <div className="px-3.5 py-2 bg-[#111827] border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[#FACC15] font-semibold shrink-0">Cụm từ:</span>
                    <span className="text-white font-bold truncate">
                      {phraseTokens.length > 0
                        ? `"${phraseTokens.join(' ')}"`
                        : 'Chạm 2–4 từ liên tiếp'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {phraseTokens.length > 0 && (
                      <button
                        type="button"
                        data-word-tap="true"
                        onClick={(ev) => {
                          const r = ev.currentTarget.getBoundingClientRect();
                          void lookupTermOrPhrase(
                            phraseTokens.join(' '),
                            activeCue?.en || phraseTokens.join(' '),
                            lastPhraseAnchorRef.current ?? {
                              top: r.top,
                              bottom: r.bottom,
                              left: r.left,
                              right: r.right,
                            },
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#FACC15] text-black font-bold cursor-pointer"
                      >
                        Tra cụm
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPhraseMode(false);
                        setPhraseTokens([]);
                      }}
                      className="px-2 py-1 rounded-lg bg-white/10 text-white/80 cursor-pointer"
                    >
                      Xong
                    </button>
                  </div>
                </div>
              )}

              {/* Pure Black Scrolling Interactive Transcript (Matching Screenshot 3) */}
              <div
                ref={transcriptListRef}
                onWheel={() => {
                  manualTranscriptScrollPauseUntilRef.current = Date.now() + 3500;
                }}
                onTouchMove={() => {
                  manualTranscriptScrollPauseUntilRef.current = Date.now() + 3500;
                }}
                className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#1C1C1E] bg-[#000000] lg:max-h-[460px]"
              >
                {filteredTranscriptCues.length === 0 ? (
                  <p className="text-[14px] text-white/60 py-8 text-center">
                    Không tìm thấy câu khớp &ldquo;{transcriptQuery}&rdquo;.
                  </p>
                ) : (
                  filteredTranscriptCues.map(({ cue, index }) => {
                    const isActive = index === activeCueIndex;
                    const isBookmarked = notesForVideo.some((n) => n.cueId === cue.id);
                    const isViBlurred = subMode === 'blur-vi' && !blurViRevealed;

                    return (
                      <div
                        key={cue.id}
                        ref={isActive ? activeCueItemRef : undefined}
                        onClick={() => jumpToCue(index, true)}
                        className={`px-4 py-3.5 transition-colors cursor-pointer ${
                          isActive ? 'bg-[#000000]' : 'bg-[#000000] hover:bg-[#0A0A0D]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-2">
                            {subMode !== 'off' && renderAlignedTranscriptEnglish(cue, isActive)}

                            {isActive &&
                              (subMode === 'dual' || subMode === 'blur-vi') &&
                              cue.vi && (
                                <p
                                  onClick={(ev) => {
                                    if (subMode === 'blur-vi') {
                                      ev.stopPropagation();
                                      setBlurViRevealed((v) => !v);
                                    }
                                  }}
                                  className={`text-[15px] sm:text-[16px] leading-snug transition-all ${
                                    isViBlurred
                                      ? 'text-white/65 blur-[5px] hover:blur-none select-none'
                                      : 'text-white'
                                  }`}
                                >
                                  {cue.vi}
                                </p>
                              )}
                          </div>

                          {isActive && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                toggleSaveCueNote(cue.id, cue.startSec, cue.en, cue.vi);
                              }}
                              aria-label={isBookmarked ? 'Bỏ ghim câu' : 'Ghim câu hay'}
                              className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 mt-1 cursor-pointer transition-colors ${
                                isBookmarked
                                  ? 'border-[#10B981] bg-[#10B981] text-white'
                                  : 'border-white/85 text-white hover:bg-white/15'
                              }`}
                            >
                              {isBookmarked ? (
                                <Check className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <Plus className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {activeVideo.hasMoreChunks && activeVideo.youtubeId && (
                  <div className="p-3 bg-[#000000]">
                    <button
                      type="button"
                      disabled={loadingNextChunk}
                      onClick={() => void handleLoadNextYoutubeChunk()}
                      className="w-full min-h-[40px] rounded-xl border border-[#27272A] text-[#60A5FA] text-[13px] font-semibold cursor-pointer hover:bg-[#111827] disabled:opacity-50"
                    >
                      {loadingNextChunk
                        ? 'Đang nạp tiếp phụ đề...'
                        : 'Nạp tiếp phụ đề đoạn sau (+1 phút)'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Expandable Dark Settings Drawer (when Setting tapped) */}
          {showSubSettings && (
            <div className="px-4 py-3 bg-[#111114] border-t border-[#27272A] space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <button
                  type="button"
                  onClick={() => setShowSubIpa((v) => !v)}
                  aria-pressed={showSubIpa}
                  className={`min-h-[34px] px-3 rounded-lg font-semibold cursor-pointer ${
                    showSubIpa ? 'bg-[#2563EB] text-white' : 'bg-[#27272A] text-white/80'
                  }`}
                >
                  {showSubIpa ? 'IPA trên chữ: Bật' : 'IPA trên chữ: Tắt'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAutoPauseCue((v) => !v);
                    lastAutoPausedCueIdRef.current = null;
                    setAutoPausedCueLabel(false);
                  }}
                  aria-pressed={autoPauseCue}
                  className={`min-h-[34px] px-3 rounded-lg font-semibold cursor-pointer ${
                    autoPauseCue ? 'bg-[#10B981] text-white' : 'bg-[#27272A] text-white/80'
                  }`}
                >
                  Tự dừng hết câu
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSubFontSize((s) => (s === 'sm' ? 'md' : s === 'md' ? 'lg' : 'sm'))
                  }
                  className="min-h-[34px] px-3 rounded-lg bg-[#27272A] text-white/85 font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cỡ chữ: {subFontSize === 'sm' ? 'Nhỏ' : subFontSize === 'lg' ? 'Lớn' : 'Vừa'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPhraseMode((v) => !v);
                    setPhraseTokens([]);
                  }}
                  aria-pressed={phraseMode}
                  className={`min-h-[34px] px-3 rounded-lg font-semibold cursor-pointer ${
                    phraseMode ? 'bg-[#FACC15] text-black' : 'bg-[#27272A] text-white/80'
                  }`}
                >
                  Ghép cụm từ
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (loopStartSec === null) {
                      setLoopStartSec(currentTime);
                      onNotifyInfo(`Đã đặt điểm A (${formatPlaybackTime(currentTime)}).`);
                    } else if (loopEndSec === null) {
                      const endVal = Math.max(loopStartSec + 2, currentTime);
                      setLoopEndSec(endVal);
                      onNotifyInfo(`Đang lặp A–B (${formatPlaybackTime(loopStartSec)} - ${formatPlaybackTime(endVal)}).`);
                    } else {
                      setLoopStartSec(null);
                      setLoopEndSec(null);
                    }
                  }}
                  className={`min-h-[34px] px-3 rounded-lg font-semibold tabular-nums cursor-pointer ${
                    loopEndSec !== null ? 'bg-[#FACC15] text-black' : 'bg-[#27272A] text-white/80'
                  }`}
                >
                  {loopEndSec !== null
                    ? `A–B (${formatPlaybackTime(loopStartSec!)}-${formatPlaybackTime(loopEndSec)})`
                    : loopStartSec !== null
                      ? 'Đặt điểm B'
                      : 'Lặp đoạn A–B'}
                </button>

                {!isLiveGuideOnly && activeVideo.cues.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const srtContent = activeVideo.cues
                        .map(
                          (c, idx) =>
                            `${idx + 1}\n${formatSrtTimestamp(c.startSec).replace('.', ',')} --> ${formatSrtTimestamp(c.endSec).replace('.', ',')}\n${c.en}${c.vi ? `\n${c.vi}` : ''}`,
                        )
                        .join('\n\n');
                      const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${(activeVideo.titleEn || activeVideo.titleVi || 'subtitles').replace(/[^a-zA-Z0-9_-]+/g, '_')}.srt`;
                      a.click();
                      URL.revokeObjectURL(url);
                      onNotifyInfo('Đã tải tệp phụ đề .SRT!');
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#27272A] text-[#60A5FA] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tải .SRT</span>
                  </button>
                )}

                {activeVideo.youtubeId && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      stopSpeaking();
                      setUseYoutubeEmbed((v) => !v);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#27272A] text-[#FBBF24] font-medium cursor-pointer"
                  >
                    {useYoutubeEmbed ? 'Chế độ Audio' : 'Mở khung YouTube'}
                  </button>
                )}
              </div>

              <div className="relative">
                <Search
                  className="w-4 h-4 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={transcriptQuery}
                  onChange={(e) => setTranscriptQuery(e.target.value)}
                  placeholder="Tìm nhanh câu thoại trong video..."
                  className="w-full min-h-[36px] pl-9 pr-3 py-1 rounded-lg bg-[#1C1C1E] border border-[#27272A] text-[14px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          )}

          {/* Bottom 5-Icon Black Toolbar (Matching Screenshot 3: Game · Loop · Sub · Slow · Setting) */}
          <div className="grid grid-cols-5 bg-[#000000] border-t border-[#1C1C1E] px-1 py-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setIsPlaying(false);
                setStepMode('quiz');
              }}
              className="min-h-[50px] flex flex-col items-center justify-center gap-1 text-white/85 hover:text-white cursor-pointer"
            >
              <Gamepad2 className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium">Game</span>
            </button>

            <button
              type="button"
              onClick={() => setLoopCue((v) => !v)}
              aria-pressed={loopCue}
              className={`min-h-[50px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                loopCue ? 'text-[#3B82F6]' : 'text-white/85 hover:text-white'
              }`}
            >
              <Repeat className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium">Loop</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setSubMode((m) =>
                  m === 'dual' ? 'blur-vi' : m === 'blur-vi' ? 'en' : m === 'en' ? 'off' : 'dual',
                )
              }
              className={`min-h-[50px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                subMode !== 'off' ? 'text-white/90' : 'text-white/40'
              }`}
            >
              <Subtitles className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium">
                {subMode === 'dual'
                  ? 'Sub'
                  : subMode === 'blur-vi'
                    ? 'Mờ Việt'
                    : subMode === 'en'
                      ? 'Only EN'
                      : 'Sub Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPlaybackRate((r) => (r === 1 ? 0.75 : 1))}
              aria-pressed={playbackRate === 0.75}
              className={`min-h-[50px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                playbackRate !== 1 ? 'text-[#3B82F6]' : 'text-white/85 hover:text-white'
              }`}
            >
              <Gauge className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium tabular-nums">
                {playbackRate === 1 ? 'Slow' : `${playbackRate}x`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowSubSettings((v) => !v)}
              aria-expanded={showSubSettings}
              className={`min-h-[50px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                showSubSettings ? 'text-[#3B82F6]' : 'text-white/85 hover:text-white'
              }`}
            >
              <Settings className="w-5 h-5" aria-hidden="true" />
              <span className="text-[11px] font-medium">Setting</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: ACTIVE LISTENING FILL-IN-THE-BLANK QUIZ WITH REAL YOUTUBE CLIP */}
      {stepMode === 'quiz' && (
        <div className="max-w-xl mx-auto w-full studio-card rounded-2xl p-5 sm:p-6 space-y-4">
          {quizFinished ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#059669]/12 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
              </div>
              <h2 className="font-display-serif text-[22px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] [text-wrap:balance] tabular-nums">
                Hoàn thành Nghe điền từ: {quizScore}/{activeVideo.cues.length} câu đúng
              </h2>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setQuizCueIdx(0);
                    setQuizSelectedOption(null);
                    setQuizScore(0);
                    setQuizFinished(false);
                  }}
                  className="min-h-[44px] px-5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-medium cursor-pointer transition-colors"
                >
                  Làm lại
                </button>
                <button
                  type="button"
                  onClick={() => setStepMode('shadow')}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold cursor-pointer transition-colors"
                >
                  Sang bước 3: Nhại giọng
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display-serif text-[19px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Nghe câu và chọn từ còn thiếu
                </span>
                <span className="text-[14px] font-mono font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {quizCueIdx + 1}/{activeVideo.cues.length}
                </span>
              </div>

              <EjoyYoutubeClipBar
                youtubeId={activeVideo.youtubeId}
                startSec={quizCue.startSec}
                endSec={quizCue.endSec}
                englishSentence={quizCue.en}
                playbackRate={playbackRate}
                onNoVoice={onNoVoice}
              />

              {quizCloze ? (
                <>
                  <p className="text-[18px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)]">
                    {quizCloze.before}
                    <span className="inline-block min-w-[72px] border-b-2 border-[#2563EB] dark:border-[#60A5FA] text-center text-[#2563EB] dark:text-[#60A5FA] mx-1">
                      {quizSelectedOption ?? '_____'}
                    </span>
                    {quizCloze.after}
                  </p>
                  {quizCue.vi && (
                    <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                      Nghĩa: {quizCue.vi}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    {quizCloze.options.map((opt) => {
                      const isSelected = quizSelectedOption === opt;
                      const isCorrect = opt === quizCloze.answer;
                      let style =
                        'border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB] dark:hover:border-[#60A5FA]';
                      if (quizSelectedOption !== null) {
                        if (isCorrect) {
                          style =
                            'border-[#059669] dark:border-[#34D399] bg-[#059669]/12 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] font-semibold';
                        } else if (isSelected) {
                          style =
                            'border-[#E11D48] dark:border-[#FB7185] bg-[#E11D48]/10 dark:bg-[#FB7185]/15 text-[#E11D48] dark:text-[#FB7185] font-semibold';
                        } else {
                          style = 'border-[var(--border-hairline)] opacity-55 text-[#64748B] dark:text-[#94A3B8]';
                        }
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={quizSelectedOption !== null}
                          onClick={() => {
                            setQuizSelectedOption(opt);
                            if (isCorrect) {
                              setQuizScore((s) => s + 1);
                              playCorrectSfx();
                            } else {
                              playWrongSfx();
                            }
                          }}
                          className={`min-h-[48px] px-3 py-2 rounded-xl border text-[15px] cursor-pointer disabled:cursor-default transition-colors ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {quizSelectedOption !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        if (quizCueIdx + 1 >= activeVideo.cues.length) {
                          setQuizFinished(true);
                          playCelebrateSfx();
                          onCompleteVideo(activeVideo.id);
                        } else {
                          setQuizCueIdx((i) => i + 1);
                          setQuizSelectedOption(null);
                        }
                      }}
                      className="duo-btn-green min-h-[48px] w-full px-5 py-2.5 rounded-xl text-[15px] font-semibold cursor-pointer"
                    >
                      {quizCueIdx + 1 >= activeVideo.cues.length ? 'Xem kết quả' : 'Câu tiếp theo'}
                    </button>
                  )}
                </>
              ) : null}
            </>
          )}
        </div>
      )}

      {/* STEP 3: SHADOWING WITH REAL YOUTUBE CLIP + LIVE MIC METER + ELSA COACH */}
      {stepMode === 'shadow' && (
        <div className="max-w-xl mx-auto w-full studio-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display-serif text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] [text-wrap:balance]">
                Nhại lại giọng bản xứ (Shadowing &amp; ELSA Coach)
              </h2>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                Nghe chậm 0.75x để bắt trọng âm &amp; nối âm, thu âm và chấm điểm AI chi tiết.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPlaybackRate((r) => (r === 0.75 ? 1 : 0.75))}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[13px] font-semibold font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  playbackRate === 0.75
                    ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/10 dark:bg-[#60A5FA]/15 text-[#2563EB] dark:text-[#60A5FA]'
                    : 'border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9]'
                }`}
              >
                Tốc độ: {playbackRate}x
              </button>
              <span className="text-[14px] font-mono font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {shadowCueIdx + 1}/{activeVideo.cues.length}
              </span>
            </div>
          </div>

          <EjoyYoutubeClipBar
            youtubeId={activeVideo.youtubeId}
            startSec={shadowCue.startSec}
            endSec={shadowCue.endSec}
            englishSentence={shadowCue.en}
            playbackRate={playbackRate}
            onNoVoice={onNoVoice}
          />

          <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1.5">
            <p className="text-[19px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
              {shadowCue.en}
            </p>
            {shadowCue.vi && (
              <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">{shadowCue.vi}</p>
            )}
          </div>

          {hasSpeechRecognition && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  if (isListening) {
                    recognitionRef.current?.stop();
                    stopMicMeter();
                    setIsListening(false);
                  } else {
                    startShadowMic();
                  }
                }}
                className={`min-h-[48px] w-full px-5 py-2 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer ${
                  isListening ? 'duo-btn-red' : 'duo-btn-blue'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-5 h-5" aria-hidden="true" />
                    <span>Đang thu âm... Bấm dừng</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" aria-hidden="true" />
                    <span>Bấm nói nhại lại</span>
                  </>
                )}
              </button>

              {isListening && (
                <div
                  aria-label="Mức âm lượng micro trực tiếp"
                  className="h-10 rounded-xl bg-[#090D16] px-3 flex items-center justify-center gap-1.5"
                >
                  {micBars.map((h, i) => (
                    <span
                      key={i}
                      className="w-1.5 rounded-full bg-[#60A5FA] transition-all duration-75"
                      style={{ height: `${Math.max(20, h)}%` }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {speechError && (
            <div className="flex items-center gap-2 text-[14px] text-[#E11D48] dark:text-[#FB7185]">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{speechError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="shadow-transcript-input"
              className="block text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
            >
              Nội dung nhận được (hoặc tự gõ để so khớp &amp; chấm ELSA AI):
            </label>
            <input
              id="shadow-transcript-input"
              type="text"
              value={shadowTranscript}
              onChange={(e) => {
                setShadowTranscript(e.target.value);
                setElsaCoachResult(null);
              }}
              placeholder="Đọc to câu mẫu hoặc nhập thử..."
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] text-[15px] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#60A5FA]"
            />
          </div>

          {shadowDiff && (
            <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  Độ khớp phát âm: {shadowDiff.accuracyPercent}%
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={elsaCoachLoading}
                    onClick={() => void handleAskElsaCoach(shadowCue.en, shadowTranscript)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{elsaCoachLoading ? 'Đang chấm IPA...' : 'Chấm phát âm ELSA'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={aiCoachLoading}
                    onClick={() => void handleAskSpeakingCoach(shadowCue.en, shadowTranscript)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
                  >
                    {aiCoachLoading ? 'Đang nhận xét...' : 'Gợi ý tự nhiên'}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[17px] font-semibold">
                {shadowDiff.expectedTokens.map((tok, i) => (
                  <span
                    key={`${tok.word}-${i}`}
                    className={
                      tok.matched
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#E11D48] dark:text-[#FB7185] underline'
                    }
                  >
                    {tok.word}
                  </span>
                ))}
              </div>
            </div>
          )}

          {elsaCoachError && stepMode === 'shadow' && (
            <p className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">{elsaCoachError}</p>
          )}

          {elsaCoachResult && stepMode === 'shadow' && (
            <div className="p-4 rounded-xl border border-[#2563EB]/30 dark:border-[#60A5FA]/30 bg-[#F8FAFC] dark:bg-[#0F172A] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display-serif text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Phân tích ngữ âm chuẩn ELSA AI
                </span>
                <span className="text-[18px] font-mono font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {elsaCoachResult.score}/100
                </span>
              </div>
              <div className="grid gap-2 text-[14px]">
                <p className="text-[#0F172A] dark:text-[#F1F5F9]">
                  <strong className="text-[#2563EB] dark:text-[#60A5FA]">Âm vị:</strong>{' '}
                  {elsaCoachResult.phonemeTipVi}
                </p>
                <p className="text-[#0F172A] dark:text-[#F1F5F9]">
                  <strong className="text-[#059669] dark:text-[#34D399]">Trọng âm:</strong>{' '}
                  {elsaCoachResult.stressTipVi}
                </p>
                <p className="text-[#0F172A] dark:text-[#F1F5F9]">
                  <strong className="text-[#D97706] dark:text-[#FBBF24]">Nối âm:</strong>{' '}
                  {elsaCoachResult.linkingTipVi}
                </p>
              </div>
              {elsaCoachResult.focusWords.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                  <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    Từ cần nhấn rõ (chạm để nghe chuẩn):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {elsaCoachResult.focusWords.map((fw) => (
                      <button
                        key={fw.word}
                        type="button"
                        onClick={() =>
                          speakEnglishWord(fw.word, 0.8, { onError: onNoVoice }, dictAccent)
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-left cursor-pointer transition-colors"
                      >
                        <span className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] mr-1.5">
                          {fw.word}
                        </span>
                        <span className="text-[12px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                          {fw.ipa}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {elsaCoachResult.naturalAlternative && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)] text-[14px]">
                  <p className="text-[#0F172A] dark:text-[#F1F5F9]">
                    <span className="font-semibold">Cách nói bản xứ:</span>{' '}
                    {elsaCoachResult.naturalAlternative}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglishWord(elsaCoachResult.naturalAlternative, playbackRate, {
                        onError: onNoVoice,
                      })
                    }
                    aria-label="Nghe câu bản xứ"
                    className="min-w-[36px] min-h-[36px] rounded-lg text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 dark:hover:bg-[#60A5FA]/15 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          {aiCoachError && stepMode === 'shadow' && (
            <p className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">{aiCoachError}</p>
          )}

          {aiCoachFeedback && stepMode === 'shadow' && (
            <div className="p-4 rounded-xl border border-[#2563EB]/25 dark:border-[#60A5FA]/25 bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2">
              <p className="text-[15px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                Nhận xét từ Gia sư AI
              </p>
              <p className="text-[15px] text-[#0F172A] dark:text-[#F1F5F9]">
                {aiCoachFeedback.feedbackVi}
              </p>
              {aiCoachFeedback.naturalAlternative && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                  <p className="text-[15px] text-[#0F172A] dark:text-[#F1F5F9] font-medium">
                    Cách nói tự nhiên: {aiCoachFeedback.naturalAlternative}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglishWord(aiCoachFeedback.naturalAlternative, playbackRate, {
                        onError: onNoVoice,
                      })
                    }
                    aria-label="Nghe gợi ý nói tự nhiên"
                    className="min-w-[44px] min-h-[44px] rounded-xl text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 dark:hover:bg-[#60A5FA]/15 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <Volume2 className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setShadowCueIdx((i) => (i + 1) % activeVideo.cues.length);
                setShadowTranscript('');
                setSpeechError(null);
                setAiCoachFeedback(null);
                setAiCoachError(null);
                setElsaCoachResult(null);
                setElsaCoachError(null);
              }}
              className="duo-btn-blue min-h-[48px] flex-1 px-4 py-2 rounded-xl text-[15px] font-semibold cursor-pointer"
            >
              Câu tiếp theo
            </button>
            <button
              type="button"
              onClick={() => setStepMode('roleplay')}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Sang bước 4: Đóng vai
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: ROLEPLAY WITH REAL YOUTUBE CLIP */}
      {stepMode === 'roleplay' && (
        <div className="max-w-xl mx-auto w-full studio-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display-serif text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Đóng vai hội thoại (Roleplay)
            </h2>
            <span className="text-[14px] font-mono font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              Lượt {roleCueIdx + 1}/{activeVideo.cues.length}
            </span>
          </div>

          {speakers.length > 1 && (
            <div className="space-y-1.5">
              <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                Chọn vai bạn muốn nhập vai:
              </p>
              <div className="flex flex-wrap gap-2">
                {speakers.map((sp) => {
                  const active = roleSpeaker === sp;
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => {
                        setRoleSpeaker(sp);
                        setRoleInput('');
                        setRoleChecked(false);
                      }}
                      aria-pressed={active}
                      className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-[15px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB] dark:hover:border-[#60A5FA]'
                      }`}
                    >
                      Vai: {sp}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <EjoyYoutubeClipBar
            youtubeId={activeVideo.youtubeId}
            startSec={roleCue.startSec}
            endSec={roleCue.endSec}
            englishSentence={roleCue.en}
            playbackRate={playbackRate}
            onNoVoice={onNoVoice}
          />

          {!isUserRoleTurn ? (
            <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-3">
              <p className="text-[15px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                {roleCue.speaker || 'Nhân vật'} đang nói:
              </p>
              <p className="text-[19px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                {roleCue.en}
              </p>
              {roleCue.vi && (
                <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">{roleCue.vi}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (roleCueIdx + 1) % activeVideo.cues.length;
                    setRoleCueIdx(nextIdx);
                    setRoleInput('');
                    setRoleChecked(false);
                    setRoleShowHint(false);
                  }}
                  className="min-h-[44px] flex-1 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold cursor-pointer transition-colors"
                >
                  Đến lượt của bạn
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-[#2563EB]/30 dark:border-[#60A5FA]/30 bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2">
                <p className="text-[15px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  Đến lượt bạn ({roleCue.speaker || 'Bạn'}): hãy nói câu có nghĩa sau
                </p>
                <p className="text-[18px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {roleCue.vi || 'Hãy nói câu thoại tương ứng với ngữ cảnh'}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setRoleShowHint((v) => !v)}
                    className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-medium cursor-pointer transition-colors"
                  >
                    {roleShowHint ? 'Ẩn gợi ý tiếng Anh' : 'Xem gợi ý tiếng Anh'}
                  </button>
                </div>

                {roleShowHint && (
                  <p className="text-[17px] font-semibold text-[#2563EB] dark:text-[#60A5FA] pt-1">
                    {roleCue.en}
                  </p>
                )}
              </div>

              {hasSpeechRecognition && (
                <button
                  type="button"
                  onClick={() => {
                    if (roleListening) {
                      roleRecognitionRef.current?.stop();
                      setRoleListening(false);
                    } else {
                      startRoleMic();
                    }
                  }}
                  className={`min-h-[48px] w-full px-5 py-2 rounded-xl text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    roleListening ? 'bg-[#E11D48] hover:bg-[#BE123C]' : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                  }`}
                >
                  {roleListening ? (
                    <>
                      <MicOff className="w-5 h-5" aria-hidden="true" />
                      <span>Đang thu câu thoại... Bấm dừng</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-5 h-5" aria-hidden="true" />
                      <span>Nói câu thoại của bạn</span>
                    </>
                  )}
                </button>
              )}

              {roleSpeechError && (
                <p className="text-[15px] text-[#E11D48] dark:text-[#FB7185]">{roleSpeechError}</p>
              )}

              <div>
                <label
                  htmlFor="roleplay-input"
                  className="block text-[15px] text-[#64748B] dark:text-[#94A3B8] mb-1.5"
                >
                  Hoặc gõ câu tiếng Anh của bạn để kiểm tra độ chuẩn:
                </label>
                <input
                  id="roleplay-input"
                  type="text"
                  value={roleInput}
                  onChange={(e) => {
                    setRoleInput(e.target.value);
                    if (roleChecked) setRoleChecked(false);
                  }}
                  placeholder="Nhập câu đáp lại bằng tiếng Anh..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] text-[15px] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#60A5FA]"
                />
              </div>

              {roleDiff && (
                <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                      Độ tự nhiên &amp; khớp thoại: {roleDiff.accuracyPercent}%
                    </p>
                    <button
                      type="button"
                      disabled={aiCoachLoading}
                      onClick={() => void handleAskSpeakingCoach(roleCue.en, roleInput)}
                      className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-[#2563EB]/40 dark:border-[#60A5FA]/40 bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA] text-[14px] font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {aiCoachLoading ? 'Đang nhận xét...' : 'Gia sư AI nhận xét'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[17px] font-semibold">
                    {roleDiff.expectedTokens.map((tok, i) => (
                      <span
                        key={`${tok.word}-${i}`}
                        className={
                          tok.matched
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#E11D48] dark:text-[#FB7185] underline'
                        }
                      >
                        {tok.word}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {aiCoachError && stepMode === 'roleplay' && (
                <p className="text-[15px] text-[#E11D48] dark:text-[#FB7185]">{aiCoachError}</p>
              )}

              {aiCoachFeedback && stepMode === 'roleplay' && (
                <div className="p-4 rounded-xl border border-[#2563EB]/25 dark:border-[#60A5FA]/25 bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2">
                  <p className="text-[15px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    Nhận xét từ Gia sư AI
                  </p>
                  <p className="text-[15px] text-[#0F172A] dark:text-[#F1F5F9]">
                    {aiCoachFeedback.feedbackVi}
                  </p>
                  {aiCoachFeedback.naturalAlternative && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                      <p className="text-[15px] text-[#0F172A] dark:text-[#F1F5F9] font-medium">
                        Cách nói tự nhiên: {aiCoachFeedback.naturalAlternative}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          speakEnglishWord(aiCoachFeedback.naturalAlternative, playbackRate, {
                            onError: onNoVoice,
                          })
                        }
                        aria-label="Nghe gợi ý nói tự nhiên"
                        className="min-w-[44px] min-h-[44px] rounded-xl text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 dark:hover:bg-[#60A5FA]/15 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={!roleInput.trim()}
                  onClick={() => {
                    setRoleChecked(true);
                    onRecordSkillPractice('speaking');
                  }}
                  className="duo-btn-blue min-h-[48px] flex-1 px-4 py-2 rounded-xl disabled:opacity-40 text-[15px] font-semibold cursor-pointer disabled:cursor-not-allowed"
                >
                  Kiểm tra lượt nói
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = roleCueIdx + 1;
                    setAiCoachFeedback(null);
                    setAiCoachError(null);
                    if (nextIdx >= activeVideo.cues.length) {
                      setStepMode('write');
                    } else {
                      setRoleCueIdx(nextIdx);
                      setRoleInput('');
                      setRoleChecked(false);
                      setRoleShowHint(false);
                    }
                  }}
                  className="min-h-[48px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {roleCueIdx + 1 >= activeVideo.cues.length
                    ? 'Sang bước 5: Chép lại'
                    : 'Lượt tiếp'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 5: WRITE / DICTATION WITH REAL YOUTUBE CLIP */}
      {stepMode === 'write' && (
        <div className="max-w-xl mx-auto w-full studio-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display-serif text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Nghe và chép lại câu thoại
            </h2>
            <span className="text-[14px] font-mono font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {writeCueIdx + 1}/{activeVideo.cues.length}
            </span>
          </div>

          <EjoyYoutubeClipBar
            youtubeId={activeVideo.youtubeId}
            startSec={writeCue.startSec}
            endSec={writeCue.endSec}
            englishSentence={writeCue.en}
            playbackRate={playbackRate}
            onNoVoice={onNoVoice}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const targetWords = writeCue.en.trim().split(/\s+/);
                const currentWords = writeInput.trim() ? writeInput.trim().split(/\s+/) : [];
                const nextWord = targetWords[currentWords.length];
                if (!nextWord) return;
                playTapSfx();
                setWriteInput((prev) => (prev.trim() ? `${prev.trim()} ${nextWord} ` : `${nextWord} `));
                setWriteChecked(false);
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#D97706]/40 dark:border-[#FBBF24]/40 bg-[#FEF3C7] dark:bg-[#291D0B] text-[#D97706] dark:text-[#FBBF24] text-[14px] font-semibold cursor-pointer hover:opacity-90 whitespace-nowrap shrink-0 transition-opacity"
            >
              Gợi ý 1 từ tiếp theo
            </button>
            <button
              type="button"
              onClick={() => setPlaybackRate((r) => (r === 0.75 ? 1 : 0.75))}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-medium font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Đổi tốc độ: {playbackRate === 0.75 ? '0.75x -> 1x' : '1x -> 0.75x'}
            </button>
          </div>

          <label htmlFor="video-write-input" className="sr-only">
            Gõ lại câu bạn vừa nghe
          </label>
          <textarea
            id="video-write-input"
            rows={3}
            value={writeInput}
            onChange={(e) => {
              setWriteInput(e.target.value);
              if (writeChecked) setWriteChecked(false);
            }}
            placeholder="Nghe câu thoại và gõ lại bằng tiếng Anh..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] text-[15px] focus:outline-none focus:border-[#2563EB] dark:focus:border-[#60A5FA]"
          />

          {writeDiff && (
            <div className="p-4 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2">
              <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                Độ chính xác: {writeDiff.accuracyPercent}%
              </p>
              <div className="flex flex-wrap gap-1.5 text-[17px] font-semibold">
                {writeDiff.expectedTokens.map((tok, i) => (
                  <span
                    key={`${tok.word}-${i}`}
                    className={
                      tok.matched
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#E11D48] dark:text-[#FB7185] underline'
                    }
                  >
                    {tok.word}
                  </span>
                ))}
              </div>
              {writeCue.vi && (
                <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                  Nghĩa: {writeCue.vi}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!writeInput.trim()}
              onClick={() => {
                setWriteChecked(true);
                onRecordSkillPractice('dictation');
              }}
              className="min-h-[48px] flex-1 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-[15px] font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              Kiểm tra
            </button>
            <button
              type="button"
              onClick={() => {
                if (writeCueIdx + 1 >= activeVideo.cues.length) {
                  onCompleteVideo(activeVideo.id);
                  setWriteCueIdx(0);
                } else {
                  setWriteCueIdx((i) => i + 1);
                }
                setWriteInput('');
                setWriteChecked(false);
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>
                {writeCueIdx + 1 >= activeVideo.cues.length ? 'Hoàn thành bài' : 'Câu tiếp'}
              </span>
            </button>
          </div>
        </div>
      )}
      {/* SCREEN 4: WHITE eJOY BOTTOM-SHEET WORD LOOKUP (Matching Screenshot 4) */}
      {(defineLoading || defineError || definedWord) && (
        <div
          ref={wordPopoverRef}
          role="dialog"
          aria-label="Từ điển eJOY"
          className="fixed inset-x-0 bottom-[calc(59px+env(safe-area-inset-bottom))] z-50 lg:inset-x-auto lg:right-6 lg:bottom-5 lg:w-[460px] rounded-t-3xl lg:rounded-2xl bg-white text-[#0F172A] shadow-2xl border border-slate-200 max-h-[45dvh] lg:max-h-[58dvh] flex flex-col overflow-hidden"
        >
          {/* Floating Close Circle Top-Right */}
          <div className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2 border-b border-slate-100 shrink-0">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <div className="inline-flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                {(
                  [
                    { id: 'en', label: 'EN' },
                    { id: 'vi', label: 'VI' },
                    { id: 'ai', label: 'AI' },
                  ] as const
                ).map((t) => {
                  const active = dictSheetLangTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setDictSheetLangTab(t.id);
                        if (t.id === 'ai' && activeCue && !cueContextNote && !cueContextLoading) {
                          void handleExplainCueContext(activeCue.en);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-md text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#10B981] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.id === 'ai' && <Sparkles className="w-3 h-3 text-[#FACC15]" aria-hidden="true" />}
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setDictSheetLangTab('ai');
                  if (activeCue && !cueContextNote && !cueContextLoading) {
                    void handleExplainCueContext(activeCue.en);
                  }
                }}
                className="px-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[12px] font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3 text-[#FACC15]" aria-hidden="true" />
                <span>Explain</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDictShowFull((v) => !v);
                  if (dictSheetLangTab === 'ai') setDictSheetLangTab('vi');
                }}
                className={`px-2.5 py-1 rounded-full border text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  dictShowFull
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <BookOpenText className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                <span>Dict</span>
              </button>
            </div>

            <button
              type="button"
              onClick={closeWordInspectorAndResume}
              aria-label="Đóng và xem tiếp video"
              className="w-8 h-8 rounded-full bg-slate-900 text-white hover:bg-slate-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="px-4 py-3.5 overflow-y-auto flex-1 space-y-2.5">
            {defineLoading && !definedWord ? (
              <div className="flex items-center gap-2 py-4 text-slate-500 text-[15px]">
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" aria-hidden="true" />
                <span>Đang tra &ldquo;{selectedTapToken}&rdquo;...</span>
              </div>
            ) : defineError ? (
              <p className="text-[14px] text-[#E11D48] py-2">{defineError}</p>
            ) : definedWord ? (
              <>
                <h2 className="text-[22px] font-bold text-[#0F172A] leading-tight">
                  {definedWord.word}
                </h2>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const nextAcc: EnglishAccent = dictAccent === 'US' ? 'UK' : 'US';
                      setDictAccent(nextAcc);
                      speakEnglishWord(definedWord.word, playbackRate, { onError: onNoVoice }, nextAcc);
                    }}
                    aria-label={`Phát âm ${definedWord.word}`}
                    className="w-8 h-8 rounded-full bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="text-[15px] font-mono text-slate-600">
                    {definedWord.phonetic || getWordIpa(definedWord.word)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextAcc: EnglishAccent = dictAccent === 'US' ? 'UK' : 'US';
                      setDictAccent(nextAcc);
                      speakEnglishWord(definedWord.word, playbackRate, { onError: onNoVoice }, nextAcc);
                    }}
                    className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 cursor-pointer"
                  >
                    {dictAccent}
                  </button>
                </div>

                {definedWord.partOfSpeech && (
                  <p className="text-[14px] font-semibold italic text-[#10B981]">
                    {definedWord.partOfSpeech}
                  </p>
                )}

                {dictSheetLangTab === 'vi' && (
                  <div className="space-y-2">
                    <p className="text-[17px] font-medium text-[#0F172A] leading-snug">
                      {definedWord.meaningVi}
                    </p>
                    {(dictShowFull || definedWord.exampleEn) && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1 text-[13px]">
                        <p className="font-semibold text-slate-900">{definedWord.exampleEn}</p>
                        {definedWord.exampleVi && (
                          <p className="text-slate-600">{definedWord.exampleVi}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {dictSheetLangTab === 'en' && (
                  <div className="space-y-2 text-[14px]">
                    <p className="font-semibold text-slate-900">{definedWord.exampleEn}</p>
                    {definedWord.synonyms && definedWord.synonyms.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {definedWord.synonyms.map((syn) => (
                          <button
                            key={syn}
                            type="button"
                            onClick={() => void lookupTermOrPhrase(syn, definedWord.exampleEn)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[13px] font-medium cursor-pointer"
                          >
                            {syn}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {dictSheetLangTab === 'ai' && (
                  <div className="space-y-2 text-[13px]">
                    {cueContextLoading ? (
                      <div className="flex items-center gap-2 text-slate-500 py-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" aria-hidden="true" />
                        <span>Đang phân tích ngữ cảnh câu thoại...</span>
                      </div>
                    ) : cueContextError ? (
                      <p className="text-[#E11D48]">{cueContextError}</p>
                    ) : cueContextNote ? (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                        <p className="font-semibold text-slate-900">{cueContextNote.translationVi}</p>
                        {cueContextNote.grammarNotes.length > 0 && (
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                            {cueContextNote.grammarNotes.map((g, i) => (
                              <li key={i}>{g}</li>
                            ))}
                          </ul>
                        )}
                        {cueContextNote.idiomsOrPhrasalVerbs.length > 0 && (
                          <div className="pt-1 border-t border-slate-200 space-y-0.5">
                            {cueContextNote.idiomsOrPhrasalVerbs.map((item) => (
                              <p key={item.phrase}>
                                <strong className="text-[#2563EB]">{item.phrase}</strong>:{' '}
                                {item.meaningVi}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}

                {dictShowFull &&
                  definedWord.collocations &&
                  definedWord.collocations.length > 0 && (
                    <div className="pt-1 space-y-1">
                      <p className="text-[12px] font-semibold text-slate-500">Cụm từ đi kèm:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {definedWord.collocations.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => void lookupTermOrPhrase(col, definedWord.exampleEn)}
                            className="px-2 py-0.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-[12px] font-semibold cursor-pointer"
                          >
                            {col}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
              </>
            ) : null}
          </div>

          {/* Bottom Sticky Bar: Pin · Slow Audio · + Add to · Wordbook Dropdown (Matching Screenshot 4) */}
          {definedWord && (
            <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {activeCue && (
                  <button
                    type="button"
                    onClick={() =>
                      toggleSaveCueNote(
                        activeCue.id,
                        activeCue.startSec,
                        activeCue.en,
                        activeCue.vi,
                      )
                    }
                    aria-label="Ghim câu"
                    className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    speakEnglishWord(definedWord.word, 0.75, { onError: onNoVoice }, dictAccent)
                  }
                  aria-label="Đọc chậm từ này"
                  className="px-2 h-9 rounded-lg text-slate-600 hover:bg-slate-100 text-[12px] font-semibold cursor-pointer"
                >
                  0.75x
                </button>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  disabled={definedAlreadySaved}
                  onClick={() => {
                    playCorrectSfx();
                    setVideoCombo((c) => c + 1);
                    onSaveVocabToDeck({
                      lang: 'en',
                      word: definedWord.word,
                      phonetic: definedWord.phonetic || getWordIpa(definedWord.word),
                      partOfSpeech: definedWord.partOfSpeech,
                      meaningVi: definedWord.meaningVi,
                      exampleEn: definedWord.exampleEn || activeCue?.en || '',
                      exampleVi: definedWord.exampleVi || activeCue?.vi || '',
                      collocations: definedWord.collocations,
                      synonyms: definedWord.synonyms,
                      imageUrl: '',
                      confidence: 1,
                      originalWord: definedWord.word,
                      originalMeaningVi: definedWord.meaningVi,
                      wordbookId: targetWordbookId,
                      sourceType: 'video',
                      sourceTitle: activeVideo.titleVi,
                    });
                  }}
                  className={`min-h-[36px] px-3.5 py-1 rounded-full text-[13px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                    definedAlreadySaved
                      ? 'bg-[#10B981]/15 text-[#059669] border border-[#10B981]/40 cursor-default'
                      : 'border border-[#2563EB] text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer'
                  }`}
                >
                  {definedAlreadySaved ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Added</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add to</span>
                    </>
                  )}
                </button>

                <label htmlFor="video-wordbook-select" className="sr-only">
                  Chọn sổ từ để lưu
                </label>
                <select
                  id="video-wordbook-select"
                  value={targetWordbookId}
                  onChange={(e) => setTargetWordbookId(e.target.value)}
                  className="min-h-[36px] max-w-[140px] px-2 py-1 rounded-lg bg-white text-slate-700 text-[13px] font-medium border border-slate-200 cursor-pointer truncate"
                >
                  {wordbooks.map((wb) => (
                    <option key={wb.id} value={wb.id}>
                      {wb.nameVi}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
