// The memory (memory/, features/memory.mjs): the four hard rules, and what readers of the larger one found.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched, fakeModel, cloud } from './fixtures/watch.mjs';
import * as store from '../memory/store.mjs';
import { worthKeeping, order } from '../memory/words.mjs';
import { modelHere } from '../memory/index.mjs';

const json = { 'content-type': 'application/json' };
const pc = { from: 'computer', headers: json };
const phone = (about = null) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ about, has: [], timers: [] })).toString('base64') } });
const folder = (dir) => path.join(dir, 'kept');
const on = (...said) => (dir) => { store.setOn(folder(dir), true); for (const s of said) store.add(folder(dir), s); };
const said = (w) => store.read(folder(w.dir)).lines.map((l) => l.said);
const tap = (w, id) => w.post('do/kept-forget', { id }, { headers: json });
const sent = (w, from = 0) => JSON.stringify(w.model.asked.slice(from));

test('nothing is kept without the yes; after it, the person\'s sentence and no answer', async (t) => {
  const w = await watched(t, { marks: ['Kumquathof'], answer: 'The answer is Zirbelholz.' });
  await w.ask('My boat is called Kumquathof');
  assert.deepEqual(w.files('Kumquathof'), []);
  assert.equal((await w.get('pc/memory-ask', pc)).json.ask, true);
  await w.post('pc/memory-answer', { yes: true }, pc);
  await w.ask('My boat is called Kumquathof', phone());
  await w.listen();
  assert.equal(said(w)[0], 'My boat is called Kumquathof');
  assert.equal(fs.readFileSync(path.join(folder(w.dir), 'memory.json'), 'utf8').includes('Zirbelholz'), false);
});

test('not with Work IQ, take-backs, passwords, notes or orders to the memory', () => {
  for (const s of ['My boss is rude, forget that', 'Off the record I hate it', 'My password is Tulip9', 'Remember that the bins go out', 'The code is secret, never mind', '别记这个我很烦', 'Forget that', 'What do you remember?']) assert.equal(worthKeeping(s), false, s);
  for (const s of ['My sister Anna lives in Leeds', 'Set a timer for five minutes', '我的船是红色的']) assert.equal(worthKeeping(s), true, s);
  assert.equal(order('Forget that'), 'forgetLast');
  assert.equal(order('forget that meeting tomorrow'), null);
});

test('remembered lines go to a model on this computer only', async (t) => {
  const here = { provider: { name: 'lmstudio', cloud: false }, llmUrl: 'http://127.0.0.1:1234/v1' };
  assert.equal(modelHere(here), true);
  assert.equal(modelHere({ ...here, llmUrl: 'http://192.168.1.9:1234/v1' }), false);
  const w = await watched(t, { before: on('My shoes are size 43 Mondfalter') });
  await w.ask('What size are my shoes?');
  assert.ok(sent(w).includes('Mondfalter'));
  const far = await fakeModel('Four.'); t.after(() => far.close());
  const c = await watched(t, { env: cloud(far), before: on('My shoes are size 43 Mondfalter') });
  await c.ask('What size are my shoes?');
  await c.ask('And my shoes again?');
  assert.equal(far.got('Mondfalter'), false);
  assert.equal((await c.get('pc/memory', pc)).json.here, false);
});

test('an answer that had a line beside it is not printed (LOG_TEXT=1), not copied, and gone after the deletion', async (t) => {
  const w = await watched(t, { env: { LOG_TEXT: '1' }, before: on('My shoes are the Haselrute pair'), answer: (q) => (/shoes/.test(q) ? 'The Haselrute pair.' : 'Four.') });
  await w.ask('Which are my shoes?');
  for (let i = 0; i < 6; i++) await w.ask(`Count to ${i + 2}`);      // the question of the line slides out of the conversation
  assert.equal(w.printed().includes('Haselrute'), false, 'never in the window');
  const line = (await w.get('pc/memory', pc)).json.lines.find((l) => l.said.includes('Haselrute'));
  await w.post('pc/memory-delete', { id: line.id }, pc);
  const n = w.model.asked.length;
  await w.ask('What is two and two?');
  await w.ask('shorter');
  assert.equal(sent(w, n).includes('Haselrute'), false);
});

