// Apps and the memory: an app gets the lines about its own subject, after a yes, and may not keep them. All made up.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore, checkAbout } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { tryApp } from '../glassapps/trial.mjs';
import { readReply, instructions } from '../builder/prompt.mjs';
import { add, all, setSettings } from '../memory/store.mjs';
import { setUse, setCloudMemory } from '../assistant/allowed.mjs';

const folders = [], runners = [];
const folder = () => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'memory-apps-')); folders.push(f); return f; };
after(() => { for (const r of runners) r.end(); for (const f of folders) fs.rmSync(f, { recursive: true, force: true }); });
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const until = async (is, ms = 8000) => { const end = Date.now() + ms; for (;;) { const v = await is(); if (v) return v; if (Date.now() > end) throw new Error(`waited in vain: ${is}`); await sleep(20); } };

const HERE = { llmUrl: 'http://127.0.0.1:1234/v1', provider: { name: 'LM Studio' } };
const CLOUD = { llmUrl: 'https://api.example.com/v1', provider: { name: 'Example', cloud: true }, builder: {} };
const USES = [{ connector: 'memory', tools: ['lines'], about: ['kitchen', 'renovation'], why: 'to show your plans' }];
const ABOUT = { kind: 'glasses', name: 'Plans', about: 'Made-up', uses: USES };

// each tap does the next thing, and what came of it is shown
const CODE = `app({
  start(g) { this.n = 0; g.show({ body: 'ready' }); },
  async tap(g) {
    const step = ['all', 'one', 'other', 'has', 'save', 'home', 'remind', 'ask', 'listen', 'own'][this.n++];
    const tried = async (f) => { try { return await f(); } catch (e) { return e.code; } };
    let out;
    if (step === 'all') out = await tried(async () => { this.lines = (await g.use('memory', 'lines', {})).lines; return this.lines; });
    if (step === 'one') out = await tried(async () => (await g.use('memory', 'lines', { about: 'renovation' })).lines);
    if (step === 'other') out = await tried(() => g.use('memory', 'lines', { about: 'garden' }));
    if (step === 'has') out = await tried(() => g.has('memory'));
    if (step === 'save') out = await tried(() => { g.save('k', { list: [this.lines[0].said] }); return 'kept'; });
    if (step === 'home') out = await tried(() => { g.home(this.lines[0].said); return 'left'; });
    if (step === 'remind') out = await tried(() => { g.remind(g.now() + 600000, this.lines[0].said); return 'set'; });
    if (step === 'ask') out = await tried(() => g.ask('Say hello.'));
    if (step === 'listen') out = await tried(() => g.listen('say it'));
    if (step === 'own') out = await tried(() => { g.save('mine', 'a title'); return 'kept'; });
    g.log(step + ' ' + JSON.stringify(out));
    g.show({ body: step + ' done' });
  },
});`;
// g.log goes nowhere outside a trial: what came of a step is kept instead, unless it holds remembered words
const SHOWS = CODE.replace("g.log(step + ' ' + JSON.stringify(out));", "g.save('out_' + step, step === 'all' || step === 'one' ? out.map ? out.map((l) => Object.keys(l).join() + ':' + l.said.split('').reverse().join('')) : out : out);");

/** An app open on made-up glasses, with a made-up memory. */
async function open({ cfg = { ...HERE }, on = true, about = ABOUT, code = SHOWS, lang = 'en' } = {}) {
  const home = folder(), apps = path.join(home, 'apps'), store = makeGlassStore(apps);
  if (on) setSettings(home, { on: true });
  const at = Date.now() - 3600000;
  const say = (said, i, answer = '') => add(home, { at: at + i * 1000, said, answer });
  say('the kitchen wall is to be green', 1, 'A made-up answer.');
  say('I walked the dog', 2);
  say('what colour is it', 3, 'Your kitchen is white.');                  // only the answer names the subject
  say('the renovation starts in May', 4);
  const id = store.save('', about, code);
  const runner = makeRunner({ store });
  runners.push(runner);
  const ctx = { folder: home, cfg, script: async (t) => t, write: async () => 'hello', hears: async () => 'the kitchen needs a new tap' };
  const opened = await runner.open(id, { lang, ctx });
  const session = opened.view.id;
  const view = () => runner.look(session, -1, ctx);
  const shows = async (text) => until(async () => { const v = await view(); return v.lines.join('\n').includes(text) && v; });
  const tap = async () => { const v = await view(); await runner.touch(session, { what: 'tap', n: v.n, seen: 5000 }, ctx); };
  const yes = async () => { await shows('Tap: allow'); await sleep(850); await tap(); };
  const out = (step) => until(() => { runner.flush(); return Object.hasOwn(store.kept(id), `out_${step}`) ? { v: store.kept(id)[`out_${step}`] } : null; }).then((x) => x.v);
  const step = async (name) => { await tap(); return out(name); };
  return { home, store, id, runner, ctx, session, view, shows, tap, yes, out, step };
}
const backwards = (s) => s.split('').reverse().join('');
const got = (list) => list.map((x) => backwards(x.slice(x.indexOf(':') + 1)));
const LINES = ['the renovation starts in May', 'the kitchen wall is to be green'];

