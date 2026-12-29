// "What the assistant may use", off means off: ways in that promises-assistant.test.mjs and promises-off.test.mjs do not
// look at. The real bridge runs (fixtures/watch.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { shared } from './fixtures/watch.mjs';

const PC = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
const PHONE = { headers: { 'X-Tools': Buffer.from('{}').toString('base64') } };
const use = async (w, on, ...ids) => { for (const id of ids) assert.equal((await w.post('pc/assistant-may', { id, on }, PC)).status, 200, id); };
const OFF = /Switched off for the assistant: [^.]+\. You can switch it on in Settings/;
/** One bridge for the three, each with a new conversation and every switch on again. */
const theOne = shared({ answer: 'NONE' });
const ours = async () => { const w = await theOne(); await use(w, true, 'own:timers', 'own:lists', 'own:notes', 'app:habits'); return w; };

test('said another way, or two orders at once: said as switched off, and no model is left to claim it', async () => {
  const w = await ours();
  await use(w, false, 'own:timers', 'own:lists', 'app:habits');
  for (const q of ['set a timer for five minutes and add milk to my shopping list', 'give me ten minutes for the pasta', 'start a focus session', 'remind me to call', 'show my timers', 'change My Habits so that it counts twice', 'I need my habits thing']) {
    const got = await w.ask(q, PHONE);
    assert.match(got.reply, OFF, `${q}: ${got.reply}`);
    assert.equal(got.tool, undefined, q);
  }
  assert.match((await w.ask('五分钟计时', PHONE)).reply, /“计时”对助手已关闭/);
  assert.equal((await w.ask('stop the timer', PHONE)).tool?.do, 'stop');
});

test('notes off does not take a question from an app that is on, nor an ordinary question', async () => {
  const w = await ours();
  await use(w, false, 'own:notes');
  assert.equal((await w.ask('I just watered the plants', PHONE)).tool?.kind, 'app');
  assert.equal((await w.ask('when did I last water the plants?', PHONE)).tool?.kind, 'app');
  assert.equal((await w.ask('where is the Eiffel Tower?', PHONE)).reply, 'NONE');
});

test('a tap on "Keep this?" after notes were switched off keeps nothing', async () => {
  const w = await ours();
  assert.equal((await w.post('pc/kept-switch', { on: true }, PC)).status, 200);
  const asked = await w.ask('remember that the gate is at Hagelzucker', PHONE);
  assert.equal(asked.tool?.do, 'keep');
  await use(w, false, 'own:notes');
  const tapped = (await w.post('do/kept-yes', { id: asked.tool.id }, { headers: { 'Content-Type': 'application/json' } })).json;
  assert.equal(tapped.ok, false);
  assert.match(tapped.en, OFF);
  await use(w, true, 'own:notes');
  assert.doesNotMatch((await w.ask('show my notes', PHONE)).reply, /Hagelzucker/);
});
