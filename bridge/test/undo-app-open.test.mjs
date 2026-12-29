// "Cancel all reminders" with an app open, a question, "undo": the reminders come back, as they do without an app. The real server and
// glasses, a stand-in for the AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';

const KEPT = /Call the bank|给银行打电话/;
async function gone(t, zh = false) {
  const g = await together(); t.after(() => g.close()); await g.call('pc/kept-switch', { on: true, encryptedOnly: false });
  await g.say(zh ? '明天九点提醒我给银行打电话' : 'remind me tomorrow at nine to call the bank'); await g.tap(); await g.doubleTap();
  await g.say(zh ? '打开 Last Time' : 'open Last Time'); await g.say(zh ? '取消所有提醒' : 'cancel all reminders'); await g.tap();
  await g.say(zh ? '法国的首都是哪里' : 'what is the capital of France');
  return g;
}
test('undo after a question, with an app open: the reminders are back', async (t) => {
  for (const zh of [false, true]) {
    const g = await gone(t, zh), back = await g.say(zh ? '撤销' : 'undo'); assert.match(back.reply, /^Back as it was\.|^已恢复/);
    assert.match((await g.say(zh ? '我的提醒' : 'my reminders')).reply, KEPT);
  }
});
test('a tap in the open app before the reminders went is older than that; one after it is what undo is about', async (t) => {
  const g = await together(); t.after(() => g.close()); await g.call('pc/kept-switch', { on: true, encryptedOnly: false });
  await g.say('Make me an app that counts my push-ups, goal twenty.');
  for (const after of [false, true]) {
    await g.say('remind me tomorrow at nine to call the bank'); await g.tap(); await g.doubleTap(); await g.say('open push-ups'); await g.tap();
    await g.say('cancel all reminders'); await g.tap(); if (after) { await g.say('open push-ups'); await g.tap(); }
    await g.say('what is the capital of France'); assert.match((await g.say('undo')).reply, after ? /^A tap in an app cannot be taken back/ : /^Back as it was\./);
    assert[after ? 'doesNotMatch' : 'match']((await g.say('my reminders')).reply, KEPT);
  }
});
test('what was said to an app since is what undo is about', async (t) => {
  const g = await gone(t); assert.match((await g.say('I just fed the cat')).reply, /Fed the cat/);
  assert.match((await g.say('undo')).reply, /^Taken back/); assert.match((await g.say('when did I last feed the cat?')).reply, /Not noted yet|nothing/i);
  assert.doesNotMatch((await g.say('my reminders')).reply, KEPT);
});
