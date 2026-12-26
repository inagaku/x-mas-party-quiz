import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cue, startSound } from '../public/sound.js';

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

test('after a lost connection the TV waits for the next tap', () => {
  assert.equal(cue(at(2), '9:1', true).action, 'stop');
  assert.equal(cue(at(2), '9:2', true).action, 'keep'); // the same clip may play on
  assert.equal(cue(at(3), '9:2', false).action, 'play');
});

// A stand-in for the browser's audio, whose decoding ends when the test says so.
function fakeAudio(t) {
  const started = [];
  let decoded;
  const param = { setValueAtTime() {}, linearRampToValueAtTime() {} };
  const node = () => ({ gain: param, connect: (next) => next });
  const old = { AudioContext: globalThis.AudioContext, AudioBufferSourceNode: globalThis.AudioBufferSourceNode };
  globalThis.AudioContext = class {
    state = 'running';
    currentTime = 0;
    addEventListener() {}
    createGain() { return node(); }
    decodeAudioData() { return new Promise((resolve) => { decoded = () => resolve({ duration: 60 }); }); }
  };
  globalThis.AudioBufferSourceNode = class {
    connect(next) { return next; }
    start(...a) { started.push(a.slice(1)); }
    stop() {}
  };
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, arrayBuffer: async () => null }));
  t.after(() => Object.assign(globalThis, old));
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const sound = startSound({ button: { addEventListener() {} }, onError() {} });
  return { sound, started, settle, finish: async () => { await settle(); decoded(); await settle(); } };
}
const view = (plays, extra) => at(plays, { songs: 1, ...extra });

test('a clip asked for before the song has loaded plays when it is ready', async (t) => {
  const { sound, started, finish } = fakeAudio(t);
  sound.see(view(0));
  sound.see(view(1));
  await finish();
  assert.deepEqual(started, [[0, 0.5]]);
});

test('a buzz before the song has loaded cancels the clip, also after a wrong answer', async (t) => {
  for (const after of [[], [view(1)]]) {
    const { sound, started, finish } = fakeAudio(t);
    sound.see(view(0));
    sound.see(view(1));
    sound.see(view(1, { buzzedBy: 'a' }));
    for (const v of after) sound.see(v);
    await finish();
    assert.deepEqual(started, []);
  }
});
