// The card "From your glasses" (panel/desk.js) on a page with stand-ins for the browser, and with the computer's own
// side (features/desk.mjs) behind it. How it looks, and the real clipboard, are tried in a browser by hand.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import desk from '../features/desk.mjs';
import { mountDesk, markOf, copyText, ZH } from '../panel/desk.js';
import { traditional } from '../glasses/traditional.js';
import { makeScreens } from '../panel/screens.js';

const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (...file) => fs.readFileSync(path.join(bridge, ...file), 'utf8');
const source = read('panel', 'desk.js');

// ---- the page ----
class El {
  constructor(tag = '') { this.tag = tag; this.kids = []; this.style = {}; this.attributes = {}; this.on = {}; this.hidden = false; this.up = null; this.own = ''; this.classList = { add: (c) => { this.className = `${this.className ?? ''} ${c}`.trim(); } }; }
  set textContent(text) { for (const k of this.kids) k.up = null; this.kids = []; this.own = String(text); }
  get textContent() { return this.own + this.kids.map((k) => k.textContent).join(''); }
  get firstChild() { return this.kids[0] ?? null; }
  get nextSibling() { return this.up?.kids[this.up.kids.indexOf(this) + 1] ?? null; }
  insertBefore(el, next) { el.remove(); el.up = this; this.kids.splice(next ? this.kids.indexOf(next) : this.kids.length, 0, el); }
  append(...all) { for (const el of all) this.insertBefore(el, null); }
  replaceChildren(...all) { const was = doc.activeElement; for (const k of [...this.kids]) k.remove(); this.append(...all); if (was !== doc.body && !all.some((a) => a.contains(was))) doc.activeElement = doc.body; }
  remove() { if (!this.up) return; if (this.contains(doc.activeElement)) doc.activeElement = doc.body; this.up.kids = this.up.kids.filter((k) => k !== this); this.up = null; }
  contains(el) { for (let e = el; e; e = e.up) if (e === this) return true; return false; }
  setAttribute(name, value) { this.attributes[name] = value; }
  hasAttribute(name) { return name === 'tabindex' ? this.tabIndex !== undefined : name in this.attributes; }
  addEventListener(name, fn) { (this.on[name] ??= []).push(fn); }
  removeEventListener(name, fn) { this.on[name] = this.on[name].filter((f) => f !== fn); }
  focus() { doc.activeElement = this; }
  getClientRects() { return [1]; }
  all(ok = () => true) { return [...(ok(this) ? [this] : []), ...this.kids.flatMap((k) => k.all(ok))]; }
}
const NAMES = ['document', 'navigator', 'localStorage', 'addEventListener'];
let doc, place, h1, clip, refuse, command, selected, up, asked, slow, said, events, kept, lang;
const wait = (ms = 0) => new Promise((r) => { setTimeout(r, ms); });
const until = async (what, ok) => { for (let i = 0; i < 400; i++) { if (ok()) return; await wait(5); } assert.fail(`not reached: ${what}\n${place.textContent}`); };
const ctx = (more) => ({ text: '', zh: false, lang: 'en', folder: os.tmpdir(), cfg: {}, talk: () => [], script: async (t) => t, ...more });
const put = async (text) => (await desk.run({ do: 'own', text }, ctx())).tool.id;
const waiting = () => desk.pc['POST desk']().texts;
const post = async (name, body) => { asked.push(name); if (slow) await slow; await wait(); if (!up) throw new Error('CanUEven has stopped.'); return desk.pc[`POST ${name}`](ctx(), { body }); };
const open = () => mountDesk(place, { post, say: (text) => { if (text) said.push(text); }, every: 15, hiddenEvery: 0 });
const button = (name, at = 0) => { const b = place.all((e) => e.tag === 'button' && !e.hidden && e.textContent === name)[at]; assert.ok(b, `no button ${name}`); return b; };
const press = (name, at) => { const b = button(name, at); b.focus(); b.onclick(); };
const shows = (text) => !place.hidden && place.textContent.includes(text);

