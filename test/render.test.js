import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barGuard, esc, hostHtml, phoneHtml, points, screenHtml, seconds } from '../public/render.js';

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
  intro: {},
  question: { task: { emojis: '🏠' } },
  answer: { task: { emojis: '🏠' }, answer: 'Один дома' },
  write: { round: 2, cycle: 0, msLeft: 17500, finished: ['a'] },
  draw: { round: 2, cycle: 0, drawing: true },
  guess: { round: 2, task: { picture: 'p1' }, buzzedBy: 'a' },
  rate: { round: 2, task: { picture: 'p1' }, answer: 'Карлсон', finished: ['a'], reveal },
  rated: { round: 2, task: { picture: 'p1' }, answer: 'Карлсон', solvedBy: 'a', reveal },
  break: { round: 2 },
  tie: { round: 4, task: { emojis: '🦊' }, buzzedBy: 'a', eligible: ['a', 'b'] },
  tieAnswer: { round: 4, task: { emojis: '🦊' }, answer: 'Зверополис', solvedBy: 'a', eligible: ['a', 'b'] },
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

test('every round is introduced on the screen, phones and host page', () => {
  ['Эмодзи-шифр', 'Кто это?', 'Опиши персонажа', 'Что за кино?', 'Правда или ИИ?'].forEach((title, round) => {
    const out = html('intro', { round });
    assert.ok(out.includes(title) && out.includes(`Раунд ${round + 1} из 5`), title);
    assert.equal(count(out, /class="card line"/g), 3);
    assert.ok(phone('intro', {}, { round }).includes(title));
    assert.equal(count(host('intro', { round, next: 'First question' }), /<li>/g), 3);
  });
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
  assert.ok(phone('draw', {}, { drawing: true }).includes('ИИ рисует…'));
  assert.ok(phone('draw', {}, { drawing: false }).includes('Картинки готовы!'));
  assert.match(html('guess'), /<img [^>]*decoding="sync"/);
  assert.match(phone('lobby'), /Отключи автоблокировку экрана, чтобы телефон не заснул/);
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

test('a long name with markup stays text after it is split over two lines', () => {
  const long = [{ id: 'a', name: 'Анна<b>Мария', score: 1 }, players[1]];
  for (const out of [html('question', { players: long }), html('final', { players: long })]) {
    assert.ok(!out.includes('<b>М') && !out.includes('<b>Мар'));
    assert.ok(out.includes('&lt;'));
    assert.match(out, /Анна(&lt;|<br>)/);
  }
});

test('the tie screen names the eligible players, not the top scores', () => {
  const three = [{ id: 'a', name: 'Аня', score: 9 }, { id: 'b', name: 'Боря', score: 1 }, { id: 'c', name: 'Вера', score: 1 }];
  assert.ok(html('tie', { players: three, eligible: ['b', 'c'], buzzedBy: null }).includes('Боря и Вера'));
});

// --- Phone ---

const ME = {
  id: 'b', name: 'Миша', score: 5, canBuzz: false, isOut: false, isAuthor: false,
  character: null, text: null, submitted: null, rated: null, place: null,
};
const phone = (phase, me = {}, extra = {}) => phoneHtml({
  ...base, ...SAMPLES[phase], role: 'phone', phase, buzzedBy: null, eligible: null,
  me: me && { ...ME, ...me }, freeSeats: me ? null : [], ...extra,
});
const buzzer = (out) => out.match(/<button[^>]*class="bz[^>]*>/)[0];
const count = (out, pattern) => out.match(pattern)?.length ?? 0;

test('phone without a player: the name form, then free seats once the game runs', () => {
  const form = phone('lobby', null);
  assert.ok(form.includes('Как тебя зовут?') && form.includes('Войти в игру') && form.includes('<label'));
  const seats = phone('question', null, { freeSeats: [{ id: 'a', name: NAME }] });
  assert.ok(seats.includes('Игра уже идёт') && seats.includes('Я — &lt;b&gt;'));
  assert.match(seats, /data-claim="a"/);
  assert.ok(phone('question', null).includes('Свободных мест нет'));
  assert.ok(phone('lobby').includes('Ты в игре!'));
});

test('phone buzzer is enabled only when this player can buzz', () => {
  assert.ok(!buzzer(phone('question', { canBuzz: true })).includes('disabled'));
  assert.match(buzzer(phone('question', { canBuzz: true })), /data-step="1"/);
  assert.ok(phone('question', { canBuzz: true }).includes('Знаю!'));
  assert.ok(buzzer(phone('question')).includes('disabled'));
  assert.ok(phone('question', {}, { buzzedBy: 'b' }).includes('Отвечаешь ты!'));
  assert.ok(phone('question', {}, { buzzedBy: 'a' }).includes('Отвечает &lt;b&gt;'));
  const out = phone('question', { isOut: true });
  assert.ok(out.includes('Пропускаешь этот вопрос') && buzzer(out).includes('disabled'));
  const author = phone('guess', { isAuthor: true });
  assert.ok(author.includes('Это твоя картинка') && author.includes('Не подсказывай!'));
});

test('phone in the tie: players not taking part see who plays', () => {
  const out = phone('tie', {}, { eligible: ['a', 'c'], players: [...players, { id: 'c', name: 'Вера', score: 7 }] });
  assert.ok(out.includes('Решающий вопрос') && out.includes('и Вера') && !out.includes('class="bz'));
  assert.ok(phone('tie', { canBuzz: true }, { eligible: ['a', 'b'] }).includes('Знаю!'));
});

test('phone answer screens show the answer and who got the point', () => {
  assert.ok(phone('answer', {}, { solvedBy: 'a' }).includes('Один дома'));
  assert.ok(phone('answer', {}, { solvedBy: 'a' }).includes(', +1'));
  assert.ok(phone('answer').includes('Никто не угадал'));
  assert.ok(!phone('tieAnswer', {}, { solvedBy: 'a', eligible: ['a', 'b'] }).includes('+1'));
  const truth = phone('answer', {}, { round: 4, answer: { invented: 2, note: 'Заметка <1>' } });
  assert.ok(truth.includes('номер 3') && truth.includes('Заметка &lt;1&gt;'));
});

test('phone writing page never changes under the typist', () => {
  const me = { character: 'Карлсон', text: '', submitted: false };
  const out = phone('write', me);
  assert.ok(out.includes('Карлсон') && out.includes('<textarea') && out.includes('maxlength="500"') && out.includes('Готово'));
  assert.equal(phone('write', { ...me, score: 99, text: 'набрано' }, {
    msLeft: 3, finished: ['a'], players: players.map((p) => ({ ...p, score: 42 })),
  }), out);
  assert.ok(out.indexOf('data-countdown') < out.indexOf('<textarea') && out.indexOf('data-done') < out.indexOf('<textarea'), 'the keyboard would hide them below the box');
  const sent = phone('write', { ...me, submitted: true });
  assert.ok(sent.includes('Отправлено') && !sent.includes('<textarea'));
});

test('phone rating: five buttons, none after rating or for the describer', () => {
  const out = phone('rate', { rated: false });
  assert.equal(count(out, /data-value=/g), 5);
  assert.ok(out.includes('Оценить') && out.includes('/pic/p1') && out.includes('Карлсон'));
  assert.equal(phone('rate', { rated: false }, { finished: [], players: players.map((p) => ({ ...p, score: 0 })) }), out);
  const done = phone('rate', { rated: true });
  assert.ok(done.includes('Оценка принята') && !done.includes('data-value'));
  assert.equal(count(phone('rate', { rated: false, isAuthor: true }), /data-value=/g), 0);
});

test('phone draw, rated, break and final', () => {
  assert.ok(phone('draw').includes('ИИ рисует…'));
  assert.ok(phone('draw', { empty: true }).includes('без картинки') && !phone('draw', { empty: true }).includes('ИИ рисует'));
  assert.ok(phone('rated').includes('+4 очка'));
  assert.ok(phone('break').includes('Антракт!'));
  assert.ok(phone('final', { place: 1 }).includes('Первое место!'));
  assert.ok(phone('final', { place: 2 }).includes('Второе место'));
});

// --- Host ---

const ENTRIES = [
  { playerId: 'a', character: 'Карлсон', text: 'живёт на <крыше>', status: 'ready', points: null, submitted: true },
  { playerId: 'b', character: 'Шрек', text: 'зелёный великан', status: 'failed', points: null, submitted: true },
];
const host = (phase, extra = {}) => hostHtml({
  ...base, ...SAMPLES[phase], role: 'host', phase, buzzedBy: null, eligible: null,
  phoneUrl: 'http://192.0.2.1:3000/', hintShown: false, entries: null, elapsedMs: 0, next: null, ...extra,
});
const has = (out, type) => out.includes(`data-act="${type}"`);

test('host always has scores, free seat and new game', () => {
  for (const phase of Object.keys(SAMPLES)) {
    const out = host(phase, SAMPLES[phase].round >= 2 ? { entries: ENTRIES } : {});
    assert.ok(has(out, 'adjust') && has(out, 'freeSeat') && has(out, 'newGame'), phase);
    assert.ok(!out.includes('<b>&"') && !out.includes('<img src=x>'), phase);
  }
});

test('host lobby: address, QR code and Start from one player', () => {
  const two = host('lobby');
  assert.ok(two.includes('http://192.0.2.1:3000/') && two.includes('/qr.svg') && two.includes('2 joined'));
  assert.ok(!/<button[^>]*data-act="start"[^>]*disabled/.test(two));
  assert.ok(!/<button[^>]*data-act="start"[^>]*disabled/.test(host('lobby', { players: [players[0]] })));
  assert.match(host('lobby', { players: [] }), /<button[^>]*data-act="start"[^>]*disabled/);
});

test('host: Correct and Wrong only when someone has buzzed', () => {
  for (const phase of ['question', 'guess', 'tie']) {
    assert.ok(!has(host(phase), 'correct') && !has(host(phase), 'wrong'), phase);
    const out = host(phase, { buzzedBy: 'b' });
    assert.match(out, /data-act="correct" data-step="1" data-player="b"/);
    assert.ok(has(out, 'wrong') && has(out, 'reveal'), phase);
  }
});

test('host: Show hint only when the question has one', () => {
  for (const round of [0, 1, 3]) assert.ok(has(host('question', { round, hint: 'х' }), 'hint'));
  assert.ok(!has(host('question', { round: 4 }), 'hint'));
  assert.ok(!has(host('tie', { round: 4 }), 'hint'));
});

test('host: Try again and Skip only for failed pictures', () => {
  const out = host('draw', { entries: ENTRIES });
  assert.equal(count(out, /data-act="retryPicture"/g), 1);
  assert.match(out, /data-act="skipPicture"[^>]*data-player="b"/);
  assert.ok(out.includes('Skip (+3 points)'));
  const ready = host('draw', { entries: [ENTRIES[0]], next: 'Show the pictures' });
  assert.ok(!has(ready, 'retryPicture') && !has(ready, 'skipPicture'));
  assert.match(ready, /data-act="next"[^>]*>Show the pictures</);
});

test('host: every description is visible in Round 3', () => {
  for (const phase of ['write', 'draw', 'guess', 'rate', 'rated']) {
    const out = host(phase, { entries: ENTRIES });
    assert.ok(out.includes('живёт на &lt;крыше&gt;') && out.includes('зелёный великан'), phase);
  }
  assert.ok(host('guess', { entries: ENTRIES, answer: 'Шрек' }).includes('Described by Миша'));
  assert.ok(host('rate', { entries: ENTRIES, finished: ['b'] }).includes('Rated: Миша'));
  assert.ok(has(host('rate', { entries: ENTRIES }), 'closeRating'));
});

// The buttons of one bar row, by column; an empty column is null.
const barRow = (out, cls) => out.match(new RegExp(`<div class="${cls}">(.*?)</div>`))[1]
  .match(/<span><\/span>|<button[^>]*>/g).map((tag) => tag.match(/data-act="(\w+)"/)?.[1] ?? null);

test('host: every bar button has its own column in two fixed rows', () => {
  const allowed = { minor: [['hint'], ['reveal'], ['closeRating']], main: [['correct'], ['wrong'], ['next', 'start']] };
  const states = Object.keys(SAMPLES).flatMap((phase) => [
    host(phase), host(phase, { buzzedBy: 'b' }), host(phase, { next: 'Break', round: 0 }),
  ]);
  for (const out of states) {
    for (const [cls, columns] of Object.entries(allowed)) {
      const row = barRow(out, cls);
      assert.equal(row.length, 3);
      row.forEach((type, i) => assert.ok(type === null || columns[i].includes(type), `${type} in ${cls} ${i}`));
    }
  }
});

test('host: taps are ignored for 600 ms after the bar changes', () => {
  const guard = barGuard();
  guard.see('next:1', 1000);
  assert.equal(guard.ready(1599), false);
  assert.equal(guard.ready(1600), true);
  guard.see('next:1', 5000); // the same buttons again
  assert.equal(guard.ready(5000), true);
  guard.see('next:2', 6000);
  assert.equal(guard.ready(6100), false);
});
