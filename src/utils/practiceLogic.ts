import type { CefrLevel } from '../types/card';

export function normalizeEnglishTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export interface WordDiffResult {
  word: string;
  matched: boolean;
}

export interface SentenceComparison {
  accuracyPercent: number;
  expectedTokens: WordDiffResult[];
  extraSpokenCount: number;
}

export function compareEnglishSentences(
  expected: string,
  actual: string,
): SentenceComparison {
  const expTokens = normalizeEnglishTokens(expected);
  const actTokens = normalizeEnglishTokens(actual);

  if (expTokens.length === 0) {
    return { accuracyPercent: 0, expectedTokens: [], extraSpokenCount: actTokens.length };
  }

  let matchedCount = 0;
  const usedActual = new Set<number>();

  const expectedTokens: WordDiffResult[] = expTokens.map((exp, idx) => {
    if (actTokens[idx] === exp && !usedActual.has(idx)) {
      usedActual.add(idx);
      matchedCount += 1;
      return { word: exp, matched: true };
    }
    const nearbyIdx = actTokens.findIndex(
      (tok, actIdx) => !usedActual.has(actIdx) && tok === exp,
    );
    if (nearbyIdx !== -1) {
      usedActual.add(nearbyIdx);
      matchedCount += 1;
      return { word: exp, matched: true };
    }
    return { word: exp, matched: false };
  });

  const accuracyPercent = Math.round((matchedCount / expTokens.length) * 100);
  const extraSpokenCount = Math.max(0, actTokens.length - matchedCount);

  return { accuracyPercent, expectedTokens, extraSpokenCount };
}

export function buildFillBlankHint(word: string): string {
  const trimmed = word.trim();
  if (trimmed.length <= 2) {
    return `${trimmed[0] ?? ''}_`;
  }
  const chars = trimmed.split('');
  return chars
    .map((ch, idx) => {
      if (ch === ' ' || ch === '-') return ch;
      if (idx === 0 || idx === chars.length - 1) return ch;
      if (chars.length >= 7 && idx === Math.floor(chars.length / 2)) return ch;
      return '_';
    })
    .join(' ');
}

export function computePlacementLevel(correctCount: number, total: number): CefrLevel {
  const ratio = total > 0 ? correctCount / total : 0;
  if (ratio >= 0.8) return 'B1';
  if (ratio >= 0.5) return 'A2';
  return 'A1';
}

export function tokenizeReadingPassage(passage: string): { text: string; isWord: boolean }[] {
  const parts = passage.split(/([A-Za-z'-]+)/g);
  return parts
    .filter((p) => p.length > 0)
    .map((p) => ({
      text: p,
      isWord: /^[A-Za-z][A-Za-z'-]*$/.test(p),
    }));
}
