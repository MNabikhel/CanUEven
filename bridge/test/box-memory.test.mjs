// The memory of the locked box has an end (glassapps/box-worker.mjs): over many turns, within one turn and while the
// code is read. The app is stopped in the usual words, what it kept stays, and everything else goes on.
import './fixtures/engine.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openBox } from '../glassapps/box.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { tryApp } from '../glassapps/trial.mjs';

const folders = [], runners = [];
const folder = () => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'box-memory-')); folders.push(f); return f; };
after(() => { for (const r of runners) r.end(); for (const f of folders) fs.rmSync(f, { recursive: true, force: true }); });

// Time must not be what ends these boxes, however busy the computer is. Each app stops by itself at some 60 MB, so a box
// without an end fails the check and does not fill the computer.
const SLOWLY = { turnMs: 60000, loadMs: 60000, answerMs: 90000, startMs: 90000 };
const MB = 1 << 20;
const PILES_UP = `app({ start(g) { this.all = []; this.n = g.load('n', 0); g.show('n is ' + this.n); },
  tap(g) { if (this.all.length < 60) this.all.push('x'.repeat(${MB}) + this.all.length); this.n++; g.save('n', this.n); g.show('n is ' + this.n); } });`;

async function box(code, { taps = 0, limits = SLOWLY, ...more } = {}) {
  const heard = { ended: '', late: 0, failed: [], shown: [], kept: {}, taps: 0 };
  let isOver;
  const over = new Promise((r) => { isOver = r; });
  const b = openBox({ code, limits, ...more, on: {
    ended: (why) => { heard.ended = why; isOver(); }, late: () => { heard.late++; }, failed: (e) => heard.failed.push(e.message),
    show: (s) => heard.shown.push(s.body.join('\n')), save: (m) => { for (const [k, v] of m) heard.kept[k] = JSON.parse(v); },
  } });
  try {
    heard.ready = await b.ready;
    if (!b.over) await b.event('start');
    while (heard.taps < taps && !b.over) { await b.event('tap'); heard.taps++; }
    if (b.over) await over;
  } finally { b.end(); }
  return heard;
}

test('an app that holds on to more with every turn is ended for its memory, and what it kept is there', async () => {
  const r = await box(PILES_UP, { taps: 60 });
  assert.equal(r.ended, 'memory', `after ${r.taps} turns`);
  assert.ok(r.taps > 10 && r.taps < 32, `it had ${r.taps} MB`);              // what api.md promises it is there, or most of it: a text of 1 MB is more than 1 MB while it is made
  assert.deepEqual([r.late, r.failed], [0, []], 'one reason, and it is this one');
  assert.equal(r.kept.n, r.taps, 'also of the last turn');
});

test('within one turn too, and an app cannot catch that; nor while its code is read', async () => {
  const fill = `const all = []; for (let i = 0; i < 600; i++) { try { all.push('x'.repeat(100000) + i); } catch { } } for (let i = 0; i < 1e7; i++);`;
  const [turn, later, load] = await Promise.all([
    box(`app({ start(g) { g.save('before', 1); ${fill} g.save('after', 1); g.show('went on'); } });`),
    box(`app({ async start(g) { g.save('before', 1); await null; ${fill} g.save('after', 1); g.show('went on'); } });`),
    box(`${fill} app({ start(g) { g.show('went on'); } });`),
  ]);
  for (const [name, r] of Object.entries({ turn, later, load })) assert.deepEqual([r.ended, r.shown, r.late, r.failed], ['memory', [], 0, []], name);
  assert.deepEqual([turn.kept, later.kept, load.ready.ok], [{ before: 1 }, { before: 1 }, false]);
});

test('the largest an app may keep and draw has room, turn after turn', async () => {
  const kept = Object.fromEntries(Array.from({ length: 99 }, (_, i) => [`k${i}`, Array.from({ length: 60 }, (_, j) => ({ a: j }))]));
  const code = `const shapes = (n) => [...Array.from({ length: 4 }, (_, i) => ({ path: Array.from({ length: 1000 }, (_, j) => (j * n + i) % 500 + 0.12) })), ...Array.from({ length: 590 }, (_, i) => ({ text: 'word ' + i, at: [i % 500, 20 + i % 200], size: 20 }))];
    app({ start(g) { this.n = 0; }, tap(g) {
      const all = { list: Array.from({ length: 99 }, (_, i) => g.load('k' + i)) }; all.again = () => all;          // points at itself: the engine clears it away late
      g.save('k1', [++this.n, ...all.list[1].slice(0, 58)]); g.draw({ shapes: shapes(this.n), words: 'w' + all.list[98].length });
    } });\nconst unused = [${'{a:1,b:[2,3]},'.repeat(6500)}];`;
  let drawn = 0;
  const b = openBox({ code, kept, limits: SLOWLY, on: { show: (s) => { drawn += s.shapes?.length === 594; }, failed: (e) => assert.fail(e.message) } });
  try { await b.ready; await b.event('start'); for (let i = 0; i < 150; i++) await b.event('tap'); assert.deepEqual([b.over, drawn], [false, 150]); } finally { b.end(); }
});

test('the wearer reads that it was stopped, in English and Chinese; it opens again with what it kept, and another app goes on', async () => {
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, connectors: () => null, limits: SLOWLY }), ctx = { cfg: {}, script: async (t) => t, encrypted: true, mark: '' };
  runners.push(runner);
  const id = store.save('', { name: 'Piles up', uses: [], stays: false }, PILES_UP), other = store.save('', { name: 'Other', uses: [], stays: false }, `app({ start(g) { this.n = 0; g.show('other 0'); }, tap(g) { g.show('other ' + ++this.n); } });`);
  const words = (v) => v.lines.join('\n'), tap = (v) => runner.touch(v.id, { what: 'tap', n: v.n, seen: 5000 }, ctx);
  const beside = (await runner.open(other, { lang: 'en', ctx })).view;
  let had = 0;
  for (const [lang, says] of [['en', /It has a mistake in it and was stopped\./], ['zh', /这个应用有错误，已停止。/]]) {
    let { view } = await runner.open(id, { lang, ctx });
    assert.match(words(view), new RegExp(`n is ${had}\\b`), 'what it kept before');
    for (let i = 0; i < 60 && !says.test(words(view)); i++) { view = await tap(view); had = Number(words(view).match(/n is (\d+)/)?.[1] ?? had); }
    assert.match(words(view), says);
    runner.close(view.id);
    assert.ok(store.kept(id).n >= had && had > 10, `${had}, and kept ${JSON.stringify(store.kept(id))}`);
    had = store.kept(id).n;
  }
  assert.match(words(await tap(beside)), /other 1/);
});

test('the trial run of a new app says what it was', async () => {
  const r = await tryApp({ code: PILES_UP.replace(`'x'.repeat(${MB})`, `'x'.repeat(${8 * MB})`), steps: Array(12).fill('tap') });
  assert.equal(r.ok, false);
  assert.match(r.error, /used up its memory/);
});
