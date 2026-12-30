// Own apps on the glasses: the locked box and its limits, what an app may do outside of it, the screens,
// the files, what a sentence asks for, and the tool on the phone.
import './fixtures/engine.mjs';
import test, { after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import { openBox, LIMITS } from '../glassapps/box.mjs';
import { layout, seen, linesOf } from '../glassapps/screen.mjs';
import { makeGlassStore, checkAbout } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { tryApp } from '../glassapps/trial.mjs';
import { appWish, named } from '../features/glassapps.mjs';
import { appRequest } from '../apps.mjs';
import { makeTools } from '../glasses/index.js';
import { makeTiles } from '../glasses/tiles.js';
import { linesThatFit } from '../glasses/paint.js';
import { LINES, LINE_WIDTH, widthOf, nextLine, pixelsOf } from '../glasses/text.js';
import { questionShapes } from '../glassapps/question.mjs';
import { fullDisk } from './helpers.mjs';
import { standInConnectors } from './glassapps/connectors.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const folders = [], runners = [], phones = [];
const folder = () => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'glassapps-')); folders.push(f); return f; };
// No app of one check works on beside the next: a page asks for nothing more, and what it had asked for is through first.
afterEach(async () => { for (const p of phones.splice(0)) { p.online = false; await p.quiet(); } for (const r of runners.splice(0)) r.end(); });
after(() => { for (const f of folders) fs.rmSync(f, { recursive: true, force: true }); });
const { setTimeout: ring, clearTimeout: unring } = globalThis;                                    // the real ones, also while a check holds the time (inHand)
const sleep = (ms) => new Promise((r) => { ring(r, ms); });
/** Asks again and again: a busy computer only makes it longer. The end is for a check that fails. */
const until = async (is, ms = 30000) => { const end = Date.now() + ms; for (;;) { const v = await is(); if (v) return v; if (Date.now() > end) throw new Error(`waited in vain: ${is}`); await sleep(5); } };
/** All that is ready to go on here has gone on. */
const breath = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => { setImmediate(r); }); };
/** Is it done within so many ms? The best of five counts, so that this measures the work and not how busy the computer is. */
const within = (ms, fn) => { for (let i = 0; i < 5; i++) { const t = performance.now(); fn(); if (performance.now() - t < ms) return true; } return false; };

// What every box was told and has not answered yet. "done" is the last thing a box says of a turn: after it, all that came of the turn is here.
const working = new Map(), post = Worker.prototype.postMessage;
Worker.prototype.postMessage = function (m, ...more) {
  if (m?.turn) {
    if (!working.has(this)) { const turns = new Set(); working.set(this, turns); this.on('message', (x) => { if (x.t === 'done') turns.delete(x.turn); }); this.on('exit', () => working.delete(this)); }
    working.get(this)?.add(m.turn);
  }
  return post.call(this, m, ...more);
};
/** Until the boxes have done all they were told. hung: so many of them never will. */
const still = (hung = 0) => until(() => [...working.values()].filter((turns) => turns.size).length <= hung);

/** The time of a runner in the check's hand: what it waits for comes when the check lets the time go by, and none goes by while a box
 *  still works. So nothing depends on how fast the computer is. The boxes, threads of their own, keep the real time, and so do the breaths of up to 20 ms. */
function inHand(t) {
  let at = Date.now(); const waits = new Set();
  globalThis.setTimeout = (f, ms = 0, ...more) => { if (!(ms > 20)) return ring(f, ms, ...more); const it = { at: at + ms, go: () => f(...more), unref: () => it }; waits.add(it); return it; };
  globalThis.clearTimeout = (it) => { if (!waits.delete(it)) unring(it); };
  const free = () => { globalThis.setTimeout = ring; globalThis.clearTimeout = unring; };
  t.after(free);
  return {
    now: () => at, free,
    /** A jump of the clock at which nothing rings. */
    jump: (ms) => { at += ms; },
    async pass(ms, { hung = 0 } = {}) {
      const end = at + ms;
      for (;;) {
        await breath(); await still(hung); await breath();
        const next = [...waits].sort((a, b) => a.at - b.at)[0];
        if (!next || next.at > end) break;
        waits.delete(next); at = Math.max(at, next.at); next.go();
      }
      at = end;
    },
  };
}
const example = (name) => ({ code: fs.readFileSync(path.join(here, 'glassapps', name, 'app.js'), 'utf8'), about: JSON.parse(fs.readFileSync(path.join(here, 'glassapps', name, 'about.json'), 'utf8')) });

// ---- the box -----------------------------------------------------------------------------------
/** For the checks that are not about time: a busy computer may take longer. */
const PATIENT = { turnMs: 5000, loadMs: 10000, answerMs: 20000, startMs: 60000 };
/** Runs an app in a box and writes down what comes out of it. till: what has to have come before it is ended. */
async function box(code, { events = ['start'], limits, till = null, ...more } = {}) {
  const heard = { show: [], failed: [], call: [], save: [], log: [], remind: [], late: 0, ended: '', closed: false };
  const b = openBox({ code, limits: { ...PATIENT, ...limits }, ...more, on: {
    show: (s) => heard.show.push(s), failed: (e) => heard.failed.push(e), call: (c) => heard.call.push(c), save: (m) => heard.save.push(m), log: (l) => heard.log.push(l), remind: (r) => heard.remind.push(r),
    late: () => { heard.late++; }, ended: (why) => { heard.ended = why; }, close: () => { heard.closed = true; },
  } });
  const ready = await b.ready;
  for (const e of events) await b.event(e);
  if (till) await until(() => till(heard));
  await b.pause(false);                                                                          // answered after all that the box had to say before
  b.end();
  return { ...heard, ready, body: heard.show.at(-1)?.body?.join('\n') };
}

test('nothing of the computer is inside the box', async () => {
  const names = ['process', 'require', 'module', 'fetch', 'XMLHttpRequest', 'WebSocket', 'WebAssembly', 'Atomics', 'SharedArrayBuffer', 'window', 'document', 'navigator', 'localStorage', 'std', 'os', 'print', 'scriptArgs', 'Worker', 'Buffer', 'host', 'global'];
  const r = await box(`app({ async start(g) {
    const there = ${JSON.stringify(names)}.filter((n) => { try { return typeof (0, eval)(n) !== 'undefined'; } catch { return false; } });
    // whatever a function of ours is made of, it is the engine's own Function, and that sees the same nothing
    const F = g.show.constructor, outer = F('return typeof process + typeof require + typeof this.process')();
    const imported = await import('node:fs').then(() => 'in', () => 'out');
    g.show({ body: [there.join(' ') || 'nothing', outer, imported] });
  } });`);
  assert.equal(r.body, 'nothing\nundefinedundefinedundefined\nout');
});

test('code that does not end is stopped, and cannot catch that', async () => {
  // a tenth of a second here; that a box has these limits without being given them is seen in the trial run of a loop, below
  const soon = { limits: { turnMs: 100, loadMs: 100 } };
  const [loop, jobs, load, regex] = await Promise.all([
    box('app({ start(g) { for (;;) { try { for (;;); } catch { } finally { } } } });', soon),
    box('app({ start(g) { const again = () => { Promise.resolve().then(again); }; again(); } });', soon),
    box('for (;;);', soon),
    box(`app({ start(g) { /^(a+)+$/.test('a'.repeat(40) + 'b'); } });`, soon),
  ]);
  for (const [name, r] of Object.entries({ loop, jobs, regex })) { assert.ok(r.late >= 1, `${name}: ${JSON.stringify(r)}`); assert.equal(r.ended, '', name); }
  assert.equal(load.ready.ok, false);
  // Jobs that each wait for the next are all kept, so these fill the box's memory. Whether that or the time ends them
  // depends on how fast the computer is: either way the turn is over, by a limit of the box.
  const kept = await box('app({ start(g) { const again = () => Promise.resolve().then(again); again(); } });', { limits: { turnMs: 500 } });
  assert.equal(kept.ready.ok, true); assert.ok(kept.ended === 'memory' || (kept.late >= 1 && kept.ended === ''), JSON.stringify(kept));
});

test('a function of the engine itself that does not come back is ended from outside', async () => {
  // left alone, it takes half a minute
  const r = await box(`app({ start(g) { new Array(1e9).join('x'); } });`, { limits: { answerMs: 200 } });
  assert.equal(r.ended, 'slow');
});

test('memory has an end, and so have depth and size', async () => {
  const [much, deep, one, nested] = await Promise.all([
    box(`app({ start(g) { const a = []; try { for (;;) a.push('x'.repeat(100000) + a.length); } catch (e) { a.length = 0; g.show('stopped'); } } });`, { limits: { turnMs: 200 } }),
    box(`app({ start(g) { const f = () => f() + 1; try { f(); } catch (e) { g.show('stopped'); } } });`),
    box(`app({ start(g) { try { new ArrayBuffer(2e9); } catch { g.show('stopped'); } } });`),
    box(`app({ start(g) { try { JSON.parse('['.repeat(1e6)); } catch { g.show('stopped'); } } });`),
  ]);
  for (const r of [deep, one, nested]) assert.equal(r.body, 'stopped');
  // Stopped by the app's own catch, by the time of its turn, or the whole box from outside: it was slow to answer, or its thread
  // ran out of memory. A box that is ended has its thread terminated (box.mjs).
  assert.ok(much.body === 'stopped' || much.late || much.failed.length || ['slow', 'memory'].includes(much.ended), `the box went on: ${JSON.stringify(much)}`);
});

test('an app cannot flood the rest of CanUEven: screens, saves, calls and timers', async () => {
  const shows = await box(`app({ start(g) { for (let i = 0; i < 2000; i++) { g.show('n' + i); g.save('n', i); } } });`);
  assert.deepEqual([shows.show.length, shows.body, shows.save.length], [1, 'n1999', 1]);
  const calls = await box(`app({ async start(g) { let no = 0; await Promise.all(Array.from({ length: 500 }, () => g.ask('x').catch(() => { no++; if (no === 497) g.show(String(no)); }))); } });`);
  assert.deepEqual([calls.call.length, calls.body], [3, '497']);
  const often = await box(`app({ async start(g) { let said = ''; for (let i = 0; i < 3; i++) await g.ask('x').catch((e) => { said = e.code; }); g.show(said); } });`, { limits: { often: { ...LIMITS.often, ask: 0 } } });
  assert.deepEqual([often.call.length, often.body], [0, 'limit']);
  const timers = await box(`app({ start(g) { let n = 0; try { for (;;) { setInterval(() => {}, 0); n++; } } catch (e) { g.show(n + ' ' + e.code); } } });`);
  assert.equal(timers.body, '20 limit');
  // by the box's own clock: a timer rings no sooner than a tenth of a second after the last time it was due, however late it is
  const fast = await box(`app({ start(g) { const from = Date.now(); let n = 0; setInterval(() => { g.show([String(++n), String(Date.now() - from)]); }, 0); } });`, { till: (heard) => heard.show.length >= 4 });
  for (const { body: [n, ms] } of fast.show) assert.ok(Number(ms) >= n * 100, `${n} screens in ${ms} ms`);
});

test('storage is small, and comes back as it was', async () => {
  const r = await box(`app({ start(g) {
    const out = [];
    try { g.save('big', 'x'.repeat(70000)); } catch (e) { out.push(e.code); }
    try { for (let i = 0; i < 101; i++) g.save('k' + i, i); } catch (e) { out.push(e.message); }
    g.save('__proto__', { a: 1 }); out.push(JSON.stringify(g.load('__proto__')));
  } });`);
  assert.equal(r.failed[0].message, 'An app can keep 100 things at most.');
  const two = await box(`app({ start(g) { g.save('when', g.now()); g.show([typeof g.load('when'), g.load('list')[1].a, g.load('no'), g.load('no', 7)]); } });`, { kept: { list: [0, { a: 'yes' }] } });
  assert.equal(two.body, 'object\nyes\n\n7');
  const proto = await box(`app({ start(g) { g.save('__proto__', { a: 1 }); g.show(JSON.stringify(g.load('__proto__')) + ({}).a); } });`);
  assert.equal(proto.body, '{"a":1}undefined');
  assert.ok(proto.save[0].has('__proto__'));
});

test('what a hurried model writes works: times, formats, timers, a function instead of an object', async () => {
  const r = await box(`app((g) => ({ start() {
    const t = g.now(), later = t + 60000;
    setTimeout(() => g.show([typeof later, t.getFullYear() > 2000, new Date(0).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }),
      new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(0)), (1234.5).toLocaleString('en-US'), Date.now() - t < 5000, null, undefined, 3].map(String)), 100);
  } }));`, { till: (heard) => heard.show.length });
  assert.equal(r.body, 'number\ntrue\n00:00\nThursday\n1,234.5\ntrue\nnull\nundefined\n3');
});

test('a mistake is told with its line', async () => {
  const [slip, thrown, async] = await Promise.all([
    box('app({\n  start(g) {\n    g.show("a" "b");\n  },\n});'), box('app({\n  start(g) {\n    nothing.here;\n  },\n});'), box('app({\n  async start(g) {\n    await null;\n    nothing.here;\n  },\n});')]);
  assert.deepEqual([slip.failed[0].what, slip.failed[0].line], ['code', 3]); assert.match(slip.failed[0].message, /SyntaxError/);
  assert.deepEqual([thrown.failed[0].what, thrown.failed[0].line], ['start', 3]); assert.match(thrown.failed[0].message, /nothing/);
  assert.equal(async.failed[0].line, 4);
});

// ---- screens --------------------------------------------------------------------------------------
test('whatever an app sends fits the display', () => {
  const nasty = ['x'.repeat(5000), '字'.repeat(3000), 'word '.repeat(900), '\n\n\na\n\n\nb\n\n', '\u202e\u200b\u0000evil\u{e0041}', 'e\u0301\u0301\u0301\u0301\u0301\u0301\u0301\u0301'.repeat(300), '😀'.repeat(500), '\ud800x', '𠀀'.repeat(900), ''];
  for (const body of nasty) for (const mark of ['', '(not from Work IQ)']) {
    const first = layout({ top: body, body, bottom: body }, { name: 'App', mark });
    for (let page = 0; page < Math.min(first.pages, 60); page++) {
      const { lines } = layout({ top: body, body, bottom: body }, { name: 'App', page, mark });
      assert.ok(lines.length <= LINES, `${lines.length} lines`);
      for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH + 3 && !/[\n\u0000-\u001f\u200b\u202e]/.test(l), JSON.stringify(l));
      assert.ok(Buffer.byteLength(lines.join('\n')) <= 999, `${Buffer.byteLength(lines.join('\n'))} bytes`);
    }
  }
  assert.equal(seen('a\u202eb\u200bc😀'), 'abc');
});

test('the parts of the line with the touches stay apart', () => {
  assert.equal(layout({ body: 'x', bottom: 'Tap: done     Swipe: choose' }).lines.at(-1), 'Tap: done   Swipe: choose');
});

test('more than fits becomes pages, and nothing is lost', () => {
  const words = Array.from({ length: 200 }, (_, i) => `w${i}`), all = [];
  const { pages } = layout({ body: words.join(' ') });
  for (let page = 0; page < pages; page++) { const { lines } = layout({ body: words.join(' ') }, { page }); all.push(...lines.slice(1, -1)); assert.match(lines.at(-1), new RegExp(`^${page + 1}/${pages} `)); }
  assert.deepEqual(all.join(' ').split(/\s+/).filter(Boolean), words);
  assert.deepEqual(layout({ top: 'Hi', body: ['a', '', '  b'], bottom: 'Tap: x' }).lines, ['Hi', '', 'a', '', '  b', '', 'Tap: x']);
  assert.deepEqual(linesOf(['', 'a', '']), ['a']);
});

// ---- files -------------------------------------------------------------------------------------------
test('apps are kept, changed, undone and deleted, and never reach outside their folder', () => {
  const dir = folder(), included = folder(), store = makeGlassStore(dir, { included });
  const id = store.save('', { name: 'Next Up', about: 'Meetings', uses: [{ connector: 'example', tools: ['events'], why: 'to look' }], asked: 'make me ...' }, 'one');
  store.keep(id, { a: 1 });
  store.save(id, { name: 'Next Up 2', uses: [] }, 'two');
  assert.deepEqual([store.get(id).name, store.code(id), store.get(id).canUndo, store.get(id).asked, store.list().length], ['Next Up 2', 'two', true, 'make me ...', 1]);
  store.undo(id);
  assert.deepEqual([store.get(id).name, store.code(id), store.get(id).canUndo, store.kept(id)], ['Next Up', 'one', false, { a: 1 }]);
  for (let i = 0; i < 14; i++) store.save(id, { name: `v${i}` }, String(i));
  assert.equal(fs.readdirSync(path.join(dir, id, 'before')).length, 10);
  for (const bad of ['../../etc', '..', '.', '', 'a/b', 'A', '__proto__']) for (const what of ['get', 'code', 'remove', 'allowed']) assert.throws(() => store[what](bad), /not here any more/, `${what} ${bad}`);
  store.remove(id);
  assert.equal(fs.existsSync(path.join(dir, id)), false);
  fs.mkdirSync(path.join(included, 'tea')); fs.writeFileSync(path.join(included, 'tea', 'about.json'), '{"kind":"glasses","name":"Tea"}'); fs.writeFileSync(path.join(included, 'tea', 'app.js'), 'x');
  assert.equal(store.get('tea').included, true);
  assert.throws(() => store.save('tea', { name: 'x' }, 'y'), /cannot be changed/);
  store.remove('tea'); assert.equal(store.list().length, 0); assert.ok(fs.existsSync(path.join(included, 'tea', 'app.js')));
  store.bringBack(); assert.equal(store.list().length, 1);
  assert.throws(() => checkAbout({ name: '' }), /needs a name/); assert.throws(() => checkAbout({ name: 'x', uses: [{ connector: 'a' }] }), /name the tools/);
});

