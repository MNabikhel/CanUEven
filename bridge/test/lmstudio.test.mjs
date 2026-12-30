// What CanUEven looks after in LM Studio, so that the owner has nothing to set up there:
// no API token unless LM Studio asks for one, a first chat model at the press of a button,
// the model loaded with room for a long request, and answers without the model's thinking
// unless that is wanted. Starts the real bridge against a stand-in for LM Studio that
// answers the way the real one (0.4) was seen to.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv } from './helpers.mjs';
import { SUGGESTIONS, suggestModel, smallerModel, freeSpace, tooFull, lmStudioHere, lmStudioState, lmStudioFor, isTranslated, NOT_OPENED, wantedContext, CONTEXT } from '../lmstudio.mjs';
import { fitsMemory, modelFacts, contextsToTry, pickModel } from '../lib.mjs';
import { NOTE_NAME, rememberNoWindow, programOnDisk, windowNodeProblem } from '../app/window.mjs';
import { readSettings } from '../settings.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const KEY = 'test-key-0123456789abcdefghijklmn';
const GB = 2 ** 30;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// the person running the checks has LM Studio where every user of this computer finds it: no made-up home folder hides that
const realLmStudio = lmStudioHere({ home: path.join(os.tmpdir(), 'no-such-home'), system: { LOCALAPPDATA: process.env.LOCALAPPDATA, ProgramFiles: process.env.ProgramFiles } });

// ---- the parts that need no bridge ---------------------------------------------------------
test('the model offered when LM Studio has none follows the computer\'s memory', () => {
  assert.equal(suggestModel(8 * GB).id, 'google/gemma-4-e2b');
  assert.equal(suggestModel(11.7 * GB).id, 'google/gemma-4-e4b', 'a "12 GB" computer reports a little less');
  assert.equal(suggestModel(15.4 * GB).id, 'google/gemma-4-e4b');
  assert.equal(suggestModel(31 * GB).id, 'google/gemma-4-12b');
  assert.equal(suggestModel(2 * GB).id, 'google/gemma-4-e2b', 'never nothing (whether it is offered is the bridge\'s to say)');
  assert.deepEqual(Object.keys(suggestModel(16 * GB)), ['id', 'name', 'gb']);
  for (const s of SUGGESTIONS) {
    assert.match(s.id, /^[a-z0-9-]+\/[a-z0-9.-]+$/, 'a name from LM Studio\'s catalogue, not an address');
    assert.ok(s.gb * 1e9 < s.fromGb * GB || s.fromGb === 0, `${s.id} is smaller than the memory it is offered for`);
  }
});

test('the smaller model beside it, and whether the disk has room for a download', () => {
  assert.equal(smallerModel(8 * GB), null, 'nothing smaller than the smallest');
  assert.equal(smallerModel(16 * GB).name, 'Gemma 4 E2B'); assert.equal(smallerModel(32 * GB).name, 'Gemma 4 E4B');
  assert.equal(freeSpace({ home: '/x', ask: (dir) => { assert.equal(dir, '/x'); return { bavail: 1000, bsize: 4096, blocks: 9000 }; } }), 4096000);
  assert.equal(freeSpace({ ask: () => { throw new Error('ENOSYS'); } }), null); assert.equal(freeSpace({ ask: () => ({ bavail: 0, bsize: 4096, blocks: 0 }) }), null, 'a disk that does not say its size');
  assert.equal(freeSpace({ ask: () => ({ bavail: 0, bsize: 4096, blocks: 5 }) }), 0, 'a full one');
  const real = freeSpace({ home: os.tmpdir() }); assert.ok(real === null || real >= 0, String(real));
  assert.equal(tooFull(9.2e9, 6.3), true); assert.equal(tooFull(9.4e9, 6.3), false); assert.equal(tooFull(0, 4.4), true); assert.equal(tooFull(null, 6.3), false, 'not known: nothing is said');
});

