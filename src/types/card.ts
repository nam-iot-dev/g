export type TabId = 'learn' | 'video' | 'knowledge' | 'capture' | 'review' | 'deck' | 'settings';

export type KnowledgeMode = 'grammar' | 'ipa' | 'writing' | 'lessons' | 'analyzer';

export type SortOrder = 'newest' | 'az';

export type LearningLanguage = 'en' | 'zh';

export type ThemeMode = 'system' | 'light' | 'dark';

export type SpeechSpeed = 'normal' | 'slow';

export type NewCardsPerDay = 5 | 10 | 20;

export type DailyGoal = 5 | 10 | 20 | 30;

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2';

export type ReviewMode = 'fsrs' | 'roleplay' | 'exam' | 'games' | 'stats';

export type MasteryTier = 'all' | 'new' | 'learning' | 'mastered';

export type CardSourceType =
  | 'camera'
  | 'video'
  | 'reading'
  | 'lesson'
  | 'lookup'
  | 'csv'
  | 'wordstore'
  | 'extension';

export interface ExtensionInboxItem {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  sourceUrl: string;
  sourceTitle: string;
  capturedAt: string;
  wordbookId?: string;
  savedToDeck?: boolean;
}

export type VideoSubtitleMode = 'dual' | 'blur-vi' | 'en' | 'off';

export type VideoPlaybackRate = 0.5 | 0.75 | 1 | 1.25 | 1.5;

export interface VideoKeyVocabItem {
  word: string;
  meaningVi: string;
  phonetic?: string;
  exampleEn: string;
  exampleVi: string;
}

export interface SavedVideoNote {
  id: string;
  videoId: string;
  cueId: string;
  startSec: number;
  en: string;
  vi: string;
  createdAt: string;
}

export interface Wordbook {
  id: string;
  nameVi: string;
  descriptionVi: string;
  createdAt: string;
  isDefault?: boolean;
}

export interface FsrsSnapshot {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: string;
}

export interface VocabCard {
  id: string;
  lang: LearningLanguage;
  word: string;
  phonetic: string;
  partOfSpeech?: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  synonyms?: string[];
  collocations?: string[];
  notes?: string;
  imageUrl: string;
  addedAt: string;
  confidence?: number;
  originalWord?: string;
  originalMeaningVi?: string;
  wordbookId?: string;
  sourceType?: CardSourceType;
  sourceTitle?: string;
  fsrs?: FsrsSnapshot;
}

export interface IdentifiedCandidate {
  lang: LearningLanguage;
  word: string;
  phonetic: string;
  partOfSpeech?: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  synonyms?: string[];
  collocations?: string[];
  notes?: string;
  imageUrl: string;
  confidence: number;
  originalWord: string;
  originalMeaningVi: string;
  wordbookId?: string;
  sourceType?: CardSourceType;
  sourceTitle?: string;
}

export interface SceneObjectItem {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  collocations: string[];
  /** Normalized bounding box [ymin, xmin, ymax, xmax] as percentages 0-100 */
  box?: [number, number, number, number];
}

export interface SceneIdentifyResult {
  objects: SceneObjectItem[];
  storyEn: string;
  storyVi: string;
  openingQuestionEn?: string;
  openingQuestionVi?: string;
  suggestedReplies?: string[];
}

export interface OcrVocabItem {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
}

export interface OcrTextIdentifyResult {
  extractedTextEn: string;
  translationVi: string;
  contextNoteVi: string;
  keyVocabulary: OcrVocabItem[];
}

export interface GrammarPracticeQuestion {
  promptVi: string;
  questionEn: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface RoleplaySummaryResult {
  overallScore: number;
  fluencyScore: number;
  grammarScore: number;
  vocabScore: number;
  cefrEstimate: CefrLevel;
  strengthsVi: string[];
  nextStepsVi: string[];
  keyTakeaways: {
    phrase: string;
    meaningVi: string;
  }[];
}

export interface WordStoreItem {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  collocations: string[];
  synonyms: string[];
}

export interface WordStorePack {
  id: string;
  titleVi: string;
  subtitleVi: string;
  categoryVi: string;
  level: CefrLevel;
  targetWordbookId: string;
  items: WordStoreItem[];
}

export interface SpeakingDiffToken {
  expected: string;
  matched: boolean;
}

export interface SpeakingEvaluation {
  score: number;
  matchedCount: number;
  totalCount: number;
  tokens: SpeakingDiffToken[];
  aiFeedbackVi?: string;
  naturalAlternative?: string;
}

export interface WritingFeedbackResult {
  score: number;
  correctedEn: string;
  nativeUpgradeEn: string;
  grammarIssues: string[];
  explanationVi: string;
}

export interface IpaPhoneme {
  symbol: string;
  category: 'vowel' | 'diphthong' | 'consonant';
  exampleWord: string;
  phonetic: string;
  meaningVi: string;
  tipVi: string;
}

export interface DailyQuest {
  id: string;
  titleVi: string;
  current: number;
  target: number;
  xpReward: number;
  completed: boolean;
}

export type VideoStepMode = 'watch' | 'quiz' | 'shadow' | 'roleplay' | 'write';

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  speaker?: string;
  en: string;
  vi: string;
  highlightNote?: string;
}

