import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watched, cloud, fakeModel } from './fixtures/watch.mjs';
import { setSettings, all, add } from '../memory/store.mjs';
import path from 'node:path';
import fs from 'node:fs';

const J = { headers: { 'Content-Type': 'application/json' } };
const on = (dir) => { setSettings(path.join(dir, 'kept'), { on: true }); };
const chatSay = (w, text) => w.post('chat/say', { text, language: 'en', at: { screen: 'home' } }, { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } });

test('delete on the computer screen: chat window and conversation forget', async (t) => {
  const w = await watched(t, { before: (d) => { on(d); add(path.join(d, 'kept'), { said: 'my hallway paint is Quastelhof green' }); }, answer: (q) => (q.includes('Quastelhof') ? 'The hallway is Quastelhof green.' : 'Four.') });
  const r = await chatSay(w, 'what colour is my hallway paint');
  const view = async () => (await w.get('chat', { from: 'computer' })).text;
  console.log(r.status, r.text.slice(-600));
  const before = await view(); console.log('before', before.includes('Quastelhof'), before.slice(0, 400)); assert.ok(before.includes('Quastelhof'), 'the set-up must show the words');
  await w.post('do/pc/memory-delete', { all: true }, { from: 'computer', ...J }).then((x) => console.log(x.status, x.text));
  await w.post('pc/memory-delete', { all: true }, { from: 'computer', ...J }).then((x) => console.log(x.status, x.text));
  await new Promise((s) => setTimeout(s, 200));
  const after = await view();
  console.log('after', after.slice(0, 300), w.files('Quastelhof'));
  await w.ask('and what comes after three');
  console.log('model got it after delete:', JSON.stringify(w.model.asked.at(-1)).includes('Quastelhof'));
  assert.ok(!after.includes('Quastelhof'));
});

async function openApp(w, app) {
  for (const route of ['do/app-open', 'app-open']) { const r = await w.post(route, { id: app, lang: 'en' }, J); if (r.status === 200) return { route: route.replace('app-open', ''), ...r.json }; console.log(route, r.status, r.text); }
  throw new Error('no open');
}
for (const [name, env, before] of [
  ['remembering on', {}, on],
  ['remembering off', {}, () => {}],
  ['switched off for the assistant', {}, (d) => { on(d); fs.writeFileSync(path.join(d, 'kept', 'assistant.json'), JSON.stringify({ off: ['own:memory'] })); }],
]) {
  test(`heard in an app: ${name}`, async (t) => {
    const w = await watched(t, { env, before });
    const a = await openApp(w, 'coffee-round');
    let view = a.view;
    await new Promise((s) => setTimeout(s, 500));
    const touch = async () => (view = (await w.post(`${a.route}app-touch`, { s: a.view.id, what: 'tap', n: view.n, seen: 900, lang: 'en' }, J)).json);
    for (let i = 0; i < 3 && !view.hear; i += 1) await touch();
    console.log(name, view.lines, view.hear);
    await w.post(`${a.route}app-sound?s=${a.view.id}&hear=${view.hear}&words=${encodeURIComponent('Zwirbelkamp, tea with milk')}`, { s: a.view.id, hear: view.hear, words: 'Zwirbelkamp, tea with milk', lang: 'en' }, J).then((x) => console.log(x.status, x.text.slice(0, 200)));
    await new Promise((s) => setTimeout(s, 500));
    const lines = all(path.join(w.dir, 'kept'));
    console.log(name, lines.map((l) => l.said));
    assert.equal(lines.some((l) => l.said.includes('Zwirbelkamp')), name === 'remembering on');
  });
}

