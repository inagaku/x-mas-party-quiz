import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, stat, mkdir, unlink, writeFile, rm } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, test } from 'node:test';
import { createServer } from '../src/server.js';
import { ctx } from './helpers.js';

const HOST_KEY = 'host-secret';
const PNG = { data: Buffer.from('fake-png'), mimeType: 'image/png' };
const tasks = {
  ...ctx.tasks,
  humans: [{ file: '01-shrek.png', answer: 'а', hint: 'б' }, { file: '02-olaf.png', answer: 'в', hint: 'г' }],
};

const servers = [];
const dirs = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map(stop));
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

const stop = (app) => new Promise((resolve) => app.server.close(() => resolve()));

async function tempDir() {
  const dir = await mkdtemp(path.join(tmpdir(), 'quiz-'));
  dirs.push(dir);
  return dir;
}

async function start(options = {}) {
  const dataDir = options.dataDir ?? await tempDir();
  const server = await createServer({
    tasks, hostKey: HOST_KEY, publicUrl: 'http://192.0.2.1:3000/', drawPicture: async () => PNG, ...options, dataDir,
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const app = { server, dataDir, url: `http://127.0.0.1:${server.address().port}` };
  servers.push(app);
  return app;
}

const act = (app, role, body, { cookie, type = 'application/json' } = {}) => fetch(`${app.url}/act?role=${role}`, {
  method: 'POST',
  headers: { 'content-type': type, ...(cookie && { cookie }) },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

const hostCookie = `host=${HOST_KEY}`;

async function join(app, name) {
  const res = await act(app, 'phone', { type: 'join', name, token: 'chosen-by-client' });
  assert.equal(res.status, 200, await res.clone().text());
  return res.headers.get('set-cookie').split(';')[0];
}

// An open event stream; next(match) resolves with the first view that satisfies it.
async function events(app, role, cookie) {
  const abort = new AbortController();
  const res = await fetch(`${app.url}/events?role=${role}`, { headers: cookie ? { cookie } : {}, signal: abort.signal });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/event-stream/);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  return {
    async next(match = () => true) {
      const timeout = setTimeout(() => abort.abort(new Error('no matching view')), 3000);
      try {
        for (;;) {
          const end = buffer.indexOf('\n\n');
          if (end >= 0) {
            const data = buffer.slice(0, end).split('\n').find((line) => line.startsWith('data: '));
            buffer = buffer.slice(end + 2);
            const view = data && JSON.parse(data.slice(6));
            if (view && match(view)) return view;
            continue;
          }
          const { value, done } = await reader.read();
          if (done) return null;
          buffer += value;
        }
      } finally {
        clearTimeout(timeout);
      }
    },
    close: () => abort.abort(),
  };
}

async function view(app, role, cookie) {
  const stream = await events(app, role, cookie);
  const first = await stream.next();
  stream.close();
  return first;
}

async function host(app, type, fields = {}) {
  const { step } = await view(app, 'host', hostCookie);
  const res = await act(app, 'host', { type, step, ...fields }, { cookie: hostCookie });
  assert.equal(res.status, 200, await res.clone().text());
}

// Two players, then through the two speed rounds to Round 3 writing.
async function toWriting(app) {
  const phones = [await join(app, 'Аня'), await join(app, 'Боря')];
  await host(app, 'start');
  await host(app, 'next');
  for (let i = 0; i < 4; i += 1) {
    await host(app, 'reveal');
    await host(app, 'next');
    if (i % 2) await host(app, 'next'); // past the next round's introduction
  }
  assert.equal((await view(app, 'screen')).phase, 'write');
  return phones;
}

async function describeAll(app, phones) {
  const { step } = await view(app, 'screen');
  for (const cookie of phones) {
    const res = await act(app, 'phone', { type: 'describe', step, text: 'зелёный великан', final: true }, { cookie });
    assert.equal(res.status, 200, await res.clone().text());
  }
}

const statuses = (v) => v.entries?.map((e) => e.status).join();

function raw(app, rawPath) {
  return new Promise((resolve, reject) => {
    http.get(app.url, { path: rawPath }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject);
  });
}

test('live update: a join reaches an open screen', async () => {
  const app = await start();
  const screen = await events(app, 'screen');
  assert.equal((await screen.next()).players.length, 0);
  await join(app, 'Аня');
  assert.equal((await screen.next()).players[0].name, 'Аня');
  screen.close();
});

test('phone cookie: server-made token, same player after reconnecting', async () => {
  const app = await start();
  const res = await act(app, 'phone', { type: 'join', name: 'Аня', token: 'chosen-by-client' });
  const set = res.headers.get('set-cookie');
  assert.match(set, /^phone=[0-9a-f]{32};/);
  assert.match(set, /HttpOnly/);
  assert.match(set, /SameSite=Lax/);
  const cookie = set.split(';')[0];
  const first = await view(app, 'phone', cookie);
  await host(app, 'adjust', { playerId: first.me.id, delta: 1 });
  const second = await view(app, 'phone', cookie);
  assert.equal(second.me.id, first.me.id);
  assert.equal(second.step, first.step);
  assert.equal((await view(app, 'phone', 'phone=chosen-by-client')).me, null);

  const again = await act(app, 'phone', { type: 'join', name: 'Боря' }, { cookie });
  assert.equal(again.status, 409);
  assert.equal((await again.json()).message, 'Ты уже в игре');
});

test('claim takes a freed seat and sets a new cookie', async () => {
  const app = await start();
  const old = await join(app, 'Аня');
  await join(app, 'Боря');
  await host(app, 'start');
  const { me } = await view(app, 'phone', old);
  await host(app, 'freeSeat', { playerId: me.id });
  assert.equal((await view(app, 'phone', old)).me, null);
  const res = await act(app, 'phone', { type: 'claim', playerId: me.id }, { cookie: old });
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  assert.notEqual(cookie, old);
  assert.equal((await view(app, 'phone', cookie)).me.id, me.id);
});

test('roles', async () => {
  const app = await start();
  const phone = await join(app, 'Аня');
  const status = async (role, type, cookie) => (await act(app, role, { type, step: 0 }, { cookie })).status;
  assert.equal(await status('phone', 'correct', phone), 403);
  assert.equal(await status('host', 'correct', phone), 403);
  assert.equal(await status('host', 'start', `host=wrong`), 403);
  assert.equal(await status('host', 'join', hostCookie), 403);
  for (const type of ['timeUp', 'pictureReady', 'pictureFailed']) {
    assert.equal(await status('phone', type, phone), 403);
    assert.equal(await status('host', type, hostCookie), 403);
  }
  for (const type of ['buzz', 'describe', 'rate']) assert.equal(await status('phone', type), 403);
  assert.equal(await status('screen', 'buzz', phone), 403);
  assert.equal((await fetch(`${app.url}/events?role=host`, { headers: { cookie: phone } })).status, 403);
  assert.equal((await fetch(`${app.url}/events?role=nobody`)).status, 403);
  // one browser may be both
  assert.equal((await view(app, 'phone', `${phone}; ${hostCookie}`)).me.name, 'Аня');
  assert.equal((await view(app, 'host', `${phone}; ${hostCookie}`)).role, 'host');
});

test('a phone cannot act as another player', async () => {
  const app = await start();
  const anya = await join(app, 'Аня');
  const borya = await join(app, 'Боря');
  await host(app, 'start');
  await host(app, 'next');
  const other = (await view(app, 'phone', borya)).me.id;
  const { step } = await view(app, 'screen');
  await act(app, 'phone', { type: 'buzz', step, playerId: other }, { cookie: anya });
  assert.equal((await view(app, 'screen')).buzzedBy, (await view(app, 'phone', anya)).me.id);
  const late = await act(app, 'phone', { type: 'buzz', step: step - 1 }, { cookie: borya });
  assert.equal(late.status, 409);
  assert.equal((await late.json()).message, 'Этот вопрос уже закрыт');
});

test('host page needs the key', async () => {
  const app = await start();
  for (const url of ['/host', '/host?key=wrong']) {
    const res = await fetch(app.url + url);
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('set-cookie'), null);
  }
  const res = await fetch(`${app.url}/host?key=${HOST_KEY}`);
  assert.notEqual(res.status, 403);
  assert.match(res.headers.get('set-cookie'), /^host=host-secret;.*HttpOnly.*SameSite=Lax/);
  assert.notEqual((await fetch(`${app.url}/host`, { headers: { cookie: hostCookie } })).status, 403);
});

test('bad requests', async () => {
  const app = await start();
  assert.equal((await act(app, 'phone', { type: 'join', name: 'x'.repeat(11000) })).status, 413);
  for (const body of ['{oops', '[1]', '"join"', 'null']) assert.equal((await act(app, 'phone', body)).status, 400);
  assert.equal((await act(app, 'phone', { type: 'join', name: 'Аня' }, { type: 'text/plain' })).status, 415);
  assert.equal((await view(app, 'screen')).players.length, 0);
  for (const p of ['/public/../.env', '/public/%2e%2e/package.json', '/public/..%2fpackage.json', '/public/%', '/public/', '/nothing']) {
    assert.equal(await raw(app, p), 404, p);
  }
  assert.equal(await raw(app, '//'), 404);
});

test('qr code and round 2 pictures', async () => {
  const app = await start();
  const qr = await fetch(`${app.url}/qr.svg`);
  assert.match(qr.headers.get('content-type'), /^image\/svg\+xml/);
  assert.match(await qr.text(), /<svg/);

  await join(app, 'Аня');
  await join(app, 'Боря');
  await host(app, 'start');
  await host(app, 'next');
  await host(app, 'reveal');
  await host(app, 'next');
  await host(app, 'reveal');
  await host(app, 'next');
  await host(app, 'next');
  const { task } = await view(app, 'screen');
  assert.match(task.picture, /^\w+$/);
  const res = await fetch(`${app.url}/pic/${task.picture}`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(res.headers.get('cache-control'), /private/);
  for (const id of ['unknown', '__proto__', '01-shrek.png']) {
    assert.equal((await fetch(`${app.url}/pic/${id}`)).status, 404);
  }
});

test('generated pictures are saved and served', async () => {
  const asked = [];
  const app = await start({
    drawPicture: async (text) => {
      asked.push(text);
      return { data: Buffer.from('jpeg-bytes'), mimeType: 'image/jpeg' };
    },
  });
  const phones = await toWriting(app);
  const hostView = await events(app, 'host', hostCookie);
  await describeAll(app, phones);
  await hostView.next((v) => statuses(v) === 'ready,ready');
  hostView.close();
  assert.equal(asked.length, 2);
  assert.equal((await readdir(path.join(app.dataDir, 'pictures'))).filter((f) => f.endsWith('.jpg')).length, 2);
  await host(app, 'next');
  const { task } = await view(app, 'screen');
  const res = await fetch(`${app.url}/pic/${task.picture}`);
  assert.equal(res.headers.get('content-type'), 'image/jpeg');
  assert.equal(await res.text(), 'jpeg-bytes');
});

test('restart keeps scores, phase and players', async () => {
  const app = await start();
  await join(app, 'Аня');
  await join(app, 'Боря');
  await host(app, 'start');
  const before = await view(app, 'screen');
  await host(app, 'adjust', { playerId: before.players[0].id, delta: 1 });
  await stop(app);
  const saved = path.join(app.dataDir, 'game.json');
  assert.equal((await stat(saved)).mode & 0o777, 0o600);
  const after = await view(await start({ dataDir: app.dataDir }), 'screen');
  assert.equal(after.phase, 'intro');
  assert.deepEqual(after.players.map((p) => [p.name, p.score]), [['Аня', 1], ['Боря', 0]]);
});

test('restart while drawing requests pending pictures again', async () => {
  const app = await start({ drawPicture: () => new Promise(() => {}) });
  await describeAll(app, await toWriting(app));
  await stop(app);
  let calls = 0;
  const again = await start({ dataDir: app.dataDir, drawPicture: async () => { calls += 1; return PNG; } });
  const hostView = await events(again, 'host', hostCookie);
  await hostView.next((v) => statuses(v) === 'ready,ready');
  hostView.close();
  assert.equal(calls, 2);
});

test('a restart during writing gives the full time again and keeps drafts', async () => {
  const app = await start({ writeMs: 600 });
  const phones = await toWriting(app);
  const { step } = await view(app, 'screen');
  assert.equal((await act(app, 'phone', { type: 'describe', step, text: 'черновик', final: false }, { cookie: phones[0] })).status, 200);
  await stop(app);
  await new Promise((resolve) => setTimeout(resolve, 700)); // longer than the whole writing time
  const again = await start({ dataDir: app.dataDir, writeMs: 600 });
  const screen = await events(again, 'screen');
  const first = await screen.next(() => true);
  assert.equal(first.phase, 'write');
  assert.ok(first.msLeft > 400, `msLeft ${first.msLeft}`);
  assert.equal((await view(again, 'phone', phones[0])).me.text, 'черновик');
  await screen.next((v) => v.phase === 'draw'); // and it still ends on time
  screen.close();
});

test('a failed picture can be retried or skipped, and a late one is ignored', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const waiting = [];
  let fail = true;
  const app = await start({
    drawMs: 80,
    drawPicture: () => {
      if (fail) return Promise.reject(new Error('no internet'));
      return new Promise((resolve) => waiting.push(resolve));
    },
  });
  const phones = await toWriting(app);
  const hostView = await events(app, 'host', hostCookie);
  await describeAll(app, phones);
  const failed = await hostView.next((v) => statuses(v) === 'failed,failed');
  const [first] = failed.entries.map((e) => e.playerId);

  fail = false;
  await host(app, 'retryPicture', { playerId: first });
  await hostView.next((v) => statuses(v) === 'pending,failed');
  // never settles: the server's own limit fails it
  await hostView.next((v) => statuses(v) === 'failed,failed');
  await host(app, 'skipPicture', { playerId: first });
  await hostView.next((v) => statuses(v) === 'skipped,failed');
  waiting[0](PNG);
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(statuses(await view(app, 'host', hostCookie)), 'skipped,failed');
  assert.deepEqual(await readdir(path.join(app.dataDir, 'pictures')), []);
  assert.deepEqual(
    log.mock.calls.map((c) => c.arguments.join(' ')),
    ['Picture failed: no internet', 'Picture failed: no internet', 'Picture failed (time_limit): no picture within 0.08 s'],
  );
  hostView.close();
});

test('a drawPicture that throws at once fails each picture once', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  let calls = 0;
  const app = await start({ drawPicture: () => { calls += 1; throw new Error('boom'); } });
  const phones = await toWriting(app);
  const hostView = await events(app, 'host', hostCookie);
  await describeAll(app, phones);
  await hostView.next((v) => statuses(v) === 'failed,failed');
  hostView.close();
  assert.equal(calls, 2);
  assert.deepEqual(log.mock.calls.map((c) => c.arguments.join(' ')), ['Picture failed: boom', 'Picture failed: boom']);
});

test('a picture that arrives after newGame changes nothing', async () => {
  const waiting = [];
  const app = await start({ drawPicture: () => new Promise((resolve) => waiting.push(resolve)) });
  await describeAll(app, await toWriting(app));
  await host(app, 'newGame');
  const before = await view(app, 'host', hostCookie);
  assert.equal(before.phase, 'lobby');
  assert.equal(waiting.length, 2);
  for (const resolve of waiting) resolve(PNG);
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.deepEqual(await view(app, 'host', hostCookie), before);
  assert.deepEqual(await readdir(path.join(app.dataDir, 'pictures')), []);
  await join(app, 'Вера');
});

test('damaged saves are set aside', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const good = await start();
  await join(good, 'Аня');
  await stop(good);
  const state = JSON.parse(await readFile(path.join(good.dataDir, 'game.json'), 'utf8'));
  const [id] = Object.keys(state.pics);
  const damaged = [
    '{"phase":',
    '{}',
    JSON.stringify({ ...state, pics: { ...state.pics, [id]: 'gone.png' } }),
    JSON.stringify({ ...state, pics: { [id]: state.pics[id] } }),
  ];
  for (const text of damaged) {
    const dataDir = await tempDir();
    await writeFile(path.join(dataDir, 'game.json'), text);
    const app = await start({ dataDir });
    assert.equal((await view(app, 'screen')).players.length, 0, text);
    assert.equal(await readFile(path.join(dataDir, 'game.broken.json'), 'utf8'), text);
    assert.match(log.mock.calls.at(-1).arguments[0], /^The saved game cannot be used .*starting a new game\.$/);
  }
  assert.equal(log.mock.callCount(), damaged.length);
});

