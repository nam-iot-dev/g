import assert from 'node:assert/strict';
import test from 'node:test';
import type { VocabCard } from '../types/card.ts';
import {
  buildDefaultWordbooks,
  filterCardsByWordbookAndMastery,
  getCardMasteryTier,
  getWordbookMasteryBreakdown,
  tokenizeSentenceForOrderGame,
} from './wordbookLogic.ts';

function makeCard(partial: Partial<VocabCard>): VocabCard {
  return {
    id: partial.id ?? 'c1',
    lang: 'en',
    word: partial.word ?? 'cup',
    phonetic: '/kʌp/',
    meaningVi: partial.meaningVi ?? 'cái cốc',
    exampleEn: partial.exampleEn ?? 'I drink from a cup.',
    exampleVi: 'Tôi uống nước từ cái cốc.',
    imageUrl: '',
    addedAt: partial.addedAt ?? '2026-11-27T10:00:00.000Z',
    ...partial,
  };
}

test('buildDefaultWordbooks creates 3 default Vietnamese wordbooks', () => {
  const books = buildDefaultWordbooks();
  assert.equal(books.length, 3);
  assert.equal(books[0].id, 'wb-camera');
});

test('getCardMasteryTier classifies new, learning, and mastered cards accurately', () => {
  const newCard = makeCard({ id: 'new' });
  const learningCard = makeCard({
    id: 'learning',
    fsrs: {
      due: '2026-12-01T00:00:00.000Z',
      stability: 4,
      difficulty: 5,
      scheduled_days: 4,
      learning_steps: 0,
      reps: 2,
      lapses: 0,
      state: 2,
    },
  });
  const masteredCard = makeCard({
    id: 'mastered',
    fsrs: {
      due: '2026-12-28T00:00:00.000Z',
      stability: 24,
      difficulty: 4,
      scheduled_days: 25,
      learning_steps: 0,
      reps: 5,
      lapses: 0,
      state: 2,
    },
  });

  assert.equal(getCardMasteryTier(newCard), 'new');
  assert.equal(getCardMasteryTier(learningCard), 'learning');
  assert.equal(getCardMasteryTier(masteredCard), 'mastered');
});

test('filterCardsByWordbookAndMastery scopes by wordbook, mastery, and search query', () => {
  const cards = [
    makeCard({ id: '1', word: 'cup', wordbookId: 'wb-camera' }),
    makeCard({
      id: '2',
      word: 'latte',
      meaningVi: 'cà phê sữa',
      wordbookId: 'wb-video',
      sourceType: 'video',
      fsrs: {
        due: '2026-12-28T00:00:00.000Z',
        stability: 25,
        difficulty: 4,
        scheduled_days: 25,
        learning_steps: 0,
        reps: 5,
        lapses: 0,
        state: 2,
      },
    }),
  ];

  assert.equal(filterCardsByWordbookAndMastery(cards, 'wb-video', 'all', '', 'newest').length, 1);
  assert.equal(filterCardsByWordbookAndMastery(cards, 'all', 'mastered', '', 'newest')[0].word, 'latte');
  assert.equal(filterCardsByWordbookAndMastery(cards, 'all', 'all', 'cà phê', 'newest').length, 1);

  const summary = getWordbookMasteryBreakdown(cards, 'wb-video');
  assert.deepEqual(summary, { total: 1, newCount: 0, learningCount: 0, masteredCount: 1 });
});

test('tokenizeSentenceForOrderGame strips trailing punctuation and splits tokens', () => {
  assert.deepEqual(tokenizeSentenceForOrderGame('I drink water from a cup.'), [
    'I',
    'drink',
    'water',
    'from',
    'a',
    'cup',
  ]);
});

test('filterCardsByWordbookAndMastery filters by sourceTypeFilter', () => {
  const cards = [
    makeCard({ id: '1', word: 'mug' }),
    makeCard({ id: '2', word: 'posture', sourceType: 'video', wordbookId: 'wb-video' }),
    makeCard({ id: '3', word: 'resilient', sourceType: 'lookup', wordbookId: 'wb-video' }),
  ];
  assert.equal(
    filterCardsByWordbookAndMastery(cards, 'all', 'all', '', 'newest', 'camera').length,
    1,
  );
  assert.equal(
    filterCardsByWordbookAndMastery(cards, 'all', 'all', '', 'newest', 'video')[0].word,
    'posture',
  );
  assert.equal(
    filterCardsByWordbookAndMastery(cards, 'all', 'all', '', 'newest', 'lookup')[0].word,
    'resilient',
  );
});
