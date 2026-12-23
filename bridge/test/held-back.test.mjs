import { test } from 'node:test';
import assert from 'node:assert/strict';

test('with an app open, moving or cancelling a meeting is not a change to the app; what is on its screen still is', async () => {
  const { changeFor } = await import('../builder/wish.mjs');
  const open = { names: [], current: 'x', open: true };
  for (const s of ["Move my meeting with Dana to four o'clock", 'Reschedule the call with Sam to Friday', 'Cancel my three o clock meeting', 'Can you move my lunch with Ana to 1 pm', '把会议改到下午四点', "Move the call with mom to Sunday", '取消明天的会议']) assert.equal(changeFor(s, open), null, s);
  for (const s of ['Show my meetings bigger', 'move the clock to the left', 'move the meeting list to the top', 'show only the first meeting', 'move the meeting row to one line', "move the dinner section to Monday's column", '把会议标题挪到上面']) assert.ok(changeFor(s, open), s);
});

test('under an app builder question a sentence that is plainly no answer waits for a tap before a cloud service gets it', async () => {
  const builder = (await import('../features/builder.mjs')).default;
  const maker = { answering: () => 'j', jobs: () => [{ id: 'j', state: 'asking' }], job: () => ({ open: false }), names: () => [], current: () => ({ id: '', open: false }), news: () => ({}), passed() {}, look() {} };
  const at = (cloud) => ({ maker, features: [], cfg: { builder: { provider: { cloud }, service: 'openai' } } });
  for (const s of ['my password is hunter2', 'the PIN is 4821', 'my PIN: 4829', '4111 1111 1111 1111', 'my card number is on the fridge', 'what about my salary as a number', '我的密码是一二三四']) {
    const said = await builder.match(s, at(true));
    assert.notEqual(said?.do, 'answer', s);
    assert.equal((await builder.match(s, at(false)))?.do === 'confirm', false, `${s} stays here with a builder on this computer`);
  }
  assert.equal((await builder.match('my password is hunter2', at(true))).do, 'confirm');
  assert.deepEqual(await builder.match('answer: my password is hunter2', at(true)), { do: 'answer', id: 'j', text: 'my password is hunter2' });
  for (const s of ['push-ups', 'count my push-ups', 'how many glasses I drink', 'every 20 minutes', 'a countdown to Friday', 'the number of pages I read', 'show one stretch at a time', '每天八杯水', '记录我的俯卧撑', 'a password generator', '一个密码生成器']) assert.equal((await builder.match(s, at(true))).do, 'answer', s);
});
