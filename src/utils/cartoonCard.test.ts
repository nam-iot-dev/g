import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CARTOON_PALETTES,
  getCartoonReactionLine,
  pickCartoonPalette,
  resolveCartoonMotif,
} from './cartoonCard.ts';

test('resolveCartoonMotif maps everyday English and Vietnamese objects accurately', () => {
  assert.equal(resolveCartoonMotif('ceramic mug', 'ly gốm uống cà phê'), 'mug');
  assert.equal(resolveCartoonMotif('notebook', 'quyển sổ ghi chép'), 'book');
  assert.equal(resolveCartoonMotif('water bottle', 'chai nước'), 'bottle');
  assert.equal(resolveCartoonMotif('smartphone', 'điện thoại thông minh'), 'phone');
  assert.equal(resolveCartoonMotif('fountain pen', 'bút máy'), 'pen');
  assert.equal(resolveCartoonMotif('headphones', 'tai nghe chụp tai'), 'headphones');
  assert.equal(resolveCartoonMotif('desk lamp', 'đèn bàn'), 'lamp');
});

test('resolveCartoonMotif avoids false short-word substring matches and falls back to photo-pop', () => {
  assert.equal(resolveCartoonMotif('category', 'danh mục'), 'photo-pop');
  assert.equal(resolveCartoonMotif('cardboard', 'bìa cứng'), 'photo-pop');
  assert.equal(resolveCartoonMotif('mystery relic', 'món đồ lạ'), 'photo-pop');
});

test('pickCartoonPalette is deterministic and cycles cleanly with offset', () => {
  const p0 = pickCartoonPalette('coffee mug', 0);
  const p0Again = pickCartoonPalette('coffee mug', 0);
  const p1 = pickCartoonPalette('coffee mug', 1);
  assert.equal(p0.id, p0Again.id);
  assert.notEqual(p0.id, p1.id);
  assert.equal(
    pickCartoonPalette('coffee mug', CARTOON_PALETTES.length).id,
    p0.id,
  );
});

test('getCartoonReactionLine returns upbeat non-empty Vietnamese reaction text', () => {
  const r = getCartoonReactionLine('notebook', 0);
  assert.ok(r.length > 0);
  assert.equal(getCartoonReactionLine('notebook', 0), r);
});
