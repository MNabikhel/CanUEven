// An order said after something told is still an order, judged clause by clause (features/told.mjs); "can we set a timer
// for ten minutes" asks for it; "can I add bread to my list" is offered to be tapped. Said to the real server, with the
// real timer and list of the glasses and a stand-in model. About half of the sentences must change nothing.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default];
let w;
const ends = [];
before(async () => { w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' }); });
after(async () => { for (const end of ends) await end(); });

/** Says one after the other on a page of its own; was and is: before and after the last. */
async function session(said) {
  let time = Date.now();
  const tools = makeTools({ draw() {}, kinds, now: () => time, get: async () => ({}), post: async (name, body) => (await w.post(`do/${name}`, body ?? {}, { headers: { 'Content-Type': 'application/json' } })).json });
  await w.post('reset', {});
  const now = () => ({ timers: tools.timers.map((t) => `${t.label || '-'} ${t.seconds}`), lines: (tools.list?.items ?? []).map((i) => `${i.text}${i.done ? ' *' : ''}`) });
  let got, was;
  for (const text of said) {
    time += 1000;
    was = now();
    tools.away();
    got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
    for (const a of got.also ?? []) tools.behind(structuredClone(a.tool));
    if (got.tool && got.tool.kind !== 'meant') tools.take(structuredClone(got.tool));
    await new Promise((r) => setTimeout(r, 20));
  }
  return { reply: got.reply, tool: got.tool, was, is: now() };
}
async function nothing(setup, sentences) {
  for (const text of sentences) {
    const got = await session([...setup, text]);
    assert.deepEqual(got.is, got.was, `"${text}" must change nothing: ${got.reply}`);
    assert.notEqual(got.tool?.kind, 'meant', `"${text}" must offer nothing: ${got.reply}`);
  }
}
async function done(setup, cases, key = 'timers') {
  for (const [text, want] of cases) {
    const got = await session([...setup, text]);
    assert.deepEqual(got.is[key], want, `${text}: ${got.reply}`);
  }
}
const TIMER = ['set a timer for 10 minutes'], LIST = ['add milk to my shopping list', 'add eggs to my shopping list'];
const ZH_TIMER = ['定一个10分钟的计时器'], ZH_LIST = ['把牛奶加到购物清单', '把鸡蛋加到购物清单'];

test('a timer ordered after something told is started', async () => {
  await done([], [
    ['I just put the eggs on, timer for 6 minutes', ['eggs 360']], ['I put the cake in, a timer for 30 minutes', ['cake 1800']], ['I usually forget, timer for 5 minutes', ['- 300']],
    ['I put the bread in the oven, a 25 minute timer', ['bread 1500']], ['we always overcook it, so a timer for 9 minutes', ['- 540']], ['I never remember the washing, 40 minute timer please', ['- 2400']],
    ['我刚才把鸡蛋下锅了，计时6分钟', ['- 360']], ['我刚才把衣服放进去了，计时四十分钟', ['- 2400']], ['我总是忘记时间，计时5分钟', ['- 300']],
  ]);
});

test('a timer changed after something told is changed', async () => {
  await done(TIMER, [
    ['I put the wrong time, change the timer to 12 minutes', ['- 720']],
  ]);
  // more time leaves the timer's own length as it was: the order to the glasses says how much
  for (const [said, seconds] of [['I put the stew in late, extend the timer by 5 minutes', 300], ['we started the rice late, add 2 minutes to the timer', 120]]) {
    const got = await session([...TIMER, said]);
    assert.deepEqual([got.tool?.do, got.tool?.seconds], ['add', seconds], `${said}: ${got.reply}`);
  }
  await done(ZH_TIMER, [['我刚才定错了，改成15分钟', ['- 900']], ['我刚才说错了，改为20分钟', ['- 1200']]]);
});

test('a line taken off or ticked after something told', async () => {
  await done(LIST, [['we already added milk, so no eggs on the list', ['milk']], ['I just bought the eggs, tick them off', ['milk', 'eggs *']]], 'lines');
  await done(ZH_LIST, [['我们刚才买了牛奶，划掉', ['牛奶 *', '鸡蛋']], ['我刚才买了鸡蛋，从清单上划掉', ['牛奶', '鸡蛋 *']]], 'lines');
});

test('told talk and reported speech still change nothing', async () => {
  await nothing(TIMER, [
    'I set a timer for ten minutes yesterday', 'yesterday I set a timer, ten minutes', 'I set a timer for ten minutes yesterday, about ten minutes', 'I always set a timer when I cook rice, it helps',
    'I put the eggs on earlier, and the timer never rang', 'I usually set a timer, and then a ten minute timer for the sauce', 'the box says it needs stirring, a timer for 30 minutes',
    'my mum said, timer for 5 minutes', 'Tom told me, a ten minute timer', 'the recipe reads, 40 minute timer', 'I added milk to the list, not the eggs', 'she stopped the timer, never mind',
    'I changed the timer earlier, it was too short', 'we already set a timer, the one for 5 minutes was enough', 'I never use a timer, the oven has one', 'no need for a timer, ten minutes is nothing',
    'I set a timer yesterday, the eggs take 6 minutes', 'I always set a timer, five minutes is plenty', "I never use the list, milk and eggs are easy to remember",
  ]);
  await nothing(ZH_TIMER, [
    '我昨天定了一个十分钟的计时器', '昨天我定了计时器，十分钟', '我刚才定了一个计时器，结果没响', '妈妈说，计时十分钟', '菜谱上写着，计时四十分钟', '以前我总是先洗米，然后计时十分钟', '我刚才定了一个计时器，十分钟很快', '昨天我定了计时器，五分钟就够', '我刚才把牛奶加到清单里了，不是鸡蛋',
  ]);
});

test('"can we set a timer for ..." with a length is an order', async () => {
  await done([], [
    ['can I set a timer for 5 minutes?', ['- 300']], ['could we start a timer for ten minutes', ['- 600']], ['can we have a timer for 3 minutes', ['- 180']], ['can I start a 5 minute timer', ['- 300']],
    ['could I set up a timer for 90 seconds', ['- 90']], ['may we start an egg timer for 6 minutes?', ['- 360']], ['can we please set a countdown for two minutes', ['- 120']], ['我们可以定一个五分钟的计时器吗', ['- 300']],
  ]);
});

test('and without a length, or about something else, it stays a question', async () => {
  await nothing(['set a tea timer for 4 minutes'], [
    'can I cancel the tea timer?', 'can I set a timer?', 'could we start a timer', 'can we set a timer without a length?', 'can I set a timer for more than 24 hours?', 'can I start a timer for 5 minutes while the other one runs?',
    'can we change the timer to 10 minutes?', 'could I add 5 minutes to the timer', 'can I stop the timer after 5 minutes?', '我可以取消计时器吗', '我能不能设一个计时器',
  ]);
});

test('"can I add ... to my list" is offered with one tap, and nothing is added before', async () => {
  for (const [said, say] of [
    ['can I add bread to my list', 'add bread to my list'], ['could we add jam and butter to the shopping list?', 'add jam and butter to the shopping list'],
    ['can I put rice on my shopping list please', 'put rice on my shopping list'], ['我可以把面包加到购物清单吗', '把面包加到购物清单'],
  ]) {
    const got = await session([...LIST, said]);
    assert.deepEqual(got.is, got.was, `${said}: ${got.reply}`);
    assert.deepEqual([got.tool?.kind, got.tool?.offers?.[0]?.say], ['meant', say], `${said}: ${got.reply}`);
    const tapped = await session([...LIST, got.tool.offers[0].say]);
    assert.ok(tapped.is.lines.length > tapped.was.lines.length, `${say}: ${tapped.reply}`);
  }
  await nothing(LIST, [
    'can I add bread to the soup', 'can I add a task?', 'can I add it to my list?', 'can I add more than one thing to my list?', 'can I add things to the list', 'how do I add bread to my list',
    'did you add bread to my list?', 'can I add bread to my list without the app?', '我可以添加东西到清单吗', '怎么把面包加到购物清单',
  ]);
});
