import { test } from 'node:test';
import assert from 'node:assert/strict';

test('with an app open, moving or cancelling a meeting is not a change to the app; what is on its screen still is', async () => {
  const { changeFor } = await import('../builder/wish.mjs');
  const open = { names: [], current: 'x', open: true };
  for (const s of ["Move my meeting with Dana to four o'clock", 'Reschedule the call with Sam to Friday', 'Cancel my three o clock meeting', 'Can you move my lunch with Ana to 1 pm', '把会议改到下午四点', '取消明天的会议']) assert.equal(changeFor(s, open), null, s);
  for (const s of ['Show my meetings bigger', 'move the clock to the left', 'move the meeting list to the top', 'show only the first meeting']) assert.ok(changeFor(s, open), s);
});
