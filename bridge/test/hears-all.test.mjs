// Which sentence goes where, with every app that comes with CanUEven and every feature at once: a sentence an app
// listens for has to get to it, and what people say to get an answer has to stay a question. A new line in the
// about.json of an app is tried here by itself; one that belongs to a feature of today fails until it is in TAKEN.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES, featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { hearsOf, sentenceOf, whatFits } from '../glassapps/hears.mjs';
import { SAID as WAIT } from '../glassapps/runner.mjs';
import { LIMITS } from '../glassapps/box.mjs';
import { spokenAgain, correction } from '../answers.mjs';
import { wishFor, changeFor } from '../builder/wish.mjs';
import { makeMaker } from '../builder/maker.mjs';
import { appRequest } from '../apps.mjs';
import { convert } from './make-traditional.mjs';
import { L } from '../glasses/lens.js';
import { LINES, LINE_WIDTH, pixelsOf, widthOf } from '../glasses/text.js';

WAIT.ms = 20000; LIMITS.turnMs = 10000;   // not about slowness (test/hears-slow.test.mjs is): a busy computer must not fail these
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'hears-all-')), appsFolder = path.join(folder, 'apps'), HOUR = 3600000, DAY = 24 * HOUR;
let maker = null;
const ctxFor = (text, more = {}) => {
  const zh = /\p{Script=Han}/u.test(text), ctx = { text, zh, lang: zh ? 'zh' : 'en', typed: false, tools: true, about: null, zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true, here: false, cancel: null, folder, appsFolder, features: FEATURES, maker,
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'x', write: async () => { throw new Error('No model is asked here.'); }, ...more };
  ctx.later = () => ctx;
  return ctx;
};
const { store, runner } = glassApps(ctxFor(''));
{ const all = store.list(); store.list = () => [...all]; }                     // no app comes or goes here, and reading them all each time takes long
after(() => { runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });
maker = makeMaker({ store, runner, builder: () => null, inTurn: async () => { throw new Error('Nothing is built here.'); } });
/** How often an app was asked: each time costs a box. */
let boxes = 0;
{ const say = runner.say.bind(runner); runner.say = (...a) => { boxes += 1; return say(...a); }; }

/** Who gets this sentence, in the order of server.mjs: '' for an ordinary question. apps: those that take it, when it is hears. */
async function goes(text, more, features = FEATURES) {
  const no = (who) => ({ who, apps: [] });
  if (changeFor(text, { names: maker.names() })) return no('a change of an app');
  if (spokenAgain(text)) return no('the last answer');
  if (correction(text, 'What is the capital of Austria?')) return no('a correction');
  const wish = wishFor(text);
  if (wish?.where !== 'glasses' && (wish?.wish || appRequest(text))) return no('a new app');
  const got = await featureFor(text, ctxFor(text, more), features);
  // with Home By closed, "I need ... for ..." is offered to be tapped: a timer, or Home By (test/home-or-timer.test.mjs)
  return got ? { who: got.feature.name, apps: got.feature.name !== 'hears' ? [] : got.asked.two?.tool?.which ? ['home-by'] : got.asked.waits?.map((w) => w.app) ?? [] } : no('');
}

/** Several at once: an app takes a moment to be asked. */
const each = (list, fn, at = [...list]) => Promise.all([1, 2, 3, 4].map(async () => { while (at.length) await fn(at.shift()); }));

