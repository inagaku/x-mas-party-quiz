import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { finalWait, greeting, INTROS, phoneHtml, screenHtml } from '../public/render.js';
import { missOf } from '../public/stage.js';

const at = (extra = {}, score = 3) => ({ step: 5, out: [], buzzedBy: null, players: [{ id: 'a', name: 'Аня', score }, { id: 'b', name: 'Миша', score: 1 }], ...extra });

test('a wrong answer is announced with the points it took, until someone buzzes', () => {
  const buzzed = at({ buzzedBy: 'a' });
  const wrong = at({ out: ['a'] }, 2);
  const miss = missOf(buzzed, wrong);
  assert.deepEqual(miss, { id: 'a', lost: 1 });
  assert.equal(missOf(wrong, at({ out: ['a'], hint: 'x' }, 2), miss), miss, 'a hint changes nothing');
  assert.equal(missOf(wrong, at({ out: ['a'], buzzedBy: 'b' }, 2), miss), null);
  assert.equal(missOf(wrong, at({ step: 6 }, 2), miss), null, 'the next question');
  assert.deepEqual(missOf(at({ buzzedBy: 'a' }, 0), at({ out: ['a'] }, 0)), { id: 'a', lost: 0 }, 'never below zero');
  assert.equal(missOf(undefined, wrong), null, 'a page that has just opened');
  assert.equal(missOf(wrong, buzzed, miss), null, 'the host took it back');
});

const screen = (v, miss) => screenHtml({ role: 'screen', phase: 'question', round: 0, item: 0, itemCount: 6, rounds: 5, ...v }, miss);

test('the screen says who missed and what it cost', () => {
  const truth = at({ kind: 'truth', out: ['a'], task: { statements: ['а', 'б', 'в'] } }, 2);
  assert.ok(screen(truth, { id: 'a', lost: 1 }).includes('Аня: мимо! −1<'));
  assert.ok(screen(truth, { id: 'a', lost: 0 }).includes('Аня: мимо!<'));
  assert.ok(!screen(truth).includes('мимо'));
});

test('a bulb for each length of the clip', () => {
  const lit = (clip) => (screen(at({ kind: 'songs', task: { clip } })).match(/class="on"/g) ?? []).length;
  assert.deepEqual([null, 0, 500, 4000, 16000].map(lit), [0, 0, 1, 4, 6]);
});

test('the final opens the winner last, and phones wait for it', () => {
  const final = (scores, winners) => ({ phase: 'final', winners, players: scores.map((score, i) => ({ id: `p${i}`, name: `Игрок ${i}`, score })) });
  assert.deepEqual([final([9, 7, 5, 1], ['p0']), final([9], ['p0']), final([9, 9], ['p0', 'p1']), final([9, 9], ['p1'])].map((v) => Math.round(finalWait(v))), [4400, 1600, 1600, 3000]);
  const v = { ...final([9, 7], ['p0']), buzzedBy: null, solvedBy: null, me: { id: 'p0', name: 'Игрок 0', score: 9, place: 1 } };
  assert.ok(!phoneHtml({ ...v, hush: true }).includes('место'));
  assert.ok(phoneHtml(v).includes('Первое место!'));
});

test('the greeting turns with the year', () => {
  assert.equal(greeting(new Date(2026, 11, 31, 23, 59)), 'С наступающим 2027!');
  assert.equal(greeting(new Date(2027, 0, 1)), 'С Новым 2027 годом!');
});

test('the rules promise as many questions as there are', () => {
  const tasks = JSON.parse(readFileSync(new URL('../content/tasks.json', import.meta.url), 'utf8'));
  for (const [kind, { volume }] of Object.entries(INTROS)) if (volume) assert.equal(parseInt(volume, 10), tasks[kind].length, kind);
});
