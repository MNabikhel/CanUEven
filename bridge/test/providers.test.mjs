// The local model provider against a stand-in for LM Studio that misbehaves the way the
// real one does while it swaps models: it answers 500 with an error page.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { openAiCompatible } from '../providers.mjs';

const PAGE = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Error</title>\n</head>\n<body>\n<pre>Internal Server Error</pre>\n</body>\n</html>\n';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lm = { seen: [], fail: 0, loadMs: 0, loadDoneAt: 0 };
const server = http.createServer((req, res) => {
  let text = '';
  req.on('data', (c) => { text += c; });
  req.on('end', async () => {
    const json = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/api/v1/models') return json({ models: [{ type: 'llm', key: 'test/model', loaded_instances: [] }] });        // on disk, not in memory yet
    const asked = JSON.parse(text);
    const said = asked.messages.at(-1).content;
    lm.seen.push({ said, at: Date.now() });
    if (said === 'Hi') { await sleep(lm.loadMs); lm.loadDoneAt = Date.now(); return json({ choices: [{ message: { role: 'assistant', content: '' } }] }); }
    if (lm.fail > 0) { lm.fail--; res.writeHead(500, { 'Content-Type': 'text/html' }); return res.end(PAGE); }
    json({ choices: [{ message: { role: 'assistant', content: 'Paris.' } }] });
  });
});
const port = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)));
test.after(() => server.close());
const provider = () => openAiCompatible({ name: 'LM Studio', cloud: false, url: `http://127.0.0.1:${port}/v1`, wanted: '', maxTokens: 100, retryMs: 30 });
const question = { system: 'Be brief.', history: [{ role: 'user', content: 'Capital of France?' }] };

test('a question asked while the model is being loaded waits for the load to finish', async () => {
  Object.assign(lm, { seen: [], fail: 0, loadMs: 300 });
  const p = provider();
  const loading = p.load();
  await sleep(30);
  const { message } = await p.ask(question);
  await loading;
  assert.equal(message.content, 'Paris.');
  assert.deepEqual(lm.seen.map((s) => s.said), ['Hi', 'Capital of France?']);
  assert.ok(lm.seen[1].at >= lm.loadDoneAt, 'the question reached the model server only after the load was done');
});

test('a 500 from the local model server is tried once more', async () => {
  Object.assign(lm, { seen: [], fail: 1, loadMs: 0 });
  const { message } = await provider().ask(question);
  assert.equal(message.content, 'Paris.');
  assert.equal(lm.seen.length, 2);
});

test("an error page from the model server is reported in words, without its markup", async () => {
  Object.assign(lm, { seen: [], fail: 2, loadMs: 0 });
  await assert.rejects(provider().ask(question), (e) => {
    assert.equal(e.message, 'The model server answered 500: Internal Server Error');
    return true;
  });
  assert.equal(lm.seen.length, 2, 'tried twice, not more');
});
