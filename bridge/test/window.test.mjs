// CanUEven opens in the web browser unless its own window is switched on in Settings. The
// window is drawn by a program (Electron) that is fetched only then. These checks cover the
// choice, and what happens on a computer that does not allow the program: one plain reason,
// no endless wait, the browser instead, and no second try at the next start.
import test, { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanEnv } from './helpers.mjs';
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import { freePort } from './fixtures/port.mjs';
import { NOTE_NAME, programOnDisk, programPath, partsHere, windowChoice, windowPlan, windowView, plainReason, fetchProgram,
  rememberNoWindow, noted, noteReason, forgetNoWindow, windowNodeProblem } from '../app/window.mjs';

const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'fake-electron', 'install.js');
// Every folder these checks make in the temp folder is removed at the end, so runs do not pile up there.
const temps = [];
const tempDir = (name) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `canueven-${name}-`)); temps.push(d); return d; };
// A folder a program still holds (Windows does not let it go at once) is left rather than failing the checks.
after(() => { for (const d of temps) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {} } });

/** A project folder of its own, with a stand-in for the fetching program among its parts. */
function folder() {
  const root = tempDir('window');
  const dir = path.join(root, 'node_modules', 'electron');
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(fixture, path.join(dir, 'install.js'));
  return { root, dir, local: path.join(root, '.local'), note: path.join(root, NOTE_NAME) };
}
const fetchAs = (f, how, more = {}) => fetchProgram({ dir: f.dir, local: f.local, env: { ...process.env, FAKE_FETCH: how, FAKE_FETCH_INTO: f.dir }, ...more });

test('nobody chose: the web browser, and nothing is fetched or said about a window', () => {
  assert.equal(windowPlan({ choice: '', noted: false, onDisk: false }), 'browser', 'a new copy never fetches the program by itself');
  assert.equal(windowPlan({ choice: '', noted: true, onDisk: false }), 'browser', 'a computer where it was blocked before stays quiet');
  assert.equal(windowPlan({ choice: '', noted: true, onDisk: true }), 'browser', 'here but not allowed to run: the browser, quietly');
  assert.equal(windowPlan({ choice: '', noted: false, onDisk: true }), 'browser', 'left here by an earlier version: still not started until it is chosen');
});

test('the window is fetched only when the owner switched it on', () => {
  assert.equal(windowPlan({ choice: '1', noted: false, onDisk: false }), 'fetch');
  assert.equal(windowPlan({ choice: '1', noted: false, onDisk: true }), 'open');
  assert.equal(windowPlan({ choice: '1', noted: true, onDisk: false }), 'browser, remembered', 'it could not be used here: not tried at every start');
  assert.equal(windowPlan({ choice: '1', noted: true, onDisk: true }), 'browser, remembered');
  for (const onDisk of [true, false]) for (const isNoted of [true, false]) {
    assert.equal(windowPlan({ choice: '0', noted: isNoted, onDisk }), 'browser', 'switched off: always the browser, even with the program here');
  }
});

test('the choice is read from the setting Settings writes, and from the earlier one', () => {
  assert.equal(windowChoice({}), '');
  assert.equal(windowChoice({ OWN_WINDOW: '1' }), '1');
  assert.equal(windowChoice({ OWN_WINDOW: '0' }), '0');
  assert.equal(windowChoice({ APP_WINDOW: '0' }), '0', 'the earlier way to ask for the browser still counts');
  assert.equal(windowChoice({ OWN_WINDOW: '1', APP_WINDOW: '0' }), '0');
  assert.equal(windowChoice({ APP_WINDOW: '1' }), '', 'that one is how the window tells the bridge it was started by it: not a choice');
  assert.equal(windowChoice({ OWN_WINDOW: 'yes' }), '');
});

test('what the Settings screen shows about the window', () => {
  assert.deepEqual(windowView({ choice: '', noted: false, onDisk: false }), { on: false, here: false, problem: '' });
  assert.deepEqual(windowView({ choice: '', noted: false, onDisk: true }), { on: false, here: true, problem: '' }, 'here from an earlier version, but not chosen: off');
  assert.deepEqual(windowView({ choice: '1', noted: false, onDisk: false }), { on: true, here: false, problem: '' });
  assert.deepEqual(windowView({ choice: '1', noted: true, onDisk: false, why: 'the download was refused (403 Forbidden), on 2026-12-17' }),
    { on: false, here: false, problem: 'the download was refused (403 Forbidden), on 2026-12-17' }, 'not in use, and the box is not ticked: ticking it is asking again');
  assert.deepEqual(windowView({ choice: '0', noted: true, onDisk: true, why: 'x' }), { on: false, here: true, problem: '' }, 'switched off: no complaint');
});

