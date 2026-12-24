// "undo" after a tap in an app or in steps, with a question asked in between: it says that a tap is not taken back.
// It used to fail ("That did not work. Try again.").
import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';

test('"undo" after a tap in an app and then a question says that the tap cannot be taken back', async (t) => {
  const g = await together(); t.after(() => g.close());
  await g.say('make me a push-up counter');
  for (let i = 0; i < 200 && !/Push|0/.test(g.screen()); i++) await g.tap();
  await g.tap(); await g.tap();
  await g.say('why are bananas good for you');
  const got = await g.say('undo');
  assert.match(String(got.reply ?? got.error), /A tap in an app cannot be taken back by voice/);
});
