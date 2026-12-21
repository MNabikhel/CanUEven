// Whisper, the built-in speech-to-text for languages the standard one does not hear (for that one,
// see hearing.test.mjs): starts the real bridge with a stand-in
// for the speech library (test/fixtures/fake-transformers.mjs) and checks what the bridge asks
// of it. The real library and real Whisper models are not exercised here.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv as withoutShellSettings } from './helpers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const hook = pathToFileURL(path.join(here, 'fixtures', 'fake-transformers-hook.mjs')).href;
const KEY = 'test-key-0123456789abcdefghijklmn';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-speech-test-'));
const cleanEnv = withoutShellSettings({
  SETTINGS_FILE: path.join(tmp, 'settings.env'), DATA_DIR: tmp, STT_CHINESE: '', STT_LANGUAGE: 'en,zh,de', STT_MODEL: '', PROVIDER: '',
  OPENAI_API_KEY: '', OPENAI_BASE_URL: '', ANTHROPIC_API_KEY: '', LLM_MODEL: '', LLM_API_KEY: '', MAX_TOKENS: '', SYSTEM: '', REMOTE_URL: '',
  SHOW_THINKING: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '', LOG_TEXT: '', STT_URL: '', STT_CMD: '', HOST: '127.0.0.1', BRIDGE_TOKEN: KEY,
  FAKE_ASR_LANG: '', FAKE_ASR_FAIL: '', FAKE_ASR_DELAY_MS: '', FAKE_ASR_DOWNLOAD_MS: '',
});

// ---- fake LM Studio: one loaded model that always says the same --------------------------
const fake = http.createServer((req, res) => {
  req.resume();
  req.on('end', () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url === '/api/v1/models') return out(200, { models: [{ type: 'llm', key: 'google/gemma-3-1b', loaded_instances: [{ id: 'google/gemma-3-1b' }] }] });
    if (req.url === '/v1/chat/completions') return out(200, { choices: [{ message: { role: 'assistant', content: 'Hi.' } }] });
    out(404, { error: 'not found' });
  });
});
const fakeReady = new Promise((r) => fake.listen(0, '127.0.0.1', r));

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const k = (route) => `/k/${KEY}/${route}`;

