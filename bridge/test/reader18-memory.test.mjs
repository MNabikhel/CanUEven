import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { watched, sound } from './fixtures/watch.mjs';
import { setSettings, all } from '../memory/store.mjs';

// what the page on the phone sends with every question (app.html), with nothing open
const phone = (more = {}) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ about: null, has: [], timers: [], ...more })).toString('base64') } });
async function start(t, more = {}) {
  const w = await watched(t, { before: (d) => setSettings(path.join(d, 'kept'), { on: true }), ...more });
  return { w, said: () => all(path.join(w.dir, 'kept')).map((l) => l.said) };
}
const LINE = 'My locker is at Brisketown station';

test('"forget that" from the phone after a normal sentence does not answer "Nothing was changed"', async (t) => {
  const { w, said } = await start(t);
  await w.ask(LINE, phone());
  const r = await w.ask('forget that', phone());
  assert.deepEqual(said(), []);                                   // it is deleted ...
  assert.doesNotMatch(r.reply, /Nothing was changed/);            // ... and the person is told the opposite
});

test('"forget that" from the phone after an answer that showed a remembered line offers to forget it', async (t) => {
  const { w } = await start(t);
  await w.ask(LINE, phone());
  await w.post('reset');
  assert.match((await w.ask('Where is my locker?', phone())).reply, /Brisketown/);
  const r = await w.ask('forget that', phone());
  assert.equal(r.tool?.do, 'forget', `reply was ${JSON.stringify(r.reply)}; the line stays and nothing is offered`);
});

test('"forget that" from the phone right after "What did I say about ..." does not leave the line', async (t) => {
  const { w, said } = await start(t);
  await w.ask(LINE, phone());
  await w.post('reset');
  assert.match((await w.ask('What did I say about my locker?', phone())).reply, /Brisketown/);
  const r = await w.ask('forget that', phone());
  assert.ok(!said().includes(LINE) || r.tool?.do === 'forget', `reply was ${JSON.stringify(r.reply)}; the line stays`);
});

test('a spoken "forget that" that the page has to send again whole still deletes', async (t) => {
  const { w, said } = await start(t, { heard: 'forget that' });
  await w.ask(LINE);
  // the computer does not have the earlier pieces of this recording: it says so, and the page sends all of it
  assert.deepEqual((await w.post(`ask-audio?id=${'a'.repeat(24)}&from=64000`, sound(1000))).json, { resend: true });
  const r = await w.listen();
  assert.deepEqual(said(), [], `reply was ${JSON.stringify(r.reply)}`);
});
