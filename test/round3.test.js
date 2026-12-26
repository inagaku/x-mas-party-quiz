import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, cycleChoice, dispatch, freeCharacters, GameError } from '../src/game.js';
import { ctx, play } from './helpers.js';

const NAMES = ['Аня', 'Миша', 'Оля', 'Петя'];
const next = { type: 'next' };
const reveal = { type: 'reveal' };
const timeUp = { type: 'timeUp' };
const close = { type: 'closeRating' };

// Plays the first two rounds without points, up to the first writing phase.
function writing() {
  const joins = NAMES.map((name) => ({ type: 'join', name, token: `token-${name}` }));
  let s = play(createGame(ctx), ...joins, { type: 'start' });
  while (s.phase !== 'write') s = s.phase === 'intro' ? play(s, next) : play(s, reveal, next);
  return s;
}

const ids = (s) => s.players.map((p) => p.id);
const scoreOf = (s, playerId) => s.players.find((p) => p.id === playerId).score;
const entryOf = (s, playerId) => s.r3.entries.find((e) => e.playerId === playerId);
const describe = (playerId, text, final = true) => ({ type: 'describe', playerId, text, final });
const ready = (playerId) => ({ type: 'pictureReady', playerId, picture: `pic-${playerId}` });
const failed = (playerId) => ({ type: 'pictureFailed', playerId });
const skip = (playerId) => ({ type: 'skipPicture', playerId });
const retry = (playerId) => ({ type: 'retryPicture', playerId });
const buzz = (playerId) => ({ type: 'buzz', playerId });
const rate = (playerId, value) => ({ type: 'rate', playerId, value });
const refuses = (state, action, message) => {
  const before = structuredClone(state);
  assert.throws(() => play(state, action), (e) => e instanceof GameError && (!message || message.test(e.message)));
  assert.deepEqual(state, before);
};

const drawing = () => {
  const s = writing();
  return play(s, ...ids(s).map((p) => describe(p, 'рыжий')));
};
const guessing = () => {
  const s = drawing();
  return play(s, ...ids(s).map(ready), next);
};
const describer = (s) => s.r3.current;
const raters = (s) => ids(s).filter((p) => p !== describer(s));
const rating = () => play(guessing(), reveal);
const rateAll = (s, values) => play(s, ...raters(s).map((p, i) => rate(p, values[i])));

test('deck: 12 different characters, a different one for each player in each cycle', () => {
  for (let game = 0; game < 200; game += 1) {
    let s = writing();
    assert.equal(new Set(s.r3.deck).size, 12);
    assert.ok(s.r3.deck.every((i) => i >= 0 && i < ctx.tasks.characters.length));
    const given = s.r3.entries.map((e) => e.character);
    for (const cycle of [1, 2]) {
      s = play(s, timeUp, next);
      assert.equal(s.r3.cycle, cycle);
      given.push(...s.r3.entries.map((e) => e.character));
    }
    assert.equal(new Set(given).size, 12);
    assert.deepEqual(given, s.r3.deck);
  }
});

test('writing lasts 20 seconds unless ctx says otherwise', () => {
  const s = writing();
  assert.equal(s.r3.deadline, ctx.now + 20000);
  const done = play(s, timeUp, next);
  assert.equal(done.r3.deadline, ctx.now + 20000);
  const short = dispatch(play(s, timeUp), { type: 'next', step: s.step + 1 }, { ...ctx, writeMs: 5 });
  assert.equal(short.r3.deadline, ctx.now + 5);
});

test('draft survives time-out', () => {
  const s = writing();
  const [a] = ids(s);
  const after = play(s, describe(a, ' рыжий ', false), timeUp);
  assert.equal(entryOf(after, a).text, 'рыжий');
  assert.equal(entryOf(after, a).status, 'pending');
  assert.equal(after.phase, 'draw');
});

test('everyone finished moves on without waiting', () => {
  const s = writing();
  const [a, ...others] = ids(s);
  const one = play(s, describe(a, 'рыжий'));
  assert.equal(one.phase, 'write');
  refuses(one, describe(a, 'другой', false));
  assert.equal(play(one, ...others.map((p) => describe(p, 'рыжий'))).phase, 'draw');
});

test('empty text: no picture and no points', () => {
  let s = writing();
  const [a, ...others] = ids(s);
  s = play(s, describe(a, '   '), ...others.map((p) => describe(p, 'рыжий')));
  assert.equal(entryOf(s, a).status, 'empty');
  assert.equal(entryOf(s, a).points, 0);
  s = play(s, ...others.map(ready), next);
  assert.equal(s.phase, 'guess');
  assert.deepEqual([...s.r3.order].sort(), [...others].sort());
});

