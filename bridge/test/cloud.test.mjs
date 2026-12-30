// The cloud option: starts the real bridge against stand-ins for OpenAI's and Anthropic's
// services and checks what is sent to them, what comes back, and that the API key stays put.
// (The stand-ins follow the services' published formats. The real services need a real key.)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { anthropic, isChatModel } from '../providers.mjs';
import { keyToTry, settingsChanges } from '../settings.mjs';
import { buildChanges } from '../builder/model.mjs';
import { cleanEnv as withoutShellSettings } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const KEY = 'test-key-0123456789abcdefghijklmn';
const OPENAI_KEY = 'sk-test-openai-SECRETSECRET';
const CLAUDE_KEY = 'sk-ant-test-SECRETSECRET';
const settingsFile = path.join(os.tmpdir(), `g2-cloud-test-${process.pid}.env`);   // an empty one of the tests' own
// A run that was stopped leaves its file behind, and process numbers come round again: it starts empty.
fs.rmSync(settingsFile, { force: true });
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-cloud-test-'));            // a data folder of their own, not the app's
const cleanEnv = withoutShellSettings({
  SETTINGS_FILE: settingsFile, DATA_DIR: dataDir, STT_CHINESE: '', STT_LANGUAGE: '', PROVIDER: '', OPENAI_API_KEY: '', OPENAI_BASE_URL: '', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', ANTHROPIC_BASE_URL: '',
  LLM_URL: '', LLM_MODEL: '', LLM_API_KEY: '', MAX_TOKENS: '', SYSTEM: '', REMOTE_URL: '', SHOW_THINKING: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '',
  LOG_TEXT: '', STT_URL: '', STT_CMD: 'x', HOST: '127.0.0.1', BRIDGE_TOKEN: KEY,
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const k = (route) => `/k/${KEY}/${route}`;
const lines = (text) => text.trim().split('\n').map((l) => JSON.parse(l));

function request(port, method, urlPath, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers: { Host: `192.168.1.20:${port}`, ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        const text = Buffer.concat(parts).toString();
        let data = null; try { data = JSON.parse(text); } catch { /* not JSON */ }
        resolve({ status: res.statusCode, text, json: data });
      });
    });
    r.on('error', reject);
    r.end(body);
  });
}
const ask = (port, text, live = false) => request(port, 'POST', k(`ask-text${live ? '?stream=1' : ''}`), { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });

/** A stand-in service: records each request and answers with whatever the test put in "say". */
function standIn(handler) {
  const seen = [];
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => {
      const text = Buffer.concat(parts).toString();
      const entry = { method: req.method, url: req.url, headers: req.headers, body: text ? JSON.parse(text) : null, aborted: false };
      seen.push(entry);
      res.on('close', () => { if (!res.writableEnded) entry.aborted = true; });
      handler(entry, res);
    });
  });
  return { seen, server, listen: () => new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port))) };
}
const sendJson = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

const started = [];
async function startBridge(env) {
  const port = await freePort();
  const out = { port, log: '' };
  out.child = spawn(process.execPath, [serverFile], { env: { ...cleanEnv, PORT: String(port), ...env } });
  out.child.stdout.on('data', (d) => { out.log += d; });
  out.child.stderr.on('data', (d) => { out.log += d; });
  started.push(out.child);
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, 'GET', k('health'))).status === 200) return out; } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('bridge did not start:\n' + out.log);
}
/** One bridge per company, with the right key and nothing else set, for all the checks that need just that: each begins with
 *  a new conversation, as after "Start over". A check about a first question, or with other settings, starts its own. */
const plain = {};
async function plainBridge(company) {
  const b = await (plain[company] ??= startBridge(company === 'OpenAI'
    ? { PROVIDER: 'openai', OPENAI_API_KEY: OPENAI_KEY, OPENAI_BASE_URL: `http://127.0.0.1:${fakeOpenAi.server.address().port}/v1` }
    : { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: CLAUDE_KEY, ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakeClaude.server.address().port}` }));
  assert.equal((await request(b.port, 'POST', k('reset'))).status, 200);
  return b;
}

// ---- OpenAI (ChatGPT) ---------------------------------------------------------------
const openai = { reply: 'Paris.', stream: null, status: 200, code: '', refusal: null, cut: false };
const fakeOpenAi = standIn((r, res) => {
  if (r.headers.authorization !== `Bearer ${OPENAI_KEY}`) return sendJson(res, 401, { error: { message: 'Incorrect API key provided.' } });
  if (r.method === 'GET' && r.url.startsWith('/v1/models/')) {
    const id = decodeURIComponent(r.url.slice('/v1/models/'.length));
    return id.startsWith('gpt-') ? sendJson(res, 200, { id, object: 'model' }) : sendJson(res, 404, { error: { message: 'The model does not exist.' } });
  }
  if (r.method === 'POST' && r.url === '/v1/chat/completions') {
    // OpenAI's answer for a model it serves only through its other address
    if (r.body.model === 'gpt-5-pro') return sendJson(res, 404, { error: { message: 'This model is only supported in v1/responses and not in v1/chat/completions.' } });
    if (openai.status !== 200) return sendJson(res, openai.status, { error: { message: 'You exceeded your current quota.', ...(openai.code ? { type: openai.code, code: openai.code } : {}) } });
    if (r.body.stream && openai.stream) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      (async () => {
        for (const piece of openai.stream) { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`); await sleep(700); }
        res.end(openai.cut ? '' : 'data: [DONE]\n\n');
      })();
      return;
    }
    return sendJson(res, 200, { choices: [{ message: { role: 'assistant', content: openai.refusal ? null : openai.reply, refusal: openai.refusal } }] });
  }
  sendJson(res, 404, { error: { message: 'not found' } });
});

