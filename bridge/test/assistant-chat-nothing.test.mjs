// The computer chat says it too: an order that nothing took is answered in our own words, not the model's "done".
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

test('in the chat: the plain words, not those of a model that claims it did it', async (t) => {
  const w = await watched(t, { answer: 'Done, I did that for you.' });
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' }, bad = [];
  for (const [text, language] of [['turn off the lights', 'en'], ['order a pizza', 'en'], ['add milk to my list and undo that', 'en'], ['关掉客厅的灯', 'zh'], ['delete my shopping list and order a pizza', 'en'], ['send Priya the slides', 'en'], ['can you turn off the lights', 'en'], ['please order me a pizza', 'en']]) {
    const res = await w.post('chat/say', { text, language }, { from: 'computer', headers });
    const line = JSON.parse(res.text.trim().split('\n').at(-1)).line;
    // what is not there at all is said by features/cant.mjs, and the model is not asked
    if (!/Nothing was|什么都没有|I can't do that yet|这个我还没法做|I did not do that|这件事我没有做/.test(`${line.text} ${JSON.stringify(line.tool ?? '')}`) || /Done, I did/.test(line.text)) bad.push(`${text} -> ${JSON.stringify(line)}`);
  }
  assert.deepEqual(bad, []);
});
