// "Take it along": what is held on the computer (features/along.mjs), how it gets to the glasses (one open question,
// features/stage.mjs), and what taps, swipes and a cut connection do there (glasses/along.js). Made-up words only.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import along, { alongRequest, midnight } from '../features/along.mjs';
import stage from '../features/stage.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { makeTools } from '../glasses/index.js';
import { MOST_CARDS, LONGEST } from '../glasses/along-kind.js';
import { cardOf, shapesOf } from '../glasses/along-shapes.js';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { watched } from './fixtures/watch.mjs';

const settle = async () => { for (let i = 0; i < 20; i++) await null; await new Promise((r) => setImmediate(r)); };

// ---- what is said ----------------------------------------------------------------------
test('whole sentences ask for it, and nothing else does', async () => {
  for (const s of ['Show what I took along.', 'show me what I took along', 'please show what I brought along', 'Can you show me what I took along?', 'Show me what I took along, please.', 'OK, show what I took along', '给我看看我随身带着的东西', '显示随身带着的内容', '请给我看看随身带着的东西，谢谢', '看看我随身带着的东西', '顯示我隨身帶著的東西']) assert.equal(alongRequest(s), 'show', s);
  for (const s of ['Done with these.', "I'm done with these", 'Done with these, thanks', '好了，这些用完了', '这些用完了', '這些都不用了']) assert.equal(alongRequest(s), 'done', s);
  for (const s of ['what did I take', 'done', "I'm done with my homework", 'show my cards', 'show my list', 'take milk along', 'what should I take along to a picnic', 'can you show me what to take along', 'are you done with these', '这些是什么', '我带着伞']) assert.equal(alongRequest(s), '', s);
  for (const kind of ['list', 'steps', 'practice', 'timer']) assert.equal(along.match('Done with these', { about: { kind } }), null, `about the ${kind} on the display`);
  for (const s of ['Show what I took along', 'done with these', '看看我随身带着的东西', '这些用完了']) {
    const zh = /\p{Script=Han}/u.test(s), ctx = { text: s, zh, lang: zh ? 'zh' : 'en', typed: true, tools: true, about: null, has: [], timers: [], cfg: { provider: {} }, script: async (t) => t, talk: () => [], maker: { names: () => [], answering: () => false, jobs: () => [], waits: () => false, current: () => ({}), passed() {} }, before: null, features: FEATURES, mark: '' };
    assert.equal((await featureFor(s, ctx))?.feature.name, 'along', s);
  }
});

// ---- on the computer -------------------------------------------------------------------
const pc = async (name, body) => along.pc[`POST ${name}`]({}, { body, query: new URLSearchParams() });
const ask = (query = '', ctx = {}) => stage.phone['GET stage-wait'](ctx, { query: new URLSearchParams(query) });
test('before any phone has asked, the way there counts as open only while a code from before still works', async () => {
  const way = async (ctx) => (await along.pc['POST along'](ctx, { body: {}, query: new URLSearchParams() })).glasses.way;
  assert.equal(await way({}), 'open'); assert.equal(await way({ oldCodes: true }), 'open'); assert.equal(await way({ oldCodes: false }), 'sealed');
  assert.equal(await way({ oldCodes: true, cfg: { workIq: { via: 'program' } } }), 'encrypted', 'with Work IQ on, a phone on the Wi-Fi gets nothing');
});

test('seven at most, 4,000 characters, a likely password asks first, and the same text is not there twice', async () => {
  await pc('along-clear');
  const from = Date.now(); assert.equal((await pc('along-add', { text: `a${'\t'.repeat(1_500_000)}x` })).why, 'long'); assert.equal((await pc('along-add', { text: `a${'\t'.repeat(70_000)}x` })).why, 'long'); assert.ok(Date.now() - from < 1500, 'a sheet of empty cells holds nothing up');
  assert.equal((await pc('along-add', { text: '  \n' })).why, 'empty'); assert.deepEqual(await pc('along-add', { text: 'x'.repeat(LONGEST + 1) }), { why: 'long', most: LONGEST });
  assert.equal((await pc('along-add', { text: 'Tr0ub4dor&3' })).why, 'secret'); assert.equal((await pc('along')).cards.length, 0, 'nothing is held before the yes');
  assert.equal((await pc('along-add', { text: 'Tr0ub4dor&3', sure: true })).cards.length, 1);
  const again0 = await pc('along');
  for (let i = 2; i <= MOST_CARDS; i++) assert.equal((await pc('along-add', { text: `Door ${i}` })).cards.length, i);
  assert.deepEqual(await pc('along-add', { text: 'one more' }), { why: 'full', most: MOST_CARDS, wipes: again0.wipes }); assert.equal((await pc('along')).cards.length, MOST_CARDS, 'none was dropped');
  const again = await pc('along-add', { text: 'Door 2' }); assert.equal(again.cards.length, MOST_CARDS); assert.equal(again.cards.at(-1).text, 'Door 2');
  await pc('along-remove', { id: again.cards[0].id }); assert.equal((await pc('along')).cards.length, MOST_CARDS - 1);
  assert.equal((await pc('along-as', { id: again.id, asText: true })).cards.at(-1).asText, true);
  assert.equal((await pc('along-clear')).cards.length, 0);
});

