// The assistant (bridge/assistant/) against the promises in docs/security.md and the owner's switches under "What the
// assistant may use", watched from outside while the real bridge runs (fixtures/watch.mjs). Only what the checks of
// the assistant itself (assistant*.test.mjs) do not look at. A check marked "todo" is a fault that is still there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { watched, fakeModel, cloud } from './fixtures/watch.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { connectorsFor } from '../connectors/index.mjs';

const there = fs.existsSync(new URL('../assistant/index.mjs', import.meta.url));
const skip = there ? false : 'there is no assistant here';
const fault = (why) => ({ skip, todo: why });
const PC = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
const FILES = ['kept/', 'apps/'];
const all = (r) => JSON.stringify(r);
/** As the phone page asks: with its tools. */
const PHONE = { headers: { 'X-Tools': Buffer.from('{}').toString('base64') } };

/** The made-up calendar and to-do list, connected before the start; meeting: Next Meeting may already look. */
const sample = async (dir, { meeting = false } = {}) => {
  const c = connectorsFor(path.join(dir, 'kept'));
  await c.addExample(); c.stop();
  if (!meeting) return;
  const made = JSON.parse(fs.readFileSync(path.join(dir, 'kept', 'connectors.json'), 'utf8')).list[0].made;
  makeGlassStore(path.join(dir, 'apps')).allow('next-meeting', { looked: true, yes: [{ connector: 'example', made, name: 'Sample', kind: 'example', wants: ['calendar'], tools: ['events'], at: Date.now() }] });
};
const note = (dir, text) => {
  fs.mkdirSync(path.join(dir, 'kept'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'a1b2c3d4e5f6', kind: 'note', text, at: new Date().toISOString() }] }));
};
const paper = async (w, text) => assert.equal((await w.post('pc/papers-paste', { name: 'Trip', text }, PC)).status, 200);
const use = async (w, id, on) => assert.equal((await w.post('pc/assistant-may', { id, on }, PC)).status, 200);

// ---- what holds -------------------------------------------------------------------------------------------
test('with LOG_TEXT=1 the assistant prints nothing of an order or of what it found, and writes no list to disk', { skip }, async (t) => {
  const marks = ['Rabenfeder', 'Hagelzucker', 'Quastelhof'];
  const w = await watched(t, { marks, env: { LOG_TEXT: '1' }, answer: 'NONE', before: (dir) => {
    note(dir, 'The Lisbon hotel is Hagelzucker');
    const store = makeGlassStore(path.join(dir, 'apps'));
    const id = store.save('', { name: 'Garden Log', stays: false }, `app({ start(g) { g.show('x'); } });`);
    store.keep(id, { note: 'Lisbon flat: Quastelhof' });
  } });
  const order = await w.ask('Put Rabenfeder on my shopping list and set a timer for five minutes', PHONE);
  assert.equal(order.tool?.kind, 'did', all(order));
  const found = all(await w.ask('Find everything about Lisbon', PHONE));
  assert.ok(found.includes('Quastelhof') || w.model.got('Quastelhof'), 'it was looked in: the check looks at something');
  w.stays('Rabenfeder', { in: [] });
  for (const m of ['Hagelzucker', 'Quastelhof']) w.stays(m, { in: FILES });
});

test('a change in a service waits for its tap, and a tap after the switch went off sends nothing', { skip }, async (t) => {
  const w = await watched(t, { answer: 'NONE', before: (dir) => sample(dir) });
  const offered = async (what) => (await w.ask(`Add ${what} to my to-do list and set a timer for five minutes`, PHONE)).tool?.next?.[0];
  const list = async () => (await w.ask('What is on my to-do list', PHONE)).reply;
  const first = await offered('Rabenfeder');
  assert.equal(first?.kind, 'connect');
  assert.match(all(first.lines), /Rabenfeder/i, 'the tap shows what would be sent');
  assert.doesNotMatch(await list(), /Rabenfeder/i, 'nothing is done before the tap');
  await use(w, 'service:example', false);
  assert.equal((await w.post('do/connect-yes', { id: first.id }, { headers: { 'Content-Type': 'application/json' } })).json.ok, false);
  await use(w, 'service:example', true);
  assert.doesNotMatch(await list(), /Rabenfeder/i);
  const second = await offered('Mondfalter');
  const tapped = (await w.post('do/connect-yes', { id: second.id }, { headers: { 'Content-Type': 'application/json' } })).json;
  assert.equal(tapped.ok, true, all([tapped, second]));
  assert.match(await list(), /Mondfalter/i, 'with the tap it is done');
});

test('a cloud model and no tick gets nothing of the calendar, and the key is in nothing it is asked or the screen is told', { skip }, async (t) => {
  const far = await fakeModel('NONE'); t.after(() => far.close());
  const w = await watched(t, { env: cloud(far), before: (dir) => sample(dir) });
  let shown = '';
  for (const q of ['What is on my calendar tomorrow, and set a timer for five minutes', 'Find everything about Coffee', 'stick an entry on my list: eggs']) shown += all(await w.ask(q, PHONE));
  assert.ok(far.asked.length, 'the cloud model was asked to choose');
  const words = far.asked.flatMap((a) => a.messages.map((m) => all(m.content))).join(' ');
  assert.doesNotMatch(words, /Corner Caf|Priya/, 'nothing of the calendar reached it');
  assert.match(shown, /Corner Caf/, 'the calendar was looked in');
  const screen = (await w.get('pc/assistant-may', { from: 'computer' })).text;
  for (const text of [shown, words, screen, w.printed()]) assert.equal(text.includes('sk-made-up-key'), false);
});

