import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Layers,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DexDetailTab,
  DexDossier,
  IdentifiedCandidate,
  SpeakingEvaluation,
  SpeechSpeed,
  VocabCard,
  Wordbook,
  WritingFeedbackResult,
} from '../types/card';
import { formatCardDate, isCardInDeck } from '../utils/deckLogic';
import {
  classifyDexHabitat,
  formatDexNumber,
  getDexHabitatLabelVi,
  loadDexDossierFromCache,
  saveDexDossierToCache,
} from '../utils/dexLogic';
import { getWordIpa } from '../utils/ipaLookup';
import { playCorrectSfx, playTapSfx } from '../utils/sfx';
import { evaluateSpeakingAccuracy } from '../utils/speakingDiff';
import { speakEnglishWord, stopSpeaking } from '../utils/speech';
import { CartoonStickerStage } from './CartoonStickerStage';
import {
  getCardMasteryTier,
  getMasteryLabelVi,
  resolveCardWordbookId,
} from '../utils/wordbookLogic';
import { CaptureConversationPanel } from './CaptureConversationPanel';
import { PronunciationControls } from './PronunciationControls';

interface CardDetailViewProps {
  card: VocabCard;
  wordbooks: Wordbook[];
  defaultSpeechSpeed: SpeechSpeed;
  dexNumber?: number;
  allCards?: VocabCard[];
  initialDetailTab?: DexDetailTab;
  onPrevCard?: () => void;
  onNextCard?: () => void;
  onSaveRelatedWord?: (candidate: IdentifiedCandidate) => void;
  onRecordSpeakingPractice?: () => void;
  onBack: () => void;
  onUpdateCard: (updated: VocabCard) => void;
  onDelete: (cardId: string) => void;
  onNoVoice: () => void;
  onExploreVideoForWord?: (word: string) => void;
}

