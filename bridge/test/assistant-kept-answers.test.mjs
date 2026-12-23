// The answer to a question is never taken away; after an order by the model's tag, its words are not shown.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isOrder } from '../assistant/meant.mjs';
import { cleaned } from '../assistant/whole.mjs';
import { meaning } from '../features/talk.mjs';

test('a question stays one, whatever tag the model put', () => {
  for (const text of ['why do cats purr', 'what should I cook tonight', 'how do I boil an egg at home?', 'can you tell me why the sky is blue', '为什么猫会打呼噜', 'some advice for a long flight please'])
    assert.equal(isOrder(text, 'order'), false, text);
});
test('words the rules do not know as an order are one by the tag alone', () => {
  for (const text of ['ten minutes and start', 'dentist at three today']) {
    assert.equal(isOrder(text, ''), false, text); assert.equal(isOrder(text, 'question'), false, text); assert.equal(isOrder(text, 'order'), true, text);
  }
});
test('clear by the rules: an order without any tag', () => {
  for (const text of ['can you put that down', 'change it to half two']) assert.equal(isOrder(text, ''), true, text);
});
test('the length said, and said again with "start", is a timer', () => {
  for (const n of ['six', 'ten', 'four']) assert.equal(cleaned(`${n} minutes, start ${n} minutes`), `set a timer for ${n} minutes`);
});

test('"can you put that down" with nothing on the display is not answered "OK." by a rule', () => {
  assert.equal(meaning('can you put that down', { about: null, has: [], apps: [], last: null }), null);
});

test('a word said twice is said once, and a thirty said with a t is thirty', () => {
  for (const [heard, meant] of [['Add add bread to my shopping list.', 'Add bread to my shopping list.'], ['Put put eggs on on shopping list.', 'Put eggs on shopping list.'],
    ['Set set a timer for ten minutes.', 'Set a timer for ten minutes.'], ['Remind me at five turdy to leave.', 'Remind me at five thirty to leave.'], ['把把牛奶加到购物清单。', '把牛奶加到购物清单。']]) assert.equal(cleaned(heard), meant);
  for (const same of ['Add New York New York to my list.', 'I had had enough.', '一把把钥匙放在哪里']) assert.equal(cleaned(same), same);
});
