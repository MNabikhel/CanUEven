// An app that is there at once: a wish that surely fits a proven kind (builder/recipes.mjs) is saved, opened and changed
// without any model. The sentences themselves are checked in recipes.test.mjs, how each kind looks in recipes-*.test.mjs.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import builder from '../features/builder.mjs';
import { makeMaker } from '../builder/maker.mjs';
import { firstMessage } from '../builder/prompt.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeTools } from '../glasses/index.js';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const REPLY = "NAME: Rewritten\nABOUT: By a model\n```js\napp({ start(g) { this.n = (g.load('kept') || {}).n || 0; g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 90, align: 'center' }], words: 'It is ' + this.n, bottom: 'Tap: more' }); }, tap(g) { this.n++; g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 90, align: 'center' }], words: 'It is ' + this.n, bottom: 'Tap: more' }); } });\n```";
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('that did not happen in time'); await new Promise((r) => setTimeout(r, 25)); } };
function workshop({ workIq = false, cloud = true, now = Date.now, answer = REPLY } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-instant-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') }), asked = [], lines = [], dropped = [];
  const provider = { cloud, ask: async (q) => { asked.push(q.history[0].content); return { model: 'made-up', usage: { in: 1, out: 1 }, message: { content: answer } }; } }, local = { cloud: false, ask: provider.ask };
  const runner = { open: async () => {}, close() {}, openNow: () => [], drop: (id, { keep = false } = {}) => dropped.push([id, keep]), fault: () => null };
  const w = { dir, store, asked, lines, dropped, workIq };
  w.maker = makeMaker({ store, runner, now, log: (...l) => lines.push(l), builder: () => ({ provider: w.workIq ? local : provider, service: 'anthropic', workIq: w.workIq, local: w.workIq ? local : null }), inTurn: async (fn) => fn() });
  return w;
}

