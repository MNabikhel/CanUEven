// Chinese on the glasses: where lines break, what a sign that cannot be shown becomes, and the drawn screens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wrap, wrapDots, pixelsOf, seen, timeText } from '../glasses/text.js';
import { linesOf, pagesOf, widthOf, newCard, cardScreen, waitingLang } from '../glasses/card.js';
import { makeTools } from '../glasses/index.js';
import { inPlace, wordsIn } from '../glasses/language.js';
import { linesThatFit } from '../glasses/paint.js';
import { bars, bigWords } from '../glasses/draw.js';
import { failure } from '../glasses/phone.js';

const han = (n) => '汉'.repeat(n);
const NOT_FIRST = /^[，。！？：；”）》】]/, NOT_LAST = /[“（《【]$/;
const right = (lines, name) => lines.forEach((l, i) => {
  if (i) assert.doesNotMatch(l, NOT_FIRST, `${name}: ${l}`);
  if (i < lines.length - 1) assert.doesNotMatch(l.trimEnd(), NOT_LAST, `${name}: ${l}`);
});
const AWKWARD = [`${han(27)}，好的`, `${han(25)}USB，好的`, `${han(27)}”好的`, `${han(27)}》好的`, `${han(27)}】好的`,
  `${han(26)}（好的）`, `${han(26)}“好的”`, `${han(26)}《好的》`, `${han(22)}（Roadmap）好`];
const paintFits = (s) => pixelsOf(s) <= 540;

test('no line begins with a closing mark or ends with an opening one', () => {
  for (const s of AWKWARD) {
    for (const [name, lines] of [['wrap', wrap(s, 44, 9)], ['wrapDots', wrapDots(s, 540, 9)], ['linesOf', linesOf(s)], ['paint', linesThatFit(s, paintFits)]]) {
      right(lines, name);
      assert.equal(lines.join(''), s, name);
    }
  }
});

test('one character is not left alone on a line', () => {
  const s = `${han(27)}吗？`;
  for (const lines of [wrap(s, 44, 9), wrapDots(s, 540, 9), linesOf(s), linesThatFit(s, paintFits)]) assert.equal(lines.at(-1), '汉吗？');
});

test('an answer is broken before the glasses get it, so that they cannot break it wrongly', () => {
  const text = `${han(25)}价格$1,234,567.89元。${han(20)}圆周率约等于3.14159，发邮件用e-mail就可以。`;
  const shown = pagesOf(text).flatMap((p) => p.split('\n'));
  assert.ok(shown.every((l) => widthOf(l) <= 560), shown.join('|'));
  right(shown, 'page');
  for (const whole of ['$1,234,567.89', '3.14159', 'e-mail']) assert.ok(shown.some((l) => l.includes(whole)), whole);
  const english = 'The quick brown fox jumps over the lazy dog, and then it goes home for the night. '.repeat(4);
  assert.ok(pagesOf(english).every((p) => !p.includes('\n')), 'English is left to the glasses, as before');
});

test('signs the glasses show as nothing are written with ones they can show', () => {
  assert.equal(seen('✓ ✔ ⚠ ► ☐ ♫ ✅'), '√ √ ! ▶ □ ♬ √');
  assert.equal(seen('1⅓ 杯，⅔'), '1 1/3 杯，2/3');
  assert.equal(seen('⚠️ Hot'), '! Hot');
  assert.equal(seen('plain words, 汉字 • ½'), 'plain words, 汉字 • ½');
  assert.match(readFileSync(new URL('../app.html', import.meta.url), 'utf8'), /const s = seen\(text\)/);
});

test('signs as wide as a Chinese character are counted so', () => {
  for (const c of '①○●■▶★℃Ⅱ') { assert.equal(widthOf(c), 20, c); assert.equal(pixelsOf(c), 20, c); }
});

test('a long Chinese name beside a bar stays on its own line', () => {
  const screen = bars([{ name: '房租和物业管理费用', value: 3, text: '约420元左右' }, { name: 'Food', value: 1, text: '1,200' }], { words: [] });
  const [names, values] = screen.texts.slice(-2).map((t) => t.text.split('\n'));
  assert.ok(widthOf(names[0]) <= 171 && names[0].endsWith('...'), names[0]);
  assert.equal(names[1], 'Food');
  assert.ok(widthOf(values[0]) <= 140);
});

test('large words in Chinese go over several lines', () => {
  const drawn = [];
  const pen = { canvas: {}, font: '', measureText(s) { return { width: [...s].length * parseInt(this.font.split(' ')[1], 10) }; },
    fillRect() {}, fillText(s) { drawn.push(s); }, getImageData: (x, y, w, h) => ({ data: new Uint8Array(w * h * 4) }) };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const words = '我对花生和海鲜过敏，请问这道菜里面有没有放这些东西？';
    bigWords(words, 560, 144);
    assert.ok(drawn.length > 1);
    assert.equal(drawn.join(''), words);
    right(drawn, 'bigWords');
    assert.ok(drawn.every((l) => [...l].length * parseInt(pen.font.split(' ')[1], 10) <= 552), drawn.join('|'));
    drawn.length = 0;
    bigWords('Where is the station', 560, 144);
    assert.equal(drawn.join(' '), 'Where is the station');
  } finally { delete globalThis.document; }
});

test('a time of day in Chinese says morning or afternoon in Chinese', () => {
  const at = new Date(2026, 11, 22, 14, 20);
  assert.equal(timeText(at, { hour12: true, lang: 'zh' }), '下午2:20');
  assert.equal(timeText(at, { hour12: true, lang: 'zh-Hant' }), '下午2:20');
  assert.equal(timeText(at, { hour12: true }), '2:20 PM');
  assert.equal(timeText(at, { hour12: false, lang: 'zh' }), '14:20');
});

