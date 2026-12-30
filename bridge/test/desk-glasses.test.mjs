// A draft on the glasses (glasses/desk.js): what it should say, the draft, on the computer and off again.
// The computer is a stand-in; features/desk.mjs has its own checks in desk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';
import { widthOf, parted, pixelsOf, LINE_WIDTH, LINES } from '../glasses/text.js';
import { convert } from './make-traditional.mjs';
import * as phone from '../glasses/phone.js';
import fs from 'node:fs';

const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };
const later = () => { const p = {}; p.promise = new Promise((yes, no) => { p.yes = yes; p.no = no; }); return p; };
/** The tools, with a computer that answers from `replies` ({ name: value, function or Error }). */
function setUp(replies = {}, more = {}) {
  const g = { drawn: [], home: 0, posts: [], signals: [], t: 1e6, mic: false, sound: null, replies };
  g.tools = makeTools({ draw: (s) => g.drawn.push(s), home: () => { g.home++; g.drawn.push('HOME'); }, now: () => g.t,
    hear: async (fn) => { g.mic = true; g.sound = fn; return true; }, deaf: () => { g.mic = false; g.sound = null; },
    post: async (name, body, signal) => { g.posts.push([name, body]); g.signals.push(signal); const r = replies[name] ?? { ok: true }, v = typeof r === 'function' ? await r(body) : r; if (v instanceof Error) throw v; return v; }, ...more });
  /** Taken, and long enough on the display for a tap to be meant for it. */
  g.take = (tool) => { assert.equal(g.tools.take(tool), true); g.t += 1000; return g; };
  g.do = async (...what) => { for (const x of what) { g.tools[x](); await settle(); g.t += 1000; } };
  g.say = async () => { g.tools.tap(); await settle(); g.sound?.(new Uint8Array(3200)); g.tools.tap(); await settle(); g.t += 1000; };
  g.names = () => g.posts.map(([n]) => n);
  Object.defineProperty(g, 'screen', { get: () => g.drawn.at(-1) });
  return g;
}
const ASK = { kind: 'desk', do: 'ask', id: 'd1', to: 'Priya', lang: 'en' };
const DRAFT = { kind: 'desk', do: 'draft', id: 'd1', to: 'Priya', text: 'Yes, but only from March.', lang: 'en' };
const THERE = { kind: 'desk', do: 'there', id: 'a1', text: 'It is about 380,000 km away.', lang: 'en' };
const LONG = 'I would like to come and see it. '.repeat(37).trim();
const HEARD = { 'practice-hear': { heard: 'yes, but only from March' } };

test('what should it say: spoken, written by the computer, and shown as a draft that is not sent', async () => {
  const wait = later(), g = setUp({ ...HEARD, 'desk-write': () => wait.promise }).take(ASK);
  assert.match(g.screen, /^What should it say to Priya\?\n\nFor example: "[^"]+"\nYou read it first\. Nothing is sent\.\n+Tap: talk {3}Double tap: close$/);
  assert.equal(g.mic, false); assert.equal(g.tools.listens, true); assert.equal(g.tools.wantsWords, true);
  g.tools.tap(); await settle(); assert.equal(g.mic, true); assert.match(g.screen, /Priya\?[^]*Listening\.\.\. Tap when/);
  g.sound(new Uint8Array(3200)); g.tools.tap(); await settle(); g.t += 1000;
  assert.match(g.screen, /^Writing the draft\. Nothing is sent\.\n\nYou said: yes, but only from March\n\nThis can take[^]*Double tap: cancel$/);
  assert.deepEqual(g.posts.at(-1), ['desk-write', { id: 'd1', text: 'yes, but only from March' }]);
  g.tools.tap(); g.tools.hold(); assert.equal(g.tools.typed('more'), false); await settle(); assert.deepEqual(g.names(), ['practice-hear', 'desk-write'], 'once, whatever is touched meanwhile'); assert.equal(g.mic, false);
  wait.yes({ tool: DRAFT }); await settle();
  assert.equal(g.screen, 'Draft for Priya. Not sent.\n\nYes, but only from March.\n\nTo change it, hold and say "shorter".\n\n\n\nTap: put on computer   Hold: change   Double tap: drop');
  assert.equal(g.tools.wantsWords, false); assert.equal(g.tools.keeps, undefined);
});

