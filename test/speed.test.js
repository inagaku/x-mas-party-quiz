import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, dispatch, GameError, roundName } from '../src/game.js';
import { ctx, play } from './helpers.js';

const join = (name) => ({ type: 'join', name, token: `token-${name}` });
const start = { type: 'start' };

test('the TV stays ambient until the host opens the lobby, and again after a new game', () => {
  assert.equal(createGame(ctx).ambient, true);
  const open = play(createGame(ctx), { type: 'showLobby' });
  assert.equal(open.ambient, false);
  assert.equal(play(open, { type: 'newGame' }).ambient, true);
});
const next = { type: 'next' };
const reveal = { type: 'reveal' };

const lobby = (...names) => play(createGame(ctx), ...names.map(join));
const game = () => play(lobby('Аня', 'Миша'), start, next);
const id = (s, name) => s.players.find((p) => p.name === name).id;
const player = (s, name) => s.players.find((p) => p.name === name);
const buzz = (s, name) => ({ type: 'buzz', playerId: id(s, name) });
const judge = (type, s, name) => ({ type, playerId: id(s, name) });
const refuses = (state, action) => {
  const before = structuredClone(state);
  assert.throws(() => play(state, action), GameError);
  assert.deepEqual(state, before);
};
// The first question of a speed round. Round 2 (index 2) sits between them and is not played here.
const inRound = (round) => ({ ...game(), round });

test('start fixes the list of rounds', () => {
  assert.deepEqual(createGame(ctx).rounds, []);
  const s = play(lobby('Аня'), start);
  assert.deepEqual(s.rounds, ['emoji', 'humans', 'describe', 'descriptions', 'truth']);
  assert.equal(roundName(s), 'emoji');
  assert.deepEqual(play(s, { type: 'newGame' }).rounds, []);
});

test('first buzz wins', () => {
  let s = game();
  s = play(s, buzz(s, 'Аня'));
  assert.equal(s.q.buzzedBy, id(s, 'Аня'));
  refuses(s, buzz(s, 'Миша'));
});

test('undo goes back to the moment before the last judgement', () => {
  const open = game();
  refuses(open, { type: 'undo' });
  const asked = play(open, buzz(open, 'Аня'));
  const wrong = play(asked, judge('wrong', asked, 'Аня'), { type: 'hint' }, buzz(asked, 'Миша'));
  const back = play(wrong, { type: 'undo' });
  assert.deepEqual([back.q.buzzedBy, back.q.out, back.q.hintShown], [id(back, 'Аня'), [], true]);
  refuses(back, { type: 'undo' });

  const right = play(asked, judge('correct', asked, 'Аня'));
  const again = play(right, { type: 'undo' });
  assert.deepEqual([again.phase, again.q.buzzedBy, again.q.solvedBy, player(again, 'Аня').score], ['question', id(again, 'Аня'), null, 0]);
  assert.ok(again.step > right.step, 'a late tap from the answer screen stays stale');
  refuses(play(right, next), { type: 'undo' });
  refuses(play(asked, judge('wrong', asked, 'Аня'), reveal), { type: 'undo' });
});

test('undo works in the tie-breaker and keeps the points', () => {
  const open = { ...game(), phase: 'tie' };
  const s = play(open, buzz(open, 'Аня'));
  const won = play(s, judge('correct', s, 'Аня'));
  const back = play(won, { type: 'undo' });
  assert.deepEqual([won.tieWinner, back.tieWinner, back.phase, player(back, 'Аня').score], [id(s, 'Аня'), null, 'tie', 0]);
});

test('correct', () => {
  let s = game();
  s = play(s, buzz(s, 'Аня'), judge('correct', s, 'Аня'));
  assert.equal(player(s, 'Аня').score, 1);
  assert.equal(s.phase, 'answer');
  assert.equal(s.q.solvedBy, id(s, 'Аня'));
});

test('wrong puts the player out and frees the buzzers', () => {
  let s = game();
  const step = s.step;
  s = play(s, buzz(s, 'Аня'), judge('wrong', s, 'Аня'));
  assert.deepEqual(s.q.out, [id(s, 'Аня')]);
  assert.equal(s.q.buzzedBy, null);
  assert.equal(s.step, step);
  refuses(s, buzz(s, 'Аня'));
  assert.equal(play(s, buzz(s, 'Миша')).q.buzzedBy, id(s, 'Миша'));
});

