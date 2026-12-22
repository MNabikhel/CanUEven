// When a key, a cloud service or a speech server goes wrong: the person is told in plain words, the
// status says so, and it recovers by itself. The services are stand-ins; no real key or network.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeProvider } from '../providers.mjs';

const TECHNICAL = /JSON|undefined|null|chunks|<|body\{|org-|https?:/;

// What the stand-ins do now.
let service = 'ok';
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
const page = (res, code) => { res.writeHead(code, { 'Content-Type': 'text/html' }); res.end(`<html><head><style>body{font:x}</style></head><body><h1>${code} Sign in to this Wi-Fi</h1></body></html>`); };
function broken(how, res) {
  if (how === 'page') page(res, 200);
  else if (how === 'page503') page(res, 503);
  else if (how === 'empty') json(res, 200, '');
  else if (how === 'half') json(res, 200, '{"choices":[{"mess');
  else if (how === 'shape') json(res, 200, { hello: 'world' });
  else if (how === 'null') json(res, 200, 'null');
  else if (how === 'rate') json(res, 429, { error: { message: 'Rate limit reached in organization org-abc123. Visit https://platform.openai.com/account/rate-limits' } });
  else if (how === 'revoked') json(res, 401, { error: { type: 'authentication_error', message: 'invalid key' } });
  else if (how === 'credit') json(res, 429, { error: { message: 'You exceeded your current quota.', code: 'insufficient_quota' } });
  else if (how === 'cut') { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'The capital is' } }] })}\n\n`); }
  else return false;
  return true;
}
const listen = async (handler) => {
  const server = http.createServer((req, res) => { req.resume(); req.on('end', () => handler(req, res)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return server;
};
const openai = await listen((req, res) => {
  const how = service.startsWith('asked:') ? (req.method === 'POST' ? service.slice(6) : 'ok') : service;
  if (broken(how, res)) return;
  if (req.method === 'GET') return json(res, 200, req.url.includes('/models/') ? { id: 'gpt-6.3-astra' } : { data: [{ id: 'gpt-6.3-astra' }] });
  json(res, 200, { choices: [{ message: { content: 'Paris.' } }] });
});
const claude = await listen((req, res) => {
  if (broken(service, res)) return;
  const model = { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude' };
  if (req.method === 'GET') return json(res, 200, req.url.split('?')[0].endsWith('/models') ? { data: [model], has_more: false } : model);
  json(res, 200, { id: 'm', type: 'message', role: 'assistant', model: model.id, content: [{ type: 'text', text: 'Paris.' }], stop_reason: 'end_turn', usage: {} });
});
const at = (server) => `http://127.0.0.1:${server.address().port}`;
const env = (which) => (which === 'openai' ? { PROVIDER: 'openai', OPENAI_API_KEY: 'sk-test-made-up-1234', OPENAI_BASE_URL: `${at(openai)}/v1` }
  : { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up-1234', ANTHROPIC_BASE_URL: at(claude) });
const question = { system: 's', history: [{ role: 'user', content: 'capital of France?' }] };
const said = async (promise) => { try { await promise; } catch (e) { return e.message; } return 'nothing went wrong'; };

after(() => {
  for (const s of [openai, claude]) { s.close(); s.closeAllConnections(); }
});

test('a web page or nonsense where a company should answer: the key is not taken for good, and no code words are shown', async () => {
  for (const which of ['openai', 'anthropic']) {
    for (const how of ['page', 'empty', 'half', 'shape', 'null']) {
      service = how;
      for (const what of how === 'shape' ? ['choices'] : ['model', 'choices']) {   // a model named in another way is let through
        const message = await said(makeProvider(env(which))[what]());
        assert.notEqual(message, 'nothing went wrong', `${which} ${how} ${what}`);
        assert.doesNotMatch(message, TECHNICAL, `${which} ${how} ${what}`);
      }
    }
  }
});

test('a question answered with nonsense: a plain sentence', async () => {
  for (const [which, how] of [['anthropic', 'page'], ['anthropic', 'empty'], ['anthropic', 'half'], ['anthropic', 'shape'], ['anthropic', 'null'],
    ['openai', 'asked:page'], ['openai', 'asked:half']]) {
    service = how;
    for (const live of [false, true]) {
      if (live && how !== 'page') continue;
      const message = await said(makeProvider(env(which)).ask({ ...question, ...(live ? { onProgress: () => {} } : {}) }));
      assert.doesNotMatch(message, TECHNICAL, `${which} ${how}`);
      assert.doesNotMatch(message, /stopped in the middle/, `${which} ${how}: it never began`);
    }
  }
});

test('an error page or "too many" from OpenAI: its words are not the page or the account codes', async () => {
  for (const how of ['asked:page503', 'asked:rate']) {
    service = how;
    assert.doesNotMatch(await said(makeProvider(env('openai')).ask(question)), TECHNICAL, how);
  }
});

test('an answer that ends without saying it is finished is not shown as the whole answer', async () => {
  service = 'asked:cut';
  assert.match(await said(makeProvider(env('openai')).ask({ ...question, onProgress: () => {} })), /stopped in the middle/);
});

test('a key that is revoked: the status says so at once, not a minute later', async () => {
  for (const which of ['openai', 'anthropic']) {
    service = 'ok';
    const provider = makeProvider(env(which));
    await provider.model();
    service = 'revoked';
    assert.match(await said(provider.ask(question)), /did not accept the API key/);
    assert.match(await said(provider.model()), /did not accept the API key/, which);
  }
});