test('what should it say: holding talks too, and never says "send"; typing works, also without a microphone', async () => {
  const g = setUp({ ...HEARD, 'desk-write': { tool: DRAFT } }).take(ASK);
  assert.equal(g.tools.hold(), true); await settle(); assert.match(g.screen, /Let go when you are done/); assert.doesNotMatch(g.screen, /to send/);
  g.sound(new Uint8Array(3200)); g.t += 1000; g.tools.letGo(); await settle(); assert.match(g.screen, /^Draft for Priya/);
  const h = setUp({ 'desk-write': { tool: DRAFT } }, { voice: () => false }).take({ ...ASK, to: '' });
  assert.match(h.screen, /^What should it say\?\n[^]*Type it in the box/); assert.equal(h.tools.typed('yes'), true); await settle();
  assert.deepEqual(h.posts, [['desk-write', { id: 'd1', text: 'yes' }]]); assert.match(h.screen, /type "shorter"[^]*Tap: put on computer {3}Double tap: drop$/);
  assert.equal(h.tools.typed('shorter'), null, 'on a draft it is a question'); h.tools.away(); assert.deepEqual(h.tools.about, { kind: 'desk', step: 'draft', id: 'd1' });
});

test('a draft without a microphone says "type it in the box": the page on the phone then has the box', () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const typed = setUp({}, { voice: () => false }).take({ ...DRAFT, lang }).screen, spoken = setUp().take({ ...DRAFT, lang }).screen;
    assert.match(typed, /in the box|在框/); assert.equal(phone.namesTheBox?.(typed), true, lang); assert.equal(phone.namesTheBox(spoken), false, `${lang}: with a microphone it is as it was`);
  }
  assert.equal(phone.buttonsFor({ where: 'browser', tool: true, words: true }), 'touch type');
  assert.match(fs.readFileSync(new URL('../glasses/phone.js', import.meta.url), 'utf8'), /buttonsFor\(\{[^}]*words: [^}]*\|\| namesTheBox\(lens\.textContent\), stops:/);
});

test('not written: the sentence is shown, and there is a way on', async () => {
  const g = setUp({ 'desk-write': { reply: 'The model did not write a message. Say it another way and try again.' } }).take(ASK);
  g.tools.typed('hm'); await settle(); g.t += 1000;
  assert.match(g.screen, /to Priya\?\n\nThe model did not write[^]*CanUEven sent nothing to anyone\.\n+Tap: talk/);
  await g.do('tap'); assert.equal(g.mic, true, 'other words'); await g.do('close');
  // no connection: the same words again, or others
  const h = setUp({ 'desk-write': new Error("Can't reach the computer. Is the app running there, is it awake, and is the phone on the same Wi-Fi?") }).take(ASK);
  h.tools.typed('yes'); await settle(); h.t += 1000; assert.match(h.screen, /same Wi-Fi\?\n[^]*Tap: try again {3}Up: say it again/);
  await h.do('tap'); assert.deepEqual(h.posts.map(([, b]) => b.text), ['yes', 'yes']);
  await h.do('up'); assert.match(h.screen, /For example/); await h.do('tap'); assert.equal(h.mic, true);
  // too long ago: the computer has forgotten who it was for, so the next words are a whole sentence
  const late = setUp({ 'desk-write': { reply: 'Not done: that was too long ago. Say it once more.', why: 'late' } }).take(ASK);
  late.tools.typed('yes'); await settle(); assert.match(late.screen, /^Not done: that was[^]*Tap: talk/); assert.equal(late.tools.tap(), false);
});

