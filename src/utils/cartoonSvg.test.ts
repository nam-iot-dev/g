import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeCartoonCacheKey,
  sanitizeCartoonSvg,
  svgToDataUrl,
} from './cartoonSvg.ts';

test('normalizeCartoonCacheKey lowercases and collapses whitespace', () => {
  assert.equal(normalizeCartoonCacheKey('  Ceramic   Mug  '), 'ceramic mug');
});

test('sanitizeCartoonSvg accepts clean geometric SVG and adds xmlns/viewBox when missing', () => {
  const raw =
    '```svg\n<svg width="240" height="240"><rect x="40" y="60" width="160" height="120" rx="24" fill="#F97316" stroke="#0F172A" stroke-width="6"/><circle cx="120" cy="120" r="24" fill="#FFFFFF"/></svg>\n```';
  const clean = sanitizeCartoonSvg(raw);
  assert.ok(clean);
  assert.match(clean, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(clean, /viewBox="0 0 240 240"/);
  const openSvgTag = clean.match(/^<svg\b[^>]*>/)?.[0] ?? '';
  assert.doesNotMatch(openSvgTag, /\bwidth="/);
  assert.doesNotMatch(openSvgTag, /\bheight="/);
  assert.match(svgToDataUrl(clean), /^data:image\/svg\+xml;charset=utf-8,/);
});

test('sanitizeCartoonSvg strips scripts, event handlers, foreignObject, and external urls', () => {
  const dirty =
    '<svg viewBox="0 0 240 240" onload="alert(1)"><script>alert(2)</script><foreignObject><div>x</div></foreignObject><circle cx="120" cy="120" r="60" fill="url(https://evil.example/x.svg)" onclick="hack()"/><path d="M80 120 Q120 160 160 120" stroke="#0F172A" stroke-width="6" fill="none"/></svg>';
  const clean = sanitizeCartoonSvg(dirty);
  assert.ok(clean);
  assert.doesNotMatch(clean, /script/i);
  assert.doesNotMatch(clean, /foreignObject/i);
  assert.doesNotMatch(clean, /onload|onclick/i);
  assert.doesNotMatch(clean, /evil\.example/i);
});

test('sanitizeCartoonSvg rejects empty or non-SVG payloads', () => {
  assert.equal(sanitizeCartoonSvg('not an svg'), null);
  assert.equal(sanitizeCartoonSvg('<svg viewBox="0 0 240 240"><rect x="0" y="0" width="10" height="10"/></svg>'), null);
});
