// An order that stops or deletes, taken back in the same sentence, does nothing. Any other words behind it are
// as before: a reason, thanks, or a second order.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor } from '../features/index.mjs';
import { keptAfterAll } from '../features/reminders.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'taking-back-'));
const ctxFor = (text) => {
  const zh = /\p{Script=Han}/u.test(text);
  return { text, zh, lang: zh ? 'zh' : 'en', tools: true, typed: false, folder, cfg: { provider: {} }, has: ['timer', 'list'], about: null, script: async (t) => t, talk: () => [] };
};
const done = async (text) => {
  const ctx = ctxFor(text), got = await featureFor(text, ctx);
  return got && { name: got.feature.name, asked: got.asked, reply: (await got.feature.run(got.asked, ctx)) };
};

const TAKEN = [
  'stop the timer, it can stay', 'stop the timer. Keep it.', 'delete the tea timer, I still need it',
  'tick off bread, not yet', 'clear my list, no', "cancel the pasta timer, don't", 'remove eggs from my list, I\'m joking',
  'cancel all timers, is what he said', 'cancel all timers is what she said', 'please stop the timer, no, don\'t', 'cross off bread and butter; not yet',
  '停止计时，先别', '把面包删掉，别', '把雞蛋劃掉。還要用', '把鸡蛋划掉。还要用', '取消计时器，不行', '清空清单，还是留着吧', '把牛奶删掉，我开玩笑的',
  '停止計時，先別', '把麵包刪掉，別', '清空清單，還是留著吧', '把牛奶刪掉，我開玩笑的',
];

test('a stop or a removal that is taken back does nothing', async () => {
  for (const said of TAKEN) {
    const got = await done(said);
    assert.equal(got?.name, 'takeback', said);
    assert.equal(got.reply.tool, undefined, said);
    assert.match(got.reply.reply, /nothing was done|什么都没有做/, said);
  }
});

test('a reason, thanks or a second order behind it is no taking back', () => {
  for (const said of [
    'stop the timer', 'stop the timer, please', 'stop the timer, thanks', 'cancel the timer, I already called her', "take milk off the list, it's done",
    'stop the timer, no milk on the list either', 'stop the timer, no, the pasta one', 'stop the timer, no, add milk', 'take milk off the list, keep it short',
    'stop the timer, no thanks', 'add milk to my list, not yet', 'no, stop the timer', '停止计时，不用了', '把面包删掉，谢谢', '取消计时器，不用了', '停止计时，别的那个', '把牛奶删掉，还要用面包吗',
  ]) assert.notEqual(keptAfterAll(said), 'all', said);
});

// decided: behind an order to stop or remove something, "I changed my mind" is the reason for it ("undo" brings it back).
// "cancel that reminder, I changed my mind" alone keeps the reminder (second-reading-reminders.test.mjs)
test('"take milk off the list, I changed my mind" takes the milk off', async () => {
  for (const [said, tool] of [['take milk off the list, I changed my mind', { do: 'change', off: ['milk'] }], ['remove eggs from my list, I changed my mind', { do: 'change', off: ['eggs'] }], ['stop the timer, I changed my mind', { do: 'stop' }]]) {
    assert.notEqual(keptAfterAll(said), 'all', said);
    const got = await done(said);
    for (const [key, value] of Object.entries(tool)) assert.deepEqual(got?.reply.tool?.[key], value, `${said}: ${JSON.stringify(got?.reply)}`);
  }
});

test('and those orders are still carried out', async () => {
  for (const said of [
    'stop the timer', 'stop the timer, please', 'stop the timer, thanks', 'stop the timer, no thanks', 'no, stop the timer', 'cancel the timer, I already called her',
    'stop the pasta timer, it is done', 'stop the timer, no, the pasta one', 'stop the timer, no milk on the list either', 'delete the tea timer, please',
    'cancel all timers, thanks', "take milk off my list, it's done", 'take milk off my list, please', 'remove eggs from my list, I already bought them',
    'clear my list, please', '停止计时', '停止计时，不用了', '停止计时，谢谢', '取消计时器，不用了', '取消计时器，谢谢', '停掉计时器，好了', '停止計時，不用了',
    '把牛奶从清单上删掉，谢谢', '清空清单，谢谢',
  ]) {
    const got = await done(said);
    assert.ok(got?.reply.tool, said);
    assert.notEqual(got.name, 'takeback', said);
  }
});

test('what is made with such words in it is no removal: the note, the reminder or the line is made as it was said', async () => {
  for (const said of [
    'take a note: stop the direct debit, no', 'note: cancel the gym, not yet', 'remind me to cancel the gym, no', 'add to my to-do list: stop the direct debit, no', 'write down: delete the old photos, no',
    '记一下：停掉自动扣款，不行', '提醒我取消健身卡，别', '新建笔记：取消健身卡，不行', '把取消健身卡加到待办清单，不行', '待办加一条：取消健身卡，别',
  ]) assert.equal(keptAfterAll(said), '', said);
  for (const said of ['take a note: stop the direct debit, no', '记一下：停掉自动扣款，不行']) assert.equal((await done(said))?.name, 'kept', said);
  // of two orders it cannot be told which one was taken back: nothing is done
  for (const said of ['add milk and stop the timer, no', 'set a timer for five minutes and cancel the other one, no']) assert.equal(keptAfterAll(said), 'all', said);
});
