// The end check goes by the words that were used, not by what the screen shows: a rest never passes in silence,
// and what was done is never called "Not done".
import test from 'node:test';
import assert from 'node:assert/strict';
import { notUsed } from '../assistant/nothing.mjs';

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
