import {
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  KeyRound,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Volume2,
} from 'lucide-react';
import { useEffect, useState, type MouseEvent } from 'react';
import extStudioImg from '../assets/images/extension_studio_scene_1797847208067.jpg';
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
import { ROUTE_PATHS, type AppRoute } from '../utils/router';
import { speakEnglishWord } from '../utils/speech';

interface ExtensionFeaturePageProps {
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
  onNavigate: (route: AppRoute) => void;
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

const FEATURE_ROWS = [
  {
    index: '01.',
    title: 'Phụ đề song ngữ trên YouTube, Netflix & Coursera',
    body: 'Hiển thị đồng thời phụ đề Anh – Việt sắc nét với 3 giao diện (Nền tối, Trong suốt, Tương phản cao), hỗ trợ chế độ làm mờ nghĩa tiếng Việt, kéo thả vị trí và xuất toàn bộ transcript ra tệp .SRT hoặc .TXT.',
    meta: 'Phím tắt: A/D đổi câu · S nghe lại · R tự dừng · L lặp câu · T mở Transcript',
  },
  {
    index: '02.',
    title: 'Dịch song ngữ Inline trên mọi trang báo & tài liệu web',
    body: 'Chỉ với một lần bấm trong popup hoặc menu chuột phải, bản dịch tiếng Việt tự nhiên xuất hiện ngay dưới từng đoạn văn tiếng Anh để bạn đọc nhanh mà không cần chuyển tab.',
    meta: 'Tự động lưu bộ nhớ đệm · Bấm lại để ẩn tức thì',
  },
  {
    index: '03.',
    title: 'Tóm tắt AI & trích xuất từ vựng CEFR 1 chạm',
    body: 'Khi gặp bài viết dài hoặc video nhiều thông tin, Hualolend AI tóm tắt ngắn gọn ý chính tiếng Việt kèm danh sách từ vựng trọng tâm và nút lưu thẳng vào đúng sổ từ bạn chọn.',
    meta: 'Hoạt động trên cả trang web lẫn phụ đề YouTube',
  },
  {
    index: '04.',
    title: 'Đồng bộ hai chiều với Sổ từ & mốc thời gian video',
    body: 'Từ vựng bạn bấm lưu trên YouTube tự động đính kèm mốc giây (&t=...s) và đẩy về đúng sổ từ trên web Hualolend để bạn ôn tập lại bằng thuật toán FSRS.',
    meta: 'Chọn sổ từ trực tiếp trong popup Extension',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Làm sao để cài Hualolend Extension lên Chrome hoặc Edge?',
    a: 'Nhấn nút tải file ZIP phía trên, giải nén thư mục, mở chrome://extensions (hoặc edge://extensions), bật Developer mode rồi chọn Load unpacked và trỏ vào thư mục vừa giải nén.',
  },
  {
    q: 'Tôi có cần nhập lại địa chỉ máy chủ sau khi cài không?',
    a: 'Không cần. File ZIP tải về từ trang này đã được gắn sẵn địa chỉ máy chủ hiện tại của Hualolend để bạn dùng ngay.',
  },
  {
    q: 'Vì sao tôi cần dán Mã đồng bộ Sổ từ vào popup Extension?',
    a: 'Mã đồng bộ giúp Extension gửi đúng từ vựng bạn lưu trên YouTube hoặc trang web về tài khoản và sổ từ vựng của bạn trên web một cách an toàn.',
  },
];

export function ExtensionFeaturePage({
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
  onNavigate,
  onNoVoice,
}: ExtensionFeaturePageProps) {
  const [simTab, setSimTab] = useState<'youtube' | 'web' | 'inline'>('youtube');
  const [demoTheme, setDemoTheme] = useState<'dark' | 'glass' | 'contrast'>('dark');
  const [demoCueIdx, setDemoCueIdx] = useState(0);
  const [demoSubMode, setDemoSubMode] = useState<'dual' | 'blur-vi' | 'en'>('dual');
  const [demoAutoPause, setDemoAutoPause] = useState(true);
  const [demoLoop, setDemoLoop] = useState(false);
  const [demoInlineOn, setDemoInlineOn] = useState(true);

  const [selectedWord, setSelectedWord] = useState('genuinely');
  const [simResult, setSimResult] = useState<DefinedWordResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [targetWordbookId, setTargetWordbookId] = useState<string>(
    wordbooks.find((w) => w.id === 'wb-video')?.id ?? wordbooks[0]?.id ?? 'wb-video',
  );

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
        exampleVi: 'Ngữ cảnh từ video / trang web mẫu',
        synonyms: [],
      });
    } finally {
      setSimLoading(false);
    }
  };

  useEffect(() => {
    if (!simResult) {
      void handleInspectWord('genuinely', DEMO_YT_CUES[0].en);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLink = (route: AppRoute) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };

  const activeDemoCue = DEMO_YT_CUES[demoCueIdx];
  const isSimSaved = simResult ? isCardInDeck(cards, simResult.word, 'en') : false;
  const pendingInbox = inboxItems.filter((i) => !i.savedToDeck);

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

  const themeBoxClass =
    demoTheme === 'contrast'
      ? 'bg-[#020617] border-2 border-[#FACC15]'
      : demoTheme === 'glass'
        ? 'bg-[#0F172A]/60 border border-white/25 backdrop-blur-md'
        : 'bg-[#111827] border border-white/15';

  return (
    <div className="w-full bg-white dark:bg-[#070A12]">
      {/* Hero */}
      <section className="bg-gradient-to-b from-[#E0F2FE]/80 via-[#F0F9FF] to-white dark:from-[#0B1933] dark:via-[#081020] dark:to-[#070A12] border-b border-[#E2E8F0] dark:border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-[13.5px] font-bold text-[#0284C7] dark:text-[#38BDF8]">
              Tiện ích Chrome &amp; Edge · Phiên bản 5.0
            </p>
            <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.2rem,4.1vw,3.45rem)] font-bold leading-[1.09] tracking-[-0.03em] text-[#0B1220] dark:text-white [text-wrap:balance]">
              Biến mọi video và trang web thành lớp học tiếng Anh
            </h1>
            <p className="text-[16px] leading-[1.65] text-[#334155] dark:text-[#CBD5E1] max-w-[54ch]">
              Tiện ích Hualolend mang phụ đề song ngữ, dịch Inline, tóm tắt AI và đồng bộ Sổ từ FSRS lên thẳng trình duyệt của bạn.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="/api/extension/download.zip"
                download="hualolend-ejoy-extension.zip"
                className="min-h-[50px] px-7 py-3 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#0B1220] text-[15px] font-bold inline-flex items-center gap-2 shadow-[0_10px_24px_-10px_rgba(234,179,8,0.65)] transition-all hover:-translate-y-0.5 whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tải Extension (.zip)</span>
              </a>
              <a
                href="#simulator"
                className="min-h-[50px] px-6 py-3 rounded-full border-2 border-[#0284C7]/25 dark:border-[#38BDF8]/30 bg-white dark:bg-[#0F172A] hover:border-[#0284C7] text-[#0B1220] dark:text-white text-[15px] font-semibold inline-flex items-center transition-colors whitespace-nowrap"
              >
                <span>Dùng thử ngay bên dưới</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="rounded-3xl overflow-hidden border border-[#BAE6FD] dark:border-white/15 bg-[#0F2952] shadow-[0_28px_56px_-24px_rgba(2,132,199,0.4)]">
              <img
                src={extStudioImg}
                alt="Không gian làm việc với tiện ích Chrome Hualolend"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-cover"
              />
            </div>
            <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-4 sm:left-4 rounded-2xl bg-[#0B1528]/95 text-white px-4 py-3 shadow-xl border border-white/15 space-y-0.5 max-w-[280px]">
              <p className="text-[11.5px] font-semibold text-[#7DD3FC]">
                Phụ đề song ngữ · Xuất .SRT / .TXT
              </p>
              <p className="text-[14px] font-bold">Keep building things that matter.</p>
              <p className="text-[12.5px] text-[#FDE047]">Hãy tiếp tục tạo ra những điều ý nghĩa.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 3-Tab Live Simulator */}
      <section id="simulator" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display-serif text-[clamp(1.75rem,3vw,2.35rem)] font-bold text-[#0B1220] dark:text-[#F4F7FB]">
              Dùng thử tương tác ngay trên trang
            </h2>
            <p className="text-[15px] text-[#475569] dark:text-[#94A3B8]">
              Bấm vào bất kỳ từ tiếng Anh nào trong phụ đề hoặc bài đọc để tra phiên âm IPA, nghe giọng đọc và lưu thẳng vào Sổ từ của bạn.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Chế độ dùng thử tiện ích"
            className="inline-flex p-1 rounded-xl bg-[#0F172A]/[0.05] dark:bg-white/[0.06] border border-[var(--border-hairline)] gap-1 self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={simTab === 'youtube'}
              onClick={() => setSimTab('youtube')}
              className={`min-h-[36px] px-3.5 rounded-lg text-[13.5px] font-semibold cursor-pointer transition-colors ${
                simTab === 'youtube'
                  ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              YouTube Dual-Sub
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={simTab === 'web'}
              onClick={() => setSimTab('web')}
              className={`min-h-[36px] px-3.5 rounded-lg text-[13.5px] font-semibold cursor-pointer transition-colors ${
                simTab === 'web'
                  ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              Tra từ Web
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={simTab === 'inline'}
              onClick={() => setSimTab('inline')}
              className={`min-h-[36px] px-3.5 rounded-lg text-[13.5px] font-semibold cursor-pointer transition-colors ${
                simTab === 'inline'
                  ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              Inline &amp; AI
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Simulator Viewport */}
          <div className="lg:col-span-7">
            {simTab === 'youtube' ? (
              <div className="rounded-3xl bg-[#0F172A] text-white p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#94A3B8]">
                  <span className="font-mono">youtube.com/watch?v=UF8uR6Z6KLc</span>
                  <div className="flex items-center gap-2">
                    <span>Giao diện sub:</span>
                    {(['dark', 'glass', 'contrast'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDemoTheme(t)}
                        className={`px-2 py-1 rounded-md text-[11.5px] font-semibold cursor-pointer ${
                          demoTheme === t
                            ? 'bg-[#2563EB] text-white'
                            : 'text-[#CBD5E1] hover:bg-white/10'
                        }`}
                      >
                        {t === 'dark' ? 'Tối' : t === 'glass' ? 'Trong' : 'Tương phản'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`rounded-2xl p-4 sm:p-5 space-y-3 transition-colors ${themeBoxClass}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[#CBD5E1] tabular-nums">
                      Hualolend · {activeDemoCue.time}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setDemoCueIdx((i) => (i - 1 + DEMO_YT_CUES.length) % DEMO_YT_CUES.length)
                        }
                        aria-label="Câu trước"
                        className="h-7 px-2 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDemoLoop((v) => !v)}
                        aria-label="Lặp câu"
                        className={`h-7 px-2 rounded-md cursor-pointer ${
                          demoLoop ? 'bg-[#2563EB] text-white' : 'bg-white/10 hover:bg-white/20'
                        }`}
                      >
                        <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDemoCueIdx((i) => (i + 1) % DEMO_YT_CUES.length)}
                        aria-label="Câu tiếp"
                        className="h-7 px-2 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDemoAutoPause((v) => !v)}
                        aria-label="Tự dừng cuối câu"
                        className={`h-7 px-2 rounded-md cursor-pointer ${
                          demoAutoPause ? 'bg-[#D97706] text-white' : 'bg-white/10 hover:bg-white/20'
                        }`}
                      >
                        {demoAutoPause ? (
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDemoSubMode((prev) =>
                            prev === 'dual' ? 'blur-vi' : prev === 'blur-vi' ? 'en' : 'dual',
                          )
                        }
                        className="h-7 px-2.5 rounded-md bg-white/10 hover:bg-white/20 text-[12px] font-semibold text-white cursor-pointer"
                      >
                        {demoSubMode === 'dual'
                          ? 'Song ngữ'
                          : demoSubMode === 'blur-vi'
                            ? 'Mờ VI'
                            : 'Chỉ EN'}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-x-1 gap-y-1.5 text-center pt-2">
                    {activeDemoCue.en.split(/\s+/).map((part, idx) => {
                      const clean = part.replace(/[^a-zA-Z'-]/g, '');
                      const isActive = clean.toLowerCase() === selectedWord.toLowerCase();
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void handleInspectWord(clean, activeDemoCue.en)}
                          className={`px-1.5 py-0.5 rounded-md text-[18px] sm:text-[20px] font-bold cursor-pointer transition-colors ${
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
                      className={`text-center text-[14.5px] font-medium ${
                        demoTheme === 'contrast' ? 'text-[#FDE047]' : 'text-[#FCD34D]'
                      } transition-[filter] duration-150 ${
                        demoSubMode === 'blur-vi' ? 'blur-[4px] hover:blur-none cursor-pointer' : ''
                      }`}
                    >
                      {activeDemoCue.vi}
                    </p>
                  )}
                </div>

                <p className="text-[12.5px] text-[#CBD5E1]">
                  Phím tắt trên video thật: A / D đổi câu · S nghe lại · R tự dừng · L lặp câu · V đổi phụ đề · T mở Transcript xuất .SRT/.TXT.
                </p>
              </div>
            ) : simTab === 'inline' ? (
              <div className="rounded-3xl border border-[var(--border-hairline)] bg-white dark:bg-[#0F172A] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
                  <span className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    Xem trước dịch song ngữ Inline &amp; tóm tắt AI
                  </span>
                  <button
                    type="button"
                    onClick={() => setDemoInlineOn((v) => !v)}
                    className={`min-h-[34px] px-3.5 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors ${
                      demoInlineOn
                        ? 'bg-[#2563EB] text-white'
                        : 'border border-[var(--border-hairline)] text-[#0B1220] dark:text-[#F4F7FB]'
                    }`}
                  >
                    {demoInlineOn ? 'Đang bật bản dịch VI' : 'Bật bản dịch VI'}
                  </button>
                </div>

                <div className="space-y-5">
                  {DEMO_ARTICLE_PARAGRAPHS.map((para, idx) => (
                    <div key={idx} className="space-y-2">
                      <p className="text-[16px] leading-relaxed text-[#0B1220] dark:text-[#F4F7FB]">
                        {para.en}
                      </p>
                      {demoInlineOn && (
                        <p className="text-[14px] leading-relaxed text-[#1E3A8A] dark:text-[#BFDBFE] bg-[#2563EB]/[0.06] dark:bg-[#2563EB]/15 rounded-xl px-4 py-2.5">
                          {para.vi}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-[var(--border-hairline)] bg-white dark:bg-[#0F172A] p-6 space-y-4">
                <div className="text-[13px] font-mono text-[#64748B] dark:text-[#94A3B8] border-b border-[var(--border-hairline)] pb-2.5">
                  theguardian.com / technology / language-habits
                </div>
                {DEMO_ARTICLE_PARAGRAPHS.map((para, pIdx) => (
                  <p key={pIdx} className="text-[16.5px] leading-8 text-[#0B1220] dark:text-[#F4F7FB]">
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
          </div>

          {/* Live Lookup Card */}
          <div className="lg:col-span-5 rounded-3xl border border-[var(--border-hairline)] bg-[#FAF9F5] dark:bg-[#111827] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                  Tra từ trực tiếp
                </p>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-display-serif text-[26px] font-bold text-[#0B1220] dark:text-[#F4F7FB]">
                    {simResult?.word || selectedWord}
                  </span>
                  {simResult?.phonetic && (
                    <span className="text-[14px] font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                      {simResult.phonetic}
                    </span>
                  )}
                </div>
                {simResult?.partOfSpeech && (
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    {simResult.partOfSpeech}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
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
                    className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] hover:border-[#2563EB] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>{accent}</span>
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[16px] font-semibold text-[#0B1220] dark:text-[#F4F7FB]">
              {simLoading ? 'Đang tra nghĩa...' : simResult?.meaningVi || 'Chọn một từ để tra'}
            </p>

            {simResult?.exampleEn && (
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1 text-[14px]">
                <p className="font-medium text-[#0B1220] dark:text-[#F4F7FB]">
                  {simResult.exampleEn}
                </p>
                {simResult.exampleVi && (
                  <p className="text-[#64748B] dark:text-[#94A3B8]">{simResult.exampleVi}</p>
                )}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <select
                aria-label="Chọn sổ từ lưu thử"
                value={targetWordbookId}
                onChange={(e) => setTargetWordbookId(e.target.value)}
                className="flex-1 min-w-[160px] min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#090D16] text-[13.5px] font-medium text-[#0B1220] dark:text-[#F4F7FB] [color-scheme:light] dark:[color-scheme:dark]"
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
                className={`min-h-[42px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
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
                    <span>Lưu vào Sổ từ</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Editorial Breakdown — Soft Color-Tinted Grid */}
      <section className="border-t border-b border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#0B101D]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-[family-name:var(--font-display)] text-[clamp(1.85rem,3.2vw,2.5rem)] font-bold text-[#0B1220] dark:text-white">
              Tính năng chính của Hualolend Extension
            </h2>
            <p className="text-[15.5px] text-[#475569] dark:text-[#94A3B8]">
              Mọi công cụ cần thiết để bạn học tiếng Anh chủ động trên video, báo điện tử và tài liệu chuyên ngành.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {FEATURE_ROWS.map((row, idx) => {
              const cardTint =
                idx === 0
                  ? 'bg-[#E0F2FE]/80 dark:bg-[#0F1F3A] border-[#BAE6FD] dark:border-[#1E3A5F]'
                  : idx === 1
                    ? 'bg-[#FEF9C3]/75 dark:bg-[#221F13] border-[#FDE047]/80 dark:border-[#4D4219]'
                    : idx === 2
                      ? 'bg-[#DCFCE7]/75 dark:bg-[#0D261F] border-[#BBF7D0] dark:border-[#1B4A3C]'
                      : 'bg-white dark:bg-[#111827] border-[#E2E8F0] dark:border-white/10';
              return (
                <div
                  key={row.index}
                  className={`rounded-3xl p-6 sm:p-7 border space-y-3 ${cardTint}`}
                >
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[14px] font-bold text-[#0284C7] dark:text-[#38BDF8] tabular-nums shrink-0">
                      {row.index}
                    </span>
                    <h3 className="text-[19px] sm:text-[20px] font-bold text-[#0B1220] dark:text-white leading-snug">
                      {row.title}
                    </h3>
                  </div>
                  <p className="text-[15px] leading-[1.65] text-[#334155] dark:text-[#CBD5E1]">
                    {row.body}
                  </p>
                  <p className="text-[13px] font-medium text-[#475569] dark:text-[#94A3B8]">
                    {row.meta}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sync Token & Inbox Setup Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-display-serif text-[26px] sm:text-[30px] font-bold text-[#0B1220] dark:text-[#F4F7FB] flex items-center gap-2.5">
            <KeyRound className="w-6 h-6 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
            <span>Kết nối Extension với Sổ từ của bạn</span>
          </h2>
          <p className="text-[15px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
            Sao chép mã đồng bộ bên dưới và dán vào popup tiện ích Chrome. Mọi từ vựng bạn lưu khi lướt web hay xem YouTube sẽ tự gửi về đây.
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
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
              className="flex-1 min-w-[200px] min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#0F172A] font-mono text-[13px] text-[#0B1220] dark:text-[#F4F7FB]"
            />
            <button
              type="button"
              disabled={!syncToken}
              onClick={() => void handleCopyToken()}
              className="min-h-[44px] px-4 rounded-xl bg-[#0F172A] dark:bg-[#2563EB] hover:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
            <button
              type="button"
              onClick={onRefreshSyncToken}
              disabled={syncTokenLoading}
              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${syncTokenLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Tạo mã mới</span>
            </button>
          </div>

          <div className="pt-4 flex flex-wrap items-center gap-5 text-[14px]">
            <a
              href={ROUTE_PATHS.wordbooks}
              onClick={handleLink('wordbooks')}
              className="font-semibold text-[#0284C7] dark:text-[#38BDF8] hover:underline inline-flex items-center gap-1"
            >
              <span>Xem Sổ từ vựng</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-3xl border border-[var(--border-hairline)] bg-[#FAF9F5] dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
            <h3 className="text-[16px] font-bold text-[#0B1220] dark:text-[#F4F7FB] tabular-nums">
              Từ gửi về từ Extension ({pendingInbox.length})
            </h3>
            {pendingInbox.length > 0 && (
              <button
                type="button"
                onClick={onSaveAllInboxItems}
                className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                Lưu tất cả
              </button>
            )}
          </div>

          {inboxItems.length === 0 ? (
            <p className="p-6 text-[14.5px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              Chưa có từ mới. Sau khi dán mã đồng bộ vào popup Extension, hãy bấm một từ trên phụ đề YouTube hoặc bôi đen từ trên web rồi nhấn &ldquo;Lưu vào Sổ từ&rdquo;.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)] max-h-72 overflow-y-auto">
              {inboxItems.slice(0, 12).map((item) => (
                <li
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold text-[#0B1220] dark:text-[#F4F7FB] truncate">
                      {item.word}{' '}
                      <span className="text-[12.5px] font-mono font-normal text-[#2563EB] dark:text-[#60A5FA]">
                        {item.phonetic}
                      </span>
                    </div>
                    <div className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate">
                      {item.meaningVi}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(item.savedToDeck)}
                    onClick={() => onSaveInboxItem(item)}
                    className={`min-h-[34px] px-3 rounded-lg text-[12.5px] font-semibold shrink-0 cursor-pointer ${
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
      </section>

      {/* FAQ Accordion */}
      <section className="border-t border-[var(--border-hairline)] bg-[#FAF9F5] dark:bg-[#0B101D]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
          <h2 className="font-display-serif text-[28px] sm:text-[32px] font-bold text-[#0B1220] dark:text-[#F4F7FB]">
            Câu hỏi thường gặp
          </h2>
          <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[16px] font-semibold text-[#0B1220] dark:text-[#F4F7FB]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-[14.5px] leading-[1.65] text-[#475569] dark:text-[#94A3B8]">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