test('the game goes on when saving fails', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const app = await start();
  await mkdir(path.join(app.dataDir, 'game.json.tmp'));
  const screen = await events(app, 'screen');
  await screen.next();
  await join(app, 'Аня');
  assert.equal((await screen.next()).players.length, 1);
  assert.ok(log.mock.callCount() > 0);
  screen.close();
});

test('close ends open event streams', async () => {
  const app = await start();
  const screen = await events(app, 'screen');
  await screen.next();
  await stop(app);
  assert.equal(await screen.next().catch(() => null), null);
});

test('the keep-alive is an event that pages can see', async () => {
  const app = await start({ pingMs: 20 });
  const abort = new AbortController();
  const res = await fetch(`${app.url}/events?role=screen`, { signal: abort.signal });
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  while (!text.includes('event: ping\ndata: {}\n\n')) text += (await reader.read()).value;
  abort.abort();
});

test('only the host view carries the phone address', async () => {
  const app = await start();
  assert.equal((await view(app, 'host', hostCookie)).phoneUrl, 'http://192.0.2.1:3000/');
  assert.equal((await view(app, 'screen')).phoneUrl, undefined);
});

test('a save with too few characters for Round 3 is set aside, unless Round 3 is over', async (t) => {
  t.mock.method(console, 'error', () => {});
  const app = await start();
  await join(app, 'Аня');
  await host(app, 'start');
  await stop(app);
  const file = path.join(app.dataDir, 'game.json');
  const saved = JSON.parse(await readFile(file, 'utf8'));
  saved.r3.deck.length = 8;
  for (const [round, phase] of [[3, 'intro'], [0, 'lobby']]) {
    await writeFile(file, JSON.stringify({ ...saved, round }));
    const again = await start({ dataDir: app.dataDir });
    assert.equal((await view(again, 'screen')).phase, phase);
    await stop(again);
  }
});

