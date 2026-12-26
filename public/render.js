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

// Christmas Berlin at night, for the shared screen. Each building starts at x = 0 and stands on y = 500.
// Calm, muted walls, dark enough for the lit windows and the snow to show.
const windows = (x, y, cols, rows, dx = 13, dy = 17) => Array.from({ length: cols * rows }, (_, i) => (
  (i * 7 + y) % 3 ? `<rect x="${x + (i % cols) * dx}" y="${y + Math.floor(i / cols) * dy}" width="5" height="8"/>` : '')).join('');
const house = (top, w, colour) => `<path d="M0 500V${top}L${w / 2} ${top - 20}L${w} ${top}V500Z" fill="${colour}"/><path d="M-3 ${top + 2}L${w / 2} ${top - 22}L${w + 3} ${top + 2}" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><g fill="#ffd98a">${windows(9, top + 14, Math.floor((w - 9) / 13), 4)}</g>`;
const reichstag = `<g><path d="M0 500V420H16V408H34V420H72V414L95 400 118 414V420H156V408H174V420H190V500Z" fill="#857c72"/><path d="M69 404A26 30 0 0 1 121 404Z" fill="#f6dcc0"/><path d="M95 374V404M82 378Q74 390 75 404M108 378Q116 390 115 404M72 391H118" fill="none" stroke="#857c72" stroke-width="2"/><path d="M16 407H34M156 407H174M70 414L95 399 120 414M0 419H16M34 419H70M120 419H156M174 419H190" fill="none" stroke="#fff" stroke-width="4"/><g fill="#ffd98a">${windows(10, 432, 4, 3, 14, 18)}${windows(132, 432, 4, 3, 14, 18)}</g><path d="M74 500V424M84 500V424M95 500V424M106 500V424M116 500V424" stroke="#aba296" stroke-width="4"/></g>`;
const gate = '<g><path d="M4 402H212V500H4Z" fill="#ffd98a" opacity=".3"/><path d="M0 382H216V404H0ZM40 364H176V382H40ZM4 404H20V500H4ZM40 404H56V500H40ZM76 404H90V500H76ZM126 404H140V500H126ZM160 404H176V500H160ZM196 404H212V500H196Z" fill="#a8937a"/><path d="M78 366V354L72 350 77 342 86 348V366ZM92 366V351L86 347 91 339 100 345V366ZM116 366V345L125 339 130 347 124 351V366ZM130 366V348L139 342 144 350 138 354V366ZM103 366V344H113V366Z" fill="#5d8074"/><circle cx="108" cy="338" r="5" fill="#5d8074"/><path d="M108 334V322M102 326H114" stroke="#5d8074" stroke-width="3"/><path d="M0 381H40M176 381H216M40 363H72M144 363H176" stroke="#fff" stroke-width="5"/></g>';
const dom = `<g><path d="M0 500V428H140V500ZM8 428V404H34V428ZM106 428V404H132V428ZM40 428V398H100V428Z" fill="#77747a"/><path d="M38 398Q40 352 70 348 100 352 102 398ZM8 404Q9 384 21 382 33 384 34 404ZM106 404Q107 384 119 382 131 384 132 404Z" fill="#2f8076"/><path d="M64 348V336H76V348ZM70 336V318M64 324H76M21 382V372M119 382V372" fill="#ffd98a" stroke="#ffd98a" stroke-width="3"/><path d="M50 362Q58 349 70 348 82 349 90 362M13 389Q21 380 29 389M111 389Q119 380 127 389M0 427H8M34 427H40M100 427H106M132 427H140" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><g fill="#ffd98a">${windows(12, 440, 9, 2, 14, 20)}</g></g>`;
const tvTower = '<g transform="translate(916 0)"><path d="M-9 500L-4 262H4L9 500Z" fill="#ecd9d3"/><path d="M-1.5 232V150H1.5V232Z" fill="#fff"/><path d="M0 162V174M0 186V198" stroke="#c5202b" stroke-width="4"/><circle cy="250" r="20" fill="#fff4ec"/><path d="M-20 250H20" stroke="#6d0d17" stroke-width="5"/><path d="M-17 250H17" stroke="#ffd98a" stroke-width="3" stroke-dasharray="4 3"/><path d="M-13 236Q0 226 13 236" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>';
const stall = (x) => `<g transform="translate(${x} 0)"><path d="M4 505V474H52V505Z" fill="#6b3a1e"/><path d="M9 478H47V492H9Z" fill="#ffd98a"/><path d="M-2 476L8 456H48L58 476Z" fill="#c5202b"/><path d="M10 476L15 456H22L20 476ZM36 476L34 456H41L46 476Z" fill="#fff"/><path d="M8 455H48" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>`;
const lights = [[-8, -108], [12, -86], [-20, -72], [26, -52], [-4, -44], [-38, -22], [10, -16], [48, -6]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${['#f0b429', '#e8505a', '#fff'][i % 3]}"/>`).join('');
const xmasTree = `${tree(40, 500, 1.15)}<g transform="translate(40 500) scale(1.15)">${lights}<path d="M0-186L5-174 17-174 8-166 11-154 0-161-11-154-8-166-17-174-5-174Z" fill="#f0b429"/></g>`;

// Left to right, with widths. Low enough to stay under the text in the middle of the screen.
const CITY = [
  [house(424, 48, '#5f7182'), 48], [house(404, 50, '#8a7263'), 50], [reichstag, 190], [house(410, 48, '#6d7d6b'), 48], [house(392, 50, '#7b6675'), 50], [house(420, 56, '#9a8468'), 56],
  [gate, 216], [house(416, 50, '#5f7182'), 50], [house(396, 48, '#8a7263'), 48], [dom, 140], [house(402, 50, '#6d7d6b'), 50], [house(420, 56, '#7b6675'), 56], [house(396, 48, '#9a8468'), 48],
];
let edge = 0;
const city = CITY.map(([art, width]) => {
  edge += width;
  return `<g transform="translate(${edge - width} 0)">${art}</g>`;
}).join('');

const cane = (x, y, turn) => {
  const shape = 'd="M0 0V-44Q0 -62 15 -62T30 -44V-38" fill="none" stroke-linecap="round"';
  return `<g transform="translate(${x} ${y}) rotate(${turn})"><path ${shape} stroke="#8c1420" stroke-width="13"/><path ${shape} stroke="#fff" stroke-width="10"/><path ${shape} stroke="#d3222f" stroke-width="10" stroke-dasharray="8 9" style="stroke-linecap:butt"/></g>`;
};
const canes = (x, y) => `${cane(x, y, 14)}<g transform="translate(${2 * x} 0) scale(-1 1)">${cane(x, y, 14)}</g><path d="M${x} ${y - 16}l-15-9v18zl15-9v18z" fill="#0b6b57"/><circle cx="${x}" cy="${y - 16}" r="4.5" fill="#f0b429"/>`;
const gift = (x, y, w, h, box, ribbon) => `<g transform="translate(${x} ${y})"><path d="M0 0H${w}V${h}H0Z" fill="${box}"/><path d="M${w / 2} 0V${h}M0 ${h / 2}H${w}" stroke="${ribbon}" stroke-width="5"/><path d="M${w / 2} 0q-14-14-14-4t14 4q14-14 14-4t-14 4" fill="none" stroke="${ribbon}" stroke-width="4"/></g>`;
const gifts = gift(92, 482, 38, 34, '#0b6b57', '#f0b429') + gift(134, 494, 30, 24, '#c5202b', '#fff') + gift(112, 506, 34, 24, '#f0b429', '#c5202b');
const gingerbread = '<g transform="translate(838 502)"><path d="M0 -8V8M-13 0H13M-1 8L-8 22M1 8L8 22" stroke="#a5622a" stroke-width="11" stroke-linecap="round"/><circle cy="-17" r="11" fill="#a5622a"/><path d="M-5 -14Q0 -9 5 -14M-15 -3V3M15 -3V3M-11 19L-6 22M11 19L6 22" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><g fill="#fff"><circle cx="-4" cy="-20" r="1.6"/><circle cx="4" cy="-20" r="1.6"/><circle cy="-1" r="2"/><circle cy="6" r="2"/></g></g>';

// Hung from the top edge, whatever the shape of the screen: fir branches with lights, and two stockings.
const stocking = (x, colour, trim) => `<g transform="translate(${x} 12)"><path d="M0 0V10" stroke="#f3d27a" stroke-width="2"/><path d="M-9 20H9V42Q22 44 22 53 22 60 13 60H1Q-9 60 -9 49Z" fill="${colour}" stroke="${trim}" stroke-width="1.5"/><path d="M-12 10H12V22H-12Z" fill="#fff"/><path d="M-9 34H9" stroke="${trim}" stroke-width="4"/></g>`;
const bulbs = ['#f0b429', '#fff', '#e8505a'];
const swags = Array.from({ length: 8 }, (_, i) => `<g transform="translate(${i * 120} 0)"><path d="M0 2Q60 26 120 2" fill="none" stroke="#0b4f4a" stroke-width="13"/><path d="M0 2Q60 26 120 2" fill="none" stroke="#0f6b52" stroke-width="17" stroke-dasharray="3 5"/>${
  [[20, 8], [60, 14], [100, 8]].map(([x, y], n) => `<circle cx="${x}" cy="${y}" r="4" fill="${bulbs[(i + n) % 3]}"/>`).join('')}</g>`).join('');
const garland = `<svg class="garland" viewBox="0 0 960 80" aria-hidden="true">${stocking(24, '#0b6b57', '#f0b429')}${stocking(928, '#d3222f', '#fff')}${swags}</svg>`;

// The moon shows in Round 2 only.
export const scenery = `<svg class="bg" viewBox="0 0 960 540" aria-hidden="true"><circle class="moon" cx="880" cy="215" r="46" fill="#ffe7a3"/>${tvTower}<g transform="translate(86 140) scale(.72)">${city}${stall(300)}${stall(716)}${stall(960)}</g>${xmasTree}<path d="M0 498Q260 478 540 496T960 486V540H0Z" fill="#fff"/>${gifts}${canes(262, 522)}${canes(520, 528)}${canes(745, 526)}${gingerbread}<g class="fl" fill="#fff">${flakes}</g></svg>${garland}`;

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

// Colours follow join order: red, gold, green, white (c0 to c3); players 5-8 add stripes, 9-12 a dotted ring.
const look = (i) => `c${i % 4}${['', ' p1', ' p2'][Math.floor(i / 4)]}`;
const lookOf = (v, id) => look(v.players.findIndex((p) => p.id === id));
const crowd = (v) => v.players.length > 4;

const baubles = (players, ticks = false) => players.map((p, i) => `<div class="ball c${i} b${i}${longName(p.name)}"><b>${ticks ? '✓' : p.score}</b><span>${nameLines(p.name)}</span></div>`).join('');

// --- Shared screen ---

const SEATS = 12; // as MAX_PLAYERS in src/game.js, which this file cannot import

const nameOf = (v, id) => v.players.find((p) => p.id === id)?.name ?? '';
const names = (v, ids) => list.format(ids.map((id) => nameOf(v, id)));
// Five or more players hang in one row that also says who answers, who is out and who is done.
function row(v, ticks) {
  const buzzing = ['question', 'guess', 'tie'].includes(v.phase);
  return `<div class="strip${v.players.length > 7 ? ' many' : ''}">${v.players.map((p, i) => {
    let [state, mark] = ['', ticks ? '✓' : p.score];
    // The describer cannot rate, so keeps the score instead of looking late.
    if (v.phase === 'write' || (v.phase === 'rate' && p.id !== v.reveal.authorId)) {
      [state, mark] = v.finished.includes(p.id) ? ['', '✓'] : [' wait', '…'];
    } else if (v.buzzedBy === p.id) state = ' lit';
    else if ((buzzing && v.out.includes(p.id)) || (v.eligible && !v.eligible.includes(p.id))) state = ' dim';
    return `<div class="o${state}"><div class="ob ${look(i)}"><b>${mark}</b></div><span>${nameLines(p.name)}</span></div>`;
  }).join('')}</div>`;
}
const hang = (v, ticks) => (crowd(v) ? row(v, ticks) : baubles(v.players, ticks));
const top = (v, title, sub, ticks) => {
  const head = `<h3>${title}</h3><p class="sub">${sub}</p>`;
  return hang(v, ticks) + (crowd(v) ? `<div class="hd">${head}</div>` : head);
};
const doneOf = (v, total) => `Готово: ${v.finished.length} из ${total}`;
const buzzTag = (v) => (v.buzzedBy ? `<div class="tag">Отвечает ${esc(nameOf(v, v.buzzedBy))}</div>` : '');
const hintTag = (v) => (v.hint ? `<div class="tag gold">Подсказка: ${esc(v.hint)}</div>` : '');
// The tie-breaker decides first place and adds no point.
const verdict = (v, plus = ', +1') => (v.solvedBy
  ? `<div class="tag green">Верно: ${esc(nameOf(v, v.solvedBy))}${plus}</div>`
  : '<div class="tag">Никто не угадал</div>');
const stack = (cls, ...parts) => `<div class="stack ${cls}">${parts.join('')}</div>`;
const answerLine = (text) => `<p class="answer">${esc(text)}</p>`;
const stamp = (id, cls) => `<div class="stamp ${cls}"><img src="/pic/${esc(id)}" alt="Картинка" decoding="sync"></div>`;
const counter = (v, word) => `Раунд ${v.round + 1}. ${word} ${v.item + 1} из ${v.itemCount}`;
const cycle = (v) => `Раунд 3. Круг ${v.cycle + 1} из ${v.cycles}`;
const rounds = (n) => `${n} ${{ one: 'круг', few: 'круга' }[plural.select(n)] ?? 'кругов'}`;

function emojiTask(v, title, sub) {
  const card = `<div class="card emojis">${esc(v.task.emojis)}</div>`;
  if (v.phase === 'question' || v.phase === 'tie') {
    return top(v, title, sub) + stack('ask', card, buzzTag(v), hintTag(v));
  }
  return top(v, title, sub) + stack('solved', card, answerLine(v.answer), verdict(v, v.phase === 'tieAnswer' ? '' : undefined));
}

// What each round is about, shown before it starts. Players read it on the screen, the host on the host page.
const INTROS = [
  { title: 'Эмодзи-шифр', volume: '8 вопросов', rules: [
    'На экране — фильм или мультфильм, зашифрованный в эмодзи.',
    'Знаешь ответ — жми «Знаю!» на телефоне. Кто нажал первым, говорит вслух.',
    'Верно — 1 очко. Ошибка — пропускаешь этот вопрос, а остальные отвечают дальше.',
  ] },
  { title: 'Кто это?', volume: '12 картинок', rules: [
    'На картинке — герой мультфильма, которого ИИ превратил в человека.',
    'Узнаёшь героя — жми «Знаю!» и называй его вслух.',
    'Верно — 1 очко. Ошибка — пропускаешь эту картинку.',
  ] },
  { title: 'Опиши персонажа', rules: [
    'На телефоне появится тайный персонаж. За 20 секунд опиши его, не называя имя и фильм.',
    'ИИ нарисует картинки по описаниям. Угадывай чужих персонажей: верный ответ — 1 очко.',
    'Потом все, кроме автора, оценят сходство от 1 до 5. Автор получит среднюю оценку.',
  ] },
  { title: 'Что за кино?', volume: '12 вопросов', rules: [
    'На экране — смешное и запутанное описание фильма или мультфильма.',
    'Знаешь, что это, — жми «Знаю!» и называй вслух.',
    'Верно — 1 очко. Ошибка — пропускаешь этот вопрос.',
  ] },
  { title: 'Правда или ИИ?', volume: '6 вопросов', rules: [
    'На экране — три факта о Новом годе и Рождестве. Два настоящие, один выдумал ИИ.',
    'Знаешь, где выдумка, — жми «Знаю!» и называй её номер.',
    'Верно — 1 очко. Попытка на каждый вопрос только одна.',
  ] },
];
const roundOf = (v) => `Раунд ${v.round + 1} из 5`;

function intro(v) {
  const { title, volume, rules } = INTROS[v.round];
  return top(v, title, `${roundOf(v)}. ${volume ?? rounds(v.cycles)}`)
    + stack('truth', ...rules.map((text, i) => `<div class="card line"><b>${i + 1}</b><span>${text}</span></div>`));
}

// Round 2 has its own layout: option A of the look-and-feel mockup.
function humansTask(v) {
  const asked = v.phase === 'question';
  return `<div class="r2">${hang(v)}${stamp(v.task.picture, 'big')}<h3>Кто это?</h3><p class="sub">${counter(v, 'Картинка')}</p>${
    stack('side', ...(asked ? [buzzTag(v), hintTag(v)] : [answerLine(v.answer), verdict(v)]))}</div>`;
}

function descriptionTask(v) {
  const sub = counter(v, 'Вопрос');
  const card = `<div class="card text">${esc(v.task.text)}</div>`;
  return top(v, 'Что за кино?', sub) + (v.phase === 'question'
    ? stack('ask text-ask', card, buzzTag(v), hintTag(v))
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

// A long list of names would not fit; the row already shows who plays.
const tied = (v) => (v.eligible.length > 3 ? `Играют ${v.eligible.length} из ${v.players.length}` : `Играют: ${esc(names(v, v.eligible))}`);
const tie = (v) => emojiTask(v, 'Решающий вопрос', crowd(v) ? tied(v) : esc(names(v, v.eligible)));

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
  const size = title.length > 100 ? ' huge' : title.length > 50 ? ' longest' : title.length > 30 ? ' longer' : title.length > 18 ? ' long' : '';
  const heading = `<h3 class="champion${size}">${esc(title)}</h3>`;
  if (crowd(v)) return `<div class="podium">${heading}${podium(v, places)}</div>`;
  return `${heading}<div class="places">${
    places.map((p) => `<div class="place c${p.i}${longName(p.name)}" style="--z:${PLACE_SIZES[p.rank]}"><b>${p.score}</b><span>${nameLines(p.name)}</span></div>`).join('')
  }</div><p class="centre farewell">С наступающим!</p>`;
}

// Five or more: the first three (or four and more winners) on top, everyone else in rows.
function podium(v, places) {
  const all = v.winners.length > 3;
  const lead = places.slice(0, all ? v.winners.length : 3);
  if (v.winners.length === 1) [lead[0], lead[1]] = [lead[1], lead[0]]; // the winner stands in the middle
  const rest = places.slice(lead.length);
  const bauble = (p) => `<div class="ob ${look(p.i)}"><b>${p.score}</b></div>`;
  return `<div class="pod${all ? ' all' : ''}">${lead.map((p) => `<div class="o${p.rank || all ? '' : ' w'}">${bauble(p)}<span><em>${p.rank + 1}</em> ${all ? nameLines(p.name) : esc(p.name)}</span></div>`).join('')}</div><div class="rest">${
    rest.map((p) => `<div class="o">${bauble(p)}<span><em>${p.rank + 1}</em> ${esc(p.name)}</span></div>`).join('')}</div>`;
}

const SCREENS = {
  lobby: (v) => `${top(v, 'Merry Christmas!', 'Новогодняя викторина', true)}<div class="card qr"><img src="/qr.svg" alt="QR-код для входа"></div><p class="invite">Наведи камеру<br>и заходи в игру</p><p class="wifi">Телефон должен быть в домашнем Wi-Fi</p><div class="tag ready">${
    v.players.length === 0 ? 'Ждём игроков' : v.players.length === SEATS ? `Все ${SEATS} мест заняты` : `В игре: ${v.players.length}. Есть ещё места`}</div>`,
  intro,
  question: speed,
  answer: speed,
  write: (v) => {
    const left = Math.ceil(v.msLeft / 1000);
    return `${top(v, 'Опиши персонажа', cycle(v))}<div class="card timer"><b data-countdown>${left}</b><span data-seconds>${seconds(left)}</span></div>${
      crowd(v) ? `<p class="centre done">${doneOf(v, v.players.length)}</p>`
        : v.finished.length ? `<p class="centre done">Готово: ${esc(v.finished.map((id) => nameOf(v, id)).join(', '))}</p>` : ''}`;
  },
  draw: (v) => `${top(v, 'ИИ рисует…', cycle(v))}<div class="card easel${v.drawing ? ' busy' : ''}"><i>❄</i><i>❄</i><i>❄</i></div><p class="centre status">${v.drawing ? 'Снежная мастерская за работой' : 'Картинки готовы!'}</p>`,
  guess: (v) => `${top(v, 'Кого описали?', counter({ ...v, round: 2 }, 'Картинка'))}${stamp(v.task.picture, '')}<p class="ask-who">Кто узнает<br>персонажа?</p><div class="buzz-guess">${buzzTag(v)}</div>`,
  rate: (v) => revealed(v, verdict(v), crowd(v) ? `<div class="tag info">${doneOf(v, v.players.length - 1)}</div>`
    : v.finished.length ? `<div class="tag info">Оценили: ${esc(v.finished.map((id) => nameOf(v, id)).join(', '))}</div>` : ''),
  // Alone, nobody was there to guess, so there is no verdict.
  rated: (v) => revealed(v, v.players.length === 1 ? '' : verdict(v), `<div class="tag gold">${esc(nameOf(v, v.reveal.authorId))}: +${points(v.reveal.points)}</div>`),
  break: (v) => `${top(v, 'Антракт!', 'Впереди ещё два раунда')}<p class="centre olivier">Пора за оливье</p><p class="centre come-back">Продолжим, когда все вернутся к столу</p>`,
  tie,
  tieAnswer: tie,
  final,
};

export const screenHtml = (view) => {
  const html = SCREENS[view.phase](view);
  return crowd(view) ? `<div class="crowd">${html}</div>` : html;
};

// --- Phone page ---

const PLACES = ['Первое место!', 'Второе место', 'Третье место', 'Четвёртое место'];

// data-status is read out by the page's live region.
const myBauble = (v, mark) => `<div class="ob ${lookOf(v, v.me.id)}" aria-hidden="true"><b>${mark}</b></div>`;
const header = (v) => `<header class="ph-head">${myBauble(v, v.me.score)}<div><p class="ph-name">${esc(v.me.name)}</p><p class="ph-score">${points(v.me.score)}</p></div></header>`;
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
  let [cls, label, hint] = ['off', 'Подожди', ''];
  if (me.isAuthor) [label, hint] = ['Это твоя картинка', 'Не подсказывай!'];
  else if (me.isOut) [label, hint] = ['Пропускаешь этот вопрос', 'Ждём следующий'];
  else if (v.buzzedBy === me.id) [cls, label, hint] = ['mine', 'Отвечаешь ты!', 'Говори вслух'];
  else if (v.buzzedBy) label = `Отвечает ${esc(nameOf(v, v.buzzedBy))}`;
  else if (me.canBuzz) [cls, label, hint] = ['on', 'Знаю!', 'Жми, если знаешь'];
  // data-step makes each question a new button, and tells the server which one was tapped.
  return `${header(v)}<button type="button" class="bz ${cls}" data-status data-step="${v.step}"${cls === 'on' ? '' : ' disabled'}>${label}</button>${foot(hint)}`;
}

function phoneAnswer(v) {
  const truth = v.round === 4 && v.phase === 'answer';
  if (v.solvedBy === v.me.id) {
    return `${header(v)}<div class="got" data-status><p class="answer">${truth ? `Выдумка&nbsp;— номер ${v.answer.invented + 1}` : esc(v.answer)}</p><p class="ph-title">Верно!${v.phase === 'tieAnswer' ? '' : ' +1'}</p></div>${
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
  lobby: (v) => `<div class="mine-big">${myBauble(v, '✓')}<p class="ph-name">${esc(v.me.name)}</p></div>${bigTitle('Ты в игре!')}<p class="ph-score">Это твой шар на большом экране</p><p class="ph-note">Отключи автоблокировку экрана, чтобы телефон не заснул</p>${foot('Ждём остальных. Смотри на большой экран')}`,
  intro: (v) => `${header(v)}<p class="ph-score">${roundOf(v)}</p>${bigTitle(INTROS[v.round].title)}${foot('Правила — на большом экране')}`,
  question: buzzScreen,
  guess: buzzScreen,
  tie: buzzScreen,
  answer: phoneAnswer,
  tieAnswer: phoneAnswer,
  write: writing,
  draw: (v) => (v.me.character ? writing(v) : `${header(v)}${v.me.empty ? `${bigTitle('В этот раз без картинки')}<p class="ph-note">Описание осталось пустым</p>` : bigTitle(v.drawing ? 'ИИ рисует…' : 'Картинки готовы!')}${foot('Смотри на большой экран')}`),
  rate: rating,
  rated,
  break: (v) => `${header(v)}${bigTitle('Антракт!')}${foot('Не закрывай страницу')}`,
  final: (v) => `<div class="mine-big">${myBauble(v, v.me.score)}<p class="ph-name">${esc(v.me.name)}</p></div>${bigTitle(PLACES[v.me.place - 1] ?? `${v.me.place}-е место`)}<p class="ph-score">из ${v.players.length} ${plural.select(v.players.length) === 'one' ? 'игрока' : 'игроков'}<span class="sr-only">, ${points(v.me.score)}</span></p>${foot('Merry Christmas!')}`,
};

export const phoneHtml = (view) => (view.me ? PHONE[view.phase](view) : newcomer(view));

// --- Host page: English, with the players' and films' Russian text ---

const ROUND_NAMES = ['Emoji Cipher', 'Characters as Humans', 'Describe It to the AI', 'Funny Descriptions', 'Truth or AI'];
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
const button = (type, label, { step, player, delta, cls = '', confirm, disabled, aria } = {}) => `<button type="button"${cls ? ` class="${cls}"` : ''} data-act="${type}"${
  step === undefined ? '' : ` data-step="${step}"`}${player ? ` data-player="${esc(player)}"` : ''}${delta ? ` data-delta="${delta}"` : ''}${
  confirm ? ` data-confirm="${esc(confirm)}"` : ''}${aria ? ` aria-label="${esc(aria)}"` : ''}${disabled ? ' disabled' : ''}>${label}</button>`;

function hostTask(v) {
  const { task, answer } = v;
  if (!task) return '';
  if (task.statements) {
    return `<ol lang="ru">${task.statements.map((t, i) => `<li${i === answer.invented ? ' class="invented"' : ''}>${esc(t)}</li>`).join('')}</ol><p class="ans">Invented: number ${answer.invented + 1}<br><span lang="ru">${esc(answer.note)}</span></p>`;
  }
  const shown = task.emojis ? `<p class="emoji">${esc(task.emojis)}</p>`
    : task.picture ? `<img class="pic" src="/pic/${esc(task.picture)}" alt="The picture on the screen">`
      : `<p class="said" lang="ru">${esc(task.text)}</p>`;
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
  return `<h2>Round 3 cycles</h2><p>How many times each player describes a character</p><div class="seg" role="group" aria-label="Round 3 cycles">${
    [1, 2, 3].map((n) => `<button type="button" data-act="setCycles" data-value="${n}" aria-pressed="${n === value}"${n > max ? ' disabled' : ''}>${n}</button>`).join('')
  }</div><p><b>${count(players * value, 'picture')}</b>, about $${(players * value * PICTURE_COST).toFixed(2)}</p><p>${note}</p>`;
}

function hostLobby(v) {
  // The cycles come before the QR code, so they are seen without scrolling before Start.
  return `<p>Joined: <b>${v.players.length} of ${SEATS}</b></p>${cycleSetup(v)}<p>Phones open <b>${esc(v.phoneUrl)}</b></p><img class="join-qr" src="/qr.svg" alt="QR code of the phone address">`;
}

function hostBody(v) {
  if (v.phase === 'lobby') return hostLobby(v);
  if (v.phase === 'intro') return `<p>Players see these rules. Read them out if you like:</p><ol lang="ru">${INTROS[v.round].rules.map((text) => `<li>${text}</li>`).join('')}</ol>`;
  if (v.phase === 'write') return `<p class="big"><b data-countdown></b> s left</p>${entryList(v)}`;
  if (v.phase === 'draw') return entryList(v);
  if (v.phase === 'break') return '<p class="big">Time for a break.</p>';
  if (v.phase === 'final') return `<p class="big">Winner: ${esc(v.winners.map((id) => nameOf(v, id)).join(', '))}</p>`;

  const buzzing = ['question', 'guess', 'tie'].includes(v.phase);
  const out = [];
  // The describer is the one whose secret character is the answer.
  const describer = v.phase === 'guess' && v.entries?.find((e) => e.character === v.answer);
  if (describer) out.push(`<p>Described by ${esc(nameOf(v, describer.playerId))}:</p><p class="said" lang="ru">${esc(describer.text)}</p>`);
  out.push(hostTask(v));
  if (buzzing) {
    out.push(`<p><b data-elapsed></b> s elapsed</p><p class="big" aria-live="polite">${v.buzzedBy ? `${esc(nameOf(v, v.buzzedBy))} buzzed first` : 'Nobody has buzzed'}</p>${
      v.out.length ? `<p>Out: ${v.out.map((id) => esc(nameOf(v, id))).join(', ')}</p>` : ''}`);
  } else if (v.phase !== 'rate' && v.phase !== 'rated') {
    out.push(`<p class="big">${v.solvedBy ? `Correct: ${esc(nameOf(v, v.solvedBy))}` : 'Nobody got it'}</p>`);
  }
  if (v.phase === 'rate') out.push(`<p class="big">Rated: ${v.finished?.length ? v.finished.map((id) => esc(nameOf(v, id))).join(', ') : 'nobody yet'}</p>`);
  if (v.phase === 'rated') out.push(`<p class="big">${esc(nameOf(v, v.reveal.authorId))}: +${v.reveal.points}</p>`);
  return out.join('') + entryList(v);
}

// A bar fixed to the bottom, two rows of three. Each button has its own column, so none ever
// appears where a different one was.
function actionBar(v) {
  const { step } = v;
  const buzzing = ['question', 'guess', 'tie'].includes(v.phase);
  const gap = '<span></span>';
  const hint = v.phase === 'question' && v.hint
    ? button('hint', v.hintShown ? 'Hint shown' : 'Show hint', { step, disabled: v.hintShown }) : gap;
  const show = buzzing ? button('reveal', 'Show answer', { step }) : gap;
  const close = v.phase === 'rate' ? button('closeRating', 'Close rating', { step }) : gap;
  const judge = (type, label, cls) => (buzzing && v.buzzedBy ? button(type, label, { step, player: v.buzzedBy, cls }) : gap);
  let main = gap;
  if (v.phase === 'lobby') main = button('start', `Start (${v.players.length} joined)`, { cls: 'next', disabled: !v.players.length });
  else if (v.next) main = button('next', esc(v.next), { step, cls: 'next' });
  return `<div class="bar"><p class="msg" role="alert"></p><div class="minor">${hint}${show}${close}</div><div class="main">${judge('correct', 'Correct, +1', 'yes')}${judge('wrong', 'Wrong', 'no')}${main}</div></div>`;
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
  const number = v.itemCount ? `, ${v.round === 2 ? 'picture' : 'question'} ${v.item + 1} of ${v.itemCount}` : '';
  return `Round ${v.round + 1} of 5: ${ROUND_NAMES[v.round]}${v.cycle === null ? '' : `, cycle ${v.cycle + 1} of ${v.cycles}`}${number}`;
}

export const hostHtml = (v) => `<section class="play"><h1>${hostTitle(v)}</h1>${hostBody(v)}</section>${scores(v)}${actionBar(v)}`;
