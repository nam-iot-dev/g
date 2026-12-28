import {
  AudioLines,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Gamepad2,
  GraduationCap,
  Headphones,
  Keyboard,
  MessageSquare,
  PenLine,
  RotateCw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  DailyGoal,
  DailyReviewStats,
  ExamResultRecord,
  IdentifiedCandidate,
  KnowledgeMode,
  MistakeRecord,
  MockExamQuestion,
  ReviewMode,
  SpeechSpeed,
  UserProgress,
  VocabCard,
  Wordbook,
} from '../types/card';
import {
  applyFsrsRating,
  getReviewPreviewIntervals,
  getTodayReviewQueue,
  type ReviewGrade,
} from '../utils/fsrsLogic';
import { getWeakOrLeechCards } from '../utils/knowledgeLogic';
import { buildFillBlankHint } from '../utils/practiceLogic';
import { evaluateRecallTyping, type RecallTypingEvaluation } from '../utils/recallLogic';
import { playCelebrateSfx, playCorrectSfx, playFlipSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord } from '../utils/speech';
import { resolveCardWordbookId } from '../utils/wordbookLogic';
import { AiRoleplayChat } from './AiRoleplayChat';
import { CartoonStickerStage } from './CartoonStickerStage';
import { GamesPanel } from './GamesPanel';
import { MockExamArenaPanel } from './MockExamArenaPanel';
import { PronunciationControls } from './PronunciationControls';
import { StatsPanel } from './StatsPanel';

interface ReviewTabProps {
  cards: VocabCard[];
  wordbooks: Wordbook[];
  selectedReviewWordbookId: string;
  onChangeReviewWordbookId: (wordbookId: string) => void;
  initialMode?: ReviewMode | null;
  onClearInitialMode?: () => void;
  newCardsPerDay: number;
  newCardsReviewedToday: number;
  dailyGoal: DailyGoal;
  progress: UserProgress;
  reviewStats: DailyReviewStats;
  defaultSpeechSpeed: SpeechSpeed;
  examResults: ExamResultRecord[];
  mistakes: MistakeRecord[];
  onCompleteExam: (
    result: ExamResultRecord,
    wrongItems: Array<{ question: MockExamQuestion; pickedIndex: number }>,
  ) => void;
  onResolveMistake: (mistakeId: string) => void;
  onRecordMistakeMiss: (question: MockExamQuestion, pickedIndex: number) => void;
  onDeleteMistake: (mistakeId: string) => void;
  onRateCard: (updatedCard: VocabCard, wasNewCard: boolean) => void;
  onCompleteGame: () => void;
  onSaveVocabToDeck?: (candidate: IdentifiedCandidate) => void;
  onRecordSkillPractice: (skill: 'dictation' | 'reading' | 'speaking') => void;
  onRestoreHeart?: () => void;
  onGoToCapture: () => void;
  onGoToKnowledge: (mode?: KnowledgeMode) => void;
  onNoVoice: () => void;
  onNotifyInfo: (msg: string) => void;
}

const RATING_BUTTONS: {
  grade: ReviewGrade;
  label: string;
  style: string;
}[] = [
  {
    grade: 'again',
    label: 'Chưa nhớ',
    style:
      'border-[#E11D48]/40 border-b-[#BE123C]/55 bg-[#FFF1F2] text-[#BE123C] hover:bg-[#FFE4E6] dark:border-[#FB7185]/35 dark:border-b-[#E11D48]/60 dark:bg-[#271018] dark:text-[#FB7185]',
  },
  {
    grade: 'hard',
    label: 'Khó',
    style:
      'border-[#D97706]/40 border-b-[#B45309]/55 bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] dark:border-[#FBBF24]/35 dark:border-b-[#D97706]/60 dark:bg-[#291D0B] dark:text-[#FBBF24]',
  },
  {
    grade: 'good',
    label: 'Nhớ',
    style:
      'border-[#2563EB]/40 border-b-[#1D4ED8]/55 bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] dark:border-[#60A5FA]/35 dark:border-b-[#2563EB]/60 dark:bg-[#172554] dark:text-[#93C5FD]',
  },
  {
    grade: 'easy',
    label: 'Dễ',
    style:
      'border-[#059669]/40 border-b-[#047857]/55 bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5] dark:border-[#34D399]/35 dark:border-b-[#059669]/60 dark:bg-[#0B221D] dark:text-[#34D399]',
  },
];