test('a save from before rounds had names: a game is set aside, a lobby keeps its players', async (t) => {
  t.mock.method(console, 'error', () => {});
  const app = await start();
  await join(app, 'Аня');
  const file = path.join(app.dataDir, 'game.json');
  const old = async () => {
    const { rounds, ...saved } = JSON.parse(await readFile(file, 'utf8'));
    return saved;
  };
  const lobby = await old();
  await host(app, 'start');
  await host(app, 'next');
  const playing = await old();
  await stop(app);
  for (const [save, players] of [[playing, 0], [lobby, 1]]) {
    await writeFile(file, JSON.stringify(save));
    const again = await start({ dataDir: app.dataDir });
    const screen = await view(again, 'screen');
    assert.deepEqual([screen.phase, screen.players.length], ['lobby', players]);
    await stop(again);
  }
});

test('the host can set the cycles; a phone cannot', async () => {
  const app = await start();
  const phone = await join(app, 'Аня');
  assert.equal((await act(app, 'phone', { type: 'setCycles', value: 1 }, { cookie: phone })).status, 403);
  await host(app, 'setCycles', { value: 1 });
  await stop(app);
  const again = await start({ dataDir: app.dataDir });
  assert.equal((await view(again, 'host', hostCookie)).setup.value, 1);
});

