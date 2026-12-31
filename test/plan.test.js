import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, dispatch, GameError, plannedRounds, ROUNDS } from '../src/game.js';
import { viewFor } from '../src/view.js';
import { ctx } from './helpers.js';

const heat = [{ question: 'в', answers: [{ text: 'о', points: 50 }] }];
const c = { ...ctx, songs: ['Песня.mp3'], tasks: { ...ctx.tasks, feud: [heat, heat] } };
const run = (state, ...actions) => actions.reduce((s, a) => dispatch(s, { step: s.step, ...a }, c), state);
const toggle = (kind) => ({ type: 'toggleRound', kind });
const move = (kind, delta) => ({ type: 'moveRound', kind, delta });
const lobby = () => run(createGame(c), ...['Аня', 'Миша'].map((name) => ({ type: 'join', name, token: name })));
const only = (...kinds) => run(lobby(), ...ROUNDS.filter((kind) => !kinds.includes(kind)).map(toggle));

test('the host changes the order and turns rounds off and on', () => {
  const s = run(lobby(), move('songs', -1), move('songs', -1), toggle('emoji'), toggle('truth'), toggle('truth'));
  const expected = ['humans', 'songs', 'describe', 'descriptions', 'feud', 'truth'];
  assert.deepEqual(plannedRounds(s, c), expected);
  const started = run(s, { type: 'start' });
  assert.deepEqual(started.rounds, expected);
  assert.throws(() => run(started, toggle('emoji')), GameError);
  assert.throws(() => run(started, move('humans', 1)), GameError);
  assert.deepEqual(plannedRounds(run(started, { type: 'newGame' }), c), expected);
});

test('impossible changes are refused', () => {
  for (const action of [move('emoji', -1), move('truth', 1), move('songs', 2), move('songs'), move('x', 1), toggle('x'), toggle()]) {
    assert.throws(() => run(lobby(), action), GameError);
  }
  assert.throws(() => run(only('songs'), toggle('songs')), /at least one round/);
  // The song folder was emptied after the choice.
  assert.throws(() => dispatch(only('songs'), { type: 'start' }, { ...c, songs: [] }), /at least one round/);
});

test('a save from before rounds could be arranged plays them all', () => {
  const s = lobby();
  delete s.plan;
  assert.deepEqual(run(s, { type: 'start' }).rounds, ROUNDS);
});

test('a save from before the break could be moved keeps it after the pictures', () => {
  const s = lobby();
  s.plan = ['truth', 'describe', 'emoji'].map((kind) => ({ kind, on: true }));
  const started = run(s, { type: 'start' });
  assert.equal(started.breakAt, 2);
  delete started.breakAt;
  assert.deepEqual(finish(started), ['describe']);
});

test('the TV needs no sound when the song round is off', () => {
  assert.equal(viewFor(lobby(), { role: 'screen' }, c).songs, 1);
  assert.equal(viewFor(run(lobby(), toggle('songs')), { role: 'screen' }, c).songs, 0);
});

// Plays to the end without points; at every Next the label must name what really follows.
function finish(s) {
  const breaks = [];
  while (s.phase !== 'final') {
    const { phase } = s;
    if (phase === 'write' || phase === 'fill') s = run(s, { type: 'timeUp' });
    else if (phase === 'question' || phase === 'tie') s = run(s, { type: 'reveal' });
    else {
      const { next } = viewFor(s, { role: 'host' }, c);
      const { round } = s;
      if (phase === 'break') breaks.push(s.rounds[round]);
      s = run(s, { type: 'next' });
      if (s.phase === 'intro') assert.match(next, new RegExp(`^Round ${s.round + 1}: (?!undefined)`));
      if (s.phase === 'break') assert.equal(next, 'Break');
      if (s.phase === 'tie') assert.equal(next, 'Tie-breaker');
    }
  }
  return breaks;
}

test('any round can be last or alone; the break usually follows the pictures, unless they end the game', () => {
  for (const kind of ROUNDS) assert.deepEqual(finish(run(only(kind), { type: 'start' })), [], kind);
  assert.deepEqual(finish(run(only('describe', 'truth'), { type: 'start' })), ['describe']);
  assert.deepEqual(finish(run(only('songs', 'describe'), move('describe', 1), move('describe', 1), { type: 'start' })), []);
  assert.deepEqual(finish(run(lobby(), { type: 'start' })), ['describe']);
});

test('the host can put the break between any two rounds, or turn it off', () => {
  const start = { type: 'start' };
  const times = (n, delta) => Array.from({ length: n }, () => move('break', delta));
  ROUNDS.slice(0, -1).forEach((kind, i) => {
    const s = run(lobby(), ...times(Math.abs(i - 2), Math.sign(i - 2)), start);
    assert.deepEqual([s.rounds, finish(s)], [ROUNDS, [kind]]);
  });
  assert.deepEqual(finish(run(lobby(), toggle('break'), start)), []);
  assert.deepEqual(finish(run(lobby(), ...times(3, -1), start)), [], 'before the first round');
  assert.deepEqual(finish(run(lobby(), ...times(4, 1), start)), [], 'after the last round');
  // Rounds that are off do not count: the break moves on to the nearest one that is played.
  assert.deepEqual(finish(run(only('emoji', 'truth'), start)), ['emoji']);
  assert.throws(() => run(only('truth'), toggle('truth')), /at least one round/);
});
