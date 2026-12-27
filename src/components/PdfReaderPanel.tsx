import {
  BookmarkCheck,
  BookOpenText,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Plus,
  Sparkles,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  DefinedWordResult,
  IdentifiedCandidate,
  SpeechSpeed,
  VocabCard,
  Wordbook,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { defineWordFast } from '../utils/quickDefineClient';
import { speakEnglishWord } from '../utils/speech';

interface PdfParagraph {
  en: string;
  vi: string;
}

interface PdfKeyVocab {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  level: string;
  exampleEn: string;
  exampleVi: string;
}

interface PdfExtractResponse {
  titleEn: string;
  summaryVi: string;
  paragraphs: PdfParagraph[];
  keyVocab: PdfKeyVocab[];
}

interface PdfReaderPanelProps {
  open: boolean;
  mode?: 'modal' | 'page';
  onClose: () => void;
  cards: VocabCard[];
  wordbooks: Wordbook[];
  defaultSpeechSpeed: SpeechSpeed;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onSaveBatchCards?: (candidates: IdentifiedCandidate[]) => void;
  onNoVoice: () => void;
  onNotifyInfo: (text: string) => void;
}

const MAX_PDF_BYTES = 2.5 * 1024 * 1024;

export function PdfReaderPanel({
  open,
  mode = 'modal',
  onClose,
  cards,
  wordbooks,
  defaultSpeechSpeed,
  onSaveVocabToDeck,
  onSaveBatchCards,
  onNoVoice,
  onNotifyInfo,
}: PdfReaderPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [pastedText, setPastedText] = useState('');
  const [fileName, setFileName] = useState('');
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [docData, setDocData] = useState<PdfExtractResponse | null>(null);
  const [viDisplayMode, setViDisplayMode] = useState<'show' | 'blur' | 'hide'>('show');

  const [selectedWord, setSelectedWord] = useState('');
  const [wordLoading, setWordLoading] = useState(false);
  const [wordResult, setWordResult] = useState<DefinedWordResult | null>(null);
  const [targetWordbookId, setTargetWordbookId] = useState<string>(
    wordbooks.find((w) => w.id === 'wb-reading')?.id ?? wordbooks[0]?.id ?? 'wb-video',
  );

  useEffect(() => {
    if (!open || mode !== 'modal') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, mode, onClose]);

  if (!open && mode === 'modal') return null;

  const speechRate = defaultSpeechSpeed === 'slow' ? 0.78 : 1;

  const runExtract = async (payload: { fileName: string; dataUrl?: string; text?: string }) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/pdf-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as Partial<PdfExtractResponse> & {
        message?: string;
      };
      if (!res.ok) {
        setErrorMsg(json.message || 'Không trích xuất được tài liệu này. Hãy thử lại.');
        return;
      }
      const next: PdfExtractResponse = {
        titleEn: String(json.titleEn || payload.fileName || 'Tài liệu tiếng Anh'),
        summaryVi: String(json.summaryVi || ''),
        paragraphs: Array.isArray(json.paragraphs) ? json.paragraphs : [],
        keyVocab: Array.isArray(json.keyVocab) ? json.keyVocab : [],
      };
      if (next.paragraphs.length === 0) {
        setErrorMsg('Không tìm thấy đoạn văn tiếng Anh phù hợp trong tài liệu này.');
        return;
      }
      setDocData(next);
      setWordResult(null);
      setSelectedWord('');
    } catch {
      setErrorMsg('Không kết nối được máy chủ Hualolend để xử lý tài liệu.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectedFile = (file: File | null | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
    const isText = file.type.startsWith('text/') || lower.endsWith('.txt') || lower.endsWith('.md');

    if (!isPdf && !isText) {
      setErrorMsg('Hỗ trợ tệp .PDF (tối đa 2.5 MB), .TXT hoặc .MD.');
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setErrorMsg('Tệp vượt quá giới hạn 2.5 MB. Hãy chọn tài liệu ngắn hơn.');
      return;
    }

    setFileName(file.name);
    setErrorMsg('');

    const reader = new FileReader();
    reader.onerror = () => {
      setErrorMsg('Không đọc được tệp đã chọn.');
    };

    if (isPdf) {
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result.startsWith('data:application/pdf;base64,')) {
          setErrorMsg('Định dạng dữ liệu PDF không hợp lệ.');
          return;
        }
        void runExtract({ fileName: file.name, dataUrl: result });
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result.trim() : '';
        if (text.length < 30) {
          setErrorMsg('Nội dung tệp văn bản quá ngắn (cần tối thiểu 30 ký tự).');
          return;
        }
        void runExtract({ fileName: file.name, text });
      };
      reader.readAsText(file, 'utf-8');
    }
  };

  const handlePasteSubmit = () => {
    const clean = pastedText.trim();
    if (clean.length < 30) {
      setErrorMsg('Hãy dán đoạn văn bản tiếng Anh dài ít nhất 30 ký tự.');
      return;
    }
    setFileName('Văn bản dán trực tiếp');
    void runExtract({ fileName: 'Văn bản tiếng Anh', text: clean });
  };

  const handleLookupWord = async (rawToken: string, sentence: string) => {
    const cleaned = rawToken.replace(/[^a-zA-Z'-]/g, '').trim();
    if (!cleaned) return;
    setSelectedWord(cleaned);
    setWordLoading(true);
    try {
      const def = await defineWordFast({ word: cleaned, contextSentence: sentence });
      setWordResult(def);
    } catch {
      setWordResult({
        word: cleaned,
        phonetic: '',
        partOfSpeech: 'từ vựng',
        meaningVi: 'Không tra được nghĩa lúc này.',
        exampleEn: sentence,
        exampleVi: '',
        synonyms: [],
      });
    } finally {
      setWordLoading(false);
    }
  };

  const buildCandidateFromVocab = (item: PdfKeyVocab): IdentifiedCandidate => ({
    lang: 'en',
    word: item.word,
    phonetic: item.phonetic || '',
    partOfSpeech: item.partOfSpeech || '',
    meaningVi: item.meaningVi || 'Từ vựng mới',
    exampleEn: item.exampleEn || '',
    exampleVi: item.exampleVi || '',
    synonyms: [],
    imageUrl: '',
    confidence: 1,
    originalWord: item.word,
    originalMeaningVi: item.meaningVi || '',
    wordbookId: targetWordbookId,
    sourceType: 'reading',
    sourceTitle: docData?.titleEn || 'Hualolend PDF Reader',
  });

  const handleSaveActiveWord = () => {
    if (!wordResult) return;
    onSaveVocabToDeck({
      lang: 'en',
      word: wordResult.word,
      phonetic: wordResult.phonetic || '',
      partOfSpeech: wordResult.partOfSpeech || '',
      meaningVi: wordResult.meaningVi || 'Từ vựng mới',
      exampleEn: wordResult.exampleEn || '',
      exampleVi: wordResult.exampleVi || '',
      synonyms: wordResult.synonyms,
      imageUrl: '',
      confidence: 1,
      originalWord: wordResult.word,
      originalMeaningVi: wordResult.meaningVi || '',
      wordbookId: targetWordbookId,
      sourceType: 'reading',
      sourceTitle: docData?.titleEn || 'Hualolend PDF Reader',
    });
  };

  const handleSaveAllKeyVocab = () => {
    if (!docData) return;
    const unsaved = docData.keyVocab.filter((item) => !isCardInDeck(cards, item.word, 'en'));
    if (unsaved.length === 0) {
      onNotifyInfo('Tất cả từ vựng trọng tâm đã có trong Sổ từ của bạn.');
      return;
    }
    const candidates = unsaved.map(buildCandidateFromVocab);
    if (onSaveBatchCards) {
      onSaveBatchCards(candidates);
    } else {
      candidates.forEach((c) => onSaveVocabToDeck(c));
    }
  };

  const activeWordSaved = wordResult ? isCardInDeck(cards, wordResult.word, 'en') : false;

  const isPage = mode === 'page';

  const innerHeader = isPage ? (
    <header className="space-y-2 pb-4 border-b border-[var(--border-hairline)]">
      <p className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
        Đọc hiểu song ngữ · PDF, TXT &amp; MD
      </p>
      <h1
        id="pdf-reader-title"
        className="font-display-serif text-[28px] sm:text-[34px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
      >
        PDF &amp; Document Reader
      </h1>
      <p className="text-[15.5px] text-[#64748B] dark:text-[#94A3B8] max-w-2xl">
        Tải lên tài liệu tiếng Anh hoặc dán văn bản để đọc song ngữ, làm mờ nghĩa tiếng Việt, bấm tra từng từ và lưu trọn bộ từ vựng CEFR.
      </p>
    </header>
  ) : (
    <header className="px-5 py-4 bg-[#0F172A] text-white border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center shrink-0">
          <FileText className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2
            id="pdf-reader-title"
            className="font-display-serif text-[19px] sm:text-[21px] font-bold leading-tight truncate"
          >
            Hualolend PDF &amp; Document Reader
          </h2>
          <p className="text-[13px] text-[#CBD5E1] truncate">
            Đọc tài liệu song ngữ Anh – Việt, bấm tra từng từ &amp; trích xuất từ vựng CEFR bằng AI
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng PDF Reader"
        className="min-w-[40px] min-h-[40px] rounded-xl text-[#CBD5E1] hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
      >
        <X className="w-5 h-5" aria-hidden="true" />
      </button>
    </header>
  );

  const innerContent = (
    <div className={isPage ? 'space-y-6 pt-6' : 'p-4 sm:p-5 overflow-y-auto space-y-5 flex-1'}>
          {!docData ? (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div
                  role="tablist"
                  aria-label="Nguồn tài liệu"
                  className="inline-flex p-1 rounded-xl bg-[#0F172A]/[0.05] dark:bg-white/[0.06] border border-[var(--border-hairline)] gap-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === 'file'}
                    onClick={() => {
                      setInputMode('file');
                      setErrorMsg('');
                    }}
                    className={`min-h-[36px] px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      inputMode === 'file'
                        ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Tải PDF / TXT</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === 'paste'}
                    onClick={() => {
                      setInputMode('paste');
                      setErrorMsg('');
                    }}
                    className={`min-h-[36px] px-3.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      inputMode === 'paste'
                        ? 'bg-white dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <BookOpenText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Dán văn bản</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-[13px]">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">Lưu vào:</span>
                  <select
                    aria-label="Chọn sổ từ lưu từ PDF"
                    value={targetWordbookId}
                    onChange={(e) => setTargetWordbookId(e.target.value)}
                    className="min-h-[36px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    {wordbooks.map((wb) => (
                      <option key={wb.id} value={wb.id}>
                        {wb.nameVi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {inputMode === 'file' ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    handleSelectedFile(e.dataTransfer.files?.[0]);
                  }}
                  className={`studio-card rounded-3xl p-8 sm:p-10 text-center space-y-4 border-2 border-dashed transition-colors ${
                    dragging
                      ? 'border-[#2563EB] bg-[#2563EB]/5'
                      : 'border-[var(--border-hairline)]'
                  }`}
                >
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center">
                    {loading ? (
                      <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-7 h-7" aria-hidden="true" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {loading
                        ? `Đang phân tích & dịch "${fileName}"...`
                        : 'Kéo thả tệp PDF, TXT hoặc MD vào đây'}
                    </h3>
                    <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                      Hỗ trợ PDF tiếng Anh tối đa 2.5 MB. AI sẽ tách đoạn song ngữ và rút trích từ vựng CEFR.
                    </p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                    className="hidden"
                    onChange={(e) => {
                      handleSelectedFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Chọn tệp từ máy tính</span>
                  </button>
                </div>
              ) : (
                <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-3">
                  <textarea
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Dán đoạn báo, email, tài liệu học thuật hoặc trích đoạn sách tiếng Anh (ít nhất 30 ký tự)..."
                    rows={8}
                    className="w-full rounded-2xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] p-3.5 text-[14.5px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                      {pastedText.trim().length} / 12.000 ký tự
                    </span>
                    <button
                      type="button"
                      disabled={loading || pastedText.trim().length < 30}
                      onClick={handlePasteSubmit}
                      className="min-h-[42px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{loading ? 'Đang tạo bản đọc...' : 'Tạo bản đọc song ngữ'}</span>
                    </button>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 px-4 py-3 text-[13.5px] font-medium text-[#DC2626] dark:text-[#FCA5A5]"
                >
                  {errorMsg}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Bilingual Document Reader */}
              <div className="lg:col-span-8 space-y-4">
                <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
                    <div className="min-w-0 space-y-1">
                      <span className="text-[11px] font-mono font-bold text-[#2563EB] dark:text-[#60A5FA] uppercase tracking-wider">
                        Bản đọc song ngữ · {docData.paragraphs.length} đoạn
                      </span>
                      <h3 className="font-display-serif text-[21px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                        {docData.titleEn}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setViDisplayMode((m) => (m === 'show' ? 'blur' : m === 'blur' ? 'hide' : 'show'))
                        }
                        className="min-h-[34px] px-3 rounded-lg border border-[var(--border-hairline)] hover:border-[#2563EB] text-[12.5px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {viDisplayMode === 'hide' ? (
                          <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {viDisplayMode === 'show'
                            ? 'Song ngữ'
                            : viDisplayMode === 'blur'
                              ? 'Mờ tiếng Việt'
                              : 'Chỉ tiếng Anh'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDocData(null);
                          setWordResult(null);
                          setSelectedWord('');
                          setErrorMsg('');
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-[#0F172A] dark:bg-[#1E293B] hover:bg-[#2563EB] text-white text-[12.5px] font-semibold cursor-pointer transition-colors"
                      >
                        Đổi tài liệu
                      </button>
                    </div>
                  </div>

                  {docData.summaryVi && (
                    <div className="rounded-xl bg-[#2563EB]/[0.07] border border-[#2563EB]/20 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#1E3A8A] dark:text-[#BFDBFE]">
                      <strong className="font-bold">Tóm tắt AI: </strong>
                      {docData.summaryVi}
                    </div>
                  )}

                  <div className="space-y-4 pt-1">
                    {docData.paragraphs.map((para, pIdx) => (
                      <article
                        key={pIdx}
                        className="rounded-xl bg-white dark:bg-[#111827] border border-[var(--border-hairline)] p-3.5 sm:p-4 space-y-2"
                      >
                        <p className="text-[15.5px] leading-7 text-[#0F172A] dark:text-[#F1F5F9]">
                          {para.en.split(/(\s+)/).map((tok, tIdx) => {
                            const cleaned = tok.replace(/[^a-zA-Z'-]/g, '');
                            if (!cleaned) return <span key={tIdx}>{tok}</span>;
                            const active = cleaned.toLowerCase() === selectedWord.toLowerCase();
                            return (
                              <button
                                key={tIdx}
                                type="button"
                                onClick={() => void handleLookupWord(cleaned, para.en)}
                                className={`px-0.5 rounded transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#2563EB] text-white font-semibold'
                                    : 'hover:bg-[#2563EB]/15 hover:text-[#2563EB] dark:hover:text-[#60A5FA]'
                                }`}
                              >
                                {tok}
                              </button>
                            );
                          })}
                        </p>

                        {viDisplayMode !== 'hide' && para.vi && (
                          <p
                            className={`text-[13.5px] leading-relaxed text-[#475569] dark:text-[#CBD5E1] border-l-2 border-[#2563EB] pl-3 transition-[filter] duration-150 ${
                              viDisplayMode === 'blur' ? 'blur-[4px] hover:blur-none cursor-pointer' : ''
                            }`}
                          >
                            {para.vi}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Word Inspector + Key CEFR Vocabulary */}
              <div className="lg:col-span-4 space-y-4">
                <div className="studio-card rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Tra từ nhanh
                    </h4>
                    <select
                      aria-label="Chọn sổ từ lưu từ"
                      value={targetWordbookId}
                      onChange={(e) => setTargetWordbookId(e.target.value)}
                      className="min-h-[30px] px-2 rounded-lg border border-[var(--border-hairline)] bg-[#F7F7F5] dark:bg-[#090D16] text-[12px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] [color-scheme:light] dark:[color-scheme:dark]"
                    >
                      {wordbooks.map((wb) => (
                        <option key={wb.id} value={wb.id}>
                          {wb.nameVi}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!selectedWord ? (
                    <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                      Bấm vào bất kỳ từ tiếng Anh nào trong tài liệu để xem phiên âm, nghe phát âm và lưu vào Sổ từ.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9] break-words">
                            {wordResult?.word || selectedWord}
                          </div>
                          {wordResult?.phonetic && (
                            <div className="text-[13px] font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                              {wordResult.phonetic}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            speakEnglishWord(wordResult?.word || selectedWord, speechRate, {
                              onError: onNoVoice,
                            })
                          }
                          aria-label="Nghe phát âm"
                          className="min-w-[34px] min-h-[34px] rounded-lg border border-[var(--border-hairline)] hover:border-[#2563EB] flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Volume2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                        </button>
                      </div>

                      <p className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {wordLoading ? 'Đang tra nghĩa...' : wordResult?.meaningVi}
                      </p>

                      {wordResult?.exampleEn && (
                        <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8] italic">
                          &ldquo;{wordResult.exampleEn}&rdquo;
                        </p>
                      )}

                      <button
                        type="button"
                        disabled={wordLoading || activeWordSaved || !wordResult}
                        onClick={handleSaveActiveWord}
                        className={`min-h-[38px] w-full px-3 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          activeWordSaved
                            ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399]'
                            : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                        }`}
                      >
                        {activeWordSaved ? (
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
                  )}
                </div>

                {docData.keyVocab.length > 0 && (
                  <div className="studio-card rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                      <h4 className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        Từ vựng CEFR ({docData.keyVocab.length})
                      </h4>
                      <button
                        type="button"
                        onClick={handleSaveAllKeyVocab}
                        className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                      >
                        Lưu tất cả
                      </button>
                    </div>

                    <ul className="divide-y divide-[var(--border-hairline)] max-h-80 overflow-y-auto">
                      {docData.keyVocab.map((item) => {
                        const saved = isCardInDeck(cards, item.word, 'en');
                        return (
                          <li
                            key={item.word}
                            className="px-4 py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                  {item.word}
                                </span>
                                <span className="text-[10.5px] font-mono font-bold text-[#2563EB] dark:text-[#60A5FA]">
                                  {item.level}
                                </span>
                              </div>
                              <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                                {item.meaningVi}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={saved}
                              onClick={() => onSaveVocabToDeck(buildCandidateFromVocab(item))}
                              className={`min-h-[30px] px-2.5 rounded-lg text-[12px] font-semibold shrink-0 cursor-pointer ${
                                saved
                                  ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399]'
                                  : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                              }`}
                            >
                              {saved ? 'Đã lưu' : 'Lưu'}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
    </div>
  );

  if (isPage) {
    return (
      <section
        aria-labelledby="pdf-reader-title"
        className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-4rem)] max-w-[1280px] mx-auto px-4 py-6 md:px-8 md:py-9"
      >
        {innerHeader}
        {innerContent}
      </section>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-reader-title"
      className="fixed inset-0 z-50 bg-[#0F172A]/72 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-3xl border border-[var(--border-hairline)] bg-[#F7F7F5] dark:bg-[#090D16] shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {innerHeader}
        {innerContent}
      </div>
    </div>
  );
}
