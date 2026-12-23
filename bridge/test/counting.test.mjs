// The stopwatch and counting by voice: which sentences reach them, which stay questions, and what
// the glasses then do with taps, swipes and time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { featureFor } from '../features/index.mjs';
import { countingTakes } from '../features/counting.mjs';
import { makeTools } from '../glasses/index.js';
import { pixelsOf } from '../glasses/text.js';

const cfg = { languages: [], chinese: 'simplified', provider: {}, llmUrl: 'http://127.0.0.1:1234', workIq: null };
async function said(text, more = {}) {
  const ctx = { text, zh: /[\u3400-\u9fff]/.test(text), lang: 'en', tools: true, about: null, has: [], last: null, typed: false, cfg, ...more };
  const got = await featureFor(text, ctx);
  return got && ['stopwatch', 'counter'].includes(got.feature.name) ? got.asked : null;
}
const on = (kind) => ({ about: { kind }, has: [kind] }), behind = (kind) => ({ about: null, has: [kind], last: { answered: false } });
const does = async (text, more) => { const got = await said(text, more); return got && `${got.kind} ${got.do}${got.by ? ` ${got.by}` : ''}`; };

test('the sentences that start them, with nothing running', async () => {
  for (const [text, want] of [['start a stopwatch', 'stopwatch start'], ['Start the stopwatch.', 'stopwatch start'], ['stopwatch', 'stopwatch start'], ['Can you start a new stopwatch?', 'stopwatch new'], ['开始秒表', 'stopwatch start'], ['開始秒錶', 'stopwatch start'], ['开始计时', 'stopwatch start'],
    ['count one', 'counter add 1'], ['Count one.', 'counter add 1'], ['start counting', 'counter start'], ['start counting again', 'counter reset'], ['数一个', 'counter add 1'], ['開始計數', 'counter start'], ['重新数', 'counter reset']]) assert.equal(await does(text), want, text);
});
test('short words are for what is on the display, or runs behind a free one', async () => {
  for (const [text, want] of [['stop', 'stop'], ['lap', 'lap'], ['reset', 'reset'], ['resume', 'resume'], ['how long was that', 'show'], ['How long did that take?', 'show'], ['停', 'stop'], ['记一圈', 'lap'], ['清零', 'reset'], ['刚才用了多久', 'show']]) {
    assert.equal(await does(text, on('stopwatch')), `stopwatch ${want}`, text);
    assert.equal(await does(text, behind('stopwatch')), `stopwatch ${want}`, text);
  }
  for (const [text, want] of [['add one', 'add 1'], ['take one off', 'add -1'], ['take off one', 'add -1'], ['how many is that', 'show'], ['加一', 'add 1'], ['减一个', 'add -1'], ['一共多少个', 'show'], ['減一個', 'add -1']]) {
    assert.equal(await does(text, on('counter')), `counter ${want}`, text);
    assert.equal(await does(text, behind('counter')), `counter ${want}`, text);
  }
});
test('without them, or with something else on the display, those words stay what they were', async () => {
  for (const text of ['stop', 'lap', 'reset', 'how long was that', 'add one', 'take one off', 'how many is that', '停', '加一', '多久'])
    for (const more of [{}, on('timer'), on('list'), { about: null, has: ['counter', 'stopwatch'], last: { answered: true } }, { about: { last: { did: 'rang', kind: 'timer' } }, has: ['counter', 'stopwatch', 'timer'] }]) assert.equal(await said(text, more), null, `${text} ${JSON.stringify(more)}`);
});
test('ordinary questions stay questions, also while both run', async () => {
  for (const text of ['how many is a dozen', 'count to ten in French', 'count to ten', 'how long was the Hundred Years War', 'how many is that in dollars', 'what is a stopwatch', 'who invented the stopwatch', 'how do I stop a stopwatch on my phone', 'add one to my shopping list', 'take one off the price of 20', 'one more question', 'stop the war', 'what is a lap', '一打是多少个', '用法语数到十', '秒表是谁发明的', '一加一等于几'])
    for (const more of [{}, on('stopwatch'), on('counter'), behind('counter')]) assert.equal(await said(text, more), null, text);
});
test('a timer with a length is still a timer', async () => {
  for (const text of ['start a stopwatch for five minutes', 'set a timer for ten minutes', 'stop the timer']) assert.equal(await said(text, on('stopwatch')), null, text);
});

