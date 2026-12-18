import test from 'node:test';
import assert from 'node:assert/strict';
import type { DailyReviewStats, UserProgress } from '../types/card';
import { buildActivityHeatmap, computeDailyQuests } from './questsLogic';

const baseProgress: UserProgress = {
  xp: 50,
  currentStreak: 2,
  longestStreak: 2,
  lastActiveDate: '2026-11-28',
  activityByDate: {
    '2026-11-28': 6,
    '2026-11-27': 2,
  },
  placementLevel: 'A2',
  completedLessonIds: [],
  completedVideoIds: [],
  gamesPlayedCount: 1,
  dictationCompletedCount: 0,
  readingCompletedCount: 0,
  speakingCompletedCount: 0,
};

const baseStats: DailyReviewStats = {
  date: '2026-11-28',
  newCardsReviewedToday: 2,
  reviewedTodayCount: 5,
};

test('computeDailyQuests marks quests completed when targets are met', () => {
  const quests = computeDailyQuests(baseProgress, baseStats, 3);
  assert.equal(quests.length, 4);
  assert.equal(quests[0].completed, true);
  assert.equal(quests[1].completed, true);
  assert.equal(quests[2].completed, false);
  assert.equal(quests[3].completed, true);
});

test('buildActivityHeatmap builds 28 chronological days with accurate intensity levels', () => {
  const map = buildActivityHeatmap(
    baseProgress.activityByDate,
    28,
    new Date('2026-11-28T12:00:00Z'),
  );
  assert.equal(map.length, 28);
  assert.equal(map[27].dateStr, '2026-11-28');
  assert.equal(map[27].level, 3);
  assert.equal(map[26].dateStr, '2026-11-27');
  assert.equal(map[26].level, 1);
  assert.equal(map[0].level, 0);
});
