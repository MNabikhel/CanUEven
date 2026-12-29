// "undo" after a tap in an app or in steps, with a question asked in between: it says that a tap is not taken back.
// It used to fail ("That did not work. Try again.").
import test from 'node:test';
import assert from 'node:assert/strict';
import { together, reply } from './fixtures/together.mjs';

test('"undo" after a tap in an app and then a question says that the tap cannot be taken back', async (t) => {
  const g = await together(); t.after(() => g.close());
  await g.say('make me a push-up counter');
  for (let i = 0; i < 200 && !/Push|0/.test(g.screen()); i++) await g.tap();
  await g.tap(); await g.tap();
  await g.say('why are bananas good for you');
  const got = await g.say('undo');
  assert.match(String(got.reply ?? got.error), /A tap in an app cannot be taken back by voice/);
});

test('after a tap in an app that was changed before, the sentence that takes the change back is named, and it works', async (t) => {
  const g = await together(); t.after(() => g.close());
  await g.say('make me an app that counts my push-ups'); await g.say('goal 30'); await g.tap();
  const r = await g.say('undo that'); assert.equal(r.reply, 'A tap in an app cannot be taken back by voice. To take back the app\'s last change, say "undo the change to Push-Ups".');
  assert.match((await g.say('撤销')).reply, /^在应用里轻点做的事，不能用语音撤销。要撤销这个应用的上一次修改，请说“恢复Push-Ups的上一个版本”。$/);
  assert.match((await g.say('undo the change to Push-Ups')).reply, /as it was before the last change/);
  await g.tap(); assert.equal((await g.say('undo that')).reply, 'A tap in an app cannot be taken back by voice.', 'no earlier version: none is promised');
});

test('a second "undo that" after a change by the AI says what takes one more change back, or that there is none', async (t) => {
  const g = await together(); t.after(() => g.close());
  g.answers.push(...['one', 'two', 'three'].map((mark) => reply('Bin Day', mark)));
  await g.say('make me an app that shows my bin days'); await g.shows(/is ready/); await g.tap();
  for (const change of ['make the text bigger', 'make the text smaller']) { await g.say(change); await g.shows(/is changed/); await g.tap(); }
  assert.match((await g.say('undo that')).reply, /as it was before the last change/);
  assert.equal((await g.say('undo that')).reply, 'Taken back already. To go back one change more, say "undo the change to Bin Day".');
  assert.match((await g.say('undo the change to Bin Day')).reply, /as it was before the last change/);
  assert.equal((await g.say('撤销')).reply, '没有撤回：这个应用没有更早的版本。');
});
