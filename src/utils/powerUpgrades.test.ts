import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateRecallTyping } from './recallLogic';
import { parseDeckBackupJson, serializeDeckBackupJson } from './backupLogic';
import { computeGrammarMasteryPercent, getWeakOrLeechCards, isWeakOrLeechCard } from './knowledgeLogic';
import type { VocabCard, Wordbook } from '../types/card';

test('evaluateRecallTyping accepts exact match ignoring case and punctuation', () => {
  const res = evaluateRecallTyping('Ceramic cup', '  ceramic cup! ');
  assert.equal(res.status, 'exact');
  assert.equal(res.distance, 0);
});

test('evaluateRecallTyping marks single-typo long word as near match', () => {
  const res = evaluateRecallTyping('notebook', 'notebok');
  assert.equal(res.status, 'near');
  assert.equal(res.distance, 1);
});

test('evaluateRecallTyping flags wrong answer clearly', () => {
  const res = evaluateRecallTyping('umbrella', 'bicycle');
  assert.equal(res.status, 'wrong');
  assert.ok(res.distance > 2);
});

test('serializeDeckBackupJson and parseDeckBackupJson round-trip cards, wordbooks, and skip duplicates', () => {
  const existingBook: Wordbook = {
    id: 'wb-camera',
    nameVi: 'Từ quanh nhà',
    descriptionVi: 'Mặc định',
    createdAt: '2026-11-01T00:00:00.000Z',
    isDefault: true,
  };
  const customBook: Wordbook = {
    id: 'wb-ielts',
    nameVi: 'IELTS Speaking',
    descriptionVi: 'Cá nhân',
    createdAt: '2026-11-02T00:00:00.000Z',
  };
  const card1: VocabCard = {
    id: 'c1',
    lang: 'en',
    word: 'cup',
    phonetic: '/kʌp/',
    meaningVi: 'cái cốc',
    exampleEn: 'This is a cup.',
    exampleVi: 'Đây là cái cốc.',
    imageUrl: '',
    addedAt: '2026-11-01T00:00:00.000Z',
    wordbookId: 'wb-camera',
  };
  const card2: VocabCard = {
    id: 'c2',
    lang: 'en',
    word: 'resilient',
    phonetic: '/rɪˈzɪliənt/',
    meaningVi: 'kiên cường',
    exampleEn: 'Teams stay resilient.',
    exampleVi: 'Đội ngũ luôn kiên cường.',
    imageUrl: '',
    addedAt: '2026-11-02T00:00:00.000Z',
    wordbookId: 'wb-ielts',
  };

  const json = serializeDeckBackupJson([card1, card2], [existingBook, customBook]);
  const imported = parseDeckBackupJson(json, [card1], [existingBook]);

  assert.equal(imported.skippedDuplicates, 1);
  assert.equal(imported.cardsToAdd.length, 1);
  assert.equal(imported.cardsToAdd[0]?.word, 'resilient');
  assert.equal(imported.wordbooksToAdd.length, 1);
  assert.equal(imported.wordbooksToAdd[0]?.id, 'wb-ielts');
});

test('computeGrammarMasteryPercent and getWeakOrLeechCards calculate mastery and weak cards accurately', () => {
  assert.equal(computeGrammarMasteryPercent(3, 8), 38);
  assert.equal(computeGrammarMasteryPercent(0, 0), 0);

  const easyCard: VocabCard = {
    id: 'e1',
    lang: 'en',
    word: 'water',
    phonetic: '',
    meaningVi: 'nước',
    exampleEn: '',
    exampleVi: '',
    imageUrl: '',
    addedAt: '2026-11-01T00:00:00.000Z',
    fsrs: {
      due: '2026-12-01T00:00:00.000Z',
      stability: 12,
      difficulty: 3,
      scheduled_days: 10,
      learning_steps: 0,
      reps: 4,
      lapses: 0,
      state: 2,
    },
  };
  const leechCard: VocabCard = {
    ...easyCard,
    id: 'l1',
    word: 'conscientious',
    fsrs: {
      due: '2026-12-01T00:00:00.000Z',
      stability: 1.2,
      difficulty: 7.4,
      scheduled_days: 1,
      learning_steps: 1,
      reps: 3,
      lapses: 2,
      state: 3,
    },
  };

  assert.equal(isWeakOrLeechCard(easyCard), false);
  assert.equal(isWeakOrLeechCard(leechCard), true);
  assert.deepEqual(
    getWeakOrLeechCards([easyCard, leechCard]).map((c) => c.id),
    ['l1'],
  );
});