const page = () => {
  const p = { t: new Date(2026, 0, 1, 15, 0).getTime(), drawn: [] };
  p.tools = makeTools({ draw: (s) => p.drawn.push(s), now: () => p.t });
  p.pass = (ms) => { p.t += ms; p.tools.tick(); };
  p.last = () => p.drawn.at(-1);
  p.fits = () => { for (const line of p.last().split('\n')) assert.ok(pixelsOf(line) <= 560, line); assert.ok(p.last().split('\n').length <= 9); };
  return p;
};
const watch = (what, lang = 'en') => ({ kind: 'stopwatch', do: what, lang });

test('the stopwatch: tap marks a lap, a swipe stops, a tap goes on, down resets', () => {
  const p = page();
  assert.ok(p.tools.take(watch('start'))); assert.match(p.last(), /Running[\s\S]*Tap: lap {3}Swipe: stop/); p.fits();
  p.pass(12400); p.tools.tap(); assert.match(p.last(), /Lap 1: 0:12\.4/);
  p.pass(5000); p.tools.up(); assert.match(p.last(), /Stopped[\s\S]*0:17\.4[\s\S]*Tap: go on {3}Down: reset/); p.fits();
  p.pass(60000); p.tools.take(watch('show')); assert.match(p.last(), /0:17\.4/);
  assert.equal(p.tools.about, null); p.tools.away(); assert.deepEqual(p.tools.about, { kind: 'stopwatch' }); assert.deepEqual(p.tools.has, ['stopwatch']);
  assert.match(p.tools.note, /Stopwatch stopped at 0:17/);
  p.tools.take(watch('show')); p.tools.tap(); p.pass(2600); p.tools.down(); assert.match(p.last(), /0:20\.0/);
  p.tools.down(); assert.match(p.last(), /Ready[\s\S]*Tap: start/); assert.deepEqual(p.tools.has, []);
  p.tools.close(); p.tools.take(watch('show')); assert.match(p.last(), /No stopwatch is running/);
});
test('the stopwatch by voice runs on behind other screens, and a tap meant for the menu is taken back', () => {
  const p = page();
  p.tools.take(watch('start')); p.tools.close(); p.pass(30000);
  p.tools.take(watch('start')); assert.match(p.tools.note + p.last(), /Running/);
  p.tools.take(watch('lap')); assert.match(p.last(), /Lap 1: 0:30\.0/);
  p.pass(1000); p.tools.tap(); p.tools.untap(); assert.match(p.last(), /Lap 1:/);
  p.tools.take(watch('stop')); p.tools.take(watch('reset')); p.tools.take(watch('resume', 'zh')); assert.match(p.last(), /计时中[\s\S]*轻点：记圈/); p.fits();
  p.tools.take(watch('show', 'zh-Hant')); assert.match(p.last(), /秒錶/); p.fits();
});
test('counting: by voice and by tap, never below nothing', () => {
  const p = page(), count = (what, by, lang = 'en') => p.tools.take({ kind: 'counter', do: what, by, lang });
  count('show'); assert.match(p.last(), /Nothing is being counted/);
  count('add', 1); count('add', 1); assert.match(p.last(), /counted so far[\s\S]*Tap: add one {3}Down: take one off/); assert.match(p.tools.note + p.last(), /█/); p.fits();
  p.tools.tap(); p.tools.tap(); p.tools.untap(); p.tools.down(); p.tools.close(); assert.equal(p.tools.note, 'Count: 2'); assert.deepEqual(p.tools.has, ['counter']);
  for (let i = 0; i < 5; i++) count('add', -1); assert.equal(p.tools.note, ''); count('show'); p.tools.close(); assert.equal(p.tools.note, 'Count: 0');
  count('end'); assert.match(p.last(), /ended at 0/); assert.deepEqual(p.tools.has, []);
  count('reset', undefined, 'zh'); assert.match(p.last(), /轻点：加一/); p.fits();
});

test('a word that would also change an answer is left to the stopwatch only while it is meant', () => {
  for (const text of ['resume', '继续', 'start over', '重新开始']) {
    assert.ok(countingTakes(text, on('stopwatch')) || countingTakes(text, on('counter')), text);
    assert.equal(countingTakes(text, { about: null, has: [], last: { answered: true } }), false, text);
  }
});

test('"start a stopwatch" does not wipe a time that stands: "new stopwatch" or "reset" starts over', async () => {
  const p = page();
  p.tools.take(watch('start')); p.pass(95000); p.tools.up();
  p.tools.take(watch('start')); assert.match(p.last(), /Stopped[\s\S]*1:35/);
  p.tools.take(watch('new')); assert.match(p.last(), /Running/); assert.doesNotMatch(p.last(), /1:35/);
  assert.equal(await does('new stopwatch'), 'stopwatch new');
});
