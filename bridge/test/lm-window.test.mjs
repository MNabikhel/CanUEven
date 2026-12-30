// LM Studio is opened with its window, and only then asked for its server. The rule under check: lms is never asked for the
// server before it can see LM Studio, because it would start a second, hidden one. LM Studio and lms are stand-ins:
// small programs in a made-up home folder with spaces in its name. The real LM Studio on this computer is never touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, stillRunning } from './helpers.mjs';
import { readLog, watchEnv } from './fixtures/watch.mjs';
import { lmStudioProgram } from '../lmstudio.mjs';
import { settingsChanges, settingsView } from '../settings.mjs';
import { freePort } from './fixtures/port.mjs';

const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, check, ms = 15000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(40)) { const got = await check(); if (got) return got; } assert.fail(`not in time: ${what}`); };
const scripts = { skip: process.platform === 'win32' && 'the stand-ins for LM Studio and lms are shell scripts' };

// The stand-ins share a folder: "log" (what was started and asked, in order), "up" (LM Studio can be seen now, its pid), "serve" (the port wanted),
// "ended" (a line for each lms that is done).
const APP = `import fs from 'node:fs'; import http from 'node:http';
const [dir, asks] = process.argv.slice(2), asked = () => fs.readFileSync(dir + '/log', 'utf8').split('\\n').filter((l) => l.startsWith('lms ')).length; process.on('SIGHUP', () => {});
fs.writeFileSync(dir + '/env.json', JSON.stringify({ ...process.env, cwd: process.cwd() })); fs.appendFileSync(dir + '/log', 'opened ' + process.pid + '\\n');
const coming = setInterval(() => { if (asked() < Number(asks)) return; clearInterval(coming); fs.writeFileSync(dir + '/up', String(process.pid)); }, 30);
const look = setInterval(() => { let port; try { port = Number(fs.readFileSync(dir + '/serve', 'utf8')); } catch { return; } if (!port) return; clearInterval(look);
  http.createServer((q, r) => { r.setHeader('Content-Type', 'application/json'); r.end('{"data":[],"models":[]}'); }).listen(port, '127.0.0.1'); }, 30);
setTimeout(() => process.exit(9), 60000);`;
const LMS = `import fs from 'node:fs';
const [dir, old, ...args] = process.argv.slice(2), asked = args.join(' '), up = fs.existsSync(dir + '/up');
fs.appendFileSync(dir + '/log', 'lms ' + asked + '\\n'); process.on('exit', () => fs.appendFileSync(dir + '/ended', '.'));
if (asked === 'daemon status --json') { if (old === 'old') { console.log('error: Not a valid subcommand name'); process.exit(1); } console.log(JSON.stringify(up ? { status: 'running', pid: 1, isDaemon: false } : { status: 'not-running' })); process.exit(0); }
if (!up) { fs.appendFileSync(dir + '/log', 'HIDDEN\\n'); console.log('Error: started hidden'); process.exit(1); }
fs.writeFileSync(dir + '/new', args.at(-1)); fs.renameSync(dir + '/new', dir + '/serve'); setTimeout(() => process.exit(0), 200);`;