test('is LM Studio here, was it ever opened: only files are looked for, on Windows, a Mac and Linux', () => {
  const at = (platform, ...found) => { const win = platform === 'win32'; return lmStudioState({ platform, home: win ? 'C:\\Users\\a' : '/home/a', system: win ? { Path: 'C:\\bin;D:\\tools', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' } : { PATH: '/bin:/opt/tools' }, there: (p) => found.includes(p) }); };
  for (const p of ['linux', 'darwin', 'win32']) assert.equal(at(p), 'none', p);
  assert.equal(at('win32', 'C:\\Users\\a\\AppData\\Local\\Programs\\LM Studio'), 'unopened'); assert.equal(at('darwin', '/Applications/LM Studio.app'), 'unopened'); assert.equal(at('linux', '/home/a/.lmstudio'), 'unopened');
  for (const lms of ['C:\\Users\\a\\.lmstudio\\bin\\lms.exe', 'C:\\Users\\a\\.cache\\lm-studio\\bin\\lms.exe', 'D:\\tools\\lms.exe']) assert.equal(at('win32', lms), 'ready', lms);
  for (const p of ['linux', 'darwin']) for (const lms of ['/home/a/.lmstudio/bin/lms', '/home/a/.cache/lm-studio/bin/lms', '/opt/tools/lms']) assert.equal(at(p, '/home/a/.lmstudio', lms), 'ready', `${p} ${lms}`);
});

test('the LM Studio for this computer, and an honest word where it does not run', async () => {
  const get = (platform, arch, release, translated) => lmStudioFor({ platform, arch, release, translated }), at = 'https://lmstudio.ai/download/latest/';
  assert.deepEqual(get('win32', 'x64', '10.0.26100'), { can: true, url: `${at}win32/x64` }); assert.deepEqual(get('win32', 'arm64', '10.0.26100'), { can: true, url: `${at}win32/arm64` });
  assert.deepEqual(get('darwin', 'arm64', '23.0.0'), { can: true, url: `${at}darwin/arm64` }); assert.deepEqual(get('darwin', 'arm64', '25.1.0'), { can: true, url: `${at}darwin/arm64` });
  assert.deepEqual(get('darwin', 'x64', '24.0.0', false), { can: false, why: 'intel' }); assert.deepEqual(get('darwin', 'arm64', '22.6.0'), { can: false, why: 'macos' });
  assert.deepEqual(get('darwin', 'x64', '24.0.0', true), { can: true, url: `${at}darwin/arm64` }, 'a Node.js for Intel chips on a newer Mac'); assert.deepEqual(get('darwin', 'x64', '22.0.0', true), { can: false, why: 'macos' });
  for (const [p, a] of [['linux', 'x64'], ['linux', 'arm64'], ['win32', 'ia32']]) assert.deepEqual(get(p, a, '6.1.0'), { can: true, url: '' }, `${p} ${a}: LM Studio's own page says how`);
  let asked = 0; const ask = (answer) => async () => { asked++; if (answer instanceof Error) throw answer; return answer; };
  assert.equal(await isTranslated({ platform: 'darwin', arch: 'arm64', ask: ask({ ok: true, out: '1' }) }), false); assert.equal(await isTranslated({ platform: 'win32', arch: 'x64', ask: ask({ ok: true, out: '1' }) }), false); assert.equal(asked, 0, 'asked only on a Mac with a Node.js for Intel chips');
  const mac = (answer) => isTranslated({ platform: 'darwin', arch: 'x64', ask: ask(answer) });
  assert.equal(await mac({ ok: true, out: '1\n' }), true); for (const no of [{ ok: true, out: '0\n' }, { ok: true, out: '' }, { ok: false, out: 'unknown oid' }, { missing: true, out: '' }, new Error('x')]) assert.equal(await mac(no), false);
});

test('the room a model is loaded with: 16,384 tokens unless the settings file says otherwise', () => {
  assert.equal(CONTEXT, 16384);
  assert.equal(wantedContext({}), 16384);
  assert.equal(wantedContext({ LLM_CONTEXT: '32768' }), 32768);
  assert.equal(wantedContext({ LLM_CONTEXT: '0' }), 0, "0 leaves it to LM Studio's own setting");
  for (const odd of ['', 'lots', '-5', '8192.5']) assert.equal(wantedContext({ LLM_CONTEXT: odd }), 16384, odd);
  assert.deepEqual(contextsToTry(131072, 16384), [16384, 8192, 0]);
  assert.deepEqual(contextsToTry(8192, 16384), [8192, 0]);
  assert.deepEqual(contextsToTry(4096, 16384), [4096, 0]);
  assert.deepEqual(contextsToTry(0, 16384), [16384, 8192, 0], 'the model does not say how much it allows');
  assert.deepEqual(contextsToTry(131072, 0), [0]);
});

test('what LM Studio\'s list says about a model, and whether it fits this computer', () => {
  const native = { models: [
    { type: 'embedding', key: 'nomic-embed', loaded_instances: [] },
    { type: 'llm', key: 'google/gemma-4-e4b', display_name: 'Gemma 4 E4B', size_bytes: 6.33e9, max_context_length: 131072,
      capabilities: { vision: true, trained_for_tool_use: true, reasoning: { allowed_options: ['off', 'on'], default: 'on' } },
      loaded_instances: [{ id: 'google/gemma-4-e4b', config: { context_length: 8192 } }] },
    { type: 'llm', key: 'google/gemma-3-1b', size_bytes: 7.2e8, max_context_length: 32768, capabilities: { vision: false }, loaded_instances: [] },
  ] };
  assert.deepEqual(modelFacts(native, 'google/gemma-4-e4b'), { key: 'google/gemma-4-e4b', name: 'Gemma 4 E4B', sizeBytes: 6.33e9, instance: 'google/gemma-4-e4b', context: 8192, maxContext: 131072, canThink: true, quickEffort: 'none' });
  assert.deepEqual(modelFacts(native, 'google/gemma-3-1b'), { key: 'google/gemma-3-1b', name: 'google/gemma-3-1b', sizeBytes: 7.2e8, instance: '', context: 0, maxContext: 32768, canThink: false, quickEffort: '' });
  assert.equal(modelFacts(native, 'nomic-embed'), null, 'not a chat model');
  assert.equal(modelFacts(null, 'x'), null);
  // How a model is asked to think least depends on what LM Studio says it takes.
  const effort = (reasoning) => modelFacts({ models: [{ type: 'llm', key: 'm', capabilities: { reasoning } }] }, 'm').quickEffort;
  assert.equal(effort({ allowed_options: ['off', 'on'], default: 'on' }), 'none', 'thinking can be switched off');
  assert.equal(effort({ allowed_options: ['on'], default: 'on' }), '', 'it always thinks: nothing to ask for');
  assert.equal(effort({ allowed_options: ['low', 'medium', 'high'], default: 'medium' }), 'low', 'it can only think less');
  assert.equal(effort(true), 'none', 'an LM Studio that does not list the options: asked as before');
  assert.equal(effort(undefined), '', 'a model that does not think');
  assert.equal(fitsMemory(6 * GB, 16 * GB), true);
  assert.equal(fitsMemory(14 * GB, 16 * GB), false);
  assert.equal(fitsMemory(0, 16 * GB), true, 'unknown size');
  assert.equal(fitsMemory(14 * GB, 0), true, 'unknown memory');
  const two = { models: [{ type: 'llm', key: 'huge', size_bytes: 40 * GB, loaded_instances: [] }, { type: 'llm', key: 'also-huge', size_bytes: 30 * GB, loaded_instances: [] }] };
  assert.equal(pickModel({ native: two, memory: 16 * GB }).id, 'also-huge', 'when none fits, the smallest');
  assert.throws(() => pickModel({ native: { models: [] } }), (e) => e.code === 'no model');
});

// ---- stand-in for LM Studio ------------------------------------------------------------------
const THINKS = { reasoning: { allowed_options: ['off', 'on'], default: 'on' } };
const PAGE = '<!doctype html><html><head><meta charset="utf-8"><title>Counter</title></head><body><button id="b">0</button><script>let n = 0; document.getElementById("b").onclick = (e) => { e.target.textContent = ++n; };</script></body></html>';
const chat = (key, more = {}) => ({ type: 'llm', key, display_name: key.split('/').pop(), size_bytes: 2 * GB, max_context_length: 131072, loaded_instances: [], capabilities: {}, ...more });
const lm = { models: [{ type: 'embedding', key: 'nomic-embed', loaded_instances: [] }], seen: [], token: '', job: null, statusFails: false, own: 4096, noRoom: false };
const find = (id) => lm.models.find((m) => m.type === 'llm' && (m.key === id || m.loaded_instances.some((i) => i.id === id)));
const loadNow = (m, room) => { m.loaded_instances = [{ id: m.key, config: { context_length: room } }]; };
const room = (key) => find(key)?.loaded_instances[0]?.config.context_length ?? 0;
const fakeLm = http.createServer((req, res) => {
  let text = '';
  req.on('data', (c) => { text += c; });
  req.on('end', () => {
    const out = (o, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const asked = text ? JSON.parse(text) : {};
    if (req.url !== '/api/v1/models' && !req.url.includes('/status/')) lm.seen.push({ url: req.url, asked });
    if (lm.token && req.headers.authorization !== `Bearer ${lm.token}`) return out({ error: { message: 'An LM Studio API token is required', type: 'unauthorized' } }, 401);
    if (req.url === '/api/v1/models') return out({ models: lm.models });
    if (req.url === '/api/v1/models/unload') { const m = find(asked.instance_id); if (!m) return out({ error: { type: 'model_not_found' } }, 404); m.loaded_instances = []; return out({ instance_id: asked.instance_id }); }
    if (req.url === '/api/v1/models/download') {
      if (find(asked.model)) return out({ status: 'already_downloaded' });
      lm.job = { job_id: 'job_7', status: 'downloading', total_size_bytes: 64457, model: asked.model };
      return out({ job_id: 'job_7', status: 'downloading', total_size_bytes: 64457 });
    }
    if (req.url === '/api/v1/models/download/status/job_7' && lm.statusFails) return out({ error: { message: 'busy' } }, 500);
    if (req.url === '/api/v1/models/download/status/job_7' && lm.job) { const { model, ...status } = lm.job; return out(status); }
    if (req.url === '/api/v1/chat') {
      const m = find(asked.model);
      if (!m) return out({ error: { type: 'model_not_found', message: 'not found in downloaded models' } }, 404);
      if (!m.loaded_instances.length && lm.noRoom) return out({ error: { type: 'model_load_failed', message: 'Failed to load model: insufficient memory' } }, 500);
      if (!m.loaded_instances.length) loadNow(m, asked.context_length ?? lm.own);
      return out({ model_instance_id: m.key, output: [], stats: {} });
    }
    if (req.url === '/v1/chat/completions') {
      const m = find(asked.model);
      if (m && !m.loaded_instances.length) loadNow(m, lm.own);
      if (asked.stream) {                                                 // an app being built: a small page, streamed
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        return res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: PAGE } }] })}\n\ndata: [DONE]\n\n`);
      }
      return out({ choices: [{ message: { role: 'assistant', content: 'Paris.' } }] });
    }
    out({ error: 'not found' }, 404);
  });
});
const lmPort = await new Promise((r) => fakeLm.listen(0, '127.0.0.1', () => r(fakeLm.address().port)));

// ---- the bridge, with a folder of its own for what it saves ----------------------------------
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-lmstudio-'));
const port = await freePort();
let log = '';
const bridge = spawn(process.execPath, [serverFile], {
  env: cleanEnv({
    SETTINGS_FILE: '', DATA_DIR: data, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LM_FETCH_EVERY_MS: '60',
    PROVIDER: '', LLM_MODEL: '', LLM_API_KEY: undefined, LLM_CONTEXT: '', OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '', SHOW_THINKING: undefined, THINK: undefined,
    OWN_WINDOW: undefined, APP_WINDOW: undefined, WORK_IQ: '', REMOTE_URL: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '', LOG_TEXT: '', MAX_TOKENS: '', SYSTEM: '',
    LLM_URL: `http://127.0.0.1:${lmPort}/v1`, STT_URL: '', STT_CMD: 'x',
  }),
});
bridge.stdout.on('data', (d) => { log += d; });
bridge.stderr.on('data', (d) => { log += d; });
after(() => { bridge.kill(); fakeLm.close(); fs.rmSync(data, { recursive: true, force: true }); });

function request(method, route, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: `localhost:${port}`, ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        const said = Buffer.concat(parts).toString();
        let json = null; try { json = JSON.parse(said); } catch { /* not JSON */ }
        resolve({ status: res.statusCode, text: said, json });
      });
    });
    r.on('error', reject);
    r.end(body);
  });
}
const json = { 'Content-Type': 'application/json' };
const asPhone = { Host: `192.168.1.20:${port}` };
const view = async () => (await request('GET', 'lmstudio')).json;
const health = async (headers) => (await request('GET', 'health', { headers })).json;
const save = (changes) => request('POST', 'settings', { headers: json, body: JSON.stringify(changes) });
const ask = (text) => request('POST', 'ask-text', { headers: json, body: JSON.stringify({ text }) });
const until = async (what, check, ms = 8000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(40)) { const got = await check(); if (got) return got; }
  assert.fail(`${what} did not happen.\n${log}`);
};
await until('the bridge starting', async () => { try { return (await request('GET', 'health')).status === 200; } catch { return false; } }, 15000);

test('LM Studio has no chat model: the screens say so and name one that suits this computer', async () => {
  const h = await health();
  assert.equal(h.llm.ok, false);
  assert.equal(h.llm.code, 'no model');
  assert.match(h.llm.error, /LM Studio has no chat model yet\. Home offers to download one/);
  const v = await view();
  assert.equal(v.inUse, true);
  assert.equal(v.server, true);
  assert.equal(v.token, 'none', 'LM Studio asks for no API token, so the owner is asked for none');
  assert.equal(v.models, 0);
  assert.deepEqual(v.suggestion, suggestModel(), 'the one for this computer\'s memory');
  assert.equal(v.memoryGb, Math.round(os.totalmem() / GB));
  assert.equal(v.wantedContext, 16384);
  assert.equal(v.download, null);
});

test('LM Studio\'s state and the download are for this computer\'s own screen only', async () => {
  assert.equal((await request('GET', 'lmstudio', { headers: asPhone })).status, 404);
  for (const route of ['lmstudio/download', 'lmstudio/reload']) {
    assert.equal((await request('POST', route, { headers: asPhone })).status, 404, `${route} from another device`);
    const other = await request('POST', route, { headers: { Origin: 'https://example.com' } });
    assert.equal(other.status, 403, `${route} from another web page on this computer`);
  }
  assert.equal(lm.seen.filter((s) => s.url === '/api/v1/models/download').length, 0, 'nothing was downloaded');
});

test('a download that fails, or loses LM Studio, says so plainly, and the button can start it again', async () => {
  const downloads = () => lm.seen.filter((s) => s.url === '/api/v1/models/download').length;
  try {
    assert.equal((await request('POST', 'lmstudio/download', { headers: json })).status, 200);
    Object.assign(lm.job, { status: 'failed' });                          // LM Studio gave up on it
    const failed = await until('the download showing as failed', async () => { const v = await view(); return v.download?.state === 'failed' && v; });
    assert.match(failed.download.error, /could not finish the download\. Check the internet connection and the free disk space/);

    const again = await request('POST', 'lmstudio/download', { headers: json });   // pressed again: a new try
    assert.equal(again.status, 200);
    assert.equal(downloads(), 2, 'LM Studio was asked a second time');
    assert.equal(again.json.download.state, 'downloading');

    lm.statusFails = true;                                                // LM Studio stops answering about it
    const lost = await until('the download showing as failed after LM Studio stopped answering', async () => { const v = await view(); return v.download?.state === 'failed' && v; });
    assert.match(lost.download.error, /answered 500/);
  } finally {
    // The next check starts with no download behind it, so it can count its own.
    lm.statusFails = false;
    lm.job = null;
    lm.seen = lm.seen.filter((s) => s.url !== '/api/v1/models/download');
  }
});

