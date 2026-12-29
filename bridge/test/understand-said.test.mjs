// What CanUEven says about "undo" is true, by family: each with about twenty sentences, half of them ones that must change
// nothing. Said to the real server, with the real timer and list of the glasses and a stand-in model.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';
import { FEATURES } from '../features/index.mjs';
import { appWish } from '../features/glassapps.mjs';
import builder from '../features/builder.mjs';
import { together } from '../builder/together.mjs';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default];
let w;
const ends = [];
before(async () => { w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' }); });
after(async () => { for (const end of ends) await end(); });

/** Says one after the other on a page of its own: { reply (to the last), lines: on the list, timers: how many, asks: a tap is waited for }. */
async function session(...said) {
  let time = Date.now();
  const tools = makeTools({ draw() {}, kinds, now: () => time, post: async () => ({}) });
  await w.post('reset', {});
  let got;
  for (const text of said) {
    time += 1000;
    tools.away();
    got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
    if (got.tool) tools.take(got.tool);
  }
  const asks = got.tool?.ask === true;
  tools.away(); tools.take({ kind: 'list', do: 'show', lang: 'en' });      // the list as it is, whatever was answered over it
  return { reply: got.reply, asks, lines: tools.about?.items?.map((i) => i.text) ?? [], timers: tools.timers.length };
}

const TWO = ['add milk to my list', 'add pie to my list'], ER = ['添加牛奶到清单', '添加面包到清单'];
const BOTH = 'add milk and eggs to my list', ZH_BOTH = '添加牛奶和鸡蛋到清单';

// ---- what takes nothing back leaves what was done for "undo" ------------------------------------
test('after "that is not what I said", "undo" takes back what that sentence did', async () => {
  for (const [wrong, undo] of [['that is not what I said', 'undo that'], ["that's not what i said", 'undo'], ['no, that is not what I meant', 'take that back'], ["I didn't say that", 'undo'], ['you misheard me', 'put it back']]) {
    const got = await session(...TWO, wrong, undo);
    assert.deepEqual(got.lines, ['milk'], `${wrong} / ${undo}: ${got.reply}`);
  }
  for (const [wrong, undo] of [['我没这么说', '撤销'], ['听错了', '撤回']]) {
    const got = await session(...ER, wrong, undo);
    assert.deepEqual(got.lines, ['牛奶'], `${wrong} / ${undo}: ${got.reply}`);
  }
});

test('after "scratch that" and its like, "say: undo" holds', async () => {
  for (const [off, undo] of [['scratch that', 'undo'], ['cancel that', 'take that back'], ['oh scratch that', 'put it back'], ['forget that', 'undo that']]) {
    const told = await session(BOTH, off);
    assert.deepEqual([told.lines, told.reply], [['milk', 'eggs'], 'Nothing was changed. To take it back, say: undo.'], off);
    const got = await session(BOTH, off, undo);
    assert.deepEqual(got.lines, [], `${off} / ${undo}: ${got.reply}`);
  }
  for (const [off, undo] of [['取消', '撤销'], ['never mind', 'undo'], ['算了', '撤回'], ['scratch that', 'scratch that']]) {
    const zh = /\p{Script=Han}/u.test(off), got = await session(zh ? ZH_BOTH : BOTH, off, ...(off === undo ? [undo, 'undo'] : [undo]));
    assert.deepEqual(got.lines, [], `${off} / ${undo}: ${got.reply}`);
  }
});

test('nothing older, and nothing that was not done, is taken back by it', async () => {
  for (const said of [
    [BOTH, 'what is two and two', 'that is not what I said', 'undo that'],
    [BOTH, 'what is two and two', 'no, that is not what I meant', 'undo'],
    [BOTH, 'what is two and two', 'scratch that', 'undo'],
    [BOTH, 'show my list', 'scratch that', 'undo'],
    [BOTH, 'what is two and two', 'never mind', 'undo'],
    [BOTH, 'tell me a joke', 'undo'],
    [BOTH, 'that is not what I said'],
    [BOTH, 'never mind'],
    [BOTH, 'scratch that', 'tell me a joke', 'undo'],
    [BOTH, 'that is not what I said', 'tell me a joke', 'undo that'],
  ]) {
    const got = await session(...said);
    assert.deepEqual(got.lines, ['milk', 'eggs'], `${said.join(' / ')}: ${got.reply}`);
  }
  // taken back once: the same words again bring nothing back
  for (const said of [[...TWO, 'that is not what I said', 'undo', 'undo'], [...TWO, 'that is not what I said', 'undo', 'that is not what I said', 'undo']]) {
    const got = await session(...said);
    assert.deepEqual(got.lines, ['milk'], `${said.join(' / ')}: ${got.reply}`);
  }
  // a timer that the misheard sentence started is gone already: "undo" does not start it again
  for (const said of [['set a timer for five minutes', 'that is not what I said', 'undo that'], ['定个五分钟的计时器', '我没这么说', '撤销']]) {
    const got = await session(...said);
    assert.equal(got.timers, 0, `${said.join(' / ')}: ${got.reply}`);
  }
});

// ---- "say: undo" is said only where "undo" then brings something ----------------------------------
test('"scratch that" after an order that changed nothing offers no "undo"', async () => {
  for (const [said, off] of [[['add milk to my list', 'take the eggs off'], 'scratch that'], [['add milk to my list', 'add milk to my list'], 'cancel that'], [['add milk to my list', 'show my list'], 'scratch that'],
    [['add milk to my list', 'remove the bread'], 'forget that'], [['add milk to my list', 'take the jam off', 'scratch that'], 'scratch that'],
    [['添加牛奶到清单', '把鸡蛋去掉'], '取消'], [['添加牛奶到清单', '添加牛奶到清单'], '取消']]) {
    const zh = /\p{Script=Han}/u.test(off), got = await session(...said, off);
    assert.deepEqual([got.reply, got.lines], zh ? ['什么都没有改。', ['牛奶']] : ['Nothing was changed.', ['milk']], `${said.join(' / ')} / ${off}`);
    const then = await session(...said, off, zh ? '撤销' : 'undo');
    assert.deepEqual(then.lines, zh ? ['牛奶'] : ['milk'], `${said.join(' / ')} / ${off} / undo: ${then.reply}`);
  }
});

test('and where lines can be brought back, "undo" brings them or offers them', async () => {
  for (const [said, lines] of [
    [[BOTH, 'take the eggs off', 'scratch that', 'undo'], ['milk', 'eggs']],
    [[BOTH, 'got the eggs', 'cancel that', 'undo'], ['milk', 'eggs']],
    [[ZH_BOTH, '把鸡蛋去掉', '取消', '撤销'], ['牛奶', '鸡蛋']],
  ]) {
    const got = await session(...said);
    assert.deepEqual(got.lines, lines, `${said.join(' / ')}: ${got.reply}`);
  }
  // said twice, the second time changed nothing: what the first took off is offered back, by a tap
  for (const said of [['take the eggs off', 'take the eggs off', 'undo'], ['take the eggs off', 'take the eggs off', 'undo that'], ['remove eggs', 'remove eggs', 'undo'], ['take the eggs off', 'take the eggs off', 'scratch that', 'undo']]) {
    const got = await session(BOTH, ...said);
    assert.deepEqual([got.asks, got.lines], [true, ['milk']], `${said.join(' / ')}: ${got.reply}`);
  }
  for (const off of ['scratch that', 'cancel that']) {
    const got = await session(BOTH, 'take the eggs off', 'take the eggs off', off);
    assert.equal(got.reply, 'Nothing was changed. To take it back, say: undo.', off);
  }
});

// ---- an app is called by the first words of its name, when "app" is said --------------------------
const APPS = ['Push-Up Counter', 'Tea Timer', 'Tea Notes', 'Last Time', 'Green Garden Log', 'Day Board'].map((name, i) => ({ id: `${i}`, name }));
APPS.push({ id: 'zh1', name: '俯卧撑计数器' }, { id: 'zh2', name: '喝水记录' }, { id: 'zh3', name: '喝水提醒' });
const wish = (said, heard = true) => { const got = appWish(said, APPS, { heard }); return got && `${got.do} ${got.app?.name ?? got.apps?.map((a) => a.name).join(' / ') ?? ''}`.trim(); };

test('"the push-up app" is Push-Up Counter, when no other app has those words', () => {
  for (const [said, want] of [['open my push-up app', 'open Push-Up Counter'], ['open the push up app', 'open Push-Up Counter'], ['Open the pushup app.', 'open Push-Up Counter'], ['can you open the push-up app please', 'open Push-Up Counter'],
    ['delete the push-up app', 'delete Push-Up Counter'], ['remove my green garden app', 'delete Green Garden Log'], ['close the push-up app', 'close Push-Up Counter'], ['open app green garden', 'open Green Garden Log'],
    ['打开俯卧撑应用', 'open 俯卧撑计数器'], ['删除俯卧撑应用', 'delete 俯卧撑计数器'], ['把俯卧撑应用删掉', 'delete 俯卧撑计数器']]) {
    assert.equal(wish(said), want, said);
    assert.equal(wish(said, false), want, `typed: ${said}`);
  }
});

// "Make me an app that counts my push-ups", the first example of the README, makes the app Push-Ups
test('"the push-up app" is Push-Ups too: one or many of a thing is the same name', () => {
  const apps = ['Push-Ups', 'My Habits', 'New Recipes', 'Chess Clock'].map((name, i) => ({ id: `${i}`, name })), says = (said) => { const got = appWish(said, apps); return got && `${got.do} ${got.app?.name ?? ''}`.trim(); };
  for (const [said, want] of [['open my push-up app', 'open Push-Ups'], ['Delete the push-up app', 'delete Push-Ups'], ['please delete my pushup app', 'delete Push-Ups'], ['open the push-ups app', 'open Push-Ups'], ['open the habit app', 'open My Habits'], ['open the chess app', 'open Chess Clock'], ['open the push up app', 'open Push-Ups'],
    ['open the news app', 'none'], ['delete the news app', 'none'], ['do not delete the push-up app', null], ['did I delete the push-up app?', null], ['how do I delete the push-up app?', null], ['my push-up app broke yesterday', null]]) assert.equal(says(said), want, said);
});

test('"the note app" is Notes, also beside an app that has the word in a longer name', () => {
  const apps = ['Tea Notes', 'Notes', 'Work', 'Work Time'].map((name, i) => ({ id: `${i}`, name }));
  for (const [said, want] of [['open the note app', 'open Notes'], ['delete the note app', 'delete Notes'], ['open the works app', 'open Work'], ['delete the tea app', 'delete Tea Notes']]) { const got = appWish(said, apps); assert.equal(`${got?.do} ${got?.app?.name}`, want, said); }
});

test('an unclear part of a name opens no app and deletes none: what fits is offered', () => {
  for (const [said, want] of [['delete the tea app', 'part Tea Timer / Tea Notes'], ['删除喝水应用', 'part 喝水记录 / 喝水提醒'], ['delete the counter app', 'part Push-Up Counter'], ['open the counter app', 'near Push-Up Counter'], ['delete the garden app', 'part Green Garden Log'],
    ['删掉俯卧撑', 'part 俯卧撑计数器'], ['打开俯卧撑', 'near 俯卧撑计数器']]) { const got = appWish(said, APPS); assert.equal(got?.do === 'several' && `${got.what} ${got.apps.map((a) => a.name).join(' / ')}`, want, said); }
  // common words stay what they are, and so does a word with no "app" that begins an app that came along
  for (const said of ['delete the timer', 'open the list', 'open my day', '删掉喝水', '不要删掉俯卧撑']) assert.equal(appWish(said, APPS), null, said);
  assert.equal(appWish('删掉两小时', [{ id: 'two-hour-plan', name: 'Time Plan', zh: { name: '两小时计划' }, included: true }]), null);
  // two begin so: opening asks which, deleting takes neither
  assert.equal(wish('open the tea app'), 'several Tea Timer / Tea Notes');
  assert.equal(wish('打开喝水应用'), 'several 喝水记录 / 喝水提醒');
  for (const said of ['delete the tea app', '删除喝水应用', 'delete the push app', 'delete the counter app', 'delete the garden app', 'delete the last app', 'delete the all app', 'delete the pizza app', 'open the counter app', 'open the last app',
    '删除计数应用', '删除计数器应用']) {
    const got = appWish(said, APPS, { heard: true });
    assert.equal(got?.app, undefined, `${said}: ${JSON.stringify(got)}`);
  }
  // without the word "app" it is not surely an app
  for (const said of ['delete push-up', 'remove the push-ups', 'delete tea', '删除俯卧撑', 'open an app store']) assert.equal(appWish(said, APPS, { heard: true })?.app, undefined, said);
});

test('deleting by part of a name asks with the whole name first, as ever', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'understand-said-'));
  try {
    const feature = FEATURES.find((f) => f.name === 'app'), app = { id: 'p1', name: 'Push-Up Counter' };
    const got = await feature.run({ do: 'delete', app }, { appsFolder: folder, folder, lang: 'en', zh: false, script: async (t) => t });
    assert.equal(got.reply, 'Delete "Push-Up Counter"? Tap on the glasses to do it.');
    assert.equal(got.tool.do, 'delete');
    assert.ok(got.tool.ticket);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});

