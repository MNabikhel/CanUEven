// Five repairs: a ringing timer, more minutes in Chinese, "no thank you", a timer by its food, a cancel with a number.
import test from 'node:test';
import assert from 'node:assert/strict';
import { shared } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const theBridge = shared({ answer: 'MODEL' });                          // one for all of these checks; the timers and lists are on the phone
const kinds = [(await import('../glasses/timer.js')).default];
/** The bridge and a page whose clock is turned by hand: 'WAIT' lets eleven minutes pass. */
async function phone() {
  const w = await theBridge();
  return () => {
    let time = Date.now();
    const tools = makeTools({ draw() {}, kinds, now: () => time, post: async () => ({}) });
    return { async say(text) {
      if (text === 'WAIT') { time += 11 * 60000; tools.tick(); tools.tick(); return null; }
      tools.away();
      const got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
      return got;
    }, timers: () => tools.timers, names: () => tools.timers.map((x) => x.label).sort() };
  };
}
const after = async (page, ...said) => { const a = page(); let got; for (const s of said) got = await a.say(s); return { got, a }; };

test('a rung timer is snoozed or silenced, and neither goes to the model', async () => {
  const page = await phone();
  for (const [said, left] of [['snooze', 1], ['snooze for two minutes', 1], ['stop the beeping', 0]]) {
    const { got, a } = await after(page, 'set a timer for 10 minutes', 'WAIT', said);
    assert.doesNotMatch(got.reply, /MODEL|Nothing was done/, said);
    assert.equal(a.timers().length, left, said);
  }
  const { a } = await after(page, 'set a timer for 30 minutes for rice', 'set a timer for 10 minutes for eggs', 'WAIT', 'snooze');
  assert.deepEqual(a.names(), ['eggs', 'rice']);
});

test('加五分钟 and 再加五分钟 add to the timer just set', async () => {
  const page = await phone();
  for (const said of ['加五分钟', '再加五分钟']) {
    const { got, a } = await after(page, '设一个十分钟的计时器', said);
    assert.equal(got.tool.name, undefined, said);
    assert.ok(a.timers()[0].left > 800 || a.timers()[0].seconds === 900, said);
  }
});

test('"不用了，谢谢你" leaves the timer running', async () => {
  const page = await phone();
  for (const said of ['不用了，谢谢你', '不用了谢谢', '不要了，谢谢']) assert.equal((await after(page, '设一个十分钟的计时器', said)).a.timers().length, 1, said);
});

test('"the potato timer" finds the timer called Potatoes', async () => {
  const { a } = await after(await phone(), 'set a timer for 10 minutes for Potatoes', 'set a timer for 5 minutes', 'cancel the potato timer');
  assert.deepEqual(a.names(), ['']);
  const salad = await after(await phone(), 'set a timer for 10 minutes for Potatoes', 'set a timer for 5 minutes', 'cancel the potato salad timer');
  assert.deepEqual(salad.a.names(), ['', 'Potatoes']);
});

test('"cancel my alarm for 930" stops the reminder that says 930', async () => {
  const page = await phone();
  for (const first of ['remind me at 9:30 to catch bus 930', 'remind me to catch bus 930 in 20 minutes']) assert.equal((await after(page, first, 'cancel my alarm for 930')).a.timers().length, 0, first);
  const { withColon } = await import('../features/timers.mjs');
  assert.equal(withColon('set an alarm for 930'), 'set an alarm for 9:30');
});

test('a snoozed timer or reminder shows its time and rings a second time', async () => {
  const w = await theBridge();
  for (const first of ['set a timer for 10 minutes for eggs', 'remind me in 10 minutes to call Sam']) {
    let time = Date.now();
    const shown = [], tools = makeTools({ draw: (x) => shown.push(typeof x === 'string' ? x : x?.text ?? ''), kinds, now: () => time, post: async () => ({}) });
    const say = async (text) => { tools.away(); const got = await w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } }); if (got.tool) tools.take(got.tool); };
    const pass = (ms) => { time += ms; tools.tick(); tools.tick(); };
    await say(first); pass(10 * 60000 + 2000); await say('snooze'); shown.length = 0; pass(1000);
    assert.doesNotMatch(shown.join('\n'), /Time's up/, first);
    pass(5 * 60000 + 2000);
    assert.match(shown.at(-1), /Time's up/, first);
    await w.ask('new conversation');
  }
});

test('more ways to say no thank you and snooze; a cancel by number with no such timer says there is none', async () => {
  const page = await phone();
  for (const said of ['不用了，谢谢啊', '谢谢，不用了', '不用了，谢谢哈', '不用了，多谢']) assert.equal((await after(page, '设一个十分钟的计时器', said)).a.timers().length, 1, said);
  for (const said of ['snooze the reminder', 'snooze that reminder', 'snooze for another five minutes']) assert.equal((await after(page, 'set a timer for 10 minutes', 'WAIT', said)).a.timers().length, 1, said);
  const none = page();
  assert.equal((await none.say('cancel my alarm for 930')).reply, 'Nothing is set for 9:30.');
  assert.equal((await none.say('取消930的闹钟')).reply, '没有设在 9:30 的提醒。');
});

test('a cancel by a number with no such timer is answered here, however it is said', async () => {
  const { default: basics } = await import('../features/basics.mjs');
  const ctx = (text) => ({ text, zh: false, lang: 'en', tools: true, has: [], about: null, timers: [{ label: 'pasta', seconds: 600 }], script: async (t) => t, folder: '.', maker: { answering: () => false }, features: [], cfg: {} });
  for (const words of ['stop my 930 timer', 'turn off the 930 alarm', 'delete the 930 reminder', 'please stop the 930 alarm', 'stop the 1015 timer']) {
    const asked = basics.match(words, ctx(words));
    assert.equal(asked?.kind, 'none', words);
    assert.match((await basics.run(asked, ctx(words))).reply, /^No timer or reminder called \d+\.$/, words);
  }
});