import os from 'node:os';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
const nap = (ms) => new Promise((r) => { setTimeout(r, ms); });
const CODE = `app({
  async start(g) { this.t = 'none'; g.show({ top: 'Kitchen', body: ['tap'] }); },
  async tap(g) {
    try { const r = await g.use('memory', 'lines', {}); this.t = r.lines.map((l) => l.said).join('|') || 'empty'; } catch (e) { this.t = 'refused: ' + e.message; }
    g.show({ top: 'Kitchen', body: [this.t] });
  },
  async up(g) { try { this.t = await g.ask('what about ' + this.t); } catch (e) { this.t = 'refused: ' + e.message; } g.show({ top: 'Kitchen', body: [this.t] }); },
  async down(g) { const said = await g.listen('say'); g.show({ top: 'Kitchen', body: ['got ' + said] }); },
});`;
function rig(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'r12-')), folder = path.join(root, 'kept');
  setSettings(folder, { on: true });
  add(folder, { said: 'the kitchen paint is Quastelhof green' });
  const store = makeGlassStore(path.join(root, 'apps'), { included: path.join(root, 'none') });
  const id = store.save(undefined, { kind: 'glasses', name: 'Kitchen', uses: [{ connector: 'memory', tools: ['lines'], about: ['kitchen'] }] }, CODE);
  const run = makeRunner({ store });
  t.after(() => { run.end(); fs.rmSync(root, { recursive: true, force: true }); });
  const asked = [];
  const ctx = (cfg = {}) => ({ folder, script: async (s) => s, write: async (q) => { asked.push(q.want); return 'ok'; }, cfg: { provider: { name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1', ...cfg } });
  return { folder, store, id, run, asked, ctx };
}
const text = (v) => (v.lines ?? []).join(' ').replace(/\s+/g, ' ');
async function start(r, allow = true) {
  let v = (await r.run.open(r.id, { ctx: r.ctx() })).view;
  await nap(300);
  v = await r.run.touch(v.id, { what: 'tap', n: v.n, seen: 900 }, r.ctx()); await nap(300);
  v = await r.run.look(v.id, -1, r.ctx());
  assert.ok(v.asks, text(v));
  assert.ok(!text(v).includes('Quastelhof'), 'nothing before the yes');
  v = await r.run.touch(v.id, { what: allow ? 'tap' : 'no', n: v.n, seen: 900 }, r.ctx()); await nap(300);
  return r.run.look(v.id, -1, r.ctx());
}
test('an app without the yes gets nothing', async (t) => {
  const r = rig(t), v = await start(r, false);
  console.log(text(v)); assert.ok(!text(v).includes('Quastelhof'));
});
for (const [name, cfg, change] of [
  ['Work IQ on', { workIq: true }, () => {}],
  ['switched off for the assistant', {}, (r) => fs.writeFileSync(path.join(r.folder, 'assistant.json'), JSON.stringify({ off: ['own:memory'] }))],
]) {
  test(`${name} while an app holds lines, and while it listens`, async (t) => {
    const r = rig(t); let v = await start(r);
    assert.ok(text(v).includes('Quastelhof'), text(v));
    change(r);
    const after = await r.run.look(v.id, -1, r.ctx(cfg));
    console.log(name, after); assert.ok(!text(after).includes('Quastelhof'));
    v = (await r.run.open(r.id, { ctx: r.ctx() })).view; await nap(300);
    v = await r.run.touch(v.id, { what: 'down', n: v.n, seen: 900 }, r.ctx()); await nap(300);
    v = await r.run.look(v.id, -1, r.ctx());
    if (!v.hear) { v = await r.run.touch(v.id, { what: 'tap', n: v.n, seen: 900 }, r.ctx()); await nap(200); }
    v = await r.run.sound(v.id, { hear: v.hear, words: 'the oven is Zwirbelkamp' }, r.ctx(cfg)); await nap(300);
    assert.ok(!all(r.folder).some((l) => l.said.includes('Zwirbelkamp')), 'heard is not kept');
  });
}
test('a cloud service without the tick: the app may not ask', async (t) => {
  const r = rig(t); let v = await start(r);
  const cl = () => r.ctx({ provider: { name: 'openai', cloud: true } });
  v = await r.run.touch(v.id, { what: 'up', n: v.n, seen: 900 }, cl()); await nap(300);
  v = await r.run.look(v.id, -1, cl());
  console.log(text(v), r.asked); assert.equal(r.asked.length, 0);
});

for (const [name, take] of [
  ['the cloud tick is removed', (w) => w.post('pc/memory-switch', { cloudMemory: false }, { from: 'computer', ...J })],
  ['"Memory: what you said" is switched off for the assistant', (w) => fs.writeFileSync(path.join(w.dir, 'kept', 'assistant.json'), JSON.stringify({ off: ['own:memory'] }))],
]) {
  test(`FAULT? after ${name}, the next question to the cloud carries no remembered words`, async (t) => {
    const openai = await fakeModel((q) => (q.includes('Quastelhof') ? 'The hallway is Quastelhof green.' : 'Four.'));
    t.after(() => openai.close());
    const w = await watched(t, { env: cloud(openai), before: (d) => { on(d); add(path.join(d, 'kept'), { said: 'my hallway paint is Quastelhof green' }); } });
    await w.post('pc/memory-switch', { cloudMemory: true }, { from: 'computer', ...J });
    await w.ask('what colour is my hallway paint');
    assert.ok(openai.got('Quastelhof'), 'set-up: with the tick the line is sent');
    await take(w);
    await w.ask('and what comes after three');
    assert.ok(!JSON.stringify(openai.asked.at(-1)).includes('Quastelhof'), 'the request after that still holds the remembered words');
  });
}