// ---- what the apps have kept ----------------------------------------------------------------------------------
const today = (() => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); })();
const person = (name, i) => ({ name, circle: '', since: Date.now() - 90 * DAY, last: Date.now() - (i + 2) * DAY, note: '', x: 60 + i * 45, y: 60 + (i % 3) * 40 });
const KEPT = {
  // a day from today: "I leave at six" is then Home By's, not Door Run's
  'home-by': () => ({ day: { own: [{ id: 's', name: 'Slides', min: 30, guess: false, came: false, day: new Date().toLocaleDateString('en-CA') }], leave: null, askedOn: [] } }),
  'far-windows': () => ({ city: 'Tokyo' }),
  'door-run': () => ({ state: { run: { set: 0, leave: Date.now() + HOUR, from: Date.now(), taps: [] } } }),
  'focus-tree': () => ({ run: { start: Date.now() - 60000, minutes: 25, seed: 1 } }),              // one grows: "stop the focus tree" is the app's
  'big-climb': () => ({ climb: { total: 30, done: 2, unit: '篇作文 essays', due: Date.now() + 3 * DAY, start: Date.now() - DAY } }),
  'money-tank': () => ({ tank: { budget: 3000, per: 'month', cur: '', spends: [] } }),
  'paper-kites': () => ({ kites: ['Anna', '小明'].map((name) => ({ name, what: name === 'Anna' ? 'slides' : '报告', made: Date.now() - DAY, due: 0 })) }),
  'fridge-shelf': () => ({ items: ['Yogurt', '酸奶'].map((n) => ({ n, by: today + 3 })) }),
  'fair-split': () => ({ table: { people: ['Anna', 'Tom', '小明'], costs: [{ p: 'Anna', a: 3000 }] } }),
  'coffee-round': () => ({ round: { by: '', people: ['Anna', '小明'].map((name) => ({ name, drink: 'tea', milk: 'milk', sugar: 0, made: 0, last: 0, away: '' })) } }),
  'last-time': () => ({ things: ['Watered the plants', 'Took my pill', 'Fed the cat', 'Changed the sheets', 'Called Grandma', '浇了花', '吃了药', '喂了猫', '换了床单'].map((name, i) => ({ name, times: [Date.now() - (i + 1) * DAY] })) }),
  'friend-sky': () => ({ people: ['Anna', 'Tom', 'Mary Ann', 'Mum', '小明', '妈妈', '志伟'].map(person) }),
  habits: () => ({ habits: [['Read ten pages', 'book'], ['Workout', 'weight'], ['Go for a walk', 'shoe'], ['Meditate', 'star'], ['冥想', 'star'], ['读十页书', 'book'], ['锻炼', 'weight']].map(([n, i]) => ({ n, i, d: [today - 1] })), away: [] }),
  promises: () => ({ items: [{ text: 'Call the bank (Anna)', due: '' }, { text: '交报告（小明）', due: '' }] }),
  'work-bars': () => ({ work: { projects: ['Report', 'Mail', 'Website', '方案', '网站'].map((name, i) => ({ id: `p${i + 1}`, name })), sel: 'p1', since: Date.now() - 20 * 60000, seen: Date.now() - 60000, stopped: 0, days: {}, next: 5 } }),
  score: () => ({ sport: 'badminton', match: { sport: 'badminton', first: 0, points: '01', at: Date.now() - 60000 } }),
  // the assistant's apps
  'day-board': () => ({ own: { day: ((d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date()), cards: ['Write the report', '写报告'].map((text, i) => ({ id: String(i), text, pile: 'now' })) } }),
  'two-hour-plan': () => ({ plan: { blocks: ['Email', 'The report', '邮件'].map((title, i) => ({ title, said: 10, from: Date.now() + i * 600000, min: 10 })), begin: Date.now(), until: Date.now() + 2 * HOUR, at: Date.now(), last: null } }),
  'fair-talk': () => ({ meeting: { people: ['Anna', '小明', 'You'].map((name, i) => ({ name, no: i + 1, ms: (3 - i) * 60000, then: [] })), order: [0, 1, 2], who: 0, on: false, since: Date.now() - HOUR, seen: Date.now() - 60000, sure: [0, 0, 0] } }),
  'meeting-pilot': () => ({ meeting: { start: Date.now() - 600000, end: Date.now() + 1200000, plan: Date.now() + 1200000, from: Date.now() - 600000, points: ['Budget', 'Dates'], ticks: [], key: '', ended: 0, steps: [] } }),
  'ready-together': () => ({ plan: { eat: Date.now() + 90 * 60000, going: true, dishes: [{ name: 'Rice', min: 20 }, { name: '土豆', min: 15 }] } }),
  'look-up': () => ({ city: 'London' }),
};
const fill = () => { for (const [id, data] of Object.entries(KEPT)) store.keep(id, data()); };
const empty = () => { for (const id of Object.keys(KEPT)) store.keepNothing(id); };

// ---- every line of every app --------------------------------------------------------------------------------------
const listening = () => store.list().filter((a) => a.included && hearsOf(a).length);
/** What people say to these apps. Each line of about.json needs at least one sentence here that fits it. */
const SAID = {
  'far-windows': `Can I call Tokyo now
Is it too late to call Tokyo
现在能给伦敦打电话吗
现在可以给东京打电话吗`,
  'door-run': `When do we have to leave
When do I have to leave
Are we on time to leave
We have to leave at 8:15
I'm leaving at nine
我们几点出门
出门还来得及
出门时间改成8点15
8点出门
我们八点一刻走
9点出发
Stop door run
停止出门赛跑`,
  'big-climb': `New climb 40 essays
I have to grade 30 essays by Friday
I finished 12 essays
Another essay done
How many essays are left to climb
How is my climb going
开始爬山三十篇作文
我要改30篇作文周五交
周五之前我要改30篇作文
我又改完了3篇作文
作文还剩多少篇
我爬山爬到哪里了`,
  'money-tank': `I just spent 12 dollars on lunch
I spent $20
My weekly budget is 200 dollars
My budget is 800 a month
How much money do I have left this month
How much is left in my budget
How is my budget looking
我刚花了35块钱午饭
我刚花了35块
我买午饭花了35块
午饭花了35块
我的每月预算是3000块
我的每月预算是三千块
我还剩多少钱
预算还剩多少钱
我刚花了三千块`,
  'paper-kites': `Who owes me money
What am I still waiting on
Anna owes me the slides
Anna promised me the report
Tom will send me the invoice
I'm waiting for Anna to send the slides
Anna sent me the slides
I got the slides from Anna
谁欠我钱
我还在等什么
小明还欠我报告
小明答应给我报告
小明会发给我报告
我在等小明的报告
小明把报告发给我了
收到小明的报告了`,
  'fridge-shelf': `I just put milk in the fridge
Add eggs to the fridge
I ate the yogurt from the fridge
What's in the fridge
What should we use up first
What should I eat first from the fridge
我刚把牛奶放进冰箱了
把鸡蛋放进冰箱
我刚把冰箱里的酸奶吃了
冰箱里还有什么
冰箱里有什么吃的
冰箱里该先吃什么`,
  'fair-split': `Anna paid 30 dollars for dinner
Tom spent 12 on drinks
Add Priya to the split
Who owes whom
小明付了30块钱的晚饭
小明买晚饭花了30块
小明付了三千块的房租
小明买房租花了三千块
分账里加上小红
现在谁欠谁钱`,
  'coffee-round': `Whose turn is it to make the tea
Who is making the coffee
Anna made the tea
Anna takes her tea with milk
Coffee round Priya likes green tea
No coffee for Anna today
今天该谁泡茶了
轮到谁冲咖啡了
小明泡了茶
今天小明不喝咖啡
小明爱喝绿茶
轮流泡茶小红喝绿茶`,
  'last-time': `I just watered the plants
I've fed the cat
I took my pill
I just vacuumed the living room
I mopped the floor
I descaled the kettle
I emptied the dishwasher
I did the laundry
I've locked the door
I called Grandma
When did I last water the plants?
When was the last time I changed the sheets
Did I take my pill?
How long ago did I feed the cat?
我刚浇了花
我刚刚喂了猫
我吃了药
我给猫喂了药
我昨天八点吃了药
我两小时前浇了花
我两小时前给猫喂了药
我刚把垃圾倒了
我浇了花吗
我把门锁了
我上次浇花是什么时候
我上次什么时候浇花
我多久没换床单了`,
  'friend-sky': `I just called Anna
I've met Tom
I talked to Mary Ann
Yesterday I ran into Tom
I just got off the phone with Anna
I had coffee with Anna
Anna just called me
When did I last call Anna?
When was I last in touch with Tom?
When was the last time I saw Anna?
我刚见了小明
今天见到妈妈了
昨晚跟妈妈视频了
我刚给妈妈打了电话
我和小明吃了饭
妈妈给我打了电话
我上次见小明是什么时候
我上次给妈妈打电话是什么时候
我多久没见妈妈了`,
  'home-by': `When can I go home
When can I go home today
When will I be done today?
Can I go home yet
When am I done?
Am I done today?
Leave at six
I need two hours for reports
When can I leave?
I need 45 minutes for the budget
I need twenty minutes for email
I leave at 6 today
I leave at half past five today
Something came up for 30 minutes
Something came up for half an hour
I need an hour and a half for slides
Something came up for an hour
I need an hour for email
Tomorrow I need 30 minutes for taxes
临时有事半小时
我需要半小时回邮件
我几点能下班
预算要花45分钟
我需要20分钟回邮件
我什么时候能走
今天干完了吗
我今天6点下班
临时有事30分钟
临时有事一个小时
我需要两个半小时做方案
明天我需要30分钟写报告`,
  'habits': `I did my workout
I read ten pages
I went for a walk
I've meditated for ten minutes
I just meditated
Did I do my workout?
Did I meditate today?
Which habits are still open?
我完成了锻炼
我读了十页书
我今天锻炼了
我今天冥想过了
我刚锻炼完了
我做完锻炼了吗
我今天锻炼了吗
今天还有哪些习惯没做
Did I go for a walk
Have I read ten pages?
我冥想了吗`,
  'promises': `What did I promise?
What did I promise Anna?
I promised Anna the report by Friday
I promised Anna to call her tomorrow
我都答应了什么
我有哪些承诺
我答应了小明什么
我答应了小明周五交报告`,
  'work-bars': `Start working on the report
Switch to working on Mail
I started working on the website
I stopped working on the report
I'm done working for today
How long did I work on the report today?
How long have I worked today?
What am I working on?
开始做方案
切换到网站项目
我不做Report了
停止做Report
收工
我今天工作了多久
我今天做方案做了多久
我今天在网站上花了多长时间`,
  'score': `Point for me
A point for them
Our point
I won the point
They scored
What's the score?
Who's serving?
Whose serve is it?
我得一分
给我加一分
对方赢了一分
现在比分多少
现在几比几
该谁发球
谁领先`,
  // the assistant's apps
  'two-hour-plan': `What is left in my plan
Add email to my plan
Take email out of my plan
Skip email
Give email ten more minutes
我的计划里现在是什么
我的计划里有什么
开始我的计划
在我的计划里加上邮件
把邮件从我的计划里去掉
跳过邮件
start my time plan
Plan email ten minutes then the report
计划回邮件十分钟然后写报告
把邮件再加五分钟`,
  'fair-talk': `Who talked the most
How long did Anna talk
How long have I talked
会上谁说得最多
会上小明说了多久`,
  'next-meeting': `What did I note for my next meeting
What are my notes for my next meeting
Read me my notes for my next meeting
Note for my next meeting ask about dates
For my next meeting note that the room changed
下个会议我记了什么
我记了什么给下个会议
给下个会议记一下问日期`,
  'meeting-pilot': `How much time is left in my meeting
What's next in my meeting
My meeting has two points budget and dates
The points for my meeting are budget and dates
My meeting points are budget and dates
这个会议还剩多长时间
这个会议接下来谈什么
我的会议要谈两点预算和日期
我的会议要谈预算和日期`,
  'day-board': `What is left on my board
Which cards are left today
Move the report to this afternoon
Leave the report for tomorrow
Do the report first
我的卡片里还有什么
把报告移到下午
报告下午再做
先做报告`,
  'focus-tree': `Plant a focus tree for 25 minutes
Start a 25 minute focus tree
Plant a focus tree
How many trees did I grow today
How many trees did I grow this week
How is my tree doing
开始专注树25分钟
种一棵25分钟的树
种一棵专注树
我今天种了几棵树
我这周种了几棵树
我的专注树怎么样了
Stop the focus tree
停止专注树`,
  'ready-together': `Dinner 10 minutes later
The rice is on
The rice is in the oven now
土豆下锅了
土豆已经放进去了
Move dinner 10 minutes later
Dinner will be 10 minutes late
We eat 10 minutes later
When do we eat
When is dinner ready
What do I start next
晚饭推迟十分钟
把晚饭推迟十分钟
我们什么时候吃饭
什么时候开饭
下一道菜什么时候开始
接下来做什么菜`,
  'look-up': `What can I see in the sky tonight
What is in the sky tonight
Which planets are out tonight
Where is Mars tonight
Where is Mars in the sky
Can I see Jupiter tonight
今晚天上能看到什么
今晚能看到哪些行星
金星现在在哪里
今晚能看到金星吗`,
};
const sentences = (id) => (SAID[id] ?? '').split('\n').filter(Boolean);
/** 'app: sentence': [the feature that has had it all along and keeps it, why]. */
// With a day in Home By, the leaving time said is Home By's (features/hears.mjs)
const YIELDS = { "door-run: I'm leaving at nine": 'home-by' };
const TAKEN = {
  'far-windows: Can I call Tokyo now': ['sure', 'the computer works out the hours itself and says them; Far Windows still opens by its name'],
  'far-windows: 现在可以给东京打电话吗': ['sure', 'the same in Chinese'],
  ...Object.fromEntries(['start focus tree', 'start a focus tree', 'start the focus tree', 'start my focus tree', '启动专注树'].map((t) => [`focus-tree: ${t}`, ['app', 'it opens Focus Tree, as "start" and a name does with every app']])),
  'two-hour-plan: start my time plan': ['app', 'it opens Time Plan, as "start" and a name does with every app'] };
/** What stands in the gaps when a line is only tried against the other features. */
const GAPS = { en: { text: 'the plants', name: 'Anna', number: '2' }, zh: { text: '花', name: '小明', number: '两' } };
/** The line with the first of its choices, and then once more for every other word of each of them. */
function spelledOut(say) {
  const parts = say.split(/(\([^)]*\)|\[[^\]]*\])/).map((p) => (/^[([]/.test(p) ? [...(p[0] === '[' ? [''] : []), ...p.slice(1, -1).split('|')] : [p]));
  return parts.flatMap((words, at) => words.slice(at ? 1 : 0).map((w) => parts.map((p, i) => (i === at ? w : p[0])).join(''))).concat(parts.map((p) => p[0]).join('')).map((s) => s.replace(/\s+/g, ' ').trim());
}
const both = (text) => (/\p{Script=Han}/u.test(text) ? [text, convert(text)] : [text]);
const inScript = (text, plain) => (text === plain ? {} : { lang: 'zh-Hant', script: async (t) => convert(t) });
test('no line of an app is about what a feature of today does', async () => {
  fill();
  const wrong = [], used = new Set(), tried = new Set(), before = FEATURES.slice(0, FEATURES.findIndex((f) => f.name === 'hears'));
  for (const app of listening()) for (const line of hearsOf(app)) for (const say of spelledOut(line.say)) {
    const plain = sentenceOf({ ...line, say }, GAPS[line.lang]), key = `${app.id}: ${plain}`;
    for (const text of both(plain)) {
      // two lines of an app can come to the same sentence, and many a Chinese one is written alike in both scripts
      const once = `${key}\n${text}`;
      if (tried.has(once)) continue;
      tried.add(once);
      const { who } = await goes(text, inScript(text, plain), before);
      if (who && who === TAKEN[key]?.[0]) used.add(key); else if (who) wrong.push(`${app.id}: "${text}" goes to ${who}, line "${line.say}"`);
    }
  }
  assert.deepEqual(wrong, []);
  for (const { id } of listening()) for (const text of sentences(id)) if (TAKEN[`${id}: ${text}`] && (await goes(text, {}, before)).who === TAKEN[`${id}: ${text}`][0]) used.add(`${id}: ${text}`);
  assert.deepEqual(Object.keys(TAKEN).filter((k) => !used.has(k)), [], 'no longer taken by another feature: leave these out of TAKEN');
});
test('what people say to an app gets to it, with a sentence for every one of its lines', async () => {
  fill();
  const wrong = [];
  for (const app of listening()) {
    const lines = new Set(hearsOf(app).map((l) => l.say));
    await each(sentences(app.id), async (text) => {
      const key = `${app.id}: ${text}`, fits = await whatFits(text, app);
      let { who, apps } = await goes(text);
      if (!who || (who === 'hears' && !apps.length)) ({ who, apps } = await goes(text));      // a busy computer can be too slow for an app once
      if (who && who === TAKEN[key]?.[0]) { /* it keeps it */ } else if (who === 'hears' && apps.includes(YIELDS[key])) { /* meant so */ } else if (who !== 'hears' || !apps.includes(app.id)) wrong.push(`${app.id}: "${text}" goes to ${who || 'the model'}${apps.length ? ` (${apps})` : ''}`);
      lines.delete(fits?.found.say);
      if (/\p{Script=Han}/u.test(text) && (await whatFits(convert(text), app))?.found.say !== fits?.found.say) wrong.push(`${app.id}: "${convert(text)}" does not fit "${fits?.found.say}"`);
    });
    for (const l of lines) wrong.push(`${app.id}: no sentence in SAID fits "${l}"`);
  }
  assert.deepEqual(wrong, []);
});
test('with everything written in traditional characters it is the same', async () => {
  for (const [id, data] of Object.entries(KEPT)) store.keep(id, JSON.parse(convert(JSON.stringify(data()))));
  for (const { id } of listening()) {
    const plain = sentences(id).find((t) => /\p{Script=Han}/u.test(t)), text = convert(plain ?? '');
    if (!plain || TAKEN[`${id}: ${plain}`]) continue;
    let { apps } = await goes(text, inScript(text, plain));
    if (!apps.includes(id)) ({ apps } = await goes(text, inScript(text, plain)));       // a busy computer can be too slow for an app once
    assert.ok(apps.includes(id), `${id}: ${text}`);
  }
});

// ---- what stays a question -------------------------------------------------------------------------------------------
const MISSES = `how many push-ups should I do
I just moved to Berlin
I saw a film
I took the wrong train, what now
I took the wrong train
I took the wrong train what should I do
I gave up smoking, any tips
I gave up smoking any tips
I gave up
I met the love of my life
I met someone new and I am nervous
I called it a day
I called in sick
I called the bank and they were closed
I saw that coming
I saw a snake what kind is it
I saw a red bird in the garden
I saw Anna Karenina
I promised
I promised myself
start working on a plan for my trip
start working out
switch to working from home
I finished the book what should I read next
I finished my homework can you check it
I finished school in 2010
I did it
I did not sleep well
I did my best
I did well in the exam
I just ate and feel sick
I just took a pill and feel dizzy
I took two pills by mistake
I took too many pills
I took a photo of a mushroom, can I eat it
I took a wrong turn
I washed my phone, help
I washed a wool sweater too hot
I fed the dog chocolate is that dangerous
I fed the dog chocolate by accident
I gave my boss notice what happens next
I gave the dog a grape, is that bad
I walked into a door and my head hurts
I walked ten kilometers how many calories is that
I cleaned the oven but it still smells
I changed the tire but the light is still on
I changed jobs, how do I tell my family
I changed trains in Hamburg where do I go now
I watered the plants too much
I watered the plants and the leaves are yellow why
I watered the plants?
should I water the plants
why did I water the plants
how often should I water the plants
how do I promise someone something
what is a good point for the discussion
what is the boiling point for water
point for discussion
I told Anna a joke tell me another one
I just want to talk
I just realized something
I just turned forty
I have a headache
I have to call Anna
I have called three doctors and nobody answers
we met at a party
Tom called me an idiot
who took the plants
the cat fed itself
working on a report is boring
took the wrong train
我刚搬到柏林
我吃了很多怎么办
我吃了太多
我吃了药还是不舒服
我吃了药头还是很疼
我吃了过期的牛奶会不会有事
我吃了亏
我吃了一惊
我见了鬼了
我见了一个奇怪的人
我刚刚看了一部电影
我刚失业了
我刚起床
我换了工作怎么跟家人说
我换了个新手机怎么传照片
我换了灯泡但是还不亮
我洗了毛衣缩水了怎么办
我浇了花叶子还是黄
我该不该浇花
我多久浇一次花
什么时候浇花最好
我们什么时候换工作
什么时候换的工作
什么时候吃饭
你吃了吗
饭吃了吗
作业做了吗
汇率换了吗
我完成了学业以后做什么好
我做完了作业你能帮我检查吗
我答应了
我答应了他但是我后悔了
我给妈妈打电话她不接怎么办
我给银行打了电话他们关门了
开始做饭要准备什么
开始做生意需要多少钱
怎么得一分
足球赢一场得几分
这道题得一分还是两分
喂狗吃巧克力危险吗
我刚喂了狗巧克力有没有危险
我坐错了车
我上次说的是什么
我上次去巴黎是什么时候的事
I had a terrible day
I had a dream about Anna
I had lunch with my boss and he was angry
I made a mistake
I made a cake and it is burnt
I used to live in Paris
I put on weight
I turned thirty
I checked the weather
I did nothing
I called Anna a liar
I called my boss an idiot
I called the doctor what do I ask
Anna called me a liar
we won
we lost
who is winning the election
what is the score of the game last night
whose turn is it to vote
did I miss anything today
did I miss anything
did I read that right
have I read this before
did I say that
did I go too far
did I walk into a trap
did I do the right thing
have I done enough
did we win the war
have we found life on Mars
when was the last time we landed on the moon
when did we last go to the moon
when did we land on the moon
when did I start school
when did I ask you that
when did we win the world cup
when did I get so old
when was the last time the euro fell
when did I last have a day off
start working on my abs
stop working
stop working so hard
I finished working on myself
how long did I work for that company
what am I doing wrong
I read a book about whales
I read that coffee is bad
I went to Paris last year
I went for a run and my knee hurts
I walked out
I ran out of milk
I ran into a problem
I ate something bad
I ate the sandwich
I threw a party
I finished the report
my patience is gone
the battery is empty
the light is on
the heating is on now
the party is on
the results are in
the key is in
the meeting is finished
all my money is gone
I took the splinter out of my finger
I played guitar in school
I worked in a bank
I promised you nothing
I promised Anna but I forgot
I promised Anna something and now I regret it
我们上次登月是什么时候
多久没下雨了
我打了人怎么办
我打了疫苗胳膊疼
我关了灯睡不着
我看了一部电影
我听了一首歌叫什么
我做了一个噩梦
我学了一年钢琴
我跑了
我跟小明吵架了
我给小明打了电话他没接
换成人民币
开始做作业
我先不做作业了
做完了手术要注意什么
停止工作后多久发工资
我赢了
我输了
我丢了钱包
衣服放进去了
手机没了
时间没了
电用完了
作业写完了
我把工作扔了
给我一分钟
我换了发型
我把手机关了还能响吗
我说错了吗
我听懂了吗
我看错了吗
我胖了吗
我答应了一个陌生人
我答应过自己`.split('\n');
/** What an app is asked, and only one that has something to say about it: without that it is a question like any other. */
const ASKED = ['What did I promise?', 'Which habits are still open', 'What am I working on', 'Who is winning', "What's the score", 'When did I last see Anna', '我有什么承诺', '现在几比几', '我多久没见小明了', 'I just called Anna', 'I did my workout', 'start working on the report', 'point for me', '我得一分', '我完成了锻炼', '开始做方案'];
for (const full of [false, true]) test(`what a person says to get an answer stays a question, with the apps ${full ? 'full' : 'empty'}`, async () => {
  if (full) fill(); else empty();
  const wrong = [];
  await each([...MISSES, ...ASKED], async (said) => {
    const text = full && !/\?$/.test(said) ? `${said}.` : said, want = full && ASKED.includes(said) ? 'hears' : '';
    let got = await goes(text);
    if (want && !got.who) got = await goes(text);
    if (got.who !== want) wrong.push(`"${said}" goes to ${got.who || 'the model'}${got.apps.length ? ` (${got.apps})` : ''}`);
  });
  assert.ok(MISSES.length >= 60);
  assert.deepEqual(wrong, []);
});
test('no app is run for a sentence that fits none of its lines', async () => {
  fill();
  for (const said of ['What is the best way to cook rice for ten people?', '怎么给十个人做米饭最好', 'I just moved to Berlin', 'I took the wrong train, what now', 'I was wondering '.repeat(12)]) { const n = boxes; await goes(said); assert.equal(boxes, n, said); }
});

// Ordinary questions as people really said them. They come with another piece of work: without the file this part is
// left out. Of a line with "held" only the number is told: no line of an app and nothing in hears.mjs is made after it.
const TALK = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'talk.jsonl');
test('none of the ordinary questions of fixtures/talk.jsonl gets to an app', { skip: !fs.existsSync(TALK) && 'not here' }, async () => {
  const questions = fs.readFileSync(TALK, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)).filter((r) => r.s === 'question'), apps = listening();
  assert.ok(questions.length);
  const wrong = [], fits = [];
  let held = 0;
  // a box is opened only for a sentence that fits a line
  for (const q of questions) for (const app of apps) if (await whatFits(q.say, app)) { fits.push(q); break; }
  for (const full of [false, true]) {
    if (full) fill(); else empty();
    for (const q of fits) { const { who, apps: by } = await goes(q.say); if (who !== 'hears') continue; if (q.held) held += 1; else wrong.push(`"${q.say}" goes to ${by}, with the apps ${full ? 'full' : 'empty'}`); }
  }
  assert.deepEqual({ wrong, held }, { wrong: [], held: 0 });
});

