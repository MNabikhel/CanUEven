// Typed at the foot of the computer's page: a reminder set a moment ago, and then "undo", "cancel that" or "no, at eight".
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

test('"undo" and "no, at eight" typed right after a reminder are about that reminder, and nothing goes without a press', async (t) => {
  const w = await watched(t, { answer: () => 'An ordinary answer.' });
  const o = { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } };
  const post = async (route, body) => JSON.parse((await w.post(route, body, o)).text.trim().split('\n').at(-1));
  const say = async (text) => (await post('chat/say', { text, language: /\p{Script=Han}/u.test(text) ? 'zh' : 'en', zone: 'UTC', hour12: true, at: { screen: 'home' } })).line;
  const press = async (line) => assert.equal((await post('do/reminders-yes', { id: line.next[0].id })).ok, true, line.text);
  const list = async () => (await say('what are my reminders')).text;
  await post('pc/kept-switch', { on: true, encryptedOnly: false });
  for (const [set, words, what] of [['remind me tomorrow at 7 pm to feed the cat', ['undo', 'cancel that', 'undo that'], /^Remove this reminder\?/], ['提醒我明天晚上七点喂猫', ['撤回', '撤销', '取消'], /^要取消这个提醒吗？/]]) for (const no of words) {
    await press(await say(set));
    const asked = await say(no); assert.match(asked.text, what, no); assert.match(asked.next[0].text, /Feed the cat|喂猫/, no);
    assert.match(await list(), /Feed the cat|喂猫/, `${no}: nothing before the press`);
    await press(asked); assert.doesNotMatch(await list(), /Feed the cat|喂猫/, no);
  }
  await press(await say('remind me tomorrow at 7 pm to feed the cat'));
  const later = await say('no, at eight'); assert.match(later.next[0].text, /8:00.PM\nFeed the cat\nInstead of: .*7:00.PM/); await press(later);
  const now = await list(); assert.match(now, /8:00/); assert.doesNotMatch(now, /7:00/);
  // something else was answered in between: no longer about the reminder
  await press(await say('remind me tomorrow at 9 pm to water the plants')); await say('How far is the moon?');
  assert.equal((await say('undo')).next, undefined); assert.match(await list(), /Water the plants/);
  // not pressed yet: it is not set
  await say('remind me tomorrow at 10 pm to lock the door'); assert.match((await say('undo')).text, /^Not set\./); assert.doesNotMatch(await list(), /Lock the door/);
});
