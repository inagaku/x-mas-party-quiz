// All game rules. Pure: time, randomness and tasks come in through ctx.

export class GameError extends Error {
  name = 'GameError';
}

const fail = (message) => {
  throw new GameError(message);
};

// Task list behind each speed round; round 2 has none.
const SPEED_ROUNDS = ['emoji', 'humans', null, 'descriptions', 'truth'];
const HINT_ROUNDS = [0, 1];
const STEPPED = ['buzz', 'correct', 'wrong', 'hint', 'reveal', 'next'];

const randomId = (ctx) => Math.floor(ctx.random() * 36 ** 8).toString(36);

const freshQuestion = (openedAt, eligible) => ({
  openedAt, buzzedBy: null, out: [], hintShown: false, solvedBy: null, eligible,
});

export function createGame(ctx) {
  return {
    phase: 'lobby', step: 0, round: 0, item: 0,
    players: [],
    q: freshQuestion(0, []),
    r3: null,
    pics: Object.fromEntries(ctx.tasks.humans.map(({ file }) => [randomId(ctx), file])),
    tieWinner: null,
  };
}

export function dispatch(state, action, ctx) {
  if (!Object.hasOwn(ACTIONS, action.type)) fail('Неизвестное действие');
  if (STEPPED.includes(action.type) && action.step !== state.step) fail('Этот вопрос уже закрыт');
  const s = structuredClone(state);
  ACTIONS[action.type](s, action, ctx);
  return s;
}

function expectPhase(s, ...phases) {
  if (!phases.includes(s.phase)) fail('Сейчас это сделать нельзя');
}

const findPlayer = (s, playerId) => s.players.find((p) => p.id === playerId) ?? fail('Игрок не найден');

function checkToken(s, token) {
  if (typeof token !== 'string' || !token) fail('Не удалось войти, обновите страницу');
  if (s.players.some((p) => p.token === token)) fail('Вы уже в игре');
}

function enter(s, phase) {
  s.phase = phase;
  s.step += 1;
}

function openQuestion(s, ctx, eligible = s.players.map((p) => p.id)) {
  s.q = freshQuestion(ctx.now, eligible);
  enter(s, 'question');
}

function endQuestion(s, solvedBy) {
  s.q.solvedBy = solvedBy;
  s.q.buzzedBy = null;
  enter(s, 'answer');
}

// The host may only judge the player who is answering right now.
function answering(s, playerId) {
  expectPhase(s, 'question');
  if (!playerId || s.q.buzzedBy !== playerId) fail('Этот игрок сейчас не отвечает');
  return findPlayer(s, playerId);
}

const ACTIONS = {
  join(s, { name, token }, ctx) {
    expectPhase(s, 'lobby');
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!clean) fail('Введите имя');
    if ([...clean].length > 12) fail('Имя слишком длинное: не больше 12 символов');
    if (s.players.some((p) => p.name.toLowerCase() === clean.toLowerCase())) fail('Это имя уже занято');
    if (s.players.length >= 4) fail('Все четыре места заняты');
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

  start(s, _action, ctx) {
    expectPhase(s, 'lobby');
    if (s.players.length < 2) fail('Нужно хотя бы два игрока');
    openQuestion(s, ctx);
  },

  buzz(s, { playerId }) {
    expectPhase(s, 'question');
    if (!s.q.eligible.includes(playerId) || s.q.out.includes(playerId)) fail('Сейчас вы не отвечаете');
    if (s.q.buzzedBy) fail('Кто-то уже отвечает');
    s.q.buzzedBy = playerId;
  },

  correct(s, { playerId }) {
    answering(s, playerId).score += 1;
    endQuestion(s, playerId);
  },

  wrong(s, { playerId }) {
    answering(s, playerId);
    s.q.out.push(playerId);
    s.q.buzzedBy = null;
  },

  hint(s) {
    expectPhase(s, 'question');
    if (!HINT_ROUNDS.includes(s.round)) fail('В этом раунде нет подсказок');
    s.q.hintShown = true;
  },

  reveal(s) {
    expectPhase(s, 'question');
    endQuestion(s, null);
  },

  next(s, _action, ctx) {
    expectPhase(s, 'answer');
    if (s.item + 1 < ctx.tasks[SPEED_ROUNDS[s.round]].length) {
      s.item += 1;
    } else if (s.round === SPEED_ROUNDS.length - 1) {
      return enter(s, 'final');
    } else {
      s.round += 1;
      s.item = 0;
      if (!SPEED_ROUNDS[s.round]) return enter(s, 'write');
    }
    openQuestion(s, ctx);
  },

  adjust(s, { playerId, delta }) {
    const player = findPlayer(s, playerId);
    if (delta !== 1 && delta !== -1) fail('Очки меняются только по одному');
    player.score = Math.max(0, player.score + delta);
  },

  // step keeps rising, so taps from the previous game stay stale.
  newGame(s) {
    Object.assign(s, { round: 0, item: 0, q: freshQuestion(0, []), r3: null, tieWinner: null });
    for (const player of s.players) player.score = 0;
    enter(s, 'lobby');
  },
};
