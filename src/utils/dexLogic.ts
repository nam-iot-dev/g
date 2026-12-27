import type {
  DexDossier,
  DexHabitatDefinition,
  DexHabitatId,
  VocabCard,
} from '../types/card';
import { getCardMasteryTier } from './wordbookLogic';

const DEX_CACHE_KEY = 'lingualens_v1_dex_dossier_cache_v1';

export const DEX_HABITATS: DexHabitatDefinition[] = [
  {
    id: 'home-objects',
    labelVi: 'Đồ vật quanh nhà',
    subtitleVi: 'Vật dụng cá nhân, nội thất, đồ dùng quen thuộc quanh bạn',
    accentColor: '#2563EB',
  },
  {
    id: 'food-cafe',
    labelVi: 'Ẩm thực & Quán xá',
    subtitleVi: 'Đồ uống, món ăn, thực đơn và giao tiếp gọi món',
    accentColor: '#D97706',
  },
  {
    id: 'work-tech',
    labelVi: 'Công việc & Công nghệ',
    subtitleVi: 'Thiết bị số, văn phòng, họp hành và email chuyên nghiệp',
    accentColor: '#059669',
  },
  {
    id: 'media-reading',
    labelVi: 'Video & Đọc hiểu',
    subtitleVi: 'Cụm từ thực chiến từ YouTube, bài báo và Extension Web',
    accentColor: '#7C3AED',
  },
  {
    id: 'daily-life',
    labelVi: 'Giao tiếp hằng ngày',
    subtitleVi: 'Từ vựng và mẫu câu phản xạ nhanh mọi tình huống',
    accentColor: '#0284C7',
  },
];

const FOOD_KEYWORDS =
  /\b(cup|mug|coffee|tea|latte|espresso|apple|banana|bread|rice|cake|plate|bowl|spoon|fork|knife|glass|bottle|water|milk|juice|soup|menu|cafe|kitchen|breakfast|lunch|dinner|fruit|snack|drink|restaurant)\b/i;

const WORK_TECH_KEYWORDS =
  /\b(laptop|computer|keyboard|mouse|monitor|screen|phone|smartphone|charger|cable|headphones|desk|notebook|pen|pencil|calendar|meeting|deadline|project|report|office|email|schedule|agenda|software|app|code|camera)\b/i;

export function formatDexNumber(indexNumber: number): string {
  const safe = Math.max(1, Math.floor(indexNumber));
  return `#${String(safe).padStart(3, '0')}`;
}

/**
 * Deterministically assigns sequential Dex discovery numbers (#001, #002, ...)
 * sorted chronologically from oldest discovered card to newest.
 */
export function assignDexIndices(cards: VocabCard[]): Map<string, number> {
  const sorted = [...cards].sort((a, b) => {
    const tA = new Date(a.addedAt).getTime();
    const tB = new Date(b.addedAt).getTime();
    const safeA = Number.isFinite(tA) ? tA : 0;
    const safeB = Number.isFinite(tB) ? tB : 0;
    if (safeA !== safeB) return safeA - safeB;
    return a.id.localeCompare(b.id);
  });

  const indexMap = new Map<string, number>();
  sorted.forEach((card, idx) => {
    indexMap.set(card.id, idx + 1);
  });
  return indexMap;
}

export function classifyDexHabitat(card: VocabCard): DexHabitatId {
  const textBlob = `${card.word} ${card.meaningVi} ${card.sourceTitle ?? ''}`;

  if (FOOD_KEYWORDS.test(textBlob)) {
    return 'food-cafe';
  }
  if (card.wordbookId === 'wb-office' || WORK_TECH_KEYWORDS.test(textBlob)) {
    return 'work-tech';
  }
  if (
    card.sourceType === 'video' ||
    card.sourceType === 'reading' ||
    card.sourceType === 'extension' ||
    card.wordbookId === 'wb-video'
  ) {
    return 'media-reading';
  }
  if (card.sourceType === 'camera' || card.wordbookId === 'wb-camera') {
    return 'home-objects';
  }
  return 'daily-life';
}

