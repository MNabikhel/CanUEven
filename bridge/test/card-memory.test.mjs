// "Forget that" deletes nothing by itself: it shows the line, word for word, and only a tap on it deletes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { setSettings, all } from '../memory/store.mjs';

const json = { headers: { 'content-type': 'application/json' } };
const phone = (tap = false) => ({ tap, headers: { 'x-tools': Buffer.from(JSON.stringify({ about: null, has: [], timers: [] })).toString('base64') } });
async function start(t) {
  const w = await watched(t, { before: (d) => setSettings(path.join(d, 'kept'), { on: true }) });
  return { w, said: () => all(path.join(w.dir, 'kept')).map((l) => l.said), tap: (id) => w.post('do/kept-forget', { id }, json) };
}

for (const how of [phone(), { tap: false }]) {
  test(`without a tap nothing goes; the meant line first, then the ones before it (${how.headers ? 'phone' : 'bare'})`, async (t) => {
    const { w, said, tap } = await start(t);
    await w.ask('My boat is red', how); await w.ask('My car is blue', how);
    const r = await w.ask('forget that', how);
    assert.equal(r.tool.do, 'forget', r.reply);
    assert.deepEqual(r.tool.items.map((i) => i.text), ['My car is blue', 'My boat is red']);
    assert.match(r.reply, /"My car is blue"/);
    assert.deepEqual(said(), ['My boat is red', 'My car is blue']);
    await tap(r.tool.items[1].id);                             // swiped to the one before
    assert.deepEqual(said(), ['My car is blue']);
  });
}

test('the last thing was not kept: it says so and offers nothing older', async (t) => {
  const { w, said } = await start(t);
  await w.ask('My boat is red');
  await w.ask('Do not remember this, my car is blue');
  const r = await w.ask('forget that', phone());
  assert.match(r.reply, /That was not kept/);
  assert.equal(r.tool, undefined);
  assert.deepEqual(said(), ['My boat is red']);
});

test('the tap works with notes switched off for the assistant', async (t) => {
  const { w, said, tap } = await start(t);
  await w.ask('My boat is red');
  const r = await w.ask('forget that', { tap: false });
  await w.post('pc/assistant-may', { id: 'own:notes', on: false }, { from: 'computer', ...json });
  await tap(r.tool.items[0].id);
  assert.deepEqual(said(), []);
});

test('a correction of what was heard deletes nothing from the memory', async (t) => {
  const { w, said } = await start(t);
  for (const next of ['No, I said my boat is green', 'You heard me wrong', 'That is not what I said']) {
    await w.ask('My boat is red', phone()); const before = said().length;
    await w.ask(next, phone());
    assert.ok(said().length >= before && said().includes('My boat is red'), next);
  }
});
