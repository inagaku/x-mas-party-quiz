// What each role may see. Every view is built from a list of fields, never by copying state.
import {
  ANSWER_MS, breakNext, BUZZING, CLIPS, CYCLES, cycleChoice, FILL_MS, freeCharacters, itemsIn, plannedRounds, ROUND_PHASES, roundName, roundPlan, undoable, UNFINISHED, waitsForClip, WHOLE_MS, winners,
} from './game.js';
import { groupOf } from './feud.js';
import { songOf } from './songs.js';

const ROUND_NAMES = {
  emoji: 'Emoji Cipher', humans: 'Characters as Humans', describe: 'Describe It to the AI',
  songs: 'Guess the Song', descriptions: 'Funny Descriptions', feud: '«100 к 1»', truth: 'Truth or AI',
};
const PICTURE_PHASES = ['guess', 'rate', 'rated'];
const REVEALED = ['answer', 'tieAnswer', 'rate', 'rated'];
const OUT_PHASES = [...BUZZING, ...REVEALED];

const FORM_PHASES = ['fill', 'check', 'board', 'places'];

const inCycle = (phase) => phase === 'write' || phase === 'draw' || PICTURE_PHASES.includes(phase);
const currentEntry = (s) => s.r3.entries.find((e) => e.playerId === s.r3.current);
const characterName = (entry, ctx) => ctx.tasks.characters[entry.character].name;

// The task on show with everything known about it; viewFor decides who gets which part.
function currentTask(s, ctx) {
  if (s.phase === 'tie' || s.phase === 'tieAnswer') {
    const { emojis, answer } = ctx.tasks.tie;
    return { task: { emojis }, answer };
  }
  if (PICTURE_PHASES.includes(s.phase)) {
    const entry = currentEntry(s);
    return { task: { picture: entry.picture }, answer: characterName(entry, ctx) };
  }
  if (s.phase !== 'question' && s.phase !== 'answer') return {};
  if (roundName(s) === 'songs') {
    const { order, files, level, plays, from } = s.songs; // clip 0: the host plays it by hand
    return { task: { clip: !plays ? null : from == null ? CLIPS[level] : 0 }, answer: songOf(files[order[s.item]]).title };
  }
  const t = ctx.tasks[roundName(s)][s.item];
  switch (roundName(s)) {
    case 'emoji':
      return { task: { emojis: t.emojis }, answer: t.answer, hint: t.hint };
    case 'humans': {
      const [picture] = Object.entries(s.pics).find(([, file]) => file === t.file);
      return { task: { picture }, answer: t.answer, hint: t.hint };
    }
    case 'descriptions':
      return { task: { text: t.text }, answer: t.answer, hint: t.hint };
    default:
      return { task: { statements: t.statements }, answer: { invented: t.invented, note: t.note } };
  }
}

function itemCount(s, ctx) {
  if (s.phase === 'question' || s.phase === 'answer' || FORM_PHASES.includes(s.phase)) return itemsIn(s, ctx);
  return PICTURE_PHASES.includes(s.phase) ? s.r3.order.length : null;
}

// For the TV: what to play. For the host: where the song is now. The address says nothing about the title.
function song(s, role, ctx) {
  if (role === 'phone' || roundName(s) !== 'songs' || (s.phase !== 'question' && s.phase !== 'answer')) return null;
  const { order, files, level, plays } = s.songs;
  // A save from before the player has none of these.
  const { from: chosen = null, startedAt = null, stoppedAt = null } = s.songs;
  const id = order[s.item];
  const from = chosen ?? songOf(files[id]).from;
  const length = chosen !== null ? WHOLE_MS : s.phase === 'answer' ? ANSWER_MS : CLIPS[level] ?? null;
  if (role === 'screen') return { id, next: order[s.item + 1] ?? null, from, ms: stoppedAt === null ? length : null, plays };
  const played = startedAt === null ? 0 : Math.min((stoppedAt ?? ctx.now) - startedAt, length);
  return { id, at: from + played / 1000, leftMs: startedAt === null || stoppedAt !== null ? 0 : length - played };
}

// How many songs are still to come or being played; 0 means the TV needs no sound.
function songCount(s, ctx) {
  if (s.phase === 'lobby') return plannedRounds(s, ctx).includes('songs') ? ctx.songs.length : 0;
  return s.songs && s.round <= s.rounds.indexOf('songs') ? s.songs.order.length : 0;
}

function finished(s) {
  if (s.phase === 'write') return s.r3.entries.filter((e) => e.submitted).map((e) => e.playerId);
  if (s.phase === 'fill') return s.feud.entries.filter((e) => e.submitted).map((e) => e.playerId);
  return s.phase === 'rate' ? Object.keys(currentEntry(s).ratings) : null;
}

