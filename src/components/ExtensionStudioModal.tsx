import {
  BookmarkCheck,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Chrome,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  Languages,
  Layers,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Sparkles,
  Subtitles,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import lumiCompanionDark from '../assets/images/lumi_companion_dark_1797778664709.jpg';
import lumiCompanionLight from '../assets/images/lumi_companion_light_1797778666238.jpg';
import type {
  DefinedWordResult,
  ExtensionInboxItem,
  IdentifiedCandidate,
  SpeechSpeed,
  VocabCard,
  Wordbook,
} from '../types/card';
import { copyTextSafe } from '../utils/clipboard';
import { isCardInDeck } from '../utils/deckLogic';
import { defineWordFast } from '../utils/quickDefineClient';
import { speakEnglishWord } from '../utils/speech';

interface ExtensionStudioModalProps {
  open: boolean;
  onClose: () => void;
  syncToken: string | null;
  syncTokenLoading: boolean;
  onRefreshSyncToken: () => void;
  inboxItems: ExtensionInboxItem[];
  cards: VocabCard[];
  wordbooks: Wordbook[];
  defaultSpeechSpeed: SpeechSpeed;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onSaveInboxItem: (item: ExtensionInboxItem) => void;
  onSaveAllInboxItems: () => void;
  onOpenPdfReader?: () => void;
  onOpenVideoTab?: () => void;
  onOpenCameraDex?: () => void;
  onOpenReview?: () => void;
  onNoVoice: () => void;
}

const DEMO_YT_CUES = [
  {
    time: '0:42',
    en: 'Stay hungry, stay foolish, and keep building things that genuinely matter.',
    vi: 'Hãy luôn khao khát, luôn dại khờ và tiếp tục tạo ra những điều thực sự ý nghĩa.',
  },
  {
    time: '0:49',
    en: 'The only way to do great work is to love what you do every single day.',
    vi: 'Cách duy nhất để làm nên điều tuyệt vời là yêu công việc bạn làm mỗi ngày.',
  },
  {
    time: '0:56',
    en: 'If you have not found it yet, keep looking and do not settle too early.',
    vi: 'Nếu bạn chưa tìm thấy nó, hãy tiếp tục tìm kiếm và đừng vội bằng lòng quá sớm.',
  },
];

const DEMO_ARTICLE_PARAGRAPHS = [
  {
    en: 'Great learners build momentum by noticing useful phrases while browsing everyday articles and videos.',
    vi: 'Người học giỏi tạo đà tiến bộ bằng cách chú ý các cụm từ hữu ích khi đọc báo và xem video hằng ngày.',
  },
  {
    en: 'When you encounter an unfamiliar expression, quick contextual lookup helps retain vocabulary without breaking focus.',
    vi: 'Khi bắt gặp một cách diễn đạt lạ, việc tra nhanh theo ngữ cảnh giúp ghi nhớ từ vựng mà không làm đứt mạch tập trung.',
  },
];

const HOTKEY_ITEMS = [
  { key: 'A / ←', label: 'Câu trước' },
  { key: 'S', label: 'Nghe lại' },
  { key: 'D / →', label: 'Câu tiếp' },
  { key: 'R', label: 'Tự dừng' },
  { key: 'L', label: 'Lặp câu' },
  { key: 'V', label: 'Đổi sub' },
  { key: 'T', label: 'Transcript' },
];

export function ExtensionStudioModal({
  open,
  onClose,
  syncToken,
  syncTokenLoading,
  onRefreshSyncToken,
  inboxItems,
  cards,
  wordbooks,
  defaultSpeechSpeed,
  onSaveVocabToDeck,
  onSaveInboxItem,
  onSaveAllInboxItems,
  onOpenPdfReader,
  onOpenVideoTab,
  onOpenCameraDex,
  onOpenReview,
  onNoVoice,
}: ExtensionStudioModalProps) {
  const [simTab, setSimTab] = useState<'youtube' | 'web' | 'inline'>('youtube');
  const [demoInlineOn, setDemoInlineOn] = useState(true);
  const [demoCueIdx, setDemoCueIdx] = useState(0);
  const [demoSubMode, setDemoSubMode] = useState<'dual' | 'blur-vi' | 'en'>('dual');
  const [demoAutoPause, setDemoAutoPause] = useState(true);
  const [demoLoop, setDemoLoop] = useState(false);

  const [copiedToken, setCopiedToken] = useState(false);
  const [selectedWord, setSelectedWord] = useState<string>('genuinely');
  const [simResult, setSimResult] = useState<DefinedWordResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [targetWordbookId, setTargetWordbookId] = useState<string>(
    wordbooks.find((w) => w.id === 'wb-video')?.id ?? wordbooks[0]?.id ?? 'wb-video',
  );

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const handleInspectWord = async (rawToken: string, sentence: string) => {
    const cleaned = rawToken.replace(/[^a-zA-Z'-]/g, '').trim();
    if (!cleaned) return;
    setSelectedWord(cleaned);
    setSimLoading(true);
    try {
      const result = await defineWordFast({ word: cleaned, contextSentence: sentence });
      setSimResult(result);
    } catch {
      setSimResult({
        word: cleaned,
        phonetic: '',
        partOfSpeech: 'từ vựng',
        meaningVi: 'Từ vựng tiếng Anh thông dụng',
        exampleEn: sentence,
        exampleVi: 'Ngữ cảnh từ video / trang web mẫu Hualolend',
        synonyms: [],
      });
    } finally {
      setSimLoading(false);
    }
  };

  useEffect(() => {
    if (open && !simResult) {
      void handleInspectWord('genuinely', DEMO_YT_CUES[0].en);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const isSimSaved = simResult ? isCardInDeck(cards, simResult.word, 'en') : false;
  const pendingInbox = inboxItems.filter((item) => !item.savedToDeck);
  const activeDemoCue = DEMO_YT_CUES[demoCueIdx];

  const handleCopyToken = async () => {
    if (!syncToken) return;
    const ok = await copyTextSafe(syncToken);
    if (ok) {
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 2000);
    }
  };

  const handleSaveSimWord = () => {
    if (!simResult) return;
    onSaveVocabToDeck({
      lang: 'en',
      word: simResult.word,
      phonetic: simResult.phonetic || '',
      partOfSpeech: simResult.partOfSpeech,
      meaningVi: simResult.meaningVi || 'Từ vựng mới',
      exampleEn: simResult.exampleEn || activeDemoCue.en,
      exampleVi: simResult.exampleVi || activeDemoCue.vi,
      synonyms: simResult.synonyms,
      imageUrl: '',
      confidence: 1,
      originalWord: simResult.word,
      originalMeaningVi: simResult.meaningVi || '',
      wordbookId: targetWordbookId,
      sourceType: 'extension',
      sourceTitle: 'Hualolend Extension',
    });
  };

  const cycleDemoSubMode = () => {
    setDemoSubMode((prev) => (prev === 'dual' ? 'blur-vi' : prev === 'blur-vi' ? 'en' : 'dual'));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-studio-title"
      className="fixed inset-0 z-50 bg-[#0F172A]/72 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-3xl border border-[var(--border-hairline)] bg-[#F7F7F5] dark:bg-[#090D16] shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <header className="px-5 py-4 bg-[#0F172A] text-white border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center shrink-0">
              <Chrome className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="ext-studio-title"
                className="font-display-serif text-[19px] sm:text-[21px] font-bold leading-tight truncate"
              >
                Hệ sinh thái Hualolend (v5.0)
              </h2>
              <p className="text-[13px] text-[#CBD5E1] truncate">
                Dual-Sub Video · Dịch Inline · Tóm tắt AI · Đọc web song ngữ · Đồng bộ Sổ từ &amp; FSRS
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Extension Studio"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[#CBD5E1] hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
          {/* 6-Pillar Ecosystem Overview */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSimTab('youtube');
                if (onOpenVideoTab) {
                  onClose();
                  onOpenVideoTab();
                }
              }}
              className="studio-card rounded-2xl p-3 text-left hover:border-[#2563EB] transition-colors cursor-pointer space-y-1.5"
            >
              <Subtitles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
              <div className="text-[12.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                Dual-Sub Video
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                3 theme sub &amp; xuất .SRT/.TXT
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSimTab('inline')}
              className="studio-card rounded-2xl p-3 text-left hover:border-[#2563EB] transition-colors cursor-pointer space-y-1.5"
            >
              <Languages className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
              <div className="text-[12.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                Dịch Inline
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                Chèn tiếng Việt ngay dưới đoạn
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSimTab('inline')}
              className="studio-card rounded-2xl p-3 text-left hover:border-[#2563EB] transition-colors cursor-pointer space-y-1.5"
            >
              <Sparkles className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
              <div className="text-[12.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                Tóm tắt AI
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                Ý chính &amp; từ vựng CEFR 1 chạm
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSimTab('inline')}
              className="studio-card rounded-2xl p-3 text-left hover:border-[#2563EB] transition-colors cursor-pointer space-y-1.5"
            >
              <FileText className="w-4 h-4 text-[#059669] dark:text-[#34D399]" aria-hidden="true" />
              <div className="text-[12.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                Đọc web song ngữ
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                Tra từ nhanh trên bài báo &amp; blog
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onOpenCameraDex) {
                  onClose();
                  onOpenCameraDex();
                }
              }}
              className="studio-card rounded-2xl p-3 text-left hover:border-[#2563EB] transition-colors cursor-pointer space-y-1.5"
            >
              <Camera className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
              <div className="text-[12.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                Camera
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                Quét vật thể học từ thực tế
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                if (onOpenReview) {
                  onClose();
                  onOpenReview();
                }
              }}
              className="studio-card rounded-2xl p-3 text-left hover:border-[#2563EB] transition-colors cursor-pointer space-y-1.5"
            >
              <Layers className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
              <div className="text-[12.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                Ôn tập FSRS
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                Đồng bộ {wordbooks.length} Sổ từ vựng
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Interactive 3-Tab Simulator */}
          <div className="lg:col-span-7 space-y-4">
            <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Chế độ xem trước tiện ích"
                  className="inline-flex p-1 rounded-xl bg-[#0F172A]/[0.05] dark:bg-white/[0.06] border border-[var(--border-hairline)] gap-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={simTab === 'youtube'}
                    onClick={() => setSimTab('youtube')}
                    className={`min-h-[34px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      simTab === 'youtube'
                        ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <Subtitles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>YouTube Dual-Sub</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={simTab === 'web'}
                    onClick={() => setSimTab('web')}
                    className={`min-h-[34px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      simTab === 'web'
                        ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Tra từ Web</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={simTab === 'inline'}
                    onClick={() => setSimTab('inline')}
                    className={`min-h-[34px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      simTab === 'inline'
                        ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Inline &amp; AI</span>
                  </button>
                </div>
                <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                  Bấm vào bất kỳ từ nào để tra thử
                </span>
              </div>

              {simTab === 'youtube' ? (
                <div className="space-y-3">
                  {/* Simulated YouTube Player with Floating eJOY Dual-Sub Overlay */}
                  <div className="rounded-2xl bg-[#0F172A] text-white p-4 space-y-3 border border-white/10">
                    <div className="flex items-center justify-between gap-2 text-[12px] text-[#94A3B8]">
                      <span className="font-mono truncate">youtube.com/watch?v=UF8uR6Z6KLc</span>
                      <span className="font-semibold text-[#34D399] shrink-0">Gốc YT · Tức thì</span>
                    </div>

                    <div className="rounded-xl bg-[#111827] border border-white/15 p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#CBD5E1]">
                          Hualolend · {activeDemoCue.time}
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDemoCueIdx((i) => (i - 1 + DEMO_YT_CUES.length) % DEMO_YT_CUES.length)}
                            className="h-6 px-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                            title="Câu trước (A)"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDemoLoop((v) => !v)}
                            className={`h-6 px-1.5 rounded cursor-pointer ${
                              demoLoop ? 'bg-[#2563EB] text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                            title="Lặp câu (L)"
                          >
                            <Repeat className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDemoCueIdx((i) => (i + 1) % DEMO_YT_CUES.length)}
                            className="h-6 px-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                            title="Câu tiếp (D)"
                          >
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDemoAutoPause((v) => !v)}
                            className={`h-6 px-1.5 rounded cursor-pointer ${
                              demoAutoPause ? 'bg-[#D97706] text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                            title="Tự dừng cuối câu (R)"
                          >
                            {demoAutoPause ? (
                              <Pause className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <Play className="w-3 h-3" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={cycleDemoSubMode}
                            className="h-6 px-2 rounded bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer"
                          >
                            {demoSubMode === 'dual' ? 'Song ngữ' : demoSubMode === 'blur-vi' ? 'Mờ VI' : 'Chỉ EN'}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-center gap-x-1 gap-y-1 text-center pt-1">
                        {activeDemoCue.en.split(/\s+/).map((part, idx) => {
                          const clean = part.replace(/[^a-zA-Z'-]/g, '');
                          const isActive = clean.toLowerCase() === selectedWord.toLowerCase();
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => void handleInspectWord(clean, activeDemoCue.en)}
                              className={`px-1.5 py-0.5 rounded-md text-[16px] sm:text-[17px] font-bold cursor-pointer transition-colors ${
                                isActive
                                  ? 'bg-[#2563EB] text-white'
                                  : 'hover:bg-[#2563EB]/45 text-white'
                              }`}
                            >
                              {part}
                            </button>
                          );
                        })}
                      </div>

                      {demoSubMode !== 'en' && (
                        <p
                          className={`text-center text-[13.5px] font-medium text-[#FCD34D] transition-[filter] duration-150 ${
                            demoSubMode === 'blur-vi' ? 'blur-[4px] hover:blur-none cursor-pointer' : ''
                          }`}
                        >
                          {activeDemoCue.vi}
                        </p>
                      )}
                    </div>

                    {/* Hotkeys Reference Strip */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-[#CBD5E1]">
                      {HOTKEY_ITEMS.map((item) => (
                        <span key={item.key} className="inline-flex items-center gap-1">
                          <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10.5px] font-bold text-white">
                            {item.key}
                          </kbd>
                          <span>{item.label}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : simTab === 'inline' ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-white dark:bg-[#0F172A] p-4 space-y-3 text-[14.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
                    <span className="text-[12px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                      Dịch song ngữ Inline &amp; Tóm tắt AI (v5.0)
                    </span>
                    <button
                      type="button"
                      onClick={() => setDemoInlineOn((v) => !v)}
                      className={`min-h-[30px] px-3 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                        demoInlineOn
                          ? 'bg-[#2563EB] text-white'
                          : 'border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9]'
                      }`}
                    >
                      {demoInlineOn ? 'Đang bật bản dịch VI' : 'Bật bản dịch VI'}
                    </button>
                  </div>

                  <div className="space-y-3">
                    {DEMO_ARTICLE_PARAGRAPHS.map((para, pIdx) => (
                      <div key={pIdx} className="space-y-1.5">
                        <p className="leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                          {para.en}
                        </p>
                        {demoInlineOn && (
                          <div className="border-l-[3px] border-[#2563EB] bg-[#2563EB]/[0.07] dark:bg-[#2563EB]/15 text-[#1E3A8A] dark:text-[#BFDBFE] px-3 py-1.5 rounded-r-lg text-[13px] leading-snug">
                            {para.vi}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl bg-[#F7F7F5] dark:bg-[#111827] border border-[var(--border-hairline)] p-3 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                      Hualolend AI Summary (trên mọi trang báo &amp; YouTube)
                    </div>
                    <p className="text-[12.5px] text-[#334155] dark:text-[#CBD5E1] leading-snug">
                      Tóm tắt nhanh ý chính tiếng Việt kèm 5–8 từ vựng CEFR và nút lưu 1 chạm vào đúng Sổ từ bạn chọn trong popup Extension.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[#F7F7F5] dark:bg-[#0F172A] p-4 space-y-3 text-[15px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                  <div className="text-[12px] font-mono text-[#64748B] dark:text-[#94A3B8] border-b border-[var(--border-hairline)] pb-2 flex items-center justify-between">
                    <span>theguardian.com / technology / language-habits</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>

                  {DEMO_ARTICLE_PARAGRAPHS.map((para, pIdx) => (
                    <p key={pIdx} className="leading-8">
                      {para.en.split(/(\s+)/).map((part, tIdx) => {
                        const clean = part.replace(/[^a-zA-Z'-]/g, '');
                        if (!clean) return <span key={tIdx}>{part}</span>;
                        const isActive = clean.toLowerCase() === selectedWord.toLowerCase();
                        return (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => void handleInspectWord(clean, para.en)}
                            className={`px-0.5 rounded transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#2563EB] text-white font-semibold'
                                : 'hover:bg-[#2563EB]/15 hover:text-[#2563EB] dark:hover:text-[#60A5FA]'
                            }`}
                          >
                            {part}
                          </button>
                        );
                      })}
                    </p>
                  ))}
                </div>
              )}

              {/* Live Dictionary Preview Card */}
              <div className="rounded-2xl border border-[#2563EB]/30 bg-white dark:bg-[#111827] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {simResult?.word || selectedWord}
                      </span>
                      {simResult?.phonetic && (
                        <span className="text-[14px] font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                          {simResult.phonetic}
                        </span>
                      )}
                      {simResult?.partOfSpeech && (
                        <span className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                          ({simResult.partOfSpeech})
                        </span>
                      )}
                    </div>
                    <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {simLoading ? 'Đang tra nghĩa...' : simResult?.meaningVi || 'Chọn từ để tra'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(['US', 'UK'] as const).map((accent) => (
                      <button
                        key={accent}
                        type="button"
                        onClick={() =>
                          speakEnglishWord(
                            simResult?.word || selectedWord,
                            defaultSpeechSpeed === 'slow' ? 0.78 : 1,
                            { onError: onNoVoice },
                            accent,
                          )
                        }
                        className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] text-[12px] font-bold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB] inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                        <span>{accent}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {simResult?.exampleEn && (
                  <div className="rounded-xl bg-[#F7F7F5] dark:bg-[#0F172A] px-3 py-2 text-[13px] space-y-0.5">
                    <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                      {simResult.exampleEn}
                    </p>
                    {simResult.exampleVi && (
                      <p className="text-[#64748B] dark:text-[#94A3B8]">{simResult.exampleVi}</p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                  <select
                    aria-label="Chọn sổ từ lưu từ Extension"
                    value={targetWordbookId}
                    onChange={(e) => setTargetWordbookId(e.target.value)}
                    className="min-h-[38px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[#F7F7F5] dark:bg-[#090D16] text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    {wordbooks.map((wb) => (
                      <option key={wb.id} value={wb.id}>
                        {wb.nameVi}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={simLoading || isSimSaved}
                    onClick={handleSaveSimWord}
                    className={`min-h-[38px] px-4 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      isSimSaved
                        ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399]'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                    }`}
                  >
                    {isSimSaved ? (
                      <>
                        <BookmarkCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Đã có trong Sổ từ</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Lưu thử vào Sổ từ</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Download ZIP, Lumi Companion Banner, Sync Token, Inbox */}
          <div className="lg:col-span-5 space-y-4">
            {/* Step 1: Download & Install */}
            <div className="studio-card rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-mono font-bold text-[#2563EB] dark:text-[#60A5FA]">
                    MV3 · v5.0
                  </span>
                  <h3 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    1. Cài đặt lên Chrome / Edge
                  </h3>
                  <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                    Đã gắn sẵn địa chỉ máy chủ — cài xong dùng ngay!
                  </p>
                </div>
                <div className="w-16 h-16 shrink-0 flex items-center justify-center">
                  <img
                    src={lumiCompanionLight}
                    alt="Linh vật Lumi đồng hành"
                    className="w-full h-full object-contain mix-blend-multiply brightness-[1.06] contrast-[1.08] dark:hidden"
                  />
                  <img
                    src={lumiCompanionDark}
                    alt="Linh vật Lumi đồng hành"
                    className="w-full h-full object-contain mix-blend-lighten hidden dark:block"
                  />
                </div>
              </div>

              <a
                href="/api/extension/download.zip"
                download="hualolend-ejoy-extension.zip"
                className="min-h-[44px] w-full px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tải Hualolend Extension (.zip)</span>
              </a>

              <ol className="text-[13px] text-[#475569] dark:text-[#94A3B8] space-y-1.5 list-decimal list-inside">
                <li>Giải nén tệp <code className="font-mono text-[12px]">hualolend-extension.zip</code>.</li>
                <li>Mở <code className="font-mono text-[12px]">chrome://extensions</code> và bật <strong>Developer mode</strong>.</li>
                <li>Nhấn <strong>Load unpacked</strong> và chọn thư mục vừa giải nén.</li>
              </ol>
            </div>

            {/* Step 2: Sync Token */}
            <div className="studio-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                  <span>2. Mã đồng bộ Sổ từ</span>
                </h3>
                <button
                  type="button"
                  onClick={onRefreshSyncToken}
                  disabled={syncTokenLoading}
                  className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncTokenLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Tạo mã mới</span>
                </button>
              </div>

              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                Dán mã này vào popup của Extension để mọi từ bạn bấm trên YouTube hoặc bôi đen trên web tự động gửi về đây.
              </p>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  aria-label="Mã đồng bộ Extension"
                  value={
                    syncTokenLoading
                      ? 'Đang tạo mã...'
                      : syncToken
                        ? `${syncToken.slice(0, 18)}••••••••${syncToken.slice(-8)}`
                        : 'Chưa sẵn sàng'
                  }
                  className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[#F7F7F5] dark:bg-[#090D16] font-mono text-[12px] text-[#0F172A] dark:text-[#F1F5F9]"
                />
                <button
                  type="button"
                  disabled={!syncToken}
                  onClick={() => void handleCopyToken()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#0F172A] dark:bg-[#1E293B] hover:bg-[#2563EB] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {copiedToken ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Step 3: Captured Inbox */}
            <div className="studio-card rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Từ gửi về từ Extension ({pendingInbox.length})
                </h3>
                {pendingInbox.length > 0 && (
                  <button
                    type="button"
                    onClick={onSaveAllInboxItems}
                    className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Lưu tất cả
                  </button>
                )}
              </div>

              {inboxItems.length === 0 ? (
                <p className="p-4 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                  Chưa có từ mới. Mở YouTube bật Sub song ngữ Hualolend hoặc bôi đen từ trên web và nhấn &ldquo;Lưu vào Sổ từ&rdquo;.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)] max-h-44 overflow-y-auto">
                  {inboxItems.slice(0, 8).map((item) => (
                    <li
                      key={item.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                          {item.word}{' '}
                          <span className="text-[12px] font-mono font-normal text-[#2563EB] dark:text-[#60A5FA]">
                            {item.phonetic}
                          </span>
                        </div>
                        <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                          {item.meaningVi}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(item.savedToDeck)}
                        onClick={() => onSaveInboxItem(item)}
                        className={`min-h-[32px] px-2.5 rounded-lg text-[12px] font-semibold shrink-0 cursor-pointer whitespace-nowrap ${
                          item.savedToDeck
                            ? 'text-[#059669] dark:text-[#34D399] bg-[#059669]/12'
                            : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                        }`}
                      >
                        {item.savedToDeck ? 'Đã lưu' : 'Lưu thẻ'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