// ---- an app that is open ----------------------------------------------------------------------------------
/** A runner with one app, and a page that looks at it as the phone does. */
async function opened(code, { uses = [], connectors = null, cfg = {}, write = async () => 'an answer', dir = folder(), limits, id: again = '', clock = null, now = clock?.now, ...marks } = {}) {
  const store = makeGlassStore(dir, { included: folder() }), runner = makeRunner({ store, connectors: () => connectors, now, limits: { ...PATIENT, saidMs: 20000, ...limits } });
  runners.push(runner);
  const ctx = { cfg, write, script: async (t) => t, hears: async (pcm) => pcm.toString(), encrypted: true, mark: '' };
  const id = again || store.save('', { name: 'My App', uses, stays: 'stays' in marks ? marks.stays : false }, code), from = performance.now(), first = await runner.open(id, { lang: 'en', ctx }), { view } = first, took = performance.now() - from;
  const page = { view, since: Date.now(), async see(v) { if (v.n !== page.view.n) page.since = Date.now(); page.view = v; return v; }, text: () => (page.view.lines ?? []).join('\n') };
  page.look = async () => page.see(await runner.look(page.view.id, -1, ctx));
  /** The touch alone: for an app that does not come back from it. */
  page.press = async (what, seenFor = 5000, n = page.view.n) => page.see(await runner.touch(page.view.id, { what, n, seen: seenFor }, ctx));
  // The runner answers after 600 ms also when the app is not through with it: on a busy computer the page looks once more.
  page.touch = async (what, ...more) => { await still(); await page.press(what, ...more); if ([...working.values()].some((turns) => turns.size)) { await still(); await page.look(); } return page.view; };
  page.shows = (re) => until(async () => { await page.look(); return re.test(page.text()); });
  if (/\nOpening\.\.\./.test(page.text())) {                         // right only when a box takes more than two and a half seconds: a very busy computer
    assert.ok(took > 2400, `"Opening..." after ${took} ms`); await page.shows(/^(?![^]*\nOpening\.\.\.)/);
  }
  return { store, runner, ctx, id, page, dir, first: { ...first, view: page.view } };              // first: what the phone gets when it opens the app
}

test('two touches close together both reach the app', async () => {
  const { page } = await opened(`app({ start(g) { this.n = 0; g.show('n 0'); }, tap(g) { g.show('n ' + ++this.n); } });`);
  await Promise.all([page.press('tap'), page.press('tap')]); await page.shows(/n 2/);
});
test('an app opens, answers touches, turns pages, and keeps what it saved', async () => {
  const code = `app({ start(g) { this.n = g.load('n', 0); this.draw(g); }, draw(g) { g.show({ body: 'n is ' + this.n }); }, tap(g) { this.n++; g.save('n', this.n); this.draw(g); }, down(g) { g.show(Array.from({ length: 20 }, (_, i) => 'line ' + i)); }, up(g) { g.show('top'); } });`;
  const { page, runner, store, id, dir } = await opened(code);
  assert.equal(page.text(), 'My App\n\nn is 0\n\nDouble tap: close');
  await page.touch('tap'); await page.touch('tap'); assert.match(page.text(), /n is 2/);
  await page.touch('down'); assert.match(page.text(), /line 0\n[^]*1\/3 {3}Swipe: more/);
  await page.touch('down'); assert.match(page.text(), /line 7\n[^]*2\/3/);
  await page.touch('up'); assert.match(page.text(), /1\/3/);
  await page.touch('up'); assert.match(page.text(), /top/);
  runner.close(page.view.id);
  assert.deepEqual(store.kept(id), { n: 2 });
  assert.match((await opened(code, { dir, id })).page.text(), /n is 2/);
  assert.equal((await runner.look(page.view.id, 0, {})).gone, true);
});

test('what comes from the made-up calendar says Sample on every screen, whatever the app shows', async () => {
  const stand = standInConnectors(), connectors = { ...stand, list: () => stand.list().map((c) => ({ ...c, kind: 'example' })) };
  const { page } = await opened(`app({ async start(g) { await g.use('example', 'events'); g.show({ top: 'Today', body: 'one' }); }, tap(g) { g.show('two'); } });`, { connectors, uses: [{ connector: 'example', tools: ['events'], why: 'x' }] });
  await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/^Today .*Sample/); await page.touch('tap'); assert.match(page.text(), /^My App .*Sample\n\ntwo/);
});
test('reading: one yes for the connector, bound to that connection; a no holds until the app is opened again', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'example', tools: ['events'], why: 'to show your meetings' }];
  const code = `app({ async start(g) { g.show('wait'); await this.go(g); }, async go(g) { try { g.show((await g.use('example', 'events')).events[0].title); } catch (e) { g.show('no: ' + e.code); } }, tap(g) { return this.go(g); } });`;
  const { page, runner, dir, id, store } = await opened(code, { connectors, uses });
  await page.shows(/My App wants to look at/);
  assert.match(page.text(), /Example calendar and to-dos\nto show your meetings/); assert.equal(page.view.asks, true);
  await page.touch('tap', 200); assert.match(page.text(), /wants to look/);                    // too soon: meant for what was there before
  await page.touch('tap', 5000, page.view.n - 1); assert.match(page.text(), /wants to look/);   // meant for another screen
  assert.equal(connectors.calls.length, 0);
  await page.touch('no'); await page.shows(/no: said-no/);
  await page.touch('tap'); await page.shows(/no: said-no/); assert.equal(connectors.calls.length, 0);
  runner.close(page.view.id);
  const second = await opened(code, { connectors, uses, dir, id });
  await second.page.shows(/wants to look/); await second.page.touch('tap'); await second.page.shows(/Coffee with Priya/);
  assert.deepEqual(connectors.calls[0].by, { app: id, name: 'My App' });
  await second.page.touch('tap'); await until(() => connectors.calls.length === 2);              // not asked again
  connectors.connected[0].made = 2;                                                               // disconnected and connected again
  await second.page.touch('tap'); await second.page.shows(/wants to look/);
  assert.equal(store.allowed(id).yes[0].made, 1);
});

test('g.has says whether a connector is there, asks nobody and looks at nothing', async () => {
  const code = `app({ async start(g) { const out = []; for (const c of ['todos', 'other']) try { out.push(await g.has(c)); } catch (e) { out.push(e.code); } g.show(out.join(' ')); } });`, uses = [{ connector: 'todos', tools: ['add_todo'] }];
  const said = async (more) => { const { page, store, id } = await opened(code, { uses, ...more }); await page.shows(/true|false/); assert.equal(Boolean(store.allowed(id).looked), false); assert.deepEqual(store.allowed(id).yes, []); return page.text(); };
  const connectors = standInConnectors(); assert.match(await said({ connectors }), /true not-allowed/); assert.equal(connectors.calls.length, 0);
  assert.match(await said({}), /false not-allowed/); connectors.connected = []; assert.match(await said({ connectors }), /false not-allowed/);
  const off = standInConnectors(), tools = await off.tools(); off.tools = async () => tools.map((t) => ({ ...t, on: t.name !== 'add_todo' })); assert.match(await said({ connectors: off }), /false/, 'switched off under Connectors');
});
test('only what about.json names, and nothing without a connection', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'example', tools: ['events'] }];
  const code = (...calls) => `app({ async start(g) { const out = []; for (const [c, t] of ${JSON.stringify(calls)}) out.push(await g.use(c, t).then(() => 'done', (e) => e.code)); g.show(out.join(' ')); } });`;
  await (await opened(code(['example', 'todos'], ['example', 'finish_todo'], ['other', 'events'], ['__proto__', 'events']), { connectors, uses })).page.shows(/not-allowed not-allowed not-allowed not-allowed/);
  await (await opened(code(['example', 'events']), { uses })).page.shows(/not-connected/);
  assert.equal(connectors.calls.length, 0);
  // an app made with the example works with the owner's own, when that has the tools
  connectors.connected = [{ id: 'mine', name: 'My calendar', kind: 'ics', made: 5 }];
  await (await opened(code(['example', 'events']), { connectors, uses })).page.shows(/My calendar/);
});

test('"calendar" is what the owner has: their own before the sample, and of two the wearer picks, once', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'calendar', tools: ['events'] }];
  const code = `app({ async start(g) { g.show('wait'); try { await g.use('calendar', 'events'); g.show('read'); } catch (e) { g.show('no: ' + e.code); } } });`;
  connectors.connected.push({ id: 'home', name: 'Home', kind: 'calendar', made: 1 }, { id: 'club', name: 'Chess club', kind: 'calendar', made: 1 });
  const { page, runner, dir, id, store } = await opened(code, { connectors, uses });
  await page.shows(/Which one may My App look at\?\n[^]*> Home\n {2}Chess club/); assert.doesNotMatch(page.text(), /Example/);
  await page.touch('tap', 200); assert.match(page.text(), /Which one/);                          // too soon
  await page.touch('down'); assert.match(page.text(), /> Chess club/);
  await page.touch('tap'); await page.shows(/wants to look at your calendar\n+[^]*Calendar: Chess club\./); await page.touch('tap'); await page.shows(/read/);
  assert.equal(connectors.calls[0].id, 'club'); assert.doesNotMatch(page.text(), /Sample/);
  runner.close(page.view.id);
  await (await opened(code, { connectors, uses, dir, id })).page.shows(/read/);                   // neither asked again
  assert.equal(connectors.calls[1].id, 'club'); assert.equal(store.allowed(id).yes.length, 1);
  const other = await opened(code, { connectors, uses }); await other.page.shows(/Which one/); await other.page.touch('no'); await other.page.shows(/no: said-no/);
});

test('what is made up says "Sample" on every screen, also from what was kept', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'calendar', tools: ['events'] }];
  const code = `app({ async start(g) { const k = g.load('k'); if (k) { g.show({ top: 'A very long line at the top that fills all of the width', body: k }); return; } g.show('wait'); g.save('k', (await g.use('calendar', 'events')).events[0].title); g.show({ body: g.load('k') }); } });`;
  const { page, runner, dir, id } = await opened(code, { connectors, uses });
  await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/^My App {3}Sample\n[^]*Priya/);
  runner.close(page.view.id);
  const again = await opened(code, { connectors, uses, dir, id }); await again.page.shows(/Priya/);
  const [top] = again.page.view.lines; assert.match(top, / {3}Sample$/); assert.ok(widthOf(top) <= LINE_WIDTH);
});

test('what an app kept goes when its source is disconnected, also while CanUEven was not looking', async () => {
  const uses = [{ connector: 'calendar', tools: ['events'] }];
  const code = `app({ async start(g) { g.show('wait'); g.save('k', (await g.use('calendar', 'events')).events[0].title); g.remind(g.now() + 600000, 'Priya'); g.show('read'); } });`;
  for (const live of [true, false]) {
    const connectors = standInConnectors(), { page, runner, store, id } = await opened(code, { connectors, uses });
    const untouched = store.save('', { name: 'Other' }, 'x'); store.keep(untouched, { a: 1 });
    if (live) await runner.watchSources();
    await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/read/); runner.flush(); assert.equal(runner.reminders().length, 1);
    assert.deepEqual(store.kept(id), { k: 'Coffee with Priya' });
    connectors.remove('example');
    if (!live) await runner.watchSources();
    assert.deepEqual([store.kept(id), store.allowed(id).yes, store.allowed(id).looked, runner.reminders().length], [{}, [], true, 0]);
    assert.deepEqual(store.kept(untouched), { a: 1 });
  }
});

test('an app that names a connector asks no cloud model, even before it has looked; codes are the few of api.md', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'calendar', tools: ['events'] }], cfg = { provider: { cloud: true, name: 'Anthropic' } };
  const code = `app({ start(g) { g.show('wait'); return this.go(g); }, tap(g) { return this.go(g); }, async go(g) { const got = []; for (const f of [() => g.ask('x'), () => g.use('calendar', 'events')]) try { await f(); got.push('ok'); } catch (e) { got.push(e.code); } g.show(got.join(' ')); } });`;
  let thrown = 'sign-in'; connectors.call = async () => { throw Object.assign(new Error('x'), { code: thrown }); };
  const { page } = await opened(code, { connectors, uses, cfg });
  await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/not-allowed not-connected/);
  for (const [next, seenAs] of [['too-many', 'limit'], ['off', 'not-connected'], ['unreachable', 'failed']]) { thrown = next; await page.touch('tap'); await page.shows(new RegExp(`not-allowed ${seenAs}`)); }
});

test('a very long sentence is no wish for an app, and is put aside at once', () => {
  for (const s of [`say ${', '.repeat(20000)}`, `open ${' '.repeat(40000)}x`]) assert.ok(within(200, () => assert.equal(appWish(s, [{ id: '1', name: 'Next Up' }], { heard: true }), null)), s.slice(0, 6));
});

test('Traditional characters for who reads them, on the screen and in a reminder', async () => {
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } }); runners.push(runner);
  const id = store.save('', { name: 'My App' }, `app({ start(g) { g.show({ body: ['简体'] }); g.remind(g.now() + 1000, '简体'); } });`), ctx = { cfg: {}, script: async (t) => t.replaceAll('简体', '簡體') };
  const { view } = await runner.open(id, { lang: 'zh-Hant', ctx });
  await until(async () => /簡體/.test(((await runner.look(view.id, -1, ctx)).lines ?? []).join()));
  assert.match((await runner.due((await until(() => runner.reminders()[0])).id)).text, /簡體/);
});

// ---- what wearing it showed ---------------------------------------------------------------------------------------
const ZH = { name: 'Mind Reader', about: 'Tricks', zh: { name: '读心术', about: '几个小把戏' }, uses: [{ connector: 'calendar', tools: ['events'], why: 'to show', whyZh: '用来显示' }] };
test('an app has its Chinese name, sentence and reason, and opens by either name', async () => {
  const store = makeGlassStore(folder(), { included: folder() }), id = store.save('', ZH, `app({ async start(g) { g.show('x'); await g.use('calendar', 'events'); } });`), apps = store.list();
  for (const s of ['打开读心术', 'open Mind Reader', '打开 Mind Reader']) assert.equal(appWish(s, apps)?.app.id, id, s);
  assert.equal(appWish('删除读心术', apps).do, 'delete');
  const runner = makeRunner({ store, connectors: () => standInConnectors(), limits: { saidMs: 20000 } }), ctx = { cfg: {}, script: async (t) => t }; runners.push(runner);
  const { app, view } = await runner.open(id, { lang: 'zh', ctx }); assert.equal(app.name, '读心术');
  await until(async () => /“读心术”想查看[^]*用来显示/.test((await runner.look(view.id, -1, ctx)).lines.join('\n')));
  assert.equal(checkAbout({ name: 'x' }).zh, undefined);
});

test('a name heard nearly right is offered, never opened; "delete the app ..." answers that there is none', () => {
  const apps = [{ id: '1', name: 'Score' }, { id: '2', name: 'Tea' }];
  assert.deepEqual(appWish('Open store', apps, { heard: true }), { do: 'several', what: 'near', apps: [apps[0]] });
  assert.equal(appWish('Open store', apps), null); assert.equal(appWish('show store', apps, { heard: true }), null); assert.equal(appWish('open the pea', apps, { heard: true }), null);
  assert.equal(appWish('Delete the app first show', apps, { heard: true })?.do, 'none');
});

test('the question before looking fits one page, and an app that only adds does not say "look at"', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'todos', tools: ['finish_todo'], why: 'to put a promise in your to-do list when you ask for it' }];
  const { page } = await opened(`app({ async start(g) { g.show('x'); await g.use('todos', 'finish_todo', { id: 't1' }); } });`, { connectors, uses });
  await page.shows(/wants to use/); assert.match(page.text(), /Tap: allow/); assert.doesNotMatch(page.text(), /look|1\/2/);
  const both = await opened(`app({ async start(g) { g.show('x'); await g.use('todos', 'todos'); } });`, { connectors, uses: [{ ...uses[0], tools: ['todos', 'finish_todo'] }] });
  await both.page.shows(/wants to look at/); assert.match(both.page.text(), /before each change[^]*Tap: allow/);
});

test('after speaking or a yes the old screen does not come back before the result; a touch without an answer says "One moment"', async (t) => {
  const clock = inHand(t); let answer = null;
  const { page, runner, ctx } = await opened(`app({ start(g) { g.show('old'); }, async tap(g) { const w = await g.listen('Say'); await g.ask(w); g.show('new'); }, up(g) { new Array(1e9).join('x'); } });`, { clock, limits: { answerMs: LIMITS.answerMs }, write: () => new Promise((r) => { answer = r; }) });
  await page.touch('tap'); await page.shows(/Listening/);
  // a page that waits for the next screen gets every one: the clock jumps after each, so none is held back because it comes too soon after the last
  const { id, hear } = page.view, seenThere = []; let there = true;
  const watching = (async () => { for (let n = page.view.n; there && n;) { const v = await runner.look(id, n, ctx); n = v.n; seenThere.push((v.lines ?? []).join(' ')); clock.jump(1000); } })();
  await breath(); clock.jump(1000);
  await runner.sound(id, { hear, sound: Buffer.from('hello') }, ctx); await until(() => answer); await still(); await breath(); answer('x');
  await until(() => seenThere.some((x) => /new/.test(x))); assert.ok(seenThere.some((x) => /One moment/.test(x)));
  assert.ok(!seenThere.some((x) => /old/.test(x)), seenThere.join('|'));
  there = false; await page.look(); const up = page.press('up'); await clock.pass(990, { hung: 1 }); await up; await page.look(); assert.match(page.text(), /new/);
  await clock.pass(10, { hung: 1 }); await page.look(); assert.match(page.text(), /One moment/);
  await clock.pass(4000, { hung: 1 }); await page.shows(/too long/); await watching;
});

test('the last page does not say "more", and a gap in the top line stays', () => {
  const body = Array.from({ length: 20 }, (_, i) => `line ${i}`);
  assert.match(layout({ body }, { page: 0 }).lines.at(-1), /more/); assert.doesNotMatch(layout({ body }, { page: 2 }).lines.at(-1), /more/);
  assert.equal(layout({ top: 'Look Up     0:51', body: 'x' }).lines[0], 'Look Up   0:51');
});

test('on the phone: no to "Delete this app?" says that it stays', () => {
  const it = { shown: '' }, tools = makeTools({ draw: (t) => { it.shown = t; }, home: () => { it.shown = 'HOME'; }, get: async () => ({}), post: async () => ({}) });
  tools.take({ kind: 'app', do: 'delete', ticket: 'x', name: 'Tea', lang: 'en' }); assert.match(it.shown, /Delete this app/);
  tools.close(); assert.equal(it.shown, '"Tea" stays.'); assert.equal(tools.open, '');
});