const MODE_TABS: { id: ReviewMode; label: string }[] = [
  { id: 'fsrs', label: 'Thẻ FSRS' },
  { id: 'roleplay', label: 'Hội thoại AI' },
  { id: 'exam', label: 'Thi thử & Lỗi sai' },
  { id: 'games', label: 'Trò chơi' },
  { id: 'stats', label: 'Thống kê' },
];

export function ReviewTab({
  cards,
  wordbooks,
  selectedReviewWordbookId,
  onChangeReviewWordbookId,
  initialMode,
  onClearInitialMode,
  newCardsPerDay,
  newCardsReviewedToday,
  dailyGoal,
  progress,
  reviewStats,
  defaultSpeechSpeed,
  examResults,
  mistakes,
  onCompleteExam,
  onResolveMistake,
  onRecordMistakeMiss,
  onDeleteMistake,
  onRateCard,
  onCompleteGame,
  onSaveVocabToDeck,
  onRecordSkillPractice,
  onRestoreHeart,
  onGoToCapture,
  onGoToKnowledge,
  onNoVoice,
  onNotifyInfo,
}: ReviewTabProps) {
  const [mode, setMode] = useState<ReviewMode>('fsrs');
  const [sessionQueue, setSessionQueue] = useState<string[] | null>(null);
  const [againCounts, setAgainCounts] = useState<Record<string, number>>({});
  const [completedCount, setCompletedCount] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [audioFirstMode, setAudioFirstMode] = useState(false);
  const [clozeCardMode, setClozeCardMode] = useState(false);
  const [typingRecallMode, setTypingRecallMode] = useState(false);
  const [recallInput, setRecallInput] = useState('');
  const [recallEval, setRecallEval] = useState<RecallTypingEvaluation | null>(null);
  const [brokenImgIds, setBrokenImgIds] = useState<Record<string, boolean>>({});
  const [cardViewMode, setCardViewMode] = useState<'cartoon' | 'original'>('cartoon');

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
      onClearInitialMode?.();
    }
  }, [initialMode, onClearInitialMode]);

  const weakCards = useMemo(() => getWeakOrLeechCards(cards), [cards]);

  const scopedCards = useMemo(() => {
    if (selectedReviewWordbookId === 'all') return cards;
    if (selectedReviewWordbookId === '__weak__') return weakCards;
    return cards.filter((c) => resolveCardWordbookId(c) === selectedReviewWordbookId);
  }, [cards, selectedReviewWordbookId, weakCards]);

  const summary = useMemo(
    () => getTodayReviewQueue(scopedCards, newCardsPerDay, newCardsReviewedToday),
    [scopedCards, newCardsPerDay, newCardsReviewedToday],
  );

  const activeCardId = sessionQueue?.[0] ?? null;
  const activeCard = activeCardId ? cards.find((c) => c.id === activeCardId) ?? null : null;

  useEffect(() => {
    if (mode === 'fsrs' && audioFirstMode && activeCard && !isFlipped) {
      const rate = defaultSpeechSpeed === 'slow' ? 0.65 : 0.95;
      speakEnglishWord(activeCard.word, rate, { onError: () => undefined });
    }
  }, [activeCard, audioFirstMode, defaultSpeechSpeed, isFlipped, mode]);

  const intervals = useMemo(() => {
    if (!activeCard) return null;
    return getReviewPreviewIntervals(activeCard, new Date());
  }, [activeCard]);

  const handleStartSession = () => {
    if (summary.queue.length === 0) return;
    setSessionQueue(summary.queue.map((c) => c.id));
    setAgainCounts({});
    setCompletedCount(0);
    setIsFlipped(false);
    setCardViewMode('cartoon');
    setSessionFinished(false);
    setRecallInput('');
    setRecallEval(null);
  };

  const handleGrade = useCallback(
    (grade: ReviewGrade) => {
      if (!activeCard || !sessionQueue) return;

      const { updatedCard, wasNewCard } = applyFsrsRating(activeCard, grade, new Date());
      onRateCard(updatedCard, wasNewCard);

      const rest = sessionQueue.slice(1);
      const currentAgainCount = againCounts[activeCard.id] ?? 0;

      if (grade === 'again') {
        playWrongSfx();
      } else {
        playCorrectSfx();
      }

      if (grade === 'again' && currentAgainCount < 3) {
        setAgainCounts((prev) => ({
          ...prev,
          [activeCard.id]: currentAgainCount + 1,
        }));
        setSessionQueue([...rest, activeCard.id]);
      } else {
        setCompletedCount((prev) => prev + 1);
        if (rest.length === 0) {
          setSessionQueue(null);
          setSessionFinished(true);
          playCelebrateSfx();
          onRestoreHeart?.();
        } else {
          setSessionQueue(rest);
        }
      }
      setIsFlipped(false);
      setCardViewMode('cartoon');
      setRecallInput('');
      setRecallEval(null);
    },
    [activeCard, againCounts, onRateCard, onRestoreHeart, sessionQueue],
  );

  useEffect(() => {
    if (mode !== 'fsrs' || !sessionQueue || !activeCard || !intervals) return;

    const handleFsrsKey = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      if ((ev.code === 'Space' || ev.key === 'Enter') && !isFlipped) {
        ev.preventDefault();
        playFlipSfx();
        setIsFlipped(true);
        return;
      }

      if (ev.key === 'r' || ev.key === 'R') {
        ev.preventDefault();
        const rate = defaultSpeechSpeed === 'slow' ? 0.65 : 0.95;
        speakEnglishWord(activeCard.word, rate, { onError: onNoVoice });
        return;
      }

      if (isFlipped) {
        const keyMap: Record<string, ReviewGrade> = {
          '1': 'again',
          '2': 'hard',
          '3': 'good',
          '4': 'easy',
        };
        const grade = keyMap[ev.key];
        if (grade) {
          ev.preventDefault();
          handleGrade(grade);
        }
      }
    };

    window.addEventListener('keydown', handleFsrsKey);
    return () => window.removeEventListener('keydown', handleFsrsKey);
  }, [activeCard, defaultSpeechSpeed, handleGrade, intervals, isFlipped, mode, onNoVoice, sessionQueue]);

  const unresolvedMistakeCount = mistakes.filter((m) => !m.resolved).length;

  return (
    <section
      aria-labelledby="review-heading"
      className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-4rem)] flex flex-col px-3 py-3 md:px-8 md:py-6 space-y-4 md:space-y-5"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Không gian luyện trí nhớ
          </p>
          <h1
            id="review-heading"
            className="font-display-serif text-[26px] sm:text-[30px] font-bold text-[#0F172A] dark:text-[#F1F5F9] [text-wrap:balance]"
          >
            Ôn tập &amp; Thực hành
          </h1>
        </div>
        {mode === 'fsrs' && sessionQueue && (
          <span className="text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Còn {sessionQueue.length} thẻ
          </span>
        )}
      </header>

      {/* Clean Underline Mode Selector */}
      <div
        role="tablist"
        aria-label="Chế độ luyện tập và thống kê"
        className="flex flex-wrap sm:flex-nowrap sm:overflow-x-auto border-b border-[var(--border-hairline)] gap-x-1 gap-y-0 sm:gap-2"
      >
        {MODE_TABS.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(item.id)}
              className={`min-h-[42px] px-2.5 sm:px-3.5 py-2 text-[13.5px] sm:text-[15px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                active
                  ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {item.label}
              {item.id === 'exam' && unresolvedMistakeCount > 0 ? (
                <span className="ml-1.5 text-[12px] font-mono tabular-nums text-[#D97706] dark:text-[#FBBF24]">
                  · {unresolvedMistakeCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {mode === 'roleplay' && (
        <AiRoleplayChat
          cards={cards}
          defaultSpeechSpeed={defaultSpeechSpeed}
          onSaveVocabToDeck={onSaveVocabToDeck}
          onRecordSpeakingPractice={() => onRecordSkillPractice('speaking')}
          onNoVoice={onNoVoice}
        />
      )}

      {mode === 'exam' && (
        <MockExamArenaPanel
          examResults={examResults}
          mistakes={mistakes}
          defaultSpeechSpeed={defaultSpeechSpeed}
          onCompleteExam={onCompleteExam}
          onResolveMistake={onResolveMistake}
          onRecordMistakeMiss={onRecordMistakeMiss}
          onDeleteMistake={onDeleteMistake}
          onNoVoice={onNoVoice}
          onNotifyInfo={onNotifyInfo}
        />
      )}

      {mode === 'games' && (
        <GamesPanel
          cards={scopedCards.length >= 3 ? scopedCards : cards}
          onCompleteGame={onCompleteGame}
          onGoToCapture={onGoToCapture}
          onNoVoice={onNoVoice}
        />
      )}

      {mode === 'stats' && (
        <StatsPanel
          cards={cards}
          progress={progress}
          reviewStats={reviewStats}
          dailyGoal={dailyGoal}
        />
      )}

      {mode === 'fsrs' && (
        <>
          {/* Wordbook scope + Study mode toggles */}
          {cards.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <label
                  htmlFor="review-wordbook-select"
                  className="text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap"
                >
                  Phạm vi:
                </label>
                <select
                  id="review-wordbook-select"
                  value={selectedReviewWordbookId}
                  onChange={(e) => {
                    onChangeReviewWordbookId(e.target.value);
                    setSessionQueue(null);
                    setSessionFinished(false);
                    setIsFlipped(false);
                    setRecallInput('');
                    setRecallEval(null);
                  }}
                  className="min-h-[40px] flex-1 max-w-xs px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-medium [color-scheme:light] dark:[color-scheme:dark]"
                >
                  <option value="all">Tất cả sổ từ ({cards.length})</option>
                  {(weakCards.length > 0 || selectedReviewWordbookId === '__weak__') && (
                    <option value="__weak__">Từ hay quên / Hay nhầm ({weakCards.length})</option>
                  )}
                  {wordbooks.map((wb) => (
                    <option key={wb.id} value={wb.id}>
                      {wb.nameVi}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={typingRecallMode}
                  onClick={() => {
                    playTapSfx();
                    setTypingRecallMode((v) => {
                      const next = !v;
                      if (next) {
                        setClozeCardMode(false);
                        setAudioFirstMode(false);
                      }
                      setRecallInput('');
                      setRecallEval(null);
                      return next;
                    });
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    typingRecallMode
                      ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/8 dark:bg-[#3B82F6]/14 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/40'
                  }`}
                >
                  <Keyboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Gõ nhớ từ</span>
                </button>

                <button
                  type="button"
                  aria-pressed={clozeCardMode}
                  onClick={() => {
                    playTapSfx();
                    setClozeCardMode((v) => {
                      const next = !v;
                      if (next) setTypingRecallMode(false);
                      return next;
                    });
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    clozeCardMode
                      ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/8 dark:bg-[#3B82F6]/14 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/40'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Điền ngữ cảnh</span>
                </button>

                <button
                  type="button"
                  aria-pressed={audioFirstMode}
                  onClick={() => {
                    playTapSfx();
                    setAudioFirstMode((v) => {
                      const next = !v;
                      if (next) setTypingRecallMode(false);
                      return next;
                    });
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    audioFirstMode
                      ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/8 dark:bg-[#3B82F6]/14 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/40'
                  }`}
                >
                  <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Nghe trước</span>
                </button>
              </div>
            </div>
          )}

          {cards.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-14 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#F1F5F9] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center">
                <BookOpen className="w-7 h-7" aria-hidden="true" />
              </div>
              <p className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Chưa có thẻ để ôn tập
              </p>
              <button
                type="button"
                onClick={onGoToCapture}
                className="duo-btn-blue min-h-[46px] px-6 py-2.5 rounded-xl text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Camera className="w-5 h-5" aria-hidden="true" />
                <span>Chụp vật đầu tiên</span>
              </button>
            </div>
          ) : sessionFinished ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-14 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#059669]/12 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </div>
              <p className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Xong! Bạn đã ôn {completedCount} thẻ
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onGoToCapture}
                  className="duo-btn-blue min-h-[46px] px-5 py-2.5 rounded-xl text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-5 h-5" aria-hidden="true" />
                  <span>Quay lại Chụp</span>
                </button>
                {summary.queue.length > 0 && (
                  <button
                    type="button"
                    onClick={handleStartSession}
                    className="duo-btn-surface min-h-[46px] px-5 py-2.5 rounded-2xl text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-bold cursor-pointer"
                  >
                    Ôn tiếp ({summary.queue.length} thẻ)
                  </button>
                )}
              </div>
            </div>
          ) : sessionQueue && activeCard && intervals ? (() => {
            const totalInSession = completedCount + sessionQueue.length;
            const sessionPct = totalInSession > 0 ? Math.round((completedCount / totalInSession) * 100) : 0;
            return (
              <div className="max-w-lg w-full mx-auto studio-card rounded-3xl shadow-sm p-5 sm:p-7 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    <span>Tiến độ phiên ôn</span>
                    <span className="text-[#16A34A] dark:text-[#34D399]">
                      {completedCount}/{totalInSession} thẻ
                    </span>
                  </div>
                  <div className="h-3.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300 relative overflow-hidden"
                      style={{ width: `${Math.max(6, sessionPct)}%` }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2 top-0.5 h-1 rounded-full bg-white/35"
                      />
                    </div>
                  </div>
                </div>

                {activeCard &&
                ((!audioFirstMode && !typingRecallMode) || isFlipped) ? (
                  <CartoonStickerStage
                    word={activeCard.word}
                    meaningVi={activeCard.meaningVi}
                    objectPhotoUrl={
                      activeCard.imageUrl && !brokenImgIds[activeCard.id]
                        ? activeCard.imageUrl
                        : null
                    }
                    originalPhotoUrl={
                      activeCard.imageUrl && !brokenImgIds[activeCard.id]
                        ? activeCard.imageUrl
                        : null
                    }
                    viewMode={cardViewMode}
                    onChangeViewMode={setCardViewMode}
                    aspectClass="aspect-[4/3] sm:aspect-square max-h-[360px]"
                    originalPipLabel="Ảnh gốc"
                  />
                ) : null}

                <div className="space-y-4">
                  {typingRecallMode && !isFlipped ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const res = evaluateRecallTyping(activeCard.word, recallInput);
                        setRecallEval(res);
                        if (res.status === 'exact' || res.status === 'near') {
                          playCorrectSfx();
                        } else {
                          playWrongSfx();
                        }
                        setIsFlipped(true);
                      }}
                      className="py-2 space-y-4"
                    >
                      <div className="text-center space-y-1.5">
                        <span className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                          Chủ động gõ nhớ từ (Active Recall)
                        </span>
                        <p className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {activeCard.meaningVi}
                        </p>
                        {activeCard.exampleVi && (
                          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                            {activeCard.exampleVi}
                          </p>
                        )}
                        <div className="flex items-center justify-center gap-2 pt-1">
                          <span className="text-[18px] font-mono font-bold tracking-widest text-[#2563EB] dark:text-[#60A5FA]">
                            {buildFillBlankHint(activeCard.word)}
                          </span>
                          <button
                            type="button"
                            aria-label="Nghe gợi ý phát âm"
                            onClick={() => {
                              const rate = defaultSpeechSpeed === 'slow' ? 0.65 : 0.95;
                              speakEnglishWord(activeCard.word, rate, { onError: onNoVoice });
                            }}
                            className="w-8 h-8 rounded-full border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/8 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <label htmlFor="recall-typing-input" className="sr-only">
                          Gõ từ tiếng Anh tương ứng
                        </label>
                        <input
                          id="recall-typing-input"
                          type="text"
                          autoFocus
                          value={recallInput}
                          onChange={(e) => setRecallInput(e.target.value)}
                          placeholder="Gõ từ tiếng Anh..."
                          className="flex-1 min-h-[46px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC]/70 dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[16px] font-semibold focus:outline-2 focus:outline-[#2563EB]"
                        />
                        <button
                          type="submit"
                          className="duo-btn-green min-h-[46px] px-4 py-2 rounded-2xl text-[14.5px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          Kiểm tra
                        </button>
                      </div>
                    </form>
                  ) : audioFirstMode && !isFlipped ? (
                    <div className="py-6 text-center space-y-3">
                      <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                        Nghe và nhớ lại nghĩa của từ trước khi lật thẻ
                      </p>
                      <div className="flex justify-center">
                        <PronunciationControls
                          word={activeCard.word}
                          defaultSpeed={defaultSpeechSpeed}
                          onNoVoice={onNoVoice}
                        />
                      </div>
                    </div>
                  ) : clozeCardMode && !isFlipped ? (() => {
                    const escaped = activeCard.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    const hasTarget = activeCard.exampleEn
                      ? new RegExp(`\\b${escaped}\\b`, 'i').test(activeCard.exampleEn)
                      : false;
                    const clozeText = hasTarget
                      ? activeCard.exampleEn.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), '_____')
                      : activeCard.exampleEn || `Nghĩa: ${activeCard.meaningVi}`;
                    return (
                      <div className="py-3 text-center space-y-2.5">
                        <span className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                          Nhớ từ trong ngữ cảnh câu
                        </span>
                        <p className="font-display-serif text-[22px] font-bold leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                          {clozeText}
                        </p>
                        <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                          Gợi ý nghĩa: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{activeCard.meaningVi}</strong>
                        </p>
                      </div>
                    );
                  })() : (
                    <h2 className="font-display-serif text-[34px] font-bold leading-tight text-[#0F172A] dark:text-[#F1F5F9] text-center">
                      {activeCard.word}
                    </h2>
                  )}

                  {!isFlipped ? (
                    <div className="pt-2 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          playFlipSfx();
                          setIsFlipped(true);
                        }}
                        className="duo-btn-blue min-h-[50px] w-full px-6 py-3 rounded-2xl text-[15.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <RotateCw className="w-4 h-4" aria-hidden="true" />
                        <span>Lật thẻ</span>
                        <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 rounded bg-white/20 text-[12px] font-mono">
                          Space
                        </kbd>
                      </button>
                      <p className="text-center text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                        Phím tắt: Space lật thẻ · R nghe phát âm · 1–4 đánh giá
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 pt-4 border-t border-[var(--border-hairline)]">
                      {recallEval && (
                        <div
                          className={`rounded-xl px-3.5 py-2.5 text-[14px] font-semibold border ${
                            recallEval.status === 'exact'
                              ? 'bg-[#059669]/10 border-[#059669]/30 text-[#059669] dark:text-[#34D399]'
                              : recallEval.status === 'near'
                                ? 'bg-[#D97706]/10 border-[#D97706]/30 text-[#D97706] dark:text-[#FBBF24]'
                                : 'bg-[#E11D48]/10 border-[#E11D48]/30 text-[#E11D48] dark:text-[#FB7185]'
                          }`}
                        >
                          <p>{recallEval.feedbackVi}</p>
                          {recallEval.normalizedActual && (
                            <p className="text-[13px] font-normal opacity-90 mt-0.5">
                              Bạn đã gõ: <strong className="font-mono">{recallInput.trim()}</strong>
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[16px] text-[#64748B] dark:text-[#94A3B8] font-mono">
                          {activeCard.phonetic}
                        </span>
                        <PronunciationControls
                          word={activeCard.word}
                          defaultSpeed={defaultSpeechSpeed}
                          onNoVoice={onNoVoice}
                        />
                      </div>

                      <p className="text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {activeCard.meaningVi}
                      </p>

                      <div className="space-y-1">
                        <p className="text-[17px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                          {activeCard.exampleEn}
                        </p>
                        <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                          {activeCard.exampleVi}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-2">
                        {RATING_BUTTONS.map((btn, idx) => (
                          <button
                            key={btn.grade}
                            type="button"
                            onClick={() => handleGrade(btn.grade)}
                            className={`relative min-h-[60px] px-3 py-2.5 rounded-2xl border shadow-xs hover:-translate-y-0.5 active:translate-y-0 flex flex-col items-center justify-center cursor-pointer transition-all ${btn.style}`}
                          >
                            <kbd className="hidden sm:inline-block absolute top-1.5 right-2.5 text-[11px] font-mono opacity-65">
                              {idx + 1}
                            </kbd>
                            <span className="text-[15.5px] font-bold leading-tight">
                              {btn.label}
                            </span>
                            <span className="text-[13.5px] font-semibold opacity-85 tabular-nums leading-tight mt-0.5">
                              {intervals[btn.grade]}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })() : (
            <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-6 items-start pt-1">
              {/* Left Column: Editorial Flashcard Deck Launcher */}
              <div className="studio-card rounded-3xl shadow-sm p-6 sm:p-7 flex flex-col justify-between gap-6">
                {summary.queue.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center py-8 space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-[#059669]/10 dark:bg-[#34D399]/14 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
                      <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5">
                      <h2 className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {scopedCards.length === 0 ? 'Sổ từ này đang trống' : 'Hoàn thành phiên ôn hôm nay!'}
                      </h2>
                      <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8] max-w-sm text-balance">
                        {scopedCards.length === 0
                          ? 'Hãy chụp vật thật hoặc lưu từ khi xem video để tạo bộ thẻ FSRS.'
                          : 'Trí nhớ của bạn đã được tối ưu. Bạn có thể luyện IPA hoặc Hội thoại AI ngay bên cạnh.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onGoToCapture}
                      className="duo-btn-blue min-h-[46px] px-6 py-2.5 rounded-xl text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Camera className="w-5 h-5" aria-hidden="true" />
                      <span>Chụp thêm từ mới</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ôn tập ngắt quãng FSRS</span>
                        </span>
                        <h2 className="font-display-serif text-[24px] sm:text-[28px] font-bold leading-tight text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                          {summary.dueCards.length} thẻ đến hạn · {summary.newCards.length} thẻ mới
                        </h2>
                      </div>
                      <span className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                        {summary.queue.length} thẻ sẵn sàng
                      </span>
                    </div>

                    {/* Layered Paper-Stack Flashcard Preview */}
                    {summary.queue[0] && (
                      <div className="relative pt-2">
                        <div
                          className="mx-6 h-2 rounded-t-xl bg-[#F1F5F9] dark:bg-[#1E293B] border-x border-t border-[var(--border-hairline)]"
                          aria-hidden="true"
                        />
                        <div
                          className="mx-3 h-2 rounded-t-xl bg-[#F8FAFC] dark:bg-[#141C2B] border-x border-t border-[var(--border-hairline)]"
                          aria-hidden="true"
                        />
                        <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] p-5 border border-[var(--border-hairline)] flex items-center justify-between gap-4">
                          <div className="min-w-0 space-y-1.5">
                            <span className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                              Thẻ đầu tiên
                            </span>
                            <div className="flex flex-wrap items-center gap-2.5">
                              <p className="font-display-serif text-[28px] font-bold tracking-tight truncate">
                                {summary.queue[0].word}
                              </p>
                              <button
                                type="button"
                                aria-label={`Nghe phát âm ${summary.queue[0].word}`}
                                onClick={() => {
                                  const rate = defaultSpeechSpeed === 'slow' ? 0.65 : 0.95;
                                  speakEnglishWord(summary.queue[0].word, rate, { onError: onNoVoice });
                                }}
                                className="w-9 h-9 rounded-full bg-white dark:bg-[#111827] border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                              >
                                <Volume2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                            <p className="text-[14px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                              {summary.queue[0].phonetic || 'Bấm Bắt đầu để lật thẻ & đánh giá trí nhớ'}
                            </p>
                          </div>

                          {summary.queue[0].imageUrl && !brokenImgIds[summary.queue[0].id] ? (
                            <img
                              src={summary.queue[0].imageUrl}
                              alt={summary.queue[0].word}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImgIds((prev) => ({
                                  ...prev,
                                  [summary.queue[0].id]: true,
                                }))
                              }
                              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 border border-[var(--border-hairline)]"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-2xl bg-[#2563EB]/8 dark:bg-[#3B82F6]/12 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                              <BookOpen className="w-7 h-7" aria-hidden="true" />
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSfx();
                          handleStartSession();
                        }}
                        className="duo-btn-blue min-h-[50px] flex-1 px-6 py-3 rounded-xl text-[16px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>Bắt đầu ôn tập · {summary.queue.length} thẻ</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Right Column: Unified Telemetry Strip + Practice Row List */}
              <div className="flex flex-col gap-5">
                <div className="studio-card rounded-3xl shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
                    <h3 className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Tiến độ ghi nhớ trong sổ
                    </h3>
                    <span className="text-[14px] font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                      {scopedCards.length} từ
                    </span>
                  </div>
                  <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] text-center">
                    <div className="p-4">
                      <p className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                        {scopedCards.filter((c) => (c.fsrs?.reps ?? 0) === 0).length}
                      </p>
                      <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">Thẻ mới</p>
                    </div>
                    <div className="p-4">
                      <p className="font-display-serif text-[24px] font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                        {
                          scopedCards.filter(
                            (c) => (c.fsrs?.reps ?? 0) > 0 && (c.fsrs?.stability ?? 0) < 7,
                          ).length
                        }
                      </p>
                      <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">Đang ôn</p>
                    </div>
                    <div className="p-4">
                      <p className="font-display-serif text-[24px] font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                        {scopedCards.filter((c) => (c.fsrs?.stability ?? 0) >= 7).length}
                      </p>
                      <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">Nhớ sâu</p>
                    </div>
                  </div>
                </div>

                <div className="studio-card rounded-3xl shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-[var(--border-hairline)]">
                    <h3 className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Đổi gió luyện phản xạ nhanh
                    </h3>
                  </div>
                  <div className="divide-y divide-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        onGoToKnowledge('grammar');
                      }}
                      className="w-full px-5 py-3.5 hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1E293B]/60 flex items-center gap-3.5 text-left cursor-pointer transition-colors"
                    >
                      <GraduationCap className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Ngữ pháp &amp; Mẫu câu A1–B2
                        </p>
                        <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                          Tổng hợp thì, điều kiện, tránh lỗi sai
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        onGoToKnowledge('ipa');
                      }}
                      className="w-full px-5 py-3.5 hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1E293B]/60 flex items-center gap-3.5 text-left cursor-pointer transition-colors"
                    >
                      <AudioLines className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Bảng IPA 44 âm &amp; Cặp âm tối thiểu
                        </p>
                        <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                          Nghe phân biệt /iː/-/ɪ/, giọng US/UK
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        setMode('roleplay');
                      }}
                      className="w-full px-5 py-3.5 hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1E293B]/60 flex items-center gap-3.5 text-left cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-5 h-5 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Hội thoại AI 2 chiều
                        </p>
                        <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                          Thực hành giao tiếp dùng từ vừa học
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        setMode('exam');
                      }}
                      className="w-full px-5 py-3.5 hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1E293B]/60 flex items-center gap-3.5 text-left cursor-pointer transition-colors"
                    >
                      <ClipboardCheck className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Thi thử TOEIC / IELTS &amp; Sổ tay lỗi sai
                        </p>
                        <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          {unresolvedMistakeCount > 0
                            ? `${unresolvedMistakeCount} câu sai đang chờ bạn luyện lại`
                            : 'Bấm giờ Nghe · Ngữ pháp · Đọc hiểu'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        onGoToKnowledge('writing');
                      }}
                      className="w-full px-5 py-3.5 hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1E293B]/60 flex items-center gap-3.5 text-left cursor-pointer transition-colors"
                    >
                      <PenLine className="w-5 h-5 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Luyện Viết Email &amp; IELTS AI
                        </p>
                        <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                          Chấm 4 tiêu chí &amp; nâng cấp Band 7.5+
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        setMode('games');
                      }}
                      className="w-full px-5 py-3.5 hover:bg-[#F8FAFC]/70 dark:hover:bg-[#1E293B]/60 flex items-center gap-3.5 text-left cursor-pointer transition-colors"
                    >
                      <Gamepad2 className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Mini-Game ghép từ tốc độ
                        </p>
                        <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                          Ghi điểm XP và giữ chuỗi Streak
                        </p>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
