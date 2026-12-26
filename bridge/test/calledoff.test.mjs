// "算了" or "never mind" closes an offer and undoes nothing that is done; "撤回" or "take that back" right after an order does.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor } from '../features/index.mjs';
import { cancelWord, goesNowhere, undoWord } from '../features/calledoff.mjs';
import takeback, { noteOrder } from '../features/takeback.mjs';
import kept from '../features/kept.mjs';
import list from '../glasses/list.js';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-calledoff-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [] }));
const maker = { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], jobs: () => [], job: () => null, news: () => ({ state: 'gone' }), look() {}, passed() {} };
const ctxFor = (text, more = {}) => ({ text, zh: /[\u3400-\u9fff]/.test(text), lang: /[\u3400-\u9fff]/.test(text) ? 'zh' : 'en', typed: false, tools: true, folder, appsFolder: folder, script: (t) => t, about: null, cfg: { workIq: false }, maker, ...more });

let did = null, times = 0;
/** As server.mjs does it: a sentence is asked about, and then what it did is noted. */
async function say(text, more) {
  const ctx = ctxFor(text, { about: did, ...more }), got = await featureFor(text, ctx);
  if (!got) { noteOrder(null); return { who: '' }; }
  const done = await got.feature.run(got.asked, ctx);
  // what the page says it did last, as it sends it along with the next sentence
  if (done.tool && got.feature.name !== 'takeback') did = { last: { kind: done.tool.kind, did: done.tool.do, at: ++times } };
  if (got.feature.name !== 'takeback') noteOrder({ feature: got.feature.name, tools: done.tool ? [done.tool] : [] }, ctx);
  return { who: got.feature.name, ...done };
}

test('the words, and sentences that only hold them', () => {
  for (const s of ['算了', '不要了', '取消', '不用了', '算了吧', '算啦。', '还是算了', '還是算了啊', '取消吧', '哎呀，算了', '當我沒說', '帮我取消']) assert.ok(cancelWord(s), s);
  for (const s of ['算了吗', '算了吗？', '取消订阅怎么做', '不要了解那么多', '算了一下多少钱', '我不要了这个', '不用了解', '取消订阅', '结果算了没有', '算了，你说吧']) assert.ok(!cancelWord(s), s);
});

test('something that was to go stays when the same breath calls it off', async () => {
  for (const s of ['take the eggs off, never mind', 'Remove milk from my list. Actually, never mind.', 'cancel the rice timer oh wait never mind', 'delete the tea app, scratch that', '把鸡蛋删掉，算了', '取消米饭计时器，算了吧', '把清單清空，還是算了']) {
    assert.ok(goesNowhere(s), s); const got = await say(s); assert.equal(got.tool, undefined, s); assert.match(got.reply, /^OK, nothing was changed\.$|什么都没有改/, s);
  }
  // the reason why it is to go, the same said twice, or no order at all; and what rings is stopped
  for (const s of ['take the eggs off, I changed my mind', '把鸡蛋删掉，不要了', '删掉算了', 'cancel that, never mind', '取消，算了', 'never mind', 'take the eggs off', 'the eggs are off, never mind', "don't delete the eggs, never mind"]) assert.ok(!goesNowhere(s), s);
  assert.equal((await say('stop the timer, never mind', { about: { kind: 'timer', timers: [{ label: 'tea', left: 0 }], last: { kind: 'timer', did: 'rang', at: 1 } }, timers: [] })).tool?.do, 'stop');
  did = null;
});

test('right after a timer: only clear words take it away', async () => {
  takeback.forget();
  for (const s of ['算了', '不要了', '取消', 'never mind', 'cancel that']) { await say('五分钟计时'); assert.equal((await say(s)).tool, undefined, s); }
  await say('五分钟计时');
  const got = await say('撤回');
  assert.equal(got.who, 'takeback');
  assert.deepEqual(got.tool, { kind: 'timer', do: 'undo' });
  assert.equal((await say('撤回')).tool, undefined, 'only once');
});

