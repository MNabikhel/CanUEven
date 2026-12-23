// Kept data that is damaged: an included app still opens and takes touches, and what is sound stays.
// The long search is docs/lanes/repair-keeping-tools/fuzz.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from './fixtures/glassapp.mjs';

const at = new Date(2026, 11, 22, 17, 0), now = +at, MIN = 60000;
const run = (more) => ({ start: now - 5 * MIN, minutes: 25, seed: 3, ...more });
const meeting = (more) => ({ start: now - 3 * MIN, end: now + 27 * MIN, plan: now + 27 * MIN, from: now - 3 * MIN, points: ['Budget'], ticks: [], steps: [], key: '', ended: 0, ...more });
const sum = meeting({ points: [], ticks: [now - MIN], steps: [0], ended: now });

const DAMAGED = {
  'last-time': ['x', {}, [null], [{}], [{ name: 5, times: [now] }], [{ name: 'a' }], [{ name: 'a', times: null }], [{ name: 'a', times: [] }], [{ name: 'a', times: ['x', null] }]].map((things) => ({ things })),
  promises: ['x', {}, [null], [{}], ['x'], [{ text: {} }], [{ text: 'a', due: 5 }], [{ text: 'a', due: 'x' }]].map((items) => ({ items })),
  'fair-talk': ['', 0, {}, [null]].map((people) => ({ people })),
  'focus-tree': [{ run: run({ start: 5, paused: now - MIN }) }, { run: run({ paused: 1e15 }) }, { run: 'x' }, { forest: { list: [null, {}] } }],
  'meeting-pilot': [{ meeting: sum }, { meeting: 'x' }, { meeting: meeting({ points: [null] }) }],
};

for (const [id, cases] of Object.entries(DAMAGED)) {
  test(`${id}: damaged kept data is no crash`, async () => {
    for (const kept of cases) {
      const a = open(id, { at, kept: structuredClone(kept) });
      try {
        await a.start();
        for (const touch of ['tap', 'down', 'tap', 'up', 'tap']) await a[touch]();
        await a.wait(1);
      } catch (error) { assert.fail(`${JSON.stringify(kept)}: ${error.message}`); }
    }
  });
}

test('Last Time: what is sound stays beside what is damaged', async () => {
  const a = open('last-time', { at, kept: { things: [null, { name: 'Fed the cat', times: ['x', now - 60 * MIN] }, { name: 7, times: [now] }, { name: 'Took the pill', times: [now - 2 * MIN] }] } });
  await a.start();
  assert.match(a.text, /Took the pill/);
  assert.match(a.text, /Fed the cat/);
  await a.tap(); await a.tap();                            // done again now: kept anew
  assert.deepEqual(a.kept.things.map((t) => [t.name, t.times.length]), [['Fed the cat', 1], ['Took the pill', 2]]);
});

test('Promises: what is sound stays beside what is damaged', async () => {
  const a = open('promises', { at, kept: { items: [null, { text: 'Call the school', due: 5 }, { due: '2026-12-25' }, { text: 'Send the budget', due: '2026-12-25', sent: true }] } });
  await a.start();
  await a.down(); await a.tap(); await a.tap();            // the first of them: done
  assert.deepEqual(a.kept.items, [{ text: 'Call the school', due: '' }]);
  assert.match(a.text, /Well kept/);
});

test('Focus Tree: a damaged time of rest keeps what had grown', async () => {
  const a = open('focus-tree', { at, kept: { run: run({ start: now + 55 * MIN, paused: now + 65 * MIN }) } });      // the clock was put back an hour
  await a.start();
  await a.tap();                                           // go on
  assert.equal(a.kept.run.start, now - 10 * MIN);
});

test('Meeting Pilot: a tick without its point is dropped, the meeting stays', async () => {
  const a = open('meeting-pilot', { at, kept: { meeting: meeting({ ticks: [now - 2 * MIN, now - MIN] }) } });
  await a.start();
  assert.match(a.text, /Budget|All points done/);
  await a.tap();                                           // finish
  assert.equal(a.kept.meeting.ticks.length, 1);
});
