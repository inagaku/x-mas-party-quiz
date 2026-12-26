import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bear, NAMES, rider } from '../public/animals.js';
import { CAFES, PHONE, rocket, tram, TV, wheel } from '../public/market.js';
import { cafe, COUNT, person } from '../public/people.js';

const drawings = {
  ...Object.fromEntries(Object.entries(TV).map(([k, v]) => [`tv ${k}`, v])),
  ...Object.fromEntries(Object.entries(PHONE).map(([k, v]) => [`phone ${k}`, v])),
  bear, rocket, tram, wheel: wheel(112),
};
for (const name of NAMES) for (const ride of ['ski', 'board']) drawings[`${name} ${ride}`] = rider(name, ride);
for (let i = 0; i < COUNT; i++) for (const hold of ['', 'mug', 'gift']) drawings[`person ${i} ${hold}`] = person(i, hold);
CAFES.forEach((one, i) => { drawings[`café ${i}`] = cafe(...one); });

test('every drawing is whole: no broken numbers, every tag closed', () => {
  for (const [name, markup] of Object.entries(drawings)) {
    assert.doesNotMatch(markup, /NaN|undefined|Infinity/, name);
    const open = [];
    for (const [, close, tag, self] of markup.matchAll(/<(\/?)(\w+)[^>]*?(\/?)>/g)) {
      if (close) assert.equal(open.pop(), tag, name);
      else if (!self) open.push(tag);
    }
    assert.deepEqual(open, [], name);
  }
});
