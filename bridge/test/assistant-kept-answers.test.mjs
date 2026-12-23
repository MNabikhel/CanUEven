// A good answer is never lost to the claim stripper; a claim or a bare "OK." after an order gets the line above it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { honest } from '../assistant/nothing.mjs';
import { cleaned } from '../assistant/whole.mjs';
import { meaning } from '../features/talk.mjs';

test('the answer to a question is shown whole, with no line above it', () => {
  for (const text of ['why do cats purr', 'what should I cook tonight', 'how do I boil an egg at home?', 'can you tell me why the sky is blue', '为什么猫会打呼噜'])
    for (const reply of ["I'll keep it short: they purr when content.", 'Noted, a good one. Cats purr with their throat.', 'Okay, starting now. Cats purr with their throat.', "I'll keep that in mind. I've added a note on cats.", 'Sure.'])
      assert.deepEqual(honest(text, reply), { note: '', reply }, `${text}: ${reply}`);
});
test('words that are no order keep an answer that only sounds like a deed', () => {
  for (const text of ['I am nervous about my talk', 'some advice for a long flight please'])
    for (const reply of ["I'll keep it short: breathe slowly.", 'Noted, that is hard.', 'Okay, starting now. Breathe in.', 'Sure.'])
      assert.deepEqual(honest(text, reply), { note: '', reply }, `${text}: ${reply}`);
});
test('after an order a claim or a bare agreement never stands without the line above it', () => {
  for (const text of ['can you put that down', 'could you write that down', 'make it half two', 'change it to half two', 'put it in the diary', 'ten minutes and start', 'dentist at three today'])
    for (const reply of ["Sure, I've written it down.", "I've added it to your calendar.", "I've changed it to half two.", 'Sure.', 'OK.', 'Okay, sure.']) {
      const got = honest(text, reply);
      assert.equal(got.reply, reply, `${text}: ${reply}`); assert.match(got.note, /^Nothing was (?:done|set)/, `${text}: ${reply}`);
    }
  assert.match(honest('can you put that down', 'OK.').note, /What would you like/);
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
