// The computer's screens: what can be read does not wait for a slow LM Studio, LM Studio is not asked
// twice for the same list, and a screen nobody sees stops asking. Nothing here depends on how fast
// this computer is.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { openAiCompatible } from '../providers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
const part = (from, to) => { const a = panel.indexOf(from), b = panel.indexOf(to, a); assert.ok(a >= 0 && b > a, `panel.js should hold ${from} and ${to}`); return panel.slice(a, b); };
const AsyncFunction = (async () => {}).constructor;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const MODELS = { models: [{ type: 'llm', key: 'stand-in', display_name: 'Stand-in', loaded_instances: [{ id: 'stand-in', config: { context_length: 16384 } }], max_context_length: 32768 }] };

async function standIn(t, answer) {
  const seen = [], open = new Set();                                       // open: the questions nobody has given up yet
  const server = http.createServer((req, res) => { seen.push(req.url); open.add(res); res.on('close', () => open.delete(res)); answer(res); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { url: `http://127.0.0.1:${server.address().port}/v1`, seen, open };
}
const list = (res) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(MODELS)); };

test("one look at what LM Studio is doing asks it for its list once", async (t) => {
  const lm = await standIn(t, list);
  for (const apiKey of ['', 'token']) {
    lm.seen.length = 0;
    const seen = await openAiCompatible({ name: 'LM Studio', cloud: false, url: lm.url, apiKey }).look();
    assert.equal(seen.model.id, 'stand-in');
    assert.deepEqual(lm.seen, ['/api/v1/models']);
  }
});

// once the file ROOM is there, the 300 ms a first look waits for LM Studio are 20 s: an answer that comes at once is in time on a busy
// computer too, and a look that does not wait at all is still seen
const MORE_ROOM = "import fs from 'node:fs'; const wait = setTimeout; globalThis.setTimeout = (f, ms, ...more) => wait(f, ms === 300 && fs.existsSync(process.env.ROOM) ? 20000 : ms, ...more);";

test('the first look at Settings does not wait for a silent LM Studio, and the list is asked for separately', async (t) => {
  let held = true;
  const lm = await standIn(t, (res) => { if (!held) list(res); });          // silent: it takes the request and says nothing
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-screens-'));
  const port = await freePort(), room = path.join(dir, 'room');
  const child = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(MORE_ROOM)}`, 'server.mjs'], { cwd: path.join(here, '..'), stdio: 'ignore', env: cleanEnv({ ROOM: room, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), PORT: String(port), BRIDGE_TOKEN: 'k'.repeat(32), OPEN_BROWSER: '0', START_LM_STUDIO: '0', LLM_URL: lm.url, STT_CMD: 'echo' }) });
  t.after(async () => { await stopped(child); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${port}/k/${'k'.repeat(32)}/`;
  for (let i = 0; !await fetch(base).then((r) => r.ok, () => false); i++) { assert.ok(i < 3000 && child.exitCode === null, 'the bridge started'); await sleep(20); }
  const quick = await (await fetch(`${base}settings?quick=1`)).json();
  assert.equal(quick.models, null, 'answered before the list was there');
  assert.equal(quick.provider, 'lmstudio');
  // Home: what the settings say is told at once, and the model is said to be unknown, not missing
  // two questions are open there: one from the start, one from the settings. The second can come late on a busy computer
  for (let i = 0; lm.seen.length < 2; i++) { assert.ok(i < 1500, 'LM Studio was asked twice'); await sleep(20); }
  // the questions above end, sooner than after their five seconds, and none comes after them
  for (let still = 0; still < 5; still = lm.open.size ? 0 : still + 1) { for (const res of lm.open) res.destroy(); await sleep(40); }
  lm.seen.length = 0;
  const soon = await (await fetch(`${base}health?quick=1`)).json();
  assert.deepEqual([soon.llm.checking, soon.llm.ok, soon.llm.error, soon.llm.cloud, soon.llm.at, soon.stt.ok], [true, false, undefined, false, 'here', true]);
  const looked = fetch(`${base}health`).then((r) => r.json());
  assert.equal((await looked).llm.ok, false);
  assert.equal(lm.seen.length, 1, 'the look that follows takes the question over: LM Studio is asked once');
  held = false; fs.writeFileSync(room, '');
  const known = await (await fetch(`${base}health?quick=1`)).json();
  assert.deepEqual([known.llm.checking, known.llm.ok, known.llm.model], [undefined, true, 'stand-in'], 'a model that answers at once is told at once');
  const whole = await (await fetch(`${base}settings`)).json();
  assert.deepEqual(whole.models.map((m) => m.id), ['stand-in']);
  assert.deepEqual((await (await fetch(`${base}settings?quick=1`)).json()).models.map((m) => m.id), ['stand-in'], 'a list that comes at once is sent at once');
});