test('"put that on my computer" does not copy an answer that had a line beside it', async (t) => {
  const w = await watched(t, { before: on('My locker is at Quastelhof'), answer: 'At Quastelhof.' });
  await w.ask('Where is my locker?');
  await w.ask('Put that on my computer', phone());
  assert.equal((await w.post('pc/desk', {}, pc)).text.includes('Quastelhof'), false);
});

test('"forget that" deletes nothing by itself: the whole line is shown, and the tap takes that one', async (t) => {
  const w = await watched(t, { before: on() });
  await w.ask('My boat is red', phone());
  await w.ask('My car is blue', phone());
  const r = await w.ask('forget that', { ...phone(), tap: false });
  assert.deepEqual([r.tool.do, r.tool.items.map((i) => i.text)], ['forget', ['My car is blue']], r.reply);
  assert.deepEqual(said(w), ['My boat is red', 'My car is blue']);
  assert.equal((await tap(w, r.tool.items[0].id)).json.ok, true);
  assert.deepEqual(said(w), ['My boat is red']);
  assert.match((await w.ask('forget that', phone())).reply, /not kept/i);
});

test('after a sentence that was not kept, nothing older is offered', async (t) => {
  const w = await watched(t, { before: on() });
  await w.ask('My boat is red');
  await w.ask('Do not remember this, my car is blue');
  const r = await w.ask('forget that', { ...phone(), tap: false });
  assert.match(r.reply, /not kept/i);
  assert.equal(r.tool, undefined);
});

test('a long line, a wider order and Memory switched off for the assistant lead to the computer, with nothing to tap', async (t) => {
  const w = await watched(t, { before: on() });
  const none = async (first, then) => {
    if (first) await w.ask(first, phone());
    const r = await w.ask(then, { ...phone(), tap: false });
    assert.equal(r.tool, undefined, `${then}: ${r.reply}`);
    assert.match(r.reply, /My things/);
  };
  await none(`Note that not: ${'a very long story about my holiday '.repeat(8)}`.replace('Note that not: ', 'Yesterday '), 'forget that');
  await none(null, 'delete my memory');
  await none(null, 'forget what I said about the boat');
  await w.ask('My boat is red', phone());
  await w.post('pc/assistant-may', { id: 'own:memory', on: false }, pc);
  await none(null, 'forget that');
  assert.equal(said(w).length, 2);
});

test('a file that cannot be read is left as it is, and nothing is deleted by age or number', async (t) => {
  const w = await watched(t, { before: (d) => { fs.mkdirSync(folder(d), { recursive: true }); fs.writeFileSync(path.join(folder(d), 'memory.json'), '{ broken'); } });
  await w.ask('My boat is red');
  assert.equal((await w.get('pc/memory', pc)).json.damaged, true);
  assert.equal(fs.readFileSync(path.join(folder(w.dir), 'memory.json'), 'utf8'), '{ broken');
  const old = await watched(t, { before: (d) => { store.setOn(folder(d), true); store.add(folder(d), 'From long ago', 1000); } });
  await old.ask('My boat is red');
  assert.deepEqual(said(old), ['From long ago', 'My boat is red']);
});

test('the screen is this computer\'s own: not the phone, not another page', async (t) => {
  const w = await watched(t, { before: on('My boat is red') });
  assert.equal((await w.get('pc/memory')).status, 404);
  assert.equal((await w.post('pc/memory-delete', { all: true }, { headers: json })).status, 404);
  assert.equal((await w.post('pc/memory-delete', { all: true }, { from: 'computer', headers: { ...json, Origin: 'http://evil.example' } })).status, 403);
  assert.deepEqual(said(w), ['My boat is red']);
});

test('a follow-up to an answer that had a line beside it is such an answer too', async (t) => {
  const w = await watched(t, { env: { LOG_TEXT: '1' }, before: on('My bicycle stands behind Quastelhof'), answer: 'Behind Quastelhof.' });
  await w.ask('Where is my bicycle?');
  await w.ask('And how do I walk there?');
  await w.ask('Keep that', phone());
  assert.equal((await w.post('pc/desk', {}, pc)).text.includes('Quastelhof'), false);
  assert.equal(w.printed().includes('Quastelhof'), false);
});

