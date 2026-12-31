import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, dispatch, GameError } from '../src/game.js';
import { groupAnswers, heatPlaces, heatTotals, matchAnswer } from '../src/feud.js';
import { viewFor } from '../src/view.js';
import { ctx } from './helpers.js';

const answers = [
  { text: 'Ёлка', points: 40, also: ['ель', 'новогодняя ёлка'] },
  { text: 'Мандарины', points: 30 },
  { text: 'Шампанское', points: 15 },
];
const found = (text) => { const { answer, match } = matchAnswer(text, answers); return [answer, match]; };

test('exact matches ignore case, ё, punctuation and spaces', () => {
  for (const text of ['елка', ' ЁЛКА! ', 'Ель', 'новогодняя   елка', 'Ёлка'.normalize('NFD')]) assert.deepEqual(found(text), [0, 'exact'], text);
});

test('typos: none under 5 letters, one from 5, two from 10', () => {
  assert.deepEqual(found('елки'), [null, 'none']);
  assert.deepEqual(found('мондарины'), [1, 'typo']);
  assert.deepEqual(found('мондорины'), [null, 'none']);
  assert.deepEqual(found('шампонскае'), [2, 'typo']);
});

test('a typo that fits two answers, or a number, goes to the host', () => {
  assert.deepEqual(matchAnswer('балет', [{ text: 'билет', points: 9 }, { text: 'валет', points: 5 }]), { answer: null, match: 'none' });
  assert.equal(matchAnswer('10001', [{ text: '10000', points: 9 }]).match, 'none');
  assert.deepEqual(matchAnswer('билет', [{ text: 'валет', points: 9 }, { text: 'билет', points: 5 }]), { answer: 1, match: 'exact' });
});

test('a typo never swaps a whole short word', () => {
  const list = [{ text: 'Не пить', points: 6, also: ['меньше пить', 'бросить пить'] }, { text: 'Мне нравится', points: 5 }];
  for (const text of ['меньше есть', 'меньше спать', 'бросить есть', 'не нравится']) assert.equal(matchAnswer(text, list).match, 'none', text);
  assert.deepEqual(matchAnswer('меньши пить', list), { answer: 0, match: 'typo' });
  assert.deepEqual(matchAnswer('мне нравитса', list), { answer: 1, match: 'typo' });
});

test('places: ties share, the next place follows without a gap, zero earns nothing', () => {
  const earned = (...totals) => heatPlaces(totals.map((total, i) => ({ playerId: `${i}`, total }))).map((r) => [r.place, r.points]);
  assert.deepEqual(earned(90, 90, 50, 20), [[1, 3], [1, 3], [2, 2], [3, 1]]);
  assert.deepEqual(earned(90, 50, 50, 50, 20, 10), [[1, 3], [2, 2], [2, 2], [2, 2], [3, 1], [4, 0]]);
  assert.deepEqual(earned(10, 90, 0), [[1, 3], [2, 2], [3, 0]]);
  assert.deepEqual(earned(0, 0), [[1, 0], [1, 0]]);
});

test('answers are grouped by question; blanks are left out and an emoji is not', () => {
  const questions = [{ answers }, { answers }];
  const groups = groupAnswers([{ texts: ['Санки', 'ёлка'] }, { texts: [' санки! ', 'санки'] }, { texts: ['🎄', '  '] }, { texts: ['', 'елка'] }], questions);
  assert.deepEqual(groups, [
    { question: 0, key: 'санки', text: 'Санки', match: 'none', answer: null, sorted: false },
    { question: 0, key: '🎄', text: '🎄', match: 'none', answer: null, sorted: false },
    { question: 1, key: 'елка', text: 'ёлка', match: 'exact', answer: 0, sorted: true },
    { question: 1, key: 'санки', text: 'санки', match: 'none', answer: null, sorted: false },
  ]);
});

test('totals follow the groups, with what the host decided', () => {
  const questions = [{ answers }, { answers }];
  const entries = [{ playerId: 'a', texts: ['санки', 'ёлка'] }, { playerId: 'b', texts: ['', '🎄'] }];
  const groups = groupAnswers(entries, questions);
  assert.deepEqual(heatTotals(entries, groups, questions), [{ playerId: 'a', total: 40 }, { playerId: 'b', total: 0 }]);
  groups[0].answer = 1;
  assert.deepEqual(heatTotals(entries, groups, questions).map((t) => t.total), [70, 0]);
});

// --- The round ---

