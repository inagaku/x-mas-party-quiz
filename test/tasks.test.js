import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { keyOf, matchAnswer } from '../src/feud.js';

const tasks = JSON.parse(readFileSync(new URL('../content/tasks.json', import.meta.url), 'utf8'));
const graphemes = (s) => [...new Intl.Segmenter('ru').segment(s)].map((g) => g.segment);
const words = (s) => s.toLowerCase().replaceAll('ё', 'е').match(/\p{L}+/gu) ?? [];

test('counts', () => {
  const counts = { emoji: 8, humans: 12, characters: 30, descriptions: 12, truth: 6 };
  for (const [key, n] of Object.entries(counts)) assert.equal(tasks[key].length, n, key);
  assert.equal(tasks.tie.answer, 'Зверополис');
});

test('emoji puzzles and hints', () => {
  for (const { emojis } of [...tasks.emoji, tasks.tie]) {
    const parts = graphemes(emojis);
    assert.ok(parts.length >= 4 && parts.length <= 5, emojis);
    assert.ok(parts.every((p) => /\p{Extended_Pictographic}/u.test(p)), emojis);
  }
  for (const { answer, hint } of [...tasks.emoji, ...tasks.humans, ...tasks.descriptions]) assert.ok(answer && hint, answer);
});

test('picture files exist and are not repeated', () => {
  for (const { file } of tasks.humans) assert.ok(existsSync(new URL(`../cartoon-characters/${file}`, import.meta.url)), file);
  assert.equal(new Set(tasks.humans.map((h) => h.file)).size, 12);
});

test('characters are unique and not among the pictures', () => {
  assert.equal(new Set(tasks.characters.map((c) => c.name)).size, 30);
  for (const { name, from } of tasks.characters) {
    assert.ok(from, name);
    for (const { answer } of tasks.humans) assert.ok(!words(answer).join(' ').includes(words(name).join(' ')), name);
  }
});

test('descriptions fit the card and do not give the answer away', () => {
  for (const { text, answer, hint } of tasks.descriptions) {
    assert.ok(text.length <= 175 && hint.length <= 85, `${answer}: ${text.length}, ${hint.length}`);
    const used = words(`${text} ${hint}`);
    for (const word of words(answer).filter((w) => w.length >= 4)) assert.ok(!used.includes(word), `${answer}: ${word}`);
  }
});

test('truth or AI', () => {
  for (const { statements, invented, sources, note } of tasks.truth) {
    assert.equal(statements.length, 3);
    for (const s of statements) assert.ok(s.length <= 90, `${s.length}: ${s}`);
    assert.ok([0, 1, 2].includes(invented));
    assert.ok(sources.length >= 2 && sources.every((u) => u.startsWith('https://')));
    assert.ok(note);
  }
  assert.equal(new Set(tasks.truth.map((t) => t.invented)).size, 3);
});

test('100 к 1: three forms of five questions, with answers from the best down', () => {
  assert.deepEqual(tasks.feud.map((heat) => heat.length), [5, 5, 5]);
  const all = tasks.feud.flat();
  assert.equal(new Set(all.map((q) => q.question)).size, 15);
  for (const { question, answers } of all) {
    assert.ok(question.length <= 80, question);
    assert.ok(answers.length >= 5 && answers.length <= 8, `${question}: ${answers.length} answers`);
    const points = answers.map((a) => a.points);
    assert.ok(points.every((n, i) => Number.isInteger(n) && n > 0 && (i === 0 || n <= points[i - 1])), `${question}: ${points}`);
    assert.ok(points.reduce((sum, n) => sum + n) <= 100, `${question}: more than 100 points`);
    for (const { text } of answers) assert.ok(text.length <= 24, text);
    const wordings = answers.flatMap((a) => [a.text, ...(a.also ?? [])].map(keyOf));
    assert.deepEqual(wordings.filter((w, i) => wordings.indexOf(w) !== i), [], question);
  }
});

test('100 к 1: eating less is about losing weight', () => {
  const { answers } = tasks.feud.flat().find((q) => q.question.startsWith('Что люди обещают'));
  assert.equal(answers[matchAnswer('меньше есть', answers).answer]?.text, 'Похудеть');
});
