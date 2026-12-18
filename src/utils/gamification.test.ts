import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeLevelFromXp,
  getBadgesStatus,
  getLastNDaysActivity,
  getMasteredWordCount,
  recordActivityProgress,
} from './gamification.ts';
import { DEFAULT_PROGRESS } from './storage.ts';
import type { VocabCard } from '../types/card.ts';

function makeCard(word: string, scheduledDays: number): VocabCard {
  return {
    id: word,
    lang: 'en',
    word,
    phonetic: '/t/',
    meaningVi: 'nghĩa',
    exampleEn: 'ex',
    exampleVi: 'vd',
    imageUrl: '',
    addedAt: '2026-11-28T00:00:00.000Z',
    fsrs: {
      due: '2026-12-20T00:00:00.000Z',
      stability: 10,
      difficulty: 5,
      scheduled_days: scheduledDays,
      learning_steps: 0,
      reps: 3,
      lapses: 0,
      state: 2,
    },
  };
}

test('computeLevelFromXp calculates levels accurately', () => {
  const l1 = computeLevelFromXp(0);
  assert.equal(l1.level, 1);
  assert.equal(l1.progressPercent, 0);

  const l2 = computeLevelFromXp(100);
  assert.equal(l2.level, 2);
  assert.equal(l2.currentLevelXp, 50);
  assert.equal(l2.xpForNextLevel, 100);
  assert.equal(l2.progressPercent, 50);
});

test('recordActivityProgress increments consecutive streak and resets after gap', () => {
  let p = recordActivityProgress(DEFAULT_PROGRESS, 15, 1, '2026-11-26');
  assert.equal(p.currentStreak, 1);
  assert.equal(p.xp, 15);

  p = recordActivityProgress(p, 10, 1, '2026-11-26');
  assert.equal(p.currentStreak, 1);
  assert.equal(p.activityByDate['2026-11-26'], 2);

  p = recordActivityProgress(p, 10, 1, '2026-11-27');
  assert.equal(p.currentStreak, 2);

  p = recordActivityProgress(p, 10, 1, '2026-11-29');
  assert.equal(p.currentStreak, 1);
  assert.equal(p.longestStreak, 2);
});

test('getMasteredWordCount counts cards with >= 21 scheduled days', () => {
  const cards = [makeCard('cup', 21), makeCard('pen', 20), makeCard('key', 35)];
  assert.equal(getMasteredWordCount(cards), 2);
});

test('getLastNDaysActivity returns exact day series', () => {
  const p = recordActivityProgress(DEFAULT_PROGRESS, 10, 3, '2026-11-28');
  const series = getLastNDaysActivity(p, 7, new Date(2026, 10, 28));
  assert.equal(series.length, 7);
  assert.equal(series[6].date, '2026-11-28');
  assert.equal(series[6].count, 3);
});

test('getBadgesStatus unlocks expected badges', () => {
  const p = { ...DEFAULT_PROGRESS, longestStreak: 3, gamesPlayedCount: 1 };
  const cards = [makeCard('cup', 25)];
  const badges = getBadgesStatus(p, cards);
  assert.equal(badges.find((b) => b.id === 'first-card')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'streak-3')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'game-starter')?.unlocked, true);
  assert.equal(badges.find((b) => b.id === 'collector-10')?.unlocked, false);
});
