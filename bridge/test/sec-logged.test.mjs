// What docs/security.md promises about the window, the log and what is shown: questions, keys and what the
// person named are not there, also when something fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { watched } from './fixtures/watch.mjs';

const KEY = 'sk-made-up-Zorblquint0123456789';
/** A service that answers every request with `answer(req, body)`: [status, object]. */
async function service(t, answer) {
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const [status, o] = answer(req, body);
    res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o));
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  t.after(() => { server.closeAllConnections(); server.close(); });
  return `http://127.0.0.1:${server.address().port}`;
}
const until = async (what) => { for (const end = Date.now() + 20000; !what() && Date.now() < end;) await new Promise((r) => setTimeout(r, 50)); };

for (const [name, key, error] of [
  ['a service that refuses with the key in its reason', KEY, (req) => [400, { error: { message: `bad header ${req.headers.authorization}` } }]],
  ['a service that answers with the key in an error', KEY, (req) => (req.method === 'GET' ? [200, { id: 'made-up/model' }] : [200, { error: { message: `bad header ${req.headers.authorization}` } }])],
]) {
  test(`the API key is not shown or printed: ${name}`, async (t) => {
    const url = await service(t, error);
    const w = await watched(t, { marks: ['Zorblquint'], env: { PROVIDER: 'openai', OPENAI_API_KEY: key, OPENAI_BASE_URL: `${url}/v1`, LLM_MODEL: 'made-up/model' } });
    const said = [await w.ask('what comes after three'), (await w.get('health')).text, (await w.get('health', { from: 'computer' })).text,
      (await w.post('settings/models', { provider: 'openai', key }, { from: 'computer', headers: { 'Content-Type': 'application/json' } })).text];
    assert.match(said.at(-1), /bad header|models|not an answer/, said.at(-1));
    assert.match(JSON.stringify(said), /bad header/, 'the stand-in was not heard, so nothing was checked');
    assert.doesNotMatch(JSON.stringify(said), /Zorblquint/);
    assert.doesNotMatch(w.printed(), /Zorblquint/);
  });
}

test('ANTHROPIC_LOG, set on the computer for other programs, does not put questions in the window', async (t) => {
  let asked = 0;
  const url = await service(t, (req, body) => {
    if (req.method === 'GET') return [200, { type: 'model', id: 'claude-made-up', display_name: 'x', created_at: '2026-01-01T00:00:00Z' }];
    asked++;
    return [400, { type: 'error', error: { type: 'invalid_request_error', message: `refused: ${JSON.parse(body).messages.at(-1).content}` } }];   // as a service quotes a request
  });
  const w = await watched(t, { marks: ['Quastelhof'], env: { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up-0123456789', ANTHROPIC_BASE_URL: url, LLM_MODEL: 'claude-made-up', ANTHROPIC_LOG: 'debug' } });
  await w.ask('I parked at Quastelhof');
  assert.ok(asked, 'nothing was asked');
  assert.doesNotMatch(w.printed(), /Quastelhof/);
});

test('the name the owner gave a connection is not in the log when it does not answer', async (t) => {
  const w = await watched(t, { marks: ['Brimmelgate'], before(dir) {
    fs.mkdirSync(path.join(dir, 'kept'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'kept', 'connectors.json'), JSON.stringify({ list: [{ id: 'mcp-1', kind: 'mcp', name: 'Brimmelgate', made: 1, off: [], seen: {}, address: 'http://127.0.0.1:1/mcp' }] }));
  } });
  await w.ask('make me an app for the glasses that counts my coffees and looks them up in my notes');
  await until(() => /does not answer|app not built|app built/.test(w.printed()));
  assert.match(w.printed(), /does not answer/, w.printed());
  assert.doesNotMatch(w.printed(), /Brimmelgate/);
});