const POINTS = [40, 30, 20, 7, 3];
const heats = Array.from({ length: 3 }, (_, h) => Array.from({ length: 5 }, (_, q) => ({
  question: `Вопрос-${h}-${q}`,
  answers: POINTS.map((points, a) => ({ text: `ФормаОтвет-${h}-${q}-${a}`, points, also: [`Иначе-${h}-${q}-${a}`] })),
})));
const c = { ...ctx, tasks: { ...ctx.tasks, feud: heats } };
const run = (state, ...actions) => actions.reduce((s, a) => dispatch(s, { step: s.step, ...a }, c), state);
const refuses = (s, action) => assert.throws(() => run(s, action), GameError);
const next = { type: 'next' };
const view = (s, role, playerId, at = c) => viewFor(s, { role, playerId }, at);
const begin = (...names) => run(createGame(c), ...names.map((name) => ({ type: 'join', name, token: `t-${name}` })), { type: 'start' });
const inFeud = (...names) => {
  const s = begin(...names);
  return run({ ...s, round: s.rounds.indexOf('feud') }, next);
};
const blank = ['', '', '', '', ''];
const listed = (s, a) => c.tasks.feud[s.item].map((q) => q.answers[a].text);
const fill = (s, i, texts, final = true) => ({ type: 'fill', playerId: s.players[i].id, texts, final });

test('the round comes before the last one, and is left out without questions', () => {
  assert.deepEqual(begin('Аня').rounds, ['emoji', 'humans', 'describe', 'descriptions', 'feud', 'truth']);
});

test('drafts are kept, cut to 40 characters, and closed by Готово', () => {
  let s = inFeud('Аня', 'Миша');
  assert.deepEqual([s.phase, s.feud.deadline], ['fill', c.now + 30000]);
  s = run(s, fill(s, 0, ['я'.repeat(50), 'б', '', '', ''], false));
  assert.equal(s.feud.entries[0].texts[0], 'я'.repeat(40));
  for (const texts of [undefined, 'х', ['а'], [...blank, ''], ['', '', '', '', 5]]) refuses(s, fill(s, 0, texts));
  s = run(s, fill(s, 0, blank));
  refuses(s, fill(s, 0, blank));
  assert.equal(s.phase, 'fill');
  refuses(s, next);
  assert.equal(run(s, fill(s, 1, blank)).phase, 'check');
});

test('when time runs out, whatever was typed counts', () => {
  let s = inFeud('Аня', 'Миша');
  s = run(s, fill(s, 0, listed(s, 0), false), { type: 'timeUp' });
  assert.equal(s.phase, 'check');
  assert.equal(heatTotals(s.feud.entries, s.feud.groups, heats[0])[0].total, 200);
});

const checking = () => {
  const s = inFeud('Аня', 'Миша');
  return run(s, fill(s, 0, ['загадка', ...listed(s, 1).slice(1)]), fill(s, 1, ['Загадка!', '', '', '', '']));
};
const sort = (group, value) => ({ type: 'sortAnswer', group, value });

test('the host sorts a leftover, and may change it', () => {
  let s = checking();
  assert.equal(view(s, 'host').next, 'Show answers (1 unsorted)');
  s = run(s, sort(0, 2));
  assert.deepEqual([s.feud.groups[0].answer, s.feud.groups[0].sorted], [2, true]);
  assert.equal(view(s, 'host').next, 'Show answers');
  s = run(s, sort(0, -1));
  assert.deepEqual([s.feud.groups[0].answer, s.feud.groups[0].sorted], [null, true]);
  for (const [group, value] of [[99, 0], [-1, 0], [undefined, 0], [0, 5], [0, -2], [0, 0.5], [0, undefined]]) refuses(s, sort(group, value));
  refuses(s, { ...sort(0, 1), step: s.step - 1 });
  refuses(run(s, next), sort(0, 1));
});

test('points come with the places: 3, 3 and 2', () => {
  let s = inFeud('Аня', 'Миша', 'Оля');
  s = run(s, fill(s, 0, listed(s, 0)), fill(s, 1, listed(s, 0)), fill(s, 2, listed(s, 1)));
  for (let i = 0; i < 5; i += 1) {
    s = run(s, next);
    assert.deepEqual([s.phase, s.feud.board, s.players.map((p) => p.score)], ['board', i, [0, 0, 0]]);
  }
  s = run(s, next);
  assert.deepEqual([s.phase, s.players.map((p) => p.score)], ['places', [3, 3, 2]]);
});

