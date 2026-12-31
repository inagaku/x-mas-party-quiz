import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barGuard, esc, hostHtml, phoneHtml, points, screenHtml, seconds } from '../public/render.js';
import { nextVisitor } from '../public/scene.js';
import { snowman, snowmanRadius } from '../public/sprites.js';

const NAME = '<b>&"';
const players = [{ id: 'a', name: NAME, score: 7 }, { id: 'b', name: 'Миша', score: 7 }];
// The page goes by the round's name; the tests mostly name a round by its number.
const KINDS = ['emoji', 'humans', 'describe', 'descriptions', 'truth'];
const named = (v) => ({ kind: KINDS[v.round], rounds: 5, ...v });
const base = {
  role: 'screen', step: 1, round: 0, item: 0, itemCount: 8, cycle: null, msLeft: null, players,
  buzzedBy: null, out: [], winners: null, solvedBy: null, finished: null, reveal: null,
  drawing: null, task: null, answer: null, hint: null, songs: 0, song: null,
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
const html = (phase, extra = {}) => screenHtml(named({ ...base, phase, ...SAMPLES[phase], ...extra }));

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

const crowdOf = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Игрок ${i}`, score: i }));

test('ambient lobby: a bare TV, and the host opens it before Start', () => {
  assert.equal(html('lobby', { ambient: true }), '');
  const out = host('lobby', { ambient: true });
  assert.ok(has(out, 'showLobby') && !has(out, 'start'));
});

test('lobby counts the players', () => {
  assert.ok(html('lobby', { players: [] }).includes('Ждём игроков<'));
  for (const n of [1, 4, 5, 8, 9]) assert.ok(html('lobby', { players: crowdOf(n) }).includes(`В игре: ${n}. Есть ещё места`), n);
  assert.ok(html('lobby', { players: crowdOf(12) }).includes('Все 12 мест заняты'));
});

test('every player stands in one row; the snowman shows who answers, who got it and who is out', () => {
  for (const n of [1, 4, 5, 8, 12]) {
    const out = html('question', { players: crowdOf(n) });
    assert.equal(count(out, /class="px snowman"/g), n);
    assert.equal(count(out, /class="board /g), n);
  }
  const out = html('question', { players: crowdOf(12), buzzedBy: 'p1', out: ['p2'] });
  assert.equal(count(out, /class="o lit"/g), 1);
  assert.equal(count(out, /class="o dim"/g), 1);
  assert.equal(count(out, /class="eyes"/g), 11, 'the one who is out sleeps');
  assert.equal(count(html('answer', { players: crowdOf(12), solvedBy: 'p3' }), /class="o win"/g), 1);
});

test('the row goes from the highest score to the lowest; equal scores keep join order, looks stay with the player', () => {
  const players = crowdOf(4).map((p, i) => ({ ...p, score: [2, 7, 2, 9][i] }));
  const out = html('question', { players });
  assert.deepEqual([...out.matchAll(/<span>Игрок (\d)/g)].map((m) => m[1]), ['3', '1', '0', '2']);
  assert.ok(out.indexOf(snowman(3, 9)) < out.indexOf(snowman(1, 7)) && out.includes(snowman(1, 7)));
});

test('Truth or AI shows its own points', () => {
  const answer = { invented: 0, note: '' };
  const truth = { round: 4, task: { statements: ['а', 'б', 'в'] }, answer };
  assert.ok(html('answer', { ...truth, solvedBy: 'b' }).includes('Верно: Миша, +2'));
  assert.ok(phone('answer', {}, { ...truth, solvedBy: 'b' }).includes('Верно! +2'));
  const bar = host('question', { ...truth, buzzedBy: 'b' });
  assert.ok(bar.includes('Correct, +2') && bar.includes('Wrong, −1'));
});

test('snowmen grow with the score, within limits, and all twelve look different', () => {
  const sizes = [-3, 0, 1, 3, 6, 12, 25, 60, 500].map(snowmanRadius);
  assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b));
  assert.equal(sizes[0], sizes[1]);
  assert.ok(sizes[2] > sizes[1], 'the first point shows');
  assert.ok(sizes[1] === 7 && sizes.at(-1) === 12);
  assert.equal(new Set(Array.from({ length: 12 }, (_, i) => snowman(i, 0))).size, 12);
});

test('the scene never sends the same visitor twice in a row', () => {
  for (let i = 0; i < 50; i++) assert.equal(nextVisitor('fox', ['fox', 'cat']), 'cat');
});

test('the row ticks who is done, and never shows the describer as waiting', () => {
  const players = crowdOf(8);
  const write = html('write', { players, finished: ['p0', 'p1'], cycles: 2 });
  assert.equal(count(write, /class="o wait"/g), 6);
  assert.equal(count(write, /<b>✓<\/b>/g), 2);
  assert.ok(write.includes('Готово: 2 из 8') && write.includes('Круг 1 из 2'));
  const rate = html('rate', { players, finished: ['p0'], reveal: { ...reveal, authorId: 'p7' } });
  assert.equal(count(rate, /class="o wait"/g), 6);
  assert.ok(rate.includes('<b>7</b><span>Игрок 7') && rate.includes('Готово: 1 из 7'));
  const tie = html('tie', { players, eligible: ['p0', 'p1'] });
  assert.equal(count(tie, /class="o dim"/g), 6);
});

test('final: three on the podium, the rest with shared places; many winners all on the podium', () => {
  const players = crowdOf(9).map((p, i) => ({ ...p, score: [9, 7, 7, 5, 5, 3, 2, 1, 0][i] }));
  const out = html('final', { players, winners: ['p0'] });
  const [pod, rest] = out.split('class="rest ');
  assert.equal(count(pod, /class="px snowman"/g), 3);
  assert.equal(count(rest, /class="px snowman"/g), 6);
  assert.equal(count(rest, /<em>4\.<\/em>/g), 2);
  assert.equal(count(pod, /class="o w"/g), 1);
  const lost = html('final', { players: players.map((p, i) => (i === 1 ? { ...p, score: 9 } : p)), winners: ['p1'] });
  assert.match(lost, /Игрок 0<\/span><\/div><em class="step s1">2</);
  const all = html('final', { players: crowdOf(12), winners: crowdOf(12).map((p) => p.id) });
  assert.ok(all.includes('class="pod all"') && all.includes('champion huge'));
  assert.equal(count(all, /<em class="step s0">1</g), 12);
  assert.ok(!all.includes('class="rest '));
  for (const n of [1, 2]) assert.equal(count(html('final', { players: crowdOf(n), winners: ['p0'] }), /class="px snowman"/g), n);
});

test('round 3 names the real number of cycles', () => {
  for (const [cycles, words] of [[1, '1 круг'], [2, '2 круга'], [3, '3 круга']]) {
    assert.ok(html('intro', { round: 2, cycles }).includes(`Раунд 3 из 5. ${words}<`), words);
    assert.ok(host('write', { cycle: 0, cycles, round: 2 }).includes(`cycle 1 of ${cycles}`));
  }
});

test('buzz tag, hint and verdict appear only when they apply', () => {
  assert.ok(!html('question').includes('Отвечает'));
  for (const phase of ['question', 'guess', 'tie']) assert.ok(html(phase, { buzzedBy: 'b' }).includes('Отвечает <b>Миша</b>'), phase);
  assert.ok(html('question', { hint: 'Подумай' }).includes('Подсказка: Подумай'));
  assert.ok(html('answer').includes('Никто не угадал'));
  assert.ok(html('answer', { solvedBy: 'b' }).includes('Верно: Миша, +1'));
  assert.ok(!html('tieAnswer').includes('+1'));
});

test('round numbers and the break follow the number of rounds', () => {
  assert.ok(html('intro', { kind: 'truth', round: 6, rounds: 7 }).includes('Раунд 7 из 7'));
  assert.ok(html('break', { round: 2, rounds: 7 }).includes('Впереди ещё четыре раунда'));
  assert.ok(html('break', { round: 2, rounds: 6 }).includes('Впереди ещё три раунда'));
  assert.ok(html('break', { round: 0, rounds: 2 }).includes('Впереди ещё один раунд<'));
  assert.ok(html('break', { round: 0, rounds: 7 }).includes('Впереди ещё шесть раундов'));
  assert.ok(html('draw', { round: 0, kind: 'describe', cycles: 2 }).includes('Раунд 1. Круг 1 из 2'));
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

test('final: everyone who shares second or third place stands on the podium, the winner in the middle', () => {
  const players = crowdOf(6).map((p, i) => ({ ...p, score: [19, 16, 14, 14, 14, 13][i] }));
  const [pod, rest] = html('final', { players, winners: ['p0'] }).split('class="rest ');
  assert.deepEqual([...pod.matchAll(/class="step s(\d)"/g)].map((m) => m[1]), ['1', '2', '0', '2', '2']);
  assert.equal(count(pod, /class="o w"/g), 1);
  assert.equal(count(rest, /class="px snowman"/g), 1);
});

test('a long word breaks with a hyphen before a syllable, two words at the space', () => {
  const label = (name) => html('question', { players: crowdOf(12).map((p, i) => (i ? p : { ...p, name, score: 99 })) }).match(/<span>(.*?)<\/span>/)[1];
  assert.equal(label('Константин'), 'Конс-<br>тантин');
  assert.equal(label('Александра'), 'Алек-<br>сандра');
  assert.equal(label('Анна Мария'), 'Анна<br> Мария');
  assert.equal(label('12345678'), '1234<br>5678');
  assert.equal(label('Дмитрий'), 'Дмит-<br>рий');
  assert.equal(label('Михаил'), 'Михаил');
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
const phone = (phase, me = {}, extra = {}) => phoneHtml(named({
  ...base, ...SAMPLES[phase], role: 'phone', phase, buzzedBy: null, eligible: null,
  me: me && { ...ME, ...me }, freeSeats: me ? null : [], ...extra,
}));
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
  assert.ok(phone('final', { place: 5 }, { players: crowdOf(12).map((p, i) => (i ? p : { ...p, id: 'b' })) }).includes('5-е место'));
  assert.ok(phone('final', { place: 1 }, { players: [players[1]] }).includes('из 1 игрока<'));
  assert.ok(phone('final', { place: 2 }).includes('из 2 игроков<'));
});

test('phone shows its own snowman, and the gold sign only to whoever got it', () => {
  const twelve = crowdOf(12).map((p, i) => (i === 9 ? { ...p, id: 'b' } : p));
  assert.ok(phone('lobby', {}, { players: twelve }).includes(snowman(9, 5, 'up')));
  assert.ok(phone('question', {}, { players: twelve }).includes(snowman(9, 5)));
  assert.ok(phone('question', { isOut: true }, { players: twelve }).includes(snowman(9, 5, 'nap')));
  const mine = phone('answer', {}, { solvedBy: 'b' });
  assert.ok(mine.includes('class="answer"') && mine.includes('Верно! +1') && mine.includes('data-status'));
  assert.ok(!phone('answer', {}, { solvedBy: 'a' }).includes('class="answer"'));
  const tie = phone('tieAnswer', {}, { solvedBy: 'b', eligible: ['a', 'b'] });
  assert.ok(tie.includes('Верно!') && !tie.includes('+1'));
});

test('alone in Round 3 nothing says that nobody guessed', () => {
  const extra = { players: [players[0]], solvedBy: null, reveal: { ...reveal, points: 3 } };
  assert.ok(!html('rated', extra).includes('Никто не угадал'));
  assert.ok(!phone('rated', { id: 'a' }, extra).includes('Никто не угадал'));
});

// --- Host ---

const PLAN = ['emoji', 'humans', 'describe', 'break', 'songs', 'descriptions', 'feud', 'truth'].map((kind) => ({ kind, on: true, available: true }));
const ENTRIES = [
  { playerId: 'a', character: 'Карлсон', text: 'живёт на <крыше>', status: 'ready', points: null, submitted: true },
  { playerId: 'b', character: 'Шрек', text: 'зелёный великан', status: 'failed', points: null, submitted: true },
];
const host = (phase, extra = {}) => hostHtml(named({
  ...base, ...SAMPLES[phase], role: 'host', phase, buzzedBy: null, eligible: null,
  phoneUrl: 'http://192.0.2.1:3000/', hintShown: false, entries: null, elapsedMs: 0, next: null,
  setup: { chosen: null, suggested: 3, max: 3, value: 3, characters: 30, plan: PLAN, ignoredSongs: [] }, ...extra,
}));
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

test('host: the bar names who buzzed and who was judged, and offers undo', () => {
  const now = (out) => out.match(/<div class="now">(.*?)<\/div>/)[1];
  assert.ok(now(host('question', { buzzedBy: 'b' })).includes('Миша buzzed first'));
  assert.ok(now(host('question')).includes('Nobody has buzzed') && !has(host('question'), 'undo'));
  assert.ok(now(host('rate', { solvedBy: 'b' })).includes('Correct: Миша'));
  assert.match(now(host('question', { undo: { type: 'wrong', playerId: 'b' } })), /data-act="undo" data-step="1">Undo: Миша wrong</);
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

test('host lobby: cycle buttons, pictures, cost and why a number is off', () => {
  const setup = (players, extra) => host('lobby', { players: crowdOf(players), setup: { chosen: null, suggested: 1, max: 2, value: 1, characters: 30, plan: PLAN, ignoredSongs: [], ...extra } });
  const out = setup(12);
  assert.ok(out.includes('12 of 12') && out.includes('<b>12 pictures</b>, about $0.36'));
  assert.match(out, /data-value="1" aria-pressed="true"/);
  assert.match(out, /data-value="3" aria-pressed="false" disabled/);
  assert.ok(out.includes('Suggested for 12 players. 3 cycles need 36 characters; the list has 30.'));
  assert.ok(setup(7, { chosen: 1, suggested: 2, max: 3 }).includes('Your choice. Suggested: 2'));
  assert.ok(setup(11, { chosen: 3, max: 2, value: 2 }).includes('Lowered from 3 to 2: 3 cycles need 33 characters'));
});

test('host lobby: rounds that are off lose their number, and the last one cannot be turned off', () => {
  const lobbyWith = (change) => host('lobby', { setup: { chosen: null, suggested: 3, max: 3, value: 3, characters: 30, ignoredSongs: [], plan: PLAN.map(change) } });
  const all = lobbyWith((r) => r);
  assert.ok(all.includes('1. Emoji Cipher') && all.includes('7. Truth or AI') && has(all, 'setCycles'));
  assert.ok(all.includes('• Break</span>') && all.includes('4. Guess the Song'), 'the break takes no number');
  assert.match(all, /data-act="moveRound" data-delta="-1" data-kind="emoji"[^>]* disabled/);
  assert.match(all, /data-act="moveRound" data-delta="1" data-kind="truth"[^>]* disabled/);
  const some = lobbyWith((r) => ({ ...r, on: r.kind !== 'describe', available: r.kind !== 'songs' }));
  assert.ok(some.includes('– Describe It to the AI') && some.includes('– Guess the Song (no songs)') && some.includes('3. Funny Descriptions'));
  assert.ok(!has(some, 'setCycles'));
  assert.match(some, /data-act="toggleRound" data-kind="songs" aria-pressed="false"[^>]* disabled>Off</);
  assert.ok(lobbyWith((r) => ({ ...r, on: r.kind !== 'break' })).includes('– Break</span>'));
  const one = lobbyWith((r) => ({ ...r, on: r.kind === 'truth' || r.kind === 'break' }));
  assert.ok(one.includes('– Break (skipped'));
  assert.doesNotMatch(one, /data-act="toggleRound" data-kind="break"[^>]* disabled/);
  assert.match(one, /data-act="toggleRound" data-kind="truth"[^>]* disabled/);
  assert.doesNotMatch(one, /data-act="toggleRound" data-kind="emoji"[^>]* disabled/);
});

test('host: failed pictures come first while drawing', () => {
  const out = host('draw', { entries: ENTRIES });
  assert.ok(out.indexOf('Шрек') < out.indexOf('Карлсон'));
});

// The buttons of one bar row, by column; an empty column is null.
const barRow = (out, cls) => out.match(new RegExp(`<div class="${cls}">(.*?)</div>`))[1]
  .match(/<span><\/span>|<button[^>]*>/g).map((tag) => tag.match(/data-act="(\w+)"/)?.[1] ?? null);

test('host: every bar button has its own column in two fixed rows', () => {
  const allowed = { minor: [['hint'], ['reveal'], ['closeRating']], main: [['correct'], ['wrong'], ['next', 'start', 'showLobby']] };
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

const failedEntry = (extra) => host('draw', { entries: [{ ...ENTRIES[1], ...extra }], freeCharacters: 3 });

test('host: why a picture failed, and both rewrite buttons', () => {
  const out = failedEntry({ reason: 'image_safety' });
  assert.ok(out.includes('Blocked: unsafe image (image_safety)'));
  assert.equal(count(out, /data-act="rewriteSame" data-player="b"/g), 1);
  assert.equal(count(out, /data-act="rewriteNew" data-player="b"/g), 1);
  assert.ok(!/data-act="rewriteNew"[^>]*disabled/.test(out));
  assert.ok(failedEntry({ reason: 'weird_<code>' }).includes('<p class="why">weird_&lt;code&gt;</p>'));
  assert.ok(failedEntry({ reason: 'toString' }).includes('<p class="why">toString</p>'));
  const old = failedEntry({});
  assert.ok(old.includes('picture failed') && !old.includes('class="why"'));
});

test('host: no new character left, and a rewrite in progress', () => {
  const none = host('draw', { entries: [ENTRIES[1]], freeCharacters: 0 });
  assert.match(none, /data-act="rewriteNew"[^>]*disabled/);
  assert.ok(!/data-act="rewriteSame"[^>]*disabled/.test(none));
  const open = host('draw', { entries: [{ ...ENTRIES[1], status: 'rewriting' }] });
  assert.ok(open.includes('rewriting…'));
  for (const type of ['retryPicture', 'skipPicture', 'rewriteSame', 'rewriteNew']) assert.ok(!has(open, type), type);
});

test('phone: a rewrite shows the writing screen during drawing', () => {
  const me = { id: 'a', name: 'Аня', score: 0, character: 'Шрек', text: '', submitted: false, empty: false };
  const view = { ...base, role: 'phone', phase: 'draw', drawing: true, me };
  const out = phoneHtml(view);
  assert.ok(out.includes('<textarea') && out.includes('data-countdown') && out.includes('Шрек'));
  const waiting = phoneHtml({ ...view, me: { ...me, character: null } });
  assert.ok(!waiting.includes('<textarea') && !waiting.includes('data-countdown'));
});

const SONG = { kind: 'songs', round: 3, rounds: 7, itemCount: 8 };
const songHost = (clipLevel, extra = {}) => host('question', {
  ...SONG, task: { clip: clipLevel === null ? null : 500 }, answer: 'ABBA <1>', clipLevel, ...extra,
});
const playButtons = (out) => [...out.matchAll(/<button[^>]*data-act="play"([^>]*)>([^<]*)</g)]
  .map(([, attributes, label]) => [label, attributes.match(/data-value="(\d+)"/)[1], attributes.includes('disabled')]);

test('host: the play buttons follow the clip', () => {
  assert.deepEqual(playButtons(songHost(null)), [['Play 0.5 s', '0', false]]);
  assert.deepEqual(playButtons(songHost(1)), [['Longer: 2 s', '2', false], ['Replay 1 s', '1', false]]);
  assert.deepEqual(playButtons(songHost(5)), [['Longest clip', '5', true], ['Replay 16 s', '5', false]]);
  assert.ok(playButtons(songHost(1, { buzzedBy: 'b' })).every(([, , disabled]) => disabled));
  assert.deepEqual(playButtons(host('answer', { ...SONG, task: { clip: 500 }, answer: 'х', clipLevel: 0 })), []);
  const out = songHost(0);
  assert.ok(out.includes('Round 4 of 7: Guess the Song, song 1 of 8') && out.includes('ABBA &lt;1&gt;'));
  assert.ok(!has(out, 'hint') && !out.includes('undefined'));
});

test('host lobby: the songs found, and the files left out', () => {
  const setup = { chosen: null, suggested: 3, max: 3, value: 3, characters: 30, plan: PLAN, ignoredSongs: ['<x>.jpg'] };
  const out = host('lobby', { songs: 8, setup });
  assert.ok(out.includes('Songs: <b>8</b>') && out.includes('&lt;x&gt;.jpg'));
  assert.ok(host('lobby', { songs: 0 }).includes('No songs: the round will be skipped'));
});

test('song round on the TV', () => {
  const asked = html('question', { ...SONG, task: { clip: 500 } });
  assert.ok(asked.includes('Угадай песню') && asked.includes('Раунд 4. Песня 1 из 8') && asked.includes('0,5') && asked.includes('секунды'));
  assert.ok(html('question', { ...SONG, task: { clip: 8000 } }).includes('секунд<'));
  assert.ok(html('question', { ...SONG, task: { clip: null } }).includes('Приготовься слушать'));
  const solved = html('answer', { ...SONG, task: { clip: 500 }, answer: 'ABBA <1>', solvedBy: 'b' });
  assert.ok(solved.includes('ABBA &lt;1&gt;') && solved.includes('Верно: Миша'));
  for (const [songs, text] of [[1, '1 песня'], [3, '3 песни'], [8, '8 песен']]) {
    assert.ok(html('intro', { ...SONG, songs }).includes(`${text}<`), text);
  }
});

test('phone: no buzzer before the first clip', () => {
  const waiting = phone('question', { canBuzz: false }, { ...SONG, task: { clip: null } });
  assert.ok(buzzer(waiting).includes('disabled') && waiting.includes('Сейчас включим песню'));
  assert.ok(phone('question', { canBuzz: true }, { ...SONG, task: { clip: 500 } }).includes('Знаю!'));
});

const FEUD = { kind: 'feud', round: 5, rounds: 7, itemCount: 3 };
const QUESTIONS = ['Первый <вопрос>?', 'Второй?', 'Третий?', 'Четвёртый?', 'Пятый?'];
const BOARD = {
  number: 2, count: 5, question: 'Чем <украшают> ёлку?',
  answers: [{ text: 'Шары <1>', points: 40, by: ['a', 'b'] }, { text: 'Мишура', points: 20, by: [] }],
};
const RESULT = [{ playerId: 'b', total: 120, place: 1, points: 5 }, { playerId: 'a', total: 0, place: 2, points: 0 }];
const FORM = [{ question: 'Чем <украшают>?', answers: ['Шары <1>', 'Мишура'], groups: [
  { index: 4, text: '<img src=x>', by: ['a'], match: 'none', answer: null, sorted: false },
  { index: 5, text: 'мишуро', by: ['b'], match: 'typo', answer: 1, sorted: true },
  { index: 6, text: 'ничего', by: ['b'], match: 'none', answer: null, sorted: true },
] }];
const filling = (me = {}, extra = {}) => phone('fill', { questions: QUESTIONS, texts: ['', '', '', '', ''], submitted: false, ...me }, { ...FEUD, msLeft: 50000, finished: [], ...extra });

test('phone: the form has a label for each answer and does not change while someone types', () => {
  const out = filling();
  assert.equal(count(out, /<input[^>]*maxlength="40"/g), 5);
  for (let i = 0; i < 5; i += 1) assert.ok(out.includes(`for="answer${i}"`) && out.includes(`id="answer${i}"`));
  assert.ok(out.includes('Первый &lt;вопрос&gt;?') && out.includes('Готово') && out.includes('data-countdown'));
  assert.equal(filling({ texts: ['а', '', '', '', ''], score: 9 }, { msLeft: 1000, finished: ['b'], players: players.map((p) => ({ ...p, score: 1 })) }), out);
  assert.ok(filling({ submitted: true }).includes('Отправлено'));
});

test('phone: after the form', () => {
  assert.ok(phone('check', {}, FEUD).includes('Ведущий проверяет ответы'));
  assert.ok(phone('board', {}, { ...FEUD, board: BOARD }).includes('Смотри на большой экран'));
  assert.ok(phone('places', { id: 'b' }, { ...FEUD, places: RESULT }).includes('+5 очков'));
  const none = phone('places', { id: 'a' }, { ...FEUD, places: RESULT });
  assert.ok(none.includes('В этот раз без очков') && !none.includes('+0'));
});

test('100 к 1 on the TV', () => {
  const form = html('fill', { ...FEUD, msLeft: 50000, finished: ['a'] });
  assert.ok(form.includes('100 к 1') && form.includes('Раунд 6. Кон 1 из 3') && form.includes('Готово: 1 из 2') && form.includes('data-countdown'));
  assert.ok(html('check', FEUD).includes('Ведущий проверяет ответы'));
  const board = html('board', { ...FEUD, board: BOARD });
  for (const text of ['Чем &lt;украшают&gt; ёлку?', 'Шары &lt;1&gt;', '>40<', 'Мишура', '>20<', 'Вопрос 2 из 5']) assert.ok(board.includes(text), text);
  assert.ok(/Шары.*&lt;b&gt;.*Миша/s.test(board));
  const table = html('places', { ...FEUD, places: RESULT });
  assert.ok(table.includes('120') && table.includes('+5') && !table.includes('+0'));
  for (const out of [form, board, table, html('intro', FEUD)]) assert.ok(!out.includes('undefined') && !out.includes('<b>&"'));
  assert.ok(html('intro', FEUD).includes('5 конов'));
});

test('host: each leftover has a button for every answer and for 0', () => {
  const out = host('check', { ...FEUD, form: FORM });
  const buttons = [...out.matchAll(/<button[^>]*data-act="sortAnswer"[^>]*>([^<]*)</g)];
  assert.deepEqual(buttons.map((b) => b[1]), ['Шары &lt;1&gt;', 'Мишура', '0', 'Шары &lt;1&gt;', 'Мишура', '0', 'Шары &lt;1&gt;', 'Мишура', '0']);
  for (const [tag] of buttons) assert.ok(/data-step="1"/.test(tag) && /data-group="[456]"/.test(tag) && /data-value="(-1|0|1)"/.test(tag));
  assert.deepEqual(buttons.map(([tag]) => tag.includes('aria-pressed="true"')), [false, false, false, false, true, false, false, false, true]);
  assert.ok(out.includes('typo') && out.includes('&lt;img src=x&gt;') && !out.includes('<img src=x>'));
  assert.ok(host('check', { ...FEUD, form: [] }).includes('Nothing to sort'));
  assert.ok(out.includes('Round 6 of 7: «100 к 1», heat 1 of 3'));
});

test('host: the form, the boards and the places', () => {
  const form = host('fill', { ...FEUD, msLeft: 50000, finished: ['b'] });
  assert.ok(form.includes('data-countdown') && form.includes('Sent: Миша'));
  assert.ok(host('board', { ...FEUD, board: BOARD }).includes('Шары &lt;1&gt;'));
  assert.ok(host('places', { ...FEUD, places: RESULT }).includes('+5'));
});
