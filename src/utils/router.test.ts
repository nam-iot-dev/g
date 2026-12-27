import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPathForRoute,
  isPublicRoute,
  resolveRouteFromLocation,
} from './router';

test('resolveRouteFromLocation maps clean ecosystem paths accurately', () => {
  assert.equal(resolveRouteFromLocation('/', ''), 'home');
  assert.equal(resolveRouteFromLocation('/extension', ''), 'extension');
  assert.equal(resolveRouteFromLocation('/extension/feature/', ''), 'extension');
  assert.equal(resolveRouteFromLocation('/guides', ''), 'guides');
  assert.equal(resolveRouteFromLocation('/camera', ''), 'camera');
  assert.equal(resolveRouteFromLocation('/video', ''), 'video');
  assert.equal(resolveRouteFromLocation('/pdf', ''), 'pdf');
  assert.equal(resolveRouteFromLocation('/pdf-reader', ''), 'pdf');
  assert.equal(resolveRouteFromLocation('/wordbooks', ''), 'wordbooks');
  assert.equal(resolveRouteFromLocation('/review', ''), 'review');
  assert.equal(resolveRouteFromLocation('/learn', ''), 'learn');
  assert.equal(resolveRouteFromLocation('/settings', ''), 'settings');
  assert.equal(resolveRouteFromLocation('/pitch', ''), 'pitch');
  assert.equal(resolveRouteFromLocation('/pitch-deck', ''), 'pitch');
  assert.equal(resolveRouteFromLocation('/unknown-path', ''), 'home');
});

test('resolveRouteFromLocation preserves legacy query deep links', () => {
  assert.equal(resolveRouteFromLocation('/', '?yt=https://youtube.com/watch?v=abc'), 'video');
  assert.equal(resolveRouteFromLocation('/', '?readUrl=https://example.com/post'), 'video');
  assert.equal(resolveRouteFromLocation('/', '?tool=pdf'), 'pdf');
  assert.equal(resolveRouteFromLocation('/', '?tab=video'), 'video');
  assert.equal(resolveRouteFromLocation('/', '?tab=deck&mode=review'), 'review');
  assert.equal(resolveRouteFromLocation('/', '?tab=capture'), 'camera');
  assert.equal(resolveRouteFromLocation('/', '?tab=settings'), 'settings');
});

test('isPublicRoute separates marketing pages from workspace routes', () => {
  assert.equal(isPublicRoute('home'), true);
  assert.equal(isPublicRoute('extension'), true);
  assert.equal(isPublicRoute('guides'), true);
  assert.equal(isPublicRoute('pitch'), true);
  assert.equal(isPublicRoute('camera'), false);
  assert.equal(isPublicRoute('video'), false);
  assert.equal(isPublicRoute('pdf'), false);
  assert.equal(isPublicRoute('review'), false);
});

test('buildPathForRoute returns canonical leading-slash URLs', () => {
  assert.equal(buildPathForRoute('home'), '/');
  assert.equal(buildPathForRoute('extension'), '/extension');
  assert.equal(buildPathForRoute('pdf'), '/pdf');
  assert.equal(buildPathForRoute('wordbooks'), '/wordbooks');
});