test('three heats, then the next round; Next is offered exactly when it works', () => {
  let s = inFeud('Аня');
  const seen = [];
  while (s.phase !== 'intro') {
    seen.push(s.phase);
    let allowed = true;
    try { run(s, next); } catch { allowed = false; }
    assert.equal(view(s, 'host').next !== null, allowed, s.phase);
    s = run(s, s.phase === 'fill' ? fill(s, 0, s.item ? blank : listed(s, 4)) : next);
  }
  const heat = ['fill', 'check', 'board', 'board', 'board', 'board', 'board', 'places'];
  assert.deepEqual(seen, [...heat, ...heat, ...heat]);
  assert.equal(s.rounds[s.round], 'truth');
  assert.equal(s.players[0].score, 3); // alone: first place for a total above 0, nothing for empty forms
  assert.equal(run(s, { type: 'newGame' }).feud, null);
});

test('labels of the Next button', () => {
  let s = { ...begin('Аня') };
  s = { ...s, round: s.rounds.indexOf('feud') };
  const labels = [view(s, 'host').next];
  s = run(s, next);
  s = run(s, fill(s, 0, blank));
  for (let i = 0; i < 7; i += 1) { labels.push(view(s, 'host').next); s = run(s, next); }
  assert.deepEqual(labels, [
    'Start heat 1: 30 seconds', 'Show answers', 'Question 2 of 5', 'Question 3 of 5', 'Question 4 of 5', 'Question 5 of 5',
    'Places', 'Start heat 2: 30 seconds',
  ]);
});

test('what each page gets', () => {
  let s = inFeud('Аня', 'Миша');
  const [a, b] = s.players.map((p) => p.id);
  s = run(s, fill(s, 0, ['моё', '', '', '', ''], false), fill(s, 1, listed(s, 0)));
  const later = { ...c, now: c.now + 20000 };
  const mine = view(s, 'phone', a, later);
  assert.deepEqual([mine.msLeft, mine.itemCount, mine.finished], [10000, 3, [b]]);
  assert.deepEqual([mine.me.questions, mine.me.texts, mine.me.submitted], [heats[0].map((q) => q.question), ['моё', '', '', '', ''], false]);
  assert.equal(view(s, 'phone', b).me.submitted, true);
  s = run(s, { type: 'timeUp' });
  assert.equal(view(s, 'phone', a).me.questions, null);
  assert.deepEqual(view(s, 'host').form, [{
    question: 'Вопрос-0-0', answers: heats[0][0].answers.map((x) => x.text),
    groups: [{ index: 0, text: 'моё', by: [a], match: 'none', answer: null, sorted: false }],
  }]);
  s = run(s, next);
  const { board } = view(s, 'screen');
  assert.deepEqual([board.number, board.count, board.question], [1, 5, 'Вопрос-0-0']);
  assert.deepEqual(board.answers[0], { text: 'ФормаОтвет-0-0-0', points: 40, by: [b] });
  s = run(s, next, next, next, next, next);
  assert.deepEqual(view(s, 'phone', a).places, [{ playerId: b, total: 200, place: 1, points: 3 }, { playerId: a, total: 0, place: 2, points: 0 }]);
});

test('listed answers and typed texts stay private until their board', () => {
  let s = inFeud('Аня', 'Миша');
  const states = [s];
  const act = (...actions) => { for (const a of actions) { s = run(s, a); states.push(s); } };
  act(fill(s, 0, ['тайна-0', '', '', '', ''], false), fill(s, 0, ['тайна-0', '', '', '', '']), fill(s, 1, ['тайна-1', '', '', '', '']));
  act(...Array(7).fill(next));
  for (const state of states) {
    const [a, b] = state.players.map((p) => p.id);
    for (const [who, v] of [[null, view(state, 'screen')], [a, view(state, 'phone', a)], [b, view(state, 'phone', b)], [null, view(state, 'phone')]]) {
      const json = JSON.stringify(v);
      assert.ok(!json.includes('Иначе-') && !json.includes('"also"'), state.phase);
      assert.equal(v.form, undefined);
      const shown = [...json.matchAll(/ФормаОтвет-(\d)-(\d)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      if (state.phase !== 'board') assert.deepEqual(shown, []);
      for (const [h, q] of shown) assert.deepEqual([h, q], [state.item, state.feud.board]);
      if (who !== a || state.phase !== 'fill') assert.ok(!json.includes('тайна-0'), state.phase);
      if (who !== b || state.phase !== 'fill') assert.ok(!json.includes('тайна-1'), state.phase);
    }
  }
});