test('a model that does not answer is given up after four minutes, and the words are still there', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const g = setUp({ 'desk-write': () => new Promise(() => {}) }).take(ASK);
  g.tools.typed('yes'); await settle(); t.mock.timers.tick(239000); await settle(); assert.match(g.screen, /^Writing/);
  t.mock.timers.tick(1000); await settle(); assert.match(g.screen, /took too long to write[^]*sent nothing[^]*try again/); assert.equal(g.signals[0].aborted, true);
});

test('a tap puts the draft on the computer, once; a swipe takes it off, and it can be put there again', async () => {
  const wait = later(), g = setUp({ 'desk-put': () => wait.promise });
  g.tools.take(DRAFT); g.t += 500; g.tools.tap(); await settle(); assert.deepEqual(g.posts, [], 'that tap was for the screen before');
  g.t += 200; g.tools.tap(); g.tools.tap(); await settle(); assert.match(g.screen, /Yes, but only[^]*One moment\.\.\.$/); g.tools.tap(); await settle();
  assert.deepEqual(g.posts, [['desk-put', { id: 'd1' }]]);
  wait.yes({ ok: true }); await settle();
  assert.equal(g.screen, 'On your computer. Nothing was sent.\n\nYes, but only from March.\n\nCopy it on Home there, before you close CanUEven.\nTo change it, swipe down first.\n\n\nTap: talk   Down: take it off   Double tap: close');
  g.tools.down(); await settle(); assert.equal(g.posts.length, 1, 'a swipe that was on its way takes nothing off'); g.t += 1000;
  g.tools.down(); g.tools.down(); await settle(); assert.deepEqual(g.names(), ['desk-put', 'desk-off']);
  assert.match(g.screen, /^Taken off the computer\. Not sent\.\n\nYes, but only/); g.t += 1000;
  await g.do('tap'); assert.deepEqual(g.names(), ['desk-put', 'desk-off', 'desk-put']); assert.match(g.screen, /^On your computer/);
  assert.equal(g.tools.tap(), false, 'the next tap talks'); g.tools.away(); assert.equal(g.tools.about?.step, 'there', 'what is on the computer is not changed from here'); assert.equal(g.tools.waiting, false);
});

test('a long draft: any page can be put there, and what nobody said stands on each of them', async () => {
  const check = 'Check this, you did not say it: Monday, 3', g = setUp().take({ ...DRAFT, text: LONG, check }), seen = [];
  for (let i = 0; i < 20; i++) { assert.ok(g.screen.includes(check)); assert.match(g.screen, /^Draft for Priya\. Not sent\. {3}\d\/\d/); if (seen.at(-1) !== g.screen) seen.push(g.screen); g.tools.down(); }
  assert.ok(seen.length > 3); assert.match(seen[0], /1\/\d, swipe/); assert.doesNotMatch(seen.at(-1), /swipe/);
  assert.equal(seen.flatMap((s) => s.split('\n').filter((l) => /\b(?:would|like|come|see|it|I|to|and)\b/.test(l) && !/^(?:Draft|Check|Tap)/.test(l))).join(' '), LONG, 'every word, once');
  for (let i = 0; i < 20; i++) g.tools.up(); assert.equal(g.screen, seen[0]);
  await g.do('tap'); assert.deepEqual(g.names(), ['desk-put']);
});

test("the tap waits until it was surely not the first half of Even's menu", async () => {
  for (const how of ['untap', 'false']) {
    const wait = later(), g = setUp({}, { sure: () => wait.promise }).take(DRAFT);
    g.tools.tap(); await settle(); assert.deepEqual(g.posts, []); assert.match(g.screen, /One moment/);
    if (how === 'untap') g.tools.untap(); wait.yes(false); await settle();
    assert.deepEqual(g.posts, [], how); assert.match(g.screen, /Tap: put on computer/);
  }
  for (const [how, then] of [['close', /^Draft dropped/], ['away', null], ['forget', null]]) {       // called off while it waits, and then it was surely a tap
    const wait = later(), g = setUp({}, { sure: () => wait.promise }).take(DRAFT);
    g.tools.tap(); if (how === 'forget') forget(g); else g.tools[how](); wait.yes(true); await settle();
    assert.ok(!g.names().includes('desk-put'), how); if (then) assert.match(g.screen, then);
  }
  const wait = later(), g = setUp({}, { sure: () => wait.promise }).take(DRAFT); g.tools.tap(); wait.yes(true); await settle(); assert.deepEqual(g.names(), ['desk-put']);
});
/** "Forget everything", as a tool on the same page has it done. */
const forget = (g) => g.tools.take({ kind: 'touch', do: 'forget', lines: ['Forgotten.'], lang: 'en' });