test('a wish that fits is a saved app at once: no model is asked, it costs nothing, and it has its first picture', async () => {
  const w = workshop(), t0 = Date.now(), made = await w.maker.atOnce('an app that counts my push-ups, goal 50');
  assert.ok(Date.now() - t0 < 5000); assert.deepEqual(w.asked, []);
  const [a] = w.maker.list(); assert.equal(a.id, made.id); assert.equal(a.name, made.name);
  assert.deepEqual([a.atOnce, a.model, a.cost, a.stays, a.request], [true, '', '', false, 'an app that counts my push-ups, goal 50']); assert.ok(a.preview[0].shapes.length > 2);
  assert.equal(w.store.get(made.id).recipe.kind, 'count'); assert.equal(w.store.get(made.id).recipe.fields.goal, 50);
  assert.deepEqual(w.maker.jobs(), []); assert.equal(w.maker.current().id, made.id, 'the next sentence can be about it');
});
test('a wish that is not surely one of them is none, and the ordinary builder gets it', async () => {
  const w = workshop();
  for (const said of ['', '   ', 'x'.repeat(700), 'an app that counts my push-ups and shows a graph by month', 'an app that keeps my receipts']) assert.equal(await w.maker.atOnce(said), null, said.slice(0, 40));
  assert.deepEqual(w.store.list(), []);
});
test('a second one of the same name gets a number and keeps it through a change', async () => {
  const w = workshop(), one = await w.maker.atOnce('counts my push-ups'), two = await w.maker.atOnce('another app that counts my push-ups');
  assert.equal(two.name, `${one.name} 2`);
  assert.equal((await w.maker.atOnce('goal 30', { id: two.id })).name, two.name);
});
test('the same wish again is the app that is there, with what it counted; another goal, name or "another one" is a new app', async () => {
  const w = workshop(), one = await w.maker.atOnce('counts my push-ups'); w.store.keep(one.id, { kept: { v: 1, day: '2026-12-22', n: 7, past: {} } });
  const before = w.store.get(one.id).updated, again = await w.maker.atOnce('make me an app that counts my push-ups');
  assert.deepEqual([again.id, again.name, again.had], [one.id, one.name, true]); assert.deepEqual([w.store.list().length, w.store.get(one.id).updated, w.store.kept(one.id).kept.n], [1, before, 7]);
  const twice = await Promise.all([w.maker.atOnce('counts my squats'), w.maker.atOnce('counts my squats')]); assert.equal(twice[0].id, twice[1].id, 'said twice in one second');
  assert.equal((await w.maker.atOnce('counts my push ups')).id, one.id, 'heard without the hyphen it is the same thing');
  const ids = new Set([one.id, twice[0].id]);
  for (const wish of ['counts my push-ups, goal 50', 'an app called Evening that counts my push-ups', 'another app that counts my push-ups']) { const made = await w.maker.atOnce(wish); assert.equal(made.had, undefined, wish); assert.ok(!ids.has(made.id), wish); ids.add(made.id); }
  await w.maker.atOnce('goal 20', { id: one.id }); assert.equal((await w.maker.atOnce('counts my push-ups, goal 20')).id, one.id, 'as it is now');
  // changed by a model it is not that app any more
  w.maker.begin('make the number blink', { id: one.id, tapped: true }); await until(() => w.maker.news(one.id).state !== 'building');
  assert.notEqual((await w.maker.atOnce('counts my push-ups, goal 20')).id, one.id);
});
test('a change to the fields is a new version without a model; it can be undone and put back, and what was kept stays', async () => {
  const w = workshop(), { id } = await w.maker.atOnce('counts my push-ups, goal 20'); w.store.keep(id, { kept: { v: 1, day: '2026-12-22', n: 7, past: {} } });
  const goal = () => w.store.get(id).recipe.fields.goal;
  assert.deepEqual([(await w.maker.atOnce('make the goal 50', { id }))?.change, goal()], [true, 50]); assert.deepEqual(w.dropped, [[id, true]], 'an open one is closed, its data kept');
  w.maker.undo(id); assert.equal(goal(), 20); w.maker.redo(id); assert.equal(goal(), 50); assert.equal(w.store.kept(id).kept.n, 7); assert.deepEqual(w.asked, []);
  assert.equal(await w.maker.atOnce('make the number blink', { id }), null, 'anything else is for a model');
});
test('a change that is so already, or was made a moment ago, asks no model and makes no new version', async () => {
  const w = workshop(), { id } = await w.maker.atOnce('counts my push-ups, goal 20'), before = w.store.get(id).updated;
  assert.equal((await w.maker.atOnce('goal 20', { id }))?.id, id); assert.equal(w.store.get(id).updated, before);
  const both = await Promise.all([w.maker.atOnce('goal 50', { id }), w.maker.atOnce('goal 50', { id })]); assert.deepEqual(both.map((b) => b?.id), [id, id]); assert.deepEqual(w.asked, []);
});
test('a model that changes such an app is told the form of what it kept, never what is in it; after that it is an ordinary app', async () => {
  const w = workshop(), { id } = await w.maker.atOnce('counts my push-ups, goal 20'); w.store.keep(id, { kept: { v: 1, day: '2026-12-22', n: 4711, past: {} } });
  w.maker.begin('make the number blink', { id, tapped: true }); await until(() => w.maker.news(id).state !== 'building');
  assert.equal(w.asked.length, 1); assert.match(w.asked[0], /'kept'|"kept"/); assert.doesNotMatch(w.asked[0], /4711/);
  const a = w.store.get(id); assert.equal(a.recipe, undefined); assert.equal(a.hears, undefined); assert.equal(w.maker.list()[0].atOnce, false); assert.equal(await w.maker.atOnce('goal 30', { id }), null);
  w.maker.undo(id); assert.equal(w.store.get(id).recipe.fields.goal, 20, 'undone: made at once again'); w.maker.redo(id); assert.equal(w.store.get(id).recipe, undefined);
  assert.doesNotMatch(firstMessage({ wish: 'x', current: { name: 'A', about: 'b', uses: [], code: 'app({})' } }), /'kept'/);
});
test('made while Work IQ is on, it is marked like any other app and its words stay out of the log; a change never takes the mark away', async () => {
  const w = workshop({ workIq: true }), { id } = await w.maker.atOnce('counts my push-ups'); assert.equal(w.store.stays(id), true);
  assert.doesNotMatch(JSON.stringify(w.lines), /push/); w.workIq = false; await w.maker.atOnce('goal 9', { id }); assert.equal(w.store.stays(id), true); assert.doesNotMatch(JSON.stringify(w.lines), /goal 9/);
});
test('Work IQ switched off while the first picture is drawn: the app is still marked', async () => {
  const w = workshop({ workIq: true }), made = w.maker.atOnce('counts my push-ups');
  w.workIq = false; assert.equal(w.store.stays((await made).id), true);
  const w2 = workshop(), later = w2.maker.atOnce('counts my push-ups'); w2.workIq = true; assert.equal(w2.store.stays((await later).id), true, 'switched on meanwhile counts too');
});
test('a question asked while Work IQ was on and answered after it: what is made of the answer is marked', async () => {
  const heard = [], maker = { job: () => ({ open: true, stays: true }), atOnce: async (what, how) => { heard.push(how); return null; }, answer() {} };
  await builder.run({ do: 'answer', id: 'j1', text: 'counts my sit-ups' }, { maker, lang: 'en' });
  assert.equal(heard[0].stays, true);
});
test('about.json with what an app hears and was made from is read and tidied, not refused; nonsense in it is left out', () => {
  const { store, dir } = workshop(), code = "app({ start(g) { g.show('x'); } });", get = (about) => store.get(store.save(null, { name: 'A', stays: false, ...about }, code));
  assert.deepEqual(get({ hears: { en: ['I did {number}', 7, ''], zh: 'no' } }).hears, { en: ['I did {number}'] });
  for (const hears of [null, 'x', [], { en: 'x' }]) assert.equal(get({ hears }).hears, undefined);
  for (const recipe of [null, 'count', { kind: '../x', fields: {} }, { kind: 'count' }, { kind: 'count', fields: [] }]) assert.equal(get({ recipe }).recipe, undefined);
  fs.rmSync(dir, { recursive: true, force: true });
});
test("the wearer's own words stand dim over the first picture for two seconds, and never over a later opening", () => {
  let t = 0, on = null; const view = { id: 's', n: 1, lines: ['x'], picture: { shapes: [{ circle: [1, 1, 1] }], bottom: 'Tap: one more', words: 'w' } };
  const tools = makeTools({ draw: (text, full, picture) => { on = picture; }, now: () => t, get: () => new Promise(() => {}), post: async () => ({}) });
  const texts = () => on?.shapes.filter((s) => s.text).map((s) => s.text) ?? [], run = (more) => tools.take({ kind: 'app', do: 'run', app: { id: 'a', name: 'A' }, lang: 'en', view, ...more });
  run({ said: 'counts my push-ups' }); assert.deepEqual(texts(), ['counts my push-ups']); t = 2100; tools.tick?.(); assert.deepEqual(texts(), []); run({}); assert.deepEqual(texts(), []);
});