test('one press has LM Studio download that model, shows how far it is, and loads it when it is here', async () => {
  const pick = suggestModel();
  const begun = await request('POST', 'lmstudio/download', { headers: json, body: JSON.stringify({ model: 'someone/elses-choice' }) });
  assert.equal(begun.status, 200);
  assert.deepEqual(lm.seen.filter((s) => s.url === '/api/v1/models/download').map((s) => s.asked), [{ model: pick.id }], 'the model is the one fixed in the code: nothing the page sends chooses it');
  assert.deepEqual(begun.json.download, { name: pick.name, gb: pick.gb, state: 'downloading', got: 0, total: 0, perSecond: 0, error: '' });

  Object.assign(lm.job, { downloaded_bytes: 2.1e9, total_size_bytes: 6.33e9, bytes_per_second: 5e7 });
  const going = await until('the progress showing', async () => { const v = await view(); return v.download.got ? v : null; });
  assert.deepEqual(going.download, { name: pick.name, gb: pick.gb, state: 'downloading', got: 2.1e9, total: 6.33e9, perSecond: 5e7, error: '' });
  await request('POST', 'lmstudio/download', { headers: json });              // pressed again while it is going
  assert.equal(lm.seen.filter((s) => s.url === '/api/v1/models/download').length, 1, 'still one download');

  lm.models.push(chat(pick.id, { display_name: pick.name, capabilities: THINKS }));  // LM Studio has it now
  Object.assign(lm.job, { status: 'completed', downloaded_bytes: 6.33e9 });
  await until('the model being loaded by itself', async () => (await health()).llm.loaded === true);
  assert.equal(room(pick.id), 16384, 'with room for a long request');
  const v = await view();
  assert.equal(v.download.state, 'completed');
  assert.equal(v.suggestion, null);
  assert.deepEqual(v.model, { id: pick.id, loaded: true, name: pick.name, context: 16384, maxContext: 131072, sizeBytes: 2 * GB, canThink: true });
  await until('the line about the download', () => log.includes(`LM Studio was asked to download ${pick.id}`));

  const again = await request('POST', 'lmstudio/download', { headers: json });
  assert.equal(again.status, 409, 'with a chat model there, nothing more is downloaded');
  assert.match(again.json.error, /has a chat model already/);
});

test('a model the owner loaded with little room is left alone, and given the room when asked', async () => {
  const id = suggestModel().id;
  loadNow(find(id), 4096);                                               // as if loaded by hand in LM Studio
  assert.equal((await view()).model.context, 4096);
  await ask('Capital of France?');
  assert.equal(room(id), 4096, 'asking a question does not reload it');
  const r = await request('POST', 'lmstudio/reload', { headers: json });
  assert.equal(r.status, 200);
  assert.equal(r.json.model.context, 16384);
  assert.equal(room(id), 16384);
});

test('building an app gives the model the room by itself, once', async () => {
  const id = suggestModel().id, apps = async () => (await request('GET', 'apps')).json.apps;
  const build = async (what) => {
    const r = await request('POST', 'apps', { headers: json, body: JSON.stringify({ request: what }) });
    assert.equal(r.status, 200, r.text);
    return until(`"${what}" being built`, async () => { const a = (await apps()).find((x) => x.id === r.json.id); assert.notEqual(a?.state, 'failed', a?.error); return a?.state === 'ready' && a; });
  };
  find(id).loaded_instances = []; loadNow(find(id), 4096);               // in memory with LM Studio's own, small room
  lm.seen.length = 0;
  assert.equal((await build('a counter')).name, 'Counter');
  assert.deepEqual(lm.seen.map((s) => s.url), ['/api/v1/models/unload', '/api/v1/chat', '/v1/chat/completions'], 'loaded again first, then built');
  assert.equal(lm.seen[1].asked.context_length, 16384);
  assert.equal(room(id), 16384);
  await until('the line about the room', () => /in memory with room for 4096 tokens; loading it again with room for 16384, for building an app/.test(log));

  find(id).loaded_instances = []; loadNow(find(id), 4096);               // someone made it small again, on purpose
  lm.seen.length = 0;
  await build('another counter');
  assert.deepEqual(lm.seen.map((s) => s.url), ['/v1/chat/completions'], 'tried once per model: after that it is left as it is');
  loadNow(find(id), 16384);
});

test('an answer skips the model\'s thinking, unless thinking is wanted or shown', async () => {
  const sent = () => lm.seen.filter((s) => s.url === '/v1/chat/completions').at(-1).asked;
  await ask('Capital of France?');
  assert.equal(sent().reasoning_effort, 'none', 'by default the two sentences come quickly');
  assert.equal((await request('GET', 'settings')).json.think, false);

  assert.equal((await save({ think: true })).status, 200);
  assert.equal(readSettings(path.join(data, '.env')).THINK, '1');
  await ask('And of Spain?');
  assert.equal('reasoning_effort' in sent(), false, 'the owner wants the model to think');

  await save({ think: false, showThinking: true });
  await ask('And of Italy?');
  assert.equal('reasoning_effort' in sent(), false, 'thinking that is shown has to happen');
  await save({ showThinking: false });
  assert.equal(readSettings(path.join(data, '.env')).THINK, undefined);
  await ask('And of Peru?');
  assert.equal(sent().reasoning_effort, 'none');
});

