import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, connect, sendLatest, sendText } from '../public/client.js';

test('client reconnects after 25 silent seconds and on offline and online', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const streams = [];
  const windowEvents = {};
  let banner;
  globalThis.EventSource = class {
    static CLOSED = 2;
    listeners = {};
    constructor() { streams.push(this); }
    addEventListener(type, run) { this.listeners[type] = run; }
    close() {}
  };
  globalThis.window = { addEventListener: (type, run) => { windowEvents[type] = run; } };
  globalThis.document = {
    body: { appendChild: (element) => { banner = element; return element; } },
    createElement: () => ({ setAttribute() {} }),
    addEventListener() {},
    querySelectorAll: () => [],
  };
  const wait = (s) => { for (let i = 0; i < s; i += 1) t.mock.timers.tick(1000); };

  const fresh = [];
  globalThis.performance ??= { now: () => 0 };
  connect('screen', (_view, first) => fresh.push(first));
  streams[0].onopen();
  wait(20);
  streams[0].listeners.ping();
  wait(20);
  assert.equal(streams.length, 1, 'a ping keeps the stream');
  wait(6);
  assert.equal(streams.length, 2, 'silence replaces it');
  wait(3);
  assert.equal(banner.hidden, false);
  streams[1].onopen();
  assert.equal(banner.hidden, true);

  windowEvents.offline();
  assert.equal(streams.length, 3);
  wait(3);
  assert.equal(banner.hidden, false);
  windowEvents.online();
  assert.equal(streams.length, 4);
  streams[3].onopen();
  assert.equal(banner.hidden, true);

  // Only the first view of each connection is marked, also when the browser reconnects by itself.
  const push = () => streams[3].onmessage({ data: '{"msLeft":null}' });
  push();
  push();
  streams[3].onopen();
  push();
  assert.deepEqual(fresh, [true, false, true]);
});

test('a queued draft carries the text as it is when it is sent', async (t) => {
  const sent = [];
  let release;
  t.mock.method(globalThis, 'fetch', (_url, options) => {
    sent.push(JSON.parse(options.body));
    return new Promise((resolve) => { release = () => resolve({ ok: true, json: async () => ({}) }); });
  });
  const tickOver = () => new Promise((resolve) => setImmediate(resolve));
  const box = { value: 'раз', dataset: { step: '7' } };
  sendText(box, false);
  await tickOver();
  box.value = 'раз два';
  const last = sendText(box, false);
  box.value = 'раз два три';
  release();
  await tickOver();
  release();
  await last;
  assert.deepEqual(sent.map((a) => [a.text, a.step]), [['раз', 7], ['раз два три', 7]]);
});

test('a request that hangs counts as a lost connection', async (t) => {
  t.mock.method(AbortSignal, 'timeout', (ms) => {
    assert.equal(ms, 5000);
    return AbortSignal.abort();
  });
  t.mock.method(globalThis, 'fetch', (_url, { signal }) => (signal?.aborted
    ? Promise.reject(signal.reason)
    : Promise.resolve({ ok: true, json: async () => ({}) })));
  assert.deepEqual(await act({ type: 'buzz' }), { ok: false, message: 'Нет связи с игрой' });
});

test('any draft waits for the one before it and is read when it leaves', async (t) => {
  const sent = [];
  const releases = [];
  t.mock.method(globalThis, 'fetch', (_url, options) => {
    sent.push(JSON.parse(options.body).texts[0]);
    return new Promise((resolve) => { releases.push(() => resolve({ ok: true, json: async () => ({}) })); });
  });
  const tickOver = () => new Promise((resolve) => setImmediate(resolve));
  let typed = 'а';
  const make = () => ({ type: 'fill', texts: [typed] });
  sendLatest(make);
  await tickOver();
  const last = sendLatest(make);
  typed = 'аб';
  await tickOver();
  assert.deepEqual(sent, ['а']);
  releases[0]();
  await tickOver();
  releases[1]();
  assert.equal((await last).ok, true);
  assert.deepEqual(sent, ['а', 'аб']);
});
