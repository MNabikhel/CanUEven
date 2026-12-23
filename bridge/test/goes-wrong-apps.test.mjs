// An app's file cannot be written at the moment of an order (a full disk, a file another program holds), or
// the computer's clock is set back: no order is lost without a word, and none is done twice.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { glassApps } from '../features/glassapps.mjs';
import hears from '../features/hears.mjs';
import { carryOut } from '../assistant/run.mjs';
import { planEarly, run, undo } from '../assistant/index.mjs';

const dirs = [], runners = [], folder = () => { dirs.push(fs.mkdtempSync(path.join(os.tmpdir(), 'goes-wrong-apps-'))); return dirs.at(-1); };
const same = async (t) => t, ctxOf = (dir) => { const c = { cfg: {}, script: same, encrypted: true, lang: 'en', zh: false, appsFolder: dir, folder: dir, tools: true }; c.later = () => c; return c; };
const shared = folder(), ctx = ctxOf(shared), { store, runner } = glassApps(ctx);
runners.push(runner);
after(() => { for (const r of runners) r.end(); for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

// the disk is full for these apps
const full = new Set(), keep = store.keep;
store.keep = (id, data) => { if (full.has(id)) throw Object.assign(new Error('The disk is full. Free some space, then try again.'), { status: 500 }); return keep(id, data); };
const LIST = `app({ start(g) { g.show('start'); }, said(g, words, found) { g.save('list', g.load('list', []).concat(found.text)); g.show('Noted: ' + found.text); return true; } });`;
const make = (name, verb) => store.save('', { name, stays: false, hears: { en: [`I ${verb} {text}`] }, recipe: { kind: 'daily', fields: {} } }, LIST);
test.afterEach(() => { full.clear(); for (const a of store.list()) if (!a.included) store.remove(a.id); });
const order = async (text) => { const c = { ...ctx, text }; return run(await planEarly(text, c), c); };

test('two orders in one sentence and the second cannot be written: the first is reported as done, the second as not', async () => {
  const eats = make('Eats', 'ate'), drinks = make('Drinks', 'drank');
  store.keep(eats, { list: ['jam'] });
  full.add(drinks);
  const got = await order('I ate bread and I drank tea');
  assert.deepEqual(store.kept(eats), { list: ['jam', 'bread'] });
  assert.match(got.reply, /Noted: bread/);
  assert.match(got.reply, /Drinks: not saved, so nothing was changed there/);
  assert.equal(got.tool.undo, true);
  full.add(eats);                                                          // the disk is full when it is taken back
  const stuck = await undo(got.tool.id, ctx);
  assert.deepEqual([stuck.ok, stuck.again], [false, true]);
  full.clear();
  assert.equal((await undo(got.tool.id, ctx)).ok, true);                   // and it can be tried again
  assert.deepEqual(store.kept(eats), { list: ['jam'] });
});

test('one sentence for an app and it cannot be written: said, and saying it again works', async () => {
  const eats = make('Eats', 'ate'), said = async () => hears.run(await hears.match('I ate bread', ctx), ctx);
  full.add(eats);
  const got = await said();
  assert.match(got.reply, /Eats: not saved, so nothing was noted/);
  assert.equal(got.tool, undefined);
  full.clear();
  assert.equal((await said()).tool.do, 'visit');
  assert.deepEqual(store.kept(eats), { list: ['bread'] });
});

test('what an open app could not save yet is not thrown away by an order that cannot be written either', async () => {
  const dir = folder(), own = makeGlassStore(dir);
  let broken = true;
  const r = makeRunner({ store: { ...own, keep: (id, data) => { if (broken) throw Object.assign(new Error('The disk is full.'), { status: 500 }); own.keep(id, data); } }, log: () => {}, limits: { saidMs: 20000 } });
  runners.push(r);
  const id = own.save('', { name: 'Eats', stays: false, hears: { en: ['I ate {text}'] }, recipe: { kind: 'daily', fields: {} } }, `app({ start(g) { g.show('start'); }, tap(g) { g.save('list', g.load('list', []).concat('egg')); g.show('egg'); }, said(g, words, found) { g.save('list', g.load('list', []).concat(found.text)); g.show('Noted'); return true; } });`);
  const c = ctxOf(dir), { view } = await r.open(id, { ctx: c });
  await r.touch(view.id, { what: 'tap', n: view.n, seen: 1000 }, c);
  const it = await r.say(id, 'I ate bread', { line: 0, text: 'bread', ask: false }, { ctx: c });
  await assert.rejects(it.commit(c));
  broken = false;
  r.flush();
  assert.deepEqual(own.kept(id), { list: ['egg'] });
  assert.equal((await it.commit(c)).ok, true);                             // there is room again: the order can be written
  assert.deepEqual(own.kept(id), { list: ['egg', 'bread'] });
});

test('an order that would take something away by the time it is written is not written without a tap', async () => {
  let written = 0;
  const way = { of: { id: 'app:x', kind: 'app', name: 'Eats' }, go: async () => (way.asked ? { reply: 'Gone', less: true, commit: async () => { written += 1; return { ok: true }; } } : (way.asked = true, { reply: 'Noted', less: false, commit: async () => ({ ok: false }) })) };
  const got = await carryOut([{ part: 'x', ways: [way] }], ctx);
  assert.equal(written, 0);
  assert.match(got.lines[0].text, /changed since/);
});

test('the clock set back after an order that the page did not show: the same words are a new order', async (t) => {
  const eats = make('Eats', 'ate'), drinks = make('Drinks', 'drank'), say = 'I ate bread and I drank tea';
  await order(say);
  assert.match((await order(say)).reply, /Already/i);
  const now = Date.now.bind(Date);
  t.mock.method(Date, 'now', () => now() - 3600000);
  assert.doesNotMatch((await order(say)).reply, /Already/i);
  assert.deepEqual(store.kept(eats).list, ['bread', 'bread']);
});