test('it goes at midnight, with "forget everything" and "done with these", and not with a new conversation', async (t) => {
  assert.equal(new Date(midnight(new Date(2026, 11, 31, 23, 59).getTime())).getTime(), new Date(2027, 0, 1).getTime());
  await pc('along-add', { text: 'B2.14' }); along.forget('idle'); along.forget('new'); along.forget('settings'); assert.equal((await pc('along')).cards.length, 1);
  const line = along.held({}); assert.equal(line.memory, true); assert.match(line.en, /one text you took along, until midnight/); assert.match(line.zh, /随身带着的 1 段/); assert.doesNotMatch(JSON.stringify(line), /B2/);
  along.forget('everything'); assert.equal((await pc('along')).cards.length, 0); assert.equal(along.held({}), null);
  await pc('along-add', { text: 'B2.14' });
  const shown = along.run({ do: 'show' }, { zh: false, lang: 'en' }); assert.equal(shown.reply, 'With you: 1', 'the words are not in the answer'); assert.deepEqual(shown.tool, { kind: 'along', do: 'show', lang: 'en' }, 'nor in the order, which a chat keeps');
  assert.match(along.run({ do: 'done' }, { zh: true, lang: 'zh' }).reply, /清除/); assert.equal((await pc('along')).cards.length, 0); assert.match(along.run({ do: 'show' }, { zh: false, lang: 'en' }).reply, /Nothing is with you/);
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: new Date(2026, 5, 1, 23, 58).getTime() });
  await pc('along-add', { text: 'B2.14' }); const { along: set } = await ask(); assert.equal(set.left, 120_000);
  const open = ask(`along=${set.mark}`); t.mock.timers.tick(120_100);
  assert.deepEqual((await open).along, { mark: '', lang: 'en', left: 0, cards: [] }, 'the page is told at midnight'); assert.equal((await pc('along')).cards.length, 0);
});

test('one open question brings cards and texts, and neither pushes the other out', async () => {
  await pc('along-clear');
  const open = ask('on=1', { encrypted: true }); await pc('along-add', { text: '4711', lang: 'zh-Hant' }); const first = await open;
  assert.equal(first.id, undefined); assert.equal(first.along.lang, 'zh-Hant'); assert.deepEqual(first.along.cards.map((c) => c.text), ['4711']);
  assert.deepEqual((await pc('along')).glasses, { there: true, all: false, way: 'encrypted' });
  const two = [ask(`along=${first.along.mark}&on=1`, { encrypted: true }), ask(`along=${first.along.mark}`)];
  assert.deepEqual((await pc('along')).glasses, { there: true, all: true, way: 'encrypted' }, 'asking with the mark says that the glasses hold it');
  ask(`along=${first.along.mark}`, { encrypted: false }); assert.equal((await pc('along')).glasses.way, 'open', 'a page without glasses gets the cards too: its open connection counts');
  const { id } = await stage.pc['POST stage-send']({ cfg: {}, script: async (s) => s }, { body: { text: 'A note' } });
  for (const got of await Promise.all(two)) { assert.equal(got.id, id); assert.equal(got.along, undefined); }
  await pc('along-add', { text: '4712' }); const both = await ask(`along=${first.along.mark}&on=1`); assert.equal(both.id, id); assert.equal(both.along.cards.length, 2);
  await stage.phone['POST stage-got']({}, { body: { id, glasses: true } }); await along.phone['POST along-shown']({}, { body: { id: both.along.cards[1].id } });
  assert.deepEqual((await ask()).along.cards.map((c) => c.shown), [true, true], 'the one before it needs no showing any more');
  assert.equal((await ask('along=aaaaaaaaaaaa')).along.cards.length, 2, 'a page with a set from before a restart gets this one');
  await pc('along-clear'); assert.deepEqual((await ask('along=aaaaaaaaaaaa')).along.cards, []);
});

