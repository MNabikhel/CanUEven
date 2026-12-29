// An order said after something told is still an order, judged clause by clause (features/told.mjs); "can we set a timer
// for ten minutes" asks for it; "can I add bread to my list" is offered to be tapped. Said to the real server, with the
// real timer and list of the glasses and a stand-in model. About half of the sentences must change nothing.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';
import { wishFor, changeFor } from '../builder/wish.mjs';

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
    'I put the eggs on earlier, and the timer never rang', 'I usually set a timer, and then a ten minute timer for the sauce', 'the box says, a timer for 30 minutes',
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
    'can we change the timer to 10 minutes?', 'can I stop the timer after 5 minutes?', '我可以取消计时器吗', '我能不能设一个计时器',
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

// ---- "can I ..." with an order that adds, and can be taken back ------------------------------------------------
async function offeredThenTapped(setup, cases) {
  for (const [said, say] of cases) {
    const got = await session([...setup, said]);
    assert.deepEqual(got.is, got.was, `${said}: ${got.reply}`);
    assert.deepEqual([got.tool?.kind, got.tool?.offers?.[0]?.say], ['meant', say], `${said}: ${got.reply}`);
    const tapped = await session([...setup, say]);
    assert.ok(tapped.tool?.do === 'add' || JSON.stringify(tapped.is) !== JSON.stringify(tapped.was), `${say}: ${tapped.reply}`);
  }
}

