// An app made at once, without a model, and a sentence said to it while it is closed: what was counted or
// ticked before is still there, and a new day is no reason to ask whether something may be taken away.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { whatFits } from '../glassapps/hears.mjs';
import { recipeFor, appOf } from '../builder/recipes.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goes-wrong-made-')), store = makeGlassStore(dir), runner = makeRunner({ store, limits: { saidMs: 20000 } });
after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
const key = (back = 0) => { const n = new Date(), x = new Date(n.getFullYear(), n.getMonth(), n.getDate() - back, 12), two = (v) => String(v).padStart(2, '0'); return `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(x.getDate())}`; };
const ctx = { cfg: {}, script: async (t) => t, encrypted: true };
const make = (wish) => { const { about, code } = appOf(recipeFor(wish, 'en'), 'en'); return store.save('', { ...about, stays: false }, code); };
async function say(id, sentence) {
  const fit = await whatFits(sentence, store.get(id)), it = await runner.say(id, fit.words, fit.found, { ctx });
  assert.ok(it, `not heard: ${sentence}`);
  assert.equal(it.less, false, `asked as if something were taken away: ${sentence}`);
  assert.deepEqual((await it.commit(ctx)).ok, true);
  return it;
}

test('a count goes on from what was counted', async () => {
  const id = make('count my push-ups');
  store.keep(id, { kept: { v: 1, day: key(), n: 20, past: { [key(1)]: 7 } } });
  await say(id, 'I did 1 push-ups');
  assert.deepEqual(store.kept(id).kept, { v: 1, day: key(), n: 21, past: { [key(1)]: 7 } });
});
test('the first count of a new day is noted at once, also when an old day drops out of the week', async () => {
  const id = make('count my push-ups');
  store.keep(id, { kept: { v: 1, day: key(1), n: 20, past: Object.fromEntries([2, 3, 4, 5, 6, 7].map((b) => [key(b), 10])) } });
  await say(id, 'I did 3 push-ups');
  const { kept } = store.kept(id);
  assert.equal(kept.n, 3); assert.equal(kept.past[key(1)], 20); assert.equal(kept.past[key(6)], 10);
});
test('a line of a daily list is ticked beside the ticks of today, and on a new day at once', async () => {
  const id = make('a daily checklist: stretch, read, vitamins');
  store.keep(id, { kept: { v: 1, day: key(), done: ['stretch'] } });
  await say(id, 'I did read');
  assert.deepEqual(store.kept(id).kept, { v: 1, day: key(), done: ['stretch', 'read'] });
  store.keep(id, { kept: { v: 1, day: key(1), done: ['stretch', 'read'] } });
  await say(id, 'I did vitamins');
  assert.deepEqual(store.kept(id).kept, { v: 1, day: key(), done: ['vitamins'] });
});