test("Settings says why the window is not fetched on a Node.js that is too old for it, while the box stays ticked", () => {
  const tooOld = windowNodeProblem({ base: bridgeDir, version: '20.17.0' });
  const view = windowView({ choice: '1', noted: false, onDisk: false, tooOld });
  assert.equal(view.on, true, 'still chosen: the start file tries again once Node.js is updated');
  assert.match(view.problem, /^it needs Node\.js 22\.12 or newer, and this computer has 20\.17\.0\. Install the current LTS version of Node\.js from https:\/\/nodejs\.org, then start CanUEven again$/);
  assert.deepEqual(windowView({ choice: '1', noted: false, onDisk: false, tooOld: windowNodeProblem({ base: bridgeDir, version: '22.12.0' }) }),
    { on: true, here: false, problem: '' }, 'new enough: nothing to say');
  assert.equal(windowView({ choice: '1', noted: false, onDisk: true, tooOld }).problem, '', 'already here: nothing is fetched, so the version does not matter');
  assert.equal(windowView({ choice: '', noted: false, onDisk: false, tooOld }).problem, '', 'not chosen: no complaint');
  assert.equal(windowView({ choice: '1', noted: true, onDisk: false, why: 'the disk is full', tooOld }).problem, 'the disk is full', 'a remembered reason comes first');
});

test('a failed download is told in one plain line, without the technical dump', () => {
  assert.equal(plainReason('HTTPError: Response code 403 (Forbidden) for https://example.invalid/e.zip\n    at FetchDownloader.download (file:///x.js:48:23)'),
    'the download was refused (403 Forbidden)');
  assert.equal(plainReason('HTTPError: Response code 407 (Proxy Authentication Required) for https://example.invalid/e.zip'), 'the download was refused (407 Proxy Authentication Required)');
  assert.match(plainReason('Error: Generated checksum for "e.zip" did not match expected checksum.'), /^what arrived was not the program/);
  assert.equal(plainReason('TypeError: fetch failed\n    at node:internal/deps/undici/undici:13510:13\n  [cause]: Error: getaddrinfo ENOTFOUND github.com'),
    'the download address could not be reached from this computer');
  assert.equal(plainReason("Error: EPERM: operation not permitted, open 'C:\\\\x\\\\electron.exe'"), 'this computer did not allow it to be saved or unpacked');
  assert.equal(plainReason('Error: ENOSPC: no space left on device, write'), 'the disk is full');
  assert.equal(plainReason('RangeError: Something nobody expected\n    at somewhere (x.js:1:1)'), 'Something nobody expected');
  assert.equal(plainReason(''), 'no reason was given');
  assert.equal(plainReason('TypeError [ERR_INVALID_ARG_TYPE]: bad'), 'bad', 'the error code in brackets goes too');
  for (const said of ['HTTPError: Response code 403 (Forbidden) for https://example.invalid/e.zip\n    at x (y.js:1:1)', 'RangeError: Odd\n    at somewhere (x.js:1:1)']) {
    assert.doesNotMatch(plainReason(said), /\n|\bat \w|https?:/, 'no stack and no address');
  }
});