test('about is needed, one to six short subjects, and stays in about.json', () => {
  const tidy = (about) => checkAbout({ ...ABOUT, uses: [{ connector: 'memory', tools: ['lines'], about }] }).uses[0].about;
  assert.deepEqual(tidy(['kitchen', '厨房']), ['kitchen', '厨房']);
  for (const bad of [undefined, [], 'kitchen', ['tv'], ['the'], ['my'], ['the kitchen'], ['厨'], ['我的'], ['a1b'], ['x'.repeat(31)], ['one', 'two', 'ten', 'cat', 'dog', 'cow', 'hen'].map((w) => `${w}house`), [7]]) {
    assert.throws(() => tidy(bad), /about/, JSON.stringify(bad));
  }
  assert.throws(() => checkAbout({ ...ABOUT, uses: [{ connector: 'memory', tools: ['lines', 'all'], about: ['kitchen'] }] }), /one tool/);
});

test('it asks once, then gives only the lines about its subjects, without the answers', async () => {
  const a = await open();
  await a.tap();
  const asked = await a.shows('Tap: allow');
  assert.match(asked.lines.join(' ').replace(/\s+/g, ' '), /Plans wants to know what you said about kitchen, renovation/);
  await sleep(850); await a.tap();
  const all_ = await a.out('all');
  assert.deepEqual(got(all_), LINES);                                                  // newest first; not the dog, not the one whose answer names it
  assert.ok(all_.every((x) => x.startsWith('said,at,day:')), all_[0]);
  assert.deepEqual(got(await a.step('one')), LINES.slice(0, 1));
  assert.equal(await a.step('other'), 'not-allowed');
  assert.equal(await a.step('has'), true);
  assert.equal(await a.step('save'), 'not-allowed');
  assert.equal(await a.step('home'), 'not-allowed');
  assert.equal(await a.step('remind'), 'not-allowed');
  a.runner.flush();
  assert.doesNotMatch(JSON.stringify(a.store.kept(a.id)), /kitchen wall|starts in May/);
  assert.equal(await a.runner.home(a.ctx), null);
  assert.deepEqual(a.runner.reminders(), []);
  assert.equal(await a.step('ask'), 'hello');                                          // the model is on this computer
  await a.tap();                                                                       // listen: the tap allows it
  await a.shows('Listening');
  const hear = (await a.view()).hear;
  await a.runner.sound(a.session, { hear, sound: Buffer.alloc(10) }, a.ctx);
  await a.out('listen');
  const last = all(a.home).at(-1);
  assert.deepEqual([last.said, last.via, last.app], ['the kitchen needs a new tap', 'app', 'Plans']);
  assert.equal(await a.step('own'), 'kept');
  assert.equal(a.store.allowed(a.id).looked, false);                                  // no connected thing was looked at
});

test('at most ten lines', async () => {
  const a = await open();
  for (let i = 0; i < 15; i++) add(a.home, { said: `kitchen idea number ${i}` });
  await a.tap(); await a.yes();
  const lines = got(await a.out('all'));
  assert.equal(lines.length, 10);
  assert.equal(lines[0], 'kitchen idea number 14');
});