// ---- drawn screens -----------------------------------------------------------------------------------------------
const PIC = `{ shapes: [{ circle: [288, 126, 100], line: 3 }, false, [{ text: 'A\\u200b🙂 b', at: [288, 126], size: 40 }], { icon: 'heart', at: [20, 20] }], bottom: 'Tap: more', words: 'A ring' }`;
test('a drawn screen: the shapes reach the phone, tidied, with the same screen in words', async () => {
  const { page } = await opened(`app({ start(g) { g.draw(${PIC}); }, down(g) { g.show('text again'); }, up(g) { g.show('A long text. '.repeat(20)); } });`);
  await page.shows(/A ring/);
  const { picture, lines } = page.view;
  assert.deepEqual(picture, { shapes: [{ circle: [288, 126, 100], line: 3 }, { at: [288, 126], size: 40, text: 'A b' }, { at: [20, 20], icon: 'heart' }], bottom: 'Tap: more', words: 'A ring' });
  assert.equal(lines.at(-1), 'Tap: more');
  await page.touch('down'); assert.match(page.text(), /text again/); assert.equal(page.view.picture.shapes[0].text, 'text again', 'a few words in an app that draws are drawn too');
  await page.touch('up'); assert.match(page.text(), /A long text/); assert.equal(page.view.picture, undefined, 'a longer text stays text, with its pages');
});
test('a few words from an app that draws become a picture; a list, a long text and an app that never draws stay text', async () => {
  const { fewWords } = await import('../glassapps/picture.mjs'), few = (body, top = null) => fewWords({ top, body });
  assert.deepEqual(few(['I did not hear anything.', '', 'Tap to try again.'], 'Stock').map((s) => s.text), ['Stock', 'I did not hear anything.', 'Tap to try again.']);
  for (const s of few(['The computer did not answer. Is it on, and is LM Studio open?', '没有听到，再说一次'], 'Name')) assert.ok(s.at[1] > 20 && s.at[1] < 240, JSON.stringify(s));
  for (const body of [[''], ['> Tea', '  Coffee'], ['word '.repeat(60)], ['1', '2', '3', '4', '5']]) assert.equal(few(body), null, body[0]);
  assert.equal((await box(`app({ start(g) { g.show('Hello'); } });`)).show.at(-1).shapes, undefined);
});

test('a drawn screen has limits, and what is wrong in it is told', async () => {
  const much = ['Array.from({ length: 601 }, () => ({ circle: [1, 2, 3] }))', '[{ path: Array(8100).fill(1) }]', 'Array.from({ length: 500 }, () => ({ text: "word ".repeat(60), at: [1, 2] }))', '[{ group: [{ group: [{ group: [{ group: [{ group: [{ group: [{ group: [{ circle: [1, 2, 3] }] }] }] }] }] }] }] }]'];
  const { log, show: [odd, ...more] } = await box(`app({ start(g) {
    ${much.map((shapes) => `try { g.draw({ shapes: ${shapes}, words: 'x' }); console.log('drawn'); } catch (e) { console.log(e.code + ' ' + e.message); }`).join('\n')}
    g.draw({ shapes: [{ circle: [1, NaN, 3], __proto__: { x: 1 }, onclick: 'x' }, { rect: [1, 2, 3, 4] }, { icon: 'rocket', at: [1, 2] }, { box: [1, 2] }], words: 'x' });
  } });`);
  assert.equal(log.length, much.length); log.forEach((line, i) => assert.match(line, /^limit /, much[i])); assert.equal(more.length, 0);
  assert.deepEqual(odd.shapes, [{ circle: [1, 0, 3] }]); assert.equal(odd.odd.length, 4);
  assert.deepEqual((await box(`app({ start(g) { g.draw({ shapes: 'x' }); } });`)).show[0].shapes, []);
});

test('g.parts takes apart what was said: numbers, a length of time, times of day, the other words, and whether it corrects', async () => {
  const { parts } = await import('../glassapps/spoken.mjs'), now = new Date(2026, 11, 23, 9, 40).getTime();
  const clock = (t) => { const d = new Date(t); return `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  for (const [said, numbers, words, more = {}] of [
    ['twenty five', [25], ''], ['one hundred and five', [105], ''], ['a hundred', [100], ''], ['twelve thousand three hundred', [12300], ''], ['1,200 words', [1200], 'words'], ['4,50', [4.5], ''], ['12k', [12000], ''],
    ['two and a half', [2.5], ''], ['half a dozen eggs', [6], 'eggs'], ['minus five', [-5], ''], ['two point five', [2.5], ''], ['three sets of five at 60', [3, 5, 60], 'sets'], ['twenty twenty', [20, 20], '', { times: ['23 20:20'] }],
    ['Um this jacket is one hundred and forty nine', [149], 'this jacket'], ['20 dollars for a cap', [20], 'cap'], ['$4.50 shampoo', [4.5], 'shampoo'], ['No, twelve euros fifty for lunch', [12.5], 'lunch', { instead: true }], ['no, six hundred', [600], '', { instead: true }], ['Actually make it 30', [30], '', { instead: true }],
    ['no milk', [], 'no milk'], ['no one came', [], 'no one came'], ['my brother in law Christopher', [], 'my brother in law Christopher'], ['fourteenth of February', [], 'fourteenth of February'], ['June 5 dentist', [], 'June 5 dentist'],
    ['an hour and a half', [1.5], '', { minutes: 90 }], ['1 hour 20', [1, 20], '', { minutes: 80 }], ['half an hour', [0.5], '', { minutes: 30 }], ['ninety seconds', [90], '', { minutes: 1.5 }], ['Friday three hours', [3], 'Friday', { minutes: 180 }],
    ['the train goes at 7:40 and I need fifteen minutes', [15], 'train goes and I need', { minutes: 15, times: ['23 19:40'] }], ['quarter to nine in the evening', [], '', { times: ['23 20:45'] }], ['tomorrow at 8', [8], 'tomorrow', { times: ['24 8:00'] }], ['from 10 to 11:30', [], '', { times: ['23 10:00', '23 11:30'] }], ['from 2 to 4 pm', [], '', { times: ['23 14:00', '23 16:00'] }], ['ten to twelve people', [10, 12], 'people'],
    ['八百', [800], ''], ['一共一万二', [12000], '一共'], ['两百五', [250], ''], ['一百零五', [105], ''], ['3千2百', [3200], ''], ['螺丝三箱二十个', [3, 20], '螺丝'], ['一打', [12], ''], ['不对，是三百', [300], '', { instead: true }], ['改成五百', [500], '', { instead: true }], ['一起吃饭花了三十五块五', [35.5], '一起吃饭花了'], ['小王欠我五十', [50], '小王欠我'], ['一点都不好', [], '一点都不好'], ['五月三号', [], '五月三号'],
    ['三点五', [3.5], ''], ['一个半小时', [1.5], '', { minutes: 90 }], ['周三三个小时', [3], '周三', { minutes: 180 }], ['下午三点半', [], '', { times: ['23 15:30'] }], ['下午三点到四点半 大会议室', [], '大会议室', { times: ['23 15:00', '23 16:30'] }], ['明天早上八点', [], '明天', { times: ['24 8:00'] }], ['', [], ''], [null, [], ''],
  ]) { const { units, money, day, ...p } = parts(said, now); assert.equal(units.length, numbers.length); assert.ok(money === null || typeof money === 'number'); assert.deepEqual({ ...p, times: p.times.map(clock) }, { numbers, minutes: null, times: [], words, instead: false, ...more }, String(said)); }
  for (const s of ['7 '.repeat(300), 'one '.repeat(200), '一'.repeat(600), '点'.repeat(600), 'from '.repeat(150), 'half '.repeat(150)]) assert.ok(within(300, () => parts(s, now)), s.slice(0, 9));
  const { page } = await opened(`app({ start(g) { const p = g.parts('coffee at noon, two cups'); g.show([p.words, p.numbers[0], p.times[0] > g.now(), p.times[0].getHours()].join('/')); } });`);
  await page.shows(/coffee.*\/2\/true\/12/);
});

test('g.parts: names with a number in them, dozens, clock times as they are said, the past, and the day that was named', async () => {
  const { parts } = await import('../glassapps/spoken.mjs'), now = new Date(2026, 11, 23, 9, 40).getTime();
  const when = (t) => { if (t === null) return null; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  for (const [said, numbers, words] of [['五号电池两打', [24], '五号电池'], ['M8内六角螺丝四十个', [40], 'M8内六角螺丝'], ['三打啤酒', [36], '啤酒'], ['打了两次', [2], '打了'], ['清零', [], '清零'], ['三块五角', [3.5], ''],
    ['eighty five thousand and ninety two thousand', [85000, 92000], ''], ['two thousand and twenty five', [2025], ''], ['花了35块', [35], '花了'], ['one hundred and twenty thousand', [120000], ''], ['the Jones one came back with a yes', [], 'Jones one came back with a yes'], ['Smith deck, one point five grand', [1500], 'Smith deck'], ['forty eight and a half thousand', [48500], ''], ['9 volt batteries', [], '9 volt batteries'], ['电缆两千五百米', [2500], '电缆'], ['记体重70公斤', [70], '记体重'], ['第3组做了12个', [12], '第3组做了']]) { const p = parts(said, now); assert.deepEqual([p.numbers, p.words], [numbers, words], said); }
  for (const [said, times] of [['Train at eight fifteen am, twelve minute walk', ['12/24 8:15']], ['the train goes at nine oh five', ['12/23 21:05']], ['The seven fifty two, a quarter of an hour', ['12/23 19:52']]]) assert.deepEqual(parts(said, now).times.map(when), times, said);
  for (const [said, at] of [['八点喝了一百毫升', '12/23 8:00'], ['at three', '12/23 3:00'], ['at 11 pm', '12/22 23:00']]) assert.equal(when(parts(said, now, true).times[0]), at, said);
  for (const [said, day, past] of [['Priya by Friday', '12/25 0:00'], ['下周三开会', '12/30 0:00'], ['周五之前交报告', '12/25 0:00'], ['tomorrow', '12/24 0:00'], ['Dentist on June 5', '6/5 0:00'], ['3月5日体检', '3/5 0:00'], ['I called on Monday', '12/21 0:00', true], ['昨天喝了', '12/22 0:00'], ['lunch', null]]) assert.equal(when(parts(said, now, past).day), day, said);
  assert.equal(parts('Priya by Friday', now).words, 'Priya');
  for (const said of ['路上一点都不堵', '身上一点钱都没有', '晚上一点都不饿', '加上一点盐', '提到一点', 'the two 20 kilo plates', 'the 2 30 kilo bags', 'the 10 20 split', 'room one oh four']) assert.deepEqual(parts(said, now).times, [], said);
  for (const [said, at] of [['晚上一点', '12/24 1:00'], ['下午一点', '12/23 13:00'], ['at nine oh five', '12/23 21:05']]) assert.equal(when(parts(said, now).times[0]), at, said);
  for (const [said, day] of [['下周五', '1/1 0:00'], ['下周日', '1/3 0:00'], ['上周一', '12/14 0:00'], ['大后天交', '12/26 0:00'], ['前天花了三十', '12/21 0:00'], ['the day before yesterday', '12/21 0:00'], ['一周三次', null], ['每周五公里', null]]) assert.equal(when(parts(said, now).day), day, said);
  for (const [said, money] of [['five grand fifty', 5050], ['two grand and 50', 2050], ['half a million', 500000], ['half a grand', 500], ['a grand', 1000], ['花了1万5', 15000]]) assert.equal(parts(said, now).money, money, said);
  for (const [said, money] of [['6 people', null], ['6 people at 80 an hour', 80], ['lunch 12', 12]]) assert.equal(parts(said, now).money, money, said);
  assert.equal(parts('螺丝改成四十', now).instead, true); assert.deepEqual(parts('下午一点到两点', now).times.map(when), ['12/23 13:00', '12/23 14:00']); assert.deepEqual(parts('一点都不好', now).numbers, []);
});

test('g.find: which of the kept names a sentence means, and -1 when none or two fit', async () => {
  const { find } = await import('../glassapps/spoken.mjs'), quotes = ['Dr Okafor surgery fit out', 'Henderson and Sons bathroom renovation', 'Smith kitchen'];
  for (const [said, list, i] of [['Okafor said yes', quotes, 0], ['Henderson said no', quotes, 1], ['the Smiths came back with a yes', quotes, 2], ['yes', quotes, -1], ['where did I park', ['car park level 2', 'keys'], 0], ['钥匙在哪', ['钥匙', '护照'], 0], ['the lights', ['desk lights', 'tree lights'], -1], ['Keys', ['keys', 'spare keys'], 0], ['x', null, -1], ['我的车呢', ['我的书', '车'], 1], ['flat three said yes', ['flat 3', 'flat 4'], 0]]) assert.equal(find(said, list), i, said);
  const { page } = await opened(`app({ start(g) { const p = g.parts('walked at three yesterday', 'past'); g.show([g.find('the Okafor one', ['Smith', 'Okafor']), p.times[0] < g.now(), p.day.getHours()].join('/')); } });`);
  await page.shows(/1\/true\/0/);
});

test('the trial answers the shapes and the words, and names what a model gets wrong in a picture', async () => {
  const ok = await tryApp({ code: `app({ start(g) { g.draw(${PIC}); } });`, steps: [] });
  assert.equal(ok.error, ''); assert.equal(ok.screens[0].shapes.length, 3); assert.deepEqual([ok.screens[0].words, ok.screens[0].bottom], ['A ring', 'Tap: more']);
  for (const [draw, says] of [[`{ shapes: [{ circle: [1, 2, 3] }] }`, /has no words/], [`{ shapes: [], words: 'x' }`, /no shapes/], [`{ shapes: [{ text: 'at ' + undefined, at: [1, 2] }], words: 'x' }`, /undefined/],
    [`{ shapes: [{ icon: 'rocket', at: [1, 2] }], words: 'x' }`, /no icon "rocket"\. There are: heart/], [`{ shapes: [{ arc: [1, 2, 3, 0, undefined * 2] }], words: 'x' }`, /not a number/]]) assert.match((await tryApp({ code: `app({ start(g) { g.draw(${draw}); } });`, steps: [] })).error, says);
  assert.match((await tryApp({ code: `app({ start(g) { g.draw({ shapes: [{ text: 'low', at: [10, 270] }], words: 'x' }); } });`, steps: [] })).warnings.join(), /below y 256/);
});

test('a picture says "Sample", and a question before a change is never a picture', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'todos', tools: ['todos', 'finish_todo'] }];
  const { page } = await opened(`app({ async start(g) { g.show('wait'); await g.use('todos', 'todos'); g.draw({ shapes: [{ circle: [1, 2, 3] }], bottom: 'Tap: tick', words: 'Two to-dos' }); }, async tap(g) { await g.use('todos', 'finish_todo', { id: 't1' }).catch(() => {}); } });`, { connectors, uses });
  await page.shows(/wants to look/); assert.equal(page.view.picture.shapes.find((s) => s.icon).icon, 'list', 'before a look it is drawn, with all its words'); await page.touch('tap'); await page.shows(/Two to-dos/);
  assert.equal(page.view.picture.bottom, 'Sample   Tap: tick'); assert.match(page.view.picture.words, /^Sample\. Two/);
  await page.touch('tap'); await page.shows(/tick this off in your to-do list/); assert.equal(page.view.picture, undefined);
});

test('a painted text never begins a line with a Chinese full stop or comma, nor ends one with an opening bracket', () => {
  const at = (n) => (t) => [...t].reduce((w, ch) => w + (ch > '\u2e80' ? 2 : 1), 0) <= n;
  assert.deepEqual(linesThatFit('今天天气很好。我们去公园吧', at(12)), ['今天天气很', '好。我们去公', '园吧']);
  assert.deepEqual(linesThatFit('他说「你好」。再见', at(6)), ['他说', '「你', '好」。', '再见']);
  assert.deepEqual(linesThatFit('see you in Berlin tomorrow', at(10)), ['see you in', 'Berlin', 'tomorrow']);
  assert.deepEqual(linesThatFit('好。。。', at(2)).join(''), '好。。。', 'nothing is lost where it cannot be helped');
  for (const words of ['第一，第二，第三。（完）', '买牛奶、鸡蛋、面包，然后回家！']) for (let n = 6; n < 20; n++) {
    const lines = linesThatFit(words, at(n));
    assert.equal(lines.join(''), words); for (const l of lines) assert.ok(at(n)(l) && !/^[，。、！）]|（$/.test(l), `${n}: ${lines.join('/')}`);
  }
});

test('pictures on the glasses: one after the other, only what changed, and what is newer stops them', async () => {
  let level = 0, half = false; const sent = [];
  globalThis.Path2D ??= class { arc() {} };
  const c = new Proxy({ getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(half && x ? 0 : level) }) }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
  let takes = true; const t = makeTiles({ canvas: () => c, update: async (u) => { sent.push([u.containerID, u.imageData.length]); return takes; } });
  assert.equal(await t.send([]), 'done'); assert.equal(sent.length, 0);                       // black on black
  level = 255; assert.equal(await t.send([]), 'done'); assert.deepEqual(sent.map((x) => x[1]).sort((a, b) => a - b), [144 * 112, 144 * 112, 144 * 144, 144 * 144], 'two dots in a byte');
  assert.equal(await t.send([]), 'done'); assert.equal(sent.length, 4);
  half = true; await t.send([]); assert.deepEqual(sent.slice(4).map((x) => x[0]), [12, 14]);
  half = false; assert.equal(await t.send([], () => sent.length === 7), 'stopped'); assert.equal(sent.length, 7);
  takes = false; level = 100; assert.equal(await t.send([]), 'failed');
});

test('on the phone: a yes counts only from when the question is really on the display', async () => {
  let t = 0; const posts = [], drawn = [];
  const view = (n, more) => ({ id: 's', n, lines: [`screen ${n}`], asks: false, hear: '', reminders: [], ...more });
  const tools = makeTools({ confirms: true, now: () => t, draw: (...a) => drawn.push(a), get: () => new Promise(() => {}), post: async (route, body) => { posts.push([route, body]); return view(2, { asks: true }); } });
  tools.take({ kind: 'app', do: 'run', app: { id: 'a', name: 'A' }, view: view(1, { picture: { shapes: [], bottom: '', words: 'w' } }) });
  assert.deepEqual(drawn.at(-1), ['screen 1', true, { shapes: [], bottom: '', words: 'w' }]);
  tools.shown(...[drawn.at(-1)[0], drawn.at(-1)[2]]);
  t = 100; tools.tap(); await breath(); assert.equal(posts[0][1].seen, 100); assert.deepEqual(drawn.at(-1), ['screen 2']);
  t = 9000; tools.tap(); await breath(); assert.equal(posts[1][1].seen, 0);                      // the glasses have not drawn it yet
  tools.shown('screen 2'); t = 10000; tools.tap(); await breath(); assert.equal(posts[2][1].seen, 1000);
});

test('changing: every time a yes, for exactly what is shown', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'example', tools: ['finish_todo', 'drop_todo'] }];
  const code = `app({ start(g) { g.show('ready'); }, async tap(g) { try { await g.use('example', 'finish_todo', { id: 't1', note: 'word '.repeat(80) + 'END' }); g.show('done'); } catch (e) { g.show(e.code); g.use('example', 'finish_todo', { id: 't2' }).catch(() => g.show('second ' + e.code)); } } });`;
  const { page } = await opened(code, { connectors, uses });
  await page.touch('tap'); await page.shows(/wants to use[^]*asks before each/);
  await page.touch('tap'); await page.shows(/wants to change something/); assert.match(page.text(), /id: t1/); assert.doesNotMatch(page.text(), /END/);
  await page.touch('tap'); assert.equal(connectors.calls.length, 0, 'a tap before the last page is no yes');
  for (let i = 0; i < 5 && !/Tap: do it/.test(page.text()); i++) await page.touch('down');
  assert.match(page.text(), /END/); await page.touch('no'); await page.shows(/second said-no/);    // and it cannot ask again and again
  assert.equal(connectors.calls.length, 0);
  await page.touch('tap'); await page.shows(/wants to change/);
  for (let i = 0; i < 5 && !/Tap: do it/.test(page.text()); i++) await page.touch('tap');
  await page.touch('tap'); await page.shows(/done/);
  assert.deepEqual(connectors.calls.map((c) => c.args.id), ['t1']);
});

test('the question before a change names the entry, in the words of the connector, not of the app', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'example', tools: ['todos', 'finish_todo'] }];
  const { page } = await opened(`app({ async start(g) { await g.use('example', 'todos'); g.show('ready'); }, async tap(g) { await g.use('example', 'finish_todo', { id: 't2' }); g.show('done'); } });`, { connectors, uses });
  await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/ready/);
  await page.touch('tap'); await page.shows(/wants to change/);
  assert.match(page.text(), /Post the parcel\nid: t2/);
});

test('the microphone needs a touch for each recording', async () => {
  const { page, runner, ctx } = await opened(`app({ async start(g) { g.show(['got', await g.listen('Say a name')]); g.show(['then', await g.listen('Another')]); } });`);
  await page.shows(/Say a name[^]*Tap: talk/); assert.equal(page.view.hear, '');
  await page.touch('tap'); assert.ok(page.view.hear); assert.match(page.text(), /Listening/);
  await page.see(await runner.sound(page.view.id, { hear: page.view.hear, sound: Buffer.from('Priya') }, ctx));
  await page.shows(/Another[^]*Tap: talk/); assert.equal(page.view.hear, '');
  await page.touch('no'); await page.shows(/then/);
  const tap = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('heard ' + await g.listen('Now')); } });`);
  await tap.page.touch('tap'); await tap.page.shows(/Listening/);                                  // called from a tap: that tap is the one
});

