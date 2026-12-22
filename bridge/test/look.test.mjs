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
import { makeSheet } from '../glasses/sheet.js';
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
    ink: 'paper surface calm calm-over go-tint care-tint', soft: 'paper surface', stop: 'paper surface', go: 'paper surface', 'on-press': 'press press-over',
    'care-ink': 'care-tint', 'work-ink': 'work-tint', lens: 'black',
  });
  enough('app.html', 4.5, { ink: 'page surface calm', soft: 'page surface', good: 'page', bad: 'page', 'on-press': 'press', 'on-care': 'care', lens: 'black', 'lens-soft': 'black' });
  enough('app/splash.html', 4.5, { ink: 'paper calm', soft: 'paper', stop: 'paper', 'on-press': 'press' });
});

test('field borders, the focus ring, the marks and the menu dot can be seen (3 to 1)', () => {
  enough('panel.html', 3, { edge: 'paper surface', ring: 'paper surface go-tint care-tint calm', go: 'paper surface go-tint', stop: 'paper surface', 'on-mark': 'go stop', 'care-line': 'care-tint' });
  enough('app.html', 3, { edge: 'page surface', ring: 'page surface' });
  enough('app/splash.html', 3, { ring: 'paper', go: 'line' });
  // "not ready" is an empty ring, not only another colour
  assert.match(read('panel.html'), /\.rail \.dot\.bad \{ background: none;/);
  // the camera of a phone needs the code on white, also on a dark screen
  assert.match(read('panel.html'), /#qr \{[^}]*background: #fff/);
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
  assert.match(read('glasses/look.js'), /s\.by === 'apps'\) \{ \$\('q'\)\.focus\(\); return; \}/);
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
  for (const what of ['down', 'up', 'tap']) {
    const before = said.length;
    tools[what]();
    assert.equal(said.length, before + 1, what);
    assert.match(said.at(-1), /milk/);
  }
});

test('text that is mostly Chinese is told apart from English and Japanese', () => {
  assert.ok(mostlyChinese('计时 5:00'));
  for (const text of ['Set a timer', '', 'The word 茶 means tea', '東京の天気は晴れです']) assert.ok(!mostlyChinese(text), text);
});

test('Try it on the computer: a closed timer shows when it is up, and one that rings on another screen is marked in the menu', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1_000_000 });
  const before = [globalThis.document, globalThis.MutationObserver];
  t.after(() => { [globalThis.document, globalThis.MutationObserver] = before; });
  globalThis.document = { body: {}, activeElement: null };
  globalThis.MutationObserver = class { observe() {} };
  const els = {}, $ = (id) => (els[id] ??= { textContent: '', hidden: false, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, contains: () => false, focus() {} });
  $('try-news').hidden = true;
  const look = makeLook({ $, draw: (text) => { $('lens').textContent = text; }, say() {}, busy: () => false, call() {}, post() {}, tryIt() {}, build() {} });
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
  assert.match(read('app.html'), /\n  section \{ padding: 0 24px; margin-top: 30px; \}/);
  assert.match(read('glasses/sheet.js'), /\n#sheet \{[^}]*inset: 0;[^}]*margin: 0; padding: 0;/);
});

test('Apps: an example does not write over a description the person was typing', () => {
  assert.match(read('panel.js'), /if \(own\) note\('app-note'[^\n]*else want\.value = text;/);
  // and the examples and tools exist once, however fast the menu is pressed
  assert.match(read('panel.js'), /looking \?\?= import\('\.\/panel\/look\.js'\)/);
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
