// "算了" or "never mind" closes an offer and undoes nothing that is done; "撤回" or "take that back" right after an order does.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor } from '../features/index.mjs';
import feature, { carriedOut, cancelWord, undoWord } from '../features/calledoff.mjs';
import kept from '../features/kept.mjs';
import list from '../glasses/list.js';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-calledoff-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [] }));
const maker = { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], jobs: () => [], job: () => null, news: () => ({ state: 'gone' }), look() {}, passed() {} };
const ctxFor = (text, more = {}) => ({ text, zh: /[\u3400-\u9fff]/.test(text), lang: /[\u3400-\u9fff]/.test(text) ? 'zh' : 'en', typed: false, tools: true, folder, appsFolder: folder, script: (t) => t, about: null, cfg: { workIq: false }, maker, ...more });

/** As server.mjs does it: every sentence is announced, then asked about, then what it did is noted. */
async function say(text, more) {
  feature.comesNext(text);
  const ctx = ctxFor(text, more), got = await featureFor(text, ctx);
  if (!got) return { who: '' };
  const done = await got.feature.run(got.asked, ctx);
  if (ctx.tools) carriedOut(done.tool);
  return { who: got.feature.name, ...done };
}

test('the words, and sentences that only hold them', () => {
  for (const s of ['算了', '不要了', '取消', '不用了', '算了吧', '算啦。', '还是算了', '還是算了啊', '取消吧', '哎呀，算了', '當我沒說', '帮我取消']) assert.ok(cancelWord(s), s);
  for (const s of ['算了吗', '算了吗？', '取消订阅怎么做', '不要了解那么多', '算了一下多少钱', '我不要了这个', '不用了解', '取消订阅', '结果算了没有', '算了，你说吧']) assert.ok(!cancelWord(s), s);
});

test('right after a timer: that one is taken away', async () => {
  const set = await say('五分钟计时');
  assert.equal(set.tool.do, 'start');
  for (const s of ['算了', '不要了', '取消', 'never mind', 'cancel that']) { await say('五分钟计时'); assert.notEqual((await say(s)).who, 'calledoff', s); }
  await say('五分钟计时');
  const got = await say('撤回');
  assert.equal(got.who, 'calledoff');
  assert.deepEqual(got.tool, { kind: 'timer', do: 'stop', instead: [{ seconds: 300, label: set.tool.label }] });
  assert.notEqual((await say('撤回')).who, 'calledoff', 'only once');
});

test('nothing older, not without the tools, not for another screen', async () => {
  await say('五分钟计时');
  assert.equal((await say('天空为什么是蓝色的')).who, '');
  assert.notEqual((await say('算了')).who, 'calledoff');
  await say('五分钟计时', { tools: false });
  assert.notEqual((await say('算了')).who, 'calledoff');
  await say('五分钟计时');                                                    // the chat on the computer announces nothing
  assert.notEqual((await featureFor('算了', ctxFor('算了')))?.feature.name, 'calledoff');
  await say('五分钟计时');
  for (const s of ['算了吗', '取消订阅怎么做']) assert.notEqual((await say(s)).who, 'calledoff', s);
});

test('lines just added, and "要记下这个吗？"', async () => {
  await say('把牛奶加到清单里');
  assert.notEqual((await say('算了')).who, 'calledoff', 'a word said to oneself loses no list line');
  await say('把牛奶加到清单里');
  assert.deepEqual((await say('撤销刚才的')).tool, { kind: 'list', do: 'drop', items: ['牛奶'], was: 'add' });

  const offer = await say('记住我的车停在三楼');
  assert.equal(offer.tool.do, 'keep');
  assert.equal((await say('算了')).reply, '好的，没有记下。');
  assert.equal((await kept.phone['POST kept-yes'](ctxFor(''), { body: { id: offer.tool.id } })).ok, false, 'the offer is gone');

  const second = await say('记住我的护照在抽屉里');
  await kept.phone['POST kept-yes'](ctxFor(''), { body: { id: second.tool.id } });
  assert.notEqual((await say('算了')).who, 'calledoff', 'it was tapped yes: the word takes nothing away');
});

