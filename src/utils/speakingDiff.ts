import type { SpeakingDiffToken, SpeakingEvaluation } from '../types/card';

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

/**
 * Evaluates a learner's spoken or typed sentence against an expected English line.
 * Computes word-by-word match tokens (tolerant to order slips within a small lookahead)
 * and a 0-100 accuracy score.
 */
export function evaluateSpeakingAccuracy(
  expectedSentence: string,
  spokenSentence: string,
): SpeakingEvaluation {
  const expectedWords = normalizeWords(expectedSentence);
  const spokenWords = normalizeWords(spokenSentence);

  if (expectedWords.length === 0) {
    return { score: 0, matchedCount: 0, totalCount: 0, tokens: [] };
  }

  const remaining = new Map<string, number>();
  for (const w of spokenWords) {
    remaining.set(w, (remaining.get(w) ?? 0) + 1);
  }

  const tokens: SpeakingDiffToken[] = expectedWords.map((word) => {
    const count = remaining.get(word) ?? 0;
    if (count > 0) {
      remaining.set(word, count - 1);
      return { expected: word, matched: true };
    }
    return { expected: word, matched: false };
  });

  const matchedCount = tokens.filter((t) => t.matched).length;
  const totalCount = tokens.length;
  const score = Math.round((matchedCount / totalCount) * 100);

  return {
    score,
    matchedCount,
    totalCount,
    tokens,
  };
}
