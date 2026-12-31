import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, dispatch, GameError } from '../src/game.js';
import { songOf, usableSongs } from '../src/songs.js';
import { viewFor } from '../src/view.js';
import { ctx } from './helpers.js';

test('a file name gives the title and the start second', () => {
  assert.deepEqual(songOf('ABBA - Happy New Year.mp3'), { title: 'ABBA - Happy New Year', from: 0 });
  assert.deepEqual(songOf('ABBA - Happy New Year @12.MP3'), { title: 'ABBA - Happy New Year', from: 12 });
  assert.deepEqual(songOf('P!nk @ Live - So What @7.mp3'), { title: 'P!nk @ Live - So What', from: 7 });
  // A Mac stores й and ё as two characters.
  assert.equal(songOf('Чайф - Ой-йо.mp3'.normalize('NFD')).title, 'Чайф - Ой-йо'.normalize('NFC'));
});

test('other files are named, hidden files are not', () => {
  assert.deepEqual(usableSongs(['b.wav', 'a.mp3', 'c.m4a', 'cover.jpg', '.DS_Store', ' @5.mp3']), {
    songs: ['a.mp3', 'b.wav', 'c.m4a'], ignored: [' @5.mp3', 'cover.jpg'],
  });
});

const withSongs = { ...ctx, songs: ['ПесняОдин.mp3', 'ПесняДва @12.mp3'] };
const run = (state, ...actions) => actions.reduce((s, a) => dispatch(s, { step: s.step, ...a }, withSongs), state);
const started = (c) => ['Аня', 'Миша'].reduce(
  (s, name) => dispatch(s, { type: 'join', name, token: `t-${name}` }, c), createGame(c),
);
const begin = (c) => dispatch(started(c), { type: 'start' }, c);
const next = { type: 'next' };
const clip = (value) => ({ type: 'play', value });
// The first song: straight to the round, as if the first three had been played.
const inSongs = () => run({ ...begin(withSongs), round: 3 }, next);
const refuses = (s, action) => assert.throws(() => run(s, action), GameError);
const view = (s, role, playerId) => viewFor(s, { role, playerId }, withSongs);

test('the song round comes fourth, and is left out with an empty folder', () => {
  assert.deepEqual(begin(withSongs).rounds, ['emoji', 'humans', 'describe', 'songs', 'descriptions', 'truth']);
  assert.ok(!begin(ctx).rounds.includes('songs'));
});

test('nobody can buzz before the first clip', () => {
  const s = inSongs();
  const [a] = s.players;
  refuses(s, { type: 'buzz', playerId: a.id });
  assert.equal(view(s, 'phone', a.id).me.canBuzz, false);
  const playing = run(s, clip(0));
  assert.equal(view(playing, 'phone', a.id).me.canBuzz, true);
  assert.equal(run(playing, { type: 'buzz', playerId: a.id }).q.buzzedBy, a.id);
});

test('a clip grows one step at a time and can be repeated', () => {
  let s = inSongs();
  refuses(s, clip(1));
  for (const level of [0, 0, 1, 2, 3, 4, 5, 5]) {
    const { plays } = s.songs;
    s = run(s, clip(level));
    assert.deepEqual([s.songs.level, s.songs.plays], [level, plays + 1]);
  }
  for (const value of [6, -1, 0.5, undefined]) refuses(s, clip(value));
  refuses(run(inSongs(), clip(0)), clip(2));
});

test('no clip while someone answers, outside the round, or from an old tap', () => {
  const s = run(inSongs(), clip(0));
  refuses(run(s, { type: 'buzz', playerId: s.players[0].id }), clip(0));
  refuses(s, { ...clip(0), step: s.step - 1 });
  refuses(run(s, { type: 'reveal' }), clip(0));
  refuses(run(begin(withSongs), next), clip(0));
});

