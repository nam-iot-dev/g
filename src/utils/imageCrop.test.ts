import assert from 'node:assert/strict';
import test from 'node:test';
import { computePercentBoxCropRect } from './imageCrop.ts';
import { DEFAULT_PROGRESS } from './storage.ts';

test('computePercentBoxCropRect calculates padded pixel bounds within source dimensions', () => {
  const rect = computePercentBoxCropRect(1000, 800, [20, 30, 50, 70], 8, 420);
  // Padded box: y=[12, 58], x=[22, 78]
  assert.equal(rect.sx, 220);
  assert.equal(rect.sy, 96);
  assert.equal(rect.sw, 560);
  assert.equal(rect.sh, 368);
  // Scaled down so max output dimension is <= 420
  assert.equal(rect.outW, 420);
  assert.ok(rect.outH > 0 && rect.outH <= 420);
});

test('computePercentBoxCropRect clamps inverted or edge boxes safely', () => {
  const rect = computePercentBoxCropRect(640, 640, [95, 95, 98, 99], 8, 420);
  assert.ok(rect.sx >= 0 && rect.sx < 640);
  assert.ok(rect.sy >= 0 && rect.sy < 640);
  assert.ok(rect.sx + rect.sw <= 640);
  assert.ok(rect.sy + rect.sh <= 640);
});

test('DEFAULT_PROGRESS includes streakFreezes initialized to 0', () => {
  assert.equal(DEFAULT_PROGRESS.streakFreezes, 0);
  assert.equal(DEFAULT_PROGRESS.hearts, 5);
  assert.equal(DEFAULT_PROGRESS.gems, 50);
});
