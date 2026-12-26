// The start file, for real: what a person's first days with CanUEven look like on this
// computer. Not part of "npm test", because it needs the internet: it downloads Node.js, the
// app's parts and the speech model, as a first start does. GitHub runs it on Windows, on a Mac
// and on Linux (.github/workflows/checks.yml); by hand it is "node test/real-start.mjs".
//
//   0. a fresh copy, in a folder with an awkward name, on a computer without Node.js: the start
//      is ended outright while the app's parts are arriving, as when the power goes
//   1. the start file is then opened twice at once: the parts are fetched whole, by one of the
//      two, the app's screen answers, and a recording of a voice is turned into text
//   2. a second start downloads nothing
//   2b. one of the parts is cut short: the next start fetches the parts again and the screen answers
//   3. a new version is downloaded from Settings while the app runs, and the next start
//      installs it, although that replaces the start file itself
//   4. the start after that is an ordinary one again, on the new version
//   5. on Windows and a Mac: the shortcut is made, starts the app, and follows the folder to a new name
//
// GitHub's download pages are played by this program, from a scratch copy of this project with
// a higher version number. Everything happens in a temporary folder with made-up values, which
// is removed at the end. LM Studio is not here, so no question is answered.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REPO } from '../update.mjs';
import { compareParts } from '../app/parts.mjs';
import { cleanEnv } from './helpers.mjs';
import { tryShortcut } from './real-shortcut.mjs';
import { freePort } from './fixtures/port.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const windows = process.platform === 'win32';
const startFile = windows ? 'windows-start.bat' : process.platform === 'darwin' ? 'mac-start.command' : 'linux-start.sh';
const temp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'canueven-start-'));
const copy = path.join(temp, "José's Can U Even & more (copy 1)");
const inCopy = (p) => path.join(copy, ...p.split('/'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const began = Date.now();
const say = (text) => console.log(`[${String(Math.round((Date.now() - began) / 1000)).padStart(3)} s] ${text}`);

// ---- two versions of this project, packed the way GitHub packs them ------------------------
const project = path.join(temp, 'project');
const git = (...args) => execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', '-c', 'core.fileMode=false', '-c', 'user.name=check', '-c', 'user.email=check@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: project, maxBuffer: 100e6, stdio: ['ignore', 'pipe', 'inherit'] });
const commit = (message) => { git('add', '--all'); git('commit', '-q', '-m', message); return git('rev-parse', 'HEAD').toString().trim(); };
const packed = (ref) => git('archive', '--format=tar.gz', '--prefix=CanUEven-copy/', ref);
fs.mkdirSync(project);
for (const p of execFileSync('git', ['ls-files', '-z'], { cwd: root }).toString().split('\0').filter(Boolean)) {
  const from = path.join(root, p), to = path.join(project, p);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  // Git for Windows may have given text files Windows line ends; GitHub keeps Unix ones.
  const data = fs.readFileSync(from);
  fs.writeFileSync(to, data.includes(0) ? data : Buffer.from(data.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'));
}
git('init', '-q');
git('add', '--all');
git('update-index', '--chmod=+x', 'mac-start.command', 'linux-start.sh');                     // said here, because Windows does not know which files may be run
git('commit', '-q', '-m', 'this version');
const first = git('rev-parse', 'HEAD').toString().trim();

const edit = (p, change) => { const file = path.join(project, p); fs.writeFileSync(file, change(fs.readFileSync(file, 'utf8'))); };
const version = JSON.parse(fs.readFileSync(path.join(project, 'bridge', 'package.json'), 'utf8')).version;
const next = version.replace(/\d+$/, (n) => Number(n) + 1);
// "license" makes the list of parts another one, so that this update also runs npm
edit('bridge/package.json', (t) => `${JSON.stringify({ ...JSON.parse(t), version: next, license: 'UNLICENSED' }, null, 2)}\n`);
edit('bridge/package-lock.json', (t) => {
  const lock = JSON.parse(t);
  Object.assign(lock, { version: next });
  Object.assign(lock.packages[''], { version: next, license: 'UNLICENSED' });
  return `${JSON.stringify(lock, null, 2)}\n`;
});
// The start files get longer at the top, so every later line is somewhere else in the file.
edit('windows-start.bat', (t) => t.replace('@echo off\n', `@echo off\n${'rem This line is new in the next version.\n'.repeat(20)}`));
edit('mac-start.command', (t) => t.replace('#!/bin/bash\n', `#!/bin/bash\n${'# This line is new in the next version.\n'.repeat(20)}`));
edit('linux-start.sh', (t) => t.replace('#!/bin/bash\n', `#!/bin/bash\n${'# This line is new in the next version.\n'.repeat(20)}`));
const second = commit('the next version');

const gitHub = http.createServer((req, res) => {
  const [, kind, owner, name, ref, ...rest] = decodeURIComponent(req.url).split('/');
  const answer = (code, body = '') => { res.writeHead(code); res.end(body); };
  if (`${owner}/${name}` !== REPO) return answer(404);
  if (kind === 'files' && ref === 'tar.gz' && rest[0] === 'HEAD') return answer(200, packed(second));
  if (kind === 'raw' && ['HEAD', second].includes(ref)) {
    const r = spawnSync('git', ['show', `${second}:${rest.join('/')}`], { cwd: project, maxBuffer: 100e6 });
    return r.status === 0 ? answer(200, r.stdout) : answer(404);
  }
  return answer(404);
});
await new Promise((r) => gitHub.listen(0, '127.0.0.1', r));

// ---- a computer without Node.js ------------------------------------------------------------
const port = await freePort();
const home = path.join(temp, 'home'), noNode = path.join(temp, 'no-node');
fs.mkdirSync(home); fs.mkdirSync(noNode);
const env = cleanEnv({ PORT: String(port), UPDATE_TEST_SOURCE: `http://127.0.0.1:${gitHub.address().port}` });
for (const name of Object.keys(env)) if (name.toUpperCase() === 'PATH' || /^npm_/i.test(name)) delete env[name];
if (windows) {
  const system = path.join(process.env.SystemRoot, 'System32');
  env.PATH = [system, process.env.SystemRoot, path.join(system, 'Wbem'), path.join(system, 'WindowsPowerShell', 'v1.0')].join(';');
} else {
  // The start file also looks where Homebrew puts Node.js, and in nvm's folder. So a "node" that
  // does not work stands in front, and the home folder is an empty one.
  fs.writeFileSync(path.join(noNode, 'node'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  Object.assign(env, { PATH: `${noNode}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: home });
  delete env.NVM_DIR;
}

// ---- starting and closing it ---------------------------------------------------------------
let running = [];                                                         // every window that is open
/** What the start file prints, and how it ended. */
function open() {
  const child = windows ? spawn('cmd.exe', ['/d', '/c', startFile], { cwd: copy, env, stdio: ['ignore', 'pipe', 'pipe'] })
    : spawn(inCopy(startFile), [], { cwd: os.tmpdir(), env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  const app = { child, output: '', ended: null, at: Date.now() };
  running.push(app);
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (t) => { app.output += t; });
  child.once('error', (e) => { app.ended = e.message; });
  child.once('exit', (code) => { app.ended ??= `code ${code}`; });
  return app;
}
async function printed(app, what, minutes) {
  for (const until = app.at + minutes * 60000; ; await sleep(200)) {
    const found = app.output.match(what);
    if (found) return found;
    if (app.ended !== null) throw new Error(`the start file ended (${app.ended}) before it printed ${what}`);
    if (Date.now() > until) throw new Error(`the start file did not print ${what} in ${minutes} minutes`);
  }
}
const ADDRESS = /http:\/\/localhost:\d+\/k\/[^/\s]+\//;
async function start(minutes, app = open()) {
  app.base = (await printed(app, ADDRESS, minutes))[0].replace('localhost', '127.0.0.1');
  app.seconds = Math.round((Date.now() - app.at) / 1000);
  return app;
}
/** Closes every window. outright: as when the power goes, so that no program can tidy up. */
async function close({ outright = false } = {}) {
  for (const app of running.splice(0)) {
    if (windows) { if (app.ended === null) spawnSync('taskkill', ['/PID', String(app.child.pid), '/T', '/F'], { stdio: 'ignore' }); }
    else try { process.kill(-app.child.pid, outright ? 'SIGKILL' : 'SIGHUP'); } catch { /* gone already */ }   // SIGHUP: what closing the window does
  }
  for (let i = 0; i < 100; i++) {
    const taken = await new Promise((r) => { const s = net.connect(port, '127.0.0.1', () => { s.destroy(); r(true); }).once('error', () => r(false)); });
    if (!taken) return;
    await sleep(100);
  }
  throw new Error('the app still runs 10 seconds after its window was closed');
}
async function ask(app, route, data) {
  const r = await fetch(app.base + route, data === undefined ? {} : {
    method: 'POST', body: JSON.stringify(data),
    headers: { 'Content-Type': 'application/json', Origin: `http://127.0.0.1:${port}` },
  });
  const text = await r.text();
  assert.equal(r.status, 200, `${route} answered ${r.status}: ${text.slice(0, 300)}`);
  return /json/.test(r.headers.get('content-type')) ? JSON.parse(text) : text;
}
async function screenIsUp(app, wanted) {
  assert.match(await ask(app, 'panel'), /CanUEven/, "the app's screen is served");
  assert.match(await ask(app, 'panel.js'), /loadSettings/, 'and so is its script');
  assert.equal((await ask(app, 'pc')).version, wanted, 'the running version');
}

/** What could not be checked is said. Not so on GitHub's Windows: there the speech library runs with a switch
 *  that stops its reports (server.mjs), and a run counts only when a sentence was heard with it. */
function unchecked(why) {
  if (windows && process.env.GITHUB_ACTIONS) throw new Error(`${why}: on Windows a spoken sentence has to be heard`);
  return `NOT CHECKED: ${why}`;
}

/** The speech part is a program of its own for each system, so only a start on that system shows
 *  that it runs. Its model comes from another site, which can be down without a fault here. */
async function speech(app) {
  for (const until = Date.now() + 5 * 60000; Date.now() < until; await sleep(2000)) {
    const { stt } = await ask(app, 'health');
    if (stt.ok) return `speech-to-text is ready; ${await listen(app)}`;
    if (stt.loading) continue;
    const there = await fetch('https://huggingface.co/api/models/Xenova/whisper-base', { signal: AbortSignal.timeout(20000) }).then((r) => r.ok, () => false);
    if (/download failed/.test(app.output) && !there) return unchecked('speech-to-text, because huggingface.co does not answer');
    throw new Error(`speech-to-text does not start: ${stt.error}`);
  }
  return unchecked('speech-to-text, because its model was not here after 5 minutes');
}

/** A recording of a voice (a president's speech of 1961, from the samples of whisper.cpp) becomes
 *  text. This is also what shows that Linux does not need the files for graphics cards. */
async function listen(app) {
  const wav = await fetch('https://raw.githubusercontent.com/ggml-org/whisper.cpp/v1.7.4/samples/jfk.wav', { signal: AbortSignal.timeout(30000) })
    .then(async (r) => (r.ok ? Buffer.from(await r.arrayBuffer()) : null), () => null);
  if (!wav) return unchecked('a recording, because it could not be downloaded');
  const r = await fetch(`${app.base}ask-audio?stream=live`, { method: 'POST', body: wav.subarray(wav.indexOf('data') + 8), headers: { 'Content-Type': 'application/octet-stream' }, signal: AbortSignal.timeout(120000) });
  const answer = await r.text();
  assert.match(answer, /ask not what your country can do for you/i, 'the words of the recording');
  return 'a recording was turned into the right words';
}

/** Every part npm wrote down is here, and nothing of a download that broke off. */
function partsAreWhole() {
  const { packages } = JSON.parse(fs.readFileSync(inCopy('bridge/node_modules/.package-lock.json'), 'utf8'));
  assert.ok(packages['node_modules/@huggingface/transformers'], 'the speech part is among them');
  for (const name of Object.keys(packages)) JSON.parse(fs.readFileSync(inCopy(`bridge/${name}/package.json`), 'utf8'));
  assert.deepEqual(fs.readdirSync(inCopy('bridge/.local')).filter((n) => /^parts-|^npm-cache/.test(n)), []);
  if (process.platform === 'linux') assert.ok(!fs.readdirSync(inCopy('bridge/node_modules/onnxruntime-node'), { recursive: true }).some((n) => /cuda/.test(n)), 'no files for graphics cards');
}

// What belongs to the person: an update may not change a byte of it.
const OWN = ['bridge/.env', 'bridge/.bridge-token', 'bridge/.bridge-seal', 'my notes.txt'];
const own = () => Object.fromEntries(OWN.map((p) => [p, crypto.createHash('sha256').update(fs.readFileSync(inCopy(p))).digest('hex')]));

try {
  say(`${startFile} on ${os.type()} ${os.release()}, ${process.arch}`);
  fs.mkdirSync(copy);
  execFileSync('tar', ['-xzf', '-', '--strip-components', '1'], { cwd: copy, input: packed(first) });

  let app = open();
  await printed(app, /App parts: +not here yet/, 10);
  assert.match(app.output, /Node\.js: +not on this (PC|computer), fetching/, 'no Node.js was found');
  assert.ok(fs.existsSync(inCopy(windows ? 'bridge/.local/node/node.exe' : 'bridge/.local/node/bin/node')), 'the private copy of Node.js is in the folder');
  await sleep(2500);
  assert.doesNotMatch(app.output, /App parts: +downloaded/, 'it is in the middle of it');
  await close({ outright: true });
  assert.ok(!fs.existsSync(inCopy('bridge/node_modules')), 'no half parts');
  say('0. a first start was ended outright while the parts were arriving');

  const both = [open(), (await sleep(1000), open())];
  await Promise.race(both.map((one) => printed(one, ADDRESS, 12)));
  for (const one of both) for (let i = 0; !ADDRESS.test(one.output); i++) { if (i > 300) throw new Error('the second window did not go on'); await sleep(200); }
  assert.ok(both.some((one) => /another start is fetching them/.test(one.output)), 'one of the two waited');
  assert.equal(both.filter((one) => /App parts: +downloaded/.test(one.output)).length, 1, 'and the parts were fetched once');
  for (const one of both) assert.doesNotMatch(one.output, /stopped with a problem|Cannot find/);
  app = await start(1, both.find((one) => !/CanUEven is already running/.test(one.output)));
  app.seconds = Math.round((Date.now() - app.at) / 1000);
  partsAreWhole();
  assert.ok(!fs.existsSync(inCopy('bridge/node_modules/electron')), "the window's program was not fetched");
  await screenIsUp(app, version);
  say(`1. started twice at once: the parts were fetched once, and the app was up in ${app.seconds} s`);
  say(`   ${await speech(app)}`);
  await ask(app, 'settings', { provider: 'lmstudio', language: 'zh' });     // so that there is a settings file to keep
  fs.writeFileSync(inCopy('my notes.txt'), 'something the owner put in the folder');
  await close();

  app = await start(2);
  assert.match(app.output, /Node\.js: +already here/, 'Node.js is not fetched twice');
  assert.match(app.output, /App parts: +already here/, 'nor are the parts');
  await screenIsUp(app, version);
  assert.equal((await ask(app, 'settings')).language, 'zh', 'the setting was kept');
  say(`2. second start: nothing was downloaded, up in ${app.seconds} s`);

  await close();
  const looking = performance.now(), list = JSON.parse(fs.readFileSync(inCopy('bridge/.local/parts.json'), 'utf8'));
  assert.deepEqual(compareParts(inCopy('bridge/node_modules'), list, { mostMs: Infinity }), { damaged: [], gone: [] }, 'the parts are whole');
  const looked = Math.round(performance.now() - looking);
  const part = inCopy('bridge/node_modules/qrcode-generator/package.json');   // nothing of the app starts without this one
  const whole = fs.statSync(part).size;
  fs.truncateSync(part, 100);
  app = await start(12);
  assert.match(app.output, /one file is damaged or gone\.[\s\S]*App parts: +repaired\./, 'the start window says so');
  assert.equal(fs.statSync(part).size, whole, 'the part is whole again');
  assert.deepEqual(fs.readdirSync(inCopy('bridge/.local')).filter((name) => name.startsWith('parts')), ['parts.json'], 'and the damaged ones are gone');
  assert.ok(!fs.existsSync(inCopy('bridge/node_modules/electron')), "the window's program was not fetched");
  await screenIsUp(app, version);
  say(`2b. a damaged part: repaired by the next start, up in ${app.seconds} s (looking at all ${Object.keys(list.files).length} files takes ${looked} ms here)`);

  const found = await ask(app, 'update/check', {});
  assert.deepEqual([found.latest, found.newer], [next, true], 'the new version is found');
  assert.equal((await ask(app, 'update/download', {})).ready, next, 'and downloaded, every file compared');
  await screenIsUp(app, version);                                           // nothing changes while it runs
  await close();
  const before = own();
  app = await start(12);
  assert.ok(app.output.includes(`version ${next} is installed (this was ${version})`), 'the start window says what was installed');
  assert.match(app.output, /this version needs other parts/, 'and that it needed other parts');
  await screenIsUp(app, next);
  assert.deepEqual(own(), before, "the settings, the phone's key and a file of the owner's are byte for byte the same");
  const live = fs.readFileSync(inCopy(startFile), 'latin1');
  assert.match(live, /new in the next version/, 'the start file was replaced while it ran');
  if (windows) assert.doesNotMatch(live, /(^|[^\r])\n/, 'and still has its Windows line ends');
  else assert.ok(fs.statSync(inCopy(startFile)).mode & 0o100, 'and may still be run');
  assert.doesNotMatch(app.output, /is not recognized|command not found|syntax error|unexpected at this time/i, 'and nothing in it was read from the wrong place');
  say(`3. update: ${version} became ${next} at the next start, up in ${app.seconds} s`);
  await close();

  app = await start(2);
  assert.doesNotMatch(app.output, /Update:/, 'no update is left over');
  assert.match(app.output, /App parts: +already here/, 'the parts are there');
  await screenIsUp(app, next);
  say(`4. start after the update: nothing was downloaded, up in ${app.seconds} s`);
  await close();

  // Linux needs a terminal and a screen for it: by hand, with real-shortcut.mjs
  if (process.platform !== 'linux') { say('5. the shortcut'); await tryShortcut({ project: copy, temp, say: (text) => say(`   ${text}`), minutes: 4 }); }
  say('All of it worked.');
} catch (e) {
  // The address holds this copy's made-up key; it is left out all the same.
  const said = running.map((one) => one.output).join('\n---- the other window ----\n').replace(/\/k\/[^/\s]+/g, '/k/...');
  console.error(`\nFAILED: ${e.message}\n\nWhat the start window said:\n${said.slice(-6000)}`);
  process.exitCode = 1;
} finally {
  await close().catch((e) => { console.error(e.message); process.exitCode = 1; });
  gitHub.close();
  gitHub.closeAllConnections();
  try { fs.rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { console.error(`The temporary folder was not removed: ${e.message}`); }
}
