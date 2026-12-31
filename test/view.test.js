import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, dispatch, roundPlan, winners } from '../src/game.js';
import { viewFor } from '../src/view.js';
import { ctx, play } from './helpers.js';

const NAMES = ['Аня', 'Боря', 'Вика'];
const SPEED = ['emoji', 'humans', null, 'descriptions', 'truth'];
const PHASES = ['lobby', 'intro', 'question', 'answer', 'write', 'draw', 'guess', 'rate', 'rated', 'break', 'tie', 'tieAnswer', 'final'];
const REVEALING = ['answer', 'tieAnswer', 'rate', 'rated'];

const lobby = () => play(createGame(ctx), ...NAMES.map((name, i) => ({ type: 'join', name, token: `секретный-токен-${i}` })));
const screen = (s, c = ctx) => viewFor(s, { role: 'screen' }, c);
const host = (s, c = ctx) => viewFor(s, { role: 'host' }, c);
const phone = (s, playerId, c = ctx) => viewFor(s, { role: 'phone', playerId }, c);
const draftOf = (id) => `черновик-${id}`;

// Plays one whole game and returns every state on the way, including the lobby.
function walk() {
  const states = [lobby()];
  let s = states[0];
  const act = (action) => { s = play(s, action); states.push(s); };
  const ids = s.players.map((p) => p.id);
  act({ type: 'start' });
  let failedOnce = false;
  while (s.phase !== 'final') {
    const { phase, round, item } = s;
    if (phase === 'question' || phase === 'guess' || phase === 'tie') {
      const [first, second] = s.q.eligible;
      if (phase === 'question' && round !== 4 && item === 0) act({ type: 'hint' });
      if (item === 0) {
        act({ type: 'buzz', playerId: first });
        act({ type: 'wrong', playerId: first });
        act({ type: 'buzz', playerId: second });
        act({ type: 'correct', playerId: second });
      } else act({ type: 'reveal' });
    } else if (phase === 'write') {
      for (const playerId of ids) act({ type: 'describe', playerId, text: draftOf(playerId), final: false });
      for (const playerId of ids) act({ type: 'describe', playerId, text: draftOf(playerId), final: true });
    } else if (phase === 'draw') {
      for (const { playerId } of s.r3.entries) {
        if (!failedOnce) {
          failedOnce = true;
          act({ type: 'pictureFailed', playerId });
          act({ type: 'skipPicture', playerId });
        } else act({ type: 'pictureReady', playerId, picture: `gen-${s.step}-${playerId}` });
      }
      act({ type: 'next' });
    } else if (phase === 'rate') {
      for (const playerId of ids.filter((id) => id !== s.r3.current)) act({ type: 'rate', playerId, value: 4 });
    } else {
      if (phase === 'answer' && round === 4 && item === 1) {
        const best = Math.max(...s.players.map((p) => p.score));
        for (const { id, score } of s.players) {
          for (let n = score; n < best; n += 1) act({ type: 'adjust', playerId: id, delta: 1 });
        }
      }
      act({ type: 'next' });
    }
  }
  return states;
}

const states = walk();
const at = (phase, round) => states.find((s) => s.phase === phase && (round === undefined || s.round === round));

function currentAnswer(s) {
  if (s.phase === 'tie' || s.phase === 'tieAnswer') return ctx.tasks.tie.answer;
  if (s.round === 2) return ctx.tasks.characters[s.r3.entries.find((e) => e.playerId === s.r3.current).character].name;
  const task = ctx.tasks[SPEED[s.round]][s.item];
  return s.round === 4 ? task.note : task.answer;
}

const { emoji, humans, descriptions, truth, tie, characters } = ctx.tasks;
const SECRETS = [
  ...[...emoji, ...humans, ...descriptions].flatMap((t) => [t.answer, t.hint]),
  ...truth.flatMap((t) => [t.note, ...t.sources]),
  ...humans.map((t) => t.file),
  ...characters.map((c) => c.name),
  tie.answer, 'секретный-токен', '"token"', '"invented"',
];