/** A computer with LM Studio on it. asks: a slow LM Studio, lms can see it only after it was asked so many times. */
function computer(t, { asks = 0, old = false, mode = 0o755, body = '', lms = 0o755 } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven lm window ')), dir = path.join(home, 'notes');
  const program = path.join(home, 'My Programs', 'LM Studio', 'LM Studio'), bin = path.join(home, '.lmstudio', 'bin');
  for (const d of [dir, path.dirname(program), bin]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(home, 'app.mjs'), APP); fs.writeFileSync(path.join(home, 'lms.mjs'), LMS);
  fs.writeFileSync(program, `#!/bin/sh\n${body || `exec "${process.execPath}" "${home}/app.mjs" "${dir}" ${asks}`}\n`, { mode });
  fs.writeFileSync(path.join(bin, 'lms'), `#!/bin/sh\nexec "${process.execPath}" "${home}/lms.mjs" "${dir}" ${old ? 'old' : 'new'} "$@"\n`, { mode: lms });
  const log = () => { try { return fs.readFileSync(path.join(dir, 'log'), 'utf8').trim().split('\n'); } catch { return []; } };
  const pids = () => log().filter((l) => l.startsWith('opened ')).map((l) => Number(l.slice(7)));
  t.after(() => { for (const pid of pids()) try { process.kill(pid, 'SIGKILL'); } catch { /* it has ended */ } fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
  const ended = () => { try { return fs.readFileSync(path.join(dir, 'ended'), 'utf8').length; } catch { return 0; } };
  return { home, dir, program, log, pids, ended, noStatus: () => log().filter((l) => !l.endsWith('status --json')).map((l) => l.replace(/^opened .*/, 'opened')),
    env: (extra = {}) => cleanEnv({ HOME: home, USERPROFILE: home, PATH: home, Path: undefined, LM_STUDIO_PROGRAM: program, LC_ALL: 'C', LANG: 'en_US.UTF-8', LANGUAGE: undefined, ...extra }) };
}
/** Ends a program and all that is still in its group, and waits until it is gone. */
const ender = (child) => { const gone = new Promise((r) => { child.once('exit', r); }); return () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* it has ended */ } return gone; }; };
// The pauses between two looks (over 0.5 s, up to 2 s) are over at once. The one of 0.5 s is real: it is the time LM Studio's server has to answer. For the others, and the clock is moved by as much: a wait is as long as ever by the clock CanUEven reads.
const QUICK = `{ const wait = setTimeout, now = Date.now; let ahead = 0; Date.now = () => now() + ahead;
  globalThis.setTimeout = (f, ms, ...args) => (ms > 500 && ms <= 2000 ? wait(() => { ahead += ms; f(...args); }, 1) : wait(f, ms, ...args)); }`;
/** startLmStudio in a node of its own, with QUICK; it stays until the check ends it. took: how long, by its clock. */
async function start(t, pc, port, { env = {}, options = {}, times = 1, code = '' } = {}) {
  const child = spawn(process.execPath, ['--input-type=module', '-e', `${QUICK} ${code} const from = Date.now();
    const { startLmStudio } = await import(${JSON.stringify(pathToFileURL(path.join(bridge, 'lmstudio.mjs')).href)});
    const all = Array.from({ length: ${times} }, () => startLmStudio('http://127.0.0.1:${port}/v1', ${JSON.stringify(options)}));
    const answer = await all[0]; console.log('\\nANSWER ' + JSON.stringify({ ...answer, took: Date.now() - from })); setInterval(() => {}, 1000);`], { env: pc.env(env), detached: true });
  let said = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { said += d; });
  const end = ender(child); t.after(end);
  const answer = await until('an answer', () => /ANSWER (.*)\n/.exec(said)?.[1], 40000).catch((e) => { throw new Error(`${e.message}\n${said}\n${pc.log().join('\n')}`); });
  return { ...JSON.parse(answer), said: said.replace(/\nANSWER .*\n/, ''), end };
}

