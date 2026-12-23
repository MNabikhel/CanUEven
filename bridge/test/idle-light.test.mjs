// A small computer, mostly left alone: how often files are opened for what the screens ask every few seconds
// and for each question, and how much memory the speech model keeps. Everything here is counted, nothing timed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { makeStore } from '../connectors/store.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import papers from '../features/papers.mjs';
import * as speech from '../speech.mjs';

const folder = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-idle-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
/** How often each of these functions of node:fs was called for a path that matches, while how() ran. */
function counted(t, names, matches, how) {
  const mocks = names.map((n) => t.mock.method(fs, n));
  try { how(); } finally { mocks.forEach((m) => m.mock.restore()); }
  return mocks.reduce((sum, m) => sum + m.mock.calls.filter((c) => matches(String(c.arguments[0]))).length, 0);
}

test('the file with the connections is opened once while it stays the same, and every change is seen', (t) => {
  const dir = folder(t), file = path.join(dir, 'connectors.json'), store = makeStore(dir);
  assert.deepEqual(store.read().list, []);
  store.change((d) => d.list.push({ id: 'a', name: 'One', kind: 'example', off: [] }));
  const long = new Date(Date.now() - 60_000);
  fs.utimesSync(file, long, long);                                         // written a while ago
  const opened = counted(t, ['readFileSync'], (p) => p === file, () => { for (let i = 0; i < 20; i++) assert.equal(store.read().list[0].name, 'One'); });
  assert.equal(opened, 1);
  const mine = store.read(); mine.list[0].name = 'changed by the caller'; mine.list[0].off.push('x');
  assert.deepEqual([store.read().list[0].name, store.read().list[0].off], ['One', []], 'what a caller does to its copy stays there');
  store.change((d) => { d.list[0].name = 'Two'; });
  assert.equal(store.read().list[0].name, 'Two');
  fs.writeFileSync(file, JSON.stringify({ list: [{ id: 'a', name: 'By hand, longer', kind: 'example' }] }));
  assert.equal(store.read().list[0].name, 'By hand, longer', 'a change from outside is seen too');
  fs.writeFileSync(file, '{ damaged');
  assert.throws(() => store.read(), /damaged|could not be read/);
  fs.rmSync(file);
  assert.deepEqual(store.read().list, []);
});

test('on a disk that keeps times roughly, a change of the same length just after a look is still seen', (t) => {
  const dir = folder(t), file = path.join(dir, 'connectors.json'), store = makeStore(dir);
  const write = (name) => fs.writeFileSync(file, JSON.stringify({ list: [{ id: 'a', name, kind: 'example' }] }));
  write('One');
  const rough = fs.statSync(file), stat = fs.statSync;                     // what such a disk goes on saying
  t.mock.method(fs, 'statSync', (p, o) => (p === file ? rough : stat(p, o)));
  assert.equal(store.read().list[0].name, 'One');
  write('Two');
  assert.equal(store.read().list[0].name, 'Two');
});

test('listing the apps opens the list of put-away ones once, and the apps that came along not again', (t) => {
  const own = folder(t), included = folder(t);
  for (const id of ['one', 'two', 'three', 'four']) {
    fs.mkdirSync(path.join(included, id));
    fs.writeFileSync(path.join(included, id, 'about.json'), JSON.stringify({ kind: 'glasses', name: id, about: 'x', uses: [] }));
  }
  const store = makeGlassStore(own, { included });
  const all = () => store.list().map((a) => a.name).sort();
  assert.equal(all().length, 4);
  const opened = (p) => p.endsWith('.json');
  assert.equal(counted(t, ['readFileSync'], opened, () => { all(); all(); all(); }), 3, 'hidden.json once for each list, nothing else');
  fs.writeFileSync(path.join(included, 'one', 'about.json'), JSON.stringify({ kind: 'glasses', name: 'one, newer', about: 'x', uses: [] }));
  assert.ok(all().includes('one, newer'), 'a newer file, as an update brings, is read again');
  store.remove('two');
  assert.equal(all().length, 3);
  assert.throws(() => store.get('two'));
});

