// The stand-in that runs the very same trial of an app only once (fixtures/trials-once.mjs): what it remembers is what the
// real trial says, and an app whose trial can come out otherwise is really tried each time.
import './fixtures/trials-once.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = process.env.TRIALS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-once-'));
const { checkApp } = await import('../builder/check.mjs'), once = await import('./fixtures/trial-once.mjs'), real = await import('../glassapps/trial.mjs');
const about = { kind: 'glasses', name: 'Laps', about: 'Counts laps', uses: [] };
const app = (words) => `app({
  start(g) { this.n = g.load('n') || 0; this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: ${words}, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },
});`;
const trials = () => fs.readdirSync(dir).length;
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('what is remembered is what the real trial says, for an app that works and for one that does not', async () => {
  for (const code of [app("'Laps: ' + this.n"), app("'Laps: ' + this.count"), 'app({ start(g) { nothing.here(); } });']) {
    const trial = { code, about, lang: 'en', steps: ['tap', 'up', 'tap'] }, plain = JSON.parse(JSON.stringify(await real.tryApp(trial))), before = trials();
    assert.deepEqual(await once.tryApp(trial), plain); assert.equal(trials(), before + 1, 'really tried');
    assert.deepEqual(await once.tryApp(trial), plain); assert.deepEqual(await once.tryApp({ ...trial, about: { ...about, updated: 5, asked: 'a lap counter' } }), plain); assert.equal(trials(), before + 1, 'and then remembered, also when it was saved in between');
    assert.notDeepEqual(await once.tryApp({ ...trial, steps: [] }), await once.tryApp({ ...trial, steps: ['tap'], kept: { n: 4 } })); assert.equal(trials(), before + 3, 'other touches or other kept things: another trial');
  }
});
test('the maker\'s check of an app goes through it, and one that asks for the time or for chance is tried each time', async () => {
  const before = trials(), good = await checkApp({ code: app("'Laps so far: ' + this.n"), about });
  assert.deepEqual([good.problems, good.broken], [[], false]); assert.ok(trials() > before, 'the stand-in is in its place');
  const now = trials();
  for (const words of ["String(g.now())", 'String(new Date())', 'String(Math.random())']) await once.tryApp({ code: app(words), about, steps: [] });
  assert.equal(trials(), now);
});
