// When a key, a cloud service or a speech server goes wrong: the person is told in plain words, the
// status says so, and it recovers by itself. The services are stand-ins; no real key or network.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeProvider, openAiCompatible } from '../providers.mjs';
import feature from '../features/connect.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { fakeService } from './fixtures/connect-servers.mjs';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const serverFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs');
const KEY = 'test-key-0123456789abcdefghijklmn';
const TECHNICAL = /JSON|undefined|null|chunks|<|body\{|org-|https?:/;

// What the stand-ins do now. service: the two companies. speech: the speech server.
let service = 'ok', speech = 'ok';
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
const stt = await listen((req, res) => {
  if (req.method === 'GET') return res.end('here');
  if (speech === 'revoked') return json(res, 401, {});
  if (speech === 'shape') return json(res, 200, { hello: 'world' });
  json(res, 200, { text: 'what is the capital of France' });
});
const at = (server) => `http://127.0.0.1:${server.address().port}`;
const env = (which) => (which === 'openai' ? { PROVIDER: 'openai', OPENAI_API_KEY: 'sk-test-made-up-1234', OPENAI_BASE_URL: `${at(openai)}/v1` }
  : { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up-1234', ANTHROPIC_BASE_URL: at(claude) });
const question = { system: 's', history: [{ role: 'user', content: 'capital of France?' }] };
const said = async (promise) => { try { await promise; } catch (e) { return e.message; } return 'nothing went wrong'; };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-goes-wrong-keys-'));
const started = [];
after(async () => {
  for (const child of started) await stopped(child);
  for (const s of [openai, claude, stt]) { s.close(); s.closeAllConnections(); }
  fs.rmSync(dir, { recursive: true, force: true });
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

async function bridge(more) {
  const port = await freePort(), own = fs.mkdtempSync(path.join(dir, 'b-'));
  const child = spawn(process.execPath, [serverFile], { env: cleanEnv({ PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, DATA_DIR: own, SETTINGS_FILE: path.join(own, 's.env'),
    HOME: own, USERPROFILE: own, STT_CMD: 'x', START_LM_STUDIO: '0', OPEN_BROWSER: '0', OWN_WINDOW: '0', ...env('openai'), ...more }) });
  started.push(child);
  let log = '';
  child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  const call = async (route, init = {}) => {
    const r = await fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, { ...init, headers: { Origin: `http://127.0.0.1:${port}`, ...init.headers } });
    const text = await r.text();
    return JSON.parse(route === 'chat/say' && r.ok ? text.trim().split('\n').at(-1) : text);
  };
  for (let i = 0; i < 150; i++) {
    try { await call('health'); return call; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error(`bridge did not start:\n${log}`);
}

test('a speech server that refuses the key or answers something else: the person is told, Home too, until it works again', async () => {
  service = 'ok';
  const call = await bridge({ STT_URL: `${at(stt)}/v1`, STT_CMD: '' });
  const sound = Buffer.alloc(32000);
  for (let i = 0; i < 16000; i++) sound.writeInt16LE(Math.round(Math.sin(i / 6) * 12000 * (Math.floor(i / 1600) % 2 ? 1 : 0.05)), i * 2);
  const talk = () => call('ask-audio', { method: 'POST', body: sound });
  for (const [how, words] of [['shape', /not a transcript/], ['revoked', /asks for a key/]]) {
    speech = how;
    assert.match((await talk()).error ?? '', words, how);
    assert.match((await call('health')).stt.note ?? '', words, `Home: ${how}`);
  }
  speech = 'ok';
  assert.equal((await talk()).reply, 'Paris.');
  assert.equal((await call('health')).stt.note, undefined);
});

test('the chat on the computer says what is wrong with the account, not that no AI is set up', async () => {
  service = 'credit';
  const call = await bridge({});
  const say = () => call('chat/say', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'why is the sky blue?', language: 'en' }) });
  await say();                                                             // the first question finds out
  const got = await say();
  assert.match(got.line?.text ?? got.error ?? '', /out of credit/);
});

test('no credit while a connected service is asked: said so, not "ask it in fewer words"', async (t) => {
  const notes = await fakeService(); t.after(() => notes.close());
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-goes-wrong-notes-')); t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  await connectorsFor(folder).addService({ address: notes.address, name: 'Notes box' });
  service = 'asked:credit';
  const provider = makeProvider(env('openai')), history = question.history;
  const ctx = { folder, cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', workIq: false }, lang: 'en', encrypted: true, script: (x) => x, keepInTalk() {},
    write: () => provider.ask({ system: 's', history }) };
  const asked = await feature.match('Ask Notes Box for the wifi note', ctx);
  assert.match(await said(feature.run(asked, ctx)), /out of credit/);
});

// A stand-in for one check: what it answers is [status, content type, body], worked out from the request.
async function standIn(t, answer) {
  const server = await listen((req, res) => { const [status, type, body] = answer(req); res.writeHead(status, { 'Content-Type': type }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); });
  t.after(() => { server.close(); server.closeAllConnections(); });
  return at(server);
}
const both = (url) => [{ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: `${url}/v1` }, { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up', ANTHROPIC_BASE_URL: url }];
// The companies' own addresses, answered here: nothing leaves this computer.
const companies = [{ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up' }, { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up' }];
// (mock fetch once in a check: mocked twice, the first mock would be left behind for the next one)

test("a network's block page is not called a wrong key, or an account that may not", async (t) => {
  let status;
  t.mock.method(globalThis, 'fetch', async () => new Response('<html><body>Access to this site is blocked</body></html>', { status, headers: { 'content-type': 'text/html' } }));
  for (status of [403, 401]) {
    for (const env of companies) {
      const ai = makeProvider(env);
      for (const call of [() => ai.model(), () => ai.ask(question), () => ai.choices()]) {
        const message = await said(call());
        assert.match(message, /web page of its own.*ask IT/, `${env.PROVIDER} ${status}`);
        assert.doesNotMatch(message, /API key|may not use|no reason/, `${env.PROVIDER} ${status}`);
      }
    }
  }
});

test('a reply with no answer in it is said as that; a model server on this computer is not blamed on the Wi-Fi', async (t) => {
  let reply;
  const url = await standIn(t, (req) => [200, 'application/json', req.method === 'GET' ? (req.url.startsWith('/api/') ? 'null' : { id: 'x', data: [{ id: 'x' }] }) : reply]);
  for (reply of ['null', '{}', '{"hello":"world"}', '{"choi', '']) {
    for (const live of [{}, { onProgress: () => {} }]) {
      const cloud = await said(makeProvider(both(url)[0]).ask({ ...question, ...live }));
      assert.match(cloud, /not an answer/, `OpenAI, ${reply}`);
      const local = await said(makeProvider({ LLM_URL: `${url}/v1`, LLM_MODEL: 'x' }).ask({ ...question, ...live }));
      assert.match(local, /^The model server sent something that is not an answer\./, `local, ${reply}`);
      assert.doesNotMatch(local, /Wi-Fi|internet/, reply);
    }
  }
});

test("Claude's answer that only stops is said to have stopped, not blamed on the Wi-Fi", async (t) => {
  const events = [{ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', content: [], stop_reason: null, usage: {} } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'The capital is' } }];
  const url = await standIn(t, () => [200, 'text/event-stream', events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')]);
  assert.equal(await said(makeProvider(both(url)[1]).ask({ ...question, onProgress: () => {} })), 'Anthropic stopped in the middle of its reply.');
});

test('a connected service asked while the company is out of reach or behind a sign-in page: the reason, not "ask it in fewer words"', async (t) => {
  const notes = await fakeService(); t.after(() => notes.close());
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-goes-wrong-notes-')); t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  await connectorsFor(folder).addService({ address: notes.address, name: 'Notes box' });
  const gone = `http://127.0.0.1:${await freePort()}`, real = globalThis.fetch;
  let posts = 0;
  const run = async (env, words) => {
    const provider = makeProvider(env), before = posts;
    const ctx = { folder, cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', workIq: false }, lang: 'en', encrypted: true, script: (x) => x, keepInTalk() {},
      write: () => provider.ask({ system: 's', history: question.history }) };
    const asked = await feature.match('Ask Notes Box for the wifi note', ctx);
    assert.match(await said(feature.run(asked, ctx)), words);
    assert.ok(posts - before <= 1, 'the question is not sent to the page a second time');
  };
  await run(both(gone)[1], /Can't reach Anthropic/);
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    if (!String(input?.url ?? input).startsWith('https://api.')) return real(input, init);
    if (init?.method?.toUpperCase() === 'POST') posts++;
    return new Response('<html>Sign in</html>', { status: 200, headers: { 'content-type': 'text/html' } });
  });
  for (const env of companies) await run(env, /web page of its own/);
});

test('a question too large for the account is not to be "tried again in a moment"', async (t) => {
  const url = await standIn(t, (req) => (req.method === 'GET' ? [200, 'application/json', { id: 'x' }]
    : [429, 'application/json', { error: { code: 'rate_limit_exceeded', message: 'Request too large for gpt in organization org-abc on tokens per min. Limit 30000, Requested 50000.' } }]));
  const message = await said(makeProvider(both(url)[0]).ask(question));
  assert.match(message, /too much.*Ask something shorter/);
  assert.doesNotMatch(message, TECHNICAL);
});

test('an error of a company or of LM Studio that says nothing a person can use: what to do instead; one that says something is kept', async (t) => {
  const fails = async (status, message, cloud = true) => { const url = await standIn(t, (req) => (req.method === 'GET' ? [200, 'application/json', { id: 'x', data: [{ id: 'x' }] }] : [status, 'application/json', { error: { message } }])); return said(cloud ? makeProvider(both(url)[0]).ask(question) : openAiCompatible({ name: 'LM Studio', cloud: false, url, wanted: 'x', maxTokens: 100, retryMs: 30 }).ask(question)); };
  for (const [status, message] of [[503, 'Overloaded'], [500, 'The server had an error while processing your request.']]) assert.equal(await fails(status, message), `OpenAI had a problem answering (error ${status}). Try again in a minute.`);
  for (const message of ['Internal error', 'Internal Server Error']) assert.equal(await fails(500, message, false), 'The model server had a problem answering (error 500). Try again. If it goes on, restart the model server.', message);
  assert.match(await fails(500, 'This model does not support the operation', false), /answered 500: This model does not support/);
  assert.match(await fails(404, 'The model x does not exist'), /does not exist/);
});

test('the new sentences about a company account are in Chinese too', async () => {
  const { inWords } = await import('../panel/words.js');
  const chinese = inWords('zh');
  for (const said of ['OpenAI sent something that is not an answer. Check the internet connection (a guest Wi-Fi may want you to sign in first), then try again.',
    'The model server sent something that is not an answer. Try again. If it goes on, restart the model server.', 'Anthropic stopped in the middle of its reply.',
    'OpenAI says: too many requests, or the account is out of credit. Try again in a moment. If it goes on, look at your account at OpenAI.',
    'OpenAI had a problem answering (error 503). Try again in a minute.', 'That is too much for this OpenAI account to take at once. Ask something shorter.',
    'The model server had a problem answering (error 500). Try again. If it goes on, restart the model server.', 'LM Studio could not load the model. Ask again to try once more. If it fails again, choose another model in CanUEven on the computer.',
    // what stands under the headline of Home
    'LM Studio asks for an API token, because Require Authentication is switched on in it. Switch that off in LM Studio (Developer tab, Server Settings), or create a token there (Manage Tokens) and paste it in Settings.', "Can't reach the model server at http://192.168.1.20:1234/v1. Check that it is running on that computer."]) {
    assert.match(chinese(said), /[\u4e00-\u9fff]/, said);
    assert.doesNotMatch(chinese(said), /something|too much|middle/, said);
  }
});