test('whether there are papers is told by their names, without looking into any', (t) => {
  const dir = folder(t), ctx = { folder: dir };
  assert.equal(papers.ready(ctx), false);
  fs.mkdirSync(path.join(dir, 'papers'));
  fs.writeFileSync(path.join(dir, 'papers', 'notes.tmp'), 'x');
  assert.equal(papers.ready(ctx), false);
  for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(dir, 'papers', `${String(i).padStart(12, '0')}.txt`), '{"name":"p"}\n');
  let ready;
  assert.equal(counted(t, ['statSync', 'openSync', 'readFileSync'], (p) => p.startsWith(dir), () => { ready = papers.ready(ctx); }), 0);
  assert.equal(ready, true);
});

test('with little memory the first half of the speech model keeps no working memory, the second half does', async () => {
  const { loadSparingly } = speech;
  assert.equal(typeof loadSparingly, 'function');
  const made = [], sessions = { async create(file, options) { made.push([path.basename(file), options.enableCpuMemArena]); return {}; } };
  const ort = { InferenceSession: sessions }, create = sessions.create;
  const load = () => Promise.all(['encoder_model_quantized.onnx', 'decoder_model_merged_quantized.onnx'].map((f) => sessions.create(path.join('models', 'encoder_model', f), { executionProviders: ['cpu'] })));
  await loadSparingly(ort, load, 8 * 2 ** 30);
  await loadSparingly(ort, load, 16 * 2 ** 30);
  assert.deepEqual(made, [['encoder_model_quantized.onnx', false], ['decoder_model_merged_quantized.onnx', undefined],
    ['encoder_model_quantized.onnx', undefined], ['decoder_model_merged_quantized.onnx', undefined]]);
  assert.equal(sessions.create, create, 'put back as it was');
  await assert.rejects(loadSparingly(ort, async () => { throw new Error('no model'); }, 8 * 2 ** 30), /no model/);
  assert.equal(sessions.create, create);
});

test('while LM Studio answers, its screen does not go looking on the disk for where LM Studio is', async (t) => {
  const here = path.dirname(fileURLToPath(import.meta.url)), dir = folder(t), looks = path.join(dir, 'looks'), KEY = 'idle-light-key-0123456789abcdef';
  const lm = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(req.url === '/v1/models' ? { data: [{ id: 'm' }] } : { models: [{ type: 'llm', key: 'm', display_name: 'M', loaded_instances: [{ id: 'm', config: { context_length: 16384 } }], max_context_length: 32768 }] }));
  });
  await new Promise((r) => lm.listen(0, '127.0.0.1', r));
  t.after(() => { lm.closeAllConnections(); lm.close(); });
  const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => r(p)); }); });
  // counts every "is this file there?" for a place LM Studio could be in
  const count = `import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module';
    const there = fs.existsSync; fs.existsSync = (p) => { if (/lm-?studio|[\\\\/]lms(\\.exe)?$/i.test(String(p))) fs.appendFileSync(${JSON.stringify(looks)}, '.'); return there(p); }; syncBuiltinESMExports();`;
  const child = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(count)}`, path.join(here, '..', 'server.mjs')], { env: cleanEnv({ HOME: dir, USERPROFILE: dir, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', STT_CMD: 'x', LLM_URL: `http://127.0.0.1:${lm.address().port}/v1` }), stdio: 'ignore' });
  t.after(() => stopped(child));
  const base = `http://127.0.0.1:${port}/k/${KEY}/`;
  for (let i = 0; !await fetch(`${base}health`).then((r) => r.json()).then((h) => h.ok, () => false); i++) { assert.ok(i < 600 && child.exitCode === null, 'the bridge did not get ready'); await new Promise((r) => setTimeout(r, 50)); }
  const looked = () => { try { return fs.statSync(looks).size; } catch { return 0; } };
  const before = looked();
  for (let i = 0; i < 3; i++) assert.equal((await (await fetch(`${base}lmstudio`)).json()).server, true);
  assert.equal(looked() - before, 0);
});