test('the host can arrange the rounds; a phone cannot, and a restart keeps them', async () => {
  const app = await start();
  const phone = await join(app, 'Аня');
  assert.equal((await act(app, 'phone', { type: 'toggleRound', kind: 'emoji' }, { cookie: phone })).status, 403);
  await host(app, 'toggleRound', { kind: 'emoji' });
  await host(app, 'moveRound', { kind: 'truth', delta: -1 });
  await stop(app);
  const again = await start({ dataDir: app.dataDir });
  const { plan } = (await view(again, 'host', hostCookie)).setup;
  assert.deepEqual(plan.map((r) => r.kind), ['emoji', 'humans', 'describe', 'break', 'songs', 'descriptions', 'truth', 'feud']);
  assert.deepEqual(plan.filter((r) => !r.on).map((r) => r.kind), ['emoji']);
});

test('a save from before cycles could be chosen still opens', async () => {
  const app = await start();
  const phones = await toWriting(app);
  await stop(app);
  const file = path.join(app.dataDir, 'game.json');
  const saved = JSON.parse(await readFile(file, 'utf8'));
  delete saved.cycles;
  delete saved.r3.cycles;
  saved.r3.deck = Array.from({ length: 12 }, (_, i) => i);
  await writeFile(file, JSON.stringify(saved));
  const again = await start({ dataDir: app.dataDir });
  const screen = await view(again, 'screen');
  assert.deepEqual([screen.phase, screen.players.length, screen.cycles], ['write', 2, 3]);
  assert.equal(phones.length, 2);
});

