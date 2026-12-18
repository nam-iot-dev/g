import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createExtensionSyncToken,
  isValidExtensionUid,
  sanitizeExtensionCapturePayload,
  verifyExtensionSyncToken,
} from './extensionSync.ts';

test('isValidExtensionUid accepts Firebase & local alphanumeric UIDs and rejects traversal', () => {
  assert.equal(isValidExtensionUid('user_abc-123'), true);
  assert.equal(isValidExtensionUid('local-lingualens-guest'), true);
  assert.equal(isValidExtensionUid(''), false);
  assert.equal(isValidExtensionUid('../admin'), false);
  assert.equal(isValidExtensionUid('a'.repeat(129)), false);
});

test('HMAC extension sync token signs and verifies validly, rejecting tampered or expired tokens', () => {
  const secret = 'test-signing-secret-0123456789abcdef';
  const token = createExtensionSyncToken('user_123', secret);
  const parsed = verifyExtensionSyncToken(token, secret);
  assert.ok(parsed);
  assert.equal(parsed?.uid, 'user_123');

  // Tamper signature
  const [payload, sig] = token.split('.');
  const flipped = `${payload}.${sig.slice(0, -1)}${sig.endsWith('a') ? 'b' : 'a'}`;
  assert.equal(verifyExtensionSyncToken(flipped, secret), null);

  // Wrong secret
  assert.equal(verifyExtensionSyncToken(token, 'wrong-secret'), null);

  // Expired (> 30 days)
  const futureMs = Date.now() + 31 * 24 * 60 * 60 * 1000;
  assert.equal(verifyExtensionSyncToken(token, secret, futureMs), null);
});

test('sanitizeExtensionCapturePayload validates limits and strips unsafe URLs', () => {
  assert.equal(sanitizeExtensionCapturePayload(null), null);
  assert.equal(sanitizeExtensionCapturePayload({ word: '', meaningVi: 'nghĩa' }), null);
  assert.equal(sanitizeExtensionCapturePayload({ word: 'hello', meaningVi: '' }), null);

  const valid = sanitizeExtensionCapturePayload({
    word: '  momentum  ',
    phonetic: '/moʊˈmen.təm/',
    partOfSpeech: 'danh từ',
    meaningVi: 'Đà phát triển, động lực',
    exampleEn: 'a'.repeat(400),
    exampleVi: 'Ví dụ tiếng Việt',
    sourceUrl: 'javascript:alert(1)',
    sourceTitle: 'The Guardian\nArticle',
  });
  assert.ok(valid);
  assert.equal(valid?.word, 'momentum');
  assert.equal(valid?.exampleEn.length, 320);
  assert.equal(valid?.sourceUrl, '');
  assert.equal(valid?.sourceTitle, 'The Guardian Article');

  const safeUrl = sanitizeExtensionCapturePayload({
    word: 'fluent',
    meaningVi: 'lưu loát',
    sourceUrl: 'https://www.bbc.com/news/world',
  });
  assert.equal(safeUrl?.sourceUrl, 'https://www.bbc.com/news/world');
});
