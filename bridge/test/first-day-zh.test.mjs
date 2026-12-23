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
import takeback, { noteOrder } from '../features/takeback.mjs';

const tw = OpenCC.Converter({ from: 'cn', to: 'tw' }), cn = OpenCC.Converter({ from: 'tw', to: 'cn' });
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'first-day-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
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

test('"remember to call me" with a time anywhere is a timer or a reminder, never a note', async () => {
  for (const [words, seconds, label] of [['记得叫我二十分钟后关火', 1200, '关火'], ['记得关火，二十分钟后叫我', 1200, '关火'], ['记得我二十分钟后要关火，到时候叫我', 1200, '关火'], ['记得过十分钟告诉我', 600, ''], ['记得告诉我十分钟到了', 600, ''], ['关火的事记得十分钟后喊我', 600, '关火']]) {
    for (const [text, trad] of both(words)) { const got = await say(text, { trad, has: [] }); assert.deepEqual([got?.tool?.do, got?.tool?.seconds, cn(got?.tool?.label ?? '')], ['start', seconds, label], `${text} ${JSON.stringify(got)}`); }
  }
  for (const words of ['记得叫我交房租', '记得告诉我', '待会儿叫我关火']) for (const [text, trad] of both(words)) { const got = await say(text, { trad, has: [] }); assert.ok(!got.tool && /什[么麼]/u.test(got.reply), `${text} ${JSON.stringify(got)}`); }
  for (const words of ['你会记得叫我吗', '记得叫我二十分钟后关火吗', '我记得他叫我三点去', '上次记得叫我三点开会的是谁']) for (const [text, trad] of both(words)) assert.equal(await say(text, { trad, has: [] }), null, text);
  for (const [text, trad] of both('记得我的车停在B2')) assert.equal((await say(text, { trad, has: [] }))?.tool?.do, 'keep', text);
});

test('starting a named everyday list gives an empty one, with nothing written by the model', async () => {
  for (const words of ['开个购物清单', '开始记购物清单', '帮我列个清单', '列个购物清单', '做个打包清单']) for (const [text, trad] of both(words)) {
    const got = await say(text, { trad, has: [] });
    assert.deepEqual([got?.tool?.do, got?.tool?.items], ['start', []], `${text} ${JSON.stringify(got)}`);
    assert.doesNotMatch(got.tool.title, /始/u, text);
  }
});

test('Cantonese and everyday words for a list, a timer and a reminder', async () => {
  const added = [['記低要帶遮，加落清單', '遮'], ['记低要买纸巾，加落清单', '纸巾'], ['帮我记一下要买牛奶', '牛奶'], ['加牛奶落购物单度', '牛奶'], ['将牛奶加落张单度', '牛奶'], ['寫低牛奶落清單度', '牛奶'], ['记到单子上牛奶', '牛奶']];
  for (const [text, item] of added) { const got = await say(text, { has: [] }); assert.deepEqual([got?.tool?.do, got?.tool?.items?.map(cn)], ['add', [cn(item)]], `${text} ${JSON.stringify(got)}`); }
  for (const text of ['购物清单上都有什么', '看看我要买啥', '我張list有咩呀']) assert.equal((await say(text, { has: [] }))?.tool?.do, 'show', text);
  const timers = [['十分钟后提我关火', 600], ['十分鐘後嗌我熄火', 600], ['同我較十分鐘', 600], ['同我較個十分鐘嘅鐘', 600], ['同我計時十分鐘', 600], ['半個鐘後提我', 1800], ['個半鐘後叫我', 5400], ['計時三個字', 900], ['三個字後叫我', 900], ['三个骨钟后提醒我', 2700], ['廿分鐘後嗌我', 1200], ['設個廿分鐘嘅計時器', 1200], ['给我掐个二十分钟的表', 1200]];
  for (const [text, seconds] of timers) { const got = await say(text, { has: [] }); assert.deepEqual([got?.tool?.do, got?.tool?.seconds], ['start', seconds], `${text} ${JSON.stringify(got)}`); }
  assert.equal((await say('同我計時十分鐘', { has: [] })).tool.label, '');
  for (const text of ['俾多五分鐘', '比多五分鐘']) assert.deepEqual([(await say(text, { has: ['timer'] }))?.tool?.do], ['add'], text);
  for (const text of ['熄咗個計時器', '熄咗個鐘', '熄咗佢']) assert.equal((await say(text, { has: ['timer'] }))?.tool?.do, 'stop', text);
  assert.equal((await say('下晝三點提我開會', { has: [] })).tool.clock, 900);
  assert.equal((await say('聽朝八點嗌我起身', { has: [] })).tool.kind, 'reminders');
  for (const text of ['遲啲提我交租']) assert.match((await say(text, { trad: true, has: [] })).reply, /什麼/u, text);
  assert.equal((await say('記低我架車停喺B2', { has: [] })).tool.do, 'keep');
  for (const text of ['你會唔會提我', '点解要十分钟后提我', '三个字怎么写']) assert.equal(await say(text, { has: [] }), null, text);
});

