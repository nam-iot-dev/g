import {
  BookOpen,
  Camera,
  CheckCircle2,
  Flame,
  Gamepad2,
  Headphones,
  Keyboard,
  Puzzle,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { VocabCard } from '../types/card';
import { buildFillBlankHint } from '../utils/practiceLogic';
import { evaluateRecallTyping, type RecallTypingEvaluation } from '../utils/recallLogic';
import { playCelebrateSfx, playCorrectSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord } from '../utils/speech';
import { tokenizeSentenceForOrderGame } from '../utils/wordbookLogic';

type GameKind =
  | 'menu'
  | 'quiz'
  | 'listening'
  | 'match'
  | 'fill'
  | 'sentence-order'
  | 'blitz'
  | 'context-cloze'
  | 'dictation';

interface GamesPanelProps {
  cards: VocabCard[];
  onCompleteGame: () => void;
  onGoToCapture: () => void;
  onNoVoice?: () => void;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function GamesPanel({ cards, onCompleteGame, onGoToCapture, onNoVoice }: GamesPanelProps) {
  const [activeGame, setActiveGame] = useState<GameKind>('menu');

  // Quiz state
  const [quizRoundCards, setQuizRoundCards] = useState<VocabCard[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelected, setQuizSelected] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  // Listening choice state
  const [listenRoundCards, setListenRoundCards] = useState<VocabCard[]>([]);
  const [listenIndex, setListenIndex] = useState(0);
  const [listenSelected, setListenSelected] = useState<string | null>(null);
  const [listenScore, setListenScore] = useState(0);
  const [listenDone, setListenDone] = useState(false);

  // Match state
  const [matchPairs, setMatchPairs] = useState<VocabCard[]>([]);
  const [shuffledMeanings, setShuffledMeanings] = useState<VocabCard[]>([]);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchWrongId, setMatchWrongId] = useState<string | null>(null);

  // Fill blank state
  const [fillCards, setFillCards] = useState<VocabCard[]>([]);
  const [fillIndex, setFillIndex] = useState(0);
  const [fillAnswer, setFillAnswer] = useState('');
  const [fillStatus, setFillStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [fillScore, setFillScore] = useState(0);
  const [fillDone, setFillDone] = useState(false);

  // Sentence Order state
  const [orderCards, setOrderCards] = useState<VocabCard[]>([]);
  const [orderIndex, setOrderIndex] = useState(0);
  const [orderPool, setOrderPool] = useState<{ id: number; word: string }[]>([]);
  const [orderPickedIds, setOrderPickedIds] = useState<number[]>([]);
  const [orderStatus, setOrderStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [orderScore, setOrderScore] = useState(0);
  const [orderDone, setOrderDone] = useState(false);

  // 60s Blitz state
  const [blitzPool, setBlitzPool] = useState<VocabCard[]>([]);
  const [blitzIndex, setBlitzIndex] = useState(0);
  const [blitzSeconds, setBlitzSeconds] = useState(60);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzCombo, setBlitzCombo] = useState(0);
  const [blitzBestCombo, setBlitzBestCombo] = useState(0);
  const [blitzAnswered, setBlitzAnswered] = useState(0);
  const [blitzDone, setBlitzDone] = useState(false);

  // Context Cloze state
  const [clozeCards, setClozeCards] = useState<VocabCard[]>([]);
  const [clozeIndex, setClozeIndex] = useState(0);
  const [clozeSelected, setClozeSelected] = useState<string | null>(null);
  const [clozeScore, setClozeScore] = useState(0);
  const [clozeDone, setClozeDone] = useState(false);

  // Audio Dictation state
  const [dictCards, setDictCards] = useState<VocabCard[]>([]);
  const [dictIndex, setDictIndex] = useState(0);
  const [dictInput, setDictInput] = useState('');
  const [dictEval, setDictEval] = useState<RecallTypingEvaluation | null>(null);
  const [dictScore, setDictScore] = useState(0);
  const [dictDone, setDictDone] = useState(false);

  const startQuiz = () => {
    const round = shuffleArray(cards).slice(0, Math.min(5, cards.length));
    setQuizRoundCards(round);
    setQuizIndex(0);
    setQuizSelected(null);
    setQuizScore(0);
    setQuizDone(false);
    setActiveGame('quiz');
  };

  const currentQuizCard = quizRoundCards[quizIndex] ?? null;
  const quizOptions = useMemo(() => {
    if (!currentQuizCard) return [];
    const distractors = shuffleArray(cards.filter((c) => c.id !== currentQuizCard.id)).slice(0, 3);
    return shuffleArray([currentQuizCard, ...distractors]);
  }, [cards, currentQuizCard]);

  const startListeningGame = () => {
    const round = shuffleArray(cards).slice(0, Math.min(5, cards.length));
    setListenRoundCards(round);
    setListenIndex(0);
    setListenSelected(null);
    setListenScore(0);
    setListenDone(false);
    setActiveGame('listening');
    if (round[0]) {
      speakEnglishWord(round[0].word, 0.95, { onError: () => onNoVoice?.() });
    }
  };

  const currentListenCard = listenRoundCards[listenIndex] ?? null;
  const listenOptions = useMemo(() => {
    if (!currentListenCard) return [];
    const distractors = shuffleArray(
      cards.filter((c) => c.id !== currentListenCard.id),
    ).slice(0, 3);
    return shuffleArray([currentListenCard, ...distractors]);
  }, [cards, currentListenCard]);

  const startMatch = () => {
    const picked = shuffleArray(cards).slice(0, Math.min(4, cards.length));
    setMatchPairs(picked);
    setShuffledMeanings(shuffleArray(picked));
    setSelectedWordId(null);
    setMatchedIds([]);
    setMatchWrongId(null);
    setActiveGame('match');
  };

  const startFill = () => {
    const picked = shuffleArray(cards).slice(0, Math.min(4, cards.length));
    setFillCards(picked);
    setFillIndex(0);
    setFillAnswer('');
    setFillStatus('idle');
    setFillScore(0);
    setFillDone(false);
    setActiveGame('fill');
  };

  const setupOrderRound = (card: VocabCard) => {
    const tokens = tokenizeSentenceForOrderGame(card.exampleEn);
    const indexed = tokens.map((word, id) => ({ id, word }));
    setOrderPool(shuffleArray(indexed));
    setOrderPickedIds([]);
    setOrderStatus('idle');
  };

  const startSentenceOrder = () => {
    const eligible = cards.filter((c) => tokenizeSentenceForOrderGame(c.exampleEn).length >= 3);
    const picked = shuffleArray(eligible.length > 0 ? eligible : cards).slice(
      0,
      Math.min(4, cards.length),
    );
    setOrderCards(picked);
    setOrderIndex(0);
    setOrderScore(0);
    setOrderDone(false);
    if (picked[0]) setupOrderRound(picked[0]);
    setActiveGame('sentence-order');
  };

  const startBlitz = () => {
    setBlitzPool(shuffleArray(cards));
    setBlitzIndex(0);
    setBlitzSeconds(60);
    setBlitzScore(0);
    setBlitzCombo(0);
    setBlitzBestCombo(0);
    setBlitzAnswered(0);
    setBlitzDone(false);
    setActiveGame('blitz');
  };

  useEffect(() => {
    if (activeGame !== 'blitz' || blitzDone) return;
    const timer = window.setInterval(() => {
      setBlitzSeconds((prev) => {
        if (prev <= 1) {
          setBlitzDone(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeGame, blitzDone]);

  const currentBlitzCard = blitzPool.length > 0 ? blitzPool[blitzIndex % blitzPool.length] : null;
  const blitzOptions = useMemo(() => {
    if (!currentBlitzCard) return [];
    const distractors = shuffleArray(cards.filter((c) => c.id !== currentBlitzCard.id)).slice(
      0,
      3,
    );
    return shuffleArray([currentBlitzCard, ...distractors]);
  }, [cards, currentBlitzCard, blitzIndex]);

  const startContextCloze = () => {
    const withWord = cards.filter((c) =>
      new RegExp(`\\b${c.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(c.exampleEn),
    );
    const picked = shuffleArray(withWord.length >= 3 ? withWord : cards).slice(
      0,
      Math.min(5, cards.length),
    );
    setClozeCards(picked);
    setClozeIndex(0);
    setClozeSelected(null);
    setClozeScore(0);
    setClozeDone(false);
    setActiveGame('context-cloze');
  };

  const currentClozeCard = clozeCards[clozeIndex] ?? null;
  const clozeOptions = useMemo(() => {
    if (!currentClozeCard) return [];
    const distractors = shuffleArray(cards.filter((c) => c.id !== currentClozeCard.id)).slice(
      0,
      3,
    );
    return shuffleArray([currentClozeCard, ...distractors]);
  }, [cards, currentClozeCard]);

  const startDictation = () => {
    const picked = shuffleArray(cards).slice(0, Math.min(5, cards.length));
    setDictCards(picked);
    setDictIndex(0);
    setDictInput('');
    setDictEval(null);
    setDictScore(0);
    setDictDone(false);
    setActiveGame('dictation');
    if (picked[0]) {
      speakEnglishWord(picked[0].word, 0.95, { onError: () => onNoVoice?.() }, 'US');
    }
  };

  if (cards.length < 3) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-10 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#F1F5F9] dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center">
          <Gamepad2 className="w-8 h-8" aria-hidden="true" />
        </div>
        <p className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Cần ít nhất 3 thẻ để chơi ôn từ
        </p>
        <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8] max-w-sm">
          Hiện bạn đang có {cards.length} thẻ. Hãy chụp thêm đồ vật hoặc lưu từ từ video nhé.
        </p>
        <button
          type="button"
          onClick={onGoToCapture}
          className="min-h-[48px] px-6 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Camera className="w-5 h-5" aria-hidden="true" />
          <span>Chụp thêm từ mới</span>
        </button>
      </div>
    );
  }

  if (activeGame === 'menu') {
    const MENU_GAMES = [
      {
        id: 'blitz',
        title: 'Săn từ siêu tốc 60 giây',
        tag: '60s · Combo x3',
        desc: 'Chọn nghĩa nhanh trong 60 giây để tích chuỗi combo điểm.',
        icon: Timer,
        accent: 'text-[#2563EB] dark:text-[#60A5FA] bg-[#2563EB]/10',
        featured: true,
        onClick: () => {
          playTapSfx();
          startBlitz();
        },
      },
      {
        id: 'dictation',
        title: 'Nghe & Gõ chính tả',
        tag: 'Nghe chép',
        desc: 'Nghe giọng US/UK hoặc đọc chậm và tự gõ lại chính xác từ vựng.',
        icon: Headphones,
        accent: 'text-[#059669] dark:text-[#34D399] bg-[#059669]/10',
        featured: true,
        onClick: () => {
          playTapSfx();
          startDictation();
        },
      },
      {
        id: 'context-cloze',
        title: 'Điền từ vào ngữ cảnh',
        tag: 'Ngữ cảnh câu',
        desc: 'Đọc câu ví dụ thực tế bị khuyết 1 từ và chọn đáp án đúng.',
        icon: Sparkles,
        accent: 'text-[#059669] dark:text-[#34D399] bg-[#059669]/10',
        featured: false,
        onClick: () => {
          playTapSfx();
          startContextCloze();
        },
      },
      {
        id: 'listening',
        title: 'Nghe chọn từ đúng',
        tag: 'Luyện tai nghe',
        desc: 'Nghe phát âm tiếng Anh và chọn đúng từ vừa nghe được.',
        icon: Volume2,
        accent: 'text-[#2563EB] dark:text-[#60A5FA] bg-[#2563EB]/10',
        featured: false,
        onClick: () => {
          playTapSfx();
          startListeningGame();
        },
      },
      {
        id: 'quiz',
        title: 'Chọn nghĩa đúng',
        tag: 'Phản xạ nghĩa',
        desc: 'Nhìn từ vựng và chọn nghĩa tiếng Việt chuẩn xác.',
        icon: BookOpen,
        accent: 'text-[#2563EB] dark:text-[#60A5FA] bg-[#2563EB]/10',
        featured: false,
        onClick: () => {
          playTapSfx();
          startQuiz();
        },
      },
      {
        id: 'match',
        title: 'Ghép đôi từ & nghĩa',
        tag: 'Trí nhớ nhanh',
        desc: 'Chạm từ tiếng Anh và nghĩa tương ứng để xóa cặp.',
        icon: Puzzle,
        accent: 'text-[#D97706] dark:text-[#FBBF24] bg-[#D97706]/10',
        featured: false,
        onClick: () => {
          playTapSfx();
          startMatch();
        },
      },
      {
        id: 'fill',
        title: 'Điền chữ còn thiếu',
        tag: 'Chính tả',
        desc: 'Xem gợi ý chữ đầu/cuối và gõ đúng chính tả từ vựng.',
        icon: Keyboard,
        accent: 'text-[#E11D48] dark:text-[#FB7185] bg-[#E11D48]/10',
        featured: false,
        onClick: () => {
          playTapSfx();
          startFill();
        },
      },
      {
        id: 'sentence-order',
        title: 'Sắp xếp từ thành câu',
        tag: 'Cấu trúc câu',
        desc: 'Ghép các từ bị xáo trộn thành câu ví dụ đúng ngữ pháp.',
        icon: Gamepad2,
        accent: 'text-[#059669] dark:text-[#34D399] bg-[#059669]/10',
        featured: false,
        onClick: () => {
          playTapSfx();
          startSentenceOrder();
        },
      },
    ];

    return (
      <div className="space-y-4 max-w-3xl">
        <p className="text-[14.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
          8 trò chơi ôn nhanh từ Sổ từ của bạn · Hoàn thành mỗi lượt nhận thêm 20 XP.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {MENU_GAMES.map((game) => {
            const Icon = game.icon;
            return (
              <button
                key={game.id}
                type="button"
                onClick={game.onClick}
                className={`p-4 sm:p-5 text-left space-y-2.5 cursor-pointer transition-all rounded-3xl studio-card hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 ${
                  game.featured
                    ? 'border-[#2563EB]/30 dark:border-[#60A5FA]/35'
                    : 'hover:border-[#2563EB]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${game.accent}`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <span className="block text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                        {game.title}
                      </span>
                      <span className="block text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                        {game.tag}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                  {game.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeGame === 'blitz') {
    if (blitzDone) {
      return (
        <div className="max-w-md mx-auto studio-card rounded-3xl shadow-sm p-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#D97706]/12 text-[#D97706] dark:text-[#FBBF24] flex items-center justify-center">
            <Flame className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            Hết giờ! Điểm: {blitzScore}
          </h2>
          <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Đã trả lời {blitzAnswered} câu · Chuỗi combo cao nhất: {blitzBestCombo}x
          </p>
          <div className="flex flex-wrap gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={() => {
                onCompleteGame();
                startBlitz();
              }}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Chơi lại</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCompleteGame();
                setActiveGame('menu');
              }}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-green text-[15px] font-bold cursor-pointer"
            >
              Nhận 20 XP &amp; Quay lại
            </button>
          </div>
        </div>
      );
    }

    if (!currentBlitzCard) return null;
    const multiplier = blitzCombo >= 6 ? 3 : blitzCombo >= 3 ? 2 : 1;

    return (
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveGame('menu')}
            className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-surface text-[14.5px] font-bold cursor-pointer"
          >
            Dừng
          </button>
          <div className="flex items-center gap-3 text-[15px] font-bold tabular-nums">
            <span className="text-[#D97706] dark:text-[#FBBF24]">Combo {multiplier}x</span>
            <span className="text-[#2563EB] dark:text-[#60A5FA]">{blitzScore} điểm</span>
            <span
              className={
                blitzSeconds <= 10
                  ? 'text-[#E11D48] dark:text-[#FB7185]'
                  : 'text-[#0F172A] dark:text-[#F1F5F9]'
              }
            >
              {blitzSeconds}s
            </span>
          </div>
        </div>

        <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              blitzSeconds <= 10 ? 'bg-[#E11D48]' : 'bg-[#F59E0B]'
            }`}
            style={{ width: `${Math.max(2, Math.round((blitzSeconds / 60) * 100))}%` }}
          />
        </div>

        <div className="studio-card rounded-3xl shadow-sm p-5 space-y-4">
          <div className="text-center space-y-1">
            <h2 className="font-display-serif text-[32px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {currentBlitzCard.word}
            </h2>
            {currentBlitzCard.phonetic && (
              <p className="text-[15px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                {currentBlitzCard.phonetic}
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            {blitzOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  const isCorrect = opt.id === currentBlitzCard.id;
                  setBlitzAnswered((a) => a + 1);
                  if (isCorrect) {
                    playCorrectSfx();
                    const nextCombo = blitzCombo + 1;
                    const mult = nextCombo >= 6 ? 3 : nextCombo >= 3 ? 2 : 1;
                    setBlitzCombo(nextCombo);
                    setBlitzBestCombo((b) => Math.max(b, nextCombo));
                    setBlitzScore((s) => s + 10 * mult);
                  } else {
                    playWrongSfx();
                    setBlitzCombo(0);
                  }
                  setBlitzIndex((i) => i + 1);
                }}
                className="min-h-[52px] w-full px-4 py-2.5 rounded-2xl border-2 border-b-4 border-[#E2E8F0] border-b-[#CBD5E1] dark:border-[#334155] dark:border-b-[#1E293B] hover:border-[#2563EB]/60 hover:bg-[#EFF6FF]/60 dark:hover:bg-[#1E293B] active:translate-y-[2px] active:border-b-2 text-left text-[15.5px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer transition-all"
              >
                {opt.meaningVi}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeGame === 'context-cloze') {
    if (clozeDone) {
      return (
        <div className="max-w-md mx-auto studio-card rounded-3xl shadow-sm p-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#059669]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            Hoàn thành! Đúng {clozeScore}/{clozeCards.length} câu ngữ cảnh
          </h2>
          <div className="flex flex-wrap gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={startContextCloze}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold cursor-pointer"
            >
              Chơi lại
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('menu')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
            >
              Chọn trò khác
            </button>
          </div>
        </div>
      );
    }

    if (!currentClozeCard) return null;
    const escapedWord = currentClozeCard.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const maskedSentence = new RegExp(`\\b${escapedWord}\\b`, 'i').test(currentClozeCard.exampleEn)
      ? currentClozeCard.exampleEn.replace(new RegExp(`\\b${escapedWord}\\b`, 'gi'), '_____')
      : `${currentClozeCard.exampleEn} (_____: ${currentClozeCard.meaningVi})`;

    return (
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveGame('menu')}
            className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-surface text-[14.5px] font-bold cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Câu {clozeIndex + 1}/{clozeCards.length}
          </span>
        </div>

        <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div
            className="h-full rounded-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300"
            style={{ width: `${Math.round(((clozeIndex + (clozeSelected ? 1 : 0)) / Math.max(1, clozeCards.length)) * 100)}%` }}
          />
        </div>

        <div className="studio-card rounded-3xl shadow-sm p-5 space-y-4">
          <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1.5">
            <p className="text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
              {maskedSentence}
            </p>
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              {currentClozeCard.exampleVi || currentClozeCard.meaningVi}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {clozeOptions.map((opt) => {
              const isSelected = clozeSelected === opt.id;
              const isCorrect = opt.id === currentClozeCard.id;
              let btnStyle =
                'border-[#E2E8F0] border-b-[#CBD5E1] dark:border-[#334155] dark:border-b-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/60 hover:bg-[#EFF6FF]/50 dark:hover:bg-[#1E293B]';
              if (clozeSelected !== null) {
                if (isCorrect)
                  btnStyle =
                    'border-[#16A34A] border-b-[#15803D] bg-[#ECFDF5] dark:bg-[#0B221D] text-[#059669] dark:text-[#34D399] font-bold';
                else if (isSelected)
                  btnStyle =
                    'border-[#E11D48] border-b-[#BE123C] bg-[#FFF1F2] dark:bg-[#271018] text-[#E11D48] dark:text-[#FB7185] font-bold';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={clozeSelected !== null}
                  onClick={() => {
                    setClozeSelected(opt.id);
                    if (isCorrect) {
                      playCorrectSfx();
                      setClozeScore((s) => s + 1);
                    } else {
                      playWrongSfx();
                    }
                  }}
                  className={`min-h-[52px] px-3 py-2 rounded-2xl border-2 border-b-4 active:translate-y-[2px] active:border-b-2 text-[15px] font-bold cursor-pointer disabled:cursor-default transition-all ${btnStyle}`}
                >
                  {opt.word}
                </button>
              );
            })}
          </div>

          {clozeSelected !== null && (
            <button
              type="button"
              onClick={() => {
                if (clozeIndex + 1 >= clozeCards.length) {
                  setClozeDone(true);
                  playCelebrateSfx();
                  onCompleteGame();
                } else {
                  setClozeIndex((i) => i + 1);
                  setClozeSelected(null);
                }
              }}
              className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-green text-[15.5px] font-bold cursor-pointer"
            >
              {clozeIndex + 1 >= clozeCards.length ? 'Xem kết quả' : 'Câu tiếp theo'}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (activeGame === 'listening') {
    if (listenDone) {
      return (
        <div className="max-w-md mx-auto studio-card rounded-3xl shadow-sm p-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#059669]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            Hoàn thành! Nghe đúng {listenScore}/{listenRoundCards.length} từ
          </h2>
          <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Bạn vừa nhận thêm 20 XP vào tiến độ hôm nay.
          </p>
          <div className="flex flex-wrap gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={startListeningGame}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Chơi lại</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('menu')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
            >
              Chọn trò khác
            </button>
          </div>
        </div>
      );
    }

    if (!currentListenCard) return null;

    return (
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveGame('menu')}
            className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-surface text-[14.5px] font-bold cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Câu {listenIndex + 1}/{listenRoundCards.length}
          </span>
        </div>

        <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div
            className="h-full rounded-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300"
            style={{ width: `${Math.round(((listenIndex + (listenSelected ? 1 : 0)) / Math.max(1, listenRoundCards.length)) * 100)}%` }}
          />
        </div>

        <div className="studio-card rounded-3xl shadow-sm p-5 space-y-4">
          <div className="text-center space-y-3">
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Nghe phát âm và chọn từ tiếng Anh đúng:
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  speakEnglishWord(currentListenCard.word, 0.95, {
                    onError: () => onNoVoice?.(),
                  })
                }
                className="min-h-[48px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Volume2 className="w-5 h-5" aria-hidden="true" />
                <span>Nghe phát âm</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  speakEnglishWord(currentListenCard.word, 0.65, {
                    onError: () => onNoVoice?.(),
                  })
                }
                className="min-h-[48px] px-4 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
              >
                Đọc chậm
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {listenOptions.map((opt) => {
              const isSelected = listenSelected === opt.id;
              const isCorrect = opt.id === currentListenCard.id;
              let btnStyle =
                'border-[#E2E8F0] border-b-[#CBD5E1] dark:border-[#334155] dark:border-b-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/60 hover:bg-[#EFF6FF]/50 dark:hover:bg-[#1E293B]';
              if (listenSelected !== null) {
                if (isCorrect) {
                  btnStyle =
                    'border-[#16A34A] border-b-[#15803D] bg-[#ECFDF5] dark:bg-[#0B221D] text-[#059669] dark:text-[#34D399] font-bold';
                } else if (isSelected) {
                  btnStyle =
                    'border-[#E11D48] border-b-[#BE123C] bg-[#FFF1F2] dark:bg-[#271018] text-[#E11D48] dark:text-[#FB7185] font-bold';
                }
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={listenSelected !== null}
                  onClick={() => {
                    setListenSelected(opt.id);
                    if (isCorrect) {
                      playCorrectSfx();
                      setListenScore((s) => s + 1);
                    } else {
                      playWrongSfx();
                    }
                  }}
                  className={`min-h-[52px] w-full px-4 py-2.5 rounded-2xl border-2 border-b-4 active:translate-y-[2px] active:border-b-2 text-left text-[16px] font-bold flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default transition-all ${btnStyle}`}
                >
                  <span>{opt.word}</span>
                  {listenSelected !== null && (
                    <span className="text-[14px] font-medium opacity-90">{opt.meaningVi}</span>
                  )}
                </button>
              );
            })}
          </div>

          {listenSelected !== null && (
            <button
              type="button"
              onClick={() => {
                if (listenIndex + 1 >= listenRoundCards.length) {
                  setListenDone(true);
                  playCelebrateSfx();
                  onCompleteGame();
                } else {
                  const nextIdx = listenIndex + 1;
                  setListenIndex(nextIdx);
                  setListenSelected(null);
                  const nextCard = listenRoundCards[nextIdx];
                  if (nextCard) {
                    speakEnglishWord(nextCard.word, 0.95, {
                      onError: () => onNoVoice?.(),
                    });
                  }
                }
              }}
              className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-green text-[15.5px] font-bold cursor-pointer"
            >
              {listenIndex + 1 >= listenRoundCards.length ? 'Xem kết quả' : 'Câu tiếp theo'}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (activeGame === 'quiz') {
    if (quizDone) {
      return (
        <div className="max-w-md mx-auto studio-card rounded-3xl shadow-sm p-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#059669]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            Hoàn thành! Đúng {quizScore}/{quizRoundCards.length} câu
          </h2>
          <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Bạn vừa nhận thêm 20 XP vào tiến độ hôm nay.
          </p>
          <div className="flex flex-wrap gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={startQuiz}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Chơi lại</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('menu')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
            >
              Chọn trò khác
            </button>
          </div>
        </div>
      );
    }

    if (!currentQuizCard) return null;

    return (
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveGame('menu')}
            className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-surface text-[14.5px] font-bold cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Câu {quizIndex + 1}/{quizRoundCards.length}
          </span>
        </div>

        <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div
            className="h-full rounded-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300"
            style={{ width: `${Math.round(((quizIndex + (quizSelected ? 1 : 0)) / Math.max(1, quizRoundCards.length)) * 100)}%` }}
          />
        </div>

        <div className="studio-card rounded-3xl shadow-sm p-5 space-y-4">
          <div className="text-center space-y-1">
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">Chọn nghĩa đúng của từ:</p>
            <h2 className="font-display-serif text-[32px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {currentQuizCard.word}
            </h2>
            {currentQuizCard.phonetic && (
              <p className="text-[15px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                {currentQuizCard.phonetic}
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            {quizOptions.map((opt) => {
              const isSelected = quizSelected === opt.id;
              const isCorrect = opt.id === currentQuizCard.id;
              let btnStyle =
                'border-[#E2E8F0] border-b-[#CBD5E1] dark:border-[#334155] dark:border-b-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/60 hover:bg-[#EFF6FF]/50 dark:hover:bg-[#1E293B]';
              if (quizSelected !== null) {
                if (isCorrect) {
                  btnStyle =
                    'border-[#16A34A] border-b-[#15803D] bg-[#ECFDF5] dark:bg-[#0B221D] text-[#059669] dark:text-[#34D399] font-bold';
                } else if (isSelected) {
                  btnStyle =
                    'border-[#E11D48] border-b-[#BE123C] bg-[#FFF1F2] dark:bg-[#271018] text-[#E11D48] dark:text-[#FB7185] font-bold';
                }
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={quizSelected !== null}
                  onClick={() => {
                    setQuizSelected(opt.id);
                    if (isCorrect) {
                      playCorrectSfx();
                      setQuizScore((s) => s + 1);
                    } else {
                      playWrongSfx();
                    }
                  }}
                  className={`min-h-[52px] w-full px-4 py-2.5 rounded-2xl border-2 border-b-4 active:translate-y-[2px] active:border-b-2 text-left text-[15.5px] font-semibold cursor-pointer disabled:cursor-default transition-all ${btnStyle}`}
                >
                  {opt.meaningVi}
                </button>
              );
            })}
          </div>

          {quizSelected !== null && (
            <button
              type="button"
              onClick={() => {
                if (quizIndex + 1 >= quizRoundCards.length) {
                  setQuizDone(true);
                  playCelebrateSfx();
                  onCompleteGame();
                } else {
                  setQuizIndex((i) => i + 1);
                  setQuizSelected(null);
                }
              }}
              className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-green text-[15.5px] font-bold cursor-pointer"
            >
              {quizIndex + 1 >= quizRoundCards.length ? 'Xem kết quả' : 'Câu tiếp theo'}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (activeGame === 'match') {
    const allMatched = matchedIds.length === matchPairs.length && matchPairs.length > 0;

    return (
      <div className="max-w-xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveGame('menu')}
            className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-surface text-[14.5px] font-bold cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Đã ghép {matchedIds.length}/{matchPairs.length}
          </span>
        </div>

        <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div
            className="h-full rounded-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300"
            style={{ width: `${Math.round((matchedIds.length / Math.max(1, matchPairs.length)) * 100)}%` }}
          />
        </div>

        {allMatched ? (
          <div className="studio-card rounded-3xl shadow-sm p-6 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#059669]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            </div>
            <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
              Ghép đúng toàn bộ {matchPairs.length} cặp!
            </h2>
            <div className="flex flex-wrap gap-3 justify-center pt-1">
              <button
                type="button"
                onClick={startMatch}
                className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold cursor-pointer"
              >
                Chơi ván mới
              </button>
              <button
                type="button"
                onClick={() => setActiveGame('menu')}
                className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
              >
                Chọn trò khác
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-3">
              {matchPairs.map((card) => {
                const isMatched = matchedIds.includes(card.id);
                const isSelected = selectedWordId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      setMatchWrongId(null);
                      setSelectedWordId(card.id);
                    }}
                    className={`min-h-[60px] w-full px-3 py-2 rounded-2xl border-2 border-b-4 active:translate-y-[2px] active:border-b-2 text-[16px] font-bold cursor-pointer disabled:cursor-default transition-all ${
                      isMatched
                        ? 'border-[#16A34A]/35 border-b-[#16A34A]/35 bg-[#ECFDF5] dark:bg-[#0B221D] text-[#059669] dark:text-[#34D399] opacity-60'
                        : isSelected
                          ? 'border-[#2563EB] border-b-[#1D4ED8] bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#93C5FD]'
                          : 'border-[#E2E8F0] border-b-[#CBD5E1] dark:border-[#334155] dark:border-b-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/60'
                    }`}
                  >
                    {card.word}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {shuffledMeanings.map((card) => {
                const isMatched = matchedIds.includes(card.id);
                const isWrong = matchWrongId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={isMatched || !selectedWordId}
                    onClick={() => {
                      if (!selectedWordId) return;
                      if (selectedWordId === card.id) {
                        const next = [...matchedIds, card.id];
                        setMatchedIds(next);
                        setSelectedWordId(null);
                        setMatchWrongId(null);
                        if (next.length === matchPairs.length) {
                          playCelebrateSfx();
                          onCompleteGame();
                        } else {
                          playCorrectSfx();
                        }
                      } else {
                        playWrongSfx();
                        setMatchWrongId(card.id);
                      }
                    }}
                    className={`min-h-[60px] w-full px-3 py-2 rounded-2xl border-2 border-b-4 active:translate-y-[2px] active:border-b-2 text-[15px] font-semibold cursor-pointer disabled:cursor-default transition-all ${
                      isMatched
                        ? 'border-[#16A34A]/35 border-b-[#16A34A]/35 bg-[#ECFDF5] dark:bg-[#0B221D] text-[#059669] dark:text-[#34D399] opacity-60'
                        : isWrong
                          ? 'border-[#E11D48] border-b-[#BE123C] bg-[#FFF1F2] dark:bg-[#271018] text-[#E11D48] dark:text-[#FB7185]'
                          : 'border-[#E2E8F0] border-b-[#CBD5E1] dark:border-[#334155] dark:border-b-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/60'
                    }`}
                  >
                    {card.meaningVi}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeGame === 'sentence-order') {
    const currentOrderCard = orderCards[orderIndex] ?? null;
    if (orderDone) {
      return (
        <div className="max-w-md mx-auto studio-card rounded-3xl shadow-sm p-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#059669]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            Hoàn thành! Đúng {orderScore}/{orderCards.length} câu
          </h2>
          <div className="flex flex-wrap gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={startSentenceOrder}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold cursor-pointer"
            >
              Chơi lại
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('menu')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
            >
              Chọn trò khác
            </button>
          </div>
        </div>
      );
    }

    if (!currentOrderCard) return null;

    const expectedTokens = tokenizeSentenceForOrderGame(currentOrderCard.exampleEn);
    const chosenWords = orderPickedIds
      .map((id) => orderPool.find((t) => t.id === id)?.word ?? '')
      .filter(Boolean);

    const checkOrder = () => {
      const matched =
        chosenWords.join(' ').toLowerCase() === expectedTokens.join(' ').toLowerCase();
      if (matched) {
        playCorrectSfx();
        setOrderStatus('correct');
        setOrderScore((s) => s + 1);
      } else {
        playWrongSfx();
        setOrderStatus('wrong');
      }
    };

    return (
      <div className="max-w-lg mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveGame('menu')}
            className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-surface text-[14.5px] font-bold cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Câu {orderIndex + 1}/{orderCards.length}
          </span>
        </div>

        <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div
            className="h-full rounded-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300"
            style={{ width: `${Math.round(((orderIndex + (orderStatus !== 'idle' ? 1 : 0)) / Math.max(1, orderCards.length)) * 100)}%` }}
          />
        </div>

        <div className="studio-card rounded-3xl shadow-sm p-5 space-y-4">
          <div className="space-y-1">
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              Sắp xếp thành câu có nghĩa:
            </p>
            <p className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {currentOrderCard.exampleVi || currentOrderCard.meaningVi}
            </p>
          </div>

          <div className="min-h-[72px] p-3.5 rounded-2xl border-2 border-dashed border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] flex flex-wrap gap-2 items-center">
            {orderPickedIds.length === 0 ? (
              <span className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                Chạm vào từng từ bên dưới theo đúng thứ tự...
              </span>
            ) : (
              orderPickedIds.map((id) => {
                const tok = orderPool.find((t) => t.id === id);
                if (!tok) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={orderStatus !== 'idle'}
                    onClick={() =>
                      setOrderPickedIds((prev) => prev.filter((item) => item !== id))
                    }
                    className="min-h-[42px] px-3.5 py-1.5 rounded-2xl border-2 border-b-4 border-[#2563EB] border-b-[#1D4ED8] bg-[#EFF6FF] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#93C5FD] text-[15px] font-bold active:translate-y-[2px] active:border-b-2 transition-all cursor-pointer"
                  >
                    {tok.word}
                  </button>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {orderPool.map((tok) => {
              const used = orderPickedIds.includes(tok.id);
              return (
                <button
                  key={tok.id}
                  type="button"
                  disabled={used || orderStatus !== 'idle'}
                  onClick={() => setOrderPickedIds((prev) => [...prev, tok.id])}
                  className={`min-h-[42px] px-3.5 py-1.5 rounded-2xl text-[15px] font-bold transition-all ${
                    used
                      ? 'opacity-30 border-2 border-[var(--border-hairline)] cursor-default'
                      : 'duo-btn-surface text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer'
                  }`}
                >
                  {tok.word}
                </button>
              );
            })}
          </div>

          {orderStatus === 'correct' && (
            <div className="flex items-center gap-2 text-[#059669] dark:text-[#34D399] text-[15px] font-bold">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              <span>Chính xác!</span>
            </div>
          )}

          {orderStatus === 'wrong' && (
            <div className="flex items-center gap-2 text-[#E11D48] dark:text-[#FB7185] text-[15px] font-bold">
              <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Đáp án đúng: {expectedTokens.join(' ')}</span>
            </div>
          )}

          {orderStatus === 'idle' ? (
            <button
              type="button"
              disabled={orderPickedIds.length !== orderPool.length}
              onClick={checkOrder}
              className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-blue disabled:opacity-40 text-[15.5px] font-bold cursor-pointer disabled:cursor-not-allowed"
            >
              Kiểm tra
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (orderIndex + 1 >= orderCards.length) {
                  setOrderDone(true);
                  playCelebrateSfx();
                  onCompleteGame();
                } else {
                  const nextIdx = orderIndex + 1;
                  setOrderIndex(nextIdx);
                  setupOrderRound(orderCards[nextIdx]);
                }
              }}
              className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-green text-[15.5px] font-bold cursor-pointer"
            >
              {orderIndex + 1 >= orderCards.length ? 'Hoàn thành' : 'Câu tiếp theo'}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (activeGame === 'dictation') {
    const currentDict = dictCards[dictIndex] ?? null;
    if (dictDone) {
      return (
        <div className="max-w-md mx-auto studio-card rounded-3xl shadow-sm p-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#059669]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
            Hoàn thành! Nghe chép đúng {dictScore}/{dictCards.length} từ
          </h2>
          <div className="flex flex-wrap gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={startDictation}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold cursor-pointer"
            >
              Chơi lại
            </button>
            <button
              type="button"
              onClick={() => setActiveGame('menu')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
            >
              Chọn trò khác
            </button>
          </div>
        </div>
      );
    }

    if (!currentDict) return null;

    const handleCheckDict = () => {
      const result = evaluateRecallTyping(currentDict.word, dictInput);
      setDictEval(result);
      if (result.status === 'exact' || result.status === 'near') {
        playCorrectSfx();
        if (result.status === 'exact') {
          setDictScore((s) => s + 1);
        }
      } else {
        playWrongSfx();
      }
    };

    return (
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveGame('menu')}
            className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-surface text-[14.5px] font-bold cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Từ {dictIndex + 1}/{dictCards.length}
          </span>
        </div>

        <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div
            className="h-full rounded-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300"
            style={{ width: `${Math.round(((dictIndex + (dictEval ? 1 : 0)) / Math.max(1, dictCards.length)) * 100)}%` }}
          />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!dictEval && dictInput.trim()) {
              handleCheckDict();
            }
          }}
          className="studio-card rounded-3xl shadow-sm p-5 space-y-4"
        >
          <div className="text-center space-y-3">
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Nghe phát âm và gõ lại đúng chính tả từ tiếng Anh
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  speakEnglishWord(currentDict.word, 0.95, { onError: () => onNoVoice?.() }, 'US')
                }
                className="min-h-[44px] px-4 py-2 rounded-2xl duo-btn-blue text-[14px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Nghe US</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  speakEnglishWord(currentDict.word, 0.95, { onError: () => onNoVoice?.() }, 'UK')
                }
                className="min-h-[44px] px-4 py-2 rounded-2xl duo-btn-surface text-[14px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
                <span>UK</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  speakEnglishWord(currentDict.word, 0.65, { onError: () => onNoVoice?.() }, 'US')
                }
                className="min-h-[44px] px-4 py-2 rounded-2xl duo-btn-surface text-[14px] font-bold cursor-pointer"
              >
                Chậm 0.65x
              </button>
            </div>
          </div>

          <label htmlFor="dictation-game-input" className="sr-only">
            Gõ từ vừa nghe được
          </label>
          <input
            id="dictation-game-input"
            type="text"
            autoFocus
            value={dictInput}
            disabled={dictEval !== null}
            onChange={(e) => setDictInput(e.target.value)}
            placeholder="Gõ từ bạn nghe được..."
            className="w-full min-h-[48px] px-4 py-2 rounded-2xl border-2 border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[18px] font-semibold focus:outline-none focus:border-[#2563EB]"
          />

          {dictEval && (
            <div
              className={`rounded-2xl px-4 py-3 text-[14px] font-semibold border space-y-1 ${
                dictEval.status === 'exact'
                  ? 'bg-[#059669]/10 border-[#059669]/30 text-[#059669] dark:text-[#34D399]'
                  : dictEval.status === 'near'
                    ? 'bg-[#D97706]/10 border-[#D97706]/30 text-[#D97706] dark:text-[#FBBF24]'
                    : 'bg-[#E11D48]/10 border-[#E11D48]/30 text-[#E11D48] dark:text-[#FB7185]'
              }`}
            >
              <p>{dictEval.feedbackVi}</p>
              <p className="text-[13px] font-normal opacity-95">
                {currentDict.phonetic} · {currentDict.meaningVi}
              </p>
            </div>
          )}

          {dictEval === null ? (
            <button
              type="submit"
              disabled={!dictInput.trim()}
              className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-blue disabled:opacity-40 text-[15.5px] font-bold cursor-pointer disabled:cursor-not-allowed"
            >
              Kiểm tra
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (dictIndex + 1 >= dictCards.length) {
                  setDictDone(true);
                  playCelebrateSfx();
                  onCompleteGame();
                } else {
                  const nextIdx = dictIndex + 1;
                  setDictIndex(nextIdx);
                  setDictInput('');
                  setDictEval(null);
                  const nextCard = dictCards[nextIdx];
                  if (nextCard) {
                    speakEnglishWord(nextCard.word, 0.95, { onError: () => onNoVoice?.() }, 'US');
                  }
                }
              }}
              className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-green text-[15.5px] font-bold cursor-pointer"
            >
              {dictIndex + 1 >= dictCards.length ? 'Hoàn thành' : 'Từ tiếp theo'}
            </button>
          )}
        </form>
      </div>
    );
  }

  // Fill in missing letters game
  const currentFill = fillCards[fillIndex] ?? null;
  if (fillDone) {
    return (
      <div className="max-w-md mx-auto studio-card rounded-3xl shadow-sm p-6 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#059669]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
        </div>
        <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
          Hoàn thành! Đúng {fillScore}/{fillCards.length} từ
        </h2>
        <div className="flex flex-wrap gap-3 justify-center pt-1">
          <button
            type="button"
            onClick={startFill}
            className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold cursor-pointer"
          >
            Chơi lại
          </button>
          <button
            type="button"
            onClick={() => setActiveGame('menu')}
            className="min-h-[46px] px-5 py-2.5 rounded-2xl duo-btn-surface text-[15px] font-bold cursor-pointer"
          >
            Chọn trò khác
          </button>
        </div>
      </div>
    );
  }

  if (!currentFill) return null;

  const checkFill = () => {
    const cleanExpected = currentFill.word.trim().toLowerCase();
    const cleanActual = fillAnswer.trim().toLowerCase();
    if (cleanActual === cleanExpected) {
      playCorrectSfx();
      setFillStatus('correct');
      setFillScore((s) => s + 1);
    } else {
      playWrongSfx();
      setFillStatus('wrong');
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveGame('menu')}
          className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-surface text-[14.5px] font-bold cursor-pointer"
        >
          Quay lại
        </button>
        <span className="text-[14px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
          Từ {fillIndex + 1}/{fillCards.length}
        </span>
      </div>

      <div className="h-3 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
        <div
          className="h-full rounded-full bg-[#16A34A] dark:bg-[#34D399] transition-all duration-300"
          style={{ width: `${Math.round(((fillIndex + (fillStatus !== 'idle' ? 1 : 0)) / Math.max(1, fillCards.length)) * 100)}%` }}
        />
      </div>

      <div className="studio-card rounded-3xl shadow-sm p-5 space-y-4">
        <div className="space-y-1 text-center">
          <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Nghĩa tiếng Việt:{' '}
            <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{currentFill.meaningVi}</strong>
          </p>
          <p className="font-mono text-[28px] font-bold tracking-widest text-[#2563EB] dark:text-[#60A5FA] py-2">
            {buildFillBlankHint(currentFill.word)}
          </p>
        </div>

        <label htmlFor="fill-blank-input" className="sr-only">
          Nhập từ tiếng Anh
        </label>
        <input
          id="fill-blank-input"
          type="text"
          value={fillAnswer}
          disabled={fillStatus !== 'idle'}
          onChange={(e) => setFillAnswer(e.target.value)}
          placeholder="Gõ từ tiếng Anh..."
          className="w-full min-h-[48px] px-4 py-2 rounded-2xl border-2 border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[18px] focus:outline-none focus:border-[#2563EB]"
        />

        {fillStatus === 'correct' && (
          <div className="flex items-center gap-2 text-[#059669] dark:text-[#34D399] text-[15px] font-bold">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            <span>Chính xác!</span>
          </div>
        )}

        {fillStatus === 'wrong' && (
          <div className="flex items-center gap-2 text-[#E11D48] dark:text-[#FB7185] text-[15px] font-bold">
            <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Đáp án đúng là: {currentFill.word}</span>
          </div>
        )}

        {fillStatus === 'idle' ? (
          <button
            type="button"
            disabled={!fillAnswer.trim()}
            onClick={checkFill}
            className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-blue disabled:opacity-40 text-[15.5px] font-bold cursor-pointer disabled:cursor-not-allowed"
          >
            Kiểm tra
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (fillIndex + 1 >= fillCards.length) {
                setFillDone(true);
                playCelebrateSfx();
                onCompleteGame();
              } else {
                setFillIndex((i) => i + 1);
                setFillAnswer('');
                setFillStatus('idle');
              }
            }}
            className="min-h-[50px] w-full px-5 py-2.5 rounded-2xl duo-btn-green text-[15.5px] font-bold cursor-pointer"
          >
            {fillIndex + 1 >= fillCards.length ? 'Hoàn thành' : 'Từ tiếp theo'}
          </button>
        )}
      </div>
    </div>
  );
}
