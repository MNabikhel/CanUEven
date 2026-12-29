// What three fresh readers found in one large change: orders carried out that nobody gave, questions that were
// offered as orders, and a tap that did nothing. Each row did the wrong thing before.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { together } from './fixtures/together.mjs';
import { makeTools } from '../glasses/index.js';
import { featureFor } from '../features/index.mjs';
import { askedToAdd } from '../features/told.mjs';
import { formsOf, offerOf } from '../assistant/reword.mjs';
import { saidAsTalk } from '../assistant/said.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'read-again-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
const TEA = { label: 'tea', seconds: 300, left: 250, running: true }, LIST = { kind: 'list', items: [{ text: 'milk' }, { text: 'eggs' }] };
const ctxFor = (text, { timers = [], list = false, off = [] } = {}) => {
  const zh = /\p{Script=Han}/u.test(text), dir = off.length ? fs.mkdtempSync(path.join(folder, 'off-')) : folder;
  if (off.length) fs.writeFileSync(path.join(dir, 'assistant.json'), JSON.stringify({ off }));
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', typed: false, tools: true, zone: 'UTC', folder: dir, kept: () => false, cfg: { provider: {}, chinese: 'simplified' }, has: ['timer', 'list'], timers,
    about: list ? LIST : timers.length ? { kind: 'timer', timers } : null, script: async (t) => t, talk: () => [], keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'MODEL', write: async () => { throw new Error('No model is asked here.'); } };
  ctx.later = () => ctx;
  return ctx;
};
/** { who, reply, deeds: ['timer stop'], tool }: what the sentence does with no model. who is '' when it goes to the model. */
async function done(text, now) {
  const ctx = ctxFor(text, now), got = await featureFor(text, ctx);
  if (!got) return { who: '', reply: '', deeds: [] };
  const r = await got.feature.run(got.asked, ctx), all = [r.tool, ...(r.tool?.also ?? [])].filter((t) => t && t.kind !== 'did');
  return { ...r, who: got.feature.name, deeds: all.map((t) => `${t.kind} ${t.do}`) };
}
const RUNNING = { timers: [TEA] };

test('"I changed my mind" and "skip it" beside another order stop no timer', async () => {
  for (const said of ['I changed my mind, add milk to my list', 'Add milk to my list, I changed my mind', 'Pause the timer, I changed my mind', 'I changed my mind, how much time is left',
    'I changed my mind, set a timer for five minutes', 'Skip it and add milk to my list']) {
    const got = await done(said, RUNNING);
    assert.ok(!got.deeds.includes('timer stop'), `${said}: ${got.deeds} ${got.reply}`);
  }
});

test('"I put milk on the list" ticks nothing off beside another order', async () => {
  const got = await done('I put milk on the list and set a timer for five minutes', { list: true });
  assert.ok(!got.deeds.includes('list change'), `${got.deeds}: ${got.reply}`);
  for (const [said, now] of [['I changed my mind', RUNNING], ['skip it', RUNNING], ['pause it', RUNNING], ['I put milk on the list', { list: true }], ['take milk off the list', { list: true }]]) {
    assert.equal(await saidAsTalk(said, { ...ctxFor(said, now), features: (await import('../features/index.mjs')).FEATURES }), null, said);
  }
});

test('"can I add a timer to my slides?" asks how: no timer starts, and none is offered', async () => {
  for (const said of ['Can I add a countdown to my slides for five minutes?', 'Can I add a timer to a PowerPoint slide for ten minutes?', "Can I add a ten minute timer to my phone's home screen?", 'Can I add a sleep timer of 30 minutes to Spotify?',
    'Can I put a timer on my slides for five minutes?', 'Can I add a timer to my oven for 20 minutes?', 'Can I create a shopping list in Excel?', 'Can I create a shopping list in Word?', 'Can I make a shopping list on my iPhone?',
    '我可以把牛奶加热五分钟吗', '我可以加热五分钟吗', '我可以把牛奶加熱五分鐘嗎', '我可以做十分钟平板支撑吗']) {
    const got = await done(said);
    assert.equal(got.who, '', `${said}: ${got.reply}`);
  }
  for (const [said, deed] of [['Can I add a timer for ten minutes?', 'timer start'], ['Can I add a ten minute timer for the eggs?', 'timer start'], ['can I set a timer for 5 minutes on my glasses', 'timer start'], ['Can I add a timer for ten minutes to check the oven?', 'timer start']]) {
    assert.deepEqual((await done(said)).deeds, [deed], said);
  }
  // a timer that is called after such a thing is one of ours
  assert.equal((await done('can I add 5 minutes to the oven timer?', { timers: [{ ...TEA, label: 'oven' }] })).tool?.offers?.[0]?.say, 'add 5 minutes to the oven timer');
  for (const said of ['can I add a reminder to call mum in ten minutes', 'can I make a packing list with socks', '我可以加五分钟吗', '我可以给茶加两分钟吗']) assert.ok(askedToAdd(said), said);
});

