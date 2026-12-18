import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSpeakingAccuracy } from './speakingDiff';

test('evaluateSpeakingAccuracy returns 100 for identical sentence ignoring case and punctuation', () => {
  const res = evaluateSpeakingAccuracy(
    'Could I get a medium iced latte, please?',
    'could i get a medium iced latte please',
  );
  assert.equal(res.score, 100);
  assert.equal(res.matchedCount, res.totalCount);
  assert.ok(res.tokens.every((t) => t.matched));
});

test('evaluateSpeakingAccuracy flags missing words and computes accurate percentage', () => {
  const res = evaluateSpeakingAccuracy('Grab a seat by the window', 'Grab a seat window');
  assert.equal(res.matchedCount, 4);
  assert.equal(res.totalCount, 6);
  assert.equal(res.score, 67);
  assert.equal(res.tokens[3].matched, false);
  assert.equal(res.tokens[4].matched, false);
});

test('evaluateSpeakingAccuracy handles empty spoken input gracefully', () => {
  const res = evaluateSpeakingAccuracy('Hello world', '');
  assert.equal(res.score, 0);
  assert.equal(res.matchedCount, 0);
  assert.equal(res.totalCount, 2);
});
