// The display on the computer's page is painted with the boxes and drawings the glasses get: the same words at the same
// places as test/screens/render.mjs paints them. The words stay on the page for a screen reader, and are read instead of
// the painting where it cannot be made. No browser here: a stand-in canvas writes down what is painted.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakePage } from './fixtures/dom.mjs';
import { layout, linesIn, paintLayout } from './screens/frame.mjs';
import * as lensPaint from '../panel/lens-paint.js';
import { makeScreen } from './screens/capture.mjs';
import { makeLook } from '../panel/look.js';
import { newCard, cardScreen } from '../glasses/card.js';
import { VOICE_TEXT } from '../glasses/voice.js';
import { digitsIn } from '../glasses/blocks.js';

let ink = [];                                                 // everything painted, in order
const plain = { width: 0, height: 0 };
function context(canvas) {
  const own = { canvas, font: '', fillStyle: '', measureText: (t) => ({ width: [...String(t)].length * (Number(/([\d.]+)px/.exec(own.font)?.[1] ?? 20) / 2) }),
    getImageData: (x, y, w, h) => ({ ...plain, width: w, height: h, data: new Uint8ClampedArray(4) }), createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    fillText: (text, x, y) => { ink.push(['text', text, Math.round(x), Math.round(y), own.fillStyle]); }, putImageData() {}, drawImage: (from, ...at) => { ink.push(['picture', ...at.map(Math.round)]); } };
  return new Proxy(own, { get: (o, name) => (name in o ? o[name] : () => ({ addColorStop() {} })), set: (o, name, v) => { o[name] = v; return true; } });
}
const canvasOf = (el) => { const c = context(el); el.getContext = () => c; return el; };
globalThis.Path2D ??= class { constructor() { return new Proxy({}, { get: () => () => {} }); } };

function page(t, { canPaint = true, post = async () => ({}) } = {}) {
  const was = { document: globalThis.document, MutationObserver: globalThis.MutationObserver, getComputedStyle: globalThis.getComputedStyle };
  t.after(() => Object.assign(globalThis, was));
  const document = fakePage(), make = document.createElement, els = {};
  document.createElement = (tag) => (tag === 'canvas' ? canvasOf(make(tag)) : make(tag));
  globalThis.document = document; globalThis.MutationObserver = class { observe() {} }; globalThis.getComputedStyle = () => ({ color: '#4df08c' });
  const $ = (id) => (els[id] ??= Object.assign(document.createElement('div'), { id }));
  const box = document.createElement('div'); els['lens-picture'] = canPaint ? canvasOf(make('canvas')) : make('canvas'); $('lens-picture').hidden = true; box.append($('lens'), $('lens-picture'));
  const look = makeLook({ $, busy: () => false, say() {}, tryIt() {}, build() {}, call: async () => new Promise(() => {}), post, type() { $('typed').textContent = 'here'; },
    draw(text) { $('lens-picture').hidden = true; box.classList.remove('drawn'); $('lens').textContent = text; } });
  return { $, look, drawn: () => box.classList.contains('drawn') && !$('lens-picture').hidden };
}
/** What render.mjs paints for this frame, without the last step: the painted sheet laid on the canvas in sight. */
const asRendered = (frame) => { ink = []; const c = document.createElement('canvas'); const bad = paintLayout(c.getContext('2d'), layout(frame), { sharp: 2, spare: () => document.createElement('canvas') }); assert.deepEqual(bad, []); return ink; };
const asPainted = (act) => { ink = []; act(); assert.deepEqual(ink.at(-1), ['picture', 0, 0], 'the finished sheet is laid on the display'); return ink.slice(0, -1); };

test('the checks and the page paint with one and the same code', () => { assert.deepEqual([layout, linesIn, paintLayout], [lensPaint.layout, lensPaint.linesIn, lensPaint.paintLayout]); });

const clock = (seconds) => Date.UTC(2026, 11, 26, 13, 5) + seconds * 1000;
const SCREENS = {
  timer: { kind: 'timer', do: 'start', seconds: 600, label: '', lang: 'en' }, list: { kind: 'list', do: 'start', title: 'Shopping', items: ['milk', 'eggs'], lang: 'en' },
  steps: { kind: 'steps', do: 'start', title: 'Tea', need: [], steps: [{ text: 'Boil the water', seconds: 0 }, { text: 'Pour it over the leaves', seconds: 180 }], lang: 'en' }, focus: { kind: 'focus', do: 'start', work: 25, rest: 5, rounds: 4, lang: 'en' },
  zones: { kind: 'zones', now: clock(0), reach: [clock(-3 * 86400), clock(9 * 86400)], places: [{ name: '', here: true, clocks: [[clock(-3 * 86400), 60]] }, { name: 'Tokyo', clocks: [[clock(-3 * 86400), 540]] }], head: '', answer: '', lang: 'en' }, 'timer in Chinese': { kind: 'timer', do: 'start', seconds: 600, label: '面条', lang: 'zh' },
};
for (const [name, tool] of Object.entries(SCREENS)) {
  test(`painted on the computer as on the glasses: ${name}`, (t) => {
    t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
    const { $, look, drawn } = page(t), glasses = makeScreen();
    const got = asPainted(() => look.open(tool)); glasses.tools.take(tool);
    const should = asRendered(glasses.frame());
    assert.ok(should.length > 2, 'something is painted'); assert.deepEqual(got, should); assert.ok(drawn());
    const read = glasses.frame().text.replace(/(?:^[█\u3000 ]*█[█\u3000 ]*\n){5}/m, (five) => `${digitsIn(five.split('\n').slice(0, 5))}\n`);     // digits drawn with blocks are read as digits
    assert.equal($('lens').textContent, read, 'the words are there for a screen reader');
  });
}

