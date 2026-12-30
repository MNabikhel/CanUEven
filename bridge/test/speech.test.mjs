// Whisper, the built-in speech-to-text most people use ("Hears better" is in
// hearing.test.mjs): starts the real bridge with a stand-in
// for the speech library (test/fixtures/fake-transformers.mjs) and checks what the bridge asks
// of it. The real library runs in one check only, about a full disk; real Whisper models are not exercised here.
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv as withoutShellSettings } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const hook = pathToFileURL(path.join(here, 'fixtures', 'fake-transformers-hook.mjs')).href;
const KEY = 'test-key-0123456789abcdefghijklmn';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-speech-test-'));
const cleanEnv = withoutShellSettings({
  STT_CHINESE: '', STT_LANGUAGE: '', STT_MODEL: '', PROVIDER: '',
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const k = (route) => `/k/${KEY}/${route}`;

function request(port, method, urlPath, { body, type, host = `192.168.1.20:${port}` } = {}) {
  return new Promise((resolve, reject) => {
    // a connection of its own each time: one that is kept is closed by the bridge after five quiet seconds, perhaps just as it is used again
    const r = http.request({ agent: false, host: '127.0.0.1', port, method, path: urlPath, headers: { Host: host, ...(type ? { 'Content-Type': type } : {}) } }, (res) => {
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
async function startBridge(env, load = hook) {
  await fakeReady;
  const port = await freePort();
  const callLog = path.join(tmp, `calls-${port}.jsonl`), dir = env.DATA_DIR ?? fs.mkdtempSync(path.join(tmp, 'own-'));   // a folder of its own: two that start in one take away what the other is just saving
  const out = { port, dir, log: '', calls: () => fs.readFileSync(callLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) };
  out.child = spawn(process.execPath, ['--import', load, serverFile], {
    env: { ...cleanEnv, PORT: String(port), LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, FAKE_ASR_LOG: callLog, SETTINGS_FILE: path.join(dir, 'settings.env'), DATA_DIR: dir, ...env },
  });
  out.child.stdout.on('data', (d) => { out.log += d; });
  out.child.stderr.on('data', (d) => { out.log += d; });
  started.push(out.child);
  // up to a minute: a busy computer takes its time. One that has ended will not come.
  for (const end = Date.now() + 60000; Date.now() < end && (out.child.exitCode ?? out.child.signalCode) === null;) {
    try { if ((await request(port, 'GET', k('health'))).status === 200) return out; } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('bridge did not start:\n' + out.log);
}
after(() => { for (const c of started) c.kill(); fake.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

// for the checks that need no setting of their own, and leave none behind; and for the two with English as the one language set
let plain = null, english = null;
const plainBridge = () => (plain ??= startBridge({}));
const englishBridge = () => (english ??= startBridge({ STT_LANGUAGE: 'en', FAKE_ASR_LANG: 'zh' }));   // the stand-in would hear Chinese, if it were asked

// two checks that ask the same bridge, and look at what came after, take turns
let turn = Promise.resolve();
const inTurn = (check) => () => (turn = turn.catch(() => {}).then(check));

// The others have a bridge of their own, so they run side by side.
describe('the built-in speech-to-text', { concurrency: 3 }, () => {
test('built-in speech: the model on disk is used without the internet, and the status says speech is ready', inTurn(async () => {
  const b = await plainBridge();
  const h = (await request(b.port, 'GET', k('health'))).json;
  assert.equal(h.stt.mode, 'built-in');
  assert.equal(h.stt.ok, true, h.stt.error);
  const loads = b.calls().filter((c) => c.call === 'pipeline');
  assert.equal(loads.length, 1);
  assert.equal(loads[0].allowRemoteModels, false, 'the first try never downloads');
  assert.equal(loads[0].name, 'Xenova/whisper-base');
  assert.equal(loads[0].cacheDir, path.join(b.dir, 'models'));
}));

async function until(what, ok, ms = 30000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) if (await ok()) return;
  throw new Error(`waited in vain for ${what}`);
}
const downloads = (b) => b.calls().filter((c) => c.call === 'pipeline' && c.allowRemoteModels);

test('built-in speech: while the speech model downloads, the status answers at once and the start window says so', async () => {
  const b = await startBridge({ FAKE_ASR_FAIL: 'offline', FAKE_ASR_DOWNLOAD_MS: '4000' });
  await until('the start summary', () => b.log.includes('Speech-to-text: built-in'));
  assert.match(b.log, /CanUEven is running/);
  assert.match(b.log, /Speech-to-text: built-in \(Xenova\/whisper-base\): being downloaded, this window says when it is ready\./);
  assert.match(b.log, /Downloading the speech model Xenova\/whisper-base from huggingface\.co \(one time, about 77 MB\)/);
  const t0 = Date.now();
  const h = (await request(b.port, 'GET', k('health'))).json;
  assert.ok(Date.now() - t0 < 2500, 'the status did not wait for the download');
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

test('built-in speech: a disk that is full, or that refuses the files, does not end CanUEven (the real speech library)', { skip: process.platform === 'darwin' && process.arch === 'x64' && 'the speech library does not load on a Mac with an Intel chip' }, async () => {
  // just enough of a model for the library to ask for its large files
  const small = { 'config.json': { model_type: 'whisper', architectures: ['WhisperForConditionalGeneration'] }, 'generation_config.json': {}, 'preprocessor_config.json': { feature_extractor_type: 'WhisperFeatureExtractor' }, 'tokenizer_config.json': { tokenizer_class: 'WhisperTokenizer' }, 'tokenizer.json': { model: { type: 'BPE', vocab: { a: 0 }, merges: [] }, added_tokens: [] } };
  const files = http.createServer((req, res) => {
    const name = Object.keys(small).find((n) => req.url.endsWith(`/${n}`));
    if (name) return res.end(JSON.stringify(small[name]));
    if (/\.onnx$/.test(req.url)) return res.end(Buffer.alloc(200000));
    res.writeHead(404); res.end();
  });
  await new Promise((r) => files.listen(0, '127.0.0.1', r));
  const from = pathToFileURL(path.join(here, 'fixtures', 'real-speech-hook.mjs')).href;
  try {
    await Promise.all([['full', /the disk is full\. Free some space on the disk, and CanUEven tries again/], ['refused', /this computer did not let CanUEven save it in its folder\. Move the CanUEven folder/]].map(async ([DISK, says]) => {
      const b = await startBridge({ DATA_DIR: fs.mkdtempSync(path.join(tmp, 'disk-')), DISK, SPEECH_FROM: `http://127.0.0.1:${files.address().port}` }, from);
      await until('the failed download', () => b.log.includes('Speech-to-text: NOT READY') || b.child.exitCode !== null, 30000);
      const stt = await sttOf(b).catch((e) => ({ error: `it has ended (${e.message}):\n${b.log}` }));
      assert.match(stt.error, says); assert.match(stt.error, /Typed questions on Try it still work\.$/); noPlace(b.log);
    }));
  } finally { files.closeAllConnections(); files.close(); }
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

// ---- a model that is damaged --------------------------------------------------------------------
const BYTES = { 'onnx/encoder_model_quantized.onnx': 23200850, 'onnx/decoder_model_merged_quantized.onnx': 53707539 };
/** A data folder of its own with a speech model in it. change: { file: size, or the text it holds, or null for a file that is not there }. */
function withModel(change = {}, name = 'Xenova/whisper-base') {
  const dir = fs.mkdtempSync(path.join(tmp, 'model-')), folder = path.join(dir, 'models', ...name.split('/'));
  const files = { ...BYTES, ...Object.fromEntries(['config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json'].map((n) => [n, '{ "ours": 1 }'])), ...change };
  for (const [file, what] of Object.entries(files)) {
    if (what === null) continue;
    fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
    fs.writeFileSync(path.join(folder, file), typeof what === 'string' ? what : '');
    if (typeof what === 'number') fs.truncateSync(path.join(folder, file), what);
  }
  return { dir, sizeOf: (file) => { try { return fs.statSync(path.join(folder, file)).size; } catch { return -1; } }, read: (file) => fs.readFileSync(path.join(folder, file), 'utf8') };
}
const sttOf = async (b) => (await request(b.port, 'GET', k('health'))).json.stt;
const DECODER = 'onnx/decoder_model_merged_quantized.onnx';
const noPlace = (text) => assert.doesNotMatch(text, /models[\\/]|g2-speech-test/, 'no message names a folder of this computer');

test('a speech model that is damaged is fetched again by itself, once', async () => {
  for (const change of [{ [DECODER]: 9000000 }, { 'tokenizer.json': '{ "cut sho' }]) {
    const m = withModel({ ...change, [`${DECODER}.tmp.77.abc`]: 'half' });
    const b = await startBridge({ DATA_DIR: m.dir, FAKE_ASR_FAIL: 'files' });
    await until('the repair', () => b.log.includes('Speech-to-text: ready.'));
    assert.match(b.log, /The speech model on this computer is damaged\. Fetching it again\.\.\.\nDownloading the speech model/);
    assert.equal((await sttOf(b)).ok, true);
    assert.equal(downloads(b).length, 1);
    assert.equal(m.sizeOf(DECODER), BYTES[DECODER]);
    assert.equal(m.read('tokenizer.json'), change['tokenizer.json'] ? '{}' : '{ "ours": 1 }', 'a new file only where one was damaged');
    assert.equal(m.read('config.json'), '{ "ours": 1 }', 'what was good stays');
    noPlace(b.log);
  }
});

test('a damaged speech model with no internet: one try, and the usual words for no internet', async () => {
  const m = withModel({ [DECODER]: 9000000 });
  const b = await startBridge({ DATA_DIR: m.dir, FAKE_ASR_FAIL: 'no-internet' });
  await until('the failed download', () => b.log.includes('Speech-to-text: NOT READY'));
  assert.match((await sttOf(b)).error, /huggingface\.co could not be reached/);
  assert.match((await sttOf(b)).error, /huggingface\.co could not be reached/);
  assert.equal(b.log.match(/is damaged/g).length, 1); assert.equal(downloads(b).length, 1);
});

test('a speech model whose files are right but that does not open: nothing is deleted or downloaded, and it says what to do', async () => {
  const m = withModel(), b = await startBridge({ DATA_DIR: m.dir, FAKE_ASR_FAIL: 'memory' });
  for (let i = 0; i < 3; i++) assert.equal((await sttOf(b)).error, 'The speech model could not be opened on this computer. Close CanUEven and start it again; if that does not help, restart the computer.');
  assert.equal(downloads(b).length, 0);
  assert.equal(b.calls().filter((c) => c.call === 'pipeline').length, 1, 'and it is not read again at every status check');
  assert.equal(m.read('config.json'), '{ "ours": 1 }'); assert.equal(m.sizeOf(DECODER), BYTES[DECODER]);
  noPlace(b.log);
});

test('a download of the speech model that was cut off goes on: what is here stays, half a file goes', async () => {
  const m = withModel({ [DECODER]: null, [`${DECODER}.tmp.77.abc`]: 'half' }), b = await startBridge({ DATA_DIR: m.dir, FAKE_ASR_FAIL: 'files' });
  await until('the download', () => b.log.includes('Speech-to-text: ready.'));
  assert.doesNotMatch(b.log, /damaged/);
  assert.equal(m.read('config.json'), '{ "ours": 1 }'); assert.equal(m.sizeOf(`${DECODER}.tmp.77.abc`), -1);
});

test('a speech model without a file the library goes on without is not ready, and only that file is fetched', async () => {
  // as it is left after huggingface.co refused this one file: speech said it was ready, and wrote wrong words
  const m = withModel({ 'generation_config.json': null }), b = await startBridge({ DATA_DIR: m.dir, FAKE_ASR_FAIL: 'files' });
  await until('the repair', () => b.log.includes('Speech-to-text: ready.'));
  assert.match(b.log, /A part of the speech model is not on this computer\. Fetching what is missing\.\.\.\nDownloading the speech model/);
  assert.equal((await sttOf(b)).ok, true);
  assert.equal(m.read('generation_config.json'), '{}');
  assert.equal(m.read('config.json'), '{ "ours": 1 }', 'what was good stays'); assert.equal(m.sizeOf(DECODER), BYTES[DECODER]);
});

test('a file that the download does not bring: speech is not said to be ready, and it is fetched again', async () => {
  const m = withModel({ 'generation_config.json': null });
  const b = await startBridge({ DATA_DIR: m.dir, FAKE_ASR_FAIL: 'files', FAKE_ASR_REFUSE: 'generation_config.json' });
  await until('the failed download', () => b.log.includes('Speech-to-text: NOT READY'));
  assert.doesNotMatch(b.log, /Speech-to-text: ready\./);
  const { ZH } = await import('../panel/settings-words.js');              // the computer's screens say it in Chinese too
  assert.ok(ZH['a part of it did not arrive']);
  for (let i = 0; i < 2; i++) assert.match((await sttOf(b)).error, /^The speech model \(about 77 MB\).*that did not work: a part of it did not arrive\. CanUEven tries again/);
  assert.equal(downloads(b).length, 1, 'not at every status check');
  await request(b.port, 'POST', k('ask-audio'), { body: tone });          // a spoken question tries at once
  assert.equal(downloads(b).length, 2);
  noPlace(b.log);
});

test('a damaged small file with no internet: only that file is taken away', async () => {
  const m = withModel({ 'generation_config.json': '{ "cut sho' });
  const b = await startBridge({ DATA_DIR: m.dir, FAKE_ASR_FAIL: 'no-internet' });
  await until('the failed download', () => b.log.includes('Speech-to-text: NOT READY'));
  assert.match((await sttOf(b)).error, /huggingface\.co could not be reached/);
  assert.equal(m.sizeOf('generation_config.json'), -1);
  assert.equal(m.read('config.json'), '{ "ours": 1 }'); assert.equal(m.sizeOf(DECODER), BYTES[DECODER]);
});

test('a model named in STT_MODEL without generation_config.json asks for it, and is used also when it does not come', async () => {
  const name = 'Xenova/whisper-small';
  for (const refuse of ['', 'generation_config.json']) {
    const m = withModel({ 'generation_config.json': null }, name);
    const b = await startBridge({ DATA_DIR: m.dir, STT_MODEL: name, FAKE_ASR_FAIL: 'files', FAKE_ASR_REFUSE: refuse });
    await until('the start summary', () => b.log.includes('Speech-to-text: built-in'));
    assert.equal((await sttOf(b)).ok, true);
    assert.equal(m.sizeOf('generation_config.json'), refuse ? -1 : 2);
    assert.equal(/has no file generation_config\.json on this computer/.test(b.log), Boolean(refuse));
    assert.equal(m.read('config.json'), '{ "ours": 1 }');
  }
});

test('a model named in STT_MODEL is not held back by a download that never answers', async () => {
  const name = 'Xenova/whisper-small', m = withModel({ 'generation_config.json': null }, name), from = Date.now();
  // the ten seconds it waits for the missing file are one second here
  const sooner = 'const wait = setTimeout; globalThis.setTimeout = (f, ms, ...more) => wait(f, ms === 10000 ? 1000 : ms, ...more);';
  const b = await startBridge({ DATA_DIR: m.dir, STT_MODEL: name, FAKE_ASR_FAIL: 'files', FAKE_ASR_DOWNLOAD_MS: '60000', NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(sooner)}` });
  assert.equal((await sttOf(b)).ok, true);
  assert.ok(Date.now() - from < 30000, 'speech is used without waiting for the download');
  await until('the start summary', () => b.log.includes('Speech-to-text: built-in'));
  assert.match(b.log, /has no file generation_config\.json on this computer/);
});

test('a speech model named in STT_MODEL is never deleted, and no message names its folder', async () => {
  for (const name of ['Xenova/whisper-small', 'Xenova/whisper-base']) {
    const m = withModel({ [DECODER]: 9000000 }, name), b = await startBridge({ DATA_DIR: m.dir, STT_MODEL: name, FAKE_ASR_FAIL: 'files' });
    await until('the failed try', () => b.log.includes('Speech-to-text: NOT READY'));
    assert.equal(m.sizeOf(DECODER), 9000000); assert.equal(m.read('config.json'), '{ "ours": 1 }');
    const { error } = await sttOf(b);
    assert.match(error, /that did not work: the speech model could not be opened\./);
    noPlace(error + b.log);
  }
});

test('built-in speech: the language heard is passed on, so Chinese is not read as English', inTurn(async () => {
  for (const lang of ['zh', 'en']) {
    const b = await (lang === 'en' ? plainBridge() : startBridge({ FAKE_ASR_LANG: lang })), before = b.calls().length;
    const r = await request(b.port, 'POST', k('ask-audio'), { body: tone });
    assert.deepEqual(r.json, { heard: 'hello', reply: 'Hi.' }, b.log);
    const calls = b.calls().slice(before);
    assert.ok(calls.some((c) => c.call === 'model'), 'the model was asked which language it is');
    const heard = calls.filter((c) => c.call === 'asr').at(-1);
    assert.equal(heard.samples, 32000);
    assert.equal(heard.options.language, lang);
  }
}));

/** What a bridge asked the speech library after it got ready (at the start it hears a second of silence). */
const asked = (b) => b.calls().filter((c) => c.call !== 'pipeline').slice(1);

test('built-in speech: Whisper reads each question once, for the language and the words, also with My words', async () => {
  const b = await startBridge({ DATA_DIR: fs.mkdtempSync(path.join(tmp, 'words-')) });
  const ask = async () => {
    const before = asked(b).length;
    const r = await request(b.port, 'POST', k('ask-audio'), { body: tone });
    return { heard: r.json.heard, calls: asked(b).slice(before) };
  };
  const two = await ask();                                                // any language: the model is asked which it is
  assert.equal(two.heard, 'hello', b.log);
  assert.deepEqual(two.calls.map((c) => c.call), ['read', 'model', 'asr']);
  assert.equal(two.calls[0].samples, 32000);
  const added = await request(b.port, 'POST', k('pc/words'), { body: JSON.stringify({ add: 'Priya' }), type: 'application/json', host: `localhost:${b.port}` });
  assert.equal(added.status, 200, added.text);                            // My words are changed on the computer only
  const words = await ask();
  assert.equal(words.heard, 'hello Priya', b.log);
  assert.deepEqual(words.calls.map((c) => c.call), ['read', 'model', 'generate']);
});

test('built-in speech: the standard model does no work twice; a model of the person\'s own is opened as it always was', async () => {
  let all = 0; const quick = { extra: { session: { disable_quant_qdq: '1' } } };
  for (const [env, options, outputs] of [[{}, quick, ['last_hidden_state']], [{ STT_MODEL: 'someone/whisper-of-their-own' }, undefined, undefined]]) {
    const b = await startBridge(env);
    await request(b.port, 'POST', k('ask-audio'), { body: tone });
    assert.deepEqual(b.calls().find((c) => c.call === 'pipeline').opts.session_options, options, 'its table of words is unpacked once, not for every piece of a word');
    const read = asked(b).find((c) => c.call === 'read');
    if (outputs) assert.deepEqual(read.outputs, outputs, 'and only what is used is handed out');
    else all = read.outputs.length;
  }
  assert.equal(all, 3, 'all the stand-in has');
});

test('built-in speech: with one language set, the question is read once too', inTurn(async () => {
  const b = await englishBridge(), before = asked(b).length;
  await request(b.port, 'POST', k('ask-audio'), { body: tone });
  assert.deepEqual(asked(b).slice(before).map((c) => c.call), ['read', 'asr'], b.log);
}));

test('built-in speech: more sound than Whisper takes at once, and a model that is not Whisper, go the library\'s own way', inTurn(async () => {
  const long = Buffer.alloc(32000 * 30.5);
  tone.copy(long);
  const cases = [[{}, long, ['read', 'model', 'asr']], [{ STT_MODEL: 'someone/other-speech' }, tone, ['read', 'model', 'asr']]];
  for (const [env, body, calls] of cases) {
    const b = await (env.STT_MODEL ? startBridge(env) : plainBridge()), before = asked(b).length;
    const r = await request(b.port, 'POST', k('ask-audio'), { body });
    assert.equal(r.json.heard, 'hello', b.log);
    const made = asked(b).slice(before);
    assert.deepEqual(made.map((c) => c.call), calls);
    assert.equal(made.at(-1).samples, body.length / 2);
    assert.deepEqual(made.at(-1).options, { chunk_length_s: 30, language: 'en' });
  }
}));

test('built-in speech: with one language set, it is used without asking the model', inTurn(async () => {
  const b = await englishBridge();
  const r = await request(b.port, 'POST', k('ask-audio'), { body: tone });
  assert.equal(r.json.heard, 'hello', b.log);
  const calls = b.calls();                                                 // all since the start: the model was never asked
  assert.equal(calls.filter((c) => c.call === 'model').length, 0);
  assert.equal(calls.filter((c) => c.call === 'asr').at(-1).options.language, 'en');
}));
});