export interface VideoLesson {
  id: string;
  titleVi: string;
  titleEn: string;
  channelVi: string;
  level: CefrLevel;
  durationSec: number;
  coverImageUrl: string;
  youtubeId?: string;
  descriptionVi: string;
  cues: SubtitleCue[];
  isCustom?: boolean;
  transcribedUntilSec?: number;
  hasMoreChunks?: boolean;
  transcriptSource?: string;
}

export interface PronunciationCoachResult {
  score: number;
  phonemeTipVi: string;
  stressTipVi: string;
  linkingTipVi: string;
  focusWords: {
    word: string;
    ipa: string;
    issueVi: string;
  }[];
  naturalAlternative: string;
}

export interface DefinedWordResult {
  word: string;
  phonetic: string;
  partOfSpeech?: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  synonyms?: string[];
  collocations?: string[];
}

export interface ContextAnalysisResult {
  translationVi: string;
  grammarNotes: string[];
  idiomsOrPhrasalVerbs: {
    phrase: string;
    meaningVi: string;
    note: string;
  }[];
  keyVocabulary: {
    word: string;
    phonetic: string;
    partOfSpeech: string;
    meaningVi: string;
    exampleEn: string;
    exampleVi: string;
  }[];
}

export type CapturePhase =
  | 'camera-loading'
  | 'camera-ready'
  | 'camera-denied'
  | 'camera-unavailable'
  | 'recognizing'
  | 'recognition-error'
  | 'result';

export interface ToastMessage {
  id: number;
  text: string;
  variant: 'success' | 'error' | 'info';
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
}

export interface AppSettings {
  newCardsPerDay: NewCardsPerDay;
  dailyGoal: DailyGoal;
  themeMode: ThemeMode;
  speechSpeed: SpeechSpeed;
  reminderEnabled: boolean;
  reminderTime: string;
  maxSceneObjects?: number;
}

export interface DailyReviewStats {
  date: string;
  newCardsReviewedToday: number;
  reviewedTodayCount: number;
}

export interface UserProgress {
  xp: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  activityByDate: Record<string, number>;
  placementLevel: CefrLevel | null;
  completedLessonIds: string[];
  completedVideoIds: string[];
  gamesPlayedCount: number;
  dictationCompletedCount: number;
  readingCompletedCount: number;
  speakingCompletedCount: number;
  hearts?: number;
  gems?: number;
  streakFreezes?: number;
}

export type LessonExercise =
  | {
      id: string;
      type: 'intro';
      word: string;
      phonetic: string;
      partOfSpeech: string;
      meaningVi: string;
      exampleEn: string;
      exampleVi: string;
      imageUrl?: string;
      tipVi?: string;
    }
  | {
      id: string;
      type: 'listen-pick';
      promptVi: string;
      audioTextEn: string;
      options: string[];
      correctIndex: number;
      explanationVi: string;
    }
  | {
      id: string;
      type: 'meaning-pick';
      promptVi: string;
      targetHint: string;
      options: string[];
      correctIndex: number;
      explanationVi: string;
    }
  | {
      id: string;
      type: 'word-bank';
      promptVi: string;
      targetEn: string;
      distractors: string[];
      explanationVi: string;
    }
  | {
      id: string;
      type: 'fill-blank';
      promptVi: string;
      beforeEn: string;
      afterEn: string;
      answerEn: string;
      hints?: string[];
      explanationVi: string;
    }
  | {
      id: string;
      type: 'speak-check';
      promptVi: string;
      targetEn: string;
      meaningVi: string;
    };

export interface LearningPathLesson {
  id: string;
  unitId: string;
  titleVi: string;
  subtitleVi: string;
  level: CefrLevel;
  xpReward: number;
  gemReward: number;
  kind: 'lesson' | 'checkpoint' | 'camera-mission';
  linkedVideoId?: string;
  exercises: LessonExercise[];
}