const blocked = async () => { throw Object.assign(new Error('no'), { code: 'image_safety', reply: '{}' }); };

async function failBoth(app) {
  const phones = await toWriting(app);
  const hostView = await events(app, 'host', hostCookie);
  await describeAll(app, phones);
  const failed = await hostView.next((v) => statuses(v) === 'failed,failed');
  return { phones, hostView, failed, first: failed.entries[0].playerId };
}

test('a rewrite times out on its own; the reason reaches the host and the log', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const app = await start({ writeMs: 80, drawPicture: blocked });
  const { hostView, failed, first } = await failBoth(app);
  assert.equal(failed.entries[0].reason, 'image_safety');
  assert.equal(log.mock.calls[0].arguments.join(' '), 'Picture failed (image_safety): no | {}');
  await host(app, 'rewriteSame', { playerId: first });
  await hostView.next((v) => statuses(v) === 'rewriting,failed');
  await hostView.next((v) => statuses(v) === 'failed,failed');
  hostView.close();
});

test('a restart gives an open rewrite its full time and keeps the draft', async (t) => {
  t.mock.method(console, 'error', () => {});
  const app = await start({ writeMs: 5000, drawPicture: blocked });
  const { phones, hostView, first } = await failBoth(app);
  await host(app, 'rewriteSame', { playerId: first });
  const { step } = await view(app, 'screen');
  assert.equal((await act(app, 'phone', { type: 'describe', step, text: 'черновик', final: false }, { cookie: phones[0] })).status, 200);
  hostView.close();
  await stop(app);
  const file = path.join(app.dataDir, 'game.json');
  const saved = JSON.parse(await readFile(file, 'utf8'));
  saved.r3.entries[0].rewrite.deadline = Date.now() - 1; // the time ran out while the server was down
  await writeFile(file, JSON.stringify(saved));
  const again = await start({ dataDir: app.dataDir, writeMs: 5000 });
  const phone = await view(again, 'phone', phones[0]);
  assert.equal(phone.me.text, 'черновик');
  assert.ok(phone.msLeft > 4000, `msLeft ${phone.msLeft}`);
});

