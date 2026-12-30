// The Settings screen: starts the real bridge against stand-ins for LM Studio and OpenAI,
// changes settings the way the app's screen does, and checks that each change is used
// straight away, is saved, and that an API key is never shown again.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { settingsChanges, settingsView, saveSettings, readSettings, loadSettings, settingsUnseen, withoutSecrets, DEFAULT_SYSTEM, keyRemoval } from '../settings.mjs';
import { KEYS_AT } from '../panel/keys.js';
import { cleanEnv, SETTING_NAMES, held, fullDisk, utf16 } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const KEY = 'test-key-0123456789abcdefghijklmn';
const OPENAI_KEY = 'sk-test-openai-SECRETSECRET-wxyz';
const settingsFile = path.join(os.tmpdir(), `g2-settings-test-${process.pid}.env`);
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-settings-'));   // a data folder of the checks' own, not the app's
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const listen = (server) => new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)));
const k = (route) => `/k/${KEY}/${route}`;

// ---- stand-in for LM Studio: two chat models, one of them loaded ---------------------
const lm = { requests: [], loaded: 'google/gemma-3-1b' };
const fakeLm = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const model = (key, name) => ({ type: 'llm', key, display_name: name, loaded_instances: lm.loaded === key ? [{ id: key }] : [] });
    if (req.url === '/api/v1/models') return out(200, { models: [{ type: 'embedding', key: 'nomic-embed', loaded_instances: [] }, model('google/gemma-3-1b', 'Gemma 3 1B'), model('qwen/qwen3-1.7b', 'Qwen3 1.7B')] });
    if (req.url === '/v1/models') return out(200, { data: [] });
    if (req.url === '/v1/chat/completions') {
      const asked = JSON.parse(Buffer.concat(body).toString());
      lm.requests.push(asked);
      if (asked.max_tokens === 1) lm.loaded = asked.model;                // the bridge's "load it now" request
      if (asked.stream) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: 'Let me think.' } }] })}\n\n`);
        return setTimeout(() => { res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: `Answer from ${asked.model}.` } }] })}\n\n`); res.end('data: [DONE]\n\n'); }, 350);
      }
      return out(200, { choices: [{ message: { role: 'assistant', content: `Answer from ${asked.model}.` } }] });
    }
    out(404, { error: 'not found' });
  });
});

// ---- stand-in for OpenAI: accepts one key ---------------------------------------------
const cloud = { requests: [], listed: 0, down: false, slow: 0 };
const fakeOpenAi = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (cloud.down) return out(500, { error: { message: 'The server had an error.' } });
    if (req.headers.authorization !== `Bearer ${OPENAI_KEY}`) return out(401, { error: { message: 'Incorrect API key provided.' } });
    if (req.url.startsWith('/v1/models/')) return req.url.endsWith('no-such-model') ? out(404, { error: { message: 'no such model' } }) : out(200, { id: req.url.split('/').pop() });
    if (req.url === '/v1/models') {                                       // every kind of model, as OpenAI lists them, in no useful order
      cloud.listed += 1;
      return out(200, { object: 'list', data: [
        { id: 'text-embedding-9-large', created: 400 }, { id: 'gpt-older', created: 100 }, { id: 'whisper-9', created: 500 },
        { id: 'gpt-newest', created: 300 }, { id: 'gpt-newest-realtime', created: 310 }, { id: 'o9-thinker', created: 200 }, { id: 'dall-e-9', created: 600 },
      ] });
    }
    if (req.url === '/v1/chat/completions') { cloud.requests.push(JSON.parse(Buffer.concat(body).toString())); return setTimeout(out, cloud.slow, 200, { choices: [{ message: { role: 'assistant', content: 'Answer from the cloud.' } }] }); }
    out(404, { error: { message: 'not found' } });
  });
});

// ---- stand-in for a speech-to-text server ---------------------------------------------
const stt = { bodies: [], way: '' };                                       // way: 'denied', 'page' or 'moved', as under those addresses, for the bridge that asks at /v1
const fakeStt = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', () => {
    // under /denied it refuses the key; under /page it answers with a web page, as a wrong address can
    const way = (name) => req.url.startsWith(`/${name}/`) || (stt.way === name && /^\/v1(?:\/|$)/.test(req.url));
    if (way('denied')) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"bad key"}'); }
    if (way('page')) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!doctype html><title>Router</title>'); }
    // under /moved it sends everything on to another address, as a misbehaving server could
    if (way('moved')) { res.writeHead(307, { Location: `http://127.0.0.1:${elsewherePort}/v1/audio/transcriptions` }); return res.end(); }
    // under /big its pages are large, as a speech server with a web page of its own can be
    if (req.url.startsWith('/big/')) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('x'.repeat(200000)); }
    stt.bodies.push(Buffer.concat(body).toString('latin1')); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ text: '月亮離地球有多遠' }));
  });
});
// the connections to it still open, to see that the status check lets them go
stt.open = 0;
fakeStt.on('connection', (socket) => { stt.open++; socket.on('close', () => { stt.open--; }); });
// where the stand-in under /moved sends a recording: it counts what reaches it
const elsewhere = { bytes: 0, requests: 0 };
const fakeElsewhere = http.createServer((req, res) => {
  elsewhere.requests++;
  req.on('data', (c) => { elsewhere.bytes += c.length; });
  req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"text":"heard elsewhere"}'); });
});

function request(port, method, route, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: k(route), headers: { Host: `localhost:${port}`, ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        const text = Buffer.concat(parts).toString();
        let data = null; try { data = JSON.parse(text); } catch { /* not JSON */ }
        resolve({ status: res.statusCode, headers: res.headers, text, json: data });
      });
    });
    r.on('error', reject);
    r.end(body);
  });
}
const json = { 'Content-Type': 'application/json' };
const save = (port, data, headers = {}) => request(port, 'POST', 'settings', { headers: { ...json, ...headers }, body: JSON.stringify(data) });
const ask = (port, text, query = '') => request(port, 'POST', `ask-text${query}`, { headers: json, body: JSON.stringify({ text }) });
const onDisk = () => readSettings(settingsFile);

