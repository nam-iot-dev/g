import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractReadableArticleFromHtml,
  isBlockedIpAddress,
  validatePublicArticleUrl,
} from './articleExtractor.ts';

test('isBlockedIpAddress blocks loopback, private, link-local, metadata, and IPv6 ULA/loopback', () => {
  assert.equal(isBlockedIpAddress('127.0.0.1'), true);
  assert.equal(isBlockedIpAddress('10.0.0.5'), true);
  assert.equal(isBlockedIpAddress('172.16.4.12'), true);
  assert.equal(isBlockedIpAddress('192.168.1.10'), true);
  assert.equal(isBlockedIpAddress('169.254.169.254'), true);
  assert.equal(isBlockedIpAddress('100.64.0.1'), true);
  assert.equal(isBlockedIpAddress('::1'), true);
  assert.equal(isBlockedIpAddress('fc00::1'), true);
  assert.equal(isBlockedIpAddress('fe80::1'), true);
  assert.equal(isBlockedIpAddress('::ffff:127.0.0.1'), true);
  assert.equal(isBlockedIpAddress('::ffff:7f00:1'), true);

  assert.equal(isBlockedIpAddress('93.184.216.34'), false);
  assert.equal(isBlockedIpAddress('1.1.1.1'), false);
  assert.equal(isBlockedIpAddress('2606:2800:220:1:248:1893:25c8:1946'), false);
});

test('validatePublicArticleUrl rejects non-HTTP schemes, localhost, credentials, and private IPs', () => {
  assert.equal(validatePublicArticleUrl('file:///etc/passwd'), null);
  assert.equal(validatePublicArticleUrl('javascript:alert(1)'), null);
  assert.equal(validatePublicArticleUrl('http://localhost:3000/test'), null);
  assert.equal(validatePublicArticleUrl('http://127.0.0.1/secret'), null);
  assert.equal(validatePublicArticleUrl('http://169.254.169.254/latest/meta-data/'), null);
  assert.equal(validatePublicArticleUrl('https://user:pass@example.com/article'), null);
  assert.equal(validatePublicArticleUrl('https://example.com:8443/article'), null);

  const valid = validatePublicArticleUrl('https://www.bbc.com/learningenglish/article');
  assert.ok(valid);
  assert.equal(valid.hostname, 'www.bbc.com');
});

test('extractReadableArticleFromHtml extracts title, clean paragraphs, and key vocabulary without scripts', () => {
  const sampleHtml = `
    <!doctype html>
    <html>
      <head>
        <title>Daily Habits &amp; Momentum | Learning</title>
        <meta property="og:title" content="Building Daily Momentum in English" />
      </head>
      <body>
        <nav><p>Navigation link text that is longer than thirty two characters should stay out.</p></nav>
        <article>
          <h2>Consistent habits change everything</h2>
          <p>Consistent practice beats occasional intensity when learners build fluency step by step.</p>
          <script>window.secret = "do not extract";</script>
          <p>Noticing natural collocations helps you remember vocabulary effortlessly in real conversations.</p>
          <p>Cookie policy: accept cookies to continue.</p>
        </article>
      </body>
    </html>
  `;

  const extracted = extractReadableArticleFromHtml(sampleHtml, 'https://example.com/habits');
  assert.equal(extracted.titleEn, 'Building Daily Momentum in English');
  assert.equal(extracted.paragraphs.length, 3);
  assert.equal(
    extracted.paragraphs.some((p) => p.en.includes('window.secret')),
    false,
  );
  assert.equal(
    extracted.paragraphs.some((p) => p.en.includes('Cookie policy')),
    false,
  );
  assert.ok(extracted.keyWords.length > 0);
});
