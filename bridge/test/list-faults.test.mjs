// Six things that lists did wrong. Each is said on the phone and typed into the computer's chat.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { noteThing } from '../features/thread.mjs';
import takeback, { noteOrder } from '../features/takeback.mjs';
import listTool from '../glasses/list.js';
import { together } from './fixtures/together.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'list-faults-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
const WAYS = ['ask', 'chat'];

// lines: what is on the list on the display; behind: a list is there, but not on the display
async function say(text, { lines = null, behind = false, way = 'ask', more = {} } = {}) {
  const zh = /[\u3400-\u9fff]/u.test(text), about = lines && { kind: 'list', title: zh ? '清单' : 'List', at: 0, items: lines.map((t) => ({ text: t, done: false })) };
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, here: true, tools: true, typed: way === 'chat',
    about, has: about || behind ? ['list'] : [], mark: '', zone: 'UTC', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE', last: null, ...more };
  ctx.later = (extra) => ({ ...ctx, ...extra });
  const hit = await featureFor(text, ctx);
  return hit ? hit.feature.run(hit.asked, ctx) : null;
}

test('"we are out of butter" takes nothing off and puts butter on', async () => {
  for (const lines of [['we need lemons'], ['lemons'], ['we need lemons', 'eggs']]) {
    for (const words of ['we are out of butter', 'oh we are out of butter', 'we are running low on butter', 'we are all out of butter']) {
      assert.deepEqual((await say(words, { lines }))?.tool, { kind: 'list', do: 'change', add: ['butter'] }, `${words} on ${lines}`);
    }
  }
  for (const words of ['we are off to the shops', 'we are out of the house', 'she is out of town', 'we are out of time']) {
    assert.equal((await say(words, { lines: ['we need lemons'] }))?.tool, undefined, words);
  }
});

test('"oh and we need lemons too" after an order for a list adds lemons, and 还要买面包 adds 面包', async () => {
  noteThing({ feature: 'basics', tools: [{ kind: 'list', do: 'add', items: ['milk'] }] }, { about: null, has: [] });
  for (const way of WAYS) for (const [words, item] of [['oh and we need lemons too', 'lemons'], ['and we also need some lemons as well', 'lemons'], ['also we need batteries too', 'batteries'],
    ['还要买面包', '面包'], ['還要買麵包', '麵包'], ['还有买两盒牛奶', '两盒牛奶']]) {
    const got = await say(words, { behind: true, way });
    assert.deepEqual(got?.tool?.items, [item], `${way}: ${words} ${JSON.stringify(got)}`);
  }
  // nothing that everybody buys, or nothing to buy at all: left as it was said
  for (const [words, item] of [['还要买车', '买车'], ['and the oat milk too', 'oat milk']]) assert.deepEqual((await say(words, { behind: true }))?.tool?.items, [item], words);
});

// The list itself, as the glasses hold it, and what the computer remembers of each order (server.mjs)
async function glassesWith(...orders) {
  const list = listTool.create({ open: () => true, tell: () => false });
  list.take({ kind: 'list', do: 'start', title: 'List', items: ['milk', 'eggs'], lang: 'en' });
  takeback.forget();
  const context = () => ({ ...list.about(), last: list.didLast() });
  for (const words of orders) {
    const about = context(), got = await say(words, { lines: about.items.map((i) => i.text), more: { about } });
    noteOrder({ feature: 'talk', tools: [got.tool] }, { about, has: ['list'] });
    list.take({ ...got.tool, lang: 'en' });
    await new Promise((done) => setTimeout(done, 5));
  }
  const about = context(), back = await say('undo', { more: { about, lastDeed: { at: Date.now(), kinds: ['list'] } } });
  return { list, back };
}

test('"undo" after "take the eggs off" said twice offers the eggs back, by a tap', async () => {
  const { list, back } = await glassesWith('take the eggs off', 'take the eggs off');
  assert.match(back.reply, /^Bring back what was taken off the list\?/);
  assert.deepEqual(back.tool, { kind: 'list', do: 'undo', ask: true });
  list.take({ ...back.tool, lang: 'en' }); list.tap();
  assert.deepEqual(list.about().items.map((i) => i.text), ['milk', 'eggs']);
});