test('a sentence that takes something away: the largest words on the card are a question until the tap, and after "undo" nothing on it says that it is done', async () => {
  const ORDERS = [['door-run', 'Stop door run', /stopped/], ['door-run', '停止出门赛跑', /停下/], ['focus-tree', 'Stop the focus tree', /all right|Seed kept/], ['focus-tree', '停止专注树', /没关系|收好/],
    ['big-climb', 'New climb 40 essays', /\b40\b/], ['big-climb', 'I have to grade 30 essays by Friday', /\b30\b/], ['paper-kites', 'Anna sent me the slides', /Arrived/], ['fridge-shelf', 'I ate the yogurt from the fridge', /TAKEN OUT/], ['coffee-round', '小明爱喝绿茶', /绿茶/], ['two-hour-plan', 'Skip email', /is off/], ['two-hour-plan', '跳过邮件', /去掉了/]];
  fill();
  try {
    for (const [id, said, done] of ORDERS) for (const traditional of /\p{Script=Han}/u.test(said) ? [false, true] : [false]) {
      store.keep(id, traditional ? JSON.parse(await convert(JSON.stringify(KEPT[id]()))) : KEPT[id]());
      const ctx = ctxFor(said, traditional ? { lang: 'zh-Hant', script: async (t) => convert(t) } : {}), fits = await whatFits(said, store.get(id), ctx), it = await runner.say(id, fits.words, fits.found, { lang: ctx.lang, ctx, sentence: said }), kept = JSON.stringify(store.kept(id));
      assert.equal(it?.less, true, `${said}: ${ctx.lang}`);
      const texts = it.view.picture.shapes.filter((x) => x.text), most = Math.max(...texts.map((x) => x.size)), large = texts.filter((x) => x.size === most);
      assert.deepEqual(large.map((x) => x.text), [ctx.zh ? (traditional ? '要這樣做嗎？' : '要这样做吗？') : 'Do this?'], said);
      const body = texts.filter((x) => x.size < most).map((x) => x.text).join(ctx.zh ? '' : ' '), before = body.split(ctx.zh ? /轻点之后|輕點之後/ : 'After a tap')[0];
      assert.ok(body.length > before.length && before.includes(traditional ? await convert(said) : said), `the sentence itself, and what a tap does: ${body}`);
      assert.ok(texts.every((x) => pixelsOf(x.text) * x.size / 17.4 <= L.wide && x.at[1] <= L.last), said);
      assert.ok(it.view.lines.length <= LINES && it.view.lines.every((l) => widthOf(l) <= LINE_WIDTH + 1), it.view.lines.join('\n')); assert.match(it.view.lines[2], /^(?:Do this\?|要[这這][样樣]做[吗嗎]？)$/);
      const after = await it.commit(); assert.equal(after.ok, true); assert.doesNotMatch(after.view.picture.words, /Do this|要[这這][样樣]做/);
      if (!traditional) assert.match(after.view.picture.words, done, said);
      const back = await it.undo(); assert.equal(back.ok, true); assert.equal(JSON.stringify(store.kept(id)), kept); if (!traditional) assert.doesNotMatch(back.view.picture.words, done, `undone: ${said}`);
    }
  } finally { empty(); }
});
test('a sentence that two apps know is asked about, never guessed', async () => {
  fill();
  store.keep('last-time', { things: [{ name: 'Put milk in the fridge', times: [Date.now() - DAY] }] });
  store.keep('habits', { habits: [{ n: 'Grade essays', i: 'book', d: [today - 1] }], away: [] });
  for (const [said, two] of [['I put milk in the fridge', ['fridge-shelf', 'last-time']]]) {
    const { who, apps } = await goes(said);
    assert.equal(who, 'hears', said); for (const id of two) assert.ok(apps.includes(id), `${said}: ${apps}`);
  }
  for (const said of ['I spent $12.50 on lunch', '我花了12块钱午饭']) assert.deepEqual((await goes(said)).apps, ['money-tank'], `${said}: one's own money is not shared`);
});