test('where LM Studio puts its program, on Windows, a Mac and Linux, and the line that names another place', () => {
  const at = (platform, { LM_STUDIO_PROGRAM: named = '', ...system }, ...found) => lmStudioProgram({ named, platform, home: platform === 'win32' ? 'C:\\Users\\Ann Lee' : '/home/ann lee', system, there: (p) => found.includes(p) });
  const win = { LOCALAPPDATA: 'C:\\Users\\Ann Lee\\AppData\\Local', ProgramFiles: 'C:\\Program Files' };
  for (const p of ['C:\\Users\\Ann Lee\\AppData\\Local\\Programs\\LM Studio\\LM Studio.exe', 'C:\\Program Files\\LM Studio\\LM Studio.exe', 'C:\\Users\\Ann Lee\\AppData\\Local\\LM-Studio\\LM Studio.exe']) assert.equal(at('win32', win, p), p);
  assert.equal(at('win32', win, 'C:\\Users\\Ann Lee\\AppData\\Local\\Programs\\LM Studio'), '', 'the folder alone is no program');
  assert.equal(at('win32', {}), ''); assert.equal(at('win32', win), '');
  const own = 'D:\\My Programs\\LM Studio\\LM Studio.exe', usual = 'C:\\Program Files\\LM Studio\\LM Studio.exe';
  assert.equal(at('win32', { ...win, LM_STUDIO_PROGRAM: own }, own, usual), own); assert.equal(at('win32', { ...win, LM_STUDIO_PROGRAM: own }, usual), usual, 'it is not there any more');
  assert.equal(at('win32', { LM_STUDIO_PROGRAM: 'LM Studio.exe' }, 'LM Studio.exe'), '', 'only a whole path: nothing is looked up on PATH');
  assert.equal(at('darwin', {}, '/Applications/LM Studio.app'), '/Applications/LM Studio.app'); assert.equal(at('darwin', {}, '/home/ann lee/Applications/LM Studio.app'), '/home/ann lee/Applications/LM Studio.app');
  assert.equal(at('linux', {}, '/usr/bin/lm-studio'), '/usr/bin/lm-studio'); assert.equal(at('linux', { LM_STUDIO_PROGRAM: '/x y/LM Studio.AppImage' }, '/x y/LM Studio.AppImage'), '/x y/LM Studio.AppImage');
});

test('how the program is started, on every system: with its window, on its own, in its own folder', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven lm how ')), program = path.join(home, 'LM Studio.exe'); fs.writeFileSync(program, '');
  fs.mkdirSync(path.join(home, '.lmstudio', 'bin'), { recursive: true }); for (const f of ['lms', 'lms.exe']) fs.writeFileSync(path.join(home, '.lmstudio', 'bin', f), '');
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const child = spawn(process.execPath, ['--input-type=module', '-e', `import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module'; import { EventEmitter } from 'node:events';
    const ran = []; cp.spawn = (file, args, options) => { ran.push({ file, args, options }); const c = new EventEmitter(); c.unref = () => { ran.at(-1).left = true; }; setImmediate(() => c.emit('error', Object.assign(new Error('x'), { code: 'ENOENT' }))); return c; };
    syncBuiltinESMExports();
    const { startLmStudio } = await import(${JSON.stringify(pathToFileURL(path.join(bridge, 'lmstudio.mjs')).href)}); await startLmStudio('http://127.0.0.1:${await freePort()}/v1'); console.log(JSON.stringify(ran)); process.exit(0);`],
  { env: cleanEnv({ HOME: home, USERPROFILE: home, LM_STUDIO_PROGRAM: program, OPENAI_API_KEY: 'made-up', NODE_OPTIONS: '--no-warnings', ELECTRON_RUN_AS_NODE: '1' }) });
  let out = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
  await new Promise((r) => child.on('close', r));
  const ran = JSON.parse(out), it = ran.find((r) => r.file === program);
  assert.ok(it, out); assert.deepEqual(it.args, [], 'nothing is asked of it, above all not to run hidden');
  assert.equal(it.options.detached, true); assert.equal(it.options.stdio, 'ignore'); assert.equal(it.options.cwd, home);
  assert.ok(!it.options.windowsHide, 'Windows would hide its first window'); assert.ok(!it.options.shell);
  for (const name of ['OPENAI_API_KEY', 'NODE_OPTIONS', 'ELECTRON_RUN_AS_NODE']) assert.ok(!(name in it.options.env), name);
});

