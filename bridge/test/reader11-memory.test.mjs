import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watched, cloud, fakeModel } from './fixtures/watch.mjs';
import { setSettings, all } from '../memory/store.mjs';
import { setUse } from '../assistant/allowed.mjs';

const kept = (dir) => `${dir}/kept`;
const on = (dir) => { setSettings(kept(dir), { on: true }); };

// FAULTS: the person took the sentence back in common words, and it is written down all the same
for (const said of [
  'I think Quastelhof is quitting, cancel that',
  'Actually cancel that, I never liked Quastelhof anyway',
  'I failed the Quastelhof test, ignore that',
  'I failed the Quastelhof test, disregard that',
  'Quastelhof is moving out, forget what I told you',
  "You don't have to save this, I am just venting about Quastelhof",
  '小李要离开 Quastelhof 了，别说出去',
]) {
  test(`not remembered: ${said}`, async (t) => {
    const w = await watched(t, { before: on });
    await w.ask(said);
    assert.deepEqual(all(kept(w.dir)).map((l) => l.said), []);
  });
}

// HOLDING: after "forget ..." and the tap, no file and no later request to the model has the word
test('forgotten words are gone from files and from the conversation', async (t) => {
  const w = await watched(t, { marks: ['Quastelhof'], before: on, answer: 'Noted.' });
  await w.ask('I parked at Quastelhof');
  await w.ask('where did I park at Quastelhof today');
  const r = await w.ask('forget what I said about Quastelhof');
  const id = r.tool?.items?.[0]?.id;
  assert.ok(id, JSON.stringify(r));
  assert.equal((await w.post('do/kept-forget', { id }, { headers: { 'content-type': 'application/json' } })).json.ok, true);
  const n = w.model.asked.length;
  await w.ask('what comes after three');
  assert.deepEqual(w.files('Quastelhof'), []);
  assert.ok(!JSON.stringify(w.model.asked.slice(n)).includes('Quastelhof'));
});

// HOLDING: a cloud model gets no remembered line without the memory's own tick; switched off: nothing at all
test('cloud without the tick, and memory switched off', async (t) => {
  const other = await fakeModel('Noted.'); t.after(() => other.close());
  const line = async (dir) => { on(dir); const { add } = await import('../memory/store.mjs'); add(kept(dir), { said: 'My Quastelhof bike is red', at: Date.now() - 3600000 }); };
  const w = await watched(t, { before: line, env: cloud(other) });
  await w.ask('what colour is my Quastelhof bike');
  assert.ok(other.asked.length > 0 && !other.got('Quastelhof bike is red'));
  const off = await watched(t, { before: async (dir) => { await line(dir); setUse(kept(dir), 'own:memory', false); } });
  await off.ask('what colour is my Quastelhof bike');
  assert.ok(off.model.asked.length > 0 && !off.model.got('Quastelhof bike is red'));
  await off.ask('I sold the Zanzibar kayak');
  assert.equal(all(kept(off.dir)).length, 1);
});
