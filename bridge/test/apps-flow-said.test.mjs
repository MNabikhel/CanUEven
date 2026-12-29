// An answer that is tapped opens its app on what was asked; points said beforehand are used for twelve hours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';
import { open, hears } from './fixtures/glassapp.mjs';

test('an answer that is tapped opens the app on what was asked, and keeps nothing of it', async (t) => {
  const g = await together();
  t.after(() => g.close());
  const early = () => new Promise((r) => setTimeout(r, 30));
  let r = await g.say('现在能给成都打电话吗');
  assert.equal(r.tool?.do, 'visit', r.reply); assert.match(g.screen(), /成都/);
  await g.pass(2); await early(); await g.tap(); await g.pass(4);
  assert.match(g.screen(), /成都/, 'opened on Chengdu, not on the example');
  await g.doubleTap(); await g.pass(2);
  await g.say('open Far Windows'); await g.pass(3);
  assert.doesNotMatch(g.screen(), /成都|Chengdu/, `the next time it is what it was: ${g.screen()}`);
});

test('Meeting Pilot uses points that were said beforehand for 12 hours, as docs/security.md promises', async () => {
  const said = new Date(2026, 11, 29, 20, 0), { kept } = await hears('meeting-pilot', 'The points for my meeting are budget next hiring plan next dates', { at: said });
  assert.equal(kept.ahead.points.length, 3);
  for (const [hours, points] of [[11.9, 3], [12.1, 0], [40, 0]]) {
    const a = open('meeting-pilot', { at: new Date(+said + hours * 3600000), kept: structuredClone(kept) });
    await a.start(); await a.tap();
    assert.equal(a.kept.ahead, null, 'they are gone once a meeting starts');
    assert.equal(a.kept.meeting.points.length, points, `${hours} hours later`);
  }
});