// ---- on the glasses --------------------------------------------------------------------
let marks = 0;
const setOf = (...texts) => ({ mark: `m${++marks}`, lang: 'en', left: 3_600_000, cards: texts.map((x, i) => ({ id: `c${i}`, asText: false, shown: false, ...(typeof x === 'string' ? { text: x } : x) })) });
function glasses(more = {}) {
  const g = { drawn: [], home: 0, t: 1_000_000, posts: [], asked: [], news: [], cut: false, screen: 'home' };
  g.tools = makeTools({
    say: (text) => { assert.equal(typeof text, 'string', 'what is read out is one text'); g.said = text; },
    draw: (s) => { g.drawn.push(s); g.screen = s; }, home: (under) => { g.home++; g.screen = under && !under.startsWith('home') ? under : ['home', g.tools.note].join('\n'); }, current: () => g.screen, now: () => g.t, voice: () => true, hear: async () => true, deaf() {},
    get: async (name) => { if (!name.startsWith('stage-wait')) throw new Error('no'); g.asked.push(name); if (g.cut) throw new Error('no connection'); return g.news.shift() ?? new Promise((r) => { g.answer = r; }); },
    post: async (name, body) => { if (g.cut) throw new Error('no connection'); g.posts.push({ name, body }); return {}; }, ...more,
  });
  g.pass = async (s = 1) => { for (let i = 0; i < s; i++) { g.t += 1000; g.tools.tick(); await settle(); } };
  g.send = async (got) => { g.answer(got); await settle(); };
  return g;
}
const TALK = { kind: 'stage', do: 'open', lang: 'en', talk: { id: 'a'.repeat(12), title: 'Monday', kind: 'points', minutes: 5, text: '- One\n- Two' } };