function reveal(s, ctx) {
  if (s.phase !== 'rate' && s.phase !== 'rated') return null;
  const entry = currentEntry(s);
  return { name: characterName(entry, ctx), text: entry.text, authorId: entry.playerId, points: entry.points };
}

const heat = (s, ctx) => ctx.tasks.feud[s.item];
const whoWrote = (s, question, wanted) => s.feud.entries
  .filter((e) => wanted(groupOf(s.feud.groups, question, e.texts[question]))).map((e) => e.playerId);

// One question of «100 к 1» with its listed answers and who gave them. Other wordings stay out.
function board(s, ctx) {
  if (s.phase !== 'board') return null;
  const number = s.feud.board;
  const { question, answers } = heat(s, ctx)[number];
  return {
    number: number + 1, count: heat(s, ctx).length, question,
    answers: answers.map(({ text, points }, i) => ({ text, points, by: whoWrote(s, number, (group) => group?.answer === i) })),
  };
}

// For the host: what the game could not match, or matched only through a typo.
function form(s, ctx) {
  if (s.phase !== 'check') return null;
  const open = s.feud.groups.map((group, index) => ({ ...group, index })).filter((group) => group.match !== 'exact');
  return heat(s, ctx).map(({ question, answers }, q) => ({
    question, answers: answers.map((a) => a.text),
    groups: open.filter((group) => group.question === q).map(({ index, text, match, answer, sorted }) => ({
      index, text, by: whoWrote(s, q, (group) => group === s.feud.groups[index]), match, answer, sorted,
    })),
  })).filter(({ groups }) => groups.length);
}

// What follows this round, or null for the end of the game.
function afterRound(s) {
  if (breakNext(s)) return 'Break';
  return s.round + 1 < (s.rounds?.length ?? 0) ? `Round ${s.round + 2}: ${ROUND_NAMES[s.rounds[s.round + 1]]}` : null;
}

// Label for the Next button, or null when the rules would refuse it.
function nextLabel(s, ctx) {
  const nextRound = () => afterRound(s) ?? (winners(s).length > 1 ? 'Tie-breaker' : 'Final');
  const afterCycle = () => {
    if (s.r3.cycle + 1 < (s.r3.cycles ?? CYCLES)) return `Start cycle ${s.r3.cycle + 2}: writing`;
    return nextRound();
  };
  const startHeat = (n) => `Start heat ${n}: ${(ctx.fillMs ?? FILL_MS) / 1000} seconds`;
  switch (s.phase) {
    case 'intro':
      if (roundName(s) === 'feud') return startHeat(1);
      return roundName(s) === 'describe' ? 'Start writing' : 'First question';
    case 'answer': {
      const count = itemCount(s, ctx);
      if (s.item + 1 < count) return `Question ${s.item + 2} of ${count}`;
      return nextRound();
    }
    case 'draw':
      if (s.r3.entries.some((e) => UNFINISHED.includes(e.status))) return null;
      return s.r3.entries.some((e) => e.status === 'ready') ? 'Show the pictures' : afterCycle();
    case 'rated':
      return s.item + 1 < s.r3.order.length ? 'Next picture' : afterCycle();
    case 'break':
      return nextRound();
    case 'check': {
      const left = s.feud.groups.filter((g) => !g.sorted).length;
      return `Show answers${left ? ` (${left} unsorted)` : ''}`;
    }
    case 'board':
      return s.feud.board + 1 < heat(s, ctx).length ? `Question ${s.feud.board + 2} of ${heat(s, ctx).length}` : 'Places';
    case 'places':
      return s.item + 1 < itemsIn(s, ctx) ? startHeat(s.item + 2) : nextRound();
    case 'tieAnswer':
      return 'Final';
    default:
      return null;
  }
}

// Equal scores share a place, except that a tie-break winner stands alone at the top.
function place(s, player) {
  const higher = s.players.filter((p) => p.score > player.score).length;
  const top = winners(s);
  const lostTieBreak = higher === 0 && !top.includes(player.id);
  return lostTieBreak ? 2 : higher + 1;
}

// The entry a player is writing for: any during writing, later only an open rewrite.
function writingEntry(s, id) {
  if (s.phase !== 'write' && s.phase !== 'draw') return null;
  return s.r3.entries.find((e) => e.playerId === id && (s.phase === 'write' || e.status === 'rewriting'));
}

