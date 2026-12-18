import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCardToDeck,
  computeCenterSquareCrop,
  filterAndSortCards,
  formatCardDate,
  isCardInDeck,
  removeCardWithUndo,
  restoreCardFromUndo,
} from './deckLogic';
import type { VocabCard } from '../types/card';

const sampleCards: VocabCard[] = [
  {
    id: '1',
    lang: 'en',
    word: 'pen',
    phonetic: '/pen/',
    meaningVi: 'cái bút bi',
    exampleEn: 'I have a pen.',
    exampleVi: 'Tôi có một cái bút.',
    imageUrl: '/pen.jpg',
    addedAt: '2026-11-27T10:00:00.000Z',
  },
  {
    id: '2',
    lang: 'en',
    word: 'apple',
    phonetic: '/ˈæp.əl/',
    meaningVi: 'quả táo đỏ',
    exampleEn: 'I eat an apple.',
    exampleVi: 'Tôi ăn một quả táo.',
    imageUrl: '/apple.jpg',
    addedAt: '2026-11-26T10:00:00.000Z',
  },
  {
    id: '3',
    lang: 'en',
    word: 'key',
    phonetic: '/kiː/',
    meaningVi: 'chìa khóa',
    exampleEn: 'Here is the key.',
    exampleVi: 'Đây là chìa khóa.',
    imageUrl: '/key.jpg',
    addedAt: '2026-11-25T10:00:00.000Z',
  },
];

test('filterAndSortCards filters by English word or Vietnamese meaning case-insensitively', () => {
  const byWord = filterAndSortCards(sampleCards, 'APPLE', 'newest');
  assert.equal(byWord.length, 1);
  assert.equal(byWord[0].id, '2');

  const byMeaning = filterAndSortCards(sampleCards, 'Chìa Khóa', 'newest');
  assert.equal(byMeaning.length, 1);
  assert.equal(byMeaning[0].id, '3');
});

test('filterAndSortCards sorts by newest and A-Z', () => {
  const newest = filterAndSortCards(sampleCards, '', 'newest');
  assert.deepEqual(
    newest.map((c) => c.word),
    ['pen', 'apple', 'key'],
  );

  const az = filterAndSortCards(sampleCards, '', 'az');
  assert.deepEqual(
    az.map((c) => c.word),
    ['apple', 'key', 'pen'],
  );
});

test('isCardInDeck and addCardToDeck prevent duplicate words', () => {
  assert.equal(isCardInDeck(sampleCards, 'PEN'), true);
  assert.equal(isCardInDeck(sampleCards, 'cup'), false);

  const cupCard: VocabCard = {
    id: '4',
    lang: 'en',
    word: 'cup',
    phonetic: '/kʌp/',
    meaningVi: 'cái cốc',
    exampleEn: 'I drink water from a cup.',
    exampleVi: 'Tôi uống nước từ cái cốc.',
    imageUrl: '/cup.jpg',
    addedAt: '2026-11-28T10:00:00.000Z',
  };

  const added = addCardToDeck(sampleCards, cupCard);
  assert.equal(added.length, 4);
  assert.equal(added[0].word, 'cup');

  const duplicateAttempt = addCardToDeck(added, { ...cupCard, id: '5', word: 'Cup' });
  assert.equal(duplicateAttempt.length, 4);
});

test('removeCardWithUndo and restoreCardFromUndo restore card to exact original index', () => {
  const { nextCards, deletedCard, deletedIndex } = removeCardWithUndo(sampleCards, '2');
  assert.equal(deletedIndex, 1);
  assert.equal(deletedCard?.word, 'apple');
  assert.deepEqual(
    nextCards.map((c) => c.id),
    ['1', '3'],
  );

  const restored = restoreCardFromUndo(nextCards, deletedCard!, deletedIndex);
  assert.deepEqual(
    restored.map((c) => c.id),
    ['1', '2', '3'],
  );
});

test('formatCardDate formats today and dd/mm cleanly', () => {
  const now = new Date('2026-11-27T15:00:00.000Z');
  assert.equal(formatCardDate('2026-11-27T09:00:00.000Z', now), 'Hôm nay');
  assert.equal(formatCardDate('2026-11-25T09:00:00.000Z', now), '25/11');
});

test('computeCenterSquareCrop centers 1:1 box and caps at 640px', () => {
  const landscape = computeCenterSquareCrop(1920, 1080, 640);
  assert.deepEqual(landscape, { sx: 420, sy: 0, sSize: 1080, outputSize: 640 });

  const small = computeCenterSquareCrop(300, 400, 640);
  assert.deepEqual(small, { sx: 0, sy: 50, sSize: 300, outputSize: 300 });
});
