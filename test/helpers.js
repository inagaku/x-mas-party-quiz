import { dispatch } from '../src/game.js';

// mulberry32: a small seeded generator, so runs repeat exactly
function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const two = (make) => [make(1), make(2)];

export const ctx = {
  now: 1_000_000,
  random: seeded(1),
  tasks: {
    emoji: two((n) => ({ emojis: `🎬${n}`, answer: `ОтветЭмодзи${n}`, hint: `ПодсказкаЭмодзи${n}` })),
    humans: two((n) => ({ file: `0${n}-secret-hero.png`, answer: `ОтветГерой${n}`, hint: `ПодсказкаГерой${n}` })),
    characters: Array.from({ length: 14 }, (_, i) => ({ name: `Персонаж-${i}!`, from: `Мультфильм ${i}` })),
    descriptions: two((n) => ({ text: `Описание ${n}`, answer: `ОтветОписание${n}`, hint: `ПодсказкаОписание${n}` })),
    truth: two((n) => ({ statements: ['а', 'б', 'в'], invented: n, sources: [`https://source${n}.example.com`], note: `СекретнаяЗаметка${n}` })),
    tie: { emojis: '🦊🐰', answer: 'Зверополис' },
  },
};

// Applies actions in order, filling in the current step where an action omits it.
export function play(state, ...actions) {
  return actions.reduce((s, action) => dispatch(s, { step: s.step, ...action }, ctx), state);
}
