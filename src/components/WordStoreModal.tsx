import { BookMarked, Check, Volume2, X } from 'lucide-react';
import { useMemo } from 'react';
import { WORD_STORE_PACKS } from '../data/wordStoreData';
import type { SpeechSpeed, VocabCard, WordStorePack } from '../types/card';
import { speakEnglishWord } from '../utils/speech';
import { getPackInstallStatus } from '../utils/wordStoreLogic';

interface WordStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  cards: VocabCard[];
  defaultSpeechSpeed: SpeechSpeed;
  onInstallPack: (pack: WordStorePack) => void;
  onNoVoice: () => void;
}

export function WordStoreModal({
  isOpen,
  onClose,
  cards,
  defaultSpeechSpeed,
  onInstallPack,
  onNoVoice,
}: WordStoreModalProps) {
  const packStatuses = useMemo(
    () =>
      WORD_STORE_PACKS.map((pack) => ({
        pack,
        status: getPackInstallStatus(pack, cards),
      })),
    [cards],
  );

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wordstore-title"
      className="fixed inset-0 z-50 bg-[#0F172A]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-3xl max-h-[90dvh] bg-[#F8FAFC] dark:bg-[#090D16] rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 bg-[#FFFFFF] dark:bg-[#111827] border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              <BookMarked className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="wordstore-title"
                className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
              >
                Kho bộ từ vựng Hualolend
              </h2>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                Thêm nhanh bộ từ chọn lọc kèm phiên âm, cụm từ đi kèm và ví dụ vào Sổ từ.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Kho bộ từ"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {packStatuses.map(({ pack, status }) => {
            const pct = Math.round((status.installedCount / Math.max(1, status.total)) * 100);
            return (
              <section key={pack.id} className="studio-card overflow-hidden">
                <div className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#2563EB] dark:text-[#60A5FA]">
                        {pack.level} · {pack.categoryVi} · {pack.items.length} từ
                      </div>
                      <h3 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {pack.titleVi}
                      </h3>
                      <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                        {pack.subtitleVi}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={status.allInstalled}
                      onClick={() => onInstallPack(pack)}
                      className={`min-h-[42px] px-4 py-2 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 shrink-0 transition-colors whitespace-nowrap ${
                        status.allInstalled
                          ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                          : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                      }`}
                    >
                      {status.allInstalled ? (
                        <>
                          <Check className="w-4 h-4" aria-hidden="true" />
                          <span>Đã lưu đủ</span>
                        </>
                      ) : (
                        <span>Thêm +{status.remainingCount} từ</span>
                      )}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                      <span>Tiến độ trong Sổ từ</span>
                      <span className="tabular-nums font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                        {status.installedCount}/{status.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#1F2937] overflow-hidden">
                      <div
                        className="h-full bg-[#059669] dark:bg-[#34D399] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] divide-y sm:divide-y-0 sm:grid sm:grid-cols-2 divide-[var(--border-hairline)]">
                  {pack.items.slice(0, 4).map((item, idx) => (
                    <div
                      key={item.word}
                      className={`px-4 py-2.5 flex items-center justify-between gap-2 ${
                        idx >= 2 ? 'sm:border-t sm:border-[var(--border-hairline)]' : ''
                      } ${idx % 2 === 1 ? 'sm:border-l sm:border-[var(--border-hairline)]' : ''}`}
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                          {item.word}{' '}
                          <span className="font-mono text-[13px] font-normal text-[#64748B] dark:text-[#94A3B8]">
                            {item.phonetic}
                          </span>
                        </div>
                        <div className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate">
                          {item.meaningVi}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speakEnglishWord(
                            item.word,
                            defaultSpeechSpeed === 'slow' ? 0.72 : 1,
                            { onError: onNoVoice },
                          )
                        }
                        aria-label={`Nghe phát âm ${item.word}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
