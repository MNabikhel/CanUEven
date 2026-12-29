// Everyday sentences about shopping and to-do lists, by family. In each family about half must change
// nothing: questions, refusals, talk to other people, what already happened.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { noteThing } from '../features/thread.mjs';
import listTool from '../glasses/list.js';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'understand-list-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));

// lines: what is on the list on the display; behind: a list is there, but not on the display;
// held: a list kept from before Work IQ went off is on the display; last: what was last done to the list
async function say(text, { lines = null, done = [], behind = false, held = false, last = null } = {}) {
  const zh = /[\u3400-\u9fff]/u.test(text);
  let about = lines && { kind: 'list', title: zh ? '清单' : 'List', at: 0, items: lines.map((t) => ({ text: t, done: done.includes(t) })) };
  if (held) about = { kind: 'list', held: true, title: '', at: 0, items: [] };
  if (about && last) about.last = { kind: 'list', at: Date.now(), ...last };
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, here: true, tools: true, typed: false,
    about, has: about || behind ? ['list'] : [], mark: '', zone: 'UTC', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE', last: null, lastDeed: last ? { at: Date.now(), kinds: ['list'] } : null };
  ctx.later = (extra) => ({ ...ctx, ...extra });
  const hit = await featureFor(text, ctx);
  return hit ? hit.feature.run(hit.asked, ctx) : null;
}
/** The tool that would change a list, or null: showing it changes nothing, nor does a question that waits for a tap. */
const changed = (got) => (got?.tool?.kind === 'list' && got.tool.do !== 'show' ? got.tool : null);
const same = async (all, opts) => { for (const words of all) assert.equal(changed(await say(words, opts)), null, words); };

// ---- "oh and we need lemons too", after an order for a list that is not on the display ----
const ordered = () => noteThing({ feature: 'basics', tools: [{ kind: 'list', do: 'add', items: ['milk'] }] }, { about: null, has: [] });

test('after an order for a list, "and ... too" adds the thing and not the words around it', async () => {
  for (const [words, item] of [
    ['oh and we need lemons too', 'lemons'], ['and we should get lemons too', 'lemons'], ['and we want lemons too', 'lemons'], ['and we also need to grab lemons too', 'lemons'],
    ['and we could do with lemons too', 'lemons'], ['and we have to buy lemons too', 'lemons'], ['oh and get lemons too', 'lemons'], ['and grab some lemons too', 'lemons'],
    ['oh and we need a ladder too', 'ladder'], ['oh and call mum too', 'call mum'], ['oh lemons too', 'lemons'], ['also lemons', 'lemons'], ['and some lemons as well', 'lemons'],
    ['哦对了还要柠檬', '柠檬'], ['我们还要买柠檬', '柠檬'], ['还有柠檬也要', '柠檬'], ['对了还要鸡蛋', '鸡蛋'], ['另外还要鸡蛋', '鸡蛋'],
  ]) {
    ordered();
    assert.deepEqual((await say(words, { behind: true }))?.tool?.items, [item], words);
  }
});

test('after an order for a list, talk that begins with "and" adds nothing', async () => {
  for (const words of [
    'and they need lemons too', 'and we saw lemons too', 'and we had lemons too', "and we don't need lemons too", 'and we need to talk too', 'and we need to leave too',
    'and the kids too', 'oh and mum too', 'and we were there too', 'and she wants lemons too', 'and we need a break too', 'and he got lemons too', 'and it is raining too',
    'oh and that was nice too', 'and we bought lemons too', 'and do we need lemons too?', '还要我去开会', '他们还要柠檬', '还要再等等', '还要你帮忙',
  ]) {
    ordered();
    assert.equal(changed(await say(words, { behind: true })), null, words);
  }
});

// ---- 加一个任务…… / "add a task: ..." ----
test('adding a task is said in many ways, and only the task goes on the to-do list', async () => {
  for (const opts of [{ behind: true }, { lines: ['milk'] }]) {
    for (const [words, task] of [
      ['加一个任务给老板回邮件', '给老板回邮件'], ['再加一个任务给老板回邮件', '给老板回邮件'], ['还要加个任务给老板回邮件', '给老板回邮件'], ['也加一个任务给妈妈打电话', '给妈妈打电话'],
      ['添加任务：交电费', '交电费'], ['记一个任务给老板回邮件', '给老板回邮件'], ['对了，再加个任务交电费', '交电费'],
      ['add a task to email the boss', 'email the boss'], ['add a task: pay the rent', 'pay the rent'], ['new task: call mum', 'call mum'],
      ['oh and add a task to pay the bill too', 'pay the bill'], ['add a to-do to book the flights', 'book the flights'], ['add another task, water the plants', 'water the plants'],
    ]) {
      const got = changed(await say(words, opts));
      assert.deepEqual([got?.do, got?.name, got?.items], ['add', 'todo', [task]], `${words} ${JSON.stringify(got)}`);
    }
  }
});

