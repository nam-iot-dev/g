import {
  AlertCircle,
  BookOpenText,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Headphones,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  PLACEMENT_QUESTIONS,
  TOPIC_LESSONS,
  type LessonVocabItem,
  type TopicLesson,
} from '../data/lessonsData';
import type { CefrLevel, IdentifiedCandidate, SpeechSpeed, VocabCard } from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import {
  compareEnglishSentences,
  computePlacementLevel,
  tokenizeReadingPassage,
} from '../utils/practiceLogic';
import { speakEnglishWord, stopSpeaking } from '../utils/speech';
import { IpaLabPanel } from './IpaLabPanel';

type LessonTool = 'home' | 'placement' | 'topic' | 'dictation' | 'reading' | 'speaking';

interface DefinedWordPopup {
  word: string;
  phonetic: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
}

interface ReadingPassageData {
  level: CefrLevel;
  title: string;
  passageEn: string;
  translationVi: string;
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

interface LessonsPanelProps {
  cards: VocabCard[];
  placementLevel: CefrLevel | null;
  completedLessonIds: string[];
  defaultSpeechSpeed: SpeechSpeed;
  showIpaTab?: boolean;
  initialTool?: 'home' | 'placement' | null;
  onClearInitialTool?: () => void;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onCompletePlacement: (level: CefrLevel) => void;
  onCompleteTopicLesson: (lessonId: string) => void;
  onRecordSkillPractice: (skill: 'dictation' | 'reading' | 'speaking') => void;
  onNoVoice: () => void;
  onNotifyInfo: (text: string) => void;
}

export function LessonsPanel({
  cards,
  placementLevel,
  completedLessonIds,
  defaultSpeechSpeed,
  showIpaTab = false,
  initialTool,
  onClearInitialTool,
  onSaveVocabToDeck,
  onCompletePlacement,
  onCompleteTopicLesson,
  onRecordSkillPractice,
  onNoVoice,
  onNotifyInfo,
}: LessonsPanelProps) {
  const [tool, setTool] = useState<LessonTool>('home');
  const [homeSubView, setHomeSubView] = useState<'courses' | 'ipa-writing'>('courses');

  // Placement state
  const [pqIndex, setPqIndex] = useState(0);
  const [pqSelected, setPqSelected] = useState<number | null>(null);
  const [pqScore, setPqScore] = useState(0);
  const [pqDone, setPqDone] = useState(false);

  useEffect(() => {
    if (!initialTool) return;
    if (initialTool === 'placement') {
      setPqIndex(0);
      setPqSelected(null);
      setPqScore(0);
      setPqDone(false);
    }
    setTool(initialTool);
    onClearInitialTool?.();
  }, [initialTool, onClearInitialTool]);

  // Topic lesson state
  const [activeLesson, setActiveLesson] = useState<TopicLesson | null>(null);
  const [lessonQuizSelected, setLessonQuizSelected] = useState<number | null>(null);

  // Dictation state
  const dictationSentences = useMemo(() => {
    const deckSentences = cards
      .map((c) => c.exampleEn.trim())
      .filter((s) => s.length >= 12);
    const lessonSentences = TOPIC_LESSONS.flatMap((l) => l.dictationSentences);
    return Array.from(new Set([...lessonSentences, ...deckSentences]));
  }, [cards]);
  const [dictIndex, setDictIndex] = useState(0);
  const [dictRate, setDictRate] = useState<0.75 | 1>(1);
  const [dictInput, setDictInput] = useState('');
  const [dictChecked, setDictChecked] = useState(false);

  // Reading & Tap-to-Define state
  const [readingLevel, setReadingLevel] = useState<CefrLevel>(placementLevel ?? 'A1');
  const [readingTopic, setReadingTopic] = useState(TOPIC_LESSONS[0].readingTopicEn);
  const [readingData, setReadingData] = useState<ReadingPassageData | null>(null);
  const [readingLoading, setReadingLoading] = useState(false);
  const [readingError, setReadingError] = useState<string | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [definedWord, setDefinedWord] = useState<DefinedWordPopup | null>(null);
  const [defineLoading, setDefineLoading] = useState(false);
  const [defineError, setDefineError] = useState<string | null>(null);

  // Speaking state
  const [speakIndex, setSpeakIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const hasSpeechRecognition =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition,
    );

  const saveVocabItem = (item: LessonVocabItem) => {
    onSaveVocabToDeck({
      lang: 'en',
      word: item.word,
      phonetic: item.phonetic,
      meaningVi: item.meaningVi,
      exampleEn: item.exampleEn,
      exampleVi: item.exampleVi,
      imageUrl: '',
      confidence: 1,
      originalWord: item.word,
      originalMeaningVi: item.meaningVi,
      wordbookId: 'wb-office',
      sourceType: 'lesson',
      sourceTitle: activeLesson?.titleVi ?? 'Bài học chủ đề',
    });
  };

  const playAudio = (text: string, rate: number) => {
    speakEnglishWord(text, rate, {
      onError: () => onNoVoice(),
    });
  };

  const fetchReadingPassage = async (lvl: CefrLevel, topic: string) => {
    setReadingLoading(true);
    setReadingError(null);
    setDefinedWord(null);
    setDefineError(null);
    setShowTranslation(false);
    try {
      const res = await fetch('/api/reading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level: lvl, topic }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReadingError(data?.message || 'Không tải được bài đọc. Thử lại nhé.');
        setReadingLoading(false);
        return;
      }
      setReadingData(data as ReadingPassageData);
      setReadingLoading(false);
      onRecordSkillPractice('reading');
    } catch {
      setReadingError('Lỗi kết nối mạng khi tạo bài đọc.');
      setReadingLoading(false);
    }
  };

  const handleTapWord = async (word: string) => {
    setDefineLoading(true);
    setDefineError(null);
    try {
      const res = await fetch('/api/define', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word,
          contextSentence: readingData?.passageEn.slice(0, 200) ?? '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDefineError(data?.message || 'Không tra được từ này.');
        setDefineLoading(false);
        return;
      }
      setDefinedWord(data as DefinedWordPopup);
      setDefineLoading(false);
    } catch {
      setDefineError('Không tra được từ lúc này.');
      setDefineLoading(false);
    }
  };

  const startSpeakingMic = () => {
    const win = window as unknown as Record<string, unknown>;
    const Ctor = (win.SpeechRecognition || win.webkitSpeechRecognition) as
      | (new () => SpeechRecognitionLike)
      | undefined;
    if (!Ctor) {
      setSpeechError('Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói.');
      return;
    }

    stopSpeaking();
    setSpeechError(null);
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      setSpokenText(transcript);
      setIsListening(false);
      if (transcript.trim()) {
        onRecordSkillPractice('speaking');
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setSpeechError(
        'Không nghe rõ hoặc chưa có quyền micro. Bạn có thể thử lại hoặc nhập câu để kiểm tra.',
      );
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  // HOME HUB OF BÀI HỌC
  if (tool === 'home') {
    return (
      <div className="space-y-6">
        {showIpaTab && (
          <div
            role="group"
            aria-label="Phân mục bài học"
            className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#111827] border border-[var(--border-hairline)]"
          >
            <button
              type="button"
              onClick={() => setHomeSubView('courses')}
              aria-pressed={homeSubView === 'courses'}
              className={`min-h-[42px] px-4 py-1.5 rounded-lg text-[15px] font-semibold cursor-pointer transition-colors ${
                homeSubView === 'courses'
                  ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Bài học &amp; Kỹ năng
            </button>
            <button
              type="button"
              onClick={() => setHomeSubView('ipa-writing')}
              aria-pressed={homeSubView === 'ipa-writing'}
              className={`min-h-[42px] px-4 py-1.5 rounded-lg text-[15px] font-semibold cursor-pointer transition-colors ${
                homeSubView === 'ipa-writing'
                  ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Bảng IPA 44 âm &amp; Viết AI
            </button>
          </div>
        )}

        {showIpaTab && homeSubView === 'ipa-writing' ? (
          <IpaLabPanel
            cards={cards}
            defaultSpeechSpeed={defaultSpeechSpeed}
            onRecordWritingPractice={() => onRecordSkillPractice('reading')}
            onNoVoice={onNoVoice}
            onNotifyInfo={onNotifyInfo}
          />
        ) : (
          <div className="space-y-6 max-w-3xl">
            {/* Placement card */}
            <div className="studio-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Kiểm tra trình độ đầu vào
                </h2>
                <span className="text-[14px] font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  {placementLevel ? `Trình độ: ${placementLevel}` : 'Chưa xếp lớp'}
                </span>
              </div>
              <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                Làm nhanh 10 câu hỏi từ A1 đến B1 để xác định trình độ gợi ý cho bài học và bài đọc.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPqIndex(0);
                  setPqSelected(null);
                  setPqScore(0);
                  setPqDone(false);
                  setTool('placement');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <ClipboardCheck className="w-5 h-5" aria-hidden="true" />
                <span>
                  {placementLevel ? 'Làm lại bài kiểm tra' : 'Kiểm tra xếp lớp (10 câu)'}
                </span>
              </button>
            </div>

            {/* Practice skills */}
            <div className="space-y-3">
              <h2 className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Luyện kỹ năng
              </h2>
              <div className="grid sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDictIndex(0);
                    setDictInput('');
                    setDictChecked(false);
                    setTool('dictation');
                  }}
                  className="studio-card min-h-[84px] p-4 hover:border-[#2563EB]/60 text-left space-y-1 cursor-pointer transition-colors"
                >
                  <Headphones
                    className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]"
                    aria-hidden="true"
                  />
                  <div className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Nghe &amp; Chép
                  </div>
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    Nghe 0.75x / 1x và chép lại
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTool('reading');
                    if (!readingData && !readingLoading) {
                      void fetchReadingPassage(readingLevel, readingTopic);
                    }
                  }}
                  className="studio-card min-h-[84px] p-4 hover:border-[#2563EB]/60 text-left space-y-1 cursor-pointer transition-colors"
                >
                  <BookOpenText
                    className="w-5 h-5 text-[#059669] dark:text-[#34D399]"
                    aria-hidden="true"
                  />
                  <div className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Đọc hiểu AI
                  </div>
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    Chạm từ để tra &amp; lưu
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSpeakIndex(0);
                    setSpokenText('');
                    setSpeechError(null);
                    setTool('speaking');
                  }}
                  className="studio-card min-h-[84px] p-4 hover:border-[#2563EB]/60 text-left space-y-1 cursor-pointer transition-colors"
                >
                  <Mic className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
                  <div className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Luyện nói
                  </div>
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    Đọc câu mẫu &amp; chấm điểm
                  </p>
                </button>
              </div>
            </div>

            {/* Topic lessons */}
            <div className="space-y-3">
              <h2 className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Bài học theo chủ đề
              </h2>
              <div className="studio-card overflow-hidden divide-y divide-[var(--border-hairline)]">
                {TOPIC_LESSONS.map((lesson) => {
                  const done = completedLessonIds.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => {
                        setActiveLesson(lesson);
                        setLessonQuizSelected(null);
                        setTool('topic');
                      }}
                      className="w-full min-h-[76px] p-4 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {lesson.titleVi}{' '}
                          <span className="font-mono text-[14px] text-[#2563EB] dark:text-[#60A5FA]">
                            · {lesson.level}
                          </span>
                        </div>
                        <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                          {lesson.descriptionVi}
                        </p>
                      </div>
                      <span
                        className={`text-[14px] font-semibold shrink-0 tabular-nums ${
                          done
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {done ? 'Đã xong' : `${lesson.vocab.length} từ`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // PLACEMENT TEST
  if (tool === 'placement') {
    if (pqDone) {
      const assigned = computePlacementLevel(pqScore, PLACEMENT_QUESTIONS.length);
      return (
        <div className="max-w-md mx-auto studio-card p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#059669]/12 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <h2 className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Trình độ gợi ý: {assigned}
          </h2>
          <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Bạn trả lời đúng {pqScore}/{PLACEMENT_QUESTIONS.length} câu. Mức đọc hiểu mặc định đã
            được cập nhật sang {assigned}.
          </p>
          <button
            type="button"
            onClick={() => setTool('home')}
            className="min-h-[48px] w-full px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold cursor-pointer transition-colors"
          >
            Quay lại Bài học
          </button>
        </div>
      );
    }

    const q = PLACEMENT_QUESTIONS[pqIndex];
    return (
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTool('home')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Câu {pqIndex + 1}/{PLACEMENT_QUESTIONS.length} · Mức {q.level}
          </span>
        </div>

        <div className="studio-card p-5 space-y-4">
          <p className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">{q.promptVi}</p>
          <p className="text-[18px] text-[#2563EB] dark:text-[#60A5FA] font-semibold">
            {q.sentenceEn}
          </p>

          <div className="space-y-2.5">
            {q.options.map((opt, idx) => {
              const isSelected = pqSelected === idx;
              const isRight = idx === q.correctIndex;
              let style =
                'border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]';
              if (pqSelected !== null) {
                if (isRight) {
                  style =
                    'border-[#059669] bg-[#059669]/10 text-[#059669] dark:text-[#34D399] font-semibold';
                } else if (isSelected) {
                  style =
                    'border-[#E11D48] bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] font-semibold';
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={pqSelected !== null}
                  onClick={() => {
                    setPqSelected(idx);
                    if (isRight) setPqScore((s) => s + 1);
                  }}
                  className={`min-h-[48px] w-full px-4 py-2 rounded-xl border text-left text-[15px] cursor-pointer disabled:cursor-default transition-colors ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {pqSelected !== null && (
            <button
              type="button"
              onClick={() => {
                if (pqIndex + 1 >= PLACEMENT_QUESTIONS.length) {
                  const finalScore = pqScore;
                  const level = computePlacementLevel(finalScore, PLACEMENT_QUESTIONS.length);
                  setReadingLevel(level);
                  onCompletePlacement(level);
                  setPqDone(true);
                } else {
                  setPqIndex((i) => i + 1);
                  setPqSelected(null);
                }
              }}
              className="min-h-[48px] w-full px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold cursor-pointer transition-colors"
            >
              {pqIndex + 1 >= PLACEMENT_QUESTIONS.length ? 'Xem kết quả xếp lớp' : 'Câu tiếp theo'}
            </button>
          )}
        </div>
      </div>
    );
  }

  // TOPIC LESSON DETAIL
  if (tool === 'topic' && activeLesson) {
    const isCompleted = completedLessonIds.includes(activeLesson.id);
    return (
      <div className="max-w-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTool('home')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
            Chủ đề · {activeLesson.level}
          </span>
        </div>

        <div className="space-y-1">
          <h2 className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {activeLesson.titleVi}
          </h2>
          <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            {activeLesson.descriptionVi}
          </p>
        </div>

        <div className="studio-card overflow-hidden divide-y divide-[var(--border-hairline)]">
          {activeLesson.vocab.map((item) => {
            const saved = isCardInDeck(cards, item.word, 'en');
            return (
              <div key={item.word} className="p-4 sm:p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-display-serif text-[21px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.word}
                    </span>{' '}
                    <span className="text-[14px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                      {item.phonetic}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        playAudio(item.word, defaultSpeechSpeed === 'slow' ? 0.6 : 0.9)
                      }
                      aria-label={`Nghe từ ${item.word}`}
                      className="min-w-[40px] min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={saved}
                      onClick={() => saveVocabItem(item)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                        saved
                          ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                          : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                      }`}
                    >
                      {saved ? (
                        <>
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Đã lưu</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span>Lưu</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <p className="text-[17px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  {item.meaningVi}
                </p>
                <p className="text-[15px] text-[#0F172A] dark:text-[#E5E7EB] font-semibold">
                  {item.exampleEn}
                </p>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  {item.exampleVi}
                </p>
              </div>
            );
          })}
        </div>

        {/* Mini quiz */}
        <div className="studio-card p-5 space-y-3">
          <h3 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Kiểm tra nhanh: {activeLesson.quiz.questionVi}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {activeLesson.quiz.options.map((opt, idx) => {
              const isSelected = lessonQuizSelected === idx;
              const isRight = idx === activeLesson.quiz.correctIndex;
              let style =
                'border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]';
              if (lessonQuizSelected !== null) {
                if (isRight)
                  style =
                    'border-[#059669] bg-[#059669]/10 text-[#059669] dark:text-[#34D399] font-semibold';
                else if (isSelected)
                  style =
                    'border-[#E11D48] bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] font-semibold';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setLessonQuizSelected(idx);
                    if (isRight && !isCompleted) {
                      onCompleteTopicLesson(activeLesson.id);
                    }
                  }}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-[15px] cursor-pointer transition-colors ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // DICTATION (NGHE & CHÉP CHÍNH TẢ)
  if (tool === 'dictation') {
    const currentSentence = dictationSentences[dictIndex % dictationSentences.length];
    const diff = dictChecked ? compareEnglishSentences(currentSentence, dictInput) : null;

    return (
      <div className="max-w-lg mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTool('home')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
          >
            Quay lại
          </button>
          <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Câu {(dictIndex % dictationSentences.length) + 1}/{dictationSentences.length}
          </span>
        </div>

        <div className="studio-card p-5 space-y-4">
          <h2 className="font-display-serif text-[21px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Nghe và chép lại câu tiếng Anh
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => playAudio(currentSentence, dictRate)}
              className="min-h-[46px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Volume2 className="w-5 h-5" aria-hidden="true" />
              <span>Nghe câu ({dictRate}x)</span>
            </button>
            <button
              type="button"
              onClick={() => setDictRate((prev) => (prev === 1 ? 0.75 : 1))}
              className="min-h-[46px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
            >
              Đổi tốc độ: {dictRate === 1 ? '0.75x' : '1x'}
            </button>
          </div>

          <label htmlFor="dictation-input" className="sr-only">
            Gõ câu bạn nghe được
          </label>
          <textarea
            id="dictation-input"
            rows={3}
            value={dictInput}
            onChange={(e) => {
              setDictInput(e.target.value);
              if (dictChecked) setDictChecked(false);
            }}
            placeholder="Gõ lại câu bạn vừa nghe..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[16px] focus:outline-none focus:border-[#2563EB]"
          />

          {diff && (
            <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2">
              <p className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                Độ chính xác: {diff.accuracyPercent}%
              </p>
              <div className="flex flex-wrap gap-1.5 text-[17px] font-semibold">
                {diff.expectedTokens.map((tok, i) => (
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

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!dictInput.trim()}
              onClick={() => {
                setDictChecked(true);
                onRecordSkillPractice('dictation');
              }}
              className="min-h-[46px] flex-1 px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white text-[15px] font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              Kiểm tra
            </button>
            <button
              type="button"
              onClick={() => {
                setDictIndex((i) => i + 1);
                setDictInput('');
                setDictChecked(false);
              }}
              className="min-h-[46px] px-5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
            >
              Câu khác
            </button>
          </div>
        </div>
      </div>
    );
  }

  // READING + TAP TO DEFINE
  if (tool === 'reading') {
    const tokens = readingData ? tokenizeReadingPassage(readingData.passageEn) : [];
    const definedAlreadySaved = definedWord
      ? isCardInDeck(cards, definedWord.word, 'en')
      : false;

    return (
      <div className="max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTool('home')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
          >
            Quay lại
          </button>

          <div className="flex items-center gap-2">
            {(['A1', 'A2', 'B1'] as CefrLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setReadingLevel(lvl);
                  void fetchReadingPassage(lvl, readingTopic);
                }}
                aria-pressed={readingLevel === lvl}
                className={`min-h-[42px] px-3.5 rounded-xl text-[15px] font-semibold cursor-pointer transition-colors ${
                  readingLevel === lvl
                    ? 'bg-[#2563EB] text-white'
                    : 'border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {TOPIC_LESSONS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => {
                setReadingTopic(l.readingTopicEn);
                void fetchReadingPassage(readingLevel, l.readingTopicEn);
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-[14px] font-medium cursor-pointer transition-colors ${
                readingTopic === l.readingTopicEn
                  ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {l.titleVi}
            </button>
          ))}
        </div>

        {readingLoading ? (
          <div className="studio-card p-6 space-y-3">
            <div className="h-6 w-2/3 rounded bg-[#F1F5F9] dark:bg-[#1E293B] animate-pulse" />
            <div className="h-24 w-full rounded bg-[#F1F5F9] dark:bg-[#1E293B] animate-pulse" />
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Đang tạo đoạn đọc phù hợp trình độ {readingLevel}...
            </p>
          </div>
        ) : readingError ? (
          <div className="rounded-2xl border border-[#E11D48]/35 bg-[#E11D48]/6 p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#E11D48] dark:text-[#FB7185] text-[15px] font-semibold">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
              <span>{readingError}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchReadingPassage(readingLevel, readingTopic)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        ) : readingData ? (
          <div className="studio-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {readingData.title}
              </h2>
              <button
                type="button"
                onClick={() => playAudio(readingData.passageEn, 0.9)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Nghe bài đọc</span>
              </button>
            </div>

            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              Chạm vào bất kỳ từ tiếng Anh nào bên dưới để tra nghĩa và lưu vào bộ thẻ:
            </p>

            <div className="text-[19px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] select-text">
              {tokens.map((tok, idx) =>
                tok.isWord ? (
                  <button
                    key={`${tok.text}-${idx}`}
                    type="button"
                    onClick={() => void handleTapWord(tok.text)}
                    className="inline px-0.5 py-0.5 rounded hover:bg-[#1D4ED8]/12 hover:text-[#2563EB] dark:hover:text-[#60A5FA] focus-visible:outline-2 focus-visible:outline-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] underline decoration-[#D6D1C7] dark:decoration-[#334155] underline-offset-4 cursor-pointer transition-colors"
                  >
                    {tok.text}
                  </button>
                ) : (
                  <span key={`sep-${idx}`}>{tok.text}</span>
                ),
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowTranslation((v) => !v)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
              >
                {showTranslation ? 'Ẩn bản dịch tiếng Việt' : 'Xem bản dịch tiếng Việt'}
              </button>
              <button
                type="button"
                onClick={() => void fetchReadingPassage(readingLevel, readingTopic)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold cursor-pointer transition-colors"
              >
                Tạo bài đọc mới
              </button>
            </div>

            {showTranslation && (
              <p className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] text-[15px] text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                {readingData.translationVi}
              </p>
            )}
          </div>
        ) : null}

        {/* Tap-to-Define Dictionary card */}
        {(defineLoading || defineError || definedWord) && (
          <div
            ref={(el) => {
              if (el && (definedWord || defineError)) {
                el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }
            }}
            className="studio-card border-[#2563EB]/40 p-4 space-y-3"
          >
            {defineLoading ? (
              <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">Đang tra từ điển...</p>
            ) : defineError ? (
              <p className="text-[15px] text-[#E11D48] dark:text-[#FB7185]">{defineError}</p>
            ) : definedWord ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {definedWord.word}
                    </span>{' '}
                    <span className="text-[15px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                      {definedWord.phonetic}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => playAudio(definedWord.word, 0.9)}
                      aria-label={`Nghe từ ${definedWord.word}`}
                      className="min-w-[40px] min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={definedAlreadySaved}
                      onClick={() => {
                        onSaveVocabToDeck({
                          lang: 'en',
                          word: definedWord.word,
                          phonetic: definedWord.phonetic,
                          meaningVi: definedWord.meaningVi,
                          exampleEn: definedWord.exampleEn,
                          exampleVi: definedWord.exampleVi,
                          imageUrl: '',
                          confidence: 1,
                          originalWord: definedWord.word,
                          originalMeaningVi: definedWord.meaningVi,
                          wordbookId: 'wb-video',
                          sourceType: 'reading',
                          sourceTitle: readingData?.title ?? 'Đọc hiểu AI',
                        });
                        onNotifyInfo(`Đã lưu từ "${definedWord.word}" vào sổ từ.`);
                      }}
                      className={`min-h-[40px] px-4 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                        definedAlreadySaved
                          ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                          : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                      }`}
                    >
                      {definedAlreadySaved ? (
                        <>
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Đã lưu</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span>Lưu vào bộ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <p className="text-[17px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  {definedWord.meaningVi}
                </p>
                <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#E5E7EB]">
                  {definedWord.exampleEn}
                </p>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  {definedWord.exampleVi}
                </p>
              </>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  // SPEAKING PRACTICE
  const targetSentence = dictationSentences[speakIndex % dictationSentences.length];
  const speakComparison = spokenText.trim()
    ? compareEnglishSentences(targetSentence, spokenText)
    : null;

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            recognitionRef.current?.stop();
            setIsListening(false);
            setTool('home');
          }}
          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
        >
          Quay lại
        </button>
        <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
          Câu {(speakIndex % dictationSentences.length) + 1}/{dictationSentences.length}
        </span>
      </div>

      <div className="studio-card p-5 space-y-4">
        <h2 className="font-display-serif text-[21px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Đọc to câu mẫu
        </h2>

        <p className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
          {targetSentence}
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => playAudio(targetSentence, 0.9)}
            className="min-h-[46px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[15px] font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Volume2 className="w-5 h-5" aria-hidden="true" />
            <span>Nghe mẫu</span>
          </button>

          {hasSpeechRecognition ? (
            <button
              type="button"
              onClick={() => {
                if (isListening) {
                  recognitionRef.current?.stop();
                  setIsListening(false);
                } else {
                  startSpeakingMic();
                }
              }}
              className={`min-h-[46px] px-5 py-2 rounded-xl text-white text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                isListening ? 'bg-[#E11D48] hover:bg-[#BE123C]' : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-5 h-5" aria-hidden="true" />
                  <span>Đang nghe... Bấm dừng</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5" aria-hidden="true" />
                  <span>Bắt đầu nói</span>
                </>
              )}
            </button>
          ) : (
            <div className="w-full p-3.5 rounded-xl bg-[#FEF3C7] dark:bg-[#291D0B] border border-[#D97706]/25 text-[15px] text-[#D97706] dark:text-[#FDE68A]">
              Trình duyệt này chưa hỗ trợ thu âm trực tiếp (SpeechRecognition). Bạn hãy nghe mẫu và
              đọc theo, hoặc gõ thử câu bên dưới để kiểm tra từ khóa.
            </div>
          )}
        </div>

        {speechError && (
          <p className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">{speechError}</p>
        )}

        <div className="space-y-2">
          <label
            htmlFor="speaking-transcript"
            className="block text-[14px] text-[#64748B] dark:text-[#94A3B8]"
          >
            Nội dung nhận được:
          </label>
          <input
            id="speaking-transcript"
            type="text"
            value={spokenText}
            onChange={(e) => setSpokenText(e.target.value)}
            placeholder="Lời nói nhận diện sẽ hiện ở đây..."
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        {speakComparison && (
          <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2">
            <p className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
              Mức khớp từ: {speakComparison.accuracyPercent}%
            </p>
            <div className="flex flex-wrap gap-1.5 text-[17px] font-semibold">
              {speakComparison.expectedTokens.map((tok, idx) => (
                <span
                  key={`${tok.word}-${idx}`}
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

        <button
          type="button"
          onClick={() => {
            setSpeakIndex((i) => i + 1);
            setSpokenText('');
            setSpeechError(null);
          }}
          className="min-h-[44px] px-5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[15px] font-medium cursor-pointer"
        >
          Chuyển câu khác
        </button>
      </div>
    </div>
  );
}