test('"a second timer" is another one, not one of a second', async () => {
  for (const said of ['Can I add a second timer?', 'Can I set a second timer?', 'set a second timer', 'start the second timer']) {
    const got = await done(said, RUNNING);
    assert.notEqual(got.tool?.seconds, 1, `${said}: ${got.reply}`);
    assert.ok(!got.tool?.offers?.length, `${said}: ${got.reply}`);
  }
  assert.equal((await done('set a one second timer')).tool?.seconds, 1);
  assert.equal((await done('set a second timer for ten minutes', RUNNING)).tool?.seconds, 600);
});

test('only an order that stops or removes something is taken back: other talk with "no" at its end is answered', async () => {
  for (const said of ['Translate to German: cancel my order, no', 'Help me word this: cancel my order, not yet', 'Draft a message to Anna: cancel the booking, no', 'How do I say in French: cancel my order, no',
    '电脑连不上网，我把路由器关掉又打开了，不行', '電腦連不上網，我把路由器關掉又打開了，不行', '我试过关掉再打开，不行', '打印机停了，不行', '我把软件删掉重装了，不行', '我刚停了药，不行', '老板说会议取消了，开玩笑的', '我该把旧手机卡停掉，还是留着',
    '做个笔记：取消健身卡，先别', '给我记个笔记：取消健身卡，先别', '麻烦你记一下：停掉自动扣款，不行', '请你记下：停掉自动扣款，不行', '你帮我记着：把旧手机卡停掉，别', '购物清单里加划掉笔，别']) {
    const got = await done(said).catch(() => ({ who: 'another feature' }));
    assert.notEqual(got.who, 'takeback', said);
  }
  for (const said of ['stop the timer, no', '把计时器关掉，不行', '计时器停掉，先别', '帮我把茶的计时器取消，别', 'add milk and stop the timer, no']) assert.equal((await done(said, RUNNING)).who, 'takeback', said);
});

test('"I changed my mind" behind an order to stop is the reason for it', async () => {
  for (const said of ['cancel the tea timer, I changed my mind', 'stop the tea timer, I changed my mind', 'Cancel that, I changed my mind', 'Stop, I changed my mind']) {
    assert.deepEqual((await done(said, RUNNING)).deeds, ['timer stop'], said);
  }
  assert.equal((await done('stop the timer, I changed my mind, keep it', RUNNING)).who, 'takeback');
});

test('do not delete, stop or cancel the timer, in traditional characters: it runs on', async () => {
  for (const said of ['別刪計時器', '別刪除計時器', '先別刪計時器', '別把計時器刪了', '別刪我的計時器', '我沒有刪計時器', '我沒刪計時器', '別關計時器', '別停計時器', '別取消計時器', '不要刪計時器', '別暫停計時器', '别删计时器']) {
    const got = await done(said, RUNNING);
    assert.deepEqual(got.deeds, [], `${said}: ${got.reply}`);
  }
  for (const said of ['把計時器刪了', '取消計時器', '計時器停掉']) assert.deepEqual((await done(said, RUNNING)).deeds, ['timer stop'], said);
});

test('the timer that is to be left alone is not the one that is paused', async () => {
  const timers = ['汤', '鸡汤', '米饭'].map((label) => ({ ...TEA, label }));
  for (const said of ['米饭那个不用动，停一下', '米饭那个计时器先不管，暂停一下']) assert.notEqual((await done(said, { timers })).tool?.name, '米饭', said);
});

