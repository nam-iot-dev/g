import {
  BookMarked,
  Briefcase,
  Check,
  CheckCircle2,
  FileBarChart2,
  GraduationCap,
  Loader2,
  MessageSquareText,
  PenTool,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  EssayGradeResult,
  IdentifiedCandidate,
  SpeechSpeed,
  VocabCard,
  Wordbook,
  WritingGenre,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { playCorrectSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord } from '../utils/speech';

interface WritingStudioPanelProps {
  cards: VocabCard[];
  wordbooks: Wordbook[];
  defaultSpeechSpeed: SpeechSpeed;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onRecordWritingPractice: () => void;
  onNoVoice: () => void;
  onNotifyInfo: (msg: string) => void;
}

interface WritingPromptPreset {
  id: string;
  genre: WritingGenre;
  titleVi: string;
  promptEn: string;
  targetWordsMin: number;
  targetWordsMax: number;
  keyHintsVi: string[];
}

const GENRE_OPTIONS: {
  id: WritingGenre;
  label: string;
  icon: typeof Briefcase;
}[] = [
  { id: 'office-email', label: 'Email công sở', icon: Briefcase },
  { id: 'ielts-task2', label: 'IELTS Task 2', icon: GraduationCap },
  { id: 'ielts-task1', label: 'IELTS Task 1', icon: FileBarChart2 },
  { id: 'interview', label: 'Phỏng vấn / Thuyết trình', icon: MessageSquareText },
];

const CURATED_PROMPTS: WritingPromptPreset[] = [
  {
    id: 'wp-email-1',
    genre: 'office-email',
    titleVi: 'Xin dời hạn nộp báo cáo & đề xuất giải pháp',
    promptEn:
      'Write a polite email to your manager explaining why the Q3 marketing report will be delayed by two days and proposing an interim summary.',
    targetWordsMin: 70,
    targetWordsMax: 140,
    keyHintsVi: [
      'Mở đầu trực diện: "I am writing to provide a quick update on..."',
      'Nêu lý do khách quan + cam kết mốc giờ cụ thể thay vì xin lỗi chung chung.',
      'Đưa giải pháp tạm thời: "In the meantime, I can share the key metrics..."',
    ],
  },
  {
    id: 'wp-email-2',
    genre: 'office-email',
    titleVi: 'Phản hồi khách hàng về lỗi dịch vụ & giữ thiện chí',
    promptEn:
      'Write a professional follow-up email to an international client apologizing for a delayed shipment and outlining concrete steps to prevent recurrence.',
    targetWordsMin: 80,
    targetWordsMax: 150,
    keyHintsVi: [
      'Dùng cấu trúc lịch sự: "Please accept our sincere apologies for the inconvenience caused."',
      'Dùng thì quá khứ đơn cho sự cố đã xử lý và tương lai cho cam kết mới.',
    ],
  },
  {
    id: 'wp-task2-1',
    genre: 'ielts-task2',
    titleVi: 'Làm việc từ xa (Remote Work): Lợi ích & Thách thức',
    promptEn:
      'Many companies now allow employees to work remotely several days a week. Discuss the advantages and disadvantages of this trend and give your opinion.',
    targetWordsMin: 140,
    targetWordsMax: 250,
    keyHintsVi: [
      'Cấu trúc 3-4 đoạn rõ ràng: Mở bài paraphrase · Thân bài 1 (Lợi ích) · Thân bài 2 (Hạn chế) · Kết luận.',
      'Dùng từ nối Band 7+: "Admittedly", "Nevertheless", "From a productivity standpoint".',
    ],
  },
  {
    id: 'wp-task2-2',
    genre: 'ielts-task2',
    titleVi: 'Công nghệ AI trong giáo dục đại học',
    promptEn:
      'Artificial intelligence tools are increasingly used by university students. Do the benefits of AI in learning outweigh the potential drawbacks?',
    targetWordsMin: 140,
    targetWordsMax: 250,
    keyHintsVi: [
      'Trả lời trực diện câu hỏi "outweigh" ngay ở câu cuối Mở bài.',
      'Tránh lặp từ "important/good"; dùng "indispensable", "facilitate", "over-reliance".',
    ],
  },
  {
    id: 'wp-task1-1',
    genre: 'ielts-task1',
    titleVi: 'Xu hướng học trực tuyến giai đoạn 2018–2024',
    promptEn:
      'Summarize the trend where online English course enrollment in Vietnam rose steadily from 18% in 2018 to 54% in 2024, while in-person classes declined from 82% to 46%.',
    targetWordsMin: 100,
    targetWordsMax: 170,
    keyHintsVi: [
      'Bắt buộc có câu Overview nêu bức tranh tổng thể (tăng đối nghịch giảm), không nhồi số liệu vào Overview.',
      'Kết hợp động từ xu hướng: "witnessed a threefold surge", "experienced a gradual decline".',
    ],
  },
  {
    id: 'wp-interview-1',
    genre: 'interview',
    titleVi: 'Giới thiệu thành tích & Cách xử lý áp lực deadline',
    promptEn:
      'Tell the interviewer about a challenging project you delivered under a tight deadline. Highlight your role, the obstacle, and the measurable outcome.',
    targetWordsMin: 80,
    targetWordsMax: 150,
    keyHintsVi: [
      'Áp dụng công thức STAR: Situation · Task · Action · Result.',
      'Dùng động từ mạnh: "spearheaded", "streamlined", "prioritized", "delivered ahead of schedule".',
    ],
  },
];

export function WritingStudioPanel({
  cards,
  wordbooks,
  defaultSpeechSpeed,
  onSaveVocabToDeck,
  onRecordWritingPractice,
  onNoVoice,
  onNotifyInfo,
}: WritingStudioPanelProps) {
  const [genre, setGenre] = useState<WritingGenre>('office-email');
  const [customPrompts, setCustomPrompts] = useState<Partial<Record<WritingGenre, WritingPromptPreset>>>({});
  const [selectedPromptId, setSelectedPromptId] = useState<string>('wp-email-1');
  const [draftText, setDraftText] = useState<string>('');
  const [generatingPrompt, setGeneratingPrompt] = useState(false);
  const [grading, setGrading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<EssayGradeResult | null>(null);

  const genrePrompts = useMemo(() => {
    const base = CURATED_PROMPTS.filter((p) => p.genre === genre);
    const custom = customPrompts[genre];
    return custom ? [custom, ...base] : base;
  }, [customPrompts, genre]);

  const activePrompt =
    genrePrompts.find((p) => p.id === selectedPromptId) ?? genrePrompts[0] ?? CURATED_PROMPTS[0];

  const wordCount = useMemo(() => {
    const clean = draftText.trim();
    return clean ? clean.split(/\s+/).length : 0;
  }, [draftText]);

  const targetWordPct = Math.min(
    100,
    Math.round((wordCount / Math.max(1, activePrompt.targetWordsMin)) * 100),
  );

  const handleSelectGenre = (nextGenre: WritingGenre) => {
    playTapSfx();
    setGenre(nextGenre);
    const first =
      customPrompts[nextGenre] ?? CURATED_PROMPTS.find((p) => p.genre === nextGenre);
    if (first) setSelectedPromptId(first.id);
    setErrorMsg(null);
  };

  const handleGeneratePrompt = async () => {
    if (generatingPrompt) return;
    setGeneratingPrompt(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate-writing-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ genre }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.message || 'Chưa tạo được đề mới lúc này.');
        return;
      }
      const nextPrompt: WritingPromptPreset = {
        id: `ai-wp-${Date.now()}`,
        genre,
        titleVi: String(data.titleVi || 'Đề AI mới'),
        promptEn: String(data.promptEn || ''),
        targetWordsMin: Number(data.targetWordsMin) || 80,
        targetWordsMax: Number(data.targetWordsMax) || 180,
        keyHintsVi: Array.isArray(data.keyHintsVi) ? data.keyHintsVi : [],
      };
      setCustomPrompts((prev) => ({ ...prev, [genre]: nextPrompt }));
      setSelectedPromptId(nextPrompt.id);
      setResult(null);
      onNotifyInfo('Đã tạo đề luyện viết AI mới!');
    } catch {
      setErrorMsg('Mất kết nối mạng khi tạo đề mới.');
    } finally {
      setGeneratingPrompt(false);
    }
  };

  const handleGradeEssay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (grading) return;
    if (wordCount < 6) {
      setErrorMsg('Vui lòng viết ít nhất 6 từ (1–2 câu hoàn chỉnh) để AI chấm chi tiết nhé.');
      return;
    }
    setGrading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/grade-essay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: draftText.trim(),
          genre,
          promptEn: activePrompt.promptEn,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        playWrongSfx();
        setErrorMsg(data?.message || 'Chưa chấm được bài viết lúc này.');
        return;
      }
      const graded = data as EssayGradeResult;
      setResult(graded);
      playCorrectSfx();
      onRecordWritingPractice();
      onNotifyInfo(`Đã chấm bài · Band ${graded.bandScore.toFixed(1)} (+10 XP)`);
    } catch {
      setErrorMsg('Không kết nối được tới máy chủ chấm bài.');
    } finally {
      setGrading(false);
    }
  };

  const handlePlay = (text: string) => {
    speakEnglishWord(text, defaultSpeechSpeed === 'slow' ? 0.78 : 0.96, { onError: onNoVoice });
  };

  const targetWordbookId =
    wordbooks.find((w) => w.id === 'wb-office')?.id ?? wordbooks[0]?.id ?? 'wb-office';

  return (
    <div className="space-y-5">
      {/* Genre Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {GENRE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = genre === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectGenre(opt.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                    : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={generatingPrompt}
          onClick={() => void handleGeneratePrompt()}
          className="min-h-[40px] px-4 py-1.5 rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] disabled:opacity-50 text-[#2563EB] dark:text-[#60A5FA] text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
        >
          {generatingPrompt ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{generatingPrompt ? 'Đang tạo đề...' : 'Đề AI mới'}</span>
        </button>
      </div>

      {/* Unified Two-Column Editorial Writing Desk */}
      <div className="studio-card rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
        {/* Left Zone: Prompt & Composer */}
        <div className="lg:col-span-6 p-6 space-y-5">
          <div className="space-y-3 pb-5 border-b border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                Đề bài · {activePrompt.targetWordsMin}–{activePrompt.targetWordsMax} từ
              </span>
              {genrePrompts.length > 1 && (
                <select
                  aria-label="Chọn đề bài trong chủ đề"
                  value={activePrompt.id}
                  onChange={(e) => {
                    setSelectedPromptId(e.target.value);
                    setResult(null);
                  }}
                  className="min-h-[34px] max-w-[240px] px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[13px] text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  {genrePrompts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.titleVi}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <h2 className="font-display-serif text-[21px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {activePrompt.titleVi}
            </h2>
            <p className="text-[15px] text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed studio-inset rounded-xl px-4 py-3">
              {activePrompt.promptEn}
            </p>

            {activePrompt.keyHintsVi.length > 0 && (
              <ul className="space-y-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {activePrompt.keyHintsVi.map((hint, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#2563EB] dark:text-[#60A5FA] font-bold">·</span>
                    <span>{hint}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form onSubmit={(e) => void handleGradeEssay(e)} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="writing-studio-textarea"
                className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
              >
                Bài viết tiếng Anh của bạn
              </label>
              <span
                className={`text-[13px] font-semibold tabular-nums ${
                  wordCount >= activePrompt.targetWordsMin
                    ? 'text-[#059669] dark:text-[#34D399]'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {wordCount} / {activePrompt.targetWordsMin} từ gợi ý
              </span>
            </div>

            <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  wordCount >= activePrompt.targetWordsMin
                    ? 'bg-[#059669] dark:bg-[#34D399]'
                    : 'bg-[#2563EB] dark:bg-[#3B82F6]'
                }`}
                style={{ width: `${targetWordPct}%` }}
              />
            </div>

            <textarea
              id="writing-studio-textarea"
              rows={9}
              maxLength={3500}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Viết đoạn văn hoặc email tiếng Anh của bạn tại đây..."
              className="w-full px-3.5 py-3 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[15px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
            />

            {errorMsg && (
              <p role="alert" className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">
                {errorMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                disabled={!draftText}
                onClick={() => {
                  setDraftText('');
                  setResult(null);
                  setErrorMsg(null);
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Xóa nháp
              </button>

              <button
                type="submit"
                disabled={grading || wordCount < 6}
                className="min-h-[44px] flex-1 sm:flex-none px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                {grading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <PenTool className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{grading ? 'AI đang chấm bài...' : 'Chấm Band IELTS & Nâng cấp'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Zone: Editorial Rubric & Band 7.5+ Feedback */}
        <div className="lg:col-span-6 p-6 bg-[#F8FAFC]/55 dark:bg-[#090D16]/40">
          {grading ? (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center space-y-3">
              <Loader2 className="w-7 h-7 text-[#2563EB] dark:text-[#60A5FA] animate-spin" aria-hidden="true" />
              <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Đang chấm 4 tiêu chí Ngữ pháp · Từ vựng · Mạch lạc · Đáp ứng đề...
              </p>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                AI cũng sẽ viết lại bản mẫu Band 7.5+ và trích cụm từ hay để bạn lưu FSRS.
              </p>
            </div>
          ) : !result ? (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-11 h-11 rounded-xl studio-inset text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center">
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display-serif text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Bảng chấm điểm IELTS &amp; Văn phong Công sở
              </h3>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] max-w-md">
                Hoàn thành đoạn văn hoặc email bên trái rồi bấm <strong>Chấm Band IELTS &amp; Nâng cấp</strong> để nhận nhận xét chi tiết và bản viết lại tự nhiên.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Hero Band & 4 Rubric Bars */}
              <div className="space-y-4 pb-5 border-b border-[var(--border-hairline)]">
                <div className="flex items-start gap-4">
                  <div className="pr-4 border-r border-[var(--border-hairline)] text-center shrink-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      IELTS Band
                    </p>
                    <p className="font-display-serif text-[34px] font-semibold text-[#2563EB] dark:text-[#60A5FA] leading-none tabular-nums mt-1">
                      {result.bandScore.toFixed(1)}
                    </p>
                  </div>
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#059669] dark:text-[#34D399]">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Trình độ tương đương CEFR {result.cefrEstimate}</span>
                    </p>
                    <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {result.overallFeedbackVi}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  {(
                    [
                      { key: 'taskResponse', label: 'Đáp ứng yêu cầu đề' },
                      { key: 'coherence', label: 'Mạch lạc & Liên kết' },
                      { key: 'vocabulary', label: 'Vốn từ & Collocations' },
                      { key: 'grammar', label: 'Độ chuẩn ngữ pháp' },
                    ] as const
                  ).map((crit) => {
                    const val = result.scores[crit.key];
                    return (
                      <div key={crit.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[13px] font-medium">
                          <span className="text-[#64748B] dark:text-[#94A3B8]">{crit.label}</span>
                          <span className="text-[#0F172A] dark:text-[#F1F5F9] font-semibold tabular-nums">
                            {val}/100
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              val >= 80
                                ? 'bg-[#059669] dark:bg-[#34D399]'
                                : val >= 65
                                  ? 'bg-[#2563EB] dark:bg-[#3B82F6]'
                                  : 'bg-[#D97706] dark:bg-[#FBBF24]'
                            }`}
                            style={{ width: `${val}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Error Breakdown */}
              {result.issues.length > 0 && (
                <div className="space-y-2.5 pb-5 border-b border-[var(--border-hairline)]">
                  <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Điểm cần sửa trong bài ({result.issues.length})
                  </h3>
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {result.issues.map((issue, idx) => (
                      <div key={idx} className="py-2.5 space-y-1 text-[14px]">
                        <p className="text-[#E11D48] dark:text-[#FB7185] line-through">
                          {issue.original}
                        </p>
                        <p className="font-semibold text-[#059669] dark:text-[#34D399]">
                          → {issue.correction}
                        </p>
                        <p className="text-[#64748B] dark:text-[#94A3B8] text-[13px]">
                          {issue.reasonVi}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Corrected & Band 7.5+ Upgrade */}
              <div className="space-y-4 pb-5 border-b border-[var(--border-hairline)]">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                      Bản sửa chuẩn ngữ pháp
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePlay(result.correctedText)}
                      aria-label="Nghe bản sửa chuẩn ngữ pháp"
                      className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      <span>Nghe</span>
                    </button>
                  </div>
                  <p className="text-[14px] text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed whitespace-pre-line">
                    {result.correctedText}
                  </p>
                </div>

                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                      Bản nâng cấp Band 7.5+ · Tự nhiên như bản xứ
                    </span>
                    <button
                      type="button"
                      onClick={() => handlePlay(result.band75Upgrade)}
                      aria-label="Nghe bản nâng cấp Band 7.5+"
                      className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      <span>Nghe</span>
                    </button>
                  </div>
                  <p className="text-[15px] font-medium text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed whitespace-pre-line bg-white dark:bg-[#111827] rounded-xl p-4 border border-[var(--border-hairline)]">
                    {result.band75Upgrade}
                  </p>
                </div>
              </div>

              {/* Save Upgraded Phrases */}
              {result.upgradedPhrases.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Cụm từ ăn điểm nên lưu vào Sổ từ FSRS
                  </h3>
                  <div className="divide-y divide-[var(--border-hairline)]">
                    {result.upgradedPhrases.map((item, idx) => {
                      const saved = isCardInDeck(cards, item.phrase, 'en');
                      return (
                        <div
                          key={`${item.phrase}-${idx}`}
                          className="py-3 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-display-serif text-[17px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                {item.phrase}
                              </span>
                              {item.ipa && (
                                <span className="text-[13px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                                  {item.ipa}
                                </span>
                              )}
                            </div>
                            <p className="text-[14px] text-[#0F172A] dark:text-[#F1F5F9]">
                              {item.meaningVi}
                            </p>
                            {item.exampleEn && (
                              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                                &ldquo;{item.exampleEn}&rdquo;
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePlay(item.phrase)}
                              aria-label={`Nghe cụm ${item.phrase}`}
                              className="w-8 h-8 rounded-lg hover:bg-white dark:hover:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center cursor-pointer"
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
                                  partOfSpeech: 'collocation',
                                  meaningVi: item.meaningVi,
                                  exampleEn: item.exampleEn,
                                  exampleVi: '',
                                  imageUrl: '',
                                  confidence: 1,
                                  originalWord: item.phrase,
                                  originalMeaningVi: item.meaningVi,
                                  wordbookId: targetWordbookId,
                                  sourceType: 'lesson',
                                  sourceTitle: 'Luyện Viết AI',
                                });
                              }}
                              className={`min-h-[32px] px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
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
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
