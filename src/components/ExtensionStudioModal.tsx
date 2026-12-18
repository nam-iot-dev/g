import {
  BookmarkCheck,
  Check,
  Chrome,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Plus,
  RefreshCw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  DefinedWordResult,
  ExtensionInboxItem,
  IdentifiedCandidate,
  SpeechSpeed,
  VocabCard,
  Wordbook,
} from '../types/card';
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
  onNoVoice: () => void;
}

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
  onNoVoice,
}: ExtensionStudioModalProps) {
  const [copiedToken, setCopiedToken] = useState(false);
  const [selectedWord, setSelectedWord] = useState<string>('momentum');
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
        exampleVi: 'Ngữ cảnh từ trang web mẫu eJOY',
        synonyms: [],
      });
    } finally {
      setSimLoading(false);
    }
  };

  useEffect(() => {
    if (open && !simResult) {
      void handleInspectWord('momentum', DEMO_ARTICLE_PARAGRAPHS[0].en);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const isSimSaved = simResult ? isCardInDeck(cards, simResult.word, 'en') : false;
  const pendingInbox = inboxItems.filter((item) => !item.savedToDeck);

  const handleCopyToken = async () => {
    if (!syncToken) return;
    try {
      await navigator.clipboard.writeText(syncToken);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      // Fallback ignored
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
      exampleEn: simResult.exampleEn || DEMO_ARTICLE_PARAGRAPHS[0].en,
      exampleVi: simResult.exampleVi || DEMO_ARTICLE_PARAGRAPHS[0].vi,
      synonyms: simResult.synonyms,
      imageUrl: '',
      confidence: 1,
      originalWord: simResult.word,
      originalMeaningVi: simResult.meaningVi || '',
      wordbookId: targetWordbookId,
      sourceType: 'extension',
      sourceTitle: 'LinguaLens eJOY Extension',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-studio-title"
      className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-2xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <header className="px-5 py-4 bg-[#0F172A] dark:bg-[#111827] border-b border-[var(--border-hairline)] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center shrink-0">
              <Chrome className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="ext-studio-title"
                className="font-display-serif text-[19px] sm:text-[21px] font-bold leading-tight truncate"
              >
                LinguaLens eJOY Chrome Extension (MV3)
              </h2>
              <p className="text-[13px] text-[#D1D5DB] truncate">
                Tra từ bôi đen trên mọi trang web, xem YouTube song ngữ &amp; đồng bộ 1 chạm về Sổ từ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Extension Studio"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[#D1D5DB] hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Live eJOY Web Highlighter Simulator */}
          <div className="lg:col-span-7 space-y-4">
            <div className="studio-card p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] uppercase tracking-[0.06em] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Mô phỏng bôi đen tra từ trực tiếp</span>
                </span>
                <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                  Bấm vào bất kỳ từ nào bên dưới
                </span>
              </div>

              <div className="rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] p-4 space-y-3 text-[15px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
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
                              : 'hover:bg-[#1D4ED8]/15 hover:text-[#2563EB] dark:hover:text-[#60A5FA]'
                          }`}
                        >
                          {part}
                        </button>
                      );
                    })}
                  </p>
                ))}
              </div>

              {/* Simulated Extension Floating Card */}
              <div className="rounded-xl border border-[#2563EB]/35 bg-[#FFFFFF] dark:bg-[#111827] p-4 space-y-3">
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
                    <button
                      type="button"
                      onClick={() =>
                        speakEnglishWord(
                          simResult?.word || selectedWord,
                          defaultSpeechSpeed === 'slow' ? 0.78 : 1,
                          { onError: onNoVoice },
                          'US',
                        )
                      }
                      className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] text-[12px] font-bold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                      <span>US</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        speakEnglishWord(
                          simResult?.word || selectedWord,
                          defaultSpeechSpeed === 'slow' ? 0.78 : 1,
                          { onError: onNoVoice },
                          'UK',
                        )
                      }
                      className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] text-[12px] font-bold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                      <span>UK</span>
                    </button>
                  </div>
                </div>

                {simResult?.exampleEn && (
                  <div className="rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 text-[13px] space-y-0.5">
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
                    className="min-h-[38px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] [color-scheme:light] dark:[color-scheme:dark]"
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

          {/* Right: Download ZIP, Sync Key, Captured Inbox */}
          <div className="lg:col-span-5 space-y-4">
            {/* Step 1: Download & Install */}
            <div className="studio-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  1. Cài đặt lên Chrome / Edge
                </h3>
                <span className="text-[12px] font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  MV3 · v3.0
                </span>
              </div>

              <a
                href="/api/extension/download.zip"
                download="lingualens-ejoy-extension.zip"
                className="min-h-[44px] w-full px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tải LinguaLens Extension (.zip)</span>
              </a>

              <ol className="text-[13px] text-[#64748B] dark:text-[#94A3B8] space-y-1.5 list-decimal list-inside">
                <li>Giải nén tệp <code className="font-mono text-[12px]">lingualens-ejoy-extension.zip</code>.</li>
                <li>Mở <code className="font-mono text-[12px]">chrome://extensions</code> và bật <strong>Developer mode</strong>.</li>
                <li>Nhấn <strong>Load unpacked</strong> và chọn thư mục vừa giải nén.</li>
              </ol>
            </div>

            {/* Step 2: Sync Token */}
            <div className="studio-card p-4 space-y-3">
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
                Dán mã này vào popup của Extension để mọi từ bạn bôi đen trên web tự động đồng bộ về tài khoản LinguaLens.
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
                  className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] font-mono text-[12px] text-[#0F172A] dark:text-[#F1F5F9]"
                />
                <button
                  type="button"
                  disabled={!syncToken}
                  onClick={() => void handleCopyToken()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#0F172A] dark:bg-[#1E293B] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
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
            <div className="studio-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Từ vừa lưu từ Extension ({pendingInbox.length})
                </h3>
                {pendingInbox.length > 0 && (
                  <button
                    type="button"
                    onClick={onSaveAllInboxItems}
                    className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    Lưu tất cả vào Sổ từ
                  </button>
                )}
              </div>

              {inboxItems.length === 0 ? (
                <p className="p-4 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                  Chưa có từ nào gửi về từ Chrome Extension. Bôi đen một từ trên trang web bất kỳ và nhấn &ldquo;Lưu vào LinguaLens&rdquo;.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-hairline)] max-h-48 overflow-y-auto">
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
  );
}