test('asking the model: not a cloud service, once the app has looked at a connector', async () => {
  const asked = [], write = async ({ want }) => { asked.push(want); return 'an answer'; };
  const code = `app({ async start(g) { g.show('wait'); await g.use('example', 'events'); g.show('ready'); }, async tap(g) { try { g.show(await g.ask('sum up')); } catch (e) { g.show(e.code); } } });`;
  const uses = [{ connector: 'example', tools: ['events'] }], cloud = { provider: { cloud: true, name: 'Anthropic' } };
  const knowsNothing = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show(await g.ask('sum up')); } });`, { cfg: cloud, write });
  await knowsNothing.page.touch('tap'); await knowsNothing.page.shows(/an answer/);
  const seenIt = await opened(code, { connectors: standInConnectors(), uses, cfg: cloud, write });
  await seenIt.page.shows(/wants to look/); await seenIt.page.touch('tap'); await seenIt.page.shows(/ready/); assert.equal(seenIt.store.allowed(seenIt.id).looked, true);
  const before = asked.length; await seenIt.page.touch('tap'); await seenIt.page.shows(/not-allowed/); assert.equal(asked.length, before);
  const yes = await opened(code, { connectors: standInConnectors({ cloudOk: true }), uses, cfg: cloud, write });
  await yes.page.shows(/wants to look/); await yes.page.touch('tap'); await yes.page.shows(/ready/); assert.equal(yes.store.allowed(yes.id).looked, true); await yes.page.touch('tap'); await yes.page.shows(/an answer/);
});

test('what the screens promise about a cloud service is what an app does: what it saved goes along when it asks, and so may what it looked up after the tick', async () => {
  const asked = [], write = async ({ want }) => { asked.push(want); return 'an answer'; }, cloud = { provider: { cloud: true, name: 'Anthropic' } };
  // no tick, no Send: an app that asks the AI puts what it saved into its question
  const own = await opened(`app({ start(g) { g.save('note', 'blue bicycle'); g.show('hi'); }, async tap(g) { g.show(await g.ask('about ' + g.load('note'))); } });`, { cfg: cloud, write });
  await own.page.touch('tap'); await own.page.shows(/an answer/);
  assert.match(asked.join(), /blue bicycle/);
  const read = (name) => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
  assert.match(read('panel/leaving.js'), /never: 'Papers and pictures are never sent\. What an app saved can go along when that app asks the AI, or when you tap Send\.'/);
  // and the tick under Connectors is also for an app that was let look: the box says so
  assert.match(read('panel/connect.js'), /read what my services answer, for my questions and for apps I let look/);
});

test('Work IQ: an app that was made, changed or used while it was on asks no model that is not on this computer', async () => {
  const asked = [], write = async ({ want }) => { asked.push(want); return 'an answer'; }, code = `app({ start(g) { g.show('hi'); }, async tap(g) { try { g.show(await g.ask('sum up')); } catch (e) { g.show(e.code); } } });`;
  const cloud = { provider: { cloud: true } }, elsewhere = { provider: { cloud: false }, builder: { questionsHere: false } }, here = { provider: { cloud: false }, builder: { questionsHere: true } }, apps = {};
  for (const [cfg, stays, used, ok] of [[cloud, false, false, true], [cloud, true, false, false], [cloud, undefined, false, false], [cloud, false, true, false], [elsewhere, true, false, false], [elsewhere, false, false, true], [here, true, true, true]]) {
    const a = apps[`${stays} ${used}`] ??= await opened(code, { write, stays }); a.ctx.cfg = cfg; if (used) a.store.heardWork(a.id);
    const n = asked.length; await a.page.touch('tap'); await a.page.shows(ok ? /an answer/ : /not-allowed/); assert.equal(asked.length, n + (ok ? 1 : 0));
  }
  const used = await opened(code, { cfg: { ...here, workIq: true }, write, stays: false }); await used.page.touch('tap'); await used.page.shows(/an answer/);
  assert.equal(used.store.knowsWork(used.id), true); used.store.forgetKept(used.id); assert.equal(used.store.knowsWork(used.id), false);
});

test('an app that fails or hangs is stopped with a plain sentence, and can be started again', async (t) => {
  const clock = inHand(t);
  const hang = await opened('app({ start(g) { for (;;); } });', { clock, limits: { turnMs: 100 } });
  assert.match(hang.page.text(), /took too long[^]*Tap: start again/);
  assert.match(hang.runner.fault(hang.id).message, /loop/);
  const slip = await opened(`app({ start(g) { g.show('fine'); }, tap(g) { nothing.here; }, down(g) { g.show('still here'); } });`, { clock });
  await slip.page.touch('tap'); await slip.page.shows(/has a mistake[^]*Tap: go on/);
  await slip.page.touch('tap'); assert.match(slip.page.text(), /fine/); await slip.page.touch('down'); assert.match(slip.page.text(), /still here/);
  assert.equal(slip.runner.fault(slip.id).line, 1);
  const stuck = await opened(`app({ start(g) { g.show('fine'); }, tap(g) { new Array(1e9).join('x'); } });`, { clock, limits: { answerMs: 800 } });
  const tap = stuck.page.press('tap'); await clock.pass(1050, { hung: 1 }); await tap; await stuck.page.shows(/took too long/);
  await stuck.page.touch('tap'); assert.match(stuck.page.text(), /fine/);
  assert.match((await opened('let x = 1;', { clock })).page.text(), /mistake/);
  const ticks = await opened(`app({ start(g) { g.show('fine'); }, tick() { nothing.here; } });`, { clock });
  await clock.pass(2500); await ticks.page.look(); assert.match(ticks.page.text(), /fine/, 'twice is no reason yet');
  await clock.pass(1000); await ticks.page.shows(/mistake[^]*start again/);
});

test('without a page an app stands still, and other apps go on beside one that hangs', async (t) => {
  const clock = inHand(t), stuck = await opened(`app({ start(g) { g.show('a'); }, tap() { new Array(1e9).join('x'); } });`, { clock, limits: { answerMs: 4000 } });
  const good = await opened(`app({ start(g) { this.n = 0; g.show('0'); }, tick(g) { g.save('n', ++this.n); g.show('tick ' + this.n); } });`, { clock }), ticks = () => good.runner.kept(good.id, 'n') ?? 0;     // read without looking at the page
  const hanging = stuck.page.press('tap');
  await clock.pass(2100, { hung: 1 }); await hanging; assert.equal([...working.values()].filter((turns) => turns.size).length, 1, 'it hangs');
  await good.page.look(); assert.match(good.page.text(), /tick 2/);
  await clock.pass(2150, { hung: 1 }); await stuck.page.shows(/too long/);
  await good.page.look(); const from = ticks();
  await clock.pass(2500); assert.ok(ticks() >= from + 2, 'nobody looks: it goes on for three seconds');
  await clock.pass(1000); const stood = ticks(); await clock.pass(20000); assert.equal(ticks(), stood, 'and then stands still');
  await good.page.look(); await clock.pass(2100); assert.ok(ticks() > stood, 'until somebody looks again');
});

test('screens nobody touched for come at most about twice a second', async (t) => {
  const clock = inHand(t), { runner, page, ctx, id } = await opened(`app({ start(g) { let n = 0; setInterval(() => { g.show(String(++n)); g.save('n', n); }, 1); } });`, { clock, limits: { timerMs: 5 } });
  let got = 0, there = true; const watching = (async () => { for (let n = page.view.n; there && n; got++) ({ n } = await runner.look(page.view.id, n, ctx)); })();
  for (let i = 0; i < 30; i++) { const had = runner.kept(id, 'n') ?? 0; await until(() => runner.kept(id, 'n') > had); await clock.pass(100); }      // ten new screens a second
  const screens = got; there = false; await until(async () => { await clock.pass(500); return got > screens; }); await watching;
  assert.ok(screens >= 5 && screens <= 7, `${screens} screens in three seconds`);
});

test('reminders: ten at most, called off, and gone with the app', async () => {
  const { runner, id } = await opened(`app({ start(g) { for (let i = 0; i < 40; i++) g.remind(g.now() + i * 3600000 + 60000, 'r' + i); g.remind(g.now() + 60500, 'instead'); g.show('ok'); } });`);
  const list = runner.reminders();
  assert.equal(list.length, 10);
  const texts = (await Promise.all(list.map((r) => runner.due(r.id)))).map((r) => r.text); assert.ok(texts.includes('instead') && !texts.includes('r0'));
  assert.equal((await runner.due(list[0].id)).text, texts[0], 'the page may ask again when the answer was lost'); assert.equal(runner.reminders().length, 0);
  const other = await opened(`app({ start(g) { g.remind(g.now() + 90000, 'x'); g.show('ok'); }, tap(g) { g.remind(null); } });`);
  assert.equal(other.runner.reminders().length, 1); await other.page.touch('tap'); assert.equal(other.runner.reminders().length, 0);
  runner.drop(id); assert.equal(runner.reminders().length, 0);
});

// ---- the example apps, and a trial run ------------------------------------------------------------------------
test('the three example apps pass a trial run', async () => {
  const now = Date.now(), use = (c, t) => (t === 'events' ? { events: [{ title: 'Coffee', start: now + 20 * 60000, end: now + 50 * 60000, time: '14:00', where: 'Café' }] } : t === 'todos' ? { todos: [{ id: '1', text: 'Milk' }] } : 'Done.');
  for (const name of ['next-up', 'tea', 'tick-off']) {
    const r = await tryApp({ ...example(name), steps: [{ say: 'Green tea' }, 'tap', { wait: 90000 }, 'down', 'up', 'tap'], answers: { use } });
    assert.deepEqual([r.error, r.warnings], ['', []], name); assert.ok(r.screens.length >= 3, name);
  }
});

test('through the real box: a line for the first screen stays after the app is closed, until its time or "forget everything"', async () => {
  const { runner, page, id } = await opened(`app({ start(g) { g.home('until ' + g.time(g.now() + 3600000), g.now() + 3600000); g.show('tree ' + g.time(g.now())); }, tap(g) { g.home('half done'); g.close(); }, up(g) { g.home(null); g.show('none'); } });`);
  await page.shows(/tree \d+:\d\d/); assert.match((await runner.home()).text, /^until \d+:\d\d/); assert.equal((await runner.home()).app, id);
  await page.touch('up'); await page.shows(/none/); assert.equal(await runner.home(), null, 'the app takes it away again');
  await page.touch('tap'); await until(async () => (await runner.home())?.text === 'half done');
  runner.forgetReminders(); assert.equal(await runner.home(), null);
});
test('through the real box: the lines after the first take its place on time, also with the app closed, here and on the phone', async () => {
  let ahead = 0;
  const { runner, page } = await opened(`app({ start(g) { g.home('write', g.now() + 600000, [{ text: 'walk', until: g.now() + 1200000 }]); g.show('plan'); }, tap(g) { g.close(); } });`, { now: () => Date.now() + ahead });
  await page.shows(/plan/); assert.equal((await runner.home()).text, 'write'); await page.touch('tap'); assert.equal(page.view.closed, true); assert.equal((await runner.home()).text, 'write');
  ahead = 660000; assert.equal((await runner.home())?.text, 'walk'); ahead = 1260000; assert.equal(await runner.home(), null);
  const line = { app: 'a', text: 'write', until: 10, then: [{ text: 'walk', until: 20 }, { text: 'rest', until: 30 }] };
  assert.deepEqual([5, 10, 25, 30].map((t) => nextLine(line, t)?.text ?? ''), ['write', 'walk', 'rest', '']); assert.equal(nextLine({ text: 'stays', until: 0 }, 99).text, 'stays');
});
test('the question before the first look is drawn, with every word of it; what does not fit is shown as text', async () => {
  const connectors = standInConnectors(), code = `app({ async start(g) { g.show('x'); await g.use('calendar', 'events'); g.show('read'); } });`, uses = [{ connector: 'calendar', tools: ['events'], why: 'to show how full your next seven days are' }];
  connectors.connected.push({ id: 'club', name: 'Chess club', kind: 'calendar', made: 1 });
  const { page } = await opened(code, { connectors, uses }); await page.shows(/wants to look/);
  const { shapes, bottom, words } = page.view.picture, texts = shapes.filter((s) => s.text), said = texts.map((s) => s.text).join(' ');
  assert.equal(shapes.find((s) => s.icon).icon, 'calendar'); assert.equal(said, 'My App wants to look at your calendar Why: to show how full your next seven days are. Calendar: Chess club. It may look from now on and keep what it finds on this computer.');
  assert.ok(texts[0].size >= 24 && texts[0].bold, 'the question itself is large'); assert.equal(bottom, "Tap: allow   Double tap: don't"); assert.match(words, /^My App wants to look at your calendar .*this computer\.$/);
  await page.touch('tap'); await page.shows(/read/); assert.ok(!page.view.picture);
  // every line as it stands: nothing is left to the painter to cut
  for (const why of ['to show it '.repeat(9), '用来显示接下来的会议和待办'.repeat(4)]) { const d = questionShapes({ icon: 'calendar', head: '“日程”想查看你的日历', body: [`Why: ${why}`, 'Calendar: Home.', 'It may look from now on.'] }); for (const s of d ?? []) if (s.text) assert.ok(pixelsOf(s.text) * s.size / 17.4 <= 530 && s.at[1] < 252, s.text); }
  assert.equal(questionShapes({ icon: 'calendar', head: 'x', body: ['a long reason '.repeat(60)] }), null);
});
test('a trial run names what is wrong, for the model that repairs it', async () => {
  const run = (code, more) => tryApp({ code, ...more });
  assert.match((await run('app({ start(g) { } });')).error, /shows nothing/);
  assert.match((await run('let a = 1;')).error, /never calls app/);
  // the box's own half second for a turn, and its second for reading the code: without them it would be "does not come back", seconds later
  for (const r of await Promise.all([run('app({ start(g) { for (;;); } });'), run('for (;;);')])) assert.match(r.error, /more than half a second[^]*loop/);
  assert.match((await run(`app({ async start(g) { g.show('x'); await g.use('mail', 'send'); } });`)).error, /about\.json does not name/);
  const w = await run(`app({ start(g) { g.show({ body: ['😀 hi'], bottom: 'Tap: this line is far too long to fit on the display of the glasses, which is not that wide' }); } });`);
  assert.equal(w.ok, true); assert.equal(w.warnings.length, 2);
  const t = Date.now(); const long = await run(`app({ start(g) { this.at = g.now(); g.show('0'); }, tick(g) { g.show(String(Math.round((g.now() - this.at) / 1000))); } });`, { steps: [{ wait: 300000 }] });
  assert.match(long.screens.at(-1).lines.join(' '), /300/); assert.ok(Date.now() - t < 10000);
});

// ---- what helpers found: reading the code, and writing apps in a hurry ----------------------------------------------
test('a yes needs the question to have been on the display: not under another tool', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'example', tools: ['finish_todo'] }];
  const { runner, ctx, id, store, first } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('wait'); await g.use('example', 'finish_todo', { id: 't1' }); } });`, { connectors, uses });
  store.allow(id, { looked: true, yes: [{ connector: 'example', made: 1, name: 'x', tools: ['finish_todo'] }] });
  const p = phone(runner, ctx); p.tools.take({ kind: 'timer', do: 'start', seconds: 2, name: '', lang: 'en' });
  p.tools.take({ kind: 'app', do: 'run', ...first });
  p.tools.tap(); p.wait(3000); p.tools.tick(); assert.equal(p.tools.open, 'timer');           // it rings over the app, and the question arrives below
  await until(async () => (await runner.look(runner.openNow().at(-1).session, -1, ctx)).asks); await p.quiet(); p.wait(5000);
  p.tools.tap(); await p.shows(/wants to change/); p.tools.tap(); await p.quiet();
  assert.equal(connectors.calls.length, 0, 'the second tap was meant for the timer');
  p.wait(1000); p.tools.tap(); await until(() => connectors.calls.length === 1);
});
test('a question that needs a yes leaves nothing out', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'example', tools: ['finish_todo'] }], note = `${'कल सुबह दस बजे '.repeat(8)}बैठक`;
  const { page, store, id } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { await g.use('example', 'finish_todo', { note: ${JSON.stringify(note)}, b: 'a\\u200bb😀' }); } });`, { connectors, uses });
  store.allow(id, { looked: true, yes: [{ connector: 'example', made: 1, name: 'x', tools: ['finish_todo'] }] });
  await page.touch('tap'); await page.shows(/wants to change/);
  let all = page.text(); for (let i = 0; i < 6 && !/Tap: do it/.test(page.text()); i++) { await page.touch('down'); all += `\n${page.text()}`; }
  assert.equal(all.split('कल').length, 9); assert.match(all, /बैठक/); assert.match(all, /a\[\?\]b\[\?\]/); assert.doesNotMatch(all, /\.\.\./);
});
test('what went wrong in an app that has looked at something connected is kept without its words', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'example', tools: ['events'] }];
  const { page, runner, store, id } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { const e = await g.use('example', 'events'); throw new Error('No picture for ' + e.events[0].title); } });`, { connectors, uses });
  store.allow(id, { looked: false, yes: [{ connector: 'example', made: 1, name: 'x', tools: ['events'] }] });
  await page.touch('tap'); await page.shows(/has a mistake/);
  assert.doesNotMatch(runner.fault(id).message, /Priya|picture/); assert.equal(runner.fault(id).line, 1);
});
test('two entries that mean the same connector are two questions, not more', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'calendar', tools: ['events'] }, { connector: 'todo', tools: ['todos'] }];
  const { page, store, id } = await opened(`app({ async start(g) { g.show('x'); const r = await Promise.all([g.use('calendar', 'events'), g.use('todo', 'todos')]); await g.use('calendar', 'events'); g.show('both ' + r.length); } });`, { connectors, uses });
  await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/both 2/);
  assert.deepEqual(store.allowed(id).yes.map((y) => y.tools), [['events', 'todos']]);
});
test('the microphone: only after a tap the app got, and no app holds the wearer by listening', async () => {
  const holds = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { for (let i = 0; i < 9; i++) { await g.listen('Say it'); } g.show('out'); } });`);
  await holds.page.touch('tap'); await holds.page.shows(/Listening/); await holds.page.touch('no'); await holds.page.shows(/out/);
  const swipe = await opened(`app({ start(g) { g.show('hi'); }, async down(g) { await g.listen('Say it'); } });`);
  await swipe.page.touch('down'); await swipe.page.shows(/Tap: talk/); assert.equal(swipe.page.view.hear, '');
});
test('the phone goes away: the model stops', async (t) => {
  let off = null; const clock = inHand(t);
  const { page } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { await g.ask('long'); } });`, { clock, write: ({ unless }) => new Promise((_, no) => { off = unless; unless.addEventListener('abort', () => no(new Error('stopped'))); }) });
  await page.touch('tap'); await until(() => off); await clock.pass(2500); assert.equal(off.aborted, false);
  await clock.pass(1600); assert.equal(off.aborted, true);
});
test("the glasses' own menu opens while an app listens: the microphone is off, and the app stays", async () => {
  const { runner, ctx, id, first } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('heard:' + await g.listen('Say it')); } });`);
  const p = phone(runner, ctx); p.tools.take({ kind: 'app', do: 'run', ...first });
  p.tools.tap(); await until(() => p.mic); p.tools.rest(); assert.equal(p.mic, null); await p.shows(/I stopped listening/); assert.equal(p.tools.open, 'app');
  p.tools.tap(); await p.shows(/heard:\n/);
});
test('a recording that got lost on the way is sent again', async () => {
  const { runner, ctx, id, first } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('heard ' + await g.listen('Say it')); } });`);
  const p = phone(runner, ctx); p.tools.take({ kind: 'app', do: 'run', ...first });
  p.tools.tap(); await until(() => p.mic); p.mic(new Uint8Array(Buffer.from('hello')));
  p.online = false; p.tools.tap(); await p.quiet(); p.online = true;
  p.wait(4000); p.tools.tick(); await p.shows(/heard hello/);
});
test('files that are damaged: the rule for cloud models stays, nothing half is put back, and the app can be deleted', () => {
  const dir = folder(), store = makeGlassStore(dir, { included: folder() }), id = store.save('', { name: 'A' }, 'one');
  assert.equal(store.allowed(id).looked, false);
  fs.writeFileSync(path.join(dir, id, 'allowed.json'), '{"loo'); assert.equal(store.allowed(id).looked, true);
  store.save(id, { name: 'B' }, 'two'); fs.writeFileSync(path.join(dir, id, 'before', fs.readdirSync(path.join(dir, id, 'before'))[0], 'about.json'), '');
  assert.throws(() => store.undo(id), /stays as it is/); assert.equal(store.code(id), 'two');
  fs.writeFileSync(path.join(dir, id, 'data.json'), '{"a":'); store.kept(id); store.keep(id, { b: 1 }); assert.equal(fs.readFileSync(path.join(dir, id, 'data.damaged.json'), 'utf8'), '{"a":');
  fs.writeFileSync(path.join(dir, id, 'about.json'), ''); assert.equal(store.list()[0].broken, true); store.remove(id); assert.equal(store.list().length, 0);
});
// ---- files another program holds, and damaged ones -----------------------------------------------------------------
/** While fn runs, files like this are there but cannot be opened, as when a virus scanner holds them. times: only that often. */
async function heldWhile(which, fn, times = Infinity) {
  const real = { readFileSync: fs.readFileSync, readdirSync: fs.readdirSync }; let n = 0;
  for (const [name, f] of Object.entries(real)) fs[name] = (file, ...more) => { if (which.test(String(file)) && n++ < times) throw Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' }); return f(file, ...more); };
  try { return await fn(); } finally { Object.assign(fs, real); }
}
const LISTS = `app({ start(g) { this.all = g.load('all', []); g.show('has ' + this.all.length); }, tap(g) { this.all.push('new'); g.save('all', this.all); g.show('has ' + this.all.length); } });`;
test('what an app kept is not written over when its file cannot be opened: it says so, and that is no mistake of the app', async () => {
  const dir = folder(), before = makeGlassStore(dir, { included: folder() }), id = before.save('', { name: 'My App', stays: false }, LISTS), file = path.join(dir, id, 'data.json');
  const all = Array.from({ length: 50 }, (_, i) => `entry ${i}`); before.keep(id, { all, second: 1 });
  let o;
  await heldWhile(/data\.json$/, async () => {
    o = await opened(LISTS, { dir, id });
    assert.match(o.page.text(), /could not be opened/); await o.page.touch('tap'); assert.match(o.page.text(), /could not be opened/, 'a tap tries again');
    assert.equal(o.runner.fault(id), null, 'nobody is offered a repair');
  });
  o.runner.flush(); assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { all, second: 1 });
  await o.page.touch('tap'); await o.page.shows(/has 50/); await o.page.touch('tap'); await o.page.shows(/has 51/); o.runner.close(o.page.view.id);
  assert.equal(before.kept(id).all.length, 51); assert.equal(before.kept(id).second, 1);
  await heldWhile(/data\.json$/, () => assert.equal(makeGlassStore(dir).kept(id).all.length, 51), 0);
});
test('a yes, the mark, the versions and the apps put away outlast files that cannot be opened for a moment', async () => {
  const dir = folder(), included = folder(), store = makeGlassStore(dir, { included }), id = store.save('', { name: 'A', stays: true }, 'one');
  for (const n of ['tea', 'pot']) { fs.mkdirSync(path.join(included, n)); fs.writeFileSync(path.join(included, n, 'about.json'), `{"kind":"glasses","name":"${n}"}`); fs.writeFileSync(path.join(included, n, 'app.js'), 'x'); }
  store.save(id, { name: 'A2', stays: false }, 'two'); store.allow(id, { looked: true, yes: [{ connector: 'c', tools: ['t'] }] }); store.remove('tea'); store.keep('pot', { a: 1 });
  const was = store.get(id), held = (e) => e.code === 'held' && /could not be opened/.test(e.message);
  await heldWhile(/hidden\.json$/, () => { assert.throws(() => store.remove('pot'), held); assert.deepEqual(store.list().map((a) => a.id), [id, 'pot'], 'the one put away stays away'); });
  assert.deepEqual([store.putAway(), store.kept('pot')], [['tea'], { a: 1 }], 'nothing was done by half');
  await heldWhile(/allowed\.json$/, () => { assert.throws(() => store.allowed(id), held); assert.deepEqual(store.mayUse(id), []); });
  assert.equal(store.allowed(id).yes.length, 1);
  await heldWhile(/about\.json$/, () => {
    assert.throws(() => store.save(id, { name: 'B', stays: false }, 'three'), held); assert.throws(() => store.stays(id), held); assert.throws(() => store.remove(id), held); assert.throws(() => store.undo(id), held);
    const [a] = store.list(); assert.deepEqual([a.id, a.broken], [id, true]); assert.doesNotMatch(`${a.name} ${a.about}`, /damaged|deleted/);
  });
  await heldWhile(/before$/, () => { assert.throws(() => store.save(id, { name: 'B', stays: false }, 'three'), held); });
  assert.deepEqual(store.get(id), was); assert.equal(store.code(id), 'two'); assert.equal(store.stays(id), true); assert.equal(fs.readdirSync(path.join(dir, id, 'before')).length, 1);
  assert.deepEqual(fs.readdirSync(path.join(dir, id)).filter((n) => /new$/.test(n)), []);
});
test('an app that uses a connector while its list of yeses cannot be opened: no yes is lost, and it is no mistake of the app', async () => {
  const uses = [{ connector: 'example', tools: ['events'] }], { page, runner, store, id } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('got ' + (await g.use('example', 'events')).events.length); } });`, { connectors: standInConnectors(), uses });
  await page.touch('tap'); await page.shows(/wants to look at/); await page.touch('tap'); await page.shows(/got \d/); const yes = store.allowed(id).yes; assert.equal(yes.length, 1);
  await heldWhile(/allowed\.json$/, async () => { await page.touch('tap'); await page.shows(/could not be opened/); });
  assert.equal(runner.fault(id), null); assert.deepEqual(store.allowed(id).yes, yes);
  await page.touch('tap'); await page.touch('tap'); await page.shows(/got \d/);
});
test('damaged files of an app: every copy of what it kept that may be of use stays, and a mark at the start of a file is no damage', () => {
  const dir = folder(), store = makeGlassStore(dir, { included: folder() }), id = store.save('', { name: 'A' }, 'one'), at = (f) => path.join(dir, id, f), data = (text) => { fs.writeFileSync(at('data.json'), text); return store.kept(id); };
  assert.deepEqual(data('\uFEFF{"a":1}'), { a: 1 });
  assert.deepEqual(data('{"all":["fifty entries"'), {}); assert.deepEqual(data('{"b'), {}); assert.deepEqual(data('["c"]'), {});
  assert.equal(fs.readFileSync(at('data.damaged.json'), 'utf8'), '{"all":["fifty entries"', 'the first copy is not written over'); assert.equal(fs.readFileSync(at('data.damaged.2.json'), 'utf8'), '["c"]', 'and a list by mistake is not thrown away');
  store.forgetKept(id); assert.deepEqual(fs.readdirSync(path.join(dir, id)).filter((n) => /data/.test(n)), []);
  fs.writeFileSync(at('allowed.json'), '[]'); assert.equal(store.allowed(id).looked, true);
  store.save(id, { name: 'B' }, 'two'); for (const f of ['about.json', 'before/000001/about.json']) fs.writeFileSync(at(f), `\uFEFF${fs.readFileSync(at(f), 'utf8')}`);
  assert.equal(store.get(id).name, 'B'); store.undo(id); assert.equal(store.get(id).name, 'A');
  for (const text of ['{}', '[]', 'null', '{"kind":"glasses"}']) { fs.writeFileSync(at('about.json'), text); assert.equal(store.list()[0]?.broken, true, text); }
});
test('an app with a damaged about.json comes back from its earlier version, with what it kept, and stays with the model on this computer', () => {
  const dir = folder(), store = makeGlassStore(dir, { included: folder() }), id = store.save('', { name: 'A', stays: false }, 'one'), about = path.join(dir, id, 'about.json');
  fs.writeFileSync(about, '{"ki'); assert.deepEqual([store.list()[0].canUndo, store.list()[0].about], [false, 'Its files cannot be read. It can only be deleted.']); assert.throws(() => store.undo(id), /no earlier version/);
  fs.writeFileSync(about, JSON.stringify({ kind: 'glasses', name: 'A', stays: false })); store.save(id, { name: 'B', stays: false }, 'two'); store.keep(id, { a: 1 });
  fs.writeFileSync(about, '{"ki'); const [a] = store.list(); assert.deepEqual([a.broken, a.canUndo], [true, true]); assert.doesNotMatch(a.about, /only be deleted/);
  store.keep(id, { a: 2 });
  store.undo(id); assert.deepEqual([store.get(id).name, store.code(id), store.kept(id), store.stays(id)], ['A', 'one', { a: 2 }, true]);
});
test('names: short ones have to fit, deleting takes no near miss, two of one name are asked about', () => {
  const apps = ['Water', 'Talking', 'Notes', 'Tea Notes', 'The Tea-Notes'].map((name, i) => ({ id: String(i), name }));
  for (const said of ['start later', 'run later', 'delete later', 'stop walking', 'show me votes', 'delete the t notes', 'open an app', 'Open the app store', 'launch a mobile app', 'launch a successful app', 'open a web app', '打开一个应用', '打开手机应用']) assert.equal(appWish(said, apps, { heard: true }), null, said);
  for (const said of ['open tea notes', 'delete tea notes']) assert.equal(appWish(said, apps, { heard: true }).do, 'several', said);
  for (const said of ['顯示我的應用', '我的应用程序', 'show my applications']) assert.equal(appWish(said, apps)?.do, 'list', said);
});
test('what a hurried model writes, continued: other names, a class, fences, import, state on g', async () => {
  const same = [
    'Here is your app:\n```js\napp({ start(g) { g.show("ok"); } });\n```\nEnjoy!', 'import { app } from "glasses";\nexport default app({ start(g) { g.show("ok"); } });',
    'app({ onStart() { g.show({ title: "T", text: "ok", footer: "f" }); } });', 'class A { constructor() { this.x = "ok"; } start(g) { g.n = this.x; g.show("T", g.n); } }\napp(A);',
    'app({ start(g) { g.show([{ title: "ok" }]); } });', 'app({ start(g) { g.show({ body: new Error("ok") }); } });', 'app({ start(g) { g.show("**ok**<br>"); } });',
  ];
  for (const r of await Promise.all(same.slice(0, 4).map((c) => box(c)))) { assert.deepEqual(r.failed, []); assert.equal(r.body.trim(), 'ok'); }
  for (const r of await Promise.all(same.slice(4).map((c) => box(c)))) assert.equal(r.body.trim(), 'ok');
  const time = await box(`app({ start(g) { const t = g.load('at'); g.show([t.getTime(), t - 5, t + 5, new Date(undefined).toLocaleTimeString()]); g.save('at', { deep: [new Date(7)] }); } });`, { kept: { at: { $time: 1000 } } });
  assert.equal(time.body, '1000\n995\n1005\nInvalid Date'); assert.equal(time.save[0].get('at'), '{"deep":[{"$time":7}]}');
  const late = await box(`app({ start(g) { try { g.remind(g.now() - 3600000, 'x'); } catch (e) { g.show(e.message); } g.remind(600000, 'y'); } });`);
  assert.match(late.body, /already over/); assert.ok(Math.abs(late.remind[0].at - Date.now() - 600000) < 5000);
});
test('a long list with a chosen line: the page follows it, and swipes go to the app', async () => {
  const { page } = await opened(`app({ start(g) { this.at = 0; this.draw(g); }, draw(g) { g.show(Array.from({ length: 12 }, (_, i) => (i === this.at ? '> ' : '  ') + 'item' + i)); }, up(g) { this.at--; this.draw(g); }, down(g) { this.at++; this.draw(g); } });`);
  for (let i = 1; i < 12; i++) { await page.touch('down'); assert.match(page.text(), new RegExp(`> item${i}\\n`)); }
});
test('a tap while the app still waits for what it needs to begin is not passed on', async () => {
  let answer; const { page } = await opened(`app({ async start(g) { g.show('One moment...'); this.a = await g.ask('x'); g.show(this.a); }, tap(g) { g.show(this.a.toUpperCase()); } });`, { write: () => new Promise((r) => { answer = r; }) });
  await until(() => answer); await page.touch('tap'); assert.match(page.text(), /One moment/); answer('fine'); await page.shows(/^My App\n\nfine/); await page.touch('tap'); assert.match(page.text(), /FINE/);
});
test('the trial finds what only goes wrong for the wearer, and says what to write instead', async () => {
  for (const [code, want] of [
    ["app({ start(g) { const l = g.load('l'); g.show(l ? l.foo.bar : 'x'); }, tap(g) { g.save('l', { a: 1 }); } });", /opened again/],
    ["app({ start(g) { g.show('n: ' + undefined); } });", /undefined/], ["app({ start(g) { g.show('Loading...'); this.load(g); }, async load(g) { await null; nothing(); } });", /still says/],
    ["app({ begin(g) { g.show('x'); }, touch() {} });", /no start\(g\)\. It has: begin, touch/], ["app({ start(g) { g.show(g.ask('x')); } });", /write "await"/], ["app({ async start(g) { g.show('x'); await g.ask({ q: 1 }); } });", /\[object/],
    ["app({ start(g) { g.speak('x'); } });", /g\.speak does not exist/], ["app({ start(g) { localStorage.setItem('a', 1); } });", /g\.save/], ["app({ start(g) { fetch('x'); } });", /no network/],
    ["app({ start(g) { this.draw(); }, draw(g) {\n g.show('x'); } });", /g is missing/], ["app({ start(g) { const a = await g.ask('x'); g.show(a); } });", /async function/],
  ]) { const r = await tryApp({ code }); assert.equal(r.ok, false, code); assert.match(r.error, want); }
  const about = { name: 'A', uses: [{ connector: 'example', tools: ['add'] }] };
  assert.match((await tryApp({ code: '', about, tools: { example: ['todos', 'finish_todo'] } })).error, /no tool "add"\. It has: todos, finish_todo/);
});

// ---- what a sentence asks for -----------------------------------------------------------------------------------
const APPS = ['Next Up', 'Tea Notes', 'Tick Off', '2048', '喝水记录'].map((name, i) => ({ id: String(i), name }));
test('opening, listing, closing and deleting by voice', () => {
  for (const [said, want] of [['Open Next Up.', 'open Next Up'], ['open nextup', 'open Next Up'], ['Please open the Next Up app', 'open Next Up'], ['Can you open next up, please?', 'open Next Up'], ['launch tea notes', 'open Tea Notes'], ['start the app Tick Off', 'open Tick Off'], ['Open 2048', 'open 2048'],
    ['show me next up', 'open Next Up'], ['Delete the app Next Up', 'delete Next Up'], ['delete tea notes', 'delete Tea Notes'], ['close next up', 'close Next Up'], ['打开喝水记录。', 'open 喝水记录'], ['帮我打开喝水记录应用', 'open 喝水记录'], ['删除喝水记录', 'delete 喝水记录'], ['把喝水记录删掉', 'delete 喝水记录']]) {
    const w = appWish(said, APPS); assert.equal(w && `${w.do} ${w.app?.name}`, want, said);
  }
  for (const said of ['Show my apps', 'What apps do I have?', 'list my apps', 'open my apps', 'my apps', '我有哪些应用？', '打开我的应用']) assert.equal(appWish(said, APPS)?.do, 'list', said);
  assert.deepEqual(appWish('open the pizza app', APPS), { do: 'none', said: 'pizza' });
  assert.equal(appWish('Open tea note.', APPS, { heard: true })?.app.name, 'Tea Notes');
  assert.equal(appWish('Open tea note.', APPS)?.app, undefined);
  assert.equal(named([{ name: 'Tea Notes' }, { name: 'Tea Votes' }], 'tea motes', { heard: true }), null, 'two that are as near: neither');
});
test('ordinary questions stay questions', () => {
  const drawn = ['Friend Sky', 'Look Up', 'Spin It', 'Score', 'Three Cards'].map((name, i) => ({ id: String(i), name }));
  for (const [said, want] of [['Open Friends Guy.', 'Friend Sky'], ['open lock up', 'Look Up'], ['open spin eat', 'Spin It'], ['open the store', undefined], ['open three card', 'Three Cards'], ['show friends guy', undefined]]) assert.equal(appWish(said, drawn, { heard: true })?.app?.name, want, said);
  assert.equal(appWish('Open Friends Guy', drawn), null, 'typed: letter by letter');
  for (const said of ['What is next up on the agenda?', 'Open question: is the moon hollow?', 'How do I open a jar?', 'start a timer for five minutes', 'Start an app business, how?', 'how do I delete an app on my phone', 'open the window', 'run a mile', 'show me how tea is made', 'play something', 'Delete that.', 'stop', 'close', 'open',
    'What apps are good for running?', 'Is there an app for that?', 'remove the second sentence', 'show my list', 'Go to sleep', 'open an account', '打开窗户', '关闭', '应用是什么', '怎么打开应用', '删除刚才说的']) assert.equal(appWish(said, APPS, { heard: true }), null, said);
  for (const said of ['open Next Up', 'show my apps']) assert.equal(appRequest(said), null, said);
});

test('the names of the apps that come with CanUEven, as the speech recognition wrote them', async () => {
  // what both speech models made of "Open <name>" and 打开<name>, said by computer voices
  const dir = path.join(here, '../glassapps/included'), apps = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'about.json'))).map((id) => ({ id, ...JSON.parse(fs.readFileSync(path.join(dir, id, 'about.json'), 'utf8')) }));
  const wish = (said) => { const w = appWish(said, apps, { heard: true }); return w && (w.app?.id ?? `${w.apps?.map((a) => a.id)}?`); };
  for (const [said, id] of [['Open focus 3.', 'focus-tree'], ['Open, look up.', 'look-up'], ['Open mindd readerer.', 'mind-reader'], ['打开专注书。', 'focus-tree'], ['打开转注术。', 'focus-tree'], ['打开近日卡片。', 'day-board'], ['我们打开你说我话。', 'draw-this'],
    ['打开2小时计划。', 'two-hour-plan'], ['打开3张牌', 'three-cards'], ['打开发言实践。', 'fair-talk'], ['打开我的异骤。', 'my-week'], ['显示我的一周。', 'my-week'], ['打开几分版', 'score'], ['我们打开会议管家', 'meeting-pilot']]) assert.equal(wish(said), id, said);
  // not sure enough to open: the wearer is asked with a tap
  for (const [said, id] of [['Open dead board.', 'day-board'], ['Open Fran Sky.', 'friend-sky'], ['Open Droll This.', 'draw-this'], ['Open Fo tree.', 'focus-tree'], ['Open Meet pilott.', 'meeting-pilot'], ['Open scorere.', 'score'], ['打开工作时程', 'work-bars']]) assert.equal(wish(said), `${id}?`, said);
  for (const said of ['Open the window', 'What is a time blossom?', 'open the last tin of tuna', 'open the last tin', 'open the premises', 'open a store', 'open the timeline', 'open the dashboard', 'open the keyboard', 'open the calendar', 'open my email', 'open the cup', 'open a time zone map', 'show friends guy', 'show me the text meeting',
    '打开窗户', '打开计划', '打开上一首', '打开三张票', '打开两张牌', '打开我的一天', '打开下周会议', '打开朋友圈', '打开朋友新闻', '打开读新闻', '打开一起上课', '打开积分', '显示今天的日程', '显示天气', '我们打开窗户']) assert.equal(wish(said), null, said);
  assert.equal(appWish('Open focus 3', apps), null, 'typed: letter by letter'); assert.equal(appWish('删除专注书', apps, { heard: true })?.app, undefined, 'deleting takes the name as it is');
});

// ---- the phone ------------------------------------------------------------------------------------------------------
/** The page's tools with the runner behind them, as over the network. */
function phone(runner = null, ctx = null, { mic = true, voice } = {}) {
  const it = { shown: '', mic: null, clock: Date.now(), online: true, said: [], sending: 0 };           // its clock goes on only by wait()
  const route = {
    'app-open': (b) => runner.open(b.id, { lang: 'en', ctx }), 'app-touch': (b) => runner.touch(b.s, b, ctx), 'app-close': async (b) => runner.close(b.s), 'app-due': async (b) => runner.due(b.id, ctx),
    'app-sound': (b) => runner.sound(b.s, { hear: b.hear, why: b.why, words: b.words, sound: b.sound ? Buffer.from(b.sound, 'base64') : null }, ctx),
  };
  const wire = async (fn) => { if (!it.online) throw new Error("Can't reach the computer."); return structuredClone(await fn()); };
  /** For all but a look, which waits for the next screen. */
  const sent = async (fn) => { it.sending++; try { return await wire(fn); } finally { it.sending--; } };
  it.tools = makeTools({
    draw: (t) => { it.shown = t; }, say: (t) => { it.said.push(t); }, home: (t) => { it.shown = t || 'HOME'; }, current: () => it.shown, now: () => it.clock, free: () => true,
    get: (name) => { const q = new URL(`http://x/${name}`); return q.pathname === '/app-reminders' ? sent(() => ({ reminders: runner.reminders() })) : wire(() => runner.look(q.searchParams.get('s'), q.searchParams.get('n'), ctx)); },
    post: (name, body) => sent(() => route[name](body)),
    hear: async (fn) => { if (!mic) return false; it.mic = fn; return true; }, deaf: () => { it.mic = null; }, ...(voice ? { voice } : {}),
  });
  it.shows = (re) => until(() => re.test(it.shown)); it.wait = (ms) => { it.clock += ms; };
  /** All that was sent is answered, and the page has done what follows from it. */
  it.quiet = async () => { await until(() => !it.sending); await breath(); };
  phones.push(it);
  return it;
}
test('on the phone: open, touch, speak, answer a question, close', async () => {
  const { runner, ctx, id, first } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('heard ' + await g.listen('Say it')); }, async down(g) { await g.use('example', 'events').then(() => g.show('read'), (e) => g.show(e.code)); }, up(g) { g.close(); } });`, { connectors: standInConnectors(), uses: [{ connector: 'example', tools: ['events'] }] });
  const p = phone(runner, ctx);
  p.tools.take({ kind: 'app', do: 'run', ...first }); assert.match(p.shown, /hi/);
  p.tools.tap(); await p.shows(/Listening/); await until(() => p.mic); p.mic(new Uint8Array(Buffer.from('hel'))); p.mic(new Uint8Array(Buffer.from('lo')));
  p.tools.tap(); assert.equal(p.mic, null); await p.shows(/heard hello/); assert.equal(p.mic, null, 'the microphone stays off');
  p.tools.tap(); await until(() => p.mic); p.tools.close(); assert.equal(p.mic, null); await p.shows(/heard\n/);                 // a double tap throws the recording away
  p.tools.down(); await p.shows(/wants to look at/); p.wait(1000); p.tools.close(); await p.shows(/said-no/); assert.equal(p.tools.open, 'app');
  p.tools.up(); await p.shows(/HOME/); assert.equal(p.tools.open, '');
  p.tools.take({ kind: 'app', do: 'run', ...await runner.open(id, { lang: 'en', ctx }) }); const open = runner.openNow().length;
  p.tools.close(); assert.equal(p.shown, 'HOME'); await until(() => runner.openNow().length === open - 1);
});
test('on the phone: a reminder made somewhere else rings on a page that was already open', async () => {
  const { runner, ctx, id } = await opened(`app({ start(g) { g.show('ok'); }, tap(g) { g.remind(g.now() + 3600000, 'water'); g.show('set'); } });`);
  const p = phone(runner, ctx); p.tools.tick();                                                   // nothing to come yet
  const other = await runner.open(id, { lang: 'en', ctx }); await runner.touch(other.view.id, { what: 'tap', n: other.view.n, seen: 5000 }, ctx);
  await until(() => runner.reminders()[0]);
  p.wait(61000); p.tools.tick(); await p.quiet();
  p.wait(3600000); await until(() => { p.tools.tick(); return /water/.test(p.shown); });
});
test('on the phone: a screen reader hears the screen that a tap led to, not the one before it', async () => {
  const { runner, ctx, id, first } = await opened(`app({ start(g) { g.show('first'); }, tap(g) { g.show('second'); } });`);
  const p = phone(runner, ctx); p.tools.take({ kind: 'app', do: 'run', ...first });
  p.said.length = 0; p.tools.tap(); await p.shows(/second/);
  assert.match(p.said.at(-1) ?? '', /second/); assert.ok(p.said.every((x) => !/first/.test(x)), p.said.join(' | '));
});
test('adding a to-do is asked in one sentence, with the words and the day', async () => {
  const connectors = standInConnectors(), uses = [{ connector: 'todos', tools: ['add_todo'] }];
  const { page } = await opened(`app({ start(g) { g.show('here'); }, async tap(g) { await g.use('todos', 'add_todo', { text: 'Buy tea', due: '2099-12-25' }).catch(() => {}); g.show('over'); } });`, { connectors, uses });
  await page.shows(/here/); await page.touch('tap'); await page.shows(/wants to use/); await page.touch('tap');
  await page.shows(/add this to your to-do list \([^]*\)\?\n+Buy tea\n+Due: Friday,? 25 December 2099/); await page.touch('no'); await page.shows(/over/);
});
test('on the phone: a touch whose result is on the display is not said to be lost, though its own answer was', async () => {
  let at = 1e12, n = 1, lose, held = []; let screen = ''; const view = () => ({ id: 's', n, lines: ['Counter', '', `${n} today`, '', 'Tap: one more'] }), soon = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
  const tools = makeTools({ draw: (t) => { screen = t; }, now: () => at, get: (name) => (!name.startsWith('app-look') ? Promise.resolve({}) : Number(new URL(`http://x/${name}`).searchParams.get('n')) === n ? new Promise((r) => held.push(r)) : Promise.resolve(view())),
    post: (name) => { if (name !== 'app-touch') return Promise.resolve({}); n++; for (const r of held.splice(0)) r(view()); return new Promise((_, no) => { lose = () => no(new Error('lost')); }); } });
  const pass = async (s) => { for (let i = 0; i < s; i++) { at += 1000; tools.tick(); await soon(); } };
  tools.take({ kind: 'app', do: 'run', app: { id: 'c', name: 'Counter' }, lang: 'en', view: view() }); await pass(2);
  tools.tap(); await soon(); assert.match(screen, /2 today/); lose(); await soon(); await pass(1); assert.match(screen, /2 today/); assert.match(screen, /Tap: one more$/, 'nor asked about');
});
test('how to leave a drawn app is said until the wearer has done it twice', () => {
  let known = false, picture; const done = [], view = { id: 's', n: 1, lines: ['x'], picture: { shapes: [], bottom: 'Tap: more', words: 'x' } };
  const tools = makeTools({ draw: (t, full, p) => { picture = p; }, get: async () => ({}), post: async () => ({}), closing: { known: () => known, done: () => { done.push(1); } } });
  const run = () => tools.take({ kind: 'app', do: 'run', app: { id: 'a', name: 'A' }, view: structuredClone(view) });
  run(); assert.match(picture.bottom, /^Tap: more {3,}Double tap: close$/); tools.close(); assert.equal(done.length, 1);
  known = true; run(); assert.equal(picture.bottom, 'Tap: more'); tools.close();
});
test('on the phone: another screen switches the microphone off, and the app is back after it; no microphone is said', async () => {
  const { runner, ctx, id, first } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('heard ' + await g.listen('Say it')); } });`);
  const p = phone(runner, ctx); p.tools.take({ kind: 'app', do: 'run', ...first });
  p.tools.tap(); await until(() => p.mic); const before = runner.openNow().length;
  p.tools.away(); assert.equal(p.mic, null); assert.equal(p.tools.waiting, true); assert.equal(runner.openNow().length, before);
  assert.equal(p.tools.goBack(), true); await p.shows(/heard/); assert.equal(p.mic, null, 'and it stays off'); p.tools.close(); await until(() => runner.openNow().length === before - 1);
  const q = phone(runner, ctx, { mic: false }); q.tools.take({ kind: 'app', do: 'run', ...await runner.open(id, { lang: 'en', ctx }) });
  q.tools.tap(); await q.shows(/microphone did not start/);
});
test('on a page without a microphone the box answers an app that listens: what is typed is what was heard', async () => {
  const { runner, ctx, id, first } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('heard ' + (await g.listen('Say the task') || 'nothing')); } });`);
  const p = phone(runner, ctx, { mic: false, voice: () => false }); p.tools.take({ kind: 'app', do: 'run', ...first });
  await p.shows(/hi/); assert.equal(p.tools.wantsWords, false); assert.equal(p.tools.typed('Why is the sky blue?'), null, 'nothing listens: a question');
  p.tools.tap(); await p.shows(/Type it in the box below/); assert.match(p.shown, /Say the task/); assert.doesNotMatch(p.shown, /microphone|Listening/); assert.equal(p.tools.wantsWords, true);
  p.tools.tap(); await p.quiet(); assert.match(p.shown, /Type it in the box/, 'a tap does not end it: nothing was typed yet');
  assert.equal(p.tools.typed('buy tea'), true); await p.shows(/heard buy tea/); assert.equal(p.tools.wantsWords, false);
  p.tools.tap(); await p.shows(/Type it in the box/); p.tools.close(); await p.shows(/heard nothing/); assert.equal(p.tools.open, 'app', 'a double tap skips it');
});
test('on the phone: with a microphone too, the box answers an app that listens: not everybody can speak', async () => {
  const { runner, ctx, id, first } = await opened(`app({ start(g) { g.show('hi'); }, async tap(g) { g.show('heard ' + (await g.listen('Say the amount') || 'nothing')); } });`);
  const p = phone(runner, ctx); p.tools.take({ kind: 'app', do: 'run', ...first });
  // typed and sent while the microphone is on: it goes off, and only the typed words reach the app
  p.tools.tap(); await until(() => p.mic); p.mic(new Uint8Array(Buffer.from('noise'))); assert.equal(p.tools.wantsWords, true);
  assert.equal(p.tools.typed('twelve'), true); assert.equal(p.mic, null); await p.shows(/heard twelve/); assert.equal(p.tools.wantsWords, false);
  // the first key switches the microphone off: typing may take longer than speaking
  p.tools.tap(); await until(() => p.mic); p.tools.typing(); assert.equal(p.mic, null); await p.shows(/Type it in the box below/);
  p.tools.tap(); await p.quiet(); assert.match(p.shown, /Type it in the box/); assert.equal(p.tools.wantsWords, true);
  p.tools.typing(); assert.equal(p.tools.typed('thirteen'), true); await p.shows(/heard thirteen/);
});
test('on the phone: the computer goes away and comes back, and a forgotten app opens again', async () => {
  const { runner, ctx, id, first } = await opened(`app({ start(g) { this.n = 0; g.show('fresh'); }, tap(g) { g.show('n ' + ++this.n); } });`);
  const p = phone(runner, ctx); p.tools.take({ kind: 'app', do: 'run', ...first });
  p.online = false; p.tools.tap(); await p.quiet(); p.tools.tap(); await p.shows(/does not answer|reach the computer/);
  p.online = true; p.tools.tap(); await p.shows(/fresh/);
  runner.close(first.view.id);                                                                      // as after a restart of CanUEven: look answers closed, which closes it here
  await p.shows(/HOME/);
  const again = await runner.open(id, { lang: 'en', ctx }); p.tools.take({ kind: 'app', do: 'run', app: again.app, view: { ...again.view, id: 'unknown' } });
  const were = runner.openNow().length; p.tools.tap(); await until(() => runner.openNow().length > were); await p.quiet(); await p.shows(/fresh/);
});
/** A page with an app open, and a computer that answers a look as the real one does: at once when the page has not seen the screen, else with the next change. */
function counting({ lang = 'en', picture } = {}) {
  const g = { clock: 1e12, on: '', bottom: '', n: 1, away: false, noTouch: false, touches: 0 }, held = [];
  const view = () => ({ id: 's', n: g.n, lines: ['Counter', '', `${g.n} today`, '', 'Tap: one more'], ...(picture ? { picture: { shapes: [], words: `${g.n} today`, bottom: 'Tap: one more' } } : {}) }), no = () => new Error("Can't reach the computer.");
  g.cut = () => { g.away = true; for (const h of held.splice(0)) h.no(no()); };
  g.tools = makeTools({ draw: (t, full, p) => { g.on = t; g.bottom = p?.bottom ?? t.split('\n').at(-1); }, home: () => { g.on = 'HOME'; }, now: () => g.clock, closing: { known: () => true, done() {} },
    get: (name) => { if (!name.startsWith('app-look')) return Promise.resolve({}); if (g.away) return Promise.reject(no()); return Number(new URL(`http://x/${name}`).searchParams.get('n')) === g.n ? new Promise((ok, bad) => { held.push({ no: bad }); }) : Promise.resolve(view()); },
    post: async (name) => { if (g.away || (g.noTouch && name === 'app-touch')) throw no(); if (name === 'app-touch') { g.touches++; g.n++; } return view(); } });
  g.pass = async (s) => { for (let i = 0; i < s; i++) { g.clock += 1000; g.tools.tick(); await new Promise((r) => { setImmediate(r); }); } };
  g.tap = async () => { g.tools.tap(); await g.pass(0); await new Promise((r) => { setImmediate(r); }); };
  g.tools.take({ kind: 'app', do: 'run', app: { id: 'a', name: 'Counter' }, lang, view: view() });
  return g;
}
test('on the phone: after a gap the open app is back within seconds, without a tap', async () => {
  const g = counting(); await g.pass(1); await g.tap(); assert.match(g.on, /2 today/);
  g.cut(); await g.pass(5); assert.match(g.on, /does not answer|reach the computer/); g.away = false; await g.pass(5); assert.match(g.on, /2 today/);
});
test('on the phone: a touch whose answer did not come is asked about for a moment, and is not sent again by itself', async () => {
  for (const [lang, says] of [['en', /^Did that arrive\? Look first\.$/], ['zh', /^刚才那一下收到了吗？先看一下。$/], ['zh-Hant', /^剛才那一下收到了嗎？先看一下。$/]]) for (const picture of [false, true]) {
    const g = counting({ lang, picture }); await g.pass(1);
    g.noTouch = true; await g.tap(); assert.match(g.on, /1 today/, 'the screen stays'); assert.match(g.bottom, says); assert.ok(widthOf(g.bottom) <= LINE_WIDTH);
    g.noTouch = false; await g.pass(5); assert.equal(g.bottom, 'Tap: one more'); assert.equal(g.touches, 0);
    await g.tap(); assert.match(g.on, /2 today/); assert.equal(g.bottom, 'Tap: one more'); assert.equal(g.touches, 1);
  }
});
test('on the phone: an app\'s reminder whose words got lost on the way is asked for again, and comes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let clock = 1e12, on = '', asked = 0;
  const tools = makeTools({ draw: (x) => { on = x; }, now: () => clock, get: async () => ({ reminders: [{ id: 'r', in: 3000 }] }),
    post: (name, body, signal) => (name !== 'app-due' ? Promise.resolve({}) : asked++ ? Promise.resolve({ name: 'Water', text: 'Drink a glass', lang: 'en' }) : new Promise((_, no) => { signal?.addEventListener('abort', () => no(new Error('The computer took too long.'))); })) });
  for (let i = 0; i < 30; i++) { clock += 1000; t.mock.timers.tick(1000); tools.tick(); await new Promise((r) => { setImmediate(r); }); }
  assert.match(on, /Drink a glass/);
});
test('on the phone: the list, a reminder over an app, and deleting', async () => {
  const { runner, ctx, id } = await opened(`app({ start(g) { g.remind(g.now() + 60000, 'Tea is ready'); g.show('hi'); } });`);
  const p = phone(runner, ctx);
  p.tools.take({ kind: 'app', do: 'list', apps: [{ id: 'x', name: 'Other', about: 'one' }, { id, name: 'My App', about: 'two' }] });
  assert.match(p.shown, /> Other[^]*one/); p.tools.down(); assert.match(p.shown, /> My App[^]*two/); p.tools.tap(); await p.shows(/hi/);
  p.tools.tick(); p.wait(70000); p.tools.tick(); await p.shows(/Tea is ready/); p.wait(1000); p.tools.tap(); await p.shows(/hi/);
  p.tools.take({ kind: 'app', do: 'ready', app: { id, name: 'My App', about: 'two' } }); assert.match(p.shown, /"My App" is ready/); p.wait(1000); p.tools.tap(); await p.shows(/hi/);
});
test('on the phone: a reminder comes also when the app that set it closed itself, or was closed at once', async () => {
  const { runner, ctx, id } = await opened(`app({ start(g) { g.show('hi'); }, tap(g) { g.remind(g.now() + 60000, 'Tea is ready'); g.close(); }, down(g) { g.remind(g.now() + 60000, 'Tea is cold'); } });`);
  for (const [touch, says] of [['tap', /Tea is ready/], ['down', /Tea is cold/]]) {
    const p = phone(runner, ctx); p.tools.tick(); p.tools.take({ kind: 'app', do: 'run', ...await runner.open(id, { lang: 'en', ctx }) }); await p.shows(/hi/); await p.quiet();
    p.tools[touch](); if (touch === 'down') { for (let i = 0; i < 99 && !p.sending; i++) await null; assert.equal(p.sending, 1); p.tools.close(); }           // the touch is on its way, its answer is not here yet
    await until(() => runner.reminders().length === 1); await p.shows(/HOME/); await until(() => runner.openNow().every((o) => o.session === 'none' || o.app !== id) || runner.openNow().length === 1); await p.quiet();
    p.wait(70000); p.tools.tick(); await p.shows(says); p.wait(1000); p.tools.tap(); runner.forgetReminders();
  }
});
// A touch and then the close at once. The box's words are held back (not slowed by load), so this does not depend on speed.
test('a touch sent before the close is still carried out: its reminder and what it keeps are not lost', async (t) => {
  const code = `app({ start(g) { g.show('hi'); }, tap(g) { g.remind(g.now() + 60000, 'Tea is ready'); g.close(); }, down(g) { g.save('n', 1); g.remind(g.now() + 60000, 'Tea is cold'); g.home('tea', g.now() + 60000); } });`;
  const { store, runner, ctx, id, page } = await opened(code);
  await page.shows(/hi/); await still();
  const holdBox = () => {
    const emit = Worker.prototype.emit, held = [];
    const mock = t.mock.method(Worker.prototype, 'emit', function hold(name, ...a) { if (name !== 'message') return emit.call(this, name, ...a); held.push(() => emit.call(this, name, ...a)); return true; });
    return { held, release() { mock.mock.restore(); held.splice(0).forEach((f) => f()); } };
  };
  // closed before the box has even been told of the touch, and again when the box has done it but its words are on the way
  for (const told of [false, true]) {
    const s = (await runner.open(id, { lang: 'en', ctx })).view.id; await still();
    const box = holdBox(), touched = runner.touch(s, { what: 'down', n: 0 }, ctx);
    if (told) await until(() => box.held.length);
    const closed = runner.close(s);
    assert.equal(runner.openNow().some((o) => o.session === s), false, 'gone for everyone at once');
    await until(() => box.held.length); box.release();
    assert.equal((await touched).closed, true);
    const left = await closed;                                                    // what the page is told with the answer to its close
    assert.equal(runner.reminders().length, 1, told ? 'done, words on their way' : 'not yet told'); assert.deepEqual(store.kept(id), { n: 1 });
    assert.equal(left.reminders.length, 1); assert.equal(left.home.text, 'tea');
    runner.forgetReminders();
  }
  // on the page, with the touch answered before the box was through: the answer to the close brings the reminder
  const p = phone(runner, ctx); p.tools.tick(); p.tools.take({ kind: 'app', do: 'run', ...await runner.open(id, { lang: 'en', ctx }) }); await p.shows(/hi/); await p.quiet(); await still();
  const clock = inHand(t), slow = holdBox(); p.tools.down(); await until(() => slow.held.length); assert.equal(p.sending, 1); await clock.pass(600, { hung: 1 }); await p.quiet(); clock.free();
  const open = runner.openNow().length; p.tools.close(); await until(() => runner.openNow().length < open); await breath(); slow.release();
  await until(() => runner.reminders().length === 1); await p.quiet(); p.wait(70000); p.tools.tick(); await p.shows(/Tea is cold/); p.wait(1000); p.tools.tap(); runner.forgetReminders();
  // an app that is deleted leaves nothing behind, also while such a touch is on its way
  const s = (await runner.open(id, { lang: 'en', ctx })).view.id; await still();
  const box = holdBox(), touched = runner.touch(s, { what: 'down', n: 0 }, ctx); await until(() => box.held.length);
  const closed = runner.close(s); runner.drop(id); box.release(); await touched; await closed; await still();
  assert.deepEqual(runner.reminders(), []);
});
test('an app that sets a reminder and closes itself keeps it also for Traditional characters', async () => {
  let late = null;
  const { runner, ctx, id } = await opened(`app({ start(g) { g.show('hi'); }, tap(g) { g.remind(g.now() + 60000, 'Tea'); g.close(); } });`);
  const slowly = { ...ctx, script: async (x) => { if (late) await until(late); return x; } };         // the other letters are there only when the app is already closed
  const s = (await runner.open(id, { lang: 'zh-Hant', ctx: slowly })).view.id; await still();
  late = () => !runner.openNow().some((o) => o.session === s);
  const v = await runner.touch(s, { what: 'tap', n: 0 }, slowly);
  assert.equal(v.closed, true); assert.equal(v.reminders.length, 1);
});
test('the list on the glasses: the ones for fun have a heading of their own', async () => {
  const p = phone();                                                // the page alone: no app is opened
  for (const [lang, work, fun] of [['en', /^Your apps/, /^With friends, and for fun/], ['zh', /^你的应用/, /^和朋友一起玩/], ['zh-Hant', /^你的應用/, /^和朋友一起玩/]]) {
    p.tools.take({ kind: 'app', do: 'list', lang, apps: [{ id: 'two-hour-plan', name: 'Time Plan', about: 'one' }, { id: 'score', name: 'Score', about: 'two', fun: true }] });
    assert.match(p.shown, work); p.tools.down(); assert.match(p.shown, fun); assert.match(p.shown, /> Score/);
  }
});
test('the list on the glasses: nineteen apps in two steps, at most six touches to any, and the last used at once', async () => {
  const p = phone();                                                // the page alone: no app is opened
  const ids = ['two-hour-plan', 'work-bars', 'my-week', 'fair-talk', 'next-meeting', 'meeting-pilot', 'day-board', 'promises', 'focus-tree', 'habits', 'last-time', 'ready-together', 'friend-sky', 'score', 'spin-it', 'draw-this', 'three-cards', 'mind-reader', 'look-up'];
  const apps = ids.map((id, i) => ({ id, name: `App ${i + 1}`, about: `about ${i + 1}`, ...(i >= 12 ? { fun: true } : {}) }));
  const list = (more = {}, l = apps) => p.tools.take({ kind: 'app', do: 'list', apps: l, ...more });
  const chosen = () => p.shown.split('\n').find((x) => x.startsWith('> '))?.slice(2);
  list(); assert.match(p.shown, /^Your apps\n> Work\n {4}Your day\n {4}Friends and fun\n/); assert.match(p.shown, /App 1, App 2[^]*Tap: open {3}Swipe: move {3}Double tap: close$/);
  // every app is reached, and counted: the fewest swipes to the group and in it, and two taps
  const reach = new Map();
  for (const group of [0, 1, 2]) {
    for (let k = 0; k < 7; k++) for (const [way, n] of [['down', k], ['up', k]]) {
      list(); for (let g = 0; g < group; g++) p.tools.down(); p.tools.tap(); for (let i = 0; i < n; i++) p.tools[way]();
      const name = chosen(), touches = Math.min(group, 3 - group) + 1 + n + 1;
      if (!reach.has(name) || reach.get(name) > touches) reach.set(name, touches);
    }
  }
  assert.deepEqual([1, 6, 13, 19].map((i) => reach.get(`App ${i}`)), [2, 3, 3, 4]); assert.equal(reach.size, 19); assert.ok(Math.max(...reach.values()) <= 6);
  // one step back from a group is the front, on the group one came from; a second one closes
  list(); p.tools.down(); p.tools.tap(); assert.match(p.shown, /^Your apps: Your day {3}1\/6\n> App 7\n/); assert.match(p.shown, /Double tap: back$/);
  p.tools.close(); assert.equal(chosen(), 'Your day'); p.tools.close(); assert.equal(p.shown, 'HOME');
  // the last used stand in front, the one before them under them; the person's own group comes first
  const mine = [{ id: 'aaaaaaaaaaaa', name: 'Mine', about: 'm', own: true }, { id: 'bbbbbbbbbbbb', name: 'Mine too', about: 'm', own: true }, ...apps.map((a, i) => ({ ...a, ...(i === 12 ? { used: 1 } : i === 1 ? { used: 2 } : {}) }))];
  list({}, mine); assert.match(p.shown, /^Your apps {3}1\/6\n> App 13\n {4}App 2\n {4}Yours\n {4}Work\n {4}Your day\n {4}Friends and fun\n/);
  p.tools.down(); p.tools.down(); p.tools.tap(); assert.match(p.shown, /> Mine\n {4}Mine too/);
  for (const [lang, says] of [['zh', /> 工作[^]*日常[^]*朋友和娱乐[^]*点两下：关闭/], ['zh-Hant', /> 工作[^]*日常[^]*朋友和娛樂[^]*點兩下：關閉/]]) { list({ lang }); assert.match(p.shown, says); }
  // one app, two, and sixty of which most are the person's own: the chosen one is always in sight, and nine lines are the most
  list({}, apps.slice(0, 1)); assert.equal(p.shown, 'Your apps\n> App 1\nabout 1\nTap: open   Double tap: close');
  list({}, apps.slice(0, 2)); assert.match(p.shown, /> App 1\n {4}App 2\nabout 1\nTap: open {3}Swipe: move/);
  const many = [...Array.from({ length: 41 }, (_, i) => ({ id: `own${i}`, name: `一个名字很长很长很长很长的应用 ${i + 1}`, about: '很长的说明'.repeat(30), own: true })), ...apps];
  list({ lang: 'zh' }, many); p.tools.tap();
  for (let i = 0; i < 41; i++) { const lines = p.shown.split('\n'); assert.ok(lines.length <= LINES && lines.every((l) => widthOf(l) <= LINE_WIDTH), p.shown); assert.match(chosen(), new RegExp(`${i + 1}$|\\.\\.\\.$`)); p.tools.down(); }
});
test('"only over an encrypted connection" holds for what an app kept: not shown on plain Wi-Fi, also not in a reminder', async () => {
  const stand = standInConnectors(); let only = false;
  const connectors = { ...stand, list: stand.list, mayShow({ encrypted }) { if (only && !encrypted) throw Object.assign(new Error('only encrypted'), { code: 'not-encrypted' }); } };
  const uses = [{ connector: 'example', tools: ['events'] }];
  const code = `app({ async start(g) { const had = g.load('d'); if (had) { g.show('kept ' + had); return; } g.show('wait'); const d = (await g.use('example', 'events')).events[0].title; g.save('d', d); g.remind(g.now() + 60000, d); g.home(d); g.show(d); }, tap(g) { g.show('tap ' + g.load('d')); } });`;
  const { page, runner, ctx, id } = await opened(code, { connectors, uses });
  await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/Coffee with Priya/);
  only = true; await page.look(); assert.match(page.text(), /Coffee/, 'an encrypted one goes on');
  ctx.encrypted = false;                                                         // the same phone, now over plain Wi-Fi
  const sealed = () => { assert.match(page.text(), /only over an encrypted/); assert.doesNotMatch(JSON.stringify(page.view), /Coffee/); assert.ok(page.view.lines.length <= LINES); };
  await page.look(); sealed(); await page.touch('tap'); sealed();
  for (const lang of ['en', 'zh']) { const { view } = await runner.open(id, { lang, ctx }); assert.doesNotMatch(view.lines.join(), /Coffee/); assert.match(view.lines.join(' '), lang === 'en' ? /From anywhere/ : /加密/); assert.ok(view.lines.every((l) => widthOf(l) <= LINE_WIDTH)); }
  assert.equal(await runner.home(ctx), null, 'nor on the first screen'); assert.match((await runner.home({ ...ctx, encrypted: true })).text, /Coffee/);
  const due = runner.reminders()[0]; assert.doesNotMatch((await runner.due(due.id, ctx)).text, /Coffee/);
  assert.match((await runner.due(due.id, { ...ctx, encrypted: true })).text, /Coffee/);
  ctx.encrypted = true; await page.shows(/kept Coffee/);                         // back on an encrypted one: it opens again
  ctx.encrypted = false; only = false; await page.look(); assert.match(page.text(), /Coffee/, 'without the tick it is shown anywhere');
  // an app that has looked at nothing is shown, and a first look that was refused does not mark it
  only = true;
  const other = await opened(`app({ async start(g) { g.show('wait'); try { await g.use('example', 'events'); } catch (e) { g.show('no: ' + e.code); } } });`, { connectors, uses }); other.ctx.encrypted = false;
  await other.page.shows(/wants to look/); await other.page.touch('tap'); await other.page.shows(/no: /);
  assert.ok(!other.store.allowed(other.id).looked); assert.match(other.page.text(), /no: /);
});