test('more time for a timer is never a new one; which timers there are; a timer keeps its name; a new list is its own', async () => {
  const running = { has: ['timer'] };
  for (const words of ['再加五分钟', '计时器再加五分钟', '计时器，再加五分钟', '加五分钟到计时器', '再给计时器五分钟', '把计时器的时间加五分钟']) for (const [text, trad] of both(words)) { const got = await say(text, { trad, ...running }); assert.deepEqual([got?.tool?.do, got?.tool?.seconds, got?.tool?.name], ['add', 300, undefined], `${text} ${JSON.stringify(got)}`); }
  for (const words of ['我有哪些计时器', '现在有几个计时器']) for (const [text, trad] of both(words)) assert.equal((await say(text, { trad, ...running }))?.tool?.do, 'show', text);
  for (const words of ['再定一个二十分钟的洗衣服计时器', '设一个洗衣服的二十分钟计时器']) for (const [text, trad] of both(words)) { const got = await say(text, { trad, ...running }); assert.deepEqual([got?.tool?.do, got?.tool?.seconds, cn(got?.tool?.label ?? '')], ['start', 1200, '洗衣服'], `${text} ${JSON.stringify(got)}`); }
  for (const words of ['新建一个旅行清单', '开个出差清单']) for (const [text, trad] of both(words)) for (const shown of [false, true]) { const got = await say(text, { trad, shown }); assert.deepEqual([got?.tool?.do, got?.tool?.items], ['start', []], `${text} ${JSON.stringify(got)}`); assert.match(cn(got.tool.title), /^(?:旅行|出差)清单$/u); }
});

test('going through a list shows the one that is there; the model writes none and no title loses its first word', async () => {
  const words = ['开始过清单', '开始过购物清单', '开始买东西清单', '我到超市了，开始买东西清单', '开始逐项念待办清单', '过一遍清单'];
  for (const word of words) for (const [text, trad] of both(word)) for (const shown of [false, true]) { const got = await say(text, { trad, shown }); assert.equal(got?.tool?.do, 'show', `${text} ${JSON.stringify(got)}`); }
  assert.equal((await say('開始逐項唸待辦清單', { trad: true })).tool.name, 'todo');
  assert.equal((await say('开始购物')).tool.do, 'show');
});

test('"六點九" is 6:45 in Cantonese wording, and asked back where the wording does not say', async () => {
  for (const text of ['六點九叫我起身', '六點九嗌我起身', '下晝六點九提我開會']) { const got = await say(text, { trad: true, has: [] }); assert.equal(got?.tool?.clock % 60, 45, `${text} ${JSON.stringify(got)}`); }
  for (const [text, trad] of both('六点九叫我')) { const got = await say(text, { trad, has: [] }); assert.ok(!got.tool && /45分/u.test(got.reply) && /9分/u.test(got.reply), `${text} ${JSON.stringify(got)}`); }
  assert.equal((await say('六点九分叫我', { has: [] })).tool.clock % 60, 9);
  assert.equal((await say('六点十分叫我', { has: [] })).tool.clock % 60, 10);
});

test('something to buy, said with "add it" or "write down", goes on the list', async () => {
  for (const [word, item] of [['记得要买猫砂，帮我列上去', '猫砂'], ['写低要买猫粮', '猫粮'], ['写下要买猫粮', '猫粮']]) for (const [text, trad] of both(word)) { const got = await say(text, { trad, has: [] }); assert.deepEqual([got?.tool?.do, got?.tool?.items?.map(cn)], ['add', [item]], `${text} ${JSON.stringify(got)}`); }
});

test('to stop a sound when nothing rings or runs is answered with that, not with "好的"', async () => {
  for (const [text, trad] of both('别响了，停掉')) { const got = await say(text, { trad, has: [] }); assert.match(cn(got.reply), /现在没有/u, `${text} ${JSON.stringify(got)}`); }
});

