import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cue } from '../public/sound.js';

const at = (plays, extra = {}) => ({ step: 9, buzzedBy: null, song: { id: 'x', from: 0, ms: plays ? 500 : null, plays }, ...extra });

test('a clip plays once for each tap of the host', () => {
  assert.deepEqual(cue(at(0), null), { key: '9:0', action: 'stop' });
  assert.deepEqual(cue(at(1), '9:0'), { key: '9:1', action: 'play' });
  assert.deepEqual(cue(at(1), '9:1'), { key: '9:1', action: 'keep' });
});

test('a fresh page stays silent', () => {
  assert.deepEqual(cue(at(1), undefined), { key: '9:1', action: 'keep' });
});

test('a buzz stops the music, and a wrong answer does not bring it back', () => {
  const buzzed = cue(at(1, { buzzedBy: 'a' }), '9:1');
  assert.deepEqual(buzzed, { key: '9:1', action: 'stop' });
  assert.equal(cue(at(1), buzzed.key).action, 'keep');
});

test('the answer plays the song, and leaving it stops the music', () => {
  assert.equal(cue(at(1, { step: 10 }), '9:1').action, 'play');
  assert.deepEqual(cue({ step: 11, song: null }, '10:1'), { key: null, action: 'stop' });
});
