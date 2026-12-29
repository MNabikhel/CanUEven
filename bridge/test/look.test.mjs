// What the screens look like, as far as that can be checked without a browser: every colour that
// carries words can be read, in light and dark; and every example of what to say works.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAYINGS, GROUPS, sayingsFor, sayingsOff, sayingsLanguage } from '../glasses/sayings.js';
import { mostlyChinese } from '../glasses/keyboard.js';
import { makeTools } from '../glasses/index.js';
import { buttonsFor, saidTwice, sentences, readOut, ZH, FORMS } from '../glasses/phone.js';
import { makeSheet } from '../glasses/sheet.js';
import { wordsIn } from '../glasses/language.js';
import { makeLook } from '../panel/look.js';
import { featureFor } from '../features/index.mjs';
import { appRequest } from '../apps.mjs';
import { convert } from './make-traditional.mjs';

const at = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(at, file), 'utf8');

/** The named colours of a page: [light, dark]. The dark ones lie over the light ones. */
function colours(file) {
  const blocks = [...read(file).matchAll(/:root \{([^}]*)\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/(--[a-z-]+): (#[0-9a-f]{6});/g)].map((c) => [c[1].slice(2), c[2]])));
  assert.equal(blocks.length, 2, `${file}: colours for light and for dark`);
  return [blocks[0], { ...blocks[0], ...blocks[1] }];
}
/** WCAG contrast ratio of two #rrggbb colours. */
function ratio(a, b) {
  const lum = (hex) => {
    const [r, g, b_] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b_;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function enough(file, most, pairs) {
  for (const [i, c] of colours(file).entries()) {
    for (const [front, backs] of Object.entries(pairs)) {
      for (const back of backs.split(' ')) {
        const f = c[front], b = back === 'black' ? '#000000' : c[back];
        assert.ok(f && b, `${file}: ${front} on ${back}`);
        assert.ok(ratio(f, b) >= most, `${file}, ${i ? 'dark' : 'light'}: ${front} ${f} on ${back} ${b} is ${ratio(f, b).toFixed(2)}, and needs ${most}`);
      }
    }
  }
}

test('words can be read on every colour they stand on, light and dark (4.5 to 1)', () => {
  enough('panel.html', 4.5, {
    ink: 'paper fill fill-over', soft: 'paper fill', stop: 'paper fill', 'on-next': 'next next-over', lens: 'black',
  });
  enough('app.html', 4.5, { ink: 'paper fill fill-over', soft: 'paper fill', 'on-next': 'next next-over', stop: 'paper', lens: 'black' });
  enough('app/splash.html', 4.5, { ink: 'paper calm', soft: 'paper', stop: 'paper', 'on-press': 'press' });
});

test('field borders, the focus ring, and the marks can be seen (3 to 1)', () => {
  enough('panel.html', 3, { edge: 'paper', ink: 'paper fill', paper: 'ink stop' });          // ink: the focus ring, the ring of a wait and a tick; paper: the sign in them
  // the screens that are not rebuilt yet use their old names, each of them one of these colours
  for (const [, name, is] of read('panel.html').match(/\.screen\[data-old\] \{([^}]*)\}/)[1].matchAll(/--([\w-]+): var\(--([\w-]+)\)/g)) assert.ok(['font', ...Object.keys(colours('panel.html')[0])].includes(is), `${name}: ${is}`);
  enough('app.html', 3, { edge: 'paper', ink: 'paper fill' });
  enough('app/splash.html', 3, { ring: 'paper', go: 'line' });
  // what the glasses wait for: its line has a ground, and its button looks like one. No live rule uses a colour that only the old screens have
  const live = read('panel.html').match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\.screen\[data-old\][^{}]*\{[^{}]*\}/g, '');
  const without = [...new Set([...live.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))].filter((name) => !live.includes(`${name}:`) && !read('panel.js').includes(name) && !read('panel/desk.js').includes(name));
  assert.deepEqual(without, []);
  const [, line] = read('panel.js').match(/wantLine\.className = '(\w+)'/), [, button] = read('panel.js').match(/wantGo\.className = '(\w+)'/);
  assert.ok(live.includes(`.${line} .${button}:not(.next) { background: var(--paper)`), 'the button stands out from the ground of the line');
  // what is chosen in the menu has a line at the edge, not only another colour
  assert.match(read('panel.html'), /\.menu::before \{[^}]*background: var\(--ink\)/);
  // the camera of a phone needs the code on white, also on a dark screen
  assert.match(read('panel.html'), /\.code \{ background: #fff;/); assert.match(read('panel.html'), /#qr \{[^}]*background: #fff/);
});

test('the pages bring no colours of their own outside the two lists, so nothing is left light on a dark screen', () => {
  for (const file of ['panel.html', 'app.html', 'app/splash.html']) {
    const css = read(file).match(/<style>([^]*?)<\/style>/)[1].replace(/\/\*[^]*?\*\//g, '').replace(/:root \{[^}]*\}/g, '');
    // black is the display; white is under the code for the phone, under an app and on the display
    const own = (css.match(/(?:[ :(]|%23)#[0-9a-f]{3,6}\b/gi) ?? []).map((c) => c.trim().replace(/^[:(]/, '')).filter((c) => !['#000', '#fff', '#00210f'].includes(c));
    assert.deepEqual(own, [], file);
    // the glow of the listening button is the one see-through colour
    assert.deepEqual([...css.matchAll(/\b(?:rgba?|hsla?)\([^)]*\)/g)].map((m) => m[0]).filter((c) => !c.startsWith('rgb(11 101 64 / ')), [], file);
    assert.doesNotMatch(css, /[:\s](?:white|black|gr[ae]y|silver|red|green|blue|orange|yellow)\s*[;}]/, file);
  }
});

test('the page on the phone has the colours of the menu, name for name', () => {
  const [light, dark] = colours('app.html');
  assert.deepEqual(light, { paper: '#ffffff', ink: '#16181a', soft: '#5a6065', edge: '#80878c', fill: '#eceeef', 'fill-over': '#dfe2e4', next: '#1d3fd0', 'next-over': '#1631ab', 'on-next': '#ffffff', stop: '#b3261e', lens: '#4df08c' });
  assert.deepEqual(dark, { ...light, paper: '#191b1d', ink: '#eceeef', soft: '#a3aaaf', edge: '#737b81', fill: '#2a2e31', 'fill-over': '#363b3f', next: '#4164f5', 'next-over': '#3556e0', stop: '#ff9e92' });
  // the menu gets the same list in its own change: from then on the two are held together
  const menu = colours('panel.html');
  if (menu[0].next) for (const [i, c] of [light, dark].entries()) for (const name of Object.keys(c)) assert.equal(c[name], menu[i][name], `${name}, ${i ? 'dark' : 'light'}`);
});

test('the page on the phone: display and buttons stay in view, only what is between them scrolls, and every button is large enough', () => {
  const page = read('app.html'), css = page.match(/<style>([^]*?)<\/style>/)[1], rule = (name) => css.slice(css.indexOf(`\n  ${name} {`)).match(/\{([^}]*)\}/)[1];
  assert.match(rule('body'), /height: 100vh; height: 100dvh;/); assert.match(rule('body'), /overflow: hidden/);
  assert.match(rule('main'), /flex: 1; min-height: 0; overflow: auto/); assert.match(rule('#low'), /flex: none/); assert.match(rule('#low'), /safe-area-inset-bottom/);
  assert.match(rule('#lens'), /height: 100%;[^}]*overflow: auto/, 'a long answer scrolls in the display');
  assert.match(page, /viewport-fit=cover,interactive-widget=resizes-content/);
  for (const name of ['.btn', '.btn.large', '.text', '#s', 'summary', '.lang']) assert.ok(Number(rule(name).match(/min-height: (\d+)px/)[1]) >= 44, name);
  // the display, then the middle, then the buttons, in this order also for a screen reader; and one place says an answer aloud
  assert.deepEqual([...page.matchAll(/<(?:div class="display"|main id="middle"|div id="low")/g)].length, 3);
  assert.ok(page.indexOf('class="display"') < page.indexOf('id="middle"') && page.indexOf('id="middle"') < page.indexOf('id="low"'));
  assert.equal([...page.matchAll(/aria-live="polite"/g)].length, 1); assert.doesNotMatch(page.match(/<pre id="lens"[^>]*>/)[0], /aria-live|role/);
});

test('the page on the phone: which buttons stand at the thumb', () => {
  const at = { where: 'glasses' };
  assert.equal(buttonsFor({ ...at }), 'talk more'); assert.equal(buttonsFor({ ...at, types: true }), 'type more');
  assert.equal(buttonsFor({ ...at, tool: true }), 'touch'); assert.equal(buttonsFor({ ...at, tool: true, words: true }), 'touch type', 'a tool that waits for words'); assert.equal(buttonsFor({ ...at, tool: true, asking: true }), 'talk more');
  for (const where of ['browser', 'refused']) {                                       // no microphone: nothing says Talk, except to stop
    for (const more of [{}, { asking: true, tool: true }]) assert.equal(buttonsFor({ where, ...more }), 'type more');
    assert.equal(buttonsFor({ where, picture: false }), 'type', 'no empty row'); assert.equal(buttonsFor({ where, busy: true }), 'type talk');
  }
  // while the microphone is on or an answer is on its way, the button that ends it is always there
  for (const where of ['', 'glasses', 'browser', 'refused']) for (const now of ['busy', 'hears']) for (const tool of [true, false]) for (const types of [true, false]) assert.match(buttonsFor({ where, tool, types, [now]: true }), /\btalk\b/);
});

test('the page on the phone: a status stands in the display or above the buttons, never in both, and never in neither', () => {
  for (const [status, display] of [['Ready.', 'Local AI ready.\nTap to talk.'], ['Listening.', 'Listening...\nTap to send.'], ['Answered.', 'Q: x\n\nFour.'], ['The computer did not answer. Try again.', 'The computer did not answer.\nTap to talk.'], ['', 'Four.']]) assert.ok(saidTwice(status, display), status);
  for (const status of ['The microphone is on. Press "Tap to send", or tap the glasses, to send what you said first. Then ask your typed question.', 'The glasses do not answer.']) assert.ok(!saidTwice(status, 'Q: x\n\nFour.'), status);
  assert.ok(saidTwice('The computer did not answer.', '电脑没有\n回答。', () => '电脑没有回答。'), 'also in Chinese');
  // while the display still shows what stood there before the question, only the line above the buttons says that it is on its way
  for (const status of ['Sending your question...', 'Asking the model...']) { assert.ok(saidTwice(status, 'Thinking...'), status); assert.ok(!saidTwice(status, 'Local AI ready.', undefined, true), status); }
});

test('the page on the phone: a question on its way is not said both in the display and above the buttons', async () => {
  // phone.js on a page of stand-ins: only what it reads and writes
  const elements = new Map(), watchers = [], element = () => ({
    hidden: false, textContent: '', className: '', dataset: {}, attributes: {}, childNodes: [], children: [], style: { setProperty() {} }, firstElementChild: {}, scrollHeight: 0, clientHeight: 0,
    getAttribute(name) { return this.attributes[name] ?? null; }, setAttribute(name, value) { this.attributes[name] = String(value); }, removeAttribute(name) { delete this.attributes[name]; },
    getClientRects: () => [], contains: () => false, after() {}, before() {}, prepend() {}, append() {}, focus() {},
  });
  const $ = (id) => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); };
  const had = { document: globalThis.document, MutationObserver: globalThis.MutationObserver, add: globalThis.addEventListener, dispatch: globalThis.dispatchEvent };
  globalThis.document = { getElementById: $, createElement: element, body: element(), documentElement: element(), activeElement: null };
  globalThis.MutationObserver = class { constructor(does) { this.does = does; } observe(el) { watchers.push([el, this.does]); } };
  globalThis.addEventListener = () => {}; globalThis.dispatchEvent = () => true;
  try {
    let shown;                                    // the Chinese of the line stands beside it
    $('st').after = (el) => { shown = el; };
    const above = () => !($('st').hidden && shown.hidden);
    $('lens').textContent = 'Local AI ready.';
    $('tool-row').hidden = $('answer-row').hidden = true;
    await import('../glasses/phone.js?as-a-page');
    const changed = (id) => { for (const [el, does] of watchers) if (el === $(id)) does([]); };
    // one press: the display is marked busy, the line says so, and the display has the question, all before the page looks
    $('lens').setAttribute('aria-busy', 'true'); $('st').textContent = 'Asking the model...'; $('lens').textContent = 'Q: x\n\nThinking...';
    changed('lens'); changed('st');
    assert.equal(above(), false, 'the display says it');
    // while the display still shows what stood there before, the line is what says that it is on its way
    $('lens').removeAttribute('aria-busy'); $('lens').textContent = 'Four.'; changed('lens');
    $('lens').setAttribute('aria-busy', 'true'); $('st').textContent = 'Asking the model...'; changed('lens'); changed('st');
    assert.equal(above(), true);
    // the two buttons a tool has say what they are in the language of the page, also after it was changed back
    // (a page that started in Chinese: its buttons were first written in Chinese)
    $('lang-zh').onclick(); $('t-tap').dataset.says = $('t-close').dataset.says = ''; changed('tool-row');
    for (const [press, tap, twice] of [['lang-en', 'Tap', 'Double tap'], ['lang-zh', '轻点', '点两下']]) {
      $(press).onclick(); changed('tool-row');
      assert.deepEqual([$('t-tap').textContent, $('t-close').textContent], [tap, twice], press);
    }
  } finally { globalThis.document = had.document; globalThis.MutationObserver = had.MutationObserver; globalThis.addEventListener = had.add; globalThis.dispatchEvent = had.dispatch; }
});

test('the page on the phone: four sentences first, and none twice', () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const health of [{}, { off: ['kept', 'todos'] }, { off: SAYINGS.map((s) => s.by) }]) {
    const { first, more } = sentences(health, lang), all = [...first, ...more.flatMap(([, list]) => list)].map(([, text]) => text);
    assert.equal(new Set(all).size, all.length, lang); assert.equal(first.length, Math.min(4, sayingsFor(health).filter((s) => s.needs !== 'picture' && s.by !== 'apps').length));
    for (const [s] of first) assert.notEqual(s.by, 'apps', 'building an app is not one of the first');
  }
  assert.deepEqual(sentences({}, 'en').first.map(([s]) => s.id), ['open', 'sums', 'timer', 'list']);
});

test('every example of what to say does what it is listed under, in every language', async () => {
  const folder = path.join(os.tmpdir(), `canueven-examples-${process.pid}`), appsFolder = path.join(folder, 'apps');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: ['I parked on level 3', '我把车停在三楼'].map((text, i) => ({ id: `${i}0000000`, text, at: Date.now() })) }));
  for (const s of SAYINGS) {
    for (const lang of ['en', 'zh', 'zh-Hant']) {
      const words = s.words[lang];
      assert.ok(words?.title && typeof words.about === 'string' && words.say.length, `${s.id}: words in ${lang}`);
      for (const text of words.say) {
        assert.equal(Boolean(appRequest(text)), s.by === 'apps', `${text}: an app`);
        const got = await featureFor(text, { text, zh: lang !== 'en', lang, typed: true, later() { return this; }, folder, appsFolder, script: (t) => (lang === 'zh-Hant' ? convert(t) : t), cfg: { workIq: s.needs === 'workiq' } });
        assert.equal(got?.feature.name ?? '', s.by === 'apps' ? '' : s.by, `${text}: which feature takes it`);
        if (s.by === 'basics') assert.equal(got.asked.kind, s.id, `${text}: which tool`);
      }
    }
  }
  fs.rmSync(folder, { recursive: true, force: true });
  assert.equal(new Set(SAYINGS.map((s) => s.id)).size, SAYINGS.length);
  // one list for all three places, in groups, with an app to build and one to open near the top
  const at = SAYINGS.map((s) => GROUPS.findIndex((g) => g.id === s.group));
  assert.deepEqual(at, at.toSorted((a, b) => a - b)); assert.equal(new Set(at).size, GROUPS.length); assert.ok(!at.includes(-1));
  for (const id of ['apps', 'open', 'captions', 'practice', 'cards', 'kept', 'papers', 'sums', 'picture', 'todos']) assert.ok(SAYINGS.some((s) => s.id === id), id);
  assert.deepEqual(SAYINGS.slice(0, 4).map((s) => s.id), ['open', 'apps', 'calendar', 'todos'], 'the best first');
  // nothing is shown for what is switched off or not connected, only the way to set it up
  const ids = (list) => list.map((s) => s.id), off = { off: ['kept', 'todos'], workIq: { on: false } };
  assert.ok(!ids(sayingsFor(off)).includes('todos') && ids(sayingsFor(off)).includes('calendar')); assert.deepEqual(ids(sayingsOff(off)), ['todos', 'kept']);
  const work = { off: ['calendar', 'todos'], workIq: { on: true } }; assert.ok(ids(sayingsFor(work)).includes('workiq') && !ids(sayingsFor(work)).includes('calendar')); assert.deepEqual(sayingsOff(work), []);
  for (const g of GROUPS) for (const lang of ['en', 'zh', 'zh-Hant']) assert.equal(g.words[lang].length, 2, g.id);
  // an app costs minutes and perhaps money: on the phone its example is filled in, not sent
  assert.match(read('glasses/look.js'), /s\.by === 'apps'\) \{ \$\('q'\)\.value = text; toType\(\); return; \}/);
});

