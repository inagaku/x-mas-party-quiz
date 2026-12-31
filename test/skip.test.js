import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hostHtml } from '../public/render.js';
import { createGame, dispatch, GameError, ROUND_PHASES } from '../src/game.js';
import { viewFor } from '../src/view.js';
import { ctx } from './helpers.js';

const feud = [[{ question: 'Что?', answers: [{ text: 'Снег', points: 40 }, { text: 'Лёд', points: 20 }] }]];
const c = { ...ctx, songs: ['Песня.mp3'], tasks: { ...ctx.tasks, feud } };
const run = (s, ...actions) => actions.reduce((state, a) => dispatch(state, { step: state.step, ...a }, c), s);
const next = { type: 'next' };
const skip = { type: 'skipRound' };
const begin = () => run(createGame(c), ...['Аня', 'Миша', 'Оля'].map((name) => ({ type: 'join', name, token: name })), { type: 'start' });
const inRound = (kind) => {
  const s = begin();
  return { ...s, round: s.rounds.indexOf(kind) };
};
const scores = (s) => s.players.map((p) => p.score);

test('a skipped round keeps the scores and leads to the next one, by way of the break', () => {
  let s = run(begin(), next);
  const [a, b] = s.players;
  s = run(s, { type: 'buzz', playerId: a.id }, { type: 'correct', playerId: a.id }, next, { type: 'buzz', playerId: b.id }, skip);
  assert.deepEqual([s.phase, s.round, s.item, s.q.buzzedBy, scores(s)], ['intro', 1, 0, null, [1, 0, 0]]);
  assert.throws(() => dispatch(s, { ...skip, step: s.step - 1 }, c), GameError);
  s = run(s, skip, skip);
  assert.equal(s.phase, 'break');
  assert.throws(() => run(s, skip), GameError);
  assert.equal(run(s, next).round, 3);
});

test('every phase of a round can be left', () => {
  const seen = new Set();
  const leave = (s) => {
    seen.add(s.phase);
    const after = run(s, skip);
    assert.ok(['intro', 'break'].includes(after.phase), `${s.phase} -> ${after.phase}`);
    assert.ok(hostHtml(viewFor(s, { role: 'host' }, c)).includes('data-act="skipRound"'), s.phase);
    for (const role of ['host', 'screen']) viewFor(after, { role }, c);
  };
  const walk = (s, ...actions) => actions.reduce((state, a) => {
    const after = run(state, a);
    leave(after);
    return after;
  }, s);
  leave(begin());
  walk(begin(), next, { type: 'reveal' });
  let s = walk(inRound('describe'), next);
  s = walk(s, { type: 'describe', playerId: s.players[0].id, text: 'кот', final: true }, { type: 'timeUp' });
  s = walk(s, { type: 'pictureReady', playerId: s.players[0].id, picture: 'p' }, next, { type: 'reveal' }, { type: 'closeRating' });
  s = walk(inRound('feud'), next);
  walk(s, { type: 'timeUp' }, next, next);
  assert.deepEqual([...seen].sort(), [...ROUND_PHASES].sort());
});

test('answers and ratings already given still count', () => {
  let s = run(inRound('feud'), next);
  const [a, b] = s.players;
  s = run(s, { type: 'fill', playerId: a.id, texts: ['снег'], final: true }, { type: 'fill', playerId: b.id, texts: ['лед'], final: true });
  assert.deepEqual(scores(run(s, skip)), [0, 0, 0]); // the form was still open
  s = run(s, { type: 'timeUp' });
  assert.deepEqual(scores(run(s, skip)), [3, 2, 0]);
  assert.deepEqual(scores(run(s, next, skip)), [3, 2, 0]);
  assert.deepEqual(scores(run(s, next, next, skip)), [3, 2, 0]); // the places had given them already

  s = run(inRound('describe'), next);
  const [author, rater] = s.players.map((p) => p.id);
  s = run(s, { type: 'describe', playerId: author, text: 'кот', final: true }, { type: 'timeUp' });
  s = run(s, { type: 'pictureReady', playerId: author, picture: 'p' }, next, { type: 'reveal' }, { type: 'rate', playerId: rater, value: 5 }, skip);
  assert.deepEqual(scores(s), [5, 0, 0]);
});

test('leaving the last round ends the game', () => {
  const s = run(inRound('truth'), next);
  assert.equal(run(s, skip).phase, 'tie');
  s.players[0].score = 3;
  assert.equal(run(s, skip).phase, 'final');
  assert.equal(viewFor(s, { role: 'host' }, c).skip, 'the result');
  assert.equal(viewFor(run(s, skip), { role: 'host' }, c).skip, null);
});
