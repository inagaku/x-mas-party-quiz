// View to HTML, as pure functions. Runs in the browser and in Node tests.
import { buzzerPad, colourOf, painting, snowman } from './sprites.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

const plural = new Intl.PluralRules('ru');
const list = new Intl.ListFormat('ru');
export const points = (n) => `${n} ${{ one: 'очко', few: 'очка' }[plural.select(n)] ?? 'очков'}`;
export const seconds = (n) => ({ one: 'секунда осталась', few: 'секунды осталось' }[plural.select(n)] ?? 'секунд осталось');

// --- Parts shared by the screen, phone and host pages ---

// A name of seven letters or more breaks into two halves (at a space if there is one), so that it can be large on its sign.
const nameLines = (name) => {
  const chars = [...name];
  if (chars.length < 7) return esc(name);
  const half = Math.ceil(chars.length / 2);
  // One word breaks with a hyphen before a syllable: a consonant with a vowel after it.
  const [vowel, letter] = [/[аеёиоуыэюяaeiouy]/i, /\p{L}/u];
  const syllables = chars.flatMap((c, i) => (i > 1 && i <= 6 && chars.length - i <= 7 && letter.test(c) && !/[ьъ]/i.test(c) && !vowel.test(c) && vowel.test(chars[i + 1] ?? '') && letter.test(chars[i - 1]) ? [i] : []))
    .sort((a, b) => Math.abs(a - half) - Math.abs(b - half));
  const spaces = chars.flatMap((c, i) => (c === ' ' && i <= 7 && chars.length - i - 1 <= 7 ? [i] : []));
  if (chars.length === 7 && (spaces.length || !syllables.length)) return esc(name);
  const cut = spaces[0] ?? syllables[0] ?? half;
  return `${esc(chars.slice(0, cut).join(''))}${spaces.length || !syllables.length ? '' : '-'}<br>${esc(chars.slice(cut).join(''))}`;
};
// The year turns in the middle of the party.
export const greeting = (now = new Date()) => (now.getFullYear() < 2027 ? 'С наступающим 2027!' : 'С Новым 2027 годом!');
const seat = (v, id) => v.players.findIndex((p) => p.id === id);

// --- Shared screen ---

const SEATS = 12; // as MAX_PLAYERS in src/game.js, which this file cannot import

const CLIPS = [0.5, 1, 2, 4, 8, 16]; // in seconds, as CLIPS in src/game.js

