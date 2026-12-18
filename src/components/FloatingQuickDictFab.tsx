import { BookMarked, Check, Search, Volume2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { DefinedWordResult, IdentifiedCandidate, SpeechSpeed, VocabCard, Wordbook } from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { getWordIpa } from '../utils/ipaLookup';
import { defineWordFast } from '../utils/quickDefineClient';
import { playCorrectSfx, playTapSfx } from '../utils/sfx';
import { speakEnglishWord, type EnglishAccent } from '../utils/speech';

interface FloatingQuickDictFabProps {
  cards: VocabCard[];
  wordbooks: Wordbook[];
  defaultSpeechSpeed: SpeechSpeed;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onNoVoice: () => void;
}

const QUICK_CHIPS = ['resilient', 'posture', 'habit', 'distraction', 'collaborate'];

export function FloatingQuickDictFab({
  cards,
  wordbooks,
  defaultSpeechSpeed,
  open: controlledOpen,
  onOpenChange,
  onSaveVocabToDeck,
  onNoVoice,
}: FloatingQuickDictFabProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    setInternalOpen(resolved);
    onOpenChange?.(resolved);
  };
  const [query, setQuery] = useState('');
  const [accent, setAccent] = useState<EnglishAccent>('US');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DefinedWordResult | null>(null);
  const [targetWordbookId, setTargetWordbookId] = useState<string>(
    wordbooks.find((w) => w.id === 'wb-video')?.id ?? wordbooks[0]?.id ?? 'wb-camera',
  );

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setOpen((prev) => !prev);
      } else if (ev.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      if (detail?.open) setOpen(false);
    };
    window.addEventListener('lingualens:cinema-player', handler);
    return () => window.removeEventListener('lingualens:cinema-player', handler);
  });

  const speechRate = defaultSpeechSpeed === 'slow' ? 0.75 : 1;

  const isSaved = useMemo(
    () => (result ? isCardInDeck(cards, result.word, 'en') : false),
    [cards, result],
  );

  const runLookup = async (rawTerm: string) => {
    const clean = rawTerm.replace(/^[^A-Za-z]+|[^A-Za-z'\s-]+$/g, '').trim();
    if (!clean) return;
    playTapSfx();
    setQuery(clean);
    setLoading(true);
    const resolved = await defineWordFast({
      word: clean,
      contextSentence: clean,
      onOptimistic: (opt) => {
        setResult(opt);
        speakEnglishWord(opt.word, speechRate, { onError: () => undefined }, accent);
      },
    });
    setResult(resolved);
    setLoading(false);
    speakEnglishWord(resolved.word, speechRate, { onError: () => undefined }, accent);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-start justify-center p-4 pt-16 sm:pt-24"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Từ điển tra nhanh Aa"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[80dvh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] p-5 space-y-4 shadow-[0_24px_60px_rgba(15,23,42,0.28)]"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#2563EB] text-white font-[family-name:var(--font-display)] font-bold text-[16px] flex items-center justify-center shrink-0">
              Aa
            </span>
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                Từ điển nhanh
              </h2>
              <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                Tra IPA, nghe US/UK &amp; lưu vào Sổ từ (⌘K)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Đóng từ điển nhanh"
            className="min-w-[38px] min-h-[38px] rounded-xl text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLookup(query);
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="global-quick-dict-input" className="sr-only">
              Nhập từ hoặc cụm từ tiếng Anh cần tra
            </label>
            <input
              id="global-quick-dict-input"
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Gõ từ cần tra (vd: resilient)..."
              className="w-full min-h-[44px] pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-2 focus:outline-[#2563EB]"
            />
          </div>
          <button
            type="submit"
            disabled={!query.trim() || loading}
            className="min-h-[44px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-[14px] font-semibold cursor-pointer shrink-0 transition-colors"
          >
            {loading ? '...' : 'Tra'}
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void runLookup(chip)}
              className="px-2.5 py-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] hover:bg-[#2563EB]/10 text-[#0F172A] dark:text-[#F1F5F9] hover:text-[#2563EB] dark:hover:text-[#60A5FA] text-[13px] font-medium cursor-pointer transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        {result && (
          <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#1E293B] p-4 space-y-3 border border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-[family-name:var(--font-display)] text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {result.word}
                </span>
                <span className="text-[14px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                  {result.phonetic || getWordIpa(result.word)}
                </span>
                {result.partOfSpeech && (
                  <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    · {result.partOfSpeech}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                {(['US', 'UK'] as const).map((acc) => (
                  <button
                    key={acc}
                    type="button"
                    onClick={() => {
                      setAccent(acc);
                      speakEnglishWord(result.word, speechRate, { onError: onNoVoice }, acc);
                    }}
                    className={`min-h-[32px] px-2.5 rounded-lg border text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      accent === acc
                        ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                        : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{acc}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    speakEnglishWord(result.word, 0.65, { onError: onNoVoice }, accent)
                  }
                  className="min-h-[32px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8] cursor-pointer"
                >
                  Chậm
                </button>
              </div>
            </div>

            <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {result.meaningVi}
            </p>

            {result.exampleEn && (
              <div className="text-[14px] space-y-0.5 pt-2 border-t border-[var(--border-hairline)]">
                <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  {result.exampleEn}
                </p>
                {result.exampleVi && (
                  <p className="text-[#64748B] dark:text-[#94A3B8]">{result.exampleVi}</p>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <label htmlFor="fab-wordbook-select" className="sr-only">
                Chọn sổ từ
              </label>
              <select
                id="fab-wordbook-select"
                value={targetWordbookId}
                onChange={(e) => setTargetWordbookId(e.target.value)}
                className="min-h-[40px] flex-1 min-w-0 px-2.5 py-1 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] [color-scheme:light] dark:[color-scheme:dark]"
              >
                {wordbooks.map((wb) => (
                  <option key={wb.id} value={wb.id}>
                    Sổ: {wb.nameVi}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isSaved}
                onClick={() => {
                  playCorrectSfx();
                  onSaveVocabToDeck({
                    lang: 'en',
                    word: result.word,
                    phonetic: result.phonetic || getWordIpa(result.word),
                    partOfSpeech: result.partOfSpeech,
                    meaningVi: result.meaningVi,
                    exampleEn: result.exampleEn,
                    exampleVi: result.exampleVi,
                    collocations: result.collocations,
                    synonyms: result.synonyms,
                    imageUrl: '',
                    confidence: 1,
                    originalWord: result.word,
                    originalMeaningVi: result.meaningVi,
                    wordbookId: targetWordbookId,
                    sourceType: 'lookup',
                    sourceTitle: 'Từ điển nhanh Aa',
                  });
                }}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isSaved
                    ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                    : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                }`}
              >
                {isSaved ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Đã lưu</span>
                  </>
                ) : (
                  <>
                    <BookMarked className="w-4 h-4" aria-hidden="true" />
                    <span>Lưu thẻ (+15 XP)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
