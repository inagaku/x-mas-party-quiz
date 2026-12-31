// One whole game with the real tasks, played only over HTTP, as four phones and the host would.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createServer } from '../src/server.js';

const tasks = JSON.parse(readFileSync(new URL('../content/tasks.json', import.meta.url), 'utf8'));
const HOST_KEY = 'host-secret';
const HOST = `host=${HOST_KEY}`;
const NAMES = { A: 'Аня', B: 'Боря', C: 'Вика', D: 'Гена' };
const WHO = Object.keys(NAMES);

// Who gets each speed question, in the order of tasks.json ('-' = nobody). Points A B C D:
const SPEED = {
  emoji: 'ABCDABCD--', //         2 2 2 2
  humans: 'AAAABBBCCCDD', //      4 3 3 2
  songs: 'AB', //                 1 1 0 0
  descriptions: 'ABCDABCDAB--', // 3 3 2 2
  truth: 'ABCDCD', //             1 1 2 2, worth 2 points each
};
const SONGS = ['Секретная песня раз', 'Секретная песня два'];
// 100 к 1: which listed answer each player types to every question. A and B share first place.
const TYPED = { A: 0, B: 0, C: 1, D: 2 }; // 3 3 2 1 in each of five heats
// Round 3, by describer and cycle: who guesses, and the ratings the others give.
const PICTURES = {
  A: [{ guess: 'B', ratings: { B: 5, C: 4, D: 4 } }, //  4.33 -> 4
    { guess: '-', ratings: { B: 2, C: 3 } }, //           2.5 -> 3, D never rates
    { guess: 'B', ratings: { B: 4, C: 4, D: 4 } }], //    4
  B: [{ guess: 'C', ratings: { A: 5, C: 5, D: 4 } }, //  4.67 -> 5
    { guess: 'A', ratings: { A: 3, C: 3, D: 3 } }, //     3
    { guess: 'A', ratings: { A: 4, C: 4, D: 5 } }], //    4.33 -> 4
  C: [{ guess: 'D', ratings: { A: 1, B: 2, D: 2 } }, //  1.67 -> 2
    { guess: 'A', ratings: { A: 4, B: 4, D: 5 } }, //     4.33 -> 4
    { guess: 'D', ratings: { A: 3, B: 3, D: 3 } }], //    3
  D: [null, //                                            picture fails, skipped: 3
    { guess: 'B', ratings: { A: 1, B: 1, C: 2 } }, //     1.33 -> 1
    { guess: '-', ratings: { A: 2, B: 2, C: 2 } }], //    2
};
// Describing: A 4+3+4, B 5+3+4, C 2+4+3, D 3+1+2. Guessing: A 3, B 3, C 1, D 2. Round 3: 14 15 10 8.
// The speed rounds give 12 11 11 10 and 100 к 1 gives 15 15 10 5: A and B tie on 41. B wins the tie-breaker, which adds nothing.
const FINAL = { A: 41, B: 41, C: 31, D: 23 };

async function songFolder(dataDir) {
  for (const title of SONGS) await writeFile(path.join(dataDir, `${title}.mp3`), 'fake-mp3');
  return dataDir;
}