test('a question, a refusal or a remark about a task adds no line', async () => {
  for (const opts of [{ behind: true }, { lines: ['milk'] }]) {
    await same([
      '怎么加一个任务', '加一个任务吗', '不要加任务', '别再加任务了', '昨天加了一个任务', '他说要加一个任务', '添加任务栏', '再加一个任务管理功能', '加一个任务算了', '还要加任务吗',
      'how do I add a task', 'did you add a task?', "don't add a task", 'I added a task to email the boss', 'she wants to add a task to the plan', 'can I add a task?',
      'add a task to my calendar', 'add a task bar to the app', 'they added a task yesterday', 'add a task',
    ], opts);
  }
});

// ---- 交电费做完了 ----
const TODOS = ['交电费', '给老板回邮件', 'call the bank', 'pay the electricity bill', 'email the school'];
test('a task that is said to be done is ticked', async () => {
  for (const [words, line] of [
    ['交电费做完了', '交电费'], ['交电费做好了', '交电费'], ['交电费办完了', '交电费'], ['交了电费', '交电费'], ['我交了电费', '交电费'], ['回邮件做完了', '给老板回邮件'], ['给老板回了邮件', '给老板回邮件'],
    ['I paid the electricity bill', 'pay the electricity bill'], ["we've paid the electricity bill", 'pay the electricity bill'], ['I called the bank', 'call the bank'],
    ['I just called the bank', 'call the bank'], ['already emailed the school', 'email the school'], ['oh and I emailed the school too', 'email the school'],
  ]) assert.deepEqual(changed(await say(words, { lines: TODOS }))?.tick, [line], words);
});

test('what is not done, asked, or about something else ticks nothing', async () => {
  await same([
    '交电费做完了吗', '交电费做完了没有？', '交电费还没做完', '没交电费', '别交了电费', '昨天他交了电费', '交电费做完了才能走', '作业做完了', '做了鸡蛋', '交电费了',
    'did you call the bank?', 'have I paid the electricity bill', "I didn't call the bank", 'I never emailed the school', 'I called the bank yesterday and they were rude',
    'she called the bank', 'I should have called the bank', 'I paid for lunch', 'call the bank when you can, I said', 'I will call the bank',
  ], { lines: TODOS });
});

// ---- "put the eggs back on the list" ----
test('"put ... back on the list" puts it on the list', async () => {
  for (const opts of [{ lines: ['milk'] }, { behind: true }, {}]) {
    for (const [words, item] of [
      ['put the eggs back on the list', 'eggs'], ['put eggs back on my list', 'eggs'], ['add the eggs back to the list', 'eggs'], ['oh, put the eggs back on the list', 'eggs'],
      ['stick the milk back on my shopping list', 'milk'], ['把鸡蛋放回清单', '鸡蛋'], ['把鸡蛋加回购物清单', '鸡蛋'],
    ]) {
      const got = changed(await say(words, opts));
      assert.deepEqual(got?.items ?? got?.add, [item], `${words} ${JSON.stringify(opts)} ${JSON.stringify(got)}`);
    }
  }
  const off = { lines: ['milk'], last: { did: 'off', label: 'eggs' } };
  for (const [words, item] of [['put the eggs back', 'eggs'], ['add the eggs back', 'eggs'], ['鸡蛋加回去', '鸡蛋']]) {
    const got = changed(await say(words, words === '鸡蛋加回去' ? { ...off, last: { did: 'off', label: '鸡蛋' } } : off));
    assert.ok((got?.items ?? got?.add)?.includes(item) || got?.do === 'undo', `${words} ${JSON.stringify(got)}`);
  }
});

test('putting something back somewhere else changes nothing', async () => {
  await same([
    'put the eggs back in the fridge', 'put the milk back', 'put the eggs back on the shelf', 'did you put the eggs back on the list?', "don't put the eggs back on the list",
    'I put the eggs back on the shelf', 'should I put the eggs back on the list', 'can the eggs go back on the list?', 'he said to put eggs back on the list', 'why are the eggs back on the list',
    '别把鸡蛋放回清单', '把鸡蛋放回冰箱', '鸡蛋放回去了吗', '把鸡蛋放回去', 'get back on the list', 'put your name back on the list?',
  ], { lines: ['milk'], last: { did: 'add', label: 'milk' } });
});