const nameOf = (v, id) => v.players.find((p) => p.id === id)?.name ?? '';
const names = (v, ids) => list.format(ids.map((id) => nameOf(v, id)));
// --len is the longest line of the label, which sets how large it can be.
const sign = (i, mark, label) => {
  const longest = Math.max(...label.split('<br>').map((part) => [...part.replace(/<[^>]*>/g, '').replace(/&#?\w+;/g, '.')].length));
  return `<div class="board c${colourOf(i)}" style="--len:${longest}"><b>${mark}</b><span>${label}</span></div>`;
};
// Everyone stands in one row on the snow, best score first; colour and hat stay with the seat. Snowmen grow with the score, and show who answers, who got it and who is out.
function row(v, ticks) {
  const buzzing = ['question', 'guess', 'tie'].includes(v.phase);
  const sorted = v.players.map((p, i) => ({ ...p, i })).sort((a, b) => b.score - a.score);
  const first = sorted.findIndex((p) => p.id === v.solvedBy);
  const nobody = ['answer', 'tieAnswer', 'rate'].includes(v.phase) && !v.solvedBy;
  // --d: how far from the one who got it, for the wave that runs along the row
  return `<div class="strip${nobody ? ' shrug' : ''}" style="--n:${v.players.length}">${sorted.map((p, at) => {
    let [state, mood, mark] = ['', '', ticks ? '✓' : p.score];
    // The describer cannot rate, so keeps the score instead of looking late.
    if (v.phase === 'write' || v.phase === 'fill' || (v.phase === 'rate' && p.id !== v.reveal.authorId)) {
      [state, mark] = v.finished.includes(p.id) ? ['', '✓'] : [' wait', '…'];
    } else if (v.buzzedBy === p.id) [state, mood] = [' lit', 'up'];
    else if (v.solvedBy === p.id) [state, mood] = [' win', 'up'];
    else if ((buzzing && v.out.includes(p.id)) || (v.eligible && !v.eligible.includes(p.id))) [state, mood] = [' dim', 'nap'];
    return `<div class="o${state}" data-id="${esc(p.id)}" style="--d:${Math.abs(at - first)}">${snowman(p.i, p.score, mood)}${sign(p.i, mark, v.players.length > 7 ? nameLines(p.name) : esc(p.name))}</div>`;
  }).join('')}</div>`;
}
// say: the announcement at the top right
const top = (v, title, sub, say = '', ticks = false) => `${row(v, ticks)}<div class="hd"><div><h3>${title}</h3><p class="sub">${sub}</p></div><div class="say">${say}</div></div>`;
const doneOf = (v, total) => `<div class="tag info">Готово: ${v.finished.length} из ${total}</div>`;
const buzzTag = (v) => (v.buzzedBy ? `<p class="tag who${[...nameOf(v, v.buzzedBy)].length > 8 ? ' long' : ''}">Отвечает <b>${esc(nameOf(v, v.buzzedBy))}</b></p>`
  : v.miss ? `<p class="tag">${esc(nameOf(v, v.miss.id))}: мимо!${v.miss.lost ? ` −${v.miss.lost}` : ''}</p>` : '');
const hintTag = (v) => (v.hint ? `<div class="tag gold">Подсказка: ${esc(v.hint)}</div>` : '');
const worth = (v) => (v.kind === 'truth' ? 2 : 1); // as in src/game.js
// The tie-breaker decides first place and adds no point.
const verdict = (v, plus = `, +${worth(v)}`) => (v.solvedBy
  ? `<div class="tag green">Верно: ${esc(nameOf(v, v.solvedBy))}${plus}</div>`
  : '<div class="tag">Никто не угадал</div>');
const stack = (cls, ...parts) => `<div class="stack ${cls}">${parts.join('')}</div>`;
const answerLine = (text) => `<p class="answer">${esc(text)}</p>`;
const stamp = (id, cls) => `<div class="stamp ${cls}"><img src="/pic/${esc(id)}" alt="Картинка" decoding="sync"></div>`;
const counter = (v, word) => `Раунд ${v.round + 1}. ${word} ${v.item + 1} из ${v.itemCount}`;
const cycle = (v) => `Раунд ${v.round + 1}. Круг ${v.cycle + 1} из ${v.cycles}`;
const rounds = (n) => `${n} ${{ one: 'круг', few: 'круга' }[plural.select(n)] ?? 'кругов'}`;

const songs = (n) => `${n} ${{ one: 'песня', few: 'песни' }[plural.select(n)] ?? 'песен'}`;

function emojiTask(v, title, sub) {
  const card = `<div class="card emojis">${esc(v.task.emojis)}</div>`;
  if (v.phase === 'question' || v.phase === 'tie') {
    return top(v, title, sub, buzzTag(v)) + stack('ask', card, hintTag(v));
  }
  return top(v, title, sub, verdict(v, v.phase === 'tieAnswer' ? '' : undefined)) + stack('solved', card, answerLine(v.answer));
}

// What each round is about, shown before it starts. Players read it on the screen, the host on the host page.
export const INTROS = {
  emoji: { title: 'Эмодзи-шифр', volume: '10 вопросов', rules: [
    'На экране — фильм или мультфильм, зашифрованный в эмодзи.',
    'Знаешь ответ — жми «Знаю!» на телефоне. Кто нажал первым, говорит вслух.',
    'Верно — 1 очко. Ошибка — пропускаешь этот вопрос, а остальные отвечают дальше.',
  ] },
  humans: { title: 'Кто это?', volume: '12 картинок', rules: [
    'На картинке — герой мультфильма, которого ИИ превратил в человека.',
    'Узнаёшь героя — жми «Знаю!» и называй его вслух.',
    'Верно — 1 очко. Ошибка — пропускаешь эту картинку.',
  ] },
  describe: { title: 'Опиши персонажа', rules: [
    'На телефоне появится тайный персонаж. За 20 секунд опиши его, не называя имя и фильм.',
    'ИИ нарисует картинки по описаниям. Угадывай чужих персонажей: верный ответ — 1 очко.',
    'Потом все, кроме автора, оценят сходство от 1 до 5. Автор получит среднюю оценку.',
  ] },
  songs: { title: 'Угадай песню', rules: [
    'На телевизоре играет кусочек песни: сначала полсекунды, потом всё длиннее.',
    'Узнаёшь песню — жми «Знаю!» и называй её вслух.',
    'Верно — 1 очко. Ошибка — пропускаешь эту песню.',
  ] },
  descriptions: { title: 'Что за кино?', volume: '12 вопросов', rules: [
    'На экране — смешное и запутанное описание фильма или мультфильма.',
    'Знаешь, что это, — жми «Знаю!» и называй вслух.',
    'Верно — 1 очко. Ошибка — пропускаешь этот вопрос.',
  ] },
  feud: { title: '100 к 1', volume: '5 конов', rules: [
    'На телефоне — пять вопросов и 30 секунд. Пиши самый популярный ответ, какой придёт в голову.',
    'Чем популярнее ответ, тем больше он стоит. Очки за пять ответов складываются.',
    'Первое место в каждом коне — 3 очка, второе — 2, третье — 1. При равном счёте и очки равные.',
  ] },
  truth: { title: 'Правда или ИИ?', volume: '6 вопросов', rules: [
    'На экране — три факта о Новом годе и Рождестве. Два настоящие, один выдумал ИИ.',
    'Знаешь, где выдумка, — жми «Знаю!» и называй её номер.',
    'Верно — 2 очка. Ошибка — минус 1 очко. Попытка на каждый вопрос только одна.',
  ] },
};
const roundOf = (v) => `Раунд ${v.round + 1} из ${v.rounds}`;

function intro(v) {
  const { title, volume, rules } = INTROS[v.kind];
  return top(v, title, `${roundOf(v)}. ${volume ?? (v.kind === 'songs' ? songs(v.songs) : rounds(v.cycles))}`)
    + stack('truth rules', ...rules.map((text, i) => `<div class="card line"><b>${i + 1}</b><span>${text}</span></div>`));
}

// A picture to recognise is large, with everything else beside it.
const pictureTask = (v, title, ...side) => `<div class="r2">${row(v)}${stamp(v.task.picture, 'big')}<h3${title.length > 9 ? ' class="long"' : ''}>${title}</h3><p class="sub">${counter(v, 'Картинка')}</p>${stack('side', ...side)}</div>`;
const humansTask = (v) => pictureTask(v, 'Кто это?', ...(v.phase === 'question' ? [buzzTag(v), hintTag(v)] : [answerLine(v.answer), verdict(v)]));

function songTask(v) {
  const sub = counter(v, 'Песня');
  if (v.phase === 'answer') return top(v, 'Угадай песню', sub, verdict(v)) + stack('solved song-over', answerLine(v.answer));
  const length = v.task.clip / 1000;
  const card = !v.task.clip ? `<p>${v.task.clip === null ? 'Приготовься слушать' : 'Слушай!'}</p>`
    : `<b>${String(length).replace('.', ',')}</b><p>${{ one: 'секунда', many: 'секунд' }[plural.select(length)] ?? 'секунды'}</p>`;
  // One bulb for each length of the clip; none when the host plays the song by hand.
  const bulbs = v.task.clip === 0 ? '' : `<p class="bulbs" aria-hidden="true">${CLIPS.map((s) => `<span${s <= length ? ' class="on"' : ''}></span>`).join('')}</p>`;
  return top(v, 'Угадай песню', sub, buzzTag(v)) + stack('ask', `<div class="card song"><i>♪</i>${card}<i>♫</i>${bulbs}</div>`);
}

function descriptionTask(v) {
  const sub = counter(v, 'Вопрос');
  const card = `<div class="card text">${esc(v.task.text)}</div>`;
  return v.phase === 'question'
    ? top(v, 'Что за кино?', sub, buzzTag(v)) + stack('ask', card, hintTag(v))
    : top(v, 'Что за кино?', sub, verdict(v)) + stack('solved', card, answerLine(v.answer));
}

function truthTask(v) {
  const invented = v.phase === 'answer' ? v.answer.invented : null;
  const cards = v.task.statements.map((text, i) => `<div class="card line${i === invented ? ' invented' : ''}"><b>${i + 1}</b><span>${esc(text)}</span>${i === invented ? '<em>выдумка ИИ</em>' : ''}</div>`);
  return top(v, 'Правда или ИИ?', counter(v, 'Вопрос'), v.phase === 'answer' ? verdict(v) : buzzTag(v)) + stack(
    v.phase === 'answer' ? 'truth solved-truth' : 'truth',
    ...cards,
    v.phase === 'answer' ? `<div class="card note">${esc(v.answer.note)}</div>` : '',
  );
}

const SPEED = { emoji: (v) => emojiTask(v, 'Эмодзи-шифр', counter(v, 'Вопрос')), humans: humansTask, songs: songTask, descriptions: descriptionTask, truth: truthTask };
const speed = (v) => SPEED[v.kind](v);

const countdown = (v) => {
  const left = Math.ceil(v.msLeft / 1000);
  return `<div class="card timer"><b data-countdown>${left}</b><span data-seconds>${seconds(left)}</span></div>`;
};

// One question of «100 к 1»: the listed answers, best first, and who gave each. They open one by one, the best last.
function boardScreen(v) {
  const { number, count: total, question, answers } = v.board;
  return `${top(v, '100 к 1', `${counter(v, 'Кон')}. Вопрос ${number} из ${total}`)}<div class="stack feud"><div class="card asked">${esc(question)}</div><ol class="answers">${
    answers.map(({ text, points: worth, by }, i) => `<li data-n="${i + 1}" style="--k:${answers.length - 1 - i}" class="card${by.length ? ' hit' : ''}${by.length > 5 ? ' many' : ''}"><p><b>${esc(text)}</b>${by.length ? `<span>${esc(names(v, by))}</span>` : ''}</p><em>${worth}</em></li>`).join('')
  }</ol></div>`;
}

function placesScreen(v) {
  return `${top(v, 'Итоги кона', counter(v, 'Кон'))}<ol class="stack places">${v.places.map(({ playerId, total, place, points: earned }) => `<li class="card${
    earned ? ' hit' : ''}"><b>${place}</b><p>${esc(nameOf(v, playerId))}</p><span>${total}</span><em>${earned ? `+${earned}` : ''}</em></li>`).join('')}</ol>`;
}

// A long list of names would not fit; the row already shows who plays.
const tied = (v) => (v.eligible.length > 3 ? `Играют ${v.eligible.length} из ${v.players.length}` : `Играют: ${esc(names(v, v.eligible))}`);
const tie = (v) => emojiTask(v, 'Решающий вопрос', tied(v));

// Picture reveal: the character, what was written, and who wrote it.
function revealed(v, say) {
  const { name, text, authorId } = v.reveal;
  const length = [...text].length;
  const size = length > 240 ? ' tiny' : length > 120 ? ' small' : '';
  return top(v, 'Похож?', counter(v, 'Картинка'), say) + stamp(v.task.picture, '') + stack(
    'reveal',
    `<p class="answer">${esc(name)}</p>`,
    `<div class="card desc${size}"><p>${esc(text)}</p><span>Автор: ${esc(nameOf(v, authorId))}</span></div>`,
  );
}

// Equal scores share a place; a player who lost the tie-break drops to second.
const rankIn = (v) => (p) => (v.winners.includes(p.id) ? 0 : Math.max(1, v.players.filter((o) => o.score > p.score).length));

// When each place on the podium opens, in seconds: the third first, a longer wait before the winner.
function opening(v) {
  const ranks = [...new Set(v.players.map(rankIn(v)))].filter((r) => r < 3).sort((a, b) => b - a);
  return Object.fromEntries(ranks.map((r, i) => [r, 0.8 + i * 1.4 + (r ? 0 : 0.8)]));
}
// How long phones keep the places to themselves while the shared screen opens them.
export const finalWait = (v) => opening(v)[0] * 1000;

function final(v) {
  const rank = rankIn(v);
  const opens = opening(v);
  const places = v.players.map((p, i) => ({ ...p, i, rank: rank(p) }))
    .sort((a, b) => a.rank - b.rank || b.score - a.score);
  const title = `${v.winners.length > 1 ? 'Побеждают' : 'Побеждает'} ${names(v, v.winners)}!`;
  const size = title.length > 100 ? ' huge' : title.length > 50 ? ' longest' : title.length > 30 ? ' longer' : title.length > 18 ? ' long' : '';
  // Places one to three stand on the podium, however many share them; everyone else in the usual row.
  const lead = places.filter((p) => p.rank < 3);
  const all = lead.length > 3;
  const rest = places.slice(lead.length);
  if (v.winners.length === 1) lead.splice(Math.floor(lead.length / 2), 0, lead.shift()); // the winner stands in the middle
  return `<div class="podium${rest.length ? ' over' : ''}" style="--win:${opens[0]}s"><h3 class="champion${size}" data-drum="И ${v.winners.length > 1 ? 'побеждают' : 'побеждает'}…"><span>${esc(title)}</span></h3><p class="farewell">${greeting()}</p><div class="pod${all ? ' all' : ''}">${
    lead.map((p) => `<div class="o${p.rank || v.winners.length > 3 ? '' : ' w'}" style="--at:${opens[p.rank]}s">${snowman(p.i, p.score, p.rank ? '' : 'up')}${sign(p.i, p.score, all ? nameLines(p.name) : esc(p.name))}<em class="step s${p.rank}">${p.rank + 1}</em></div>`).join('')
  }</div></div>${rest.length ? `<div class="rest strip" style="--n:${rest.length}">${
    rest.map((p) => `<div class="o">${snowman(p.i, p.score)}${sign(p.i, p.score, `<em>${p.rank + 1}.</em> ${nameLines(p.name)}`)}</div>`).join('')}</div>` : ''}`;
}

const SCREENS = {
  lobby: (v) => `${top(v, 'С Новым 2027 годом!', 'Новогодняя викторина', '', true)}<div class="card qr"><img src="/qr.svg" alt="QR-код для входа"></div><div class="card welcome"><p class="invite">Наведи камеру<br>и заходи в игру</p><p>Телефон должен быть в домашнем Wi-Fi</p></div><div class="tag ready">${
    v.players.length === 0 ? 'Ждём игроков' : v.players.length === SEATS ? `Все ${SEATS} мест заняты` : `В игре: ${v.players.length}. Есть ещё места`}</div>`,
  intro,
  question: speed,
  answer: speed,
  write: (v) => top(v, 'Опиши персонажа', cycle(v), doneOf(v, v.players.length)) + countdown(v),
  fill: (v) => top(v, '100 к 1', counter(v, 'Кон'), doneOf(v, v.players.length)) + countdown(v),
  check: (v) => top(v, '100 к 1', counter(v, 'Кон')) + stack('ask', '<div class="card song">Ведущий проверяет ответы</div>'),
  board: boardScreen,
  places: placesScreen,
  draw: (v) => `${top(v, v.drawing ? 'ИИ рисует…' : 'Картинки готовы!', cycle(v))}<div class="card easel${v.drawing ? ' busy' : ''}">${painting}</div><p class="centre status"><span class="tag">${v.drawing ? 'Снежная мастерская за работой' : 'Сейчас посмотрим, что вышло'}</span></p>`,
  guess: (v) => pictureTask(v, 'Кого описали?', buzzTag(v)),
  rate: (v) => revealed(v, doneOf(v, v.players.length - 1) + verdict(v)),
  // Alone, nobody was there to guess, so there is no verdict.
  rated: (v) => revealed(v, `<div class="tag gold">${esc(nameOf(v, v.reveal.authorId))}: +${points(v.reveal.points)}</div>${v.players.length === 1 ? '' : verdict(v)}`),
  break: (v) => `${top(v, 'Антракт!', `Впереди ещё ${{ 1: 'один раунд', 2: 'два раунда', 3: 'три раунда', 4: 'четыре раунда', 5: 'пять раундов', 6: 'шесть раундов' }[v.rounds - v.round - 1]}`)}<p class="centre olivier">Пора за оливье</p><p class="centre come-back"><span class="tag">Продолжим, когда все вернутся к столу</span></p>`,
  tie,
  tieAnswer: tie,
  final,
};

// miss: who has just answered wrong, from stage.js.
export const screenHtml = (view, miss = null) => (view.ambient ? '' : SCREENS[view.phase]({ ...view, miss }));

// --- Phone page ---

const PLACES = ['Первое место!', 'Второе место', 'Третье место', 'Четвёртое место'];

// data-status is read out by the page's live region.
const mySnowman = (v, mood) => `<div class="me">${snowman(seat(v, v.me.id), v.me.score, mood)}</div>`;
const header = (v) => `<header class="ph-head">${mySnowman(v, v.solvedBy === v.me.id || v.buzzedBy === v.me.id ? 'up' : v.me.isOut ? 'nap' : '')}<div><p class="ph-name">${esc(v.me.name)}</p><p class="ph-score">${points(v.me.score)}</p></div></header>`;
const foot = (text) => `<p class="ft">${text}</p>`;
const bigTitle = (text) => `<h1 class="ph-big" data-status>${text}</h1>`;
const picture = (v) => `<img class="ph-pic" src="/pic/${esc(v.task.picture)}" alt="Картинка">`;

function newcomer(v) {
  if (v.phase === 'lobby') {
    return `<form class="ph-join"><h1 class="ph-title"><label for="name">Как тебя зовут?</label></h1><input id="name" class="box" maxlength="12" autocomplete="off" enterkeyhint="go" aria-describedby="msg" required><button class="go">Войти в игру</button></form>`;
  }
  return `<h1 class="ph-title" data-status>Игра уже идёт</h1>${v.freeSeats.length
    ? v.freeSeats.map((p) => `<button class="go" type="button" data-claim="${esc(p.id)}">Я — ${esc(p.name)}</button>`).join('')
    : '<p class="ft">Свободных мест нет</p>'}`;
}

function buzzScreen(v) {
  const { me } = v;
  if (v.phase === 'tie' && !v.eligible.includes(me.id)) {
    return `${header(v)}${bigTitle('Решающий вопрос')}${foot(tied(v))}`;
  }
  let [cls, label, hint] = ['off', 'Подожди', v.task?.clip === null ? 'Сейчас включим песню' : ''];
  if (me.isAuthor) [label, hint] = ['Это твоя картинка', 'Не подсказывай!'];
  else if (me.isOut) [label, hint] = ['Пропускаешь этот вопрос', 'Ждём следующий'];
  else if (v.buzzedBy === me.id) [cls, label, hint] = ['mine', 'Отвечаешь ты!', 'Говори вслух'];
  else if (v.buzzedBy) label = `Отвечает ${esc(nameOf(v, v.buzzedBy))}`;
  else if (me.canBuzz) [cls, label, hint] = ['on', 'Знаю!', 'Жми, если знаешь'];
  // data-step makes each question a new button, and tells the server which one was tapped.
  return `${header(v)}<button type="button" class="bz ${cls}" data-status data-step="${v.step}"${cls === 'on' ? '' : ' disabled'}>${buzzerPad}<span>${label}</span></button>${foot(hint)}`;
}

function phoneAnswer(v) {
  const truth = v.kind === 'truth' && v.phase === 'answer';
  if (v.solvedBy === v.me.id) {
    return `${header(v)}<div class="got" data-status><p class="answer">${truth ? `Выдумка&nbsp;— номер ${v.answer.invented + 1}` : esc(v.answer)}</p><p class="ph-title">Верно!${v.phase === 'tieAnswer' ? '' : ` +${worth(v)}`}</p></div>${
      truth ? `<p class="ph-note">${esc(v.answer.note)}</p>` : ''}${foot('Смотри на большой экран')}`;
  }
  return `${header(v)}<div class="ph-answer" data-status><p>${truth ? `Выдумка — номер ${v.answer.invented + 1}` : `Ответ: ${esc(v.answer)}`}</p>${
    truth ? `<p class="ph-note">${esc(v.answer.note)}</p>` : ''}</div>${verdict(v, v.phase === 'tieAnswer' ? '' : undefined)}`;
}

// No score, time or draft in this HTML: it must stay the same while someone types.
// The box comes last: the keyboard covers whatever is below it.
function writing(v) {
  const { character, submitted } = v.me;
  if (submitted) return `${bigTitle('Отправлено')}${foot('Ждём остальных')}`;
  return `<p class="ph-score">Твой персонаж</p><h1 class="ph-title" data-status>${esc(character)}</h1><p class="ph-score">Не называй имя и фильм</p><div class="ph-bar"><p class="ph-time"><span class="sr-only">Осталось секунд: </span><b data-countdown></b></p><p class="ph-note">Время выйдет — отправим сами</p><button type="button" class="go" data-done>Готово</button></div><textarea class="box" data-step="${v.step}" maxlength="500" aria-label="Описание персонажа" placeholder="Внешность, одежда, цвета…"></textarea>`;
}

// As in writing, nothing here changes while someone types; the page itself puts the drafts back.
function filling(v) {
  if (v.me.submitted) return `${bigTitle('Отправлено')}${foot('Ждём остальных')}`;
  return `<div class="ph-bar"><p class="ph-time"><span class="sr-only">Осталось секунд: </span><b data-countdown></b></p><p class="ph-note">Время выйдет — отправим сами</p><button type="button" class="go" data-done>Готово</button></div><div class="ph-form" data-step="${v.step}">${
    v.me.questions.map((question, i) => `<label for="answer${i}">${esc(question)}</label><input id="answer${i}" class="box" maxlength="40" autocomplete="off" enterkeyhint="${i + 1 < v.me.questions.length ? 'next' : 'done'}">`).join('')}</div>`;
}

function placed(v) {
  const { place, total, points: earned } = v.places.find((p) => p.playerId === v.me.id);
  return `${header(v)}<div class="ph-answer"><p>${PLACES[place - 1] ?? `${place}-е место`}</p><p class="ph-score">За ответы: ${total}</p></div>${
    bigTitle(earned ? `+${points(earned)}` : 'В этот раз без очков')}${foot('Смотри на большой экран')}`;
}

function rating(v) {
  const { me } = v;
  if (me.isAuthor) return `${bigTitle('Твою картинку оценивают')}${foot('Остальные ставят оценку')}`;
  if (me.rated) return `${bigTitle('Оценка принята')}${foot('Ждём остальных')}`;
  return `<h1 class="ph-question" data-status>Похож? Это ${esc(v.reveal.name)}</h1>${picture(v)}<div class="rate" role="group" aria-label="Оценка от 1 до 5">${
    [1, 2, 3, 4, 5].map((n) => `<button type="button" data-value="${n}" aria-pressed="false">${n}</button>`).join('')
  }</div><p class="scale"><span>1 — совсем нет</span><span>5 — вылитый</span></p><button type="button" class="go" data-rate="${v.step}" disabled>Оценить</button>`;
}

function rated(v) {
  const { authorId, name, points: earned } = v.reveal;
  const who = authorId === v.me.id ? 'Тебе' : esc(nameOf(v, authorId));
  return `${header(v)}<div class="ph-answer"><p>${esc(name)}</p></div>${bigTitle(`${who}: +${points(earned)}`)}${foot('Смотри на большой экран')}`;
}

const PHONE = {
  lobby: (v) => `<div class="mine-big">${mySnowman(v, 'up')}<p class="ph-name">${esc(v.me.name)}</p></div>${bigTitle('Ты в игре!')}<p class="ph-note">Это твой снеговик: он растёт вместе с очками. Отключи автоблокировку экрана, чтобы телефон не заснул</p>${foot('Ждём остальных. Смотри на большой экран')}`,
  intro: (v) => `${header(v)}<p class="ph-score">${roundOf(v)}</p>${bigTitle(INTROS[v.kind].title)}${foot('Правила — на большом экране')}`,
  question: buzzScreen,
  guess: buzzScreen,
  tie: buzzScreen,
  answer: phoneAnswer,
  tieAnswer: phoneAnswer,
  write: writing,
  draw: (v) => (v.me.character ? writing(v) : `${header(v)}${v.me.empty ? `${bigTitle('В этот раз без картинки')}<p class="ph-note">Описание осталось пустым</p>` : bigTitle(v.drawing ? 'ИИ рисует…' : 'Картинки готовы!')}${foot('Смотри на большой экран')}`),
  fill: filling,
  check: (v) => `${header(v)}${bigTitle('Ведущий проверяет ответы')}${foot('Скоро узнаем, что популярнее')}`,
  board: (v) => `${header(v)}${bigTitle('Смотри на большой экран')}${foot(`Вопрос ${v.board.number} из ${v.board.count}`)}`,
  places: placed,
  rate: rating,
  rated,
  break: (v) => `${header(v)}${bigTitle('Антракт!')}${foot('Не закрывай страницу')}`,
  // hush: the shared screen is still opening the places
  final: (v) => (v.hush ? `${header(v)}${bigTitle('Кто победит?')}${foot('Смотри на большой экран')}` : `<div class="mine-big">${mySnowman(v, v.me.place === 1 ? 'up' : '')}<p class="ph-name">${esc(v.me.name)}</p></div>${bigTitle(PLACES[v.me.place - 1] ?? `${v.me.place}-е место`)}<p class="ph-score">из ${v.players.length} ${plural.select(v.players.length) === 'one' ? 'игрока' : 'игроков'}<span class="sr-only">, ${points(v.me.score)}</span></p>${foot(greeting())}`),
};

export const phoneHtml = (view) => (view.me ? PHONE[view.phase](view) : newcomer(view));

// --- Host page: English, with the players' and films' Russian text ---

const ROUND_NAMES = {
  emoji: 'Emoji Cipher', humans: 'Characters as Humans', describe: 'Describe It to the AI',
  songs: 'Guess the Song', descriptions: 'Funny Descriptions', feud: '«100 к 1»', truth: 'Truth or AI', break: 'Break',
};
const STATUS = { pending: 'drawing…', ready: 'picture ready', failed: 'picture failed', rewriting: 'rewriting…', skipped: 'skipped, +3', empty: 'no description, 0' };
// What the codes from Gemini and from our server mean. A code missing here is shown as it is.
const REASONS = new Map(Object.entries({
  'Blocked: unsafe content': ['safety', 'content_blocked'],
  'Blocked: prohibited content': ['prohibited_content'],
  'Blocked: forbidden word': ['blocklist'],
  'Blocked: personal data': ['spii'],
  'Blocked: too close to existing work': ['recitation', 'image_recitation'],
  'Blocked: unsupported language': ['language'],
  'Blocked: unsafe image': ['image_safety'],
  'Blocked: prohibited image': ['image_prohibited_content'],
  'Blocked: image problem': ['image_other'],
  'Gemini returned no picture': ['no_image', 'no_picture'],
  'Rate limit or quota': ['quota_exceeded', 'rate_limit_exceeded', 'too_many_requests'],
  'API key or billing problem': ['authentication', 'permission_denied', 'payment_required'],
  'GEMINI_API_KEY is missing': ['missing_key'],
  'Took too long': ['time_limit', 'deadline_exceeded'],
  'No connection to Gemini': ['network_error'],
  'Unusable picture file': ['bad_file'],
}).flatMap(([text, codes]) => codes.map((code) => [code, `${text} (${code})`])));
const why = (code) => (code ? `<p class="why">${esc(REASONS.get(code) ?? code)}</p>` : '');

// Every host action is a button that carries what the server needs.
const button = (type, label, { step, player, delta, value, group, kind, pressed, cls = '', confirm, disabled, aria } = {}) => `<button type="button"${cls ? ` class="${cls}"` : ''} data-act="${type}"${
  step === undefined ? '' : ` data-step="${step}"`}${player ? ` data-player="${esc(player)}"` : ''}${delta ? ` data-delta="${delta}"` : ''}${
  value === undefined ? '' : ` data-value="${value}"`}${group === undefined ? '' : ` data-group="${group}"`}${kind ? ` data-kind="${kind}"` : ''}${
  pressed === undefined ? '' : ` aria-pressed="${pressed}"`}${confirm ? ` data-confirm="${esc(confirm)}"` : ''}${aria ? ` aria-label="${esc(aria)}"` : ''}${disabled ? ' disabled' : ''}>${label}</button>`;

function hostTask(v) {
  const { task, answer } = v;
  if (!task) return '';
  if (task.statements) {
    return `<ol lang="ru">${task.statements.map((t, i) => `<li${i === answer.invented ? ' class="invented"' : ''}>${esc(t)}</li>`).join('')}</ol><p class="ans">Invented: number ${answer.invented + 1}<br><span lang="ru">${esc(answer.note)}</span></p>`;
  }
  const shown = task.emojis ? `<p class="emoji">${esc(task.emojis)}</p>`
    : task.picture ? `<img class="pic" src="/pic/${esc(task.picture)}" alt="The picture on the screen">`
      : task.text ? `<p class="said" lang="ru">${esc(task.text)}</p>` : '';
  return `${shown}<p class="ans">Answer: <b lang="ru">${esc(answer)}</b>${
    v.hint ? `<br>Hint${v.hintShown ? ' (on screen)' : ''}: <span lang="ru">${esc(v.hint)}</span>` : ''}</p>`;
}

function entryList(v) {
  if (!v.entries) return '';
  // While drawing, failed pictures come first, so Try again and Skip are not buried among 12.
  const entries = v.phase === 'draw' ? [...v.entries].sort((a, b) => (b.status === 'failed') - (a.status === 'failed')) : v.entries;
  return `<ul class="entries">${entries.map((e) => {
    const status = v.phase === 'write' ? (e.submitted ? 'sent' : 'writing…') : STATUS[e.status];
    const failed = v.phase === 'draw' && e.status === 'failed';
    return `<li><p><b>${esc(nameOf(v, e.playerId))}</b> · <span lang="ru">${esc(e.character)}</span> · <em>${status}</em></p><p class="said" lang="ru">${esc(e.text)}</p>${
      failed ? `${why(e.reason)}<p class="btns">${button('retryPicture', 'Try again', { player: e.playerId })}${button('skipPicture', 'Skip (+3 points)', { player: e.playerId })}${
      button('rewriteSame', 'Rewrite: same character', { player: e.playerId })}${button('rewriteNew', 'Rewrite: new character', { player: e.playerId, disabled: !v.freeCharacters })}</p>` : ''}</li>`;
  }).join('')}</ul>`;
}

const PICTURE_COST = 0.03;
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function cycleSetup(v) {
  const { chosen, suggested, max, value, characters } = v.setup;
  const players = v.players.length;
  const needs = (n) => `${count(n, 'cycle')} need${n === 1 ? 's' : ''} ${n * players} characters; the list has ${characters}.`;
  let note = chosen === null ? `Suggested for ${count(players, 'player')}.` : `Your choice. Suggested: ${suggested}.`;
  if (chosen > max) note = `Lowered from ${chosen} to ${value}: ${needs(chosen)}`;
  else if (max < 3) note += ` ${needs(max + 1)}`;
  return `<h2>${ROUND_NAMES.describe}: cycles</h2><p>How many times each player describes a character</p><div class="seg" role="group" aria-label="${ROUND_NAMES.describe}: cycles">${
    [1, 2, 3].map((n) => `<button type="button" data-act="setCycles" data-value="${n}" aria-pressed="${n === value}"${n > max ? ' disabled' : ''}>${n}</button>`).join('')
  }</div><p><b>${count(players * value, 'picture')}</b>, about $${(players * value * PICTURE_COST).toFixed(2)}</p><p>${note}</p>`;
}

function roundSetup({ plan }) {
  const active = plan.filter((r) => r.on && r.available);
  const played = active.filter((r) => r.kind !== 'break');
  return `<h2>Rounds and break</h2><ul class="plan">${plan.map((r, i) => {
    const { kind, on, available } = r;
    const name = ROUND_NAMES[kind];
    const number = played.indexOf(r) + 1;
    const at = active.indexOf(r);
    const pause = kind === 'break' && at > 0 && at < active.length - 1;
    const note = kind === 'break' ? (on && !pause ? ' (skipped: needs a round before and after it)' : '')
      : available ? '' : ` (no ${kind === 'songs' ? 'songs' : 'questions'})`;
    return `<li${number || pause ? '' : ' class="off"'}><span>${number ? `${number}.` : pause ? '•' : '–'} ${name}${note}</span>${
      button('moveRound', '↑', { kind, delta: -1, disabled: i === 0, aria: `Move ${name} up` })}${
      button('moveRound', '↓', { kind, delta: 1, disabled: i === plan.length - 1, aria: `Move ${name} down` })}${
      button('toggleRound', on && available ? 'On' : 'Off', { kind, pressed: on && available, disabled: !available || (number > 0 && played.length === 1), aria: kind === 'break' ? 'Take a break' : `Play ${name}` })}</li>`;
  }).join('')}</ul>`;
}

function hostLobby(v) {
  // The rounds and cycles come before the QR code, so they are seen without scrolling before Start.
  const { ignoredSongs, plan } = v.setup;
  const isOn = (kind) => plan.some((r) => r.kind === kind && r.on);
  return `<p>Joined: <b>${v.players.length} of ${SEATS}</b></p>${roundSetup(v.setup)}${isOn('describe') ? cycleSetup(v) : ''}${
    isOn('songs') ? `<h2>Songs</h2><p>${v.songs ? `Songs: <b>${v.songs}</b>` : 'No songs: the round will be skipped'}</p>` : ''}${
    ignoredSongs.length ? `<p class="why">Cannot use: ${ignoredSongs.map(esc).join(', ')}</p>` : ''}<p>Phones open <b>${esc(v.phoneUrl)}</b></p><img class="join-qr" src="/qr.svg" alt="QR code of the phone address">`;
}

// Answers the game could not match, or matched only through a typo. One tap says what each means.
function sorting(v) {
  if (!v.form.length) return '<p class="big">Nothing to sort.</p>';
  return `<p>Tap what each answer means, or 0. Anything left unsorted counts as 0.</p>${v.form.map(({ question, answers, groups }) => `<h2 lang="ru">${esc(question)}</h2><ul class="entries">${groups.map((g) => {
    const pick = (label, value, pressed) => button('sortAnswer', label, { step: v.step, group: g.index, value, pressed });
    return `<li><p class="said" lang="ru"><b>${esc(g.text)}</b></p><p>${g.by.map((id) => esc(nameOf(v, id))).join(', ')}${
      g.match === 'typo' ? ' · <em>matched as a typo</em>' : g.sorted ? '' : ' · <em>not sorted</em>'}</p><p class="btns" lang="ru">${
      answers.map((text, i) => pick(esc(text), i, g.answer === i)).join('')}${pick('0', -1, g.sorted && g.answer === null)}</p></li>`;
  }).join('')}</ul>`).join('')}`;
}

const hostBoard = (v) => `<p class="big" lang="ru">${esc(v.board.question)}</p><ol lang="ru">${v.board.answers.map((a) => `<li>${esc(a.text)}: ${a.points}${
  a.by.length ? ` · ${a.by.map((id) => esc(nameOf(v, id))).join(', ')}` : ''}</li>`).join('')}</ol>`;
const hostPlaces = (v) => `<ul class="entries">${v.places.map((p) => `<li>${p.place}. ${esc(nameOf(v, p.playerId))}: ${p.total}${p.points ? `, <b>+${p.points}</b>` : ''}</li>`).join('')}</ul>`;

function hostBody(v) {
  if (v.phase === 'lobby') return hostLobby(v);
  if (v.phase === 'intro') return `<p>Players see these rules. Read them out if you like:</p><ol lang="ru">${INTROS[v.kind].rules.map((text) => `<li>${text}</li>`).join('')}</ol>`;
  if (v.phase === 'write') return `<p class="big"><b data-countdown></b> s left</p>${entryList(v)}`;
  if (v.phase === 'draw') return entryList(v);
  if (v.phase === 'fill') return `<p class="big"><b data-countdown></b> s left</p><p>Sent: ${v.finished.length ? v.finished.map((id) => esc(nameOf(v, id))).join(', ') : 'nobody yet'}</p>`;
  if (v.phase === 'check') return sorting(v);
  if (v.phase === 'board') return hostBoard(v);
  if (v.phase === 'places') return hostPlaces(v);
  if (v.phase === 'break') return '<p class="big">Time for a break.</p>';
  if (v.phase === 'final') return `<p class="big">Winner: ${esc(v.winners.map((id) => nameOf(v, id)).join(', '))}</p>`;

  const buzzing = ['question', 'guess', 'tie'].includes(v.phase);
  const out = [];
  // The describer is the one whose secret character is the answer.
  const describer = v.phase === 'guess' && v.entries?.find((e) => e.character === v.answer);
  if (describer) out.push(`<p>Described by ${esc(nameOf(v, describer.playerId))}:</p><p class="said" lang="ru">${esc(describer.text)}</p>`);
  out.push(hostTask(v));
  if (v.song) out.push('<div data-player></div>'); // host.html puts the player here
  if (buzzing) {
    out.push(`<p><b data-elapsed></b> s elapsed</p>${
      v.out.length ? `<p>Out: ${v.out.map((id) => esc(nameOf(v, id))).join(', ')}</p>` : ''}`);
  }
  if (v.phase === 'rate') out.push(`<p class="big">Rated: ${v.finished?.length ? v.finished.map((id) => esc(nameOf(v, id))).join(', ') : 'nobody yet'}</p>`);
  if (v.phase === 'rated') out.push(`<p class="big">${esc(nameOf(v, v.reveal.authorId))}: +${v.reveal.points}</p>`);
  return out.join('') + entryList(v);
}

// Who buzzed or got it, on the bar itself: the judge must see the name beside Correct and Wrong.
function nowLine(v) {
  let text;
  if (['question', 'guess', 'tie'].includes(v.phase)) text = v.buzzedBy ? `${esc(nameOf(v, v.buzzedBy))} buzzed first` : 'Nobody has buzzed';
  else if (v.solvedBy) text = `Correct: ${esc(nameOf(v, v.solvedBy))}`;
  else if (['answer', 'tieAnswer'].includes(v.phase) || (['rate', 'rated'].includes(v.phase) && v.players.length > 1)) text = 'Nobody got it';
  if (!text) return '';
  return `<div class="now"><b aria-live="polite">${text}</b>${v.undo ? button('undo', `Undo: ${esc(nameOf(v, v.undo.playerId))} ${v.undo.type}`, { step: v.step }) : ''}</div>`;
}

// A bar fixed to the bottom, two rows of three. Each button has its own column, so none ever
// appears where a different one was.
function actionBar(v) {
  const { step } = v;
  const buzzing = ['question', 'guess', 'tie'].includes(v.phase);
  const gap = '<span></span>';
  const hint = v.phase === 'question' && v.hint
    ? button('hint', v.hintShown ? 'Hint shown' : 'Show hint', { step, disabled: v.hintShown }) : gap;
  // In the song round these two take the columns of the hint and of Close rating.
  const asked = v.phase === 'question' && v.kind === 'songs';
  const level = v.clipLevel ?? -1;
  const longest = level === CLIPS.length - 1;
  const longer = asked && button('play', level < 0 ? `Play ${CLIPS[0]} s` : longest ? 'Longest clip' : `Longer: ${CLIPS[level + 1]} s`, {
    step, value: longest ? level : level + 1, disabled: longest || Boolean(v.buzzedBy),
  });
  const replay = asked && level >= 0 && button('play', `Replay ${CLIPS[level]} s`, { step, value: level, disabled: Boolean(v.buzzedBy) });
  const show = buzzing ? button('reveal', 'Show answer', { step }) : gap;
  const close = v.phase === 'rate' ? button('closeRating', 'Close rating', { step }) : gap;
  const judge = (type, label, cls) => (buzzing && v.buzzedBy ? button(type, label, { step, player: v.buzzedBy, cls }) : gap);
  const truth = v.kind === 'truth' && v.phase === 'question';
  let main = gap;
  if (v.ambient) main = button('showLobby', 'Show QR code', { cls: 'next' });
  else if (v.phase === 'lobby') main = button('start', `Start (${v.players.length} joined)`, { cls: 'next', disabled: !v.players.length });
  else if (v.next) main = button('next', esc(v.next), { step, cls: 'next' });
  return `<div class="bar"><p class="msg" role="alert"></p>${nowLine(v)}<div class="minor">${longer || hint}${show}${replay || close}</div><div class="main">${judge('correct', `Correct, +${truth ? 2 : 1}`, 'yes')}${judge('wrong', truth ? 'Wrong, −1' : 'Wrong', 'no')}${main}</div></div>`;
}

// The server pushes the new view before it answers, so a second click can land on a button that
// has only just appeared. Taps wait until the bar has been still for a moment.
export function barGuard(ms = 600) {
  let shown;
  let since = 0;
  return {
    see(key, now) {
      if (key !== shown) [shown, since] = [key, now];
    },
    ready: (now) => now - since >= ms,
  };
}

function scores(v) {
  return `<section class="scores"><h2>Scores</h2><table>${v.players.map((p) => `<tr><th scope="row">${esc(p.name)}</th><td>${p.score}</td><td>${
    button('adjust', '−', { player: p.id, delta: -1, aria: `One point less for ${p.name}` })}${
    button('adjust', '+', { player: p.id, delta: 1, aria: `One point more for ${p.name}` })}</td><td>${
    button('freeSeat', 'Free seat', { player: p.id, confirm: `Free the seat of ${p.name}? Their phone will be signed out.` })}</td></tr>`).join('')}</table>${
    button('newGame', 'New game', { cls: 'no', confirm: 'Start a new game? All scores go back to zero.' })}</section>`;
}

function hostTitle(v) {
  if (v.phase === 'lobby') return 'Lobby';
  if (v.phase === 'final') return 'Final';
  if (v.phase === 'break') return 'Break';
  if (v.phase === 'tie' || v.phase === 'tieAnswer') return 'Tie-breaker';
  const number = v.itemCount ? `, ${{ describe: 'picture', songs: 'song', feud: 'heat' }[v.kind] ?? 'question'} ${v.item + 1} of ${v.itemCount}` : '';
  return `Round ${v.round + 1} of ${v.rounds}: ${ROUND_NAMES[v.kind]}${v.cycle === null ? '' : `, cycle ${v.cycle + 1} of ${v.cycles}`}${number}`;
}

const skipRound = (v) => (v.skip ? `<p>${button('skipRound', `Skip to ${esc(v.skip)}`, {
  step: v.step, confirm: `Leave this round now and go to ${v.skip}? All scores are kept.`,
})}</p>` : '');

export const hostHtml = (v) => `<section class="play"><h1>${hostTitle(v)}</h1>${skipRound(v)}${hostBody(v)}</section>${scores(v)}${actionBar(v)}`;