test('the examples are in a language the computer listens for, and in the reader\'s own when it is one of them', () => {
  assert.equal(sayingsLanguage(['en', 'zh'], ['en-GB']), 'en');
  assert.equal(sayingsLanguage(['en', 'zh'], ['zh-CN', 'en']), 'zh');
  assert.equal(sayingsLanguage(['en', 'zh'], ['zh-TW']), 'zh-Hant');
  assert.equal(sayingsLanguage(['en'], ['zh-CN']), 'en');
  assert.equal(sayingsLanguage(['zh'], ['en-US']), 'zh');
  assert.equal(sayingsLanguage([], ['de']), 'en');
  assert.equal(sayingsLanguage(undefined, undefined), 'en');
  // the characters chosen in Settings count for more than the browser's
  assert.equal(sayingsLanguage(['zh'], ['en-US'], 'traditional'), 'zh-Hant');
  // Simplified is only what Settings starts with: a page in Traditional characters keeps its examples in them
  assert.equal(sayingsLanguage(['en', 'zh'], ['zh-TW'], 'simplified'), 'zh-Hant'); assert.equal(sayingsLanguage(['en', 'zh'], ['zh-CN'], 'traditional'), 'zh-Hant');
  assert.equal(sayingsLanguage(['en', 'zh'], ['en-US'], 'traditional'), 'en');
  assert.match(read('server.mjs'), /stt: \{[^}]*\bchinese\b/, 'the pages are told which characters were chosen');
});

