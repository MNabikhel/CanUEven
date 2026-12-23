// The keyboard on the computer's screens: what has it stays clear of the chat's line at the foot, and when the
// button that was pressed goes, the keyboard goes somewhere a person can see, not to the page as a whole.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { builderView, makeBuilder } from '../builder/model.mjs';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// A check has no browser that lays a page out, so the rules themselves are compared. The room is asked for by the
// things themselves: as the page's scroll padding, a click into the chat's own field would make the page jump.
test('every screen leaves room for the chat line when the page scrolls to what has the keyboard', () => {
  const page = read('panel.html');
  assert.match(page, /\n {2}\.screen :is\(a, button, input, select, textarea, summary, \[tabindex\]\) \{ scroll-margin-bottom: calc\(var\(--chat-h, 0px\) \+ 16px\); \}/);
  assert.match(page, /\n {2}#settings :is\([^)]*\):not\(\.save \*\) \{ scroll-margin-bottom: calc\(var\(--chat-h, 0px\) \+ 120px\); \}/);
});

test('Remove on an app that could not be built: the keyboard goes to the title, or to the field where it shows', async () => {
  if (!globalThis.navigator) globalThis.navigator = { languages: ['en'] };
  const { makeOwnApps } = await import('../panel/builder.js'), was = globalThis.document;
  for (const [fieldShows, change] of [[false, false], [true, false], [false, true]]) {
    const els = {}, made = [], doc = { getElementsByName: () => [], addEventListener() {}, activeElement: null, hidden: false, querySelector: () => null, getElementById: () => null };
    const el = () => { const l = {}; return new Proxy({ value: '', textContent: '', dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener: (n, f) => { l[n] = f; }, focus() { doc.activeElement = this; }, replaceChildren() {}, append() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => false, setAttribute() {}, add() {}, options: [], children: [], childNodes: [] }, { get: (t, k) => (k in t ? t[k] : undefined) }); };
    globalThis.document = Object.assign(doc, { createElement: () => { const e = el(); made.push(e); return e; } });
    const $ = (id) => (els[id] ??= el()), title = el();
    $('apps').querySelector = (s) => (s === 'h1' ? title : null);
    if (!fieldShows) $('app-want').focus = () => {};                 // as a browser does with a field that is not shown
    let jobs = [{ id: 'j1', state: 'failed', request: 'count my push-ups', change, name: 'Tea' }];
    const own = makeOwnApps({ $, get: async () => ({ apps: [], jobs, putAway: 0, builder: builderView({}, makeBuilder({}, { cloud: false })), ideas: [], connectors: [], has: [] }), post: async () => { jobs = []; return {}; }, call: async () => ({}), say() {}, buildPage: async () => true, tryIt() {}, typedEnter: () => true });
    await own.refresh();
    const remove = made.find((e) => e.textContent === 'Remove');
    remove.focus(); await remove.onclick();
    assert.equal(doc.activeElement, fieldShows ? $('app-want') : title, `field shown: ${fieldShows}, a change: ${change}`);
  }
  globalThis.document = was;
});

test('Remove on an app for this computer that could not be built: the same', async () => {
  const js = read('panel.js'), from = js.indexOf('async function removeApp(a)'), part = js.slice(from, js.indexOf('// ---- Settings ---', from));
  for (const fieldShows of [false, true]) {
    const at = { on: null }, want = { focus() { if (fieldShows) at.on = want; } }, title = { focus() { at.on = title; } };
    const els = { 'app-want': want, apps: { querySelector: () => title } };
    const page = vm.createContext({ $: (id) => els[id], document: { get activeElement() { return at.on; } }, post: async () => ({}), note() {}, t: (s) => s, refreshApps: async () => {}, drawApps() {}, closeApp() {} });
    vm.runInContext(`let watching = '', openApp = null, askingDelete = '';\n${part}`, page);
    await vm.runInContext("removeApp({ id: 'a1', name: 'snake' })", page);
    assert.equal(at.on, fieldShows ? want : title, `field shown: ${fieldShows}`);
  }
});