test('a double tap drops the draft and says so; on the question it only closes', async () => {
  const g = setUp().take(DRAFT); await g.do('close');
  assert.deepEqual(g.posts, [['desk-drop', { id: 'd1' }]]); assert.match(g.screen, /^Draft dropped\. Nothing was sent\./); assert.equal(g.tools.tap(), false);
  await g.do('close'); assert.equal(g.tools.open, ''); assert.equal(g.posts.length, 1);
  const h = setUp(HEARD).take(ASK); await h.do('tap'); assert.equal(h.mic, true); await h.do('close'); assert.equal(h.mic, false); assert.equal(h.tools.open, ''); assert.deepEqual(h.names(), ['desk-drop']);
});

test('refused: "5 texts wait already" does not lose the draft; what was copied or is too old is over', async () => {
  const full = { ok: false, why: 'full', en: 'Not done: 5 texts wait on the computer already. Copy or remove one there first.', zh: '没有放上去' };
  const g = setUp({ 'desk-put': full }).take(DRAFT); await g.do('tap');
  assert.match(g.screen, /^Not done: 5 texts[^]*CanUEven sent nothing to anyone\.\n+Tap: back$/);
  for (const touch of ['tap', 'close']) { await g.do(touch); assert.match(g.screen, /^Draft for Priya/, touch); assert.ok(!g.names().includes('desk-drop')); await g.do('tap'); assert.match(g.screen, /^Not done/); }
  g.tools.away(); assert.equal(g.tools.about.id, 'd1'); assert.equal(g.tools.goBack(), true);
  g.replies['desk-put'] = { ok: true }; g.t += 1000; await g.do('tap', 'tap'); assert.match(g.screen, /^On your computer/);
  for (const why of ['late', 'gone']) { const h = setUp({ 'desk-put': { ok: false, why, en: 'Because.', zh: '因为。' } }).take(DRAFT); await h.do('tap'); assert.match(h.screen, /^Because\.[^]*Tap: talk/); assert.equal(h.tools.tap(), false); }
  const zh = setUp({ 'desk-put': full }).take({ ...DRAFT, lang: 'zh' }); await zh.do('tap'); assert.match(zh.screen, /^没有放上去/);
});

