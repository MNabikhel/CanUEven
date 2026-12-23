import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';

const on = (dir) => { fs.mkdirSync(path.join(dir, 'kept', 'memory'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'memory', 'settings.json'), '{"on":true,"keep":"year"}\n'); };
const computer = (w) => ({ from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } });
const memory = (w) => w.files('Quillfeather').filter((f) => f.includes('kept/memory/'));

test('deleting the memory also takes remembered lines out of the chat on the computer', async (t) => {
  const w = await watched(t, { marks: ['Quillfeather'], before: on });
  await w.ask('My landlady is called Quillfeather');
  const said = await w.post('chat/say', { text: 'what do you remember?', language: 'en' }, computer(w));
  assert.ok(said.text.includes('Quillfeather'), `the chat shows the line: ${said.text}`);
  await w.post('pc/memory-delete', { all: true }, computer(w));
  assert.deepEqual(memory(w), []);
  const after = await w.get('chat', computer(w));
  assert.ok(!after.text.includes('Quillfeather'), `still in the chat's history: ${after.text}`);
});

for (const order of [
  'set a timer for five minutes and remember my spare key is under the Quillfeather pot',
  'set a timer for five minutes and keep a note: the spare key is under the Quillfeather pot',
  'remember my spare key is under the Quillfeather pot and set a timer for five minutes',
]) test(`a note said with another order is not written into the memory: ${order}`, async (t) => {
  const w = await watched(t, { marks: ['Quillfeather'], before: on });
  const got = await w.ask(order);
  t.diagnostic(JSON.stringify(got).slice(0, 700));
  t.diagnostic(`files: ${w.files('Quillfeather')}; model asked: ${w.model.got('Quillfeather')}`);
  assert.deepEqual(memory(w), []);
});
