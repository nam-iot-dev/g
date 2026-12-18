import assert from 'node:assert/strict';
import test from 'node:test';
import { exportCardsToAnkiTsv, exportCardsToCsv, parseCsvToCards } from './csvLogic.ts';
import type { VocabCard } from '../types/card.ts';

const sampleCard: VocabCard = {
  id: 'c1',
  lang: 'en',
  word: 'cup',
  phonetic: '/kʌp/',
  meaningVi: 'cái cốc, ly',
  exampleEn: 'I drink tea from a "white" cup.',
  exampleVi: 'Tôi uống trà từ cái cốc trắng.',
  imageUrl: '/src/assets/images/card_cup_1795845200011.jpg',
  addedAt: '2026-11-28T00:00:00.000Z',
};

test('exportCardsToCsv escapes commas and quotes and preserves UTF-8 BOM', () => {
  const csv = exportCardsToCsv([sampleCard]);
  assert.ok(csv.startsWith('\uFEFFword,phonetic,meaningVi'));
  assert.ok(csv.includes('"cái cốc, ly"'));
  assert.ok(csv.includes('"I drink tea from a ""white"" cup."'));
});

test('parseCsvToCards round-trips exported cards and skips duplicates case-insensitively', () => {
  const csv = [
    'word,phonetic,meaningVi,exampleEn,exampleVi,addedAt',
    'Cup,/kʌp/,cái cốc,Ex,Vd,2026-11-28T00:00:00.000Z',
    'notebook,/ˈnəʊtbʊk/,quyển sổ,I write in a notebook.,Tôi viết vào sổ.,2026-11-28T00:00:00.000Z',
    'notebook,/ˈnəʊtbʊk/,sổ tay,Dup,Dup,2026-11-28T00:00:00.000Z',
    ',missing,missing,,,',
  ].join('\n');

  const result = parseCsvToCards(csv, [sampleCard], new Date('2026-11-28T10:00:00.000Z'));
  assert.equal(result.importedCards.length, 1);
  assert.equal(result.importedCards[0].word, 'notebook');
  assert.equal(result.skippedDuplicates, 2);
  assert.equal(result.invalidRows, 1);
  assert.ok(result.importedCards[0].fsrs);
});

test('exportCardsToAnkiTsv outputs tab-separated Anki headers and strips embedded tabs/newlines', () => {
  const messyCard: VocabCard = {
    ...sampleCard,
    meaningVi: 'cái cốc\tly\nxinh',
  };
  const tsv = exportCardsToAnkiTsv([messyCard]);
  const lines = tsv.trim().split('\n');
  assert.equal(lines[0], '#separator:tab');
  assert.equal(lines[1], '#html:false');
  assert.ok(lines[3].startsWith('cup\t/kʌp/\tcái cốc ly xinh\t'));
});
