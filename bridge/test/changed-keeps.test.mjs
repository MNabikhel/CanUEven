// Faults found by making 25 apps and changing each four times by talking, with stand-in models that answer well
// and badly. All words and apps are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together, reply } from './fixtures/together.mjs';
import { fitted } from '../glasses/paint.js';

const made = async (g) => { await g.say('Make me an app that counts Quastel push-ups.'); assert.ok(await g.shows(/is ready|Tap: one more/)); if (/Tap: open/.test(g.screen())) await g.tap(); };
const change = async (g, said, answer) => {
  g.answers.push(answer);
  const r = await g.say(said);
  if (r.tool?.do === 'offer') await g.tap();
  assert.ok(await g.shows(/is changed|could not be changed/), g.screen());
  return g.screen().replace(/\n/g, ' ');
};

test('a change keeps the name of the app unless a new one is asked for, whatever the model calls it', { timeout: 180000 }, async () => {
  const g = await together();
  try {
    await made(g);
    assert.match(await change(g, 'make the numbers bigger', reply('Counter Thing', 'v1')), /"Push-Ups" is changed/);
    await g.tap();
    assert.match(await change(g, 'add a line that cheers me on', reply('Push-Ups The Very Long And Detailed One', 'v2')), /"Push-Ups" is changed/);
    await g.tap();
    assert.match(await change(g, 'call it Morning Reps', reply('Morning Reps', 'v3')), /"Morning Reps" is changed/);
  } finally { await g.close(); }
});

test('"put the name on top" with the app on the display is a change to it, not an order for something else', { timeout: 180000 }, async () => {
  const g = await together();
  try {
    await made(g);
    const before = g.builds(), r = await g.say('put the name on top');
    assert.doesNotMatch(String(r.reply), /could not work that out/i);
    if (r.tool?.do === 'offer') await g.tap();
    assert.ok(await g.shows(/is changed/), g.screen());
    assert.ok(g.builds() > before);
  } finally { await g.close(); }
});

test('a number wider than the whole display is made to fit; a figure on its way out stays as it is', () => {
  const figure = (at, text) => ({ text, at: [at, 140], size: 140, align: 'center' });
  assert.ok(fitted(figure(288, '987654321012345'), 1100) > 0);
  assert.equal(fitted(figure(560, '12'), 160), 0);
  assert.equal(fitted(figure(288, '1234'), 310), 0);
});

// The main chat's condition: such a sentence goes to a cloud builder only under a yes for this app that is still open.
test('"put the name on top" leaves the computer under an open yes for that app, not once it is closed or the yes has ended', { timeout: 180000 }, async () => {
  const g = await together({ cloud: true });
  try {
    const first = await g.say('Make me an app that counts Quastel push-ups.');
    if (first.tool?.do === 'offer') await g.tap();
    assert.ok(await g.shows(/is ready|Tap: one more/), g.screen()); if (/Tap: open/.test(g.screen())) await g.tap();
    const at = g.builds('cloud');
    g.answers.push(reply('Push-Ups', 'v1'));
    const r = await g.say('put the name on top');
    if (r.tool?.do === 'offer') await g.tap();                                  // the yes for this app
    assert.ok(await g.shows(/is changed/), g.screen()); assert.ok(g.builds('cloud') > at, 'under the yes it goes'); await g.tap();
    for (const end of ['close the app', 'new conversation']) {
      await g.say(end);
      const before = g.builds('cloud');
      const after = await g.say('put the name on top');
      assert.notEqual(after.tool?.do, 'watch', `${end}: ${after.reply}`);
      assert.equal(g.builds('cloud'), before, `${end}: it left`);
    }
  } finally { await g.close(); }
});
