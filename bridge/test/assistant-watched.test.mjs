// Where the assistant's findings go, watched from outside while the real bridge runs (fixtures/watch.mjs): what apps,
// notes and papers hold with a cloud model and no tick, what Work IQ said, and what is switched off.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { watched, fakeModel, cloud } from './fixtures/watch.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';

const MARKS = { app: 'Quastelhof', note: 'Hagelzucker', paper: 'Mondfalter', sealed: 'Wolkenspecht', work: 'Quittenbart' };
const LOG = `app({ start(g) { g.show('x'); }, said(g, words, found) { if (found.ask) { g.show(g.load('last', 'nothing')); return; } g.save('last', found.text); g.show('noted ' + found.text); } });`;
const FILES = ['kept/remembered.json', 'kept/papers/', 'apps/', 'kept/'];
/** Things of one's own about Lisbon, each with a word of its own. Answers where the ids of the two apps are to be found. */
const things = (ids) => (dir) => {
  const store = makeGlassStore(path.join(dir, 'apps')), at = new Date().toISOString();
  const app = (name, note) => { const id = store.save('', { name, stays: false, hears: { en: ['note {text}', { say: 'what is noted', ask: true }] } }, LOG); store.keep(id, { note }); return id; };
  ids.garden = app('Garden Log', `Lisbon flat: ${MARKS.app}`); ids.sealed = app('Office Log', `Lisbon office: ${MARKS.sealed}`); store.heardWork(ids.sealed);
  fs.mkdirSync(path.join(dir, 'kept'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'a1b2c3d4e5f6', kind: 'note', text: `The Lisbon hotel is ${MARKS.note}`, at }] }));
};
const paper = async (w) => { const r = await w.post('pc/papers-paste', { name: 'Trip', text: `The Lisbon museum is called ${MARKS.paper}. It opens at nine.\n\nBring a coat.` }, { from: 'computer', headers: { 'Content-Type': 'application/json' } }); assert.equal(r.status, 200, r.text); };
const QUESTIONS = ['What do I have about Lisbon?', 'Find everything about Lisbon', 'Set a timer for five minutes and tell Garden Log to note milk', 'What is noted in Garden Log, and set a timer for two minutes'];

test('a cloud model and no tick: what apps, notes and papers hold is shown, and reaches nobody', async (t) => {
  const far = await fakeModel('Four.'), ids = {}; t.after(() => far.close());
  const w = await watched(t, { marks: Object.values(MARKS), env: cloud(far), before: things(ids) }); await paper(w);
  let shown = '';
  for (const q of QUESTIONS) shown += JSON.stringify(await w.ask(q));
  assert.match(shown, new RegExp(MARKS.app), 'it was found: the check looks at something');
  for (const m of [MARKS.app, MARKS.note, MARKS.paper, MARKS.sealed]) { assert.equal(far.got(m), false, `${m} reached the cloud model`); w.stays(m, { in: FILES, also: [far.port], model: false }); }
  assert.equal(JSON.stringify(far.asked).includes('Garden Log: '), false, 'nor the phrases of the apps');
  // the only way is the switch for the apps and a tap each time (apps-tap.test.mjs): another body does nothing, and a tick
  // written into the file by hand counts for nothing
  assert.equal((await w.post('pc/assistant-may', { cloudApps: true }, { from: 'computer', headers: { 'Content-Type': 'application/json' } })).status, 400);
  fs.writeFileSync(path.join(w.dir, 'kept', 'assistant.json'), JSON.stringify({ off: [], cloudApps: 'OpenAI' }));
  for (const q of QUESTIONS) await w.ask(q);
  for (const m of [MARKS.app, MARKS.note, MARKS.paper, MARKS.sealed]) assert.equal(far.got(m), false, `${m} reached the cloud model`);
  assert.equal((await w.get('pc/assistant-may', { from: 'computer' })).json.appsSeen, false, 'and the switch is off');
});

test('switched off: not looked in, not shown, not told to the model on this computer, not changed', async (t) => {
  const ids = {}, w = await watched(t, { marks: Object.values(MARKS), before: things(ids) }); await paper(w);
  const off = (id, on) => w.post('pc/assistant-may', { id, on }, { from: 'computer', headers: { 'Content-Type': 'application/json' } });
  for (const id of [`app:${ids.garden}`, 'own:papers', 'own:notes']) assert.equal((await off(id, false)).status, 200);
  const data = path.join(w.dir, 'apps', ids.garden, 'data.json'), was = fs.readFileSync(data, 'utf8');
  let shown = ''; for (const q of QUESTIONS) shown += JSON.stringify(await w.ask(q));
  for (const m of [MARKS.app, MARKS.paper]) { assert.equal(shown.includes(m), false, `${m} was shown`); w.stays(m, { in: FILES, model: false }); }
  w.stays(MARKS.note, { in: FILES, model: false }); assert.equal(fs.readFileSync(data, 'utf8'), was);
  for (const id of [`app:${ids.garden}`, 'own:papers']) await off(id, true);
  await w.ask('Find everything about Lisbon'); assert.ok(w.model.got(MARKS.app) && w.model.got(MARKS.paper), 'on again: found and told');
  assert.equal((await w.post('do/assistant-may', { id: 'own:papers', on: false })).status >= 400, true, 'a phone does not switch');
});

test('what Work IQ said is given to no app, no file and no other model question of the assistant', async (t) => {
  const ids = {}, w = await watched(t, { marks: Object.values(MARKS), env: { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${fileURLToPath(new URL('./fixtures/fake-workiq.mjs', import.meta.url))}"` }, before: things(ids), answer: (q) => (/budget/.test(q) ? `The budget is ${MARKS.work}` : 'NONE') });
  const how = { from: 'computer' };
  assert.match(JSON.stringify(await w.ask('What did they say about the budget?', how)), new RegExp(MARKS.work));
  const before = w.model.asked.length;
  for (const q of ['Tell Garden Log to note that', 'Tell Garden Log to note it and set a timer for five minutes', 'Set a timer for five minutes and put that on my shopping list']) await w.ask(q, how);
  w.stays(MARKS.work, { in: [] });
  assert.equal(JSON.stringify(w.model.asked.slice(before)).includes(`[Garden Log]`), false);
  const kept = JSON.stringify(makeGlassStore(path.join(w.dir, 'apps')).kept(ids.garden)); assert.equal(kept.includes(MARKS.work), false);
});
