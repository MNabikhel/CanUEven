// The end check goes by the words that were used, not by what the screen shows: a rest never passes in silence,
// and what was done is never called "Not done".
import test from 'node:test';
import assert from 'node:assert/strict';
import { notUsed, honest } from '../assistant/nothing.mjs';

const timer = (seconds, label = '') => ({ kind: 'timer', do: 'start', seconds, label });

test('words that only the screen repeats are not used', () => {
  assert.deepEqual(notUsed('set a timer for ten minutes and order a pizza', { reply: 'Timer 10:00. You said: order a pizza.', tool: timer(600) }), ['order a pizza']);
});
test('nothing claimed: the rest is still named', () => {
  assert.deepEqual(notUsed('start the countdown thing, order a pizza', { tool: timer(60) }), ['order a pizza']);
});
test('an order that runs on without a comma', () => {
  for (const [text, left] of [['计时十分钟 昨天提醒我开会', '昨天提醒我开会'], ['计时十分钟昨天提醒我开会', '昨天提醒我开会'], ['set a timer for ten minutes order a pizza', 'order a pizza']])
    assert.deepEqual(notUsed(text, { reply: '', tool: timer(600) }), [left], text);
});
test('what was done is not named', () => {
  for (const [text, result] of [
    ['set a timer for ten minutes and add milk to my list', { tool: timer(600), also: [{ tool: { kind: 'list', do: 'add', items: ['milk'] } }] }],
    ['remind me in ten minutes to add the eggs', { tool: timer(600, 'add the eggs') }],
    ['计时十分钟，把牛奶加到清单', { tool: timer(600), also: [{ tool: { kind: 'list', do: 'add', items: ['牛奶'] } }] }]]) assert.deepEqual(notUsed(text, result), [], text);
});
test('a clause with no order of its own belongs to the order beside it', () => {
  for (const [text, result] of [
    ['set a study timer, twenty five minutes', { tool: timer(1500) }],
    ['start a revision countdown, ten minutes', { tool: timer(600) }],
    ["I've put a cake in, can you tell me when it's been forty minutes", { tool: timer(2400, 'cake') }],
    ["the eggs are on, let me know once it has been six minutes", { tool: timer(360, 'eggs') }],
    ['设一个学习计时器，二十五分钟', { tool: timer(1500) }]]) assert.deepEqual(notUsed(text, result), [], text);
  assert.deepEqual(notUsed('set a timer for ten minutes, set an egg timer', { tool: timer(600) }), ['set an egg timer']);
  assert.deepEqual(notUsed('set a timer for ten minutes, call Sam in ten minutes', { tool: timer(600) }), ['call Sam in ten minutes']);
});
test('the model\'s claim of a deed is not shown when nothing was done', () => {
  for (const [text, reply, left, note] of [
    ['cancel everything, the timers I mean', 'I have canceled the timers.', 'I have canceled the timers.', 'Nothing was done.'],
    ['cancel everything, the timers I mean', 'Okay, done. A timer counts down.', 'A timer counts down.', 'Nothing was done. This is only an answer.'],
    ['ten minute intervals please', 'I set a 10-minute interval.', 'I set a 10-minute interval.', 'Nothing was done.'],
    ['把计时器都取消了吧，全部', '我已经取消了所有计时器。', '我已经取消了所有计时器。', '什么都没有做。'],
    ['取消全部，我是说计时器', '好的，计时器已取消。', '好的，计时器已取消。', '什么都没有做。']]) assert.deepEqual(honest(text, reply), { note, reply: left }, `${text}: ${reply}`);
  for (const [text, reply] of [['who built the pyramids', 'The Egyptians did. Many stones were moved by sledge.'], ['write a note to Sam that the slides went', 'Hi Sam, I have sent the slides. I added a page to the list.'],
    ['what did Ada do', 'She added notes three times as long as the paper.']]) assert.deepEqual(honest(text, reply), { note: '', reply }, text);
});
test('how something is done is not a claim', () => {
  for (const [text, reply] of [['how do alarm clocks work', 'The alarm is set by turning the knob at the back.'], ['闹钟怎么用', '我可以告诉你：设置闹钟要转后面的旋钮。']]) assert.deepEqual(honest(text, reply), { note: '', reply }, text);
});
test('nothing was done: no promise of a deed stands either', () => {
  for (const text of ['Tell me at half eleven', 'six minutes, start six minutes', 'can you put that down', 'note that, 38.4 at five past one', 'dentist at three today']) {
    for (const reply of ["Sure, I'll remind you at half eleven.", "Okay, I'll put that down.", "Noted. I've made a note of 38.4 at 1:05.", 'Starting a six minute timer now.', 'Got it, I will tell you at 11:30.', "I'll keep that in mind."]) {
      // the answer is never taken away: the line stands above it, and only a claim beside other words is left out
      const got = honest(text, reply); assert.ok(got.reply && reply.includes(got.reply), `${text}: ${reply}`); assert.match(got.note, /^Nothing was (done|set)/, text);
    }
    assert.equal(honest(text, 'Let me know how it goes.').reply, 'Let me know how it goes.');
  }
  assert.match(honest('下午三点看牙医', '好的，我会提醒你。').note, /什么都没有/);
  assert.equal(honest('who was Ada', "I'll start with her childhood. I'll tell you about the engine too.").note, '');
});
