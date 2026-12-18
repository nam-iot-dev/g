import type { CardSourceType, MasteryTier, SortOrder, VocabCard, Wordbook } from '../types/card';
import { filterAndSortCards } from './deckLogic';

export function buildDefaultWordbooks(): Wordbook[] {
  return [
    {
      id: 'wb-camera',
      nameVi: 'Từ quanh nhà (Chụp ảnh)',
      descriptionVi: 'Từ vựng chụp trực tiếp từ đồ vật xung quanh bạn',
      createdAt: '2026-11-01T00:00:00.000Z',
      isDefault: true,
    },
    {
      id: 'wb-video',
      nameVi: 'Từ Video & Bài đọc',
      descriptionVi: 'Từ và cụm từ lưu khi xem video song ngữ hoặc đọc báo',
      createdAt: '2026-11-02T00:00:00.000Z',
      isDefault: true,
    },
    {
      id: 'wb-office',
      nameVi: 'Giao tiếp & Công sở',
      descriptionVi: 'Mẫu từ vựng giao tiếp hằng ngày và cuộc họp',
      createdAt: '2026-11-03T00:00:00.000Z',
      isDefault: true,
    },
  ];
}

export function getCardMasteryTier(card: VocabCard): Exclude<MasteryTier, 'all'> {
  if (!card.fsrs || card.fsrs.reps === 0) {
    return 'new';
  }
  if (card.fsrs.scheduled_days >= 21 || card.fsrs.stability >= 21) {
    return 'mastered';
  }
  return 'learning';
}

export function getMasteryLabelVi(tier: Exclude<MasteryTier, 'all'>): string {
  if (tier === 'mastered') return 'Thành thạo';
  if (tier === 'learning') return 'Đang ôn';
  return 'Mới';
}

export function resolveCardWordbookId(card: VocabCard): string {
  if (card.wordbookId) return card.wordbookId;
  if (card.sourceType === 'video' || card.sourceType === 'reading' || card.sourceType === 'lookup') {
    return 'wb-video';
  }
  return 'wb-camera';
}

export function filterCardsByWordbookAndMastery(
  cards: VocabCard[],
  wordbookId: string,
  masteryTier: MasteryTier,
  query: string,
  sortOrder: SortOrder,
  sourceTypeFilter: CardSourceType | 'all' = 'all',
): VocabCard[] {
  const scoped = cards.filter((card) => {
    const matchesBook =
      wordbookId === 'all' || resolveCardWordbookId(card) === wordbookId;
    if (!matchesBook) return false;
    if (sourceTypeFilter !== 'all') {
      const effectiveSource: CardSourceType = card.sourceType ?? 'camera';
      if (effectiveSource !== sourceTypeFilter) return false;
    }
    if (masteryTier === 'all') return true;
    return getCardMasteryTier(card) === masteryTier;
  });

  return filterAndSortCards(scoped, query, sortOrder);
}

export function tokenizeSentenceForOrderGame(sentence: string): string[] {
  const clean = sentence.trim().replace(/[.!?]+$/, '');
  return clean.split(/\s+/).filter(Boolean);
}

export interface WordbookMasteryBreakdown {
  total: number;
  newCount: number;
  learningCount: number;
  masteredCount: number;
}

export function getWordbookMasteryBreakdown(
  cards: VocabCard[],
  wordbookId: string,
): WordbookMasteryBreakdown {
  let total = 0;
  let newCount = 0;
  let learningCount = 0;
  let masteredCount = 0;

  for (const card of cards) {
    if (wordbookId !== 'all' && resolveCardWordbookId(card) !== wordbookId) continue;
    total += 1;
    const tier = getCardMasteryTier(card);
    if (tier === 'new') newCount += 1;
    else if (tier === 'learning') learningCount += 1;
    else masteredCount += 1;
  }

  return { total, newCount, learningCount, masteredCount };
}