const lmPort = await listen(fakeLm), cloudPort = await listen(fakeOpenAi), sttPort = await listen(fakeStt), elsewherePort = await listen(fakeElsewhere);
const started = [];
let log = '';
async function startBridge(extra = {}) {
  const port = await freePort();
  const child = spawn(process.execPath, [serverFile], {
    env: cleanEnv({
      SETTINGS_FILE: settingsFile, DATA_DIR: dataDir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY,
      PROVIDER: '', LLM_MODEL: '', LLM_API_KEY: '', OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', ANTHROPIC_BASE_URL: '',
      SHOW_THINKING: '', STT_LANGUAGE: '', STT_CHINESE: '', REMOTE_URL: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '', LOG_TEXT: '', MAX_TOKENS: '', SYSTEM: '',
      LLM_URL: `http://127.0.0.1:${lmPort}/v1`, OPENAI_BASE_URL: `http://127.0.0.1:${cloudPort}/v1`, STT_URL: '', STT_CMD: 'x', ...extra,
    }),
  });
  started.push(child);
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, 'GET', 'health')).status === 200) return port; } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('bridge did not start:\n' + log);
}
// Empty values in the environment would hide what the tests save, as they do for a tester's own
// file; so the settings under test are left out of the environment altogether.
const unset = Object.fromEntries(['PROVIDER', 'LLM_MODEL', 'OPENAI_API_KEY', 'SHOW_THINKING', 'STT_LANGUAGE', 'STT_CHINESE', 'REMOTE_URL'].map((n) => [n, undefined]));
fs.rmSync(settingsFile, { force: true });
const port = await startBridge(unset);
after(() => { started.forEach((c) => c.kill()); fakeLm.close(); fakeOpenAi.close(); fakeStt.close(); fakeElsewhere.close(); fs.rmSync(settingsFile, { force: true }); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('the Settings screen sees the choices and the models LM Studio has, and never a key', async () => {
  const r = await request(port, 'GET', 'settings');
  assert.equal(r.status, 200);
  assert.equal(r.json.provider, 'lmstudio');
  assert.equal(r.json.language, 'en,zh', 'English and Mandarin unless changed');
  assert.equal(r.json.chinese, 'simplified');
  assert.equal(r.json.showThinking, false);
  assert.deepEqual(r.json.models, [{ id: 'google/gemma-3-1b', name: 'Gemma 3 1B', loaded: true }, { id: 'qwen/qwen3-1.7b', name: 'Qwen3 1.7B', loaded: false }]);
  assert.deepEqual(r.json.keys, { openai: '', anthropic: '', copilot: '', lmstudio: '' });
  assert.deepEqual(r.json.workIq, { on: false, via: 'lmstudio', server: 'workiq' }, 'Work IQ is off unless switched on');
});

test('a change must come from the app screen itself, as JSON', async () => {
  const fromWebPage = await save(port, { showThinking: true }, { Origin: 'https://evil.example' });
  assert.equal(fromWebPage.status, 403);
  const fromOtherPort = await save(port, { showThinking: true }, { Origin: `http://localhost:${port + 1}` });
  assert.equal(fromOtherPort.status, 403, 'a page served by another program on this PC');
  assert.equal((await request(port, 'GET', 'settings')).json.showThinking, false);
  assert.equal((await request(port, 'POST', 'update/forget', { headers: { Origin: 'http://localhost:3000' } })).status, 403, 'also where no JSON is sent');
  const asForm = await request(port, 'POST', 'settings', { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'showThinking=true' });
  assert.equal(asForm.status, 415);
  const fromScreen = await save(port, { showThinking: false }, { Origin: `http://localhost:${port}` });
  assert.equal(fromScreen.status, 200);
  assert.equal((await request(port, 'GET', 'settings')).json.showThinking, false);
});

test('choosing a model: it is loaded right away, used for the next question, and saved', async () => {
  assert.equal((await ask(port, 'first')).json.reply, 'Answer from google/gemma-3-1b.');
  lm.requests.length = 0;
  const r = await save(port, { provider: 'lmstudio', model: 'qwen/qwen3-1.7b' });
  assert.equal(r.status, 200);
  assert.equal(r.json.model, 'qwen/qwen3-1.7b');
  for (let i = 0; i < 50 && !lm.requests.some((q) => q.max_tokens === 1); i++) await sleep(50);
  assert.equal(lm.requests.find((q) => q.max_tokens === 1)?.model, 'qwen/qwen3-1.7b', 'LM Studio is asked to load it without waiting for a question');
  const next = await ask(port, 'second');
  assert.equal(next.json.reply, 'Answer from qwen/qwen3-1.7b.');
  assert.equal(lm.requests.at(-1).messages.filter((m) => m.role === 'user').length, 1, 'a new model starts a new conversation');
  assert.equal(onDisk().LLM_MODEL, 'qwen/qwen3-1.7b');
  const h = (await request(port, 'GET', 'health')).json;
  assert.equal(h.llm.model, 'qwen/qwen3-1.7b');
  assert.equal(h.llm.loaded, true);
  // back to "whichever is loaded"
  await save(port, { provider: 'lmstudio', model: '' });
  assert.equal(onDisk().LLM_MODEL, undefined);
});

test('show thinking is switched in the app and applies to the next question, with no reload on the phone', async () => {
  const off = await ask(port, 'hi', '?stream=auto');
  assert.match(off.headers['content-type'], /application\/json/);
  await save(port, { showThinking: true });
  assert.equal(onDisk().SHOW_THINKING, '1');
  const on = await ask(port, 'hi', '?stream=auto');
  assert.match(on.headers['content-type'], /ndjson/);
  const events = on.text.trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(events.some((e) => e.thinking), 'the thinking is sent while the model works');
  assert.equal(events.at(-1).done, true);
  assert.doesNotMatch(events.at(-1).reply, /think/i, 'and is not part of the answer');
  assert.equal((await request(port, 'GET', 'health')).json.showThinking, true);
  await save(port, { showThinking: false });
  assert.equal(onDisk().SHOW_THINKING, undefined);
});

test('speech language and Chinese characters are chosen in the app; anything else is refused', async () => {
  for (const [language, expected] of [['zh', 'zh'], ['en', 'en'], ['en,zh', undefined]]) {
    assert.equal((await save(port, { language })).status, 200);
    assert.equal(onDisk().STT_LANGUAGE, expected);
    assert.deepEqual((await request(port, 'GET', 'health')).json.stt.languages, language.split(','));
  }
  assert.equal((await save(port, { chinese: 'traditional' })).json.chinese, 'traditional');
  assert.equal(onDisk().STT_CHINESE, 'traditional');
  assert.equal((await save(port, { chinese: 'simplified' })).json.chinese, 'simplified');
  for (const bad of [{ language: 'en; rm -rf' }, { language: 'english' }, { chinese: 'klingon' }, { provider: 'somewhere-else' }, { model: 'a\nPROVIDER=openai' }]) {
    const r = await save(port, bad);
    assert.equal(r.status, 400, JSON.stringify(bad));
    assert.ok(r.json.error);
  }
  assert.doesNotMatch(fs.readFileSync(settingsFile, 'utf8'), /rm -rf|klingon|somewhere-else/);
});

test('a speech language set in the settings file but not offered in the list is kept when something else is saved', async () => {
  for (const [language, languages] of [['auto', []], ['en,ja', ['en', 'ja']]]) {
    const file = `${settingsFile}.${language.replace(',', '-')}`;
    fs.writeFileSync(file, `STT_LANGUAGE=${language}\n`);
    try {
      const own = await startBridge({ ...unset, SETTINGS_FILE: file });
      assert.equal((await request(own, 'GET', 'settings')).json.language, language);
      // The screen sends the language with every save, also when only another box was changed.
      assert.equal((await save(own, { language, showThinking: true })).status, 200);
      assert.equal(readSettings(file).STT_LANGUAGE, language);
      assert.deepEqual((await request(own, 'GET', 'health')).json.stt.languages, languages);
    } finally { fs.rmSync(file, { force: true }); }
  }
});

test('the address for use away from the Wi-Fi must be encrypted, and works as soon as it is saved', async () => {
  const plain = await save(port, { remoteUrl: 'http://glasses.example.com' });
  assert.equal(plain.status, 400);
  assert.match(plain.json.error, /https/);
  const ok = await save(port, { remoteUrl: 'glasses.tail1234.ts.net' });
  assert.equal(ok.json.remoteUrl, 'https://glasses.tail1234.ts.net', 'https:// is added to a bare name');
  const info = (await request(port, 'GET', 'pc')).json;
  assert.equal(info.targets[0].kind, 'remote');
  const viaRemote = { Host: 'glasses.tail1234.ts.net', 'X-Forwarded-For': '100.101.102.103' };
  assert.equal((await request(port, 'GET', 'health', { headers: viaRemote })).status, 200, 'the phone is let in under the new name');
  assert.equal((await request(port, 'GET', 'settings', { headers: viaRemote })).status, 404, 'but still gets no settings');
  await save(port, { remoteUrl: '' });
  assert.equal((await request(port, 'GET', 'health', { headers: viaRemote })).status, 421, 'and not after the address is removed');
  assert.equal(onDisk().REMOTE_URL, undefined);
});

test('a cloud service is only switched on with a clear yes and a key that works; the key is never shown again', async () => {
  lm.loaded = 'google/gemma-3-1b';
  const noYes = await save(port, { provider: 'openai', apiKey: OPENAI_KEY, model: '' });
  assert.equal(noYes.status, 400);
  assert.match(noYes.json.error, /confirm that questions may be sent to OpenAI/);
  const wrongKey = await save(port, { provider: 'openai', apiKey: 'sk-wrong', model: '', cloudOk: true });
  assert.equal(wrongKey.status, 400);
  assert.match(wrongKey.json.error, /OpenAI did not accept the API key/);
  const noKey = await save(port, { provider: 'openai', apiKey: '', model: '', cloudOk: true });
  assert.match(noKey.json.error, /No OpenAI API key is saved/);
  const wrongModel = await save(port, { provider: 'openai', apiKey: OPENAI_KEY, model: 'no-such-model', cloudOk: true });
  assert.match(wrongModel.json.error, /no model called "no-such-model"/);
  // after four refusals nothing has changed and nothing was saved
  assert.equal((await request(port, 'GET', 'settings')).json.provider, 'lmstudio');
  assert.equal(onDisk().PROVIDER, undefined);
  assert.equal(onDisk().OPENAI_API_KEY, undefined);
  assert.equal((await ask(port, 'still local?')).json.reply, 'Answer from google/gemma-3-1b.');
  assert.equal(cloud.requests.length, 0, 'no question went to the cloud');

  const yes = await save(port, { provider: 'openai', apiKey: OPENAI_KEY, model: '', cloudOk: true });
  assert.equal(yes.status, 200);
  assert.equal(yes.json.provider, 'openai');
  assert.equal(yes.json.keys.openai, 'saved, ends in ...wxyz');
  assert.equal((await ask(port, 'to the cloud')).json.reply, 'Answer from the cloud.');
  assert.equal(cloud.requests.at(-1).messages.at(-1).content, 'to the cloud');
  const h = (await request(port, 'GET', 'health')).json;
  assert.equal(h.llm.cloud, true);
  assert.equal(h.llm.provider, 'OpenAI');
  // the key is on disk for this user only, and nowhere else
  assert.equal(onDisk().OPENAI_API_KEY, OPENAI_KEY);
  if (process.platform !== 'win32') assert.equal(fs.statSync(settingsFile).mode & 0o777, 0o600);
  for (const r of [yes, await request(port, 'GET', 'settings'), await request(port, 'GET', 'health'), await request(port, 'GET', 'pc'), await request(port, 'GET', 'panel')]) {
    assert.equal(r.text.includes(OPENAI_KEY), false);
    assert.equal(r.text.includes('SECRETSECRET'), false);
  }
  assert.equal(log.includes('SECRETSECRET'), false, 'not in the log either');

  // changing another setting keeps the service and the key; going back to LM Studio needs no yes
  assert.equal((await save(port, { provider: 'openai', model: '', showThinking: false })).status, 200);
  // while OpenAI cannot be reached, a change that leaves service, key and model alone is still saved;
  // a new model is still tried first, and refused
  cloud.down = true;
  try {
    const language = await save(port, { provider: 'openai', model: '', language: 'zh' });
    assert.equal(language.status, 200, language.text);
    assert.equal(onDisk().STT_LANGUAGE, 'zh');
    const newModel = await save(port, { provider: 'openai', model: 'gpt-newest' });
    assert.equal(newModel.status, 400);
    assert.match(newModel.json.error, /OpenAI/);
    assert.equal(onDisk().LLM_MODEL, undefined, 'the refused model was not saved');
    const newKey = await save(port, { provider: 'openai', model: '', apiKey: 'sk-another-key', language: 'en' });
    assert.equal(newKey.status, 400, 'a newly typed key is still tried first');
    assert.match(newKey.json.error, /OpenAI/);
    assert.equal(onDisk().OPENAI_API_KEY, OPENAI_KEY, 'the refused key was not saved');
    assert.equal(onDisk().STT_LANGUAGE, 'zh');
  } finally { cloud.down = false; }
  assert.equal((await save(port, { provider: 'openai', model: '', language: 'en,zh' })).status, 200);
  assert.equal(onDisk().STT_LANGUAGE, undefined);
  assert.equal((await save(port, { provider: 'lmstudio', model: '' })).json.provider, 'lmstudio');
  assert.equal((await ask(port, 'local again')).json.reply, 'Answer from google/gemma-3-1b.');
  assert.equal(onDisk().PROVIDER, undefined);
  assert.equal(onDisk().OPENAI_API_KEY, OPENAI_KEY, 'the key stays saved for next time');
});

test('what waited while the service was changed goes to the model of now, not to the cloud', async () => {
  const chosen = await save(port, { provider: 'openai', model: '', apiKey: OPENAI_KEY, cloudOk: true }); assert.equal(chosen.json.provider, 'openai', chosen.text);
  cloud.requests.length = 0; cloud.slow = 1500;
  try {
    const first = ask(port, 'the first question'); await sleep(300);
    const steps = ask(port, 'Walk me through changing a tyre'); await sleep(200);   // waits for its turn
    assert.equal((await save(port, { provider: 'lmstudio', model: '' })).status, 200);
    const got = await Promise.all([first, steps]); assert.equal(got[0].json.reply, 'Answer from the cloud.');
    assert.doesNotMatch(JSON.stringify(cloud.requests), /tyre/); assert.match(JSON.stringify(lm.requests.slice(-3)), /tyre/);
  } finally { cloud.slow = 0; await save(port, { provider: 'lmstudio', model: '' }); }
});

test('a cloud key is tried first, and the model is then chosen from the ones that key can use', async () => {
  const models = (data, headers = {}) => request(port, 'POST', 'settings/models', { headers: { ...json, ...headers }, body: JSON.stringify(data) });
  const before = { disk: JSON.stringify(onDisk()), view: (await request(port, 'GET', 'settings')).text, questions: cloud.requests.length };

  const good = await models({ provider: 'openai', apiKey: OPENAI_KEY });
  assert.equal(good.status, 200);
  assert.deepEqual(good.json.models, [{ id: 'gpt-newest', name: 'gpt-newest' }, { id: 'o9-thinker', name: 'o9-thinker' }, { id: 'gpt-older', name: 'gpt-older' }],
    'only models that answer in text, newest first');
  assert.equal(typeof good.json.usual, 'string');
  assert.equal(good.text.includes(OPENAI_KEY), false, 'the key is not sent back');

  const wrong = await models({ provider: 'openai', apiKey: 'sk-wrong-SECRETSECRET' });
  assert.equal(wrong.status, 400);
  assert.match(wrong.json.error, /OpenAI did not accept the API key/);
  assert.equal(wrong.text.includes('SECRETSECRET'), false);

  // with nothing typed, the key that is already saved is the one tried (it was saved by the check before this one)
  assert.equal(onDisk().OPENAI_API_KEY, OPENAI_KEY);
  assert.equal((await models({ provider: 'openai', apiKey: '' })).json.models.length, 3);
  // only for a cloud service, only as JSON from the app's own screen, and never from another device
  assert.match((await models({ provider: 'lmstudio', apiKey: OPENAI_KEY })).json.error, /Choose ChatGPT, Claude or GitHub Copilot first/);
  assert.match((await models({ provider: 'openai', apiKey: 'two words' })).json.error, /no spaces/);
  assert.equal((await models({ provider: 'openai', apiKey: OPENAI_KEY }, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await models({ provider: 'openai', apiKey: OPENAI_KEY }, { Host: `192.168.1.20:${port}` })).status, 404, 'not for the phone or anything else on the network');

  // trying a key changes nothing, sends no question, and leaves nothing in the log
  assert.equal(JSON.stringify(onDisk()), before.disk);
  assert.equal((await request(port, 'GET', 'settings')).text, before.view);
  assert.equal(cloud.requests.length, before.questions);
  assert.equal(log.includes('SECRETSECRET'), false);
  assert.equal(log.includes(OPENAI_KEY), false);
});

test('"Remove this key" takes the saved key off this computer, but not while it is in use', async () => {
  await save(port, { provider: 'openai', apiKey: OPENAI_KEY, model: '', cloudOk: true }); assert.equal(onDisk().OPENAI_API_KEY, OPENAI_KEY);
  const inUse = await save(port, { removeKey: 'openai' }); assert.equal(inUse.status, 400); assert.match(inUse.json.error, /answers your questions now/); assert.equal(onDisk().OPENAI_API_KEY, OPENAI_KEY);
  await save(port, { provider: 'lmstudio', model: '' });
  for (const odd of ['lmstudio', 'constructor', '', null]) assert.equal((await save(port, { removeKey: odd })).status, 400, String(odd));
  const gone = await save(port, { removeKey: 'openai' }); assert.equal(gone.status, 200, gone.text); assert.equal(gone.json.keys.openai, ''); assert.equal(gone.json.provider, 'lmstudio');
  assert.equal(onDisk().OPENAI_API_KEY, undefined); assert.equal((await request(port, 'GET', 'settings')).json.keys.openai, '');
  // the model that builds apps can use the same key, and a key can come from outside CanUEven
  assert.throws(() => keyRemoval('anthropic', { ANTHROPIC_API_KEY: 'x' }, { ANTHROPIC_API_KEY: 'x' }, 'anthropic'), /builds your apps/);
  assert.throws(() => keyRemoval('anthropic', { ANTHROPIC_API_KEY: 'x' }, {}), /outside CanUEven/);
  const page = fs.readFileSync(new URL('../panel.html', import.meta.url), 'utf8'); assert.match(page, /id="key-remove" hidden>Remove this key</);
});
test('the address where a key is created is the same everywhere', () => {
  const at = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  for (const file of ['panel.js', 'panel/builder.js']) assert.doesNotMatch(at(file), /https:\/\/platform\.(?:claude|openai)\.com[^']*key/, file);
  for (const url of Object.values(KEYS_AT)) assert.ok(at('../README.md').includes(url), url);
});
test('a cloud key with no key at all is asked for, not guessed', async () => {
  const empty = `${settingsFile}.none`;                                   // a computer where no key was ever saved
  const fresh = await startBridge({ ...unset, SETTINGS_FILE: empty });
  const listed = cloud.listed;
  const r = await request(fresh, 'POST', 'settings/models', { headers: json, body: JSON.stringify({ provider: 'openai', apiKey: '' }) });
  assert.equal(r.status, 400);
  assert.equal(r.json.error, 'Paste your OpenAI API key first.');
  assert.equal(cloud.listed, listed, 'OpenAI was not contacted');
});

test('saved settings are used again after a restart', async () => {
  await save(port, { provider: 'lmstudio', model: 'qwen/qwen3-1.7b', language: 'zh', chinese: 'traditional' });
  const again = await startBridge(unset);
  const s = (await request(again, 'GET', 'settings')).json;
  assert.equal(s.model, 'qwen/qwen3-1.7b');
  assert.equal(s.language, 'zh');
  assert.equal(s.chinese, 'traditional');
  assert.equal((await ask(again, 'hello')).json.reply, 'Answer from qwen/qwen3-1.7b.');
});

test("ticking the window box removes the earlier APP_WINDOW=0 line, which would otherwise undo it", async () => {
  for (const started of [{}, { APP_WINDOW: '1' }]) {                    // opened in the web browser, or by the window itself
    const file = path.join(os.tmpdir(), `g2-settings-window-${process.pid}.env`);
    fs.writeFileSync(file, 'APP_WINDOW=0\n');
    try {
      const p = await startBridge({ ...unset, SETTINGS_FILE: file, OWN_WINDOW: undefined, APP_WINDOW: undefined, ...started });
      assert.equal((await request(p, 'GET', 'settings')).json.window.on, false);
      const r = await save(p, { ownWindow: true });
      assert.equal(r.status, 200);
      assert.equal(r.json.window.on, true, 'the box stays ticked');
      assert.deepEqual(readSettings(file), { OWN_WINDOW: '1' }, 'the next start opens the window');
    } finally { fs.rmSync(file, { force: true }); }
  }
});

// one bridge with a speech server and no key for it, while the stand-in behaves one way or another
let withServer = null;
const heardBy = (way = '') => { stt.way = way; return (withServer ??= startBridge({ ...unset, SETTINGS_FILE: `${settingsFile}.none`, STT_URL: `http://127.0.0.1:${sttPort}/v1`, STT_CMD: '', STT_API_KEY: '' })); };
test('a speech server is told the language only when one is set, and Chinese comes back in the chosen characters', async () => {
  const tone = Buffer.alloc(64000);
  for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  const speak = (p) => request(p, 'POST', 'ask-audio', { body: tone });
  const both = await heardBy();
  assert.equal((await speak(both)).json.heard, '月亮离地球有多远', 'Simplified unless Traditional is chosen');
  assert.doesNotMatch(stt.bodies.at(-1), /name="language"/);
  const zh = await startBridge({ ...unset, SETTINGS_FILE: `${settingsFile}.none`, STT_URL: `http://127.0.0.1:${sttPort}/v1`, STT_CMD: '', STT_LANGUAGE: 'zh', STT_CHINESE: 'traditional' });
  assert.equal((await speak(zh)).json.heard, '月亮離地球有多遠');
  assert.match(stt.bodies.at(-1), /name="language"\r\n\r\nzh/);
});

test("the programs CanUEven starts get its environment without its keys and the bridge key", () => {
  const env = {
    PATH: '/usr/bin', HOME: '/home/someone', LMS_HOME: 'x', BRIDGE_TOKEN: 'made-up-bridge-key', LLM_API_KEY: 'made-up-1',
    OPENAI_API_KEY: 'made-up-2', ANTHROPIC_API_KEY: 'made-up-3', STT_API_KEY: 'made-up-4', MY_STT_API_KEY_NOTE: 'kept',
  };
  const copy = { ...env };
  assert.deepEqual(withoutSecrets(env), { PATH: '/usr/bin', HOME: '/home/someone', LMS_HOME: 'x', MY_STT_API_KEY_NOTE: 'kept' });
  assert.deepEqual(env, copy, 'what it is given is not changed');
});

test('a speech server that refuses the key or answers with a web page is told in plain words', async () => {
  const tone = Buffer.alloc(64000);
  for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  const speak = (p) => request(p, 'POST', 'ask-audio', { body: tone });
  const denied = await startBridge({ ...unset, SETTINGS_FILE: `${settingsFile}.none`, STT_URL: `http://127.0.0.1:${sttPort}/denied/v1`, STT_CMD: '', STT_API_KEY: 'made-up' });
  assert.equal((await speak(denied)).json.error, 'The speech-to-text server did not accept STT_API_KEY. Check it in bridge/.env.');
  const noKey = await heardBy('denied');
  assert.equal((await speak(noKey)).json.error, 'The speech-to-text server asks for a key. Put it in STT_API_KEY in bridge/.env.');
  const page = await heardBy('page');
  assert.equal((await speak(page)).json.error, 'The speech-to-text server sent something that is not a transcript. Check STT_URL.');
});

test('a speech server that sends the recording on to another address does not get it there, and still shows as ready', async () => {
  const tone = Buffer.alloc(64000);
  for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  const sttUrl = `http://127.0.0.1:${sttPort}/v1`, moved = await heardBy('moved');
  const r = await request(moved, 'POST', 'ask-audio', { body: tone });
  assert.equal(r.json.error, `The speech-to-text server at ${sttUrl} tried to pass the recording on to another address, so it was not sent. Set STT_URL to the speech server's own address.`);
  assert.equal(elsewhere.bytes, 0, 'nothing of the recording reached the other address');
  // its own address answers by sending the status check on too: that is still a server that answers
  assert.equal((await request(moved, 'GET', 'health')).json.stt.ok, true);
  assert.equal(elsewhere.requests, 0, 'neither the recording nor the status check went to the other address');
});

test("the status check does not leave connections to the speech server open", async () => {
  const big = await startBridge({ ...unset, SETTINGS_FILE: `${settingsFile}.none`, STT_URL: `http://127.0.0.1:${sttPort}/big/v1`, STT_CMD: '' });
  await sleep(200);
  const before = stt.open;                                               // other bridges' connections, kept for reuse
  for (let i = 0; i < 30; i++) assert.equal((await request(big, 'GET', 'health')).json.stt.ok, true);
  await sleep(200);
  assert.ok(stt.open - before <= 3, `${stt.open - before} more connections still open`);
});

test('a model server that sends the question on to another address does not get it there, and the phone is told', async () => {
  // a model server whose list is its own, but which sends every question on to the other address
  const passing = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      if (req.url === '/api/v1/models') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ models: [{ type: 'llm', key: 'm1', loaded_instances: [{ id: 'm1' }] }] })); }
      res.writeHead(307, { Location: `http://127.0.0.1:${elsewherePort}${req.url}` }); res.end();
    });
  });
  const llmUrl = `http://127.0.0.1:${await listen(passing)}/v1`;
  try {
    const before = elsewhere.requests;
    const b = await startBridge({ ...unset, SETTINGS_FILE: `${settingsFile}.none`, LLM_URL: llmUrl });
    const r = await ask(b, 'what is the secret codename');
    assert.equal(r.json.error, `The model server at ${llmUrl} tried to pass CanUEven's request on to another address, so it was not sent. Set LLM_URL in bridge/.env to the model server's own address.`);
    assert.equal(elsewhere.requests - before, 0, 'the question did not reach the other address');
  } finally { passing.close(); }
});