test('an older Node.js that cannot run the fetching parts is named as the reason, not a folder path', () => {
  const said = plainReason('Error [ERR_REQUIRE_ESM]: require() of ES Module /x/y/index.js from /x/install.js not supported.\n    at Object.<anonymous> (/x/install.js:3:1)');
  assert.equal(said, "this computer's Node.js is too old for it");
  assert.doesNotMatch(said, /\/x\//);
});

test('the window needs the Node.js its fetching parts ask for, read from package-lock.json', () => {
  const base = tempDir('node');
  fs.writeFileSync(path.join(base, 'package-lock.json'), JSON.stringify({ packages: {
    'node_modules/electron': { engines: { node: '>= 22.12.0' } }, 'node_modules/@electron/get': { engines: { node: '>=22.12.0' } } } }));
  for (const version of ['20.17.0', '20.19.0', '22.11.0']) {
    assert.equal(windowNodeProblem({ base, version }), `it needs Node.js 22.12 or newer, and this computer has ${version}`);
  }
  for (const version of ['22.12.0', '22.23.5', '24.0.0']) assert.equal(windowNodeProblem({ base, version }), '', version);
  fs.writeFileSync(path.join(base, 'package-lock.json'), JSON.stringify({ packages: {
    'node_modules/electron': { engines: { node: '>= 22.12.0' } }, 'node_modules/@electron/get': { engines: { node: '>=24.1.0' } } } }));
  assert.equal(windowNodeProblem({ base, version: '24.0.0' }), 'it needs Node.js 24.1 or newer, and this computer has 24.0.0', 'the stricter of the two');
  const none = tempDir('node');
  assert.equal(windowNodeProblem({ base: none, version: '22.11.0' }), 'it needs Node.js 22.12 or newer, and this computer has 22.11.0', 'no lockfile: 22.12');
  assert.equal(windowNodeProblem({ base: none, version: '22.12.0' }), '');
  // and the lockfile of this project says what the check expects
  assert.equal(windowNodeProblem({ base: bridgeDir, version: '22.11.9' }), 'it needs Node.js 22.12 or newer, and this computer has 22.11.9');
});

test('a refused download: no window, a plain reason, and nothing left behind', async () => {
  const f = folder();
  const got = await fetchAs(f, 'refused');
  assert.deepEqual(got, { ok: false, why: 'the download was refused (403 Forbidden)', lasting: true });
  assert.equal(programOnDisk(f.dir), false);
  assert.deepEqual(fs.existsSync(f.local) ? fs.readdirSync(f.local) : [], [], 'the short-lived download folders are removed');
});

test('a page saying "blocked" in place of the program is not mistaken for the program', async () => {
  const got = await fetchAs(folder(), 'block page');
  assert.equal(got.ok, false);
  assert.match(got.why, /^what arrived was not the program/);
});

test('a download that never arrives is given up on, not waited for forever', async () => {
  const f = folder();
  const t0 = Date.now();
  const got = await fetchAs(f, 'stuck', { stuckMs: 400 });
  assert.deepEqual(got, { ok: false, why: 'the download stopped arriving', lasting: true });
  assert.ok(Date.now() - t0 < 5000, 'within moments of the patience given');
});

// The two slow ones take 8 to 10 seconds, in pieces 1.6 seconds apart, and the patience is 5 seconds:
// longer than any pause, shorter than the whole. With 0.4 seconds of patience and pieces 0.12
// seconds apart, one of them failed on a Windows machine of GitHub's; with 2 seconds, both fail when the
// stand-in program needs 2 seconds to start, which has been seen there. If one fails again, it says how far it got.
describe('the two slow ones, side by side', { concurrency: 2 }, () => {
test('a slow download that keeps arriving is waited for, and its progress is reported', async () => {
  const f = folder();
  const seen = [];
  const got = await fetchAs(f, 'slow', { stuckMs: 5000, onProgress: (bytes, stage) => { if (!stage) seen.push(bytes); } });
  assert.deepEqual(got, { ok: true }, `the download does not look stuck (it got as far as: ${seen})`);
  assert.equal(programPath(f.dir), path.join(f.dir, 'dist', 'electron'));
  assert.ok(seen.length >= 2 && seen.every((bytes, i) => i === 0 || bytes > seen[i - 1]), `progress grows: ${seen}`);
});

test('the count shown is the download alone, and a slow unpacking afterwards says so and is waited for', async () => {
  const f = folder();
  const seen = [];
  const got = await fetchAs(f, 'slow unpacking', { stuckMs: 5000, onProgress: (bytes, stage) => seen.push(stage || bytes) });
  assert.deepEqual(got, { ok: true }, `the unpacking does not look stuck (it got as far as: ${seen})`);
  const first = seen.indexOf('unpacking');
  assert.ok(first > 0, `the unpacking is reported after the download: ${seen}`);
  const counted = seen.slice(0, first);
  assert.ok(counted.every((bytes, i) => i === 0 || bytes >= counted[i - 1]), `the count does not go back: ${seen}`);
  assert.ok(counted.every((bytes) => bytes <= 4000), `the count is only what was downloaded (4000 bytes): ${seen}`);
  assert.ok(seen.slice(first).every((x) => x === 'unpacking'), `no count while unpacking: ${seen}`);
});
});

test('a download folder that cannot be removed yet (a virus scanner still reading it) does not stop the window', async () => {
  const f = folder();
  const rmSync = fs.rmSync;
  fs.rmSync = (target, ...rest) => {
    if (String(target).endsWith('electron-cache')) throw Object.assign(new Error(`EBUSY: resource busy or locked, rmdir '${target}'`), { code: 'EBUSY' });
    return rmSync(target, ...rest);
  };
  try {
    assert.deepEqual(await fetchAs(f, 'works'), { ok: true });
  } finally { fs.rmSync = rmSync; }
  assert.equal(programPath(f.dir), path.join(f.dir, 'dist', 'electron'));
});

test('a full disk is not remembered as "this computer does not allow it"', async () => {
  const f = folder();
  fs.writeFileSync(path.join(f.dir, 'install.js'), "console.error('Error: ENOSPC: no space left on device, write'); process.exit(1);");
  assert.deepEqual(await fetchAs(f, 'works'), { ok: false, why: 'the disk is full', lasting: false });
});

test('a Node.js too old for the fetching parts is not remembered either: after an update it is tried again', async () => {
  const f = folder();
  fs.writeFileSync(path.join(f.dir, 'install.js'), "console.error('Error [ERR_REQUIRE_ESM]: require() of ES Module /x/index.js from /x/install.js not supported.'); process.exit(1);");
  assert.deepEqual(await fetchAs(f, 'works'), { ok: false, why: "this computer's Node.js is too old for it", lasting: false });
});

test('the note says what happened and how to try again, and it is what stops further tries', () => {
  const f = folder();
  assert.equal(noted(f.note), false);
  rememberNoWindow(f.note, 'the download was refused (403 Forbidden)', new Date('2026-12-17T10:00:00Z'));
  assert.equal(noted(f.note), true);
  const text = fs.readFileSync(f.note, 'utf8');
  assert.match(text, /opens in your web browser on this computer/);
  assert.match(text, /\(2026-12-17\):\n {2}the download was refused \(403 Forbidden\)/);
  assert.match(text, /To let it try again, tick the box for the window in Settings and save, or delete\nthis file\./);
  assert.equal(noteReason(f.note), 'the download was refused (403 Forbidden), on 2026-12-17', 'Settings can say why');
  assert.equal(windowPlan({ choice: '1', noted: noted(f.note), onDisk: false }), 'browser, remembered');
  forgetNoWindow(f.note);
  assert.equal(noted(f.note), false);
  assert.equal(noteReason(f.note), '');
  assert.equal(windowPlan({ choice: '1', noted: noted(f.note), onDisk: false }), 'fetch', 'asking again lets it try once more');
  forgetNoWindow(f.note);                                                 // nothing to forget is not a problem
});

test('the parts that fetch the program count as here only when they are', () => {
  const f = folder();
  assert.equal(partsHere(f.dir), true);
  assert.equal(partsHere(path.join(f.root, 'node_modules', 'nothing')), false, 'left out of the app parts: the launcher fetches them when the window is switched on');
});

// ---- the window's guards ----------------------------------------------------------------------
// The window's own code (app/main.cjs) runs in a separate node with a stand-in for Electron
// (fixtures/electron-stub.cjs), so its state never mixes with these checks. That node starts
// the window, lets the bridge say it is ready, tries the window's doors and prints what it saw.
test('the window gives pages no access to this computer, keeps to the bridge, and opens only web links outside', () => {
  const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
  const dataDir = tempDir('guards');
  const script = `
    const { seen } = require('electron');
    const path = require('node:path'), { pathToFileURL } = require('node:url');
    require(${JSON.stringify(path.join(fixtures, '..', '..', 'app', 'main.cjs'))});
    setImmediate(() => {
      const win = seen.windows[0], wc = win.webContents;
      seen.forks[0].emit('message', { type: 'ready', screen: 'http://127.0.0.1:8787/k/x/panel' });
      const tries = ['https://a.example/', 'http://a.example/', 'file:///etc/passwd', 'javascript:alert(1)'];
      const opens = tries.map((url) => win.openHandler({ url }));
      const openedFromLinks = seen.opened.splice(0);
      const prevented = {};
      // app/... stands for that file of the window's own folder, as the file: address the window would get
      const local = (name) => { const [file, rest] = name.slice(4).split('?'); return pathToFileURL(path.join(${JSON.stringify(path.join(fixtures, '..', '..', 'app'))}, file)).href + (rest ? '?' + rest : ''); };
      for (const name of ['https://evil.example/', 'http://127.0.0.1:9999/k/x/panel', 'http://127.0.0.1:8787/k/x/settings',
        'file:///etc/passwd', 'app/main.cjs', 'app/splash.html', 'app/splash.html?x=1#y']) {
        let stopped = false;
        wc.emit('will-navigate', { preventDefault: () => { stopped = true; } }, name.startsWith('app/') ? local(name) : name);
        prevented[name] = stopped;
      }
      // a change in Settings that is not saved: the page asks to stay, and the person is asked (this stand-in says: go back)
      const { dialog } = require('electron'); const leaves = [1, 0].map((said) => { let gone = false; dialog.showMessageBoxSync = () => said; wc.emit('will-prevent-unload', { preventDefault: () => { gone = true; } }); return gone; });
      const answers = ['media', 'geolocation', 'notifications'].map((p) => { let a; seen.permissionHandler(wc, p, (v) => { a = v; }); return a; });
      console.log(JSON.stringify({ webPreferences: win.options.webPreferences, opens, openedFromLinks, openedFromNavigation: seen.opened, prevented, leaves, answers, paths: seen.paths, loaded: seen.loaded }));
    });`;
  const r = spawnSync(process.execPath, ['-r', path.join(fixtures, 'electron-preload.cjs'), '-e', script], {
    encoding: 'utf8', timeout: 30000, env: { ...process.env, DATA_DIR: dataDir },
  });
  assert.equal(r.status, 0, r.stderr);
  const facts = JSON.parse(r.stdout.trim().split('\n').at(-1));

  const { contextIsolation, nodeIntegration, sandbox } = facts.webPreferences;
  assert.deepEqual({ contextIsolation, nodeIntegration, sandbox }, { contextIsolation: true, nodeIntegration: false, sandbox: true },
    'pages in the window get no file or program access');
  for (const answer of facts.opens) assert.deepEqual(answer, { action: 'deny' }, 'no page opens a second window');
  assert.deepEqual(facts.openedFromLinks, ['https://a.example/'], 'only https links go to the normal browser: not http, files or scripts');
  assert.deepEqual(facts.prevented, {
    'https://evil.example/': true,
    'http://127.0.0.1:9999/k/x/panel': true,
    'http://127.0.0.1:8787/k/x/settings': false,
    'file:///etc/passwd': true,
    'app/main.cjs': true,
    'app/splash.html': false,
    'app/splash.html?x=1#y': false,
  }, 'the window stays on the bridge it started and on its own start page, and never shows other files of this computer');
  assert.deepEqual(facts.openedFromNavigation, ['https://evil.example/'], 'a web page it was steered to opens in the normal browser instead');
  assert.deepEqual(facts.leaves, [false, true], 'an unsaved change is left behind only when the person says so');
  assert.deepEqual(facts.answers, [false, false, false], 'camera, microphone, location and notifications are refused');
  assert.ok(facts.loaded.includes('http://127.0.0.1:8787/k/x/panel'), 'the bridge screen was shown once it was ready');
  assert.ok(facts.paths.length > 0, 'the window was told where to keep its data');
  for (const p of facts.paths) assert.ok(p.startsWith(dataDir + path.sep), `the window keeps its data inside the data folder, not ${p}`);
  assert.deepEqual(fs.readdirSync(dataDir), [], 'loading the window code writes nothing');
});

// Seen with the real program behind a logging proxy: it asked Google (redirector.gvt1.com) for a spelling
// list at the first start, and the network for a "wpad" computer where the system looks for a proxy by itself.
test('the window fetches no spelling list and looks for no proxy: both are settled before it is made', () => {
  const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
  const order = (platform) => {
    const r = spawnSync(process.execPath, ['-r', path.join(fixtures, 'electron-preload.cjs'), '-e', `
      Object.defineProperty(process, 'platform', { value: ${JSON.stringify(platform)} });
      require(${JSON.stringify(path.join(fixtures, '..', '..', 'app', 'main.cjs'))});
      setImmediate(() => console.log(JSON.stringify(require('electron').seen.order)));`], { encoding: 'utf8', timeout: 30000, env: { ...process.env, DATA_DIR: tempDir('quiet') } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').at(-1));
  };
  for (const platform of ['win32', 'linux']) assert.deepEqual(order(platform), ['switch no-proxy-server', 'ready', 'spelling []', 'window'], platform);
  assert.deepEqual(order('darwin'), ['switch no-proxy-server', 'ready', 'window'], 'a Mac checks spelling itself, with its own list');
});

// The start screen's own script, run with a stand-in page: what it shows for the line the bridge
// ended with (app/main.cjs hands it over as the problem).
async function splashSays(problem) {
  const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app', 'splash.html'), 'utf8');
  const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const els = {};
  const document = { getElementById: (id) => (els[id] ??= { textContent: '', setAttribute() {}, focus() {} }) };
  const window = { app: { onLine() {}, state: async () => ({ lines: [], problem }), retry() {}, quit() {} } };
  new Function('document', 'window', code)(document, window);
  await new Promise((r) => setImmediate(r));
  return { title: els.title.textContent, what: els.what.textContent };
}

test("the couldn't-start screen tells another copy of CanUEven apart from another program on the port", async () => {
  const copy = await splashSays('CanUEven is already running, so port 8787 is already in use.');
  assert.equal(copy.title, "CanUEven couldn't start");
  assert.match(copy.what, /Another copy seems to be running already/);
  const other = await splashSays('Another program on this computer is using the address CanUEven needs (port 8787), so it is already in use. It may be a CanUEven that was started from another folder: close its start window, then start this one again.');
  assert.equal(other.title, "CanUEven couldn't start");
  assert.match(other.what, /Another program on this computer is using the address CanUEven needs \(port 8787\)/);
  assert.match(other.what, /It may be a CanUEven that was started from another folder/);
  assert.doesNotMatch(other.what, /Another copy/, 'no copy of CanUEven is running, so none is to be closed');
  const refused = await splashSays('Refusing to start: LLM_URL is on the internet.');
  assert.equal(refused.what, 'LLM_URL is on the internet.');
});

// ---- the real launcher ------------------------------------------------------------------------
// A copy of the project with the real launcher, and a stand-in for the rest of the app, for
// the program that draws the window, and for npm. What a start prints is what a person sees.
const bridgeDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// The checks of the launcher are left out on Windows, and the report of a run there says why.
const notOnWindows = process.platform === 'win32' && 'the stand-ins for npm and the window program are shell scripts';
function project({ parts = false, program = false, settings = '', npm = 'works', needsNode = '0.0.0' } = {}) {
  const root = tempDir('launch');
  const bridge = path.join(root, 'CanUEven', 'bridge'), electron = path.join(bridge, 'node_modules', 'electron'), bin = path.join(root, 'bin');
  fs.mkdirSync(path.join(bridge, 'app'), { recursive: true });
  for (const file of ['app/launch.mjs', 'app/window.mjs', 'app/parts.mjs', 'app/again.mjs', 'update.mjs', 'proxy.mjs', 'settings.mjs', 'copilot-models.mjs', 'lib.mjs']) fs.copyFileSync(path.join(bridgeDir, file), path.join(bridge, file));
  fs.writeFileSync(path.join(bridge, 'package.json'), '{ "name": "canueven", "version": "0.5.0", "type": "module" }\n');
  fs.copyFileSync(path.join(bridgeDir, 'app', 'fetch-parts.mjs'), path.join(bridge, 'app', 'fetch-parts.mjs'));
  // what the fetching parts ask of Node.js: any version, unless a check says otherwise
  fs.writeFileSync(path.join(bridge, 'package-lock.json'), JSON.stringify({ packages: {
    'node_modules/electron': { engines: { node: `>= ${needsNode}` } }, 'node_modules/@electron/get': { engines: { node: `>=${needsNode}` } } } }));
  fs.writeFileSync(path.join(bridge, 'start.mjs'), "console.log('THE APP STARTED, FOR THE WEB BROWSER');\n");
  fs.cpSync(path.join(bridgeDir, 'node_modules', 'qrcode-generator'), path.join(bridge, 'node_modules', 'qrcode-generator'), { recursive: true });
  if (settings) fs.writeFileSync(path.join(bridge, '.env'), settings);
  if (parts || program) { fs.mkdirSync(electron, { recursive: true }); fs.copyFileSync(fixture, path.join(electron, 'install.js')); }
  if (program) {                                                          // "another copy is open and came to the front": it ends at once, with 0
    fs.mkdirSync(path.join(electron, 'dist'));                            // 'fails': it ends at once with an error, as when a security tool stops it
    fs.writeFileSync(path.join(electron, 'dist', 'electron'), `#!/bin/sh\necho started >> "${root}/program-starts.txt"\nexit ${program === 'fails' ? 1 : 0}\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(electron, 'path.txt'), 'electron');
  }
  // npm: notes how it was called, and brings all the parts, the window's too (or fails to)
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'npm'), `#!/bin/sh\necho "$@" >> "${root}/npm-calls.txt"\n${npm === 'works'
    ? `mkdir -p node_modules/electron && cp "${fixture}" node_modules/electron/install.js && echo '{}' > node_modules/electron/package.json && cp -R "${bridgeDir}/node_modules/qrcode-generator" node_modules/ && echo '{ "packages": {} }' > node_modules/.package-lock.json` : 'echo "npm error code E403" >&2; exit 1'}\n`, { mode: 0o755 });
  const start = (how = 'refused') => {
    const r = spawnSync(process.execPath, [path.join(bridge, 'app', 'launch.mjs')], {
      encoding: 'utf8', timeout: 60000,
      env: cleanEnv({ PATH: `${bin}${path.delimiter}${process.env.PATH}`, DATA_DIR: '', SETTINGS_FILE: '', PORT: '0', CANUEVEN_UPDATED: '', OWN_WINDOW: undefined, APP_WINDOW: undefined,   // PORT 0: whatever runs on this computer does not matter
        FAKE_FETCH: how, FAKE_FETCH_INTO: electron, FAKE_PROGRAM_RUNS: '1' }),
    });
    return `${r.stdout}${r.stderr}`;
  };
  const npmCalls = () => { try { return fs.readFileSync(path.join(root, 'npm-calls.txt'), 'utf8').trim().split('\n'); } catch { return []; } };
  const programStarts = () => { try { return fs.readFileSync(path.join(root, 'program-starts.txt'), 'utf8').trim().split('\n').length; } catch { return 0; } };
  return { root, bridge, electron, note: path.join(bridge, NOTE_NAME), start, npmCalls, programStarts };
}
const leftBehind = (p) => fs.readdirSync(p.bridge).filter((n) => !['app', 'node_modules', 'package.json', 'package-lock.json', 'start.mjs', 'update.mjs', 'proxy.mjs', 'settings.mjs', 'copilot-models.mjs', 'lib.mjs', '.env'].includes(n));

test('a new copy starts in the web browser: nothing is fetched for a window and nothing is said about one', { skip: notOnWindows }, () => {
  const p = project();
  const said = p.start('works');
  assert.match(said, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.doesNotMatch(said, /window|Electron|fetch|download/i, said);
  assert.deepEqual(p.npmCalls(), [], 'npm is not asked for anything');
  assert.equal(fs.existsSync(p.electron), false, 'nothing of the program is on the disk');
  assert.deepEqual(leftBehind(p), [], 'no note, no download folders');
});

test('a computer where the window was blocked by an earlier version stays quiet too', { skip: notOnWindows }, () => {
  const p = project({ parts: true });
  rememberNoWindow(p.note, 'the download was refused (403 Forbidden)');     // written by version 0.4.0
  const said = p.start('works');
  assert.match(said, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.doesNotMatch(said, /App window|Electron|fetch/i, said);
  assert.equal(programOnDisk(p.electron), false, 'and it is not tried again');
});

test('the program left in the folder by an earlier version is not started until the window is chosen', { skip: notOnWindows }, () => {
  const p = project({ program: true });
  const said = p.start();
  assert.match(said, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.doesNotMatch(said, /window|Electron|fetch|download/i, said);
  assert.equal(p.programStarts(), 0, 'the program was not started');
  assert.deepEqual(p.npmCalls(), []);
  for (const settings of ['OWN_WINDOW=0\n', 'APP_WINDOW=0\n']) {         // switched off in Settings, or with the earlier setting
    const off = project({ program: true, settings });
    assert.match(off.start(), /THE APP STARTED, FOR THE WEB BROWSER/);
    assert.equal(off.programStarts(), 0);
  }
});

test('switched on in Settings, with the program here already: it opens, and nothing is downloaded', { skip: notOnWindows }, () => {
  const p = project({ program: true, settings: 'OWN_WINDOW=1\n' });
  const said = p.start();
  assert.match(said, /Opening CanUEven in its own window\.\.\.\nIt is open\./);
  assert.doesNotMatch(said, /THE APP STARTED, FOR THE WEB BROWSER|fetch/i, said);
  assert.equal(p.programStarts(), 1);
  assert.deepEqual(p.npmCalls(), []);
});

test('switched on, with the program here, but this computer does not let it start: said once, then the browser without another try', { skip: notOnWindows }, () => {
  const p = project({ program: 'fails', settings: 'OWN_WINDOW=1\n' });
  const said = p.start();
  assert.match(said, /Opening CanUEven in its own window\.\.\./);
  assert.match(said, /App window: {2}could not be opened: the program is here, but this computer did not let it start\./);
  assert.match(said, /Many company computers do not allow this program \(Electron\)/);
  assert.match(said, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.doesNotMatch(said, /It is open\./, said);
  assert.equal(noteReason(p.note).startsWith('the program is here, but this computer did not let it start, on '), true);
  assert.equal(p.programStarts(), 1);

  const next = p.start();                                                   // remembered: the program is not started again
  assert.match(next, /switched on in Settings, but it could not be used on this computer/);
  assert.match(next, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.equal(p.programStarts(), 1);
  assert.deepEqual(p.npmCalls(), []);
});

test('switched on in Settings: its parts are fetched, then the program, and it opens', { skip: notOnWindows }, () => {
  const p = project({ settings: 'OWN_WINDOW=1\n' });
  const said = p.start('works');
  assert.match(said, /App window: {2}switched on in Settings\. Fetching its parts into this folder \(one time\)/);
  assert.deepEqual(p.npmCalls().map((c) => c.replace(/ --maxsockets=.*/, '')), ['install --no-audit --no-fund'], 'all the parts this time, the window\'s included');
  assert.match(said, /App window: {2}fetching it into this folder \(about 100 MB, one time\)/);
  assert.match(said, /It is open\./);
  assert.doesNotMatch(said, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.equal(fs.existsSync(p.note), false);
  const again = p.start('refused');                                         // the next start: it is all here
  assert.deepEqual(p.npmCalls().length, 1, 'nothing is fetched twice');
  assert.match(again, /It is open\./);
  assert.doesNotMatch(again, /fetching/i);
});

test('switched on, but this computer does not allow it: said once with the reason, then the browser without another try', { skip: notOnWindows }, () => {
  const p = project({ settings: 'OWN_WINDOW=1\n', parts: true });
  const said = p.start('refused');
  assert.match(said, /App window: {2}could not be fetched: the download was refused \(403 Forbidden\)\./);
  assert.match(said, /Many company computers do not allow this program \(Electron\)\. Nothing is missing/);
  assert.match(said, /It will not be tried again here, unless you tick the box for it in Settings again\./);
  assert.match(said, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.equal(noteReason(p.note).startsWith('the download was refused (403 Forbidden), on '), true);

  const next = p.start('works');                                            // would succeed now, but is not tried
  assert.match(next, /App window: {2}switched on in Settings, but it could not be used on this computer, so\n\s+CanUEven opens in your web browser\. Nothing is fetched for it\. Settings says why\./);
  assert.match(next, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.equal(programOnDisk(p.electron), false);

  forgetNoWindow(p.note);                                                   // what ticking the box in Settings again does
  assert.match(p.start('works'), /It is open\./);
});

test('switched on, but this Node.js is too old to fetch it: said plainly with what to install, nothing downloaded, tried again next time', { skip: notOnWindows }, () => {
  const p = project({ settings: 'OWN_WINDOW=1\n', needsNode: '99.0.0' });
  for (const said of [p.start('works'), p.start('works')]) {
    assert.match(said, new RegExp(`App window: {2}could not be fetched: it needs Node\\.js 99\\.0 or newer, and this computer has ${process.versions.node.replace(/\./g, '\\.')}\\.`));
    assert.match(said, /install the current LTS version of Node\.js from https:\/\/nodejs\.org,\n\s+then start CanUEven again\./);
    assert.match(said, /CanUEven opens in your web browser this time\./);
    assert.doesNotMatch(said, /company computers|switched on in Settings, but it could not be used|Fetching its parts/, said);
    assert.match(said, /THE APP STARTED, FOR THE WEB BROWSER/);
  }
  assert.deepEqual(p.npmCalls(), [], 'nothing is downloaded');
  assert.equal(p.programStarts(), 0);
  assert.equal(fs.existsSync(p.note), false, 'not remembered: once Node.js is updated, the next start tries again');
});

test('switched on, but its parts cannot be downloaded: the browser, and no try at every start', { skip: notOnWindows }, () => {
  const p = project({ settings: 'OWN_WINDOW=1\n', npm: 'refused' });
  const said = p.start('works');
  assert.match(said, /App window: {2}could not be fetched: its parts could not be downloaded\./);
  assert.match(said, /THE APP STARTED, FOR THE WEB BROWSER/);
  assert.equal(p.npmCalls().length, 1);
  p.start('works');
  assert.equal(p.npmCalls().length, 1, 'not asked again');
});

test('Settings, from the real server: a Node.js too old to fetch the window is said while the box stays ticked', async () => {
  // A copy of the bridge whose package-lock.json says the fetching parts need Node.js 99, so
  // that the Node.js running this check is "too old", as 20.17 is on a real computer.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-old-node-'));
  const bridge = path.join(root, 'bridge');
  fs.mkdirSync(bridge);
  for (const name of fs.readdirSync(bridgeDir)) {
    if (!['node_modules', 'test', '.local', '.env', '.bridge-token', '.bridge-seal', 'package-lock.json', NOTE_NAME].includes(name)) fs.cpSync(path.join(bridgeDir, name), path.join(bridge, name), { recursive: true });
  }
  fs.symlinkSync(path.join(bridgeDir, 'node_modules'), path.join(bridge, 'node_modules'), 'junction');
  const needs = (version) => fs.writeFileSync(path.join(bridge, 'package-lock.json'), JSON.stringify({ packages: {
    'node_modules/electron': { engines: { node: `>= ${version}` } }, 'node_modules/@electron/get': { engines: { node: `>=${version}` } } } }));
  needs('99.0.0');
  const KEY = 'test-key-0123456789abcdefghijklmn', settingsFile = path.join(root, 'settings.env');
  const free = await freePort();
  const child = spawn(process.execPath, [path.join(bridge, 'server.mjs')], { stdio: 'ignore', env: cleanEnv({
    SETTINGS_FILE: settingsFile, DATA_DIR: '', PORT: String(free), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY,
    OWN_WINDOW: undefined, APP_WINDOW: undefined, PROVIDER: '', LLM_URL: 'http://127.0.0.1:9/v1', STT_URL: '', STT_CMD: 'x' }) });
  const call = (method, body) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: free, method, path: `/k/${KEY}/settings`,
      headers: { Host: `localhost:${free}`, 'Content-Type': 'application/json' } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => { try { resolve(JSON.parse(Buffer.concat(parts).toString())); } catch (e) { reject(e); } });
    });
    r.on('error', reject);
    r.end(body ? JSON.stringify(body) : undefined);
  });
  try {
    let before;
    for (let i = 0; i < 100 && !before; i++) { try { before = await call('GET'); } catch { await new Promise((r) => setTimeout(r, 100)); } }
    assert.deepEqual(before?.window, { on: false, here: false, problem: '' }, 'not chosen: nothing is said');
    const saved = await call('POST', { ownWindow: true });
    assert.equal(saved.window.on, true, 'the box stays ticked: the start file tries again once Node.js is updated');
    assert.equal(saved.window.problem, `it needs Node.js 99.0 or newer, and this computer has ${process.versions.node}. Install the current LTS version of Node.js from https://nodejs.org, then start CanUEven again`);
    assert.equal((await call('GET')).window.problem, saved.window.problem, 'and it is said again each time Settings is opened');
    needs('0.0.0');
    assert.deepEqual((await call('GET')).window, { on: true, here: false, problem: '' }, 'new enough: nothing to say');
  } finally {
    child.kill();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