test('the walk visits every phase and every round', () => {
  assert.deepEqual([...new Set(states.map((s) => s.phase))].sort(), [...PHASES].sort());
  assert.deepEqual([...new Set(states.map((s) => s.round))], [0, 1, 2, 3, 4]);
});

test('screen and phones never receive a secret before its time', () => {
  for (const s of states) {
    const ids = [undefined, null, 'nobody', ...s.players.map((p) => p.id)];
    const views = [['screen', screen(s)], ...ids.map((id) => [id, phone(s, id)])];
    for (const [who, view] of views) {
      const where = `${s.phase} round ${s.round} item ${s.item} for ${who}`;
      const allowed = [];
      if (REVEALING.includes(s.phase)) {
        allowed.push(currentAnswer(s));
        if (s.round === 4 && s.phase === 'answer') allowed.push('"invented"');
      }
      if (s.q.hintShown && ['question', 'answer'].includes(s.phase) && s.round !== 4) {
        allowed.push(ctx.tasks[SPEED[s.round]][s.item].hint);
      }
      const own = s.phase === 'write' && s.r3.entries.find((e) => e.playerId === who);
      if (own) allowed.push(characters[own.character].name);
      const json = JSON.stringify(view);
      for (const secret of SECRETS.filter((x) => !allowed.includes(x))) {
        assert.ok(!json.includes(secret), `${secret} leaked: ${where}`);
      }
      // Descriptions stay private until their picture is revealed.
      for (const { id } of s.players) {
        const public_ = ['rate', 'rated'].includes(s.phase) && id === s.r3.current;
        const mine = s.phase === 'write' && id === who;
        if (!public_ && !mine) assert.ok(!json.includes(draftOf(id)), `description leaked: ${where}`);
      }
    }
  }
});

test('next describes the button exactly when Next is allowed', () => {
  const seen = new Set();
  for (const s of states) {
    const { next } = host(s);
    let allowed = true;
    try { dispatch(s, { type: 'next', step: s.step }, ctx); } catch { allowed = false; }
    assert.equal(next !== null, allowed, `${s.phase} round ${s.round}: ${next}`);
    if (next) seen.add(next);
  }
  assert.deepEqual([...seen].sort(), [
    'Break', 'Final', 'First question', 'Next picture', 'Question 2 of 2',
    'Round 2: Characters as Humans', 'Round 3: Describe It to the AI', 'Round 4: Funny Descriptions',
    'Round 5: Truth or AI', 'Show the pictures', 'Start cycle 2: writing', 'Start cycle 3: writing', 'Start writing', 'Tie-breaker',
  ]);
});

test('with no picture ready, next names what follows instead', () => {
  for (const [cycle, label] of [[0, 'Start cycle 2: writing'], [1, 'Start cycle 3: writing'], [2, 'Break']]) {
    let s = states.find((x) => x.phase === 'write' && x.r3.cycle === cycle);
    s = play(s, { type: 'timeUp' });
    for (const e of s.r3.entries.filter((x) => x.status === 'pending')) {
      s = play(s, { type: 'pictureFailed', playerId: e.playerId }, { type: 'skipPicture', playerId: e.playerId });
    }
    assert.equal(host(s).next, label);
  }
});

test('every page knows the name of the round and how many there are', () => {
  for (const view of [screen, host]) {
    assert.deepEqual([view(at('question', 3)).kind, view(at('question', 3)).rounds], ['descriptions', 5]);
    assert.deepEqual([view(states[0]).kind, view(states[0]).rounds], [null, 0]);
  }
});