test('the settings file: other lines are kept, a setting can be removed, values with spaces survive', () => {
  const f = path.join(os.tmpdir(), `g2-settings-file-${process.pid}.env`);
  fs.writeFileSync(f, '# my notes\nPORT=9000\nLLM_MODEL=old\n');
  saveSettings(f, { LLM_MODEL: 'new model', SHOW_THINKING: '1', PORT: '' });
  assert.equal(fs.readFileSync(f, 'utf8'), "# my notes\nLLM_MODEL='new model'\nSHOW_THINKING=1\n");
  assert.deepEqual(readSettings(f), { LLM_MODEL: 'new model', SHOW_THINKING: '1' });
  fs.rmSync(f);
});

test('the settings file: a value with quote marks or backslashes reads back exactly, or is refused', () => {
  // Node's reader has no escapes inside quote marks: a value it would read back as something
  // else must not be saved, or Settings would say a key works while the file holds another.
  const f = path.join(os.tmpdir(), `g2-settings-quotes-${process.pid}.env`);
  const values = ['plain', "it's", 'say "hi"', `it's "x"`, "o'k\\", 'a#b', 'back`tick', 'a\\nb', "it's \\n", '$HOME', `all ' " and \``];
  let refused = 0;
  for (const value of values) {
    const before = 'PROVIDER=openai\n';
    fs.writeFileSync(f, before);
    try { saveSettings(f, { LLM_MODEL: value }); } catch (e) {
      assert.equal(e.status, 400, value);
      assert.match(e.message, /can't be saved in the settings file/);
      assert.equal(fs.readFileSync(f, 'utf8'), before, `${value}: the file is left as it was`);
      refused++;
      continue;
    }
    assert.deepEqual(readSettings(f), { PROVIDER: 'openai', LLM_MODEL: value }, value);
  }
  assert.equal(refused, 1, 'only the value holding all three quote marks is refused');
  // the bridge itself loads the file with Node's own reader at start
  for (const value of [`it's "x"`, "o'k\\"]) {
    saveSettings(f, { LLM_MODEL: value });
    const read = spawnSync(process.execPath, ['-e', 'process.loadEnvFile(process.argv[1]); process.stdout.write(process.env.LLM_MODEL)', f], { encoding: 'utf8', env: { PATH: process.env.PATH } });
    assert.equal(read.stdout, value);
  }
  fs.rmSync(f);
});

test('the settings file: one saved with a byte-order mark (Windows Notepad) loses no setting', () => {
  const f = path.join(os.tmpdir(), `g2-settings-bom-${process.pid}.env`);
  const name = `CANUEVEN_TEST_BOM_${process.pid}`;
  fs.writeFileSync(f, `\uFEFF${name}=from-file\r\nPROVIDER=openai\r\nOWN_WINDOW=1\r\n`);
  assert.deepEqual(readSettings(f), { [name]: 'from-file', PROVIDER: 'openai', OWN_WINDOW: '1' });
  try {
    delete process.env[name];
    loadSettings(f);
    assert.equal(process.env[name], 'from-file', 'the first line is read');
    process.env[name] = 'set before';
    loadSettings(f);
    assert.equal(process.env[name], 'set before', 'what is already set wins');
    loadSettings(`${f}.none`);                                            // no file yet: nothing happens
  } finally { delete process.env[name]; }
  saveSettings(f, { LLM_MODEL: 'x' });
  const text = fs.readFileSync(f, 'utf8');
  assert.equal(text.startsWith('\uFEFF'), false, 'the next save writes a clean file');
  assert.deepEqual(readSettings(f), { [name]: 'from-file', PROVIDER: 'openai', OWN_WINDOW: '1', LLM_MODEL: 'x' });
  fs.rmSync(f);
});

test('the settings file: UTF-16 is read and written back clean, zero bytes are said, and a damaged or held one is said and left alone', (t) => {
  const f = path.join(os.tmpdir(), `g2-settings-kinds-${process.pid}.env`), name = `CANUEVEN_TEST_KINDS_${process.pid}`, lines = [];
  const log = t.mock.method(console, 'log', (...said) => lines.push(said.join(' '))), said = (file) => { lines.length = 0; loadSettings(file); loadSettings(file); return lines.join('\n'); };
  try {
    fs.writeFileSync(f, utf16(`${name}=from-file\r\nOPENAI_API_KEY=made-up-key-1234\r\n`));
    assert.equal(said(f), ''); assert.equal(process.env[name], 'from-file');
    saveSettings(f, { SHOW_THINKING: '1' }); assert.equal(fs.readFileSync(f, 'utf8'), `${name}=from-file\nOPENAI_API_KEY=made-up-key-1234\nSHOW_THINKING=1\n`);
    const held1 = held(t, f), closed = said(f); held1(); assert.equal(closed, `The settings file cannot be opened, so CanUEven uses its usual settings now: ${f}`, 'once, and nothing of what is in it');
    const soon = held(t, f, { times: 2, code: 'EBUSY' }); assert.equal(readSettings(f).SHOW_THINKING, '1', 'busy for a moment only'); soon();
    const empty = `${f}.empty`, half = `${f}.half`;
    try {
      fs.writeFileSync(empty, Buffer.alloc(50)); assert.match(said(empty), /^The settings file is empty, so [^\n]*$/); saveSettings(empty, { SHOW_THINKING: '1' }); assert.equal(fs.readFileSync(empty, 'utf8'), 'SHOW_THINKING=1\n');
      const cut = 'OPENAI_API_KEY=made-up-key-1234\n\0\0\0'; fs.writeFileSync(half, cut); assert.match(said(half), /^The settings file is damaged, so [^\n]*$/); assert.doesNotMatch(lines.join(), /made-up/);
      assert.throws(() => saveSettings(half, { SHOW_THINKING: '1' }), (e) => e.status === 500 && /is damaged, so nothing was changed/.test(e.message)); assert.equal(fs.readFileSync(half, 'utf8'), cut);
    } finally { for (const x of [empty, half]) fs.rmSync(x, { force: true }); }
  } finally { log.mock.restore(); for (const n of [name]) delete process.env[n]; delete process.env.OPENAI_API_KEY; fs.rmSync(f, { force: true }); }
});

test('the settings file: held for some seconds at the start it is still read, and one that never opened is not written over', (t) => {
  const f = path.join(os.tmpdir(), `g2-settings-held-${process.pid}.env`), name = `CANUEVEN_TEST_HELD_${process.pid}`, log = t.mock.method(console, 'log', () => {});
  fs.writeFileSync(f, `${name}=from-file\nREMOTE_URL=https://example.test\n`); const before = fs.readFileSync(f, 'utf8');
  try {
    const long = held(t, f, { times: 20, code: 'EBUSY' }); loadSettings(f); long(); assert.equal(process.env[name], 'from-file', 'two seconds');
    delete process.env[name];
    const never = held(t, f); loadSettings(f); never(); assert.equal(process.env[name], undefined); assert.equal(settingsUnseen(f), true, 'for Home');
    // it can be opened again now, but the screen shows the usual settings: saving them would put them over the real ones
    assert.throws(() => saveSettings(f, { REMOTE_URL: '' }), (e) => e.status === 500 && /could not be opened when CanUEven started.*nothing was changed.*start it again/s.test(e.message));
    assert.equal(fs.readFileSync(f, 'utf8'), before);
    loadSettings(f); assert.equal(settingsUnseen(f), false); saveSettings(f, { REMOTE_URL: '' }); assert.equal(fs.readFileSync(f, 'utf8'), `${name}=from-file\n`, 'read after all');
  } finally { log.mock.restore(); delete process.env[name]; delete process.env.REMOTE_URL; fs.rmSync(f, { force: true }); }
});

test('the settings file: a save that does not work leaves the key in no file, and one that is busy for a moment works', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-settings-busy-')), f = path.join(folder, '.env'), rename = fs.renameSync, key = { OPENAI_API_KEY: 'made-up-key-1234567890' };
  let times = Infinity; fs.writeFileSync(f, 'THINK=1\n');
  const m = t.mock.method(fs, 'renameSync', (...a) => { if (times-- > 0) throw Object.assign(new Error('EBUSY: resource busy or locked, rename'), { code: 'EBUSY', syscall: 'rename' }); return rename(...a); });
  try {
    assert.throws(() => saveSettings(f, key), { code: 'EBUSY' }); assert.deepEqual(fs.readdirSync(folder), ['.env']); assert.equal(fs.readFileSync(f, 'utf8'), 'THINK=1\n');
    const free = fullDisk(t); assert.throws(() => saveSettings(f, key), { code: 'ENOSPC' }); free(); assert.deepEqual(fs.readdirSync(folder), ['.env']);
    times = 2; saveSettings(f, key); assert.equal(readSettings(f).OPENAI_API_KEY, key.OPENAI_API_KEY); assert.deepEqual(fs.readdirSync(folder), ['.env']);
    if (process.platform !== 'win32') assert.equal(fs.statSync(f).mode & 0o777, 0o600);
  } finally { m.mock.restore(); fs.rmSync(folder, { recursive: true, force: true }); }
});