export interface LearningPathUnit {
  id: string;
  number: number;
  titleVi: string;
  subtitleVi: string;
  level: CefrLevel;
  accentHex: string;
  lessons: LearningPathLesson[];
}

export interface RoleplayScenario {
  id: string;
  titleVi: string;
  subtitleVi: string;
  level: CefrLevel;
  aiRoleName: string;
  openingEn: string;
  openingVi: string;
  suggestedReplies: string[];
  targetVocab: string[];
}

export interface RoleplayTurn {
  id: string;
  sender: 'ai' | 'user';
  textEn: string;
  textVi?: string;
  correctionVi?: string;
  naturalAlternative?: string;
}

export interface AudioPronunciationWordFeedback {
  word: string;
  ipa: string;
  status: 'good' | 'needs_work' | 'missing';
  tipVi: string;
}

export interface AudioPronunciationResult {
  overallScore: number;
  clarityScore: number;
  intonationScore: number;
  endingSoundsScore: number;
  heardTranscript: string;
  summaryVi: string;
  focusTipVi: string;
  words: AudioPronunciationWordFeedback[];
}

export type WritingGenre = 'office-email' | 'ielts-task2' | 'ielts-task1' | 'interview';

export interface EssayGradeIssue {
  original: string;
  correction: string;
  reasonVi: string;
}

export interface EssayUpgradedPhrase {
  phrase: string;
  ipa: string;
  meaningVi: string;
  exampleEn: string;
}

export interface EssayGradeResult {
  bandScore: number;
  cefrEstimate: CefrLevel;
  scores: {
    grammar: number;
    vocabulary: number;
    coherence: number;
    taskResponse: number;
  };
  correctedText: string;
  band75Upgrade: string;
  overallFeedbackVi: string;
  issues: EssayGradeIssue[];
  upgradedPhrases: EssayUpgradedPhrase[];
}

export type MockExamTrack = 'office-toeic' | 'ielts-academic' | 'mixed-cefr';

export type MockExamSkill = 'listening' | 'grammar' | 'reading';

export interface MockExamQuestion {
  id: string;
  skill: MockExamSkill;
  track: MockExamTrack;
  promptVi: string;
  passageOrScriptEn: string;
  questionEn: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanationVi: string;
}

export interface ExamResultRecord {
  id: string;
  track: MockExamTrack;
  trackTitleVi: string;
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  estimatedBandOrLevel: string;
  durationSec: number;
  completedAt: string;
}

export interface MistakeRecord {
  id: string;
  track: MockExamTrack;
  skill: MockExamSkill;
  promptVi: string;
  passageOrScriptEn: string;
  questionEn: string;
  options: string[];
  correctIndex: number;
  lastWrongIndex: number;
  explanationVi: string;
  wrongCount: number;
  resolved: boolean;
  updatedAt: string;
}

export type DexHabitatId =
  | 'home-objects'
  | 'food-cafe'
  | 'work-tech'
  | 'media-reading'
  | 'daily-life';

export type DexViewMode = 'dex' | 'grid' | 'list' | 'habitats';

export type DexDetailTab = 'profile' | 'ai-dex' | 'lumi-chat' | 'drill';

export interface DexFieldTemplate {
  dexOrder: number;
  slug: string;
  word: string;
  phonetic: string;
  meaningVi: string;
  habitat: DexHabitatId;
  clueVi: string;
}

export interface DexUnifiedEntry {
  key: string;
  dexNumber: number;
  dexCode: string;
  word: string;
  phonetic: string;
  meaningVi: string;
  habitat: DexHabitatId;
  clueVi: string;
  iconSlug: string;
  discovered: boolean;
  card: VocabCard | null;
}

export interface DexHuntTarget {
  dexCode: string;
  word: string;
  meaningVi: string;
  clueVi: string;
}

export interface DexWordFamilyItem {
  word: string;
  ipa: string;
  partOfSpeech: string;
  meaningVi: string;
  relationVi: string;
}

export interface DexSituationItem {
  situationVi: string;
  sentenceEn: string;
  sentenceVi: string;
}

export interface DexConfusableItem {
  word: string;
  ipa: string;
  differenceVi: string;
}

export interface DexDossier {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  usageGuideVi: string;
  funFactVi: string;
  wordFamily: DexWordFamilyItem[];
  realLifeSituations: DexSituationItem[];
  confusables: DexConfusableItem[];
  collocations: string[];
  synonyms: string[];
  updatedAt: string;
}

export interface DexHabitatDefinition {
  id: DexHabitatId;
  labelVi: string;
  subtitleVi: string;
  accentColor: string;
}