test('boxes that come and go do not stop CanUEven: the part of Node.js that can wait for itself is off', { timeout: 120000 }, async () => {
  // It stands still only now and then, and only from Node.js 24 on: there 120 boxes nearly always show it, on an older one a few show that boxes come and go.
  // So the check also sees whether both parts are switched off, and asks Node.js about the one it can ask for (%IsMaglevEnabled; Node.js 20 may not know the question).
  const many = Number(process.versions.node.split('.')[0]) >= 24 ? 4 : 1, code = `import v8 from 'node:v8';
    const set = v8.setFlagsFromString, off = []; v8.setFlagsFromString = (flag) => { off.push(flag); set(flag); };
    const { openBox } = await import(${JSON.stringify(new URL('../glassapps/box.mjs', import.meta.url).href)});
    let on = !['--no-maglev', '--no-concurrent-sparkplug'].every((flag) => off.includes(flag)); try { on ||= (0, eval)('%IsMaglevEnabled()'); } catch (e) { if (e.name !== 'SyntaxError') throw e; }
    const one = async () => { const b = openBox({ code: "app({ start(g) { g.show('hi'); } });", on: {} }); await b.ready; b.end(); };
    for (let i = 0; i < ${many}; i++) await Promise.all(Array.from({ length: ${many > 1 ? 30 : 12} }, one));
    console.log(on ? 'it is on' : 'all of them');`;
  const child = spawn(process.execPath, ['--allow-natives-syntax', '--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
  let said = ''; child.stdout.on('data', (d) => { said += d; });
  const timer = setTimeout(() => child.kill('SIGKILL'), 100000), [end] = await once(child, 'close'); clearTimeout(timer);
  assert.equal(said.trim(), 'all of them', 'see the top of glassapps/box.mjs'); assert.equal(end, 0);
});

test('g.parts: what each number counts, and the price among them', async () => {
  const { parts } = await import('../glassapps/spoken.mjs');
  for (const [said, numbers, units, money] of [
    ['Taxi twenty two fifty', [22, 50], ['', ''], 22.5], ['Lunch, 12 euros 50', [12.5], ['money'], 12.5], ['lunch twelve euros fifty', [12.5], ['money'], 12.5], ['2 coffees for 6 euros', [2, 6], ['coffees', 'money'], 6], ['2 coffees 6', [2, 6], ['coffees', ''], 6],
    ['$5 for 3 apples', [5, 3], ['money', 'apples'], 5], ['squat 100 kilos 5 reps', [100, 5], ['kg', 'reps'], 5], ['3 sets of 5 at 100 kilos', [3, 5, 100], ['sets', '', 'kg'], 100], ['deadlift one hundred and forty for three', [140, 3], ['', ''], 3], ['ran 5 km', [5], ['km'], 5],
    ['午饭三十五块五', [35.5], ['money'], 35.5], ['减五', [-5], [''], -5], ['一百二十加三十', [120, 30], ['', ''], 30], ['深蹲八十公斤', [80], ['kg'], 80], ['no, 14 not 40', [14], [''], 14], ['nothing', [], [], null],
    // digits straight after Chinese words, as speech is often written down
    ['花了35块', [35], ['money'], 35], ['花了35元', [35], ['money'], 35], ['记体重70公斤', [70], ['kg'], 70], ['跑了3.5公里', [3.5], ['km'], 3.5], ['午饭花了12块5', [12.5], ['money'], 12.5], ['午饭35', [35], [''], 35], ['第3页', [], [], null], ['型号A4', [], [], null],
  ]) { const p = parts(said, Date.now()); assert.deepEqual([p.numbers, p.units, p.money], [numbers, units, money], said); }
});

test('what an app keeps is on its way before the screen that shows it: closed as soon as it is seen, nothing is lost', async () => {
  const came = [], box = openBox({ code: "app({ start(g) { g.show('one'); g.save('n', 1); }, tap(g) { g.save('n', 2); g.show('two'); } });", on: { show: (s) => came.push(`shows ${s.body}`), save: (changed) => came.push(...[...changed].map(([k, v]) => `keeps ${k} ${v}`)) } });
  try { await box.ready; await box.event('start'); await box.event('tap'); } finally { box.end(); }
  assert.deepEqual(came, ['keeps n 1', 'shows one', 'keeps n 2', 'shows two']);
});

test('all that an app does in one turn arrives in one piece: closed as soon as the screen is seen, its reminder and its line on the first screen are not lost', async () => {
  const came = [], note = (what) => () => { came.push(what); }, seen = () => { came.push('shows'); queueMicrotask(note('someone sees it')); };
  const box = openBox({ code: "app({ start(g) { g.show('one'); }, tap(g) { g.show('two'); g.save('n', 2); g.remind(g.now() + 600000, 'Tea'); g.home('Tea at 4'); } });", on: { show: seen, save: note('keeps'), remind: note('reminds'), home: note('leaves a line') } });
  try { await box.ready; await box.event('start'); came.length = 0; await box.event('tap'); } finally { box.end(); }
  assert.deepEqual(came, ['keeps', 'shows', 'reminds', 'leaves a line', 'someone sees it']);
});

// An app's yes can be taken back under Apps: what it kept still goes with the connection.
test('Disconnect also takes what an app kept whose yes was taken back before', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'promise-apps-')), store = makeGlassStore(dir), list = [{ id: 'mine', name: 'Mine', kind: 'calendar', made: 1 }]; let removed = null;
  const connectors = { list: () => list, find: () => list, tools: async () => [{ name: 'events', reads: true, on: true }], call: async () => ({ data: 'Kranichfeld' }), onRemoved(f) { removed = f; } };
  const runner = makeRunner({ store, connectors: () => connectors, limits: { saidMs: 20000 }, log: (line) => lines.push(line) }), lines = [], ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' }; t.after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  const id = store.save('', { name: 'Probe', uses: [{ connector: 'calendar', tools: ['events'] }], stays: false }, "app({ async start(g) { g.show('wait'); g.save('k', await g.use('calendar', 'events')); g.show('read'); } });");
  await runner.watchSources(); let { view } = await runner.open(id, { ctx });
  const till = async (re) => { for (const end = Date.now() + 15000; !re.test(view.lines.join('\n')); view = await runner.look(view.id, -1, ctx)) { assert.ok(Date.now() < end, view.lines.join('\n')); await new Promise((r) => { setTimeout(r, 20); }); } };
  await till(/wants to look/); view = await runner.touch(view.id, { what: 'tap', n: view.n, seen: 5000 }, ctx); await till(/read/); runner.close(view.id); assert.deepEqual([store.kept(id), lines], [{ k: 'Kranichfeld' }, []]);
  store.allow(id, { ...store.allowed(id), yes: [] });                              // what "Stop it using Mine" does
  list.length = 0; removed({ id: 'mine', made: 1 }); assert.deepEqual(store.kept(id), {});
});
test('the glasses say when what an app keeps cannot be saved', async (t) => {
  const clock = inHand(t), { page, runner } = await opened("app({ start(g) { this.n = 0; g.show('n 0'); }, tap(g) { this.n++; g.save('n', this.n); g.show('n ' + this.n); } });", { clock });
  const restore = fullDisk(t); t.after(restore);
  await page.touch('tap'); await page.shows(/n 1/); await clock.pass(1500); await page.shows(/Not saved/);
  restore(); await page.touch('tap'); runner.flush(); const again = fullDisk(t); t.after(again);      // saved once, then full again: said again
  await page.touch('tap'); await page.touch('tap'); await clock.pass(1500); await page.shows(/Not saved/);
});
test('the same app on two pages: what one kept is not undone by the other', async () => {
  const code = `app({ start(g) { this.n = g.load('n', 0); this.draw(g); }, draw(g) { g.show({ body: 'n is ' + this.n }); }, tap(g) { this.n++; g.save('n', this.n); this.draw(g); } });`;
  const { page, runner, ctx, id, store } = await opened(code), other = (await runner.open(id, { lang: 'en', ctx })).view.id;
  await page.touch('tap'); await page.shows(/n is 1/);
  // a tap on the page that is behind only brings it up to date; the next one counts on from there
  const see = () => runner.look(other, -1, ctx), tap = async () => runner.touch(other, { what: 'tap', n: (await see()).n, seen: 5000 }, ctx), text = async () => (await see()).lines.join('\n');
  await tap(); await until(async () => /n is 1/.test(await text()));
  await tap(); await until(async () => /n is 2/.test(await text()));
  await page.touch('tap'); await page.shows(/n is 2/); runner.end(); assert.deepEqual(store.kept(id), { n: 2 });
});
test('a page that is behind stands still: it starts nothing again by itself and saves nothing', async (t) => {
  const code = `app({ start(g) { this.n = g.load('n', 0); g.save('at', Math.random()); g.show('n ' + this.n); }, tick(g) { g.save('seen', Math.random()); }, tap(g) { this.n++; g.save('n', this.n); g.show('n ' + this.n); } });`;
  const clock = inHand(t), { page, runner, ctx, id, store } = await opened(code, { clock }), other = (await runner.open(id, { lang: 'en', ctx })).view.id;
  let read = 0; const real = store.code; store.code = (x) => { read += 1; return real(x); };
  await page.touch('tap'); await page.shows(/n 1/);
  for (let i = 0; i < 10; i += 1) { await clock.pass(500); await page.look(); await runner.look(other, -1, ctx); }
  assert.equal(read, 0, 'no box was started again'); runner.end(); assert.equal(store.kept(id).n, 1);
});
test('what an app kept in a file that is damaged counts as kept', () => {
  const dir = folder(), store = makeGlassStore(dir), id = store.save('', { name: 'Probe', uses: [], stays: false }, "app({ start(g) {} });");
  fs.writeFileSync(path.join(dir, id, 'data.json'), '{"half'); assert.deepEqual(store.kept(id), {}); assert.equal(store.keptSize(id), 6);
  store.forgetKept(id); assert.equal(store.keptSize(id), 0);
});
test('a yes written before there was a list of sources still counts when it is taken back', () => {
  const dir = folder(), store = makeGlassStore(dir), id = store.save('', { name: 'Probe', uses: [], stays: false }, "app({ start(g) {} });");
  fs.writeFileSync(path.join(dir, id, 'allowed.json'), JSON.stringify({ looked: true, yes: [{ connector: 'calendar', made: 1, tools: ['events'] }] }));
  store.allow(id, { ...store.allowed(id), yes: [] });
  assert.deepEqual(store.allowed(id).from, [{ connector: 'calendar', made: 1 }]);
});
test('Disconnect takes what an app kept also when the file that says what it may see is damaged', async (t) => {
  const dir = folder(), store = makeGlassStore(dir); let removed = null;
  const runner = makeRunner({ store, connectors: () => ({ list: () => [], onRemoved(f) { removed = f; } }), limits: { saidMs: 20000 } }); t.after(() => runner.end());
  const id = store.save('', { name: 'Probe', uses: [{ connector: 'calendar', tools: ['events'] }], stays: false }, "app({ start(g) {} });");
  store.keep(id, { k: 'Kranichfeld' }); fs.writeFileSync(path.join(dir, id, 'allowed.json'), '{"loo');
  await runner.watchSources(); assert.deepEqual(store.kept(id), { k: 'Kranichfeld' }, 'nothing was removed yet');
  removed({ id: 'calendar', made: 1 }); assert.deepEqual(store.kept(id), {});
});
test('a yes written before `from` was: taken back, and Disconnect still takes what the app kept', () => {
  const dir = folder(), code = `const [{ makeGlassStore }, { default: feature }, fs] = await Promise.all([import(${JSON.stringify(new URL('../glassapps/store.mjs', import.meta.url).href)}), import(${JSON.stringify(new URL('../features/glassapps.mjs', import.meta.url).href)}), import('node:fs')]);
    const dir = ${JSON.stringify(dir)}, store = makeGlassStore(dir), id = store.save('', { name: 'Probe', uses: [{ connector: 'calendar', tools: ['events'] }], stays: false }, "app({ start(g) {} });");
    fs.writeFileSync(dir + '/' + id + '/allowed.json', JSON.stringify({ yes: [{ connector: 'mine', made: 1, name: 'Mine', tools: ['events'] }] }));
    await feature.pc['POST glassapp-deny']({ appsFolder: dir, folder: dir + '/kept' }, { body: { id, connector: 'mine' } });
    console.log(JSON.stringify(store.allowed(id).from)); process.exit(0);`;
  const ran = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
  assert.equal(ran.stdout.trim(), '[{"connector":"mine","made":1}]', ran.stderr);
});