function request(port, method, urlPath, { body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers: { Host: `192.168.1.20:${port}` } }, (res) => {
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

// half a second of sound, half a second of quiet, twice: loud enough to count as speech
const tone = Buffer.alloc(64000);
for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);

const started = [];
/** Starts a bridge that uses the built-in speech-to-text with the stand-in library.
 *  calls() gives what the stand-in was asked, in order. */
async function startBridge(env) {
  await fakeReady;
  const port = await freePort();
  const callLog = path.join(tmp, `calls-${port}.jsonl`);
  const out = { port, log: '', calls: () => fs.readFileSync(callLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) };
  out.child = spawn(process.execPath, ['--import', hook, serverFile], {
    env: { ...cleanEnv, PORT: String(port), LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, FAKE_ASR_LOG: callLog, ...env },
  });
  out.child.stdout.on('data', (d) => { out.log += d; });
  out.child.stderr.on('data', (d) => { out.log += d; });
  started.push(out.child);
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, 'GET', k('health'))).status === 200) return out; } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('bridge did not start:\n' + out.log);
}
after(() => { for (const c of started) c.kill(); fake.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('built-in speech: the model on disk is used without the internet, and the status says speech is ready', async () => {
  const b = await startBridge({});
  const h = (await request(b.port, 'GET', k('health'))).json;
  assert.equal(h.stt.mode, 'built-in');
  assert.equal(h.stt.ok, true, h.stt.error);
  const loads = b.calls().filter((c) => c.call === 'pipeline');
  assert.equal(loads.length, 1);
  assert.equal(loads[0].allowRemoteModels, false, 'the first try never downloads');
  assert.equal(loads[0].name, 'Xenova/whisper-base');
  assert.equal(loads[0].cacheDir, path.join(tmp, 'models'));
});

async function until(what, ok, ms = 5000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await ok()) return;
  throw new Error(`waited in vain for ${what}`);
}
const downloads = (b) => b.calls().filter((c) => c.call === 'pipeline' && c.allowRemoteModels);

test('built-in speech: while the speech model downloads, the status answers at once and the start window says so', async () => {
  const b = await startBridge({ FAKE_ASR_FAIL: 'offline', FAKE_ASR_DOWNLOAD_MS: '1500' });
  await until('the start summary', () => b.log.includes('Speech-to-text: built-in'));
  assert.match(b.log, /CanUEven is running/);
  assert.match(b.log, /Speech-to-text: built-in \(Xenova\/whisper-base\): being downloaded, this window says when it is ready\./);
  assert.match(b.log, /Downloading the speech model Xenova\/whisper-base from huggingface\.co \(one time, about 77 MB\)/);
  const t0 = Date.now();
  const h = (await request(b.port, 'GET', k('health'))).json;
  assert.ok(Date.now() - t0 < 1000, 'the status did not wait for the download');
  assert.equal(h.stt.ok, false);
  assert.equal(h.stt.loading, true);
  assert.match(h.stt.error, /Getting the speech model ready \(a one-time download of about 77 MB\)\. Typed questions already work\./);
  await until('the download', () => b.log.includes('Speech-to-text: ready.'));
  const done = (await request(b.port, 'GET', k('health'))).json;
  assert.equal(done.stt.ok, true, done.stt.error);
  assert.equal(done.stt.loading, undefined);
  assert.equal(downloads(b).length, 1);
});

test('built-in speech: with no internet, the screens say so in plain words, and the download is not tried at every check', async () => {
  const b = await startBridge({ FAKE_ASR_FAIL: 'no-internet', FAKE_ASR_DOWNLOAD_MS: '300' });
  await until('the failed download', () => b.log.includes('Speech-to-text: NOT READY'));
  assert.match(b.log, /The speech model download failed: fetch failed/, 'the library\'s own words stay in the start window');
  const errors = [];
  for (let i = 0; i < 3; i++) {
    const h = (await request(b.port, 'GET', k('health'))).json;
    assert.equal(h.stt.ok, false);
    assert.equal(h.stt.loading, undefined);
    errors.push(h.stt.error);
  }
  assert.match(errors[0], /^The speech model \(about 77 MB\) is downloaded once from huggingface\.co, and that did not work: huggingface\.co could not be reached from this computer\./);
  assert.doesNotMatch(errors[0], /fetch failed/);
  assert.deepEqual(errors, [errors[0], errors[0], errors[0]]);
  assert.equal(downloads(b).length, 1, 'one download attempt, not one per status check');
  assert.equal(b.log.match(/Downloading the speech model/g).length, 1);
  // a spoken question tries again at once
  await request(b.port, 'POST', k('ask-audio'), { body: tone });
  assert.equal(downloads(b).length, 2);
});

test('built-in speech: when the speech part is missing, the screens say how to fetch it again, not a command to run', async () => {
  const b = await startBridge({ FAKE_ASR_FAIL: 'missing' });
  await until('the start summary', () => b.log.includes('Speech-to-text: built-in'));
  assert.match(b.log, /Speech-to-text: built-in \(Xenova\/whisper-base\): NOT READY\. The speech-to-text part of CanUEven is missing/);
  const h = (await request(b.port, 'GET', k('health'))).json;
  assert.equal(h.stt.ok, false);
  assert.match(h.stt.error, /^The speech-to-text part of CanUEven is missing; .*Typed questions on Try it still work\. To fetch it again: close CanUEven, delete the folder node_modules inside the bridge folder/);
  assert.doesNotMatch(h.stt.error + b.log, /npm install/);
});

test('built-in speech: the language heard is passed on, so Chinese is not read as English', async () => {
  for (const lang of ['zh', 'en']) {
    const b = await startBridge({ FAKE_ASR_LANG: lang });
    const r = await request(b.port, 'POST', k('ask-audio'), { body: tone });
    assert.deepEqual(r.json, { heard: 'hello', reply: 'Hi.' }, b.log);
    const calls = b.calls();
    assert.ok(calls.some((c) => c.call === 'model'), 'the model was asked which language it is');
    const heard = calls.filter((c) => c.call === 'asr').at(-1);
    assert.equal(heard.samples, 32000);
    assert.equal(heard.options.language, lang);
    assert.equal(heard.options.chunk_length_s, 30);
  }
});

test('built-in speech: with one language set, it is used without asking the model', async () => {
  const b = await startBridge({ STT_LANGUAGE: 'de', FAKE_ASR_LANG: 'zh' });
  const r = await request(b.port, 'POST', k('ask-audio'), { body: tone });
  assert.equal(r.json.heard, 'hello', b.log);
  const calls = b.calls();
  assert.equal(calls.filter((c) => c.call === 'model').length, 0);
  assert.equal(calls.filter((c) => c.call === 'asr').at(-1).options.language, 'de');
});
