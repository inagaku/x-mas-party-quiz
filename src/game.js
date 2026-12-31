// All game rules. Pure: time, randomness, tasks and songs come in through ctx.
import { groupAnswers, heatPlaces, heatTotals } from './feud.js';

export class GameError extends Error {
  name = 'GameError';
}

const fail = (message) => {
  throw new GameError(message);
};

// The usual order of the evening; the host can change it. Most names are also the round's list in the tasks.
export const ROUNDS = ['emoji', 'humans', 'describe', 'songs', 'descriptions', 'feud', 'truth'];
const PLAN = ROUNDS.toSpliced(3, 0, 'break'); // what the host arranges: the break usually follows the pictures
const HINT_ROUNDS = ['emoji', 'humans', 'descriptions'];
export const CYCLES = 3; // the most; also what a save without its own number was dealt for
export const MAX_PLAYERS = 12;
export const WRITE_MS = 20000;
export const CLIPS = [500, 1000, 2000, 4000, 8000, 16000];
export const ANSWER_MS = 30000; // how much of a song plays once it is solved
export const FILL_MS = 30000;
export const WHOLE_MS = 3600000; // from a place the host chose, a song plays to its end
const ANSWER_LIMIT = 40;
const TEXT_LIMIT = 500;
const FALLBACK_POINTS = 3; // skipped picture, or nobody rated
// An entry in one of these states still holds the pictures back.
export const UNFINISHED = ['pending', 'failed', 'rewriting'];
const STEPPED = [
  'buzz', 'correct', 'wrong', 'undo', 'hint', 'play', 'seek', 'pause', 'reveal', 'next', 'skipRound',
  'describe', 'fill', 'sortAnswer', 'rate', 'closeRating', 'timeUp', 'rewriteTimeUp', 'pictureReady', 'pictureFailed',
];

// The host page is English; these refusals can reach both the host and players.
const HOST_ACTIONS = [
  'showLobby', 'start', 'setCycles', 'toggleRound', 'moveRound', 'correct', 'wrong', 'undo', 'hint', 'play', 'seek', 'pause', 'reveal', 'next', 'skipRound', 'closeRating',
  'retryPicture', 'skipPicture', 'rewriteSame', 'rewriteNew', 'sortAnswer', 'adjust', 'freeSeat', 'newGame',
];
const FOR_HOST = {
  'Этот вопрос уже закрыт': 'This question is already closed',
  'Сейчас это сделать нельзя': 'This cannot be done now',
  'Игрок не найден': 'Player not found',
};

const randomId = (ctx) => Math.floor(ctx.random() * 36 ** 8).toString(36);

const freshQuestion = (openedAt, eligible) => ({
  openedAt, buzzedBy: null, out: [], hintShown: false, solvedBy: null, eligible,
});

export function createGame(ctx) {
  return {
    phase: 'lobby', step: 0, round: 0, item: 0,
    rounds: [], // names from ROUNDS, fixed at Start
    breakAt: null, // how many rounds come before the break, fixed at Start
    ambient: true, // the TV shows only the market until the host opens the lobby
    players: [],
    q: freshQuestion(0, []),
    r3: null,
    songs: null,
    feud: null,
    cycles: null, // the host's choice; null follows the suggestion
    plan: null, // the host's order of { kind, on }; null is everything in the usual order
    pics: Object.fromEntries(ctx.tasks.humans.map(({ file }) => [randomId(ctx), file])),
    tieWinner: null,
  };
}

export const roundName = (s) => s.rounds?.[s.round];

// A song nobody has heard yet cannot be guessed.
export const waitsForClip = (s) => s.phase === 'question' && roundName(s) === 'songs' && !s.songs.plays;

export const itemsIn = (s, ctx) => (roundName(s) === 'songs' ? s.songs.order : ctx.tasks[roundName(s)]).length;