// Lengths of time ('s', in seconds) and times on a clock ('c', in minutes after twelve), in both scripts. null: not
// read here, so it is left to the model: never a wrong length.
const TIMES = [
  ['半小时后叫我', 's', 1800], ['半个小时后叫我', 's', 1800], ['半个钟头后叫我', 's', 1800], ['一个小时后叫我', 's', 3600], ['一小时后叫我', 's', 3600],
  ['一个半小时后叫我', 's', 5400], ['两个半小时后叫我', 's', 9000], ['两小时后叫我', 's', 7200], ['俩小时后叫我', 's', 7200], ['一小时二十分钟后叫我', 's', 4800],
  ['一刻钟后叫我', 's', 900], ['三刻钟后叫我', 's', 2700], ['半分钟后叫我', 's', 30], ['两分半后叫我', 's', 150], ['两分钟半后叫我', 's', 150],
  ['十分钟后叫我', 's', 600], ['四十五分钟后叫我', 's', 2700], ['90秒后叫我', 's', 90], ['一分三十秒后叫我', 's', 90], ['1.5小时后叫我', 's', 5400],
  ['定个半小时的计时器', 's', 1800], ['定个半小时的闹钟', 's', 1800], ['过个半小时叫我', 's', 1800], ['设个半小时的计时器', 's', 1800], ['来个半小时的倒计时', 's', 1800],
  ['定个一个半小时的计时器', 's', 5400], ['定一个半小时的计时器', 's', 5400], ['定个半钟头的计时器', 's', 1800], ['过个半钟头叫我', 's', 1800], ['定个十分钟的计时器', 's', 600],
  ['定个一刻钟的计时器', 's', 900], ['设一个两个半小时的计时器', 's', 9000], ['计时半小时', 's', 1800], ['计时一个半小时', 's', 5400], ['定个三分半的计时器', 's', 210],
  ['一个半钟后叫我', 's', 5400], ['一个半钟头后叫我', 's', 5400], ['个半钟后叫我', 's', 5400], ['个半钟头后叫我', 's', 5400], ['两个半钟后叫我', 's', 9000],
  ['个半钟之后嗌我', 's', 5400], ['半粒钟后叫我', null], ['一粒钟后叫我', null], ['粒半钟后叫我', null], ['半个钟后嗌我', 's', 1800],
  ['三个字后叫我', 's', 900], ['一个字后叫我', 's', 300], ['两个骨后叫我', 's', 1800], ['定个半钟', 's', 1800], ['十个字后嗌我', 's', 3000],
  ['九点半叫我', 'c', 570], ['两点叫我', 'c', 120], ['两点半叫我', 'c', 150], ['三点一刻叫我', 'c', 195], ['三点三刻叫我', 'c', 225],
  ['六点十分叫我', 'c', 370], ['六点九嗌我', 'c', 405], ['两点三个字叫我', 'c', 135], ['十二点叫我', 'c', 0], ['十一点四十五分叫我', 'c', 705],
  ['五点五分叫我', 'c', 305], ['七点零五分叫我', 'c', 425], ['8:30叫我', 'c', 510], ['四点踏九嗌我', null], ['九点搭六嗌我', null],
];

test('lengths of time and clock times are read right, or not at all', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 23, 9, 0).getTime() }); // at nine every time here is still to come by daylight
  const wrong = [];
  for (const [words, kind, value] of TIMES) for (const [text, trad] of both(words)) {
    const tool = (await say(text, { trad, has: [] }))?.tool;
    const got = tool?.do !== 'start' ? 'null' : tool.clock !== undefined ? `c ${tool.clock % 720}` : `s ${tool.seconds}`;
    if (got !== (kind ? `${kind} ${value}` : 'null')) wrong.push(`${text}: ${got}`);
  }
  assert.deepEqual(wrong, []);
});

test('emptying a named list empties that one and says which', async () => {
  for (const [add, clear, name] of [['把牛奶加到购物清单', '清空购物清单', 'shopping'], ['把回邮件加到待办清单', '清空待办清单', 'todo']]) {
    for (const [text, trad] of both(add)) assert.equal((await say(text, { trad, has: [] }))?.tool?.name, name, text);
    for (const [text, trad] of both(clear)) {
      const got = await say(text, { trad });
      assert.equal(got?.tool?.name, name, text);
      assert.ok(cn(got.reply).includes(clear.slice(2)), `${text} ${got.reply}`);
    }
  }
  const { default: list } = await import('../glasses/list.js');
  const glasses = list.create({ open: () => true, tell() {}, now: () => 1 });
  glasses.take({ kind: 'list', do: 'add', name: 'shopping', items: ['牛奶'], lang: 'zh' });
  glasses.take({ kind: 'list', do: 'add', name: 'todo', items: ['回邮件'], lang: 'zh' });
  glasses.take({ kind: 'list', do: 'change', clear: true, name: 'shopping', lang: 'zh' });
  glasses.take({ kind: 'list', do: 'show', name: 'todo', lang: 'zh' });
  assert.match(glasses.screen().join('\n'), /回邮件/u);
});

