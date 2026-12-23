// Made-up data only. Each test states the intended behaviour, so a failing one is a fault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { watched, fakeModel, cloud } from './fixtures/watch.mjs';

const pc = { from: 'computer', headers: { 'content-type': 'application/json' } };
const tools = (about) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ about, has: [], timers: [] })).toString('base64') } });
const answer = (q) => (q.includes('reply') || q.includes('message') ? 'Yes, from March.' : 'It is Vexelbrumm.');
async function on(t, opts = {}) {
  const w = await watched(t, { answer, ...opts });
  await w.post('pc/memory-switch', { on: true }, pc);
  assert.equal((await w.get('pc/memory', pc)).json.on, true);
  return w;
}
const lines = async (w) => (await w.get('pc/memory', pc)).json.lines.map((l) => l.said);
const desk = async (w) => (await w.post('pc/desk', {}, pc)).json.texts.map((x) => x.text);
const onDraft = (r) => tools({ kind: 'desk', step: 'draft', id: r.tool.id });

test('1a "delete that" with a draft on the display takes the sentence out of the memory and the draft with it', async (t) => {
  const w = await on(t);
  const d = await w.ask('Write a reply to Priya: yes, but only from March');
  assert.equal(d.tool?.do, 'draft');
  await w.ask('delete that', onDraft(d));
  assert.deepEqual(await lines(w), []);
  assert.doesNotMatch((await w.post('do/desk-put', { id: d.tool.id }, { headers: { 'content-type': 'application/json' } })).text, /"ok":true/);
  assert.deepEqual(await desk(w), []);
});

test('1b "delete that" on the "On your computer" screen', async (t) => {
  const w = await on(t);
  await w.ask('Put on my computer: the gate code is Quastelhof');
  const id = (await w.post('pc/desk', {}, pc)).json.texts[0].id;
  await w.ask('delete that', tools({ kind: 'desk', step: 'there', id }));
  assert.deepEqual(await lines(w), []);
  assert.deepEqual(await desk(w), []);
});

test('1c a misheard draft corrected with "no, I said ..." does not stay remembered', async (t) => {
  const w = await on(t);
  const d = await w.ask('Write a reply to Priya: the Quastelhof rash is back');
  const r = await w.ask('no, I said the cash is back', onDraft(d));
  t.diagnostic(r.reply);
  const kept = await lines(w);
  assert.ok(!kept.some((l) => l.includes('Quastelhof')), JSON.stringify(kept));
});

test('2a after "forget that", a draft of those words can still be put on the computer', async (t) => {
  const w = await on(t, { answer: 'I leave Quastelhof in May.' });
  const d = await w.ask('Write a reply to Priya: I leave Quastelhof in May');
  const f = await w.ask('forget that');
  assert.match(f.reply, /Forgotten/);
  const put = await w.post('do/desk-put', { id: d.tool.id }, { headers: { 'content-type': 'application/json' } });
  t.diagnostic(`${f.reply} | put: ${put.text} | desk: ${await desk(w)}`);
  assert.ok(!(await desk(w)).some((x) => x.includes('Quastelhof')));
});

test('2b "forgotten and deleted from the computer" while the text waits on the computer', async (t) => {
  const w = await on(t);
  await w.ask('Put on my computer: the gate code is Quastelhof');
  const f = await w.ask('forget that');
  t.diagnostic(f.reply);
  assert.ok(!(await desk(w)).some((x) => x.includes('Quastelhof')), `said "${f.reply}", desk: ${await desk(w)}`);
});

test('2c "put that on my computer" after forgetting puts the forgotten words there', async (t) => {
  const w = await on(t);
  await w.ask('My locker is at Quastelhof');
  const f = await w.ask('forget that');
  assert.match(f.reply, /Forgotten/);
  const r = await w.ask('put that on my computer');
  t.diagnostic(`${r.reply} | desk: ${await desk(w)}`);
  assert.ok(!(await desk(w)).some((x) => x.includes('Quastelhof')));
});

for (const [name, take] of [['cloud tick off', (w) => w.post('pc/memory-switch', { cloudMemory: false }, pc)], ['memory switched off for the assistant', (w) => w.post('pc/assistant-may', { id: 'own:memory', on: false }, pc)]]) {
  test(`3 "shorter" after ${name} sends the quoting answer to the cloud`, async (t) => {
    const far = await fakeModel((q) => (q.includes('Where') ? 'At Quastelhof, locker nine, on the left side of the hall.' : 'Short.'));
    t.after(() => far.close());
    const w = await on(t, { env: cloud(far) });
    await w.ask('My locker is at Quastelhof');       // said in this conversation
    await w.post('reset');                            // a new conversation: only the memory holds it now
    await w.post('pc/memory-switch', { cloudMemory: true }, pc);
    const a = await w.ask('Where is my locker?');
    assert.ok(far.got('Quastelhof'), 'with the tick the line goes along');
    const s = await take(w);
    assert.equal(s.status, 200, s.text);
    const n = far.asked.length;
    const r = await w.ask('shorter');
    t.diagnostic(`${a.reply} | ${r.reply}`);
    assert.ok(!JSON.stringify(far.asked.slice(n)).includes('Quastelhof'), 'the remembered words went to the cloud again');
  });
}
