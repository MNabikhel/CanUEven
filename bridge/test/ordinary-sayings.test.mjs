// Ordinary sentences that did something else than what was said, or said "OK." to what was not done. Each is said to the real server
// with the real glasses code (fixtures/together.mjs), and beside it stand its neighbours, which have to go where they always went.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';

let g = await together();
const first = g, names = () => g.tools.timers.map((t) => t.label);
after(() => first.close());
/** New glasses; every sentence in turn; what came of the last one. */
async function said(...all) { g = await g.anew(); let r; for (const text of all) r = await g.say(text); return r; }

test('"thanks, that\'s all" right after a timer or a reminder leaves it running', async () => {
  for (const bye of ["thanks, that's all", "that's all", "that's all, thank you", "thank you, that's it", 'thanks, never mind', "No, that's all. Thanks!"]) {
    for (const before of [['set a pasta timer for nine minutes'], ['set a pasta timer for nine minutes', 'who wrote Hamlet?']]) {
      assert.equal((await said(...before, bye)).reply, 'OK.', bye); assert.deepEqual(names(), ['pasta'], `${before.length}: ${bye}`);
    }
  }
  await said('remind me in three hours to take my pills', "thanks, that's all"); assert.deepEqual(names(), ['take my pills']);
  await said('set a tea timer for five minutes', 'set a rice timer for ten minutes', "ok thanks, that's all"); assert.deepEqual(names(), ['tea', 'rice']);
});

test('... and what is meant for the timer still stops it, above all one that rings', async () => {
  for (const stop of ["I'm done", 'all done, thanks', "it's done, thanks", 'enough, thank you', 'stop', 'cancel it', "that's all, stop the timer", "I don't need the timer, thanks"]) {
    await said('set a pasta timer for nine minutes', stop); assert.deepEqual(names(), [], stop);
  }
  for (const stop of ["thanks, that's all", "that's it"]) {
    await said('set a pasta timer for one minute'); await g.pass(62); assert.match(g.screen(), /Pasta/i);
    await g.say(stop); assert.deepEqual(names(), [], stop);
  }
});
