// What apps keep and a cloud service (docs/security.md). Throwaway check: copy into bridge/test and run
//   cd bridge && env -u ORT_DISABLE_TELEMETRY node --test test/<this file>
// Stand-ins only; every request to the stand-in model is recorded. Made-up words.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched, fakeModel, cloud } from './fixtures/watch.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';

const MARKS = { own: 'Quastelhof', included: 'Hagelzucker', heard: 'Mondfalter', stays: 'Wolkenspecht', asks: 'Quittenbart', said: 'Brombeergeist' };
const LOG = `app({ start(g) { g.show('x'); }, said(g, words, found) { if (found.ask) { g.show(g.load('last', 'nothing')); return; } g.save('last', found.text); g.show('noted ' + found.text); } });`;
const ASKS = `app({ async start(g) { g.show('wait'); g.show(await g.ask('Sum up: ' + g.load('note', ''))); } });`;
const things = (ids, asks = false) => (dir) => {
  const store = makeGlassStore(path.join(dir, 'apps'));
  const app = (name, note, stays = false, code = LOG, hears = { en: ['note {text}', { say: 'what is noted', ask: true }] }) => { const id = store.save('', { name, stays, ...(hears ? { hears } : {}) }, code); store.keep(id, { note }); return id; };
  ids.garden = app('Garden Log', `Lisbon flat: ${MARKS.own}`);
  ids.sealed = app('Office Log', `Lisbon office: ${MARKS.stays}`, true); store.heardWork(ids.sealed);
  if (asks) ids.asks = app('Summer Up', MARKS.asks, false, ASKS, null);
  store.keep('habits', { names: [`Lisbon ${MARKS.included}`] });
  // older ticks: the removed one for apps, and the one for services
  fs.mkdirSync(path.join(dir, 'kept'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'kept', 'assistant.json'), JSON.stringify({ off: [], cloudApps: 'OpenAI' }));
  fs.writeFileSync(path.join(dir, 'connectors.json'), JSON.stringify({ cloudOk: 'OpenAI' }));
};
const KEPT = [MARKS.own, MARKS.included, MARKS.stays];
const QUESTIONS = ['What do I have about Lisbon?', 'What do I have about the Lisbon trip?', 'Find everything about Lisbon', 'Where did I note something about Lisbon?', 'What is noted in Garden Log',
  'Open Garden Log and add one', `Tell Garden Log to note ${MARKS.heard}`, 'What is noted in Garden Log, and set a timer for two minutes', 'Tell me more about that', 'And what was the other one?'];
const json = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
const chat = (w, text) => w.post('chat/say', { text, language: 'en', zone: '', at: {} }, { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } });
const sent = (far) => JSON.stringify(far.asked);

test('cloud service: what apps keep reaches it by no question, order or the chat', async (t) => {
  const far = await fakeModel('Four.'), ids = {}; t.after(() => far.close());
  const w = await watched(t, { marks: Object.values(MARKS), env: cloud(far), before: things(ids) });
  let shown = '';
  for (const q of QUESTIONS) shown += JSON.stringify(await w.ask(q));
  for (const q of [...QUESTIONS, 'How much is a flat?']) { const r = await chat(w, q); assert.equal(r.status, 200, r.text); shown += r.text; }
  await w.ask('And in Chinese?');
  for (const m of [...KEPT, MARKS.heard]) assert.match(shown, new RegExp(m), `${m} was found and shown, so the check looks at something`);
  for (const m of KEPT) assert.equal(far.got(m), false, `${m} reached the cloud model`);
  assert.ok(far.asked.length, 'the cloud model was asked something');
  assert.equal(sent(far).includes('what is noted'), false, 'the sentences apps listen for were sent');
  console.log('cloud: requests', far.asked.length, '| the word the person said to an app went:', far.got(MARKS.heard), '| "Garden Log" went (the person\'s own words):', sent(far).includes('Garden Log'), '| "Habits" went:', sent(far).includes('My Habits'));
});

test('cloud service: a sentence no app takes goes, app names not said do not', async (t) => {
  const far = await fakeModel('Four.'), ids = {}; t.after(() => far.close());
  const w = await watched(t, { marks: Object.values(MARKS), env: cloud(far), before: things(ids) });
  await w.ask(`I paid 40 for ${MARKS.said}`);
  await w.ask('Please jot down something for the garden');
  assert.equal(far.got(MARKS.said), true);
  for (const name of ['Garden Log', 'Office Log', 'what is noted', 'note {text}']) assert.equal(sent(far).includes(name), false, name);
});

test('cloud service: an app of the person\'s own that asks the AI sends what it keeps; a marked one does not', async (t) => {
  const far = await fakeModel('Four.'), ids = {}; t.after(() => far.close());
  const w = await watched(t, { marks: Object.values(MARKS), env: cloud(far), before: things(ids, true) });
  await w.post('do/app-open', { id: ids.asks, lang: 'en' }, json);
  for (let i = 0; i < 200 && !far.got(MARKS.asks); i++) await new Promise((r) => setTimeout(r, 50));
  console.log('cloud: an app\'s own AI question carried what it keeps:', far.got(MARKS.asks));
});

const ASK = ['What do I have about the Lisbon trip?', 'Find everything about Lisbon', 'What do I have about Lisbon?'];
async function local(w, got, who) {
  for (const q of ASK) {
    const before = got(MARKS.own), r = JSON.stringify(await w.ask(q));
    console.log(who, JSON.stringify(q), '| shown:', r.includes(MARKS.own), '| read by the model by now:', got(MARKS.own), '| before:', before);
  }
}
test('model on this computer: the matches are read by it', async (t) => {
  const ids = {}, w = await watched(t, { marks: Object.values(MARKS), before: things(ids) });
  await local(w, w.model.got, 'this computer');
  for (const m of KEPT) console.log('this computer:', m, 'read by the model:', w.model.got(m));
  assert.ok(w.model.got(MARKS.own));
});

test('LM Studio on another computer (a bare machine name): what is read by it', async (t) => {
  const ids = {}, far = await fakeModel('Four.'); t.after(() => far.close());
  // "vm" is this machine by another name in /etc/hosts (use a name of yours): CanUEven takes it for another computer of the
  // network. The watcher of fixtures/watch.mjs lets no name be looked up, so it is left off here
  const w = await watched(t, { marks: Object.values(MARKS), env: { LLM_URL: `http://vm:${far.port}/v1`, NODE_OPTIONS: undefined }, before: things(ids) });
  await local(w, far.got, 'other computer');
  for (const m of KEPT) console.log('other computer:', m, 'read by the model:', far.got(m));
  assert.ok(far.got(MARKS.own), JSON.stringify(far.seen)); assert.equal(far.got(MARKS.stays), false);
});
