import assert from 'node:assert/strict';
import test from 'node:test';
import { buildInitialSampleCards } from '../data/mockCards';
import type { VocabCard } from '../types/card';
import { createInitialFsrsState } from './fsrsLogic';
import { buildUnifiedDexSlots, DEX_FIELD_CATALOG } from './dexCatalog';

test('buildUnifiedDexSlots marks starter cards discovered and remaining field slots as silhouettes', () => {
  const starter = buildInitialSampleCards(new Date('2026-12-01T10:00:00.000Z'));
  const result = buildUnifiedDexSlots(starter);

  assert.equal(result.catalogTotal, DEX_FIELD_CATALOG.length);
  assert.equal(result.catalogDiscovered, 3);
  assert.equal(result.entries[0]?.dexCode, '#001');
  assert.equal(result.entries[0]?.discovered, true);
  assert.equal(result.entries[0]?.word, 'pen');

  const coffeeSlot = result.entries.find((e) => e.dexNumber === 4);
  assert.ok(coffeeSlot);
  assert.equal(coffeeSlot.discovered, false);
  assert.equal(coffeeSlot.word, 'coffee cup');
});

test('buildUnifiedDexSlots unlocks #004 coffee cup when user captures cup or coffee cup and appends custom words after catalog', () => {
  const now = new Date('2026-12-02T09:00:00.000Z');
  const starter = buildInitialSampleCards(now);
  const capturedCup: VocabCard = {
    id: 'cam-cup',
    lang: 'en',
    word: 'coffee cup',
    phonetic: '/ˈkɒf.i kʌp/',
    meaningVi: 'tách cà phê nóng',
    exampleEn: 'I drink coffee from a ceramic coffee cup.',
    exampleVi: 'Tôi uống cà phê bằng tách gốm.',
    imageUrl: '/src/assets/images/card_cup_1795845200011.jpg',
    addedAt: now.toISOString(),
    wordbookId: 'wb-camera',
    sourceType: 'camera',
    fsrs: createInitialFsrsState(now),
  };
  const customVideoWord: VocabCard = {
    id: 'vid-word',
    lang: 'en',
    word: 'resilience',
    phonetic: '/rɪˈzɪl.i.əns/',
    meaningVi: 'khả năng phục hồi',
    exampleEn: 'Resilience helps you keep moving forward.',
    exampleVi: 'Sự bền bỉ giúp bạn tiếp tục tiến bước.',
    imageUrl: '',
    addedAt: now.toISOString(),
    wordbookId: 'wb-video',
    sourceType: 'video',
    fsrs: createInitialFsrsState(now),
  };

  const result = buildUnifiedDexSlots([...starter, capturedCup, customVideoWord]);
  assert.equal(result.catalogDiscovered, 4);

  const slot4 = result.entries.find((e) => e.dexNumber === 4);
  assert.equal(slot4?.discovered, true);
  assert.equal(slot4?.card?.id, 'cam-cup');

  const extraEntry = result.entries[result.entries.length - 1];
  assert.equal(extraEntry?.dexNumber, DEX_FIELD_CATALOG.length + 1);
  assert.equal(extraEntry?.word, 'resilience');
  assert.equal(extraEntry?.discovered, true);
});

test('DEX_FIELD_CATALOG contains 24 field specimens and unlocks #019 eyeglasses via glasses alias', () => {
  assert.equal(DEX_FIELD_CATALOG.length, 24);
  const now = new Date('2026-12-03T09:00:00.000Z');
  const glassesCard: VocabCard = {
    id: 'cam-glasses',
    lang: 'en',
    word: 'glasses',
    phonetic: '/ˈɡlæs.ɪz/',
    meaningVi: 'kính mắt',
    exampleEn: 'I put on my glasses before reading.',
    exampleVi: 'Tôi đeo kính trước khi đọc sách.',
    imageUrl: '',
    addedAt: now.toISOString(),
    wordbookId: 'wb-camera',
    sourceType: 'camera',
    fsrs: createInitialFsrsState(now),
  };
  const result = buildUnifiedDexSlots([glassesCard]);
  const slot19 = result.entries.find((e) => e.dexNumber === 19);
  assert.equal(slot19?.discovered, true);
  assert.equal(slot19?.card?.id, 'cam-glasses');
});