test('the examples and the tools are drawn by files the pages can fetch, and never as HTML', () => {
  assert.match(read('app.html'), /<script type="module" async src="glasses\/look\.js"><\/script>/);
  assert.match(read('panel.js'), /import\('\.\/panel\/look\.js'\)/);
  for (const file of ['glasses/look.js', 'glasses/keyboard.js', 'panel/look.js']) assert.doesNotMatch(read(file), /innerHTML|insertAdjacentHTML|outerHTML|document\.write/, file);
});

test('what a swipe and a tap show is read out, not only drawn', () => {
  const said = [], tools = makeTools({ draw() {}, say: (text) => said.push(text) });
  tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['milk', 'eggs'], lang: 'en' });
  for (const [what, heard] of [['down', /^eggs, not ticked, 2 of 2$/], ['up', /^milk, not ticked, 1 of 2$/], ['tap', /^milk, ticked\. eggs, not ticked, 2 of 2$/]]) {
    const before = said.length;
    tools[what]();
    assert.equal(said.length, before + 1, what);
    assert.match(said.at(-1), heard);
  }
});

test('text that is mostly Chinese is told apart from English and Japanese', () => {
  assert.ok(mostlyChinese('计时 5:00'));
  for (const text of ['Set a timer', '', 'The word 茶 means tea', '東京の天気は晴れです']) assert.ok(!mostlyChinese(text), text);
});

