import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFsrsRating,
  createInitialFsrsState,
  formatIntervalVi,
  getReviewPreviewIntervals,
  getTodayReviewQueue,
} from './fsrsLogic';
import type { VocabCard } from '../types/card';

function makeCard(id: string, word: string, now: Date): VocabCard {
  return {
    id,
    lang: 'en',
    word,
    phonetic: '/test/',
    meaningVi: 'nghĩa mẫu',
    exampleEn: 'This is a test.',
    exampleVi: 'Đây là thử nghiệm.',
    imageUrl: '/test.jpg',
    addedAt: now.toISOString(),
    fsrs: createInitialFsrsState(now),
  };
}

test('FSRS schedules Easy > Good > Hard > Again intervals', () => {
  const now = new Date('2026-11-27T10:00:00.000Z');
  const card = makeCard('1', 'cup', now);

  const easy = applyFsrsRating(card, 'easy', now).updatedCard;
  const good = applyFsrsRating(card, 'good', now).updatedCard;
  const hard = applyFsrsRating(card, 'hard', now).updatedCard;
  const again = applyFsrsRating(card, 'again', now).updatedCard;

  const easyDue = new Date(easy.fsrs!.due).getTime();
  const goodDue = new Date(good.fsrs!.due).getTime();
  const hardDue = new Date(hard.fsrs!.due).getTime();
  const againDue = new Date(again.fsrs!.due).getTime();

  assert.ok(easyDue > goodDue, 'Easy due should be later than Good');
  assert.ok(goodDue >= hardDue, 'Good due should be >= Hard');
  assert.ok(hardDue >= againDue, 'Hard due should be >= Again');
});

test('getReviewPreviewIntervals returns non-empty Vietnamese intervals', () => {
  const now = new Date('2026-11-27T10:00:00.000Z');
  const card = makeCard('1', 'pen', now);
  const intervals = getReviewPreviewIntervals(card, now);

  assert.ok(intervals.again.length > 0);
  assert.ok(intervals.hard.length > 0);
  assert.ok(intervals.good.length > 0);
  assert.ok(intervals.easy.length > 0);
});

test('getTodayReviewQueue respects newCardsPerDay and due timestamps', () => {
  const now = new Date('2026-11-27T10:00:00.000Z');
  const cards: VocabCard[] = [];
  for (let i = 0; i < 8; i++) {
    cards.push(makeCard(`new-${i}`, `word${i}`, now));
  }
  const reviewedCard = applyFsrsRating(makeCard('due-1', 'apple', now), 'again', now).updatedCard;
  // Force due date into past to simulate due card
  reviewedCard.fsrs!.due = new Date('2026-11-27T09:50:00.000Z').toISOString();
  cards.push(reviewedCard);

  const summary = getTodayReviewQueue(cards, 5, 2, now);
  assert.equal(summary.dueCards.length, 1);
  assert.equal(summary.newCards.length, 3);
  assert.equal(summary.queue.length, 4);
});

test('formatIntervalVi formats minutes, hours, and days', () => {
  const now = new Date('2026-11-27T10:00:00.000Z');
  assert.equal(formatIntervalVi(new Date('2026-11-27T10:10:00.000Z'), now), '10 phút');
  assert.equal(formatIntervalVi(new Date('2026-11-27T15:00:00.000Z'), now), '5 giờ');
  assert.equal(formatIntervalVi(new Date('2026-11-30T10:00:00.000Z'), now), '3 ngày');
});