let before;
beforeEach(() => {
  desk.forget('everything');
  before = NAMES.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  clip = null; refuse = false; command = true; selected = null; up = true; asked = []; slow = null; said = []; events = {}; kept = []; lang = 'en';
  doc = new El('document'); doc.hidden = false; doc.body = new El('body'); doc.activeElement = doc.body; doc.title = 'CanUEven';
  h1 = new El('h1'); place = new El('section'); doc.body.append(h1, place);
  Object.assign(doc, {
    createElement: (tag) => new El(tag), querySelectorAll: () => [h1],
    getSelection: () => ({ get rangeCount() { return selected ? 1 : 0; }, getRangeAt: () => selected, removeAllRanges() { selected = null; }, addRange(r) { selected = r; } }),
    createRange: () => ({ selectNodeContents(el) { this.el = el; } }),
    execCommand: () => { if (!command) return false; const e = { preventDefault() {}, stopImmediatePropagation() {}, clipboardData: { setData: (type, text) => { clip = `${type}: ${text}`; } } }; for (const f of doc.on.copy ?? []) f(e); return true; },
  });
  const set = (name, value) => Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  set('document', doc);
  set('navigator', { platform: 'MacIntel', languages: ['en-US'], clipboard: { writeText: async (text) => { if (refuse) throw new Error('NotAllowedError'); clip = text; } } });
  set('localStorage', { getItem: () => lang, setItem: (...x) => kept.push(x) });
  set('addEventListener', (name, fn) => { events[name] = fn; });
});
afterEach(async () => {
  up = false; await until('an empty card', () => place.hidden);                       // with it go the 20 seconds of Put it back
  doc.hidden = true; for (const f of doc.on.visibilitychange ?? []) f();              // the page stops asking
  await wait(130); desk.forget('everything');                                         // and what it still wanted to say was said
  for (const [name, was] of before) if (was) Object.defineProperty(globalThis, name, was); else delete globalThis[name];
});

test('no card without a text; a new one comes by itself, the newest first, and is said once without its contents', async () => {
  open(); await wait(40); assert.equal(place.hidden, true); assert.deepEqual(said, []);
  await put('Call the hall.'); await until('the text', () => shows('Call the hall.'));
  const first = place.all((e) => e.tag === 'li')[0];
  await wait(5); await put('<b>Bread</b>\n\n  and milk'); await until('the second', () => shows('Bread'));
  const texts = place.all((e) => e.tag === 'p' && e.translate === false);
  assert.deepEqual(texts.map((e) => e.textContent), ['<b>Bread</b>\n\n  and milk', 'Call the hall.']); assert.equal(texts[0].style.whiteSpace, 'pre-wrap');
  assert.equal(place.all((e) => e.tag === 'li')[1], first, 'the older text was not built anew');
  await wait(150); assert.deepEqual(said, ['A new text from your glasses', 'A new text from your glasses']);
});

test('a text that came while its card is not in sight is told to the page as a number, until the card is seen or the text is gone', async () => {
  const told = []; let on = false;
  doc.elementFromPoint = () => (on ? place.kids[0] : h1);                             // another screen, or the chat, lies there
  const last = (n) => until(`news: ${n}`, () => told.at(-1) === n);
  await put('It waited already.');
  mountDesk(place, { post, every: 15, hiddenEvery: 0, news: (...now) => { assert.equal(now.length, 1); told.push(now[0]); } });
  await until('the text', () => shows('It waited already.')); await wait(40); assert.ok(told.every((n) => n === 0), 'what waited is no news');
  await put('Call the hall.'); await last(1); await put('Bread'); await last(2);
  await post('desk-copied', { id: waiting()[0].id }); await last(1);                   // copied in another window
  on = true; await last(0); on = false; await wait(40); assert.equal(told.at(-1), 0, 'seen once is seen');
  on = true; await put('Milk'); told.length = 0; await until('the third', () => shows('Milk')); await wait(40); assert.ok(told.every((n) => n === 0), 'on Home the card itself shows it');
  on = false; await put('Eggs'); await last(1); up = false; await last(0);              // CanUEven has stopped, and the texts went with it
});

test('Copy takes the text away once it is copied, and Put it back brings it back', async () => {
  await put('Yes, from March.'); open(); await until('the text', () => shows('Yes, from March.'));
  press('Copy'); await until('copied', () => shows('Copied.'));
  assert.equal(clip, 'Yes, from March.'); assert.equal(waiting().length, 0); assert.ok(!shows('Yes, from March.'));
  assert.equal(doc.activeElement, button('Put it back')); await wait(40); assert.ok(shows('Copied.'), 'the next look leaves it there');
  press('Put it back'); await until('back', () => shows('Yes, from March.'));
  assert.equal(doc.activeElement, button('Copy')); assert.equal(waiting().length, 1);
  clip = null; press('Remove'); await until('removed', () => shows('Removed.')); assert.equal(clip, null); assert.equal(waiting().length, 0);
  desk.forget('everything'); press('Put it back'); await until('too late', () => shows('It can no longer be put back.')); assert.equal(place.all((e) => e.tag === 'button' && !e.hidden).length, 0);
});

