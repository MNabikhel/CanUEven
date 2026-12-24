// Everyday sentences by family: the rule that was missing, said with other verbs and other things than the ones that showed
// it, in English and Chinese. In each family about half must change nothing. Said to the real server, with the real timer,
// list and reminders of the glasses and a stand-in model.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default, (await import('../glasses/reminders.js')).default, (await import('../glasses/desk.js')).default];
const APPS = [['a1a1a1a1a1a1', 'Water Counter'], ['b2b2b2b2b2b2', 'Dice Roller'], ['c3c3c3c3c3c3', 'Push Up Tally'], ['d4d4d4d4d4d4', '读书记录']];
// a zone in which it is now about ten in the morning, so that "at 5pm" is later today
let hours = new Date().getUTCHours() - 10; if (hours > 12) hours -= 24;
const ZONE = hours === 0 ? 'UTC' : `Etc/GMT${hours > 0 ? '+' : ''}${hours}`;
let w;
const ends = [];
before(async () => {
  w = await watched({ after: (fn) => ends.push(fn) }, {
    answer: 'MODEL', env: { TZ: ZONE },
    before: (dir) => {
      fs.mkdirSync(path.join(dir, 'kept'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: [] }));
      for (const [id, name] of APPS) {
        fs.mkdirSync(path.join(dir, 'apps', id), { recursive: true });
        fs.copyFileSync(new URL('../glassapps/included/score/app.js', import.meta.url), path.join(dir, 'apps', id, 'app.js'));
        fs.writeFileSync(path.join(dir, 'apps', id, 'about.json'), JSON.stringify({ kind: 'glasses', name, about: 'A small app', uses: [] }));
      }
    },
  });
});
after(async () => { for (const end of ends) await end(); });