test('a chosen model that LM Studio no longer has is named on Home, before a question fails', async () => {
  assert.equal((await save({ model: 'someone/deleted-model' })).status, 200);
  try {
    const h = await health();
    assert.equal(h.llm.ok, false);
    assert.equal(h.llm.code, 'model gone');
    assert.equal(h.llm.error, "LM Studio no longer has deleted-model. Choose another model on CanUEven's Home screen on the computer.");
    const before = lm.seen.length;
    const r = await ask('Capital of France?');
    assert.match(r.text, /LM Studio no longer has deleted-model\. Choose another model on CanUEven's Home screen/);
    assert.equal(lm.seen.slice(before).filter((s) => s.url === '/v1/chat/completions').length, 0, 'not asked');
  } finally {
    assert.equal((await save({ model: '' })).status, 200);                // later checks use the model LM Studio has
  }
  assert.equal((await health()).llm.ok, true);
});

test('while the glasses are connected, a model LM Studio put away is brought back', async () => {
  const id = suggestModel().id;
  find(id).loaded_instances = [];                                        // LM Studio does this after an idle hour
  assert.equal((await health()).llm.loaded, false);
  await sleep(150);
  assert.equal(room(id), 0, "this computer's own screen looking does not load anything");
  const seenByPhone = await health(asPhone);                             // the phone's sign of life
  assert.equal(seenByPhone.llm.loading, true);
  await until('the model coming back', async () => (await health()).llm.loaded === true);
  assert.equal(room(id), 16384);
});

test('a model this computer has no room for is not tried again at every sign of life from the glasses', async () => {
  const id = suggestModel().id;
  find(id).loaded_instances = [];
  lm.noRoom = true;
  lm.seen = [];
  const loads = () => lm.seen.filter((s) => s.url === '/api/v1/chat').length;
  try {
    await health(asPhone);                                               // the phone's sign of life, every 30 seconds
    await until('the load failing', async () => /LM Studio could not load the model \(.*insufficient memory.*\); trying again in 5 minutes or at the next question/.test(log));
    const once = loads();
    assert.ok(once >= 1 && once <= contextsToTry(131072, 16384).length, `one series of tries (${once} loads)`);
    for (let i = 0; i < 2; i++) {
      assert.equal((await health(asPhone)).llm.loading, false, 'not loading again');
      await sleep(150);
      await until('no load running', async () => (await health()).llm.loading === false);
    }
    assert.equal(loads(), once, 'not tried again at the next signs of life');
    const before = loads();
    assert.equal((await request('POST', 'lmstudio/reload')).status, 400, 'Reload still tries, and says why it failed');
    assert.ok(loads() > before, 'Reload tried at once');
    const h = await health();
    assert.deepEqual([h.llm.ok, h.llm.code], [false, 'not loaded'], 'the first screen does not say it is ready');
    assert.match(h.llm.error, /^Gemma 4 \w+ did not load\. Close some programs, or choose a smaller model on CanUEven's Home screen/);
  } finally {
    lm.noRoom = false;
  }
  assert.equal((await request('POST', 'lmstudio/reload')).status, 200);
  assert.equal(find(id).loaded_instances.length, 1, 'the model is in memory again for what follows');
  assert.equal((await health()).llm.ok, true);
});

test('a question that finds the model put away and cannot load it is told so in the screens\' words', async () => {
  const id = suggestModel().id;
  find(id).loaded_instances = [];
  lm.noRoom = true;
  try {
    const from = log.length, got = await ask('what is the capital of France');
    assert.match(got.json.error, /^Gemma 4 \w+ did not load\. Close some programs, or choose a smaller model/);
    assert.doesNotMatch(got.json.error, /insufficient memory/);
    await until('the reason being in the window', () => /LM Studio could not load the model \(.*insufficient memory.*\)/.test(log.slice(from)));      // an earlier check left such a line too
    const h = await health();
    assert.deepEqual([h.llm.ok, h.llm.code], [false, 'not loaded'], 'the first screen does not say it is ready');
  } finally {
    lm.noRoom = false;
  }
  assert.equal((await request('POST', 'lmstudio/reload')).status, 200);
  assert.equal((await health()).llm.ok, true);
});

test('LM Studio that asks for an API token: the screens say what to do, and a saved token is tried', async () => {
  lm.token = 'sk-lm-right';
  let h = await health();
  assert.equal(h.llm.code, 'token');
  assert.match(h.llm.error, /asks for an API token, because Require Authentication is switched on in it\. Switch that off in LM Studio/);
  assert.equal((await view()).token, 'needed');

  assert.equal((await save({ lmToken: 'sk-lm-wrong' })).status, 200);
  const refused = await view();
  assert.equal(refused.token, 'refused');
  assert.match(refused.problem, /did not accept the saved API token/);

  await save({ lmToken: 'sk-lm-right' });
  const v = await view();
  assert.equal(v.token, 'accepted');
  assert.equal(v.model.id, suggestModel().id);
  h = await health();
  assert.equal(h.llm.ok, true);
  assert.doesNotMatch(JSON.stringify([v, h, (await request('GET', 'settings')).json]), /sk-lm-right/, 'the token is never shown again');

  lm.token = '';                                                         // Require Authentication switched off again
  assert.equal((await view()).token, 'none', 'a token that is still saved is simply not needed');
});

test('the window of its own is a choice in Settings, and asking again clears the note that stopped it', async () => {
  const note = path.join(data, NOTE_NAME), saved = () => readSettings(path.join(data, '.env'));
  const before = (await request('GET', 'settings')).json.window;
  assert.equal(before.on, false, 'nobody chose: off, also where the program is in the folder from an earlier version');
  assert.equal(before.problem, '');
  assert.equal(saved().OWN_WINDOW, undefined);

  await save({ ownWindow: before.on });                                  // saved without touching the box
  assert.equal(saved().OWN_WINDOW, undefined, 'nothing is written down for a choice nobody made');

  let now = (await save({ ownWindow: !before.on })).json.window;
  assert.equal(now.on, !before.on);
  assert.equal(saved().OWN_WINDOW, before.on ? '0' : '1');
  now = (await save({ ownWindow: true })).json.window;
  assert.equal(now.on, true);
  assert.equal(saved().OWN_WINDOW, '1');

  rememberNoWindow(note, 'the download was refused (403 Forbidden)', new Date('2026-12-17T10:00:00Z'));   // what the launcher does when the program is blocked
  now = (await request('GET', 'settings')).json.window;
  assert.deepEqual({ on: now.on, problem: now.problem }, { on: false, problem: 'the download was refused (403 Forbidden), on 2026-12-17' });
  await save({ ownWindow: false, think: false });                        // saving something else leaves the note: no new try at the next start
  assert.equal(fs.existsSync(note), true);
  assert.equal(saved().OWN_WINDOW, '1');
  now = (await save({ ownWindow: true })).json.window;                   // ticked again: that is asking for another try
  assert.equal(fs.existsSync(note), false);
  assert.equal(now.on, true);
  // The old note is gone. On a Node.js too old to fetch the window (CanUEven itself accepts older
  // ones), the bridge says that instead, worked out here the way the bridge does it.
  const bridgeDir = path.join(here, '..');
  const tooOld = programOnDisk(path.join(bridgeDir, 'node_modules', 'electron')) ? '' : windowNodeProblem({ base: bridgeDir });
  if (tooOld) assert.ok(now.problem.startsWith(`${tooOld}. `), now.problem);
  else assert.equal(now.problem, '');
  assert.doesNotMatch(now.problem, /403|2026-12-17/, 'not the reason that was noted before');

  now = (await save({ ownWindow: false })).json.window;
  assert.equal(now.on, false);
  assert.equal(saved().OWN_WINDOW, '0');
});

// ---- the "Start LM Studio's server" button, with stand-ins for lms ---------------------------
// Never a real lms: every run gets an empty home folder and a PATH of its own.
// LM_STUDIO_WINDOW=0 here and below: these checks are about lms alone, and a real LM Studio on this computer stays
// closed. How LM Studio is opened with its window is in lm-window.test.mjs.

/** A stand-in lms at `file` that writes down what it was asked into `argsFile`, says `said`
 *  and ends with `code`. more: a line for each time it is run. */
function lmsStandIn(file, argsFile, { said = '', code = 0, more = false } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `#!/bin/sh\necho "$@" ${more ? '>>' : '>'} "${argsFile}"\n${said ? `echo "${said}"\n` : ''}exit ${code}\n`, { mode: 0o755 });
}

/** startLmStudio(url) in a node of its own, with `home` as the home folder and only `pathDirs`
 *  on PATH. It exits as soon as it has the answer: a failed start can leave lms's 90-second
 *  timer behind, which would otherwise keep that node alive. */
function startInChild(url, home, pathDirs, waitMs) {
  const child = spawn(process.execPath, ['--input-type=module', '-e',
    `const { startLmStudio } = await import(${JSON.stringify(pathToFileURL(path.join(here, '..', 'lmstudio.mjs')).href)}); const r = JSON.stringify(await startLmStudio(process.argv[1]${waitMs ? `, { waitMs: ${waitMs} }` : ''})); process.stdout.write(r + '\\n', () => process.exit(0));`, url], {
    env: { HOME: home, PATH: pathDirs.join(path.delimiter), LM_STUDIO_WINDOW: '0' },
  });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  return new Promise((resolve, reject) => child.on('close', () => {
    try { resolve(JSON.parse(out.trim().split('\n').pop())); } catch { reject(new Error(`no answer from startLmStudio:\n${out}`)); }
  }));
}

/** A stand-in LM Studio server that answers its list of models. */
async function answeringServer(port = 0) {
  const s = http.createServer((req, res) => { res.writeHead(req.url === '/v1/models' ? 200 : 404, json); res.end('{"data":[]}'); });
  await new Promise((r) => s.listen(port, '127.0.0.1', r));
  return s;
}

test("the button that starts LM Studio's server: each answer, and the lms it asks", { skip: process.platform === 'win32' && 'the stand-ins for lms are shell scripts' }, async () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-lms-start-'));
  const servers = [];
  const folder = (name) => { const d = path.join(top, name); fs.mkdirSync(d, { recursive: true }); return d; };
  try {
    const emptyPath = folder('empty-path');

    // 1. The server already answers: nothing is started.
    let home = folder('home1');
    let args = path.join(top, 'args1');
    lmsStandIn(path.join(home, '.lmstudio', 'bin', 'lms'), args);
    const up = await answeringServer();
    servers.push(up);
    assert.deepEqual(await startInChild(`http://127.0.0.1:${up.address().port}/v1`, home, [emptyPath]), { running: true });
    assert.equal(fs.existsSync(args), false, 'lms is not run when the server answers');

    // 2. The server is on another computer: say so, and start nothing here. 127.0.0.2 stands
    //    for it, because it is not one of the names for this computer the button accepts, and
    //    asking it whether a server answers never leaves this computer.
    home = folder('home2');
    args = path.join(top, 'args2');
    lmsStandIn(path.join(home, '.lmstudio', 'bin', 'lms'), args);
    let got = await startInChild(`http://127.0.0.2:${await freePort()}/v1`, home, [emptyPath]);
    assert.equal(got.running, false);
    assert.match(got.why, /on another computer\. Start it there\./);
    assert.equal(fs.existsSync(args), false, 'lms is not run for a server on another computer');

    // 3. No lms anywhere: say where to get LM Studio.
    let closed = await freePort();
    got = await startInChild(`http://127.0.0.1:${closed}/v1`, folder('home3'), [emptyPath]);
    assert.equal(got.running, false);
    assert.match(got.why, realLmStudio ? /has not been opened yet/ : /LM Studio is not on this computer yet/);

    // 4. lms in LM Studio's own folder refuses: it is asked for this port, and its last line is passed on.
    home = folder('home4');
    args = path.join(top, 'args4');
    lmsStandIn(path.join(home, '.lmstudio', 'bin', 'lms'), args, { said: 'Error: LM Studio is not running', code: 1 });
    closed = await freePort();
    got = await startInChild(`http://127.0.0.1:${closed}/v1`, home, [emptyPath]);
    assert.equal(fs.readFileSync(args, 'utf8').trim(), `server start --port ${closed}`);
    assert.equal(got.running, false);
    assert.ok(got.why.includes("LM Studio didn't start its server (it said: Error: LM Studio is not running)."), got.why);

    // 5. lms starts the server, which answers a little later: the button waits for it.
    home = folder('home5');
    args = path.join(top, 'args5');
    lmsStandIn(path.join(home, '.lmstudio', 'bin', 'lms'), args);
    const later = await freePort();
    const answer = startInChild(`http://127.0.0.1:${later}/v1`, home, [emptyPath]);
    answer.catch(() => {});      // awaited below; this only stops a second report when a check before that fails
    for (const t0 = Date.now(); !fs.existsSync(args); await sleep(20)) assert.ok(Date.now() - t0 < 5000, 'lms was not run');
    await sleep(700);
    servers.push(await answeringServer(later));
    assert.deepEqual(await answer, { running: true });
    assert.equal(fs.readFileSync(args, 'utf8').trim(), `server start --port ${later}`);

    // 6. No lms in LM Studio's own folder: the one on PATH is used.
    const onPath = folder('on-path');
    args = path.join(top, 'args6');
    lmsStandIn(path.join(onPath, 'lms'), args, { said: 'Error: LM Studio is not running', code: 1 });
    closed = await freePort();
    got = await startInChild(`http://127.0.0.1:${closed}/v1`, folder('home6'), [emptyPath, onPath]);
    assert.equal(fs.readFileSync(args, 'utf8').trim(), `server start --port ${closed}`);
    assert.match(got.why, /it said: Error: LM Studio is not running/);

    // 7. lms is still busy when its time is up: say that LM Studio may still be starting,
    //    not lms's progress line as if it were a complaint. ("exec" so that stopping the stand-in
    //    also ends the sleep that holds its output open; its full path, as PATH is empty here.)
    home = folder('home7');
    fs.mkdirSync(path.join(home, '.lmstudio', 'bin'), { recursive: true });
    fs.writeFileSync(path.join(home, '.lmstudio', 'bin', 'lms'), '#!/bin/sh\necho "Starting local model service..."\nexec /bin/sleep 30\n', { mode: 0o755 });
    got = await startInChild(`http://127.0.0.1:${await freePort()}/v1`, home, [emptyPath], 500);
    assert.equal(got.running, false);
    assert.match(got.why, /taking a long time to start its server/);
    assert.ok(!got.why.includes('Starting local model service'), got.why);

    // 8. A last line that ends in a full stop is quoted without it.
    home = folder('home8');
    lmsStandIn(path.join(home, '.lmstudio', 'bin', 'lms'), path.join(top, 'args8'), { said: 'Error: not found.', code: 1 });
    got = await startInChild(`http://127.0.0.1:${await freePort()}/v1`, home, [emptyPath]);
    assert.ok(got.why.includes('(it said: Error: not found)'), got.why);
    assert.ok(!got.why.includes('.).'), got.why);

    // 9. This computer will not run lms (here: a file that may not be run): say so in plain
    //    words, without its path or error code, and try no other lms.
    home = folder('home9');
    fs.mkdirSync(path.join(home, '.lmstudio', 'bin'), { recursive: true });
    fs.writeFileSync(path.join(home, '.lmstudio', 'bin', 'lms'), '#!/bin/sh\nexit 0\n', { mode: 0o644 });
    const otherLms = folder('other-lms');
    args = path.join(top, 'args9');
    lmsStandIn(path.join(otherLms, 'lms'), args);
    got = await startInChild(`http://127.0.0.1:${await freePort()}/v1`, home, [emptyPath, otherLms]);
    assert.equal(got.running, false);
    assert.match(got.why, /did not let CanUEven run LM Studio's command-line tool/);
    assert.ok(!got.why.includes(home) && !got.why.includes('EACCES'), got.why);
    assert.equal(fs.existsSync(args), false, 'no other lms is tried');
  } finally {
    for (const s of servers) s.close();
    fs.rmSync(top, { recursive: true, force: true });
  }
});

// ---- an lms that takes its time --------------------------------------------------------------
/** A stand-in lms in `home` that writes a line into `starts` each time it is run, then takes
 *  half a minute, as lms can when LM Studio is slow to open. */
function slowLms(home, starts) {
  fs.mkdirSync(path.join(home, '.lmstudio', 'bin'), { recursive: true });
  fs.writeFileSync(path.join(home, '.lmstudio', 'bin', 'lms'), `#!/bin/sh\necho "$@" >> "${starts}"\nexec sleep 30\n`, { mode: 0o755 });
}
/** Stop a node started with detached: true, and the stand-in lms it is waiting for. */
const stopGroup = (child) => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone already */ } };

