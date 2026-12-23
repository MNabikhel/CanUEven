// Faults found by using the memory as a person would. Each test says what was promised; they fail today.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { isSecret } from '../memory/secrets.mjs';
import { add, remove, all, memoryFolder } from '../memory/store.mjs';

const PC = { from: 'computer', headers: { 'content-type': 'application/json' } };
async function remembering(t) {
  const w = await watched(t, { answer: () => 'Okay.' });
  await w.post('pc/memory-answer', { yes: true }, PC);
  w.lines = async () => (await w.get('pc/memory', { from: 'computer' })).json.lines.map((l) => l.said);
  w.fresh = async () => { await w.post('pc/memory-delete', { all: true }, PC); await w.post('reset'); };
  return w;
}
const DAY = 86400000;

test('a delete that the disk interrupted leaves no copy of the words after it is tried again', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-mem-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const first = add(folder, { at: Date.now() - 40 * DAY, said: 'my landlord is called Quastelhof' });
  add(folder, { at: Date.now(), said: 'where do I send the rent?', answer: 'To Quastelhof.', used: [first.id] });
  const real = fs.renameSync;
  const full = t.mock.method(fs, 'renameSync', (from, to) => {
    if (String(to).endsWith('.jsonl')) throw Object.assign(new Error('disk full'), { code: 'ENOSPC' });
    return real(from, to);
  });
  assert.throws(() => remove(folder, [first.id]));                         // the person is told it did not work
  full.mock.restore();
  remove(folder, [first.id]);                                              // ... and deletes it again
  all(folder);
  const onDisk = fs.readdirSync(memoryFolder(folder)).map((f) => fs.readFileSync(path.join(memoryFolder(folder), f), 'utf8')).join('');
  assert.ok(!onDisk.includes('Quastelhof'), onDisk);
});

test('passwords, codes and account numbers said in everyday ways are not written down', () => {
  const kept = [
    '4471 is my PIN', 'I changed my PIN to four four seven one', 'My PUK is 12345678', 'Your verification number was 482913', 'It texted me 482913 to verify',
    'My bank details are 12-34-56 and 87654321', 'Use 4471 to get into the building', 'My locker is number 12 and it opens with 4471', 'For the front door use 4471', 'bike lock 4471',
    'Our wifi is called Home and the key is Tulip2024', 'My national ID is S1234567D',
    '银行账户12345678', '社保号是123456789', '短信发来482913', '用4471开门', '按4471进楼', '单元门4471', '门口按4471就能开',
  ].filter((s) => !isSecret(s));
  assert.deepEqual(kept, []);
});

test('harmless sentences with a number are not lost', () => {
  assert.deepEqual(['The garage is 200 metres away', 'The code review is at 1500', 'I read page 214 of the combination book'].filter(isSecret), []);
});

test('"Forget X and <another wish>" does not delete anything, and says so', async (t) => {
  const w = await remembering(t);
  for (const [fact, order] of [
    ['Priya is my manager', 'Forget what I said about Priya and set a timer for five minutes'],
    ['我的工资是九万', '忘掉我说的关于工资的话，然后定一个五分钟的计时器'],
  ]) {
    await w.fresh(); await w.ask(fact);
    const r = await w.ask(order);
    assert.match(r.reply, /Nothing was done, deleted|没有删除/, `${order} -> ${r.reply}`);
    assert.ok((await w.get('pc/memory', { from: 'computer' })).json.lines.some((l) => l.said === fact), `${order} deleted it`);
  }
});

test('ordinary ways to take back the last sentence take it out of the memory', async (t) => {
  const w = await remembering(t), stayed = [];
  for (const order of ['Forget I said that', 'No, forget that', 'Actually, forget what I just told you', 'Delete that from your memory', 'Take that out of your memory', '把刚才那句删掉', '刚才那句别记']) {
    await w.fresh(); await w.ask('My cousin owes me money');
    const r = await w.ask(order);
    if ((await w.lines()).includes('My cousin owes me money') && r.tool?.do !== 'forget') stayed.push(`${order} -> ${r.reply}`);
  }
  assert.deepEqual(stayed, []);
});

test('asking to have one subject forgotten in other words is understood', async (t) => {
  const w = await remembering(t), missed = [];
  for (const [fact, order] of [['My salary is 90000', 'Please forget my salary'], ['我的工资是九万', '把我说过的关于工资的话删掉']]) {
    await w.fresh(); await w.ask(fact);
    const r = await w.ask(order);
    if (r.tool?.do !== 'forget' && (await w.lines()).includes(fact)) missed.push(`${order} -> ${r.reply}`);
  }
  assert.deepEqual(missed, []);
});

test('"forget that" after an answer that showed a remembered line is about that line too', async (t) => {
  const w = await remembering(t);
  await w.ask('My shoe size is 43'); await w.post('reset');
  const shown = await w.ask('What size shoes should I buy?');
  assert.match(shown.reply, /You said .*My shoe size is 43/s);
  const r = await w.ask('forget that');
  assert.ok(r.tool?.do === 'forget' || !(await w.lines()).includes('My shoe size is 43'), r.reply);
});
