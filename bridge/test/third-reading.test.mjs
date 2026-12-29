// A third reading of the rules for a reminder called off with words behind it, for time taken off again, and for a
// timer that was just set. Said to the real server, with the real timer of the glasses and a stand-in model.
// At least half must change nothing.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default];
let w;
const ends = [];
before(async () => { w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' }); });
after(async () => { for (const end of ends) await end(); });

async function session(...said) {
  let time = Date.now();
  const tools = makeTools({ draw() {}, kinds, now: () => time, post: async () => ({}) });
  await w.post('reset', {});
  let got;
  for (const text of said) {
    time += 1000;
    tools.away();
    got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
    for (const g of [got, ...(got.also ?? [])]) {
      if (!g.tool) continue;
      tools.take(g.tool);
      if (g.tool.kind === 'did') for (const t of g.tool.also ?? []) tools.take(t);
    }
  }
  return { reply: got.reply ?? got.error, tool: got.tool, list: tools.list?.items?.map((i) => i.text) ?? [],
    timers: tools.timers.map((t) => `${t.label || t.seconds}${t.paused ? ' paused' : ''}`).sort(),
    left: Math.max(0, ...tools.timers.map((t) => t.left)) };
}

const STEW = 'timer 20 minutes for the stew', MUM = 'remind me in 10 minutes to call mum';
const SOUP = '定一个20分钟的汤计时器';
const BOTH = ['call mum', 'stew'];

test('words behind "cancel that reminder" that keep it: nothing is stopped', async () => {
  for (const tail of ['it can stay', 'leave it', 'keep it', 'I changed my mind', 'not yet', "don't", 'he said', 'she said', 'it is still needed']) {
    const got = await session(STEW, MUM, `cancel that reminder, ${tail}`);
    assert.deepEqual(got.timers, BOTH, `${tail}: ${got.reply}`);
  }
  for (const tail of ['先别', '不行', '留着', '算了别删', '算了，别删', '我开玩笑的', '他说的', '先別', '留著', '算了別刪', '我開玩笑的', '他說的']) {
    const got = await session(STEW, MUM, `取消那个提醒，${tail}`);
    assert.deepEqual(got.timers, BOTH, `${tail}: ${got.reply}`);
  }
});

test('any other words behind it: the reminder is stopped', async () => {
  for (const tail of ['thanks very much', 'cheers', 'love', 'she rang me', "I'll do it tomorrow", "I don't need it any more"]) {
    const got = await session(STEW, MUM, `cancel that reminder, ${tail}`);
    assert.deepEqual(got.timers, ['stew'], `${tail}: ${got.reply}`);
  }
});

test('a second order behind it: both are answered', async () => {
  const milk = await session(STEW, MUM, 'cancel that reminder, and put milk on there');
  assert.equal(milk.tool?.kind, 'did', milk.reply);
  assert.match(milk.reply, /milk on there/);
  assert.deepEqual(milk.timers, ['stew']);
  for (const [second, words] of [['and stop the stopwatch', /stopwatch/], ['and take a note that she rang', /note|Not kept/i]]) {
    const got = await session(STEW, MUM, `cancel that reminder, ${second}`);
    assert.match(got.reply, words, `${second}: ${got.reply}`);
    assert.deepEqual(got.timers, ['stew'], `${second}: ${got.reply}`);
  }
});

test('"take it off again" after time was added takes back the minutes, and the timer runs on', async () => {
  for (const add of ['two more minutes on the stew', 'add two minutes to the stew timer']) {
    for (const back of ['no, take it off again', 'take it off again']) {
      const got = await session(STEW, add, back);
      assert.deepEqual(got.timers, ['stew'], `${add}, ${back}: ${got.reply}`);
      assert.ok(got.left > 1180 && got.left <= 1200, `${add}, ${back}: ${got.left}`);
    }
  }
});

test('"take it off" about a timer that was given no time changes nothing', async () => {
  const got = await session(STEW, 'take it off again');
  assert.deepEqual(got.timers, ['stew'], got.reply);
});

test('more time is said back with the amount and the timer', async () => {
  for (const [first, said, reply] of [
    [STEW, '10 more minutes for the stew', '10 more minutes for stew.'],
    [STEW, 'another one minute on the stew', '1 more minute for stew.'],
    ['定一个20分钟的炖菜计时器', '再给炖菜10分钟', '给炖菜加10分钟。'],
  ]) {
    const got = await session(first, said);
    assert.equal(got.reply, reply, said);
    assert.equal(got.timers.length, 1, said);
  }
});

test('"leave it alone" about a timer that was just set does nothing', async () => {
  for (const [first, said, label] of [
    [SOUP, '不是汤的计时器，别动它', '汤'], [SOUP, '不是汤的计时器，不用管它', '汤'], [SOUP, '不用管它', '汤'], [SOUP, '别动它', '汤'],
    ['定一個20分鐘的湯計時器', '不是湯的計時器，別動它', '湯'], ['定一個20分鐘的湯計時器', '不用管它', '湯'],
  ]) {
    const got = await session(first, said);
    assert.deepEqual(got.timers, [label], `${said}: ${got.reply}`);
    assert.ok(!got.tool, `${said}: ${JSON.stringify(got.tool)}`);
  }
});