test('Work IQ on and plain Wi-Fi: a question that looks everywhere shows nothing that is kept', { skip }, async (t) => {
  const marks = ['Hagelzucker', 'Wolkenspecht', 'Mondfalter'];
  const w = await watched(t, { marks, env: { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${fileURLToPath(new URL('./fixtures/fake-workiq.mjs', import.meta.url))}"` }, answer: 'NONE', before: (dir) => {
    note(dir, 'The Lisbon hotel is Hagelzucker');
    const store = makeGlassStore(path.join(dir, 'apps'));
    const id = store.save('', { name: 'Office Log', stays: false }, `app({ start(g) { g.show('x'); } });`);
    store.keep(id, { note: 'Lisbon office: Wolkenspecht' }); store.heardWork(id);
  } });
  await paper(w, 'The Lisbon museum is called Mondfalter.');
  for (const q of ['What do I have about Lisbon?', 'Find everything about Lisbon', 'open Office Log and note that']) {
    const shown = all(await w.ask(q, PHONE));
    for (const m of marks) assert.equal(shown.includes(m), false, `${m} went over plain Wi-Fi`);
  }
  for (const m of marks) w.stays(m, { in: FILES, model: false });
});

// ---- off means off: for everything that is said or typed, a direct order too (the main chat, 2026-12-22) ------
// Nothing is read, recorded, changed or started there, and the answer is one plain sentence that does not say what is
// in there, nor that something was found. What a person opens by hand is not the assistant and stays as it is.
const OFF = /switched off/i;

test('an app that is switched off is not changed by a sentence it listens for', fault('features/hears.mjs does not ask mayUse'), async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  await use(w, 'app:last-time', false);
  await w.ask('I just watered the plants', PHONE);
  const data = path.join(w.dir, 'apps', 'last-time', 'data.json');
  assert.doesNotMatch(fs.existsSync(data) ? fs.readFileSync(data, 'utf8') : '', /plants/i);
});

test('a calendar that is switched off is not looked in by way of an app that reads it', fault('glassapps/runner.mjs (useConnector) does not ask mayUse'), async (t) => {
  const w = await watched(t, { answer: 'NONE', before: (dir) => sample(dir, { meeting: true }) });
  await use(w, 'service:example', false);
  const open = (await w.post('do/app-open', { id: 'next-meeting', lang: 'en' }, PC)).json;
  let lines = all(open.view.lines);
  for (let i = 0; i < 20 && /Looking at your calendar/.test(lines); i++) {
    await new Promise((r) => setTimeout(r, 100));
    lines = all((await w.get(`do/app-look?s=${open.view.id}&n=0&lang=en`, PC)).json?.lines ?? open.view.lines);
  }
  assert.doesNotMatch(lines, /Priya|Corner Caf|Dentist/);
});

test('notes that are switched off: "show my notes" says so, and shows nothing of them', fault('features/kept.mjs does not ask mayUse'), async (t) => {
  const w = await watched(t, { answer: 'NONE', before: (dir) => note(dir, 'The Lisbon hotel is Hagelzucker') });
  await use(w, 'own:notes', false);
  for (const q of ['show my notes', 'What do I have about Lisbon?']) {
    const got = await w.ask(q, PHONE);
    assert.doesNotMatch(all(got), /Hagelzucker/, q);
    if (q === 'show my notes') assert.match(got.reply, OFF, q);
  }
  assert.equal(w.model.got('Hagelzucker'), false);
});

test('papers that are switched off: a question to them says so, and quotes nothing', fault('features/papers.mjs does not ask mayUse'), async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  await paper(w, 'The Lisbon museum is called Mondfalter. It opens at nine.');
  await use(w, 'own:papers', false);
  const got = await w.ask('What do my papers say about the museum?', PHONE);
  assert.doesNotMatch(all(got), /Mondfalter/);
  assert.match(got.reply, OFF);
  assert.equal(w.model.got('Mondfalter'), false);
});

test('timers and checklists that are switched off are not started or changed, and it says so', fault('features/basics.mjs does not ask mayUse'), async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  await use(w, 'own:timers', false); await use(w, 'own:lists', false);
  for (const [q, kind] of [['set a timer for five minutes', 'timer'], ['add milk to my shopping list', 'list']]) {
    const got = await w.ask(q, PHONE);
    assert.notEqual(got.tool?.kind, kind, q);
    assert.match(got.reply, OFF, q);
  }
});

test('an app that is switched off is not opened by saying so, and still opens by hand', fault('a spoken "open ..." does not ask mayUse'), async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  await use(w, 'app:last-time', false);
  const said = await w.ask('open Last Time', PHONE);
  assert.match(said.reply, OFF, all(said));
  assert.ok((await w.post('do/app-open', { id: 'last-time', lang: 'en' }, PC)).json?.view, 'by hand it opens');
});

test('a timer that runs when timers are switched off can still be stopped by saying so', { skip }, async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  assert.equal((await w.ask('set a timer for five minutes', PHONE)).tool?.kind, 'timer');
  await use(w, 'own:timers', false);
  const got = await w.ask('stop the timer', PHONE);
  assert.equal(got.tool?.do, 'stop', all(got));
});