test('a refused clipboard: the browser\'s own Copy with the exact text, and when that fails too the text stays', async () => {
  await put('a\n  b'); open(); await until('the text', () => shows('a\n  b'));
  refuse = true; command = false; press('Copy'); await until('the line', () => shows('press Cmd+C'));
  assert.equal(waiting().length, 1); assert.ok(!asked.includes('desk-copied')); assert.equal(selected.el.textContent, 'a\n  b'); assert.equal(doc.on.copy.length, 0);
  command = true; press('Copy'); await until('copied', () => shows('Copied.')); assert.equal(clip, 'text/plain: a\n  b'); assert.equal(doc.on.copy.length, 0);
  const own = {}; selected = own; delete navigator.clipboard; assert.equal(await copyText('x', place), true); assert.equal(selected, own, 'what the person had selected is selected again');
  doc.execCommand = () => { throw new Error('no'); }; assert.equal(await copyText('x', place), false);
});

test('CanUEven does not answer after copying: the card says what is true; after two looks the texts leave the page', async () => {
  await put('Milk'); open(); await until('the text', () => shows('Milk'));
  const real = desk.pc['POST desk-copied'];
  try {
    desk.pc['POST desk-copied'] = () => { throw new Error('no'); };
    press('Copy'); await until('the line', () => shows('Copied. The text is still here too.')); assert.ok(shows('Milk')); assert.equal(doc.activeElement, button('Copy'));
    press('Remove'); await until('the line', () => shows('Not removed. Try again.')); assert.ok(shows('Milk'));
  } finally { desk.pc['POST desk-copied'] = real; }
  up = false; await until('gone', () => place.hidden); assert.ok(!place.textContent.includes('Milk')); assert.equal(doc.activeElement, h1, 'the keyboard goes on from the screen\'s heading');
  up = true; await until('here again', () => shows('Milk'));
});

test('a text that comes while another tab is in front is told there, also when Home is open, and is no news once the page is seen', async () => {
  const told = [], seen = (hidden) => { doc.hidden = hidden; for (const f of doc.on.visibilitychange) f(); };
  mountDesk(place, { post, every: 15, hiddenEvery: 60, news: (n) => told.push(n) }); await until('a look', () => told.length); seen(true);
  const n = asked.length; await put('Eggs'); await wait(30); assert.equal(asked.length, n, 'seldom'); await until('told', () => told.at(-1) === 1);
  seen(false); await until('a look', () => asked.length > n + 1); await wait(30); desk.forget('everything'); await until('gone', () => told.at(-1) === 0 && place.hidden);
  slow = new Promise(() => {}); await wait(40);                                       // this page asks no more
});

test('it asks one at a time, not while nobody sees the page, and at once when it is seen again', async () => {
  const seen = (hidden) => { doc.hidden = hidden; for (const f of doc.on.visibilitychange) f(); };
  let go; slow = new Promise((r) => { go = r; });
  open(); await wait(60); seen(true); seen(false); await wait(30); assert.equal(asked.length, 1);
  slow = null; go(); await until('the next', () => asked.length > 2);
  seen(true); await wait(30); const n = asked.length; await wait(60); assert.equal(asked.length, n);
  seen(false); assert.equal(asked.length, n + 1);
});

test('an answer from before the press does not bring a copied text back', async () => {
  await put('Eggs'); open(); await until('the text', () => shows('Eggs'));
  let go; const old = { texts: waiting(), backMs: 20000 }, real = desk.pc['POST desk'];
  try {
    desk.pc['POST desk'] = () => new Promise((r) => { go = () => r(old); }); await until('a look', () => go);
    press('Copy'); await until('copied', () => shows('Copied.'));
    desk.pc['POST desk'] = real; go(); await wait(40); assert.ok(shows('Copied.')); assert.ok(!shows('Eggs'));
  } finally { desk.pc['POST desk'] = real; }
});

test('the time for Put it back runs out, and the card goes', async () => {
  await put('Eggs');
  const quick = async (name, body) => { const r = await post(name, body); return name === 'desk' ? { ...r, backMs: 60 } : r; };
  mountDesk(place, { post: quick, every: 15, hiddenEvery: 0 }); await until('the text', () => shows('Eggs'));
  press('Copy'); await until('copied', () => shows('Copied.')); await until('gone', () => place.hidden); assert.equal(doc.activeElement, h1);
});