// a speech model that takes as long to open as it likes: here, for ever
const NEVER_OPENS = `export async function load(url, context, next) {
  const got = await next(url, context);
  if (!url.endsWith('/bridge/speech.mjs')) return got;
  const source = String(got.source).replace(/export const modelHere = /, 'export const modelHere = () => true; const unused = ').replace(/export async function openModel\\([^)]*\\) \\{/, '$& await new Promise(() => {});');
  return { ...got, source };
}`;

test('the first look does not wait for a speech model still being opened, and does not say it is ready', async (t) => {
  const lm = await standIn(t, list);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-screens-'));
  const port = await freePort();
  const hook = `import { register } from 'node:module'; register(${JSON.stringify(`data:text/javascript,${encodeURIComponent(NEVER_OPENS)}`)});`;
  const child = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(hook)}`, 'server.mjs'], { cwd: path.join(here, '..'), stdio: 'ignore', env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), PORT: String(port), BRIDGE_TOKEN: 'k'.repeat(32), OPEN_BROWSER: '0', START_LM_STUDIO: '0', LLM_URL: lm.url, BETTER_HEARING: '1' }) });
  t.after(async () => { await stopped(child); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${port}/k/${'k'.repeat(32)}/`;
  for (let i = 0; !await fetch(base).then((r) => r.ok, () => false); i++) { assert.ok(i < 3000 && child.exitCode === null, 'the bridge started'); await sleep(20); }
  const soon = await (await fetch(`${base}health?quick=1`, { signal: AbortSignal.timeout(30000) })).json();
  assert.deepEqual([soon.ok, soon.stt.checking, soon.stt.ok, soon.stt.error], [false, true, false, undefined]);
});

test('the screen draws the settings at once and the list of models when it comes, keeping what is chosen', async () => {
  const pick = { value: 'chosen' }, help = { hidden: false }, drawn = [], asked = [];
  let release;
  const call = (route) => { asked.push(route); return route === 'settings' ? new Promise((r) => { release = r; }) : Promise.resolve({ models: null }); };
  const code = part('async function loadSettings(', '/** Another window saved');
  const load = new Function('call', 'drawSettings', 'drawModels', '$', 'note', `let settings = null, dirty = false; ${code}; return loadSettings;`)(
    call, () => drawn.push('all'), () => { drawn.push('models'); pick.value = ''; }, (id) => ({ 'model-pick': pick, 'model-help': help }[id]), () => {});
  const done = load();
  await sleep(0);
  assert.deepEqual([asked, drawn, help.hidden], [['settings?quick=1', 'settings'], ['all'], true], 'drawn before the list, which is not said to be empty');
  release({ models: [{ id: 'chosen' }] });
  await done;
  assert.deepEqual([drawn, pick.value], [['all', 'models'], 'chosen']);
});

test('Home says what it knows before a silent LM Studio has answered the second question', async () => {
  const run = async (llm) => {
    const drawn = [];
    const code = part('async function refreshHealth(', '// ---- LM Studio: what CanUEven');
    const refresh = new Function('call', 'drawStatus', 'refreshLm', '$', `let health = null, lm = null, askedHealth = false, away = false, silent = false; ${code}; return refreshHealth;`)(
      async () => ({ ok: false, llm }), () => drawn.push('drawn'), () => new Promise(() => {}), () => ({ hidden: true }));
    refresh();
    await sleep(0);
    return drawn.length;
  };
  assert.equal(await run({ ok: false, cloud: false, error: 'The model took too long to answer.' }), 1);
  assert.equal(await run({ ok: false, cloud: false, code: 'unreachable' }), 0, 'there may be a choice to offer instead, which only the second answer knows');
});