// ---- stand-in for Anthropic (Claude) -------------------------------------------------
// hang: 'silent' takes the question and never answers; 'stall' starts the answer, then goes quiet;
//   'check' takes the status check (the look-up of one model) and never answers.
// fail: [status, type, message] is the answer to every question, retries included.
// breakOff: [type, message] ends a streamed answer with an error, as Anthropic does when it is busy mid-answer.
const claude = { blocks: [{ type: 'text', text: 'Paris.' }], stop: 'end_turn', rejectExtras: false, slow: 0, hang: '', fail: null, breakOff: null };
const event = (res, obj) => res.write(`event: ${obj.type}\ndata: ${JSON.stringify(obj)}\n\n`);
const claudeKey = (r) => r.headers['x-api-key'] ?? String(r.headers.authorization ?? '').replace(/^Bearer /, '');   // the SDK chooses the header
const fakeClaude = standIn((r, res) => {
  if (claudeKey(r) !== CLAUDE_KEY) return sendJson(res, 401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } });
  if (r.method === 'GET' && r.url.split('?')[0] === '/v1/models') {       // the list, in the form Anthropic documents, in no useful order
    const model = (id, display_name, created_at, lifecycle = 'active') => ({ type: 'model', id, display_name, created_at, lifecycle });
    return sendJson(res, 200, {
      data: [model('claude-older-1', 'Claude Older 1', '2025-01-01T00:00:00Z'), model('claude-newest-9', 'Claude Newest 9', '2026-10-01T00:00:00Z'), model('claude-gone-0', 'Claude Gone 0', '2024-01-01T00:00:00Z', 'retired')],
      has_more: false, first_id: 'claude-older-1', last_id: 'claude-gone-0',
    });
  }
  if (r.method === 'GET' && r.url.startsWith('/v1/models/')) {
    if (claude.hang === 'check') return;
    const id = r.url.slice('/v1/models/'.length).split('?')[0];
    const lifecycle = { 'claude-gone-0': 'retired', 'claude-old-2': 'deprecated' }[id] ?? 'active';
    return id.startsWith('claude-') ? sendJson(res, 200, { type: 'model', id, display_name: id, lifecycle })
      : sendJson(res, 404, { type: 'error', error: { type: 'not_found_error', message: `model: ${id}` } });
  }
  if (r.method === 'POST' && r.url.startsWith('/v1/messages')) {
    if (claude.hang === 'silent') return;
    if (claude.fail) {
      const [status, type, message] = claude.fail;
      res.writeHead(status, { 'Content-Type': 'application/json', 'request-id': 'req_test123' });
      return res.end(JSON.stringify({ type: 'error', error: { type, message } }));
    }
    if (claude.rejectExtras && (r.body.fallbacks || r.body.output_config)) return sendJson(res, 400, { type: 'error', error: { type: 'invalid_request_error', message: 'fallbacks: Extra inputs are not permitted' } });
    const message = { id: 'msg_test', type: 'message', role: 'assistant', model: r.body.model, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } };
    if (!r.body.stream) return sendJson(res, 200, { ...message, content: claude.blocks, stop_reason: claude.stop });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    (async () => {
      event(res, { type: 'message_start', message: { ...message, content: [], stop_reason: null } });
      if (claude.breakOff) {
        const [type, message] = claude.breakOff;
        event(res, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
        event(res, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'The answer is' } });
        event(res, { type: 'error', error: { type, message } });
        return res.end();
      }
      if (claude.hang === 'stall') {
        event(res, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
        return event(res, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'The answer is' } });
      }
      for (const [index, block] of claude.blocks.entries()) {
        const field = block.type === 'thinking' ? 'thinking' : 'text';
        event(res, { type: 'content_block_start', index, content_block: block.type === 'thinking' ? { type: 'thinking', thinking: '', signature: '' } : { type: 'text', text: '' } });
        for (const piece of block[field].match(/.{1,12}/gs)) {
          if (res.destroyed) return;
          event(res, { type: 'content_block_delta', index, delta: { type: `${field}_delta`, [field]: piece } });
          await sleep(claude.slow || 120);
        }
        if (block.type === 'thinking') event(res, { type: 'content_block_delta', index, delta: { type: 'signature_delta', signature: 'sig' } });
        event(res, { type: 'content_block_stop', index });
      }
      event(res, { type: 'message_delta', delta: { stop_reason: claude.stop, stop_sequence: null }, usage: { output_tokens: 5 } });
      event(res, { type: 'message_stop' });
      res.end();
    })();
    return;
  }
  sendJson(res, 404, { type: 'error', error: { type: 'not_found_error', message: 'not found' } });
});