test('no connection: said, tried again with a tap, and the draft stays', async () => {
  const g = setUp({ 'desk-put': new Error("Can't reach the computer."), 'desk-off': new Error("Can't reach the computer.") }).take(DRAFT); await g.do('tap');
  assert.match(g.screen, /^Can't reach the computer\.\n\nCanUEven sent nothing to anyone\.\n+Tap: try again {3}Double tap: back$/);
  await g.do('close'); assert.match(g.screen, /^Draft for Priya/); await g.do('tap'); g.replies['desk-put'] = { ok: true }; await g.do('tap'); assert.match(g.screen, /^On your computer/);
  await g.do('down'); assert.match(g.screen, /^Can't reach[^]*Tap: try again {3}Double tap: close/); g.replies['desk-off'] = { ok: true }; await g.do('tap'); assert.match(g.screen, /^Taken off/);
  assert.deepEqual(g.names(), ['desk-put', 'desk-put', 'desk-put', 'desk-off', 'desk-off']);
});

test('no answer for ten seconds is said, and one that comes after all still counts, but not over something newer', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const waits = [], g = setUp({ 'desk-put': () => { const p = later(); waits.push(p); return p.promise; } }).take(DRAFT);
  await g.do('tap'); t.mock.timers.tick(10000); await settle(); assert.match(g.screen, /does not answer, so it may not be there yet[^]*sent nothing/);
  waits[0].yes({ ok: true }); await settle(); assert.match(g.screen, /^On your computer/);
  g.take(DRAFT); await g.do('tap'); t.mock.timers.tick(10000); await settle(); g.t += 1000; await g.do('tap'); waits[2].yes({ ok: true }); await settle(); g.t += 1000;
  await g.do('down'); assert.match(g.screen, /^Taken off/); waits[1].yes({ ok: true }); await settle(); assert.match(g.screen, /^Taken off/);
});

test('"shorter": the question is about the draft, and the changed one takes its place', async () => {
  const g = setUp().take(DRAFT);
  assert.equal(g.tools.hold(), false, 'the page listens'); assert.equal(g.tools.talk(), false); g.tools.away(); assert.deepEqual(g.tools.about, { kind: 'desk', step: 'draft', id: 'd1' });
  g.take({ ...DRAFT, text: 'From March.', changed: true }); assert.match(g.screen, /^Changed, for Priya\. Not sent\.\n\nFrom March\./); assert.doesNotMatch(g.screen, /only/);
  await g.do('tap'); assert.match(g.screen, /^On your computer[^]*From March/);
});

test('an unrelated question, a timer that rings or the phone in the pocket do not lose the draft', async () => {
  const g = setUp().take(DRAFT); g.tools.away(); g.drawn.push('Four.'); assert.equal(g.tools.waiting, true); g.t += 5000;
  g.tools.tap(); assert.match(g.screen, /^Draft for Priya/); g.tools.tap(); await settle(); assert.deepEqual(g.posts, [], 'the second tap of two'); g.t += 1000; assert.equal(g.tools.rest('left'), true); g.tools.wake(); assert.match(g.screen, /^Draft for Priya/);
  g.take({ kind: 'timer', do: 'start', seconds: 5, label: '', lang: 'en' }); g.tools.close(); g.take(DRAFT);
  for (let i = 0; i < 6; i++) { g.t += 1000; g.tools.tick(); }
  assert.match(g.screen, /Time's up/); g.tools.tap(); assert.match(g.screen, /^Draft for Priya/); g.tools.tap(); await settle(); assert.deepEqual(g.posts, []);
});

test('written or put while another question has the display: it waits there and draws over nothing', async () => {
  const wait = later(), g = setUp({ 'desk-write': () => wait.promise }).take(ASK); g.tools.typed('yes'); await settle(); g.tools.away(); assert.equal(g.tools.about, null);
  const n = g.drawn.length; wait.yes({ tool: DRAFT }); await settle(); assert.equal(g.drawn.length, n); assert.equal(g.tools.goBack(), true); assert.match(g.screen, /^Draft for Priya/);
  const put = later(), h = setUp({ 'desk-put': () => put.promise }).take(DRAFT); await h.do('tap'); h.tools.away(); put.yes({ ok: true }); await settle();
  assert.equal(h.tools.goBack(), true); assert.match(h.screen, /^On your computer/); h.tools.away(); assert.equal(h.tools.waiting, false, 'seen once');
});

test('a late answer brings nothing back after closing or forgetting', async () => {
  for (const [tool, name, start] of [[ASK, 'desk-write', (g) => g.tools.typed('yes')], [DRAFT, 'desk-put', (g) => g.tools.tap()], [THERE, 'desk-off', (g) => g.tools.down()]]) {
    for (const end of ['close', 'forget']) for (const answer of [{ tool: DRAFT, ok: true }, null]) {
      const wait = later(), g = setUp({ [name]: () => wait.promise });
      g.take(tool); start(g); await settle(); assert.ok(g.names().includes(name));
      if (end === 'close') g.tools.close(); else { forget(g); g.tools.away(); assert.equal(g.tools.waiting, false); }
      const n = g.drawn.length; if (answer) wait.yes(answer); else wait.no(new Error('lost')); await settle(); g.tools.tick();
      assert.equal(g.drawn.length, n, `${name} ${end}`); if (end === 'close') { assert.equal(g.tools.open, ''); assert.equal(g.tools.waiting, false); }
      if (name === 'desk-write' && end === 'close') { assert.equal(g.signals[0].aborted, true, 'the model stops'); assert.ok(g.names().includes('desk-drop')); }
    }
  }
});

test('"put that on my computer": there at once, a swipe takes it off, a tap asks', async () => {
  const g = setUp().take(THERE); assert.match(g.screen, /^On your computer\. Nothing was sent\.\n\nIt is about 380,000 km away\./); assert.equal(g.tools.tap(), false);
  await g.do('down'); assert.deepEqual(g.posts, [['desk-off', { id: 'a1' }]]); assert.match(g.screen, /^Taken off the computer\. Nothing was sent\.[^]*Tap: talk/); assert.equal(g.tools.tap(), false);
  // said about the draft on the display: off the computer it is that draft again, with what to check
  const h = setUp().take({ ...DRAFT, check: 'Check this, you did not say it: 3' }); h.tools.away(); h.take({ ...THERE, id: 'd1', text: DRAFT.text }); await h.do('down');
  assert.match(h.screen, /^Taken off the computer\. Not sent\.[^]*Check this[^]*Tap: put on computer/); await h.do('tap'); assert.match(h.screen, /^On your computer/);
  const gone = setUp({ 'desk-off': { ok: false, why: 'gone', en: 'It was copied on the computer already.', zh: '' } }).take(THERE); await gone.do('down'); assert.match(gone.screen, /^It was copied on the computer already\./);
});

test('what it holds: a draft for Priya, and nothing once it is closed or forgotten', async () => {
  let page; const spy = { kind: 'spy', create: (p) => { page = p; return { screen: () => ['spy'], take: () => p.open() }; } }, { default: desk } = await import('../glasses/desk.js');
  const g = setUp({}, { kinds: [desk, spy] }).take(DRAFT); assert.deepEqual(page.keeps(), ['a draft for Priya']); g.tools.away(); assert.deepEqual(page.keeps(), ['a draft for Priya'], 'while a question has the display');
  page.forget(); assert.deepEqual(page.keeps(), []); assert.equal(g.tools.goBack(), false); assert.deepEqual(g.posts, []);
  g.take({ ...DRAFT, to: '' }); assert.deepEqual(page.keeps(), ['a draft']); await g.do('close', 'close'); assert.deepEqual(page.keeps(), []);
  const wait = later(), h = setUp({ 'desk-write': () => wait.promise }, { kinds: [desk, spy] }).take(ASK); h.tools.typed('yes'); await settle(); h.tools.away(); page.forget();
  wait.yes({ tool: DRAFT }); await settle(); assert.deepEqual(page.keeps(), []); assert.equal(h.tools.waiting, false); assert.equal(h.signals[0].aborted, true);
});

test('every screen fits, says that nothing was sent, and has its touches in the last line, in all three languages', async () => {
  const names = ['', 'Priya', 'Alexandra-Wilhelmina Featherstonehaugh-Cholmondeley and the whole housing committee', '海淀区第三小学家长委员会的全体老师和家长朋友们还有校长'];
  const texts = { en: [DRAFT.text, LONG, 'W'.repeat(1200)], zh: ['可以，但要从三月开始。', '我想过来看看，三月以后都可以。'.repeat(80)] }; texts['zh-Hant'] = texts.zh.map(convert);
  const why = 'Not done: Work IQ is on, so no drafts or answers go to the computer. Switch Work IQ off in Settings to have them back. Your own words still go: say "Put on my computer:" and the words.', none = { en: /[Nn]othing (?:is|was) sent|[Nn]ot sent|sent nothing/, zh: /没有发送|不会发送/, 'zh-Hant': /沒有傳送|不會傳送/ };
  let n = 0;
  const looks = (g, lang) => { for (const s of g.drawn.splice(0)) { if (s === 'HOME') continue; const lines = s.split('\n'); n++;
    assert.ok(lines.length <= LINES, `${lines.length} lines:\n${s}`); for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH, `${widthOf(l)}: ${l}`);
    assert.doesNotMatch(s, /undefined|\{\w+\}/); if (!/Listening|One moment|正在听|正在聽|请稍等|請稍等|Starting|正在打开|正在開啟/.test(s)) { assert.match(s, none[lang], s); assert.ok(parted(s), `the touches:\n${s}`); } } };
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const to of names) for (const text of texts[lang]) for (const check of ['', `Check this, you did not say it: ${'Monday, 12:30, '.repeat(20)}`]) for (const voice of [true, false]) {
    const g = setUp({ 'practice-hear': { heard: text }, 'desk-write': { tool: { ...DRAFT, to, text, check, lang } } }, { voice: () => voice }), all = async () => { for (let i = 0; i < 40; i++) g.tools.down(); };
    g.take({ ...ASK, to, lang }); if (voice) await g.say(); else g.tools.typed(text); await settle(); await all(); g.t += 1000;
    await g.do('tap', 'down'); await all(); g.replies['desk-put'] = { ok: false, why: 'full', en: why, zh: why }; await g.do('tap', 'tap'); g.replies['desk-put'] = new Error(why); await g.do('tap', 'close', 'close', 'close'); looks(g, lang);
    g.replies['desk-write'] = new Error(why); g.take({ ...ASK, to, lang }); g.tools.typed(text); await settle(); g.take({ ...DRAFT, to, text, check, lang, changed: true }); await all(); g.take({ ...THERE, text, lang }); await g.do('down', 'close'); looks(g, lang);
  }
  assert.ok(n > 500, `${n} screens`);
});