test('a card opens at once, without waiting for the next second, and the page asks again right away', async () => {
  const g = glasses(); await g.pass(); assert.deepEqual(g.asked, ['stage-wait?on=1']);
  const set = setOf('Door code: 0815#'); await g.send({ along: set });
  assert.equal(g.tools.open, 'along'); assert.match(g.screen, /^With you\n\nDoor code:\n0815#/); assert.match(g.said, /0815#/); assert.deepEqual(g.posts, [{ name: 'along-shown', body: { id: 'c0' } }]); assert.equal(g.asked[1], `stage-wait?along=${set.mark}&on=1`);
  g.tools.close(); assert.equal(g.tools.open, 'along', 'a double tap that was on its way was meant for what stood there'); g.t += 1000; g.tools.close(); assert.equal(g.tools.open, ''); assert.equal(g.tools.note, 'With you: 1'); g.tools.down(); assert.equal(g.tools.open, 'along', 'a swipe down on the first screen opens it');
  await g.send({ along: { ...setOf('Door code: 0815#', 'B2.14'), cards: [{ ...set.cards[0], shown: true }, { id: 'c1', text: 'B2.14', asText: false, shown: false }] } }); assert.match(g.screen, /2\/2[\s\S]*B2\.14/, 'the new one is shown'); assert.equal(g.drawn.filter((s) => /2\/2|1\/2/.test(s)).length, 1, 'and drawn once, not after the old one'); const n = g.drawn.length; await g.pass(5); assert.equal(g.drawn.length, n);
});

test('swipes go through the pages of a card and then to the next one; taps tick and enlarge', async () => {
  const g = glasses(), long = 'one two three four five six '.repeat(40); await g.pass(); await g.send({ along: setOf(long, '- milk\n- eggs', 'Room\tB2.14\nCode\t0815', '4711') }); g.t += 1000;
  assert.match(g.screen, /4\/4[\s\S]*4711/); g.tools.down(); assert.match(g.screen, /4\/4/, 'the last one stays');
  g.tools.up(); assert.match(g.screen, /3\/4[\s\S]*Room {3}B2\.14\nCode/); g.tools.tap(); assert.match(g.screen, /\nRoom\nB2\.14\n/); g.tools.tap(); assert.match(g.screen, /\nCode\n0815\n/); g.tools.tap(); assert.match(g.screen, /Room {3}B2/);
  g.tools.up(); assert.match(g.screen, /2\/4 {3}Line 2\/2/, 'from below, the last line comes first'); g.tools.up(); g.tools.tap(); assert.match(g.screen, /Line 2\/2/, 'a tap ticks and goes on'); g.tools.up(); assert.match(g.screen, /> √ milk/); g.tools.tap(); assert.match(g.screen, /> ○ milk/, 'and takes a tick back');
  g.tools.up(); const at = Number(/Page (\d+)\/(\d+)/.exec(g.screen)[1]); assert.ok(at > 1); for (let i = 1; i < at; i++) g.tools.up(); assert.match(g.screen, /1\/4 {3}Page 1\//); g.tools.down(); g.tools.close(); g.tools.down(); assert.match(g.screen, /1\/4 {3}Page 2\//, 'opened again where it was left'); g.tools.up(); g.tools.up(); assert.match(g.screen, /1\/4 {3}Page 1\//);
});

test('ticking on in a list goes to the next line that is still open, and the screen says what a tap would do', async () => {
  const g = glasses(); await g.pass(); await g.send({ along: setOf('- milk\n- eggs\n- bread\n- salt') }); g.t += 1000;
  g.tools.down(); g.tools.tap(); g.tools.up(); g.tools.up(); assert.match(g.screen, /Line 1\/4 {3}1 done[^]*> ○ milk[^]*\nTap: tick /); g.tools.tap();
  assert.match(g.screen, /Line 3\/4 {3}2 done[^]*> ○ bread[^]*\nTap: tick /, 'not on the eggs, which are ticked'); g.tools.untap(); assert.match(g.screen, /Line 1\/4 {3}1 done[^]*> ○ milk/); g.tools.tap();
  // the last ones ticked, the third left out: it stays there, says how many are done, and that the next tap takes the tick off
  g.tools.down(); g.tools.tap(); assert.match(g.screen, /Line 4\/4 {3}3 done[^]*> √ salt[^]*\nTap: untick /); g.tools.tap(); assert.match(g.screen, /Line 4\/4 {3}2 done[^]*> ○ salt[^]*\nTap: tick /);
  g.tools.up(); g.tools.tap(); g.tools.up(); g.tools.tap(); g.tools.tap(); assert.match(g.screen, /Line 4\/4 {3}3 done[^]*> ○ salt/, 'also one whose tick was taken off and set again');
  for (const [lang, right, low] of [['zh', '第 2/2 行   完成 1 行', '轻点：取消打勾   滑动：移动   点两下：返回'], ['zh-Hant', '第 2/2 行   完成 1 行', '輕點：取消打勾   滑動：移動   點兩下：返回']]) {
    const { words } = shapesOf(cardOf('- 牛奶\n- 面包'), { lang, screen: 1, ticked: [1] }); assert.ok(words[0].endsWith(right), words[0]); assert.equal(words.at(-1), low);
  }
});

test('with the connection cut every card can still be swiped, and after a reload the set is there again without opening by itself', async () => {
  const g = glasses(), set = setOf('B2.14', '4711', '12 Garden Road\nSpringfield'); await g.pass(); await g.send({ along: set }); g.cut = true; g.answer?.({}); await g.pass(40);
  g.tools.up(); assert.match(g.screen, /4711/); g.tools.up(); assert.match(g.screen, /B2\.14/); g.tools.close(); g.tools.down(); assert.match(g.screen, /B2\.14/);
  const h = glasses(); h.news.push({ along: { ...set, cards: set.cards.map((c) => ({ ...c, shown: true })) } }); await h.pass(3);
  assert.equal(h.tools.open, ''); assert.equal(h.drawn.length, 0); assert.equal(h.tools.note, 'With you: 3'); h.screen = h.tools.note; h.tools.down(); assert.match(h.screen, /1\/3[\s\S]*B2\.14/);
  h.t += 3_600_000; await h.pass(); assert.equal(h.tools.note, '', 'gone at midnight, also with no connection'); assert.equal(h.tools.open, '');
});

test('a new card waits for the microphone, a question, a timer that rings and a talk, and then comes', async () => {
  let free = false; const g = glasses({ free: () => free }); await g.pass(); await g.send({ along: setOf('4711') }); await g.pass(3);
  assert.equal(g.drawn.length, 0, 'not over the microphone or a question on its way'); assert.deepEqual(g.posts, []); free = true; await g.pass(); assert.match(g.screen, /4711/);
  const quiet = async (take, name, end) => {
    const h = glasses(); await h.pass(); take(h); const was = h.tools.open; await h.pass(2); await h.send({ along: setOf('4711') }); await h.pass(3);
    assert.equal(h.tools.open, was, name); assert.doesNotMatch(h.screen, /4711/, name); assert.ok(!h.posts.some((p) => p.name === 'along-shown'), name); end(h); await h.pass(2); assert.match(h.screen, /4711/, `${name}, and then it comes`);
  };
  await quiet((h) => { h.tools.take(TALK); h.tools.down(); h.tools.tap(); }, 'a talk', (h) => { h.tools.close(); h.t += 5000; h.tools.close(); });
  await quiet((h) => h.tools.take({ kind: 'connect', do: 'ask', id: 'x', lang: 'en', title: 'Add this?', fields: [], text: 'Add this?', lines: ['Add this?'] }), 'a question', (h) => { h.tools.close(); h.tools.close(); });
  await quiet((h) => { h.tools.take({ kind: 'timer', do: 'start', seconds: 1, label: 'Tea', lang: 'en' }); h.t += 2000; h.tools.tick(); }, 'a timer that rings', (h) => { h.tools.tap(); h.t += 1000; h.tools.tap(); h.tools.close(); });
});

test('a text that is sent and a card that comes do not push each other out', async () => {
  const sent = { id: 's1', tool: { kind: 'stage', do: 'text', title: 'Note', text: 'A sent note', lang: 'en' } };
  const g = glasses(); await g.pass(); await g.send({ ...sent, along: setOf('4711') }); await g.pass();
  assert.match(g.screen, /A sent note/); g.t += 1000; g.tools.close(); assert.match(g.screen, /4711/, 'the card is under it'); assert.ok(g.posts.some((p) => p.name === 'stage-got')); g.t += 1000; g.tools.close(); assert.equal(g.tools.open, '');
  let free = false; const h = glasses({ free: () => free }); await h.pass(); await h.send({ ...sent, along: setOf('4711') }); h.news.push(sent, sent, sent); await h.pass(3); assert.equal(h.drawn.length, 0); free = true; await h.pass(7);
  const seen = h.drawn.join('\n'); assert.match(seen, /4711/); assert.match(seen, /A sent note/);
});

test('a page without glasses, and Try it, hold the set and do not open it by themselves', async () => {
  const g = glasses({ voice: () => false }); await g.pass(); assert.deepEqual(g.asked, ['stage-wait']); await g.send({ along: setOf('4711') }); await g.pass(3);
  assert.equal(g.tools.open, ''); assert.deepEqual(g.posts, []); assert.equal(g.tools.note, 'With you: 1');
});

test('"forget everything" and "done with these" empty the glasses too; Work IQ going off leaves the cards', async () => {
  const g = glasses(); await g.pass(); await g.send({ along: setOf('4711') }); g.tools.leaveWorkIq(); assert.equal(g.tools.note, 'With you: 1'); assert.deepEqual(g.tools.has, ['along']);
  await g.send({ along: { ...setOf(), left: 0 } }); assert.equal(g.tools.note, ''); assert.equal(g.tools.open, '');
  await g.send({ along: setOf('4712') }); assert.equal(g.tools.open, 'along'); g.tools.forgetAll(); assert.equal(g.tools.open, ''); assert.equal(g.tools.note, '');
  const n = g.asked.length; assert.equal(g.tools.take({ kind: 'along', do: 'show', lang: 'zh' }), false, 'nothing is here yet: the answer says how many'); await settle(); assert.equal(g.asked.length, n + 1);
  await g.send({ along: { ...setOf({ text: '4713', shown: true }), lang: 'zh' } }); assert.match(g.screen, /^随身带着/, 'and it opens when it comes'); assert.equal(g.tools.about, null);
  g.tools.take({ kind: 'along', do: 'done' }); assert.equal(g.tools.open, ''); assert.equal(g.tools.note, '', 'gone at once, also when the open question hangs');
});

test('a new card does not cover what a list, steps, a timer or a talk ask, and a tap on its way does nothing to it', async () => {
  const over = async (name, take, answer) => {
    const g = glasses(); await g.pass(); take(g); const was = g.screen; assert.equal(was === 'home', false); await g.send({ along: setOf('- milk\n- eggs') }); await g.pass(2);
    assert.equal(g.screen, was, name); answer(g); await g.pass(2); assert.match(g.screen, /milk/, `${name}, and then it comes`);
  };
  const list = (g) => g.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['Milk', 'Eggs'], lang: 'en' });
  await over('a list to delete', (g) => { list(g); g.tools.take({ kind: 'list', do: 'delete', ask: true, lang: 'en' }); }, (g) => g.tools.down());
  await over('a timer after a step', (g) => { g.tools.take({ kind: 'steps', do: 'start', lang: 'en', title: 'Eggs', need: [], steps: [{ text: 'Boil them', seconds: 300 }, { text: 'Peel them' }] }); g.tools.down(); }, (g) => g.tools.down());
  await over('which timer', (g) => { for (const [seconds, label] of [[600, 'Tea'], [900, 'Rice']]) g.tools.take({ kind: 'timer', do: 'start', seconds, label, lang: 'en' }); g.tools.take({ kind: 'timer', do: 'stop', lang: 'en' }); }, (g) => { g.tools.close(); });
  await over('the start of a talk', (g) => g.tools.take(TALK), (g) => g.tools.close());
  const g = glasses(); await g.pass(); list(g); await g.send({ along: setOf('- milk\n- eggs') }); assert.match(g.screen, /Line 1\/2/, 'a list that asks nothing makes room'); g.tools.tap(); assert.match(g.screen, /Line 1\/2[\s\S]*○ milk/, 'that tap was meant for the list'); g.t += 1000; g.tools.tap(); assert.match(g.screen, /Line 2\/2/);
  g.tools.untap(); assert.match(g.screen, /Line 1\/2[\s\S]*○ milk/, "Even's own menu opens with a tap: it is taken back");
});

