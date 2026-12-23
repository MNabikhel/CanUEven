// Four faults in keeping and remembering, found by lane-hunt on the joined branch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keptRequest, find } from '../features/kept.mjs';
import { memoryRequest } from '../memory/sentences.mjs';
import { watched } from './fixtures/watch.mjs';

const pc = { from: 'computer', headers: { 'content-type': 'application/json' } };

test('"I forgot where ..." in Chinese offers to delete nothing', () => {
  for (const s of ['忘记我把车停在哪了', '忘记门禁密码了', '忘了车停哪了', '忘记钥匙放哪了']) {
    assert.ok(!String(keptRequest(s)?.do).startsWith('forget'), `notes: ${s}`);
    assert.ok(!String(memoryRequest(s)?.do).startsWith('forget'), `memory: ${s}`);
  }
  assert.equal(keptRequest('忘掉护照号码')?.do, 'forget');
});

test('a question that begins "记得" is not offered to be kept', () => {
  for (const s of ['记得我护照放哪了', '记得我车停在几楼', '记得钥匙放哪']) assert.notEqual(keptRequest(s)?.do, 'keep', s);
  assert.equal(keptRequest('记住我的护照在抽屉里')?.do, 'keep');
});

test('where the car is: not what a car park costs', () => {
  const items = [{ id: 'a', kind: 'said', at: 1, text: 'I parked on level 3, row F' }, { id: 'b', kind: 'said', at: 2, text: 'The parking fee is 12 pounds' }];
  assert.deepEqual(find(items, 'where did I park', { parking: true }).map((i) => i.id), ['a']);
  assert.deepEqual(find([items[1]], 'where did I park', { parking: true }).map((i) => i.id), ['b']);
});

test('"forget my locker code" offers the note about the locker number', async (t) => {
  const w = await watched(t);
  await w.post('pc/kept-switch', { on: true }, pc);
  await w.post('pc/kept-save', { text: 'My locker number is 112' }, pc);
  const r = await w.ask('forget my locker code');
  assert.equal(r.tool?.do, 'forget', r.reply);
});

test('"forget my locker code" with notes off is not sent to the model', async (t) => {
  const w = await watched(t);
  const r = await w.ask('forget my locker code');
  assert.equal(w.model.asked.length, 0, r.reply);
  assert.match(r.reply, /Notes are switched off/);
});