test('task, answer and hint follow the round', () => {
  const emojiQuestion = at('question', 0);
  assert.deepEqual(screen(emojiQuestion).task, { emojis: '🎬1' });
  assert.equal(screen(emojiQuestion).answer, null);
  assert.equal(screen(emojiQuestion).hint, null);
  assert.equal(host(emojiQuestion).answer, 'ОтветЭмодзи1');
  assert.equal(host(emojiQuestion).hint, 'ПодсказкаЭмодзи1');
  assert.equal(host(emojiQuestion).hintShown, false);
  assert.equal(screen(at('answer', 0)).hint, 'ПодсказкаЭмодзи1');

  const picture = screen(at('question', 1)).task.picture;
  assert.equal(at('question', 1).pics[picture], '01-secret-hero.png');

  assert.deepEqual(screen(at('question', 4)).task, { statements: ['а', 'б', 'в'] });
  assert.deepEqual(screen(at('answer', 4)).answer, { invented: 1, note: 'СекретнаяЗаметка1' });
  assert.deepEqual(screen(at('question', 3)).task, { text: 'Описание 1' });
  assert.deepEqual(screen(at('tie')).task, { emojis: tie.emojis });
  assert.equal(screen(at('tieAnswer')).answer, tie.answer);
  for (const phase of ['lobby', 'intro', 'write', 'draw', 'break', 'final']) assert.equal(host(at(phase)).task, null, phase);
});

test('counters, time and buzzing', () => {
  const q = at('question', 0);
  assert.equal(screen(q).itemCount, 2);
  assert.equal(screen(q).cycle, null);
  assert.equal(host(q, { ...ctx, now: ctx.now + 5000 }).elapsedMs, 5000);
  const [a, b] = q.players.map((p) => p.id);
  assert.equal(phone(q, a).me.canBuzz, true);
  const buzzed = play(q, { type: 'buzz', playerId: a });
  assert.equal(screen(buzzed).buzzedBy, a);
  assert.equal(phone(buzzed, b).me.canBuzz, false);
  const missed = play(buzzed, { type: 'wrong', playerId: a });
  assert.deepEqual(screen(missed).out, [a]);
  assert.equal(phone(missed, a).me.isOut, true);
  assert.equal(phone(missed, a).me.canBuzz, false);
});

test('a phone sees its own character, draft and progress while writing', () => {
  const s = at('write');
  const [a, b] = s.players.map((p) => p.id);
  const writing = play(s, { type: 'describe', playerId: a, text: 'мой текст', final: true }, { type: 'describe', playerId: b, text: 'набираю', final: false });
  const later = { ...ctx, now: writing.r3.deadline - 20000 + 12000 };
  const view = phone(writing, b, later);
  assert.equal(view.msLeft, 8000);
  assert.equal(phone(writing, b, { ...ctx, now: writing.r3.deadline + 1 }).msLeft, 0);
  assert.equal(view.cycle, 0);
  assert.equal(view.itemCount, null);
  assert.deepEqual(view.finished, [a]);
  assert.equal(view.me.character, characters[writing.r3.entries[1].character].name);
  assert.equal(view.me.text, 'набираю');
  assert.equal(view.me.submitted, false);
  assert.equal(host(writing).entries[1].text, 'набираю');
  const drawing = play(writing, { type: 'describe', playerId: b, text: ' ', final: false }, { type: 'timeUp' });
  assert.deepEqual([a, b].map((id) => phone(drawing, id).me.empty), [false, true]);
});

test('guessing and rating a picture', () => {
  const guess = at('guess');
  const author = guess.r3.current;
  const rater = guess.players.find((p) => p.id !== author).id;
  assert.equal(screen(guess).itemCount, guess.r3.order.length);
  assert.deepEqual(screen(guess).task, { picture: guess.r3.entries.find((e) => e.playerId === author).picture });
  assert.equal(screen(guess).reveal, null);
  assert.equal(phone(guess, author).me.isAuthor, true);
  assert.equal(phone(guess, author).me.canBuzz, false);

  const rate = at('rate');
  assert.deepEqual(screen(rate).reveal, {
    name: currentAnswer(rate), text: draftOf(rate.r3.current), authorId: rate.r3.current, points: null,
  });
  assert.equal(screen(rate).solvedBy, rate.q.solvedBy);
  const other = rate.players.find((p) => p.id !== rate.r3.current).id;
  const rated = play(rate, { type: 'rate', playerId: other, value: 5 });
  assert.equal(phone(rated, other).me.rated, true);
  assert.deepEqual(screen(rated).finished, [other]);
  assert.equal(screen(at('rated')).reveal.points, 4);
  assert.equal(phone(guess, rater).me.rated, null);
});