test('the computer\'s page in Traditional characters: a timer set there rings in them too, also one that another sentence brought with it', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const names = ['document', 'MutationObserver', 'navigator'], before = names.map((n) => Object.getOwnPropertyDescriptor(globalThis, n));
  t.after(() => names.forEach((n, i) => (before[i] ? Object.defineProperty(globalThis, n, before[i]) : delete globalThis[n])));
  const set = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  set('document', { body: {}, activeElement: null }); set('MutationObserver', class { observe() {} });
  const timer = { kind: 'timer', do: 'start', seconds: 20, label: '', lang: 'zh' };                     // as the computer sends it while Settings has Simplified for the glasses
  for (const [lang, sent, rings] of [['zh-Hant', { tool: timer }, /時間到[^]*輕點：停止/], ['zh-Hant', { also: [{ tool: timer }] }, /時間到[^]*輕點：停止/], ['zh', { tool: timer }, /时间到[^]*轻点：停止/], ['zh-Hant', { tool: { ...timer, lang: 'en' } }, /Time's up/]]) {
    set('navigator', { languages: [{ zh: 'zh-CN', 'zh-Hant': 'zh-TW' }[lang]] });
    const els = {}, $ = (id) => (els[id] ??= { textContent: '', hidden: false, setAttribute() {}, removeAttribute() {}, contains: () => false, focus() {} });
    const look = makeLook({ $, draw: (text) => { $('lens').textContent = text; }, say() {}, busy: () => false, call() {}, post: async () => ({}), tryIt() {}, build() {} });
    look.answer(sent); t.mock.timers.tick(21_000);
    assert.match($('lens').textContent, rings, lang);
  }
});

test('Try it on the computer: a closed timer shows when it is up, and one that rings on another screen is marked in the menu', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const before = [globalThis.document, globalThis.MutationObserver];
  t.after(() => { [globalThis.document, globalThis.MutationObserver] = before; });
  globalThis.document = { body: {}, activeElement: null };
  globalThis.MutationObserver = class { observe() {} };
  const els = {}, $ = (id) => (els[id] ??= { textContent: '', hidden: false, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, contains: () => false, focus() {} });
  $('try-news').hidden = true;
  const rung = [], sent = [];
  const look = makeLook({ $, draw: (text) => { $('lens').textContent = text; }, say() {}, busy: () => false, call() {}, post: async (name) => { sent.push(name); return {}; }, tryIt() {}, build() {}, rings: (rings, seen) => rung.push([rings, seen]) });
  assert.equal(typeof look.asking.hour12, 'boolean', 'the computer writes times as this page does'); assert.match(read('panel.js'), /'X-Tools': btoa\([^\n]*look\.asking/);
  assert.ok(look.open({ kind: 'timer', do: 'start', seconds: 20, label: '', lang: 'en' }));
  assert.equal($('tool-row').hidden, false);
  assert.equal($('lens').attrs['aria-live'], 'off', 'every second of a timer is not read out');
  $('t-close').onclick();
  assert.equal($('tool-row').hidden, true);
  assert.match($('lens').textContent, /^0:20 timer: up at \d/);
  t.mock.timers.tick(10_000);
  $('try').hidden = true;
  t.mock.timers.tick(11_000);
  assert.match($('lens').textContent, /Time's up/);
  assert.equal($('try-news').hidden, false);
  $('try').hidden = false;
  t.mock.timers.tick(1000);
  assert.equal($('try-news').hidden, true);
  $('t-tap').onclick();
  assert.doesNotMatch($('lens').textContent, /0:\d\d|Time's up/, 'nothing of the timer is left');
  // one that stands open on the display rings too, on whatever screen is open, and can be stopped from there
  const timer = (seconds, label) => assert.ok(look.open({ kind: 'timer', do: 'start', seconds, label, lang: 'en' }));
  timer(5, 'pasta'); timer(6, 'tea');
  $('try').hidden = true;
  t.mock.timers.tick(3000); assert.deepEqual([rung.at(-1), $('try-news').hidden], [['', false], true]);
  look.quiet(); t.mock.timers.tick(2000); assert.deepEqual([rung.at(-1), $('try-news').hidden], [["Time's up: Pasta", false], false], 'nothing rang yet: it stopped nothing');
  t.mock.timers.tick(2000);
  $('try').hidden = false; t.mock.timers.tick(1000); assert.deepEqual([rung.at(-1), $('try-news').hidden], [["Time's up: Pasta", true], true], 'on Try it the display shows it');
  $('try').hidden = true; t.mock.timers.tick(1000);
  look.quiet(); assert.deepEqual([rung.at(-1), $('try-news').hidden], [["Time's up: Tea", false], false], 'the one that is up too');
  t.mock.timers.tick(1000); look.quiet(); assert.deepEqual([rung.at(-1), $('try-news').hidden, look.held().timers], [['', false], true, []]);
  // a question that waits for a yes, and an app's own screen, are nothing that rings: OK there would be a yes
  assert.ok(look.open({ kind: 'reminders', do: 'set', id: 'r1', text: 'Friday 9:00\nCall Mum', lang: 'en' })); t.mock.timers.tick(2000);
  const posted = sent.length; look.quiet(); assert.deepEqual([rung.at(-1)[0], sent.length], ['', posted]); assert.match($('lens').textContent, /Set this reminder\?/);
  $('t-close').onclick(); $('try').hidden = false; look.away();
  // the interpreter needs a microphone and a phone to hold out: this screen says where it works
  const talk = { kind: 'interpreter', do: 'start', mine: 'en', them: { code: 'es', name: 'Spanish', intro: '', note: '' }, online: '', mark: '', lang: 'en' };
  assert.equal(look.open(talk), true);
  assert.match($('lens').textContent, /works on the glasses, and on the page that opens on your phone/);
  assert.equal($('tool-row').hidden, true, 'no buttons that lead nowhere');
  assert.ok(look.open({ ...talk, do: 'choose', languages: [], lang: 'zh' })); assert.match($('lens').textContent, /翻译在眼镜上/);
  assert.equal(look.open({ ...talk, do: 'phrase', asked: 'Hello', text: 'Hola', parts: [] }), false, 'one sentence: the answer in words is shown');
  look.away(); look.open(talk); assert.equal($('lens').attrs['aria-live'], 'off', 'read out once, not twice');
  look.away();
  assert.equal($('lens').attrs['aria-live'], 'polite');
});

test('the large letters cover the whole phone: the margins of the page around them do not count', () => {
  assert.doesNotMatch(read('app.html').match(/<style>([^]*?)<\/style>/)[1], /(?:^|[\s,}])section\b/, 'no rule of the page is for every section');
  assert.match(read('glasses/sheet.js'), /\n#sheet \{[^}]*inset: 0;[^}]*margin: 0; padding: 0;/);
  // two columns of buttons are for a phone on its side: an upright one with the keyboard up is as low, and narrow
  assert.match(read('glasses/sheet.js'), /@media \(max-height: 460px\) and \(min-width: 560px\) \{ #sheet-foot/);
});

test('Apps: an example does not write over a description the person was typing', () => {
  assert.match(read('panel.js'), /if \(own\) note\('app-note'[^\n]*else want\.value = text;/);
  // and the examples and tools exist once, however fast the menu is pressed
  assert.match(read('panel.js'), /looking \?\?= import\('\.\/panel\/look\.js'\)/);
});

// Found under Windows' contrast themes (forced colours), which replace the page's colours: the glasses
// pictures were painted black, a field showed no focus, every calendar tab looked chosen, and a button
// that cannot be pressed looked like one that can.
test('forced colours: the pictures keep their green, and focus, the chosen tab and a button that is off can be told', () => {
  const css = read('panel.html').match(/@media \(forced-colors: active\) \{([^\n]*)\}\n/)[1];
  assert.match(css, /canvas \{[^}]*forced-color-adjust: none/);
  assert.match(css, /\.field:focus-within \{[^}]*outline: 2px solid CanvasText/);
  assert.match(css, /\.tabs \[aria-pressed="false"\] \{[^}]*border-color: Canvas;/);
  assert.match(css, /\.btn\[aria-disabled="true"\] \{[^}]*color: GrayText/);
});

// Found with a screen reader's eyes on the phone page.
test('phone: under the large letters of the interpreter the page cannot be reached; what it says is still heard', () => {
  const element = (id = '') => ({ id, children: [], hidden: false, inert: false, textContent: '', value: '', style: {}, classList: { toggle() {}, remove() {}, contains: () => false },
    attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, hasAttribute(k) { return k in this.attrs; }, append(...els) { this.children.push(...els.filter((e) => typeof e === 'object')); }, addEventListener() {}, focus() {} });
  const body = element(), main = element('middle'), low = element('low'), say = element('say'), already = element('next');
  say.attrs['aria-live'] = 'polite'; already.inert = true; body.append(already, main, low, say);
  const sheet = makeSheet({ tap() {}, typed() {}, doc: { head: element(), body, createElement: () => element(), activeElement: null }, win: element() });
  const what = { language: 'es', text: 'Hola', labels: { sheet: 's', turn: 't', hide: 'h', back: 'b', type: 'y' } };
  const state = () => [already, main, low, say].map((e) => Boolean(e.inert));
  sheet(what); assert.deepEqual(state(), [true, true, true, false]);
  const root = body.children.find((e) => e.id === 'sheet'), show = body.children.find((e) => e.id === 'sheet-show');
  assert.ok(!root.inert && !show.inert);
  sheet(null); assert.deepEqual(state(), [true, false, false, false], 'only what the sheet set is set back');
  sheet(what); root.children.at(-1).children.at(-1).children.at(-1).onclick(); assert.deepEqual(state(), [true, false, false, false], 'put away with its button');
});

test('phone: on the Chinese page what is read out about the download is in Chinese, and an answer is left as it came', () => {
  const t = wordsIn('zh', ZH, FORMS), why = 'Getting the speech model ready (a one-time download of about 480 MB, 40% done). Typed questions already work.';
  assert.match(readOut(why, why, t), /已完成 40%/);
  assert.equal(readOut('Ready.', '', t), '已就绪。');
  assert.equal(readOut('The bus took too long to answer.', 'Answered.', t), 'The bus took too long to answer.');
});

test('phone: the link on the way to the glasses is tall enough to touch, and a very low page scrolls as a whole', () => {
  const css = read('app.html').match(/<style>([^]*?)<\/style>/)[1];
  assert.match(css, /#next a \{[^}]*padding: 13px 0/);
  const low = css.match(/@media \(max-height: 350px\) and \(max-width: 559px\) \{([^]*?)\n  \}/)?.[1] ?? '';
  assert.match(low, /body \{[^}]*height: auto;[^}]*overflow: visible/);
  assert.match(low, /main \{[^}]*flex: none;[^}]*overflow: visible/);
});

test("phone, Windows' contrast themes: app pictures, the box's focus, the microphone's dot and an example that waits can be told", () => {
  const forced = read('app.html').match(/@media \(forced-colors: active\) \{([^\n]*)\}\n/)[1];
  assert.match(forced, /#lens-drawn \{[^}]*forced-color-adjust: none;[^}]*color: var\(--lens\)/);
  assert.match(forced, /#typed:focus-within \{[^}]*outline: 2px solid Highlight/);
  assert.match(forced, /\.saying\[aria-disabled="true"\] \{[^}]*color: GrayText/);
  assert.match(read('glasses/sheet.js'), /@media \(forced-colors: active\) \{ #sheet\.on #sheet-text::before \{[^}]*background: CanvasText/);
});

test('behind the large letters nothing can be reached with the keyboard', () => {
  const node = (id = '') => ({ id, hidden: false, inert: false, children: [], style: {}, classList: { toggle() {}, remove() {}, contains: () => false }, value: '', textContent: '', dir: '', lang: '',
    setAttribute() {}, addEventListener() {}, focus() {}, append(...all) { this.children.push(...all); }, scrollHeight: 0, clientHeight: 0, scrollWidth: 0, clientWidth: 0 });
  const main = node('main'), said = node('say'), body = node('body'); body.children.push(main, said);
  const sheet = makeSheet({ tap() {}, typed: () => false, win: { addEventListener() {} }, doc: { head: node(), body, activeElement: null, createElement: () => node() } });
  sheet({ language: 'fr', text: 'Bonjour', labels: {} });
  assert.deepEqual([main.inert, said.inert], [true, false], 'the status line is still read out');
  sheet(null); assert.equal(main.inert, false);
});

test('phone: where a tap stops something (a build, a ringing timer), the Tap button says Stop', () => {
  const src = read('glasses/phone.js'), says = new RegExp(src.match(/does = \/(.+?)\/m\.test/)[1], 'm');
  for (const line of ['Tap: stop   Double tap: hide', 'Tap: stop   Up: +1 min', '轻点：停止   点两下：隐藏', '輕點：停止   點兩下：隱藏']) assert.match(line, says);
  for (const line of ['Tap: yes   Swipe: go on', 'Tap: pause   Double tap: close', 'Tap: stopwatch']) assert.doesNotMatch(line, says);
});

test('phone: a button of the answer that goes while it works does not lose the keyboard', async () => {
  const src = read('app.html').match(/async function pressed\(id, does\) \{[^]*?\n\}/)[0];
  for (const [left, comesBack] of [['body', true], ['main', true], ['main', false], ['b', true], ['b', false]]) {
    const doc = {}, el = (name) => ({ name, offsetParent: {}, focus() { if (name !== 'lens' || this.tabIndex === -1) doc.activeElement = this; } });
    const all = { 'a-shorter': el('a-shorter'), middle: el('main'), b: el('b'), lens: el('lens') };
    doc.body = el('body'); doc.activeElement = all['a-shorter'];
    const menu = async () => { doc.activeElement = left === 'body' ? doc.body : left === 'main' ? all.middle : all.b; if (!comesBack) all['a-shorter'].offsetParent = null; };
    await new Function('$', 'document', 'menu', `${src}; return pressed`)((id) => all[id], doc, menu)('a-shorter', 'shorter');
    assert.equal(doc.activeElement.name, comesBack ? 'a-shorter' : 'lens', `left on ${left}`);
  }
});

test('phone: a timer that rings while the typing box is open has its Stop button', () => {
  const open = { where: 'glasses', tool: true, asking: true, types: true };
  assert.equal(buttonsFor(open), 'type more');
  assert.equal(buttonsFor({ ...open, stops: true }), 'touch type');   // the box stays: somebody may be typing in it
  assert.equal(buttonsFor({ ...open, types: false, stops: true }), 'touch');
  assert.match(read('glasses/phone.js'), /buttonsFor\(\{[^}]*stops: \$\('t-tap'\)\.dataset\.says === 'Stop'/);
});


test('phone: on a very low page a swipe on the display goes on to move the page', () => {
  const css = read('app.html').match(/<style>([^]*?)<\/style>/)[1], low = css.match(/@media \(max-height: 350px\) and \(max-width: 559px\) \{([^]*?)\n  \}/)[1];
  assert.match(low, /#lens \{[^}]*overscroll-behavior: auto/);
});

test('phone: the display keeps the keyboard it has, also when there is nothing to scroll in it', () => {
  assert.match(read('glasses/phone.js'), /else if \(document\.activeElement !== lens\) lens\.removeAttribute\('tabindex'\)/);
});
