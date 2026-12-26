import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, GameError, winners } from '../src/game.js';
import { ctx, play } from './helpers.js';

const next = { type: 'next' };
const reveal = { type: 'reveal' };

// The last answer of Round 5 with the given scores, in seat order.
function lastAnswer(...scores) {
  const joins = scores.map((_, i) => ({ type: 'join', name: `Игрок ${i}`, token: `t${i}` }));
  const s = play(createGame(ctx), ...joins, { type: 'start' }, next);
  s.players.forEach((p, i) => { p.score = scores[i]; });
  return play({ ...s, round: 4, item: ctx.tasks.truth.length - 1 }, reveal);
}
const ids = (s) => s.players.map((p) => p.id);

test('a single leader goes to the final', () => {
  const s = play(lastAnswer(3, 5, 1), next);
  assert.equal(s.phase, 'final');
  assert.deepEqual(winners(s), [ids(s)[1]]);
});

test('a tie for first: only the tied players buzz', () => {
  const s = play(lastAnswer(5, 2, 5), next);
  const [a, b, c] = ids(s);
  assert.equal(s.phase, 'tie');
  assert.deepEqual(s.q.eligible, [a, c]);
  assert.throws(() => play(s, { type: 'buzz', playerId: b }), GameError);
  assert.throws(() => play(s, { type: 'hint' }), GameError);
  assert.throws(() => play(s, next), GameError);
});

test('a correct tie-break answer picks the winner and changes no score', () => {
  let s = play(lastAnswer(5, 2, 5), next);
  const [, , c] = ids(s);
  s = play(s, { type: 'buzz', playerId: c }, { type: 'correct', playerId: c });
  assert.equal(s.phase, 'tieAnswer');
  assert.equal(s.tieWinner, c);
  assert.deepEqual(s.players.map((p) => p.score), [5, 2, 5]);
  s = play(s, next);
  assert.equal(s.phase, 'final');
  assert.deepEqual(winners(s), [c]);
});

test('nobody gets the tie-break: first place is shared', () => {
  const s = play(lastAnswer(5, 2, 5), next, reveal, next);
  const [a, , c] = ids(s);
  assert.equal(s.phase, 'final');
  assert.deepEqual(winners(s), [a, c]);
});

test('a tie winner overtaken by a later correction no longer wins', () => {
  let s = play(lastAnswer(5, 2, 5), next);
  const [a, , c] = ids(s);
  s = play(s, { type: 'buzz', playerId: c }, { type: 'correct', playerId: c }, next);
  s = play(s, { type: 'adjust', playerId: a, delta: 1 });
  assert.deepEqual(winners(s), [a]);
});