await fakeOpenAi.listen();
await fakeClaude.listen();
after(() => { started.forEach((c) => c.kill()); fakeOpenAi.server.close(); fakeClaude.server.close(); fakeClaude.server.closeAllConnections(); fs.rmSync(settingsFile, { force: true }); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('OpenAI: the question goes out with the key, in the form OpenAI expects, and the answer comes back', async () => {
  const b = await plainBridge('OpenAI');
  const health = (await request(b.port, 'GET', k('health'))).json;
  assert.equal(health.ok && health.llm.ok, true);
  assert.deepEqual([health.llm.provider, health.llm.cloud, health.llm.model, health.llm.url], ['OpenAI', true, 'gpt-6.3-astra', undefined]);
  assert.match(b.log, /CLOUD: +every question and answer is sent to OpenAI/);

  const r = await ask(b.port, 'capital of France?');
  assert.deepEqual(r.json, { heard: 'capital of France?', reply: 'Paris.' });
  const sent = fakeOpenAi.seen.findLast((x) => x.url === '/v1/chat/completions');
  assert.equal(sent.headers.authorization, `Bearer ${OPENAI_KEY}`);
  assert.equal(sent.body.model, 'gpt-6.3-astra');
  assert.deepEqual(sent.body.messages.map((m) => m.role), ['system', 'user']);
  assert.equal(sent.body.messages[1].content, 'capital of France?');
  for (const absent of ['temperature', 'max_tokens', 'max_completion_tokens']) assert.equal(absent in sent.body, false, absent);

  openai.stream = ['Par', 'is', ' again.'];
  const live = lines((await ask(b.port, 'and again?', true)).text);
  assert.deepEqual(live[0], { heard: 'and again?' });
  assert.ok(live.some((l) => l.answer === 'Par'), JSON.stringify(live));
  assert.deepEqual(live.at(-1), { done: true, heard: 'and again?', reply: 'Paris again.' });
  openai.stream = null;

  openai.status = 429;
  const broke = await ask(b.port, 'one more');
  openai.status = 200;
  assert.equal(broke.status, 500);
  assert.match(broke.json.error, /OpenAI says: too many requests, or the account is out of credit/);

  // the key appears nowhere a phone or a passer-by could see it
  const page = (await request(b.port, 'GET', k(''))).text;
  for (const [where, text] of [['log', b.log], ['status', JSON.stringify(health)], ['page', page], ['error', JSON.stringify(broke.json)]]) {
    assert.equal(text.includes(OPENAI_KEY), false, where);
    assert.equal(text.includes('SECRETSECRET'), false, where);
  }
});

test('OpenAI: a wrong key and a wrong model name each give a message a person can act on', async () => {
  const fakePort = fakeOpenAi.server.address().port;
  const wrongKey = await startBridge({ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-wrong', OPENAI_BASE_URL: `http://127.0.0.1:${fakePort}/v1` });
  const h1 = (await request(wrongKey.port, 'GET', k('health'))).json;
  assert.equal(h1.llm.ok, false);
  assert.equal(h1.llm.error, 'OpenAI did not accept the API key. Check it in the settings.', 'said later, also on the glasses and the phone: nothing can be pasted there');
  assert.match((await ask(wrongKey.port, 'hi')).json.error, /OpenAI did not accept the API key/);

  const wrongModel = await startBridge({ PROVIDER: 'openai', OPENAI_API_KEY: OPENAI_KEY, OPENAI_BASE_URL: `http://127.0.0.1:${fakePort}/v1`, LLM_MODEL: 'no-such-model' });
  assert.match((await request(wrongModel.port, 'GET', k('health'))).json.llm.error, /no model called "no-such-model"/);
});

test('a whole key that OpenAI knows and does not allow is not said to be cut off', async () => {
  const far = http.createServer((req, res) => { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end('{"error":{"code":"unsupported_country_region_territory","message":"Country, region, or territory not supported"}}'); });
  await new Promise((r) => far.listen(0, '127.0.0.1', r));
  const b = await startBridge({ OPENAI_BASE_URL: `http://127.0.0.1:${far.address().port}/v1` });
  const r = await request(b.port, 'POST', k('settings'), { headers: { Host: `localhost:${b.port}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'openai', model: '', apiKey: OPENAI_KEY, cloudOk: true }) });
  far.closeAllConnections(); far.close(); assert.equal(r.json.error, 'OpenAI did not accept the API key. Check it in the settings.');
});

test('a key pasted on Home: refused without the tick, tried before it is saved, and shown nowhere afterwards', async () => {
  const own = fs.mkdtempSync(path.join(dataDir, 'home-key-')), service = { OPENAI_BASE_URL: `http://127.0.0.1:${fakeOpenAi.server.address().port}/v1`, ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakeClaude.server.address().port}` };
  for (const [provider, company, key] of [['openai', 'OpenAI', OPENAI_KEY], ['anthropic', 'Anthropic', CLAUDE_KEY]]) {
    const file = path.join(own, `${provider}.env`), b = await startBridge({ ...service, DATA_DIR: own, SETTINGS_FILE: file, HOME: own, USERPROFILE: own, LLM_URL: `http://127.0.0.1:${await freePort()}/v1`, START_LM_STUDIO: '0' });
    const screen = { Host: `localhost:${b.port}`, 'Content-Type': 'application/json' }, stand = provider === 'openai' ? fakeOpenAi : fakeClaude, before = stand.seen.length;
    const save = (more) => request(b.port, 'POST', k('settings'), { headers: screen, body: JSON.stringify({ provider, model: '', ...more }) });
    const none = await save({ apiKey: key, cloudOk: false }); assert.equal(none.status, 400); assert.match(none.json.error, new RegExp(`^Tick the box .* sent to ${company}\\.$`)); assert.equal(stand.seen.length, before, 'the key went nowhere');
    const wrong = await save({ apiKey: `${key.slice(0, 8)}wrong`, cloudOk: true }); assert.equal(wrong.status, 400); assert.equal(wrong.json.error, `${company} did not accept the API key. Copy the whole key again and paste it.`);
    const post = async (route, data) => (await request(b.port, 'POST', k(route), { headers: screen, body: JSON.stringify(data) })).json.error;
    for (const said of [await post('settings/models', { provider, apiKey: 'sk-wrong' }), await post('settings', { build: { provider, model: 'any', apiKey: 'sk-wrong', cloudOk: true } })]) assert.equal(said, wrong.json.error, 'in Settings and on Apps too');
    assert.equal((await save({ apiKey: 'sk-two words', cloudOk: true })).status, 400); assert.equal(fs.existsSync(file), false, 'nothing was saved');
    const good = await save({ apiKey: key, cloudOk: true }); assert.equal(good.status, 200, good.text); assert.equal(good.json.provider, provider);
    const health = await request(b.port, 'GET', k('health'), { headers: screen }); assert.equal(health.json.llm.ok, true); assert.equal(health.json.llm.cloud, true);
    const page = await request(b.port, 'GET', k('panel'), { headers: screen }), lm = await request(b.port, 'GET', k('lmstudio'), { headers: screen });
    for (const [what, text] of Object.entries({ saved: good.text, health: health.text, page: page.text, lm: lm.text, log: b.log })) assert.ok(!text.includes(key), what);
    assert.ok(fs.readFileSync(file, 'utf8').includes(key));
  }
});

test('OpenAI: a model that only answers through v1/responses is left out of the list, and picked by name it says what to do', async () => {
  for (const id of ['gpt-5-pro', 'o3-pro', 'gpt-5-codex', 'gpt-5.1-codex-mini']) assert.equal(isChatModel(id), false, id);
  for (const id of ['gpt-4.1', 'o4-mini', 'gpt-6.3-astra', 'gpt-x-promo']) assert.equal(isChatModel(id), true, id);

  const fakePort = fakeOpenAi.server.address().port;
  const b = await startBridge({ PROVIDER: 'openai', OPENAI_API_KEY: OPENAI_KEY, OPENAI_BASE_URL: `http://127.0.0.1:${fakePort}/v1`, LLM_MODEL: 'gpt-5-pro' });
  const answer = await ask(b.port, 'hi');
  assert.equal(answer.json.error, 'This OpenAI model cannot be used here. Choose another in Settings.');
});

test('the cloud is never used by accident: it needs PROVIDER and a key, over an encrypted address', () => {
  const run = (env) => spawnSync(process.execPath, [serverFile], { env: { ...cleanEnv, PORT: '0', ...env }, encoding: 'utf8', timeout: 20000 });
  const noKey = run({ PROVIDER: 'openai' });
  assert.equal(noKey.status, 1);
  assert.match(noKey.stderr, /No OpenAI API key is saved/);
  const plain = run({ PROVIDER: 'openai', OPENAI_API_KEY: OPENAI_KEY, OPENAI_BASE_URL: 'http://api.example.com/v1' });
  assert.equal(plain.status, 1);
  assert.match(plain.stderr, /must start with https/);
  const plainClaude = run({ PROVIDER: 'anthropic', ANTHROPIC_API_KEY: CLAUDE_KEY, ANTHROPIC_BASE_URL: 'http://api.example.com' });
  assert.equal(plainClaude.status, 1);
  assert.match(plainClaude.stderr, /must start with https/);
  const typo = run({ PROVIDER: 'opnai' });
  assert.equal(typo.status, 1);
  assert.match(typo.stderr, /Use lmstudio, openai, anthropic or copilot/);
  // a key alone changes nothing: without PROVIDER the bridge stays on LM Studio and refuses an internet address
  const keyOnly = run({ OPENAI_API_KEY: OPENAI_KEY, LLM_URL: 'https://api.openai.com/v1' });
  assert.equal(keyOnly.status, 1);
  assert.match(keyOnly.stderr, /Refusing to start: LLM_URL/);
  for (const r of [noKey, plain, plainClaude, typo, keyOnly]) assert.equal((r.stdout + r.stderr).includes('SECRETSECRET'), false);
});

// ---- Anthropic (Claude): the tests ---------------------------------------------------
test('Anthropic: the question goes out through the official SDK with the key, and the answer comes back', async () => {
  const b = await plainBridge('Anthropic');

  const health = (await request(b.port, 'GET', k('health'))).json;
  assert.equal(health.ok && health.llm.ok, true, JSON.stringify(health));
  assert.deepEqual([health.llm.provider, health.llm.cloud, health.llm.model], ['Anthropic', true, 'claude-opus-5-5']);
  assert.match(b.log, /CLOUD: +every question and answer is sent to Anthropic/);

  claude.blocks = [{ type: 'thinking', thinking: 'The user asks about France.', signature: 'sig' }, { type: 'text', text: 'Paris.' }];
  const r = await ask(b.port, 'capital of France?');
  assert.deepEqual(r.json, { heard: 'capital of France?', reply: 'Paris.' });           // thinking is not part of the answer
  const sent = fakeClaude.seen.findLast((x) => x.method === 'POST');
  assert.equal(claudeKey(sent), CLAUDE_KEY);
  assert.match(sent.headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.equal(sent.body.model, 'claude-opus-5-5');
  assert.match(sent.body.system, /smart glasses/);
  assert.deepEqual(sent.body.messages, [{ role: 'user', content: 'capital of France?' }]);
  assert.deepEqual(sent.body.output_config, { effort: 'low' });
  assert.equal(sent.body.fallbacks, 'default');
  assert.equal(sent.body.max_tokens, 16000);
  for (const absent of ['temperature', 'top_p', 'top_k']) assert.equal(absent in sent.body, false, absent);
  assert.notEqual(sent.body.thinking?.type, 'disabled');
  assert.equal('budget_tokens' in (sent.body.thinking ?? {}), false);

  // show thinking: Claude's summarized thinking first, then only the answer
  claude.blocks = [{ type: 'thinking', thinking: 'They want another city. Lyon is the third largest, a fair pick for this.', signature: 'sig' }, { type: 'text', text: 'Lyon is another French city.' }];
  claude.slow = 500;                       // one line in 300 ms goes to the page: closer together, all of the answer can fall in the pause after the last thought
  const live = lines((await ask(b.port, 'name another city', true)).text);
  claude.slow = 0;
  const kinds = live.map((l) => Object.keys(l)[0]).filter((x, i, a) => x !== a[i - 1]);
  assert.deepEqual(kinds, ['heard', 'question', 'thinking', 'answer', 'done'], JSON.stringify(live));
  assert.deepEqual(live.at(-1), { done: true, heard: 'name another city', reply: 'Lyon is another French city.' });
  const streamed = fakeClaude.seen.findLast((x) => x.method === 'POST');
  assert.equal(streamed.body.stream, true);
  assert.deepEqual(streamed.body.thinking, { type: 'adaptive', display: 'summarized' });
  // the conversation so far goes along, as plain questions and answers
  assert.deepEqual(streamed.body.messages, [
    { role: 'user', content: 'capital of France?' }, { role: 'assistant', content: 'Paris.' }, { role: 'user', content: 'name another city' },
  ]);

  claude.blocks = []; claude.stop = 'refusal';
  assert.equal((await ask(b.port, 'something it will not answer')).json.reply, '(Claude declined to answer that.)');
  // an answer cut off by the length limit is shown as unfinished
  claude.blocks = [{ type: 'text', text: 'The capital of France is' }]; claude.stop = 'max_tokens';
  assert.equal((await ask(b.port, 'capital of France, at length?')).json.reply, 'The capital of France is...');
  const cut = await claudeHere().ask({ system: 's', history: [{ role: 'user', content: 'hi' }], onProgress: () => {} });
  assert.equal(cut.message.stopped, 'length', 'streamed too');
  claude.blocks = [{ type: 'text', text: 'Fine.' }]; claude.stop = 'end_turn';
  assert.equal('stopped' in (await claudeHere().ask({ system: 's', history: [{ role: 'user', content: 'hi' }] })).message, false);

  // a model that rejects the extra settings is asked again without them
  claude.rejectExtras = true;
  const before = fakeClaude.seen.length;
  assert.equal((await ask(b.port, 'still there?')).json.reply, 'Fine.');
  claude.rejectExtras = false;
  const tries = fakeClaude.seen.slice(before).filter((x) => x.method === 'POST');
  assert.equal(tries.length, 2);
  assert.equal('fallbacks' in tries[1].body || 'output_config' in tries[1].body, false);

  const page = (await request(b.port, 'GET', k(''))).text;
  for (const [where, text] of [['log', b.log], ['status', JSON.stringify(health)], ['page', page]]) assert.equal(text.includes('SECRETSECRET'), false, where);
});

test('Anthropic: the models a key can use are listed through the official SDK, newest first, and nothing is asked', async () => {
  const b = await plainBridge('Anthropic');
  const models = (apiKey) => request(b.port, 'POST', k('settings/models'), { headers: { Host: `localhost:${b.port}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'anthropic', apiKey }) });
  const questions = () => fakeClaude.seen.filter((r) => r.method === 'POST').length;
  const before = questions();

  const saved = await models('');                                         // nothing typed: the saved key is tried
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.json.models, [{ id: 'claude-newest-9', name: 'Claude Newest 9' }, { id: 'claude-older-1', name: 'Claude Older 1' }], 'retired models are left out');
  const sent = fakeClaude.seen.findLast((r) => r.method === 'GET' && r.url.startsWith('/v1/models?'));
  assert.equal(claudeKey(sent), CLAUDE_KEY);
  assert.ok(sent.headers['anthropic-version'], "sent by Anthropic's own SDK");
  assert.equal(saved.text.includes(CLAUDE_KEY), false, 'the key is not sent back');

  const wrong = await models('sk-ant-wrong-SECRETSECRET');
  assert.equal(wrong.status, 400);
  assert.match(wrong.json.error, /Anthropic did not accept the API key/);
  assert.equal(wrong.text.includes('SECRETSECRET'), false);
  assert.equal(b.log.includes('SECRETSECRET'), false, 'not in the log either');
  assert.equal(questions(), before, 'trying a key sends no question');
});

test('Anthropic: when the phone goes away mid-answer, Claude is told to stop', async () => {
  const b = await plainBridge('Anthropic');
  claude.blocks = [{ type: 'thinking', thinking: 'x'.repeat(600), signature: 'sig' }, { type: 'text', text: 'Late answer.' }];
  claude.slow = 200;
  await new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: b.port, method: 'POST', path: k('ask-text?stream=1'), headers: { Host: `192.168.1.20:${b.port}`, 'Content-Type': 'application/json' } }, (res) => {
      let got = '';
      res.on('data', (c) => { got += c.toString(); if (got.includes('"thinking"')) { r.destroy(); resolve(); } });
      res.on('end', () => reject(new Error('the reply ended before any thinking arrived: ' + got)));   // fail rather than wait forever
      res.on('error', () => {});
    });
    r.on('error', (e) => (e.code === 'ECONNRESET' ? resolve() : reject(e)));
    r.end(JSON.stringify({ text: 'a long one' }));
  });
  const sent = fakeClaude.seen.findLast((x) => x.method === 'POST');
  for (let i = 0; i < 30 && !sent.aborted; i++) await sleep(100);
  claude.slow = 0; claude.blocks = [{ type: 'text', text: 'Fine.' }];
  assert.equal(sent.aborted, true);
  // and the unanswered question is not kept in the conversation
  await ask(b.port, 'next');
  assert.deepEqual(fakeClaude.seen.findLast((x) => x.method === 'POST').body.messages, [{ role: 'user', content: 'next' }]);
});

test('Anthropic: the answer is without marks while it is written, too, and after a stop', async () => {
  const b = await plainBridge('Anthropic');
  claude.blocks = [{ type: 'text', text: `**Rome** is the \`capital\` of Italy. ${'It is very old. '.repeat(40)}` }];
  const stop = new AbortController();
  let got = '';
  try {
    const r = await fetch(`http://127.0.0.1:${b.port}${k('ask-text?stream=1')}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'which city is the capital there?' }), signal: stop.signal });
    const reader = r.body.getReader(), text = new TextDecoder();
    while (!got.includes('of Italy')) { const { value, done } = await reader.read(); assert.ok(!done, got); got += text.decode(value, { stream: true }); }
    stop.abort(); await reader.read().catch(() => {});
    const sent = fakeClaude.seen.findLast((x) => x.method === 'POST');
    for (let i = 0; i < 100 && !sent.aborted; i++) await sleep(50);
  } finally { claude.blocks = [{ type: 'text', text: 'Fine.' }]; }
  assert.match(got, /Rome is the capital of Italy/); assert.doesNotMatch(got, /[*`]/);
  await ask(b.port, 'why?');
  const { messages } = fakeClaude.seen.findLast((x) => x.method === 'POST').body;
  assert.equal(messages.length, 3); assert.match(messages[1].content, /^Rome is the capital of Italy/); assert.doesNotMatch(messages[1].content, /[*`]/);
});

test('Anthropic: what Claude declines is told, stays out of the conversation, and never takes the place of an answer', async () => {
  const b = await plainBridge('Anthropic');
  const post = async (route, body) => (await request(b.port, 'POST', k(route), { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
  const last = async (route, body) => lines((await post(route, body)).text).at(-1);
  const says = (text, stop = 'end_turn') => { claude.blocks = text ? [{ type: 'text', text }] : []; claude.stop = stop; };
  const told = () => fakeClaude.seen.findLast((x) => x.method === 'POST').body.messages.map((m) => m.content);
  try {
    says('', 'refusal');
    const no = await last('ask-text?stream=live', { text: 'tell me the dangerous thing' });
    assert.equal(no.reply, '(Claude declined to answer that.)'); assert.equal(no.turn, undefined, 'nothing to change or go on from');
    says('The Eiffel Tower is in Paris.');
    const { turn } = await last('ask-text?stream=live', { text: 'where is the Eiffel Tower?' });
    assert.deepEqual(told(), ['where is the Eiffel Tower?']);
    says('', 'refusal');
    const before = posts();
    for (const how of ['shorter', 'more', 'mandarin']) {
      const r = await last('ask-again?stream=live', { how, turn });
      assert.equal(r.error, 'Claude declined to do that. The answer stays as it was.', how); assert.equal(r.reply, undefined);
    }
    assert.equal(posts() - before, 3, 'a change that was declined is not asked for twice');
    // the same for the tools: not a line of the other person in a practice talk
    const { since } = (await ask(b.port, 'Let me practise ordering a coffee')).json.tool;
    const talk = await post('do/practice-reply', { since, talk: [{ them: 'Hello.', me: 'I want a raise.' }], about: 'a raise', role: 'the boss' });
    assert.equal(talk.json.reply, undefined, talk.text); assert.equal(talk.json.error, 'Claude declined to answer that.');
    const across = await post('do/interpret-say', { text: 'the dangerous thing', from: 'en', to: 'es', yes: 'Anthropic' });
    assert.doesNotMatch(across.text, /"text"/, 'nor a translation to show to somebody'); assert.equal(across.json.error, 'Claude declined to answer that.');
    says('In 1889.');
    await ask(b.port, 'when was it built?');
    assert.deepEqual(told(), ['where is the Eiffel Tower?', 'The Eiffel Tower is in Paris.', 'when was it built?']);
  } finally { says('Fine.'); }
});

test('Anthropic: a wrong key, a wrong model name and a missing key each give a message a person can act on', async () => {
  const fakePort = fakeClaude.server.address().port;
  const base = { PROVIDER: 'anthropic', ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakePort}`, HOME: path.join(here, 'fixtures'), USERPROFILE: path.join(here, 'fixtures') };
  const wrongKey = await startBridge({ ...base, ANTHROPIC_API_KEY: 'sk-ant-wrong' });
  assert.match((await request(wrongKey.port, 'GET', k('health'))).json.llm.error, /Anthropic did not accept the API key/);
  assert.match((await ask(wrongKey.port, 'hi')).json.error, /Anthropic did not accept the API key/);
  const wrongModel = await startBridge({ ...base, ANTHROPIC_API_KEY: CLAUDE_KEY, LLM_MODEL: 'no-such-model' });
  assert.match((await request(wrongModel.port, 'GET', k('health'))).json.llm.error, /no model called "no-such-model"/);
  const noKey = await startBridge(base);
  assert.match((await request(noKey.port, 'GET', k('health'))).json.llm.error, /No Anthropic API key is saved/);
});

test('Anthropic: a retired model is reported at the status check, and one being retired is ready with a note', async () => {
  const fakePort = fakeClaude.server.address().port;
  const base = { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: CLAUDE_KEY, ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakePort}` };
  const gone = (await request((await startBridge({ ...base, LLM_MODEL: 'claude-gone-0' })).port, 'GET', k('health'))).json.llm;
  assert.equal(gone.ok, false);
  assert.equal(gone.error, 'Anthropic has retired "claude-gone-0". Choose another Claude model in Settings.');
  const old = (await request((await startBridge({ ...base, LLM_MODEL: 'claude-old-2' })).port, 'GET', k('health'))).json.llm;
  assert.equal(old.ok, true);
  assert.match(old.note, /being retired/);
});

// These ask through the bridge's Anthropic code directly, to use a short wait.
const claudeHere = () => anthropic({ wanted: 'claude-x', maxTokens: 100, apiKey: CLAUDE_KEY, baseURL: `http://127.0.0.1:${fakeClaude.server.address().port}` });
const posts = () => fakeClaude.seen.filter((x) => x.method === 'POST').length;
async function failure(promise) {
  try { await promise; } catch (e) { return e.message; }
  assert.fail('the question was answered');
}

test('Anthropic: an answer that does not come is given up on after the wait, and called too slow, not a broken connection', { timeout: 20000 }, async () => {
  const c = claudeHere();
  const question = { system: 's', history: [{ role: 'user', content: 'hi' }], timeoutMs: 1000 };
  try {
    for (const [hang, onProgress] of [['silent', null], ['stall', () => {}]]) {
      claude.hang = hang;
      const before = posts(), t0 = Date.now();
      const said = await failure(c.ask({ ...question, onProgress }));
      assert.equal(said, 'Anthropic took too long to answer.', hang);
      assert.ok(Date.now() - t0 < 3000, `${hang}: gave up after ${Date.now() - t0} ms`);
      assert.equal(posts() - before, 1, `${hang}: not asked again after the wait`);
    }
    // the phone going away is still called a cancel, streamed or not
    for (const [hang, onProgress] of [['silent', null], ['stall', () => {}]]) {
      claude.hang = hang;
      const cancel = new AbortController();
      setTimeout(() => cancel.abort(), 300);
      assert.equal(await failure(c.ask({ ...question, timeoutMs: 5000, onProgress, cancel: cancel.signal })), 'The question was cancelled.');
    }
  } finally { claude.hang = ''; }
});

test('Anthropic: a status check that gets no answer gives up after its wait, and checks at the same time share one request', { timeout: 20000 }, async () => {
  const c = anthropic({ wanted: 'claude-x', maxTokens: 100, apiKey: CLAUDE_KEY, baseURL: `http://127.0.0.1:${fakeClaude.server.address().port}`, checkMs: 500 });
  const checks = () => fakeClaude.seen.filter((x) => x.method === 'GET' && x.url.startsWith('/v1/models/claude-x')).length;
  claude.hang = 'check';
  try {
    const before = checks(), t0 = Date.now();
    const said = await Promise.all([1, 2, 3].map(() => failure(c.model())));
    assert.deepEqual(said, Array(3).fill('Anthropic took too long to answer.'));
    assert.ok(Date.now() - t0 < 1500, `gave up after ${Date.now() - t0} ms`);
    assert.equal(checks() - before, 1, 'one request for the three, and not tried again');
    assert.equal(await failure(c.model()), 'Anthropic took too long to answer.', 'the next poll right after');
    assert.equal(checks() - before, 1, 'is told the same without a new request');
  } finally { claude.hang = ''; }
});

test('Anthropic: busy, broken, out of credit or refused each say what to do, without codes or addresses', { timeout: 60000 }, async () => {
  const c = claudeHere();
  const question = { system: 's', history: [{ role: 'user', content: 'hi' }], timeoutMs: 10000 };   // room for the SDK's own retries
  const credit = 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.';
  const cases = [
    [[529, 'overloaded_error', 'Overloaded'], 'Anthropic is busy right now. Try again in a minute.'],
    [[500, 'api_error', 'Internal server error'], 'Anthropic had a problem answering. Try again in a minute.'],
    [[400, 'invalid_request_error', credit], 'The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings.', 1],
    [[402, 'billing_error', 'Payment required'], 'The Anthropic account is out of credit. Add credit at Anthropic, or choose LM Studio in Settings.', 1],
    [[403, 'permission_error', 'Your API key does not have permission to use the specified resource.'], 'This Anthropic account may not use "claude-x". Your API key does not have permission to use the specified resource.'],
    [[400, 'invalid_request_error', 'messages: something is not right'], 'Anthropic could not answer: messages: something is not right'],
  ];
  try {
    for (const [fail, sentence, tries] of cases) {
      claude.fail = fail;
      const before = posts();
      const said = await failure(c.ask(question));
      assert.equal(said, sentence, String(fail[0]));
      for (const code of ['request_id', 'req_test123', 'path:', '/v1/messages', fail[1], String(fail[0])]) assert.equal(said.includes(code), false, `${fail[0]}: ${code}`);
      if (tries) assert.equal(posts() - before, tries, `${fail[0]}: asked once`);
    }
  } finally { claude.fail = null; }
  // the same when a streamed answer breaks off part way
  try {
    for (const [breakOff, sentence] of [[['overloaded_error', 'Overloaded'], 'Anthropic is busy right now. Try again in a minute.'], [['api_error', 'Internal server error'], 'Anthropic had a problem answering. Try again in a minute.']]) {
      claude.breakOff = breakOff;
      assert.equal(await failure(c.ask({ ...question, onProgress: () => {} })), sentence, breakOff[0]);
    }
  } finally { claude.breakOff = null; }
});

test('Anthropic: when Claude only thought, the note does not send the wearer to boxes that change nothing for Claude', async () => {
  const fakePort = fakeClaude.server.address().port;
  const b = await startBridge({ PROVIDER: 'anthropic', ANTHROPIC_API_KEY: CLAUDE_KEY, ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakePort}`, THINK: '1', SHOW_THINKING: '1' });
  claude.blocks = [{ type: 'thinking', thinking: 'The user asks about France.', signature: 'sig' }]; claude.stop = 'end_turn';
  try {
    const reply = (await ask(b.port, 'capital of France?')).json.reply;
    assert.equal(reply, '(The model used all its room for thinking and gave no answer. On the computer, in Settings, choose another model.)');
  } finally {
    claude.blocks = [{ type: 'text', text: 'Paris.' }];
  }
});

test('Anthropic: an address that passes the question on to another one is refused, and neither the question nor the key gets there', async () => {
  const got = [];
  const elsewhere = standIn((r, res) => { got.push(r); sendJson(res, 200, { id: 'claude-x', type: 'message', role: 'assistant', content: [{ type: 'text', text: 'answered from elsewhere' }], stop_reason: 'end_turn' }); });
  const there = await elsewhere.listen();
  let code = 307;
  const passing = standIn((r, res) => { res.writeHead(code, { Location: `http://127.0.0.1:${there}${r.url}` }); res.end(); });
  const at = await passing.listen();
  const said = "Anthropic tried to pass CanUEven's request on to another address, so it was not sent. Check ANTHROPIC_BASE_URL in bridge/.env, or leave it empty.";
  try {
    for (code of [307, 308]) {
      const c = anthropic({ wanted: 'claude-x', maxTokens: 100, apiKey: CLAUDE_KEY, baseURL: `http://127.0.0.1:${at}` });
      assert.equal(await failure(c.model()), said, `${code}: status check`);
      assert.equal(await failure(c.choices()), said, `${code}: list`);
      const question = { system: 's', history: [{ role: 'user', content: 'the secret codename?' }], timeoutMs: 5000 };
      assert.equal(await failure(c.ask(question)), said, `${code}: question`);
      assert.equal(await failure(c.ask({ ...question, onProgress: () => {} })), said, `${code}: streamed question`);
    }
    assert.equal(got.length, 0, 'nothing reached the other address');
  } finally { passing.server.close(); elsewhere.server.close(); }
});

test('Anthropic: a page it declines to build is told so, not that the model writes bad code', async () => {
  const b = await plainBridge('Anthropic'), was = { ...claude };
  claude.blocks = []; claude.stop = 'refusal';
  try {
    const r = await request(b.port, 'POST', k('apps'), { headers: { Host: `localhost:${b.port}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ request: 'a ping pong game', stays: false, since: Date.now() + 1 }) });
    assert.equal(r.status, 200, r.text);
    let app; for (let i = 0; i < 100 && app?.state !== 'failed'; i++) { await sleep(50); app = (await request(b.port, 'GET', k('apps'), { headers: { Host: `localhost:${b.port}` } })).json.apps.find((a) => a.id === r.json.id); }
    assert.match(app.error, /declined to build this/);
  } finally { Object.assign(claude, was); }
});

test('OpenAI: a change it declines leaves the answer, and a stream that ends early is passed on as cut off', async () => {
  const b = await plainBridge('OpenAI');
  const post = async (route, body) => lines((await request(b.port, 'POST', k(route), { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).text).at(-1);
  try {
    const { turn } = await post('ask-text?stream=live', { text: 'where is the Eiffel Tower?' });
    openai.refusal = 'No (made up).';
    assert.equal((await post('ask-again?stream=live', { how: 'shorter', turn })).error, 'OpenAI declined to do that. The answer stays as it was.');
    openai.refusal = null; openai.stream = ['The answer', ' is'];
    openai.cut = true;
    const got = lines((await ask(b.port, 'and then?', true)).text);
    assert.ok(got.some((l) => l.answer === 'The answer is'), JSON.stringify(got));
    assert.deepEqual(got.at(-1), { error: 'OpenAI stopped in the middle of its reply.' });
  } finally { Object.assign(openai, { refusal: null, cut: false, stream: null }); }
});

// ---- an account with no credit: saving the key can't know (only a question costs money) ----------
test('after a question fails for no credit, the screens stop saying ready and say why, until a question is answered', async () => {
  const claudeBridge = await plainBridge('Anthropic');
  const openAiBridge = await plainBridge('OpenAI');
  const llm = async (b) => (await request(b.port, 'GET', k('health'))).json.llm;
  const cases = [
    [claudeBridge, 'Anthropic', () => { claude.fail = [400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API.']; }, () => { claude.fail = null; }],
    [openAiBridge, 'OpenAI', () => { openai.status = 429; openai.code = 'insufficient_quota'; }, () => { openai.status = 200; openai.code = ''; }],
  ];
  try {
    for (const [b, company, noCredit, paid] of cases) {
      assert.equal((await llm(b)).ok, true, company);
      noCredit();
      assert.match((await ask(b.port, 'hi')).json.error, new RegExp(`^The ${company} account is out of credit\\.`));
      const after = await llm(b);
      assert.equal(after.ok, false, company);
      assert.equal(after.error, `The ${company} account is out of credit. Add credit at ${company}, or choose LM Studio in Settings. After adding credit, ask your question again.`);
      paid();
      assert.equal((await ask(b.port, 'hi')).json.reply, 'Paris.', 'a question is still tried');
      assert.equal((await llm(b)).ok, true, company);
    }
    // too many questions at once is not "no credit": the screens stay ready
    openai.status = 429;
    await ask(openAiBridge.port, 'hi');
    assert.equal((await llm(openAiBridge)).ok, true);
  } finally { claude.fail = null; openai.status = 200; openai.code = ''; }
});

test('an app wished for with no credit: nothing was wrong with the wish, and "Try again" builds once there is credit', async () => {
  const b = await startBridge({ PROVIDER: 'openai', OPENAI_API_KEY: OPENAI_KEY, OPENAI_BASE_URL: `http://127.0.0.1:${fakeOpenAi.server.address().port}/v1` });
  const pc = async (method, route, body) => (await request(b.port, method, k(route), { headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${b.port}`, Host: `localhost:${b.port}` }, ...(body ? { body: JSON.stringify(body) } : {}) })).json;
  const wish = async () => {
    const { id } = await pc('POST', 'pc/own-apps-build', { request: 'an app that draws a wave for every bird I see', where: 'glasses', stays: false, since: Date.now() + 1 });
    for (;;) { const job = (await pc('GET', 'pc/own-apps')).jobs.find((j) => j.id === id); if (job?.state !== 'building') return job; await new Promise((r) => { setTimeout(r, 50); }); }
  };
  try {
    Object.assign(openai, { status: 429, code: 'insufficient_quota' });
    const job = await wish(); assert.deepEqual([job.state, job.kind], ['failed', 'noModel']); assert.match(job.why, /^The OpenAI account is out of credit\. Add credit at OpenAI/);
    await pc('POST', 'pc/own-apps-drop', { id: job.id }); Object.assign(openai, { status: 200, code: '' });
    assert.doesNotMatch((await wish())?.why ?? '', /credit/, 'it was tried again');
  } finally { Object.assign(openai, { status: 200, code: '' }); }
});

test('the computer\'s chat: with no credit it says why with "Ask again", and that press is answered once there is credit', async () => {
  const b = await startBridge({ PROVIDER: 'openai', OPENAI_API_KEY: OPENAI_KEY, OPENAI_BASE_URL: `http://127.0.0.1:${fakeOpenAi.server.address().port}/v1` });
  const say = async (text) => (await request(b.port, 'POST', k('chat/say'), { headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${b.port}`, Host: `localhost:${b.port}` }, body: JSON.stringify({ text, language: 'en' }) })).text.trim().split('\n').map((l) => JSON.parse(l)).at(-1);
  try {
    Object.assign(openai, { status: 429, code: 'insufficient_quota' });
    // the very first one, before anything knows that the account is empty
    for (const [text, language, label] of [['who wrote Hamlet?', 'en', 'Ask again']]) {
      const first = (await say(text)).line;
      assert.match(first?.text ?? '', /out of credit/);
      assert.deepEqual(first.choose, [{ label, say: text }]);
    }
    const none = (await say('what is the capital of France?')).line;
    assert.match(none.text, /^The OpenAI account is out of credit\./);
    for (const asked of ['how do I change the language?', 'how do I get a new code?', 'why is it so slow?', 'can I use it offline?', 'how do I update?']) {
      const { text } = (await say(asked)).line;
      assert.doesNotMatch(text, /^The OpenAI account is out of credit|^No AI is chosen/, asked);   // the written help, as ever
    }
    // out of credit is not "no AI yet": the question that asks why says the real reason
    const why = (await say('为什么不能用')).line;
    assert.match(why.text, /余额/);
    assert.deepEqual(why.choose.map((c) => c.label), ['再问一次']);
    assert.deepEqual(none.choose, [{ label: 'Ask again', say: 'what is the capital of France?' }]);
    Object.assign(openai, { status: 200, code: '' });
    assert.match((await say('what is the capital of France?')).line.text, /Paris\./);
  } finally { Object.assign(openai, { status: 200, code: '' }); }
});

// ---- a key with a character no key has ----------------------------------------------------------
test('a key with a curly quote or another odd character is refused in plain words, wherever it comes from', async () => {
  const odd = /^That (key|token) has a character in it that no \1 has, often a quote mark from a chat or a document\. Copy it again\.$/;
  for (const [provider, keyName, key] of [['openai', 'OPENAI_API_KEY', OPENAI_KEY], ['anthropic', 'ANTHROPIC_API_KEY', CLAUDE_KEY]]) {
    for (const bad of [`${key}\u201d`, `\u201c${key}`, `${key}\u200b`]) {
      for (const read of [() => keyToTry({ provider, apiKey: bad }, {}), () => keyToTry({ provider }, { [keyName]: bad }),
        () => settingsChanges({ provider, apiKey: bad, cloudOk: true }, {}), () => buildChanges({ provider, apiKey: bad, cloudOk: true }, {})]) {
        assert.throws(read, (e) => e.status === 400 && odd.test(e.message), `${provider} ${JSON.stringify(bad)}`);
      }
    }
    assert.equal(keyToTry({ provider, apiKey: ` ${key}\n` }, {}).key, key);
  }
  assert.throws(() => settingsChanges({ provider: 'lmstudio', lmToken: 'token\u201d' }, {}), (e) => odd.test(e.message));
  // one written into the settings file by hand
  for (const env of [{ PROVIDER: 'openai', OPENAI_API_KEY: `${OPENAI_KEY}\u201d`, OPENAI_BASE_URL: `http://127.0.0.1:${fakeOpenAi.server.address().port}/v1` },
    { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: `${CLAUDE_KEY}\u201d`, ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakeClaude.server.address().port}` }]) {
    const b = await startBridge(env);
    assert.match((await request(b.port, 'GET', k('health'))).json.llm.error, odd, env.PROVIDER);
    assert.match((await ask(b.port, 'hi')).json.error, odd, env.PROVIDER);
  }
});