const saved = () => { try { return JSON.parse(fs.readFileSync(path.join(w.dir, 'kept', 'reminders.json'), 'utf8')).items.map((i) => i.label); } catch { return []; } };
const hhmm = (clock) => `${String(Math.floor(clock / 60)).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`;
/** A page of its own. say(text) sends one sentence as the phone does; press and twice tap the glasses. */
async function page() {
  let time = Date.now();
  const posts = [];                                                       // what the page has sent the computer and not yet heard back about
  const send = async (name, body) => (await w.post(`do/${name}`, body ?? {}, { headers: { 'Content-Type': 'application/json' } })).json;
  const tools = makeTools({ draw() {}, kinds, now: () => time, get: async () => ({}), post: (name, body) => { const sent = send(name, body); posts.push(sent.catch(() => {})); return sent; } });
  await w.post('reset', {});
  fs.rmSync(path.join(w.dir, 'kept', 'reminders.json'), { force: true });
  // until every post is answered, and whatever the page sends because of an answer: not a fixed time, which a slow computer outlasts
  const settle = async () => { do { await Promise.all(posts.splice(0)); await new Promise((r) => setImmediate(r)); } while (posts.length); };
  return {
    tools,
    async press() { time += 1000; tools.tap(); await settle(); },
    async twice() { time += 1000; tools.close(); await settle(); },
    now: () => ({ timers: tools.timers.map((t) => `${t.label || '-'} ${t.at ? `at ${hhmm(t.clock)}` : t.seconds}`), lines: (tools.list?.items ?? []).map((i) => `${i.text}${i.done ? ' *' : ''}`), saved: saved() }),
    async say(text) {
      time += 1000;
      tools.away();
      const got = await w.ask(text, { query: `zone=${encodeURIComponent(ZONE)}`, headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      for (const a of got.also ?? []) tools.behind(structuredClone(a.tool));
      if (got.tool) tools.take(structuredClone(got.tool));
      await settle();
      return got;
    },
  };
}
/** Says one after the other; "Set this reminder?" of all but the last is tapped (the last too with tap). */
async function session(said, { tap = false } = {}) {
  const p = await page();
  let got, was;
  for (const [n, text] of said.entries()) {
    was = p.now();
    got = await p.say(text);
    if ((n < said.length - 1 || tap) && got.tool?.kind === 'reminders') await p.press();
  }
  const opened = got.tool?.kind === 'app' && ['run', 'visit'].includes(got.tool.do) ? got.tool.app?.name ?? '?' : '';
  return { page: p, reply: got.reply, tool: got.tool, was, is: p.now(), opened };
}
const changed = (got) => JSON.stringify(got.was) !== JSON.stringify(got.is) || Boolean(got.opened) || got.tool?.kind === 'reminders' || (got.tool?.kind === 'app' && got.tool.do === 'delete');
async function nothing(setup, sentences) {
  for (const text of sentences) {
    const got = await session([...setup, text]);
    assert.ok(!changed(got), `"${text}" must change nothing: ${got.reply} ${JSON.stringify([got.was, got.is, got.tool])}`);
  }
}

const EN = ['set a timer for 10 minutes', 'add milk to my shopping list'], ZH = ['定一个10分钟的计时器', '把牛奶加到购物清单'];

// ---- what is told, or turned down, does nothing -------------------------------------------------
test('what was done earlier, or is a habit, is only told', async () => {
  await nothing(EN, [
    'last night I set a timer for an hour and fell asleep', 'this morning I set a ten minute timer', 'I always set a timer for ten minutes when I cook', 'sometimes I set a timer for 5 minutes and forget it',
    'she set another timer for eight minutes', 'she started a countdown for twenty minutes', 'my brother usually cancels the timer', 'yesterday we stopped the timer too early',
    'last week my dad deleted the dice roller app', 'we never set an alarm for 6',
  ]);
  await nothing(ZH, ['从前我总是忘记停计时器', '他经常忘记关计时器', '平时我会把计时器关掉', '昨天我定了二十分钟计时器，结果睡着了', '上次他把计时器关了', '我每天早上都定一个闹钟', '刚才妈妈开了一个五分钟的计时器', '昨天我们把牛奶删了']);
});

test('what somebody else or a packet says is no order', async () => {
  await nothing(EN, [
    'the recipe says set a timer for 55 minutes', 'the instructions say to start a timer for 3 minutes', 'the box says to add milk to the list', 'she wants me to set a timer for 10 minutes',
    'according to the packet, it says set a timer for 12 minutes', 'Tom said to set a timer for four minutes', 'the video says, start a 7 minute timer', 'my coach told me to set a 30 second timer',
    'dad asked me to stop the timer',
  ]);
  await nothing(ZH, ['菜谱上写着定时40分钟', '包装上说要定时三分钟', '妈妈让我把鸡蛋加到清单里', '老师说把计时器关掉', '说明书上写着定时一小时', '他说定一个五分钟的计时器', '视频里让定八分钟的计时器']);
});

test('"no need to" turns it down', async () => {
  await nothing(EN, [
    'no need to open the dice roller just yet', 'no need to launch the water counter', "you don't have to set a timer", "there's no point opening the dice roller", 'no need for a timer today',
    "don't bother setting a timer for that", "i'd rather you didn't stop the timer", "it's not necessary to clear the list", "no thanks, you needn't start a five minute timer",
  ]);
  await nothing(ZH, ['不用打开读书记录了', '没必要定计时器', '现在不用清空清单', '不必把计时器关掉', '用不着定一个五分钟的计时器']);
});

test('and the same words asked for are done', async () => {
  for (const [setup, text, key, want] of [
    [[], 'I need a 25 minute timer', 'timers', ['- 1500']],
    [[], 'the oven is hot, set a timer for 12 minutes', 'timers', ['- 720']],
    [[], 'my mum says dinner is nearly ready, set a timer for 5 minutes', 'timers', ['- 300']],
    [[], 'no need to hurry, set a timer for 20 minutes', 'timers', ['- 1200']],
    [['set a timer for 10 minutes'], 'set another timer for five minutes', 'timers', ['- 300', '- 600']],
    [[], 'I always burn rice, set a timer for 11 minutes', 'timers', ['- 660']],
    [[], '妈妈说饭快好了，定一个五分钟的计时器', 'timers', ['- 300']],
    [[], '我经常忘记时间，定一个十分钟的计时器', 'timers', ['- 600']],
    [['定一个10分钟的计时器'], '昨天我定的那个计时器取消掉', 'timers', []],
    [['add milk to my shopping list'], 'we no longer need milk', 'lines', []],
  ]) {
    const got = await session([...setup, text]);
    assert.deepEqual(got.is[key], want, `${text}: ${got.reply}`);
  }
  const got = await session(['open the dice roller']);
  assert.equal(got.opened, 'Dice Roller', got.reply);
});

// ---- the thing first, then the list: nothing said about the list is a line on it --------------------
const lines = async (said) => (await session(said)).is.lines;

test('"X, put it on the list" adds X and nothing said about the list', async () => {
  for (const [said, want] of [
    ['I need to get light bulbs, jot that down on the shopping list', ['light bulbs']], ['we want ham and cheese, stick them on the list', ['ham', 'cheese']],
    ['get olive oil, put it on my list', ['olive oil']], ['I want to buy candles so put that on the shopping list', ['candles']], ['I should call the bank, add that to my to-do list', ['call the bank']],
    ['I have to renew the car insurance, put that on my to-do list', ['renew the car insurance']], ['we have run out of sugar, chuck it on the shopping list', ['sugar']],
    ['shopping list: add soap and sponges', ['soap', 'sponges']], ['to do list add call the vet', ['call the vet']], ['grocery list, throw in bananas', ['bananas']],
    ['我要买牙膏，帮我写到清单上', ['牙膏']], ['得交水费，帮我记到待办里', ['交水费']], ['家里没有酱油了，记到购物清单上', ['酱油']], ['我想买点葱，记到购物清单里', ['葱']],
    ['买菜清单，加鸡蛋', ['鸡蛋']], ['购物清单，添加黄油和面包', ['黄油', '面包']], ['待办清单：加上交电费', ['交电费']],
  ]) assert.deepEqual(await lines([said]), want, said);
  assert.deepEqual(await lines(['add milk to my shopping list', 'we are out of flour as well, add it']), ['milk', 'flour']);
});

test('what only points, asks, tells or wants to see the list makes no line', async () => {
  await nothing([], [
    '把这条记到待办里', '把这件事加到待办清单', '把那句话记到清单里', 'add this note to my to-do list', '待办清单给我看看', '购物清单让我看一下', '清单给我瞧瞧', '待办清单念给我听', '行李清单给我读一下',
    'the meeting was long, write that down on my list', 'did you write that down on the shopping list', "I don't want candles, do not put them on the list", 'should I put that on my list?',
    'she said we need ham, did you put it on the list', '会议很长，记到清单上', '要不要买葱，记到清单上吗', '不想买牙膏了，别记到清单上',
  ]);
});

test('"then" goes on with the tasks, and a line said to be done is ticked', async () => {
  for (const [setup, said, want] of [
    ['把发邮件加到待办清单', '还有催发票，然后报税', ['发邮件', '催发票', '报税']],
    ['把发邮件加到待办清单', '再加洗车，然后打电话给房东', ['发邮件', '洗车', '打电话给房东']],
    ['add send the report to my to-do list', 'also chase the invoice, then file taxes', ['send the report', 'chase the invoice', 'file taxes']],
    ['add water the plants to my to-do list', "I've watered the plants, tick it off", ['water the plants *']],
    ['add feed the cat to my to-do list', 'I fed the cat, cross that off', ['feed the cat *']],
    ['把交水费加到待办清单', '水费交完了，打个勾', ['交水费 *']],
    ['把洗车加到待办清单', '车洗好了，勾掉', ['洗车 *']],
    ['把牛奶加到购物清单', '不对，我说的是豆浆', ['豆浆']],
    ['把苹果加到购物清单', '错了，我要的是香蕉', ['香蕉']],
  ]) assert.deepEqual(await lines([setup, said]), want, `${setup} / ${said}`);
});

test('and what does not say so ticks and swaps nothing', async () => {
  for (const [setup, said] of [
    ['add water the plants to my to-do list', "I haven't watered the plants, tick it off"], ['add feed the cat to my to-do list', 'did I feed the cat, tick it off?'],
    ['add water the plants to my to-do list', 'I fed the cat, cross that off'], ['add feed the cat to my to-do list', 'he said he fed the cat, tick it off the list?'],
    ['把交水费加到待办清单', '水费没交完，打个勾'], ['把洗车加到待办清单', '车还没洗好，勾掉'], ['把交水费加到待办清单', '作业写完了，打个勾'],
    ['把牛奶加到购物清单', '不对，我说的是真的吗'], ['把牛奶加到购物清单', '他说的是豆浆'],
  ]) {
    const got = await session([setup, said]);
    assert.ok(!changed(got), `${setup} / ${said}: ${got.reply} ${JSON.stringify(got.is)}`);
  }
});

// ---- "all reminders" are today's too, and no plain timer -------------------------------------------
const MINE = ['set a timer for 10 minutes', 'remind me to call mom at 5pm', 'remind me to water the roses in two hours'];
const TOMORROW = 'remind me to book the dentist tomorrow at 9am';

test('"remove all reminders" takes today\'s and the saved ones on one tap', async () => {
  for (const said of ['delete all of the reminders', 'remove all reminders', 'clear all of my reminders', 'get rid of all my reminders', 'cancel every reminder', 'wipe my reminders', '把提醒全部取消', '删除所有提醒']) {
    const got = await session([...MINE, TOMORROW, said]);
    assert.deepEqual([got.is.saved.length, got.is.timers.length, got.tool?.kind, got.tool?.count], [1, 3, 'reminders', 3], `${said}: ${got.reply} ${JSON.stringify(got.is)}`);
    await got.page.press();
    assert.deepEqual([got.page.now().saved, got.page.now().timers], [[], ['- 600']], said);
    await got.page.say('undo that');
  }
});

test('with none saved, only today\'s reminders stop and the plain timer runs on', async () => {
  for (const said of ['delete all of the reminders', 'clear my reminders', 'get rid of every reminder', 'scrap all the reminders', 'cancel all reminders', '删除所有提醒', '把提醒都删掉', '取消全部提醒']) {
    const got = await session([...MINE, said]);
    assert.deepEqual(got.is.timers, ['- 600'], `${said}: ${got.reply}`);
    const back = await got.page.say(/[a-z]/.test(said) ? 'undo' : '撤销');
    assert.equal(got.page.now().timers.length, 3, `${said} / undo: ${back.reply}`);
  }
  for (const said of ['delete all of the reminders', 'clear my reminders', '删除所有提醒']) assert.deepEqual((await session(['set a timer for 10 minutes', said])).is.timers, ['- 600'], said);
});

test('nothing is removed by a question, a refusal or a remark about reminders, or before the tap', async () => {
  await nothing([...MINE, TOMORROW], [
    "don't delete all of the reminders", 'did you delete all of the reminders?', 'how do I clear my reminders', 'no need to remove all reminders', 'he deleted all my reminders', 'I never clear my reminders',
    'the app says remove all reminders', 'what are all my reminders', '不要删除所有提醒', '怎么删除所有提醒', '他把提醒全部取消了', '以前我总是删掉所有提醒', '没必要删除所有提醒',
  ]);
  const got = await session([...MINE, TOMORROW, 'delete all of the reminders']);
  await got.page.twice();
  assert.deepEqual([got.page.now().saved.length, got.page.now().timers.length], [1, 3]);
});

// ---- 提前 moves what is named, "can I" only asks, and a touch can be undone by voice ----------------
test('提前 about something else takes no time off a timer', async () => {
  for (const setup of ['定一个20分钟的计时器', '下午三点提醒我开会']) {
    await nothing([setup], ['会议提前十分钟吧', '火车提前半小时到了', '把考试提前十分钟', '约会提前一点吧', '晚饭提前二十分钟吃']);
  }
  await nothing(['定一个20分钟的计时器'], ['把开会提醒提前半小时', '把吃药提醒提前五分钟']);
  for (const [setup, said, by] of [['定一个20分钟的计时器', '计时器提前五分钟', 300], ['定一个20分钟的计时器', '提前五分钟', 300], ['两个小时后提醒我开会', '把开会提醒提前半小时', 1800]]) {
    const got = await session([setup, said]);
    assert.equal(got.tool?.seconds, -by, `${said}: ${got.reply}`);
  }
});

test('a "can I" question is answered, a "can you" is an order', async () => {
  await nothing(['set a tea timer for 4 minutes', 'add milk to my shopping list'], [
    'can I cancel the tea timer?', 'could I stop the timer', 'may I delete the dice roller app?', 'can we clear the list', 'is it possible to cancel the timer', 'can I add eggs to the list?', 'how do I remove milk from my list',
  ]);
  await nothing(['定一个10分钟的计时器'], ['我可以取消计时器吗', '我能不能停掉计时器？', '请问我可以删掉读书记录吗']);
  for (const [said, want] of [['can you cancel the tea timer?', []], ['could you stop the timer', []], ['can I get a 5 minute timer', ['tea 240', '- 300']], ['can you stop it please', []]]) {
    const got = await session(['set a tea timer for 4 minutes', said]);
    assert.deepEqual(got.is.timers, want, `${said}: ${got.reply}`);
  }
});

test('a paused timer taken off with a double tap comes back by "undo"', async () => {
  for (const [start, pause, undo] of [['set a timer for 10 minutes', 'pause the timer', 'undo'], ['定一个10分钟的计时器', '暂停计时器', '撤销'], ['set a tea timer for 4 minutes', 'pause the tea timer', 'undo that']]) {
    const got = await session([start, pause]);
    got.page.tools.take({ kind: 'timer', do: 'show' });
    got.page.tools.close();
    assert.equal(got.page.now().timers.length, 0, `${start}: not removed`);
    const back = await got.page.say(undo);
    assert.equal(got.page.now().timers.length, 1, `${undo}: ${back.reply}`);
  }
  for (const said of ["don't undo", 'how do I undo', '怎么撤销']) {
    const got = await session(['set a timer for 10 minutes', 'pause the timer']);
    got.page.tools.take({ kind: 'timer', do: 'show' });
    got.page.tools.close();
    await got.page.say(said);
    assert.equal(got.page.now().timers.length, 0, said);
  }
});

test('asked which is meant, a reminder is called a reminder and never a timer', async () => {
  for (const [start, other, said, answer, want] of [
    ['两个小时后提醒我开会', '记一下钥匙在门口', '关掉', '提醒', 0], ['两个小时后提醒我开会', '记一下钥匙在门口', '停掉', '开会提醒', 0],
    ['两个小时后提醒我交电费', '把牛奶加到清单里', '暂停', '交电费', 1], ['remind me in two hours to call mom', 'take a note: the keys are by the door', 'stop it', 'the reminder', 0],
  ]) {
    const p = await page();
    await p.say(start); await p.say(other);
    const got = await p.say(said);
    assert.doesNotMatch(got.reply, /计时器|\btimer\b/i, got.reply);
    assert.match(got.reply, /提醒|reminder/i, got.reply);
    assert.equal(p.now().timers.length, 1, `${said}: asking changes nothing`);
    await p.say(answer);
    assert.equal(p.now().timers.length, want, answer);
  }
});

// ---- other words for a reminder --------------------------------------------------------------------
/** What is set, or waits for its tap. */
const set = (got) => JSON.stringify([got.is.timers, got.tool?.kind === 'reminders' ? got.tool : null]);

test('other words for "remind me" set the reminder', async () => {
  for (const [said, word] of [
    ["don't let me forget to feed the fish at 6pm", 'feed the fish'], ['do not let me forget to lock the shed in two hours', 'lock the shed'], ['send me a buzz at 5pm to stretch', 'stretch'],
    ['give me a shout at noon to take the bins out', 'take the bins out'], ['poke me in 20 minutes to check the washing', 'check the washing'], ['reminder: pay the gardener, 3pm', 'pay the gardener'],
    ['at 4:15 this afternoon remind me about the parents evening', 'parents evening'], ['twenty minutes, and then remind me to flip the mattress', 'flip the mattress'],
    ['remind me on the dot... actually at 1:40 pm to dial in', 'dial in'], ['别让我忘了下午四点收衣服', '收衣服'], ['别忘了晚上八点喂猫', '喂猫'],
  ]) {
    const got = await session([said]);
    assert.ok(set(got).includes(word), `${said}: ${got.reply}`);
  }
});

test('and without a time, or as a question or a refusal, sets nothing', async () => {
  await nothing([], [
    "don't let me forget to be kind", 'did you give me a nudge at noon to eat?', "don't give me a buzz at 5pm to stretch", 'he never lets me forget to lock the shed at night', 'she sent me a nudge at noon to eat',
    'reminder: be yourself', 'at 4 this afternoon did you remind me about the parents evening', 'ten minutes then the bus comes', 'no need to poke me at 3 to leave',
    '你有没有让我忘了晚上七点浇花', '别让我忘了浇花的重要性吗', '昨天别人没让我忘了晚上八点喂猫',
  ]);
});

// ---- taking a reminder or a timer off in other words ------------------------------------------------
test('a reminder is dropped or forgotten in other words, and asks its tap where it did', async () => {
  const two = ['remind me to book the vet tomorrow at 9am', 'remind me to water the roses in two hours'];
  for (const said of ['forget about the vet one', 'drop the vet one', '把预约兽医那个提醒取消吧']) {
    const start = said[0] > '~' ? ['明天早上九点提醒我预约兽医', two[1]] : two;
    const got = await session([...start, said]);
    assert.deepEqual([got.tool?.kind, got.tool?.do, got.is.saved.length, got.is.timers.length], ['reminders', 'cancel', 1, 1], `${said}: ${got.reply}`);
  }
  for (const said of ['you can drop that reminder, I already watered them', 'scrap that reminder, we have done it']) {
    assert.deepEqual((await session([two[1], said])).is.timers, [], said);
  }
});

test('a timer is stopped in other words', async () => {
  for (const [setup, said, left] of [
    [['set a rice timer for 12 minutes'], 'never mind, shut it off', []], [['set a timer for 5 minutes'], 'oh never mind, switch it off', []], [['set a timer for 5 minutes'], 'forget it, stop it', []],
    [['定一个炖汤的计时器8分钟'], '炖汤那个不要了', []], [['定一个蒸蛋的计时器8分钟'], '蒸蛋这个不用了', []],
    [['set a timer for 5 minutes', 'remind me to water the roses in two hours'], 'cancel my timer and leave the reminder', ['water the roses 7200']],
    [['set a timer for 5 minutes', 'set a timer for 9 minutes', 'remind me to water the roses in two hours'], 'stop the timers and leave the reminders alone', ['water the roses 7200']],
  ]) assert.deepEqual((await session([...setup, said])).is.timers, left, said);
  assert.deepEqual((await session(['set an egg timer for 6 minutes', 'and one for the beans, fifteen minutes'])).is.timers, ['egg 360', 'beans 900']);
});

test('and what is told, asked or refused stops and removes nothing', async () => {
  await nothing(['set a rice timer for 12 minutes', 'remind me to water the roses in two hours'], [
    "never mind, don't turn it off", 'never mind the noise outside', 'did he forget about the vet one', "don't drop that reminder", 'can I scrap that reminder?', 'you can drop that idea', '米饭那个我不要吃了',
    '他说那个不要了', 'should I cancel my timer and leave the reminder?', 'also one for the road', 'he had one for the rice, twenty minutes of it',
  ]);
  await nothing(['set a timer for 5 minutes', 'set a timer for 9 minutes'], ['cancel my timer and leave the reminder']);
});

// ---- "undo" in other words --------------------------------------------------------------------------
test('other words for "undo" take back the last change', async () => {
  const add = ['add milk to my list', 'add eggs to my list'];
  for (const [said, want] of [
    ['undo the last change', ['milk']], ['revert the last action', ['milk']], ['oh no, not that, undo what I just added', ['milk']], ['that one does not count', null],
    ['reverse the last change', ['milk']], ['刚刚那个不算数', ['牛奶']], ['不对，刚才那次不算数', ['牛奶']],
  ]) {
    if (!want) continue;
    const zh = said[0] > '~';
    assert.deepEqual((await session([...(zh ? ['把牛奶加到购物清单', '把鸡蛋加到购物清单'] : add), said])).is.lines, want, said);
  }
  for (const said of ['sorry, I needed those, undo', 'undo the removal', 'undo the delete']) assert.deepEqual((await session([...add, 'remove milk', said])).is.lines.sort(), ['eggs', 'milk'], said);
  assert.deepEqual((await session([...add, 'clear my list', 'reverse the last action'])).is.lines.length, 2);
});

test('and a question or a remark takes nothing back', async () => {
  await nothing(['add milk to my list'], [
    'did you undo the last change?', "don't take back the last thing", 'he took back the last thing he said', 'can I revert the last action', 'that does not count as exercise', 'the last change of trains was awful',
    "don't remove what you just added", '刚刚那个不算贵', '刚才的比赛不算精彩', '别撤销刚才的', '刚才那个算不算',
  ]);
});

// ---- apps in other words ---------------------------------------------------------------------------
test('an app is asked to be removed in other words, and only a tap removes it', async () => {
  for (const [said, name] of [
    ["get rid of the water counter app, we never use it", 'Water Counter'], ['delete the dice roller app, I never use it', 'Dice Roller'], ['remove water counter from my apps', 'Water Counter'],
    ['take dice roller off my apps', 'Dice Roller'], ['把读书记录删了吧', '读书记录'],
  ]) {
    const got = await session([said]);
    assert.deepEqual([got.tool?.kind, got.tool?.do, got.tool?.name], ['app', 'delete', name], `${said}: ${got.reply}`);
  }
  await nothing([], [
    "don't get rid of the water counter app, we never use it much", 'did you remove water counter from my apps', 'remove milk from my apps folder', 'should I delete the dice roller app?', '把读书记录写完了',
    '别把读书记录删了', '把照片删了吧', 'he said delete the dice roller app',
  ]);
});

test('"the egg one" is the timer called eggs, and no other', async () => {
  const two = ['set a timer for 6 minutes for eggs', 'set a timer for 12 minutes for pasta'];
  for (const said of ['end the egg one', 'cancel my egg one please', 'turn off the egg one']) assert.deepEqual((await session([...two, said])).is.timers, ['pasta 720'], said);
  assert.deepEqual((await session(['给蒸鱼定一个8分钟的计时器', '定一个10分钟的计时器', '蒸鱼那个不要了'])).is.timers, ['- 600']);
  await nothing(two, ['stop the rice one', "don't end the egg one", 'did you end the egg one', 'he should cancel the egg one', '米饭那个不要了', '别把蒸鱼那个停了']);
});

// ---- several things off at once: all that are named, and never one for two -------------------------
const THREE = ['add leeks to my list', 'add butter to my list', 'add pasta to my list'];
test('"lose the X and the Y from the list" takes all that are named', async () => {
  for (const [said, left] of [
    ['lose the leeks and the butter from the list', ['pasta']], ['ditch leeks and pasta off my list', ['butter']], ['bin the butter and the pasta from my list', ['leeks']],
    ['get rid of the leeks and the butter from the list', ['pasta']], ['scratch the leeks, the butter and the pasta from the list', []], ['drop the pasta and the leeks off the list', ['butter']],
  ]) {
    const got = await session([...THREE, said]);
    if (got.tool?.do === 'change' && got.tool.ask) await got.page.press();
    assert.deepEqual(got.page.now().lines, left, `${said}: ${got.reply}`);
  }
  await nothing(THREE, ["don't lose the leeks and the butter from the list", 'did you ditch leeks and pasta off my list', 'can I bin the butter and the pasta from my list',
    'he wants to get rid of the leeks and the butter from the list', 'no need to drop the pasta and the leeks off the list', 'we lost the leeks and the butter on the way home']);
});

// ---- a second to look is no timer ------------------------------------------------------------------
test('"... for a sec" after asking to see something starts no timer', async () => {
  for (const said of ['can I see the dice roller for a sec', 'could I see my list for a second', 'let me see the dice roller for a moment', 'show me my list for a sec', 'can I look at the push up tally for a minute', 'may I check my list for a sec?']) {
    const got = await session(['add milk to my list', said]);
    assert.deepEqual(got.is.timers, [], `${said}: ${got.reply}`);
    assert.deepEqual(got.is.lines, ['milk'], said);
  }
  for (const [said, want] of [['set a timer for a minute', ['- 60']], ['can I get a timer for a second', ['- 1']], ['show me a timer for one minute', ['- 60']]]) {
    const got = await session([said]);
    assert.deepEqual(got.is.timers, want, `${said}: ${got.reply}`);
  }
});

// ---- 到 sets, without it the length is taken off or added --------------------------------------------
test('缩短到 and 加到 set the timer to that length', async () => {
  for (const [said, seconds] of [['时间缩短到八分钟', 480], ['计时器减到两分钟', 120], ['时间调短到十分钟', 600], ['时间延长到四十分钟', 2400], ['计时器加到半小时', 1800], ['缩短成六分钟', 360]]) {
    const got = await session(['定一个20分钟的计时器', said]);
    assert.deepEqual([got.tool?.do, got.tool?.seconds], ['set', seconds], `${said}: ${got.reply}`);
  }
  for (const [said, by] of [['时间缩短八分钟', -480], ['计时器加两分钟', 120]]) assert.equal((await session(['定一个20分钟的计时器', said])).tool?.seconds, by, said);
  await nothing(['定一个20分钟的计时器'], ['不要把时间缩短到八分钟', '时间缩短到八分钟了吗', '会议时间缩短到八分钟', '他把时间缩短到八分钟了', '我可以把时间缩短到八分钟吗', '工作时间缩短到六小时挺好的']);
});

// ---- the shopping list by another name ---------------------------------------------------------------
test('买东西的清单 is the shopping list, and clearing it writes no line', async () => {
  const two = ['把面包加到购物清单', '把黄油加到购物清单'];
  for (const said of ['把买东西的单子清掉', '把买菜的清单全部删掉', '买东西的清单清空', '把要买的清单清掉', '清掉买菜的单子']) {
    const got = await session([...two, said]);
    assert.ok(got.is.lines.every((l) => ['面包', '黄油'].includes(l)), `${said}: ${got.is.lines}`);
    assert.ok(got.tool?.ask, `${said}: ${got.reply}`);
    await got.page.press();
    assert.deepEqual(got.page.now().lines, [], said);
  }
  await nothing(two, ['别把买东西的清单清掉', '买菜的清单清掉了吗', '他把买东西的清单清掉了', '怎么把买菜的清单清空', '买东西的清单不用清掉', '买东西的钱全部花掉了']);
});

// ---- "make that coffee beans" after coffee -----------------------------------------------------------
test('"make that X Y" after X puts the whole name in its place', async () => {
  for (const [first, said, want] of [['coffee', 'make that coffee filters', 'coffee filters'], ['olive', 'make that olive oil', 'olive oil'], ['rice', 'make it rice noodles', 'rice noodles'], ['tomato', 'make that tomato paste', 'tomato paste'], ['coffee', 'make that coffee beans', 'coffee beans'], ['milk', 'make that oat milk', 'oat milk']]) {
    assert.deepEqual((await session([`add ${first} to my list`, said])).is.lines, [want], said);
  }
  await nothing(['add coffee to my list'], ["don't make that coffee beans", 'did you make that coffee yourself', 'I make that coffee every morning', 'he can make that coffee later', 'no need to make that coffee beans', 'can I make that coffee beans?']);
});

// ---- what has run out goes on the list ---------------------------------------------------------------
test('"X快用完了，写进购物清单" adds X', async () => {
  for (const [said, want] of [['嗯，牙膏快用完了，帮我写进购物清单', '牙膏'], ['啊，酱油用光了，记到购物清单上', '酱油'], ['猫粮快吃完了，加到购物清单里', '猫粮'], ['那个，牛奶喝完了，帮我记到清单上', '牛奶'], ['垃圾袋快没了，写到购物清单上', '垃圾袋']]) {
    assert.deepEqual((await session([said])).is.lines, [want], said);
  }
  await nothing([], ['嗯，牙膏还没用完，先别写进购物清单', '牙膏快用完了吗，要不要写进购物清单', '电快用完了，记到清单上吗', '他说酱油用光了', '时间快用完了，加到购物清单里吧吗']);
});

// ---- "give me a sec" asks somebody to wait -----------------------------------------------------------
test('"give me a sec" starts no timer, a timer asked for by "give me" starts', async () => {
  await nothing([], ['give me a sec', 'gimme a moment', 'hang on, give me one sec', 'oh give me one minute', 'wait, give me a second please', 'just give me a min', 'give me a sec, I am thinking', 'give me one moment']);
  for (const [said, want] of [['give me ten minutes', ['- 600']], ['give me a minute for the toast', ['toast 60']], ['give me 30 seconds', ['- 30']], ['give me two minutes', ['- 120']]]) {
    assert.deepEqual((await session([said])).is.timers, want, said);
  }
});

// ---- "not three, four" changes the time and keeps the words --------------------------------------------
test('不是X点，改成Y点 moves the reminder and keeps its words', async () => {
  for (const [first, said, label] of [['三点提醒我浇花', '不是三点，改成四点', '浇花'], ['三點提醒我餵貓', '不是三點 改成四點', '餵貓'], ['三点提醒我交作业', '不是三点，改到四点', '交作业'], ['三點提醒我收衣服', '不是三點，是四點', '收衣服']]) {
    const got = await session([first, said]);
    const read = (t) => { const [name, at] = t.split(' at '); return [name, Number(at.slice(0, 2)) * 60 + Number(at.slice(3))]; };
    const [[, before], [name, after]] = [read(got.was.timers[0]), read(got.is.timers[0])];
    assert.deepEqual([got.is.timers.length, name, (after - before + 1440) % 1440], [1, label, 60], `${said}: ${got.reply} ${got.is.timers}`);
  }
  await nothing(['三点提醒我浇花'], ['不是浇花的问题', '他说不是三点是四点', '是不是改成四点了', '不要改成四点']);
});

// ---- a draft that is called off --------------------------------------------------------------------------
test('"never mind" at a draft is no word of it', async () => {
  for (const said of ["no, don't", 'never mind', 'oh, forget it', 'cancel that', '算了', '不用了', '别发了']) {
    const got = await session([/[a-z]/.test(said) ? 'write a message to Priya: I am running late' : '给小李写个消息：我晚点到', said]);
    assert.match(got.reply, /Nothing was put on your computer|没有放到电脑上/, `${said}: ${got.reply}`);
  }
  for (const said of ["don't mention the time", 'say never mind about Friday', '加上算了两个字']) {
    const got = await session([/[a-z]/.test(said) ? 'write a message to Priya: I am running late' : '给小李写个消息：我晚点到', said]);
    assert.doesNotMatch(got.reply, /Nothing was put on your computer|没有放到电脑上/, `${said}: ${got.reply}`);
  }
});

// ---- a name taken back inside the sentence ---------------------------------------------------------------
test('"for the X, no, the Y" is named Y', async () => {
  for (const [said, want] of [
    ['five minute timer for the soup, no, the sauce', ['sauce 300']], ['set a timer for the pasta, sorry, the noodles, 9 minutes', ['noodles 540']], ['start a ten minute timer for the glue, I mean the paint', ['paint 600']],
    ['seven minute countdown for the bread, actually the rolls', ['rolls 420']], ['给米饭，不对，鸡蛋定一个8分钟的计时器', ['鸡蛋 480']],
  ]) assert.deepEqual((await session([said])).is.timers, want, said);
  for (const [said, want] of [['ten minute timer for the concrete, not too long', 1]]) assert.equal((await session([said])).is.timers.length, want, said);
  await nothing([], ['is that timer for the soup, no, the sauce?', 'he set a timer for the soup, no, the sauce', "don't set a timer for the glue, I mean the paint", 'the timer for the oven, sorry, is broken']);
});

// ---- "When?" answered with the hour alone ----------------------------------------------------------------
test('"six" after "When?" sets the reminder', async () => {
  for (const [first, said] of [['remind me to water the roses', 'six'], ['remind me to lock up', 'half past nine'], ['remind me to ring the vet', '8'], ['提醒我浇花', '六點'], ['提醒我喂鱼', '兩點']]) {
    const got = await session([first, said]);
    assert.equal(got.is.timers.length, 1, `${first} / ${said}: ${got.reply}`);
  }
  await nothing(['remind me to water the roses'], ['six of them died', 'six?', 'no thanks', 'twenty', '六个', '六點嗎']);
  await nothing([], ['six', '六點', 'half past nine']);
});

test('a day that was meant takes the place of the day, never of a name', async () => {
  const { correction } = await import('../answers.mjs');
  for (const [said, was, want] of [
    ['No, I said Monday', 'is Freddy away on Wednesday', 'is Freddy away on Monday'], ['no, Tuesday', 'what did Thurston send on Friday', 'what did Thurston send on Tuesday'],
    ['I said June', 'what is the weather like in July', 'what is the weather like in June'], ['No, I meant tomorrow', 'does Tom work today', 'does Tom work tomorrow'],
  ]) assert.equal(correction(said, was), want, said);
  for (const [said, was, day] of [['no, Friday', 'is Freddy away', 'Friday'], ['I said Sunday', 'where does Sandy live', 'Sunday'], ['no, Monday', 'compare Friday and Saturday', 'Monday'], ['No, Monday', 'what happens on Monday', 'Monday'], ['no, April', 'where is Avril from', 'April']]) {
    assert.ok([null, `${was} (I said: ${day})`].includes(correction(said, was)), `${said} / ${was}: ${correction(said, was)}`);
  }
});