async function post(url, role, body, cookie, status = 200) {
  const res = await fetch(`${url}/act?role=${role}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
    body: JSON.stringify(body),
  });
  assert.equal(res.status, status, `${role} ${JSON.stringify(body)}: ${await res.clone().text()}`);
  return res.headers.get('set-cookie')?.split(';')[0];
}

// Keeps every view that a page is sent.
async function record(url, role, cookie) {
  const abort = new AbortController();
  const res = await fetch(`${url}/events?role=${role}`, { headers: cookie ? { cookie } : {}, signal: abort.signal });
  assert.equal(res.status, 200);
  const views = [];
  let arrived = () => {};
  (async () => {
    let buffer = '';
    for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
      const blocks = (buffer + chunk).split('\n\n');
      buffer = blocks.pop();
      for (const block of blocks) {
        const data = block.startsWith('data: ') && JSON.parse(block.slice(6));
        if (data) views.push(data);
      }
      arrived();
    }
  })().catch(() => {}); // aborted at the end
  const until = async (match) => {
    while (!views.some(match)) await new Promise((resolve) => { arrived = resolve; });
    return views.findLast(match);
  };
  await until(() => true);
  return { role, views, until, latest: () => views.at(-1), close: () => abort.abort() };
}

// What the task on show may contain.
function publicTask(v) {
  if (v.phase === 'tie' || v.phase === 'tieAnswer') return { emojis: tasks.tie.emojis };
  if (['guess', 'rate', 'rated'].includes(v.phase)) return { picture: v.task.picture };
  if (v.phase !== 'question' && v.phase !== 'answer') return null;
  if (v.kind === 'emoji') return { emojis: tasks.emoji[v.item].emojis };
  if (v.kind === 'humans') return { picture: v.task.picture };
  if (v.kind === 'songs') return { clip: v.task.clip };
  if (v.kind === 'descriptions') return { text: tasks.descriptions[v.item].text };
  return { statements: tasks.truth[v.item].statements };
}

const SECRETS = [
  ...[...tasks.emoji, ...tasks.humans, ...tasks.descriptions].flatMap((t) => [t.answer, t.hint]),
  ...tasks.truth.flatMap((t) => [t.note, ...t.sources]),
  ...tasks.humans.map((t) => t.file),
  ...tasks.characters.map((c) => c.name),
  tasks.tie.answer,
  ...SONGS,
  '"invented"',
];

const hintsPressed = ['emoji:1', 'humans:0', 'descriptions:2']; // round:item

// The task is compared whole (a statement may well contain an answer word); everything else is searched.
function assertNoLeak(v, hostViews, playerId, letter) {
  const where = `${v.role} at step ${v.step}: ${v.phase}, round ${v.round}, item ${v.item}`;
  assert.deepEqual(v.task, publicTask(v), where);
  if (v.task?.picture) assert.match(v.task.picture, /^[0-9a-z]+$/, where);
  const host = hostViews.find((h) => h.step === v.step);
  if (v.role === 'phone') assert.equal(v.song, null, where);
  if (v.phase !== 'board') assert.equal(v.board, null, where);
  if (v.phase !== 'places') assert.equal(v.places, null, where);
  assert.equal(v.form, undefined, where);
  // While writing, a phone holds its own character and draft only.
  if (v.phase === 'write') {
    for (const other of host.entries.filter((e) => e.playerId !== playerId)) {
      assert.ok(!JSON.stringify(v).includes(other.character), `${other.character} leaked to ${where}`);
    }
    for (const [, author] of JSON.stringify(v).matchAll(/черновик-(.)/g)) assert.equal(author, letter, where);
  }
  const allowed = [];
  if (v.phase === 'answer') {
    if (v.kind === 'truth') allowed.push(tasks.truth[v.item].note, '"invented"');
    else allowed.push(v.kind === 'songs' ? host.answer : tasks[v.kind][v.item].answer);
  }
  if (v.phase === 'tieAnswer') allowed.push(tasks.tie.answer);
  if (v.phase === 'rate' || v.phase === 'rated') allowed.push(host.answer);
  if (['question', 'answer'].includes(v.phase) && hintsPressed.includes(`${v.kind}:${v.item}`)) {
    allowed.push(tasks[v.kind][v.item].hint);
  }
  if (v.phase === 'write' && playerId) allowed.push(host.entries.find((e) => e.playerId === playerId).character);
  // The listed answers and questions of 100 к 1 may hold a word from another round; they are checked above.
  let json = JSON.stringify({ ...v, task: null, board: null, me: v.me && { ...v.me, questions: null, texts: null } });
  for (const text of allowed) json = json.replaceAll(JSON.stringify(text).slice(1, -1), '');
  for (const secret of SECRETS) {
    assert.ok(!json.includes(JSON.stringify(secret).slice(1, -1)), `${secret} leaked to ${where}`);
  }
  // A description stays private until its picture is revealed.
  if (v.phase !== 'write' && v.phase !== 'rate' && v.phase !== 'rated') assert.ok(!json.includes('описание-') && !json.includes('черновик-'), where);
}

test('a whole game: every round, a wrong answer, a skipped picture, a tie and one winner', { timeout: 60_000 }, async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const dataDir = await mkdtemp(path.join(tmpdir(), 'quiz-full-'));
  const server = await createServer({
    tasks, songsDir: await songFolder(dataDir), dataDir, hostKey: HOST_KEY, publicUrl: 'http://192.0.2.1:3000/',
    drawPicture: async (text) => {
      if (text === 'описание-D-0') throw new Error('refused');
      return { data: Buffer.from('fake-png'), mimeType: 'image/png' };
    },
  });
  const streams = [];
  t.after(async () => {
    for (const stream of streams) stream.close();
    await new Promise((resolve) => server.close(resolve));
    await rm(dataDir, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  const open = async (role, cookie) => {
    const stream = await record(url, role, cookie);
    streams.push(stream);
    return stream;
  };

  const host = await open('host', HOST);
  const screen = await open('screen');
  const newcomer = await open('phone');
  const cookie = {};
  const phone = {};
  const id = {};
  for (const who of WHO) {
    cookie[who] = await post(url, 'phone', { type: 'join', name: NAMES[who] });
    phone[who] = await open('phone', cookie[who]);
    id[who] = phone[who].latest().me.id;
  }
  const letter = (playerId) => WHO.find((who) => id[who] === playerId);

  // A fresh connection gives the current state: the long-lived streams may still be catching up.
  const fresh = async (match = () => true) => {
    const stream = await record(url, 'host', HOST);
    const found = await stream.until(match);
    stream.close();
    return found;
  };
  let view = await fresh();
  const hostDoes = async (type, fields = {}) => {
    await post(url, 'host', { type, step: view.step, ...fields }, HOST);
    view = await fresh();
  };
  const phoneDoes = (who, body, status) => post(url, 'phone', { step: view.step, ...body }, cookie[who], status);
  const answers = async (who) => {
    await phoneDoes(who, { type: 'buzz' });
    await hostDoes('correct', { playerId: id[who] });
  };

  let pictures = 0;
  let wrongAnswers = 0;
  await hostDoes('start');
  while (view.phase !== 'final') {
    const { phase, kind, item } = view;
    if (phase === 'question') {
      if (hintsPressed.includes(`${kind}:${item}`)) {
        // Nobody but the host has the hint before it is shown, and everybody has it after.
        const others = [screen, newcomer, ...Object.values(phone)];
        for (const stream of others) {
          await stream.until((v) => v.step === view.step);
          for (const v of stream.views.filter((o) => o.kind === kind && o.item === item)) assert.equal(v.hint, null);
        }
        const { hint } = view;
        assert.ok(hint);
        await hostDoes('hint');
        for (const stream of others) await stream.until((v) => v.step === view.step && v.hint === hint);
      }
      if (kind === 'songs') {
        await phoneDoes('A', { type: 'buzz' }, 409); // nothing has played yet
        await hostDoes('play', { value: 0 });
        await hostDoes('play', { value: 1 });
      }
      if (kind === 'emoji' && item === 0) {
        await phoneDoes('B', { type: 'buzz' });
        await hostDoes('wrong', { playerId: id.B });
        await phoneDoes('B', { type: 'buzz' }, 409);
        wrongAnswers += 1;
      }
      const who = SPEED[kind][item];
      if (who === '-') await hostDoes('reveal');
      else await answers(who);
    } else if (phase === 'write') {
      const { cycle } = view;
      // Drafts first, so that there is something to leak while the others still write.
      for (const who of WHO) await phoneDoes(who, { type: 'describe', text: `черновик-${who}`, final: false });
      for (const who of WHO) await phoneDoes(who, { type: 'describe', text: `описание-${who}-${cycle}`, final: true });
      view = await fresh((v) => v.phase === 'draw' && v.cycle === cycle && v.entries.every((e) => e.status !== 'pending'));
      for (const entry of view.entries.filter((e) => e.status === 'failed')) {
        assert.equal(letter(entry.playerId), 'D');
        await hostDoes('skipPicture', { playerId: entry.playerId });
      }
      await hostDoes('next');
    } else if (phase === 'guess') {
      const author = letter(view.entries.find((e) => e.character === view.answer).playerId);
      const { guess, ratings } = PICTURES[author][view.cycle];
      pictures += 1;
      await phoneDoes(author, { type: 'buzz' }, 409);
      if (guess === '-') await hostDoes('reveal');
      else await answers(guess);
      for (const [who, value] of Object.entries(ratings)) await phoneDoes(who, { type: 'rate', value });
      view = await fresh();
      if (Object.keys(ratings).length < 3) await hostDoes('closeRating');
      view = await fresh();
      assert.equal(view.phase, 'rated');
    } else if (phase === 'fill') {
      for (const who of WHO) {
        const texts = tasks.feud[item].map((q) => q.answers[TYPED[who]].text);
        await phoneDoes(who, { type: 'fill', texts, final: false });
        await phoneDoes(who, { type: 'fill', texts, final: true });
      }
      view = await fresh();
      assert.deepEqual(view.form, []); // everything is on the list
    } else if (phase === 'tie') {
      assert.deepEqual(view.eligible.map(letter), ['A', 'B']);
      await phoneDoes('C', { type: 'buzz' }, 409);
      await answers('B');
    } else {
      await hostDoes('next');
    }
  }

  for (const stream of [host, screen, newcomer, ...Object.values(phone)]) {
    await stream.until((v) => v.phase === 'final');
  }
  assert.deepEqual(Object.fromEntries(view.players.map((p) => [letter(p.id), p.score])), FINAL);
  assert.deepEqual(view.winners, [id.B]);
  assert.deepEqual(screen.latest().winners, [id.B]);
  assert.deepEqual(WHO.map((who) => phone[who].latest().me.place), [2, 1, 3, 4]);
  assert.equal(pictures, 11); // twelve described, one skipped
  assert.equal(wrongAnswers, 1);
  assert.deepEqual(log.mock.calls.map((c) => c.arguments.join(' ')), ['Picture failed: refused']);

  assert.ok(phone.A.views.some((v) => v.me?.text === 'черновик-A'));
  const pages = [[screen], [newcomer], ...WHO.map((who) => [phone[who], id[who]])];
  for (const [stream, playerId] of pages) {
    const steps = [...new Set(stream.views.map((v) => v.step))];
    assert.deepEqual(steps, steps.map((_, i) => steps[0] + i), `${stream.role} missed an update`);
    assert.equal(steps.at(-1), view.step);
    for (const v of stream.views) assertNoLeak(v, host.views, playerId, playerId && letter(playerId));
  }
});

test('twelve players over HTTP, with a restart in the middle: nothing leaks', { timeout: 60_000 }, async (t) => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'quiz-twelve-'));
  const streams = [];
  let server;
  let url;
  const stop = async () => {
    for (const stream of streams.splice(0)) stream.close();
    await new Promise((resolve) => server.close(resolve));
  };
  t.after(async () => {
    await stop();
    await rm(dataDir, { recursive: true, force: true });
  });
  const open = async (role, cookie) => {
    const stream = await record(url, role, cookie);
    streams.push(stream);
    return stream;
  };
  const who = [...'ABCDEFGHIJKL'];
  const cookie = {};
  const id = {};
  let host;
  let pages;
  const seen = []; // [stream, playerId, letter] of every page, before and after the restart
  const hostViews = [];
  const start = async () => {
    server = await createServer({
      tasks, songsDir: await songFolder(dataDir), dataDir, hostKey: HOST_KEY, publicUrl: 'http://192.0.2.1:3000/',
      drawPicture: async () => ({ data: Buffer.from('fake-png'), mimeType: 'image/png' }),
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    url = `http://127.0.0.1:${server.address().port}`;
  };
  const watch = async () => {
    host = await open('host', HOST);
    hostViews.push(host.views);
    pages = [[await open('screen')]];
    for (const w of who) {
      const stream = await open('phone', cookie[w]);
      id[w] = stream.latest().me.id;
      pages.push([stream, id[w], w]);
    }
    seen.push(...pages);
  };

  await start();
  for (const w of who) cookie[w] = await post(url, 'phone', { type: 'join', name: `Длинноеимя-${w}` });
  await post(url, 'phone', { type: 'join', name: 'Лишний' }, undefined, 409);
  await watch();
  const fresh = async (match = () => true) => {
    const stream = await record(url, 'host', HOST);
    const found = await stream.until(match);
    stream.close();
    return found;
  };
  let view = await fresh();
  const hostDoes = async (type, fields = {}) => {
    await post(url, 'host', { type, step: view.step, ...fields }, HOST);
    view = await fresh();
  };
  const phoneDoes = (w, body, status) => post(url, 'phone', { step: view.step, ...body }, cookie[w], status);
  const letter = (playerId) => who.find((w) => id[w] === playerId);

  await hostDoes('start');
  let restarted = false;
  let refilled = false;
  let pictures = 0;
  while (view.phase !== 'final') {
    const { phase } = view;
    if (phase === 'question' || phase === 'tie') await hostDoes('reveal');
    else if (phase === 'write') {
      for (const w of who) await phoneDoes(w, { type: 'describe', text: `черновик-${w}`, final: false });
      for (const stream of streams) await stream.until((v) => v.step === view.step);
      await stop();
      await start();
      await watch();
      restarted = true;
      view = await fresh();
      assert.equal(view.players.length, 12);
      for (const w of who) await phoneDoes(w, { type: 'describe', text: `описание-${w}`, final: true });
      view = await fresh((v) => v.phase === 'draw' && v.entries.every((e) => e.status === 'ready'));
      await hostDoes('next');
    } else if (phase === 'guess') {
      pictures += 1;
      const author = letter(view.entries.find((e) => e.character === view.answer).playerId);
      await hostDoes('reveal');
      for (const w of who.filter((o) => o !== author)) await phoneDoes(w, { type: 'rate', value: 4 });
      view = await fresh();
    } else if (phase === 'fill') {
      for (const [i, w] of who.entries()) await phoneDoes(w, { type: 'fill', texts: [`тайна-${w}`, '', '', '', ''], final: i === 0 });
      if (!refilled) {
        refilled = true;
        for (const stream of streams) await stream.until((v) => v.step === view.step);
        await stop();
        await start();
        await watch();
        view = await fresh();
        for (const [stream, , w] of pages.slice(1)) assert.equal(stream.latest().me.texts[0], `тайна-${w}`);
      }
      for (const w of who.slice(1)) await phoneDoes(w, { type: 'fill', texts: [`тайна-${w}`, '', '', '', ''], final: true });
      view = await fresh();
      assert.equal(view.form[0].groups.length, 12);
    } else await hostDoes('next');
  }
  assert.ok(restarted && refilled);
  assert.equal(pictures, 12); // one cycle for twelve
  for (const [stream] of pages) await stream.until((v) => v.phase === 'final');
  const all = hostViews.flat();
  for (const [stream, playerId, w] of seen) for (const v of stream.views) {
    assertNoLeak(v, all, playerId, w);
    for (const [, author] of JSON.stringify(v).matchAll(/тайна-(.)/g)) assert.ok(author === w && v.phase === 'fill', `${author} leaked to ${w} in ${v.phase}`);
  }
});