test('an app paints its own drawing, and its words stay', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const picture = { shapes: [{ text: '7', at: [288, 120], size: 120, align: 'center' }], bottom: 'Tap: one more', words: 'Glasses: 7' }, { look, $, drawn } = page(t);
  const got = asPainted(() => look.open({ kind: 'app', do: 'run', app: { id: 'water', name: 'Water Count' }, lang: 'en', view: { id: 's1', n: 1, lines: ['Glasses: 7'], picture } }));
  assert.deepEqual(got, asRendered({ picture })); assert.ok(drawn()); assert.match($('lens').textContent, /Glasses: 7/);
});

test('an answer is the card of the glasses, a page at a time, and a tap leads to the field', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const { look, $, drawn } = page(t), q = 'tell me about the moon', long = 'The moon is a ball of rock that goes round the earth. '.repeat(20).trim(), whole = `Q: ${q}\n\n${long}`;
  const card = (at) => ({ card: cardScreen(newCard(q, { lang: 'en', parts: [long], writing: false, at })) });
  assert.deepEqual(asPainted(() => look.answers(q, whole, long, 'en')), asRendered(card(0)));
  assert.equal($('tool-row').hidden, false, 'it has more than one page'); assert.equal($('lens').textContent, whole); assert.ok(drawn());
  assert.deepEqual(asPainted(() => $('t-down').say('click')), asRendered(card(1)));
  assert.deepEqual(asPainted(() => $('t-up').say('click')), asRendered(card(0)));
  $('t-tap').say('click'); assert.equal($('typed').textContent, 'here');
  look.answers(q, `Q: ${q}\n\nRock.`, 'Rock.', 'en'); assert.equal($('tool-row').hidden, true, 'one page: nothing to press');
  // a timer rings over it and is stopped: the answer is back as it was
  look.open({ ...SCREENS.timer, seconds: 5 }); look.away(); look.answers(q, `Q: ${q}\n\nRock.`, 'Rock.', 'en');
  t.mock.timers.tick(7000); assert.match($('lens').textContent, /Time's up/); t.mock.timers.tick(2000); $('t-tap').say('click'); assert.equal($('lens').textContent, `Q: ${q}\n\nRock.`); assert.ok(drawn());
});

test('with nothing open the display shows the time, as the first screen of the glasses does', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  ink = []; const { drawn } = page(t); assert.ok(drawn());
  assert.ok(ink.some((i) => i[0] === 'text' && /\d:05/.test(i[1])), JSON.stringify(ink));
});

test('while the model thinks, the sign of the glasses goes round', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const { look, drawn, $ } = page(t);
  const first = asPainted(() => look.thinks('why', 'Thinking')); assert.ok(first.some((i) => i[1] === 'why')); assert.ok(drawn());
  ink = []; t.mock.timers.tick(3000); assert.ok(ink.length > 0, 'painted again'); assert.equal($('lens').textContent, 'Thinking');
});

test('the same screen is not painted twice', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const { look, drawn } = page(t);
  look.tells('Hello'); ink = []; look.tells('Hello'); assert.deepEqual(ink, []); assert.ok(drawn());
});

test('where it cannot be painted, or does not fit, the words are read', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const none = page(t, { canPaint: false }); none.look.open(SCREENS.timer); assert.ok(!none.drawn()); assert.match(none.$('lens').textContent, /Timer/);
  const much = page(t), text = 'A line of its own\n'.repeat(20); much.look.tells(text); assert.ok(!much.drawn()); assert.equal(much.$('lens').textContent, text);
});

