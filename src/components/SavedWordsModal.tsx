import { BookMarked, Camera, Film, Search, Trash2, Volume2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { SpeechSpeed, VocabCard } from '../types/card';
import { speakEnglishWord } from '../utils/speech';

interface SavedWordsModalProps {
  open: boolean;
  cards: VocabCard[];
  focusedCardId?: string | null;
  defaultSpeechSpeed: SpeechSpeed;
  onClose: () => void;
  onDeleteCard: (cardId: string) => void;
  onNoVoice: () => void;
}

export function SavedWordsModal({
  open,
  cards,
  focusedCardId = null,
  defaultSpeechSpeed,
  onClose,
  onDeleteCard,
  onNoVoice,
}: SavedWordsModalProps) {
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'camera' | 'video'>('all');
  const [slowMode, setSlowMode] = useState(defaultSpeechSpeed === 'slow');
  const [selectedId, setSelectedId] = useState<string | null>(focusedCardId);

  useEffect(() => {
    setSelectedId(focusedCardId);
  }, [focusedCardId, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((card) => {
      if (sourceFilter === 'camera' && card.sourceType && card.sourceType !== 'camera') {
        return false;
      }
      if (sourceFilter === 'video' && card.sourceType !== 'video') {
        return false;
      }
      if (!q) return true;
      return (
        card.word.toLowerCase().includes(q) ||
        card.meaningVi.toLowerCase().includes(q) ||
        (card.exampleEn || '').toLowerCase().includes(q)
      );
    });
  }, [cards, query, sourceFilter]);

  const focusedCard = useMemo(
    () => (selectedId ? cards.find((c) => c.id === selectedId) ?? null : null),
    [cards, selectedId],
  );

  if (!open) return null;

  const rate = slowMode ? 0.68 : 0.95;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-words-title"
      className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[88dvh] rounded-2xl bg-white dark:bg-[#111827] border border-[var(--border-hairline)] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <BookMarked className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="saved-words-title"
                className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate"
              >
                Từ vựng đã lưu ({cards.length})
              </h2>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate">
                Xem lại từ bạn đã chụp từ khung cảnh hoặc lưu khi xem video.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSlowMode((v) => !v)}
              aria-pressed={slowMode}
              className={`min-h-[36px] px-2.5 rounded-lg border text-[12px] font-semibold tabular-nums cursor-pointer transition-colors ${
                slowMode
                  ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              {slowMode ? '0.7x Chậm' : '1.0x Chuẩn'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng danh sách từ đã lưu"
              className="min-w-[38px] min-h-[38px] rounded-xl border border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm từ tiếng Anh hoặc nghĩa tiếng Việt..."
              aria-label="Tìm từ đã lưu"
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'camera', label: 'Từ ảnh chụp', icon: Camera },
                { id: 'video', label: 'Từ video', icon: Film },
              ] as const
            ).map((opt) => {
              const Icon = 'icon' in opt ? opt.icon : null;
              const active = sourceFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSourceFilter(opt.id)}
                  aria-pressed={active}
                  className={`min-h-[34px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white dark:bg-[#111827] border border-[var(--border-hairline)] text-[#475569] dark:text-[#94A3B8] hover:border-[#2563EB]/50'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {focusedCard && (
            <div className="rounded-xl border border-[#2563EB]/35 bg-[#EFF6FF]/60 dark:bg-[#0F172A] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  {focusedCard.imageUrl ? (
                    <img
                      src={focusedCard.imageUrl}
                      alt={focusedCard.word}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[var(--border-hairline)]"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-[#2563EB]/12 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center font-display-serif text-[20px] font-bold uppercase shrink-0">
                      {focusedCard.word.slice(0, 2)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display-serif text-[26px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                        {focusedCard.word}
                      </span>
                      {focusedCard.phonetic && (
                        <span className="text-[14px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                          {focusedCard.phonetic}
                        </span>
                      )}
                    </div>
                    <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#E5E7EB] mt-0.5">
                      {focusedCard.meaningVi}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    speakEnglishWord(focusedCard.word, rate, { onError: onNoVoice })
                  }
                  aria-label={`Đọc to từ ${focusedCard.word}`}
                  className="min-h-[40px] px-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Đọc to</span>
                </button>
              </div>

              {focusedCard.exampleEn && (
                <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {focusedCard.exampleEn}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        speakEnglishWord(focusedCard.exampleEn, rate, { onError: onNoVoice })
                      }
                      aria-label="Đọc câu ví dụ"
                      className="min-w-[34px] min-h-[34px] rounded-lg border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {focusedCard.exampleVi && (
                    <p className="text-[14px] text-[#475569] dark:text-[#94A3B8]">
                      {focusedCard.exampleVi}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {filteredCards.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {cards.length === 0 ? 'Bạn chưa lưu từ nào' : 'Không tìm thấy từ phù hợp'}
              </p>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                {cards.length === 0
                  ? 'Hãy chụp một khung cảnh hoặc chạm vào phụ đề khi xem video để lưu từ mới.'
                  : 'Thử từ khóa khác hoặc chuyển bộ lọc nguồn.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A]">
              {filteredCards.map((card) => {
                const isSelected = card.id === selectedId;
                return (
                  <div
                    key={card.id}
                    className={`p-3.5 flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-[#EFF6FF]/70 dark:bg-[#1E293B]/60' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(card.id);
                        speakEnglishWord(card.word, rate, { onError: onNoVoice });
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      {card.imageUrl ? (
                        <img
                          src={card.imageUrl}
                          alt={card.word}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-lg object-cover shrink-0 border border-[var(--border-hairline)]"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-white dark:bg-[#111827] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center font-display-serif text-[14px] font-bold uppercase shrink-0">
                          {card.word.slice(0, 2)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {card.word}
                          </span>
                          {card.phonetic && (
                            <span className="text-[13px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                              {card.phonetic}
                            </span>
                          )}
                        </div>
                        <p className="text-[14px] text-[#475569] dark:text-[#94A3B8] truncate">
                          {card.meaningVi}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakEnglishWord(card.word, rate, { onError: onNoVoice })}
                        aria-label={`Nghe phát âm ${card.word}`}
                        className="min-w-[38px] min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#2563EB] dark:text-[#60A5FA] hover:border-[#2563EB] flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCard(card.id)}
                        aria-label={`Xóa từ ${card.word}`}
                        className="min-w-[38px] min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8] hover:text-[#E11D48] dark:hover:text-[#FB7185] hover:border-[#E11D48]/50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
