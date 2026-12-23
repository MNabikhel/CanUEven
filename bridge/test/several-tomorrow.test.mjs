// "..., then tomorrow at nine remind me to call Sam": the reminder is not lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ways } from '../assistant/split.mjs';

test('a part that opens with a day or a time and then "remind me" is an order of its own', () => {
  for (const [first, second] of [['add milk to my list', 'tomorrow at nine remind me to call Sam'], ['set a timer for six minutes', 'tomorrow at nine remind me to call Sam'],
    ['add milk to my list', 'on Friday remind me to call Sam'], ['start a stopwatch', 'at nine remind me to call Sam']])
    for (const joint of [', then ', ' and then ', ', and '])
      assert.deepEqual(ways(`${first}${joint}${second}`)[0], [first, second], `${first}${joint}${second}`);
});
