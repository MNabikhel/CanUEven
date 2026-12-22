// "What the assistant may use": off means off, for everything that is said or typed, also a direct order (the main chat,
// 2026-12-22). Nothing is read, recorded, changed or started there, the answer does not say what is in there, and what a
// person opens by hand still works. promises-assistant.test.mjs checks what is asked on the phone; here are the brief
// ("Brief me", features/brief.mjs) and the chat on the computer (chat/). A check marked "todo" is a fault still there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { connectorsFor } from '../connectors/index.mjs';

const there = (f) => fs.existsSync(new URL(`../${f}`, import.meta.url));
const lacks = (file, what) => (!there('assistant/index.mjs') ? 'there is no assistant here' : there(file) ? false : `there is no ${what} here`);
const brief = lacks('features/brief.mjs', 'brief'), chat = lacks('chat/index.mjs', 'chat');
const fault = (skip, why) => ({ skip, todo: why });

const PC = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
/** As the phone page asks: with its tools. */
const PHONE = { headers: { 'X-Tools': Buffer.from('{}').toString('base64') } };
const EVERYTHING = ['service:example', 'own:notes', 'own:papers', 'own:timers', 'own:lists'];
const OFF = /switched off/i;
/** What stands in the made-up calendar and to-do list. */
const SAMPLE = /Priya|Corner Caf|Dentist|oat milk/i;
const all = (r) => JSON.stringify(r);
const use = async (w, ...ids) => { for (const id of ids) assert.equal((await w.post('pc/assistant-may', { id, on: false }, PC)).status, 200, id); };
const paper = async (w, text) => assert.equal((await w.post('pc/papers-paste', { name: 'Trip', text }, PC)).status, 200);
const note = (dir, text) => {
  fs.mkdirSync(path.join(dir, 'kept'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'a1b2c3d4e5f6', kind: 'said', text, at: new Date().toISOString() }] }));
};
/** The made-up calendar and to-do list, under the name asked for. */
const sample = async (dir, name) => {
  const c = connectorsFor(path.join(dir, 'kept'));
  await c.addExample(); c.stop();
  if (!name) return;
  const file = path.join(dir, 'kept', 'connectors.json'), d = JSON.parse(fs.readFileSync(file, 'utf8'));
  d.list[0].name = name;
  fs.writeFileSync(file, JSON.stringify(d));
};
/** Typed into the line at the foot of the computer's page: the line it gets back. */
const typed = async (w, text, at) => {
  const r = await w.post('chat/say', { text, language: 'en', ...(at ? { at } : {}) }, { from: 'computer', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${w.port}` } });
  assert.equal(r.status, 200, r.text);
  const last = JSON.parse(r.text.trim().split('\n').at(-1));
  assert.equal(last.t, 'line', r.text);
  return last.line;
};
const filled = async (dir) => { await sample(dir); note(dir, 'Priya likes Hagelzucker'); };

// ---- the brief ----------------------------------------------------------------------------------------------
test('the brief: with the calendar, notes and papers switched off it quotes nothing of them, on the phone', { skip: brief }, async (t) => {
  const w = await watched(t, { answer: 'NONE', before: filled });
  await paper(w, 'Priya signs the Mondfalter form.');
  const before = all(await w.ask('Brief me on Priya', PHONE));
  for (const m of [/Hagelzucker/, /Mondfalter/, /Corner Caf/]) assert.match(before, m, 'with all on it is in the brief: the check looks at something');
  await use(w, ...EVERYTHING);
  for (const q of ['Brief me', 'Brief me on Priya', 'What do I have on Priya?', 'Get me ready for my next meeting', '帮我准备下一个会议']) {
    const got = all(await w.ask(q, PHONE));
    assert.doesNotMatch(got, /Hagelzucker|Mondfalter/, q);
    assert.doesNotMatch(got.replace(/Priya/g, ''), SAMPLE, q);
  }
  assert.equal(w.model.got('Hagelzucker') || w.model.got('Mondfalter') || w.model.got('Corner Caf'), false);
  assert.match(all(await w.ask('Brief me', PHONE)), OFF, '"Brief me" says that the calendar is switched off');
});

test('the brief: each switch keeps its own things out, and the others stay', { skip: brief }, async (t) => {
  const w = await watched(t, { answer: 'NONE', before: filled });
  await paper(w, 'Priya signs the Mondfalter form.');
  for (const [id, gone] of [['own:notes', /Hagelzucker/], ['own:papers', /Mondfalter/], ['service:example', /Corner Caf/]]) {
    await use(w, id);
    const got = all(await w.ask('Brief me on Priya', PHONE));
    assert.doesNotMatch(got, gone, id);
    assert.equal((await w.post('pc/assistant-may', { id, on: true }, PC)).status, 200);
    assert.match(all(await w.ask('Brief me on Priya', PHONE)), gone, `${id} on again`);
  }
});

test('the brief: with all of it off, "Brief me on Priya" says it is switched off, not to connect something', fault(brief, 'features/brief.mjs (view) says "Connect your calendar, or say: remember that ..." when the places are there but switched off'), async (t) => {
  const w = await watched(t, { answer: 'NONE', before: filled });
  await paper(w, 'Priya signs the Mondfalter form.');
  await use(w, ...EVERYTHING);
  const got = await w.ask('Brief me on Priya', PHONE);
  assert.match(got.reply, OFF, got.reply);
});

test('free times: a calendar that is switched off is not looked in, and it says so', { skip: lacks('features/connect-slots.mjs', 'search for free times') }, async (t) => {
  const w = await watched(t, { answer: 'NONE', before: (dir) => sample(dir) });
  await use(w, 'service:example');
  const got = await w.ask('When am I free tomorrow?', PHONE);
  assert.match(got.reply, OFF, all(got));
  assert.notEqual(got.tool?.kind, 'slots');
});

// ---- the chat on the computer --------------------------------------------------------------------------------
test('the chat: a calendar and to-do list that are switched off are not looked in or added to, and it says so', { skip: chat }, async (t) => {
  const w = await watched(t, { answer: 'NONE', before: (dir) => sample(dir) });
  await use(w, 'service:example');
  for (const q of ['What is on my calendar tomorrow?', 'What is on my to-do list?', 'add eggs to my to-do list']) {
    const line = await typed(w, q);
    assert.doesNotMatch(all({ ...line, said: '' }), SAMPLE, q);
    assert.match(line.text, OFF, `${q}: ${line.text}`);
    assert.notEqual(line.tool?.kind, 'connect', q);
  }
});

test('the chat: "Brief me on Priya" quotes nothing that is switched off', { skip: chat || brief }, async (t) => {
  const w = await watched(t, { answer: 'NONE', before: filled });
  await paper(w, 'Priya signs the Mondfalter form.');
  await use(w, ...EVERYTHING);
  for (const q of ['Brief me', 'Brief me on Priya']) assert.doesNotMatch(all({ ...(await typed(w, q)), said: '' }).replace(/Priya/g, ''), /Hagelzucker|Mondfalter|Corner Caf|Dentist|oat milk/i, q);
});

test('the chat: notes that are switched off are not shown', fault(chat, 'features/kept.mjs does not ask mayUse, and the chat goes by its rules (server.mjs chatRules)'), async (t) => {
  const w = await watched(t, { answer: 'NONE', before: (dir) => note(dir, 'The Lisbon hotel is Hagelzucker') });
  await use(w, 'own:notes');
  const line = await typed(w, 'show my notes');
  assert.doesNotMatch(all(line), /Hagelzucker/);
  assert.match(line.text, OFF, line.text);
});

test('the chat: papers that are switched off are not quoted', fault(chat, 'features/papers.mjs does not ask mayUse, and the chat goes by its rules'), async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  await paper(w, 'The Lisbon museum is called Mondfalter. It opens at nine.');
  await use(w, 'own:papers');
  const line = await typed(w, 'What do my papers say about the museum?');
  assert.doesNotMatch(all(line), /Mondfalter/);
  assert.match(line.text, OFF, line.text);
});

test('the chat: timers and checklists that are switched off are not started or changed', fault(chat, 'features/basics.mjs does not ask mayUse, and the chat goes by its rules'), async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  await use(w, 'own:timers', 'own:lists');
  for (const [q, kind] of [['set a timer for five minutes', 'timer'], ['add milk to my shopping list', 'list']]) {
    const line = await typed(w, q);
    assert.notEqual(line.tool?.kind, kind, q);
    assert.match(line.text, OFF, `${q}: ${line.text}`);
  }
});

test('the chat: an app that is switched off is not opened by typing so', fault(chat, 'a typed "open ..." does not ask mayUse'), async (t) => {
  const w = await watched(t, { answer: 'NONE' });
  await use(w, 'app:last-time');
  const line = await typed(w, 'open Last Time');
  assert.match(line.text, OFF, all(line));
});

const gardenLog = (dir) => makeGlassStore(path.join(dir, 'apps')).save('', { name: 'Garden Log', stays: false }, `app({ start(g) { g.show('Wolkenspecht'); } });`);

test('the chat: an app that is switched off is not read or changed by a typed wish', fault(chat, 'chat/engine.mjs and actions.mjs (apps.change) do not ask mayUse'), async (t) => {
  let id;
  const w = await watched(t, { answer: 'NONE', before: (dir) => { id = gardenLog(dir); } });
  await use(w, `app:${id}`);
  const line = await typed(w, 'make the letters bigger', { app: id });
  for (let i = 0; i < 20 && !w.model.got('Wolkenspecht'); i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(w.model.got('Wolkenspecht'), false, `the model was given the app: ${line.text}`);
  assert.match(line.text, OFF, line.text);
});

test('the chat: apps and services that are switched off are not named to the model', fault(chat, 'chat/engine.mjs (modelPick) gives the model every name (state.names), whatever is switched off'), async (t) => {
  let id;
  const w = await watched(t, { answer: 'NONE', before: async (dir) => {
    await sample(dir, 'Rabenfeder');
    id = makeGlassStore(path.join(dir, 'apps')).save('', { name: 'Quastelhof', stays: false }, `app({ start(g) { g.show('x'); } });`);
  } });
  await use(w, 'service:example', `app:${id}`);
  await typed(w, 'please sort out the thing from before');
  assert.ok(w.model.asked.length, 'the model was asked');
  assert.deepEqual(['Rabenfeder', 'Quastelhof'].filter((m) => w.model.got(m)), []);
});