test('moving a kept reminder offers it at the new time, or says that nothing was changed', async () => {
  const file = path.join(folder, 'reminders.json');
  fs.writeFileSync(file, JSON.stringify({ items: [{ id: 'aa', at: Date.now() + 3 * 864e5, label: '取快递' }] }));
  for (const [text, trad] of [...both('把取快递的提醒改到四点'), ['move the 取快递 reminder to four', false]]) {
    const got = await say(text, { trad });
    assert.equal(got?.by, 'reminders', text);
    assert.equal(got.tool?.do, 'set', `${text} ${got.reply}`);
    assert.match(got.tool.text, /16:00\n取/u, text);
  }
  for (const [text, trad] of both('把买票的提醒改到四点')) {
    const got = await say(text, { trad });
    assert.equal(got?.by, 'reminders', text);
    assert.equal(got.tool, undefined, text);
  }
  fs.rmSync(file);
});

test('"add a task" adds a line to the to-do list', async () => {
  for (const [text, trad] of both('加一个任务给老板回邮件')) {
    const tool = (await say(text, { trad }))?.tool;
    assert.equal(tool?.name, 'todo', text);
    assert.deepEqual(tool.items, [(trad ? tw : cn)('给老板回邮件')], text);
  }
});

test('"add five minutes" to the timer: the word for a timer is not taken for its name', async () => {
  const { timerRequest } = await import('../features/timers.mjs');
  for (const text of ['给计时器加5分钟', '给计时器加五分钟', '给闹钟加5分钟']) {
    const tool = timerRequest(text);
    assert.deepEqual([tool?.do, tool?.name], ['add', undefined], text);
  }
});

test('a travel list does not take the shopping list away: emptying that one asks first, and only that one', async () => {
  const { default: list } = await import('../glasses/list.js');
  const glasses = list.create({ open: () => true, tell() {}, now: () => 1 });
  const shown = () => glasses.screen().join('\n');
  glasses.take({ kind: 'list', do: 'add', name: 'shopping', items: ['牛奶', '鸡蛋'], lang: 'zh' });
  glasses.take({ kind: 'list', do: 'start', title: '旅行清单', items: [], lang: 'zh' });
  assert.match(shown(), /撤销/u);
  const got = await say('清空购物清单');
  assert.equal(got.tool.ask, true);
  glasses.take({ ...got.tool, lang: 'zh' });
  assert.match(shown(), /要删除购物清单吗/u);
  glasses.take({ kind: 'list', do: 'yes', lang: 'zh' });
  assert.equal(glasses.about().title, '购物清单');
  assert.deepEqual(glasses.about().items, []);
  const other = list.create({ open: () => true, tell() {}, now: () => 1 });
  other.take({ kind: 'list', do: 'start', title: '旅行清单', items: ['雨伞'], lang: 'zh' });
  other.take({ kind: 'list', do: 'change', clear: true, name: 'shopping', ask: true, lang: 'zh' });
  assert.equal(other.about().items.length, 1);
});

test('a line comes off the travel list by its name', async () => {
  for (const words of ['删掉旅行清单里的雨伞', '把雨伞从旅行清单里删掉']) for (const [text, trad] of both(words)) {
    const got = await say(text, { trad, shown: true });
    assert.deepEqual(got?.tool?.off, [(trad ? tw : cn)('雨伞')], `${text} ${JSON.stringify(got)}`);
  }
});