test('of several cards none opens by itself later, and ticks stay when a card was a text in between', async () => {
  await pc('along-clear'); for (const text of ['Room A1', 'Room B2', 'Room C3']) await pc('along-add', { text, lang: 'en' });
  const real = () => glasses({ get: (name) => ask(name.split('?')[1]), post: (name, body) => along.phone[`POST ${name}`]({}, { body }) });
  const g = real(); await g.pass(2); assert.match(g.screen, /3\/3[\s\S]*C3/); const h = real(); await h.pass(3); assert.equal(h.tools.open, '', 'after a reload'); assert.equal(h.tools.note, 'With you: 3');
  const busy = glasses({ free: () => false }); await busy.pass(); await busy.send({ along: setOf('Room D4', 'Room E5') }); assert.equal(busy.screen, 'home'); busy.tools.take({ kind: 'along', do: 'show', lang: 'en' }); assert.match(busy.screen, /E5/); assert.deepEqual(busy.posts, [{ name: 'along-shown', body: { id: 'c1' } }], 'opened by hand is shown too');
  await pc('along-clear');
  const k = glasses(), set = setOf('- milk\n- eggs'), as = (asText) => ({ ...set, mark: `t${asText}`, cards: [{ ...set.cards[0], asText, shown: true }] }); await k.pass(); await k.send({ along: set }); k.t += 1000; k.tools.tap(); await k.send({ along: as(true) }); assert.doesNotMatch(k.screen, /Line/); await k.send({ along: as(false) }); k.tools.up(); assert.match(k.screen, /√ milk/);
});

