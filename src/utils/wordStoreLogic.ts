import type { VocabCard, WordStorePack } from '../types/card';
import { createInitialFsrsState } from './fsrsLogic';

export interface PackInstallStatus {
  total: number;
  installedCount: number;
  remainingCount: number;
  allInstalled: boolean;
}

export function getPackInstallStatus(pack: WordStorePack, cards: VocabCard[]): PackInstallStatus {
  const existing = new Set(cards.map((c) => c.word.trim().toLowerCase()));
  const installedCount = pack.items.filter((item) =>
    existing.has(item.word.trim().toLowerCase()),
  ).length;
  const total = pack.items.length;
  const remainingCount = Math.max(0, total - installedCount);
  return {
    total,
    installedCount,
    remainingCount,
    allInstalled: total > 0 && remainingCount === 0,
  };
}

export function buildCardsFromWordStorePack(
  pack: WordStorePack,
  existingCards: VocabCard[],
  now: Date = new Date(),
): VocabCard[] {
  const existing = new Set(existingCards.map((c) => c.word.trim().toLowerCase()));
  const created: VocabCard[] = [];

  for (let i = 0; i < pack.items.length; i += 1) {
    const item = pack.items[i];
    const key = item.word.trim().toLowerCase();
    if (existing.has(key)) continue;
    existing.add(key);

    created.push({
      id: `ws-${pack.id}-${now.getTime()}-${i}`,
      lang: 'en',
      word: item.word,
      phonetic: item.phonetic,
      partOfSpeech: item.partOfSpeech,
      meaningVi: item.meaningVi,
      exampleEn: item.exampleEn,
      exampleVi: item.exampleVi,
      collocations: item.collocations,
      synonyms: item.synonyms,
      imageUrl: '',
      addedAt: now.toISOString(),
      wordbookId: pack.targetWordbookId,
      sourceType: 'wordstore',
      sourceTitle: pack.titleVi,
      fsrs: createInitialFsrsState(now),
    });
  }

  return created;
}