test('in one breath nothing is set', async () => {
  for (const s of ['三点提醒我开会，算了', '五分钟计时，取消', '三點提醒我開會，算了吧', '把牛奶加到清单里，算了', '记住我的车在三楼。不用了', '帮我定个五分钟的timer，不要了']) {
    const got = await say(s);
    assert.equal(got.who, 'calledoff', s);
    assert.equal(got.tool, undefined, s);
  }
  for (const s of ['这道题太难了，算了', '三点提醒我开会，算了吗', '三点提醒我取消订阅', '他说算了，是什么意思']) assert.notEqual((await say(s)).who, 'calledoff', s);
});

test('the list on the glasses loses just those lines', () => {
  let shown;
  const tool = list.create({ now: () => 0, open: () => true, tell: () => true });
  const count = () => { tool.take({ do: 'show', lang: 'zh' }); shown = tool.keeps(); return shown; };
  tool.take({ do: 'start', title: '购物', items: ['鸡蛋', '牛奶'], lang: 'zh' });
  tool.take({ do: 'add', items: ['牛奶'], lang: 'zh' });
  assert.equal(tool.take({ do: 'drop', items: ['牛奶'], was: 'add' }), false);
  assert.equal(count(), '购物 (2)');
  tool.take({ do: 'start', title: '行李', items: ['护照'], lang: 'zh' });
  tool.take({ do: 'drop', items: ['护照'], was: 'start' });
  assert.equal(count(), '购物 (2)', 'the list it took the place of is back');
});

test('the same in English', async () => {
  for (const s of ['never mind', 'Nevermind.', 'cancel that', 'Forget that', 'scratch that', 'oh, never mind', 'actually, cancel that please', 'forget it']) assert.ok(cancelWord(s), s);
  for (const s of ['never mind?', 'never mind the weather', 'cancel my subscription', 'how do I cancel that', 'forget that I said anything about Tom', 'scratch that itch', 'cancel', 'what does never mind mean', 'forget about the meeting']) assert.ok(!cancelWord(s), s);

  const set = await say('set a timer for five minutes');
  assert.notEqual((await say('never mind')).who, 'calledoff');
  await say('set a timer for five minutes');
  const got = await say('take that back');
  assert.equal(got.reply, 'OK, that timer is cancelled.');
  assert.deepEqual(got.tool.instead, [{ seconds: 300, label: set.tool.label }]);
  await say('add milk to the list');
  assert.notEqual((await say('scratch that')).who, 'calledoff');
  await say('remember that I parked on level 3');
  assert.equal((await say('forget that')).reply, 'OK, not kept.');
  await say('set a timer for five minutes');
  await say('why is the sky blue');
  assert.notEqual((await say('cancel that')).who, 'calledoff');

  // about a note that was kept and shown, "forget that" keeps its own meaning
  const offer = await say('remember that my passport is in the drawer');
  await kept.phone['POST kept-yes'](ctxFor(''), { body: { id: offer.tool.id } });
  assert.equal((await say('forget that')).who, 'kept');

  for (const s of ['set a timer for five minutes, never mind', 'add milk to the list, scratch that', 'remind me at three to call home, cancel that']) {
    const none = await say(s);
    assert.equal(none.who, 'calledoff', s);
    assert.equal(none.tool, undefined, s);
  }
  for (const s of ['it is raining, never mind', 'set a timer for five minutes, never mind?', 'how do I cancel a timer, never mind the alarm']) assert.notEqual((await say(s)).who, 'calledoff', s);
});

test('the same rule in English', async () => {
  for (const s of ['never mind', 'cancel that', 'forget that', 'scratch that']) { await say('add milk to my shopping list'); assert.notEqual((await say(s)).who, 'calledoff', s); }
  for (const s of ['take that back', 'undo', 'undo that', '撤回', '撤銷剛才的']) { await say('add milk to my shopping list'); assert.equal((await say(s)).who, 'calledoff', s); assert.ok(undoWord(s), s); }
  await say('remember that my car is in row f');
  assert.equal((await say('never mind')).reply, 'OK, not kept.');
  for (const s of ['undo the last change to the app', 'how do I undo a commit', '撤回微信消息怎么弄']) assert.ok(!undoWord(s), s);
});
