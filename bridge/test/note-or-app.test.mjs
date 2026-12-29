// "When did I last water the plants?" with a note that the plants need water twice a week, and the watering noted in Last Time: the app
// has the answer, and the note only has the same words. The real server and glasses, a stand-in for the AI.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { together } from './fixtures/together.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-note-')), min = 60000;
let g;
before(async () => { g = await together({ env: { DATA_DIR: dir } }); await g.call('pc/kept-switch', { on: true, encryptedOnly: false }); });
after(async () => { await g?.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const ask = async (text) => { const r = await g.say(text); await g.doubleTap(); return `${r.tool?.app?.id ?? r.tool?.kind ?? ''}: ${r.reply}`; };
const note = async (text) => { await g.say(`remember that ${text}`); await g.tap(); await g.doubleTap(); };

test('the app that has the answer gives it, and the note is still found', async () => {
  await note('the plants need water twice a week');
  assert.match(await ask('When did I last water the plants?'), /^kept: [^]*twice a week/, 'nothing in the app yet: the note is the better answer');
  await g.say('I just watered the plants');
  for (const q of ['When did I last water the plants?', 'when was the last time I watered the plants']) assert.match(await ask(q), /^last-time: Watered the plants\njust now/, q);
  for (const q of ['what did I note about the plants?', 'find my notes about the plants']) assert.match(await ask(q), /^kept: [^]*twice a week/, q);
  await g.say('记住：植物每周浇两次水'); await g.tap(); await g.doubleTap(); await g.say('我刚浇了植物');
  assert.match(await ask('我上次浇植物是什么时候？'), /^last-time: 浇了植物/); assert.match(await ask('关于植物我记了什么'), /^kept: [^]*两次/);
});
test('a note that tells of the thing itself may be newer than the app, and is shown', async () => {
  await g.say('I just washed the car'); await note('I washed the car on Sunday');
  assert.match(await ask('When did I last wash the car?'), /^kept: [^]*on Sunday/);
});
test('the time left in a meeting, with a note about the meeting room', async () => {
  await note('the meeting room code is 4471');
  assert.match(await ask('How much time is left in my meeting?'), /^kept: [^]*4471/, 'no meeting runs');
  const file = path.join(dir, 'apps', 'meeting-pilot', 'data.json'); fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ meeting: { key: 'x', start: Date.now() - 10 * min, from: Date.now() - 10 * min, end: Date.now() + 20 * min, points: [], ticks: [], steps: [] } }));
  assert.match(await ask('How much time is left in my meeting?'), /^meeting-pilot: .*(?:19|20) min/);
  assert.match(await ask('what did I note about the meeting?'), /^kept: [^]*4471/); assert.match(await ask('what is the meeting room code'), /^kept: [^]*4471/);
});
