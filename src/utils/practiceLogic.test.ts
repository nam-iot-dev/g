import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFillBlankHint,
  compareEnglishSentences,
  computePlacementLevel,
  tokenizeReadingPassage,
} from './practiceLogic.ts';

test('compareEnglishSentences compares words ignoring punctuation and case', () => {
  const perfect = compareEnglishSentences('I drink water from a cup.', 'i drink water from a cup');
  assert.equal(perfect.accuracyPercent, 100);

  const partial = compareEnglishSentences('I drink water from a cup.', 'I drink juice from cup');
  assert.equal(partial.accuracyPercent, 67);
  assert.equal(partial.expectedTokens[2].matched, false);
});

test('buildFillBlankHint reveals first and last characters', () => {
  assert.equal(buildFillBlankHint('cup'), 'c _ p');
  assert.equal(buildFillBlankHint('apple'), 'a _ _ _ e');
});

test('computePlacementLevel maps score ratios to A1, A2, B1', () => {
  assert.equal(computePlacementLevel(3, 10), 'A1');
  assert.equal(computePlacementLevel(6, 10), 'A2');
  assert.equal(computePlacementLevel(8, 10), 'B1');
});

test('tokenizeReadingPassage separates clickable English words from punctuation', () => {
  const tokens = tokenizeReadingPassage('Hello, cup!');
  assert.deepEqual(tokens, [
    { text: 'Hello', isWord: true },
    { text: ', ', isWord: false },
    { text: 'cup', isWord: true },
    { text: '!', isWord: false },
  ]);
});
