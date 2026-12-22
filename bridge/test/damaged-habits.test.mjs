// My Habits and Score, with kept data that was damaged: no crash, no nonsense, and what is sound stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from './fixtures/glassapp.mjs';

const sound = { n: 'Read', i: 'book', d: [20000] };
const HABITS = ['x', {}, [null], [{}], ['x'], [0], [{ ...sound, n: 5 }], [{ ...sound, n: '' }], [{ ...sound, i: -1 }], [{ ...sound, i: ['x'] }], [{ ...sound, d: null }], [{ ...sound, d: 'x' }], [{ n: 'Read' }]];
const match = { sport: 'tennis', first: 0, points: '001', at: 0 };
const MATCHES = ['x', 5, [], {}, { ...match, sport: null }, { ...match, sport: 'x' }, { ...match, points: 5 }, { ...match, points: ['x'] }, { ...match, points: '0x1' }, { ...match, first: -1 }, { ...match, at: 'x' }];

/** Opens it and goes over its screens; the stand-in looks at every one that is drawn. */
async function goOver(id, kept) {
  const a = open(id, { kept: structuredClone(kept) });
  await a.start();
  for (const what of ['tap', 'down', 'tap', 'up', 'up', 'tap', 'down', 'down', 'tap']) { await a.wait(0.05); await a[what](); }
}

test('My Habits: damaged habits, kept or let go, are no crash', async () => {
  for (const bad of HABITS) for (const key of ['habits', 'away']) await goOver('habits', { [key]: bad }).catch((e) => assert.fail(`${key} ${JSON.stringify(bad)}: ${e.message}`));
});

test('My Habits: the sound habits and their stars stay beside damaged ones', async () => {
  const walk = { n: 'Walk', i: 'shoe', d: [20000, 20001] };
  const a = open('habits', { kept: { habits: [null, { ...sound, d: [null, 20000, 'x', 1e15] }, { n: 5 }, walk], away: [{}, { n: 'Swim', i: 'drop', d: [19000] }] } });
  await a.start();
  await a.tap();                                                            // done for today: now it is written
  assert.deepEqual(a.kept.habits.map((h) => h.n), ['Read', 'Walk']);
  assert.equal(a.kept.habits[0].d[0], 20000);
  assert.equal(a.kept.habits[0].d.length, 2);
  assert.deepEqual(a.kept.habits[1], walk);
  assert.deepEqual(a.kept.away, [{ n: 'Swim', i: 'drop', d: [19000] }]);
});

test('My Habits: more habits than there is room for wait with the ones let go', async () => {
  const seven = Array.from({ length: 7 }, (_, i) => ({ n: `Habit ${i + 1}`, i: 'star', d: [] }));
  const a = open('habits', { kept: { habits: seven } });
  await a.start();
  await a.tap();
  assert.equal(a.kept.habits.length, 6);
  assert.deepEqual(a.kept.away, [seven[6]]);
});

test('Score: a damaged match is no crash', async () => {
  for (const bad of MATCHES) await goOver('score', { match: bad }).catch((e) => assert.fail(`${JSON.stringify(bad)}: ${e.message}`));
});

test('Score: the sound points stay beside a damaged one', async () => {
  const a = open('score', { kept: { match: { ...match, sport: 'table', first: 9, points: '0x01' } } });
  await a.start();
  assert.match(a.text, /Go on with this match\?[^]*2 +: +1/);
});
