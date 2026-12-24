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
const stamp = (id, cls) => `<div class="stamp ${cls}"><img src="/pic/${esc(id)}" alt="Картинка" decoding="sync"></div>`;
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

const tie = (v) => emojiTask(v, 'Решающий вопрос', esc(names(v, v.eligible)));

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

// --- Phone page ---

const PLACES = ['Первое место!', 'Второе место', 'Третье место', 'Четвёртое место'];

// data-status is read out by the page's live region.
const header = (me) => `<header><p class="ph-name">${esc(me.name)}</p><p class="ph-score">${points(me.score)}</p></header>`;
const foot = (text) => `<p class="ft">${text}</p>`;
const bigTitle = (text) => `<h1 class="ph-big" data-status>${text}</h1>`;
const picture = (v) => `<img class="ph-pic" src="/pic/${esc(v.task.picture)}" alt="Картинка">`;

function newcomer(v) {
  if (v.phase === 'lobby') {
    return `<form class="ph-join"><h1 class="ph-title"><label for="name">Как тебя зовут?</label></h1><input id="name" class="box" maxlength="12" autocomplete="off" enterkeyhint="go" required><button class="go">Войти в игру</button></form>`;
  }
  return `<h1 class="ph-title" data-status>Игра уже идёт</h1>${v.freeSeats.length
    ? v.freeSeats.map((p) => `<button class="go" type="button" data-claim="${esc(p.id)}">Я — ${esc(p.name)}</button>`).join('')
    : '<p class="ft">Свободных мест нет</p>'}`;
}

function buzzScreen(v) {
  const { me } = v;
  if (v.phase === 'tie' && !v.eligible.includes(me.id)) {
    return `${header(me)}${bigTitle('Решающий вопрос')}${foot(`Играют: ${esc(names(v, v.eligible))}`)}`;
  }
  let [cls, label, hint] = ['off', 'Подожди', ''];
  if (me.isAuthor) [label, hint] = ['Это твоя картинка', 'Не подсказывай!'];
  else if (me.isOut) [label, hint] = ['Пропускаешь этот вопрос', 'Ждём следующий'];
  else if (v.buzzedBy === me.id) [cls, label, hint] = ['mine', 'Отвечаешь ты!', 'Говори вслух'];
  else if (v.buzzedBy) label = `Отвечает ${esc(nameOf(v, v.buzzedBy))}`;
  else if (me.canBuzz) [cls, label, hint] = ['on', 'Знаю!', 'Жми, если знаешь'];
  // data-step makes each question a new button, and tells the server which one was tapped.
  return `${header(me)}<button type="button" class="bz ${cls}" data-status data-step="${v.step}"${cls === 'on' ? '' : ' disabled'}>${label}</button>${foot(hint)}`;
}

function phoneAnswer(v) {
  const truth = v.round === 4 && v.phase === 'answer';
  return `${header(v.me)}<div class="ph-answer" data-status><p>${truth ? `Выдумка — номер ${v.answer.invented + 1}` : `Ответ: ${esc(v.answer)}`}</p>${
    truth ? `<p class="ph-note">${esc(v.answer.note)}</p>` : ''}</div>${verdict(v, v.phase === 'tieAnswer' ? '' : undefined)}`;
}

// No score, time or draft in this HTML: it must stay the same while someone types.
function writing(v) {
  const { character, submitted } = v.me;
  if (submitted) return `${bigTitle('Отправлено')}${foot('Ждём остальных')}`;
  return `<p class="ph-score">Твой персонаж</p><h1 class="ph-title" data-status>${esc(character)}</h1><p class="ph-score">Не называй имя и фильм</p><textarea class="box" data-step="${v.step}" maxlength="500" aria-label="Описание персонажа"></textarea><p class="ph-time"><span class="sr-only">Осталось секунд: </span><b data-countdown></b></p><button type="button" class="go" data-done>Готово</button>`;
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
  return `${header(v.me)}<div class="ph-answer"><p>${esc(name)}</p></div>${bigTitle(`${who}: +${points(earned)}`)}${foot('Смотри на большой экран')}`;
}