test('two requests to start LM Studio at the same time run lms once', { skip: process.platform === 'win32' && 'the stand-in for lms is a shell script' }, async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-lms-twice-'));
  const starts = path.join(home, 'starts');
  lmsStandIn(path.join(home, '.lmstudio', 'bin', 'lms'), starts, { more: true, code: 1 });
  const url = `http://127.0.0.1:${await freePort()}/v1`;
  const child = spawn(process.execPath, ['--input-type=module', '-e',
    `const { startLmStudio } = await import(${JSON.stringify(pathToFileURL(path.join(here, '..', 'lmstudio.mjs')).href)}); await Promise.all([startLmStudio(process.argv[1]), startLmStudio(process.argv[1])]); process.exit(0);`, url], {
    env: { HOME: home, USERPROFILE: home, PATH: process.env.PATH, LM_STUDIO_WINDOW: '0' }, detached: true, stdio: 'ignore',
  });
  try {
    assert.equal(await new Promise((r) => { child.once('exit', r); }), 0, 'both have their answer');      // each after its lms, if there were two
    assert.deepEqual(fs.readFileSync(starts, 'utf8').trim().split('\n'), [`server start --port ${new URL(url).port}`]);
  } finally {
    stopGroup(child);
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('the bridge starts at once while lms is still starting LM Studio', { skip: process.platform === 'win32' && 'the stand-in for lms is a shell script' }, async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-lms-slow-'));
  const starts = path.join(home, 'starts');
  slowLms(home, starts);
  const bridgePort = await freePort(), closed = await freePort();
  let said = '';
  const child = spawn(process.execPath, [path.join(here, '..', 'start.mjs')], {
    env: cleanEnv({
      HOME: home, USERPROFILE: home, DATA_DIR: home, SETTINGS_FILE: path.join(home, 'settings.env'),
      PORT: String(bridgePort), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', START_LM_STUDIO: '', LM_STUDIO_WINDOW: '0',
      PROVIDER: '', LLM_MODEL: '', LLM_API_KEY: undefined, OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '',
      OWN_WINDOW: undefined, APP_WINDOW: undefined, WORK_IQ: '', REMOTE_URL: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '',
      LLM_URL: `http://127.0.0.1:${closed}/v1`, STT_URL: '', STT_CMD: 'x',
    }),
    detached: true,
  });
  child.stdout.on('data', (d) => { said += d; });
  child.stderr.on('data', (d) => { said += d; });
  const get = (route) => new Promise((resolve) => {
    const r = http.get({ host: '127.0.0.1', port: bridgePort, path: `/k/${KEY}/${route}`, headers: { Host: `localhost:${bridgePort}` } }, (res) => {
      let body = '';
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    r.on('error', () => resolve({ status: 0, body: '' }));
  });
  const health = async () => (await get('health')).status;
  try {
    let status = 0;
    for (const t0 = Date.now(); status !== 200; await sleep(100)) {
      assert.ok(Date.now() - t0 < 10000, `the bridge did not answer within 10 seconds:\n${said}`);
      status = await health();
    }
    assert.ok(fs.existsSync(starts), 'LM Studio was asked to start its server');
    assert.match(said, /Asking LM Studio to start it\.\.\./);
    assert.doesNotMatch(said, /LM Studio's server is running|LM Studio didn't start its server/, 'lms is still busy, and nothing waited for it');
    // the screen says that LM Studio is starting, rather than that it is not running
    const lm = await get('lmstudio');
    assert.equal(lm.status, 200);
    const view = JSON.parse(lm.body);
    assert.equal(view.server, false);
    assert.equal(view.starting, true);
    assert.match(view.startWhy, /LM Studio is starting its server/);
    // the phone and the glasses say so too, rather than ask for a button nobody has to press
    const phone = JSON.parse((await get('health')).body);
    assert.equal(phone.llm.ok, false);
    assert.equal(phone.llm.starting, true);
    assert.match(phone.llm.error, /LM Studio is starting its server/);
    assert.doesNotMatch(phone.llm.error, /Press Start/);
    // and so does this window, rather than "NOT READY" and a button to press
    for (const t0 = Date.now(); !/Model server: /.test(said); await sleep(50)) assert.ok(Date.now() - t0 < 10000, `no line about the model server:\n${said}`);
    assert.match(said, /Model server: .*LM Studio is starting its server\. This can take a minute/);
    assert.doesNotMatch(said, /Model server: .*NOT READY/);
    // a question asked meanwhile is told the same, not to press a button
    const asked = await new Promise((resolve, reject) => {
      const r = http.request({ host: '127.0.0.1', port: bridgePort, path: `/k/${KEY}/ask-text`, method: 'POST', headers: { Host: `localhost:${bridgePort}`, 'Content-Type': 'application/json' } }, (res) => {
        let body = '';
        res.on('data', (d) => { body += d; });
        res.on('end', () => resolve(JSON.parse(body)));
      });
      r.on('error', reject);
      r.end(JSON.stringify({ text: 'hello' }));
    });
    assert.match(asked.error, /LM Studio is starting its server.*Ask again in a moment\./);
    assert.doesNotMatch(asked.error, /Press Start/);
    assert.doesNotMatch(asked.error, /nothing to press/, 'the glasses put "Tap to try again." under this answer');
  } finally {
    stopGroup(child);
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('without LM Studio the start window says so at once, and never to wait for it', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-no-lms-')), empty = path.join(home, 'empty');
  fs.mkdirSync(empty);
  if (lmStudioState({ home, system: { PATH: empty } }) !== 'none') { fs.rmSync(home, { recursive: true, force: true }); return t.skip('LM Studio is installed for everybody on this computer'); }
  let said = '';
  // Windows writes it Path; a program gets one of the two
  const env = cleanEnv({
    HOME: home, USERPROFILE: home, LOCALAPPDATA: empty, ProgramFiles: empty, DATA_DIR: home, SETTINGS_FILE: path.join(home, 'settings.env'),
    PORT: String(await freePort()), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', LLM_URL: `http://127.0.0.1:${await freePort()}/v1`, STT_URL: '', STT_CMD: 'x',
  });
  for (const name of Object.keys(env)) if (name.toUpperCase() === 'PATH') delete env[name];
  const child = spawn(process.execPath, [path.join(here, '..', 'start.mjs')], { env: { ...env, PATH: empty } });
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { said += d; });
  try {
    for (const t0 = Date.now(); !/AI model: [^\n]*\n/.test(said); await sleep(50)) assert.ok(Date.now() - t0 < 20000, `not all was said:\n${said}`);
    assert.match(said, /^LM Studio was not found on this computer\. The app screen shows the ways to get answers\./);
    assert.doesNotMatch(said, /Asking LM Studio|LM Studio is starting|nothing to press/);
    assert.match(said, /AI model: not chosen yet/);
    await until('the last line about the start', () => /Leave this window open/.test(said), 20000);
    // what became of the server's start is said right after that line; two questions answered later, it has been
    for (let i = 0; i < 2; i++) assert.equal((await fetch(`http://127.0.0.1:${env.PORT}/k/${KEY}/lmstudio`, { headers: { Host: `localhost:${env.PORT}` } })).status, 200);
    assert.equal(said.match(/LM Studio (was not found|is not on this computer)/g).length, 1, `said twice:\n${said}`);
    assert.doesNotMatch(said, /Developer tab/, 'nothing has to be set up inside LM Studio');
  } finally {
    const ended = new Promise((r) => child.once('exit', r)); child.kill(); await ended;
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('LM Studio loads its model while the speech model is being opened, not after it', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-beside-')), l = smallLm([{ type: 'llm', key: 'small', size_bytes: 1e6, loaded_instances: [] }]), at = await l.on(), bridgePort = await freePort();
  let said = '';
  // the speech model opens only when this check lets it: whoever waits for it is seen
  const go = path.join(home, 'open it'), held = `data:text/javascript,${encodeURIComponent(`import fs from 'node:fs'; const wait = setTimeout;
    globalThis.setTimeout = (f, ms, ...args) => { if (ms !== 3000000) return wait(f, ms, ...args); const look = setInterval(() => { if (fs.existsSync(${JSON.stringify(go)})) { clearInterval(look); f(...args); } }, 20); return look; };`)}`;
  const child = spawn(process.execPath, ['--import', held, '--import', pathToFileURL(path.join(here, 'fixtures', 'fake-transformers-hook.mjs')).href, path.join(here, '..', 'start.mjs')], { env: cleanEnv({
    HOME: home, USERPROFILE: home, DATA_DIR: home, SETTINGS_FILE: path.join(home, 'settings.env'), PORT: String(bridgePort), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0',
    LLM_URL: `http://127.0.0.1:${at}/v1`, STT_URL: '', STT_CMD: '', FAKE_ASR_DELAY_MS: '3000000' }) });
  child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
  try {
    await until('the model being loaded', () => l.models[0].loaded_instances.length, 20000);
    assert.doesNotMatch(said, /Speech-to-text:/, 'the speech model is still being opened'); fs.writeFileSync(go, '');
    await until('the window saying how it is', () => /Speech-to-text: .*OK/.test(said), 20000);
    await sleep(200);
    assert.equal(l.loads, 1, 'and it is asked for once');
    assert.doesNotMatch(said, /That didn't work/);
  } finally {
    const ended = new Promise((r) => child.once('exit', r)); child.kill(); await ended; await l.off();
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('a second start while the first one loads the model asks LM Studio for nothing', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-twice-')), l = smallLm([{ type: 'llm', key: 'small', size_bytes: 1e6, loaded_instances: [] }]), at = await l.on(), bridgePort = await freePort();
  let loadIt; l.held = new Promise((r) => { loadIt = r; });
  const start = () => spawn(process.execPath, [path.join(here, '..', 'start.mjs')], { stdio: 'ignore', env: cleanEnv({
    HOME: home, USERPROFILE: home, DATA_DIR: home, SETTINGS_FILE: path.join(home, 'settings.env'), PORT: String(bridgePort), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0',
    LLM_URL: `http://127.0.0.1:${at}/v1`, STT_URL: '', STT_CMD: 'x' }) });
  const first = start(), ended = new Promise((r) => { first.once('exit', r); });
  try {
    await until('the first start asking for its model', () => l.loads === 1, 20000);
    const second = start(), code = await new Promise((r) => { second.once('exit', r); });
    assert.equal(code, 0, 'the second start sees the first one and ends');
    await sleep(200);
    assert.equal(l.loads, 1, 'only the first one asked');
  } finally {
    loadIt(); first.kill(); await ended; await l.off();
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('LM Studio without a model at the start is asked for none, and a model put there later is not called broken', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-none-yet-')), l = smallLm(), at = await l.on(), bridgePort = await freePort();
  let said = '';
  const child = spawn(process.execPath, [path.join(here, '..', 'start.mjs')], { env: cleanEnv({
    HOME: home, USERPROFILE: home, DATA_DIR: home, SETTINGS_FILE: path.join(home, 'settings.env'), PORT: String(bridgePort), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0',
    LLM_URL: `http://127.0.0.1:${at}/v1`, STT_URL: '', STT_CMD: 'x' }) });
  child.stdout.on('data', (d) => { said += d; }); child.stderr.on('data', (d) => { said += d; });
  const llm = () => new Promise((resolve) => { http.get({ host: '127.0.0.1', port: bridgePort, path: `/k/${KEY}/health`, headers: { Host: `localhost:${bridgePort}` } }, (res) => { let t = ''; res.on('data', (d) => { t += d; }); res.on('end', () => resolve(JSON.parse(t).llm)); }).on('error', () => resolve({})); });
  try {
    await until('the window saying how it is', () => /Speech-to-text:/.test(said), 20000);
    assert.equal((await llm()).ok, false); assert.equal(l.loads ?? 0, 0);
    l.models.push({ type: 'llm', key: 'small', size_bytes: 1e6, loaded_instances: [] });
    await until('the model being seen', async () => { const now = await llm(); assert.notEqual(now.code, 'not loaded', now.error); return now.ok; });
  } finally {
    const ended = new Promise((r) => child.once('exit', r)); child.kill(); await ended; await l.off();
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("with START_LM_STUDIO=0 the window still says the model server is not ready", { skip: process.platform === 'win32' && 'the stand-in for lms is a shell script' }, async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-lms-off-'));
  const starts = path.join(home, 'starts');
  slowLms(home, starts);
  const bridgePort = await freePort(), closed = await freePort();
  let said = '';
  const child = spawn(process.execPath, [path.join(here, '..', 'start.mjs')], {
    env: cleanEnv({
      HOME: home, USERPROFILE: home, DATA_DIR: home, SETTINGS_FILE: path.join(home, 'settings.env'),
      PORT: String(bridgePort), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', START_LM_STUDIO: '0',
      PROVIDER: '', LLM_MODEL: '', LLM_API_KEY: undefined, OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '',
      OWN_WINDOW: undefined, APP_WINDOW: undefined, WORK_IQ: '', REMOTE_URL: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '',
      LLM_URL: `http://127.0.0.1:${closed}/v1`, STT_URL: '', STT_CMD: 'x',
    }),
    detached: true,
  });
  child.stdout.on('data', (d) => { said += d; });
  child.stderr.on('data', (d) => { said += d; });
  try {
    for (const t0 = Date.now(); !/Model server: /.test(said); await sleep(50)) assert.ok(Date.now() - t0 < 10000, `no line about the model server:\n${said}`);
    assert.match(said, /Model server: .*NOT READY/);
    assert.doesNotMatch(said, /LM Studio is starting its server/);
    assert.equal(fs.existsSync(starts), false, 'lms is not run');
  } finally {
    stopGroup(child);
    fs.rmSync(home, { recursive: true, force: true });
  }
});

// ---- lms, started without CanUEven's keys ----------------------------------------------------
test("lms is started without CanUEven's keys or the bridge key", { skip: process.platform === 'win32' && 'the stand-in for lms is a shell script' }, async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-lms-'));
  try {
    const log = path.join(home, 'env.json');
    fs.mkdirSync(path.join(home, '.lmstudio', 'bin'), { recursive: true });
    const lms = path.join(home, '.lmstudio', 'bin', 'lms');                 // writes down the names it was given, then fails
    fs.writeFileSync(lms, `#!/bin/sh\n"${process.execPath}" -e 'require("fs").writeFileSync(process.argv[1], JSON.stringify(Object.keys(process.env)))' "${log}"\nexit 1\n`, { mode: 0o755 });
    const closed = await freePort();                                         // nothing answers there, so lms is tried
    const child = spawn(process.execPath, ['--input-type=module', '-e',
      `const { startLmStudio } = await import(${JSON.stringify(pathToFileURL(path.join(here, '..', 'lmstudio.mjs')).href)}); console.log(JSON.stringify(await startLmStudio('http://127.0.0.1:${closed}/v1')));`], {
      env: { ...process.env, HOME: home, BRIDGE_TOKEN: 'made-up-bridge-key', LLM_API_KEY: 'made-up-1', OPENAI_API_KEY: 'made-up-2', ANTHROPIC_API_KEY: 'made-up-3', STT_API_KEY: 'made-up-4', LMS_TEST_NOTE: 'kept', LM_STUDIO_WINDOW: '0' },
    });
    let said = '';
    child.stdout.on('data', (d) => { said += d; });
    child.stderr.on('data', (d) => { said += d; });
    await new Promise((r) => child.on('close', r));
    assert.match(said, /LM Studio didn't start its server/, said);
    const names = JSON.parse(fs.readFileSync(log, 'utf8'));
    assert.ok(names.includes('LMS_TEST_NOTE'), 'the rest of the environment is still passed on');
    for (const secret of ['BRIDGE_TOKEN', 'LLM_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'STT_API_KEY']) assert.ok(!names.includes(secret), secret);
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

// ---- from nothing to a model that works, on a made-up computer ---------------------------------
/** A small stand-in for LM Studio that can be switched on and off at one port. */
function smallLm(models = []) {
  const out = { models, asked: [], chats: 0 }, server = http.createServer((req, res) => {
    let text = ''; req.on('data', (c) => { text += c; });
    req.on('end', async () => {
      const answer = (o, status = 200) => { res.writeHead(status, json); res.end(JSON.stringify(o)); }, asked = text ? JSON.parse(text) : {};
      if (req.url === '/api/v1/models') return answer({ models: out.models });
      if (req.url === '/api/v1/models/download') { out.asked.push(asked.model); return answer({ job_id: 'j', status: 'downloading' }); }
      if (req.url.startsWith('/api/v1/models/download/status/')) return answer({ job_id: 'j', status: 'downloading', downloaded_bytes: 1, total_size_bytes: 2 });
      if (req.url === '/api/v1/chat') { out.loads = (out.loads ?? 0) + 1; await out.held; const m = out.models.find((x) => x.key === asked.model); if (m && !out.noRoom) { m.loaded_instances = [{ id: m.key, config: { context_length: 16384 } }]; return answer({ model_instance_id: m.key, output: [] }); } return answer({ error: { type: 'model_load_failed', message: 'insufficient memory' } }, 500); }
      if (req.url === '/v1/chat/completions') { out.chats++; return answer({ choices: [{ message: { role: 'assistant', content: 'Paris.' } }] }); }
      answer({}, 404);
    });
  });
  out.on = (at = 0) => new Promise((r) => { server.listen(at, '127.0.0.1', () => r(server.address().port)); });
  out.off = () => new Promise((r) => { server.closeAllConnections(); server.close(r); });
  return out;
}
/** A bridge on a computer of its own: an empty home folder, nothing on PATH. */
async function ownBridge(extra = {}, pretend = null) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-first-')), at = await freePort(), out = { home, log: '' };
  const child = spawn(process.execPath, [...(pretend ? ['--import', pathToFileURL(path.join(here, 'fixtures', 'pretend-computer.mjs')).href] : []), serverFile], { env: cleanEnv({
    HOME: home, USERPROFILE: home, PATH: home, Path: undefined, DATA_DIR: home, SETTINGS_FILE: path.join(home, 'settings.env'), PORT: String(at), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, STT_CMD: 'x', LM_STUDIO_WINDOW: '0', LM_FETCH_EVERY_MS: '60', PRETEND: JSON.stringify(pretend ?? {}), ...extra }) });
  child.stdout.on('data', (d) => { out.log += d; }); child.stderr.on('data', (d) => { out.log += d; });
  out.ask = (method, route, body) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: at, method, path: `/k/${KEY}/${route}`, headers: { Host: `localhost:${at}`, ...json } }, (res) => { let said = ''; res.on('data', (d) => { said += d; }); res.on('end', () => { let data = null; try { data = JSON.parse(said); } catch { /* not JSON */ } resolve({ status: res.statusCode, json: data }); }); });
    r.on('error', reject); r.end(body === undefined ? undefined : JSON.stringify(body));
  });
  out.view = async () => (await out.ask('GET', 'lmstudio')).json;
  out.stop = async () => { const gone = new Promise((r) => { child.on('exit', r); }); if (child.exitCode === null) { child.kill(); await gone; } fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); };
  await until('a bridge of its own starting', async () => { try { return (await out.ask('GET', 'health')).status === 200; } catch { return false; } }, 20000);
  return out;
}
const noLms = { skip: process.platform === 'win32' && 'the stand-in for lms is a shell script' };
/** LM Studio was opened: its lms is there. It writes a line each time it is run. */
function openLmStudio(home, code = 0) {
  const starts = path.join(home, 'starts'), dir = path.join(home, '.lmstudio', 'bin');
  fs.mkdirSync(dir, { recursive: true });
  // put in place whole: the bridge may look at any moment
  fs.writeFileSync(path.join(dir, 'new'), `#!/bin/sh\necho "$@" >> "${starts}"\n${code ? 'echo "Error: not yet"\n' : ''}exit ${code}\n`, { mode: 0o755 }); fs.renameSync(path.join(dir, 'new'), path.join(dir, 'lms'));
  return () => (fs.existsSync(starts) ? fs.readFileSync(starts, 'utf8').trim().split('\n') : []);
}

test('LM Studio is installed, then opened, while Home is open: its server starts by itself, once, and the model is loaded', noLms, async () => {
  const closed = await freePort(), l = smallLm([{ type: 'llm', key: 'small', size_bytes: 1e6, loaded_instances: [] }]), b = await ownBridge({ LLM_URL: `http://127.0.0.1:${closed}/v1` });
  try {
    let v = await b.view();
    if (!realLmStudio) { assert.equal(v.missing, true); assert.equal(v.unopened, false); assert.equal(v.startWhy, ''); }
    assert.equal(typeof v.get.can, 'boolean');
    fs.mkdirSync(path.join(b.home, '.lmstudio'));                            // installed, not opened
    v = await b.view(); assert.equal(v.missing, false); assert.equal(v.unopened, true); assert.equal(v.startWhy, NOT_OPENED);
    assert.deepEqual((await b.ask('POST', 'start-lm-studio')).json, { running: false, why: NOT_OPENED, missing: true }, 'nobody is sent back to install it');
    const starts = openLmStudio(b.home);
    v = await b.view(); assert.equal(v.unopened, false); assert.equal(v.get, null);
    await until('lms being asked, without a press', () => starts().length);
    await l.on(closed);
    await until('the model being loaded', async () => { await b.view(); return l.models[0].loaded_instances.length; }, 15000);
    assert.equal((await b.view()).server, true);
    await l.off();                                                           // the person switches it off
    for (let i = 0; i < 4; i++) { v = await b.view(); assert.equal(v.server, false); assert.equal(v.starting, false); await sleep(50); }
    assert.deepEqual(starts(), [`server start --port ${closed}`], 'once, and never after it was switched off');
  } finally { await l.off().catch(() => {}); await b.stop(); }
});

test('LM Studio is opened for the first time, with no model in it: Home asks for one, and one that is put there later is used', noLms, async () => {
  const closed = await freePort(), l = smallLm(), b = await ownBridge({ LLM_URL: `http://127.0.0.1:${closed}/v1` });
  const llm = async () => { await b.view(); return (await b.ask('GET', 'health')).json.llm; };
  try {
    await b.view(); const starts = openLmStudio(b.home);
    await until('lms being asked, without a press', async () => { await b.view(); return starts().length; });
    await l.on(closed);
    await until('LM Studio being seen with no model', async () => (await llm()).code === 'no model', 15000);
    // the start is over, and with it the first look for a model to load: it began before these two looks
    await until('the start being over', async () => !(await b.view()).starting); await llm();
    assert.equal((await llm()).code, 'no model'); assert.equal(l.loads ?? 0, 0);
    l.models.push({ type: 'llm', key: 'small', size_bytes: 1e6, loaded_instances: [] });
    const now = await llm();
    assert.equal(now.ok, true, `nobody tried to load it: ${now.error}`);
    // chosen in Settings, deleted in LM Studio, and there again: no load was tried either
    assert.equal((await b.ask('POST', 'settings', { model: 'small' })).status, 200);
    await until('the chosen model being loaded', async () => l.models[0]?.loaded_instances.length);
    const [kept] = l.models.splice(0, 1);
    assert.equal((await llm()).code, 'no model', 'nothing else is there to choose: Home offers a download');
    assert.equal((await b.ask('POST', 'lmstudio/reload')).status, 400);
    l.models.push({ ...kept, loaded_instances: [] });
    const back = await llm(); assert.equal(back.ok, true, back.error);
  } finally { await l.off().catch(() => {}); await b.stop(); }
});

test('lms that cannot be run yet, because LM Studio is still putting it in place, is tried once more; one this computer refuses is not', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-half-')), dir = path.join(home, '.lmstudio', 'bin'), url = `http://127.0.0.1:${await freePort()}/v1`;
  // a child whose spawn answers as Windows does for a file that is still being written, then as lms that has a reason of its own
  const at = (code) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', `import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module'; import { EventEmitter } from 'node:events';
      let runs = 0, waited = 0; const wait = setTimeout; globalThis.setTimeout = (f, ms, ...args) => { if (ms !== 2000) return wait(f, ms, ...args); waited += ms; return wait(f, 1, ...args); };      // the pause before the second try is counted, not sat out
      cp.spawn = () => { const c = new EventEmitter(); c.stdout = new EventEmitter(); const first = ++runs === 1;
        setImmediate(() => { if (first) c.emit('error', Object.assign(new Error('x'), { code: ${JSON.stringify(code)} })); else { c.stdout.emit('data', 'Error: not yet'); c.emit('close', 1, null); } }); return c; };
      syncBuiltinESMExports();
      const { startLmStudio } = await import(${JSON.stringify(pathToFileURL(path.join(here, '..', 'lmstudio.mjs')).href)}); const r = await startLmStudio(${JSON.stringify(url)}); process.stdout.write(JSON.stringify({ ...r, runs, waited }), () => process.exit(0));`], { env: cleanEnv({ HOME: home, USERPROFILE: home, LM_STUDIO_WINDOW: '0' }) });
    let out = ''; child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
    child.on('close', () => { try { resolve(JSON.parse(out)); } catch { reject(new Error(out)); } });
  });
  try {
    fs.mkdirSync(dir, { recursive: true }); for (const name of ['lms', 'lms.exe']) fs.writeFileSync(path.join(dir, name), '');
    const [busy, refused] = await Promise.all([at('EBUSY'), at('EACCES')]);
    assert.equal(busy.runs, 2); assert.equal(busy.waited, 2000); assert.match(busy.why, /it said: Error: not yet/);
    assert.equal(refused.runs, 1); assert.equal(refused.waited, 0); assert.match(refused.why, /did not let CanUEven run/);
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('LM Studio is not started by itself when it was there from the first look, when that is switched off, or for a cloud service', noLms, async () => {
  const at = async () => `http://127.0.0.1:${await freePort()}/v1`, port5 = await freePort();
  const [there, off, cloud, fails, on] = await Promise.all([ownBridge({ LLM_URL: await at() }), ownBridge({ LLM_URL: await at(), START_LM_STUDIO: '0' }),
    ownBridge({ LLM_URL: await at(), PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up', ANTHROPIC_BASE_URL: `http://127.0.0.1:${await freePort()}` }), ownBridge({ LLM_URL: await at() }), ownBridge({ LLM_URL: `http://127.0.0.1:${port5}/v1` })]);
  const l = smallLm(), look = async (b) => { for (let i = 0; i < 3; i++) { await b.view(); await sleep(60); } };
  try {
    const first = openLmStudio(there.home); await look(there); assert.deepEqual(first(), [], 'never at first sight');
    await off.view(); const second = openLmStudio(off.home); await look(off); assert.deepEqual(second(), [], 'START_LM_STUDIO=0');
    await cloud.view(); const third = openLmStudio(cloud.home); await look(cloud); assert.deepEqual(third(), [], 'a cloud service');
    await fails.view(); const fourth = openLmStudio(fails.home, 1);
    const v = await until('the reason showing', async () => { const x = await fails.view(); return x.startWhy.includes('it said: Error: not yet') && x; });
    assert.equal(v.missing || v.unopened, false, 'so that the ordinary button shows'); await look(fails); assert.equal(fourth().length, 1, 'not tried again');
    // the person switched the server on and off between two looks: only the status saw it
    await on.view(); await l.on(port5); await on.ask('GET', 'health'); await l.off(); const fifth = openLmStudio(on.home); await look(on); assert.deepEqual(fifth(), [], 'it was switched off on purpose');
  } finally { await Promise.all([there, off, cloud, fails, on].map((b) => b.stop())); }
});

test('two sizes are offered and a page cannot name another; a nearly full disk is said and stops nothing', async () => {
  const l = smallLm(), LLM_URL = `http://127.0.0.1:${await l.on()}/v1`, all = [];
  const at = async (pretend) => { const b = await ownBridge({ LLM_URL }, pretend); all.push(b); return b; };
  try {
    const [b, unknown, tiny] = await Promise.all([at({ memory: 16 * GB, free: 5e9 }), at({ memory: 16 * GB, free: null }), at({ memory: 8 * GB, free: 9e8 })]);
    const v = await b.view(); assert.equal(v.suggestion.name, 'Gemma 4 E4B'); assert.equal(v.smaller.name, 'Gemma 4 E2B'); assert.deepEqual(v.low, { freeGb: 5, smaller: true });
    assert.equal((await unknown.view()).low, null); const t = await tiny.view(); assert.equal(t.smaller, null); assert.deepEqual(t.low, { freeGb: 0.9, smaller: false });
    for (const which of ['google/gemma-4-12b', 'constructor', 0, null]) assert.equal((await b.ask('POST', 'lmstudio/download', { which })).status, 400, String(which));
    assert.equal((await tiny.ask('POST', 'lmstudio/download', { which: 'smaller' })).status, 400, 'there is none'); assert.deepEqual(l.asked, []);
    assert.equal((await b.ask('POST', 'lmstudio/download', { which: 'smaller', id: 'x/y' })).json.download.name, 'Gemma 4 E2B');
    assert.equal((await tiny.ask('POST', 'lmstudio/download', { which: 'usual' })).status, 200, 'the models can be on another disk: it is allowed');
    assert.deepEqual(l.asked, ['google/gemma-4-e2b', 'google/gemma-4-e2b']);
  } finally { await Promise.all(all.map((b) => b.stop())); await l.off(); }
});

test('the only model is too big for this computer: one that fits is offered, unless the big one was chosen in Settings', async () => {
  const l = smallLm([{ type: 'llm', key: 'big', display_name: 'Big', size_bytes: 12e9, loaded_instances: [] }]), LLM_URL = `http://127.0.0.1:${await l.on()}/v1`, all = [];
  l.noRoom = true;
  const at = async (more, memory = 8) => { const b = await ownBridge({ LLM_URL, ...more }, { memory: memory * GB, free: 9e11 }); all.push(b); return b; };
  try {
    const [b, chosen, less] = await Promise.all([at({}), at({ LLM_MODEL: 'big' }), at({}, 4)]);
    const v = await b.view(); assert.equal(v.model.tooBig, true); assert.equal(v.suggestion.name, 'Gemma 4 E2B'); assert.equal(v.low, null);
    const c = await chosen.view(); assert.equal(c.model.id, 'big'); assert.equal(c.suggestion, null);
    const no = await chosen.ask('POST', 'lmstudio/download', { which: 'usual' }); assert.equal(no.status, 409); assert.deepEqual(l.asked, [], 'a model chosen in Settings is not replaced');
    assert.equal((await less.view()).suggestion, null, 'nothing is said to fit that does not');
    assert.equal((await b.ask('POST', 'lmstudio/download', { which: 'usual' })).status, 200); assert.deepEqual(l.asked, ['google/gemma-4-e2b']);
    // the model the person has is still tried, and used if it loads after all
    l.noRoom = false; assert.equal((await b.ask('POST', 'ask-text', { text: 'Capital of France?' })).json.reply, 'Paris.');
    const now = await b.view(); assert.equal(now.model.loaded, true); assert.equal(now.suggestion, null);
    // LM Studio puts it away after an idle hour: it did load here, so nobody is told that it is too big
    l.models[0].loaded_instances = []; const away = await b.view(); assert.equal(away.model.loaded, false); assert.equal('tooBig' in away.model, false); assert.equal(away.suggestion, null);
    // also when nobody looked while it was in memory
    assert.equal((await less.ask('POST', 'lmstudio/reload')).status, 200); l.models[0].loaded_instances = []; assert.equal('tooBig' in (await less.view()).model, false);
  } finally { await Promise.all(all.map((x) => x.stop())); await l.off(); }
});

test('an app that only the model on this computer may change gets the room too, while a cloud service builds the others', async () => {
  const { makeGlassStore } = await import('../glassapps/store.mjs');
  const one = async (kind) => {
    const urls = [], m = { type: 'llm', key: 'here', display_name: 'Here', size_bytes: 2e9, max_context_length: 131072, loaded_instances: [{ id: 'here', config: { context_length: 4096 } }] };
    const code = "app({ start(g) { this.n = 0; g.show(String(this.n)); }, tap(g) { this.n++; g.show(String(this.n)); } });";
    const server = http.createServer((req, res) => {
      let text = ''; req.on('data', (c) => { text += c; });
      req.on('end', () => {
        const answer = (o, status = 200) => { res.writeHead(status, json); res.end(JSON.stringify(o)); };
        if (req.method === 'POST') urls.push(req.url);
        if (req.url === '/api/v1/models') return answer({ models: [m] });
        if (req.url === '/api/v1/models/unload') { m.loaded_instances = []; return answer({ instance_id: 'here' }); }
        if (req.url === '/api/v1/chat') { m.loaded_instances = [{ id: 'here', config: { context_length: JSON.parse(text).context_length } }]; return answer({ model_instance_id: 'here', output: [] }); }
        if (req.url === '/v1/chat/completions') return answer({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: kind === 'page' ? '<!doctype html><html><head><title>Two</title></head><body><p>2</p></body></html>' : `NAME: Two\nABOUT: Counts\n\`\`\`js\n${code}\n\`\`\`` } }] });
        answer({}, 404);
      });
    });
    await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
    const b = await ownBridge({ PROVIDER: 'lmstudio', LLM_URL: `http://127.0.0.1:${server.address().port}/v1`, BUILD_PROVIDER: 'openai', OPENAI_API_KEY: 'sk-test', OPENAI_BASE_URL: 'http://127.0.0.1:9/v1' });
    try {
      let id = 'a'.repeat(12);
      if (kind === 'page') { fs.mkdirSync(path.join(b.home, 'apps'), { recursive: true }); fs.writeFileSync(path.join(b.home, 'apps', `${id}.json`), JSON.stringify({ name: 'One', request: 'one', model: 'x', stays: true })); fs.writeFileSync(path.join(b.home, 'apps', `${id}.html`), '<p>1</p>'); }
      else id = makeGlassStore(path.join(b.home, 'apps'), { included: path.join(b.home, 'none') }).save('', { kind: 'glasses', name: 'One', about: '', uses: [], stays: true }, code);
      const r = kind === 'page' ? await b.ask('POST', `apps/${id}/change`, { request: 'bigger', stays: false, since: Date.now() + 1 }) : await b.ask('POST', 'pc/own-apps-change', { id, request: 'bigger', stays: false, since: Date.now() + 1 });
      assert.equal(r.status, 200, JSON.stringify(r));
      await until('the change', () => urls.includes('/v1/chat/completions'), 20000);
      assert.deepEqual(urls.slice(0, 3), ['/api/v1/models/unload', '/api/v1/chat', '/v1/chat/completions'], `${kind}: loaded again first`); assert.equal(m.loaded_instances[0].config.context_length, 16384);
    } finally { await b.stop(); server.closeAllConnections(); await new Promise((r) => { server.close(r); }); }
  };
  await Promise.all(['page', 'glasses'].map(one));
});

test('a computer too small for any model is offered no download, and told what works instead', async () => {
  const l = smallLm(), at = await l.on();
  const b = await ownBridge({ LLM_URL: `http://127.0.0.1:${at}/v1` }, { memory: 4 * GB, free: 100 * GB });
  try {
    const h = (await b.ask('GET', 'health')).json, v = await b.view();
    assert.equal(h.llm.code, 'no model');
    assert.match(h.llm.error, /too little memory[^]*ChatGPT or Claude/);
    assert.doesNotMatch(h.llm.error, /download/);
    assert.equal(v.suggestion, null, 'nothing that cannot run is offered');
    assert.equal((await b.ask('POST', 'lmstudio/download', {})).status, 409);
    assert.deepEqual(l.asked, [], 'and nothing is fetched');
  } finally { await l.off(); await b.stop(); }
});

test('the smallest size the words go by is the smallest model offered', () => {
  const least = SUGGESTIONS[0].gb * 1e9;
  assert.throws(() => pickModel({ native: { models: [] }, memory: least / 0.8 }), /has no chat model yet/);
  assert.throws(() => pickModel({ native: { models: [] }, memory: least / 0.8 - 1e7 }), /too little memory/);
});