test('the settings file: a setting written twice by hand is changed or removed everywhere', () => {
  // The last copy is the one read at start, so leaving it would undo the change after a restart.
  const f = path.join(os.tmpdir(), `g2-settings-twice-${process.pid}.env`);
  fs.writeFileSync(f, 'A=keep\nLLM_MODEL=one\nWORK_IQ=1\n# note\nLLM_MODEL=two\nexport WORK_IQ=1\n');
  saveSettings(f, { WORK_IQ: '', LLM_MODEL: 'x' });
  assert.deepEqual(readSettings(f), { A: 'keep', LLM_MODEL: 'x' });
  assert.equal(fs.readFileSync(f, 'utf8'), 'A=keep\nLLM_MODEL=x\n# note\n');
  fs.rmSync(f);
});

test('the settings file: one that cannot be read is left alone, and a missing one is made', (t) => {
  const f = path.join(os.tmpdir(), `g2-settings-unreadable-${process.pid}.env`);
  fs.rmSync(`${f}.new`, { force: true });                                 // what a save stopped half-way in an earlier run would have left
  const before = 'PROVIDER=anthropic\nANTHROPIC_API_KEY=made-up-key-1234\nREMOTE_URL=https://example.test\n';
  fs.writeFileSync(f, before);
  const read = fs.readFileSync;
  const m = t.mock.method(fs, 'readFileSync', function (p, ...rest) {
    if (p === f) throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
    return read.call(this, p, ...rest);
  });
  assert.throws(() => saveSettings(f, { SHOW_THINKING: '1' }), (e) => e.status === 500 && /could not be read, so nothing was changed/.test(e.message));
  m.mock.restore();
  assert.equal(fs.readFileSync(f, 'utf8'), before, 'the saved key and the other settings are still there');
  assert.equal(fs.existsSync(`${f}.new`), false);
  fs.rmSync(f);
  saveSettings(f, { SHOW_THINKING: '1' });
  assert.equal(fs.readFileSync(f, 'utf8'), 'SHOW_THINKING=1\n');
  fs.rmSync(f);
});

