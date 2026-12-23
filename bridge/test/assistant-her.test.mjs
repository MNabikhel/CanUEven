// "When do I see Priya next and what did I promise her": the meeting and the promise, in either order.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';

test('the meeting and the promise, in either order', async (t) => {
  const w = await watched(t, { answer: 'Four.', env: {}, before: async (dir) => {
    makeGlassStore(path.join(dir, 'apps')).keep('promises', { items: [{ text: 'Send the slides (Priya)', due: '' }, { text: 'Call the bank (Anna)', due: '' }] });
  } });
  assert.equal((await w.post('pc/connect-example', {}, { from: 'computer', headers: { 'Content-Type': 'application/json' } })).status, 200);
  const bad = [];
  for (const q of ['What did I promise Priya, and when do I see her next?', 'When do I see Priya next and what did I promise her', 'When do I see Priya next, and what did I promise her?', '我什么时候见Priya，我答应了她什么']) {
    const r = await w.ask(q), text = `${r.reply}`;
    if (!/Coffee with Priya/.test(text) || !/slides/.test(text) || /Four\./.test(text)) bad.push(`${q} -> ${text}`);
  }
  assert.deepEqual(bad, []);
});
