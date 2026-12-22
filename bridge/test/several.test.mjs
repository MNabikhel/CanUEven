// Several orders in one sentence, on the glasses: a row for each, a tap takes back, and what a service is asked still asks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTools } from '../glasses/index.js';

function page() {
  let t = 1_000_000; const drawn = [], sent = [];
  const tools = makeTools({ draw: (s) => drawn.push(s), say() {}, home: () => drawn.push('HOME'), now: () => t, voice: () => true, post: async (name, body) => { sent.push([name, body.id]); return { ok: true }; } });
  return { tools, sent, text: () => drawn.at(-1), pass(seconds) { for (let i = 0; i < seconds; i++) { t += 1000; tools.tick(); } }, settle: () => new Promise((r) => setTimeout(r, 5)) };
}
const TIMER = { part: 'set a ten minute timer', reply: 'Timer: 10:00', tool: { kind: 'timer', do: 'start', seconds: 600, label: '' } };
const MILK = { part: 'add milk to my shopping list', reply: 'Added', tool: { kind: 'list', do: 'add', items: ['milk'] } };
const CALL = (id, what) => ({ part: what, reply: 'Do this?', tool: { kind: 'connect', id, connector: 'To-do', title: what, lines: [] } });
const several = (...rows) => ({ kind: 'several', lang: 'en', rows });

test('a row for each, a tap takes back just that one and does it again, and then the first screen says what runs', () => {
  const p = page();
  assert.equal(p.tools.take(several(TIMER, MILK)), true);
  assert.match(p.text(), /> \[x\] Timer 10:00\n {3}\[x\] \+ milk\n\nSwipe: choose {3}Tap: take back/);
  p.tools.tap(); assert.match(p.text(), /Taken back: Timer 10:00[^]*Tap: do it again/); assert.deepEqual(p.tools.has, ['list']);
  p.tools.tap(); assert.deepEqual(p.tools.has, ['timer', 'list']);
  p.tools.down(); p.tools.tap(); assert.deepEqual(p.tools.has, ['timer']);
  p.tools.untap(); assert.deepEqual(p.tools.has, ['timer', 'list'], 'the tap was the first half of the menu');
  p.pass(7); assert.equal(p.text(), 'HOME'); assert.match(p.tools.note, /timer[^]*List: 1 left/i);
});

test('what a service is asked comes up by itself, each with its own tap, and never without one', async () => {
  const p = page();
  p.tools.take(several(TIMER, CALL('a', 'call Sam'), CALL('b', 'book the room')));
  assert.match(p.text(), /Still asks: call Sam/); assert.deepEqual(p.sent, []);
  p.pass(4); assert.match(p.text(), /Do this\?[^]*call Sam/); assert.deepEqual(p.sent, [], 'nothing without a tap');
  p.tools.tap(); await p.settle(); assert.deepEqual(p.sent, [['connect-yes', 'a']]);
  p.pass(4); assert.match(p.text(), /Do this\?[^]*book the room/);
  p.tools.close(); await p.settle(); assert.deepEqual(p.sent.at(-1), ['connect-no', 'b']);
  p.pass(4); assert.match(p.text(), /\[x\] call Sam\n.*\[!\] Not done: book the room/);
});

test('a question while something still waits for a yes: it is not done, and the first screen says so', async () => {
  const p = page();
  p.tools.take(several(TIMER, CALL('a', 'call Sam'))); p.tools.away(); await p.settle();
  assert.deepEqual(p.sent, [['connect-no', 'a']]); assert.match(p.tools.note, /Not added: call Sam/);
  const q = page(); q.tools.take(several(TIMER, CALL('a', 'call Sam'))); q.pass(4); q.tools.tap(); await q.settle(); q.tools.away(); await q.settle();
  assert.deepEqual(q.sent, [['connect-yes', 'a']], 'agreed to and done: it is not called off'); assert.doesNotMatch(q.tools.note, /Not added/);
});

test('a ninth timer says why not, what failed stays to be read, and a timer that rings goes first', () => {
  const p = page();
  p.tools.take({ kind: 'timer', do: 'start', timers: Array.from({ length: 8 }, () => ({ seconds: 900, label: '' })), lang: 'en' });
  p.tools.take(several(TIMER, MILK, { part: 'open Day Board', reply: 'Not done: open Day Board.', failed: true }));
  assert.match(p.text(), /\[!\] There are eight timers already\.[^]*\[x\] \+ milk[^]*\[!\] Not done: open Day Board/);
  p.pass(20); assert.match(p.text(), /Not done/, 'it stays');
  const r = page(); r.tools.take({ kind: 'timer', do: 'start', seconds: 2, label: 'egg', lang: 'en' }); r.tools.take(several(TIMER, CALL('a', 'call Sam')));
  r.pass(3); assert.match(r.text(), /Egg[^]*Time's up/); r.pass(10); assert.match(r.text(), /Time's up/); r.tools.tap(); assert.match(r.text(), /Still asks: call Sam/);
});

test('in both ways of writing Chinese', () => {
  const p = page();
  p.tools.take({ kind: 'several', lang: 'zh', rows: [{ ...TIMER, tool: { ...TIMER.tool, lang: 'zh' } }, { ...MILK, tool: { ...MILK.tool, items: ['牛奶'], lang: 'zh' } }] });
  assert.match(p.text(), /计时 10:00[^]*\+ 牛奶[^]*轻点：取消这一项/);
  p.tools.take({ kind: 'several', lang: 'zh-Hant', rows: [TIMER] }); assert.match(p.text(), /計時 10:00[^]*輕點：取消這一項/);
});