test('the boxes are the ones the glasses page makes (app.html), arrangement by arrangement', () => {
  const app = fs.readFileSync(new URL('../app.html', import.meta.url), 'utf8'), tips = Object.fromEntries([...app.match(/const TIP_AT = \{([^}]*)\}/)[1].matchAll(/(\w+): (\d+)/g)].map(([, k, v]) => [`TIP_AT.${k}`, Number(v)]));
  const made = (code) => [...code.matchAll(/box\('(\w+)', ([\w.]+), (\d+)/g)].map(([, name, y, h]) => [name, tips[y] ?? Number(y), Number(h)]);
  const line = (start) => { const found = app.split('\n').filter((l) => l.includes(start)); assert.equal(found.length, 1, start); return found[0]; };
  const [full, card] = line('const textObject = full ?').split(/ : \[touchBox\(\), box\('top'/), here = (frame) => layout(frame).texts.map((b) => [b.name, b.y, b.h]);
  assert.deepEqual(here({ card: { top: 'a', main: 'b', tip: 'c', bottom: 'd' } }), made(`box('top'${card}`)); assert.equal(made(`box('top'${card}`).length, 4);
  assert.deepEqual(here({ text: 'one line', full: true }), made(full)); assert.equal(made(full).length, 1);
  assert.deepEqual(here({ text: 'Timer\n\nTap: pause   Double tap: close', full: true }), made(line("if (full === 'tool') return")));
  const voice = made(line('VOICE_TEXT }, box(')); voice[0] = ['main', VOICE_TEXT.yPosition, VOICE_TEXT.height];
  assert.deepEqual(here({ voice: { shapes: [], main: 'a', tip: 'b', bottom: 'c' } }), voice);
});

test('a time drawn with blocks is read out as a time', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const { $, look } = page(t); look.open({ kind: 'timer', do: 'start', seconds: 600, label: '', lang: 'en' });
  assert.match($('lens').textContent, /^Timer\n\n10:00\nTap: pause/); assert.doesNotMatch($('lens').textContent, /█/);
});

test('a deleted answer does not come back: not by a touch, not after a tool, not when the display is in sight again', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const { look, $ } = page(t), long = 'A private answer. '.repeat(60).trim(), gone = () => { assert.doesNotMatch($('lens').textContent, /private/); assert.doesNotMatch(JSON.stringify(ink), /private/); };
  look.answers('q', `Q: q\n\n${long}`, long, 'en'); assert.equal($('tool-row').hidden, false); assert.equal($('try-copy').hidden, false);
  ink = []; look.wipe(); gone(); assert.equal($('tool-row').hidden, true); assert.equal($('try-copy').hidden, true);
  $('t-down').say('click'); $('t-up').say('click'); t.mock.timers.tick(3000); gone();
  // it stood under a timer
  look.answers('q', `Q: q\n\n${long}`, long, 'en'); look.answer({ tool: { kind: 'timer', do: 'start', seconds: 600, label: '', lang: 'en' }, under: `Q: q\n\n${long}` });
  ink = []; look.wipe(); gone(); assert.match($('lens').textContent, /Timer/, 'the timer is no part of the conversation');
  $('t-close').say('click'); t.mock.timers.tick(2000); gone();
});

test('an answer that is still being written can be read page by page, and stays on that page', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const { look, $ } = page(t), words = 'The moon is a ball of rock that goes round the earth. ', whole = (n) => `Q: q\n\n${words.repeat(n)}`;
  look.thinks('q', 'Thinking'); t.mock.timers.tick(1000); look.writes('q', whole(20), words.repeat(20)); assert.equal($('tool-row').hidden, false);
  const second = asPainted(() => $('t-down').say('click')); assert.ok(second.some(([kind, text]) => kind === 'text' && /2\/\d/.test(text)), 'which page this is');
  t.mock.timers.tick(1000); const later = asPainted(() => look.writes('q', whole(40), words.repeat(40)));
  assert.ok(later.some(([kind, text]) => kind === 'text' && /2\/\d/.test(text)), 'more words: still the second page');
  look.answers('q', whole(40), words.repeat(40), 'en'); assert.ok(ink.some(([, text]) => /2\/\d/.test(text)), 'finished: still there');
});

test('one page: no touch is named, since there is nothing to touch; and what is written from right to left is left to the browser', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: clock(0) });
  const { look, $, drawn } = page(t); const got = asPainted(() => look.answers('q', 'Q: q\n\nRock.', 'Rock.', 'en'));
  assert.ok(got.some(([, text]) => /Rock/.test(text))); assert.ok(!got.some(([, text]) => /Tap/.test(text)));
  for (const text of ['السماء زرقاء بسبب تشتت الضوء', 'השמיים כחולים', 'आकाश नीला है']) { look.answers('q', `Q: q\n\n${text}`, text); assert.ok(!drawn(), text); assert.match($('lens').textContent, new RegExp(text)); }
});

test('the page empties the display in one place only, so that nothing deleted stays behind the picture', () => {
  const js = fs.readFileSync(new URL('../panel.js', import.meta.url), 'utf8');
  assert.deepEqual(js.split('\n').filter((l) => l.includes("lens('')")), ["function wipeDisplay() { wipes += 1; after = []; talk?.cancel(); if (look) look.wipe(); else lens(''); }"]);
  assert.equal(js.match(/wipeDisplay\(\);/g).length, 2, 'Work IQ switched off, and "This conversation" deleted'); assert.match(js, /cleared: wipeDisplay/);
});