test('a phone without a player is offered the freed seats', () => {
  const [a] = states[0].players;
  assert.deepEqual(phone(states[0], null).freeSeats, []);
  const freed = play(at('question'), { type: 'freeSeat', playerId: a.id });
  const view = phone(freed, 'nobody');
  assert.equal(view.me, null);
  assert.deepEqual(view.freeSeats, [{ id: a.id, name: a.name }]);
});

test('places in the final, with a tie-break', () => {
  const s = at('final');
  assert.deepEqual(screen(s).winners, winners(s));
  assert.equal(screen(at('tie')).winners, null);
  const tied = { ...s, tieWinner: s.players[1].id, players: s.players.map((p, i) => ({ ...p, score: i === 2 ? 3 : 7 })) };
  assert.deepEqual(tied.players.map((p) => phone(tied, p.id).me.place), [2, 1, 3]);
  const shared = { ...tied, tieWinner: null };
  assert.deepEqual(shared.players.map((p) => phone(shared, p.id).me.place), [1, 1, 3]);
});

test('drawing stays true while a picture is pending or failed', () => {
  let s = at('write');
  assert.equal(screen(s).drawing, null);
  s = play(s, ...s.players.map((p) => ({ type: 'describe', playerId: p.id, text: 'т', final: true })));
  assert.equal(screen(s).drawing, true);
  const [first, ...others] = s.r3.entries.map((e) => e.playerId);
  s = play(s, { type: 'pictureFailed', playerId: first });
  for (const playerId of others) s = play(s, { type: 'pictureReady', playerId, picture: `p${playerId}` });
  assert.equal(screen(s).drawing, true);
  assert.equal(phone(s, first).drawing, true);
  s = play(s, { type: 'skipPicture', playerId: first });
  assert.equal(screen(s).drawing, false);
});

test('eligible players are listed in the tie phases only', () => {
  let s = play(createGame(ctx), { type: 'join', name: 'Аня', token: 'a' }, { type: 'join', name: 'Боря', token: 'b' }, { type: 'start' }, { type: 'next' });
  const ids = s.players.map((p) => p.id);
  assert.equal(viewFor(s, { role: 'screen' }, ctx).eligible, null);
  s = { ...s, phase: 'tie' };
  for (const role of ['screen', 'phone', 'host']) assert.deepEqual(viewFor(s, { role }, ctx).eligible, ids);
});

test('only the host gets the cycle setup; the number of cycles is public', () => {
  const lobbyState = states[0];
  assert.deepEqual(host(lobbyState).setup, { chosen: null, suggested: 3, max: 3, value: 3, characters: 14, plan: roundPlan(lobbyState, ctx), ignoredSongs: [] });
  assert.equal(screen(lobbyState).setup, undefined);
  assert.equal(phone(lobbyState, lobbyState.players[0].id).setup, undefined);
  assert.equal(screen(at('intro')).cycles, 3);
});

test('a rewrite is shown to its player and the host only', () => {
  let s = at('write');
  s = play(s, ...s.players.map((p) => ({ type: 'describe', playerId: p.id, text: 'т', final: true })));
  const [a, b] = s.r3.entries.map((e) => e.playerId);
  s = play(s, { type: 'pictureFailed', playerId: b, reason: 'image_safety' });
  assert.equal(host(s).entries[1].reason, 'image_safety');
  assert.equal(host(s).freeCharacters, characters.length - s.r3.deck.length);
  s = play(s, { type: 'rewriteSame', playerId: b }, { type: 'describe', playerId: b, text: 'черн', final: false });
  const later = { ...ctx, now: ctx.now + 5000 };
  assert.equal(phone(s, b, later).msLeft, 15000);
  assert.equal(phone(s, b, later).me.character, characters[s.r3.entries[1].character].name);
  assert.equal(phone(s, b, later).me.text, 'черн');
  assert.equal(phone(s, b, later).me.submitted, false);
  assert.equal(phone(s, a, later).msLeft, null);
  assert.equal(phone(s, a, later).me.character, null);
  assert.equal(screen(s).drawing, true);
  assert.equal(screen(s).msLeft, null);
  assert.ok(!JSON.stringify(screen(s)).includes('image_safety'));
});