test('a no is a no, and changed subjects are asked about again', async () => {
  const a = await open();
  await a.tap(); await a.shows('Tap: allow');
  const v = await a.view();
  await a.runner.touch(a.session, { what: 'no', n: v.n, seen: 5000 }, a.ctx);
  assert.equal(await a.out('all'), 'said-no');

  const b = await open();
  await b.tap(); await b.yes(); await b.out('all');
  b.store.save(b.id, { ...ABOUT, uses: [{ ...USES[0], about: ['kitchen', 'renovation', 'garden'] }] }, SHOWS);
  b.runner.drop(b.id, { keep: true });
  b.store.keepNothing(b.id);
  const again = await b.runner.open(b.id, { lang: 'en', ctx: b.ctx });
  const look = () => b.runner.look(again.view.id, -1, b.ctx);
  await b.runner.touch(again.view.id, { what: 'tap', n: (await look()).n, seen: 5000 }, b.ctx);
  await until(async () => (await look()).lines.join(' ').includes('Tap: allow'));
});

test('nothing while remembering is off; refused while Work IQ is on or memory is switched off', async () => {
  const off = await open({ on: false });
  assert.deepEqual(await off.step('all'), []);                                          // and nothing is asked

  const work = await open({ cfg: { ...HERE, workIq: true } });
  assert.equal(await work.step('all'), 'not-allowed');
  await work.step('one'); await work.step('other');
  assert.equal(await work.step('has'), false);

  const shut = await open();
  setUse(shut.home, 'own:memory', false);
  assert.equal(await shut.step('all'), 'not-allowed');
});

test('a cloud model is asked only with the tick for memory, also by an app that read it before', async () => {
  const code = `app({ start(g) { g.show('ready'); }, async tap(g) { try { g.save('out_ask', await g.ask('Say hello.')); } catch (e) { g.save('out_ask', e.code); } } });`;
  const free = { ...ABOUT, stays: false };
  for (const [ticked, expected] of [[false, 'not-allowed'], [true, 'hello']]) {
    const a = await open({ cfg: { ...CLOUD }, about: free, code });
    if (ticked) setCloudMemory(a.home, 'Example');
    assert.equal(await a.step('ask'), expected);
  }
  // the app no longer names the memory, but it has read it
  const before = await open({ cfg: { ...CLOUD }, about: { ...free, uses: [] }, code });
  before.store.allow(before.id, { looked: false, memory: true, yes: [] });
  assert.equal(await before.step('ask'), 'not-allowed');
  const never = await open({ cfg: { ...CLOUD }, about: { ...free, uses: [] }, code });
  assert.equal(await never.step('ask'), 'hello');
});

test('an error in such an app is kept without its words, for whoever repairs it may be a cloud service', async () => {
  const a = await open({ code: `app({ start(g) { g.show('ready'); }, async tap(g) { const { lines } = await g.use('memory', 'lines', {}); throw new Error(lines[0].said); } });` });
  await a.tap(); await a.yes();
  const fault = await until(() => a.runner.fault(a.id));
  assert.doesNotMatch(fault.message, /renovation starts/);
});

test('the permission stays when connections are looked over', async () => {
  const a = await open();
  await a.tap(); await a.yes(); await a.out('all');
  const runner = makeRunner({ store: a.store, connectors: () => ({ list: () => [] }) });
  runners.push(runner);
  await runner.watchSources();
  assert.equal(a.store.allowed(a.id).yes.length, 1);
});

test('a trial run gets a made-up line, never a real one, and finds an app that keeps it', async () => {
  const code = `app({ async start(g) { const { lines } = await g.use('memory', 'lines', {}); g.show(lines[0].said); g.save('k', lines[0].said); } });`;
  const r = await tryApp({ code, about: ABOUT, steps: [], tools: {}, answers: { use: () => { throw new Error('not for the memory'); } } });
  assert.match(r.screens.map((s) => s.lines.join(' ')).join(' '), /A made-up remark about kitchen/);
  assert.equal(r.ok, false);
  assert.match(r.error, /not kept/);
  assert.deepEqual(r.kept, {});
});

test('the builder is told, and reads the subjects', () => {
  assert.match(instructions(), /USES: memory \| lines/);
  const { about } = readReply("NAME: Plans\nUSES: memory | lines | to show your plans | kitchen, renovation\n```js\napp({ start(g) { g.show('x'); } });\n```");
  assert.deepEqual(checkAbout(about).uses, [{ connector: 'memory', tools: ['lines'], why: 'to show your plans', whyZh: undefined, about: ['kitchen', 'renovation'] }]);
});
