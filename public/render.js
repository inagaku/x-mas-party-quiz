// View to HTML, as pure functions. Runs in the browser and in Node tests, so no imports.

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

const plural = new Intl.PluralRules('ru');
const list = new Intl.ListFormat('ru');
export const points = (n) => `${n} ${{ one: 'очко', few: 'очка' }[plural.select(n)] ?? 'очков'}`;
export const seconds = (n) => ({ one: 'секунда осталась', few: 'секунды осталось' }[plural.select(n)] ?? 'секунд осталось');

// --- Parts shared by the screen, phone and host pages ---

const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-170L38-105H22L56-50H34L74 10H-74L-34-50H-56L-22-105H-38Z" fill="#0b4f4a"/><path d="M0-170L15-144Q0-134-15-144ZM-34-50L0-62 34-50Q0-34-34-50Z" fill="#fff"/></g>`;
const flakes = Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 137) % 960}" cy="${(i * 89) % 520}" r="${1.5 + (i % 3)}"/>`).join('');

// The shared screen's snowy night. The moon shows in Round 2 only.
export const scenery = `<svg class="bg" viewBox="0 0 960 540" aria-hidden="true"><circle class="moon" cx="880" cy="215" r="46" fill="#ffe7a3"/><path d="M0 440Q200 380 430 430T960 400V540H0Z" fill="#7fb4dc"/>${tree(30, 492, 0.8)}${tree(935, 486, 1)}${tree(868, 492, 0.6)}<path d="M0 492Q260 440 540 488T960 466V540H0Z" fill="#fff"/><g class="fl" fill="#fff">${flakes}</g></svg>`;

// A long name breaks into two halves (at a space if there is one) to stay inside its bauble.
const nameLines = (name) => {
  const chars = [...name];
  if (chars.length <= 7) return esc(name);
  const half = Math.ceil(chars.length / 2);
  const spaces = chars.flatMap((c, i) => (c === ' ' && i <= 7 && chars.length - i - 1 <= 7 ? [i] : []));
  const cut = spaces[0] ?? half;
  return `${esc(chars.slice(0, cut).join(''))}<br>${esc(chars.slice(cut).join(''))}`;
};
const longName = (name) => ([...name].length > 7 ? ' long' : '');

// Colours follow join order: red, gold, green, white (classes c0 to c3).
const baubles = (players, ticks = false) => players.map((p, i) => `<div class="ball c${i} b${i}${longName(p.name)}"><b>${ticks ? '✓' : p.score}</b><span>${nameLines(p.name)}</span></div>`).join('');

// --- Shared screen ---

const nameOf = (v, id) => v.players.find((p) => p.id === id)?.name ?? '';
const names = (v, ids) => list.format(ids.map((id) => nameOf(v, id)));
const top = (v, title, sub, ticks) => `${baubles(v.players, ticks)}<h3>${title}</h3><p class="sub">${sub}</p>`;
const buzzTag = (v) => (v.buzzedBy ? `<div class="tag">Отвечает ${esc(nameOf(v, v.buzzedBy))}</div>` : '');
const hintTag = (v) => (v.hint ? `<div class="tag gold">Подсказка: ${esc(v.hint)}</div>` : '');
// The tie-breaker decides first place and adds no point.
const verdict = (v, plus = ', +1') => (v.solvedBy
  ? `<div class="tag green">Верно: ${esc(nameOf(v, v.solvedBy))}${plus}</div>`
  : '<div class="tag">Никто не угадал</div>');
const stack = (cls, ...parts) => `<div class="stack ${cls}">${parts.join('')}</div>`;
const answerLine = (text) => `<p class="answer">${esc(text)}</p>`;
const stamp = (id, cls) => `<div class="stamp ${cls}"><img src="/pic/${esc(id)}" alt="Картинка"></div>`;
const counter = (v, word) => `Раунд ${v.round + 1}. ${word} ${v.item + 1} из ${v.itemCount}`;
const cycle = (v) => `Раунд 3. Круг ${v.cycle + 1} из 2`;

function emojiTask(v, title, sub) {
  const card = `<div class="card emojis">${esc(v.task.emojis)}</div>`;
  if (v.phase === 'question' || v.phase === 'tie') {
    return top(v, title, sub) + stack('ask', card, buzzTag(v), hintTag(v));
  }
  return top(v, title, sub) + stack('solved', card, answerLine(v.answer), verdict(v, v.phase === 'tieAnswer' ? '' : undefined));
}

// Round 2 has its own layout: option A of the look-and-feel mockup.
function humansTask(v) {
  const asked = v.phase === 'question';
  return `<div class="r2">${baubles(v.players)}${stamp(v.task.picture, 'big')}<h3>Кто это?</h3><p class="sub">${counter(v, 'Картинка')}</p>${
    stack('side', ...(asked ? [buzzTag(v), hintTag(v)] : [answerLine(v.answer), verdict(v)]))}</div>`;
}

function descriptionTask(v) {
  const sub = counter(v, 'Вопрос');
  const card = `<div class="card text">${esc(v.task.text)}</div>`;
  return top(v, 'Что за кино?', sub) + (v.phase === 'question'
    ? stack('ask text-ask', card, buzzTag(v))
    : stack('solved', card, answerLine(v.answer), verdict(v)));
}

