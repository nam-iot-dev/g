import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CURATED_MOCK_EXAMS, MOCK_EXAM_TRACKS } from '../data/mockExamData';
import type {
  ExamResultRecord,
  MistakeRecord,
  MockExamQuestion,
  MockExamSkill,
  MockExamTrack,
  SpeechSpeed,
} from '../types/card';
import { formatCountdown, gradeMockExamSession } from '../utils/examLogic';
import { playCelebrateSfx, playCorrectSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord } from '../utils/speech';

interface MockExamArenaPanelProps {
  examResults: ExamResultRecord[];
  mistakes: MistakeRecord[];
  defaultSpeechSpeed: SpeechSpeed;
  onCompleteExam: (
    result: ExamResultRecord,
    wrongItems: Array<{ question: MockExamQuestion; pickedIndex: number }>,
  ) => void;
  onResolveMistake: (mistakeId: string) => void;
  onRecordMistakeMiss: (question: MockExamQuestion, pickedIndex: number) => void;
  onDeleteMistake: (mistakeId: string) => void;
  onNoVoice: () => void;
  onNotifyInfo: (msg: string) => void;
}

type ArenaPhase = 'lobby' | 'exam' | 'result' | 'redrill';
type MistakeFilter = 'unresolved' | 'resolved' | 'all';

const SKILL_META: Record<MockExamSkill, { label: string; icon: typeof Headphones }> = {
  listening: { label: 'Nghe hiểu', icon: Headphones },
  grammar: { label: 'Ngữ pháp & Từ vựng', icon: Sparkles },
  reading: { label: 'Đọc hiểu', icon: BookOpen },
};

const TRACK_LABELS: Record<MockExamTrack, string> = {
  'office-toeic': 'Công sở & TOEIC',
  'ielts-academic': 'IELTS Academic',
  'mixed-cefr': 'Tổng hợp B1–B2',
};

