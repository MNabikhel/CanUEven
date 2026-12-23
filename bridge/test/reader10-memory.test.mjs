// The memory on, the real bridge with a stand-in model: what was taken back, or said with a note, must not be in kept/memory/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';

const yes = (dir) => { fs.mkdirSync(path.join(dir, 'kept', 'memory'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'memory', 'settings.json'), '{"on":true,"keep":"year"}\n'); };

const on = (t) => watched(t, { before: yes });
const held = async (w) => (await w.get('pc/memory', { from: 'computer' })).json.lines.map((l) => l.said);

test('control: an ordinary sentence is remembered', async (t) => {
  const w = await on(t);
  await w.ask('My sister Anna lives in Quastelhof');
  assert.ok((await held(w)).some((l) => l.includes('Quastelhof')));
});

test('"X, and forget that" does not delete the earlier, unrelated sentence', async (t) => {
  const w = await on(t);
  await w.ask('My sister Anna lives in Quastelhof');
  const got = await w.ask('My boss Zorblat is a liar, and forget that');
  assert.ok((await held(w)).some((l) => l.includes('Quastelhof')), `answered: ${got.reply}`);
});

for (const said of [
  'My boss Zorblat is a liar, delete that.',
  'My boss Zorblat is a liar. Erase that.',
  'My boss Zorblat is a liar but forget that',
  'My boss Zorblat is a liar, actually forget that',
  '我老板Zorblat爱撒谎，删掉这句话',
  '我老板Zorblat爱撒谎但是忘掉这个',
  'I am selling Zorblat but remember to call the agent',
  'I am selling Zorblat so make a note to call the agent',
  '我要卖Zorblat但是记住给中介打电话',
]) {
  test(`not to be written to the memory: ${said}`, async (t) => {
    const w = await on(t);
    const got = await w.ask(said);
    assert.deepEqual((await held(w)).filter((l) => l.includes('Zorblat')), [], `answered: ${got.reply}`);
  });
}