function me(s, player, ctx) {
  const { id, name, score } = player;
  const writing = writingEntry(s, id);
  const filling = s.phase === 'fill' ? s.feud.entries.find((e) => e.playerId === id) : null;
  return {
    id, name, score,
    canBuzz: BUZZING.includes(s.phase) && s.q.eligible.includes(id) && !s.q.out.includes(id) && !s.q.buzzedBy && !waitsForClip(s),
    isOut: OUT_PHASES.includes(s.phase) && s.q.out.includes(id),
    isAuthor: PICTURE_PHASES.includes(s.phase) && s.r3.current === id,
    character: writing ? characterName(writing.rewrite ?? writing, ctx) : null,
    text: writing ? (writing.rewrite ?? writing).text : null,
    submitted: writing ? !writing.rewrite && writing.submitted : filling?.submitted ?? null,
    questions: filling ? heat(s, ctx).map((q) => q.question) : null,
    texts: filling ? [...filling.texts] : null,
    empty: s.phase === 'draw' && s.r3.entries.some((e) => e.playerId === id && e.status === 'empty'),
    rated: s.phase === 'rate' ? Object.hasOwn(currentEntry(s).ratings, id) : null,
    place: s.phase === 'final' ? place(s, player) : null,
  };
}

export function viewFor(s, who, ctx) {
  const isHost = who.role === 'host';
  const judged = undoable(s);
  const { task = null, answer = null, hint = null } = currentTask(s, ctx);
  const hintShown = hint !== null && s.q.hintShown;
  const deadline = { write: s.r3, fill: s.feud }[s.phase]?.deadline ?? null;
  const view = {
    role: who.role,
    phase: s.phase,
    step: s.step,
    ambient: s.phase === 'lobby' && Boolean(s.ambient),
    round: s.round,
    kind: roundName(s) ?? null,
    rounds: s.rounds?.length ?? 0,
    item: s.item,
    itemCount: itemCount(s, ctx),
    cycle: inCycle(s.phase) ? s.r3.cycle : null,
    cycles: s.r3 ? s.r3.cycles ?? CYCLES : null,
    msLeft: deadline === null ? null : Math.max(0, deadline - ctx.now),
    players: s.players.map(({ id, name, score }) => ({ id, name, score })),
    buzzedBy: s.q.buzzedBy,
    eligible: s.phase === 'tie' || s.phase === 'tieAnswer' ? [...s.q.eligible] : null,
    out: OUT_PHASES.includes(s.phase) ? [...s.q.out] : [],
    winners: s.phase === 'final' ? winners(s) : null,
    solvedBy: REVEALED.includes(s.phase) ? s.q.solvedBy : null,
    finished: finished(s),
    drawing: s.phase === 'draw' ? s.r3.entries.some((e) => UNFINISHED.includes(e.status)) : null,
    reveal: reveal(s, ctx),
    board: board(s, ctx),
    places: s.phase === 'places' ? s.feud.places.map((p) => ({ ...p })) : null,
    songs: songCount(s, ctx),
    song: song(s, who.role, ctx),
    task,
    answer: isHost || REVEALED.includes(s.phase) ? answer : null,
    hint: isHost || hintShown ? hint : null,
  };
  if (isHost) {
    return {
      ...view,
      hintShown,
      undo: judged && { type: judged.type, playerId: judged.playerId },
      setup: s.phase === 'lobby' ? { ...cycleChoice(s, ctx), plan: roundPlan(s, ctx), ignoredSongs: ctx.ignoredSongs ?? [] } : null,
      entries: inCycle(s.phase)
        ? s.r3.entries.map((e) => ({
          playerId: e.playerId, character: characterName(e, ctx), text: e.text,
          status: e.status, points: e.points, submitted: e.submitted, reason: e.reason ?? null,
        }))
        : null,
      form: form(s, ctx),
      freeCharacters: s.phase === 'draw' ? freeCharacters(s, ctx).length : null,
      clipLevel: s.songs?.level ?? null,
      elapsedMs: BUZZING.includes(s.phase) ? ctx.now - s.q.openedAt : null,
      next: nextLabel(s, ctx),
      skip: ROUND_PHASES.includes(s.phase) ? afterRound(s) ?? 'the result' : null,
    };
  }
  if (who.role !== 'phone') return view;
  const player = s.players.find((p) => p.id === who.playerId);
  if (player) {
    const rewrite = s.phase === 'draw' ? writingEntry(s, player.id)?.rewrite : null;
    if (rewrite) view.msLeft = Math.max(0, rewrite.deadline - ctx.now);
    return { ...view, me: me(s, player, ctx), freeSeats: null };
  }
  return {
    ...view,
    me: null,
    freeSeats: s.players.filter((p) => !p.token).map(({ id, name }) => ({ id, name })),
  };
}
