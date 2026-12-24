// What CanUEven says about "undo" is true, by family: each with about twenty sentences, half of them ones that must change
// nothing. Said to the real server, with the real timer and list of the glasses and a stand-in model.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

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
