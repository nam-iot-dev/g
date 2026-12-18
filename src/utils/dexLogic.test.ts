import assert from 'node:assert/strict';
import test from 'node:test';
import type { VocabCard } from '../types/card';
import {
  assignDexIndices,
  classifyDexHabitat,
  formatDexNumber,
  getDexExplorerRank,
  getDexHabitatStats,
} from './dexLogic';

function makeCard(overrides: Partial<VocabCard>): VocabCard {
  return {
    id: overrides.id ?? 'c1',
    lang: 'en',
    word: overrides.word ?? 'pen',
    phonetic: '/pen/',
    meaningVi: overrides.meaningVi ?? 'cái bút',
    exampleEn: 'I write with a pen.',
    exampleVi: 'Tôi viết bằng bút.',
    imageUrl: overrides.imageUrl ?? '',
    addedAt: overrides.addedAt ?? '2026-11-25T10:00:00.000Z',
    sourceType: overrides.sourceType,
    wordbookId: overrides.wordbookId,
    fsrs: overrides.fsrs,
  };
}

test('formatDexNumber pads small numbers to 3 digits and preserves larger ones', () => {
  assert.equal(formatDexNumber(1), '#001');
  assert.equal(formatDexNumber(24), '#024');
  assert.equal(formatDexNumber(105), '#105');
});

test('assignDexIndices numbers cards chronologically from oldest to newest', () => {
  const cards = [
    makeCard({ id: 'newest', word: 'lamp', addedAt: '2026-12-02T00:00:00.000Z' }),
    makeCard({ id: 'oldest', word: 'cup', addedAt: '2026-11-01T00:00:00.000Z' }),
    makeCard({ id: 'middle', word: 'book', addedAt: '2026-11-15T00:00:00.000Z' }),
  ];

  const map = assignDexIndices(cards);
  assert.equal(map.get('oldest'), 1);
  assert.equal(map.get('middle'), 2);
  assert.equal(map.get('newest'), 3);
});

test('classifyDexHabitat routes food, tech, media, camera, and daily cards accurately', () => {
  assert.equal(
    classifyDexHabitat(makeCard({ word: 'espresso cup', meaningVi: 'tách cà phê' })),
    'food-cafe',
  );
  assert.equal(
    classifyDexHabitat(makeCard({ word: 'keyboard', meaningVi: 'bàn phím', sourceType: 'camera' })),
    'work-tech',
  );
  assert.equal(
    classifyDexHabitat(makeCard({ word: 'perspective', meaningVi: 'góc nhìn', sourceType: 'video' })),
    'media-reading',
  );
  assert.equal(
    classifyDexHabitat(makeCard({ word: 'armchair', meaningVi: 'ghế bành', sourceType: 'camera' })),
    'home-objects',
  );
  assert.equal(
    classifyDexHabitat(makeCard({ word: 'greeting', meaningVi: 'lời chào', sourceType: 'lesson' })),
    'daily-life',
  );
});

test('getDexHabitatStats aggregates totals, photo specimens, and mastered counts', () => {
  const cards = [
    makeCard({
      id: '1',
      word: 'coffee',
      meaningVi: 'cà phê',
      imageUrl: 'data:image/jpeg;base64,abc',
      fsrs: {
        due: '2026-12-30T00:00:00.000Z',
        stability: 30,
        difficulty: 3,
        scheduled_days: 30,
        learning_steps: 0,
        reps: 4,
        lapses: 0,
        state: 2,
      },
    }),
    makeCard({ id: '2', word: 'laptop', meaningVi: 'máy tính', sourceType: 'camera' }),
  ];

  const stats = getDexHabitatStats(cards);
  const food = stats.find((s) => s.definition.id === 'food-cafe');
  const tech = stats.find((s) => s.definition.id === 'work-tech');
  assert.equal(food?.totalCount, 1);
  assert.equal(food?.photoCount, 1);
  assert.equal(food?.masteredCount, 1);
  assert.equal(tech?.totalCount, 1);
  assert.equal(tech?.photoCount, 0);
});

test('getDexExplorerRank scales rank and milestone smoothly with collection size', () => {
  const starterRank = getDexExplorerRank([makeCard({ id: '1', imageUrl: 'https://x.test/a.jpg' })]);
  assert.equal(starterRank.levelNumber, 1);
  assert.equal(starterRank.titleVi, 'Tân binh Khám phá');
  assert.equal(starterRank.photoSpecimenCount, 1);

  const manyCards = Array.from({ length: 15 }, (_, i) => makeCard({ id: `c-${i}` }));
  const collectorRank = getDexExplorerRank(manyCards);
  assert.equal(collectorRank.levelNumber, 2);
  assert.equal(collectorRank.titleVi, 'Nhà Sưu tầm');
  assert.equal(collectorRank.nextMilestone, 30);
});
