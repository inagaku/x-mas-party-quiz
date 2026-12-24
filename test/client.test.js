import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from '../public/client.js';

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

  connect('screen', () => {});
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
});