test('"undo" after an order that changed nothing, with nothing taken off before it, takes nothing back', async () => {
  const { back } = await glassesWith('take the jam off');
  assert.deepEqual(back, { reply: 'That cannot be taken back.' });
});

test('"remove milk" with no list says that there is none; adding starts no list', async () => {
  for (const way of WAYS) {
    for (const [words, reply] of [['remove milk', 'There is no list yet. Nothing was changed.'], ['delete the eggs', 'There is no list yet. Nothing was changed.'], ['删掉牛奶', '还没有清单，什么都没有改。']]) {
      assert.deepEqual(await say(words, { way }), { reply }, `${way}: ${words}`);
    }
  }
  for (const words of ['add salt', 'add water?', 'now add the eggs', 'can you add salt', 'add some milk and eggs', '加水', '加盐', '加一点盐', '添加面包', 'remove the splinter', 'remove the key']) assert.equal((await say(words))?.tool?.kind, undefined, words);
});

test('加一个任务给老板回邮件 puts the task on the to-do list', async () => {
  for (const way of WAYS) for (const [words, task] of [['加一个任务给老板回邮件', '给老板回邮件'], ['帮我添加一个待办：交房租', '交房租'], ['新增一项任务，订机票', '订机票']]) {
    assert.deepEqual((await say(words, { way }))?.tool?.items, [task], `${way}: ${words}`);
  }
  for (const words of ['加一个任务栏', '加一个任务管理功能', '加一个任务的提醒', '加一个任务', '怎么加一个任务', '加一个任务吗', '加一个任务算了', '加个任务按钮', '加一个任务图标', '加个任务页面']) assert.equal((await say(words))?.tool?.kind, undefined, words);
});

test('"clear the shopping list" from home asks before it empties', async () => {
  const made = (title) => { const list = listTool.create({ open: () => true, tell: () => false }); list.take({ kind: 'list', do: 'start', title, items: ['milk', 'eggs'], lang: 'en' }); return list; };
  const left = (list) => list.about().items.map((i) => i.text);
  for (const words of ['clear the shopping list', 'empty my list', 'delete the whole list', '清空购物清单', '清空清单']) {
    const list = made('Shopping list'), got = await say(words, { behind: true });
    assert.equal(got.tool.ask, true, words);
    list.take({ ...got.tool, lang: 'en' });
    assert.deepEqual(left(list), ['milk', 'eggs'], `${words}: not before the tap`);
    assert.equal(list.about().asking, 'change', words);
    list.down();
    assert.deepEqual(left(list), ['milk', 'eggs'], `${words}: a swipe keeps it`);
    list.take({ ...got.tool, lang: 'en' }); list.tap();
    assert.deepEqual(left(list), [], words);
  }
  // with no shopping list there is nothing to ask about
  const other = made('Packing list'), got = await say('clear the shopping list', { behind: true });
  other.take({ ...got.tool, lang: 'en' });
  assert.equal(other.about().asking, undefined);
  assert.deepEqual(left(other), ['milk', 'eggs']);
  // a shopping list that made room for another is the one asked about, not the one on top
  const two = made('Shopping list');
  two.take({ kind: 'list', do: 'start', title: 'Packing list', items: ['passport'], lang: 'en' });
  two.take({ ...got.tool, lang: 'en' });
  assert.match(two.screen().join('\n'), /^Delete Shopping list\? 2 things\./);
});

test('"we are out of milk, call a plumber" writes no line of the rest', async () => {
  for (const way of WAYS) for (const words of ['we are out of milk, call a plumber', 'we are out of milk, clear the list', 'we are out of milk, any suggestions?', 'we are out of milk, sadly']) {
    assert.equal((await say(words, { way, lines: ['eggs'] }))?.tool?.add, undefined, `${way}: ${words}`);
  }
  for (const [words, add] of [['oh we are out of milk, thanks', ['milk']], ['we are out of milk, eggs and bread too', ['milk', 'bread']], ['we are out of milk, please', ['milk']]]) {
    assert.deepEqual((await say(words, { lines: ['jam'] }))?.tool?.add?.includes(add[0]), true, words);
  }
});

test('"we are out of milk, set a timer for 5 minutes" still sets the timer', async () => {
  for (const way of WAYS) {
    const got = await say('we are out of milk, set a timer for 5 minutes', { way, lines: ['eggs'] });
    assert.match(JSON.stringify(got), /"seconds":300/, way);
  }
});

