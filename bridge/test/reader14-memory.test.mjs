// Made-up data only. Each test fails while a copy of forgotten words survives.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

const J = { 'Content-Type': 'application/json' };
const pc = { from: 'computer', headers: J };
const phone = { headers: J };
async function start(t, answer) {
  const w = await watched(t, answer ? { answer } : {});
  assert.equal((await w.post('pc/memory-answer', { yes: true }, pc)).json.on, true);
  return w;
}
const waiting = async (w) => (await w.post('pc/desk', {}, pc)).json.texts.map((x) => x.text);
async function forget(w, order) {
  const r = await w.ask(order);
  const id = r.tool?.items?.[0]?.id;
  if (id) assert.equal((await w.post('do/kept-forget', { id }, phone)).json.ok, true);
  const left = (await w.get('pc/memory', pc)).json.lines.map((l) => l.said);
  return { r, left };
}

test('A: "What do you remember?" put on the computer, then forgotten', async (t) => {
  const w = await start(t);
  await w.ask('My locker word is Quastelhof');
  await w.ask('What do you remember?');
  await w.ask('Put that on my computer');
  const before = await waiting(w);
  assert.match(before.join('\n'), /Quastelhof/, 'precondition: it is on the computer');
  const { left } = await forget(w, 'Forget what I said about the locker');
  assert.doesNotMatch(left.join('\n'), /Quastelhof/, 'precondition: forgotten');
  assert.deepEqual((await waiting(w)).filter((x) => /Quastelhof/.test(x)), []);
});

test('B: an answer quoting a remembered line, put on the computer, the line deleted under My things', async (t) => {
  const w = await start(t, (q) => (/where/i.test(q) && /Quastelhof/.test(q) ? 'Your sister lives in Quastelhof.' : 'Fine.'));
  await w.ask('My sister Anna lives in Quastelhof');
  await w.post('reset');
  await w.ask('Where does my sister Anna live?');
  await w.ask('Put that on my computer');
  assert.match((await waiting(w)).join('\n'), /Quastelhof/, 'precondition');
  const line = (await w.get('pc/memory', pc)).json.lines.find((l) => /lives in Quastelhof/.test(l.said));
  await w.post('pc/memory-delete', { id: line.id }, pc);
  assert.deepEqual((await waiting(w)).filter((x) => /Quastelhof/.test(x)), []);
});

test('C: a long answer about what was said, put on the computer, then "delete" under My things', async (t) => {
  const long = `Quastelhof sounds lovely. ${'Here is one more idea for the day out. '.repeat(14)}`;
  const w = await start(t, () => long);
  await w.ask('I am planning a trip to Quastelhof');
  await w.ask('Put that on my computer');
  assert.match((await waiting(w)).join('\n'), /Quastelhof/, 'precondition');
  const line = (await w.get('pc/memory', pc)).json.lines[0];
  await w.post('pc/memory-delete', { id: line.id }, pc);
  assert.deepEqual((await waiting(w)).filter((x) => /Quastelhof/.test(x)), []);
});

test('E: the computer chat window, then a sentence and "forget that"', async (t) => {
  const w = await start(t, () => 'Fine.');
  await w.ask('My sister Anna lives in Quastelhof');
  await w.post('reset');
  const c = await w.post('chat/say', { text: 'Where does my sister Anna live?', language: 'en' }, { from: 'computer', headers: { ...J, Origin: `http://localhost:${w.port}` } });
  t.diagnostic(`${c.status} ${c.text.slice(0, 300)}`);
  await w.ask('I bought Zimtstern biscuits today');
  const r = await w.ask('forget that');
  t.diagnostic(r.reply);
  const left = (await w.get('pc/memory', pc)).json.lines.map((l) => l.said);
  assert.doesNotMatch(left.join('\n'), /Zimtstern/);
});