test('new game ends an open rewrite quietly', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const app = await start({ writeMs: 40, drawPicture: blocked });
  const { hostView, first } = await failBoth(app);
  await host(app, 'rewriteNew', { playerId: first });
  await host(app, 'newGame');
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal((await view(app, 'screen')).phase, 'lobby');
  assert.equal(log.mock.callCount(), 2);
  hostView.close();
});

async function songFolder() {
  const dir = await tempDir();
  await writeFile(path.join(dir, 'Секрет.mp3'), 'fake-mp3');
  await writeFile(path.join(dir, 'notes.txt'), 'x');
  return dir;
}

// One player, then to the first song; the pictures of Round 3 are skipped by writing nothing.
async function toSongs(app) {
  const phone = await join(app, 'Аня');
  await host(app, 'setCycles', { value: 1 });
  await host(app, 'start');
  for (let i = 0; i < 60; i += 1) {
    const { phase, kind, step } = await view(app, 'screen');
    if (phase === 'question' && kind === 'songs') return phone;
    if (phase === 'question') await host(app, 'reveal');
    else if (phase === 'write') await act(app, 'phone', { type: 'describe', step, text: '', final: true }, { cookie: phone });
    else await host(app, 'next');
  }
  throw new Error('no song round');
}

test('the lobby counts the songs and names the files it cannot use', async () => {
  const app = await start({ songsDir: await songFolder() });
  const lobby = await view(app, 'host', hostCookie);
  assert.deepEqual([lobby.songs, lobby.setup.ignoredSongs], [1, ['notes.txt']]);
  for (const songsDir of [undefined, path.join(app.dataDir, 'nowhere')]) {
    assert.equal((await view(await start({ songsDir }), 'host', hostCookie)).songs, 0);
  }
});

test('a song is served by its id only, and nothing in the reply names it', async () => {
  const app = await start({ songsDir: await songFolder() });
  await toSongs(app);
  const { song } = await view(app, 'screen');
  const res = await fetch(`${app.url}/song/${song.id}`);
  assert.deepEqual([res.status, res.headers.get('content-type'), await res.text()], [200, 'audio/mpeg', 'fake-mp3']);
  assert.ok(!decodeURIComponent(JSON.stringify([...res.headers])).includes('Секрет'));
  for (const id of ['unknown', '%2e%2e%2fgame.json', '']) assert.equal(await raw(app, `/song/${id}`), 404, id);
});