test('加一个任务试试 writes no task', async () => {
  for (const words of ['加一个任务试试', '加一个任务看看', '加个任务试一下']) assert.equal((await say(words))?.tool?.kind, undefined, words);
});

test('a sentence that begins with cancel or stop never starts a timer', async () => {
  const timers = [{ label: 'pasta', seconds: 600 }];
  for (const way of WAYS) {
    for (const words of ['cancel timer 930', 'stop the timer for 9', 'turn off timer 10 minutes', 'please delete timer 9:30', 'cancel alarm 930', 'can you stop the 10 minutes', '取消计时器930', '把闹钟9点取消', '可以关掉定时930']) {
      const got = await say(words, { way, more: { timers: [] } });
      assert.ok(got?.reply && got.tool?.do !== 'start', `${way}: ${words}: ${JSON.stringify(got)}`);
    }
    assert.deepEqual((await say('cancel timer 10 minutes', { way, more: { timers } }))?.tool, { kind: 'timer', do: 'stop', length: 600 });
    assert.deepEqual((await say('cancel timer pasta', { way, more: { timers } }))?.tool, { kind: 'timer', do: 'stop', name: 'pasta' });
    assert.equal((await say('cancel timer 930', { way, more: { timers } }))?.reply, 'Nothing is set for 9:30.');
  }
});

/** Sentences said one after another, as the glasses hold the lists: the last answer, the list tool, and its first row. */
async function walk(...sentences) {
  const list = listTool.create({ open: () => true, tell: () => false }); let got = null;
  for (const text of sentences) {
    const about = list.about() && { ...list.about(), last: list.didLast() };
    got = await say(text, { more: { about, has: about ? ['list'] : [] } });
    if (got?.tool?.kind === 'list') list.take({ ...got.tool, lang: /[\u3400-\u9fff]/u.test(text) ? 'zh' : 'en' });
  }
  return { got, list, top: list.about() ? list.screen()[0] : '', on: list.about()?.items.map((i) => i.text) ?? [] };
}

test('"to-do list: call the dentist, pay rent, buy stamps" keeps all three', async () => {
  for (const [words, on] of [['To-do list: call the dentist, pay rent, buy stamps', ['call the dentist', 'pay rent', 'buy stamps']],
    ['my to-do list: water the plants, email Bob and post the letter', ['water the plants', 'email Bob', 'post the letter']],
    ['待办清单：给牙医打电话，付房租，买邮票', ['给牙医打电话', '付房租', '买邮票']], ['待辦清單：打電話給牙醫，付房租，買郵票', ['打電話給牙醫', '付房租', '買郵票']]]) {
    assert.deepEqual((await walk(words)).on, on, words);
  }
  // an order of its own beside the list is still one, or is said as not done
  const timer = await say('To-do list: call the dentist, pay rent, set a timer for five minutes');
  assert.match(timer.reply, /pay rent[^]*Timer 5:00/);
  assert.match((await say('To-do list: call the dentist and send it to Bob')).reply, /Not done: send it to Bob/);
  assert.match((await say('To-do list: call the dentist, pay rent, set a timer')).reply, /How long for the timer\?/);
  for (const [words, on] of [["to-do list: call mum, pay this month's rent, buy stamps", ['call mum', "pay this month's rent", 'buy stamps']], ['to-do list: pay the bill, send that letter', ['pay the bill', 'send that letter']],
    ['shopping list with milk and eggs please', ['milk', 'eggs']], ['to-do list: call Sam, buy stamps, please', ['call Sam', 'buy stamps']]]) assert.deepEqual((await walk(words)).on, on, words);
});