test('the list the computer sends says which apps the person made and which were used last', () => {
  const dir = folder(), code = `const [{ makeGlassStore }, { default: feature }] = await Promise.all([import(${JSON.stringify(new URL('../glassapps/store.mjs', import.meta.url).href)}), import(${JSON.stringify(new URL('../features/glassapps.mjs', import.meta.url).href)})]);
    const dir = ${JSON.stringify(dir)}, id = makeGlassStore(dir).save('', { name: 'Probe', stays: false }, "app({ start(g) { g.show('hi'); } });");
    const ctx = { appsFolder: dir, folder: dir + '/kept', lang: 'en', later() { return this; } };
    const list = async () => (await feature.run({ do: 'list' }, ctx)).tool.apps;
    const first = await list();
    for (const open of ['score', 'habits', id]) await feature.phone['POST app-open'](ctx, { body: { id: open, lang: 'en' } });
    const then = await list(); feature.forget('everything'); const after = await list();
    console.log(JSON.stringify([first.filter((a) => a.own).map((a) => a.name), first.filter((a) => a.used).length, then.filter((a) => a.used).sort((a, b) => a.used - b.used).map((a) => a.name), after.filter((a) => a.used).length])); process.exit(0);`;
  const ran = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
  assert.equal(ran.stdout.trim().split('\n').at(-1), '[["Probe"],0,["Probe","My Habits","Score"],0]', ran.stderr);
});
test('the list on the glasses: the eight picture apps stand in their groups', async () => {
  const p = phone();                                                // the page alone: no app is opened
  const own = ['far-windows', 'paper-kites', 'big-climb', 'door-run', 'money-tank', 'fridge-shelf'].map((id) => ({ id, name: id, about: 'x' }));
  const apps = [...own, ...['fair-split', 'coffee-round'].map((id) => ({ id, name: id, about: 'x', fun: true }))];
  p.tools.take({ kind: 'app', do: 'list', lang: 'en', apps });
  p.tools.tap(); assert.match(p.shown, /^Your apps: Work[^]*far-windows[^]*paper-kites[^]*big-climb/); assert.doesNotMatch(p.shown, /door-run/); p.tools.close();
  p.tools.down(); p.tools.tap(); assert.match(p.shown, /^Your apps: Your day[^]*door-run[^]*money-tank[^]*fridge-shelf/); p.tools.close();
  p.tools.down(); p.tools.tap(); assert.match(p.shown, /fair-split[^]*coffee-round/);
});

