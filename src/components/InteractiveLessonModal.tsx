import {
  BookPlus,
  Check,
  CheckCircle2,
  Gem,
  Heart,
  Mic,
  MicOff,
  RotateCcw,
  Snail,
  Trophy,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  IdentifiedCandidate,
  LearningPathLesson,
  LessonExercise,
  SpeechSpeed,
  VocabCard,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { compareEnglishSentences } from '../utils/practiceLogic';
import { playCelebrateSfx, playCorrectSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord, stopSpeaking } from '../utils/speech';

interface InteractiveLessonModalProps {
  lesson: LearningPathLesson;
  hearts: number;
  cards: VocabCard[];
  defaultSpeechSpeed: SpeechSpeed;
  onLoseHeart: () => void;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onCompleteLesson: (lesson: LearningPathLesson, accuracyPct: number) => void;
  onClose: () => void;
  onGoToReviewForHearts: () => void;
  onNoVoice: () => void;
}

interface WordTile {
  id: number;
  text: string;
}

function buildWordBankTiles(targetEn: string, distractors: string[]): WordTile[] {
  const tokens = targetEn
    .replace(/[?.!,]+$/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const all = [...tokens, ...distractors];
  const indexed = all.map((text, id) => ({ id, text }));
  for (let i = indexed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return indexed;
}

function normalizeSentenceForCheck(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function InteractiveLessonModal({
  lesson,
  hearts,
  cards,
  defaultSpeechSpeed,
  onLoseHeart,
  onSaveVocabToDeck,
  onCompleteLesson,
  onClose,
  onGoToReviewForHearts,
  onNoVoice,
}: InteractiveLessonModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [finished, setFinished] = useState(false);
  const [correctSteps, setCorrectSteps] = useState(0);
  const [gradedSteps, setGradedSteps] = useState(0);

  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [fillValue, setFillValue] = useState('');
  const [wordBankPool, setWordBankPool] = useState<WordTile[]>([]);
  const [pickedTileIds, setPickedTileIds] = useState<number[]>([]);
  const [spokenText, setSpokenText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechErr, setSpeechErr] = useState<string | null>(null);
  const [checkStatus, setCheckStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [feedbackDetail, setFeedbackDetail] = useState('');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  const exercises = lesson.exercises;
  const current: LessonExercise | undefined = exercises[stepIdx];
  const progressPct = finished
    ? 100
    : Math.round(((stepIdx + (checkStatus !== 'idle' ? 0.6 : 0)) / Math.max(1, exercises.length)) * 100);

  const baseRate = defaultSpeechSpeed === 'slow' ? 0.72 : 0.95;

  const hasSpeechRec =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition,
    );

  useEffect(() => {
    setSelectedOption(null);
    setFillValue('');
    setPickedTileIds([]);
    setSpokenText('');
    setSpeechErr(null);
    setCheckStatus('idle');
    setFeedbackDetail('');
    stopSpeaking();

    const step = exercises[stepIdx];
    if (!step) return;

    if (step.type === 'word-bank') {
      setWordBankPool(buildWordBankTiles(step.targetEn, step.distractors));
    } else {
      setWordBankPool([]);
    }

    if (step.type === 'intro') {
      speakEnglishWord(step.word, baseRate, { onError: () => undefined });
    } else if (step.type === 'listen-pick') {
      speakEnglishWord(step.audioTextEn, baseRate, { onError: () => undefined });
    }
  }, [stepIdx, exercises, baseRate]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const pickedTiles = useMemo(
    () =>
      pickedTileIds
        .map((id) => wordBankPool.find((t) => t.id === id))
        .filter((t): t is WordTile => Boolean(t)),
    [pickedTileIds, wordBankPool],
  );

  const availableTiles = useMemo(
    () => wordBankPool.filter((t) => !pickedTileIds.includes(t.id)),
    [wordBankPool, pickedTileIds],
  );

  const canCheck = useMemo(() => {
    if (!current || checkStatus !== 'idle') return false;
    if (current.type === 'intro') return true;
    if (current.type === 'listen-pick' || current.type === 'meaning-pick') {
      return selectedOption !== null;
    }
    if (current.type === 'word-bank') {
      return pickedTileIds.length > 0;
    }
    if (current.type === 'fill-blank') {
      return fillValue.trim().length > 0;
    }
    if (current.type === 'speak-check') {
      return spokenText.trim().length > 0;
    }
    return false;
  }, [current, checkStatus, selectedOption, pickedTileIds, fillValue, spokenText]);

  const handleCheck = () => {
    if (!current || checkStatus !== 'idle') return;

    if (current.type === 'intro') {
      playTapSfx();
      handleAdvance();
      return;
    }

    let isCorrect = false;
    let detail = '';

    if (current.type === 'listen-pick' || current.type === 'meaning-pick') {
      isCorrect = selectedOption === current.correctIndex;
      detail = current.explanationVi;
    } else if (current.type === 'word-bank') {
      const built = normalizeSentenceForCheck(pickedTiles.map((t) => t.text).join(' '));
      const target = normalizeSentenceForCheck(current.targetEn);
      isCorrect = built === target;
      detail = isCorrect
        ? current.explanationVi
        : `Đáp án chuẩn: "${current.targetEn}". ${current.explanationVi}`;
    } else if (current.type === 'fill-blank') {
      isCorrect =
        normalizeSentenceForCheck(fillValue) === normalizeSentenceForCheck(current.answerEn);
      detail = isCorrect
        ? current.explanationVi
        : `Từ đúng là "${current.answerEn}". ${current.explanationVi}`;
    } else if (current.type === 'speak-check') {
      const evalRes = compareEnglishSentences(current.targetEn, spokenText);
      const matched = evalRes.expectedTokens.filter((t) => t.matched).length;
      const total = Math.max(1, evalRes.expectedTokens.length);
      isCorrect = evalRes.accuracyPercent >= 60;
      detail = isCorrect
        ? `Phát âm khớp ${evalRes.accuracyPercent}% (${matched}/${total} từ).`
        : `Khớp ${evalRes.accuracyPercent}%. Thử nhấn loa nghe lại mẫu và đọc rõ từng từ nhé!`;
    }

    setGradedSteps((g) => g + 1);
    if (isCorrect) {
      setCorrectSteps((c) => c + 1);
      setCheckStatus('correct');
      setFeedbackDetail(detail);
      playCorrectSfx();
    } else {
      setCheckStatus('wrong');
      setFeedbackDetail(detail);
      playWrongSfx();
      onLoseHeart();
    }
  };

  const handleAdvance = () => {
    if (stepIdx + 1 >= exercises.length) {
      const total = Math.max(1, gradedSteps);
      const pct = Math.round((correctSteps / total) * 100);
      setFinished(true);
      playCelebrateSfx();
      onCompleteLesson(lesson, pct);
      return;
    }
    setStepIdx((i) => i + 1);
  };

  const handleToggleMic = (targetEn: string) => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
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
      setSpeechErr('Trình duyệt này chưa bật thu âm giọng nói. Bạn có thể gõ hoặc bấm tự kiểm tra.');
      return;
    }

    setSpeechErr(null);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec = new (SpeechRecCtor as any)();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev: { results: { 0: { 0: { transcript: string } } } }) => {
        const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
        setSpokenText(transcript);
      };
      rec.onerror = () => {
        setSpeechErr('Không nhận được giọng nói rõ ràng. Thử nói gần micro hoặc gõ trực tiếp.');
        setIsListening(false);
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setSpeechErr(`Không khởi động được micro. Câu mẫu: "${targetEn}"`);
      setIsListening(false);
    }
  };

  // Out of hearts warning modal state
  if (!finished && hearts <= 0) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#090D16] flex flex-col items-center justify-center p-6 text-center"
      >
        <div className="max-w-md w-full studio-card rounded-3xl p-6 space-y-5 shadow-xl">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] flex items-center justify-center">
            <Heart className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Bạn đã hết trái tim lượt này!
            </h2>
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Ôn tập nhanh thẻ FSRS trong Sổ từ để hồi lại trái tim như Duolingo, hoặc quay lại sau nhé.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onGoToReviewForHearts}
              className="min-h-[48px] w-full px-5 py-3 rounded-2xl duo-btn-blue text-[16px] font-bold cursor-pointer"
            >
              Ôn Sổ từ để hồi +1 Tim
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] w-full px-5 py-3 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
            >
              Thoát bài học
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Celebration Screen
  if (finished) {
    const accuracyPct = Math.round((correctSteps / Math.max(1, gradedSteps)) * 100);
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#090D16] flex flex-col items-center justify-center p-6"
      >
        <div className="max-w-md w-full studio-card rounded-3xl border-[#16A34A]/35 p-6 space-y-6 text-center shadow-xl">
          <div className="relative w-32 h-32 mx-auto rounded-3xl bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center">
            <img
              src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
              alt="Lumi chúc mừng hoàn thành bài học"
              referrerPolicy="no-referrer"
              className="w-28 h-28 object-contain animate-soft-float dark:hidden"
            />
            <img
              src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
              alt="Lumi chúc mừng hoàn thành bài học"
              referrerPolicy="no-referrer"
              className="w-28 h-28 object-contain animate-soft-float hidden dark:block"
            />
            <span className="absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-[#F59E0B] text-white border-2 border-white dark:border-[#0F172A] flex items-center justify-center shadow">
              <Trophy className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display-serif text-[26px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Hoàn thành bài học!
            </h2>
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">{lesson.titleVi}</p>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] rounded-2xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A]">
            <div className="p-3">
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">Kinh nghiệm</p>
              <p className="font-display-serif text-[20px] font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                +{lesson.xpReward} XP
              </p>
            </div>
            <div className="p-3">
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">Ngọc thưởng</p>
              <p className="font-display-serif text-[20px] font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums inline-flex items-center gap-1 justify-center">
                <Gem className="w-4 h-4" aria-hidden="true" />
                <span>+{lesson.gemReward}</span>
              </p>
            </div>
            <div className="p-3">
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">Chính xác</p>
              <p className="font-display-serif text-[20px] font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                {accuracyPct}%
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[52px] w-full px-5 py-3 rounded-2xl duo-btn-green text-[17px] font-bold cursor-pointer"
          >
            Tiếp tục lộ trình
          </button>
        </div>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Bài học: ${lesson.titleVi}`}
      className="fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#090D16] flex flex-col"
    >
      {/* Top Progress & Hearts Bar */}
      <header className="max-w-3xl w-full mx-auto px-4 pt-4 pb-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            onClose();
          }}
          aria-label="Thoát bài học"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer transition-colors"
        >
          <X className="w-6 h-6" aria-hidden="true" />
        </button>

        <div className="flex-1 h-4 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div
            className="h-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300 rounded-full relative overflow-hidden"
            style={{ width: `${Math.max(8, progressPct)}%` }}
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-2 top-0.5 h-1 rounded-full bg-white/35"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[16px] font-bold text-[#E11D48] dark:text-[#FB7185] tabular-nums shrink-0 px-2">
          <Heart className="w-5 h-5 fill-current" aria-hidden="true" />
          <span>{hearts}</span>
        </div>
      </header>

      {/* Main Exercise Canvas */}
      <main className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Type 1: Vocab Intro Card */}
          {current.type === 'intro' && (
            <div className="space-y-4">
              <p className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                Từ vựng mới · {current.partOfSpeech}
              </p>

              <div className="studio-card rounded-3xl shadow-sm overflow-hidden">
                {current.imageUrl && (
                  <div className="w-full h-44 sm:h-52 bg-[#F1F5F9] dark:bg-[#0F172A] overflow-hidden">
                    <img
                      src={current.imageUrl}
                      alt={current.word}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display-serif text-[32px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                        {current.word}
                      </h2>
                      <p className="text-[16px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                        {current.phonetic}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakEnglishWord(current.word, baseRate, { onError: onNoVoice })}
                        aria-label={`Nghe từ ${current.word}`}
                        className="min-w-[44px] min-h-[44px] px-4 rounded-2xl duo-btn-blue inline-flex items-center gap-1.5 text-[15px] font-bold cursor-pointer"
                      >
                        <Volume2 className="w-5 h-5" aria-hidden="true" />
                        <span>Nghe</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => speakEnglishWord(current.word, 0.65, { onError: onNoVoice })}
                        aria-label={`Nghe chậm từ ${current.word}`}
                        className="min-w-[44px] min-h-[44px] px-3 rounded-2xl duo-btn-surface text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer"
                      >
                        <Snail className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <p className="text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {current.meaningVi}
                  </p>

                  <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] p-3.5 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[17px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {current.exampleEn}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          speakEnglishWord(current.exampleEn, baseRate, { onError: onNoVoice })
                        }
                        aria-label="Nghe câu ví dụ"
                        className="min-w-[40px] min-h-[40px] rounded-xl text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Volume2 className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                      {current.exampleVi}
                    </p>
                  </div>

                  {current.tipVi && (
                    <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">{current.tipVi}</p>
                  )}

                  {(() => {
                    const already = isCardInDeck(cards, current.word, 'en');
                    return (
                      <button
                        type="button"
                        disabled={already}
                        onClick={() =>
                          onSaveVocabToDeck({
                            lang: 'en',
                            word: current.word,
                            phonetic: current.phonetic,
                            partOfSpeech: current.partOfSpeech,
                            meaningVi: current.meaningVi,
                            exampleEn: current.exampleEn,
                            exampleVi: current.exampleVi,
                            imageUrl: current.imageUrl || '',
                            confidence: 1,
                            originalWord: current.word,
                            originalMeaningVi: current.meaningVi,
                            wordbookId: 'wb-office',
                            sourceType: 'lesson',
                            sourceTitle: lesson.titleVi,
                          })
                        }
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-[15px] font-semibold inline-flex items-center gap-2 transition-colors ${
                          already
                            ? 'border border-[#059669]/35 bg-[#059669]/10 text-[#059669] dark:text-[#34D399]'
                            : 'border border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 cursor-pointer'
                        }`}
                      >
                        {already ? (
                          <>
                            <Check className="w-4 h-4" aria-hidden="true" />
                            <span>Đã lưu trong Sổ từ</span>
                          </>
                        ) : (
                          <>
                            <BookPlus className="w-4 h-4" aria-hidden="true" />
                            <span>Lưu vào Sổ từ</span>
                          </>
                        )}
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* Type 2: Listen & Pick */}
          {current.type === 'listen-pick' && (
            <div className="space-y-4">
              <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {current.promptVi}
              </h2>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    speakEnglishWord(current.audioTextEn, baseRate, { onError: onNoVoice });
                  }}
                  className="min-h-[54px] px-6 py-3 rounded-2xl duo-btn-blue text-[16px] font-bold inline-flex items-center gap-2.5 cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" aria-hidden="true" />
                  <span>Nghe câu tiếng Anh</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    speakEnglishWord(current.audioTextEn, 0.65, { onError: onNoVoice });
                  }}
                  aria-label="Nghe chậm"
                  className="min-h-[54px] px-4 py-3 rounded-2xl duo-btn-surface inline-flex items-center gap-2 text-[15px] font-bold cursor-pointer"
                >
                  <Snail className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                  <span>Chậm</span>
                </button>
              </div>

              <div className="space-y-3 pt-2">
                {current.options.map((opt, idx) => {
                  const selected = selectedOption === idx;
                  let cls =
                    'border-[#E2E8F0] border-b-[#CBD5E1] dark:border-[#334155] dark:border-b-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB]/60';
                  if (checkStatus !== 'idle') {
                    if (idx === current.correctIndex) {
                      cls = 'border-[#16A34A] border-b-[#15803D] bg-[#ECFDF5] dark:bg-[#0B221D] text-[#059669] dark:text-[#34D399]';
                    } else if (selected) {
                      cls = 'border-[#E11D48] border-b-[#BE123C] bg-[#FFF1F2] dark:bg-[#271018] text-[#E11D48] dark:text-[#FB7185]';
                    }
                  } else if (selected) {
                    cls = 'border-[#2563EB] border-b-[#1D4ED8] bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#93C5FD]';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={checkStatus !== 'idle'}
                      onClick={() => {
                        playTapSfx();
                        setSelectedOption(idx);
                      }}
                      className={`w-full min-h-[56px] px-4 py-3 rounded-2xl border-2 border-b-4 active:translate-y-[2px] active:border-b-2 text-left text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] transition-all cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Type 3: Meaning Pick */}
          {current.type === 'meaning-pick' && (
            <div className="space-y-4">
              <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {current.promptVi}
              </h2>

              <div className="studio-card rounded-3xl shadow-xs p-5">
                <p className="text-[19px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  &ldquo;{current.targetHint}&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {current.options.map((opt, idx) => {
                  const selected = selectedOption === idx;
                  let cls =
                    'border-[#E2E8F0] border-b-[#CBD5E1] dark:border-[#334155] dark:border-b-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB]/60';
                  if (checkStatus !== 'idle') {
                    if (idx === current.correctIndex) {
                      cls = 'border-[#16A34A] border-b-[#15803D] bg-[#ECFDF5] dark:bg-[#0B221D] text-[#059669] dark:text-[#34D399]';
                    } else if (selected) {
                      cls = 'border-[#E11D48] border-b-[#BE123C] bg-[#FFF1F2] dark:bg-[#271018] text-[#E11D48] dark:text-[#FB7185]';
                    }
                  } else if (selected) {
                    cls = 'border-[#2563EB] border-b-[#1D4ED8] bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#93C5FD]';
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={checkStatus !== 'idle'}
                      onClick={() => {
                        playTapSfx();
                        setSelectedOption(idx);
                        speakEnglishWord(opt, baseRate, { onError: () => undefined });
                      }}
                      className={`min-h-[60px] px-4 py-3 rounded-2xl border-2 border-b-4 active:translate-y-[2px] active:border-b-2 text-center text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9] transition-all cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Type 4: Classic Word Bank */}
          {current.type === 'word-bank' && (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {current.promptVi}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglishWord(current.targetEn, baseRate, { onError: onNoVoice })
                  }
                  aria-label="Nghe gợi ý câu mẫu"
                  className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Answer Drop Tray */}
              <div className="min-h-[80px] p-4 rounded-3xl border-2 border-dashed border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] flex flex-wrap gap-2.5 items-center">
                {pickedTiles.length === 0 ? (
                  <span className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                    Chạm vào các thẻ từ bên dưới theo đúng thứ tự...
                  </span>
                ) : (
                  pickedTiles.map((tile) => (
                    <button
                      key={tile.id}
                      type="button"
                      disabled={checkStatus !== 'idle'}
                      onClick={() => {
                        playTapSfx();
                        setPickedTileIds((prev) => prev.filter((id) => id !== tile.id));
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-2xl border-2 border-b-4 border-[#2563EB] border-b-[#1D4ED8] bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#93C5FD] text-[15px] font-bold active:translate-y-[2px] active:border-b-2 transition-all cursor-pointer disabled:cursor-default"
                    >
                      {tile.text}
                    </button>
                  ))
                )}
              </div>

              {/* Word Bank Pool */}
              <div className="flex flex-wrap gap-2.5">
                {availableTiles.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={checkStatus !== 'idle'}
                    onClick={() => {
                      playTapSfx();
                      setPickedTileIds((prev) => [...prev, tile.id]);
                      speakEnglishWord(tile.text, baseRate, { onError: () => undefined });
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-2xl duo-btn-surface text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-bold cursor-pointer disabled:opacity-40"
                  >
                    {tile.text}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Type 5: Fill in the blank */}
          {current.type === 'fill-blank' && (
            <div className="space-y-4">
              <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {current.promptVi}
              </h2>

              <div className="studio-card rounded-3xl shadow-sm p-5 space-y-4">
                <p className="text-[19px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                  {current.beforeEn}{' '}
                  <span className="inline-block min-w-[100px] border-b-2 border-[#2563EB] text-center text-[#2563EB] dark:text-[#60A5FA] px-2">
                    {fillValue || '______'}
                  </span>{' '}
                  {current.afterEn}
                </p>

                <label htmlFor="lesson-fill-input" className="sr-only">
                  Nhập từ còn thiếu
                </label>
                <input
                  id="lesson-fill-input"
                  type="text"
                  disabled={checkStatus !== 'idle'}
                  value={fillValue}
                  onChange={(e) => setFillValue(e.target.value)}
                  placeholder="Gõ từ tiếng Anh còn thiếu..."
                  className="w-full min-h-[48px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[16px] focus:outline-none focus:border-[#2563EB]"
                />

                {current.hints && current.hints.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                      Gợi ý nhanh:
                    </span>
                    {current.hints.map((h) => (
                      <button
                        key={h}
                        type="button"
                        disabled={checkStatus !== 'idle'}
                        onClick={() => {
                          playTapSfx();
                          setFillValue(h);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer transition-colors"
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Type 6: Speaking Check */}
          {current.type === 'speak-check' && (
            <div className="space-y-4">
              <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {current.promptVi}
              </h2>

              <div className="studio-card rounded-3xl shadow-sm p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {current.targetEn}
                    </p>
                    <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                      {current.meaningVi}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglishWord(current.targetEn, baseRate, { onError: onNoVoice })
                    }
                    aria-label="Nghe câu mẫu"
                    className="min-w-[44px] min-h-[44px] rounded-2xl duo-btn-blue flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {hasSpeechRec && (
                    <button
                      type="button"
                      disabled={checkStatus !== 'idle'}
                      onClick={() => handleToggleMic(current.targetEn)}
                      className={`min-h-[48px] px-5 py-2.5 rounded-2xl text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer ${
                        isListening ? 'duo-btn-red' : 'duo-btn-blue'
                      }`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="w-5 h-5" aria-hidden="true" />
                          <span>Dừng thu âm</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-5 h-5" aria-hidden="true" />
                          <span>Nhấn để nói</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={checkStatus !== 'idle'}
                    onClick={() => {
                      playTapSfx();
                      setSpokenText(current.targetEn);
                    }}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
                  >
                    Tôi đã đọc to
                  </button>
                </div>

                <label htmlFor="lesson-speak-input" className="sr-only">
                  Hoặc gõ lại câu bạn vừa đọc
                </label>
                <input
                  id="lesson-speak-input"
                  type="text"
                  disabled={checkStatus !== 'idle'}
                  value={spokenText}
                  onChange={(e) => setSpokenText(e.target.value)}
                  placeholder="Kết quả giọng nói sẽ hiện ở đây (hoặc gõ lại)..."
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
                />

                {speechErr && (
                  <p className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">{speechErr}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Sticky Feedback / Action Footer */}
      <footer
        className={`border-t px-4 py-4 transition-colors ${
          checkStatus === 'correct'
            ? 'bg-[#ECFDF5] dark:bg-[#0B221D] border-[#059669]/35'
            : checkStatus === 'wrong'
              ? 'bg-[#FFF1F2] dark:bg-[#271018] border-[#E11D48]/35'
              : 'bg-[#FFFFFF] dark:bg-[#111827] border-[var(--border-hairline)]'
        }`}
      >
        <div className="max-w-2xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {checkStatus === 'idle' ? (
            <>
              <div className="text-[15px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                Bước {stepIdx + 1} / {exercises.length}
              </div>
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                {current.type === 'word-bank' && pickedTileIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickedTileIds([])}
                    className="min-h-[48px] px-4 rounded-2xl duo-btn-surface text-[15px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Xếp lại</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!canCheck}
                  onClick={handleCheck}
                  className={`min-h-[50px] w-full sm:w-auto min-w-[168px] px-6 py-3 rounded-2xl text-[16px] font-bold cursor-pointer ${
                    canCheck
                      ? 'duo-btn-green'
                      : 'bg-[#E2E8F0] dark:bg-[#1E293B] text-[#94A3B8] border-b-4 border-[#CBD5E1] dark:border-[#0F172A] cursor-not-allowed'
                  }`}
                >
                  {current.type === 'intro' ? 'Đã hiểu, tiếp tục' : 'Kiểm tra'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3">
                {checkStatus === 'correct' ? (
                  <CheckCircle2
                    className="w-7 h-7 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <XCircle
                    className="w-7 h-7 text-[#E11D48] dark:text-[#FB7185] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <p
                    className={`text-[17px] font-bold ${
                      checkStatus === 'correct'
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#E11D48] dark:text-[#FB7185]'
                    }`}
                  >
                    {checkStatus === 'correct' ? 'Tuyệt vời! Chính xác' : 'Chưa đúng rồi (-1 Tim)'}
                  </p>
                  <p className="text-[15px] text-[#0F172A] dark:text-[#F1F5F9]">{feedbackDetail}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAdvance}
                className={`min-h-[50px] w-full sm:w-auto min-w-[168px] px-6 py-3 rounded-2xl text-[16px] font-bold cursor-pointer shrink-0 ${
                  checkStatus === 'correct' ? 'duo-btn-green' : 'duo-btn-red'
                }`}
              >
                {stepIdx + 1 >= exercises.length ? 'Xem tổng kết' : 'Tiếp tục'}
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