test('the first list has the name it was given, and to-dos go on a list of their own', async () => {
  const en = ['put milk and butter on the shopping list', 'put call the plumber on my to-do list'], zh = ['把牛奶加到购物清单', '把交房租加到待办清单'], hant = ['把牛奶加到購物清單', '把交房租加到待辦清單'];
  for (const [first, title] of [[en[0], 'Shopping list'], [zh[0], '购物清单'], [hant[0], '购物清单'], ['put socks on my packing list', 'Packing list'], ['add a task: pay the rent', 'To-do list'], ['把袜子放进行李清单', '行李清单']]) assert.equal((await walk(first)).list.about().title, title, first);
  assert.equal((await walk('add milk to my list')).list.about().title, '', 'no name was said');
  for (const [two, title, on, show, food] of [[en, 'To-do list', ['call the plumber'], 'show my shopping list', ['milk', 'butter']], [zh, '待办清单', ['交房租'], '显示购物清单', ['牛奶']], [hant, '待办清单', ['交房租'], '顯示購物清單', ['牛奶']]]) {
    const both = await walk(...two);
    assert.equal(both.list.about().title, title); assert.deepEqual(both.on, on);
    assert.deepEqual((await walk(...two, show)).on, food, show);
    // emptying the one leaves the other
    assert.deepEqual((await walk(...two, show, title === 'To-do list' ? 'show my to-do list' : '显示待办清单')).on, on);
  }
});

test('"undo" takes a whole new list away: there is none again, or the one before it is back', async () => {
  const list = listTool.create({ open: () => true, tell: () => false }), take = (name, item) => list.take({ kind: 'list', do: 'add', title: '', name, items: [item], lang: 'en' }), undo = () => list.take({ kind: 'list', do: 'undo', lang: 'en' });
  take('shopping', 'milk'); undo();
  assert.equal(list.about(), null);
  take('shopping', 'milk'); take('todo', 'call Sam'); undo();
  assert.deepEqual([list.about().title, list.about().items.map((i) => i.text)], ['Shopping list', ['milk']]);
  undo();
  assert.deepEqual([list.about().title, list.about().items.map((i) => i.text)], ['To-do list', ['call Sam']]);
  // the line that was taken back does not come again with the next one
  const again = listTool.create({ open: () => true, tell: () => false });
  for (const [name, item] of [['shopping', 'milk'], ['todo', 'call Sam'], [], ['todo', 'pay rent']]) again.take({ kind: 'list', do: name ? 'add' : 'undo', title: '', name, items: [item], lang: 'en' });
  assert.deepEqual([again.about().title, again.about().items.map((i) => i.text)], ['To-do list', ['pay rent']]);
  // lists kept from before, with no deed to take back, and an order that named nothing ("add um to my packing list")
  list.shelve(); list.take({ kind: 'list', do: 'add', title: '', name: 'packing', items: [], lang: 'en' });
  assert.equal(list.didLast(), null);
});

test('"is milk on the list?" opens the list, as "on my list" does; another list is left to the AI', async () => {
  const shown = async (words, more) => { const got = await say(words, { behind: true, ...more }); return got?.tool?.kind === 'list' && got.tool.do === 'show'; };
  for (const way of WAYS) for (const words of ['is milk on my list', 'is milk on the list', 'is milk on the list?', 'is the milk on the shopping list?', 'are the eggs on the list?', '牛奶在清单上吗', '清单上有牛奶吗？', '清單上有沒有牛奶']) assert.ok(await shown(words, { way }), `${way}: ${words}`);
  for (const words of ['is Sam on the guest list', 'is Sam on the guest list?', 'is aspirin on the list the doctor gave me?', 'is Pluto on the list of planets?', 'why is milk on the list?', '小王在客人清单上吗', 'is anyone on the list?', 'are you on the list?', 'is my name on the list?', 'is my flight on the list yet?', 'is it on the list?', '我在清单上吗', '清单上有错吗', '清单上有牛奶']) assert.ok(!await shown(words), words);
  assert.ok(!await shown('is milk on the list?', { behind: false }), 'there is no list');
});

test('"add the ingredients" puts no line called "ingredients" on a list: it asks for their names', async () => {
  for (const way of WAYS) for (const words of ['add the ingredients to my shopping list', 'add ingredients to my list', 'put all of the ingredients on the shopping list', '把食材加到购物清单', '把所有的配料加到購物清單']) {
    for (const lines of [null, ['milk']]) { const got = await say(words, { way, lines }); assert.ok(!got.tool && /Name what to add|请说出要加什么/.test(got.reply), `${way}, ${lines}: ${words}: ${JSON.stringify(got)}`); }
  }
  for (const words of ['add the ingredients', 'add these ingredients', 'put flour and the ingredients on my shopping list please']) assert.match((await say(words, { lines: ['milk'] }))?.reply ?? '', /Name what to add/, words);
  // what names a thing goes on
  for (const [words, item] of [['add baking ingredients to my shopping list', 'baking ingredients'], ['把材料加到行李清单', '材料']]) assert.deepEqual((await say(words))?.tool?.items, [item], words);
});