test('Truth or AI: right gives 2, wrong takes 1 but never below zero, and undo restores both', () => {
  for (const [before, after] of [[5, 4], [0, 0]]) {
    const s = inRound(4);
    player(s, 'Аня').score = before;
    const asked = play(s, buzz(s, 'Аня'));
    const right = play(asked, judge('correct', asked, 'Аня'));
    const wrong = play(asked, judge('wrong', asked, 'Аня'));
    assert.deepEqual([right, wrong].map((g) => player(g, 'Аня').score), [before + 2, after]);
    for (const g of [right, wrong]) assert.equal(player(play(g, { type: 'undo' }), 'Аня').score, before);
  }
  const tie = { ...inRound(4), phase: 'tie' };
  player(tie, 'Аня').score = 5;
  const asked = play(tie, buzz(tie, 'Аня'));
  for (const type of ['correct', 'wrong']) assert.equal(player(play(asked, judge(type, asked, 'Аня')), 'Аня').score, 5);
});

test('reveal shows the answer and scores nothing', () => {
  let s = game();
  s = play(s, buzz(s, 'Аня'), reveal);
  assert.equal(s.phase, 'answer');
  assert.equal(s.q.solvedBy, null);
  assert.deepEqual(s.players.map((p) => p.score), [0, 0]);
});

test('judging a different player is refused', () => {
  let s = game();
  refuses(s, judge('correct', s, 'Аня'));
  s = play(s, buzz(s, 'Аня'));
  refuses(s, judge('correct', s, 'Миша'));
  refuses(s, judge('wrong', s, 'Миша'));
});

test('a tap carrying an old step is refused', () => {
  let s = game();
  const old = s.step;
  s = play(s, reveal, next);
  refuses(s, { ...buzz(s, 'Аня'), step: old });
  s = play(s, reveal);
  refuses(s, { ...next, step: old });
  refuses(s, { ...next, step: undefined });
});

test('hints in every speed round except Truth or AI', () => {
  const hint = { type: 'hint' };
  for (const round of [0, 1, 3]) {
    const s = inRound(round);
    const shown = play(s, hint);
    assert.equal(shown.q.hintShown, true);
    assert.equal(shown.step, s.step);
  }
  refuses(inRound(4), hint);
});

// Answers questions with next until the speed questions stop; returns what was visited.
function walk(s) {
  const seen = [];
  while (s.phase === 'question' || s.phase === 'intro') {
    if (s.phase === 'intro') {
      seen.push(`intro ${s.round}`);
      s = play(s, next);
      continue;
    }
    seen.push(`${s.round}.${s.item}`);
    const { step } = s;
    s = play(s, reveal, next);
    assert.ok(s.step > step);
  }
  return [seen, `${s.phase} ${s.round}`];
}

test('next walks through items and rounds up to Round 3', () => {
  assert.deepEqual(walk(game()), [['0.0', '0.1', 'intro 1', '1.0', '1.1', 'intro 2'], 'write 2']);
});

test('next walks through the last two rounds, then ends', () => {
  const s = inRound(3);
  s.players[0].score = 1; // a single leader, so no tie-breaker
  assert.deepEqual(walk(s), [['3.0', '3.1', 'intro 4', '4.0', '4.1'], 'final 4']);
});

test('a new question forgets the previous one', () => {
  let s = game();
  s = play(s, { type: 'hint' }, buzz(s, 'Аня'), judge('wrong', s, 'Аня'), reveal, next);
  assert.deepEqual(s.q, {
    openedAt: ctx.now, buzzedBy: null, out: [], hintShown: false, solvedBy: null,
    eligible: s.players.map((p) => p.id),
  });
});

test('names', () => {
  const s = lobby('  Аня  ');
  assert.equal(s.players[0].name, 'Аня');
  for (const name of ['', '   ', 'А'.repeat(13), 'аня', undefined]) {
    refuses(s, { type: 'join', name, token: 't' });
  }
  assert.equal(lobby('А'.repeat(12)).players.length, 1);
  refuses(lobby(...Array.from({ length: 12 }, (_, i) => `Игрок ${i}`)), join('Юля'));
  refuses(s, { type: 'join', name: 'Миша', token: s.players[0].token });
  refuses(s, { type: 'join', name: 'Миша' });
  refuses(game(), join('Оля'));
});

