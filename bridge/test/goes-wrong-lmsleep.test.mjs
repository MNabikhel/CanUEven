// LM Studio quitting, updating or putting the model away while something is asked of it: what the person is
// told. A made-up LM Studio stands in; nothing leaves this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeProvider } from '../providers.mjs';

/** A made-up LM Studio. chat(res) writes the answer; list: the status of its model list, 0 for no answer at all. */
async function lmStudio(t, { chat = null, list = 200 } = {}) {
  const lm = { chat, list };
  const server = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
      if (req.url === '/v1/chat/completions') return lm.chat(res, out);
      if (!lm.list) return;
      if (lm.list !== 200) return out(lm.list, 'Service Unavailable');
      out(200, { models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }] }] });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  lm.env = { LLM_URL: `http://127.0.0.1:${server.address().port}/v1` };
  return lm;
}
const stream = (...events) => (res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  res.end(events.map((e) => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join(''));
};
const piece = (content, finish) => ({ choices: [{ delta: { content }, ...(finish ? { finish_reason: finish } : {}) }] });
const ask = (lm, extra = {}) => makeProvider({ ...lm.env, ...extra }).ask({ system: 's', history: [{ role: 'user', content: 'hello' }], onProgress: () => {} });

test('a reply that just ends, with no end mark, is not taken for the whole answer', async (t) => {
  const lm = await lmStudio(t, { chat: stream(piece('The quick brown ')) });
  await assert.rejects(ask(lm), /^Error: The model server stopped in the middle of its reply\.$/);
  // either mark is enough: a server that leaves one of them out is not turned away
  lm.chat = stream(piece('All of it.', 'stop'));
  assert.equal((await ask(lm)).message.content, 'All of it.');
  lm.chat = stream(piece('All of it.'), '[DONE]');
  assert.equal((await ask(lm)).message.content, 'All of it.');
});
