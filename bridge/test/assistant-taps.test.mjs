// The assistant after the first answer: the tap on a removal that was said with other orders, taking a sentence back,
// saying where it looked, and what a brief leaves to the assistant. All people and things here are made up.
import './fixtures/engine.mjs';
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import connect from '../features/connect.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { TAPPED, SAID } from '../glassapps/runner.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import * as assistant from '../assistant/index.mjs';
import { alike } from '../assistant/run.mjs';
import { fakeService } from './fixtures/connect-servers.mjs';
SAID.ms = 20000;   // not about slowness: a busy computer must not fail these

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-t-'));
const NEAR = { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: { questionsHere: true } };
const CLOUD = { provider: { cloud: true, name: 'ChatGPT' }, llmUrl: 'https://api.openai.com/v1', builder: { questionsHere: false } };
const clock = Date.now; let ahead = 0; Date.now = () => clock() + ahead;
const asked = [], kept = [];
let model = () => 'NONE';
const ctxOf = (text, more = {}) => {
  const zh = /\p{Script=Han}/u.test(text), x = { text, zh, lang: zh ? 'zh' : 'en', cfg: NEAR, script: async (t) => t, encrypted: true, tools: true, typed: true, about: null, mark: '', zone: '', folder, appsFolder: folder, cancel: null,
    talk: () => [], keepInTalk: (q, a) => kept.push([q, a]), stay() {}, features: FEATURES, apps: () => 0, maker: { jobs: () => [], names: () => [], answering: () => false, passed() {}, current: () => ({}) },
    write: async (q) => { asked.push(q); return model(q); }, ...more };
  x.later = () => x; return x;
};
const say = async (text, more) => { const ctx = ctxOf(text, more), hit = await featureFor(text, ctx); return hit && { by: hit.feature.name, ...(await hit.feature.run(hit.asked, ctx)) }; };
const tap = (id) => connect.phone['POST connect-yes'](ctxOf('x'), { body: { id } });
const takeBack = (id) => assistant.undo(id, ctxOf('x'));
const c = connectorsFor(folder);
const { store, runner } = glassApps(ctxOf('x'));
const blocks = () => (store.kept('two-hour-plan').plan?.blocks ?? []).map((b) => b.title);
const promises = () => (store.kept('promises').items ?? []).map((i) => i.text);
const notes = (text) => fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'n1', at: Date.now(), kind: 'said', text }] }));

beforeEach(() => {
  ahead += 61000; asked.length = 0; kept.length = 0; model = () => 'NONE';
  for (const id of ['two-hour-plan', 'promises']) { runner.drop(id); store.forgetKept(id); }
  fs.rmSync(path.join(folder, 'remembered.json'), { force: true }); assistant.forget('new');
});
after(() => { runner.end(); c.stop(); fs.rmSync(folder, { recursive: true, force: true }); });

const plan = async () => { await say('Plan email ten minutes then a walk 20 minutes'); assistant.forget('new'); assert.deepEqual(blocks(), ['Email', 'Walk']); };

test('a removal said before an addition to the same app is made by its tap, and the addition can still be taken back', async () => {
  await plan();
  const r = await say('take email off my plan and add reading for 10 minutes to my plan');
  assert.deepEqual(blocks(), ['Email', 'Walk', 'Reading']);
  assert.equal((await tap(r.tool.next[0].id)).ok, true);
  assert.deepEqual(blocks(), ['Walk', 'Reading']);
  assert.deepEqual(await takeBack(r.tool.id), { ok: true });
  assert.deepEqual(blocks(), ['Walk']);
});
test('the same with the addition said first', async () => {
  await plan();
  const r = await say('add reading for 10 minutes to my plan and take email off my plan');
  assert.equal((await tap(r.tool.next[0].id)).ok, true);
  assert.deepEqual(blocks(), ['Walk', 'Reading']);
  assert.deepEqual(await takeBack(r.tool.id), { ok: true });
  assert.deepEqual(blocks(), ['Walk']);
});
// the two above failed about once in twenty runs: the plan keeps whole minutes, and the minute turned while the tap was carried out
test('the minute may turn while a tap is carried out: a plan in whole minutes is still the same plan', () => {
  const minute = Date.UTC(2026, 0, 5, 9, 41), at = (from, more = {}) => ({ plan: { blocks: [{ title: 'Walk', from, minutes: 20 }, { title: 'Reading', from: from + 20 * 60000, minutes: 10 }], ...more } });
  assert.equal(alike(at(minute), at(minute + 60000)), true);
  assert.equal(alike(at(minute + 60000), at(minute)), true);
  assert.equal(alike(at(minute), at(minute + 2 * 60000)), false, 'two minutes are another time');
  assert.equal(alike(at(minute), at(minute, { note: 'x' })), false);
  assert.equal(alike({ blocks: ['Walk', 'Reading'] }, { blocks: ['Walk'] }), false);
  assert.equal(alike({ minutes: 20 }, { minutes: 21 }), false, 'a length is no clock time');
});
test('two removals in one sentence: both taps work', async () => {
  await plan(); await say('add reading for 10 minutes to my plan'); assistant.forget('new');
  const r = await say('take email off my plan and take walk off my plan');
  assert.equal(r.tool.next.length, 2);
  for (const n of r.tool.next) assert.equal((await tap(n.id)).ok, true);
  assert.deepEqual(blocks(), ['Reading']);
});
test('a change from elsewhere still stops the tap', async () => {
  await plan();
  const r = await say('take email off my plan and add reading for 10 minutes to my plan');
  await say('add tea for 5 minutes to my plan');
  assert.equal((await tap(r.tool.next[0].id)).ok, false);
  assert.deepEqual(blocks(), ['Email', 'Walk', 'Reading', 'Tea']);
});
test('taking a sentence back is all or nothing: never "cannot" after half of it was', async () => {
  const r = await say('add reading for 10 minutes to my plan and I promised Sam the notes');
  assert.equal(promises().length, 1);
  await say('add tea for 5 minutes to my plan');
  assert.equal((await takeBack(r.tool.id)).ok, false);
  assert.equal(promises().length, 1, 'the promise is still there');
  assert.deepEqual(blocks(), ['Reading', 'Tea']);
});