test('refusals to players are in Russian', () => {
  assert.throws(() => play(lobby('Аня'), join('Аня')), /[а-я]/i);
});

test('start needs at least one player', () => {
  refuses(lobby(), start);
  for (const names of [['Аня'], ['Аня', 'Миша'], ['Аня', 'Миша', 'Оля'], ['Аня', 'Миша', 'Оля', 'Петя']]) {
    const s = play(lobby(...names), start);
    assert.deepEqual([s.phase, s.round], ['intro', 0]);
    refuses(s, start);
    assert.equal(play(s, next).phase, 'question');
  }
});

test('adjust by one point, never below zero', () => {
  let s = game();
  const adjust = (delta) => ({ type: 'adjust', playerId: id(s, 'Аня'), delta });
  s = play(s, adjust(1), adjust(1), adjust(-1));
  assert.equal(player(s, 'Аня').score, 1);
  s = play(s, adjust(-1), adjust(-1));
  assert.equal(player(s, 'Аня').score, 0);
  for (const delta of [0, 2, -2, 0.5, '1']) refuses(s, adjust(delta));
  refuses(s, { type: 'adjust', playerId: 'nobody', delta: 1 });
});

test('seats: a freed seat can be claimed with its score', () => {
  let s = game();
  const playerId = id(s, 'Аня');
  refuses(s, { type: 'claim', playerId, token: 'new' });
  s = play(s, { type: 'adjust', playerId, delta: 1 }, { type: 'freeSeat', playerId });
  assert.equal(player(s, 'Аня').token, null);
  refuses(s, { type: 'claim', playerId, token: player(s, 'Миша').token });
  refuses(s, { type: 'claim', playerId });
  s = play(s, { type: 'claim', playerId, token: 'new' });
  assert.deepEqual(player(s, 'Аня'), { id: playerId, name: 'Аня', score: 1, token: 'new' });
  refuses(s, { type: 'claim', playerId, token: 'other' });
});

test('freeSeat in the lobby removes the player', () => {
  const s = lobby('Аня', 'Миша');
  const after = play(s, { type: 'freeSeat', playerId: id(s, 'Аня') });
  assert.deepEqual(after.players.map((p) => p.name), ['Миша']);
});

test('new game keeps players and tokens, zeroes scores, and stales old taps', () => {
  let s = game();
  s = play(s, buzz(s, 'Аня'), judge('correct', s, 'Аня'), next);
  const fresh = play(s, { type: 'newGame' });
  assert.equal(fresh.phase, 'lobby');
  assert.equal(fresh.round, 0);
  assert.equal(fresh.item, 0);
  assert.ok(fresh.step > s.step);
  assert.deepEqual(fresh.players, s.players.map((p) => ({ ...p, score: 0 })));
});

test('Round 2 pictures get ids that reveal nothing', () => {
  const { pics } = createGame(ctx);
  assert.deepEqual(Object.values(pics), ctx.tasks.humans.map((h) => h.file));
  for (const picId of Object.keys(pics)) assert.match(picId, /^[0-9a-z]+$/);
});

test('dispatch never changes its input; unknown actions are refused', () => {
  const s = game();
  const before = structuredClone(s);
  dispatch(s, { type: 'reveal', step: s.step }, ctx);
  assert.deepEqual(s, before);
  refuses(s, { type: 'cheat' });
});

test('one player can play to the final, with nothing to show or close in Round 3', () => {
  let s = play(lobby('Аня'), start);
  const phases = new Set();
  for (let i = 0; s.phase !== 'final' && i < 200; i += 1) {
    phases.add(s.phase);
    const step = {
      question: [reveal],
      write: [{ type: 'describe', playerId: id(s, 'Аня'), text: 'описание', final: true }],
      draw: [{ type: 'pictureReady', playerId: id(s, 'Аня'), picture: 'p.jpg' }, next],
    }[s.phase] ?? [next];
    s = play(s, ...step);
    if (s.phase === 'rated') assert.equal(s.q.solvedBy, null);
  }
  assert.equal(s.phase, 'final');
  assert.ok(phases.has('rated') && phases.has('break') && !phases.has('guess') && !phases.has('rate'));
  assert.equal(player(s, 'Аня').score, 9); // three pictures, 3 points each
});
