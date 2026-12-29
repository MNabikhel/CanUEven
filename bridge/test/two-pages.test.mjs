// Two pages open at once (two phones, or a phone and the computer): which app is meant, and who answers an app's question.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeMaker } from '../builder/maker.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import feature from '../features/builder.mjs';
import { phonePages } from '../lib.mjs';

/** A maker for two pages, with an app of each: on(page, fn) is what comes from that page. */
async function twoPages(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-two-pages-')), store = makeGlassStore(path.join(dir, 'apps')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const app = (name) => store.save('', { kind: 'glasses', name, about: '', uses: [] }, "app({ start(g) { g.show('0'); } });"), water = app('Water Count'), push = app('Push Count');
  for (const id of [water, push]) store.save(id, store.get(id), "app({ start(g) { g.show('1'); } });");        // so that there is something to undo
  const at = { now: 1e9 }, gone = new Set(), sessions = [];
  const runner = { open: async (id) => { sessions.push({ session: `s${sessions.length}`, app: id }); return { view: { id: sessions.at(-1).session } }; }, close() {}, openNow: () => [...sessions], drop() {}, fault: () => null };
  const maker = makeMaker({ store, runner, builder: () => ({ provider: { cloud: false } }), inTurn: () => new Promise(() => {}), now: () => at.now, here: (page) => !gone.has(page) });
  return { maker, runner, gone, on: (page, fn) => phonePages.run(page, fn), water, push, dir };
}
test('with two pages open, the app on the page that speaks is meant, never the one another page opened last', async (t) => {
  const w = await twoPages(t), on = w.on, about = { kind: 'app', id: w.water };
  await on('phonea', () => w.runner.open(w.water)); await on('phoneb', () => w.runner.open(w.push));
  const says = (page, text, seen) => on(page, async () => { const got = await feature.finds(text, { maker: w.maker, appsFolder: path.join(w.dir, 'apps'), folder: w.dir, about: seen, lang: 'en', text, cfg: {}, features: [] }); return got && [got.do, got.id, Boolean(got.undo)]; });
  assert.deepEqual(await says('phonea', 'make the number bigger', about), ['change', w.water, false]);
  assert.deepEqual(await says('phonea', 'undo the last change', about), ['change', w.water, true]);
  assert.deepEqual(await says('phonea', 'delete this app', about), ['delete', w.water, false]);
  assert.deepEqual(await says('phoneb', 'delete this app', { kind: 'app', id: w.push }), ['delete', w.push, false]);
  const now = (page) => on(page, () => w.maker.current());
  assert.deepEqual([now('phonea'), now('phoneb')], [{ id: w.water, open: true }, { id: w.push, open: true }], 'also where the page says nothing of it');
  on('phonea', () => w.maker.passed()); assert.deepEqual([now('phonea').id, now('phoneb').id], ['', w.push], 'an answer lies over the app of one');
  assert.equal(on('phonec', () => w.maker.current().id), '', 'a page with no app of its own');
  assert.equal(on('', () => w.maker.current().id), w.push, "the computer's own screens: whatever is open");
  // a page that was loaded again has a new name, and nobody is under the old one
  w.gone.add('phonea').add('phoneb'); assert.equal(on('phonec', () => w.maker.current().id), w.push);
});
test("a question of an app is answered by the page that was asked, by the computer's own screens, or by any page once that one is gone", async (t) => {
  const w = await twoPages(t), on = w.on, asked = (page, wish) => on(page, () => { const { id } = w.maker.begin(wish, { unclear: true }); w.maker.expect(id); return id; });
  const a = asked('phonea', 'an app'), who = (page) => on(page, () => w.maker.answering());
  assert.deepEqual([who('phonea'), who('phoneb'), who('')], [a, '', a]);
  const b = asked('phoneb', 'an app too'); assert.deepEqual([who('phonea'), who('phoneb')], [a, b], 'each its own');
  on('phoneb', () => w.maker.expect(a, false)); on('phoneb', () => w.maker.forget('new')); assert.deepEqual([who('phonea'), who('phoneb')], [a, ''], 'a new conversation on the other one leaves it');
  w.gone.add('phonea'); assert.equal(who('phoneb'), a, 'nobody is there any more to answer it');
  on('phoneb', () => w.maker.forget('everything')); assert.equal(who('phonea'), '');
});