test('what is switched off for the assistant is not offered', async () => {
  for (const [said, off, list] of [['can I add 5 minutes', 'own:timers'], ['can I add a reminder to call mum in ten minutes', 'own:timers'], ['can I make a packing list with socks', 'own:lists'], ['could I add cumin?', 'own:lists', true]]) {
    const got = await done(said, { off: [off], timers: [TEA], list });
    assert.ok(!got.tool?.offers?.length, `${said}: ${got.reply}`);
  }
});

test('with a list on the display: a sum gets no line for the list', async () => {
  for (const said of ['Can I add up these numbers?', 'Can I add fractions with different denominators?']) assert.equal((await done(said, { list: true })).who, '', said);
});

test('talk, and what is over, gets no forms', async () => {
  for (const said of ['路上花了两个小时', '电影演了两个小时', '今天排队排了四十分钟', '我跑了三十分钟', '今早开会开了一个半小时', '電影演了兩個小時', '我三点到的家', '现在都三点了，他还没来', '他把头发换成红色了',
    'we need to talk', 'we should get married', 'we should get a dog', 'I got the job', 'we need a holiday', 'my back hurts after ten minutes of sitting']) {
    assert.deepEqual(await formsOf(said, { running: 1, listed: true }), [], said);
  }
  for (const [said, form] of [['we need milk', 'add'], ['we should get more eggs', 'add'], ['better get some bread', 'add'], ['got the milk', 'tick'], ['饭煮上了，二十分钟后叫我', 'timer'], ['面煮了三分钟了，还要五分钟', 'timer']]) {
    assert.ok((await formsOf(said, { running: 1, listed: true })).includes(form), `${said}: ${await formsOf(said, { running: 1, listed: true })}`);
  }
});

test('a tick is offered for the thing that is there, never for the one that is not', async () => {
  const how = (said) => ({ may: () => true, listed: true, running: 0, ctx: ctxFor(said, { list: true }), understand: (line) => featureFor(line, ctxFor(line, { list: true })) });
  for (const [said, line, ok] of [["The milk is in my bag, the bread isn't", 'tick off bread on my shopping list', false], ['Milk is done, bread is not', 'tick off bread on my shopping list', false], ['I still need bread but got the milk', 'tick off bread on my shopping list', false],
    ["The milk is in my bag, the bread isn't", 'tick off milk on my shopping list', true], ['the milk is in my bag now', 'tick off milk on my shopping list', true]]) {
    assert.equal((await offerOf(line, said, how(said))).length > 0, ok, `${said} <- ${line}`);
  }
});