test('late text is refused', () => {
  const s = writing();
  const after = play(s, timeUp);
  refuses(after, describe(ids(s)[0], 'рыжий'));
  refuses(after, { ...describe(ids(s)[0], 'рыжий'), step: s.step });
});

test('long text is cut to 500; only text is accepted', () => {
  const s = writing();
  const [a] = ids(s);
  assert.equal(entryOf(play(s, describe(a, 'я'.repeat(600))), a).text, 'я'.repeat(500));
  refuses(s, describe(a, undefined));
  refuses(s, describe('nobody', 'рыжий'));
});

test('draw waits for every picture', () => {
  const s = drawing();
  const [a, ...others] = ids(s);
  refuses(s, next);
  const almost = play(s, ...others.map(ready));
  refuses(almost, next);
  refuses(play(almost, failed(a)), next);
  const all = play(almost, ready(a));
  assert.equal(entryOf(all, a).picture, `pic-${a}`);
  refuses(all, ready(a));
  refuses(all, failed(a));
});

test('skip gives the describer 3 points', () => {
  let s = drawing();
  const [a, ...others] = ids(s);
  refuses(s, skip(a));
  s = play(s, failed(a), skip(a));
  assert.equal(scoreOf(s, a), 3);
  assert.equal(entryOf(s, a).points, 3);
  refuses(s, skip(a));
  s = play(s, ...others.map(ready), next);
  assert.ok(!s.r3.order.includes(a));
});

test('retry works on a failed picture only', () => {
  const s = drawing();
  const [a] = ids(s);
  refuses(s, retry(a));
  const again = play(s, failed(a), retry(a));
  assert.equal(entryOf(again, a).status, 'pending');
  refuses(play(s, ready(a)), retry(a));
});

test('pictures are guessed in random order, the describer cannot buzz', () => {
  const firsts = new Set();
  for (let i = 0; i < 50; i += 1) {
    const g = guessing();
    firsts.add(ids(g).indexOf(g.r3.current));
  }
  assert.equal(firsts.size, 4);
  const s = guessing();
  assert.equal(s.item, 0);
  assert.equal(describer(s), s.r3.order[0]);
  assert.deepEqual(s.q.eligible, raters(s));
  refuses(s, buzz(describer(s)));
});

test('a correct guess scores 1 and opens rating; so does reveal, without points', () => {
  const s = guessing();
  const [guesser] = raters(s);
  const right = play(s, buzz(guesser), { type: 'correct', playerId: guesser });
  assert.equal(scoreOf(right, guesser), 1);
  assert.equal(right.phase, 'rate');
  const shown = play(s, reveal);
  assert.equal(shown.phase, 'rate');
  assert.deepEqual(shown.players, s.players);
});

test('the describer gets the rounded average once everyone has rated', () => {
  for (const [values, points] of [[[4, 4, 3], 4], [[4, 3, 3], 3]]) {
    const s = rating();
    const after = rateAll(s, values);
    assert.equal(after.phase, 'rated');
    assert.equal(entryOf(after, describer(s)).points, points);
    assert.equal(scoreOf(after, describer(s)), points);
  }
});

test('bad ratings are refused', () => {
  const s = rating();
  const [a] = raters(s);
  refuses(s, rate(describer(s), 5));
  refuses(play(s, rate(a, 5)), rate(a, 4));
  for (const value of [0, 6, 2.5, '3']) refuses(s, rate(a, value));
  refuses(s, rate('nobody', 3));
});

test('the host can close the rating', () => {
  const s = rating();
  const [a, b] = raters(s);
  const some = play(s, rate(a, 5), rate(b, 2), close);
  assert.equal(some.phase, 'rated');
  assert.equal(entryOf(some, describer(s)).points, 4);
  assert.equal(entryOf(play(s, close), describer(s)).points, 3);
});