test('the Traditional words say the same as the Simplified ones, screen by screen', async () => {
  const run = async (lang) => { const g = setUp({ 'desk-write': new Error('x') }).take({ ...ASK, to: '', lang }); g.tools.typed('x'); await settle(); g.take({ ...DRAFT, to: '', text: 'x', lang }); await g.do('tap', 'down', 'close', 'close'); return g.drawn; };
  const zh = await run('zh'), tw = await run('zh-Hant'); assert.equal(zh.length, tw.length);
  for (const s of tw) assert.doesNotMatch(s, /[发脑写给轻点两说开]/, s);
});

test('where the glasses take pictures: a sign beside what was done or not, the same words for the phone, and nothing left out', async (t) => {
  const pen = { font: '', measureText: (s) => ({ width: (pixelsOf(s) * parseFloat(pen.font.match(/([\d.]+)px/)[1])) / 17 }) };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  t.after(() => { delete globalThis.document; });
  const g = setUp(), scenes = [];
  const g2 = setUp({}, { draw: (text, full, picture, scene) => scenes.push({ text, scene: scene ?? undefined }) });
  const now = () => scenes.at(-1), all = () => now().scene.texts.map((x) => x.text).join('\n');
  g2.take(DRAFT); assert.match(all(), /^Draft for Priya\. Not sent\./); assert.match(all(), /Tap: put on computer {3}Hold: change {3}Double tap: drop$/);
  await g2.do('tap'); assert.match(all(), /^On your computer\. Nothing was sent\.[^]*Down: take it off/); assert.match(now().text, /Copy it on Home there[^]*To change it, swipe down first/);
  await g2.do('down', 'close'); assert.match(all(), /^Draft dropped\. Nothing was sent\./);
  g2.take({ ...DRAFT, check: 'Check this, you did not say it: 3' }); assert.equal(now().scene, undefined, 'what to check stays words'); assert.match(now().text, /Check this/);
  g2.take({ ...DRAFT, text: LONG }); assert.equal(now().scene, undefined, 'pages stay words');
  assert.equal(g.drawn.length, 0);
});