// a time of day later than now at any hour, and never too far ahead to be kept on the glasses
const SOON = (() => { const h = (new Date().getUTCHours() + 3) % 24; return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`; })();
test('"can I ..." with an order that adds is offered with one tap', async () => {
  await offeredThenTapped(['set a pasta timer for 8 minutes'], [
    ['can I add two minutes to the pasta timer', 'add two minutes to the pasta timer'], ['could I add 5 minutes to the timer', 'add 5 minutes to the timer'],
    ['can we extend the timer by 3 minutes?', 'extend the timer by 3 minutes'], ['can I give the pasta timer another minute', 'give the pasta timer another minute'],
  ]);
  await offeredThenTapped([], [
    ['can I make a packing list with socks and a charger', 'make a packing list with socks and a charger'], ['can we start a shopping list with eggs', 'start a shopping list with eggs'],
    [`could I add a reminder to call mum at ${SOON}?`, `add a reminder to call mum at ${SOON}`],
    ['我可以做一个装袜子和充电器的打包清单吗', '做一个装袜子和充电器的打包清单'], ['我能列一个购物清单：鸡蛋和面包吗', '列一个购物清单：鸡蛋和面包'],
  ]);
  await offeredThenTapped(LIST, [['could I add olive oil?', 'add olive oil to my list'], ['can we add a task: order paint', 'add a task: order paint']]);
  await offeredThenTapped(ZH_LIST, [['我可以加橄榄油吗', '把橄榄油加到清单']]);
  await offeredThenTapped(['定一个意面计时器8分钟'], [['我可以给意面计时器加两分钟吗', '给意面计时器加两分钟']]);
  await offeredThenTapped(['把牛奶加到購物清單'], [['我可以加橄欖油嗎', '把橄榄油加到清单'], ['我可以把麵包加到購物清單嗎', '把面包加到购物清单']]);
});

test('with a list on the display, "could I add cumin to this?" is answered, and the line stands under the answer', async () => {
  for (const [setup, said, say] of [[LIST, 'could I add cumin to this?', 'add cumin to my list'], [LIST, 'could I add cumin?', 'add cumin to my list'], [ZH_LIST, '我可以加盐吗', '把盐加到清单']]) {
    const got = await session([...setup, said]);
    assert.match(got.reply, /^MODEL\n/, `${said}: ${got.reply}`);
    assert.ok(got.reply.includes(say), got.reply);
    assert.equal(got.tool.answer, 'MODEL');
    assert.deepEqual([got.tool.kind, got.tool.offers[0].say], ['meant', say]);
    assert.deepEqual(got.is, got.was);
  }
  // on the glasses the answer is read first, and the line to tap stands under it
  let screen = '';
  const tools = makeTools({ draw: (t) => { screen = t; }, now: () => 1e6, get: async () => ({}), post: async () => ({}) });
  tools.take({ kind: 'meant', lang: 'en', answer: 'Yes, a teaspoon of cumin goes well with it. '.repeat(20), offers: [{ say: 'add cumin', label: 'add cumin' }] });
  const rows = screen.split('\n');
  assert.match(rows[0], /^Yes, a teaspoon/);
  assert.ok(rows.length <= 9 && rows.some((r) => r === '> add cumin'), rows.join('\n'));
});

test('"can I add a timer for ..." with a length is an order, as "can I set" is', async () => {
  await done([], [['can I add a timer for 5 minutes', ['- 300']], ['could we add another 10 minute timer?', ['- 600']]]);
});

test('and a real question, or one that takes something away, offers nothing', async () => {
  await nothing([...LIST, 'set a pasta timer for 8 minutes'], [
    'can I add salt to the water while it boils?', 'can I add olive oil to this recipe?', 'can I add an egg to the batter', 'can I add more time if it is not done?', 'can I put the kettle on',
    'can I make a sandwich', 'can we start a diet', 'can I make pasta without a list', 'can I cancel the pasta timer?', 'can I pause the timer', 'can I tick milk off the list?',
    'can I remove milk from my list', 'could I delete the shopping list', 'can I put a line through milk', 'can I set the timer to 3 minutes or 4?',
  ]);
  await nothing([], ['could I add olive oil?', 'could I add olive oil to this recipe?', 'can I make a list of reasons to quit']);
  await nothing(ZH_LIST, ['煮水的时候可以加盐吗', '我可以在菜里加橄榄油吗', '我可以删掉牛奶吗', '我可以把牛奶划掉吗', '我可以取消计时器吗', '我可以加几个东西吗']);
  await nothing(['把牛奶加到購物清單'], ['我可以在菜裡加橄欖油嗎', '我可以刪掉牛奶嗎']);
  await nothing([], ['我可以加橄榄油吗', '我可以做饭吗']);
});

// ---- what somebody said, and the rest of the sentence is the wearer's ------------------------------------------
test('after what somebody only tells, an order with a time or a thing in front is done', async () => {
  await done([], [
    ['妈妈说饭快好了，十分钟后提醒我关火', ['关火 600']], ['老板要求今天交，半小时后叫我', ['- 1800']], ['小王说他快到了，面条计时五分钟', ['- 300']], ['妈妈说饭快好了，十分钟计时', ['- 600']],
    ['同事说会议改了，二十分钟后提醒我发邮件', ['发邮件 1200']], ['my mum says dinner is nearly ready, 5 minute timer', ['- 300']],
  ]);
  await done([], [['妈妈说鸡蛋没了，鸡蛋加到清单上', ['鸡蛋']], ['爸爸说牛奶喝完了，牛奶加到购物清单', ['牛奶']]], 'lines');
});

test('and what somebody else ordered, or ordered for themselves, stays told', async () => {
  await nothing([], [
    '妈妈说，十分钟后提醒她关火', '妈妈说十分钟后提醒她关火', '妈妈说饭快好了，十分钟后提醒她关火', '爸爸说他很累，半小时后叫他', '妈妈说，十分钟计时', '老板说：半小时后叫我', '妈妈让我定计时器，十分钟计时',
    '菜谱说要先煮五分钟，然后计时三分钟', 'my mum said, 5 minute timer', 'dad says he is tired, remind him in 10 minutes', 'the recipe says to boil it first, then a timer for 3 minutes',
  ]);
});

test('an order with no comma, as speech-to-text writes it', async () => {
  await done([], [
    ['the packet says 9 minutes set a timer', ['- 540']], ['I always forget set a timer for ten minutes', ['- 600']], ['I put the kettle on a timer for 3 minutes', ['kettle 180']],
    ['I put the eggs on and set a timer for 6 minutes', ['eggs 360']], ['we just put the rice on and set a timer for 12 minutes', ['rice 720']],
  ]);
  await nothing([], [
    'I set a timer for ten minutes', 'I always set a timer for ten minutes', 'yesterday I put the eggs on and set a timer for 6 minutes', 'I always put the eggs on and set a timer for 6 minutes',
    'I added the eggs and started a timer', 'she put the eggs on and set a timer for 6 minutes', 'the packet says set a timer for 9 minutes', 'I put the kettle on a timer for 3 minutes yesterday',
  ]);
});

test('with a length, more ways of asking for a timer are orders; cancel and the rest stay questions', async () => {
  await done([], [
    ['can I just set a timer for 5 minutes', ['- 300']], ['can I quickly set a timer for 5 minutes', ['- 300']], ['can I ask you to set a timer for 5 minutes', ['- 300']],
    ['can I put a timer on for 45 minutes', ['- 2700']], ['could I quickly put a 2 minute timer on', ['- 120']], ['我可以十分钟计时吗', ['- 600']],
  ]);
  await nothing(['set a tea timer for 4 minutes', 'add milk to my shopping list'], [
    'can I just cancel the tea timer?', 'can I quickly pause the timer', 'can I ask you to stop the timer after 5 minutes?', 'can I just tick milk off the list?', 'can I ask you how to set a timer for 5 minutes', '我可以暂停计时器吗',
  ]);
});

test("somebody else's wish that I do it is offered with one tap", async () => {
  for (const [said, say] of [['my wife wants me to set a timer for ten minutes', 'set a timer for ten minutes'], ['mum asked me to add bread to the list', 'add bread to the list'], ['老婆让我定一个十分钟的计时器', '定一个十分钟的计时器']]) {
    const got = await session([said]);
    assert.deepEqual(got.is, got.was, `${said}: ${got.reply}`);
    assert.deepEqual([got.tool?.kind, got.tool?.offers?.[0]?.say], ['meant', say], `${said}: ${got.reply}`);
  }
  await nothing([], ['my wife wants me to call her mother', 'she told me to set a timer yesterday', 'he wants me to be there in ten minutes', '老婆让我早点回家', '他说定一个五分钟的计时器']);
});

test('the words that open a task are not said to be left over', async () => {
  for (const said of ['add a task: order the paint', 'new task: order the paint', 'add another to-do: order the paint', 'create a new task: order the paint']) {
    const got = await session([said]);
    assert.deepEqual(got.is.lines, ['order the paint'], `${said}: ${got.reply}`);
    assert.doesNotMatch(got.reply, /Not done/, said);
  }
});

test('an app that counts is built, and a job with the word in it is none', () => {
  for (const said of ['做一个应用程序数俯卧撑', '做一个应用程序数喝了几杯水', '做個應用程式數伏地挺身，每天晚上八點提醒我', '帮我做个应用程序数深蹲', '我想要一个应用程序数步数']) assert.ok(wishFor(said), said);
  for (const said of ['帮我做个应用程序员的简历', '帮我写一个应用开发工程师的简历', '做一个应用数学的总结', '帮我做一个应用题', '做一个应用程序设计师的名片']) assert.equal(wishFor(said), null, said);
});