test('flow: three cycles of writing, then the break and Round 4', () => {
  let s = guessing();
  for (const cycle of [0, 1, 2]) {
    if (cycle) s = play(s, ...ids(s).map((p) => describe(p, 'рыжий')), ...ids(s).map(ready), next);
    for (let item = 0; item < 4; item += 1) {
      assert.equal(s.phase, 'guess');
      assert.equal(s.item, item);
      assert.equal(describer(s), s.r3.order[item]);
      s = play(s, reveal, close, next);
    }
    assert.equal(s.round, 2);
    if (cycle < 2) {
      assert.equal(s.phase, 'write');
      assert.equal(s.r3.cycle, cycle + 1);
    }
  }
  assert.equal(s.phase, 'break');
  s = play(s, next);
  assert.deepEqual([s.phase, s.round], ['intro', 3]);
  s = play(s, next);
  assert.deepEqual([s.phase, s.round, s.item], ['question', 3, 0]);
});

test('nothing to show: next leaves drawing for the next cycle or the break', () => {
  let s = play(writing(), timeUp, next, timeUp, next);
  assert.equal(s.phase, 'write');
  assert.equal(s.r3.cycle, 2);
  s = play(s, ...ids(s).map((p) => describe(p, 'рыжий')));
  s = play(s, ...ids(s).flatMap((p) => [failed(p), skip(p)]), next);
  assert.equal(s.phase, 'break');
});

test('actions in the wrong phase are refused', () => {
  const s = writing();
  const [a] = ids(s);
  const question = play(createGame(ctx), ...NAMES.slice(0, 2).map((name) => (
    { type: 'join', name, token: name })), { type: 'start' }, next);
  refuses(question, next);
  const answer = play(question, reveal);
  for (const action of [buzz(answer.players[0].id), reveal, { type: 'hint' }]) refuses(answer, action);
  for (const action of [next, reveal, buzz(a), ready(a), skip(a), retry(a), rate(a, 3), close]) refuses(s, action);
  for (const action of [timeUp, describe(a, 'x'), rate(a, 3), close]) refuses(guessing(), action);
});

test('host refusals are in English, player refusals in Russian', () => {
  const s = writing();
  const latin = /^[^а-я]+$/i;
  const [a] = ids(s);
  refuses(s, next, latin);
  refuses(s, { ...next, step: 0 }, latin);
  for (const type of ['start', 'reveal', 'hint', 'correct', 'wrong', 'closeRating', 'retryPicture', 'skipPicture']) {
    refuses(s, { type, playerId: a }, latin);
  }
  refuses(s, { type: 'adjust', playerId: 'nobody', delta: 1 }, latin);
  refuses(s, { type: 'adjust', playerId: a, delta: 2 }, latin);
  refuses(s, { type: 'freeSeat', playerId: 'nobody' }, latin);
  for (const action of [buzz(a), rate(a, 3), { ...describe(a, 'x'), step: 0 }, describe('nobody', 'x')]) {
    refuses(s, action, /[а-я]/i);
  }
});

test('a new game clears Round 3 and draws a new deck', () => {
  const s = rating();
  let fresh = play(s, { type: 'newGame' });
  assert.equal(fresh.r3, null);
  fresh = play(fresh, { type: 'start' });
  assert.notDeepEqual(fresh.r3.deck, s.r3.deck);
  assert.deepEqual(fresh.r3.entries, []);
  assert.equal(fresh.r3.cycle, 0);
});

const crowd = (n) => {
  const c = { ...ctx, tasks: { ...ctx.tasks, characters: Array.from({ length: 30 }, (_, i) => ({ name: `Герой-${i}`, from: 'x' })) } };
  const run = (s, ...actions) => actions.reduce((state, a) => dispatch(state, { step: state.step, ...a }, c), s);
  const joins = Array.from({ length: n }, (_, i) => ({ type: 'join', name: `Игрок ${i}`, token: `t${i}` }));
  return { c, run, lobby: run(createGame(c), ...joins) };
};
const toFirstWriting = (run, s) => {
  let state = run(s, { type: 'start' });
  while (state.phase !== 'write') state = state.phase === 'intro' ? run(state, next) : run(state, reveal, next);
  return state;
};
// Every character handed out from here to the break.
function dealt(run, state) {
  let s = state;
  const given = [];
  while (s.phase === 'write') {
    given.push(...s.r3.entries.map((e) => e.character));
    s = run(s, timeUp, next);
  }
  assert.equal(s.phase, 'break');
  return given;
}

test('cycles follow the number of players and every character is dealt once', () => {
  for (const [players, cycles] of [[1, 3], [4, 3], [5, 2], [8, 2], [9, 1], [12, 1]]) {
    const { run, lobby } = crowd(players);
    const s = toFirstWriting(run, lobby);
    assert.equal(s.r3.cycles, cycles, `${players} players`);
    const given = dealt(run, s);
    assert.equal(given.length, players * cycles);
    assert.equal(new Set(given).size, given.length);
  }
});