test('only the host plays a clip', async () => {
  const app = await start({ songsDir: await songFolder() });
  const cookie = await toSongs(app);
  const { step } = await view(app, 'screen');
  assert.equal((await act(app, 'phone', { type: 'play', step, value: 0 }, { cookie })).status, 403);
  await host(app, 'play', { value: 0 });
  assert.equal((await view(app, 'screen')).song.ms, 500);
});

test('a song removed during the game costs nothing but its sound', async () => {
  const songsDir = await songFolder();
  const app = await start({ songsDir });
  await toSongs(app);
  const { players } = await view(app, 'screen');
  await host(app, 'adjust', { playerId: players[0].id, delta: 1 });
  const { song } = await view(app, 'screen');
  await stop(app);
  await unlink(path.join(songsDir, 'Секрет.mp3'));
  const again = await start({ dataDir: app.dataDir, songsDir });
  const screen = await view(again, 'screen');
  assert.deepEqual([screen.phase, screen.kind, screen.players[0].score], ['question', 'songs', players[0].score + 1]);
  assert.equal((await fetch(`${again.url}/song/${song.id}`)).status, 404);
  await host(again, 'reveal');
  assert.equal((await view(again, 'screen')).answer, 'Секрет');
  await host(again, 'next');
  assert.equal((await view(again, 'screen')).kind, 'descriptions');
});

const feud = Array.from({ length: 3 }, (_, h) => Array.from({ length: 5 }, (_, q) => ({
  question: `Вопрос ${h}-${q}`, answers: [{ text: `Первый ${q}`, points: 40 }, { text: `Второй ${q}`, points: 20 }],
})));

// Two players at the first form.
async function toForm(options) {
  const app = await start({ tasks: { ...tasks, feud }, ...options });
  const phones = await toWriting(app);
  for (let i = 0; i < 60; i += 1) {
    const { phase, step } = await view(app, 'screen');
    if (phase === 'fill') return { app, phones };
    if (phase === 'question') await host(app, 'reveal');
    else if (phase === 'write') {
      for (const cookie of phones) await act(app, 'phone', { type: 'describe', step, text: '', final: true }, { cookie });
    } else await host(app, 'next');
  }
  throw new Error('no form');
}
const texts = ['Первый 0', 'загадка', '', '', ''];
const fill = async (app, cookie, final) => {
  const { step } = await view(app, 'screen');
  return act(app, 'phone', { type: 'fill', step, texts, final }, { cookie });
};

test('the form closes by itself, with the drafts kept', async () => {
  const { app, phones } = await toForm({ fillMs: 400 });
  const screen = await events(app, 'screen');
  assert.equal((await fill(app, phones[0], false)).status, 200);
  assert.equal((await screen.next((v) => v.phase === 'check')).phase, 'check');
  screen.close();
  assert.equal((await view(app, 'host', hostCookie)).form[0].groups[0].text, 'загадка');
});

test('a restart keeps the form, gives the full time again, and keeps the sorting', async () => {
  const { app, phones } = await toForm({});
  await fill(app, phones[0], true);
  await fill(app, phones[1], false);
  await stop(app);
  const file = path.join(app.dataDir, 'game.json');
  const saved = JSON.parse(await readFile(file, 'utf8'));
  saved.feud.deadline = 0;
  await writeFile(file, JSON.stringify(saved));
  const again = await start({ tasks: { ...tasks, feud }, dataDir: app.dataDir });
  const [first, second] = [await view(again, 'phone', phones[0]), await view(again, 'phone', phones[1])];
  assert.deepEqual([first.me.submitted, second.me.submitted, second.me.texts], [true, false, texts]);
  assert.ok(second.msLeft > 25000, String(second.msLeft));
  await fill(again, phones[1], true);
  const { form } = await view(again, 'host', hostCookie);
  await host(again, 'sortAnswer', { group: form[0].groups[0].index, value: 1 });
  await stop(again);
  const third = await start({ tasks: { ...tasks, feud }, dataDir: app.dataDir });
  assert.equal((await view(third, 'host', hostCookie)).form[0].groups[0].answer, 1);
});

test('phones fill in, the host sorts, and not the other way round', async () => {
  const { app, phones } = await toForm({});
  const { step } = await view(app, 'screen');
  assert.equal((await act(app, 'phone', { type: 'sortAnswer', step, group: 0, value: 0 }, { cookie: phones[0] })).status, 403);
  assert.equal((await act(app, 'host', { type: 'fill', step, texts, final: true }, { cookie: hostCookie })).status, 403);
});