export function CardDetailView({
  card,
  wordbooks,
  defaultSpeechSpeed,
  dexNumber,
  allCards,
  initialDetailTab = 'profile',
  onPrevCard,
  onNextCard,
  onSaveRelatedWord,
  onRecordSpeakingPractice,
  onBack,
  onUpdateCard,
  onDelete,
  onNoVoice,
  onExploreVideoForWord,
}: CardDetailViewProps) {
  const [activeTab, setActiveTab] = useState<DexDetailTab>(initialDetailTab);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [imageViewMode, setImageViewMode] = useState<'cartoon' | 'original'>('cartoon');
  const [isEditing, setIsEditing] = useState(false);
  const [draftWord, setDraftWord] = useState(card.word);
  const [draftMeaning, setDraftMeaning] = useState(card.meaningVi);
  const [draftNotes, setDraftNotes] = useState(card.notes ?? '');
  const [hideMeaningForQuiz, setHideMeaningForQuiz] = useState(false);

  // AI Dex Dossier state
  const [dossier, setDossier] = useState<DexDossier | null>(() =>
    loadDexDossierFromCache(card.word),
  );
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState<string | null>(null);

  // Quick pronunciation / dictation / sentence drill state
  const [isListeningWord, setIsListeningWord] = useState(false);
  const [spokenEval, setSpokenEval] = useState<SpeakingEvaluation | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [dictationInput, setDictationInput] = useState('');
  const [dictationEval, setDictationEval] = useState<SpeakingEvaluation | null>(null);
  const [sentenceInput, setSentenceInput] = useState('');
  const [sentenceLoading, setSentenceLoading] = useState(false);
  const [sentenceResult, setSentenceResult] = useState<WritingFeedbackResult | null>(null);
  const [sentenceError, setSentenceError] = useState<string | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recRef = useRef<any>(null);

  const cardsPool = allCards ?? [card];
  const speechRate = defaultSpeechSpeed === 'slow' ? 0.65 : 0.95;

  // Reset per-card state smoothly when navigating Prev / Next across Dex entries
  useEffect(() => {
    setImgError(false);
    setImageViewMode('cartoon');
    setIsEditing(false);
    setDraftWord(card.word);
    setDraftMeaning(card.meaningVi);
    setDraftNotes(card.notes ?? '');
    setHideMeaningForQuiz(false);
    setDossier(loadDexDossierFromCache(card.word));
    setDossierError(null);
    setSpokenEval(null);
    setMicNote(null);
    setDictationInput('');
    setDictationEval(null);
    setSentenceInput('');
    setSentenceResult(null);
    setSentenceError(null);
    return () => {
      stopSpeaking();
      try {
        recRef.current?.stop();
      } catch {
        // Ignore cleanup stop errors
      }
    };
  }, [card.id, card.word, card.meaningVi, card.notes]);

  useEffect(() => {
    setActiveTab(initialDetailTab);
  }, [initialDetailTab, card.id]);

  const fetchDexDossier = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = loadDexDossierFromCache(card.word);
        if (cached) {
          setDossier(cached);
          return;
        }
      }
      setDossierLoading(true);
      setDossierError(null);
      try {
        const res = await fetch('/api/dex-enrich', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            word: card.word,
            meaningVi: card.meaningVi,
            contextSentence: card.exampleEn,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.usageGuideVi) {
          setDossierError(
            typeof data?.message === 'string' && data.message
              ? data.message
              : 'Chưa tải được dữ liệu Dex AI lúc này.',
          );
          setDossierLoading(false);
          return;
        }

        const nextDossier: DexDossier = {
          word: card.word,
          phonetic: String(data.phonetic || card.phonetic || getWordIpa(card.word)),
          partOfSpeech: String(data.partOfSpeech || card.partOfSpeech || ''),
          usageGuideVi: String(data.usageGuideVi || ''),
          funFactVi: String(data.funFactVi || ''),
          wordFamily: Array.isArray(data.wordFamily) ? data.wordFamily : [],
          realLifeSituations: Array.isArray(data.realLifeSituations)
            ? data.realLifeSituations
            : [],
          confusables: Array.isArray(data.confusables) ? data.confusables : [],
          collocations: Array.isArray(data.collocations) ? data.collocations : [],
          synonyms: Array.isArray(data.synonyms) ? data.synonyms : [],
          updatedAt: String(data.updatedAt || new Date().toISOString()),
        };
        setDossier(nextDossier);
        saveDexDossierToCache(card.word, nextDossier);

        // Enrich card collocations/synonyms gently if missing
        const needsCol = (!card.collocations || card.collocations.length === 0) && nextDossier.collocations.length > 0;
        const needsSyn = (!card.synonyms || card.synonyms.length === 0) && nextDossier.synonyms.length > 0;
        const needsPos = !card.partOfSpeech && Boolean(nextDossier.partOfSpeech);
        if (needsCol || needsSyn || needsPos) {
          onUpdateCard({
            ...card,
            partOfSpeech: card.partOfSpeech || nextDossier.partOfSpeech || undefined,
            collocations: needsCol ? nextDossier.collocations : card.collocations,
            synonyms: needsSyn ? nextDossier.synonyms : card.synonyms,
          });
        }
      } catch {
        setDossierError('Mất kết nối mạng khi gọi phân tích Dex AI.');
      } finally {
        setDossierLoading(false);
      }
    },
    [card, onUpdateCard],
  );

  useEffect(() => {
    if (activeTab === 'ai-dex' && !dossier && !dossierLoading && !dossierError) {
      void fetchDexDossier(false);
    }
  }, [activeTab, dossier, dossierLoading, dossierError, fetchDexDossier]);

  const hasOriginal = Boolean(card.originalWord && card.originalMeaningVi);
  const isModified =
    hasOriginal &&
    (card.word !== card.originalWord || card.meaningVi !== card.originalMeaningVi);

  const handleSaveEdit = () => {
    const cleanWord = draftWord.trim();
    const cleanMeaning = draftMeaning.trim();
    if (!cleanWord || !cleanMeaning) return;

    onUpdateCard({
      ...card,
      originalWord: card.originalWord ?? card.word,
      originalMeaningVi: card.originalMeaningVi ?? card.meaningVi,
      word: cleanWord,
      meaningVi: cleanMeaning,
      notes: draftNotes.trim() || undefined,
    });
    setIsEditing(false);
  };

  const handleRestore = () => {
    if (!card.originalWord || !card.originalMeaningVi) return;
    onUpdateCard({
      ...card,
      word: card.originalWord,
      meaningVi: card.originalMeaningVi,
    });
    setDraftWord(card.originalWord);
    setDraftMeaning(card.originalMeaningVi);
    setIsEditing(false);
  };

  const handleTogglePronunciationMic = () => {
    if (isListeningWord) {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListeningWord(false);
      return;
    }

    const SpeechRecCtor =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setMicNote('Trình duyệt chưa hỗ trợ micro. Hãy thử luyện viết bên tab Luyện nhanh.');
      return;
    }

    setMicNote(null);
    stopSpeaking();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec = new (SpeechRecCtor as any)();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev: { results: { 0: { 0: { transcript: string } } } }) => {
        const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) {
          const targetPhrase = card.exampleEn || card.word;
          const res = evaluateSpeakingAccuracy(targetPhrase, transcript);
          setSpokenEval(res);
          setMicNote(`Bạn vừa nói: "${transcript}"`);
          if (res.score >= 70) {
            playCorrectSfx();
            onRecordSpeakingPractice?.();
          }
        }
      };
      rec.onerror = () => {
        setMicNote('Chưa nghe rõ giọng của bạn. Thử nói gần micro hơn nhé.');
        setIsListeningWord(false);
      };
      rec.onend = () => setIsListeningWord(false);
      recRef.current = rec;
      setIsListeningWord(true);
      rec.start();
    } catch {
      setIsListeningWord(false);
    }
  };

  const handleCheckDictation = () => {
    const clean = dictationInput.trim();
    if (!clean) return;
    const expected = card.exampleEn.trim() || card.word;
    const result = evaluateSpeakingAccuracy(expected, clean);
    setDictationEval(result);
    if (result.score >= 80) {
      playCorrectSfx();
    } else {
      playTapSfx();
    }
  };

  const handleCheckSentenceWithAi = async () => {
    const clean = sentenceInput.trim();
    if (clean.length < 4) return;
    setSentenceLoading(true);
    setSentenceError(null);
    try {
      const res = await fetch('/api/check-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentence: clean, targetWord: card.word }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data?.score !== 'number') {
        setSentenceError(
          typeof data?.message === 'string' && data.message
            ? data.message
            : 'Chưa chấm được câu này lúc này.',
        );
        setSentenceLoading(false);
        return;
      }
      setSentenceResult(data as WritingFeedbackResult);
      playCorrectSfx();
    } catch {
      setSentenceError('Mất kết nối mạng khi kiểm tra câu.');
    } finally {
      setSentenceLoading(false);
    }
  };

  const masteryTier = getCardMasteryTier(card);
  const currentWordbookId = resolveCardWordbookId(card);
  const habitatId = classifyDexHabitat(card);
  const habitatLabel = getDexHabitatLabelVi(habitatId);
  const formattedDexNo = dexNumber ? formatDexNumber(dexNumber) : null;

  return (
    <section
      aria-labelledby="detail-word-heading"
      className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-3rem)] px-4 py-4 md:px-8 md:py-6 space-y-4"
    >
      {/* Top Inspector Navigation Bar */}
      <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] min-w-[44px] px-3 py-2 -ml-2 rounded-xl inline-flex items-center gap-2 text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[15px] font-semibold cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          <span>Quay lại Dex</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            {formattedDexNo ? (
              <span className="font-mono font-bold text-[#2563EB] dark:text-[#60A5FA] mr-1.5">
                {formattedDexNo}
              </span>
            ) : null}
            {habitatLabel} · {getMasteryLabelVi(masteryTier)} · {formatCardDate(card.addedAt)}
          </span>

          {(onPrevCard || onNextCard) && (
            <div className="inline-flex items-center gap-1 ml-1">
              <button
                type="button"
                disabled={!onPrevCard}
                onClick={onPrevCard}
                aria-label="Mẫu Dex trước"
                className="min-w-[40px] min-h-[40px] rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] disabled:opacity-35 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!onNextCard}
                onClick={onNextCard}
                aria-label="Mẫu Dex tiếp theo"
                className="min-w-[40px] min-h-[40px] rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] disabled:opacity-35 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Multi-Functional Dex Mode Switcher */}
      <div className="max-w-3xl mx-auto">
        <div
          role="tablist"
          aria-label="Chức năng Dex cho mẫu vật"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-3xl bg-[#F1F5F9] dark:bg-[#111827] border border-[var(--border-hairline)] shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => setActiveTab('profile')}
            className={`min-h-[42px] px-3 py-2 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'profile'
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Hồ sơ Dex</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ai-dex'}
            onClick={() => setActiveTab('ai-dex')}
            className={`min-h-[42px] px-3 py-2 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'ai-dex'
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Mở rộng &amp; Tiến hóa</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lumi-chat'}
            onClick={() => setActiveTab('lumi-chat')}
            className={`min-h-[42px] px-3 py-2 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'lumi-chat'
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Hỏi đáp Lumi</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'drill'}
            onClick={() => setActiveTab('drill')}
            className={`min-h-[42px] px-3 py-2 rounded-xl text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'drill'
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Luyện nhanh</span>
          </button>
        </div>
      </div>

      {/* TAB 1: HỒ SƠ MẪU VẬT (Profile, Photo, Audio, Mic Check, Notes, Edit) */}
      {activeTab === 'profile' && (
        <div className="max-w-3xl mx-auto studio-card rounded-3xl shadow-sm p-5 sm:p-6 space-y-5">
          <div className={card.imageUrl ? 'grid grid-cols-1 md:grid-cols-12 gap-5 items-start' : ''}>
            {card.imageUrl ? (
              <div className="md:col-span-5">
                {!imgError ? (
                  <CartoonStickerStage
                    word={card.word}
                    meaningVi={card.meaningVi}
                    objectPhotoUrl={card.imageUrl}
                    originalPhotoUrl={card.imageUrl}
                    viewMode={imageViewMode}
                    onChangeViewMode={setImageViewMode}
                    aspectClass="aspect-square"
                    originalPipLabel="Ảnh gốc"
                  />
                ) : (
                  <CartoonStickerStage
                    word={card.word}
                    meaningVi={card.meaningVi}
                    viewMode="cartoon"
                    onChangeViewMode={setImageViewMode}
                    aspectClass="aspect-square"
                    originalPipLabel="Ảnh gốc"
                  />
                )}
              </div>
            ) : null}

            <div className={card.imageUrl ? 'md:col-span-7 space-y-4' : 'space-y-4'}>
              {isEditing ? (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="detail-edit-word"
                      className="block text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                    >
                      Từ tiếng Anh
                    </label>
                    <input
                      id="detail-edit-word"
                      type="text"
                      value={draftWord}
                      onChange={(e) => setDraftWord(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[18px] font-semibold focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="detail-edit-meaning"
                      className="block text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                    >
                      Nghĩa tiếng Việt
                    </label>
                    <input
                      id="detail-edit-meaning"
                      type="text"
                      value={draftMeaning}
                      onChange={(e) => setDraftMeaning(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="detail-edit-notes"
                      className="block text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
                    >
                      Ghi chú thực địa (cách nhớ từ)
                    </label>
                    <textarea
                      id="detail-edit-notes"
                      rows={2}
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder="Ví dụ: Gợi nhớ từ hoàn cảnh gặp từ này..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="duo-btn-blue min-h-[44px] px-5 py-2 rounded-2xl text-[15px] font-semibold cursor-pointer"
                    >
                      Lưu sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="duo-btn-surface min-h-[44px] px-4 py-2 rounded-2xl text-[15px] font-medium cursor-pointer"
                    >
                      Hủy
                    </button>
                    {isModified && (
                      <button
                        type="button"
                        onClick={handleRestore}
                        className="min-h-[44px] px-3 py-2 text-[14px] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        <span>Khôi phục bản gốc</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h1
                        id="detail-word-heading"
                        className="font-display-serif text-[32px] font-bold leading-tight text-[#0F172A] dark:text-[#F1F5F9]"
                      >
                        {card.word}
                      </h1>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftWord(card.word);
                        setDraftMeaning(card.meaningVi);
                        setDraftNotes(card.notes ?? '');
                        setIsEditing(true);
                      }}
                      aria-label="Sửa thẻ"
                      className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                      <span>Sửa</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[17px] font-mono text-[#2563EB] dark:text-[#60A5FA] font-semibold">
                        {card.phonetic || getWordIpa(card.word)}
                      </span>
                      {card.partOfSpeech && (
                        <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8] font-medium">
                          · {card.partOfSpeech}
                        </span>
                      )}
                    </div>
                    <PronunciationControls
                      word={card.word}
                      defaultSpeed={defaultSpeechSpeed}
                      onNoVoice={onNoVoice}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    {hideMeaningForQuiz ? (
                      <button
                        type="button"
                        onClick={() => setHideMeaningForQuiz(false)}
                        className="min-h-[44px] px-4 py-2 rounded-xl border border-[#2563EB]/35 bg-[#2563EB]/8 text-[#2563EB] dark:text-[#60A5FA] text-[15px] font-semibold cursor-pointer"
                      >
                        Chạm để hiện nghĩa
                      </button>
                    ) : (
                      <p className="text-[20px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                        {card.meaningVi}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setHideMeaningForQuiz((v) => !v)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] text-[14px] cursor-pointer shrink-0 transition-colors"
                    >
                      {hideMeaningForQuiz ? 'Hiện nghĩa' : 'Tự nhẩm'}
                    </button>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[17px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                        {card.exampleEn}
                      </p>
                      {card.exampleEn && (
                        <button
                          type="button"
                          onClick={() =>
                            speakEnglishWord(card.exampleEn, speechRate, { onError: onNoVoice })
                          }
                          aria-label="Nghe câu ví dụ"
                          className="min-w-[36px] min-h-[36px] rounded-lg border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                      {card.exampleVi}
                    </p>
                  </div>

                  {/* Quick inline Mic Speaking Check */}
                  <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Kiểm tra phát âm câu mẫu
                      </span>
                      <button
                        type="button"
                        onClick={handleTogglePronunciationMic}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isListeningWord
                            ? 'bg-[#E11D48] text-white'
                            : 'border border-[#2563EB]/35 bg-[#2563EB]/8 text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/15'
                        }`}
                      >
                        {isListeningWord ? (
                          <>
                            <MicOff className="w-4 h-4" aria-hidden="true" />
                            <span>Dừng nghe</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4" aria-hidden="true" />
                            <span>Đọc thử câu mẫu</span>
                          </>
                        )}
                      </button>
                    </div>
                    {micNote && (
                      <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">{micNote}</p>
                    )}
                    {spokenEval && (
                      <div className="flex flex-wrap items-center gap-2 text-[14px]">
                        <span
                          className={`font-bold tabular-nums ${
                            spokenEval.score >= 70
                              ? 'text-[#059669] dark:text-[#34D399]'
                              : 'text-[#D97706] dark:text-[#FBBF24]'
                          }`}
                        >
                          Độ khớp {spokenEval.score}%
                        </span>
                        <span className="text-[#64748B] dark:text-[#94A3B8]">·</span>
                        <div className="flex flex-wrap gap-1.5">
                          {spokenEval.tokens.map((tok, i) => (
                            <span
                              key={`${tok.expected}-${i}`}
                              className={
                                tok.matched
                                  ? 'text-[#059669] dark:text-[#34D399] font-semibold'
                                  : 'text-[#E11D48] dark:text-[#FB7185] underline decoration-dotted'
                              }
                            >
                              {tok.expected}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Collocations, Synonyms, Notes & Wordbook Assignment */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
            {card.collocations && card.collocations.length > 0 && (
              <div className="space-y-2">
                <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Cụm từ hay đi kèm (chạm để nghe)
                </p>
                <div className="flex flex-wrap gap-2">
                  {card.collocations.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => speakEnglishWord(col, speechRate, { onError: onNoVoice })}
                      className="min-h-[36px] px-3 py-1 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{col}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {card.synonyms && card.synonyms.length > 0 && (
              <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                Từ đồng nghĩa:{' '}
                <span className="text-[#0F172A] dark:text-[#F1F5F9] font-medium">
                  {card.synonyms.join(', ')}
                </span>
              </p>
            )}

            {card.notes && (
              <div className="p-3 rounded-xl bg-[#FEF3C7] dark:bg-[#291D0B] border border-[#D97706]/25 text-[15px] text-[#0F172A] dark:text-[#FDE68A]">
                <span className="font-semibold text-[#D97706] dark:text-[#FBBF24]">Ghi chú: </span>
                {card.notes}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <label
                  htmlFor="detail-wordbook-select"
                  className="text-[15px] text-[#64748B] dark:text-[#94A3B8] shrink-0"
                >
                  Sổ phân loại:
                </label>
                <select
                  id="detail-wordbook-select"
                  value={currentWordbookId}
                  onChange={(e) => onUpdateCard({ ...card, wordbookId: e.target.value })}
                  className="min-h-[42px] flex-1 px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] [color-scheme:light] dark:[color-scheme:dark]"
                >
                  {wordbooks.map((wb) => (
                    <option key={wb.id} value={wb.id}>
                      {wb.nameVi}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E11D48]/35 text-[#E11D48] dark:text-[#FB7185] hover:bg-[#E11D48]/8 text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Xóa mẫu khỏi Dex</span>
              </button>
            </div>

            <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center">
                  <img
                    src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
                    alt="Linh vật Lumi"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain scale-105 dark:hidden"
                  />
                  <img
                    src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
                    alt="Linh vật Lumi"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain scale-105 hidden dark:block"
                  />
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Lumi gợi ý bước tiếp theo cho &ldquo;{card.word}&rdquo;
                  </p>
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    Chat song ngữ với Lumi, mở rộng AI hoặc xem clip thực tế trên Hualo Video.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('lumi-chat')}
                  className="duo-btn-blue min-h-[42px] px-4 py-1.5 rounded-2xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Nói chuyện với Lumi</span>
                </button>
                {onExploreVideoForWord && (
                  <button
                    type="button"
                    onClick={() => onExploreVideoForWord(card.word)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#7C3AED]/30 bg-[#7C3AED]/10 hover:bg-[#7C3AED]/16 text-[#6D28D9] dark:text-[#C4B5FD] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Film className="w-4 h-4" aria-hidden="true" />
                    <span>Hualo Video</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ĐA NĂNG AI DEX (Word Family Evolution, Real-life Situations, Confusables, Fun Fact) */}
      {activeTab === 'ai-dex' && (
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="studio-card rounded-3xl shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Phân tích Dex chuyên sâu: {card.word}
                </h2>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  Mạng lưới tiến hóa từ vựng, tình huống giao tiếp thực tế và cặp từ dễ nhầm lẫn.
                </p>
              </div>
              <button
                type="button"
                disabled={dossierLoading}
                onClick={() => void fetchDexDossier(true)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>{dossierLoading ? 'Đang phân tích...' : 'Phân tích lại'}</span>
              </button>
            </div>

            {dossierLoading && !dossier ? (
              <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#2563EB]" aria-hidden="true" />
                <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                  AI đang xây dựng cây tiến hóa từ vựng &amp; tình huống thực tế cho &ldquo;{card.word}&rdquo;...
                </p>
              </div>
            ) : dossierError && !dossier ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-[15px] text-[#E11D48] dark:text-[#FB7185]">{dossierError}</p>
                <button
                  type="button"
                  onClick={() => void fetchDexDossier(true)}
                  className="duo-btn-blue min-h-[44px] px-5 py-2 rounded-2xl text-[14px] font-semibold cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : dossier ? (
              <div className="space-y-5">
                {/* Practical Guide & Field Fact */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1.5">
                    <p className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                      Cách dùng thực tế
                    </p>
                    <p className="text-[15px] text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                      {dossier.usageGuideVi}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1.5">
                    <p className="text-[13px] font-semibold text-[#D97706] dark:text-[#FBBF24]">
                      Góc khám phá Dex
                    </p>
                    <p className="text-[15px] text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                      {dossier.funFactVi}
                    </p>
                  </div>
                </div>

                {/* Word Family / Evolution Chain */}
                {dossier.wordFamily.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        Nhánh tiến hóa &amp; Gia đình từ ({dossier.wordFamily.length})
                      </h3>
                      <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                        Thu thập thêm từ liên quan vào Dex
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {dossier.wordFamily.map((rel) => {
                        const alreadyCollected = isCardInDeck(cardsPool, rel.word, 'en');
                        return (
                          <div
                            key={rel.word}
                            className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                  {rel.word}
                                </span>
                                <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                                  {rel.relationVi}
                                </span>
                              </div>
                              <p className="text-[13px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                                {rel.ipa} · {rel.partOfSpeech}
                              </p>
                              <p className="text-[14px] text-[#0F172A] dark:text-[#E5E7EB]">
                                {rel.meaningVi}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  speakEnglishWord(rel.word, speechRate, { onError: onNoVoice })
                                }
                                aria-label={`Nghe từ ${rel.word}`}
                                className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Nghe</span>
                              </button>

                              {onSaveRelatedWord && (
                                <button
                                  type="button"
                                  disabled={alreadyCollected}
                                  onClick={() => {
                                    playCorrectSfx();
                                    onSaveRelatedWord({
                                      lang: 'en',
                                      word: rel.word,
                                      phonetic: rel.ipa || getWordIpa(rel.word),
                                      partOfSpeech: rel.partOfSpeech,
                                      meaningVi: rel.meaningVi,
                                      exampleEn: `I also learned "${rel.word}" from "${card.word}".`,
                                      exampleVi: `Tôi học thêm "${rel.word}" từ nhánh của "${card.word}".`,
                                      imageUrl: '',
                                      confidence: 0.96,
                                      originalWord: rel.word,
                                      originalMeaningVi: rel.meaningVi,
                                      wordbookId: currentWordbookId,
                                      sourceType: 'lookup',
                                      sourceTitle: `Tiến hóa từ ${card.word}`,
                                    });
                                  }}
                                  className={`min-h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                                    alreadyCollected
                                      ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                                      : 'duo-btn-blue cursor-pointer'
                                  }`}
                                >
                                  {alreadyCollected ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Đã có trong Dex</span>
                                    </>
                                  ) : (
                                    <>
                                      <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Thu thập</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Real-life Scenarios */}
                {dossier.realLifeSituations.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Tình huống giao tiếp đời thực
                    </h3>
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] divide-y divide-[var(--border-hairline)]">
                      {dossier.realLifeSituations.map((sit, idx) => (
                        <div key={`${sit.situationVi}-${idx}`} className="p-3.5 flex items-start justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                              {sit.situationVi}
                            </p>
                            <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {sit.sentenceEn}
                            </p>
                            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                              {sit.sentenceVi}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              speakEnglishWord(sit.sentenceEn, speechRate, { onError: onNoVoice })
                            }
                            aria-label={`Nghe câu tình huống ${sit.situationVi}`}
                            className="min-w-[38px] min-h-[38px] rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Confusables */}
                {dossier.confusables.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Phân biệt dễ nhầm
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {dossier.confusables.map((conf) => (
                        <div
                          key={conf.word}
                          className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display-serif text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                              {conf.word}{' '}
                              <span className="text-[13px] font-mono font-normal text-[#2563EB] dark:text-[#60A5FA]">
                                {conf.ipa}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                speakEnglishWord(conf.word, speechRate, { onError: onNoVoice })
                              }
                              aria-label={`Nghe từ ${conf.word}`}
                              className="min-w-[34px] min-h-[34px] rounded-lg border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <p className="text-[14px] text-[#64748B] dark:text-[#D1D5DB]">
                            {conf.differenceVi}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* TAB 3: HỎI ĐÁP CÙNG LUMI (Live Bilingual Object Conversation Anytime) */}
      {activeTab === 'lumi-chat' && (
        <div className="max-w-3xl mx-auto">
          <CaptureConversationPanel
            embedded
            closeLabel="Về Hồ sơ"
            context={{
              mode: 'object',
              imageUrl: card.imageUrl || null,
              objectWord: card.word,
              meaningVi: card.meaningVi,
              exampleEn: card.exampleEn,
              wordbookId: currentWordbookId,
            }}
            cards={cardsPool}
            defaultSpeechSpeed={defaultSpeechSpeed}
            onSavePhraseToDeck={(candidate) => onSaveRelatedWord?.(candidate)}
            onRecordSpeakingPractice={() => onRecordSpeakingPractice?.()}
            onNoVoice={onNoVoice}
            onClose={() => setActiveTab('profile')}
          />
        </div>
      )}

      {/* TAB 4: LUYỆN NHANH ĐA NĂNG (Dictation Check + AI Sentence Grading) */}
      {activeTab === 'drill' && (
        <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Drill A: Listen & Type Example / Dictation */}
          <div className="studio-card rounded-3xl shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Nghe &amp; Chép chính tả
                </h2>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  Bấm nghe câu mẫu của &ldquo;{card.word}&rdquo; rồi gõ lại chính xác.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  speakEnglishWord(card.exampleEn || card.word, speechRate, {
                    onError: onNoVoice,
                  })
                }
                className="duo-btn-blue min-h-[42px] px-3.5 rounded-2xl text-[14px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Nghe câu</span>
              </button>
            </div>

            <label htmlFor="dex-dictation-input" className="sr-only">
              Gõ lại câu bạn vừa nghe
            </label>
            <textarea
              id="dex-dictation-input"
              rows={3}
              value={dictationInput}
              onChange={(e) => setDictationInput(e.target.value)}
              placeholder="Gõ lại câu tiếng Anh bạn nghe được..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
            />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!dictationInput.trim()}
                onClick={handleCheckDictation}
                className="duo-btn-blue min-h-[44px] px-5 py-2 rounded-2xl disabled:opacity-45 text-[14px] font-semibold cursor-pointer"
              >
                Kiểm tra chính tả
              </button>
              {dictationEval && (
                <span
                  className={`text-[15px] font-bold tabular-nums ${
                    dictationEval.score >= 80
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#D97706] dark:text-[#FBBF24]'
                  }`}
                >
                  Chính xác {dictationEval.score}%
                </span>
              )}
            </div>

            {dictationEval && (
              <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1.5">
                <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Đáp án chuẩn:
                </p>
                <div className="flex flex-wrap gap-1.5 text-[15px]">
                  {dictationEval.tokens.map((tok, i) => (
                    <span
                      key={`${tok.expected}-${i}`}
                      className={
                        tok.matched
                          ? 'text-[#059669] dark:text-[#34D399] font-semibold'
                          : 'text-[#E11D48] dark:text-[#FB7185] font-semibold underline decoration-dotted'
                      }
                    >
                      {tok.expected}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Drill B: Write Your Own Sentence & Get AI Native Upgrade */}
          <div className="studio-card rounded-3xl shadow-sm p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Tự đặt câu với &ldquo;{card.word}&rdquo;
              </h2>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                Viết 1 câu tự nhiên — AI sẽ chấm điểm, sửa lỗi và nâng cấp theo cách nói bản xứ.
              </p>
            </div>

            <label htmlFor="dex-sentence-input" className="sr-only">
              Đặt câu tiếng Anh với từ này
            </label>
            <textarea
              id="dex-sentence-input"
              rows={3}
              value={sentenceInput}
              onChange={(e) => setSentenceInput(e.target.value)}
              placeholder={`Ví dụ: I always keep my ${card.word} on the desk...`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
            />

            <button
              type="button"
              disabled={sentenceInput.trim().length < 4 || sentenceLoading}
              onClick={() => void handleCheckSentenceWithAi()}
              className="duo-btn-blue min-h-[44px] px-5 py-2 rounded-2xl disabled:opacity-45 text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {sentenceLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Đang chấm câu...</span>
                </>
              ) : (
                <>
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Chấm &amp; Nâng cấp câu</span>
                </>
              )}
            </button>

            {sentenceError && (
              <p className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">{sentenceError}</p>
            )}

            {sentenceResult && (
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                    Điểm: {sentenceResult.score}/10
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglishWord(sentenceResult.nativeUpgradeEn, speechRate, {
                        onError: onNoVoice,
                      })
                    }
                    className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Nghe câu chuẩn</span>
                  </button>
                </div>
                <p className="text-[14px] text-[#0F172A] dark:text-[#F1F5F9]">
                  <span className="font-semibold">Bản sửa: </span>
                  {sentenceResult.correctedEn}
                </p>
                <p className="text-[14px] text-[#2563EB] dark:text-[#60A5FA] font-medium">
                  <span className="font-semibold">Tự nhiên hơn: </span>
                  {sentenceResult.nativeUpgradeEn}
                </p>
                {sentenceResult.explanationVi && (
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    {sentenceResult.explanationVi}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] p-6 space-y-4 shadow-xl">
            <h2
              id="confirm-delete-title"
              className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              Xóa mẫu &ldquo;{card.word}&rdquo; khỏi Dex?
            </h2>
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Bạn có thể hoàn tác trong 5 giây ngay sau khi xóa.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="duo-btn-surface min-h-[44px] px-4 py-2 rounded-2xl text-[15px] font-medium cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  onDelete(card.id);
                }}
                className="duo-btn-red min-h-[44px] px-5 py-2 rounded-2xl text-[15px] font-semibold cursor-pointer"
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