test('a second shopping list says how to see the first one, also with another list between them', async () => {
  for (const [first, between, second, top, show, on] of [
    ['shopping list with rice, soap, butter', 'packing list with socks, tent', 'shopping list with flour and sugar', 'Old one: "show my old shopping list"', 'show my old shopping list', ['rice', 'soap', 'butter']],
    ['to-do list: call Sam, pay rent', 'shopping list with rice, soap', 'to-do list: feed the cat, email Bob', 'Old one: "show my old to-do list"', 'show my old to-do list', ['call Sam', 'pay rent']],
    ['购物清单：米，肥皂', '行李清单：袜子，帐篷', '购物清单：面粉，糖', '旧的：说“显示旧购物清单”', '显示旧购物清单', ['米', '肥皂']],
    ['購物清單：米，肥皂', '行李清單：襪子，帳篷', '購物清單：麵粉，糖', '旧的：说“显示旧购物清单”', '顯示舊購物清單', ['米', '肥皂']]]) {
    assert.ok((await walk(first, between, second)).top.startsWith(top), second);
    assert.deepEqual((await walk(first, between, second, show)).on, on, show);
  }
  // right after it, and with nothing of the kind before, as it was
  assert.match((await walk('shopping list with rice, soap', 'shopping list with flour and sugar')).top, /^Old one: "show my old list"/);
  assert.match((await walk('shopping list with rice, soap', 'packing list with socks, tent')).top, /^Say "undo" for Shopping list/);
});

test('"milk 和 coffee" and "鸡蛋 and 面包" are two lines each, whichever language is around them', async () => {
  for (const way of WAYS) for (const [words, items] of [['把 milk 和 coffee 加到购物清单', ['milk', 'coffee']], ['把 milk 和 coffee 加到購物清單', ['milk', 'coffee']], ['add 鸡蛋 and 面包 to my shopping list', ['鸡蛋', '面包']], ['add 鸡蛋, 面包 and milk to my shopping list', ['鸡蛋', '面包', 'milk']], ['把鸡蛋和牛奶加到购物清单', ['鸡蛋', '牛奶']], ['add milk and eggs to my shopping list', ['milk', 'eggs']],
    // a name with "and" in it stays one in a Chinese sentence
    ['把mac and cheese和面包加到购物清单', ['mac and cheese', '面包']]]) assert.deepEqual((await say(words, { way }))?.tool?.items, items, `${way}: ${words}`);
});

test('a list that is named another way is that list too: the bread does not go on the to-dos', async () => {
  for (const [task, words, title, on, show] of [['add a task: pay the rent', 'bread goes on my shopping list', 'Shopping list', 'bread', 'go to my shopping list'], ['add a task: pay the rent', 'socks should go on the packing list', 'Packing list', 'socks', 'go back to my packing list'],
    ['加一个任务给老板回邮件', '把面包记在购物清单上', '购物清单', '面包', '去购物清单'], ['加一个任务给老板回邮件', '添加鸡蛋到购物清单', '购物清单', '鸡蛋', '回到我的购物清单']]) {
    const got = await walk(task, words);
    assert.deepEqual([got.list.about().title, got.on], [title, [on]], words);
    assert.deepEqual((await walk(task, words, task, show)).on, [on], show);
  }
});

