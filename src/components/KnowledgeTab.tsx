import {
  AlertTriangle,
  AudioLines,
  BookMarked,
  BookOpenText,
  Check,
  CheckCircle2,
  GraduationCap,
  Languages,
  Loader2,
  PenLine,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { COLLOCATION_ITEMS, GRAMMAR_TOPICS } from '../data/knowledgeData';
import type {
  CefrLevel,
  GrammarPracticeQuestion,
  IdentifiedCandidate,
  KnowledgeMode,
  SpeechSpeed,
  VocabCard,
  Wordbook,
  WritingFeedbackResult,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import {
  computeGrammarMasteryPercent,
  loadSolvedGrammarTopicIds,
  saveSolvedGrammarTopicIds,
} from '../utils/knowledgeLogic';
import { playCorrectSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord, type EnglishAccent } from '../utils/speech';
import { IpaLabPanel } from './IpaLabPanel';
import { LessonsPanel } from './LessonsPanel';
import { LookupAssistantPanel } from './LookupAssistantPanel';
import { WritingStudioPanel } from './WritingStudioPanel';

interface KnowledgeTabProps {
  cards: VocabCard[];
  wordbooks: Wordbook[];
  placementLevel: CefrLevel | null;
  completedLessonIds: string[];
  defaultSpeechSpeed: SpeechSpeed;
  initialMode?: KnowledgeMode | null;
  onClearInitialMode?: () => void;
  initialLessonTool?: 'home' | 'placement' | null;
  onClearInitialLessonTool?: () => void;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onCompletePlacement: (level: CefrLevel) => void;
  onCompleteTopicLesson: (lessonId: string) => void;
  onRecordSkillPractice: (skill: 'dictation' | 'reading' | 'speaking') => void;
  onNoVoice: () => void;
  onNotifyInfo: (text: string) => void;
}

const KNOWLEDGE_TABS: {
  id: KnowledgeMode;
  label: string;
  icon: typeof GraduationCap;
}[] = [
  { id: 'grammar', label: 'Ngữ pháp & Mẫu câu', icon: GraduationCap },
  { id: 'ipa', label: 'Phát âm IPA', icon: AudioLines },
  { id: 'writing', label: 'Luyện Viết AI', icon: PenLine },
  { id: 'lessons', label: 'Bài học & Xếp lớp', icon: BookOpenText },
  { id: 'analyzer', label: 'Phân tích câu AI', icon: Languages },
];

const LEVEL_FILTERS: ('all' | CefrLevel)[] = ['all', 'A1', 'A2', 'B1', 'B2'];

export function KnowledgeTab({
  cards,
  wordbooks,
  placementLevel,
  completedLessonIds,
  defaultSpeechSpeed,
  initialMode,
  onClearInitialMode,
  initialLessonTool,
  onClearInitialLessonTool,
  onSaveVocabToDeck,
  onCompletePlacement,
  onCompleteTopicLesson,
  onRecordSkillPractice,
  onNoVoice,
  onNotifyInfo,
}: KnowledgeTabProps) {
  const [mode, setMode] = useState<KnowledgeMode>('grammar');
  const [levelFilter, setLevelFilter] = useState<'all' | CefrLevel>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrammarId, setSelectedGrammarId] = useState<string>(GRAMMAR_TOPICS[0].id);
  const [accent, setAccent] = useState<EnglishAccent>('US');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [solvedTopicIds, setSolvedTopicIds] = useState<string[]>(() =>
    loadSolvedGrammarTopicIds(),
  );

  // Adaptive AI 3-question drill state per grammar topic
  const [aiDrillsMap, setAiDrillsMap] = useState<Record<string, GrammarPracticeQuestion[]>>({});
  const [aiDrillAnswers, setAiDrillAnswers] = useState<Record<string, number>>({});
  const [aiDrillLoading, setAiDrillLoading] = useState(false);
  const [aiDrillError, setAiDrillError] = useState<string | null>(null);

  // Inline "Apply this grammar pattern in a sentence" AI Writing Coach
  const [grammarSentence, setGrammarSentence] = useState('');
  const [grammarCheckLoading, setGrammarCheckLoading] = useState(false);
  const [grammarCheckError, setGrammarCheckError] = useState<string | null>(null);
  const [grammarFeedback, setGrammarFeedback] = useState<WritingFeedbackResult | null>(null);

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
      onClearInitialMode?.();
    }
  }, [initialMode, onClearInitialMode]);

  useEffect(() => {
    saveSolvedGrammarTopicIds(solvedTopicIds);
  }, [solvedTopicIds]);

  const speechRate = defaultSpeechSpeed === 'slow' ? 0.72 : 1;

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GRAMMAR_TOPICS.filter((topic) => {
      const levelOk = levelFilter === 'all' || topic.level === levelFilter;
      if (!levelOk) return false;
      if (!q) return true;
      return (
        topic.titleVi.toLowerCase().includes(q) ||
        topic.titleEn.toLowerCase().includes(q) ||
        topic.categoryVi.toLowerCase().includes(q) ||
        topic.summaryVi.toLowerCase().includes(q)
      );
    });
  }, [levelFilter, searchQuery]);

  const activeTopic =
    filteredTopics.find((t) => t.id === selectedGrammarId) ??
    filteredTopics[0] ??
    GRAMMAR_TOPICS[0];

  const filteredCollocations = useMemo(() => {
    if (levelFilter === 'all') return COLLOCATION_ITEMS;
    return COLLOCATION_ITEMS.filter((item) => item.level === levelFilter);
  }, [levelFilter]);

  const grammarMasteryPct = computeGrammarMasteryPercent(
    solvedTopicIds.length,
    GRAMMAR_TOPICS.length,
  );

  const handlePlayAudio = (text: string, customAccent?: EnglishAccent) => {
    speakEnglishWord(text, speechRate, { onError: onNoVoice }, customAccent ?? accent);
  };

  const handleSelectQuizOption = (topicId: string, idx: number, correctIndex: number) => {
    setQuizAnswers((prev) => ({ ...prev, [topicId]: idx }));
    if (idx === correctIndex) {
      playCorrectSfx();
      if (!solvedTopicIds.includes(topicId)) {
        setSolvedTopicIds((prev) => [...prev, topicId]);
        onRecordSkillPractice('reading');
      }
    } else {
      playWrongSfx();
    }
  };

  const handleGenerateAiDrill = async () => {
    if (aiDrillLoading) return;
    setAiDrillLoading(true);
    setAiDrillError(null);
    try {
      const res = await fetch('/api/grammar-practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicTitle: `${activeTopic.titleEn} (${activeTopic.titleVi})`,
          formulaEn: activeTopic.formulaEn,
          level: activeTopic.level,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.questions)) {
        setAiDrillError(data?.message || 'Chưa tạo được bộ bài tập mới.');
      } else {
        setAiDrillsMap((prev) => ({ ...prev, [activeTopic.id]: data.questions }));
        onNotifyInfo(`Đã tạo ${data.questions.length} câu luyện AI mới!`);
      }
    } catch {
      setAiDrillError('Mất kết nối mạng khi gọi AI tạo câu hỏi.');
    } finally {
      setAiDrillLoading(false);
    }
  };

  const handleCheckGrammarSentence = async () => {
    const clean = grammarSentence.trim();
    if (clean.length < 4) {
      setGrammarCheckError('Hãy viết ít nhất một câu tiếng Anh hoàn chỉnh nhé.');
      return;
    }
    setGrammarCheckLoading(true);
    setGrammarCheckError(null);
    setGrammarFeedback(null);
    try {
      const res = await fetch('/api/check-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence: clean,
          targetWord: `${activeTopic.titleEn} (${activeTopic.formulaEn})`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGrammarCheckError(data?.message || 'Chưa chấm được câu lúc này.');
      } else {
        setGrammarFeedback(data as WritingFeedbackResult);
        if (!solvedTopicIds.includes(activeTopic.id)) {
          setSolvedTopicIds((prev) => [...prev, activeTopic.id]);
        }
        onRecordSkillPractice('reading');
        onNotifyInfo('Đã chấm câu ngữ pháp (+10 XP)');
      }
    } catch {
      setGrammarCheckError('Mất kết nối mạng khi chấm bài viết.');
    } finally {
      setGrammarCheckLoading(false);
    }
  };

  return (
    <section
      aria-labelledby="knowledge-heading"
      className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-4rem)] px-4 py-5 md:px-8 md:py-7 space-y-6"
    >
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
            Kho kiến thức · A1–B2
          </p>
          <h1
            id="knowledge-heading"
            className="font-display-serif text-[28px] sm:text-[32px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-tight"
          >
            Kiến thức tiếng Anh
          </h1>
          <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Ngữ pháp cốt lõi, phòng thu phát âm 44 âm IPA, luyện viết IELTS và phân tích câu.
          </p>
        </div>

        <div className="text-[14px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
          <span>{GRAMMAR_TOPICS.length} chuyên đề</span>
          <span aria-hidden="true"> · </span>
          <span>44 âm IPA</span>
          {placementLevel && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                Mức {placementLevel}
              </span>
            </>
          )}
        </div>
      </header>

      {/* Clean Editorial Underline Sub-Navigation */}
      <div
        role="tablist"
        aria-label="Phân mục kho kiến thức"
        className="flex overflow-x-auto gap-1 border-b border-[var(--border-hairline)]"
      >
        {KNOWLEDGE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                playTapSfx();
                setMode(tab.id);
              }}
              className={`relative min-h-[44px] px-3.5 py-2 text-[14px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'text-[#0F172A] dark:text-white font-semibold'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white font-medium'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-[#2563EB] dark:text-[#60A5FA]' : ''}`}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#2563EB] dark:bg-[#60A5FA] rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: GRAMMAR & COLLOCATION ATLAS */}
      {mode === 'grammar' && (
        <div className="space-y-6">
          {/* Search + CEFR Level Filter Bar + Mastery Inline */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm chủ điểm ngữ pháp (vd: quá khứ, điều kiện)..."
                aria-label="Tìm chủ điểm ngữ pháp"
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[14px] text-[#0F172A] dark:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 flex-wrap">
                {LEVEL_FILTERS.map((lvl) => {
                  const active = levelFilter === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLevelFilter(lvl)}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-white dark:bg-[#111827] border border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      {lvl === 'all' ? 'Tất cả' : lvl}
                    </button>
                  );
                })}
              </div>

              <span className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                Thành thạo {solvedTopicIds.length}/{GRAMMAR_TOPICS.length} ({grammarMasteryPct}%)
              </span>
            </div>
          </div>

          {/* Mobile Horizontal Topic Picker */}
          {filteredTopics.length > 0 && (
            <div className="lg:hidden flex items-stretch gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              {filteredTopics.map((topic) => {
                const isActive = activeTopic.id === topic.id;
                const isSolved = solvedTopicIds.includes(topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      setSelectedGrammarId(topic.id);
                    }}
                    className={`min-w-[205px] max-w-[235px] shrink-0 p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                      isActive
                        ? 'bg-white dark:bg-[#111827] border-[#2563EB] dark:border-[#60A5FA]'
                        : 'bg-white/70 dark:bg-[#111827]/70 border-[var(--border-hairline)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className={isActive ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-[#64748B] dark:text-[#94A3B8]'}>
                        {topic.level} · {topic.categoryVi}
                      </span>
                      {isSolved && <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399] shrink-0" />}
                    </div>
                    <p className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] line-clamp-2 leading-snug">
                      {topic.titleVi}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* 2-Column Editorial Grammar Reader */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Desktop Left Syllabus Index (Single hairline container) */}
            <div className="hidden lg:block lg:col-span-4 studio-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
              {filteredTopics.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    Không tìm thấy chủ điểm phù hợp.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setLevelFilter('all');
                    }}
                    className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Đặt lại bộ lọc
                  </button>
                </div>
              ) : (
                filteredTopics.map((topic) => {
                  const isActive = activeTopic.id === topic.id;
                  const isSolved = solvedTopicIds.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        setSelectedGrammarId(topic.id);
                      }}
                      className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer space-y-0.5 ${
                        isActive
                          ? 'bg-[#F1F5F9]/75 dark:bg-[#1E293B]'
                          : 'hover:bg-[#F8FAFC]/60 dark:hover:bg-[#1E293B]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                        <span className={isActive ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-[#64748B] dark:text-[#94A3B8]'}>
                          {topic.level} · {topic.categoryVi}
                        </span>
                        {isSolved && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399] shrink-0" aria-label="Đã luyện tập" />
                        )}
                      </div>
                      <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                        {topic.titleVi}
                      </p>
                      <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        {topic.titleEn}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Focused Editorial Lesson Canvas (Hairline sections, zero nested boxes) */}
            <article className="lg:col-span-8 studio-card rounded-2xl p-6 sm:p-7 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-5">
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                    Trình độ {activeTopic.level} · {activeTopic.categoryVi}
                  </p>
                  <h2 className="font-display-serif text-[24px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                    {activeTopic.titleVi}
                  </h2>
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    {activeTopic.titleEn}
                  </p>
                </div>

                {/* US/UK Accent Switch */}
                <div
                  role="group"
                  aria-label="Chọn giọng đọc ví dụ"
                  className="inline-flex gap-1 p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] shrink-0"
                >
                  {(['US', 'UK'] as const).map((acc) => (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => setAccent(acc)}
                      aria-pressed={accent === acc}
                      className={`min-h-[30px] px-3 rounded-md text-[12px] font-semibold cursor-pointer transition-colors ${
                        accent === acc
                          ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-white shadow-xs'
                          : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {acc}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[16px] text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                {activeTopic.summaryVi}
              </p>

              {/* Formula Block */}
              <div className="rounded-xl studio-inset px-4 py-3.5 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                  Cấu trúc trọng tâm
                </span>
                <p className="font-mono text-[15px] sm:text-[16px] font-medium text-[#2563EB] dark:text-[#60A5FA] break-words">
                  {activeTopic.formulaEn}
                </p>
              </div>

              {/* Usage Rules */}
              <div className="space-y-2.5">
                <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Quy tắc cần nhớ
                </h3>
                <ul className="space-y-2 text-[15px] text-[#0F172A]/90 dark:text-[#F1F5F9]/90">
                  {activeTopic.usagePointsVi.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] text-[12px] font-semibold inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Real Examples (Hairline list) */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Ví dụ giao tiếp tự nhiên
                </h3>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {activeTopic.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="py-3 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-[16px] font-medium text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                          {ex.en}
                        </p>
                        <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                          {ex.vi}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePlayAudio(ex.en)}
                        aria-label={`Nghe câu ví dụ ${idx + 1}`}
                        className="w-9 h-9 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Common Mistake Contrast */}
              <div className="rounded-xl bg-[#D97706]/6 dark:bg-[#FBBF24]/8 border-l-2 border-[#D97706] dark:border-[#FBBF24] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#D97706] dark:text-[#FBBF24]">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Lỗi người Việt hay gặp</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5 text-[15px]">
                  <p className="text-[#E11D48] dark:text-[#FB7185] line-through">
                    {activeTopic.commonMistake.wrong}
                  </p>
                  <p className="font-semibold text-[#059669] dark:text-[#34D399]">
                    {activeTopic.commonMistake.right}
                  </p>
                </div>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  {activeTopic.commonMistake.noteVi}
                </p>
              </div>

              {/* Inline Mini-Quiz + AI Drill */}
              <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
                <div className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                  <span>Kiểm tra nhanh · {activeTopic.quiz.promptVi}</span>
                </div>

                <div className="grid sm:grid-cols-2 gap-2">
                  {activeTopic.quiz.options.map((opt, idx) => {
                    const selected = quizAnswers[activeTopic.id];
                    const answered = selected !== undefined;
                    const isRight = idx === activeTopic.quiz.correctIndex;
                    const isPicked = selected === idx;
                    let cls =
                      'border-[var(--border-hairline)] bg-[#F8FAFC]/60 dark:bg-[#1E293B]/60 text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]';
                    if (answered) {
                      if (isRight) {
                        cls =
                          'border-[#059669] bg-[#059669]/10 text-[#059669] dark:text-[#34D399] font-semibold';
                      } else if (isPicked) {
                        cls =
                          'border-[#E11D48] bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] font-semibold';
                      }
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          handleSelectQuizOption(activeTopic.id, idx, activeTopic.quiz.correctIndex)
                        }
                        className={`min-h-[42px] w-full px-3.5 py-2 rounded-xl border text-left text-[14px] cursor-pointer transition-colors ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {quizAnswers[activeTopic.id] !== undefined && (
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    {activeTopic.quiz.explanationVi}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    Muốn thêm bài tập? AI có thể sinh 3 câu hỏi mới cho mẫu này.
                  </span>
                  <button
                    type="button"
                    disabled={aiDrillLoading}
                    onClick={() => void handleGenerateAiDrill()}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] disabled:opacity-50 text-[#2563EB] dark:text-[#60A5FA] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {aiDrillLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{aiDrillsMap[activeTopic.id] ? 'Tạo bộ câu khác' : 'Tạo 3 câu luyện AI'}</span>
                  </button>
                </div>

                {aiDrillError && <p className="text-[14px] text-[#E11D48]">{aiDrillError}</p>}

                {aiDrillsMap[activeTopic.id] && (
                  <div className="divide-y divide-[var(--border-hairline)] pt-1">
                    {aiDrillsMap[activeTopic.id].map((q, qIdx) => {
                      const ansKey = `${activeTopic.id}::${qIdx}`;
                      const chosen = aiDrillAnswers[ansKey];
                      const answered = chosen !== undefined;
                      return (
                        <div key={ansKey} className="py-3.5 space-y-2.5">
                          <p className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                            Câu {qIdx + 1} · {q.promptVi}
                          </p>
                          <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {q.questionEn}
                          </p>
                          <div className="grid sm:grid-cols-2 gap-2">
                            {q.options.map((opt, optIdx) => {
                              const isRight = optIdx === q.correctIndex;
                              const isPicked = chosen === optIdx;
                              let cls =
                                'border-[var(--border-hairline)] bg-[#F8FAFC]/60 dark:bg-[#1E293B]/60 text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]';
                              if (answered) {
                                if (isRight) {
                                  cls =
                                    'border-[#059669] bg-[#059669]/10 text-[#059669] dark:text-[#34D399] font-semibold';
                                } else if (isPicked) {
                                  cls =
                                    'border-[#E11D48] bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] font-semibold';
                                }
                              }
                              return (
                                <button
                                  key={`${ansKey}-${optIdx}`}
                                  type="button"
                                  onClick={() => {
                                    setAiDrillAnswers((prev) => ({ ...prev, [ansKey]: optIdx }));
                                    if (optIdx === q.correctIndex) {
                                      playCorrectSfx();
                                      if (!solvedTopicIds.includes(activeTopic.id)) {
                                        setSolvedTopicIds((prev) => [...prev, activeTopic.id]);
                                      }
                                      onRecordSkillPractice('reading');
                                    } else {
                                      playWrongSfx();
                                    }
                                  }}
                                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-left text-[14px] cursor-pointer transition-colors ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {answered && (
                            <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                              {q.explanationVi}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Inline Grammar Sentence Production + AI Feedback */}
              <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  <PenLine className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                  <span>Đặt 1 câu áp dụng mẫu này để AI chấm &amp; nâng cấp</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor="grammar-write-input" className="sr-only">
                    Viết câu tiếng Anh áp dụng mẫu ngữ pháp
                  </label>
                  <input
                    id="grammar-write-input"
                    type="text"
                    value={grammarSentence}
                    onChange={(e) => setGrammarSentence(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleCheckGrammarSentence();
                      }
                    }}
                    placeholder={`Thử viết 1 câu dùng "${activeTopic.titleEn}"...`}
                    className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[15px] text-[#0F172A] dark:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
                  />
                  <button
                    type="button"
                    disabled={grammarCheckLoading || grammarSentence.trim().length < 4}
                    onClick={() => void handleCheckGrammarSentence()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-[14px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {grammarCheckLoading ? 'Đang chấm...' : 'Chấm câu AI'}
                  </button>
                </div>
                {grammarCheckError && (
                  <p className="text-[14px] text-[#E11D48]">{grammarCheckError}</p>
                )}
                {grammarFeedback && (
                  <div className="rounded-xl studio-inset p-4 space-y-1.5 text-[14px]">
                    <div className="flex items-center justify-between gap-2 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      <span>Điểm câu: {grammarFeedback.score}/10</span>
                      <button
                        type="button"
                        onClick={() => handlePlayAudio(grammarFeedback.nativeUpgradeEn)}
                        className="text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 cursor-pointer text-[13px]"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Nghe bản nâng cấp</span>
                      </button>
                    </div>
                    <p className="text-[#0F172A] dark:text-[#F1F5F9]">
                      Chuẩn ngữ pháp: <strong>{grammarFeedback.correctedEn}</strong>
                    </p>
                    <p className="text-[#059669] dark:text-[#34D399] font-semibold">
                      Nói tự nhiên (Band 7.5+): {grammarFeedback.nativeUpgradeEn}
                    </p>
                    {grammarFeedback.explanationVi && (
                      <p className="text-[#64748B] dark:text-[#94A3B8]">
                        {grammarFeedback.explanationVi}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </article>
          </div>

          {/* High-Frequency Collocations & Phrasal Verbs Deck */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display-serif text-[21px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Cụm từ &amp; Collocations hay gặp
              </h2>
              <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                Bấm Lưu để thêm ngay vào Sổ từ FSRS
              </span>
            </div>

            <div className="studio-card rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px bg-[var(--border-hairline)]">
              {filteredCollocations.map((item) => {
                const saved = isCardInDeck(cards, item.phrase, 'en');
                return (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-display-serif text-[19px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {item.phrase}
                            </span>
                            <span className="text-[13px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                              {item.ipa}
                            </span>
                          </div>
                          <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                            {item.level} · {item.partOfSpeech}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handlePlayAudio(item.phrase)}
                            aria-label={`Nghe cụm ${item.phrase}`}
                            className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={saved}
                            onClick={() => {
                              playCorrectSfx();
                              onSaveVocabToDeck({
                                lang: 'en',
                                word: item.phrase,
                                phonetic: item.ipa,
                                partOfSpeech: item.partOfSpeech,
                                meaningVi: item.meaningVi,
                                exampleEn: item.exampleEn,
                                exampleVi: item.exampleVi,
                                imageUrl: '',
                                confidence: 1,
                                originalWord: item.phrase,
                                originalMeaningVi: item.meaningVi,
                                wordbookId:
                                  wordbooks.find((w) => w.id === 'wb-office')?.id ??
                                  wordbooks[0]?.id ??
                                  'wb-office',
                                sourceType: 'lesson',
                                sourceTitle: 'Kho Kiến thức',
                              });
                            }}
                            className={`min-h-[32px] px-2.5 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1 ${
                              saved
                                ? 'bg-[#059669]/10 text-[#059669] dark:text-[#34D399] cursor-default'
                                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                            }`}
                          >
                            {saved ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Đã lưu</span>
                              </>
                            ) : (
                              <>
                                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Lưu</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {item.meaningVi}
                      </p>
                      <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                        &ldquo;{item.exampleEn}&rdquo; · {item.exampleVi}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ELSA AUDIO STUDIO + 44-SOUND IPA LAB + MINIMAL PAIRS */}
      {mode === 'ipa' && (
        <IpaLabPanel
          cards={cards}
          defaultSpeechSpeed={defaultSpeechSpeed}
          onRecordWritingPractice={() => onRecordSkillPractice('reading')}
          onRecordSpeakingPractice={() => onRecordSkillPractice('speaking')}
          onNoVoice={onNoVoice}
          onNotifyInfo={onNotifyInfo}
        />
      )}

      {/* TAB 3: AI PARAGRAPH, OFFICE EMAIL & IELTS WRITING STUDIO */}
      {mode === 'writing' && (
        <WritingStudioPanel
          cards={cards}
          wordbooks={wordbooks}
          defaultSpeechSpeed={defaultSpeechSpeed}
          onSaveVocabToDeck={onSaveVocabToDeck}
          onRecordWritingPractice={() => onRecordSkillPractice('reading')}
          onNoVoice={onNoVoice}
          onNotifyInfo={onNotifyInfo}
        />
      )}

      {/* TAB 4: TOPIC COURSES + PLACEMENT TEST + DICTATION + AI READING + SPEAKING */}
      {mode === 'lessons' && (
        <LessonsPanel
          cards={cards}
          placementLevel={placementLevel}
          completedLessonIds={completedLessonIds}
          defaultSpeechSpeed={defaultSpeechSpeed}
          showIpaTab={false}
          initialTool={initialLessonTool}
          onClearInitialTool={onClearInitialLessonTool}
          onSaveVocabToDeck={onSaveVocabToDeck}
          onCompletePlacement={onCompletePlacement}
          onCompleteTopicLesson={onCompleteTopicLesson}
          onRecordSkillPractice={onRecordSkillPractice}
          onNoVoice={onNoVoice}
          onNotifyInfo={onNotifyInfo}
        />
      )}

      {/* TAB 5: AI SENTENCE GRAMMAR & IDIOM BREAKDOWN */}
      {mode === 'analyzer' && (
        <LookupAssistantPanel
          cards={cards}
          wordbooks={wordbooks}
          defaultSpeechSpeed={defaultSpeechSpeed}
          onSaveVocabToDeck={onSaveVocabToDeck}
          onNoVoice={onNoVoice}
        />
      )}
    </section>
  );
}