test('a slow LM Studio is opened once, asked for its server only when it is up, gets no keys, and stays when CanUEven ends', scripts, async (t) => {
  const pc = computer(t, { asks: 3 }), port = await freePort();
  const r = await start(t, pc, port, { times: 2, env: { BRIDGE_TOKEN: 'made-up-1', LLM_API_KEY: 'made-up-2', ANTHROPIC_API_KEY: 'made-up-3', KEPT_NOTE: 'kept' } });
  assert.equal(r.running, true, r.why);
  assert.deepEqual(pc.noStatus(), ['opened', `lms server start --port ${port}`], 'two requests, one LM Studio, and lms after it was up');
  assert.equal(r.said.trim(), 'Opening LM Studio. You can minimise its window. If you close it, the answers can stop.');
  const env = JSON.parse(fs.readFileSync(path.join(pc.dir, 'env.json'), 'utf8'));
  assert.equal(env.KEPT_NOTE, 'kept'); assert.equal(fs.realpathSync(env.cwd), fs.realpathSync(path.dirname(pc.program)));
  assert.doesNotMatch(JSON.stringify(env), /made-up-/);
  await r.end();                                                           // the whole group, as a closed terminal does
  assert.equal((await fetch(`http://127.0.0.1:${port}/v1/models`)).status, 200, 'LM Studio lives on: one that was ended too answers nothing any more');
  assert.ok(stillRunning(pc.pids()[0]));
  // started again: its server answers, so nothing is opened and lms is not asked anything
  const before = pc.log().length; assert.equal((await start(t, pc, port)).running, true); assert.equal(pc.log().length, before);
});

