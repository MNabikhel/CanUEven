// Three faults of the reading of sentences, each by its kind: a reminder called off where only a kitchen timer runs,
// the newer wordings for a reminder beside another order, and "we need butter, put it on the shopping list" with that
// list there. Said to the real server, with the real timer and list of the glasses and a stand-in model. At least half
// of the sentences must change nothing.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default];
// a time zone in which it is now about ten in the morning, so that "at 5" is later today
const off = ((new Date().getUTCHours() - 10 + 36) % 24) - 12, ZONE = encodeURIComponent(off ? `Etc/GMT${off > 0 ? '+' : ''}${off}` : 'UTC');
let w;
const ends = [];
before(async () => { w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' }); });
after(async () => { for (const end of ends) await end(); });

/** Says one after the other on a page of its own: { reply, tool (of the last), lines: on the list, timers: their names or seconds }. */
async function session(...said) {
  let time = Date.now();
  const tools = makeTools({ draw() {}, kinds, now: () => time, post: async () => ({}) });
  await w.post('reset', {});
  let got;
  for (const text of said) {
    time += 1000;
    tools.away();
    got = await w.ask(text, { query: `zone=${ZONE}`, headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
    if (got.tool) tools.take(got.tool);
  }
  const timers = tools.timers.map((t) => t.label || t.seconds).sort();
  tools.away(); tools.take({ kind: 'list', do: 'show', lang: 'en' });
  return { reply: got.reply, tool: got.tool, lines: tools.about?.items?.map((i) => i.text) ?? [], timers };
}

const STEW = 'timer 20 minutes for the stew', MUM = 'remind me in 10 minutes to call mum';

test('a reminder called off with only a kitchen timer running: the timer runs on, and it is said that there is none', async () => {
  for (const said of ['drop that reminder, I already called her', 'scrap that reminder', 'cancel that reminder', 'cancel the reminder', 'delete my reminder',
    'you can drop that reminder, I\'ve already done it', 'forget that reminder', 'get rid of the reminder', 'please remove the reminder, we did it', 'I don\'t need that reminder any more']) {
    const got = await session(STEW, said);
    assert.deepEqual([got.timers, got.tool, got.reply], [['stew'], undefined, 'There is no reminder. Nothing was changed.'], said);
  }
  for (const said of ['取消那个提醒', '把那个提醒删掉', '删掉提醒', '那个提醒不要了', '取消提醒，我已经打过电话了', '把这个提醒关掉吧']) {
    const got = await session(STEW, said);
    assert.deepEqual([got.timers, got.tool], [['stew'], undefined], `${said}: ${got.reply}`);
    assert.match(got.reply, /没有提醒/u, said);
  }
  // beside another order it stops nothing either
  for (const said of ['cancel that reminder and add milk to my list', 'scrap the reminder and set a timer for 3 minutes', '取消那个提醒，再把牛奶加到清单']) {
    const got = await session(STEW, said);
    assert.deepEqual([got.timers, [got.tool, ...(got.tool?.also ?? [])].filter((t) => t?.do === 'stop')], [['stew'], []], `${said}: ${got.reply}`);
  }
});

test('with a reminder running it is that one that stops, never the kitchen timer', async () => {
  for (const [first, second, said] of [[MUM, STEW, 'cancel that reminder'], [STEW, MUM, 'drop that reminder, I already called her'], [STEW, MUM, 'scrap the reminder'],
    ['remind me in 10 minutes', STEW, '取消那个提醒'], [STEW, MUM, 'delete my reminder']]) {
    const got = await session(first, second, said);
    assert.deepEqual(got.timers, ['stew'], `${first} / ${second} / ${said}: ${got.reply}`);
  }
  // of two it is asked which; nothing is stopped
  const got = await session(MUM, 'remind me in 30 minutes to call dad', STEW, 'cancel that reminder');
  assert.deepEqual(got.timers, ['call dad', 'call mum', 'stew']);
});

test('a kitchen timer is still stopped by its own words, and a question stops nothing', async () => {
  for (const said of ['stop the timer', 'cancel the stew timer', 'cancel the stew reminder']) assert.deepEqual((await session(STEW, said)).timers, [], said);
  for (const said of ['do you think I should drop that reminder?', 'how do I cancel a reminder on my phone?', 'why did you cancel the reminder?', '怎么取消提醒？']) {
    assert.deepEqual((await session(STEW, said)).timers, ['stew'], said);
  }
});

/** What the result of two orders holds: [[kind, do, name or lines]]. */
const done = (tool) => [tool, ...(tool?.also ?? [])].filter((t) => t && t.kind !== 'did').map((t) => [t.kind, t.do, t.items?.join() ?? t.label ?? '']).sort();

test('the newer wordings for a reminder are taken apart from a second order as "remind me" is', async () => {
  const LIST = (x) => ['list', 'add', x], TIMER = (x) => ['timer', 'start', x];
  for (const [said, expected] of [
    ['nudge me at 5 to feed the cat and set a timer for 3 minutes', [TIMER(''), TIMER('feed the cat')]],
    ['10 minutes, then remind me to flip it and add soap to my list', [LIST('soap'), TIMER('flip it')]],
    ['give me a nudge at 5 to call mum and add milk to my list', [LIST('milk'), TIMER('call mum')]],
    ['add milk to my list and nudge me at 5 to call mum', [LIST('milk'), TIMER('call mum')]],
    ['set a timer for 3 minutes and give me a shout in 20 minutes to turn the oven off', [TIMER(''), TIMER('turn the oven off')]],
    ['don\'t let me forget to call mum at 5 and add milk to my list', [LIST('milk'), TIMER('call mum')]],
    ['at 5 this evening remind me to water the plants and add bread to my list', [LIST('bread'), TIMER('water the plants')]],
    ['set a reminder: call mum, at 5 and add milk to my list', [LIST('milk'), TIMER('call mum')]],
    ['别忘了下午五点喂猫，再定一个3分钟的计时器', [TIMER(''), TIMER('喂猫')]],
    ['别忘了五点给妈妈打电话然后把牛奶加到清单', [LIST('牛奶'), TIMER('给妈妈打电话')]],
  ]) {
    const got = await session(said);
    assert.deepEqual(done(got.tool), [...expected].sort(), `${said}: ${got.reply}`);
  }
});

test('one reminder in these words stays one, and what only speaks of one starts nothing', async () => {
  for (const [said, label] of [['give me a nudge at 5 to call mum and dad', 'call mum and dad'], ['nudge me in 10 minutes to stretch and relax', 'stretch and relax'], ['10 minutes, then remind me to wash and dry it', 'wash and dry it']]) {
    assert.deepEqual((await session(said)).timers, [label], said);
  }
  for (const said of ['did she give me a nudge at 5 to call mum and add milk to my list?', 'why does my phone nudge me at 5 to stand and add up my steps?',
    'what does "don\'t let me forget to" mean and how do I use it?', 'should he nudge me at 5 to feed the cat and set a timer?', 'he said nudge me at 5 to feed the cat and set a timer for 3 minutes',
    'you need not give me a nudge at 5 to call mum and add milk to my list', '别忘了五点给妈妈打电话吗', '他说别忘了五点喂猫，再定一个计时器']) {
    const got = await session(said);
    assert.deepEqual([got.timers, got.lines], [[], []], `${said}: ${got.reply}`);
  }
});

const SHOP = 'add milk to my shopping list', ZH_SHOP = '添加牛奶到购物清单';

test('"we need butter, put it on the shopping list" adds the butter to the list that is there', async () => {
  for (const [first, said, line] of [
    [SHOP, 'we need butter, put it on the shopping list', 'butter'],
    [SHOP, "we're out of soap, add it to the list", 'soap'],
    [SHOP, 'I need batteries, put them on my shopping list', 'batteries'],
    ['add milk to my list', 'butter, put it on the list', 'butter'],
    [ZH_SHOP, '我们需要黄油，把它放到购物清单上', '黄油'],
    [ZH_SHOP, '黄油没了，把它加到购物清单上', '黄油'],
    [ZH_SHOP, '家里没有酱油了，加到购物清单里', '酱油'],
    [ZH_SHOP, '我们需要电池，记到购物清单上', '电池'],
  ]) {
    const got = await session(first, said);
    assert.deepEqual(got.lines, [/[一-鿿]/u.test(first) ? '牛奶' : 'milk', line], `${said}: ${got.reply}`);
  }
});

test('what only asks about the list, or tells of it, adds nothing', async () => {
  for (const [first, said] of [
    [SHOP, 'show the shopping list'], [SHOP, 'what is on the shopping list?'], [SHOP, 'do we need butter on the shopping list?'],
    [SHOP, 'why did we put butter on the shopping list?'], [SHOP, 'should we put it on the shopping list?'],
    [SHOP, 'who put it on the shopping list?'], [SHOP, 'I forgot the shopping list'], [SHOP, 'where is the shopping list, did you put it on the shopping list?'],
    [SHOP, 'we talked about butter, it was on the shopping list'],
    [ZH_SHOP, '购物清单上有什么'], [ZH_SHOP, '我们需要黄油吗，要放到购物清单上吗'], [ZH_SHOP, '谁把它加到购物清单上的？'],
  ]) {
    const got = await session(first, said);
    assert.deepEqual(got.lines, [/[一-鿿]/u.test(first) ? '牛奶' : 'milk'], `${said}: ${got.reply}`);
  }
});
