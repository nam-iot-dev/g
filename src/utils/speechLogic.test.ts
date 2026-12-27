import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isAutoplayBlockedError,
  isIgnoredSpeechError,
  sanitizeSpeechText,
} from './speechLogic.ts';

test('sanitizeSpeechText strips IPA, markdown, stage cues, and emojis', () => {
  assert.equal(
    sanitizeSpeechText('**coffee** /ˈkɒf.i/ ☕ • fresh [Music] cup!'),
    'coffee, fresh cup!',
  );
  assert.equal(sanitizeSpeechText('“It’s a warm mug.”'), '"It\'s a warm mug."');
  assert.equal(sanitizeSpeechText('   '), '');
});

test('sanitizeSpeechText caps long text cleanly at a word boundary', () => {
  const long = 'hello '.repeat(80).trim();
  const res = sanitizeSpeechText(long, 60);
  assert.ok(res.length <= 60);
  assert.ok(!res.endsWith('hell'));
});

test('isIgnoredSpeechError filters canceled and interrupted events only', () => {
  assert.equal(isIgnoredSpeechError('canceled'), true);
  assert.equal(isIgnoredSpeechError('cancelled'), true);
  assert.equal(isIgnoredSpeechError('interrupted'), true);
  assert.equal(isIgnoredSpeechError('voice-unavailable'), false);
  assert.equal(isIgnoredSpeechError('synthesis-failed'), false);
  assert.equal(isIgnoredSpeechError(undefined), false);
});

test('isAutoplayBlockedError recognizes NotAllowedError and AbortError', () => {
  assert.equal(isAutoplayBlockedError({ name: 'NotAllowedError' }), true);
  assert.equal(isAutoplayBlockedError({ name: 'AbortError' }), true);
  assert.equal(isAutoplayBlockedError({ name: 'NetworkError' }), false);
  assert.equal(isAutoplayBlockedError(null), false);
});
