import assert from 'node:assert/strict';
import test from 'node:test';
import { getLumiCameraMessages, pickLumiMessage } from './lumiMessages';

test('getLumiCameraMessages returns mode-specific coaching lines when ready', () => {
  const scene = getLumiCameraMessages({ state: 'ready', scanMode: 'scene' });
  const ocr = getLumiCameraMessages({ state: 'ready', scanMode: 'ocr' });
  assert.ok(scene[0].includes('4 vật'));
  assert.ok(ocr[0].includes('chữ'));
});

test('getLumiCameraMessages prioritizes hunt target when active', () => {
  const lines = getLumiCameraMessages({
    state: 'ready',
    scanMode: 'single',
    huntMeaningVi: 'cốc cà phê',
  });
  assert.ok(lines[0].includes('cốc cà phê'));
});

test('getLumiCameraMessages reflects scanning, found, and error states cleanly', () => {
  assert.ok(
    getLumiCameraMessages({ state: 'scanning', scanMode: 'scene' })[0].includes('khoanh'),
  );
  assert.ok(
    getLumiCameraMessages({
      state: 'found',
      scanMode: 'single',
      foundWord: 'lamp',
      foundMeaningVi: 'đèn bàn',
    })[0].includes('lamp'),
  );
  assert.ok(
    getLumiCameraMessages({ state: 'error', scanMode: 'single' })[0].includes('chưa nhìn rõ'),
  );
});

test('pickLumiMessage wraps safely around available messages', () => {
  const ctx = { state: 'ready' as const, scanMode: 'scene' as const };
  const lines = getLumiCameraMessages(ctx);
  assert.equal(pickLumiMessage(ctx, 0), lines[0]);
  assert.equal(pickLumiMessage(ctx, lines.length), lines[0]);
  assert.equal(pickLumiMessage(ctx, -1), lines[1]);
});
