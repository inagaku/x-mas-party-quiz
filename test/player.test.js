import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, loudness, placeOf } from '../public/player.js';

test('the chart shows how loud each part is', () => {
  assert.deepEqual(loudness(Float32Array.of(0, 0.5, -1, 1, 0.5, -0.5), 3), [0.125, 1, 0.25]);
  assert.deepEqual(loudness(new Float32Array(4), 2), [0, 0]);
});

test('the place moves with time and stops with the clip or the song', () => {
  assert.deepEqual(placeOf({ at: 10, leftMs: 2000 }, 1.5), { place: 11.5, playing: true });
  assert.deepEqual(placeOf({ at: 10, leftMs: 2000 }, 5), { place: 12, playing: false });
  assert.deepEqual(placeOf({ at: 10, leftMs: 0 }, 5), { place: 10, playing: false });
  assert.deepEqual(placeOf({ at: 10, leftMs: 99000 }, 60, 30), { place: 30, playing: false });
});

test('a place is shown in minutes and seconds', () => {
  assert.deepEqual([0, 59.9, 61, 600].map(clock), ['0:00', '0:59', '1:01', '10:00']);
});