test('"forget everything" that the page hears of late: what was pasted since then comes back at once', async () => {
  const g = glasses(); await g.pass(); const set = setOf('Room E5'); await g.send({ along: set }); const n = g.asked.length;
  g.tools.forgetAll(); await settle(); assert.equal(g.tools.note, ''); assert.equal(g.asked.length, n + 1, 'it asks again at once, although a question was open'); assert.equal(g.asked.at(-1), 'stage-wait?on=1');
  await g.send({ along: { ...set, cards: [{ ...set.cards[0], shown: true }] } }); assert.match(g.screen, /E5/);
  g.tools.forgetAll(); await settle(); await g.send({ along: { ...setOf(), left: 0 } }); assert.equal(g.tools.open, ''); assert.equal(g.tools.note, '');
});

test('two quick taps in a running talk both count, on a page that waits until a screen is on the display', async () => {
  const g = glasses({ confirms: true }); await g.pass(); g.tools.take(TALK); g.tools.shown(); g.tools.down(); g.tools.shown(); g.tools.tap(); g.tools.shown(); g.t += 5000; g.tools.tick(); g.tools.shown();
  const before = g.screen; g.tools.tap(); const ticked = g.screen; assert.notEqual(ticked, before); g.t += 900; g.tools.tap(); assert.notEqual(g.screen, ticked, 'the second one takes the tick back');
});