export function getDexHabitatLabelVi(habitatId: DexHabitatId): string {
  return DEX_HABITATS.find((h) => h.id === habitatId)?.labelVi ?? 'Giao tiếp hằng ngày';
}

export interface DexHabitatStat {
  definition: DexHabitatDefinition;
  totalCount: number;
  masteredCount: number;
  photoCount: number;
  sampleCards: VocabCard[];
}

export function getDexHabitatStats(cards: VocabCard[]): DexHabitatStat[] {
  const grouped = new Map<DexHabitatId, VocabCard[]>();
  for (const def of DEX_HABITATS) {
    grouped.set(def.id, []);
  }
  for (const card of cards) {
    const habitat = classifyDexHabitat(card);
    grouped.get(habitat)?.push(card);
  }

  return DEX_HABITATS.map((definition) => {
    const list = grouped.get(definition.id) ?? [];
    let masteredCount = 0;
    let photoCount = 0;
    for (const c of list) {
      if (getCardMasteryTier(c) === 'mastered') masteredCount += 1;
      if (c.imageUrl && c.imageUrl.trim().length > 0) photoCount += 1;
    }
    return {
      definition,
      totalCount: list.length,
      masteredCount,
      photoCount,
      sampleCards: list.slice(0, 4),
    };
  });
}

export interface DexExplorerRank {
  levelNumber: number;
  titleVi: string;
  nextTitleVi: string | null;
  currentEntries: number;
  nextMilestone: number;
  progressPct: number;
  photoSpecimenCount: number;
  masteredCount: number;
}

export function getDexExplorerRank(cards: VocabCard[]): DexExplorerRank {
  const total = cards.length;
  let photoSpecimenCount = 0;
  let masteredCount = 0;

  for (const card of cards) {
    if (card.imageUrl && card.imageUrl.trim().length > 0) {
      photoSpecimenCount += 1;
    }
    if (getCardMasteryTier(card) === 'mastered') {
      masteredCount += 1;
    }
  }

  const tiers = [
    { min: 0, max: 10, level: 1, titleVi: 'Tân binh Khám phá', next: 'Nhà Sưu tầm' },
    { min: 10, max: 30, level: 2, titleVi: 'Nhà Sưu tầm', next: 'Nhà Thám hiểm Thực địa' },
    { min: 30, max: 75, level: 3, titleVi: 'Nhà Thám hiểm Thực địa', next: 'Học giả Hualolend' },
    { min: 75, max: 150, level: 4, titleVi: 'Học giả Hualolend', next: 'Bậc thầy Hualolend' },
    { min: 150, max: 300, level: 5, titleVi: 'Bậc thầy Hualolend', next: null },
  ];

  const active =
    tiers.find((t) => total < t.max) ?? tiers[tiers.length - 1];
  const span = Math.max(1, active.max - active.min);
  const progressPct =
    active.next === null
      ? 100
      : Math.min(100, Math.max(0, Math.round(((total - active.min) / span) * 100)));

  return {
    levelNumber: active.level,
    titleVi: active.titleVi,
    nextTitleVi: active.next,
    currentEntries: total,
    nextMilestone: active.max,
    progressPct,
    photoSpecimenCount,
    masteredCount,
  };
}

function readCacheStore(): Record<string, DexDossier> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(DEX_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, DexDossier>) : {};
  } catch {
    return {};
  }
}

export function loadDexDossierFromCache(word: string): DexDossier | null {
  const key = word.trim().toLowerCase();
  if (!key) return null;
  const store = readCacheStore();
  return store[key] ?? null;
}

export function saveDexDossierToCache(word: string, dossier: DexDossier): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const key = word.trim().toLowerCase();
  if (!key) return;
  try {
    const store = readCacheStore();
    const keys = Object.keys(store);
    if (keys.length >= 120 && !store[key]) {
      // Keep cache compact (evict oldest entry)
      delete store[keys[0]];
    }
    store[key] = dossier;
    window.localStorage.setItem(DEX_CACHE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