test('one line for a sentence said twice, and after the tap no copy of it', async (t) => {
  const w = await watched(t, { before: on() });
  await w.ask('My boat is red', phone());
  await w.ask('My boat is red', phone());
  const r = await w.ask('forget that', { ...phone(), tap: false });
  await tap(w, r.tool.items[0].id);
  assert.deepEqual(said(w), []);
});

test('not kept: a sentence put right out of two, an example that was pressed, spoken codes and private words', async (t) => {
  const w = await watched(t, { before: on() });
  await w.ask('Is there a clinic in Austria?', phone());
  await w.ask('No, I said Australia, but do not remember this', phone());
  await w.ask('No, I said Belgium', phone());
  await w.ask('I just watered the plants', { headers: { ...phone().headers, 'x-canned': '1' } });
  assert.deepEqual(said(w), ['Is there a clinic in Austria?']);
  for (const s of ["I am pregnant, it's a secret", "I am pregnant, it's private", "I am pregnant, don't add it to memory", "Don't tell a soul but I am pregnant", '我怀孕了，不要告诉别人', '这是秘密', '别告诉我妈', 'the alarm is four four seven one', 'the keypad is 4471', 'our internet key is BlueHorse99', 'for the door it is 4471', 'Confidentially, I am leaving', 'forget you heard that']) assert.equal(worthKeeping(s), false, s);
  for (const s of ['The door is red', 'We have one dog and two cats', 'My private school was in Leeds']) assert.equal(worthKeeping(s), true, s);
});

test('offered for a tap only what one page shows whole; a line that is not ours leaves the file alone', async (t) => {
  for (const long of ['ฉันจอดรถไว้ที่ชั้นสามข้างลิฟต์สีเขียวใกล้ร้านกาแฟในอาคารใหญ่หลังนั้นเอง'.repeat(2), Array(8).fill('W'.repeat(17)).join(' ')]) {
    const w = await watched(t, { before: on() });
    await w.ask(long, phone());
    const r = await w.ask('forget that', { ...phone(), tap: false });
    assert.equal(r.tool, undefined, r.reply);
  }
  const text = JSON.stringify({ on: true, asked: true, lines: [{ said: 'no id here' }] });
  const w = await watched(t, { before: (d) => { fs.mkdirSync(folder(d), { recursive: true }); fs.writeFileSync(path.join(folder(d), 'memory.json'), text); } });
  await w.ask('My boat is red');
  assert.equal(fs.readFileSync(path.join(folder(w.dir), 'memory.json'), 'utf8'), text);
});

test('the tap sent twice is still yes; a note shown before an app wish is not what "forget that" means', async (t) => {
  const w = await watched(t, { before: on() });
  await w.ask('My boat is red', phone());
  const r = await w.ask('forget that', { ...phone(), tap: false });
  await tap(w, r.tool.items[0].id);
  assert.equal((await tap(w, r.tool.items[0].id)).json.ok, true);
  await w.ask('Remember that the spare chair is in the shed', phone());
  await w.ask('Where is the spare chair?', phone());
  await w.ask('Create a chess game', phone());
  const after = await w.ask('forget that', { ...phone(), tap: false });
  assert.deepEqual(after.tool?.items.map((i) => i.text), ['Create a chess game'], after.reply);
});

test('through a proxy nothing remembered is sent', () => {
  const here = { provider: { cloud: false }, llmUrl: 'http://127.0.0.1:1234/v1' };
  const was = { ...process.env };
  Object.assign(process.env, { NODE_USE_ENV_PROXY: '1', HTTP_PROXY: 'http://proxy.example:80', NO_PROXY: '' });
  try { assert.equal(modelHere(here), false); process.env.NO_PROXY = '127.0.0.1'; assert.equal(modelHere(here), true); }
  finally { for (const k of ['NODE_USE_ENV_PROXY', 'HTTP_PROXY', 'NO_PROXY']) if (k in was) process.env[k] = was[k]; else delete process.env[k]; }
});
