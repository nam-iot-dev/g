import type { VocabCard } from '../types/card';

const GRAMMAR_SOLVED_KEY = 'lingualens_v1_grammar_solved';

export function loadSolvedGrammarTopicIds(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(GRAMMAR_SOLVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string')))
      : [];
  } catch {
    return [];
  }
}

export function saveSolvedGrammarTopicIds(ids: string[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(GRAMMAR_SOLVED_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeGrammarMasteryPercent(solvedCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((solvedCount / totalCount) * 100)));
}

export function isWeakOrLeechCard(card: VocabCard): boolean {
  const lapses = card.fsrs?.lapses ?? 0;
  const difficulty = card.fsrs?.difficulty ?? 0;
  const reps = card.fsrs?.reps ?? 0;
  const stability = card.fsrs?.stability ?? 0;
  return lapses >= 1 || (reps > 0 && (difficulty >= 6.5 || stability < 2));
}

export function getWeakOrLeechCards(cards: VocabCard[]): VocabCard[] {
  return cards.filter(isWeakOrLeechCard);
}