test('我答应了谁什么 asks for every promise, not for a person called 谁', async () => {
  await say('I promised Sam the notes');
  for (const q of ['我答应了谁什么？', '我答应过谁什么事']) { const r = await say(q); assert.match(r.reply, /notes/i, q); assert.doesNotMatch(r.reply, /[“"]谁/, q); }
});

test('what apps hold is looked in for "what do I have about ...", and it says where it looked', async () => {
  const garden = store.save('', { name: 'Garden Log', stays: false }, `app({ start(g) { g.show('x'); } });`);
  notes('The Lisbon hotel is Hagelzucker'); store.keep(garden, { a: 'Lisbon flat: Quastelhof' });
  for (const q of ['What do I have about Lisbon?', '我有什么关于Lisbon的东西']) {
    const r = await say(q, { cfg: CLOUD });
    assert.match(r.reply, /Hagelzucker/, q); assert.match(r.reply, /Quastelhof/, q); assert.match(r.reply, /(?:Looked in: |查过：)(?:Notes|笔记).*Garden Log/, q);
    assert.doesNotMatch(JSON.stringify(asked), /Quastelhof|Hagelzucker/, 'nothing of it reached a cloud model');
  }
  store.remove(garden);
});

test('a service that was asked and had nothing is named, beside the ordinary answer', async (t) => {
  const service = await fakeService({ tools: [{ name: 'search_pages', description: 'Search', annotations: { readOnlyHint: true }, inputSchema: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } }] });
  service.twist.call = (m, res, answer) => answer({ content: [{ type: 'text', text: '' }], structuredContent: { results: [] } });
  const { id } = await c.addService({ address: service.address, name: 'Notion' });
  t.after(async () => { await c.remove(id); service.close(); });
  model = () => 'A black hole is a region that light cannot leave.';
  const r = await say('What do we know about black holes', { cfg: CLOUD });
  assert.deepEqual(service.calls.map(([name]) => name), ['search_pages']);
  assert.match(r.reply, /light cannot leave/); assert.match(r.reply, /Looked in: .*Notion/);
  assert.deepEqual(kept, [['What do we know about black holes', 'A black hole is a region that light cannot leave.']]);
  notes('The door code is on the fridge'); asked.length = 0;
  const own = await say('where did I write something about the door code', { cfg: CLOUD });
  assert.match(own.reply, /on the fridge/); assert.match(own.reply, /Looked in: .*Notion/);
});

test('where it was looked stands under the answer, and neither is marked as not done', async (t) => {
  const service = await fakeService({ tools: [{ name: 'search_pages', description: 'Search', annotations: { readOnlyHint: true }, inputSchema: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } }] });
  service.twist.call = (m, res, answer) => answer({ content: [{ type: 'text', text: '' }], structuredContent: { results: [] } });
  const { id } = await c.addService({ address: service.address, name: 'Notion' });
  t.after(async () => { await c.remove(id); service.close(); });
  const r = await say('find Rome everywhere'), lines = r.tool.lines;
  assert.deepEqual(lines.map((l) => [l.text.slice(0, 7), Boolean(l.no)]), [['Nothing', false], ['Looked ', false]]);
});

// An app the person's own words are run in can be slow on a busy computer. A confirmed tap waits for it longer
// than a sentence that is only heard, and when that is not enough the reason given is that one.
test('a confirmed tap waits for a slow app, and says when it was too slow', async () => {
  assert.equal(TAPPED.ms, 5000);
  await plan();
  const r = await say('add reading for 10 minutes to my plan and take email off my plan');
  TAPPED.ms = 0;                                          // no app is quick enough for this
  let no;
  try { no = await tap(r.tool.next[0].id); } finally { TAPPED.ms = 5000; }
  assert.deepEqual([no.ok, no.en], [false, 'That took too long. Nothing was changed. Say it again.']);
  assert.deepEqual(blocks(), ['Email', 'Walk', 'Reading']);
});