// ---- through the bridge, with no model anywhere ----
const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'instant-check-key-0123456789';
let bridge, port, dir, out = '';
const page = (route, body) => fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tools': '1' }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, ...(await r.json()) }));
const start = async () => {
  bridge = spawn(process.execPath, [path.join(here, '../server.mjs')], { env: cleanEnv({ DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: 'http://127.0.0.1:1/v1', STT_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', START_LM_STUDIO: '0' }), stdio: ['ignore', 'pipe', 'pipe'] });
  bridge.stdout.on('data', (d) => { out += d; }); bridge.stderr.on('data', (d) => { out += d; });
  await until(async () => { if (bridge.exitCode !== null) throw new Error(`bridge did not start:\n${out}`); return fetch(`http://127.0.0.1:${port}/k/${KEY}/pc`).then((r) => r.ok, () => false); }, 60000);
};
before(async () => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-instant-bridge-')); port = await freePort(); await start(); });
after(async () => { if (bridge) await stopped(bridge); fs.rmSync(dir, { recursive: true, force: true }); });

test('said to the glasses with no model there: the app opens, counts, takes "goal 50" with the count kept, and "undo that"', async () => {
  const r = await page('ask-text', { text: 'Make me an app that counts my push-ups' });
  assert.deepEqual([r.status, r.tool?.kind, r.tool?.do], [200, 'app', 'run'], JSON.stringify(r).slice(0, 300)); assert.match(r.reply, /^".+" is ready\.$/); assert.match(r.tool.said, /counts my push-ups/); assert.ok(r.tool.view.picture.shapes.length);
  let v = r.tool.view; for (let i = 0; i < 3; i++) v = await page('do/app-touch', { s: v.id, what: 'tap', n: v.n, seen: 1000, lang: 'en' });
  assert.match(v.picture.words, /3/);
  const c = await page('ask-text', { text: 'goal 50' }); assert.deepEqual([c.tool?.do, c.tool?.app.id], ['run', r.tool.app.id], c.reply); assert.match(c.reply, /is changed/); assert.match(c.tool.view.picture.words, /3[^]*50|47/);
  assert.match((await page('ask-text', { text: 'undo that' })).reply, /as it was/);
  const again = await page('ask-text', { text: `open ${r.tool.app.name}` }); assert.match(again.tool.view.picture.words, /3/); assert.doesNotMatch(again.tool.view.picture.words, /50|47/); assert.equal(again.tool.said, undefined);
});
test('in both Chinese scripts, and as the answer to "what should it do?"', async () => {
  const zh = await page('ask-text', { text: '给我做一个数俯卧撑的应用' }); assert.equal(zh.tool?.do, 'run', zh.reply); assert.match(zh.reply, /做好了/);
  const bare = await page('ask-text', { text: 'make me an app' }); assert.equal(bare.tool?.kind, 'builder', bare.reply); await page('do/builder-asked', { id: bare.tool.id });
  const r = await page('ask-text', { text: 'counts my sit-ups' }); assert.equal(r.tool?.do, 'run', r.reply); assert.equal((await page('pc/own-apps')).jobs.length, 0, 'the question is answered');
});
test('on the computer the same: there at once, marked as made without AI; a change too; what is said is not in the log', async () => {
  const r = await page('pc/own-apps-build', { request: 'an app that picks who pays: Tom, Anna or Ben' }); assert.equal(r.made, true, JSON.stringify(r));
  const a = (await page('pc/own-apps')).apps.find((x) => x.id === r.id); assert.deepEqual([a.atOnce, a.cost], [true, '']);
  assert.equal((await page('pc/own-apps-change', { id: r.id, request: 'add Mia' })).made, true);
  assert.doesNotMatch(out, /push-ups|Anna|Mia|俯卧撑/);
});

test('"undo that" stays in an app made at once', async () => {
  const r = await page('ask-text', { text: 'make me an app that counts my squats' }); await page('ask-text', { text: 'goal 30' });
  const u = await page('ask-text', { text: 'undo that' }); assert.deepEqual([u.tool?.do, u.tool?.app.id], ['run', r.tool.app.id], u.reply); assert.match(u.reply, /as it was/);
  assert.equal(r.tool.said, 'counts my squats');
  await page('ask-text', { text: 'goal 30' }); assert.match((await page('ask-text', { text: 'goal 30' })).reply, /^It is already like that\./);
  const pc = await page('pc/own-apps-change', { id: r.tool.app.id, request: 'goal 30' });      // on the computer too: nothing is built, and that is said
  assert.deepEqual([pc.same, pc.made, pc.id], [true, undefined, r.tool.app.id], JSON.stringify(pc));
});

test('the same app wished for again: it opens with its count, and that is said, with how to get a second one', async () => {
  const wish = 'Make me an app that counts my lunges', first = await page('ask-text', { text: wish }); let v = first.tool.view;
  for (let i = 0; i < 2; i++) v = await page('do/app-touch', { s: v.id, what: 'tap', n: v.n, seen: 1000, lang: 'en' });
  const again = await page('ask-text', { text: wish }); assert.equal(again.tool.app.id, first.tool.app.id); assert.match(again.tool.view.picture.words, /2/);
  assert.match(again.reply, /^You have it already: "Lunges"\. For a second one, say: make me another app that/); assert.equal(again.tool.said, 'You have this app already.');
  const pc = await page('pc/own-apps-build', { request: 'an app that counts my lunges' }); assert.deepEqual([pc.id, pc.had, pc.name], [first.tool.app.id, true, 'Lunges']);
  const more = await page('ask-text', { text: 'make me another app that counts my lunges' }); assert.notEqual(more.tool.app.id, first.tool.app.id); assert.match(more.reply, /^"Lunges 2" is ready/);
  const zh = '给我做一个记深蹲的应用', a = await page('ask-text', { text: zh }), b = await page('ask-text', { text: zh }); assert.equal(b.tool.app.id, a.tool.app.id); assert.match(b.reply, /已经有“深蹲”了/);
  // the sentence that is shown works as it stands, also for a third one, in traditional Chinese, and spoken without the comma
  const start = /请说：(.*)……$/.exec(b.reply)[1], ids = new Set([a.tool.app.id]);
  for (const said of [`${start}记深蹲`, `${start}记深蹲`, '做另一個應用，記深蹲', '做另一个应用记深蹲']) { const m = await page('ask-text', { text: said }); assert.ok(m.tool?.app?.id && !ids.has(m.tool.app.id), `${said}: ${m.reply}`); ids.add(m.tool.app.id); }
  const c = await page('ask-text', { text: '做一个叫早晨的应用，记深蹲' }); assert.notEqual(c.tool.app.id, a.tool.app.id, c.reply); assert.match(c.reply, /早晨/);
});

test('while another app is being made and on the display, nothing said changes or deletes the app under it', async () => {
  const under = { current: () => ({ id: 'push', open: true }), names: () => [{ id: 'push', name: 'Push-Ups' }], recipeChange: () => ({}), jobs: () => [{ id: 'j', state: 'building', name: '', request: 'tea' }], job: () => null, answering: () => '', news: () => ({ state: 'building' }) };
  const ctx = { maker: under, features: [], about: { kind: 'builder', id: 'j' } };
  // a setting waits for the app that is being made (while-building.test.mjs); the one under it is left alone
  assert.deepEqual(await builder.finds('goal 50', ctx), { do: 'then', id: 'j', change: 'goal 50' });
  assert.equal((await builder.finds('delete this app', ctx))?.do, 'which');
});