test('a right answer gives one point at any length; a wrong one keeps the player out in silence', () => {
  for (const top of [0, 5]) {
    let s = inSongs();
    const [a, b] = s.players.map((p) => p.id);
    for (let i = 0; i <= top; i += 1) s = run(s, clip(i));
    const { plays } = s.songs;
    s = run(s, { type: 'buzz', playerId: a }, { type: 'wrong', playerId: a });
    assert.equal(s.songs.plays, plays);
    refuses(s, { type: 'buzz', playerId: a });
    s = run(s, { type: 'buzz', playerId: b }, { type: 'correct', playerId: b });
    assert.deepEqual(s.players.map((p) => p.score), [0, 1]);
  }
});

test('every song is played once, then the next round begins', () => {
  let s = run(inSongs(), clip(0), { type: 'reveal' });
  const first = view(s, 'host').answer;
  s = run(s, next);
  assert.deepEqual([s.songs.level, s.songs.plays, s.item], [null, 0, 1]);
  const second = view(s, 'host').answer;
  assert.deepEqual([first, second].sort(), ['ПесняДва', 'ПесняОдин']);
  s = run(s, { type: 'reveal' }, next);
  assert.deepEqual([s.phase, s.rounds[s.round]], ['intro', 'descriptions']);
  assert.equal(run(s, { type: 'newGame' }).songs, null);
});

test('two Russian songs, then one in another language, and none is lost', () => {
  const pattern = (songs) => {
    const { order, files } = begin({ ...ctx, songs }).songs;
    assert.deepEqual(order.map((id) => files[id]).sort(), [...songs].sort());
    return order.map((id) => (/[а-я]/i.test(files[id]) ? 'R' : 'E')).join('');
  };
  const russian = Array.from({ length: 9 }, (_, i) => `Песня ${i}.mp3`);
  const english = Array.from({ length: 4 }, (_, i) => `Song ${i}.mp3`);
  assert.equal(pattern([...english, ...russian]), 'RRERRERRERRER');
  assert.equal(pattern([...english, ...russian.slice(0, 3)]), 'RREREEE');
  assert.equal(pattern(russian.slice(0, 3)), 'RRR');
});

test('the title stays with the host until the answer', () => {
  let s = inSongs();
  const states = [s];
  const act = (...actions) => { for (const a of actions) { s = run(s, a); states.push(s); } };
  act(clip(0), clip(1), { type: 'reveal' }, next, clip(0), { type: 'reveal' });
  const titles = ['ПесняОдин', 'ПесняДва'];
  for (const state of states) {
    const { answer } = view(state, 'host');
    assert.ok(titles.includes(answer));
    assert.equal(view(state, 'phone', state.players[0].id).song, null);
    for (const v of [view(state, 'screen'), view(state, 'phone', state.players[0].id), view(state, 'phone')]) {
      const seen = titles.filter((title) => JSON.stringify(v).includes(title));
      assert.deepEqual(seen, state.phase === 'answer' ? [answer] : []);
    }
  }
});

test('the TV gets what it needs to play', () => {
  let s = inSongs();
  const [now, later] = s.songs.order;
  const from = (id) => songOf(s.songs.files[id]).from;
  assert.match(now, /^[0-9a-z]+$/);
  assert.deepEqual(view(s, 'screen').song, { id: now, next: later, from: from(now), ms: null, plays: 0 });
  assert.deepEqual(view(s, 'screen').task, { clip: null });
  s = run(s, clip(0), clip(1));
  assert.deepEqual(view(s, 'screen').song, { id: now, next: later, from: from(now), ms: 1000, plays: 2 });
  assert.deepEqual([view(s, 'host').task, view(s, 'host').clipLevel, view(s, 'host').itemCount], [{ clip: 1000 }, 1, 2]);
  s = run(s, { type: 'reveal' });
  assert.equal(view(s, 'screen').song.ms, 30000);
  s = run(s, next);
  assert.deepEqual([view(s, 'screen').song.id, view(s, 'screen').song.next], [later, null]);
});