test('a list that is named is that list, also with the to-do list shown', async () => {
  const todo = { kind: 'list', title: '待办清单', items: [{ text: '洗车' }] };
  for (const [words, name] of [['显示购物清单', 'shopping'], ['打开购物清单', 'shopping'], ['购物清单上有什么', 'shopping'], ['我的购物清单上有什么', 'shopping']]) for (const [text, trad] of both(words)) assert.equal((await say(text, { trad, shown: todo }))?.tool?.name, name, text);
  for (const [text, trad] of both('清空购物清单')) { const { tool } = await say(text, { trad, shown: todo }); assert.deepEqual([tool.clear, tool.name, tool.off], [true, 'shopping', undefined], text); }
  for (const [text, trad] of both('把雨伞加到旅行清单')) for (const shown of [false, todo]) assert.equal((await say(text, { trad, shown }))?.tool?.name, 'packing', text);
  const { listType } = await import('../glasses/list.js');
  for (const title of ['旅行清单', '旅行清單', '行李清单']) assert.equal(listType(title), 'packing', title);
});

test('notes off: moving a reminder of today does not say that it will not ring', async () => {
  fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: false, items: [] }));
  const reminders = (await import('../features/reminders.mjs')).default;
  for (const [zh, lang] of [[true, 'zh'], [true, 'zh-Hant']]) {
    const got = await reminders.run({ do: 'move', found: [] }, { zh, lang, folder, turn: 1, timers: [{ label: '取快递', seconds: 60 }] });
    assert.match(got.reply, /时间不能改|時間不能改/u);
    assert.doesNotMatch(got.reply, /不会响起|不會響起/u);
  }
});
test('"还要买面包" adds 面包 to the shopping list, with the list just used or not', async () => {
  const { follow, noteThing, forgetThread } = await import('../features/thread.mjs');
  const spoken = (text) => { forgetThread(); noteThing({ tools: [{ kind: 'list', do: 'add', name: 'shopping', items: ['鸡蛋'] }] }, { zh: true, text: '把鸡蛋加到购物清单里' }); return follow(text, { zh: true, text })?.say; };
  for (const [text, trad] of [['还要买面包', false], ['還要買麵包', true]]) {
    assert.deepEqual((await say(text, { trad, has: [] }))?.tool?.items, [trad ? '麵包' : '面包'], text);
    assert.equal(spoken(text), `把${trad ? '麵包' : '面包'}加到购物清单里`, text);
  }
  for (const [text, trad] of both('再买两个鸡蛋')) assert.equal((await say(text, { trad, has: [] }))?.tool?.items?.length, 1, text);
  assert.equal(spoken('还要牛奶'), '把牛奶加到清单里');
  forgetThread();
  for (const words of ['还要买房子首付很难', '还要买什么？', '他还要买车', '还要买车']) for (const [text, trad] of both(words)) assert.equal(await say(text, { trad, has: [] }), null, text);
  for (const words of ['还要买房子首付很难', '还要买什么？', '他还要买车']) for (const [text] of both(words)) assert.equal(spoken(text), undefined, text);
  forgetThread();
});

test('"还要买点面包": 点 says "some" and is no part of the thing', async () => {
  for (const [words, item] of [['还要买点面包', '面包'], ['还要买一点儿面包', '面包'], ['还要买些鸡蛋', '鸡蛋']]) for (const [text, trad] of both(words)) assert.deepEqual((await say(text, { trad, has: [] }))?.tool?.items?.map(cn), [item], text);
});

test('a task said to be done is ticked: 交电费做完了, and 电费交了 for the line 交电费', async () => {
  const todo = { kind: 'list', title: '待办清单', items: [{ text: '交电费' }, { text: '写报告' }, { text: '洗车' }] };
  for (const [words, line] of [['交电费做完了', '交电费'], ['交电费做好了', '交电费'], ['交电费办好了', '交电费'], ['电费交了', '交电费'], ['电费已经交了', '交电费'], ['报告写完了', '写报告'], ['车洗好了', '洗车']])
    for (const [text, trad] of both(words)) assert.deepEqual((await say(text, { trad, shown: todo }))?.tool?.tick?.map(cn), [line], text);
  for (const words of ['交电费做完了吗', '交电费还没做完', '电费交了吗', '电费还没交', '电费快交了', '电费该交了', '房租交了', '电费交了多少']) for (const [text, trad] of both(words)) assert.equal((await say(text, { trad, shown: todo }))?.tool?.tick, undefined, text);
});

test('a travel list that is named is the one shown', async () => {
  const shopping = { kind: 'list', title: '购物清单', items: [{ text: '牛奶' }] };
  for (const words of ['看看旅行清单', '打开旅行清单', '旅行清单上有什么']) for (const [text, trad] of both(words)) for (const shown of [false, shopping]) assert.equal((await say(text, { trad, shown }))?.tool?.name, 'packing', `${text} ${shown ? 'shown' : ''}`);
});