export function dispatch(state, action, ctx) {
  if (!Object.hasOwn(ACTIONS, action.type)) fail('Неизвестное действие');
  try {
    if (STEPPED.includes(action.type) && action.step !== state.step) fail('Этот вопрос уже закрыт');
    const s = structuredClone(state);
    ACTIONS[action.type](s, action, ctx);
    return s;
  } catch (error) {
    if (HOST_ACTIONS.includes(action.type)) error.message = FOR_HOST[error.message] ?? error.message;
    throw error;
  }
}

function planOf({ plan }) {
  if (!plan) return PLAN.map((kind) => ({ kind, on: true }));
  if (plan.some((r) => r.kind === 'break')) return plan;
  // A save from before the break could be moved.
  return plan.flatMap((r) => (r.kind === 'describe' ? [r, { kind: 'break', on: true }] : [r]));
}

// The rounds and the break as the host arranged them, and whether each has anything to play.
export const roundPlan = (s, ctx) => planOf(s).map(({ kind, on }) => ({
  kind, on, available: (kind !== 'songs' && kind !== 'feud') || Boolean((kind === 'songs' ? ctx.songs : ctx.tasks.feud)?.length),
}));

const played = (s, ctx) => roundPlan(s, ctx).filter((r) => r.on && r.available).map((r) => r.kind);
export const plannedRounds = (s, ctx) => played(s, ctx).filter((kind) => kind !== 'break');

// The break comes only between two rounds. A save without breakAt had it after the pictures.
export const breakNext = (s) => s.phase !== 'break' && s.round + 1 < s.rounds.length
  && s.round + 1 === (s.breakAt ?? s.rounds.indexOf('describe') + 1);

// Round 3 length for the players in the lobby: never more than the character list can fill.
export function cycleChoice({ players, cycles }, ctx) {
  const count = players.length;
  const characters = ctx.tasks.characters.length;
  const chosen = cycles ?? null;
  const suggested = count > 8 ? 1 : count > 4 ? 2 : 3;
  const max = count ? Math.min(CYCLES, Math.floor(characters / count)) : CYCLES;
  return { chosen, suggested, max, value: Math.min(chosen ?? suggested, max), characters };
}

// Characters nobody has been dealt in this game, and no rewrite is offering.
export function freeCharacters({ r3 }, ctx) {
  const taken = new Set([...r3.deck, ...(r3.retired ?? []), ...r3.entries.map((e) => e.rewrite?.character)]);
  return [...ctx.tasks.characters.keys()].filter((i) => !taken.has(i));
}

// The last judgement, until the game moves on from the step it led to.
export const undoable = (s) => (s.judged?.step === s.step ? s.judged : null);

export function winners({ players, tieWinner }) {
  const best = Math.max(...players.map((p) => p.score));
  const top = players.filter((p) => p.score === best).map((p) => p.id);
  return top.includes(tieWinner) ? [tieWinner] : top;
}

function expectPhase(s, ...phases) {
  if (!phases.includes(s.phase)) fail('Сейчас это сделать нельзя');
}

const findPlayer = (s, playerId) => s.players.find((p) => p.id === playerId) ?? fail('Игрок не найден');

function checkToken(s, token) {
  if (typeof token !== 'string' || !token) fail('Не удалось войти, обнови страницу');
  if (s.players.some((p) => p.token === token)) fail('Ты уже в игре');
}

function enter(s, phase) {
  s.phase = phase;
  s.step += 1;
}

// from is a second of the song the host chose, or null for its usual start.
function startSong(s, from, ctx) {
  Object.assign(s.songs, { from, startedAt: ctx.now, stoppedAt: null });
}

function stopSong(s, ctx) {
  if (roundName(s) === 'songs') s.songs.stoppedAt ??= ctx.now;
}

function openQuestion(s, ctx, eligible = s.players.map((p) => p.id), phase = 'question') {
  s.q = freshQuestion(ctx.now, eligible);
  if (s.songs) Object.assign(s.songs, { level: null, plays: 0, from: null, startedAt: null, stoppedAt: null });
  enter(s, phase);
}