test('the number of songs is known until the round is over', () => {
  assert.equal(view(started(withSongs), 'screen').songs, 2);
  assert.equal(view(inSongs(), 'screen').songs, 2);
  assert.equal(view({ ...inSongs(), round: 4 }, 'screen').songs, 0);
  assert.equal(viewFor(begin(ctx), { role: 'screen' }, ctx).songs, 0);
  const setup = viewFor(started(withSongs), { role: 'host' }, { ...withSongs, ignoredSongs: ['x.jpg'] }).setup;
  assert.deepEqual(setup.ignoredSongs, ['x.jpg']);
});

const at = (s, now, role = 'host') => viewFor(s, { role }, { ...withSongs, now: ctx.now + now });
const later = (s, now, action) => dispatch(s, { step: s.step, ...action }, { ...withSongs, now: ctx.now + now });

test('the host plays from any place and pauses there', () => {
  let s = inSongs();
  const [a] = s.players;
  s = run(s, { type: 'seek', value: 61.5 });
  assert.equal(view(s, 'phone', a.id).me.canBuzz, true);
  assert.deepEqual(view(s, 'screen').task, { clip: 0 });
  const { from, ms, plays } = view(s, 'screen').song;
  assert.deepEqual([from, plays], [61.5, 1]);
  assert.ok(ms > 600000); // to the end of any song
  assert.equal(at(s, 3000).song.at, 64.5);
  s = later(s, 4000, { type: 'pause' });
  assert.equal(view(s, 'screen').song.ms, null);
  assert.deepEqual([at(s, 9000).song.at, at(s, 9000).song.leftMs], [65.5, 0]);
  // The clips still start from the usual place, and at the length they had reached.
  s = run(s, clip(0));
  assert.equal(view(s, 'screen').song.from, songOf(s.songs.files[s.songs.order[0]]).from);
  assert.equal(view(s, 'screen').song.ms, 500);
});

test('the host can also move the song once the answer is shown', () => {
  let s = run(inSongs(), clip(0), { type: 'reveal' });
  assert.equal(at(s, 1000).song.leftMs, 29000);
  s = run(s, { type: 'seek', value: 90 });
  assert.equal(view(s, 'screen').song.from, 90);
  s = run(s, { type: 'pause' });
  assert.equal(view(s, 'screen').song.ms, null);
  s = run(s, next);
  assert.deepEqual([view(s, 'screen').song.ms, view(s, 'screen').song.plays, at(s, 5000).song.leftMs], [null, 0, 0]);
});

test('a buzz stops the song where it is, also after an undo', () => {
  let s = run(inSongs(), { type: 'seek', value: 10 });
  const playerId = s.players[0].id;
  s = later(s, 2000, { type: 'buzz', playerId });
  assert.deepEqual([at(s, 8000).song.at, view(s, 'screen').song.ms], [12, null]);
  refuses(s, { type: 'seek', value: 5 });
  assert.equal(view(run(s, { type: 'wrong', playerId }), 'screen').song.ms, null);
  s = run(s, { type: 'correct', playerId });
  assert.equal(view(s, 'screen').song.ms, 30000);
  assert.equal(view(run(s, { type: 'undo' }), 'screen').song.ms, null);
});

test('no moving to a place that is not a number, or in another round', () => {
  for (const value of [-1, NaN, '5', undefined, null]) refuses(inSongs(), { type: 'seek', value });
  for (const type of ['seek', 'pause']) refuses(run(begin(withSongs), next), { type, value: 1 });
});

test('a game saved in the song round before the player existed still opens', () => {
  const s = run(inSongs(), clip(0), clip(1));
  for (const key of ['from', 'startedAt', 'stoppedAt']) delete s.songs[key];
  assert.equal(view(s, 'screen').song.ms, 1000);
  assert.deepEqual(view(s, 'host').task, { clip: 1000 });
  assert.equal(view(s, 'host').song.leftMs, 0);
  run(s, { type: 'pause' });
});
