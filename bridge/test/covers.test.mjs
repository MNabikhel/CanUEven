// A cover that moves by itself rests after 20 seconds, on a finished picture, and moves again after a
// touch: every changed picture goes to the glasses. A moved clock: no speed in these checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from './fixtures/glassapp.mjs';

/** How often the picture changes in so many seconds, one tick a second. */
async function moves(a, seconds) {
  let last = JSON.stringify(a.screen.shapes), n = 0;
  for (let i = 0; i < seconds; i++) { await a.many('tick', 1); const now = JSON.stringify(a.screen.shapes); if (now !== last) { n++; last = now; } }
  return n;
}

test('Draw This: the pencil rests after 20 seconds, on a whole drawing, and draws again after a touch', async () => {
  for (let start = 0; start < 4; start++) {                                  // whichever picture comes first
    const a = open('draw-this'); await a.start();
    const aside = a.screen.shapes[1].at;                                     // where the pencil lies beside a whole picture
    await a.many('tick', start);
    assert.ok(await moves(a, 20) > 1, 'it draws at first');
    await moves(a, 15);                                                      // a drawing that was begun is finished
    assert.equal(await moves(a, 600), 0);
    assert.deepEqual(a.screen.shapes[1].at, aside, 'half a picture is left standing');
    await a.up();
    assert.ok(await moves(a, 15) > 1, 'a touch and it draws again');                  // some pictures are one shape: two changes are all there is
  }
});

test('Friend Sky: the quiet star stops twinkling after 20 seconds, and twinkles again after a touch', async () => {
  const at = new Date(2026, 11, 22, 17, 0), long = +at - 60 * 86400000;
  const a = open('friend-sky', { at, kept: { people: [{ name: 'Ben', circle: '', since: long, last: long, note: '', x: 200, y: 100 }] } });
  await a.start();
  assert.ok(await moves(a, 18) > 3, 'it twinkles at first');
  await moves(a, 6);
  assert.equal(await moves(a, 600), 0);
  await a.down();
  await a.up();
  assert.ok(await moves(a, 18) > 3, 'a touch and it twinkles again');
});

test('Last Time, nothing noted yet: left alone, its picture stays the same', async () => {
  const a = open('last-time'); await a.start();
  assert.equal(await moves(a, 3600), 0);
});