const AFTER_QUESTION = { question: 'answer', guess: 'rate', tie: 'tieAnswer' };
// Every phase that belongs to a round, so the host can leave the round from it.
export const ROUND_PHASES = ['intro', 'question', 'answer', 'write', 'draw', 'guess', 'rate', 'rated', 'fill', 'check', 'board', 'places'];
export const BUZZING = Object.keys(AFTER_QUESTION);

function endQuestion(s, solvedBy, ctx) {
  s.q.solvedBy = solvedBy;
  s.q.buzzedBy = null;
  if (s.phase === 'question' && roundName(s) === 'songs') startSong(s, null, ctx);
  enter(s, AFTER_QUESTION[s.phase]);
}

function shuffle(items, ctx) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(ctx.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Two Russian songs, then one in another language; whatever is left over comes last.
function songOrder(files, ctx) {
  const ids = shuffle(Object.keys(files), ctx);
  const russian = ids.filter((id) => /[а-яё]/i.test(files[id]));
  const other = ids.filter((id) => !russian.includes(id));
  const order = [];
  while (russian.length || other.length) order.push(...russian.splice(0, 2), ...other.splice(0, 1));
  return order;
}

const entryOf = (s, playerId) => s.r3.entries.find((e) => e.playerId === playerId) ?? fail('Игрок не найден');

function startWriting(s, ctx) {
  const { deck, cycle, cycles = CYCLES } = s.r3;
  const stride = deck.length / cycles;
  s.r3.entries = s.players.map((p, i) => ({
    playerId: p.id, character: deck[cycle * stride + i], text: '', submitted: false,
    status: 'pending', picture: null, ratings: {}, points: null,
  }));
  s.r3.order = [];
  s.r3.current = null;
  s.r3.deadline = ctx.now + (ctx.writeMs ?? WRITE_MS);
  s.item = 0;
  enter(s, 'write');
}

function endWriting(s) {
  for (const entry of s.r3.entries) {
    entry.text = entry.text.trim();
    if (!entry.text) Object.assign(entry, { status: 'empty', points: 0 });
  }
  enter(s, 'draw');
}

function startRewrite(s, playerId, character, ctx) {
  const entry = drawn(s, playerId, 'failed');
  entry.status = 'rewriting';
  entry.rewrite = { character, text: '', deadline: ctx.now + (ctx.writeMs ?? WRITE_MS) };
}

// A blank rewrite changes nothing: the entry stays failed with what it had.
function finishRewrite(s, entry) {
  const { character, text } = entry.rewrite;
  delete entry.rewrite;
  const clean = text.trim();
  if (!clean) {
    entry.status = 'failed';
    return;
  }
  if (character !== entry.character) {
    s.r3.deck[s.r3.deck.indexOf(entry.character)] = character;
    (s.r3.retired ??= []).push(entry.character);
  }
  Object.assign(entry, { character, text: clean, status: 'pending', reason: null });
}

function openGuess(s, ctx) {
  s.r3.current = s.r3.order[s.item];
  // Alone, there is nobody to guess or rate: the picture opens with the points already given.
  if (s.players.length === 1) {
    award(s, entryOf(s, s.r3.current), FALLBACK_POINTS);
    return openQuestion(s, ctx, [], 'rated');
  }
  openQuestion(s, ctx, s.players.map((p) => p.id).filter((id) => id !== s.r3.current), 'guess');
}

function endCycle(s, ctx) {
  s.r3.current = null;
  s.item = 0;
  if (s.r3.cycle + 1 < (s.r3.cycles ?? CYCLES)) {
    s.r3.cycle += 1;
    startWriting(s, ctx);
  } else {
    nextRound(s, ctx);
  }
}

// One heat of «100 к 1»: s.item is its number.
function startFill(s, ctx) {
  s.feud = {
    deadline: ctx.now + (ctx.fillMs ?? FILL_MS),
    entries: s.players.map((p) => ({ playerId: p.id, texts: ctx.tasks.feud[s.item].map(() => ''), submitted: false })),
    groups: [], board: 0, places: null,
  };
  enter(s, 'fill');
}

function endFill(s, ctx) {
  s.feud.groups = groupAnswers(s.feud.entries, ctx.tasks.feud[s.item]);
  enter(s, 'check');
}

function openPlaces(s, ctx) {
  s.feud.places = heatPlaces(heatTotals(s.feud.entries, s.feud.groups, ctx.tasks.feud[s.item]));
  for (const { playerId, points } of s.feud.places) findPlayer(s, playerId).score += points;
  enter(s, 'places');
}

function award(s, entry, points) {
  entry.points = points;
  findPlayer(s, entry.playerId).score += points;
}

function endRating(s) {
  const entry = entryOf(s, s.r3.current);
  const values = Object.values(entry.ratings);
  const average = values.reduce((sum, v) => sum + v, 0) / values.length;
  award(s, entry, values.length ? Math.round(average) : FALLBACK_POINTS);
  enter(s, 'rated');
}

// A picture result or a host decision only fits an entry in this state during drawing.
function drawn(s, playerId, status) {
  expectPhase(s, 'draw');
  const entry = entryOf(s, playerId);
  if (entry.status !== status) fail('Сейчас это сделать нельзя');
  return entry;
}

function nextRound(s, ctx) {
  if (s.round === s.rounds.length - 1) return endGame(s, ctx);
  if (breakNext(s)) return enter(s, 'break');
  s.round += 1;
  s.item = 0;
  return enter(s, 'intro');
}

function endGame(s, ctx) {
  const top = winners(s);
  s.item = 0;
  if (top.length > 1) openQuestion(s, ctx, top, 'tie');
  else enter(s, 'final');
}

// A score never drops below zero. Returns the change really made, so that undo can take back exactly that.
function addPoints(player, delta) {
  const before = player.score;
  player.score = Math.max(0, before + delta);
  return player.score - before;
}

// The host may only judge the player who is answering right now.
function answering(s, playerId) {
  expectPhase(s, ...BUZZING);
  if (!playerId || s.q.buzzedBy !== playerId) fail('This player is not answering now');
  return findPlayer(s, playerId);
}

const ACTIONS = {
  join(s, { name, token }, ctx) {
    expectPhase(s, 'lobby');
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!clean) fail('Введи имя');
    if ([...clean].length > 12) fail('Имя слишком длинное: не больше 12 символов');
    if (s.players.some((p) => p.name.toLowerCase() === clean.toLowerCase())) fail('Это имя уже занято');
    if (s.players.length >= MAX_PLAYERS) fail(`Все ${MAX_PLAYERS} мест заняты`);
    checkToken(s, token);
    s.players.push({ id: randomId(ctx), name: clean, score: 0, token });
  },

  claim(s, { playerId, token }) {
    const player = findPlayer(s, playerId);
    if (player.token) fail('Это место занято');
    checkToken(s, token);
    player.token = token;
  },

  // In the lobby the seat disappears; later the name and score stay for whoever claims it.
  freeSeat(s, { playerId }) {
    const player = findPlayer(s, playerId);
    if (s.phase === 'lobby') s.players = s.players.filter((p) => p !== player);
    else player.token = null;
  },

  showLobby(s) {
    expectPhase(s, 'lobby');
    s.ambient = false;
  },

  setCycles(s, { value }, ctx) {
    expectPhase(s, 'lobby');
    if (!Number.isInteger(value) || value < 1 || value > CYCLES) fail('Choose 1, 2 or 3 cycles');
    if (s.players.length * value > ctx.tasks.characters.length) fail('There are not enough characters for that many cycles');
    s.cycles = value;
  },

  toggleRound(s, { kind }, ctx) {
    expectPhase(s, 'lobby');
    if (!PLAN.includes(kind)) fail('There is no such round');
    s.plan = planOf(s).map((r) => (r.kind === kind ? { kind, on: !r.on } : r));
    if (!plannedRounds(s, ctx).length) fail('Keep at least one round');
  },

  // Swaps with the neighbour above (-1) or below (1), whether that one is on or off.
  moveRound(s, { kind, delta }) {
    expectPhase(s, 'lobby');
    const plan = planOf(s);
    const from = plan.findIndex((r) => r.kind === kind);
    if (from < 0) fail('There is no such round');
    if ((delta !== 1 && delta !== -1) || !plan[from + delta]) fail('The round cannot move there');
    [plan[from], plan[from + delta]] = [plan[from + delta], plan[from]];
    s.plan = plan;
  },

  start(s, _action, ctx) {
    expectPhase(s, 'lobby');
    if (!s.players.length) fail('Nobody has joined yet');
    s.rounds = plannedRounds(s, ctx);
    if (!s.rounds.length) fail('Turn on at least one round');
    s.breakAt = played(s, ctx).indexOf('break');
    const cycles = cycleChoice(s, ctx).value;
    const deck = shuffle(ctx.tasks.characters.keys(), ctx).slice(0, s.players.length * cycles);
    s.r3 = { deck, cycles, cycle: 0, deadline: 0, order: [], current: null, entries: [] };
    const songs = ctx.songs ?? [];
    const files = Object.fromEntries(songs.map((file) => [randomId(ctx), file]));
    s.songs = songs.length ? { order: songOrder(files, ctx), files, level: null, plays: 0, from: null, startedAt: null, stoppedAt: null } : null;
    enter(s, 'intro');
  },

  buzz(s, { playerId }, ctx) {
    expectPhase(s, ...BUZZING);
    if (!s.q.eligible.includes(playerId) || s.q.out.includes(playerId)) fail('Сейчас ты не отвечаешь');
    if (waitsForClip(s)) fail('Песня ещё не звучала');
    if (s.q.buzzedBy) fail('Кто-то уже отвечает');
    s.q.buzzedBy = playerId;
    stopSong(s, ctx);
  },

  correct(s, { playerId }, ctx) {
    const player = answering(s, playerId);
    const before = { type: 'correct', playerId, phase: s.phase, q: structuredClone(s.q) };
    let change = 0;
    if (s.phase === 'tie') s.tieWinner = playerId; // decides first place, adds no point
    else change = addPoints(player, roundName(s) === 'truth' ? 2 : 1);
    endQuestion(s, playerId, ctx);
    s.judged = { ...before, change, step: s.step };
  },

  wrong(s, { playerId }) {
    const player = answering(s, playerId);
    const change = s.phase === 'question' && roundName(s) === 'truth' ? addPoints(player, -1) : 0;
    s.judged = { type: 'wrong', playerId, phase: s.phase, q: structuredClone(s.q), change, step: s.step };
    s.q.out.push(playerId);
    s.q.buzzedBy = null;
  },

  // Back to the moment before the last judgement: that player is answering again.
  undo(s, _action, ctx) {
    const last = undoable(s) ?? fail('There is nothing to undo');
    addPoints(findPlayer(s, last.playerId), -last.change);
    if (last.type === 'correct') {
      if (last.phase === 'tie') s.tieWinner = null;
      enter(s, last.phase);
    }
    s.q = { ...last.q, hintShown: s.q.hintShown };
    s.judged = null;
    stopSong(s, ctx);
  },

  hint(s) {
    expectPhase(s, 'question');
    if (!HINT_ROUNDS.includes(roundName(s))) fail('This round has no hints');
    s.q.hintShown = true;
  },

  // value is an index into CLIPS: the length just heard, or the next one.
  play(s, { value }, ctx) {
    expectPhase(s, 'question');
    if (roundName(s) !== 'songs') fail('This round has no songs');
    if (s.q.buzzedBy) fail('Somebody is answering');
    const { level } = s.songs;
    if (!Object.hasOwn(CLIPS, value) || (value !== level && value !== (level ?? -1) + 1)) fail('Clips get longer one step at a time');
    s.songs.level = value;
    s.songs.plays += 1;
    startSong(s, null, ctx);
  },

  // Plays from any second the host picks, also once the answer is shown.
  seek(s, { value }, ctx) {
    expectPhase(s, 'question', 'answer');
    if (roundName(s) !== 'songs') fail('This round has no songs');
    if (s.q.buzzedBy) fail('Somebody is answering');
    if (!Number.isFinite(value) || value < 0) fail('There is no such place in the song');
    s.songs.plays += 1;
    startSong(s, value, ctx);
  },

  pause(s, _action, ctx) {
    expectPhase(s, 'question', 'answer');
    if (roundName(s) !== 'songs') fail('This round has no songs');
    stopSong(s, ctx);
  },

  reveal(s, _action, ctx) {
    expectPhase(s, ...BUZZING);
    endQuestion(s, null, ctx);
  },

  describe(s, { playerId, text, final }) {
    expectPhase(s, 'write', 'draw');
    const entry = entryOf(s, playerId);
    const rewriting = s.phase === 'draw';
    if (rewriting ? entry.status !== 'rewriting' : entry.submitted) fail('Описание уже отправлено');
    if (typeof text !== 'string') fail('Напиши описание');
    const draft = [...text].slice(0, TEXT_LIMIT).join('');
    if (rewriting) {
      entry.rewrite.text = draft;
      if (final === true) finishRewrite(s, entry);
      return;
    }
    entry.text = draft;
    entry.submitted = final === true;
    if (s.r3.entries.every((e) => e.submitted)) endWriting(s);
  },

  timeUp(s, _action, ctx) {
    expectPhase(s, 'write', 'fill');
    if (s.phase === 'fill') endFill(s, ctx);
    else endWriting(s);
  },

  fill(s, { playerId, texts, final }, ctx) {
    expectPhase(s, 'fill');
    const entry = s.feud.entries.find((e) => e.playerId === playerId) ?? fail('Игрок не найден');
    if (entry.submitted) fail('Ответы уже отправлены');
    if (!Array.isArray(texts) || texts.length !== entry.texts.length || texts.some((t) => typeof t !== 'string')) fail('Напиши ответы');
    entry.texts = texts.map((text) => [...text].slice(0, ANSWER_LIMIT).join(''));
    entry.submitted = final === true;
    if (s.feud.entries.every((e) => e.submitted)) endFill(s, ctx);
  },

  // value is a listed answer, or -1 for none of them.
  sortAnswer(s, { group, value }, ctx) {
    expectPhase(s, 'check');
    const found = Number.isInteger(group) && s.feud.groups[group];
    if (!found) fail('There is no such answer');
    const { answers } = ctx.tasks.feud[s.item][found.question];
    if (!Number.isInteger(value) || value < -1 || value >= answers.length) fail('There is no such answer');
    Object.assign(found, { answer: value < 0 ? null : value, sorted: true });
  },

  pictureReady(s, { playerId, picture }) {
    Object.assign(drawn(s, playerId, 'pending'), { status: 'ready', picture });
  },

  pictureFailed(s, { playerId, reason = null }) {
    Object.assign(drawn(s, playerId, 'pending'), { status: 'failed', reason });
  },

  retryPicture(s, { playerId }) {
    Object.assign(drawn(s, playerId, 'failed'), { status: 'pending', reason: null });
  },

  rewriteSame(s, { playerId }, ctx) {
    expectPhase(s, 'draw');
    startRewrite(s, playerId, entryOf(s, playerId).character, ctx);
  },

  rewriteNew(s, { playerId }, ctx) {
    expectPhase(s, 'draw');
    const free = freeCharacters(s, ctx);
    if (!free.length) fail('No unused characters are left');
    startRewrite(s, playerId, shuffle(free, ctx)[0], ctx);
  },

  rewriteTimeUp(s, { playerId }) {
    finishRewrite(s, drawn(s, playerId, 'rewriting'));
  },

  skipPicture(s, { playerId }) {
    const entry = drawn(s, playerId, 'failed');
    entry.status = 'skipped';
    award(s, entry, FALLBACK_POINTS);
  },

  rate(s, { playerId, value }) {
    expectPhase(s, 'rate');
    findPlayer(s, playerId);
    const entry = entryOf(s, s.r3.current);
    if (playerId === entry.playerId) fail('Свою картинку оценивать нельзя');
    if (Object.hasOwn(entry.ratings, playerId)) fail('Твоя оценка уже принята');
    if (!Number.isInteger(value) || value < 1 || value > 5) fail('Оценка должна быть от 1 до 5');
    entry.ratings[playerId] = value;
    if (s.players.every((p) => p.id === entry.playerId || Object.hasOwn(entry.ratings, p.id))) endRating(s);
  },

  closeRating(s) {
    expectPhase(s, 'rate');
    endRating(s);
  },

  next(s, _action, ctx) {
    expectPhase(s, 'intro', 'answer', 'draw', 'rated', 'break', 'check', 'board', 'places', 'tieAnswer');
    if (s.phase === 'intro') {
      if (roundName(s) === 'describe') return startWriting(s, ctx);
      return roundName(s) === 'feud' ? startFill(s, ctx) : openQuestion(s, ctx);
    }
    if (s.phase === 'check') return enter(s, 'board');
    if (s.phase === 'board') {
      if (s.feud.board + 1 === ctx.tasks.feud[s.item].length) return openPlaces(s, ctx);
      s.feud.board += 1;
      return enter(s, 'board');
    }
    if (s.phase === 'places' && s.item + 1 < ctx.tasks.feud.length) {
      s.item += 1;
      return startFill(s, ctx);
    }
    if (s.phase === 'tieAnswer') return enter(s, 'final');
    if (s.phase === 'draw') {
      if (s.r3.entries.some((e) => UNFINISHED.includes(e.status))) {
        fail('Some pictures are not ready yet');
      }
      s.r3.order = shuffle(s.r3.entries.filter((e) => e.status === 'ready').map((e) => e.playerId), ctx);
      return s.r3.order.length ? openGuess(s, ctx) : endCycle(s, ctx);
    }
    if (s.phase === 'rated') {
      s.item += 1;
      return s.item < s.r3.order.length ? openGuess(s, ctx) : endCycle(s, ctx);
    }
    if (s.phase === 'answer' && s.item + 1 < itemsIn(s, ctx)) {
      s.item += 1;
      return openQuestion(s, ctx);
    }
    return nextRound(s, ctx);
  },

  // Ends the round early. Answers and ratings already given still count.
  skipRound(s, _action, ctx) {
    expectPhase(s, ...ROUND_PHASES);
    if (s.phase === 'rate') endRating(s);
    if (s.phase === 'check' || s.phase === 'board') openPlaces(s, ctx);
    s.q = freshQuestion(ctx.now, []);
    nextRound(s, ctx);
  },

  adjust(s, { playerId, delta }) {
    const player = findPlayer(s, playerId);
    if (delta !== 1 && delta !== -1) fail('Points change one at a time');
    addPoints(player, delta);
  },

  // step keeps rising, so taps from the previous game stay stale.
  newGame(s) {
    Object.assign(s, { rounds: [], round: 0, item: 0, q: freshQuestion(0, []), r3: null, songs: null, feud: null, tieWinner: null, ambient: true });
    for (const player of s.players) player.score = 0;
    enter(s, 'lobby');
  },
};