test('a page nobody sees stops asking while all is well, asks seldom while something is missing, and asks at once when seen again', async () => {
  let now = 0;
  const timers = [], listeners = [], document = { hidden: false, addEventListener: (type, fn) => listeners.push(fn) };
  const later = (fn, ms) => { const timer = { at: now + ms, fn }; timers.push(timer); return timer; };
  const cancel = (timer) => { const i = timers.indexOf(timer); if (i >= 0) timers.splice(i, 1); };
  const runs = { pc: 0, health: 0, apps: 0 };
  let health = { ok: true, llm: { loaded: true } };
  const was = globalThis.document;
  globalThis.document = document;
  try {
    const start = panel.slice(panel.indexOf('// ---- start'));
    const code = part('const every = ', 'every(3000');
    const calls = start.slice(start.indexOf('every(3000'));
    const stubs = { refreshPc: async () => { runs.pc++; }, refreshHealth: async () => { runs.health++; }, refreshApps: async () => { runs.apps++; }, $: () => ({ hidden: false }), watching: '', ownApps: null, setTimeout: later, clearTimeout: cancel, performance: { now: () => now }, get: () => health };
    await new AsyncFunction(...Object.keys(stubs), `${code.replace(/health\?\.ok/, 'get()?.ok').replace(/health\.llm/, 'get().llm')}\n${calls}`)(...Object.values(stubs));
    const runUntil = async (end) => {
      for (;;) {
        await new Promise((r) => setImmediate(r));
        timers.sort((a, b) => a.at - b.at);
        if (!timers.length || timers[0].at > end) break;
        const t = timers.shift();
        now = t.at;
        t.fn();
      }
      now = end;
    };
    const see = async (hidden) => { document.hidden = hidden; for (const fn of listeners) fn(); await new Promise((r) => setImmediate(r)); };
    await runUntil(60000);
    assert.ok(runs.pc >= 19 && runs.health >= 9 && runs.apps >= 23, JSON.stringify(runs));
    await see(true);
    let before = { ...runs };
    await runUntil(3600000 + 60000);
    assert.deepEqual(runs, before, 'an hour unseen, all well: nothing');
    await see(false);
    assert.deepEqual(runs, { pc: before.pc + 1, health: before.health + 1, apps: before.apps + 1 }, 'once each, at once');
    health = { ok: false, llm: {} };
    await see(true);
    before = { ...runs };
    await runUntil(now + 3600000);
    assert.ok(runs.health - before.health >= 100 && runs.health - before.health <= 125, `${runs.health - before.health} in an hour`);
    assert.equal(runs.apps, before.apps);
  } finally { globalThis.document = was; }
});

test('Home says where questions go and what it waits for while LM Studio has not answered yet, and nothing about the model', async () => {
  const drawn = [], asked = [], said = [];
  const code = part('async function refreshHealth(', '// ---- LM Studio: what CanUEven');
  const soon = { ok: false, llm: { checking: true, ok: false }, stt: { ok: true } };
  const refresh = new Function('call', 'drawStatus', 'refreshLm', '$', 'drawPrivacy', 'news', `let health = null, lm = null, pc = {}, askedHealth = false; ${code}; return refreshHealth;`)(
    (route) => { asked.push(route); return route === 'health?quick=1' ? Promise.resolve(soon) : new Promise(() => {}); },
    () => drawn.push('all'), async () => {}, (id) => ({ id, hidden: true }), () => drawn.push('privacy'), (el, text) => said.push([el.id, text]));
  refresh();
  await sleep(0);
  assert.deepEqual([asked, drawn], [['health?quick=1', 'health'], ['privacy']]);
  assert.deepEqual(said, [['headline', 'Looking for LM Studio...']]);
  // a company's model: it is the company that is waited for, not LM Studio
  soon.llm = { checking: true, ok: false, cloud: true, provider: 'Anthropic' }; said.length = 0;
  new Function('call', 'drawStatus', 'refreshLm', '$', 'drawPrivacy', 'news', `let health = null, lm = null, pc = null, askedHealth = false; ${code}; return refreshHealth;`)(
    (route) => (route === 'health?quick=1' ? Promise.resolve(soon) : new Promise(() => {})), () => {}, async () => {}, (id) => ({ id }), () => {}, (el, text) => said.push([el.id, text]))();
  await sleep(0);
  assert.deepEqual(said, [['headline', 'Checking with Anthropic...']]);
});