test('what comes off a list that is named, or is ticked on it, is for that list, also with another one on the display', async () => {
  const both = ['put milk and butter on my shopping list', 'put call Sam on my to-do list'];
  for (const [words, item] of [['remove milk from the shopping list', { text: 'butter', done: false }], ['cross milk off my shopping list', { text: 'milk', done: true }], ['change milk to oat milk on the shopping list', { text: 'oat milk', done: false }], ['we have milk, take it off the shopping list', { text: 'butter', done: false }]]) {
    const got = await walk(...both, words);
    assert.deepEqual([got.list.about().title, got.list.about().items[0]], ['Shopping list', item], words);
    assert.equal(got.got.reply, '(Opens on the glasses.)', words);
    got.list.take({ kind: 'list', do: 'undo', lang: 'en' });
    assert.deepEqual(got.list.about().items, [{ text: 'milk', done: false }, { text: 'butter', done: false }], words);
  }
  const zh = await walk('把牛奶和面包加到购物清单', '把交房租加到待办清单', '把牛奶从购物清单删掉');
  assert.deepEqual([zh.list.about().title, zh.on], ['购物清单', ['面包']]);
  // there is none of that name: said, and nothing is changed
  const none = await walk(...both, 'remove socks from the packing list');
  assert.match(none.top, /^No packing list\. This is another/); assert.deepEqual(none.on, ['call Sam']);
  // one list with no name is every list, as before
  assert.deepEqual((await walk('add milk to my list', 'add call Sam to my to-do list', 'remove milk from the shopping list')).on, ['call Sam']);
  // "jot down milk": "down" is no part of the line
  for (const words of ['jot down milk on my shopping list', 'write down milk on my list']) assert.deepEqual((await say(words, { lines: ['eggs'] }))?.tool?.items ?? (await say(words, { lines: ['eggs'] }))?.tool?.add, ['milk'], words);
});

test('several orders in one sentence: each line is on the list that was named, and "undo" takes back just those', () => {
  const list = listTool.create({ open: () => true, tell: () => false }), all = () => list.carries().map((l) => [l.title, l.items.map((i) => i.text)]);
  const first = list.put('', ['milk'], 'en', 'shopping');
  assert.deepEqual(all(), [['Shopping list', ['milk']]]);
  // "to-do list: call Sam and add bread to my shopping list"
  const parts = [list.put('To-do list', ['call Sam'], 'en'), list.put('', ['bread'], 'en', 'shopping')];
  assert.deepEqual(all(), [['Shopping list', ['milk', 'bread']], ['To-do list', ['call Sam']]]);
  for (const undo of parts.reverse()) undo();
  assert.deepEqual(all(), [['Shopping list', ['milk']]]);
  // "remove milk from the shopping list and add pay rent to my to-do list"
  list.put('', ['pay rent'], 'en', 'todo');
  const { missing, undo } = list.strike(['milk'], 'shopping'), more = list.put('', ['call Ann'], 'en', 'todo');
  assert.deepEqual([missing, all()], [[], [['To-do list', ['pay rent', 'call Ann']]]]);
  more(); undo();
  assert.deepEqual(all().sort(), [['Shopping list', ['milk']], ['To-do list', ['pay rent']]]);
  assert.deepEqual(list.strike(['socks'], 'packing').missing, ['socks']);
  first();
});

test('what is crossed off or taken off "my to-do list" goes from the one on the glasses, also with the shopping list in front', async (t) => {
  const g = await together(); t.after(() => g.close());
  assert.match((await g.say('cross off pay rent on my to-do list')).reply, /No to-do list is connected yet/, 'there is none anywhere');
  await g.say('to-do list: call the dentist, pay rent, buy stamps');
  assert.match((await g.say('cross off pay rent on my to-do list')).screen, /1\/3[^]*\[x\] pay rent/);
  assert.doesNotMatch((await g.say('remove buy stamps from the to-do list')).screen, /buy stamps/);
  await g.say('shopping list with milk');
  assert.match((await g.say('tick call the dentist off my to-do list')).screen, /^To-do list {2}2\/2[^]*\[x\] call the dentist/);
  assert.match((await g.say('make a to-do list for a move')).reply, /ordinary answer/, 'a list to be made up is still the AI\'s');
});

test('"show my to-dos" opens the to-do list on the glasses, and "I can\'t read that" makes the letters bigger', async (t) => {
  const g = await together(); t.after(() => g.close());
  await g.say('why is the sky blue');
  assert.match((await g.say("I can't read all that")).reply, /already short/);
  assert.match((await g.say('show my to-dos')).reply, /No to-do list is connected yet/, 'there is none anywhere');
  await g.say('to-do list: call the dentist, pay rent');
  await g.say('shopping list with milk');
  for (const said of ['show my to-dos', 'What are my to-dos?', 'what are my tasks']) {
    const got = await g.say(said);
    assert.equal(got.reply, '(Opens on the glasses.)', said); assert.match(got.screen, /^To-do list {2}0\/2/, said);
  }
  assert.match((await g.say('what do I have to do today?')).reply, /ordinary answer/, 'names no list');
  await g.say('why is the sky blue');
  assert.match((await g.say("I can't read that")).reply, /now in bigger letters/);
});
