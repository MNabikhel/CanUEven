// What a first-day tester found in Chinese, in both scripts: an app's own shown phrase, emptying a list, words that take
// back, forgetting by description, lines named after the list, and talk of the past that must start nothing.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as OpenCC from 'opencc-js';
import { FEATURES, featureFor } from '../features/index.mjs';
import { meaning } from '../features/talk.mjs';
import { glassApps } from '../features/glassapps.mjs';
import takeback, { noteOrder } from '../features/takeback.mjs';

const tw = OpenCC.Converter({ from: 'cn', to: 'tw' }), cn = OpenCC.Converter({ from: 'tw', to: 'cn' });
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'first-day-'));
// the apps opened below run until they are ended: without that this file would stay open for two minutes after its last check
after(() => { glassApps({ folder, appsFolder: path.join(folder, 'apps') }).runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'a', at: Date.now(), kind: 'said', text: '我的车停在三楼' }] }));

async function say(text, { trad = false, has = ['list'], shown = false } = {}) {
  const ctx = { text, zh: true, lang: trad ? 'zh-Hant' : 'zh', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => (trad ? tw(t) : cn(t)), encrypted: true, tools: true, typed: true,
    about: !shown ? null : typeof shown === 'object' ? shown : { kind: 'list', title: '清单', items: [{ text: '牛奶' }, { text: '鸡蛋' }] }, has, mark: '', zone: '', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE' };
  ctx.later = (more) => ({ ...ctx, ...more });
  const hit = await featureFor(text, ctx);
  if (!hit) return null;
  return { by: hit.feature.name, ...(await hit.feature.run(hit.asked, ctx)) };
}
const both = (text) => [[text, false], [tw(text), true]];

test('every included app opens with the phrase its page shows, also one whose name is a question', async () => {
  const included = new URL('../glassapps/included/', import.meta.url);
  for (const id of fs.readdirSync(included)) {
    const { zh } = JSON.parse(fs.readFileSync(new URL(`${id}/about.json`, included), 'utf8'));
    for (const [text, trad] of [...both(`打开${zh.name}`), [tw(`开启${zh.name}`), true]]) assert.equal((await say(text, { trad }))?.tool?.app?.id, id, text);
  }
  for (const [text, trad] of both('怎么打开几点下班')) assert.equal(await say(text, { trad }), null, text);
});

test('a list that is held but not shown is emptied; a question about it does nothing', async () => {
  for (const words of ['清空购物清单', '清空清单', '把清单全部删掉']) for (const [text, trad] of both(words)) assert.equal((await say(text, { trad }))?.tool?.clear, true, text);
  for (const words of ['怎么清空清单', '清单清空了吗', '我删掉清单了']) for (const [text, trad] of both(words)) assert.equal(await say(text, { trad }), null, text);
});

test('more words that take back', async () => {
  for (const words of ['刚刚那个收回', '收回刚刚那个', '复原']) for (const [text, trad] of both(words)) assert.equal((await say(text, { trad }))?.by, 'takeback', text);
});

test('forgetting by description and asking what is noted', async () => {
  for (const words of ['忘掉我的车停在哪里', '忘记我停车的位置', '忘记刚刚记的事']) for (const [text, trad] of both(words)) { const got = await say(text, { trad }); assert.ok(got === null ? words.includes('刚刚') : got.tool?.do === 'forget', `${text} ${JSON.stringify(got)}`); }
  for (const [text, trad] of both('记事里有什么')) assert.equal((await say(text, { trad }))?.tool?.do, 'show', text);
});

test('a line named after the list is that line', async () => {
  for (const words of ['删掉清单上的鸡蛋', '把清单上的鸡蛋删了', '删掉清单里的鸡蛋']) for (const [text, trad] of both(words)) assert.deepEqual((await say(text, { trad, shown: true }))?.tool?.off, ['鸡蛋'], text);
  assert.deepEqual((await say('删掉清单上的牛奶', { shown: true })).tool.off, ['牛奶']);
});

test('talk of what was done earlier starts and changes nothing', async () => {
  for (const words of ['我昨天设了一个十分钟的计时器', '我已经设了十分钟的计时器了', '我昨天定过十分钟的闹钟', '刚才计时了五分钟', '我设过一个十分钟的计时器', '昨天我煮蛋计时了十分钟', '已经把鸡蛋从清单删掉了', '我刚才把牛奶加到清单里了']) {
    for (const [text, trad] of both(words)) assert.equal(await say(text, { trad, shown: true }), null, text);
  }
  for (const [text, trad] of both('刚才说错了，计时五分钟')) assert.equal((await say(text, { trad }))?.tool?.do, 'start', text);
});

test('two numbers joined by "and" are a sum, not an amount to add to something', async () => {
  const { default: bare } = await import('../assistant/bare.mjs');
  for (const text of ['add 15 and 8', 'add twelve and thirty']) assert.equal(bare.match(text, {}), null, text);
  assert.ok(bare.match('add three hundred and fifty', {}));
});

test('a clear order to write a list wins over a question word in what it is about', async () => {
  for (const words of ['去超市买什么，列个购物清单', '露营带什么，做个清单', '要买什么菜记到购物清单', '把要不要续约加到待办清单']) for (const [text, trad] of both(words)) assert.ok((await say(text, { trad }))?.tool, text);
  for (const [text, trad] of both('怎么把牛奶加到清单')) assert.equal(await say(text, { trad }), null, text);
});

test('the names of events keep their own characters in a Traditional sentence, also in a list of them', async () => {
  const { tableInTaiwan } = await import('../features/taiwan.mjs');
  const table = tableInTaiwan({ isBusy: (all) => `没空。${all.map(([e, t]) => `${e}（到${t}）`).join('，')}。` });
  assert.equal(table.isBusy([['地址', '15:00']]), '沒空。地址（到15:00）。');
});

test('"Some time today" after an order for the list is no line of it', async () => {
  const { moreThings } = await import('../features/basics.mjs');
  assert.equal(moreThings('Some time today.'), null);
  assert.deepEqual(moreThings('And some eggs too.'), ['eggs']);
});

test('Traditional screens use Taiwan\'s words, and an app opens by the Taiwan way of writing its name too', async () => {
  for (const file of ['../glasses/plug.js', '../glasses/sayings.js', '../glasses/voice.js']) assert.doesNotMatch(fs.readFileSync(new URL(file, import.meta.url), 'utf8'), /日曆|兩小時計劃/, file);
  const { screenConvert } = await import('./make-traditional.mjs');
  assert.equal(screenConvert('日历 示例 幻灯片 后台 每屏 计划 记事功能'), '行事曆 範例 投影片 背景 每個畫面 計畫 筆記功能');
  assert.equal((await say('打開兩小時計畫', { trad: true }))?.tool?.app?.id, 'two-hour-plan');
});

test('a timer of today is called off by its name or length', async () => {
  const timers = [{ seconds: 180, label: '泡面', left: 100 }, { seconds: 300, label: '', left: 200 }, { seconds: 600, label: '吃药', left: 500 }];
  const off = async (text) => {
    const ctx = { text, zh: true, lang: 'zh', cfg: { provider: { cloud: false, name: 'LM Studio' }, builder: {} }, script: async (t) => t, encrypted: true, tools: true, typed: true, about: { kind: 'timer', timers }, timers, has: ['timer'], mark: '', zone: '', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE' };
    ctx.later = (more) => ({ ...ctx, ...more });
    const hit = await featureFor(text, ctx);
    return hit && (await hit.feature.run(hit.asked, ctx)).tool;
  };
  for (const [text, want] of [['把泡面的取消掉', { name: '泡面' }], ['取消五分钟的那个', { length: 300 }], ['不用提醒我吃药了', { name: '吃药' }], ['不用提醒我吃藥了', { name: '吃药' }]]) assert.deepEqual(await off(text), { kind: 'timer', do: 'stop', ...want }, text);
  for (const text of ['要把泡面的取消掉吗', '泡面的取消了吗']) assert.ok(!(await off(text)), text);
});

test('the to-do list that was added to is the one read', async () => {
  assert.equal((await say('待办事项加一个给车加油'))?.tool?.name, 'todo');
  for (const [text, trad] of both('我的待办有什么')) assert.deepEqual((await say(text, { trad }))?.tool, { kind: 'list', do: 'show', name: 'todo' }, text);
});

test('a timer called by its length is stopped, never set; a second length adds a timer; "别忘了…叫我" is a timer', async () => {
  const running = { has: ['timer'] };
  for (const words of ['把十分钟那个停掉', '帮我把十分钟那个停掉', '关掉十分钟那个', '取消十分钟的那个', '把十分钟的删掉', '删掉那个十分钟的', '十分钟那个不要了'])
    for (const [text, trad] of both(words)) assert.deepEqual((await say(text, { trad, ...running }))?.tool, { kind: 'timer', do: 'stop', length: 600 }, text);
  for (const [text, trad] of both('定个五分钟的')) { const { tool } = await say(text, { trad, ...running }); assert.deepEqual([tool.do, tool.seconds], ['start', 300], text); }
  for (const words of ['别忘了二十分钟后叫我关火', '记得二十分钟后叫我关火', '记住二十分钟后提醒我关火'])
    for (const [text, trad] of both(words)) { const { tool } = await say(text, { trad }); assert.deepEqual([tool?.do, tool?.seconds], ['start', 1200], text); }
  for (const words of ['把十分钟那个停掉吗', '记得二十分钟后叫我关火吗']) for (const [text, trad] of both(words)) assert.equal(await say(text, { trad, ...running }), null, text);
});

test('words to stop or to set one give the running timer no other length', () => {
  const timers = [{ seconds: 1200, label: '', left: 1190 }];
  const there = { about: { kind: 'timer', timers, last: { kind: 'timer', did: 'start', label: '', at: Date.now() } }, has: ['timer'], timers, last: null, apps: [], calendar: false };
  for (const words of ['把十分钟那个停掉', '十分钟那个关了吧', '定个五分钟的']) for (const [text] of both(words)) assert.notEqual(meaning(text, there)?.tool?.do, 'set', text);
  assert.equal(meaning('改成十分钟', there).tool.do, 'set');
});

test('lines taken back with 撤销 are said to be taken back, not restored', async () => {
  noteOrder({ feature: 'basics', tools: [{ kind: 'list', do: 'add', items: ['鸡蛋'] }] }, { about: null, has: [] });
  const ctx = { tools: true, zh: true, lang: 'zh', has: ['list'], about: { kind: 'list', last: { kind: 'list', did: 'add', at: 5 } } };
  assert.equal((await takeback.run(takeback.match('撤销', ctx), ctx)).reply, '已撤回。');
  takeback.forget();
});

test('half an hour is half an hour, also after the measure word; Cantonese 個半鐘 stays an hour and a half', async () => {
  const long = async (text) => (await say(text, { has: ['timer'] }))?.tool?.seconds;
  for (const words of ['定个半小时的计时器', '过个半小时叫我', '过个半小时提醒我', '半小时后提醒我', '过个半个小时叫我', '加个半小时']) for (const [text] of both(words)) assert.equal(await long(text), 1800, text);
  for (const text of ['過個半鐘叫我', '过个半钟叫我', '加個半鐘', '加个半钟', '过一个半小时叫我', '定個一個半小時的計時器', '個半鐘後叫我', '个半小时后叫我']) assert.equal(await long(text), 5400, text);
  for (const [text] of both('好几个半小时后叫我')) assert.notEqual(await long(text), 1800, text);
});

test('emptying the shopping list leaves a list of another name, shown or not', async () => {
  const { default: list } = await import('../glasses/list.js');
  const made = (title) => { const l = list.create({ open: () => true, tell() {}, now: () => 1 }); l.take({ kind: 'list', do: 'start', title, items: ['雨伞', '鞋'], lang: 'zh' }); return l; };
  for (const [title, text, trad] of [['旅行清单', '清空购物清单', false], ['旅行清單', '清空購物清單', true]]) {
    for (const shown of [true, false]) {
      const held = made(title), got = await say(text, { trad, shown: shown ? held.about() : false });
      if (got.tool) held.take({ ...got.tool, ask: false, lang: trad ? 'zh-Hant' : 'zh' });
      assert.equal(held.about().items.length, 2, `${text} shown ${shown} ${JSON.stringify(got)}`);
    }
  }
  for (const title of ['超市清单', '清单', '购物清单']) {
    const held = made(title);
    held.take({ kind: 'list', do: 'change', clear: true, name: 'shopping', lang: 'zh' });
    assert.equal(held.about().items.length, 0, title);
  }
});

test('"cancel the reminder" with only a kitchen timer running leaves the timer and says there is none', async () => {
  fs.rmSync(path.join(folder, 'reminders.json'), { force: true });
  const timers = [{ seconds: 300, label: '' }], about = { kind: 'timer', timers };
  for (const words of ['取消提醒', '取消那个提醒', '把提醒删掉']) for (const [text, trad] of both(words)) {
    const got = await say(text, { trad, has: ['timer'], shown: about });
    assert.equal(got.tool, undefined, text); assert.match(got.reply, /没有提醒|沒有提醒/u, text);
  }
  for (const [text, trad] of both('取消计时器')) assert.equal((await say(text, { trad, has: ['timer'], shown: about }))?.tool?.do, 'stop', text);
  // a name makes no reminder of a kitchen timer; one that was asked for as a reminder is stopped
  const named = { kind: 'timer', timers: [{ seconds: 300, label: '关火' }] };
  for (const [text, trad] of both('取消提醒')) assert.equal((await say(text, { trad, has: ['timer'], shown: named }))?.tool, undefined, text);
  const asked = { kind: 'timer', timers: [{ seconds: 300, label: '关火', remind: true }] };
  for (const [text, trad] of both('取消提醒')) assert.equal((await say(text, { trad, has: ['timer'], shown: asked }))?.tool?.do, 'stop', text);
});

test('"add five minutes" to the timer: the word for a timer is not taken for its name', async () => {
  const { timerRequest } = await import('../features/timers.mjs');
  for (const text of ['给计时器加5分钟', '给计时器加五分钟', '给闹钟加5分钟']) {
    const tool = timerRequest(text);
    assert.deepEqual([tool?.do, tool?.name], ['add', undefined], text);
  }
});