test('lines that are ticked in the text come ticked; a clock set back holds no tap; a set that was read hours late does not count', async () => {
  const g = glasses(); await g.pass(); await g.send({ along: setOf('- [ ] Milk\n- [x] Eggs\n- [ ] Tea') }); assert.match(g.screen, /○ Milk[\s\S]*√ Eggs[\s\S]*○ Tea/);
  await g.pass(5); g.t -= 50 * 60000; g.tools.tick(); g.tools.tap(); assert.match(g.screen, /Line 3\/3 {3}2 done/, "past the second line, which came ticked");
  const h = glasses(); await h.pass(); h.t += 8 * 3_600_000; await h.send({ along: { ...setOf('Room A1'), left: 600_000 } }); assert.equal(h.tools.open, ''); assert.equal(h.asked.length, 2, 'it asks once more'); await h.send({ along: setOf('Room B2') }); assert.match(h.screen, /B2/);
});

test('somebody who is cooking keeps the first line and the swipe; a list comes after the cards', async () => {
  const g = glasses({ voice: () => false }); await g.pass(); await g.send({ along: setOf('4711') });
  g.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['Milk'], lang: 'en' }); g.tools.close(); assert.match(g.tools.note, /^With you: 1\n.*Shopping/);
  g.tools.take({ kind: 'steps', do: 'start', lang: 'en', title: 'Eggs', need: [], steps: [{ text: 'Boil them' }, { text: 'Peel them' }] }); g.tools.close(); assert.match(g.tools.note, /^.*Eggs.*\nWith you: 1$/); g.tools.down(); assert.equal(g.tools.open, 'steps');
});