const page = readFileSync(new URL('../app.html', import.meta.url), 'utf8');

test('the words around a typed Chinese question are Chinese before the computer has answered', () => {
  for (const [last, script, want] of [['en', '', 'zh'], ['en', 'traditional', 'zh-Hant'], ['zh-Hant', '', 'zh-Hant']]) {
    const lang = waitingLang('法国首都是哪里', last, script), shown = cardScreen(newCard('法国首都是哪里', { lang }));
    assert.equal(lang, want);
    assert.doesNotMatch(`${shown.main} ${shown.bottom}`, /Tap|Thinking/);
  }
  assert.equal(waitingLang('what is the moon', 'zh', 'traditional'), 'en');
  assert.match(page, /newCard\(q, \{ lang: waitingLang\(q, menuLang, health\?\.stt\?\.chinese\), \.\.\.more \}\)/);
});

test('the clock on a Chinese screen of a tool says morning or afternoon in Chinese', () => {
  const Intl12 = Intl.DateTimeFormat, at = new Date(2026, 11, 22, 12, 30).getTime(), drawn = [];
  const pen = { canvas: {}, font: '', measureText: (s) => ({ width: [...s].length * 10 }) };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  Intl.DateTimeFormat = function (l, o) { const real = new Intl12(l, o); return o?.hour && !o.minute ? { resolvedOptions: () => ({ ...real.resolvedOptions(), hour12: true }) } : real; };
  try {
    const tools = makeTools({ draw: (words, full, picture, scene) => scene && drawn.push(scene), say() {}, home() {}, now: () => at });
    for (const [tool, lang] of [[{ kind: 'timer', do: 'start', seconds: 300, label: '茶' }, 'zh'], [{ kind: 'timer', do: 'start', seconds: 3600, at: at + 3600000, clock: 810, label: '电话' }, 'zh'],
      [{ kind: 'list', do: 'start', title: '购物', items: ['牛奶'] }, 'zh-Hant'], [{ kind: 'focus', do: 'start', work: 25, rest: 5 }, 'zh']]) {
      drawn.length = 0;
      tools.take({ ...tool, lang });
      const clocks = drawn.at(-1).texts.filter((t) => /12:30/.test(t.text));
      assert.equal(clocks[0]?.text.trim(), '下午12:30', tool.kind);
      assert.ok(clocks[0].w >= pixelsOf('下午12:30') + 8, `${tool.kind}: ${clocks[0].w}`);
    }
  } finally { Intl.DateTimeFormat = Intl12; delete globalThis.document; }
  // and the other places that write a time of day: none leaves the language out
  for (const file of ['app.html', ...['timer', 'list', 'steps', 'focus', 'app'].map((f) => `glasses/${f}.js`)]) {
    const bare = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').split('\n').filter((l) => /\btimeText\(/.test(l) && !/timeText\([^\n]*?lang[:\s}]/.test(l));
    assert.deepEqual(bare, [], file);
  }
});

test('a full stop on its own, after a button named in English, becomes the Chinese one', () => {
  const stop = { nodeType: 3, nodeValue: '.' }, nodes = [{ nodeType: 1, getAttribute: () => null }, stop];
  const part = { ownerDocument: { createTreeWalker: () => { let i = 0; return { currentNode: nodes[0], nextNode: () => nodes[++i] ?? null }; } } };
  inPlace(part, wordsIn('zh', { '.': '。' }));
  assert.equal(stop.nodeValue, '。');
  inPlace(part, wordsIn('en', { '.': '。' }));
  assert.equal(stop.nodeValue, '.');
});

const settle = () => new Promise((done) => setImmediate(done));
function shownBy(failing) {
  const g = { screen: '' };
  g.tools = makeTools({ draw: (words) => { g.screen = words; }, say() {}, home() {}, hear: async () => true, deaf() {}, voice: () => true,
    post: async () => { if (failing) throw new Error(failing); return {}; }, get: async () => ({}) });
  return g;
}

test('no space after a full-width colon, and one way to write "step 2"', () => {
  for (const [lang, need, note] of [['zh', '需要：面粉、鸡蛋', '煎饼：第 1 步'], ['zh-Hant', '需要：面粉、鸡蛋', '煎饼：第 1 步']]) {
    const g = shownBy();
    g.tools.take({ kind: 'steps', do: 'start', lang, title: '煎饼', need: ['面粉', '鸡蛋'], steps: [{ text: '混合。', seconds: 0 }] });
    assert.ok(g.screen.includes(need), JSON.stringify(g.screen));
    g.tools.down();
    g.tools.close();
    assert.ok(g.tools.note.includes(note), g.tools.note);
  }
});

test('that the computer cannot be reached is said in the language of the screen', async () => {
  const lost = "Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi? If so, scan the code again.";
  for (const [lang, want] of [['zh', '连不上电脑'], ['zh-Hant', '連不上電腦'], ['en', "Can't reach the computer"]]) {
    assert.ok(failure(lang, lost).startsWith(want), failure(lang, lost));
    const g = shownBy(lost);
    g.tools.take({ kind: 'practice', do: 'start', lang, who: 'A', about: 'B', opener: 'C?', turns: 3 });
    g.tools.typed('hello');
    await settle(); await settle();
    assert.ok(g.screen.replace(/\n/g, ' ').includes(want), g.screen);
  }
  // every screen that shows why something failed goes through the same words
  for (const f of ['app', 'builder', 'captions', 'cards', 'interpreter', 'kept', 'photo', 'practice', 'quiz', 'speak']) assert.match(readFileSync(new URL(`../glasses/${f}.js`, import.meta.url), 'utf8'), /failure\(/, f);
});