test('a question about a change does not wait for ever: a late tap changes nothing, and says so', async (t) => {
  const clock = inHand(t);
  const connectors = standInConnectors(), uses = [{ connector: 'example', tools: ['add_todo'], why: 'to add' }];
  const code = `app({ start(g) { g.show('ready'); }, async tap(g) { try { await g.use('example', 'add_todo', { text: 'Tea' }); g.show('added'); } catch (e) { g.show('no: ' + e.code); } } });`;
  const { page } = await opened(code, { connectors, uses, clock });
  await page.touch('tap'); await page.shows(/wants to look|add this|Tap: allow/); await page.touch('tap');
  await page.shows(/Tap: do it/);
  const asked = page.view.n;
  for (let i = 0; i < 11; i++) { await clock.pass(10000); await page.look(); assert.match(page.text(), /Tap: do it/); }                     // the page is there all the time
  await clock.pass(10000);
  await page.shows(/waited too long, so nothing was changed/);
  await page.touch('tap', 5000, asked);                                   // the late tap, meant for the question
  assert.match(page.text(), /nothing was changed/);
  assert.equal(connectors.calls.filter((c) => JSON.stringify(c).includes('add_todo')).length, 0);
});

test('an app gets the real choices of a field when it runs, after the same yes as a look', async () => {
  const stand = standInConnectors(), tools = await stand.tools();
  const connectors = { ...stand, tools: async () => tools.map((x) => (x.name === 'events' ? { ...x, args: [{ name: 'which', type: 'string', choices: ['Zwetschgenweg', 'Quastelhof'] }] } : x)) };
  const code = `app({ async start(g) { try { g.show((await g.choices('example', 'events', 'which')).join(' and ')); } catch (e) { g.show('no: ' + e.code); } } });`;
  const { page } = await opened(code, { connectors, uses: [{ connector: 'example', tools: ['events'], why: 'x' }] });
  await page.shows(/wants to look/); await page.touch('tap'); await page.shows(/Zwetschgenweg and Quastelhof/);
});