// ---- 不清了，撤销 ----
const cleared = { lines: [], last: { did: 'off', label: 'milk, eggs' } };
test('a change of mind said before "undo" still undoes', async () => {
  for (const words of [
    '不清了，撤销', '不清了撤销', '别清了，恢复', '算了，撤销', '不删了，撤销', '不要清空，撤销', 'never mind, undo', "don't clear it, undo", "no don't delete it, undo that",
    'keep it, undo', 'on second thoughts, undo that', 'put them all back', 'bring it all back',
  ]) assert.equal(changed(await say(words, cleared))?.do, 'undo', words);
});

test('a change of mind without "undo", or "undo" talked about, changes nothing', async () => {
  await same([
    '不清了', '别清了', '撤销吗', '不要撤销', '别撤销', '怎么撤销', '清了就不能撤销了', 'never mind', "don't undo", "don't clear it", 'did you undo it?', 'how do I undo',
    'I cannot undo what I said', 'keep it', 'no do not undo', "he said don't clear it and then undo", 'put them all back in the box', 'undo your coat button',
  ], cleared);
});

// ---- "add bread" with no list yet ----
test('with no list anywhere, "add bread" and "remove milk" say that there is none and how to start one', async () => {
  for (const words of ['add bread', 'oh, and add bread too', 'also add some eggs', 'add milk and eggs', '加面包', '添加鸡蛋']) {
    const got = await say(words);
    assert.match(got?.reply ?? '', /There is no list yet|还没有清单/, words);
    assert.match(got.reply, /shopping list|购物清单/, words);
    assert.equal(got.tool, undefined, words);
  }
  for (const words of ['remove milk', 'and remove the milk', 'also remove milk too', 'oh, take the milk off', '删掉牛奶', '再删掉牛奶']) {
    assert.match((await say(words))?.reply ?? '', /There is no list yet|还没有清单/, words);
  }
});

test('with no list, cooking, questions and other talk are left to the AI', async () => {
  for (const words of [
    'add salt', 'add water', 'add some sugar', '加水', '加盐', '加油', 'can I add bread to the soup', 'how much milk do I add', 'add more detail', 'add five',
    "don't add bread", 'I added bread', 'remove the splinter', 'remove the key', 'and add them up', 'add bread and butter pudding to the menu', '加班',
  ]) assert.doesNotMatch((await say(words))?.reply ?? '', /no list yet|还没有清单/, words);
});

// ---- a list kept from before Work IQ went off: its lines are on the glasses only ----
test('on a kept list, the first and last line and everyday things are understood', async () => {
  for (const [words, want] of [
    ['delete the first one', { offAt: 'first' }], ['remove the last one', { offAt: 'last' }], ['take off the last item', { offAt: 'last' }], ['cross off the first one', { tickAt: 'first' }],
    ['删掉第一个', { offAt: 'first' }], ['删掉最后一个', { offAt: 'last' }], ['the eggs are done', { tick: ['eggs'] }], ['got eggs', { tick: ['eggs'] }], ['got the milk', { tick: ['milk'] }],
    ['I got the bread', { tick: ['bread'] }], ['oh and we got milk too', { tick: ['milk'] }], ['鸡蛋买了', { tick: ['鸡蛋'] }], ['买到牛奶了', { tick: ['牛奶'] }],
  ]) assert.deepEqual(changed(await say(words, { held: true })), { kind: 'list', do: 'change', ...want }, words);
});

test('on a kept list, other talk changes nothing', async () => {
  await same([
    'got milk?', 'got it', 'the food is done', 'the laundry is done', 'did you delete the first one?', "don't delete the first one", 'the first one was better', 'got home',
    'I got a promotion', 'have we got eggs', 'the eggs are not done', 'are the eggs done', '鸡蛋买了吗', '饭好了', '第一个更好', '他买了车', 'I got the eggs from my neighbour', 'she got eggs',
  ], { held: true });
});

test('the glasses take the first or last line of a list, and "undo" brings it back', () => {
  const list = listTool.create({ open: () => true, tell: () => false });
  list.take({ kind: 'list', do: 'start', title: 'List', items: ['milk', 'eggs', 'jam'], lang: 'en' });
  list.shelve();
  const texts = () => { const lines = list.screen(); return ['milk', 'eggs', 'jam'].filter((w) => lines.join(' ').includes(w)); };
  list.take({ kind: 'list', do: 'change', offAt: 'last', lang: 'en' });
  assert.deepEqual(texts(), ['milk', 'eggs']);
  list.take({ kind: 'list', do: 'undo', lang: 'en' });
  assert.deepEqual(texts(), ['milk', 'eggs', 'jam']);
  list.take({ kind: 'list', do: 'change', tickAt: 'first', lang: 'en' });
  assert.match(list.note(), /2 left/);
  list.take({ kind: 'list', do: 'change', offAt: 'first', lang: 'en' });
  assert.deepEqual(texts(), ['eggs', 'jam']);
});