// ---- the real bridge -------------------------------------------------------------------
const KEY = 'along-test-key-0123456789abcdef', here = path.dirname(fileURLToPath(import.meta.url)), SECRETS = /4711-violet|velvet staircase/;
let child, port, dir, model, log = ''; const toModel = [];
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-along-test-'));
  model = http.createServer((req, res) => { let all = ''; req.on('data', (c) => { all += c; }); req.on('end', () => { toModel.push(all); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(req.method === 'GET' ? { data: [{ id: 'stand-in' }] } : { choices: [{ message: { content: 'An answer.' }, finish_reason: 'stop' }] })); }); });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  port = await freePort();
  child = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: cleanEnv({ PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'none.env'), START_LM_STUDIO: '0', LOG_TEXT: '1', LLM_URL: `http://127.0.0.1:${model.address().port}/v1`, STT_URL: 'http://127.0.0.1:9/v1' }), stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 200; i++) { try { await fetch(`http://127.0.0.1:${port}/`); return; } catch { await new Promise((r) => setTimeout(r, 50)); } }
  throw new Error(`the bridge did not start:\n${log}`);
});
after(async () => { await stopped(child); model.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const call = async (route, body, { phone = false, ours = false } = {}) => {
  const r = await fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, { headers: { ...(phone ? { 'X-Forwarded-For': '192.168.1.9' } : {}), ...(ours ? { Origin: `http://127.0.0.1:${port}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) });
  return { status: r.status, json: await r.json().catch(() => null) };
};

test('the real bridge: a paste is with the phone at once, and neither on disk, in the log nor with the model', async () => {
  const open = call('do/stage-wait?on=1', null, { phone: true }); await new Promise((r) => setTimeout(r, 150));
  const from = performance.now(); await call('pc/along-add', { text: 'Code: 4711-violet', lang: 'en', sure: true }); const got = await open, took = performance.now() - from;
  assert.equal(got.json.along.cards[0].text, 'Code: 4711-violet'); assert.ok(took < 1000, `${took} ms`);
  await call('pc/along-add', { text: 'velvet staircase' });
  for (const [route, body] of [['pc/along', {}], ['pc/along-add', { text: 'x' }], ['pc/along-as', {}], ['pc/along-remove', {}], ['pc/along-clear', {}]]) assert.equal((await call(route, body, { phone: true })).status, 404, `${route} from the phone`);
  const shown = await call('ask-text', { text: 'show what I took along' }, { phone: true }); assert.deepEqual(shown.json.tool, { kind: 'along', do: 'show', lang: 'en' }); assert.equal(shown.json.reply, 'With you: 2');
  await call('chat/say', { text: 'show what I took along', language: 'en' }, { ours: true }); const chat = await call('chat'); assert.equal(chat.status, 200); assert.match(JSON.stringify(chat.json), /With you: 2/); assert.doesNotMatch(JSON.stringify(chat.json), SECRETS, 'the chat on the computer keeps its lines longer than the cards are held');
  await call('ask-text', { text: 'What is the tallest mountain in Peru?' }, { phone: true }); await call('ask-text', { text: 'And in Chile?' }, { phone: true });
  assert.ok(toModel.length > 0, 'the stand-in for the model was asked'); assert.doesNotMatch(toModel.join('\n'), SECRETS); assert.doesNotMatch(log, SECRETS);
  for (const f of fs.readdirSync(dir, { recursive: true })) { const file = path.join(dir, f); if (fs.statSync(file).isFile()) assert.doesNotMatch(fs.readFileSync(file, 'latin1'), SECRETS, f); }
  assert.match(JSON.stringify((await call('ask-text', { text: 'what do you hold about me' }, { phone: true })).json), /2 texts you took along, until midnight/);
  const waits = call(`do/stage-wait?along=${(await call('do/stage-wait', null, { phone: true })).json.along.mark}&on=1`, null, { phone: true });
  await call('ask-text', { text: 'forget everything' }, { phone: true }); assert.deepEqual((await waits).json.along.cards, []); assert.equal((await call('pc/along', {})).json.cards.length, 0);
});

test('"New conversation" does not say that the cards are gone: they stay', async () => {
  await call('pc/along-clear', {}); await call('pc/along-add', { text: 'B2.14' });
  for (const [text, lang, gone] of [['new conversation', 'en', /took along/], ['新对话', 'zh', /随身带着/]]) {
    const said = (await call(`ask-text?lang=${lang}`, { text }, { phone: true })).json; assert.match(said.reply, /Earlier questions are forgotten|之前的问题都忘掉了/); assert.doesNotMatch(said.reply, gone); assert.equal((await call('pc/along', {})).json.cards.length, 1);
  }
  for (const [text, gone] of [['forget everything', /What you took along is gone too/], ['忘掉一切', /随身带着的内容也清除了/]]) { await call('pc/along-add', { text: 'B2.14' }); assert.match((await call('ask-text', { text }, { phone: true })).json.reply, gone); assert.equal((await call('pc/along', {})).json.cards.length, 0); }
});

test('Work IQ switched on while a phone on the plain Wi-Fi waits: what is taken along then does not go to it', async (t) => {
  const afters = [], w = await watched({ after: (f) => afters.push(f) }, { env: { WORK_IQ_CMD: `"${process.execPath}" "${fileURLToPath(new URL('./fixtures/fake-workiq.mjs', import.meta.url))}"` } });
  t.after(async () => { for (const f of afters) await f(); });
  const PC = { from: 'computer', headers: { 'Content-Type': 'application/json' } }, before = w.get('do/stage-wait?on=1&along='); await new Promise((r) => setTimeout(r, 300));
  await w.post('pc/along-add', { text: 'Gate 5520', lang: 'en', sure: true }, PC); assert.match((await before).text, /Gate 5520/, 'before the switch it goes there');
  const mark = (await w.get('do/stage-wait')).json.along.mark, waits = w.get(`do/stage-wait?on=1&along=${mark}`); await new Promise((r) => setTimeout(r, 300));
  assert.equal((await w.post('settings', { provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }, PC)).status, 200);
  await w.post('pc/along-add', { text: 'Gate 4417', lang: 'en', sure: true }, PC);
  const got = await waits; assert.doesNotMatch(got.text, /4417|5520/); assert.equal(got.status, 403); assert.match(got.text, /encrypted/);
});
