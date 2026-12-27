import {
  BookMarked,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  MessageCircle,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  IdentifiedCandidate,
  SceneIdentifyResult,
  VocabCard,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { getWordIpa } from '../utils/ipaLookup';
import { compareEnglishSentences } from '../utils/practiceLogic';
import { playCorrectSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import {
  speakEnglishWord,
  speakWithSyncedSubtitles,
  stopSpeaking,
  type EnglishAccent,
} from '../utils/speech';

type StudioTab = 'vocab' | 'story' | 'practice';

interface CameraLearningStudioProps {
  sceneResult: SceneIdentifyResult;
  capturedImageUrl: string | null;
  croppedSceneImages: Record<number, string>;
  maxSceneLabels: 2 | 3 | 4;
  onChangeMaxLabels: (cap: 2 | 3 | 4) => void;
  selectedIdx: number;
  onSelectIdx: (idx: number) => void;
  sceneSlowSpeed: boolean;
  onToggleSlowSpeed: () => void;
  cards: VocabCard[];
  chatOpen: boolean;
  sceneWordbookId: string;
  onSaveCard: (card: IdentifiedCandidate) => void;
  onSaveBatchCards: (cards: IdentifiedCandidate[]) => void;
  onOpenChat: () => void;
  onRetryCamera: () => void;
  onRecordSpeakingPractice: () => void;
  onNoVoice: () => void;
  huntMatchedWord?: string | null;
  huntDexCode?: string | null;
}

const FALLBACK_BOXES: [number, number, number, number][] = [
  [14, 8, 56, 44],
  [48, 28, 86, 66],
  [16, 56, 60, 90],
  [58, 66, 90, 94],
];

const EXTRA_QUIZ_DISTRACTORS = [
  'cửa sổ bằng gỗ',
  'quyển sổ ghi chép',
  'bàn phím máy tính',
  'chiếc đèn để bàn',
  'chìa khóa nhà',
  'túi xách da',
];

export function CameraLearningStudio({
  sceneResult,
  capturedImageUrl,
  croppedSceneImages,
  maxSceneLabels,
  onChangeMaxLabels,
  selectedIdx,
  onSelectIdx,
  sceneSlowSpeed,
  onToggleSlowSpeed,
  cards,
  chatOpen,
  sceneWordbookId,
  onSaveCard,
  onSaveBatchCards,
  onOpenChat,
  onRetryCamera,
  onRecordSpeakingPractice,
  onNoVoice,
  huntMatchedWord,
  huntDexCode,
}: CameraLearningStudioProps) {
  const [studioTab, setStudioTab] = useState<StudioTab>('vocab');
  const [accent, setAccent] = useState<EnglishAccent>('US');
  const [activeSubTarget, setActiveSubTarget] = useState<'example' | 'story' | null>(null);
  const [activeSubWordIdx, setActiveSubWordIdx] = useState<number>(-1);
  const stopSubRef = useRef<(() => void) | null>(null);

  // Quick recall quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizChoice, setQuizChoice] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  // Pronunciation shadowing mic state
  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recRef = useRef<any>(null);

  const visibleObjects = useMemo(
    () => sceneResult.objects.slice(0, maxSceneLabels),
    [sceneResult.objects, maxSceneLabels],
  );
  const clampedIdx = selectedIdx >= visibleObjects.length ? 0 : selectedIdx;
  const activeObj = visibleObjects[clampedIdx] ?? visibleObjects[0] ?? null;
  const speechRate = sceneSlowSpeed ? 0.72 : 0.96;

  useEffect(() => {
    return () => {
      stopSubRef.current?.();
      try {
        recRef.current?.stop();
      } catch {
        // Ignore cleanup error
      }
    };
  }, []);

  useEffect(() => {
    setSpokenText('');
    setMicError(null);
  }, [clampedIdx, studioTab]);

  useEffect(() => {
    setQuizIdx(0);
    setQuizChoice(null);
    setQuizScore(0);
    setQuizDone(false);
  }, [sceneResult]);

  const buildCandidate = (
    obj: SceneIdentifyResult['objects'][number],
    idx: number,
  ): IdentifiedCandidate => ({
    lang: 'en',
    word: obj.word,
    phonetic: obj.phonetic || getWordIpa(obj.word),
    partOfSpeech: obj.partOfSpeech,
    meaningVi: obj.meaningVi,
    exampleEn: obj.exampleEn,
    exampleVi: obj.exampleVi,
    collocations: obj.collocations,
    imageUrl: croppedSceneImages[idx] || capturedImageUrl || '',
    confidence: 0.92,
    originalWord: obj.word,
    originalMeaningVi: obj.meaningVi,
    wordbookId: sceneWordbookId,
    sourceType: 'camera',
    sourceTitle: 'Chụp khung cảnh',
  });

  const missingObjects = visibleObjects
    .map((obj, idx) => ({ obj, idx }))
    .filter(({ obj }) => !isCardInDeck(cards, obj.word, 'en'));

  const speakWord = (text: string, nextAccent: EnglishAccent = accent) => {
    stopSubRef.current?.();
    setActiveSubTarget(null);
    setActiveSubWordIdx(-1);
    speakEnglishWord(text, speechRate, { onError: onNoVoice }, nextAccent);
  };

  const playSynced = (target: 'example' | 'story', textEn: string) => {
    stopSubRef.current?.();
    setActiveSubTarget(target);
    setActiveSubWordIdx(0);
    stopSubRef.current = speakWithSyncedSubtitles(
      textEn,
      speechRate,
      (wordIdx) => setActiveSubWordIdx(wordIdx),
      {
        onEnd: () => {
          setActiveSubTarget(null);
          setActiveSubWordIdx(-1);
        },
        onError: () => {
          setActiveSubTarget(null);
          setActiveSubWordIdx(-1);
          onNoVoice();
        },
      },
    );
  };

  const quizItem = visibleObjects[quizIdx] ?? visibleObjects[0];
  const quizOptions = useMemo(() => {
    if (!quizItem) return [];
    const pool = visibleObjects
      .map((o) => o.meaningVi)
      .filter((m) => m && m !== quizItem.meaningVi);
    const needed = 4 - (1 + pool.length);
    const distractors = [
      ...pool,
      ...EXTRA_QUIZ_DISTRACTORS.filter(
        (d) => d !== quizItem.meaningVi && !pool.includes(d),
      ).slice(0, Math.max(0, needed)),
    ].slice(0, 3);
    const merged = [quizItem.meaningVi, ...distractors];
    // Deterministic shuffle per index so options don't jump on re-render
    return merged.sort((a, b) => {
      const ha = (a.charCodeAt(0) + quizIdx * 7) % 19;
      const hb = (b.charCodeAt(0) + quizIdx * 7) % 19;
      return ha - hb;
    });
  }, [quizIdx, quizItem, visibleObjects]);

  const handleToggleMic = () => {
    if (isListening) {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore stop error
      }
      setIsListening(false);
      return;
    }

    const SpeechRecCtor =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setMicError('Trình duyệt này chưa hỗ trợ thu âm trực tiếp. Bạn có thể nghe mẫu và đọc theo nhé.');
      return;
    }

    setMicError(null);
    setSpokenText('');
    stopSpeaking();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec = new (SpeechRecCtor as any)();
      rec.lang = accent === 'UK' ? 'en-GB' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev: { results: { 0: { 0: { transcript: string } } } }) => {
        const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) {
          setSpokenText(transcript);
          onRecordSpeakingPractice();
        }
      };
      rec.onerror = () => {
        setMicError('Chưa nghe rõ giọng bạn. Thử nói gần micro hơn rồi nhấn lại nhé.');
        setIsListening(false);
      };
      rec.onend = () => setIsListening(false);
      recRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const micComparison = useMemo(() => {
    if (!spokenText || !activeObj) return null;
    const targetSentence = activeObj.exampleEn || activeObj.word;
    const full = compareEnglishSentences(targetSentence, spokenText);
    const wordOnly = compareEnglishSentences(activeObj.word, spokenText);
    return full.accuracyPercent >= wordOnly.accuracyPercent ? full : wordOnly;
  }, [activeObj, spokenText]);

  const activeSaved = activeObj ? isCardInDeck(cards, activeObj.word, 'en') : false;

  const photoStage = (
    <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-sm">
      {huntMatchedWord && huntDexCode && (
        <div className="rounded-2xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#059669]/15 px-3.5 py-2.5 text-[13.5px] font-semibold text-[#047857] dark:text-[#34D399]">
          Đã phát hiện mục tiêu săn {huntDexCode} ({huntMatchedWord})! Bấm Lưu để mở khóa thưởng.
        </div>
      )}

      {/* Clean header row */}
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
          Chạm số trên ảnh để học từ
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">Số vật:</span>
          <div
            role="group"
            aria-label="Giới hạn số vật trên ảnh"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#F1F5F9] dark:bg-[#0F172A] border border-[var(--border-hairline)]"
          >
            {([2, 3, 4] as const).map((cap) => {
              const active = maxSceneLabels === cap;
              return (
                <button
                  key={cap}
                  type="button"
                  onClick={() => onChangeMaxLabels(cap)}
                  aria-pressed={active}
                  className={`min-w-[28px] min-h-[26px] px-2 rounded-md text-[12px] font-bold tabular-nums cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {cap}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Crisp photo with single active bounding box + minimal numbered pins for others */}
      {capturedImageUrl && (
        <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#060911] border border-[var(--border-hairline)]">
          <img
            src={capturedImageUrl}
            alt="Ảnh khung cảnh vừa chụp"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />

          {visibleObjects.map((obj, idx) => {
            const [yMin, xMin, yMax, xMax] = obj.box ?? FALLBACK_BOXES[idx % FALLBACK_BOXES.length];
            const isSelected = idx === clampedIdx;
            const centerY = Math.min(92, Math.max(8, yMin + (yMax - yMin) * 0.5));
            const centerX = Math.min(88, Math.max(12, xMin + (xMax - xMin) * 0.5));
            const labelTopClass = yMin < 12 ? 'top-2' : '-top-3.5';
            const labelSideClass = xMin > 65 ? 'right-1' : 'left-1';

            if (isSelected) {
              return (
                <button
                  key={`active-box-${obj.word}-${idx}`}
                  type="button"
                  onClick={() => speakWord(obj.word)}
                  style={{
                    top: `${yMin}%`,
                    left: `${xMin}%`,
                    width: `${Math.max(14, xMax - xMin)}%`,
                    height: `${Math.max(14, yMax - yMin)}%`,
                  }}
                  aria-label={`Đang chọn ${obj.word} (${obj.meaningVi}), chạm để nghe lại`}
                  aria-pressed="true"
                  className="absolute rounded-xl border-2 border-[#60A5FA] bg-[#2563EB]/16 shadow-[0_0_0_3px_rgba(37,99,235,0.28)] z-20 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span aria-hidden="true" className="absolute -top-0.5 -left-0.5 w-3.5 h-3.5 border-t-[3px] border-l-[3px] border-white rounded-tl-lg" />
                  <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 border-t-[3px] border-r-[3px] border-white rounded-tr-lg" />
                  <span aria-hidden="true" className="absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 border-b-[3px] border-l-[3px] border-white rounded-bl-lg" />
                  <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 border-b-[3px] border-r-[3px] border-white rounded-br-lg" />
                  <span
                    className={`absolute ${labelTopClass} ${labelSideClass} px-2.5 py-0.5 rounded-lg bg-[#2563EB] text-white text-[12px] font-bold whitespace-nowrap shadow-md`}
                  >
                    {idx + 1}. {obj.word}
                  </span>
                </button>
              );
            }

            return (
              <button
                key={`pin-${obj.word}-${idx}`}
                type="button"
                onClick={() => {
                  onSelectIdx(idx);
                  speakWord(obj.word);
                }}
                style={{ top: `${centerY}%`, left: `${centerX}%` }}
                aria-label={`Chọn từ ${obj.word} (${obj.meaningVi})`}
                aria-pressed="false"
                className="group absolute -translate-x-1/2 -translate-y-1/2 z-30 h-7 min-w-[28px] px-2 rounded-full bg-[#0B1220]/82 hover:bg-[#2563EB] text-white text-[12px] font-bold ring-2 ring-white/85 shadow-md inline-flex items-center gap-1 cursor-pointer transition-all hover:scale-105 whitespace-nowrap"
              >
                <span className="tabular-nums">{idx + 1}</span>
                <span className="hidden group-hover:inline">{obj.word}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Detected objects thumbnail strip — all items visible with zero clipping */}
      <div className="flex flex-wrap items-center gap-2">
        {visibleObjects.map((obj, idx) => {
          const isSelected = idx === clampedIdx;
          const saved = isCardInDeck(cards, obj.word, 'en');
          const thumb = croppedSceneImages[idx] || capturedImageUrl;
          return (
            <button
              key={`chip-${obj.word}-${idx}`}
              type="button"
              onClick={() => {
                onSelectIdx(idx);
                speakWord(obj.word);
              }}
              aria-pressed={isSelected}
              className={`min-h-[38px] pl-1 pr-2.5 rounded-xl border flex items-center gap-1.5 text-left cursor-pointer transition-all whitespace-nowrap ${
                isSelected
                  ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/50'
              }`}
            >
              <span className="w-7 h-7 rounded-lg overflow-hidden bg-[#E2E8F0] dark:bg-[#1E293B] shrink-0 block">
                {thumb && (
                  <img
                    src={thumb}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
              </span>
              <span className="text-[13px] font-bold">
                {idx + 1}. {obj.word}
              </span>
              {saved && (
                <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Primary actions row — cleanly balanced on mobile (zero orphan button!) */}
      <div className="space-y-2 pt-0.5">
        <button
          type="button"
          disabled={missingObjects.length === 0}
          onClick={() =>
            onSaveBatchCards(missingObjects.map(({ obj, idx }) => buildCandidate(obj, idx)))
          }
          className={`min-h-[44px] w-full px-4 py-2 rounded-xl text-[14px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
            missingObjects.length === 0
              ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
              : 'duo-btn-blue cursor-pointer'
          }`}
        >
          {missingObjects.length === 0 ? (
            <>
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Đã lưu cả {visibleObjects.length} từ vào Bộ sưu tập</span>
            </>
          ) : (
            <>
              <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Lưu tất cả ({missingObjects.length} từ mới)</span>
            </>
          )}
        </button>

        <div className={`grid gap-2 ${chatOpen ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {!chatOpen && (
            <button
              type="button"
              onClick={onOpenChat}
              className="duo-btn-surface min-h-[42px] px-3 py-2 rounded-xl text-[#2563EB] dark:text-[#60A5FA] text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Nói với Lumi</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRetryCamera}
            className="duo-btn-surface min-h-[42px] px-3 py-2 rounded-xl text-[#0F172A] dark:text-[#F1F5F9] text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Chụp ảnh khác</span>
          </button>
        </div>
      </div>
    </div>
  );

  // If chat is open, render the photo stage only (parent renders CaptureConversationPanel on the right)
  if (chatOpen) {
    return photoStage;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6">{photoStage}</div>

      {/* Right Column: Always-Open Learning Studio */}
      <div className="lg:col-span-6 studio-card rounded-3xl overflow-hidden shadow-sm">
        {/* Studio Mode Switcher */}
        <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Chế độ học từ ảnh"
            className="inline-flex items-center p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#0F172A] border border-[var(--border-hairline)]"
          >
            {(
              [
                { id: 'vocab', label: 'Từ vựng' },
                { id: 'story', label: 'Cả cảnh' },
                { id: 'practice', label: 'Luyện nhanh' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={studioTab === tab.id}
                onClick={() => {
                  playTapSfx();
                  setStudioTab(tab.id);
                }}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  studioTab === tab.id
                    ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F1F5F9] dark:bg-[#0F172A] border border-[var(--border-hairline)]">
              {(['US', 'UK'] as const).map((acc) => (
                <button
                  key={acc}
                  type="button"
                  onClick={() => {
                    setAccent(acc);
                    if (activeObj) speakWord(activeObj.word, acc);
                  }}
                  aria-pressed={accent === acc}
                  className={`min-h-[28px] px-2 rounded-md text-[11.5px] font-bold cursor-pointer transition-colors ${
                    accent === acc
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {acc}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleSlowSpeed}
              aria-pressed={sceneSlowSpeed}
              className={`min-h-[30px] px-2.5 rounded-lg border text-[12px] font-semibold tabular-nums cursor-pointer transition-colors whitespace-nowrap ${
                sceneSlowSpeed
                  ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {sceneSlowSpeed ? '0.7x' : '1.0x'}
            </button>
          </div>
        </div>

        {/* Tab 1: Active Vocabulary Breakdown (Open by default!) */}
        {studioTab === 'vocab' && activeObj && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-[12.5px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  Từ {clampedIdx + 1}/{visibleObjects.length}
                  {activeObj.partOfSpeech ? ` · ${activeObj.partOfSpeech}` : ''}
                </p>
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h2 className="font-display-serif text-[32px] font-bold leading-tight text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeObj.word}
                  </h2>
                  <span className="text-[15px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                    {activeObj.phonetic || getWordIpa(activeObj.word)}
                  </span>
                </div>
                <p className="text-[18px] font-semibold text-[#334155] dark:text-[#E2E8F0]">
                  {activeObj.meaningVi}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => speakWord(activeObj.word)}
                  aria-label={`Nghe phát âm từ ${activeObj.word}`}
                  className="min-w-[42px] min-h-[42px] rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Volume2 className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={activeSaved}
                  onClick={() => {
                    playCorrectSfx();
                    onSaveCard(buildCandidate(activeObj, clampedIdx));
                  }}
                  className={`min-h-[42px] px-4 rounded-xl text-[13.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                    activeSaved
                      ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                      : 'duo-btn-blue cursor-pointer'
                  }`}
                >
                  {activeSaved ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Đã lưu</span>
                    </>
                  ) : (
                    <>
                      <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Lưu từ</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Bilingual Example Sentence */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  Ví dụ thực tế từ ảnh
                </span>
                <button
                  type="button"
                  onClick={() =>
                    playSynced('example', activeObj.exampleEn || activeObj.word)
                  }
                  className="min-h-[30px] px-2.5 rounded-lg bg-white dark:bg-[#111827] border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Nghe câu</span>
                </button>
              </div>

              <p className="text-[16px] font-semibold leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                {activeObj.exampleEn
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((w, wIdx) => {
                    const highlighted =
                      activeSubTarget === 'example' && activeSubWordIdx === wIdx;
                    return (
                      <span
                        key={`${w}-${wIdx}`}
                        className={`inline-block mr-1 px-0.5 rounded transition-colors ${
                          highlighted ? 'bg-[#2563EB] text-white' : ''
                        }`}
                      >
                        {w}
                      </span>
                    );
                  })}
              </p>
              <p className="text-[14px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {activeObj.exampleVi}
              </p>
            </div>

            {/* Interactive Collocations */}
            {activeObj.collocations.length > 0 && (
              <div className="space-y-2">
                <p className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Cụm từ hay đi kèm (chạm để nghe)
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeObj.collocations.slice(0, 4).map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => speakWord(col)}
                      className="min-h-[36px] px-3 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#0F172A] hover:border-[#2563EB] text-[13.5px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                      <span>{col}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick action row: Practice right here + Prev/Next */}
            <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setStudioTab('practice')}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#EFF6FF] dark:bg-[#1E293B] hover:bg-[#DBEAFE] dark:hover:bg-[#334155] text-[#2563EB] dark:text-[#60A5FA] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>Luyện nói &amp; nhớ ngay</span>
              </button>

              {visibleObjects.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Vật trước"
                    onClick={() => {
                      const next = (clampedIdx - 1 + visibleObjects.length) % visibleObjects.length;
                      onSelectIdx(next);
                      speakWord(visibleObjects[next].word);
                    }}
                    className="min-w-[38px] min-h-[38px] rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Vật tiếp theo"
                    onClick={() => {
                      const next = (clampedIdx + 1) % visibleObjects.length;
                      onSelectIdx(next);
                      speakWord(visibleObjects[next].word);
                    }}
                    className="min-w-[38px] min-h-[38px] rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Full Bilingual Scene Description + All Words Checklist */}
        {studioTab === 'story' && (
          <div className="p-4 sm:p-5 space-y-4">
            {sceneResult.storyEn ? (
              <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    Mô tả toàn bộ khung cảnh
                  </span>
                  <button
                    type="button"
                    onClick={() => playSynced('story', sceneResult.storyEn)}
                    className="min-h-[32px] px-3 rounded-lg bg-white dark:bg-[#111827] border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Đọc cả đoạn</span>
                  </button>
                </div>
                <p className="text-[15.5px] font-medium text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                  {sceneResult.storyEn
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((w, wIdx) => {
                      const highlighted =
                        activeSubTarget === 'story' && activeSubWordIdx === wIdx;
                      return (
                        <span
                          key={`story-${w}-${wIdx}`}
                          className={`inline-block mr-1 px-0.5 rounded transition-colors ${
                            highlighted ? 'bg-[#2563EB] text-white' : ''
                          }`}
                        >
                          {w}
                        </span>
                      );
                    })}
                </p>
                {sceneResult.storyVi && (
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed pt-1 border-t border-[var(--border-hairline)]">
                    {sceneResult.storyVi}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                Chưa có đoạn mô tả cho ảnh này.
              </p>
            )}

            <div className="space-y-2">
              <p className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                Danh sách từ trong ảnh ({visibleObjects.length} từ)
              </p>
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-2xl overflow-hidden">
                {visibleObjects.map((obj, idx) => {
                  const saved = isCardInDeck(cards, obj.word, 'en');
                  return (
                    <div
                      key={`row-${obj.word}-${idx}`}
                      className="px-3.5 py-2.5 bg-white dark:bg-[#0F172A] flex items-center justify-between gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectIdx(idx);
                          setStudioTab('vocab');
                          speakWord(obj.word);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-[14.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {idx + 1}. {obj.word}
                          </span>
                          <span className="text-[12px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                            {obj.phonetic || getWordIpa(obj.word)}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8] truncate">
                          {obj.meaningVi}
                        </p>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => speakWord(obj.word)}
                          aria-label={`Nghe từ ${obj.word}`}
                          className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={saved}
                          onClick={() => onSaveCard(buildCandidate(obj, idx))}
                          className={`min-h-[32px] px-2.5 rounded-lg text-[12px] font-semibold ${
                            saved
                              ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                              : 'bg-[#2563EB] text-white cursor-pointer'
                          }`}
                        >
                          {saved ? 'Đã lưu' : 'Lưu'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Active Recall Quiz + Real Pronunciation Check */}
        {studioTab === 'practice' && activeObj && (
          <div className="p-4 sm:p-5 space-y-5">
            {/* Block A: Real Pronunciation Mic */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  1. Tập nói theo mẫu ({accent})
                </p>
                <button
                  type="button"
                  onClick={() => speakWord(activeObj.exampleEn || activeObj.word)}
                  className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 cursor-pointer hover:underline"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Nghe mẫu</span>
                </button>
              </div>
              <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                {activeObj.exampleEn || activeObj.word}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`min-h-[40px] px-4 rounded-xl text-[13.5px] font-bold inline-flex items-center gap-2 cursor-pointer transition-all ${
                    isListening
                      ? 'bg-[#E11D48] text-white ring-4 ring-[#E11D48]/20'
                      : 'duo-btn-blue'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-4 h-4" aria-hidden="true" />
                      <span>Dừng thu âm</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" aria-hidden="true" />
                      <span>Nhấn để đọc thử</span>
                    </>
                  )}
                </button>
                {spokenText && micComparison && (
                  <span className="text-[13px] font-bold tabular-nums text-[#059669] dark:text-[#34D399]">
                    Khớp {micComparison.accuracyPercent}%
                  </span>
                )}
              </div>

              {micError && (
                <p className="text-[12.5px] text-[#E11D48] dark:text-[#FB7185]">{micError}</p>
              )}

              {spokenText && micComparison && (
                <div className="p-3 rounded-xl bg-white dark:bg-[#111827] border border-[var(--border-hairline)] space-y-1">
                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                    Bạn vừa nói: <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">{spokenText}</span>
                  </p>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {micComparison.expectedTokens.map((tok, i) => (
                      <span
                        key={`${tok.word}-${i}`}
                        className={`px-1.5 py-0.5 rounded text-[12.5px] font-semibold ${
                          tok.matched
                            ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399]'
                            : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {tok.word}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Block B: Instant Recall Quiz */}
            {quizItem && (
              <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>2. Nhớ nhanh nghĩa từ</span>
                  </p>
                  <span className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {quizDone ? `Xong · ${quizScore}/${visibleObjects.length}` : `Câu ${quizIdx + 1}/${visibleObjects.length}`}
                  </span>
                </div>

                {quizDone ? (
                  <div className="py-3 text-center space-y-2.5">
                    <p className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Bạn trả lời đúng {quizScore}/{visibleObjects.length} từ trong ảnh!
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setQuizIdx(0);
                        setQuizChoice(null);
                        setQuizScore(0);
                        setQuizDone(false);
                      }}
                      className="duo-btn-surface min-h-[38px] px-4 rounded-xl text-[13px] font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Làm lại</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {quizItem.word}
                        </p>
                        <p className="text-[12.5px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                          {quizItem.phonetic || getWordIpa(quizItem.word)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakWord(quizItem.word)}
                        aria-label={`Nghe từ ${quizItem.word}`}
                        className="w-9 h-9 rounded-xl bg-white dark:bg-[#111827] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {quizOptions.map((opt) => {
                        const isCorrect = opt === quizItem.meaningVi;
                        const isPicked = quizChoice === opt;
                        const answered = quizChoice !== null;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={answered}
                            onClick={() => {
                              setQuizChoice(opt);
                              if (isCorrect) {
                                playCorrectSfx();
                                setQuizScore((s) => s + 1);
                              } else {
                                playWrongSfx();
                              }
                              speakWord(quizItem.word);
                            }}
                            className={`min-h-[42px] px-3 py-2 rounded-xl border text-left text-[13.5px] font-medium flex items-center justify-between gap-2 transition-colors ${
                              answered && isCorrect
                                ? 'border-[#059669] bg-[#ECFDF5] dark:bg-[#059669]/20 text-[#047857] dark:text-[#34D399]'
                                : answered && isPicked
                                  ? 'border-[#E11D48] bg-[#FFF1F2] dark:bg-[#E11D48]/20 text-[#BE123C] dark:text-[#FB7185]'
                                  : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB] cursor-pointer'
                            }`}
                          >
                            <span className="truncate">{opt}</span>
                            {answered && isCorrect && (
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            {answered && isPicked && !isCorrect && (
                              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {quizChoice !== null && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            if (quizIdx + 1 >= visibleObjects.length) {
                              setQuizDone(true);
                            } else {
                              setQuizIdx((i) => i + 1);
                              setQuizChoice(null);
                            }
                          }}
                          className="duo-btn-blue min-h-[38px] px-4 rounded-xl text-[13px] font-bold cursor-pointer"
                        >
                          {quizIdx + 1 >= visibleObjects.length ? 'Xem kết quả' : 'Câu tiếp →'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
