export interface RecallTypingEvaluation {
  status: 'exact' | 'near' | 'wrong';
  normalizedExpected: string;
  normalizedActual: string;
  distance: number;
  feedbackVi: string;
}

export function normalizeRecallAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'()]/g, '')
    .replace(/\s+/g, ' ');
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function evaluateRecallTyping(expectedWord: string, userTyped: string): RecallTypingEvaluation {
  const normalizedExpected = normalizeRecallAnswer(expectedWord);
  const normalizedActual = normalizeRecallAnswer(userTyped);

  if (!normalizedExpected || !normalizedActual) {
    return {
      status: 'wrong',
      normalizedExpected,
      normalizedActual,
      distance: normalizedExpected.length,
      feedbackVi: normalizedExpected
        ? `Chưa nhập đáp án. Đáp án đúng: "${expectedWord.trim()}".`
        : 'Chưa có từ mẫu.',
    };
  }

  if (normalizedExpected === normalizedActual) {
    return {
      status: 'exact',
      normalizedExpected,
      normalizedActual,
      distance: 0,
      feedbackVi: 'Chính xác hoàn toàn!',
    };
  }

  const distance = levenshteinDistance(normalizedExpected, normalizedActual);
  const nearThreshold = normalizedExpected.length >= 8 ? 2 : normalizedExpected.length >= 5 ? 1 : 0;

  if (distance > 0 && distance <= nearThreshold) {
    return {
      status: 'near',
      normalizedExpected,
      normalizedActual,
      distance,
      feedbackVi: `Gần đúng rồi! Chú ý chính tả chuẩn: "${expectedWord.trim()}".`,
    };
  }

  return {
    status: 'wrong',
    normalizedExpected,
    normalizedActual,
    distance,
    feedbackVi: `Chưa khớp. Đáp án đúng là "${expectedWord.trim()}".`,
  };
}
