// «100 к 1»: which listed answer a typed text means, and what a heat is worth. Pure.
const PLACE_POINTS = 3; // for the first place; each next place gets one less

const normalise = (text) => text.normalize('NFC').toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Text with no letters, such as an emoji, stays itself, so the host still sees it.
export const keyOf = (text) => normalise(text) || text.trim();

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

// How many wrong letters a word forgives. A number is either right or wrong.
function forgives(word) {
  if (/\p{N}/u.test(word) || word.length < 5) return 0;
  return word.length < 10 ? 1 : 2;
}

// Word by word: over a whole phrase, two wrong letters could turn «пить» into «есть».
function isTypo(text, wording) {
  const [typed, listed] = [text.split(' '), wording.split(' ')];
  return typed.length === listed.length && listed.every((word, i) => distance(typed[i], word) <= forgives(word));
}

export function matchAnswer(text, answers) {
  const key = keyOf(text);
  const wordings = answers.map((a) => [a.text, ...(a.also ?? [])].map(normalise));
  const exact = wordings.findIndex((list) => list.includes(key));
  if (exact >= 0) return { answer: exact, match: 'exact' };
  const near = wordings.flatMap((list, i) => (list.some((w) => isTypo(key, w)) ? [i] : []));
  return near.length === 1 ? { answer: near[0], match: 'typo' } : { answer: null, match: 'none' };
}

// One group for each different text under a question. sorted: nobody needs to look at it.
export function groupAnswers(entries, questions) {
  return questions.flatMap(({ answers }, question) => {
    const texts = new Map();
    for (const entry of entries) {
      const key = keyOf(entry.texts[question]);
      if (key && !texts.has(key)) texts.set(key, entry.texts[question].trim());
    }
    return [...texts].map(([key, text]) => {
      const { answer, match } = matchAnswer(text, answers);
      return { question, key, text, match, answer, sorted: match !== 'none' };
    });
  });
}

export const groupOf = (groups, question, text) => groups.find((g) => g.question === question && g.key === keyOf(text));

export function heatTotals(entries, groups, questions) {
  return entries.map(({ playerId, texts }) => ({
    playerId,
    total: texts.reduce((sum, text, q) => sum + (questions[q].answers[groupOf(groups, q, text)?.answer]?.points ?? 0), 0),
  }));
}

export function heatPlaces(totals) {
  return totals.map(({ playerId, total }) => {
    // Equal totals share a place, and the next place follows without a gap.
    const place = 1 + new Set(totals.filter((t) => t.total > total).map((t) => t.total)).size;
    return { playerId, total, place, points: total > 0 ? Math.max(0, PLACE_POINTS + 1 - place) : 0 };
  }).sort((a, b) => a.place - b.place);
}