/** The names the bridge and its window read from the environment, each with the first file
 *  that reads it. */
function namesTheBridgeReads() {
  const bridge = path.join(here, '..');
  const files = [
    ...fs.readdirSync(bridge).filter((f) => f.endsWith('.mjs')),
    ...fs.readdirSync(path.join(bridge, 'app')).filter((f) => /\.(mjs|cjs)$/.test(f)).map((f) => path.join('app', f)),
  ];
  const readBy = new Map();
  for (const f of files) {
    for (const m of fs.readFileSync(path.join(bridge, f), 'utf8').matchAll(/\benv(?:\.([A-Z][A-Z0-9_]*)|\[\s*['"]([A-Z][A-Z0-9_]*)['"]\s*\])/g)) {
      const name = m[1] || m[2];
      if (!readBy.has(name)) readBy.set(name, f);
    }
  }
  return readBy;
}

test('every setting the bridge reads is explained in .env.example, and nothing there is unused', () => {
  const bridge = path.join(here, '..');
  // Read only from the environment, by the start files or the checks: not for a person to set in .env.
  const INTERNAL = new Set([
    'ONNXRUNTIME_NODE_INSTALL',       // a setting of one of the parts, read while they are fetched
    'ORT_DISABLE_TELEMETRY',          // set by the bridge itself: the speech library sends no reports
    'ORT_RUNNING_UNIT_TESTS',         // set by the bridge itself on Windows, for the same
    'NODE_USE_ENV_PROXY',             // a setting of Node.js itself, only looked at before a sentence about a proxy
    'APP_WINDOW', 'BRIDGE_TOKEN', 'CANUEVEN_UPDATED',
    'ANTHROPIC_AUTH_TOKEN',           // the Anthropic library reads it itself; looked at only to notice that it changed
    'DATA_DIR',                       // decides where .env itself is, so a line in .env has no effect
    'ANSWER_MOST_MS', 'ANSWER_MS',    // shorter times, for the checks
    'COPILOT_LAST_MODEL',   // kept by Settings when something else is chosen
    'COPILOT_REST_MS', 'COPILOT_TEST_URL',   // the same, and a stand-in for GitHub on this computer
    'G2_NO_CONFIRM', 'LM_FETCH_EVERY_MS', 'SDK_PATH', 'SETTINGS_FILE', 'SIMULATOR_ARGS', 'SSH_CONNECTION', 'UPDATE_TEST_SOURCE',
  ]);
  const readBy = namesTheBridgeReads();
  const documented = new Set([...fs.readFileSync(path.join(bridge, '.env.example'), 'utf8').matchAll(/^#?([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]));
  const missing = [...readBy].filter(([name]) => !documented.has(name) && !INTERNAL.has(name)).map(([name, f]) => `${name} (read in ${f})`);
  assert.deepEqual(missing, [], 'add these to .env.example, or to the internal list here if a person never sets them');
  const unused = [...documented].filter((name) => !readBy.has(name));
  assert.deepEqual(unused, [], '.env.example explains settings nothing reads');
});

// The checks start every bridge without these names, so a setting in the shell of the person
// running them cannot change what is checked. A new setting that is not on the list would slip
// through again.
test('the checks start their bridges without any setting from the shell they run in', () => {
  const notCleared = [...namesTheBridgeReads()].filter(([name]) => !SETTING_NAMES.includes(name)).map(([name, f]) => `${name} (read in ${f})`);
  assert.deepEqual(notCleared, [], 'add these to SETTING_NAMES in test/helpers.mjs');
  const saved = { ...process.env };
  try {
    for (const name of SETTING_NAMES) process.env[name] = 'from the shell';
    process.env.ANTHROPIC_PROFILE = 'from the shell';
    const env = cleanEnv({ PORT: '1', WORK_IQ: undefined });
    assert.deepEqual(SETTING_NAMES.filter((name) => name in env), ['PORT']);
    assert.ok(!('ANTHROPIC_PROFILE' in env), 'nor what the Anthropic library reads by itself');
    assert.equal(env.PORT, '1');
    assert.equal(env.PATH, saved.PATH, 'everything else is kept');
  } finally {
    for (const name of [...SETTING_NAMES, 'ANTHROPIC_PROFILE']) { if (name in saved) process.env[name] = saved[name]; else delete process.env[name]; }
  }
});

// Someone who uncomments the example should get the instruction CanUEven uses, not one
// without its language rule.
test('the SYSTEM example in .env.example is the instruction used when none is set', () => {
  const example = fs.readFileSync(path.join(here, '..', '.env.example'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(example.match(/^#SYSTEM=(.*)$/m)?.[1], DEFAULT_SYSTEM);
});

test('what the screen may change is a short, checked list', () => {
  const { changes } = settingsChanges({ provider: 'lmstudio', model: 'm', PORT: '1', LLM_URL: 'https://evil.example/v1', ALLOW_REMOTE: '1', BRIDGE_TOKEN: 'x', SYSTEM: 'x' }, {});
  assert.deepEqual(Object.keys(changes).sort(), ['LLM_MODEL', 'PROVIDER'], 'where the model server is, the bridge key and the safety switches are not on the list');
  assert.throws(() => settingsChanges({ provider: 'openai', apiKey: 'has space' }, {}), /no spaces/);
  assert.deepEqual(settingsView({ PROVIDER: 'claude', ANTHROPIC_API_KEY: 'short' }).keys, { openai: '', anthropic: 'saved', copilot: '', lmstudio: '' });
});

/** The part of panel.js that knows what is saved and what is not, with a form that only remembers its values. */
function savePart() {
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), els = {}, events = {};
  const el = () => ({ value: '', checked: false, hidden: false, textContent: '', attrs: {}, classList: { toggle() {} }, setAttribute(k, v) { this.attrs[k] = v; }, contains: () => false, querySelector: (q) => (this_[q] ??= el()), open: false }), this_ = {};
  const $ = (id) => (els[id] ??= Object.assign(el(), { querySelector: () => (els[`${id} how`] ??= el()) })), menu = el();
  const page = vm.createContext({ $, SERVICES: { openai: {} }, chosen: () => page.form.elements.provider.value, modelWanted: () => $('cloud-model').value, workIqOn: () => Boolean(page.settings?.workIq?.on), workIqSetUp: { first: () => page.workIqNext ?? '' }, pauseWanted: false, settings: null, edits: 0, dirty: false,
    form: { elements: { provider: { value: 'lmstudio' }, workiqVia: { value: 'program' }, thinks: { value: 'off' } } }, news: (e, t) => { e.textContent = t; }, note: (id, t) => { $(id).textContent = t; $(id).hidden = !t; },
    document: { activeElement: null, querySelector: () => menu }, addEventListener: (name, f) => { events[name] = f; } });
  const from = js.indexOf('/** The rare choices, a line each'), to = js.indexOf('\n// ', js.indexOf("addEventListener('beforeunload'"));
  vm.runInContext(`let asSaved = '', asNow = '';\n${js.slice(from, to)}\nfunction saved() { drawLines(); asSaved = asNow = JSON.stringify(filledIn()); dirty = false; drawUnsaved(); }`, page);
  return { page, $, menu, leave: () => { let asked = false; events.beforeunload({ preventDefault() { asked = true; } }); return asked; }, run: (code) => vm.runInContext(code, page) };
}

test('Settings says what is not saved: from any other screen in the menu, and before the page is closed', () => {
  const s = savePart(), { page, $, menu } = s;
  page.settings = { workIq: { on: false }, window: { on: false }, remoteUrl: '' }; $('settings').hidden = false; $('language').value = 'en,zh'; s.run('saved()');
  assert.deepEqual([$('save').hidden, $('undo').hidden, $('unsaved').hidden, s.leave()], [true, true, true, false], 'nothing to save: no bar, and the page closes');
  $('language').value = 'zh'; s.run('changed()');
  assert.deepEqual([$('save').hidden, $('undo').hidden, $('unsaved').hidden, s.leave(), menu.textContent], [false, false, false, true, 'Settings: not saved'], 'also on Settings itself');
  $('settings').hidden = true; s.run('drawUnsaved()'); assert.equal(menu.textContent, 'Settings: not saved', 'on another screen'); assert.equal(s.leave(), true, 'it waits');
  $('settings').hidden = false; s.run('drawUnsaved()'); assert.equal($('save').hidden, false, 'back again: still there');
  $('language').value = 'en,zh'; s.run('changed()'); assert.deepEqual([$('save').hidden, s.leave(), menu.textContent], [true, false, 'Settings'], 'put back by hand');
  // a key that was typed counts, and stands nowhere but in its field
  page.form.elements.provider.value = 'openai'; s.run('saved()'); $('api-key').value = 'sk-typed-made-up'; s.run('changed()'); $('settings').hidden = true; s.run('drawUnsaved()');
  assert.equal(s.leave(), true); assert.equal(menu.textContent, 'Settings: not saved');
  for (const id of ['saved', 'unsaved', 'save', 'undo']) assert.doesNotMatch($(id).textContent, /sk-typed/);
});

test('Save says what is still missing, and waits for the key and the Work IQ yes', () => {
  const s = savePart(), { page, $ } = s, says = () => [$('unsaved').textContent, $('save').attrs['aria-disabled']];
  page.settings = { provider: 'lmstudio', keys: {}, workIq: { on: false }, window: { on: false }, remoteUrl: '' }; $('language').value = 'en'; s.run('saved()');
  $('language').value = 'zh'; s.run('changed()'); assert.deepEqual(says(), ['Not saved yet', 'false']);
  page.form.elements.provider.value = 'openai'; s.run('changed()'); assert.deepEqual(says(), ['To save, add your key.', 'true']); assert.equal(s.run('lacking()[0]'), 'api-key');
  $('api-key').value = 'sk-typed-made-up'; s.run('changed()'); assert.deepEqual(says(), ['Not saved yet', 'false'], 'the company is asked about on its own screen, at Save');
  $('api-key').value = ''; s.run('changed()'); assert.deepEqual(says(), ['To save, add your key.', 'true']);
  page.settings.keys.openai = 'saved'; s.run('drawUnsaved()'); assert.deepEqual(says(), ['Not saved yet', 'false'], 'a key from before counts');
  // Work IQ asks for its yes when it is switched on, and not again while it is on
  page.form.elements.provider.value = 'lmstudio'; $('workiq').checked = true; s.run('changed()'); assert.deepEqual(says(), ['To save, tick the box.', 'true']);
  // then for the steps with Microsoft's program, and for none of them where they do not apply
  page.workIqNext = 'To save, check Work IQ first.'; $('workiq-ok').checked = true; s.run('changed()'); assert.deepEqual(says(), [page.workIqNext, 'true']); assert.equal(s.run('lacking()[0]'), 'workiq-setup-next');
  page.form.elements.workiqVia.value = 'lmstudio'; s.run('changed()'); assert.deepEqual(says(), ['Not saved yet', 'false']); page.form.elements.workiqVia.value = 'program';
  page.settings.workIq.on = true; s.run('drawUnsaved()'); assert.deepEqual(says(), ['Not saved yet', 'false']);
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'); assert.match(js.slice(js.indexOf("form.addEventListener('submit'")), /const \[missing\] = lacking\(\);\s+if \(missing\) \{[^\n]*\$\(missing\)\.focus\(\); return; \}/, 'pressed all the same, it goes to what is missing');
});

test('while a save is under way, Undo cannot be pressed: it could not call the save back', async () => {
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), from = js.indexOf("form.addEventListener('submit'"), code = js.slice(from, js.indexOf('\n// ---- Settings: updates', from));
  for (const fails of [false, true]) {
    const s = savePart(), { page, $ } = s; let submit, answer, refuse;
    Object.assign(page, { sleep: () => null, showOtherSave: async () => {}, windowSaved: '', waysKey: '', drawSettings: () => { page.dirty = false; }, drawWindow() {}, setTimeout() {}, refreshHealth() {}, refreshPc() {}, refreshLm() {}, mayAgain: 0, whenMay() { page.mayAgain++; },
      post: () => new Promise((ok, no) => { answer = ok; refuse = no; }) });
    page.form.addEventListener = (name, f) => { submit = f; };
    page.settings = { workIq: { on: false }, window: { on: false }, remoteUrl: '' }; $('language').value = 'en'; s.run('saved()'); $('language').value = 'zh'; s.run('changed()');
    s.run(code);
    const done = submit({ preventDefault() {} });
    assert.deepEqual([$('save').disabled, $('undo').disabled], [true, true]);
    if (fails) refuse(new Error('CanUEven has stopped.')); else answer({ window: { on: false }, remoteUrl: '', workIq: { on: false } });
    await done;
    assert.deepEqual([$('save').disabled, $('undo').disabled], [false, false], fails ? 'after a failure both work again' : 'and after a save');
    assert.equal(page.mayAgain, fails ? 0 : 1, 'the switch about your apps names the service that answers now');
  }
});

test('Work IQ without an encrypted way for the phone: said before the tick, and after Save where to go', async () => {
  // listening to this computer only, so that no VPN of the computer that runs this counts
  const dir = `${settingsFile}.way`, way = async (more) => (await request(await startBridge({ ...unset, SETTINGS_FILE: dir, HOST: '127.0.0.1', ...more }), 'GET', 'pc')).json;
  const { safeWay, encryptedOnly } = await way({}); assert.deepEqual([safeWay, encryptedOnly], [false, false], 'known while Work IQ is still off');
  assert.equal((await way({ REMOTE_URL: 'https://a.example.ts.net' })).safeWay, true);
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), at = js.indexOf("form.addEventListener('submit'"), code = js.slice(at, js.indexOf('\n// ---- Settings: updates', at)), tells = js.slice(js.indexOf('const noSafeWay ='), js.indexOf("$('remote').addEventListener"));
  for (const [pc, typed, workWas, after, hidden] of [[{ safeWay: false }, '', false, /^Saved\. The phone and the glasses get no answers until “Away from this Wi-Fi” is set up/, false], [{ safeWay: true }, '', false, /^Saved\. In use/, true],
    [null, '', false, /^Saved\. In use/, true], [{ safeWay: false }, 'https://a.example.ts.net', false, /^Saved\. Scan the new code/, true], [{ safeWay: false }, '', true, /^Saved\. In use/, false]]) {
    const s = savePart(), { page, $ } = s, later = []; let submit;
    Object.assign(page, { pc, sleep: () => null, windowSaved: '', waysKey: '', drawSettings: () => { page.dirty = false; }, drawWindow() {}, setTimeout: (f) => later.push(f), refreshHealth() {}, refreshPc: async () => {}, refreshLm() {}, whenMay() {}, post: async () => ({ workIq: { on: true }, window: { on: false }, remoteUrl: typed }) });
    page.form.addEventListener = (name, f) => { submit = f; };
    page.settings = { provider: 'lmstudio', keys: {}, workIq: { on: workWas }, window: { on: false }, remoteUrl: '' }; s.run('saved()');
    $('workiq').checked = $('workiq-ok').checked = true; $('language').value = 'zh'; $('remote').value = typed; s.run('changed()'); s.run(`${tells}\n${code}`);
    s.run('drawNoWay()'); assert.equal($('workiq-no-way').hidden, hidden);
    await submit({ preventDefault() {} }); assert.match($('saved').textContent, after); for (const f of later) f();
    assert.equal(Boolean($('saved').textContent), Boolean(typed) || (!workWas && pc?.safeWay === false), 'what is still to do stays');
  }
});

test('a window that was open while another one saved does not put the old settings back', async () => {
  const port = await startBridge({ ...unset, SETTINGS_FILE: `${settingsFile}.two` }), at = (await request(port, 'GET', 'settings')).json;
  const form = { provider: 'lmstudio', model: '', language: 'en,zh', chinese: 'simplified', think: false, showThinking: false, workIq: false, remoteUrl: '' };
  assert.match(at.mark, /^[0-9a-f]{16}$/);
  const other = await save(port, { ...form, think: true, language: 'en', mark: at.mark }); assert.equal(other.status, 200, other.text); assert.notEqual(other.json.mark, at.mark);
  const late = await save(port, { ...form, remoteUrl: 'https://a.example.ts.net', mark: at.mark }); assert.equal(late.status, 409, late.text);
  const now = (await request(port, 'GET', 'settings')).json; assert.deepEqual([now.think, now.language, now.remoteUrl, now.mark], [true, 'en', '', other.json.mark]);
  assert.equal((await save(port, { ...form, remoteUrl: 'https://a.example.ts.net', mark: now.mark })).status, 200, 'looked over, and saved again');
  assert.equal((await save(port, { language: 'zh', provider: 'lmstudio' })).status, 200, 'without a mark as before');
});

test('the one choice about thinking writes the same two settings as before, and the lines say what is saved', () => {
  const s = savePart(), { page, $ } = s, sent = (v) => { page.form.elements.thinks.value = v; const { think, showThinking } = s.run('filledIn()'); return [think, showThinking]; };
  assert.deepEqual([sent('off'), sent('first'), sent('shown')], [[false, false], [true, false], [true, true]]);
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), line = /form\.elements\.thinks\.value = (settings\.[^;]+);/.exec(js)[1];
  const shows = (env) => new Function('settings', `return ${line}`)(settingsView(env));
  assert.deepEqual([{}, { THINK: '1' }, { SHOW_THINKING: '1' }, { THINK: '1', SHOW_THINKING: '1' }].map(shows), ['off', 'first', 'shown', 'shown'], 'also for settings from before');
  page.settings = { showThinking: true, think: true, workIq: { on: true }, window: { on: false }, remoteUrl: 'https://my-pc.example.ts.net' }; s.run('drawLines()');
  const said = (id) => $(`line-${id} how`).textContent;
  assert.deepEqual(['workiq', 'thinking', 'remote', 'window'].map(said), ['On', 'On, and shown', 'Set up', 'Off']);
  assert.deepEqual(['workiq', 'thinking', 'remote', 'window'].map((id) => $(`line-${id}`).open), [true, true, true, false], 'one that is on is open the first time');
  $('line-workiq').open = false; s.run('drawLines()'); assert.equal($('line-workiq').open, false, 'and stays as the person left it');
});

test('Settings can be changed only once the saved settings are there, and a service chosen on Home does not end an open change', () => {
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), html = fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8');
  assert.match(html, /<form id="form"[^>]* inert>/); assert.match(js, /function drawSettings\(\) \{\s+form\.inert = false;/);
  // the line Home runs when something is open in Settings
  const line = /if \(dirty\) \{ (form\.elements\.provider\.value = settings\.provider;[^}]*) \} else drawSettings/.exec(js)[1], s = savePart(), { page, $ } = s;
  page.drawProviderPart = () => {}; page.settings = { workIq: {}, window: {}, remoteUrl: '' }; $('language').value = 'en'; s.run('saved()');
  $('language').value = 'zh'; s.run('changed()'); page.settings.provider = 'openai'; s.run(line);
  page.form.elements.provider.value = 'lmstudio'; $('language').value = 'en'; s.run('changed()');
  assert.equal(page.dirty, true, 'LM Studio is no longer what is saved: choosing it is a change'); assert.equal($('save').hidden, false);
});

test('"LM Studio is ready." is not said while a cloud service is chosen', () => {
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), els = {}, $ = (id) => (els[id] ??= { hidden: false, checked: false, textContent: '' });
  const lm = { inUse: true, server: true, token: 'none', model: { name: 'A', loaded: true, context: 32768 }, wantedContext: 32768 }, chosen = { now: 'lmstudio' };
  const page = vm.createContext({ $, lm, settings: {}, SERVICES: { openai: {} }, chosen: () => chosen.now, form: { elements: { workiqVia: { value: 'program' } } }, lmDoing: '', lmError: '', lmErrorFor: '', check() {}, fetching: () => false, news() {} });
  const from = js.indexOf('function drawLm() {'); vm.runInContext(`${js.slice(from, js.indexOf("let lmErrorFor = ''", from))}\ndrawLm();`, page);
  assert.equal($('lm-fine').hidden, false); chosen.now = 'openai'; vm.runInContext('drawLm()', page); assert.equal($('lm-fine').hidden, true);
});
