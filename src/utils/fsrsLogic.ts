import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs';
import type { FsrsSnapshot, VocabCard } from '../types/card';

const scheduler = fsrs();

export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

const GRADE_MAP: Record<ReviewGrade, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

function toFsrsCard(snapshot: FsrsSnapshot | undefined, now: Date): Card {
  if (!snapshot) {
    return createEmptyCard(now);
  }
  return {
    due: new Date(snapshot.due),
    stability: snapshot.stability,
    difficulty: snapshot.difficulty,
    scheduled_days: snapshot.scheduled_days,
    learning_steps: snapshot.learning_steps ?? 0,
    reps: snapshot.reps,
    lapses: snapshot.lapses,
    state: snapshot.state as State,
    last_review: snapshot.last_review ? new Date(snapshot.last_review) : undefined,
  };
}

function toFsrsSnapshot(card: Card): FsrsSnapshot {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
  };
}

export function createInitialFsrsState(now: Date = new Date()): FsrsSnapshot {
  return toFsrsSnapshot(createEmptyCard(now));
}

export function formatIntervalVi(dueDate: Date, now: Date = new Date()): string {
  const diffMs = Math.max(0, dueDate.getTime() - now.getTime());
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return '1 phút';
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ngày`;
  const months = Math.round(days / 30);
  return `${months} tháng`;
}

export function getReviewPreviewIntervals(
  card: VocabCard,
  now: Date = new Date(),
): Record<ReviewGrade, string> {
  const fsrsCard = toFsrsCard(card.fsrs, now);
  const scheduling = scheduler.repeat(fsrsCard, now);

  return {
    again: formatIntervalVi(scheduling[Rating.Again].card.due, now),
    hard: formatIntervalVi(scheduling[Rating.Hard].card.due, now),
    good: formatIntervalVi(scheduling[Rating.Good].card.due, now),
    easy: formatIntervalVi(scheduling[Rating.Easy].card.due, now),
  };
}

export function applyFsrsRating(
  card: VocabCard,
  grade: ReviewGrade,
  now: Date = new Date(),
): { updatedCard: VocabCard; wasNewCard: boolean } {
  const fsrsCard = toFsrsCard(card.fsrs, now);
  const wasNewCard = fsrsCard.reps === 0;
  const result = scheduler.next(fsrsCard, now, GRADE_MAP[grade]);

  return {
    updatedCard: {
      ...card,
      fsrs: toFsrsSnapshot(result.card),
    },
    wasNewCard,
  };
}

export interface TodayReviewSummary {
  dueCards: VocabCard[];
  newCards: VocabCard[];
  queue: VocabCard[];
}

export function getTodayReviewQueue(
  cards: VocabCard[],
  newCardsPerDay: number,
  newCardsReviewedToday: number,
  now: Date = new Date(),
): TodayReviewSummary {
  const nowMs = now.getTime();
  const dueCards: VocabCard[] = [];
  const allNewCards: VocabCard[] = [];

  for (const card of cards) {
    const reps = card.fsrs?.reps ?? 0;
    if (reps === 0) {
      allNewCards.push(card);
    } else {
      const dueMs = card.fsrs?.due ? new Date(card.fsrs.due).getTime() : 0;
      if (dueMs <= nowMs) {
        dueCards.push(card);
      }
    }
  }

  dueCards.sort((a, b) => {
    const da = a.fsrs?.due ? new Date(a.fsrs.due).getTime() : 0;
    const db = b.fsrs?.due ? new Date(b.fsrs.due).getTime() : 0;
    return da - db;
  });

  const remainingNewAllowance = Math.max(0, newCardsPerDay - newCardsReviewedToday);
  const newCards = allNewCards.slice(0, remainingNewAllowance);

  return {
    dueCards,
    newCards,
    queue: [...dueCards, ...newCards],
  };
}