test('an LM Studio that is open already is not opened again; one the person opened a moment ago is waited for', scripts, async (t) => {
  const [open, soon] = [computer(t), computer(t, { asks: 3 })], ports = [await freePort(), await freePort()];
  for (const pc of [open, soon]) spawn(pc.program, [], { stdio: 'ignore', detached: true }).unref();
  await until('both being started', () => open.pids().length && soon.pids().length && fs.existsSync(path.join(open.dir, 'up')));
  const [a, b] = await Promise.all([start(t, open, ports[0]), start(t, soon, ports[1], { options: { settleMs: 20000 } })]);
  assert.equal(a.running, true, a.why); assert.deepEqual(open.noStatus(), ['opened', `lms server start --port ${ports[0]}`]);
  assert.equal(b.running, true, b.why); assert.deepEqual(soon.noStatus(), ['opened', `lms server start --port ${ports[1]}`]);
  assert.match(a.said.trim(), /^LM Studio was already running, so CanUEven did not open it\. If you do not see its window: [^\n]*, then press "Start LM Studio's server" on CanUEven's Home screen\.$/, 'it could be hidden: the way out is said, once');
  assert.equal(b.said.trim(), '', 'Home looks by itself every now and then, and says nothing');
});

// the behaviour differs by system, so each is named here, whichever computer runs the check
const as = (platform) => `Object.defineProperty(process, 'platform', { value: '${platform}' });`;
test('a program that is not there, or fails on Linux: lms is asked as before', scripts, async (t) => {
  const gone = computer(t), fails = computer(t, { body: 'exit 3' }); fs.rmSync(gone.program);
  const got = await Promise.all([gone, fails].map(async (pc) => start(t, pc, await freePort(), { code: as('linux') })));
  got.forEach((r, i) => { const pc = [gone, fails][i]; assert.equal(pc.noStatus().filter((l) => l.startsWith('lms server start')).length, 1, pc.log().join('\n')); assert.match(r.why, /it said: Error: started hidden/); });
  assert.equal(got[0].said.trim(), 'LM Studio is not in its usual folder, so it starts without its window. To see its window, open LM Studio yourself before CanUEven.'); assert.equal(got[1].said.includes('usual folder'), false);
});
test('a program that ends with a fault on a Mac: no hidden one is started behind the person\'s back', scripts, async (t) => {
  const pc = computer(t, { body: 'exit 3' }), r = await start(t, pc, await freePort(), { code: as('darwin'), options: { waitMs: 5000 } });
  assert.deepEqual(pc.noStatus(), []); assert.equal(r.running, false); assert.ok(r.why); assert.match(r.said, /Opening LM Studio/);
});

test('a program this computer refuses is said, and LM Studio is not started another way, hidden', scripts, async (t) => {
  const pc = computer(t, { mode: 0o644 }), r = await start(t, pc, await freePort());
  assert.deepEqual(pc.noStatus(), []); assert.equal(r.running, false);
  assert.match(r.why, /^This computer did not let CanUEven open LM Studio\. A security setting may block it\. Open LM Studio yourself/);
  assert.doesNotMatch(r.said + r.why, /EACCES|My Programs/);
  // what Windows says of a policy that forbids it is no EACCES: Node.js calls it UNKNOWN
  const policy = computer(t), code = `import cp from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module'; const real = cp.spawn; cp.spawn = (file, ...rest) => { if (file === process.env.LM_STUDIO_PROGRAM) throw Object.assign(new Error('spawn UNKNOWN'), { code: 'UNKNOWN' }); return real(file, ...rest); }; syncBuiltinESMExports();`;
  const u = await start(t, policy, await freePort(), { code }); assert.deepEqual(policy.noStatus(), []); assert.match(u.why, /did not let CanUEven open LM Studio/);
});

test('an LM Studio that was never opened is not opened: the first time is the person\'s, as Home says', scripts, async (t) => {
  const pc = computer(t); fs.rmSync(path.join(pc.home, '.lmstudio'), { recursive: true });
  const r = await start(t, pc, await freePort()); assert.deepEqual(pc.log(), []); assert.equal(r.running, false); assert.doesNotMatch(r.said, /Opening LM Studio/);
});

test('an LM Studio that does not come up, or was closed meanwhile: no hidden one is started beside it', scripts, async (t) => {
  const never = computer(t, { asks: Infinity }), closed = computer(t, { body: 'exit 0' });
  const got = await Promise.all([never, closed].map(async (pc) => start(t, pc, await freePort(), { options: { waitMs: 4000 } })));
  for (const r of got) { assert.equal(r.running, false); assert.match(r.why, /may still be starting\. Wait a minute/); }
  assert.deepEqual(never.noStatus(), ['opened']); assert.deepEqual(closed.noStatus(), []);
});

test('an older lms that cannot say whether LM Studio runs: the window opens, and lms is asked after a while', scripts, async (t) => {
  const pc = computer(t, { old: true, asks: 5 }), port = await freePort(), r = await start(t, pc, port);
  assert.equal(r.running, true, r.why); assert.deepEqual(pc.noStatus(), ['opened', `lms server start --port ${port}`]); assert.ok(r.took > 14000, String(r.took));
});

test('an lms this computer refuses is said and not tried over and over', scripts, async (t) => {
  const pc = computer(t, { lms: 0o644 }), r = await start(t, pc, await freePort());
  assert.match(r.why, /did not let CanUEven run LM Studio's command-line tool/); assert.deepEqual(pc.log(), []);
});

/** CanUEven as the start files start it, up to its last line about the start. asked(): every program of LM Studio it started, noted as it starts it.
 *  settled(): each lms it started has ended, and CanUEven has answered two questions since: what it does after lms, it has done by then. */
async function whole(t, pc, extra = {}) {
  const home = fs.mkdtempSync(path.join(pc.home, 'data ')), at = await freePort(), watch = path.join(home, 'started.jsonl'), key = 'test-key-0123456789abcdefghijklmn', out = { pc, said: '' };
  const child = spawn(process.execPath, [path.join(bridge, 'start.mjs')], { detached: true, env: pc.env({ DATA_DIR: home, SETTINGS_FILE: path.join(home, 'settings.env'), PORT: String(at), HOST: '127.0.0.1',
    BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', ...watchEnv(watch), ...extra }) });
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out.said += d; });
  out.end = ender(child); t.after(out.end);
  out.asked = () => readLog(watch).filter((e) => e.did === 'start' && [e.program, ...e.args].some((w) => w.includes(pc.home) || /\blms\b/.test(w)));
  out.settled = async () => {
    await until('each lms to end', () => out.asked().filter((e) => /\blms$/.test(e.program)).length === pc.ended());
    for (let i = 0; i < 2; i++) assert.equal((await fetch(`http://127.0.0.1:${at}/k/${key}/health`)).status, 200);
  };
  await until('the bridge', () => /App screen|Leave this window open/.test(out.said), 30000).catch((e) => { throw new Error(`${e.message}\n${out.said}`); });
  return out;
}

test('the whole start: LM Studio opens and stays; nothing opens for a cloud service, when it is switched off, or for another computer; without the window as before', scripts, async (t) => {
  const run = async (extra) => { const port = await freePort(); return Object.assign(await whole(t, computer(t), { LLM_URL: `http://127.0.0.1:${port}/v1`, ...extra }), { port }); };
  const cloud = http.createServer((q, r) => { r.setHeader('Content-Type', 'application/json'); r.end('{"data":[]}'); }); await new Promise((r) => cloud.listen(0, '127.0.0.1', r)); t.after(() => cloud.close());
  const [usual, old] = await Promise.all([run({}), run({ LM_STUDIO_WINDOW: '0' })]);
  await until('its server', () => /LM Studio's server is running/.test(usual.said));
  assert.match(usual.said, /Opening LM Studio\. You can minimise/); assert.deepEqual(usual.pc.noStatus(), ['opened', `lms server start --port ${usual.port}`]);
  await usual.end(); assert.equal((await fetch(`http://127.0.0.1:${usual.port}/v1/models`)).status, 200, 'it stays open when CanUEven closes'); assert.ok(stillRunning(usual.pc.pids()[0]));
  await until('what became of lms', () => /LM Studio didn't start its server/.test(old.said));
  assert.deepEqual(old.pc.log(), [`lms server start --port ${old.port}`, 'HIDDEN'], 'exactly what it did before'); assert.doesNotMatch(old.said, /Opening LM Studio/);
  assert.equal(old.asked().length, 1, 'what is started is seen');
  const quiet = await Promise.all([run({ PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up', ANTHROPIC_BASE_URL: `http://127.0.0.1:${cloud.address().port}` }), run({ START_LM_STUDIO: '0' }), run({ LLM_URL: `http://127.0.0.2:${await freePort()}/v1` })]);
  for (const [i, r] of quiet.entries()) { await r.settled(); assert.deepEqual([r.asked(), r.pc.log()], [[], []], `nothing, ${i}`); }
});

test('LM Studio answers already when CanUEven starts: the way to its window is said, but not when it is not wanted, or when another program answers', scripts, async (t) => {
  const server = http.createServer((q, a) => { a.setHeader('Content-Type', 'application/json'); a.end('{"data":[]}'); }); await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/v1`, [runs, unwanted, other] = [computer(t), computer(t), computer(t)]; for (const pc of [runs, unwanted]) fs.writeFileSync(path.join(pc.dir, 'up'), '1');
  const [on, off, none] = await Promise.all([whole(t, runs, { LLM_URL: url }), whole(t, unwanted, { LLM_URL: url, LM_STUDIO_WINDOW: '0' }), whole(t, other, { LLM_URL: url })]), words = /LM Studio was already running/g;
  await until('the words', () => on.said.includes('LM Studio was already running')); await Promise.all([on, off, none].map((r) => r.settled()));
  assert.equal(on.said.match(words)?.length, 1, on.said); assert.doesNotMatch(off.said, words); assert.doesNotMatch(none.said, words); assert.deepEqual(other.log(), ['lms daemon status --json'], 'it was looked');
  assert.ok(![runs, unwanted, other].flatMap((pc) => pc.log()).some((l) => /^opened|server start/.test(l)), 'and nothing is started');
});

test('the setting: on unless it was switched off, and left alone while a cloud service is chosen', () => {
  assert.equal(settingsView({}).lmWindow, true); assert.equal(settingsView({ LM_STUDIO_WINDOW: '0' }).lmWindow, false);
  assert.equal(settingsChanges({ lmWindow: false }, {}).changes.LM_STUDIO_WINDOW, '0'); assert.equal(settingsChanges({ lmWindow: true }, { LM_STUDIO_WINDOW: '0' }).changes.LM_STUDIO_WINDOW, '', 'the usual choice needs no line');
  assert.ok(!('LM_STUDIO_WINDOW' in settingsChanges({ language: 'en' }, { LM_STUDIO_WINDOW: '0' }).changes));
  assert.ok(!('LM_STUDIO_WINDOW' in settingsChanges({ provider: 'openai', cloudOk: true, apiKey: 'sk-made-up', lmWindow: false }, {}).changes));
  assert.ok(!('LM_STUDIO_PROGRAM' in settingsChanges({ lmProgram: '/bin/sh', LM_STUDIO_PROGRAM: '/bin/sh' }, {}).changes), 'no page can name a program to start');
});