export function MockExamArenaPanel({
  examResults,
  mistakes,
  defaultSpeechSpeed,
  onCompleteExam,
  onResolveMistake,
  onRecordMistakeMiss,
  onDeleteMistake,
  onNoVoice,
  onNotifyInfo,
}: MockExamArenaPanelProps) {
  const [phase, setPhase] = useState<ArenaPhase>('lobby');
  const [selectedTrack, setSelectedTrack] = useState<MockExamTrack>('mixed-cefr');
  const [generatingAiExam, setGeneratingAiExam] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);

  // Active exam state
  const [activeQuestions, setActiveQuestions] = useState<MockExamQuestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(360);
  const [totalDurationSec, setTotalDurationSec] = useState(360);
  const [lastResult, setLastResult] = useState<ExamResultRecord | null>(null);

  // Mistake notebook state
  const [mistakeFilter, setMistakeFilter] = useState<MistakeFilter>('unresolved');
  const [redrillQueue, setRedrillQueue] = useState<MistakeRecord[]>([]);
  const [redrillIdx, setRedrillIdx] = useState(0);
  const [redrillPicked, setRedrillPicked] = useState<number | null>(null);
  const [redrillResolvedCount, setRedrillResolvedCount] = useState(0);

  const unresolvedMistakes = useMemo(
    () => mistakes.filter((m) => !m.resolved),
    [mistakes],
  );

  const filteredMistakes = useMemo(() => {
    if (mistakeFilter === 'unresolved') return unresolvedMistakes;
    if (mistakeFilter === 'resolved') return mistakes.filter((m) => m.resolved);
    return mistakes;
  }, [mistakeFilter, mistakes, unresolvedMistakes]);

  const activeTrackMeta =
    MOCK_EXAM_TRACKS.find((t) => t.id === selectedTrack) ?? MOCK_EXAM_TRACKS[0];

  const handlePlayAudio = (text: string, slow = false) => {
    const rate = slow ? 0.72 : defaultSpeechSpeed === 'slow' ? 0.8 : 0.96;
    speakEnglishWord(text, rate, { onError: onNoVoice });
  };

  const finishTimedExam = useCallback(() => {
    if (activeQuestions.length === 0) return;
    const elapsedSec = Math.max(5, totalDurationSec - secondsLeft);
    const { result, wrongItems } = gradeMockExamSession({
      track: selectedTrack,
      trackTitleVi: activeTrackMeta.titleVi,
      questions: activeQuestions,
      answers,
      durationSec: elapsedSec,
    });
    setLastResult(result);
    setPhase('result');
    if (result.scorePercent >= 65) {
      playCelebrateSfx();
    } else {
      playTapSfx();
    }
    onCompleteExam(result, wrongItems);
  }, [
    activeQuestions,
    activeTrackMeta.titleVi,
    answers,
    onCompleteExam,
    secondsLeft,
    selectedTrack,
    totalDurationSec,
  ]);

  useEffect(() => {
    if (phase !== 'exam') return;
    if (secondsLeft <= 0) {
      finishTimedExam();
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [finishTimedExam, phase, secondsLeft]);

  const startExamWithQuestions = (questions: MockExamQuestion[], durationSec: number) => {
    playTapSfx();
    setActiveQuestions(questions);
    setActiveIndex(0);
    setAnswers({});
    setSecondsLeft(durationSec);
    setTotalDurationSec(durationSec);
    setLastResult(null);
    setExamError(null);
    setPhase('exam');
  };

  const handleGenerateAiExam = async () => {
    if (generatingAiExam) return;
    setGeneratingAiExam(true);
    setExamError(null);
    try {
      const res = await fetch('/api/generate-mock-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track: selectedTrack, count: 6 }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        setExamError(data?.message || 'Chưa tạo được đề AI mới lúc này.');
        return;
      }
      onNotifyInfo(`Đã tạo đề thi AI mới (${data.questions.length} câu)!`);
      startExamWithQuestions(
        data.questions as MockExamQuestion[],
        activeTrackMeta.defaultDurationSec,
      );
    } catch {
      setExamError('Mất kết nối mạng khi tạo đề thi AI. Bạn có thể thi ngay bộ đề chuẩn có sẵn.');
    } finally {
      setGeneratingAiExam(false);
    }
  };

  const handleStartRedrill = () => {
    if (unresolvedMistakes.length === 0) return;
    playTapSfx();
    setRedrillQueue(unresolvedMistakes);
    setRedrillIdx(0);
    setRedrillPicked(null);
    setRedrillResolvedCount(0);
    setPhase('redrill');
  };

  const activeQuestion = activeQuestions[activeIndex] ?? null;
  const answeredCount = activeQuestions.filter((q) => answers[q.id] !== undefined).length;
  const activeRedrillItem = redrillQueue[redrillIdx] ?? null;

  return (
    <div className="space-y-6">
      {/* LOBBY + MISTAKE NOTEBOOK */}
      {phase === 'lobby' && (
        <>
          {/* Track Selection & Launch Card */}
          <div className="studio-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#2563EB] dark:text-[#60A5FA]">
                  Phòng thi thử bấm giờ · Đồng bộ Cloud
                </p>
                <h2 className="font-display-serif text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Thi thử Công sở, TOEIC &amp; IELTS
                </h2>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  Mỗi bài thi kết hợp Nghe hiểu, Ngữ pháp và Đọc hiểu có đồng hồ đếm ngược. Mọi câu làm sai sẽ tự động vào Sổ tay lỗi sai để bạn luyện lại.
                </p>
              </div>
              {unresolvedMistakes.length > 0 && (
                <button
                  type="button"
                  onClick={handleStartRedrill}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D97706]/10 border border-[#D97706]/30 hover:bg-[#D97706]/16 text-[#D97706] dark:text-[#FBBF24] text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    Luyện lại {unresolvedMistakes.length} lỗi sai
                  </span>
                </button>
              )}
            </div>

            {/* Unified Track Picker Strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 rounded-xl border border-[var(--border-hairline)] overflow-hidden divide-y md:divide-y-0 md:divide-x divide-[var(--border-hairline)]">
              {MOCK_EXAM_TRACKS.map((track) => {
                const active = selectedTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      playTapSfx();
                      setSelectedTrack(track.id);
                      setExamError(null);
                    }}
                    className={`p-4 text-left space-y-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#2563EB]/6 dark:bg-[#3B82F6]/12'
                        : 'bg-[#F8FAFC] dark:bg-[#0F172A] hover:bg-[#F1F5F9]/70 dark:hover:bg-[#1E293B]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                      <span>6 câu · {Math.round(track.defaultDurationSec / 60)} phút</span>
                      {active && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    </div>
                    <p className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {track.titleVi}
                    </p>
                    <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                      {track.subtitleVi}
                    </p>
                  </button>
                );
              })}
            </div>

            {examError && (
              <p role="alert" className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">
                {examError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  startExamWithQuestions(
                    CURATED_MOCK_EXAMS[selectedTrack],
                    activeTrackMeta.defaultDurationSec,
                  )
                }
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Thi ngay đề chuẩn ({activeTrackMeta.titleVi})</span>
              </button>

              <button
                type="button"
                disabled={generatingAiExam}
                onClick={() => void handleGenerateAiExam()}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] hover:border-[#2563EB] disabled:opacity-50 text-[#2563EB] dark:text-[#60A5FA] text-[15px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                {generatingAiExam ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{generatingAiExam ? 'Đang tạo đề thi AI...' : 'Tạo đề thi AI mới'}</span>
              </button>
            </div>
          </div>

          {/* Two-Column Lower Section: Mistake Notebook + Exam History */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Smart Mistake Notebook */}
            <div className="lg:col-span-7 studio-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Sổ tay lỗi sai thông minh ({mistakes.length})
                  </h3>
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    Lưu tự động khi làm sai và chỉ rời hàng chờ khi bạn trả lời đúng lại.
                  </p>
                </div>

                <div className="flex items-center gap-1 border-b border-[var(--border-hairline)]">
                  {(
                    [
                      { id: 'unresolved', label: `Cần ôn (${unresolvedMistakes.length})` },
                      {
                        id: 'resolved',
                        label: `Đã thuộc (${mistakes.length - unresolvedMistakes.length})`,
                      },
                      { id: 'all', label: 'Tất cả' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMistakeFilter(f.id)}
                      className={`min-h-[34px] px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap cursor-pointer border-b-2 transition-colors ${
                        mistakeFilter === f.id
                          ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMistakes.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-[#059669] dark:text-[#34D399] mx-auto" aria-hidden="true" />
                  <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    {mistakes.length === 0
                      ? 'Chưa có lỗi sai nào được ghi nhận'
                      : 'Không có lỗi sai nào trong bộ lọc này'}
                  </p>
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    Hoàn thành một bài thi thử ở trên để hệ thống phân tích điểm yếu cho bạn.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)] max-h-[480px] overflow-y-auto">
                  {filteredMistakes.map((m) => (
                    <div key={m.id} className="p-5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-semibold">
                        <span className="text-[#64748B] dark:text-[#94A3B8]">
                          {TRACK_LABELS[m.track]} · {SKILL_META[m.skill].label} ·{' '}
                          <span className="text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                            Sai {m.wrongCount} lần
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          {!m.resolved ? (
                            <button
                              type="button"
                              onClick={() => {
                                playCorrectSfx();
                                onResolveMistake(m.id);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#059669]/10 text-[#059669] dark:text-[#34D399] hover:bg-[#059669]/18 cursor-pointer whitespace-nowrap"
                            >
                              Đánh dấu đã thuộc
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#34D399]">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Đã thuộc</span>
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteMistake(m.id)}
                            aria-label="Xóa lỗi sai khỏi sổ"
                            className="w-7 h-7 rounded-lg text-[#64748B] hover:text-[#E11D48] dark:hover:text-[#FB7185] hover:bg-[#E11D48]/8 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <p className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {m.questionEn}
                      </p>

                      {m.skill === 'listening' && m.passageOrScriptEn && (
                        <div>
                          <button
                            type="button"
                            onClick={() => handlePlayAudio(m.passageOrScriptEn)}
                            className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Nghe lại đoạn thoại</span>
                          </button>
                        </div>
                      )}

                      <div className="grid sm:grid-cols-2 gap-1.5 text-[13px]">
                        <p className="text-[#E11D48] dark:text-[#FB7185]">
                          Đã chọn nhầm: {m.options[m.lastWrongIndex] ?? '—'}
                        </p>
                        <p className="font-semibold text-[#059669] dark:text-[#34D399]">
                          Đáp án đúng: {m.options[m.correctIndex] ?? '—'}
                        </p>
                      </div>

                      {m.explanationVi && (
                        <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                          {m.explanationVi}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Exam Attempts History */}
            <div className="lg:col-span-5 studio-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <h3 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Lịch sử thi thử ({examResults.length})
                </h3>
                <Trophy className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
              </div>

              {examResults.length === 0 ? (
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] p-7 text-center">
                  Bạn chưa hoàn thành bài thi thử nào. Bấm <strong>Thi ngay</strong> để đo trình độ TOEIC/IELTS hiện tại nhé!
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)] max-h-[480px] overflow-y-auto">
                  {examResults.slice(0, 12).map((res) => (
                    <div
                      key={res.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                          {res.trackTitleVi}
                        </p>
                        <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          {res.correctCount}/{res.totalQuestions} câu đúng ·{' '}
                          {formatCountdown(res.durationSec)} ·{' '}
                          {new Date(res.completedAt).toLocaleDateString('vi-VN')}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`font-display-serif text-[20px] font-bold tabular-nums leading-none ${
                            res.scorePercent >= 75
                              ? 'text-[#059669] dark:text-[#34D399]'
                              : res.scorePercent >= 50
                                ? 'text-[#2563EB] dark:text-[#60A5FA]'
                                : 'text-[#D97706] dark:text-[#FBBF24]'
                          }`}
                        >
                          {res.scorePercent}%
                        </p>
                        <p className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                          {res.estimatedBandOrLevel}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ACTIVE TIMED EXAM MODE */}
      {phase === 'exam' && activeQuestion && (
        <div className="max-w-3xl mx-auto studio-card rounded-2xl p-5 sm:p-7 space-y-5">
          {/* Exam Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div className="space-y-0.5">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#2563EB] dark:text-[#60A5FA]">
                {activeTrackMeta.titleVi}
              </p>
              <p className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                Câu {activeIndex + 1}/{activeQuestions.length} · Đã chọn {answeredCount}/
                {activeQuestions.length}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <div
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border font-mono text-[15px] font-bold inline-flex items-center gap-2 tabular-nums ${
                  secondsLeft <= 60
                    ? 'border-[#E11D48]/40 bg-[#E11D48]/8 text-[#E11D48] dark:text-[#FB7185]'
                    : 'border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9]'
                }`}
              >
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>

              <button
                type="button"
                onClick={() => setPhase('lobby')}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer whitespace-nowrap"
              >
                Thoát
              </button>
            </div>
          </div>

          {/* Question Navigator Dots */}
          <div className="flex flex-wrap gap-1.5">
            {activeQuestions.map((q, idx) => {
              const isCurrent = idx === activeIndex;
              const isAnswered = answers[q.id] !== undefined;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-9 h-9 rounded-lg text-[13px] font-bold tabular-nums cursor-pointer transition-colors ${
                    isCurrent
                      ? 'bg-[#2563EB] text-white'
                      : isAnswered
                        ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] border border-[#059669]/30'
                        : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Question Skill Body */}
          {(() => {
            const SkillIcon = SKILL_META[activeQuestion.skill].icon;
            return (
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  <SkillIcon className="w-4 h-4" aria-hidden="true" />
                  <span>{SKILL_META[activeQuestion.skill].label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">
                    {activeQuestion.promptVi}
                  </span>
                </div>

                {activeQuestion.skill === 'listening' && activeQuestion.passageOrScriptEn && (
                  <div className="rounded-xl border border-[#2563EB]/25 bg-[#2563EB]/6 dark:bg-[#3B82F6]/10 p-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[14px] text-[#0F172A] dark:text-[#F1F5F9]">
                      Nghe kỹ đoạn hội thoại/thông báo (có thể nghe lại nhiều lần trước khi nộp):
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePlayAudio(activeQuestion.passageOrScriptEn, false)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                        <span>Phát audio</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePlayAudio(activeQuestion.passageOrScriptEn, true)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Nghe chậm
                      </button>
                    </div>
                  </div>
                )}

                {activeQuestion.skill === 'reading' && activeQuestion.passageOrScriptEn && (
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] p-4 text-[15px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeQuestion.passageOrScriptEn}
                  </div>
                )}

                <h3 className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                  {activeQuestion.questionEn}
                </h3>

                <div className="space-y-2.5">
                  {activeQuestion.options.map((opt, optIdx) => {
                    const selected = answers[activeQuestion.id] === optIdx;
                    const letter = String.fromCharCode(65 + optIdx);
                    return (
                      <button
                        key={`${activeQuestion.id}-${optIdx}`}
                        type="button"
                        onClick={() => {
                          playTapSfx();
                          setAnswers((prev) => ({ ...prev, [activeQuestion.id]: optIdx }));
                        }}
                        className={`min-h-[50px] w-full px-4 py-2.5 rounded-xl border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/8 dark:bg-[#3B82F6]/14 text-[#0F172A] dark:text-[#F1F5F9] font-semibold'
                            : 'border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]/50'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg text-[13px] font-bold flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="text-[15px]">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Navigation & Submit Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] disabled:opacity-40 text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Câu trước</span>
            </button>

            <div className="flex items-center gap-2.5">
              {activeIndex < activeQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setActiveIndex((i) => Math.min(activeQuestions.length - 1, i + 1))}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F172A] dark:bg-[#F1F5F9] hover:opacity-90 text-white dark:text-[#0F172A] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Câu tiếp</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : null}

              <button
                type="button"
                onClick={finishTimedExam}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-[14px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
              >
                Nộp bài ({answeredCount}/{activeQuestions.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXAM RESULT & AUTO-LOGGED MISTAKES REVIEW */}
      {phase === 'result' && lastResult && (
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="studio-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#2563EB] dark:text-[#60A5FA]">
                  {lastResult.trackTitleVi}
                </p>
                <h2 className="font-display-serif text-[26px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  Kết quả: {lastResult.correctCount}/{lastResult.totalQuestions} câu đúng (
                  {lastResult.scorePercent}%)
                </h2>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  Ước tính trình độ: <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{lastResult.estimatedBandOrLevel}</strong> · Thời gian
                  làm bài: {formatCountdown(lastResult.durationSec)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {unresolvedMistakes.length > 0 && (
                  <button
                    type="button"
                    onClick={handleStartRedrill}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#92400E] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Luyện lại {unresolvedMistakes.length} lỗi sai</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPhase('lobby')}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-[14px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Về phòng thi
                </button>
              </div>
            </div>
          </div>

          <div className="studio-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
            {activeQuestions.map((q, idx) => {
              const picked = answers[q.id];
              const isRight = picked === q.correctIndex;
              return (
                <div key={q.id} className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                    <span className={isRight ? 'text-[#059669] dark:text-[#34D399]' : 'text-[#E11D48] dark:text-[#FB7185]'}>
                      {isRight ? (
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Câu {idx + 1} · Chính xác
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          Câu {idx + 1} · Đã lưu vào Sổ tay lỗi sai
                        </span>
                      )}
                    </span>
                    <span className="text-[#64748B] dark:text-[#94A3B8]">
                      {SKILL_META[q.skill].label}
                    </span>
                  </div>

                  {q.passageOrScriptEn && (
                    <div className="flex items-start justify-between gap-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] p-3.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                      <p>{q.passageOrScriptEn}</p>
                      {q.skill === 'listening' && (
                        <button
                          type="button"
                          onClick={() => handlePlayAudio(q.passageOrScriptEn)}
                          aria-label="Nghe lại audio câu này"
                          className="w-8 h-8 rounded-lg text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}

                  <p className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {q.questionEn}
                  </p>

                  <div className="grid sm:grid-cols-2 gap-2 text-[14px]">
                    <p
                      className={
                        isRight
                          ? 'text-[#059669] dark:text-[#34D399] font-semibold'
                          : 'text-[#E11D48] dark:text-[#FB7185]'
                      }
                    >
                      Bạn chọn: {picked !== undefined ? q.options[picked] : '(Chưa trả lời)'}
                    </p>
                    <p className="text-[#059669] dark:text-[#34D399] font-semibold">
                      Đáp án đúng: {q.options[q.correctIndex]}
                    </p>
                  </div>

                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    {q.explanationVi}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TARGETED MISTAKE RE-DRILL MODE */}
      {phase === 'redrill' && activeRedrillItem && (
        <div className="max-w-2xl mx-auto studio-card rounded-2xl p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#D97706] dark:text-[#FBBF24]">
                Ôn tập Sổ tay lỗi sai · Sai {activeRedrillItem.wrongCount} lần
              </p>
              <p className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                Câu {redrillIdx + 1}/{redrillQueue.length} · Đã khắc phục {redrillResolvedCount} lỗi
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPhase('lobby')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] text-[13px] font-semibold cursor-pointer"
            >
              Đóng
            </button>
          </div>

          {activeRedrillItem.skill === 'listening' && activeRedrillItem.passageOrScriptEn && (
            <button
              type="button"
              onClick={() => handlePlayAudio(activeRedrillItem.passageOrScriptEn)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>Nghe đoạn thoại</span>
            </button>
          )}

          {activeRedrillItem.skill === 'reading' && activeRedrillItem.passageOrScriptEn && (
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] p-4 text-[14px] text-[#0F172A] dark:text-[#F1F5F9]">
              {activeRedrillItem.passageOrScriptEn}
            </div>
          )}

          <h3 className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {activeRedrillItem.questionEn}
          </h3>

          <div className="space-y-2">
            {activeRedrillItem.options.map((opt, idx) => {
              const answered = redrillPicked !== null;
              const isRight = idx === activeRedrillItem.correctIndex;
              const isPicked = idx === redrillPicked;
              let cls =
                'border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB]/50';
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
                  key={`${activeRedrillItem.id}-${idx}`}
                  type="button"
                  disabled={answered}
                  onClick={() => {
                    setRedrillPicked(idx);
                    if (idx === activeRedrillItem.correctIndex) {
                      playCorrectSfx();
                      setRedrillResolvedCount((c) => c + 1);
                      onResolveMistake(activeRedrillItem.id);
                    } else {
                      playWrongSfx();
                      onRecordMistakeMiss(
                        {
                          id: activeRedrillItem.id,
                          track: activeRedrillItem.track,
                          skill: activeRedrillItem.skill,
                          promptVi: activeRedrillItem.promptVi,
                          passageOrScriptEn: activeRedrillItem.passageOrScriptEn,
                          questionEn: activeRedrillItem.questionEn,
                          options: [
                            activeRedrillItem.options[0] || '',
                            activeRedrillItem.options[1] || '',
                            activeRedrillItem.options[2] || '',
                            activeRedrillItem.options[3] || '',
                          ],
                          correctIndex: activeRedrillItem.correctIndex,
                          explanationVi: activeRedrillItem.explanationVi,
                        },
                        idx,
                      );
                    }
                  }}
                  className={`min-h-[48px] w-full px-4 py-2 rounded-xl border text-left text-[15px] cursor-pointer transition-colors ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {redrillPicked !== null && (
            <div className="space-y-3 pt-3 border-t border-[var(--border-hairline)]">
              <p
                className={`text-[14px] font-bold ${
                  redrillPicked === activeRedrillItem.correctIndex
                    ? 'text-[#059669] dark:text-[#34D399]'
                    : 'text-[#E11D48] dark:text-[#FB7185]'
                }`}
              >
                {redrillPicked === activeRedrillItem.correctIndex
                  ? 'Tuyệt vời! Bạn đã khắc phục được lỗi sai này (+5 XP).'
                  : 'Vẫn nhầm câu này — hệ thống giữ lại trong Sổ tay để bạn ôn lại nhé.'}
              </p>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                {activeRedrillItem.explanationVi}
              </p>

              <div className="flex justify-end">
                {redrillIdx < redrillQueue.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setRedrillIdx((i) => i + 1);
                      setRedrillPicked(null);
                    }}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer transition-colors"
                  >
                    Lỗi sai tiếp theo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playCelebrateSfx();
                      onNotifyInfo(
                        `Hoàn thành ôn lỗi sai (${redrillResolvedCount}/${redrillQueue.length} lỗi đã khắc phục)`,
                      );
                      setPhase('lobby');
                    }}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-[14px] font-semibold cursor-pointer transition-colors"
                  >
                    Hoàn thành phiên ôn lỗi
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