function truthTask(v) {
  const invented = v.phase === 'answer' ? v.answer.invented : null;
  const cards = v.task.statements.map((text, i) => `<div class="card line${i === invented ? ' invented' : ''}"><b>${i + 1}</b><span>${esc(text)}</span>${i === invented ? '<em>выдумка ИИ</em>' : ''}</div>`);
  return top(v, 'Правда или ИИ?', counter(v, 'Вопрос')) + stack(
    v.phase === 'answer' ? 'truth solved-truth' : 'truth',
    ...cards,
    ...(v.phase === 'answer' ? [`<div class="card note">${esc(v.answer.note)}</div>`, verdict(v)] : [buzzTag(v)]),
  );
}

const SPEED = { 0: (v) => emojiTask(v, 'Эмодзи-шифр', counter(v, 'Вопрос')), 1: humansTask, 3: descriptionTask, 4: truthTask };
const speed = (v) => SPEED[v.round](v);

const tiedNames = (v) => {
  const best = Math.max(...v.players.map((p) => p.score));
  return esc(list.format(v.players.filter((p) => p.score === best).map((p) => p.name)));
};
const tie = (v) => emojiTask(v, 'Решающий вопрос', tiedNames(v));

// Picture reveal: the character, what was written, and who wrote it.
function revealed(v, ...below) {
  const { name, text, authorId } = v.reveal;
  const length = [...text].length;
  const size = length > 300 ? ' tiny' : length > 150 ? ' small' : '';
  return top(v, 'Похож?', counter({ ...v, round: 2 }, 'Картинка')) + stamp(v.task.picture, '') + stack(
    'reveal',
    `<p class="who">${esc(name)}</p>`,
    `<div class="card desc${size}"><p>${esc(text)}</p><span>Автор: ${esc(nameOf(v, authorId))}</span></div>`,
    `<div class="row">${below.join('')}</div>`,
  );
}

const PLACE_SIZES = [17, 13, 12, 11];

function final(v) {
  // Equal scores share a size; a player who lost the tie-break drops to second.
  const rank = (p) => (v.winners.includes(p.id) ? 0 : Math.max(1, v.players.filter((o) => o.score > p.score).length));
  const places = v.players.map((p, i) => ({ ...p, i, rank: rank(p) }))
    .sort((a, b) => a.rank - b.rank || b.score - a.score);
  const title = `${v.winners.length > 1 ? 'Побеждают' : 'Побеждает'} ${names(v, v.winners)}!`;
  const size = title.length > 50 ? ' longest' : title.length > 30 ? ' longer' : title.length > 18 ? ' long' : '';
  return `<h3 class="champion${size}">${esc(title)}</h3><div class="places">${
    places.map((p) => `<div class="place c${p.i}${longName(p.name)}" style="--z:${PLACE_SIZES[p.rank]}"><b>${p.score}</b><span>${nameLines(p.name)}</span></div>`).join('')
  }</div><p class="centre farewell">С наступающим!</p>`;
}

const SCREENS = {
  lobby: (v) => `${top(v, 'С Новым годом!', 'Новогодняя викторина', true)}<div class="card qr"><img src="/qr.svg" alt="QR-код для входа"></div><p class="invite">Наведи камеру<br>и заходи в игру</p><p class="wifi">Телефон должен быть в домашнем Wi-Fi</p><div class="tag ready">${
    v.players.length === 4 ? 'Все в сборе!' : `Ждём игроков: ${v.players.length} из 4`}</div>`,
  question: speed,
  answer: speed,
  write: (v) => {
    const left = Math.ceil(v.msLeft / 1000);
    return `${top(v, 'Опиши персонажа', cycle(v))}<div class="card timer"><b data-countdown>${left}</b><span data-seconds>${seconds(left)}</span></div>${
      v.finished.length ? `<p class="centre done">Готово: ${esc(v.finished.map((id) => nameOf(v, id)).join(', '))}</p>` : ''}`;
  },
  draw: (v) => `${top(v, 'ИИ рисует…', cycle(v))}<div class="card easel${v.drawing ? ' busy' : ''}"><i>❄</i><i>❄</i><i>❄</i></div><p class="centre status">${v.drawing ? 'Снежная мастерская за работой' : 'Картинки готовы!'}</p>`,
  guess: (v) => `${top(v, 'Кого описали?', counter({ ...v, round: 2 }, 'Картинка'))}${stamp(v.task.picture, '')}<p class="ask-who">Кто узнает<br>персонажа?</p><div class="buzz-guess">${buzzTag(v)}</div>`,
  rate: (v) => revealed(v, verdict(v), v.finished.length ? `<div class="tag info">Оценили: ${esc(v.finished.map((id) => nameOf(v, id)).join(', '))}</div>` : ''),
  rated: (v) => revealed(v, verdict(v), `<div class="tag gold">${esc(nameOf(v, v.reveal.authorId))}: +${points(v.reveal.points)}</div>`),
  break: (v) => `${top(v, 'Антракт!', 'Впереди ещё два раунда')}<p class="centre olivier">Пора за оливье</p><p class="centre come-back">Продолжим, когда все вернутся к столу</p>`,
  tie,
  tieAnswer: tie,
  final,
};

export const screenHtml = (view) => SCREENS[view.phase](view);
