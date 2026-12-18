import test from 'node:test';
import assert from 'node:assert/strict';
import { WORD_STORE_PACKS } from '../data/wordStoreData';
import type { VocabCard } from '../types/card';
import { buildCardsFromWordStorePack, getPackInstallStatus } from './wordStoreLogic';

const sampleCard: VocabCard = {
  id: 'c1',
  lang: 'en',
  word: 'Milestone',
  phonetic: '/ˈmaɪl.stoʊn/',
  meaningVi: 'cột mốc',
  exampleEn: 'Key milestone.',
  exampleVi: 'Cột mốc chính.',
  imageUrl: '',
  addedAt: '2026-11-28T00:00:00.000Z',
};

test('getPackInstallStatus detects existing words case-insensitively', () => {
  const pack = WORD_STORE_PACKS[0];
  const status = getPackInstallStatus(pack, [sampleCard]);
  assert.equal(status.total, pack.items.length);
  assert.equal(status.installedCount, 1);
  assert.equal(status.remainingCount, pack.items.length - 1);
  assert.equal(status.allInstalled, false);
});

test('buildCardsFromWordStorePack skips already installed words and attaches FSRS state', () => {
  const pack = WORD_STORE_PACKS[0];
  const newCards = buildCardsFromWordStorePack(pack, [sampleCard], new Date('2026-11-28T10:00:00Z'));
  assert.equal(newCards.length, pack.items.length - 1);
  assert.ok(newCards.every((c) => c.sourceType === 'wordstore' && Boolean(c.fsrs)));
  assert.ok(!newCards.some((c) => c.word.toLowerCase() === 'milestone'));
});