// ---- with the real server, and the glasses' own list and timer ------------------------------------------------
const NOTES = (dir) => { fs.mkdirSync(path.join(dir, 'kept'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [] })); };
const page = (tools) => ({ 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') });

test('the line under the answer does what it says when it is tapped on the glasses', async (t) => {
  const w = await watched(t, { answer: '[question] Cumin goes well with it.' });
  for (const [first, said, thing] of [['make a list: milk, eggs', 'could I add cumin?', /cumin/], ['make a list: milk, eggs', 'could I add cumin to this?', /cumin/], ['列个清单：牛奶、鸡蛋', '我可以加盐吗', /盐/]]) {
    let tapped = '', time = Date.now();
    const tools = makeTools({ draw() {}, now: () => time, post: async () => ({}), ask: (text) => { tapped = text; } });
    const say = async (text) => { tools.away(); const got = await w.ask(text, { query: 'zone=UTC', headers: page(tools) }); if (got.tool) tools.take(got.tool); return got; };
    await w.post('reset', {});
    await say(first);
    const got = await say(said);
    assert.equal(got.tool?.kind, 'meant', `${said}: ${got.reply}`);
    const line = got.tool.offers[0].say;
    time += 5000; tools.tap();
    assert.equal(tapped, line);
    const after_ = await say(tapped);
    assert.deepEqual([after_.tool?.kind], ['list'], `${line}: ${after_.reply}`);
    assert.match(JSON.stringify([after_.tool.items, after_.tool.add]), thing, line);
  }
});

test('yesterday is no reminder for today: the note is offered', async (t) => {
  let line = '';
  const k = ((new Date().getUTCHours() - 10 + 36) % 24) - 12;               // a zone in which it is about ten in the morning
  const w = await watched(t, { answer: () => line, before: NOTES, env: { TZ: k ? `Etc/GMT${k > 0 ? '+' : ''}${k}` : 'UTC' } });
  for (const [said, wrote] of [['昨天晚上八点我就该吃药了，帮我记着', '[order] 晚上八点提醒我吃药'], ['昨天下午三点就该交报告了，帮我记着', '[order] 下午三点提醒我交报告']]) {
    line = wrote;
    const got = (await w.post('ask-text', { text: said }, { headers: { 'x-tools': Buffer.from(JSON.stringify({ has: ['timer', 'list'], timers: [] })).toString('base64') } })).json;
    assert.equal(got.tool?.kind, 'kept', `${said}: ${got.reply}`);
  }
});

test('a short first request that fails is no failure: the sentence is asked as before', async (t) => {
  const w = await watched(t, { answer: (q) => { if (/probably something for you to do/.test(q)) return { status: 400 }; return '[question] Fine words.'; } });
  const got = (await w.post('ask-text', { text: 'the dough has to prove for 45 minutes' }, { headers: { 'x-tools': Buffer.from(JSON.stringify({ has: ['timer', 'list'], timers: [] })).toString('base64') } })).json;
  assert.equal(got.reply, 'Fine words.', JSON.stringify(got));
});

test('"at 5 this evening, remind me ..." is today, also when that is more than twelve hours away', async () => {
  for (const said of ['at 11 this evening remind me to water the plants', 'at 11 tonight remind me to water the plants', 'at 11 this evening remind me to water the plants and add bread to my list']) {
    const got = await done(said);
    assert.ok(got.deeds.includes('timer start') || /has already passed today/.test(got.reply), `${said}: ${got.reply}`);
  }
});

test('"undo" while "Delete the whole list?" waits for its tap: nothing is deleted, and the list stays', async (t) => {
  const g = await together();
  t.after(() => g.close());
  for (const [make, clear, lines, words] of [
    ['make a shopping list: milk, eggs', 'clear my list', /milk[^]*eggs/, ['undo', 'no, undo that', 'do not clear it, undo', "don't clear it", 'no, do not delete the list', 'no']],
    ['列个清单：牛奶、鸡蛋', '清空清单', /牛奶[^]*鸡蛋/u, ['撤销', '不清了，撤销', '不清了', '别删了', '不要清空', '別刪了']],
  ]) for (const said of words) {
    await g.say(make);
    assert.match((await g.say(clear)).screen, /Delete|删除/u);
    const got = await g.say(said);
    assert.match(got.screen, lines, `${said}: ${got.reply}`);
    assert.doesNotMatch(got.screen, /Delete|删除/u, said);
  }
  // cleared with a yes, it comes back
  await g.say('make a shopping list: milk, eggs'); await g.say('clear my list'); await g.tap();
  assert.match(g.screen(), /Nothing is on the list/);
  assert.match((await g.say('do not clear it, undo')).screen, /milk[^]*eggs/);
});

test('"cancel the potato timer", said twice, leaves the potato salad alone', async (t) => {
  const g = await together();
  t.after(() => g.close());
  for (const [salad, potato, cancel, pause, off, none] of [
    ['set a potato salad timer for 10 minutes', 'set a potato timer for 5 minutes', 'cancel the potato timer', 'pause the potato timer', 'cancel the potato salad timer', /There is no "potato[^]*Potato salad/],
    ['定一个十分钟的土豆沙拉计时器', '定一个五分钟的土豆计时器', '取消土豆计时器', '暂停土豆计时器', '取消土豆沙拉计时器', /没有[^]*土豆[^]*土豆沙拉/u],
  ]) {
    await g.say(salad); await g.say(potato);
    assert.match((await g.say(cancel)).screen, /^(?:Potato: stopped|土豆：已停止)/u);
    for (const again of [cancel, pause]) { const got = await g.say(again); assert.match(got.screen, none, `${again}: ${got.reply}`); assert.doesNotMatch(got.screen, /stopped|paused|已停止|暂停）/u); }
    assert.match((await g.say(off)).screen, /^(?:Potato salad: stopped|土豆沙拉：已停止)/u);
    await g.say('stop all timers');
  }
});
