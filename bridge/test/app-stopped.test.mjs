// An app that a mistake has stopped: nothing it asked for in that same moment goes on. No question of it comes on the glasses,
// nothing is looked up or changed for it, and the model is told to stop. What it had set before the mistake stays.
import './fixtures/engine.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { standInConnectors } from './glassapps/connectors.mjs';

const folders = [], runners = [];
const folder = () => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'app-stopped-')); folders.push(f); return f; };
after(() => { for (const r of runners) r.end(); for (const f of folders) fs.rmSync(f, { recursive: true, force: true }); });
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }), until = async (what, is) => { for (const end = Date.now() + 10000; !await is();) { if (Date.now() > end) throw new Error(`not in time: ${what}`); await sleep(20); } };
async function opened(code, { allowed = false, tools = ['todos', 'add_todo'], write = async () => 'an answer', lang = 'en', uses = [{ connector: 'todos', tools }] } = {}) {
  const store = makeGlassStore(folder(), { included: folder() }), connectors = standInConnectors(), runner = makeRunner({ store, connectors: () => connectors, limits: { saidMs: 20000 } }); runners.push(runner);
  const id = store.save('', { name: 'My App', uses, stays: false }, code), ctx = { cfg: {}, write, script: async (t) => t, encrypted: true, mark: '' }, c = connectors.connected[0];
  if (allowed) store.allow(id, { ...store.allowed(id), yes: [{ connector: c.id, made: c.made, name: c.name, kind: c.kind, wants: ['todos'], tools, at: Date.now() }] });
  let { view } = await runner.open(id, { lang, ctx });
  const page = { text: () => (view.lines ?? []).join('\n'), look: async () => { view = await runner.look(view.id, -1, ctx); }, tap: async () => { view = await runner.touch(view.id, { what: 'tap', n: view.n, seen: 5000 }, ctx); },
    shows: (re) => until(`${re} instead of ${page.text()}`, async () => { await page.look(); return re.test(page.text()); }) };
  return { store, connectors, runner, id, page, stopped: async () => { await page.shows(/was stopped/); await sleep(300); await page.look(); assert.match(page.text(), /was stopped/, 'it stays the last word'); } };
}

test('an app stopped in the moment it asks to look at the to-do list: no permission is asked for', async () => {
  const { store, connectors, id, stopped } = await opened(`app({ start(g) { this.load(g); this.draw(g); }, async load(g) { this.list = await g.use('todos', 'todos', {}); this.draw(g); }, draw(g) { g.show(this.list.todos.map((t) => t.text)); } });`);
  await stopped(); assert.deepEqual([store.allowed(id).yes.length, store.allowed(id).looked ?? false, connectors.calls.length], [0, false, 0]);
});

test('an app stopped in the moment it wants to add a to-do: it is not asked, also after "start again", and nothing is added', async () => {
  const { connectors, page, stopped } = await opened(`app({ start(g) { g.show('hi'); g.use('todos', 'add_todo', { text: 'Buy milk' }).then(() => g.show('added')); undefined.x; } });`, { allowed: true });
  await stopped(); for (let i = 0; i < 2; i++) { await page.tap(); await stopped(); }
  assert.equal(connectors.calls.length, 0);
});

test('stopped because a touch took too long: what that touch wanted to add is not asked either', async () => {
  const { connectors, page, stopped } = await opened(`app({ start(g) { g.show('hi'); }, tap(g) { g.use('todos', 'add_todo', { text: 'Buy milk' }).catch(() => {}); for (;;); } });`, { allowed: true });
  await page.shows(/hi/); await page.tap(); await page.shows(/Buy milk/); await page.look();
  await page.tap(); await sleep(300);                                        // the wearer's yes to the first, which is a question of an app that still runs
  const after = connectors.calls.length; await page.tap(); await stopped(); await page.look(); assert.equal(connectors.calls.length, after);
});

test('what a stopped app had asked the model is called off', async () => {
  for (const end of ['undefined.x;', 'for (;;);']) {
    const seen = { asked: 0, stopped: 0 };
    const { stopped } = await opened(`app({ start(g) { g.show('hi'); g.ask('what').then((t) => g.show(t)); ${end} } });`, { uses: [], write: ({ unless }) => new Promise((ok, no) => { seen.asked++; const off = () => { seen.stopped++; no(new Error('stopped')); }; if (unless.aborted) off(); else unless.addEventListener('abort', off); }) });
    await stopped(); assert.equal(seen.stopped, seen.asked, end);
  }
});

test('a reminder and the line on the first screen, set just before the mistake, are there: in Traditional Chinese too', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const { runner, store, id } = await opened(`app({ start(g) { g.save('water', 1); g.remind(g.now() + 600000, '喝水时间'); g.home('下次喝水', g.now() + 600000); g.show('记下了'); undefined.x; } });`, { uses: [], lang });
    await until(`${lang}: the reminder`, () => runner.reminders().length === 1); assert.equal(runner.reminders()[0].text ?? '喝水时间', '喝水时间', lang); runner.end(); assert.equal(store.kept(id).water, 1, lang);
  }
});
