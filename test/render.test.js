import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, points, screenHtml, seconds } from '../public/render.js';

const NAME = '<b>&"';
const players = [{ id: 'a', name: NAME, score: 7 }, { id: 'b', name: 'Миша', score: 7 }];
const base = {
  role: 'screen', step: 1, round: 0, item: 0, itemCount: 8, cycle: null, msLeft: null, players,
  buzzedBy: null, out: [], winners: null, solvedBy: null, finished: null, reveal: null,
  drawing: null, task: null, answer: null, hint: null,
};
const reveal = { name: 'Карлсон', text: '<img src=x>', authorId: 'a', points: 4 };
const SAMPLES = {
  lobby: {},
  question: { task: { emojis: '🏠' } },
  answer: { task: { emojis: '🏠' }, answer: 'Один дома' },
  write: { round: 2, cycle: 0, msLeft: 17500, finished: ['a'] },
  draw: { round: 2, cycle: 0, drawing: true },
  guess: { round: 2, task: { picture: 'p1' }, buzzedBy: 'a' },
  rate: { round: 2, task: { picture: 'p1' }, answer: 'Карлсон', finished: ['a'], reveal },
  rated: { round: 2, task: { picture: 'p1' }, answer: 'Карлсон', solvedBy: 'a', reveal },
  break: { round: 2 },
  tie: { round: 4, task: { emojis: '🦊' }, buzzedBy: 'a' },
  tieAnswer: { round: 4, task: { emojis: '🦊' }, answer: 'Зверополис', solvedBy: 'a' },
  final: { winners: ['a'] },
};
const html = (phase, extra = {}) => screenHtml({ ...base, phase, ...SAMPLES[phase], ...extra });

test('points and seconds are declined', () => {
  assert.deepEqual([1, 2, 5, 11, 21].map(points), ['1 очко', '2 очка', '5 очков', '11 очков', '21 очко']);
  assert.deepEqual([1, 3, 18].map(seconds), ['секунда осталась', 'секунды осталось', 'секунд осталось']);
});

test('esc covers markup and quotes', () => {
  assert.equal(esc('<a href="x">\'&'), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
});

test('every phase renders and escapes what players typed', () => {
  for (const phase of Object.keys(SAMPLES)) {
    const out = html(phase);
    assert.ok(out.length > 0, phase);
    assert.ok(!out.includes('<b>&"'), `raw name in ${phase}`);
    assert.ok(!out.includes('<img src=x>'), `raw description in ${phase}`);
    assert.ok(out.includes('&lt;b&gt;&amp;&quot;'), `name missing in ${phase}`);
  }
  assert.ok(html('rate').includes('&lt;img src=x&gt;'));
});

test('lobby counts the players', () => {
  assert.ok(html('lobby').includes('Ждём игроков: 2 из 4'));
  const four = [1, 2, 3, 4].map((n) => ({ id: `${n}`, name: `И${n}`, score: 0 }));
  assert.ok(html('lobby', { players: four }).includes('Все в сборе!'));
});

test('buzz tag, hint and verdict appear only when they apply', () => {
  assert.ok(!html('question').includes('Отвечает'));
  assert.ok(html('question', { buzzedBy: 'b', hint: 'Подумай' }).includes('Отвечает Миша'));
  assert.ok(html('question', { hint: 'Подумай' }).includes('Подсказка: Подумай'));
  assert.ok(html('answer').includes('Никто не угадал'));
  assert.ok(html('answer', { solvedBy: 'b' }).includes('Верно: Миша, +1'));
  assert.ok(!html('tieAnswer').includes('+1'));
});

test('round 5 marks the invented statement and shows the note', () => {
  const out = html('answer', { round: 4, task: { statements: ['раз', 'два', 'три'] }, answer: { invented: 1, note: 'Заметка' } });
  assert.match(out, /invented[^>]*>[^<]*<b>2<\/b>/);
  assert.ok(out.includes('Заметка'));
});

test('drawing and ready pictures', () => {
  assert.ok(html('draw').includes('ИИ рисует…'));
  assert.ok(html('draw', { drawing: false }).includes('Картинки готовы!'));
});

test('the writing countdown is marked for the browser to run', () => {
  assert.match(html('write'), /data-countdown[^>]*>18</);
});

test('rated shows the points earned', () => {
  assert.ok(html('rated', { players: [{ id: 'a', name: 'Аня', score: 7 }] }).includes('Аня: +4 очка'));
});

test('final names one winner or several', () => {
  assert.ok(html('final').includes('Побеждает '));
  const both = html('final', { winners: ['a', 'b'] });
  assert.ok(both.includes('Побеждают'));
  assert.ok(both.includes(' и Миша!'));
});
