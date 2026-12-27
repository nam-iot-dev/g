import { AlertTriangle, Check, MessageCircle, Pencil, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { IdentifiedCandidate, SpeechSpeed, Wordbook } from '../types/card';
import { PronunciationControls } from './PronunciationControls';

interface ResultCardProps {
  card: IdentifiedCandidate;
  wordbooks: Wordbook[];
  alreadyInDeck: boolean;
  defaultSpeechSpeed: SpeechSpeed;
  onUpdateCandidate: (updated: IdentifiedCandidate) => void;
  onSave: (wordbookId: string) => void;
  onStartAiConversation?: () => void;
  matchedDexCode?: string | null;
  onOpenInDex?: () => void;
  onDismiss: () => void;
  onNoVoice: () => void;
  compactLayout?: boolean;
}

export function ResultCard({
  card,
  wordbooks,
  alreadyInDeck,
  defaultSpeechSpeed,
  onUpdateCandidate,
  onSave,
  onStartAiConversation,
  matchedDexCode,
  onOpenInDex,
  onDismiss,
  onNoVoice,
  compactLayout = false,
}: ResultCardProps) {
  const [imgError, setImgError] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftWord, setDraftWord] = useState(card.word);
  const [draftMeaning, setDraftMeaning] = useState(card.meaningVi);
  const [selectedWordbookId, setSelectedWordbookId] = useState<string>(
    card.wordbookId ?? wordbooks[0]?.id ?? 'wb-camera',
  );

  const isLowConfidence = card.confidence >= 0.5 && card.confidence < 0.7;
  const isModified =
    card.word !== card.originalWord || card.meaningVi !== card.originalMeaningVi;

  const handleOpenEdit = () => {
    setDraftWord(card.word);
    setDraftMeaning(card.meaningVi);
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    const cleanWord = draftWord.trim();
    const cleanMeaning = draftMeaning.trim();
    if (!cleanWord || !cleanMeaning) return;
    onUpdateCandidate({
      ...card,
      word: cleanWord,
      meaningVi: cleanMeaning,
    });
    setIsEditing(false);
  };

  const handleRestoreOriginal = () => {
    onUpdateCandidate({
      ...card,
      word: card.originalWord,
      meaningVi: card.originalMeaningVi,
    });
    setDraftWord(card.originalWord);
    setDraftMeaning(card.originalMeaningVi);
    setIsEditing(false);
  };

  return (
    <div
      className={`w-full mx-auto studio-card rounded-3xl p-4 sm:p-6 ${
        compactLayout ? 'max-w-lg' : 'max-w-[920px]'
      }`}
    >
      <div
        className={
          compactLayout
            ? 'space-y-4'
            : 'grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 items-start'
        }
      >
        <div className={compactLayout ? '' : 'md:col-span-5'}>
          <div
            className={`w-full ${
              compactLayout ? 'aspect-[4/3]' : 'aspect-square'
            } rounded-2xl overflow-hidden bg-[#F1F5F9] dark:bg-[#0F172A] border border-[var(--border-hairline)]`}
          >
            {!imgError ? (
              <img
                src={card.imageUrl}
                alt={`Ảnh chụp ${card.word}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] text-[16px]">
                {card.word}
              </div>
            )}
          </div>
        </div>
        <div className={compactLayout ? 'space-y-4' : 'md:col-span-7 space-y-4'}>

      <div className="flex items-center justify-between gap-2 text-[13px] font-medium">
        <span
          className={
            alreadyInDeck
              ? 'text-[#059669] dark:text-[#34D399] font-semibold'
              : 'text-[#2563EB] dark:text-[#60A5FA] font-semibold'
          }
        >
          {alreadyInDeck ? 'Đã lưu trong danh sách từ vựng' : 'Từ vựng mới từ ảnh chụp'}
        </span>
        {matchedDexCode && onOpenInDex && (
          <button
            type="button"
            onClick={onOpenInDex}
            className="text-[#2563EB] dark:text-[#60A5FA] hover:underline font-semibold cursor-pointer"
          >
            Xem từ đã lưu
          </button>
        )}
      </div>

      {isLowConfidence && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#FEF3C7] dark:bg-[#291D0B] border border-[#D97706]/30 text-[#D97706] dark:text-[#FBBF24] text-[15px]">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Có thể chưa đúng</span>
          </span>
        </div>
      )}

      {isEditing ? (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="edit-result-word"
              className="block text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
            >
              Từ tiếng Anh
            </label>
            <input
              id="edit-result-word"
              type="text"
              value={draftWord}
              onChange={(e) => setDraftWord(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[18px] font-semibold focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <label
              htmlFor="edit-result-meaning"
              className="block text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] mb-1"
            >
              Nghĩa tiếng Việt
            </label>
            <input
              id="edit-result-meaning"
              type="text"
              value={draftMeaning}
              onChange={(e) => setDraftMeaning(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveEdit}
              className="duo-btn-blue min-h-[44px] px-4 py-2 rounded-xl text-[15px] font-semibold cursor-pointer"
            >
              Lưu sửa
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="duo-btn-surface min-h-[44px] px-4 py-2 rounded-xl text-[15px] font-medium cursor-pointer"
            >
              Hủy
            </button>
            {isModified && (
              <button
                type="button"
                onClick={handleRestoreOriginal}
                className="min-h-[44px] px-3 py-2 text-[14px] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Khôi phục bản gốc</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-display-serif text-[30px] font-bold leading-tight text-[#0F172A] dark:text-[#F1F5F9]">
              {card.word}
            </h2>
            <button
              type="button"
              onClick={handleOpenEdit}
              aria-label="Sửa từ và nghĩa"
              className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              <span>Sửa</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[17px] font-mono text-[#2563EB] dark:text-[#60A5FA] font-medium">
              {card.phonetic}
            </span>
            <PronunciationControls
              word={card.word}
              defaultSpeed={defaultSpeechSpeed}
              onNoVoice={onNoVoice}
            />
          </div>

          <p className="text-[20px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
            {card.meaningVi}
          </p>

          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1">
            <p className="text-[17px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
              {card.exampleEn}
            </p>
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
              {card.exampleVi}
            </p>
          </div>
        </div>
      )}

      {wordbooks.length > 0 && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <label
            htmlFor="capture-wordbook-select"
            className="text-[15px] text-[#64748B] dark:text-[#94A3B8] shrink-0"
          >
            Sổ từ:
          </label>
          <select
            id="capture-wordbook-select"
            value={selectedWordbookId}
            onChange={(e) => setSelectedWordbookId(e.target.value)}
            className="min-h-[44px] flex-1 px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] [color-scheme:light] dark:[color-scheme:dark]"
          >
            {wordbooks.map((wb) => (
              <option key={wb.id} value={wb.id}>
                {wb.nameVi}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => onSave(selectedWordbookId)}
          disabled={alreadyInDeck || isEditing}
          className={`flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl text-[15px] font-bold flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
            alreadyInDeck
              ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-not-allowed'
              : 'duo-btn-blue cursor-pointer disabled:opacity-50'
          }`}
        >
          {alreadyInDeck && <Check className="w-5 h-5 shrink-0" aria-hidden="true" />}
          <span className="whitespace-nowrap">
            {alreadyInDeck ? 'Đã lưu từ này' : 'Lưu từ này'}
          </span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          className="duo-btn-surface min-h-[48px] min-w-[96px] px-4 py-2.5 rounded-2xl text-[15px] font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#2563EB]"
        >
          Bỏ qua
        </button>
      </div>

      {onStartAiConversation && !isEditing && (
        <button
          type="button"
          onClick={onStartAiConversation}
          className="duo-btn-surface w-full min-h-[48px] px-4 py-2.5 rounded-2xl text-[15px] font-semibold flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-xl bg-[#F7F7F5] dark:bg-[#0F172A] overflow-hidden flex items-center justify-center shrink-0">
            <img
              src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain scale-110 dark:hidden"
            />
            <img
              src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain scale-110 hidden dark:block"
            />
          </span>
          <MessageCircle className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
          <span className="truncate">Trò chuyện cùng Lumi về &ldquo;{card.word}&rdquo;</span>
        </button>
      )}
        </div>
      </div>
    </div>
  );
}
