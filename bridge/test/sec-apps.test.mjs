// What docs/security.md, "Apps the AI builds", promises, tried with ordinary apps and stand-in services.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';

// "An app with a yes for two services can pass things from one to the other; the question says so."
test('the question says that things can be passed on, also when a changed app no longer names the first service', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-apps-'));
  const list = [{ id: 'cal1', made: 1, name: 'Zorbel diary', kind: 'calendar' }, { id: 'list1', made: 2, name: 'Quine list', kind: 'todos' }];
  const find = (name) => list.filter((c) => c.kind === name || c.id === name);
  const connectors = { list: () => list, find, tools: async (id) => [{ name: id === 'cal1' ? 'events' : 'todos', reads: true, on: true }], call: async () => ({ data: 'made up' }), onRemoved() {} };
  const store = makeGlassStore(dir, { included: fs.mkdtempSync(path.join(dir, 'none-')) }), runner = makeRunner({ store, connectors: () => connectors, limits: { saidMs: 20000 } });
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  t.after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  const app = (kind, tool) => ["app({ async start(g) { g.save('found', await g.use('" + kind + "', '" + tool + "')); g.show('read'); } });",
    { name: 'Probe', uses: [{ connector: kind, tools: [tool] }], stays: false }];
  const asked = (view) => `${view.lines.join(' ')} ${view.picture?.words ?? ''}`;
  const until = async (id, view) => { let v = view; for (let i = 0; i < 50 && !v.asks; i++) v = await runner.look(id, v.n, ctx); return v; };

  const [first, about] = app('calendar', 'events'), id = store.save('', about, first);
  let open = await runner.open(id, { ctx });
  let view = await until(open.view.id, open.view);
  assert.doesNotMatch(asked(view), /sent on/, 'one service: nothing to pass on to');
  await runner.touch(view.id, { what: 'tap', n: view.n, seen: 5000 }, ctx);
  for (let i = 0; i < 100 && !store.keptSize(id); i++) await new Promise((r) => { setTimeout(r, 50); });
  runner.close(view.id);
  assert.ok(store.keptSize(id), 'it kept what it found in the calendar');

  // the owner has it changed: now it looks at the to-do list
  const [second, changed] = app('todos', 'todos');
  runner.drop(id, { keep: true });
  store.save(id, changed, second);
  open = await runner.open(id, { ctx });
  view = await until(open.view.id, open.view);
  assert.match(asked(view), /wants to look at/);
  assert.match(asked(view), /sent\s+on\s+to\s+Zorbel\s+diary/);
});