const PHONE = {
  lobby: (v) => `${header(v.me)}${bigTitle('Ты в игре!')}<p class="ph-note">Отключи автоблокировку экрана, чтобы телефон не заснул</p>${foot('Ждём остальных. Смотри на большой экран')}`,
  question: buzzScreen,
  guess: buzzScreen,
  tie: buzzScreen,
  answer: phoneAnswer,
  tieAnswer: phoneAnswer,
  write: writing,
  draw: (v) => `${header(v.me)}${bigTitle(v.drawing ? 'ИИ рисует…' : 'Картинки готовы!')}${foot('Смотри на большой экран')}`,
  rate: rating,
  rated,
  break: (v) => `${header(v.me)}${bigTitle('Антракт!')}${foot('Не закрывай страницу')}`,
  final: (v) => `<p class="ph-name">${esc(v.me.name)}</p>${bigTitle(PLACES[v.me.place - 1])}<p class="ph-score">${points(v.me.score)}</p>${foot('С Новым годом!')}`,
};

export const phoneHtml = (view) => (view.me ? PHONE[view.phase](view) : newcomer(view));

// --- Host page: English, with the players' and films' Russian text ---

const ROUND_NAMES = ['Emoji Cipher', 'Characters as Humans', 'Describe It to the AI', 'Funny Descriptions', 'Truth or AI'];
const STATUS = { pending: 'drawing…', ready: 'picture ready', failed: 'picture failed', skipped: 'skipped, +3', empty: 'no description, 0' };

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
  return `<ul class="entries">${v.entries.map((e) => {
    const status = v.phase === 'write' ? (e.submitted ? 'sent' : 'writing…') : STATUS[e.status];
    const failed = v.phase === 'draw' && e.status === 'failed';
    return `<li><p><b>${esc(nameOf(v, e.playerId))}</b> · <span lang="ru">${esc(e.character)}</span> · <em>${status}</em></p><p class="said" lang="ru">${esc(e.text)}</p>${
      failed ? `<p class="btns">${button('retryPicture', 'Try again', { player: e.playerId })}${button('skipPicture', 'Skip (+3 points)', { player: e.playerId })}</p>` : ''}</li>`;
  }).join('')}</ul>`;
}

function hostLobby(v) {
  return `<p>Phones open <b>${esc(v.phoneUrl)}</b></p><img class="join-qr" src="/qr.svg" alt="QR code of the phone address"><p>Joined: ${
    v.players.length ? v.players.map((p) => esc(p.name)).join(', ') : 'nobody yet'}</p>`;
}

function hostBody(v) {
  if (v.phase === 'lobby') return hostLobby(v);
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
  const hint = v.phase === 'question' && v.round < 2
    ? button('hint', v.hintShown ? 'Hint shown' : 'Show hint', { step, disabled: v.hintShown }) : gap;
  const show = buzzing ? button('reveal', 'Show answer', { step }) : gap;
  const close = v.phase === 'rate' ? button('closeRating', 'Close rating', { step }) : gap;
  const judge = (type, label, cls) => (buzzing && v.buzzedBy ? button(type, label, { step, player: v.buzzedBy, cls }) : gap);
  let main = gap;
  if (v.phase === 'lobby') main = button('start', `Start (${v.players.length} of 4 joined)`, { cls: 'next', disabled: v.players.length < 2 });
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
  return `Round ${v.round + 1} of 5: ${ROUND_NAMES[v.round]}${v.cycle === null ? '' : `, cycle ${v.cycle + 1} of 2`}${number}`;
}

export const hostHtml = (v) => `<section class="play"><h1>${hostTitle(v)}</h1>${hostBody(v)}</section>${scores(v)}${actionBar(v)}`;
