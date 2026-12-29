// What docs/security.md says about how long something is held, and who can read what is on the disk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { heapText } from './fixtures/heap.mjs';
import { holdList } from '../features/connect-service.mjs';
import builder from '../features/builder.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import reminders from '../features/reminders.mjs';
import { watched } from './fixtures/watch.mjs';

test('"Build this as an app?" waits for its tap for a short time, and then the wish is dropped', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const ctx = { lang: 'en', text: 'can you make me a lap counter', maker: {} };
  const offered = async () => (await builder.run({ do: 'offer', wish: 'a lap counter' }, ctx)).tool.ticket;
  const justAnswer = (ticket) => builder.phone['POST builder-ask'](ctx, { body: { ticket, text: ctx.text } });
  const soon = await offered();
  t.mock.timers.tick(4 * 60000);
  assert.deepEqual(await justAnswer(soon), { ok: true });
  const late = await offered();
  t.mock.timers.tick(10 * 60000);
  assert.deepEqual(await justAnswer(late), { late: true }, 'ten minutes later it is still held');
});

test('.env and .bridge-token that somebody made by hand are made readable by this user only', { skip: process.platform === 'win32' }, async (t) => {
  const files = ['.env', '.bridge-token'];
  const w = await watched(t, {
    before: (dir) => {
      fs.writeFileSync(path.join(dir, '.env'), '# made by hand\nOPENAI_API_KEY=sk-made-up-key-by-hand-0123456789\n');
      fs.writeFileSync(path.join(dir, '.bridge-token'), 'made-up-token-0123456789abcdefghij\n');
      for (const f of files) fs.chmodSync(path.join(dir, f), 0o644);
    },
  });
  for (const f of files) assert.equal((fs.statSync(path.join(w.dir, f)).mode & 0o777).toString(8), '600', f);
});

test('a key or a code left half saved by a stop is removed at the next start', async (t) => {
  const w = await watched(t, {
    before: (dir) => {
      fs.writeFileSync(path.join(dir, '.env.new'), 'OPENAI_API_KEY=sk-made-up-half-saved-0123456789\n');
      fs.writeFileSync(path.join(dir, '.bridge-token.new'), 'made-up-half-saved-code-0123456789\n');
      fs.writeFileSync(path.join(dir, '.bridge-seal.new'), '{"made":');
    },
  });
  for (const f of ['.env.new', '.bridge-token.new', '.bridge-seal.new']) assert.ok(!fs.existsSync(path.join(w.dir, f)), `${f} is still there`);
});

test('an app open on two pages keeps no more than 64 KB between them', async (t) => {
  const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sec-kept-')), dir = folder(), included = folder();
  const store = makeGlassStore(dir, { included }), runner = makeRunner({ store, limits: { saidMs: 20000 } }), ctx = { cfg: {}, script: async (x) => x, encrypted: true };
  const id = store.save('', { name: 'My App' }, `app({ start(g) { g.show('x'); setTimeout(() => g.save('k' + Math.random(), 'y'.repeat(60000)), 500); } });`);
  const pages = await Promise.all([1, 2, 3].map(() => runner.open(id, { lang: 'en', ctx })));
  t.after(() => { for (const p of pages) runner.close(p.view.id); for (const d of [dir, included]) fs.rmSync(d, { recursive: true, force: true }); });
  for (const end = Date.now() + 20000; !store.keptSize(id) && Date.now() < end;) await new Promise((r) => { setTimeout(r, 100); });
  await new Promise((r) => { setTimeout(r, 2000); });
  assert.ok(store.keptSize(id) > 60000 && store.keptSize(id) < 66 * 1024, `${store.keptSize(id)} bytes are kept`);
});

test('the names on a list that was looked up leave memory when "the second one" is no longer good', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  // made anew each time, so that this check itself holds no copy to be found
  const title = () => Buffer.from('UXVhc3RlbGhvZi1vbi10aGUtbGlzdA==', 'base64').toString();
  holdList({ folder: 'made-up' }, { id: 'c1', made: 1 }, [{ id: 1, text: title() }]);
  const inMemory = async () => { const snapshot = await heapText(); return snapshot.includes(title()); };
  assert.equal(await inMemory(), true, 'the check cannot see what is held');
  t.mock.timers.tick(6 * 60000);
  assert.equal(await inMemory(), false, 'still in memory after its time');
});

test('a reminder that was removed is held for "undo" for three minutes, and not after "forget everything"', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-22T14:00:00Z') });
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-kept-')), label = () => Buffer.from('VmlzaXQgUXVhc3RlbGhvZg==', 'base64').toString();
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  fs.writeFileSync(path.join(folder, 'remembered.json'), '{"on":true,"items":[]}');
  const ctx = { folder, lang: 'en', zone: 'UTC', script: async (x) => x }, inMemory = async () => (await heapText()).includes(label());
  const removed = async () => {
    fs.writeFileSync(path.join(folder, 'reminders.json'), JSON.stringify({ items: [{ id: 'made-up', at: Date.now() + 864e5, label: label() }] }));
    const { tool: { id } } = await reminders.run({ do: 'cancel', all: true }, ctx);
    await reminders.phone['POST reminders-yes'](ctx, { body: { id } });
  };
  await removed(); assert.equal(await inMemory(), true, 'the check cannot see what is held');
  t.mock.timers.tick(3 * 60000); assert.equal(await inMemory(), false, 'still in memory after its time');
  await removed(); reminders.held(ctx, 'everything'); reminders.forget('everything'); assert.equal(await inMemory(), false, 'still in memory after "forget everything"');
});
