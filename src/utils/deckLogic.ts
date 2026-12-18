import type { LearningLanguage, SortOrder, VocabCard } from '../types/card';

export function filterAndSortCards(
  cards: VocabCard[],
  query: string,
  sortOrder: SortOrder,
): VocabCard[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('vi');

  const filtered = normalizedQuery
    ? cards.filter((card) => {
        const wordMatch = card.word.toLocaleLowerCase('en').includes(normalizedQuery);
        const meaningMatch = card.meaningVi.toLocaleLowerCase('vi').includes(normalizedQuery);
        return wordMatch || meaningMatch;
      })
    : [...cards];

  filtered.sort((a, b) => {
    if (sortOrder === 'az') {
      return a.word.localeCompare(b.word, 'en', { sensitivity: 'base' });
    }
    return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
  });

  return filtered;
}

export function isCardInDeck(
  cards: VocabCard[],
  word: string,
  lang: LearningLanguage = 'en',
): boolean {
  const targetWord = word.trim().toLocaleLowerCase('en');
  return cards.some(
    (card) => card.lang === lang && card.word.trim().toLocaleLowerCase('en') === targetWord,
  );
}

export function addCardToDeck(cards: VocabCard[], newCard: VocabCard): VocabCard[] {
  if (isCardInDeck(cards, newCard.word, newCard.lang)) {
    return cards;
  }
  return [newCard, ...cards];
}

export interface RemoveResult {
  nextCards: VocabCard[];
  deletedCard: VocabCard | null;
  deletedIndex: number;
}

export function removeCardWithUndo(cards: VocabCard[], cardId: string): RemoveResult {
  const index = cards.findIndex((c) => c.id === cardId);
  if (index === -1) {
    return { nextCards: cards, deletedCard: null, deletedIndex: -1 };
  }
  const deletedCard = cards[index];
  const nextCards = [...cards.slice(0, index), ...cards.slice(index + 1)];
  return { nextCards, deletedCard, deletedIndex: index };
}

export function restoreCardFromUndo(
  cards: VocabCard[],
  deletedCard: VocabCard,
  deletedIndex: number,
): VocabCard[] {
  if (cards.some((c) => c.id === deletedCard.id)) {
    return cards;
  }
  const clampedIndex = Math.max(0, Math.min(deletedIndex, cards.length));
  return [...cards.slice(0, clampedIndex), deletedCard, ...cards.slice(clampedIndex)];
}

export function formatCardDate(isoString: string, now: Date = new Date()): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return 'Hôm nay';
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

export interface SquareCropRect {
  sx: number;
  sy: number;
  sSize: number;
  outputSize: number;
}

export function computeCenterSquareCrop(
  sourceWidth: number,
  sourceHeight: number,
  maxOutputSize = 640,
): SquareCropRect {
  const safeW = Math.max(1, Math.floor(sourceWidth));
  const safeH = Math.max(1, Math.floor(sourceHeight));
  const sSize = Math.min(safeW, safeH);
  const sx = Math.floor((safeW - sSize) / 2);
  const sy = Math.floor((safeH - sSize) / 2);
  const outputSize = Math.min(sSize, maxOutputSize);
  return { sx, sy, sSize, outputSize };
}