test('changed while the question stood there: the app\'s question is asked once more, with how it is now', async () => {
  const stand = standInConnectors(), sent = [];
  let tries = 0;
  const connectors = { ...stand, call: async (id, tool, args, { confirm }) => {
    if (await confirm({ mark: 'm', connector: 'Sample', title: 'Tick off a to-do', removes: false, lines: ['id: t1'] }) !== true) throw Object.assign(new Error('no'), { code: 'said-no' });
    if (!tries++) throw Object.assign(new Error('changed'), { code: 'changed', now: 'Buy oat milk, 2026-12-25' });
    sent.push(tool); return { data: null, text: '' };
  } };
  const code = `app({ start(g) { g.show('ready'); }, async tap(g) { try { await g.use('example', 'finish_todo', { id: 't1' }); g.show('ticked'); } catch (e) { g.show('no: ' + e.code); } } });`;
  const { page } = await opened(code, { connectors, uses: [{ connector: 'example', tools: ['finish_todo'], why: 'to tick' }] });
  await page.touch('tap'); await page.shows(/Tap: allow|wants to/); await page.touch('tap');
  await page.shows(/Tap: do it/); await page.touch('tap');
  await page.shows(/It changed meanwhile\. It is now: Buy oat milk/); assert.deepEqual(sent, []);
  await page.touch('tap'); await page.shows(/ticked/); assert.deepEqual(sent, ['finish_todo']);
});

test('a change that cannot be saved costs no earlier version, however often it is tried, and leaves none of its own', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-versions-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = makeGlassStore(dir), about = { name: 'Count', about: 'Counts.' }, code = (n) => `export default (app) => { app.show(['${n}']); };`;
  const id = store.save('', about, code(1)); for (let n = 2; n <= 12; n++) store.save(id, about, code(n));
  const before = path.join(dir, id, 'before'), all = () => fs.readdirSync(before).sort().map((n) => [n, ...['app.js', 'about.json'].map((f) => fs.readFileSync(path.join(before, n, f), 'utf8'))]), was = all(), now = store.code(id); assert.equal(was.length, 10);
  // A file that is held is tried again after a moment, 200 ms (replaceFile). Here it stays held, so that moment is counted and not waited for.
  // Every other moment is waited for: a virus scanner on Windows may really hold a file here.
  let held = false, waits = 0; const really = Atomics.wait;
  t.mock.method(Atomics, 'wait', (...a) => { if (!held || a[3] !== 200) return really.apply(Atomics, a); held = false; waits++; return 'timed-out'; });
  for (const [error, which] of [['EBUSY', 'app.js'], ['ENOSPC', 'app.js'], ['EPERM', 'about.json'], ['ENOSPC', 'before']]) {
    const rename = fs.renameSync, stop = t.mock.method(fs, 'renameSync', (from, to) => { const rel = path.relative(path.join(dir, id), String(to)); if (rel === which || (which === 'before' && /^before.*about\.json$/.test(rel))) { held = true; throw Object.assign(new Error(error), { code: error }); } held = false; return rename(from, to); });
    waits = 0; for (let i = 0; i < 12; i++) { assert.throws(() => store.save(id, about, code(99))); held = false; }
    assert.equal(waits, error === 'ENOSPC' ? 0 : 12 * 5, `${error} at ${which}: a held file is tried five times more, a full disk is not`);
    stop.mock.restore(); assert.deepEqual(all(), was, `${error} at ${which}`); assert.equal(store.code(id), now);
  }
  // the new code is in, its other file is held, and the old code cannot be put back: the copy is all there is of it, and stays
  { let n = 0; const rename = fs.renameSync, stop = t.mock.method(fs, 'renameSync', (from, to) => { const rel = path.relative(path.join(dir, id), String(to)); if (rel === 'about.json' || (rel === 'app.js' && n++)) { held = true; throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); } held = false; return rename(from, to); });
    assert.throws(() => store.save(id, about, code(99))); held = false; stop.mock.restore(); assert.deepEqual(all().slice(0, -1), was); assert.equal(all().at(-1)[1], now); store.undo(id); assert.equal(store.code(id), now); assert.deepEqual(all(), was); }
  store.save(id, about, code(13)); assert.deepEqual(all().slice(0, -1), was.slice(1), 'one change leaves one earlier version'); assert.equal(all().at(-1)[1], now);
  store.undo(id); assert.equal(store.code(id), now);
});
