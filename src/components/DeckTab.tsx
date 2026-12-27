import {
  AlertCircle,
  BookMarked,
  BookOpen,
  BookPlus,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Eye,
  EyeOff,
  Film,
  Gamepad2,
  LayoutGrid,
  Layers,
  List,
  Loader2,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import { lookupLocalVideoGlossary } from '../data/videoGlossary';
import type {
  CardSourceType,
  DexDetailTab,
  DexDossier,
  DexHabitatId,
  DexHuntTarget,
  DexUnifiedEntry,
  DexViewMode,
  IdentifiedCandidate,
  MasteryTier,
  SortOrder,
  SpeechSpeed,
  VocabCard,
  WordStorePack,
  Wordbook,
} from '../types/card';
import { parseDeckBackupJson, serializeDeckBackupJson } from '../utils/backupLogic';
import { exportCardsToAnkiTsv, exportCardsToCsv, parseCsvToCards } from '../utils/csvLogic';
import { formatCardDate, isCardInDeck } from '../utils/deckLogic';
import { buildUnifiedDexSlots } from '../utils/dexCatalog';
import {
  assignDexIndices,
  classifyDexHabitat,
  DEX_HABITATS,
  formatDexNumber,
  getDexExplorerRank,
  getDexHabitatLabelVi,
  getDexHabitatStats,
  loadDexDossierFromCache,
  saveDexDossierToCache,
} from '../utils/dexLogic';
import { getWordIpa, lookupWordInstant } from '../utils/ipaLookup';
import { defineWordFast } from '../utils/quickDefineClient';
import { playCorrectSfx, playTapSfx } from '../utils/sfx';
import { speakEnglishWord, stopSpeaking, type EnglishAccent } from '../utils/speech';
import {
  filterCardsByWordbookAndMastery,
  getCardMasteryTier,
  getMasteryLabelVi,
  getWordbookMasteryBreakdown,
  resolveCardWordbookId,
} from '../utils/wordbookLogic';
import { CardDetailView } from './CardDetailView';
import { DexSilhouetteIcon } from './DexSilhouetteIcon';
import { WordStoreModal } from './WordStoreModal';

const PAGE_SIZE = 12;

interface SwipeableDeckRowProps {
  card: VocabCard;
  dexNumber: number;
  isSwiped: boolean;
  speechRate: number;
  onSetSwiped: (cardId: string | null) => void;
  onOpenDetail: (cardId: string, tab?: DexDetailTab) => void;
  onDelete: (cardId: string) => void;
  onNoVoice: () => void;
}

function getSourceLabelVi(card: VocabCard): string {
  if (card.sourceType === 'video') return 'Từ Video';
  if (card.sourceType === 'reading') return 'Từ Bài đọc';
  if (card.sourceType === 'extension') return 'Extension Web';
  if (card.sourceType === 'lookup') return 'Tra ngữ cảnh';
  if (card.sourceType === 'lesson') return 'Từ Bài học';
  if (card.sourceType === 'wordstore') return 'Kho bộ từ';
  if (card.sourceType === 'csv') return 'Nhập CSV';
  return 'Chụp thực tế';
}

function DexGridCard({
  card,
  dexNumber,
  speechRate,
  onOpenDetail,
  onNoVoice,
}: {
  card: VocabCard;
  dexNumber: number;
  speechRate: number;
  onOpenDetail: (cardId: string, tab?: DexDetailTab) => void;
  onNoVoice: () => void;
}) {
  const [imgError, setImgError] = useState(false);
  const masteryTier = getCardMasteryTier(card);
  const habitatLabel = getDexHabitatLabelVi(classifyDexHabitat(card));
  const dexCode = formatDexNumber(dexNumber);

  return (
    <article
      data-testid={`dex-card-${card.id}`}
      className="studio-card rounded-3xl shadow-xs overflow-hidden flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-md hover:border-[#2563EB]/45"
    >
      <button
        type="button"
        onClick={() => onOpenDetail(card.id, 'profile')}
        className="w-full text-left flex-1 flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB]"
      >
        <div className="relative w-full aspect-[16/10] bg-[#F1F5F9] dark:bg-[#0F172A] overflow-hidden border-b border-[var(--border-hairline)]">
          {!imgError && card.imageUrl ? (
            <img
              src={card.imageUrl}
              alt={card.word}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full px-4 flex flex-col items-center justify-center text-center bg-gradient-to-br from-[#F8FAFC] to-[#E2E8F0] dark:from-[#0F172A] dark:to-[#1E293B]">
              <span className="font-display-serif text-[28px] font-bold text-[#2563EB] dark:text-[#60A5FA] tracking-tight truncate max-w-full">
                {card.word}
              </span>
              <span className="text-[13px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                {card.phonetic || getWordIpa(card.word)}
              </span>
            </div>
          )}
        </div>

        <div className="p-3.5 space-y-1.5 flex-1">
          <div className="flex items-center justify-between gap-2 text-[12px] tabular-nums">
            <span className="font-mono font-bold text-[#2563EB] dark:text-[#60A5FA]">
              {dexCode}
            </span>
            <span
              className={`truncate ${
                masteryTier === 'mastered'
                  ? 'text-[#059669] dark:text-[#34D399] font-semibold'
                  : masteryTier === 'learning'
                    ? 'text-[#2563EB] dark:text-[#60A5FA] font-medium'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {getMasteryLabelVi(masteryTier)} · {habitatLabel}
            </span>
          </div>

          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
              {card.word}
            </h3>
            <span className="text-[13px] font-mono text-[#64748B] dark:text-[#94A3B8] truncate">
              {card.phonetic || getWordIpa(card.word)}
            </span>
          </div>

          <p className="text-[15px] text-[#475569] dark:text-[#D1D5DB] line-clamp-2 leading-snug">
            {card.meaningVi}
          </p>
        </div>
      </button>

      <div className="px-3 pb-3 pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => speakEnglishWord(card.word, speechRate, { onError: onNoVoice })}
          aria-label={`Nghe phát âm ${card.word}`}
          className="min-h-[38px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Nghe</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDetail(card.id, 'ai-dex')}
          className="min-h-[38px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
          <span>Tiến hóa</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDetail(card.id, 'lumi-chat')}
          className="min-h-[38px] flex-1 px-2.5 rounded-xl bg-[#2563EB]/10 hover:bg-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] hover:text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Lumi</span>
        </button>
      </div>
    </article>
  );
}

function SwipeableDeckRow({
  card,
  dexNumber,
  isSwiped,
  speechRate,
  onSetSwiped,
  onOpenDetail,
  onDelete,
  onNoVoice,
}: SwipeableDeckRowProps) {
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [imgError, setImgError] = useState(false);

  const REVEAL_WIDTH = 92;

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button[data-delete-action], button[data-audio-action]'))
      return;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null || startYRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dx) < 10) return;

    const base = isSwiped ? -REVEAL_WIDTH : 0;
    const nextOffset = Math.max(-REVEAL_WIDTH - 16, Math.min(0, base + dx));
    setDragOffset(nextOffset);
  };

  const handlePointerUp = () => {
    if (startXRef.current === null) return;
    const currentOffset = dragOffset !== 0 ? dragOffset : isSwiped ? -REVEAL_WIDTH : 0;
    if (currentOffset <= -44) {
      onSetSwiped(card.id);
    } else {
      onSetSwiped(null);
    }
    startXRef.current = null;
    startYRef.current = null;
    setDragOffset(0);
  };

  const translateX = dragOffset !== 0 ? dragOffset : isSwiped ? -REVEAL_WIDTH : 0;
  const isRevealed = translateX < 0;
  const masteryTier = getCardMasteryTier(card);

  return (
    <div
      data-testid={`deck-row-${card.id}`}
      className="relative overflow-hidden rounded-2xl shadow-xs border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827]"
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ transform: `translateX(${translateX}px)` }}
        className="relative z-10 bg-[#FFFFFF] dark:bg-[#111827] transition-transform duration-150 ease-out touch-pan-y flex items-center"
      >
        <button
          type="button"
          onClick={() => {
            if (isSwiped) {
              onSetSwiped(null);
              return;
            }
            onOpenDetail(card.id, 'profile');
          }}
          className="flex-1 min-w-0 min-h-[76px] p-3 pr-1 flex items-center gap-3 text-left hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/70 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB]"
        >
          <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F1F5F9] dark:bg-[#0F172A] shrink-0">
            {!imgError && card.imageUrl ? (
              <img
                src={card.imageUrl}
                alt={card.word}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-display-serif text-[17px] font-bold text-[#2563EB] dark:text-[#60A5FA] uppercase">
                {card.word.slice(0, 2)}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="text-[12px] font-mono font-bold text-[#2563EB] dark:text-[#60A5FA] shrink-0 tabular-nums">
                {formatDexNumber(dexNumber)}
              </span>
              <span className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                {card.word}
              </span>
              <span className="text-[13px] font-mono text-[#64748B] dark:text-[#94A3B8] shrink-0 truncate max-w-[120px]">
                {card.phonetic || getWordIpa(card.word)}
              </span>
              <span
                className={`text-[13px] shrink-0 ${
                  masteryTier === 'mastered'
                    ? 'text-[#059669] dark:text-[#34D399] font-semibold'
                    : masteryTier === 'learning'
                      ? 'text-[#2563EB] dark:text-[#60A5FA]'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                · {getMasteryLabelVi(masteryTier)}
              </span>
            </div>
            <div className="text-[15px] text-[#64748B] dark:text-[#D1D5DB] truncate">
              {card.meaningVi}
            </div>
            <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8] tabular-nums truncate">
              {formatCardDate(card.addedAt)} · {getSourceLabelVi(card)} ·{' '}
              {getDexHabitatLabelVi(classifyDexHabitat(card))}
            </div>
          </div>
        </button>

        <button
          type="button"
          data-audio-action="true"
          aria-label={`Nghe phát âm từ ${card.word}`}
          onClick={(e) => {
            e.stopPropagation();
            speakEnglishWord(card.word, speechRate, { onError: onNoVoice });
          }}
          className="min-w-[44px] min-h-[44px] mr-2 rounded-xl border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
        >
          <Volume2 className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div
        aria-hidden={!isRevealed}
        className={`absolute inset-y-0 right-0 flex items-center transition-opacity duration-150 ${
          isRevealed ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          data-delete-action="true"
          tabIndex={isSwiped ? 0 : -1}
          onClick={() => {
            onSetSwiped(null);
            onDelete(card.id);
          }}
          aria-label={`Xóa từ ${card.word}`}
          className="h-full w-[92px] bg-[#E11D48] hover:bg-[#BE123C] text-white text-[15px] font-semibold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
        >
          <Trash2 className="w-5 h-5" aria-hidden="true" />
          <span>Xóa</span>
        </button>
      </div>
    </div>
  );
}

interface DeckTabProps {
  cards: VocabCard[];
  wordbooks: Wordbook[];
  isLoading: boolean;
  loadError: string | null;
  defaultSpeechSpeed: SpeechSpeed;
  onRetryLoad: () => void;
  onAddManualCard: (candidate: IdentifiedCandidate) => void;
  onUpdateCard: (updated: VocabCard) => void;
  onDeleteCard: (cardId: string) => void;
  onCreateWordbook: (nameVi: string) => Wordbook;
  onImportCards: (imported: VocabCard[], skippedDuplicates: number, invalidRows: number) => void;
  onRestoreBackup?: (
    cardsToAdd: VocabCard[],
    wordbooksToAdd: Wordbook[],
    skippedDuplicates: number,
    invalidCount: number,
  ) => void;
  onInstallWordStorePack: (pack: WordStorePack) => void;
  onReviewWordbook: (wordbookId: string) => void;
  onPlayWordbookGames?: (wordbookId: string) => void;
  onExploreVideoForWord?: (word: string) => void;
  onHuntWithCamera?: (target: DexHuntTarget) => void;
  onRecordSpeakingPractice?: () => void;
  onGoToCapture: () => void;
  onNoVoice: () => void;
  onNotifyInfo: (text: string) => void;
  selectedCardId: string | null;
  onSelectCardId: (cardId: string | null) => void;
}

export function DeckTab({
  cards,
  wordbooks,
  isLoading,
  loadError,
  defaultSpeechSpeed,
  onRetryLoad,
  onAddManualCard,
  onUpdateCard,
  onDeleteCard,
  onCreateWordbook,
  onImportCards,
  onRestoreBackup,
  onInstallWordStorePack,
  onReviewWordbook,
  onPlayWordbookGames,
  onExploreVideoForWord,
  onHuntWithCamera,
  onRecordSpeakingPractice,
  onGoToCapture,
  onNoVoice,
  onNotifyInfo,
  selectedCardId,
  onSelectCardId,
}: DeckTabProps) {
  const [viewMode, setViewMode] = useState<DexViewMode>('grid');
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [dexDiscoveryFilter, setDexDiscoveryFilter] = useState<'all' | 'discovered' | 'locked'>('all');
  const [activeDexKey, setActiveDexKey] = useState<string>('catalog-1');
  const [dexScreenTab, setDexScreenTab] = useState<'profile' | 'evolution' | 'drill'>('profile');
  const [dexAccent, setDexAccent] = useState<EnglishAccent>('US');
  const [dexHideMeaning, setDexHideMeaning] = useState(false);
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});
  const [dexDossier, setDexDossier] = useState<DexDossier | null>(null);
  const [dexDossierLoading, setDexDossierLoading] = useState(false);
  const [dexDossierError, setDexDossierError] = useState<string | null>(null);
  const [drillInput, setDrillInput] = useState('');
  const [drillStatus, setDrillStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [drillShowHint, setDrillShowHint] = useState(false);
  const [unlockingKey, setUnlockingKey] = useState<string | null>(null);
  const [lumiImgError, setLumiImgError] = useState(false);
  const [detailTab, setDetailTab] = useState<DexDetailTab>('profile');
  const [selectedWordbookId, setSelectedWordbookId] = useState<string>('all');
  const [habitatFilter, setHabitatFilter] = useState<DexHabitatId | 'all'>('all');
  const [masteryFilter, setMasteryFilter] = useState<MasteryTier>('all');
  const [sourceFilter, setSourceFilter] = useState<CardSourceType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [swipedCardId, setSwipedCardId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showNewBookForm, setShowNewBookForm] = useState(false);
  const [showCsvMenu, setShowCsvMenu] = useState(false);
  const [showAddWordForm, setShowAddWordForm] = useState(false);
  const [showWordStore, setShowWordStore] = useState(false);
  const [showManageMenu, setShowManageMenu] = useState(false);
  const [newBookName, setNewBookName] = useState('');

  const [newWord, setNewWord] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExampleEn, setNewExampleEn] = useState('');
  const [newExampleVi, setNewExampleVi] = useState('');
  const [newWordbookTarget, setNewWordbookTarget] = useState<string>(
    wordbooks[0]?.id ?? 'wb-camera',
  );
  const [lookupAiLoading, setLookupAiLoading] = useState(false);
  const [lookupAiError, setLookupAiError] = useState<string | null>(null);

  const [quickDictResult, setQuickDictResult] = useState<{
    word: string;
    phonetic: string;
    partOfSpeech: string;
    meaningVi: string;
    exampleEn: string;
    exampleVi: string;
  } | null>(null);
  const [quickDictLoading, setQuickDictLoading] = useState(false);

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const speechRate = defaultSpeechSpeed === 'slow' ? 0.65 : 0.95;

  const dexIndexMap = useMemo(() => assignDexIndices(cards), [cards]);
  const explorerRank = useMemo(() => getDexExplorerRank(cards), [cards]);
  const habitatStats = useMemo(() => getDexHabitatStats(cards), [cards]);
  const unifiedDex = useMemo(() => buildUnifiedDexSlots(cards), [cards]);

  const filteredDexEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedDex.entries.filter((entry) => {
      if (dexDiscoveryFilter === 'discovered' && !entry.discovered) return false;
      if (dexDiscoveryFilter === 'locked' && entry.discovered) return false;
      if (habitatFilter !== 'all' && entry.habitat !== habitatFilter) return false;
      if (q) {
        const hay = `${entry.dexCode} ${entry.word} ${entry.meaningVi} ${entry.clueVi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unifiedDex.entries, dexDiscoveryFilter, habitatFilter, searchQuery]);

  const activeDexEntry: DexUnifiedEntry | null = useMemo(() => {
    const direct = unifiedDex.entries.find((e) => e.key === activeDexKey);
    if (direct) return direct;
    return filteredDexEntries[0] ?? unifiedDex.entries[0] ?? null;
  }, [unifiedDex.entries, filteredDexEntries, activeDexKey]);

  const dailyHuntEntry: DexUnifiedEntry | null = useMemo(() => {
    const locked = unifiedDex.entries.filter((e) => !e.discovered);
    if (locked.length === 0) return null;
    const daySeed = new Date().getDate();
    return locked[daySeed % locked.length] ?? locked[0];
  }, [unifiedDex.entries]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    setDrillInput('');
    setDrillStatus('idle');
    setDrillShowHint(false);
    setDexDossierError(null);
    if (activeDexEntry) {
      setDexDossier(loadDexDossierFromCache(activeDexEntry.word));
    } else {
      setDexDossier(null);
    }
  }, [activeDexEntry?.key, activeDexEntry?.word]);

  const fetchDexScreenDossier = async (entry: DexUnifiedEntry, forceRefresh = false) => {
    if (!forceRefresh) {
      const cached = loadDexDossierFromCache(entry.word);
      if (cached) {
        setDexDossier(cached);
        return;
      }
    }
    setDexDossierLoading(true);
    setDexDossierError(null);
    try {
      const res = await fetch('/api/dex-enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: entry.word,
          meaningVi: entry.meaningVi,
          contextSentence: entry.card?.exampleEn || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDexDossierError(data?.message || 'Chưa tải được dữ liệu tiến hóa AI.');
        return;
      }
      const normalized: DexDossier = {
        word: entry.word,
        phonetic: data.phonetic || entry.phonetic || '',
        partOfSpeech: data.partOfSpeech || 'từ vựng',
        usageGuideVi: data.usageGuideVi || '',
        funFactVi: data.funFactVi || '',
        wordFamily: Array.isArray(data.wordFamily) ? data.wordFamily : [],
        realLifeSituations: Array.isArray(data.realLifeSituations) ? data.realLifeSituations : [],
        confusables: Array.isArray(data.confusables) ? data.confusables : [],
        collocations: Array.isArray(data.collocations) ? data.collocations : [],
        synonyms: Array.isArray(data.synonyms) ? data.synonyms : [],
        updatedAt: new Date().toISOString(),
      };
      saveDexDossierToCache(entry.word, normalized);
      setDexDossier(normalized);
    } catch {
      setDexDossierError('Lỗi mạng khi phân tích tiến hóa từ.');
    } finally {
      setDexDossierLoading(false);
    }
  };

  useEffect(() => {
    if (
      viewMode === 'dex' &&
      dexScreenTab === 'evolution' &&
      activeDexEntry &&
      !dexDossier &&
      !dexDossierLoading &&
      !dexDossierError
    ) {
      void fetchDexScreenDossier(activeDexEntry);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, dexScreenTab, activeDexEntry?.key]);

  const breakdown = useMemo(
    () => getWordbookMasteryBreakdown(cards, selectedWordbookId),
    [cards, selectedWordbookId],
  );

  const filteredCards = useMemo(() => {
    const base = filterCardsByWordbookAndMastery(
      cards,
      selectedWordbookId,
      masteryFilter,
      searchQuery,
      sortOrder,
      sourceFilter,
    );
    if (habitatFilter === 'all') return base;
    return base.filter((c) => classifyDexHabitat(c) === habitatFilter);
  }, [cards, selectedWordbookId, masteryFilter, searchQuery, sortOrder, sourceFilter, habitatFilter]);

  const openCardInspector = (cardId: string, tab: DexDetailTab = 'profile') => {
    setDetailTab(tab);
    onSelectCardId(cardId);
  };

  const handlePlayDexVoiceReadout = (
    entry: DexUnifiedEntry,
    accentOverride?: EnglishAccent,
    wordOnly = false,
  ) => {
    playTapSfx();
    const chosenAccent = accentOverride ?? dexAccent;
    if (entry.card && !wordOnly) {
      const sentence = entry.card.exampleEn?.trim()
        ? `${entry.card.word}. ${entry.card.exampleEn}`
        : entry.card.word;
      speakEnglishWord(sentence, speechRate, { onError: onNoVoice }, chosenAccent);
    } else {
      speakEnglishWord(entry.word, speechRate, { onError: onNoVoice }, chosenAccent);
    }
  };

  const handleCheckQuickDrill = (entry: DexUnifiedEntry) => {
    const expected = entry.word.trim().toLowerCase().replace(/\s+/g, ' ');
    const actual = drillInput.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!actual) return;
    if (actual === expected) {
      playCorrectSfx();
      setDrillStatus('correct');
      onRecordSpeakingPractice?.();
      speakEnglishWord(entry.word, speechRate, { onError: () => undefined }, dexAccent);
    } else {
      setDrillStatus('wrong');
    }
  };

  const handleUnlockSilhouetteEntry = async (entry: DexUnifiedEntry) => {
    if (entry.discovered || unlockingKey) return;
    playTapSfx();
    setUnlockingKey(entry.key);
    try {
      const resolved = await defineWordFast({
        word: entry.word,
        contextSentence: `I see a ${entry.word} in daily life.`,
      });
      playCorrectSfx();
      onAddManualCard({
        lang: 'en',
        word: resolved.word || entry.word,
        phonetic: resolved.phonetic || entry.phonetic || getWordIpa(entry.word),
        partOfSpeech: resolved.partOfSpeech || 'noun',
        meaningVi: resolved.meaningVi || entry.meaningVi,
        exampleEn: resolved.exampleEn || `I use this ${entry.word} every day.`,
        exampleVi: resolved.exampleVi || `Tôi dùng ${entry.meaningVi} này mỗi ngày.`,
        collocations: resolved.collocations,
        synonyms: resolved.synonyms,
        imageUrl: '',
        confidence: 1,
        originalWord: entry.word,
        originalMeaningVi: resolved.meaningVi || entry.meaningVi,
        wordbookId: 'wb-camera',
        sourceType: 'lookup',
        sourceTitle: `Mở khóa ${entry.dexCode} Hualolend`,
      });
      speakEnglishWord(entry.word, speechRate, { onError: () => undefined });
    } finally {
      setUnlockingKey(null);
    }
  };

  const handleQuickSmartLookup = async (overrideQuery?: string) => {
    const clean = (overrideQuery ?? searchQuery).trim();
    if (!clean) return;
    playTapSfx();
    const instant = lookupWordInstant(clean) ?? lookupLocalVideoGlossary(clean);
    if (instant) {
      setQuickDictResult({
        word: instant.word,
        phonetic: instant.phonetic || getWordIpa(instant.word),
        partOfSpeech: instant.partOfSpeech || 'từ vựng',
        meaningVi: instant.meaningVi,
        exampleEn: instant.exampleEn || `I learned "${instant.word}" today.`,
        exampleVi: instant.exampleVi || '',
      });
      speakEnglishWord(instant.word, speechRate, { onError: () => undefined });
      return;
    }

    setQuickDictLoading(true);
    try {
      const res = await fetch('/api/define', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: clean, contextSentence: '' }),
      });
      const data = await res.json();
      if (res.ok && data?.meaningVi) {
        setQuickDictResult({
          word: data.word || clean,
          phonetic: data.phonetic || getWordIpa(clean),
          partOfSpeech: data.partOfSpeech || 'từ vựng',
          meaningVi: data.meaningVi,
          exampleEn: data.exampleEn || `I practice using "${clean}" in English.`,
          exampleVi: data.exampleVi || '',
        });
        speakEnglishWord(data.word || clean, speechRate, { onError: () => undefined });
      } else {
        setQuickDictResult({
          word: clean,
          phonetic: getWordIpa(clean),
          partOfSpeech: 'từ vựng',
          meaningVi: 'Bấm "Lưu vào Dex" để ghi nhận mẫu vật mới',
          exampleEn: `I use "${clean}" in context.`,
          exampleVi: '',
        });
      }
    } catch {
      setQuickDictResult({
        word: clean,
        phonetic: getWordIpa(clean),
        partOfSpeech: 'từ vựng',
        meaningVi: 'Từ vựng mới (chưa có kết nối AI)',
        exampleEn: `I use "${clean}" in context.`,
        exampleVi: '',
      });
    } finally {
      setQuickDictLoading(false);
    }
  };

  const selectedCard = selectedCardId
    ? cards.find((c) => c.id === selectedCardId) ?? null
    : null;

  if (selectedCard) {
    const posInFiltered = filteredCards.findIndex((c) => c.id === selectedCard.id);
    const navPool = posInFiltered !== -1 ? filteredCards : cards;
    const navIdx = navPool.findIndex((c) => c.id === selectedCard.id);
    const prevCard = navIdx > 0 ? navPool[navIdx - 1] : null;
    const nextCard = navIdx >= 0 && navIdx < navPool.length - 1 ? navPool[navIdx + 1] : null;

    return (
      <CardDetailView
        card={selectedCard}
        wordbooks={wordbooks}
        defaultSpeechSpeed={defaultSpeechSpeed}
        dexNumber={dexIndexMap.get(selectedCard.id)}
        allCards={cards}
        initialDetailTab={detailTab}
        onPrevCard={prevCard ? () => onSelectCardId(prevCard.id) : undefined}
        onNextCard={nextCard ? () => onSelectCardId(nextCard.id) : undefined}
        onSaveRelatedWord={onAddManualCard}
        onExploreVideoForWord={onExploreVideoForWord}
        onRecordSpeakingPractice={onRecordSpeakingPractice}
        onBack={() => {
          setDetailTab('profile');
          onSelectCardId(null);
        }}
        onUpdateCard={onUpdateCard}
        onDelete={(id) => {
          onSelectCardId(null);
          onDeleteCard(id);
        }}
        onNoVoice={onNoVoice}
      />
    );
  }

  const handleExportCsv = () => {
    if (cards.length === 0) {
      onNotifyInfo('Chưa có mẫu nào trong Dex để xuất.');
      return;
    }
    const csvContent = exportCardsToCsv(cards);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'linguadex-export.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    onNotifyInfo(`Đã xuất ${cards.length} mẫu Dex ra tệp CSV.`);
  };

  const handleExportAnkiTsv = () => {
    const inBook =
      selectedWordbookId === 'all'
        ? cards
        : filterCardsByWordbookAndMastery(cards, selectedWordbookId, 'all', '', 'newest');
    const sourceCards = inBook.length > 0 ? inBook : cards;
    if (sourceCards.length === 0) {
      onNotifyInfo('Chưa có mẫu nào để xuất sang Anki.');
      return;
    }
    const tsvContent = exportCardsToAnkiTsv(sourceCards);
    const blob = new Blob([tsvContent], { type: 'text/tab-separated-values;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'linguadex-anki.txt';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    onNotifyInfo(`Đã xuất ${sourceCards.length} mẫu chuẩn Anki (.txt)!`);
  };

  const handleCsvFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseCsvToCards(text, cards, new Date());
      onImportCards(result.importedCards, result.skippedDuplicates, result.invalidRows);
    } catch {
      onNotifyInfo('Không đọc được tệp CSV. Kiểm tra lại định dạng tệp.');
    }
  };

  const handleExportJsonBackup = () => {
    if (cards.length === 0) {
      onNotifyInfo('Chưa có mẫu nào để sao lưu.');
      return;
    }
    const jsonText = serializeDeckBackupJson(cards, wordbooks, new Date());
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `linguadex-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    onNotifyInfo(`Đã sao lưu ${cards.length} mẫu & ${wordbooks.length} sổ ra tệp JSON.`);
  };

  const handleJsonFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseDeckBackupJson(text, cards, wordbooks, new Date());
      if (onRestoreBackup) {
        onRestoreBackup(
          result.cardsToAdd,
          result.wordbooksToAdd,
          result.skippedDuplicates,
          result.invalidCount,
        );
      } else {
        onImportCards(result.cardsToAdd, result.skippedDuplicates, result.invalidCount);
      }
    } catch {
      onNotifyInfo('Tệp sao lưu JSON không hợp lệ hoặc bị hỏng.');
    }
  };

  const handleCreateBook = () => {
    const clean = newBookName.trim();
    if (!clean) return;
    const created = onCreateWordbook(clean);
    setSelectedWordbookId(created.id);
    setNewWordbookTarget(created.id);
    setNewBookName('');
    setShowNewBookForm(false);
    onNotifyInfo(`Đã tạo sổ "${created.nameVi}".`);
  };

  const handleAutoLookupWord = async () => {
    const clean = newWord.trim();
    if (!clean) return;
    setLookupAiError(null);
    const localHit = lookupLocalVideoGlossary(clean);
    if (localHit) {
      setNewWord(localHit.word);
      setNewPhonetic(localHit.phonetic);
      setNewMeaning(localHit.meaningVi);
      setNewExampleEn(localHit.exampleEn);
      setNewExampleVi(localHit.exampleVi);
      return;
    }

    setLookupAiLoading(true);
    try {
      const res = await fetch('/api/define', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: clean, contextSentence: '' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupAiError(data?.message || 'Không tra được nghĩa tự động. Bạn có thể tự nhập.');
        setLookupAiLoading(false);
        return;
      }
      setNewPhonetic(data.phonetic || '');
      setNewMeaning(data.meaningVi || '');
      setNewExampleEn(data.exampleEn || '');
      setNewExampleVi(data.exampleVi || '');
      setLookupAiLoading(false);
    } catch {
      setLookupAiError('Mất kết nối mạng. Bạn hãy tự nhập nghĩa tiếng Việt bên dưới.');
      setLookupAiLoading(false);
    }
  };

  const handleSaveManualWord = () => {
    const cleanWord = newWord.trim();
    const cleanMeaning = newMeaning.trim();
    if (!cleanWord || !cleanMeaning) return;

    onAddManualCard({
      lang: 'en',
      word: cleanWord,
      phonetic: newPhonetic.trim(),
      meaningVi: cleanMeaning,
      exampleEn: newExampleEn.trim() || `I use "${cleanWord}" in daily conversation.`,
      exampleVi: newExampleVi.trim() || `Tôi dùng từ "${cleanWord}" khi giao tiếp hằng ngày.`,
      imageUrl: '',
      confidence: 1,
      originalWord: cleanWord,
      originalMeaningVi: cleanMeaning,
      wordbookId: selectedWordbookId !== 'all' ? selectedWordbookId : newWordbookTarget,
      sourceType: 'lookup',
      sourceTitle: 'Thêm thủ công',
    });

    setNewWord('');
    setNewPhonetic('');
    setNewMeaning('');
    setNewExampleEn('');
    setNewExampleVi('');
    setLookupAiError(null);
    setShowAddWordForm(false);
  };

  const pagedCards = filteredCards.slice(0, visibleCount);
  const hasMore = filteredCards.length > visibleCount;
  const masteredPct =
    breakdown.total > 0 ? Math.round((breakdown.masteredCount / breakdown.total) * 100) : 0;

  const activeIdxInList = activeDexEntry
    ? unifiedDex.entries.findIndex((e) => e.key === activeDexEntry.key)
    : -1;
  const prevDexEntry = activeIdxInList > 0 ? unifiedDex.entries[activeIdxInList - 1] : null;
  const nextDexEntry =
    activeIdxInList >= 0 && activeIdxInList < unifiedDex.entries.length - 1
      ? unifiedDex.entries[activeIdxInList + 1]
      : null;

  useEffect(() => {
    if (viewMode !== 'dex' || selectedCardId || showWordStore) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowLeft' && prevDexEntry) {
        e.preventDefault();
        setActiveDexKey(prevDexEntry.key);
      } else if (e.key === 'ArrowRight' && nextDexEntry) {
        e.preventDefault();
        setActiveDexKey(nextDexEntry.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, selectedCardId, showWordStore, prevDexEntry, nextDexEntry]);

  return (
    <section
      aria-labelledby="deck-heading"
      className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-3rem)] flex flex-col px-3 py-2.5 md:px-8 md:py-5 space-y-3.5 md:space-y-4"
    >
      {/* Clean Lumi Dex Collection Header */}
      <header className="studio-card rounded-3xl overflow-visible">
        <div className="bg-[#F7F7F5] dark:bg-[#0F172A] rounded-t-3xl px-4 py-3.5 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={onGoToCapture}
              title="Mở Camera"
              aria-label="Mở camera Quét Dex"
              className="w-12 h-12 rounded-2xl overflow-hidden bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center shrink-0 hover:scale-105 active:scale-[0.97] transition-transform cursor-pointer"
            >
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
            </button>

            <div className="min-w-0 space-y-0.5">
              <h1
                id="deck-heading"
                className="font-display-serif text-[22px] sm:text-[25px] font-bold tracking-tight text-[#0B1220] dark:text-[#F8FAFC] whitespace-nowrap"
              >
                Bộ sưu tập
              </h1>
              <p className="text-[13px] text-[#566074] dark:text-[#94A3B8] tabular-nums truncate">
                {cards.length} từ đã lưu · {explorerRank.masteredCount} đã thuộc ({masteredPct}%)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            {breakdown.total > 0 && (
              <button
                type="button"
                onClick={() => onReviewWordbook(selectedWordbookId)}
                className="min-h-[42px] px-4 py-2 rounded-xl duo-btn-blue text-[13.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Ôn tập ({breakdown.total})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onGoToCapture}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-[13.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                breakdown.total > 0 ? 'duo-btn-surface' : 'duo-btn-blue'
              }`}
            >
              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Quét mới</span>
            </button>

            <button
              type="button"
              onClick={() => setShowManageMenu((v) => !v)}
              aria-expanded={showManageMenu}
              aria-label="Quản lý sổ từ và công cụ"
              className="min-h-[42px] px-3 py-2 rounded-xl duo-btn-surface text-[13.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Thêm</span>
            </button>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileSelected}
              className="hidden"
            />
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleJsonFileSelected}
              className="hidden"
            />

            {showManageMenu && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  aria-hidden="true"
                  onClick={() => setShowManageMenu(false)}
                />
                <div className="absolute right-0 top-13 z-40 w-56 rounded-2xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] shadow-xl p-1.5 space-y-0.5">
                  {onPlayWordbookGames && breakdown.total > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowManageMenu(false);
                        onPlayWordbookGames(selectedWordbookId);
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[13.5px] font-medium text-[#0B1220] dark:text-[#F1F5F9] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Gamepad2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                      <span>Chơi Mini-Game từ vựng</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowManageMenu(false);
                      setShowWordStore(true);
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[13.5px] font-medium text-[#0B1220] dark:text-[#F1F5F9] flex items-center gap-2.5 cursor-pointer"
                  >
                    <BookMarked className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>Kho bộ từ mẫu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowManageMenu(false);
                      setShowAddWordForm((v) => !v);
                      setShowNewBookForm(false);
                      setShowCsvMenu(false);
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[13.5px] font-medium text-[#0B1220] dark:text-[#F1F5F9] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>Thêm từ thủ công</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowManageMenu(false);
                      setShowNewBookForm((v) => !v);
                      setShowCsvMenu(false);
                      setShowAddWordForm(false);
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[13.5px] font-medium text-[#0B1220] dark:text-[#F1F5F9] flex items-center gap-2.5 cursor-pointer"
                  >
                    <BookPlus className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>Tạo sổ từ mới</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowManageMenu(false);
                      setShowCsvMenu((v) => !v);
                      setShowNewBookForm(false);
                      setShowAddWordForm(false);
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[13.5px] font-medium text-[#0B1220] dark:text-[#F1F5F9] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>Nhập / Sao lưu dữ liệu</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Minimal underline notebook tabs (only shown when user has multiple notebooks) */}
        {wordbooks.length > 0 && (
          <div
            role="group"
            aria-label="Chọn sổ từ"
            className="px-4 sm:px-6 flex items-center gap-5 overflow-x-auto [scrollbar-width:none] border-t border-[var(--border-hairline)]"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedWordbookId('all');
                setVisibleCount(PAGE_SIZE);
              }}
              aria-pressed={selectedWordbookId === 'all'}
              className={`min-h-[42px] text-[13.5px] whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 -mb-px ${
                selectedWordbookId === 'all'
                  ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA] font-bold'
                  : 'border-transparent text-[#64748B] dark:text-[#94A3B8] font-medium hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Tất cả ({cards.length})
            </button>

            {wordbooks.map((wb) => {
              const active = selectedWordbookId === wb.id;
              return (
                <button
                  key={wb.id}
                  type="button"
                  onClick={() => {
                    setSelectedWordbookId(wb.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-pressed={active}
                  className={`min-h-[42px] text-[13.5px] whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 -mb-px ${
                    active
                      ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA] font-bold'
                      : 'border-transparent text-[#64748B] dark:text-[#94A3B8] font-medium hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  {wb.nameVi}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {showAddWordForm && (
        <div className="studio-card rounded-3xl shadow-sm border-[#2563EB]/35 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Thêm mẫu từ mới vào Hualolend
            </h2>
            <button
              type="button"
              onClick={() => setShowAddWordForm(false)}
              aria-label="Đóng biểu mẫu thêm từ"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <label htmlFor="quick-add-word" className="sr-only">
              Từ tiếng Anh
            </label>
            <input
              id="quick-add-word"
              type="text"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="Từ tiếng Anh (vd: ceramic)"
              className="flex-1 min-w-[180px] min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              disabled={!newWord.trim() || lookupAiLoading}
              onClick={() => void handleAutoLookupWord()}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 disabled:opacity-40 text-[15px] font-semibold cursor-pointer whitespace-nowrap"
            >
              {lookupAiLoading ? 'Đang tra...' : 'Tra nghĩa nhanh'}
            </button>
          </div>

          {lookupAiError && (
            <p className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">{lookupAiError}</p>
          )}

          <div className="grid sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="quick-add-meaning" className="sr-only">
                Nghĩa tiếng Việt
              </label>
              <input
                id="quick-add-meaning"
                type="text"
                value={newMeaning}
                onChange={(e) => setNewMeaning(e.target.value)}
                placeholder="Nghĩa tiếng Việt..."
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label htmlFor="quick-add-phonetic" className="sr-only">
                Phiên âm
              </label>
              <input
                id="quick-add-phonetic"
                type="text"
                value={newPhonetic}
                onChange={(e) => setNewPhonetic(e.target.value)}
                placeholder="Phiên âm (không bắt buộc)"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              aria-label="Chọn sổ lưu từ"
              value={selectedWordbookId !== 'all' ? selectedWordbookId : newWordbookTarget}
              onChange={(e) => {
                setNewWordbookTarget(e.target.value);
                if (selectedWordbookId !== 'all') setSelectedWordbookId(e.target.value);
              }}
              className="min-h-[44px] flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] [color-scheme:light] dark:[color-scheme:dark]"
            >
              {wordbooks.map((wb) => (
                <option key={wb.id} value={wb.id}>
                  Sổ: {wb.nameVi}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!newWord.trim() || !newMeaning.trim()}
              onClick={handleSaveManualWord}
              className="min-h-[44px] px-5 py-2 rounded-2xl duo-btn-blue disabled:opacity-40 text-[15px] font-bold cursor-pointer disabled:cursor-not-allowed"
            >
              Lưu vào Dex
            </button>
          </div>
        </div>
      )}

      {showCsvMenu && (
        <div className="studio-card rounded-3xl shadow-sm p-5 space-y-3">
          <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Xuất nhập dữ liệu &amp; Sao lưu lịch sử FSRS
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCsvMenu(false);
                csvInputRef.current?.click();
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Nhập CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCsvMenu(false);
                handleExportCsv();
              }}
              disabled={cards.length === 0}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] disabled:opacity-40 text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Xuất CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCsvMenu(false);
                handleExportAnkiTsv();
              }}
              disabled={cards.length === 0}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D97706]/35 bg-[#D97706]/8 text-[#D97706] dark:text-[#FBBF24] hover:bg-[#D97706]/15 disabled:opacity-40 text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Xuất Anki (.txt)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCsvMenu(false);
                handleExportJsonBackup();
              }}
              disabled={cards.length === 0}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#2563EB]/35 bg-[#2563EB]/8 text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/15 disabled:opacity-40 text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sao lưu JSON đầy đủ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCsvMenu(false);
                jsonInputRef.current?.click();
              }}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#059669]/35 bg-[#059669]/8 text-[#059669] dark:text-[#34D399] hover:bg-[#059669]/15 text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Khôi phục JSON</span>
            </button>
          </div>
        </div>
      )}

      {showNewBookForm && (
        <div className="studio-card rounded-3xl shadow-sm p-5 flex flex-wrap items-center gap-3">
          <label htmlFor="new-wordbook-input" className="sr-only">
            Tên sổ từ mới
          </label>
          <input
            id="new-wordbook-input"
            type="text"
            value={newBookName}
            onChange={(e) => setNewBookName(e.target.value)}
            placeholder="Ví dụ: Từ vựng IELTS, Giao tiếp du lịch..."
            className="flex-1 min-w-[200px] min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
          />
          <button
            type="button"
            disabled={!newBookName.trim()}
            onClick={handleCreateBook}
            className="min-h-[44px] px-5 py-2 rounded-2xl duo-btn-blue disabled:opacity-40 text-[15px] font-bold cursor-pointer"
          >
            Tạo sổ
          </button>
        </div>
      )}

      {/* Search + Instant Dictionary + View Mode & Filters */}
      <div className="space-y-2.5">
        <div className="flex flex-col xl:flex-row xl:items-center gap-2.5">
          <div className="flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="deck-search" className="sr-only">
                Tìm trong Hualolend hoặc tra từ điển Anh–Việt–IPA
              </label>
              <input
                id="deck-search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    e.preventDefault();
                    void handleQuickSmartLookup();
                  }
                }}
                placeholder="Tìm mẫu trong Dex hoặc gõ từ tiếng Anh để tra IPA..."
                className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] text-[15px] focus:outline-none focus:border-[#2563EB]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setQuickDictResult(null);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center absolute right-0.5 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={!searchQuery.trim() || quickDictLoading}
              onClick={() => void handleQuickSmartLookup()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-40 text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{quickDictLoading ? 'Đang tra...' : 'Tra IPA'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Clean 3-option View Switcher */}
            <div
              role="group"
              aria-label="Kiểu hiển thị bộ sưu tập"
              className="inline-flex items-center p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#111827] border border-[var(--border-hairline)]"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lưới thẻ</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Danh sách</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'dex'}
                onClick={() => setViewMode('dex')}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === 'dex'
                    ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dex</span>
              </button>
            </div>

            {!loadError && !isLoading && (
              <>
                <select
                  aria-label="Lọc theo chủ đề"
                  value={habitatFilter}
                  onChange={(e) => {
                    setHabitatFilter(e.target.value as DexHabitatId | 'all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="min-h-[42px] px-2.5 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-medium [color-scheme:light] dark:[color-scheme:dark] cursor-pointer"
                >
                  <option value="all">Tất cả chủ đề</option>
                  {DEX_HABITATS.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.labelVi}
                    </option>
                  ))}
                </select>

                {viewMode !== 'dex' && cards.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={showMoreFilters}
                    onClick={() => setShowMoreFilters((v) => !v)}
                    className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      showMoreFilters || masteryFilter !== 'all' || sourceFilter !== 'all' || sortOrder !== 'newest'
                        ? 'border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] bg-[#2563EB]/6'
                        : 'border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                    }`}
                  >
                    Lọc thêm
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Optional collapsed secondary filters */}
        {showMoreFilters && viewMode !== 'dex' && cards.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <select
              aria-label="Lọc theo mức độ ghi nhớ"
              value={masteryFilter}
              onChange={(e) => {
                setMasteryFilter(e.target.value as MasteryTier);
                setVisibleCount(PAGE_SIZE);
              }}
              className="min-h-[38px] px-2.5 py-1 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-medium [color-scheme:light] dark:[color-scheme:dark] cursor-pointer"
            >
              <option value="all">Mức: Tất cả</option>
              <option value="new">Từ mới</option>
              <option value="learning">Đang ôn</option>
              <option value="mastered">Thành thạo</option>
            </select>

            <select
              aria-label="Lọc theo nguồn học"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as CardSourceType | 'all');
                setVisibleCount(PAGE_SIZE);
              }}
              className="min-h-[38px] px-2.5 py-1 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-medium [color-scheme:light] dark:[color-scheme:dark] cursor-pointer"
            >
              <option value="all">Nguồn: Tất cả</option>
              <option value="camera">Chụp ảnh</option>
              <option value="video">Từ Video</option>
              <option value="reading">Bài đọc</option>
              <option value="extension">Extension Web</option>
              <option value="lookup">Tra nhanh</option>
            </select>

            <select
              aria-label="Sắp xếp danh sách từ"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="min-h-[38px] px-2.5 py-1 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-medium [color-scheme:light] dark:[color-scheme:dark] cursor-pointer"
            >
              <option value="newest">Mới nhất</option>
              <option value="az">A đến Z</option>
            </select>

            {(masteryFilter !== 'all' || sourceFilter !== 'all' || sortOrder !== 'newest') && (
              <button
                type="button"
                onClick={() => {
                  setMasteryFilter('all');
                  setSourceFilter('all');
                  setSortOrder('newest');
                }}
                className="text-[12.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline px-1 cursor-pointer"
              >
                Đặt lại
              </button>
            )}
          </div>
        )}

        {quickDictResult &&
          (() => {
            const alreadySaved = isCardInDeck(cards, quickDictResult.word, 'en');
            return (
              <div className="studio-card rounded-3xl shadow-sm border-[#2563EB]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {quickDictResult.word}
                    </span>
                    <span className="text-[14px] font-mono text-[#2563EB] dark:text-[#60A5FA] font-semibold">
                      {quickDictResult.phonetic}
                    </span>
                    <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                      · {quickDictResult.partOfSpeech}
                    </span>
                  </div>
                  <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#FDE68A]">
                    {quickDictResult.meaningVi}
                  </p>
                  {quickDictResult.exampleEn && (
                    <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate">
                      {quickDictResult.exampleEn}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglishWord(quickDictResult.word, speechRate, { onError: onNoVoice }, 'US')
                    }
                    className="min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>US</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglishWord(quickDictResult.word, speechRate, { onError: onNoVoice }, 'UK')
                    }
                    className="min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
                    <span>UK</span>
                  </button>
                  <button
                    type="button"
                    disabled={alreadySaved}
                    onClick={() => {
                      playCorrectSfx();
                      onAddManualCard({
                        lang: 'en',
                        word: quickDictResult.word,
                        phonetic: quickDictResult.phonetic,
                        partOfSpeech: quickDictResult.partOfSpeech,
                        meaningVi: quickDictResult.meaningVi,
                        exampleEn: quickDictResult.exampleEn,
                        exampleVi: quickDictResult.exampleVi,
                        imageUrl: '',
                        confidence: 1,
                        originalWord: quickDictResult.word,
                        originalMeaningVi: quickDictResult.meaningVi,
                        wordbookId: selectedWordbookId !== 'all' ? selectedWordbookId : newWordbookTarget,
                        sourceType: 'lookup',
                        sourceTitle: 'Tra từ điển nhanh',
                      });
                    }}
                    className={`min-h-[38px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                      alreadySaved
                        ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                    }`}
                  >
                    {alreadySaved ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Đã có trong Dex</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lưu vào Dex (+15 XP)</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Đóng kết quả tra nhanh"
                    onClick={() => setQuickDictResult(null)}
                    className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()}
      </div>

      {isLoading ? (
        <div className="space-y-3" aria-label="Đang tải danh sách mẫu Dex">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-[76px] rounded-2xl bg-[#F1F5F9] dark:bg-[#111827] animate-pulse"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-10 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] flex items-center justify-center">
            <AlertCircle className="w-8 h-8" aria-hidden="true" />
          </div>
          <p className="text-[18px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">{loadError}</p>
          <button
            type="button"
            onClick={onRetryLoad}
            className="min-h-[48px] px-6 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : viewMode === 'dex' && activeDexEntry ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Authentic Dual-Zone Pokédex Specimen Screen + Mascot Lumi + eJoy Extension Bridge */}
          <div className="lg:col-span-5 space-y-4">
            <div className="studio-card rounded-2xl overflow-hidden">
              {/* Screen Top Frame */}
              <div className="px-4 py-2.5 bg-[#0F172A] text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-mono tabular-nums">
                  <span className="font-bold text-[#93C5FD]">{activeDexEntry.dexCode}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#CBD5E1] truncate">
                    {getDexHabitatLabelVi(activeDexEntry.habitat)}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={!prevDexEntry}
                    onClick={() => prevDexEntry && setActiveDexKey(prevDexEntry.key)}
                    aria-label="Mẫu trước"
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={!nextDexEntry}
                    onClick={() => nextDexEntry && setActiveDexKey(nextDexEntry.key)}
                    aria-label="Mẫu tiếp theo"
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Optical Specimen Viewport + Multi-Functional Readout Tabs */}
              <div className="p-4 space-y-3.5 bg-[#FFFFFF] dark:bg-[#111827]">
                {/* Handheld Dex Screen Mode Selector */}
                <div
                  role="tablist"
                  aria-label="Chế độ màn hình Hualolend"
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#090D16] border border-[var(--border-hairline)]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dexScreenTab === 'profile'}
                    onClick={() => setDexScreenTab('profile')}
                    className={`min-h-[36px] px-2 rounded-lg text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      dexScreenTab === 'profile'
                        ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    Hồ sơ Dex
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dexScreenTab === 'evolution'}
                    onClick={() => setDexScreenTab('evolution')}
                    className={`min-h-[36px] px-2 rounded-lg text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      dexScreenTab === 'evolution'
                        ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    Tiến hóa AI
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dexScreenTab === 'drill'}
                    onClick={() => setDexScreenTab('drill')}
                    className={`min-h-[36px] px-2 rounded-lg text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      dexScreenTab === 'drill'
                        ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#059669] dark:text-[#34D399] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    Luyện nhanh
                  </button>
                </div>

                {dexScreenTab === 'evolution' ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          Chuỗi tiến hóa từ: {activeDexEntry.word}
                        </p>
                        <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                          Từ liên quan, tình huống thực tế và cụm từ hay đi cùng
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={dexDossierLoading}
                        onClick={() => void fetchDexScreenDossier(activeDexEntry, true)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] hover:border-[#2563EB] text-[12px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{dexDossierLoading ? 'Đang tải...' : 'Làm mới'}</span>
                      </button>
                    </div>

                    {dexDossierLoading && !dexDossier ? (
                      <div className="py-8 flex flex-col items-center justify-center gap-2 text-center">
                        <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" aria-hidden="true" />
                        <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                          Đang phân tích mạng từ vựng cho &ldquo;{activeDexEntry.word}&rdquo;...
                        </p>
                      </div>
                    ) : dexDossierError && !dexDossier ? (
                      <div className="p-3.5 rounded-xl bg-[#FEF2F2] dark:bg-[#291014] border border-[#E11D48]/30 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5] space-y-2">
                        <p>{dexDossierError}</p>
                        <button
                          type="button"
                          onClick={() => void fetchDexScreenDossier(activeDexEntry, true)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#B91C1C] text-white text-[12px] font-semibold cursor-pointer"
                        >
                          Thử phân tích lại
                        </button>
                      </div>
                    ) : dexDossier ? (
                      <div className="space-y-3">
                        {dexDossier.funFactVi && (
                          <div className="p-3 rounded-xl bg-[#EFF6FF] dark:bg-[#0F172A] border border-[#2563EB]/20 text-[13px] text-[#0F172A] dark:text-[#E2E8F0]">
                            <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                              Điểm thú vị:{' '}
                            </span>
                            {dexDossier.funFactVi}
                          </div>
                        )}

                        {dexDossier.wordFamily.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                              Nhánh tiến hóa &amp; Họ từ liên quan
                            </p>
                            <div className="space-y-1.5">
                              {dexDossier.wordFamily.slice(0, 4).map((wf) => {
                                const alreadyInDex = isCardInDeck(cards, wf.word, 'en');
                                return (
                                  <div
                                    key={wf.word}
                                    className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-baseline gap-2 flex-wrap">
                                        <span className="font-display-serif text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                          {wf.word}
                                        </span>
                                        <span className="text-[12px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                                          {wf.ipa}
                                        </span>
                                        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                                          · {wf.relationVi}
                                        </span>
                                      </div>
                                      <p className="text-[13px] text-[#475569] dark:text-[#CBD5E1] truncate">
                                        {wf.meaningVi}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        aria-label={`Nghe ${wf.word}`}
                                        onClick={() =>
                                          speakEnglishWord(wf.word, speechRate, { onError: onNoVoice }, dexAccent)
                                        }
                                        className="w-8 h-8 rounded-lg border border-[var(--border-hairline)] flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA] cursor-pointer"
                                      >
                                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={alreadyInDex}
                                        onClick={() => {
                                          playCorrectSfx();
                                          onAddManualCard({
                                            lang: 'en',
                                            word: wf.word,
                                            phonetic: wf.ipa,
                                            partOfSpeech: wf.partOfSpeech,
                                            meaningVi: wf.meaningVi,
                                            exampleEn: `This connects closely with "${activeDexEntry.word}".`,
                                            exampleVi: `Từ liên quan mở rộng từ "${activeDexEntry.word}".`,
                                            imageUrl: '',
                                            confidence: 1,
                                            originalWord: wf.word,
                                            originalMeaningVi: wf.meaningVi,
                                            wordbookId: 'wb-camera',
                                            sourceType: 'lookup',
                                            sourceTitle: `Tiến hóa từ ${activeDexEntry.dexCode}`,
                                          });
                                        }}
                                        className={`min-h-[32px] px-2.5 rounded-lg text-[12px] font-semibold whitespace-nowrap ${
                                          alreadyInDex
                                            ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                                            : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                                        }`}
                                      >
                                        {alreadyInDex ? 'Đã có' : '+ Bắt'}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {dexDossier.realLifeSituations.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                              Tình huống giao tiếp thực tế
                            </p>
                            {dexDossier.realLifeSituations.slice(0, 2).map((sit) => (
                              <div
                                key={sit.sentenceEn}
                                className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                                    {sit.situationVi}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Nghe câu mẫu ${sit.sentenceEn}`}
                                    onClick={() =>
                                      speakEnglishWord(sit.sentenceEn, speechRate, { onError: onNoVoice }, dexAccent)
                                    }
                                    className="text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Nghe</span>
                                  </button>
                                </div>
                                <p className="text-[14px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                                  {sit.sentenceEn}
                                </p>
                                <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                                  {sit.sentenceVi}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                ) : dexScreenTab === 'drill' ? (
                  <div className="space-y-3.5">
                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[#059669] dark:text-[#34D399]">
                          Kiểm tra phản xạ nhanh · {activeDexEntry.dexCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handlePlayDexVoiceReadout(activeDexEntry, dexAccent, true)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Nghe phát âm ({dexAccent})</span>
                        </button>
                      </div>
                      <p className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        Nghĩa tiếng Việt: {activeDexEntry.meaningVi}
                      </p>
                      {drillShowHint && (
                        <p className="text-[13px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                          Gợi ý: {activeDexEntry.word.slice(0, 2)}
                          {'•'.repeat(Math.max(2, activeDexEntry.word.length - 2))} ({activeDexEntry.word.length} ký tự)
                        </p>
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleCheckQuickDrill(activeDexEntry);
                      }}
                      className="space-y-2.5"
                    >
                      <label htmlFor="dex-quick-drill-input" className="sr-only">
                        Gõ lại từ tiếng Anh của mẫu {activeDexEntry.dexCode}
                      </label>
                      <input
                        id="dex-quick-drill-input"
                        type="text"
                        value={drillInput}
                        onChange={(e) => {
                          setDrillInput(e.target.value);
                          if (drillStatus !== 'idle') setDrillStatus('idle');
                        }}
                        placeholder="Gõ lại từ tiếng Anh đúng chính tả..."
                        autoComplete="off"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          disabled={!drillInput.trim()}
                          className="flex-1 min-h-[44px] px-4 py-2 rounded-2xl duo-btn-green disabled:opacity-45 text-[14.5px] font-bold cursor-pointer"
                        >
                          Kiểm tra ngay
                        </button>
                        <button
                          type="button"
                          onClick={() => setDrillShowHint((v) => !v)}
                          className="min-h-[44px] px-3.5 py-2 rounded-2xl duo-btn-surface text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer"
                        >
                          {drillShowHint ? 'Ẩn gợi ý' : 'Gợi ý chữ'}
                        </button>
                      </div>
                    </form>

                    {drillStatus === 'correct' && (
                      <div className="p-3 rounded-xl bg-[#059669]/12 border border-[#059669]/30 text-[13px] font-semibold text-[#047857] dark:text-[#34D399] flex items-center justify-between gap-2">
                        <span>Chính xác! Bạn đã ghi nhớ chuẩn &ldquo;{activeDexEntry.word}&rdquo;.</span>
                        {nextDexEntry && (
                          <button
                            type="button"
                            onClick={() => setActiveDexKey(nextDexEntry.key)}
                            className="px-2.5 py-1 rounded-lg bg-[#059669] text-white text-[12px] cursor-pointer shrink-0"
                          >
                            Mẫu tiếp
                          </button>
                        )}
                      </div>
                    )}

                    {drillStatus === 'wrong' && (
                      <div className="p-3 rounded-xl bg-[#FEF2F2] dark:bg-[#291014] border border-[#E11D48]/30 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5]">
                        Chưa khớp hoàn toàn. Bấm <strong>Nghe phát âm</strong> hoặc <strong>Gợi ý chữ</strong> rồi thử lại nhé.
                      </div>
                    )}
                  </div>
                ) : activeDexEntry.discovered && activeDexEntry.card ? (
                  <>
                    <div className="relative aspect-[16/9] max-h-[210px] w-full rounded-xl overflow-hidden bg-[#F1F5F9] dark:bg-[#090D16] border border-[var(--border-hairline)]">
                      {activeDexEntry.card.imageUrl && !brokenImageIds[activeDexEntry.card.id] ? (
                        <img
                          src={activeDexEntry.card.imageUrl}
                          alt={activeDexEntry.word}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImageIds((prev) => ({ ...prev, [activeDexEntry.card!.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] dark:from-[#0F172A] dark:to-[#1E293B]">
                          <DexSilhouetteIcon slug={activeDexEntry.iconSlug} discovered className="w-14 h-14" />
                          <span className="font-display-serif text-[26px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {activeDexEntry.word}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-display-serif text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                            {activeDexEntry.word}
                          </h2>
                          <p className="text-[14px] font-mono text-[#2563EB] dark:text-[#60A5FA] font-semibold">
                            {activeDexEntry.phonetic || getWordIpa(activeDexEntry.word)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div
                            role="group"
                            aria-label="Giọng đọc US hoặc UK"
                            className="inline-flex p-0.5 rounded-lg bg-[#F1F5F9] dark:bg-[#0F172A] border border-[var(--border-hairline)]"
                          >
                            {(['US', 'UK'] as const).map((acc) => (
                              <button
                                key={acc}
                                type="button"
                                aria-pressed={dexAccent === acc}
                                onClick={() => {
                                  setDexAccent(acc);
                                  handlePlayDexVoiceReadout(activeDexEntry, acc, true);
                                }}
                                className={`min-h-[34px] px-2 rounded-md text-[12px] font-bold cursor-pointer ${
                                  dexAccent === acc
                                    ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-xs'
                                    : 'text-[#64748B] dark:text-[#94A3B8]'
                                }`}
                              >
                                {acc}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => handlePlayDexVoiceReadout(activeDexEntry)}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-xl duo-btn-blue text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Đọc hồ sơ</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[18px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {dexHideMeaning ? '••••••••••' : activeDexEntry.meaningVi}
                        </p>
                        <button
                          type="button"
                          onClick={() => setDexHideMeaning((v) => !v)}
                          aria-label={dexHideMeaning ? 'Hiện nghĩa tiếng Việt' : 'Ẩn nghĩa để tự kiểm tra'}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          {dexHideMeaning ? (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Hiện nghĩa</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Ẩn nghĩa</span>
                            </>
                          )}
                        </button>
                      </div>

                      {activeDexEntry.card.exampleEn && (
                        <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1">
                          <p className="text-[15px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                            {activeDexEntry.card.exampleEn}
                          </p>
                          {!dexHideMeaning && activeDexEntry.card.exampleVi && (
                            <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                              {activeDexEntry.card.exampleVi}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Real Specimen Stats Meters */}
                    {(() => {
                      const card = activeDexEntry.card!;
                      const reps = card.fsrs?.reps ?? 0;
                      const tier = getCardMasteryTier(card);
                      const memoryPct = tier === 'mastered' ? 100 : tier === 'learning' ? 58 : 20;
                      const completenessPct =
                        (card.imageUrl ? 40 : 15) +
                        (card.phonetic ? 25 : 0) +
                        (card.exampleEn ? 35 : 0);
                      return (
                        <div className="grid grid-cols-2 gap-3 pt-1 text-[12px] tabular-nums">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]">
                              <span>Độ thuần thục</span>
                              <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                {getMasteryLabelVi(tier)} ({reps} lượt)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#059669] dark:bg-[#34D399]"
                                style={{ width: `${memoryPct}%` }}
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]">
                              <span>Độ đầy đủ hồ sơ</span>
                              <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                {completenessPct}%
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#2563EB] dark:bg-[#60A5FA]"
                                style={{ width: `${completenessPct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={() => openCardInspector(activeDexEntry.card!.id, 'profile')}
                      className="w-full min-h-[44px] px-4 py-2 rounded-2xl duo-btn-surface text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-bold cursor-pointer"
                    >
                      Mở chi tiết &amp; Chỉnh sửa hồ sơ {activeDexEntry.dexCode}
                    </button>
                  </>
                ) : (
                  /* Undiscovered Silhouette Entry Screen */
                  <div className="space-y-4">
                    <div className="relative aspect-[16/9] max-h-[210px] w-full rounded-xl overflow-hidden bg-[#0F172A] border border-[#334155] flex flex-col items-center justify-center p-4 text-center">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 opacity-20"
                        style={{
                          backgroundImage:
                            'linear-gradient(to right, rgba(96,165,250,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(96,165,250,0.2) 1px, transparent 1px)',
                          backgroundSize: '24px 24px',
                        }}
                      />
                      <div className="relative z-10 w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                        <DexSilhouetteIcon slug={activeDexEntry.iconSlug} discovered={false} className="w-12 h-12 text-white/45" />
                      </div>
                      <p className="relative z-10 mt-2.5 font-mono text-[14px] font-bold text-[#93C5FD] tabular-nums">
                        {activeDexEntry.dexCode} · Chưa thu thập (???)
                      </p>
                      <p className="relative z-10 text-[13px] text-[#CBD5E1] mt-0.5">
                        Gợi ý mục tiêu: {activeDexEntry.word} ({activeDexEntry.meaningVi})
                      </p>
                      <button
                        type="button"
                        onClick={() => handlePlayDexVoiceReadout(activeDexEntry, dexAccent, true)}
                        className="relative z-10 mt-2 min-h-[32px] px-3 rounded-lg bg-white/12 hover:bg-white/20 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Nghe trước phát âm</span>
                      </button>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1.5">
                      <p className="text-[13px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                        Nhiệm vụ thu thập thực địa
                      </p>
                      <p className="text-[14px] text-[#0F172A] dark:text-[#E2E8F0]">
                        {activeDexEntry.clueVi}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (onHuntWithCamera) {
                            onHuntWithCamera({
                              dexCode: activeDexEntry.dexCode,
                              word: activeDexEntry.word,
                              meaningVi: activeDexEntry.meaningVi,
                              clueVi: activeDexEntry.clueVi,
                            });
                          } else {
                            onGoToCapture();
                          }
                        }}
                        className="flex-1 min-h-[46px] px-4 py-2 rounded-2xl duo-btn-red text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Quét Camera bắt mẫu này</span>
                      </button>

                      <button
                        type="button"
                        disabled={unlockingKey === activeDexEntry.key}
                        onClick={() => void handleUnlockSilhouetteEntry(activeDexEntry)}
                        className="min-h-[46px] px-4 py-2 rounded-2xl duo-btn-surface text-[#2563EB] dark:text-[#60A5FA] text-[14px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {unlockingKey === activeDexEntry.key ? 'Đang mở...' : 'Mở khóa nhanh'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Lumi Mascot Stage — Seamless Companion Beside Dex Card */}
            <div className="bg-[#F7F7F5] dark:bg-[#0F172A] border border-[var(--border-hairline)] p-4 sm:p-5 rounded-3xl flex items-center gap-4">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-[#F7F7F5] dark:bg-[#0F172A] shrink-0 animate-soft-float flex items-center justify-center">
                {!lumiImgError ? (
                  <>
                    <img
                      src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
                      alt="Linh vật Lumi đồng hành cùng Hualolend"
                      referrerPolicy="no-referrer"
                      onError={() => setLumiImgError(true)}
                      className="w-full h-full object-contain scale-105 dark:hidden"
                    />
                    <img
                      src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
                      alt="Linh vật Lumi đồng hành cùng Hualolend"
                      referrerPolicy="no-referrer"
                      onError={() => setLumiImgError(true)}
                      className="w-full h-full object-contain scale-105 hidden dark:block"
                    />
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#2563EB] text-white font-display-serif text-[28px] font-bold">
                    L
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                <div>
                  <p className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Lumi · Linh vật hướng dẫn Dex
                  </p>
                  <p className="text-[14px] text-[#475569] dark:text-[#CBD5E1] leading-snug mt-0.5">
                    {activeDexEntry.discovered
                      ? `Mẫu ${activeDexEntry.dexCode} "${activeDexEntry.word}" đã vào bộ sưu tập! Hỏi mình luyện hội thoại hoặc mở Hualo Video bên dưới để gặp từ này trong ngữ cảnh thật nhé.`
                      : `Mẫu ${activeDexEntry.dexCode} (${activeDexEntry.word}) vẫn là bóng ẩn! Hãy bấm Quét Camera để chụp vật thật và mở khóa cùng mình.`}
                  </p>
                </div>

                {activeDexEntry.discovered && activeDexEntry.card ? (
                  <button
                    type="button"
                    onClick={() => openCardInspector(activeDexEntry.card!.id, 'lumi-chat')}
                    className="min-h-[42px] px-4 py-1.5 rounded-2xl duo-btn-blue text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Trò chuyện cùng Lumi về &ldquo;{activeDexEntry.word}&rdquo;</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (onHuntWithCamera) {
                        onHuntWithCamera({
                          dexCode: activeDexEntry.dexCode,
                          word: activeDexEntry.word,
                          meaningVi: activeDexEntry.meaningVi,
                          clueVi: activeDexEntry.clueVi,
                        });
                      } else {
                        onGoToCapture();
                      }
                    }}
                    className="min-h-[42px] px-4 py-1.5 rounded-2xl duo-btn-blue text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Cùng Lumi đi quét mẫu này</span>
                  </button>
                )}
              </div>
            </div>

            {/* Transition Strip: From Core Dex -> eJoy Extensions */}
            {activeDexEntry.discovered && activeDexEntry.card && (
              <div className="studio-card p-4 sm:p-5 rounded-3xl shadow-xs space-y-2.5">
                <p className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  Mở rộng học tập cho mẫu {activeDexEntry.dexCode} ({activeDexEntry.word})
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {onExploreVideoForWord && (
                    <button
                      type="button"
                      onClick={() => onExploreVideoForWord(activeDexEntry.word)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-left text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Film className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                      <span className="truncate">Tìm Hualo Video</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openCardInspector(activeDexEntry.card!.id, 'ai-dex')}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-left text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
                    <span className="truncate">Tiến hóa &amp; Gia đình từ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openCardInspector(activeDexEntry.card!.id, 'drill')}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-left text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Zap className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                    <span className="truncate">Chính tả &amp; Đặt câu</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onReviewWordbook(resolveCardWordbookId(activeDexEntry.card!))}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-left text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA] shrink-0" aria-hidden="true" />
                    <span className="truncate">Ôn FSRS nhóm này</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Master Pokédex Index Matrix (#001 - #024+ Discovered & Silhouettes) */}
          <div className="lg:col-span-7 studio-card p-4 sm:p-5 rounded-3xl shadow-sm space-y-3.5">
            {dailyHuntEntry && (
              <div className="pb-3.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#2563EB]/10 dark:bg-[#60A5FA]/15 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                    <Target className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-[#566074] dark:text-[#94A3B8]">
                      Mục tiêu săn hôm nay · {dailyHuntEntry.dexCode}
                    </p>
                    <p className="text-[14.5px] font-bold text-[#0B1220] dark:text-[#F4F7FB] truncate">
                      {dailyHuntEntry.word} ({dailyHuntEntry.meaningVi})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDexKey(dailyHuntEntry.key);
                      setDexScreenTab('profile');
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#1E293B] text-[12px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer"
                  >
                    Xem bóng ẩn
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onHuntWithCamera) {
                        onHuntWithCamera({
                          dexCode: dailyHuntEntry.dexCode,
                          word: dailyHuntEntry.word,
                          meaningVi: dailyHuntEntry.meaningVi,
                          clueVi: dailyHuntEntry.clueVi,
                        });
                      } else {
                        onGoToCapture();
                      }
                    }}
                    className="min-h-[36px] px-3.5 rounded-xl duo-btn-blue text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Quét bắt</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Trạng thái thu thập mẫu Dex"
                className="inline-flex items-center p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#0F172A] border border-[var(--border-hairline)]"
              >
                <button
                  type="button"
                  aria-pressed={dexDiscoveryFilter === 'all'}
                  onClick={() => setDexDiscoveryFilter('all')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[13px] font-semibold cursor-pointer ${
                    dexDiscoveryFilter === 'all'
                      ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  Tất cả ({unifiedDex.entries.length})
                </button>
                <button
                  type="button"
                  aria-pressed={dexDiscoveryFilter === 'discovered'}
                  onClick={() => setDexDiscoveryFilter('discovered')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[13px] font-semibold cursor-pointer ${
                    dexDiscoveryFilter === 'discovered'
                      ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#059669] dark:text-[#34D399] shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  Đã bắt ({unifiedDex.entries.filter((e) => e.discovered).length})
                </button>
                <button
                  type="button"
                  aria-pressed={dexDiscoveryFilter === 'locked'}
                  onClick={() => setDexDiscoveryFilter('locked')}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[13px] font-semibold cursor-pointer ${
                    dexDiscoveryFilter === 'locked'
                      ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#4F46E5] dark:text-[#A5B4FC] shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  Bóng ẩn ??? ({unifiedDex.entries.filter((e) => !e.discovered).length})
                </button>
              </div>

              <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                Phím ← / → để lật từng mẫu Dex
              </span>
            </div>

            {/* Habitat Filter Strip (clean single-line row, zero clipping or orphan wrapping) */}
            <div
              role="group"
              aria-label="Lọc theo môi trường thực tế"
              className="flex items-center gap-4 overflow-x-auto pb-1 border-b border-[var(--border-hairline)] [scrollbar-width:none]"
            >
              <button
                type="button"
                aria-pressed={habitatFilter === 'all'}
                onClick={() => setHabitatFilter('all')}
                className={`relative min-h-[34px] pb-2 text-[13px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  habitatFilter === 'all'
                    ? 'font-semibold text-[#2563EB] dark:text-[#60A5FA] after:absolute after:bottom-0 after:inset-x-0 after:h-[2px] after:bg-[#2563EB] dark:after:bg-[#60A5FA] after:rounded-full'
                    : 'font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                Tất cả
              </button>
              {DEX_HABITATS.map((hab) => {
                const active = habitatFilter === hab.id;
                const shortLabel =
                  hab.id === 'home-objects'
                    ? 'Quanh nhà'
                    : hab.id === 'food-cafe'
                      ? 'Ẩm thực'
                      : hab.id === 'work-tech'
                        ? 'Công việc'
                        : hab.id === 'media-reading'
                          ? 'Video'
                          : 'Giao tiếp';
                return (
                  <button
                    key={hab.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={hab.labelVi}
                    title={hab.labelVi}
                    onClick={() => setHabitatFilter(hab.id)}
                    className={`relative min-h-[34px] pb-2 text-[13px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'font-semibold text-[#2563EB] dark:text-[#60A5FA] after:absolute after:bottom-0 after:inset-x-0 after:h-[2px] after:bg-[#2563EB] dark:after:bg-[#60A5FA] after:rounded-full'
                        : 'font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>

            {filteredDexEntries.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                  Không tìm thấy mẫu Dex phù hợp với bộ lọc hiện tại.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDexDiscoveryFilter('all');
                    setHabitatFilter('all');
                    setSearchQuery('');
                  }}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl border border-[var(--border-hairline)] text-[14px] font-semibold cursor-pointer"
                >
                  Hiện toàn bộ mục lục
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filteredDexEntries.map((entry) => {
                  const isSelected = activeDexEntry.key === entry.key;
                  const cardId = entry.card?.id ?? '';
                  const hasValidImg = Boolean(
                    entry.discovered && entry.card?.imageUrl && !brokenImageIds[cardId],
                  );
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      onClick={() => setActiveDexKey(entry.key)}
                      className={`group rounded-2xl p-2.5 text-left transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-2 ${
                        entry.discovered
                          ? isSelected
                            ? 'bg-[#EFF6FF] dark:bg-[#1E293B] border-2 border-[#2563EB] shadow-sm'
                            : 'bg-[#FFFFFF] dark:bg-[#0F172A] border border-[var(--border-hairline)] hover:border-[#2563EB]/55 hover:shadow-xs'
                          : isSelected
                            ? 'bg-[#EEF2FF] dark:bg-[#1E1B4B]/45 border-2 border-[#4F46E5]/65 shadow-sm'
                            : 'bg-[#F8FAFC] dark:bg-[#090D16] border border-dashed border-[#CBD5E1] dark:border-[#334155] hover:border-[#64748B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                        <span
                          className={
                            entry.discovered
                              ? 'font-bold text-[#2563EB] dark:text-[#60A5FA]'
                              : 'font-semibold text-[#64748B] dark:text-[#94A3B8]'
                          }
                        >
                          {entry.dexCode}
                        </span>
                        {!entry.discovered && (
                          <Lock className="w-3 h-3 text-[#94A3B8]" aria-hidden="true" />
                        )}
                      </div>

                      <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-[#F1F5F9] dark:bg-[#111827] flex items-center justify-center">
                        {hasValidImg && entry.card ? (
                          <img
                            src={entry.card.imageUrl}
                            alt={entry.word}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImageIds((prev) => ({ ...prev, [entry.card!.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <DexSilhouetteIcon
                            slug={entry.iconSlug}
                            discovered={entry.discovered}
                            className="w-9 h-9"
                          />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p
                          className={`font-display-serif text-[15px] font-bold truncate ${
                            entry.discovered
                              ? 'text-[#0F172A] dark:text-[#F1F5F9]'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {entry.discovered ? entry.word : '???'}
                        </p>
                        <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                          {entry.discovered ? entry.meaningVi : entry.word}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : cards.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-12 space-y-4 rounded-3xl bg-[#F7F7F5] dark:bg-[#0F172A] border border-[var(--border-hairline)]">
          <div className="w-40 h-40 sm:w-48 sm:h-48 flex items-center justify-center">
            <img
              src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
              alt="Linh vật Lumi chờ bạn chụp mẫu đầu tiên"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain animate-soft-float dark:hidden"
            />
            <img
              src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
              alt="Linh vật Lumi chờ bạn chụp mẫu đầu tiên"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain animate-soft-float hidden dark:block"
            />
          </div>
          <div className="space-y-1 max-w-sm">
            <p className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Bộ sưu tập Dex còn trống
            </p>
            <p className="text-[14px] text-[#566074] dark:text-[#94A3B8]">
              Chụp đồ vật quanh bạn bằng Camera hoặc lưu từ khi xem Hualo Video để Lumi cất vào sổ từ.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToCapture}
            className="min-h-[48px] px-6 py-2.5 rounded-2xl duo-btn-blue text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Camera className="w-5 h-5" aria-hidden="true" />
            <span>Chụp mẫu đầu tiên</span>
          </button>
        </div>
      ) : viewMode === 'habitats' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {habitatStats.map((stat) => {
            const pct =
              stat.totalCount > 0 ? Math.round((stat.masteredCount / stat.totalCount) * 100) : 0;
            return (
              <div
                key={stat.definition.id}
                className="studio-card p-5 rounded-3xl shadow-xs flex flex-col justify-between space-y-4 transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      {stat.definition.labelVi}
                    </h3>
                    <span className="text-[14px] font-mono font-bold tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                      {stat.totalCount} mẫu
                    </span>
                  </div>
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    {stat.definition.subtitleVi}
                  </p>
                  <div className="text-[13px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    Ảnh thật {stat.photoCount} · Thuần thục {stat.masteredCount} ({pct}%)
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#1F2937] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: stat.definition.accentColor,
                      }}
                    />
                  </div>
                </div>

                {stat.sampleCards.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      Mẫu tiêu biểu
                    </p>
                    <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A]">
                      {stat.sampleCards.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => openCardInspector(sample.id, 'profile')}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer transition-colors first:rounded-t-xl last:rounded-b-xl"
                        >
                          <span className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                            <span className="font-mono text-[12px] text-[#2563EB] dark:text-[#60A5FA] mr-1.5">
                              {formatDexNumber(dexIndexMap.get(sample.id) ?? 1)}
                            </span>
                            {sample.word}
                          </span>
                          <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate max-w-[130px]">
                            {sample.meaningVi}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    Chưa có mẫu nào trong chủ đề này.
                  </p>
                )}

                <button
                  type="button"
                  disabled={stat.totalCount === 0}
                  onClick={() => {
                    setHabitatFilter(stat.definition.id);
                    setViewMode('grid');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="min-h-[44px] w-full px-4 py-2 rounded-2xl duo-btn-surface disabled:opacity-40 text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  {stat.totalCount > 0 ? 'Xem toàn bộ chủ đề này' : 'Chưa có mẫu vật'}
                </button>
              </div>
            );
          })}
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-10 space-y-4">
          <p className="text-[16px] text-[#64748B] dark:text-[#94A3B8]">
            Không có mẫu Dex nào khớp với "{searchQuery.trim() || 'bộ lọc hiện tại'}".
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => void handleQuickSmartLookup()}
                className="min-h-[44px] px-5 py-2 rounded-2xl duo-btn-blue text-[15px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Tra từ điển "{searchQuery.trim()}"</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setHabitatFilter('all');
                setMasteryFilter('all');
                setSourceFilter('all');
                setSelectedWordbookId('all');
                setQuickDictResult(null);
              }}
              className="min-h-[44px] px-5 py-2 rounded-2xl duo-btn-surface text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-bold cursor-pointer"
            >
              Đặt lại bộ lọc
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {pagedCards.map((card) => (
                <DexGridCard
                  key={card.id}
                  card={card}
                  dexNumber={dexIndexMap.get(card.id) ?? 1}
                  speechRate={speechRate}
                  onOpenDetail={openCardInspector}
                  onNoVoice={onNoVoice}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
              {pagedCards.map((card) => (
                <SwipeableDeckRow
                  key={card.id}
                  card={card}
                  dexNumber={dexIndexMap.get(card.id) ?? 1}
                  isSwiped={swipedCardId === card.id}
                  speechRate={speechRate}
                  onSetSwiped={setSwipedCardId}
                  onOpenDetail={openCardInspector}
                  onDelete={onDeleteCard}
                  onNoVoice={onNoVoice}
                />
              ))}
            </div>
          )}

          {hasMore && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="min-h-[44px] px-6 py-2 rounded-2xl duo-btn-surface text-[#0F172A] dark:text-[#F1F5F9] text-[15px] font-bold cursor-pointer"
              >
                Tải thêm ({filteredCards.length - pagedCards.length} mẫu)
              </button>
            </div>
          )}
        </div>
      )}

      <WordStoreModal
        isOpen={showWordStore}
        onClose={() => setShowWordStore(false)}
        cards={cards}
        defaultSpeechSpeed={defaultSpeechSpeed}
        onInstallPack={onInstallWordStorePack}
        onNoVoice={onNoVoice}
      />
    </section>
  );
}