// ---- an app closed by saying so is said to be closed ---------------------------------------------
test('"close the app" over an answer says that the app is closed', async () => {
  const names = [{ id: 'a1', name: 'Push-Ups' }], folder = fs.mkdtempSync(path.join(os.tmpdir(), 'understand-said-'));
  const maker = { answering: () => '', jobs: () => [], job: () => null, names: () => names, current: () => ({ id: '', open: false }), news: () => ({}), passed() {}, look() {}, expect() {}, waits: () => 0, marked: () => false, recipeChange: () => null, canUndo: () => false };
  const ask = async (text, about) => {
    const zh = /\p{Script=Han}/u.test(text), ctx = { maker, lang: zh ? 'zh' : 'en', zh, tools: true, text, about, features: [], appsFolder: folder, folder, cfg: { builder: { provider: { cloud: false } } }, script: async (t) => t };
    const got = await builder.match(text, ctx);
    return got ? (await builder.run(got, ctx)).reply : null;
  };
  try {
    for (const about of [null, { kind: 'app', id: 'a1' }]) {
      for (const [said, want] of [['close the app', 'Push-Ups is closed.'], ['ok, quit the app', 'Push-Ups is closed.'], ['关掉应用', '“Push-Ups”已关闭。'], ['关闭这个应用', '“Push-Ups”已关闭。']]) {
        together.start('a1');
        assert.equal(await ask(said, about), want, said);
        assert.equal(together.of('a1'), false, `${said}: the app is no longer the subject`);
      }
    }
    // about the app, but not closing it: still "Kept.", and how to open it again
    together.start('a1');
    assert.equal(await ask("that's it", null), 'Kept. Say "open Push-Ups" any time.');
    // not about closing the app at all: nothing is said to be closed
    for (const said of ['close it', 'go home', 'close the window', 'close the appointment', 'do not close the app', 'how do I close the app', 'did you close the app', '怎么关掉应用', '别关掉应用', '关掉灯']) {
      together.start('a1');
      assert.doesNotMatch(String(await ask(said, null)), /closed|Kept|关闭。|保留/, said);
    }
  } finally { together.end(); fs.rmSync(folder, { recursive: true, force: true }); }
});