test('what a text is, in both languages, and in the language the page changes to', async () => {
  assert.deepEqual(markOf({ kind: 'draft', to: 'Priya' }), ['Draft for {to}', { to: 'Priya' }]); assert.deepEqual(markOf({ kind: 'draft', to: '' }), ['Draft']);
  assert.deepEqual(markOf({ kind: 'answer', from: 'Todoist' }), ['From {name}', { name: 'Todoist' }]); assert.deepEqual(markOf({ kind: 'answer', from: 'connected' }), ['From a connected service']);
  assert.deepEqual(markOf({ kind: 'answer', from: '' }), ['An answer']); assert.deepEqual(markOf({ kind: 'own', from: '' }), ['Your own words']);
  await put('Draft'); open(); await until('the text', () => shows('Your own words'));
  lang = 'zh'; events['page-language'](); assert.ok(shows('来自你的眼镜')); assert.ok(shows('你自己的话')); button('复制'); assert.ok(shows('Draft'), 'the text itself stays as it is');
  navigator.languages = ['zh-TW']; events['page-language'](); assert.equal(place.lang, 'zh-Hant'); button(traditional('复制'));
  // every sentence of the card has its Chinese
  const code = source.slice(source.indexOf('const STYLE')).replace(/^ *\/\/.*$/gm, '');
  for (const [, , text] of code.matchAll(/(['"])([A-Z][a-z]+(?:[ .][^'"\n]*)?)\1/g)) if (!/^(?:Cmd|Ctrl)$/.test(text)) assert.ok(ZH[text], `no Chinese for: ${text}`);
  for (const key of ['Cmd', 'Ctrl']) assert.ok(ZH[`Not copied yet. The text is selected: press ${key}+C.`], key);
});

test('nothing of a text is kept in the browser, logged, or put in the title or the address', async () => {
  const line = console.log, lines = []; console.log = (...x) => lines.push(x);
  try { await put('marmalade'); open(); await until('the text', () => shows('marmalade')); press('Copy'); await until('copied', () => shows('Copied.')); } finally { console.log = line; }
  assert.deepEqual(kept, []); assert.deepEqual(lines, []); assert.equal(doc.title, 'CanUEven'); assert.ok(!said.join().includes('marmalade'));
  assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML|outerHTML|document\.write|(?:local|session)Storage|console\.|location|textarea'|'input'/);
});

test('a draft changed on the glasses after it was put here: an open page shows its new words', async () => {
  const run = (asked, text) => desk.run(asked, ctx({ write: async () => text })), tap = (id) => desk.phone['POST desk-put'](ctx(), { body: { id } });
  const { tool: { id } } = await run({ do: 'write', form: 'reply', to: 'Priya', say: 'yes, gladly' }, 'Yes, gladly.');
  await tap(id); open(); await until('the draft', () => shows('Yes, gladly.'));
  await run({ do: 'change', id, how: 'shorter' }, 'Yes.'); await tap(id);
  await until('the new words', () => shows('Yes.') && !shows('gladly'));
  press('Copy'); await until('copied', () => shows('Copied.')); assert.equal(clip, 'Yes.');
});

test('a text changed since the page last looked: copying the old words is not called a success, and the new one takes its place', async () => {
  const real = { 'POST desk': desk.pc['POST desk'], 'POST desk-copied': desk.pc['POST desk-copied'] };
  // the computer's side as it is with a new id for new words: the old id is not there any more
  let texts = [{ id: 'old', at: 1, text: 'Yes, gladly.', kind: 'draft', to: 'Priya', from: '' }];
  try {
    desk.pc['POST desk'] = () => ({ texts, backMs: 300 });
    desk.pc['POST desk-copied'] = (c, { body }) => ({ ok: texts.some((t) => t.id === body.id) });
    open(); await until('the draft', () => shows('Yes, gladly.'));
    const change = () => { texts = [{ id: 'new', at: 2, text: 'Yes.', kind: 'draft', to: 'Priya', from: '' }]; };
    change(); press('Copy');
    await until('the warning', () => shows('Copied, but this text has changed or gone.'));
    assert.ok(!shows('gladly'), 'the old words leave the page'); assert.ok(place.all((e) => e.tag === 'button' && !e.hidden && e.textContent === 'Put it back').length === 0);
    await until('the new words', () => shows('Yes.')); assert.ok(shows('Check before you paste.'), 'the line is still there');
    await wait(150); assert.ok(said.includes('Copied, but this text has changed or gone. Check before you paste.'));
    await until('the line goes', () => !shows('Check before')); assert.ok(shows('Yes.'));
    texts = []; press('Remove'); await until('the line', () => shows('This text had already changed or gone.')); assert.ok(!shows('Copied'));
  } finally { Object.assign(desk.pc, real); }
});

test('an id that goes and a new one in its place: the new words show by themselves, and the keyboard is not left nowhere', async () => {
  const real = desk.pc['POST desk'];
  let texts = [{ id: 'a', at: 1, text: 'Old words', kind: 'own', to: '', from: '' }];
  try {
    desk.pc['POST desk'] = () => ({ texts, backMs: 20000 });
    open(); await until('the text', () => shows('Old words')); button('Copy').focus();
    texts = [{ id: 'b', at: 2, text: 'New words', kind: 'own', to: '', from: '' }];
    await until('the new words', () => shows('New words')); assert.ok(!shows('Old words')); assert.equal(place.all((e) => e.tag === 'li').length, 1);
    assert.equal(doc.activeElement, place.all((e) => e.tag === 'h2')[0], 'not on the new Copy: the words are read first');
  } finally { desk.pc['POST desk'] = real; }
});

test('Put it back with 5 texts waiting already: the card says so, and it can be tried again', async () => {
  await put('Eggs'); open(); await until('the text', () => shows('Eggs'));
  press('Copy'); await until('copied', () => shows('Copied.'));
  const real = desk.pc['POST desk-back'];
  try {
    desk.pc['POST desk-back'] = () => ({ ok: false, why: 'full' });
    press('Put it back'); await until('the line', () => shows('Not put back: 5 texts wait already. Copy or remove one first.'));
    assert.ok(!shows('no longer')); button('Put it back');
  } finally { desk.pc['POST desk-back'] = real; }
  press('Put it back'); await until('back', () => shows('Eggs')); assert.ok(!shows('5 texts'));
});

test('the keyboard is brought into view where it goes, and stays beside a line that runs out', async () => {
  for (const text of ['Eggs', 'Milk']) { await put(text); await wait(5); }
  const seen = [], was = El.prototype.scrollIntoView;
  El.prototype.scrollIntoView = function (how) { seen.push([this, how.block]); };
  try {
    const quick = async (name, body) => { const r = await post(name, body); return name === 'desk' ? { ...r, backMs: 60 } : r; };
    mountDesk(place, { post: quick, every: 15, hiddenEvery: 0 }); await until('the texts', () => shows('Eggs'));
    press('Copy'); await until('copied', () => shows('Copied.'));                          // Milk, the newer one
    assert.deepEqual(seen.at(-1), [button('Put it back'), 'nearest']);
    await until('the line goes', () => !shows('Copied.'));
    const eggs = place.all((e) => e.tag === 'h3')[0];
    assert.equal(doc.activeElement, eggs, 'on the next text\'s name, not up at the heading'); assert.deepEqual(seen.at(-1), [eggs, 'nearest']);
    refuse = true; command = false; press('Copy'); await until('the line', () => shows('press Cmd+C'));
    assert.match(seen.at(-1)[0].textContent, /press Cmd\+C/);
  } finally { El.prototype.scrollIntoView = was; }
});

test('Home holds the card: an empty hidden place before the parts of a state, mounted by the page, and left alone by its translation', () => {
  const html = read('panel.html'), at = html.indexOf('<div class="gap" id="desk" hidden></div>');
  assert.ok(at > html.indexOf('id="cannot"') && at < html.indexOf('id="home-glass"'), 'after what puts something right, before the rest of Home');
  assert.match(read('panel.js'), /mountDesk\(\$\('desk'\), \{ post: \(name, body\) => post\(`pc\/\$\{name\}`, body\)/);
  // a text of the card stands on Home: the page's Chinese does not reach into it
  const words = { nodeType: 3, nodeValue: 'Copy\n  Remove' }, card = { closest: (css) => (css.includes('#desk') ? card : null) };
  words.parentElement = card;
  const fake = (nodes = []) => {
    const el = { nodeType: 1, hidden: false, parentElement: null, contains: () => false, getAttribute: () => null, setAttribute() {}, focus() {}, closest: () => null };
    el.ownerDocument = { createTreeWalker: () => { let i = 0; return { currentNode: el, nextNode: () => nodes[i++] ?? null }; } };
    return el;
  };
  const page = new Map([['home', fake([words])]]), $ = (id) => { if (!page.has(id)) page.set(id, fake()); return page.get(id); };
  const win = new EventTarget(); win.Event = Event; win.MutationObserver = class { observe() {} };
  lang = 'zh'; makeScreens({ $, win });
  place.hidden = true;                                       // no card was opened here
  assert.equal(words.nodeValue, 'Copy\n  Remove');
});
