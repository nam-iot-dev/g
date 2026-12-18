import type {
  ExamResultRecord,
  MistakeRecord,
  MockExamQuestion,
  MockExamTrack,
} from '../types/card';

export function buildStableMistakeId(question: Pick<MockExamQuestion, 'track' | 'questionEn'>): string {
  const seed = `${question.track}:${question.questionEn.trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = (hash >>> 0).toString(36);
  return `m-${question.track}-${unsigned}`.slice(0, 64);
}

export function estimateBandOrLevel(track: MockExamTrack, scorePercent: number): string {
  const pct = Math.max(0, Math.min(100, scorePercent));
  if (track === 'ielts-academic') {
    if (pct >= 90) return 'IELTS 7.5+';
    if (pct >= 75) return 'IELTS 6.5';
    if (pct >= 55) return 'IELTS 5.5';
    return 'IELTS 4.5';
  }
  if (track === 'office-toeic') {
    if (pct >= 90) return 'TOEIC 800+';
    if (pct >= 75) return 'TOEIC 650+';
    if (pct >= 55) return 'TOEIC 500+';
    return 'TOEIC 350+';
  }
  if (pct >= 85) return 'CEFR B2';
  if (pct >= 65) return 'CEFR B1';
  if (pct >= 45) return 'CEFR A2';
  return 'CEFR A1';
}

export function gradeMockExamSession(params: {
  track: MockExamTrack;
  trackTitleVi: string;
  questions: MockExamQuestion[];
  answers: Record<string, number>;
  durationSec: number;
  nowIso?: string;
}): {
  result: ExamResultRecord;
  wrongItems: Array<{ question: MockExamQuestion; pickedIndex: number }>;
} {
  const total = Math.max(1, params.questions.length);
  let correctCount = 0;
  const wrongItems: Array<{ question: MockExamQuestion; pickedIndex: number }> = [];

  for (const q of params.questions) {
    const picked = params.answers[q.id];
    if (picked === q.correctIndex) {
      correctCount += 1;
    } else {
      const safeWrongIdx =
        typeof picked === 'number' && picked >= 0 && picked < q.options.length
          ? picked
          : (q.correctIndex + 1) % q.options.length;
      wrongItems.push({ question: q, pickedIndex: safeWrongIdx });
    }
  }

  const scorePercent = Math.round((correctCount / total) * 100);
  const completedAt = params.nowIso ?? new Date().toISOString();
  const examId = `exam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    result: {
      id: examId,
      track: params.track,
      trackTitleVi: params.trackTitleVi,
      correctCount,
      totalQuestions: total,
      scorePercent,
      estimatedBandOrLevel: estimateBandOrLevel(params.track, scorePercent),
      durationSec: Math.max(0, Math.round(params.durationSec)),
      completedAt,
    },
    wrongItems,
  };
}

export function mergeMistakeIntoNotebook(
  existing: MistakeRecord[],
  question: MockExamQuestion,
  pickedIndex: number,
  nowIso = new Date().toISOString(),
): { nextMistakes: MistakeRecord[]; touched: MistakeRecord } {
  const id = buildStableMistakeId(question);
  const found = existing.find((m) => m.id === id);
  const safeWrongIdx = Math.max(0, Math.min(question.options.length - 1, pickedIndex));

  const updated: MistakeRecord = {
    id,
    track: question.track,
    skill: question.skill,
    promptVi: question.promptVi,
    passageOrScriptEn: question.passageOrScriptEn,
    questionEn: question.questionEn,
    options: [...question.options],
    correctIndex: question.correctIndex,
    lastWrongIndex: safeWrongIdx,
    explanationVi: question.explanationVi,
    wrongCount: found ? Math.min(999, found.wrongCount + 1) : 1,
    resolved: false,
    updatedAt: nowIso,
  };

  const nextMistakes = [updated, ...existing.filter((m) => m.id !== id)];
  return { nextMistakes, touched: updated };
}

export function resolveMistakeInNotebook(
  existing: MistakeRecord[],
  mistakeId: string,
  nowIso = new Date().toISOString(),
): { nextMistakes: MistakeRecord[]; touched: MistakeRecord | null } {
  let touched: MistakeRecord | null = null;
  const nextMistakes = existing.map((m) => {
    if (m.id !== mistakeId) return m;
    touched = { ...m, resolved: true, updatedAt: nowIso };
    return touched;
  });
  return { nextMistakes, touched };
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
