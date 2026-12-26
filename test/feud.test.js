import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupAnswers, heatPlaces, heatTotals, matchAnswer } from '../src/feud.js';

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

test('places: ties share, the next place is skipped, zero earns nothing', () => {
  const result = heatPlaces([['a', 50], ['b', 90], ['c', 90], ['d', 20], ['e', 10], ['f', 5], ['g', 0]].map(([playerId, total]) => ({ playerId, total })));
  assert.deepEqual(result.map((r) => [r.playerId, r.place, r.points]), [
    ['b', 1, 5], ['c', 1, 5], ['a', 3, 3], ['d', 4, 2], ['e', 5, 1], ['f', 6, 0], ['g', 7, 0],
  ]);
  assert.equal(heatPlaces([{ playerId: 'a', total: 0 }])[0].points, 0);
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