test('nothing older, and not without the tools', async () => {
  await say('五分钟计时');
  assert.equal((await say('天空为什么是蓝色的')).who, '');
  assert.equal((await say('撤回')).tool, undefined);
  await say('五分钟计时', { tools: false });
  assert.notEqual((await say('撤回', { tools: false })).who, 'takeback');
  await say('五分钟计时');
  for (const s of ['算了吗', '取消订阅怎么做']) assert.notEqual((await say(s)).who, 'takeback', s);
});

test('lines just added, and "要记下这个吗？"', async () => {
  await say('把牛奶加到清单里');
  assert.equal((await say('算了')).tool, undefined, 'a word said to oneself loses no list line');
  await say('把牛奶加到清单里');
  assert.deepEqual((await say('撤销刚才的')).tool, { kind: 'list', do: 'undo' });

  const offer = await say('记住我的车停在三楼');
  assert.equal(offer.tool.do, 'keep');
  assert.equal((await say('算了')).reply, '没有记下。');
  assert.equal((await kept.phone['POST kept-yes'](ctxFor(''), { body: { id: offer.tool.id } })).ok, false, 'the offer is gone');

  const second = await say('记住我的护照在抽屉里');
  await kept.phone['POST kept-yes'](ctxFor(''), { body: { id: second.tool.id } });
  assert.match((await say('算了')).reply, /已经记下了/, 'it was tapped yes: the word takes nothing away');
});

test('in one breath nothing is set', async () => {
  for (const s of ['三点提醒我开会，算了', '五分钟计时，取消', '三點提醒我開會，算了吧', '把牛奶加到清单里，算了', '记住我的车在三楼。不用了', '帮我定个五分钟的timer，不要了']) {
    const got = await say(s);
    assert.equal(got.who, 'calledoff', s);
    assert.equal(got.tool, undefined, s);
  }
  for (const s of ['这道题太难了，算了', '三点提醒我开会，算了吗', '三点提醒我取消订阅', '他说算了，是什么意思']) assert.notEqual((await say(s)).who, 'calledoff', s);
});

test('the same in English', async () => {
  for (const s of ['never mind', 'Nevermind.', 'cancel that', 'Forget that', 'scratch that', 'oh, never mind', 'actually, cancel that please', 'forget it']) assert.ok(cancelWord(s), s);
  for (const s of ['never mind?', 'never mind the weather', 'cancel my subscription', 'how do I cancel that', 'forget that I said anything about Tom', 'scratch that itch', 'cancel', 'what does never mind mean', 'forget about the meeting']) assert.ok(!cancelWord(s), s);

  await say('set a timer for five minutes');
  assert.equal((await say('never mind')).tool, undefined);
  await say('set a timer for five minutes');
  const got = await say('take that back');
  assert.deepEqual(got.tool, { kind: 'timer', do: 'undo' });
  await say('add milk to the list');
  assert.equal((await say('scratch that')).tool, undefined);
  await say('remember that I parked on level 3');
  assert.equal((await say('forget that')).reply, 'Not kept.');
  await say('set a timer for five minutes');
  await say('why is the sky blue');
  assert.equal((await say('cancel that')).tool, undefined);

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
  for (const s of ['never mind', 'cancel that', 'forget that', 'scratch that', 'forget it']) { await say('add milk to my shopping list'); assert.equal((await say(s)).tool, undefined, s); }
  for (const s of ['take that back', 'undo', 'undo that', '撤回', '撤銷剛才的']) { await say('add milk to my shopping list'); assert.equal((await say(s)).who, 'takeback', s); assert.ok(undoWord(s), s); }
  await say('remember that my car is in row f');
  assert.equal((await say('never mind')).reply, 'Not kept.');
  for (const s of ['undo the last change to the app', 'how do I undo a commit', '撤回微信消息怎么弄']) assert.ok(!undoWord(s), s);
});

test('"turn off", "tick off" and 关了 are called off in the same breath too, and mean what they mean without that', async () => {
  for (const s of ['turn off the timer, never mind', 'turn the rice timer off, never mind', 'switch off the rice timer, never mind', 'tick off the eggs, never mind', '把计时器关了，算了', '勾掉鸡蛋，算了']) assert.ok(goesNowhere(s), s);
  for (const s of ['turn off the timer', 'tick off the eggs', '把计时器关了', 'turn on the light, never mind', 'check the oven, never mind']) assert.ok(!goesNowhere(s), s);
});