test('the 13th player is refused', () => {
  const { run, lobby } = crowd(12);
  assert.throws(() => run(lobby, { type: 'join', name: 'Лишний', token: 'x' }), /Все 12 мест заняты/);
});

test('the host sets the cycles in the lobby, within the character list', () => {
  const set = (value) => ({ type: 'setCycles', value });
  const { c, run, lobby } = crowd(10);
  for (const value of [0, 4, 1.5, '2', undefined]) assert.throws(() => run(lobby, set(value)), GameError);
  const three = run(lobby, set(3));
  assert.equal(cycleChoice(three, c).value, 3);
  // Two more join: 36 characters are needed, so it drops to 2 and keeps the choice.
  const twelve = run(three, ...['a', 'b'].map((name) => ({ type: 'join', name, token: name })));
  assert.deepEqual(cycleChoice(twelve, c), { chosen: 3, suggested: 1, max: 2, value: 2, characters: 30 });
  assert.throws(() => run(twelve, set(3)), /not enough characters/);
  const started = toFirstWriting(run, twelve);
  assert.equal(started.r3.cycles, 2);
  assert.throws(() => run(started, set(1)), GameError);
  assert.equal(run(started, { type: 'newGame' }).cycles, 3);
});

test('a game saved before cycles could be chosen goes on in fours', () => {
  const { run, lobby } = crowd(2);
  const s = toFirstWriting(run, lobby);
  delete s.cycles;
  s.r3 = { ...s.r3, deck: Array.from({ length: 12 }, (_, i) => i) };
  delete s.r3.cycles;
  s.r3.entries.forEach((e, i) => { e.character = i; });
  assert.deepEqual(dealt(run, s), [0, 1, 4, 5, 8, 9]);
});

const failedOne = () => {
  const s = drawing();
  const [a, b] = ids(s);
  return [play(s, { type: 'pictureFailed', playerId: a, reason: 'image_safety' }), a, b];
};
const same = (playerId) => ({ type: 'rewriteSame', playerId });
const fresh = (playerId) => ({ type: 'rewriteNew', playerId });
const up = (playerId) => ({ type: 'rewriteTimeUp', playerId });

test('rewrite of the same character draws the new text', () => {
  let [s, a] = failedOne();
  assert.equal(entryOf(s, a).reason, 'image_safety');
  s = play(s, same(a));
  assert.equal(entryOf(s, a).status, 'rewriting');
  assert.deepEqual(entryOf(s, a).rewrite, { character: entryOf(s, a).character, text: '', deadline: ctx.now + 20000 });
  refuses(s, next, /not ready/);
  s = play(s, describe(a, ' синий '));
  assert.deepEqual([entryOf(s, a).status, entryOf(s, a).text, entryOf(s, a).reason], ['pending', 'синий', null]);
  assert.equal(entryOf(s, a).rewrite, undefined);
});

test('time up: a draft is drawn, blank keeps the failed entry', () => {
  let [s, a] = failedOne();
  const before = structuredClone(entryOf(s, a));
  s = play(s, fresh(a), describe(a, '  ', false), up(a));
  assert.deepEqual(entryOf(s, a), before);
  s = play(s, same(a), describe(a, 'синий', false), up(a));
  assert.equal(entryOf(s, a).status, 'pending');
});

test('a new character is unused, differs between rewrites and retires the old one', () => {
  let [s, a, b] = failedOne();
  const old = entryOf(s, a).character;
  s = play(s, failed(b), fresh(a), fresh(b));
  const [x, y] = [a, b].map((p) => entryOf(s, p).rewrite.character);
  assert.notEqual(x, y);
  assert.ok(!s.r3.deck.includes(x) && !s.r3.deck.includes(y));
  s = play(s, describe(a, 'синий'));
  assert.equal(entryOf(s, a).character, x);
  assert.equal(s.r3.deck.length, 12);
  assert.ok(s.r3.deck.includes(x) && !s.r3.deck.includes(old));
  assert.ok(!freeCharacters(s, ctx).includes(old));
});

test('rewrite refusals', () => {
  const [s, a, b] = failedOne();
  refuses(s, same(b));
  refuses(s, describe(a, 'x'));
  refuses(play(s, same(a)), same(a));
  refuses({ ...s, r3: { ...s.r3, retired: freeCharacters(s, ctx) } }, fresh(a), /No unused characters/);
});
