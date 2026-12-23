// What docs/security.md and README.md promise about starting CanUEven: the start files, the downloads, updates, the
// desktop shortcut, what is written outside the project folder, and no internet connections by itself. Only what the
// other checks (start-files, start-runs, fetch-parts, parts, update, shortcut, window) did not hold already.
//
// A whole start is app/launch.mjs run in a copy of the project folder, with a made-up home folder, a stand-in for
// LM Studio and fixtures/watch-hook.mjs looking on: connections, files written and programs started. A connection to
// anywhere but this computer is noted and ends at a closed port here, so nothing leaves.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { fakeModel, sound, watchEnv, readLog } from './fixtures/watch.mjs';
import { standIns, ran } from './fixtures/stand-ins.mjs';
import { freePort } from './fixtures/port.mjs';
import { REPO, checkForUpdate, downloadUpdate, isProtected } from '../update.mjs';
import { fetchProgram } from '../app/window.mjs';
import { POWERSHELL, makeShortcut } from '../app/shortcut.mjs';

const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), root = path.join(bridge, '..');
const fixtures = path.join(bridge, 'test', 'fixtures');
const windows = process.platform === 'win32', linux = process.platform === 'linux';
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-promises-start-')));
after(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
const folder = (name) => fs.mkdtempSync(path.join(tmp, `${name}-`));
/** Everything in a folder, folders too. */
const all = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => [e.name, ...(e.isDirectory() ? all(path.join(dir, e.name)).map((n) => `${e.name}/${n}`) : [])]);

// ---- a whole start ----------------------------------------------------------------------------
const LEFT_OUT = new Set(['node_modules', 'test', 'models', 'apps', 'kept', '.local', '.env', '.bridge-token', 'window-not-available.txt']);
function copyFolder(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) if (!LEFT_OUT.has(e.name)) { if (e.isDirectory()) copyFolder(path.join(from, e.name), path.join(to, e.name)); else fs.copyFileSync(path.join(from, e.name), path.join(to, e.name)); }
}
/** A copy of the project folder as a person has it. Its node_modules is a folder of links to the parts here, without
 *  npm's record, so the launcher never takes them for damaged and never touches them. */
function project() {
  const at = folder('whole'), dir = path.join(at, 'CanUEven'), parts = path.join(dir, 'bridge', 'node_modules');
  copyFolder(bridge, path.join(dir, 'bridge'));
  for (const f of ['windows-start.bat', 'mac-start.command', 'linux-start.sh']) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  fs.mkdirSync(parts);
  for (const name of fs.readdirSync(path.join(bridge, 'node_modules'))) {
    const real = path.join(bridge, 'node_modules', name);
    if (!name.startsWith('.') && fs.statSync(real).isDirectory()) fs.symlinkSync(fs.realpathSync(real), path.join(parts, name), 'junction');
  }
  for (const d of ['home', 'temp']) fs.mkdirSync(path.join(at, d));
  return { at, dir, home: path.join(at, 'home'), temp: path.join(at, 'temp') };
}

// What would be done in an hour or a day is done at once: a look for news "once a day" then shows too.
const HURRY = `data:text/javascript,${encodeURIComponent(`for (const [name, from, to] of [['setTimeout', 60000, 300], ['setInterval', 1000, 100]]) {
  const real = globalThis[name]; globalThis[name] = (f, ms, ...more) => real(f, ms >= from ? to : ms, ...more); }`)}`;

/** CanUEven started the way the start files do it, with default settings but for the stand-in model and the port. */
async function start(t, { env = {}, names, imports = [] } = {}) {
  const p = project(), log = path.join(p.at, 'watched.jsonl'), model = await fakeModel('Four.', names ? { names } : {}), port = await freePort();
  const stt = path.join(p.at, 'stt.mjs'); fs.writeFileSync(stt, "console.log('what comes after three');\n");
  const watch = watchEnv(log);
  watch.NODE_OPTIONS = [watch.NODE_OPTIONS, ...imports.map((i) => `--import=${i}`)].join(' ');
  const environment = cleanEnv({
    HOME: p.home, USERPROFILE: p.home, APPDATA: p.home, LOCALAPPDATA: p.home, XDG_CONFIG_HOME: undefined, XDG_DATA_HOME: undefined, XDG_CACHE_HOME: undefined,
    TMPDIR: p.temp, TEMP: p.temp, TMP: p.temp, HOST: '127.0.0.1', PORT: String(port), LLM_URL: model.url, STT_CMD: `"${process.execPath}" "${stt}"`,
    // the speech library's own reports are checked in promises.test.mjs; here nothing native may send anything
    ORT_DISABLE_TELEMETRY: '1', ...watch, ...env,
  });
  for (const name of Object.keys(environment)) if (/^(https?|all|no)_proxy$|^NODE_USE_ENV_PROXY$/i.test(name)) delete environment[name];
  const child = spawn(process.execPath, [path.join(p.dir, 'bridge', 'app', 'launch.mjs')], { cwd: p.dir, env: environment, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
  t.after(async () => { await stopped(child); model.close(); });
  const until = async (what, ready) => {
    for (const end = Date.now() + 60000; !(await ready()); await new Promise((r) => setTimeout(r, 50))) {
      if (child.exitCode !== null || Date.now() > end) throw new Error(`${what}:\n${out}`);
    }
  };
  let key;
  await until('CanUEven did not start', () => (key = out.match(/\/k\/([\w-]{16,})\//)?.[1]));
  const ask = (method, route, body) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${key}/${route}`, headers: { Host: `localhost:${port}` } }, (res) => {
      let text = ''; res.on('data', (d) => { text += d; }).on('end', () => resolve({ status: res.statusCode, text }));
    });
    r.on('error', reject).end(body);
  });
  const events = (...did) => readLog(log).filter((e) => did.includes(e.did));
  return {
    ...p, model, port, ask, until, out: () => out,
    outside: () => events('connect', 'lookup', 'udp').filter((e) => e.outside), connections: () => events('connect'),
    writes: () => events('write').map((e) => e.file), programs: () => events('start'), stop: () => stopped(child),
  };
}

test('a whole start and its use: no connection leaves this computer, nothing is written outside the project folder, and no other program is started', async (t) => {
  // the built-in speech, with a stand-in for its library that "downloads" its files to where the bridge tells it
  const w = await start(t, { env: { STT_CMD: undefined, FAKE_ASR_FAIL: 'files' }, imports: [pathToFileURL(path.join(fixtures, 'fake-transformers-hook.mjs')).href, HURRY] });
  await w.until('speech did not get ready', () => /Speech-to-text: ready\./.test(w.out()));
  for (const route of ['health', 'panel', 'settings', 'update', 'pc/shortcut', '']) assert.equal((await w.ask('GET', route)).status, 200, route);
  assert.match((await w.ask('POST', 'ask-text', JSON.stringify({ text: 'what comes after three' }))).text, /Four/);
  assert.equal((await w.ask('POST', 'ask-audio', sound())).status, 200);
  await new Promise((r) => setTimeout(r, 1500));                          // the hurried clocks go round many times
  await w.stop();

  assert.deepEqual(w.outside(), [], 'by itself, CanUEven connects to nothing outside this computer');
  assert.deepEqual([...new Set(w.connections().map((c) => c.port).filter((port) => port !== w.model.port && port !== w.port))], [], 'and here only to LM Studio and itself');
  const inside = w.dir + path.sep;
  assert.deepEqual(w.writes().filter((f) => !f.startsWith(inside)), [], 'every file it writes is in the project folder');
  assert.ok(w.writes().some((f) => f.startsWith(path.join(w.dir, 'bridge', 'models') + path.sep)), 'the speech model too');
  assert.ok(fs.existsSync(path.join(w.dir, 'bridge', '.bridge-token')), 'and the key');
  assert.deepEqual(all(w.home), [], 'nothing in the home folder: no shortcut, nothing that starts at sign-in');
  assert.deepEqual(all(w.temp), [], 'nothing in the temporary folder');
  assert.deepEqual(w.programs().map((p) => p.program), [], 'no program is started unasked (here LM Studio answers already)');
});

test('LM Studio without a model: the start downloads none', async (t) => {
  const w = await start(t, { names: [] });
  assert.equal((await w.ask('GET', 'settings')).status, 200);
  await w.until('LM Studio was not asked for its models', () => w.model.seen.some((s) => /\/models/.test(s)));
  await new Promise((r) => setTimeout(r, 500));
  assert.deepEqual(w.model.seen.filter((s) => /download/.test(s)), [], 'a model is fetched only when its button is pressed');
});

const library = (() => { try { return createRequire(path.join(bridge, 'package.json')).resolve('@huggingface/transformers'); } catch { return ''; } })();
test('a first start with no speech model asks huggingface.co for it, and nothing else on the internet', { skip: !library && 'the speech library is not installed' }, async (t) => {
  // the real speech library; its connection ends at a closed port here
  const w = await start(t, { env: { STT_CMD: undefined } });
  await w.until('the download did not fail', () => /Speech-to-text: NOT READY/.test(w.out()));
  await w.stop();
  assert.deepEqual([...new Set(w.outside().map((c) => c.host))], ['huggingface.co']);
  assert.deepEqual(all(w.home), [], 'and nothing is written in the home folder');
});

// ---- the downloads ----------------------------------------------------------------------------
test('the app parts are pinned, each from the npm registry with its checksum, and only one of them runs anything when installed', (t) => {
  const pkg = JSON.parse(read('bridge', 'package.json')), lock = JSON.parse(read('bridge', 'package-lock.json'));
  for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.optionalDependencies, ...pkg.devDependencies })) assert.match(version, /^\d+\.\d+\.\d+$/, `${name} is named with one exact version`);
  for (const [where, p] of Object.entries(lock.packages)) {
    if (!where) continue;
    assert.ok(p.resolved?.startsWith('https://registry.npmjs.org/'), `${where} comes from the npm registry, not ${p.resolved}`);
    assert.match(p.integrity ?? '', /^sha512-/, `${where} has a checksum`);
  }
  for (const rc of ['.npmrc', 'bridge/.npmrc']) assert.ok(!fs.existsSync(path.join(root, rc)), `no ${rc} points npm elsewhere`);
  // A part's install script can download from anywhere. A new one has to be read first.
  const scripts = Object.keys(lock.packages).filter((where) => lock.packages[where].hasInstallScript).sort();
  assert.deepEqual(scripts, ['node_modules/onnxruntime-node'], 'read what a new install script fetches, then name it here');
  // onnxruntime-node's fetches from nuget.org what these say. On Linux fetch-parts.mjs tells it to skip that.
  let needs;
  try { needs = createRequire(path.join(bridge, 'package.json'))('./node_modules/onnxruntime-node/script/install-metadata.js').requirements; } catch { return t.diagnostic('onnxruntime-node is not installed'); }
  assert.deepEqual(Object.entries(needs).filter(([system, list]) => list.length && system !== 'linux/x64'), [], 'on Windows and Mac its install script downloads nothing');
  assert.match(read('bridge', 'app', 'fetch-parts.mjs'), /if \(process\.platform === 'linux'\) env\.ONNXRUNTIME_NODE_INSTALL \?\?= 'skip';/);
});

test('the start files download from nodejs.org only, with certificate checks on, and keep npm\'s copies in the folder', () => {
  for (const [file, cache] of [['mac-start.command', 'export npm_config_cache="$PWD/.local/npm-cache"'], ['windows-start.bat', 'set "npm_config_cache=%CD%\\.local\\npm-cache"']]) {
    const lines = read(file).split(/\r?\n/);
    for (const url of read(file).match(/\bhttps?:\/\/[^\s"')]+/g)) assert.match(url, /^https:\/\/nodejs\.org([/.,]|$)/, `${file} names ${url}`);
    const downloads = lines.filter((l) => /(^|\s)(curl|wget) -/.test(l));
    assert.ok(downloads.length, `${file} downloads`);
    for (const l of downloads) assert.doesNotMatch(l, /\s(-[a-zA-Z]*k[a-zA-Z]*|--insecure|--no-check-certificate|--proxy\S*|--noproxy|--resolve|--doh-url)(\s|$)/, `${file}: ${l}`);
    assert.doesNotMatch(read(file), /NODE_TLS_REJECT_UNAUTHORIZED|strict.ssl|npm_config_registry|ExecutionPolicy|\bsudo\b|\brunas\b|\breg(\.exe)? add\b|schtasks|\bsetx\b/i, file);
    const at = lines.indexOf(cache);
    assert.ok(at >= 0 && at < lines.findIndex((l) => /^(call )?node app.fetch-parts\.mjs/.test(l)), `${file} sets npm's cache into the folder before npm runs`);
  }
});

test('both start files use the Node.js they fetched only after its checksum fitted', () => {
  // the run below and start-runs try only the start file of the computer they are on: these two read both everywhere
  const bat = read('windows-start.bat').split(/\r?\n/), sum = bat.findIndex((l) => l === 'call certutil -hashfile "%NEW%\\node.zip" SHA256 | findstr /i /c:"%NODE_SUM%" >nul');
  assert.ok(sum > 0 && bat[sum + 1] === 'if errorlevel 1 goto not_official' && sum < bat.findIndex((l) => /^call tar /.test(l)), 'windows-start.bat');
  const mac = read('mac-start.command').split('\n'), check = mac.findIndex((l) => /^\s*if \[ "\$got" != "\$sum" \]; then stop /.test(l));
  assert.ok(check > 0 && check < mac.findIndex((l) => /^\s*tar -x/.test(l)), 'mac-start.command');
});

const startFile = windows ? 'windows-start.bat' : 'mac-start.command';
const canRun = windows || ((linux || process.platform === 'darwin') && fs.existsSync('/bin/bash'));
test('a first start by the start file, with stand-ins: nothing lands outside the project folder', { skip: !canRun && 'no start file runs here' }, async () => {
  const at = folder('first'), dir = path.join(at, 'CanUEven'), app = path.join(dir, 'bridge', 'app'), home = path.join(at, 'home'), temp = path.join(at, 'temp'), stubs = path.join(at, 'stubs'), log = path.join(at, 'log');
  for (const d of [app, home, temp]) fs.mkdirSync(d, { recursive: true });
  for (const f of [startFile, 'bridge/app/fetch-parts.mjs', 'bridge/package.json', 'bridge/package-lock.json']) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  fs.writeFileSync(path.join(app, 'launch.mjs'), "import fs from 'node:fs';\nfs.appendFileSync(process.env.STUB_LOG, `launched ${process.env.npm_config_cache}\\n`);\n");
  standIns(stubs);
  const text = read(startFile), machine = { 'darwin-arm64': 'Darwin-arm64', 'darwin-x64': 'Darwin-x86_64', 'linux-x64': 'Linux-x86_64', 'linux-arm64': 'Linux-aarch64' }[`${process.platform}-${process.arch}`];
  const sum = windows ? [...text.matchAll(/"NODE_SUM=([0-9a-f]{64})"/g)].map((m) => m[1]).join(' ') : text.match(new RegExp(`${machine}\\) +file=.* sum=([0-9a-f]{64})`))[1];
  const env = cleanEnv({ HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, TMPDIR: temp, TEMP: temp, TMP: temp, STUB_LOG: log, SUM_IS: sum });
  for (const name of Object.keys(env)) if (/^(path|nvm_dir|npm_.*)$/i.test(name)) delete env[name];
  env.PATH = [stubs, ...(windows ? [path.join(process.env.SystemRoot ?? '', 'System32')] : ['/usr/bin', '/bin', '/usr/sbin', '/sbin'])].join(path.delimiter);
  const r = await new Promise((resolve) => {
    const child = spawn(...(windows ? ['cmd.exe', ['/d', '/c', startFile]] : ['/bin/bash', [startFile]]), { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
    child.once('close', (code) => resolve({ code, out }));
  });
  assert.equal(r.code, 0, r.out);
  assert.match(ran(log, 'curl').join('\n'), /^curl .* https:\/\/nodejs\.org\/dist\/v\d+\.\d+\.\d+\/node-v\S+$/, 'Node.js comes from nodejs.org, in one download');
  assert.deepEqual(ran(log, 'npm').map((l) => l.replace(/ --(prefer-online|maxsockets=).*/, '')), ['npm pack ms@2.1.3 --dry-run', 'npm install --no-audit --no-fund --omit=dev'], 'the parts, from the registry npm is set to, nothing about them sent along');
  const cache = ran(log, 'launched')[0].slice('launched '.length);
  assert.equal(fs.realpathSync.native(path.dirname(cache)), fs.realpathSync.native(path.join(dir, 'bridge', '.local')), 'what npm keeps, also later, stays in the folder');
  assert.deepEqual([all(home), all(temp)], [[], []], 'nothing in the home or temporary folder');
});

test('the window\'s program is downloaded into the project folder, with temporary files there too', async () => {
  const at = folder('fetch'), dir = path.join(at, 'electron'), local = path.join(at, '.local'), saw = path.join(at, 'saw.json');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'install.js'), `require('fs').writeFileSync(${JSON.stringify(saw)}, JSON.stringify(['electron_config_cache', 'TMPDIR', 'TEMP', 'TMP'].map((n) => process.env[n]))); process.exit(1);`);
  assert.equal((await fetchProgram({ dir, local })).ok, false);
  for (const value of JSON.parse(fs.readFileSync(saw, 'utf8'))) assert.ok(value?.startsWith(local + path.sep), `inside the folder, not ${value}`);
});

// ---- updates ----------------------------------------------------------------------------------
/** A .tar.gz the way GitHub makes one: enough of it for the updater. */
function archive(files, sha) {
  const entry = (name, data, type) => {
    const h = Buffer.alloc(512);
    h.write(name); h.write('0000644\0', 100); h.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124); h.write(type, 156);
    return Buffer.concat([h, data, Buffer.alloc((512 - (data.length % 512)) % 512)]);
  };
  const note = ` comment=${sha}\n`;
  return zlib.gzipSync(Buffer.concat([entry('pax_global_header', Buffer.from(`${note.length + 2}${note}`), 'g'), ...Object.entries(files).map(([name, text]) => entry(`top/${name}`, Buffer.from(text), '0')), Buffer.alloc(1024)]));
}

test('looking for and fetching an update asks only GitHub, sends nothing but the request, and follows no other address', async (t) => {
  const sha = 'ab'.repeat(20), files = { 'bridge/package.json': '{"version":"9.0.0","see":"https://evil.example/"}', 'bridge/app/launch.mjs': '//', 'bridge/server.mjs': '//' };
  const asked = [], real = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    asked.push({ url: new URL(url), options });
    const name = String(url).split(/\/(?:HEAD|[0-9a-f]{40})\//)[1];
    return new Response(name ? files[name] : archive(files, sha));
  };
  t.after(() => { globalThis.fetch = real; });
  const at = folder('update'), local = path.join(at, '.local');
  assert.equal((await checkForUpdate({ current: '1.0.0' })).latest, '9.0.0');
  assert.equal((await downloadUpdate({ current: '1.0.0', projectDir: at, localDir: local })).version, '9.0.0');
  assert.equal(asked.length, 2 + Object.keys(files).length, 'the version, the download, and each of its files once more');
  for (const { url, options } of asked) {
    assert.ok(['https://raw.githubusercontent.com', 'https://codeload.github.com'].includes(url.origin), url.href);
    assert.ok(url.pathname.startsWith(`/${REPO}/`) && !url.search && !url.username, url.href);
    assert.deepEqual(options.headers, { 'User-Agent': 'CanUEven-updater' }, 'nothing about this computer or its owner');
    assert.deepEqual([options.method ?? 'GET', options.body, options.redirect], ['GET', undefined, 'error']);
  }
  assert.deepEqual(fs.readdirSync(at), ['.local'], 'the download waits inside the folder');
});

test('an update is never put over the person\'s own files, and only the next start puts it in place', () => {
  for (const file of ['bridge/.env', 'bridge/.bridge-token', 'bridge/apps/a.json', 'bridge/kept/remembered.json', 'bridge/kept/connectors.json', 'bridge/models/a/b.onnx', 'bridge/node_modules/a/index.js', 'bridge/.local/shortcut.json', 'bridge/window-not-available.txt']) {
    assert.ok(isProtected(file), file);
  }
  const code = (dir) => fs.readdirSync(path.join(bridge, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (['node_modules', 'test', 'models', 'apps', 'kept', '.local'].includes(e.name) ? [] : code(path.join(dir, e.name))) : /\.(mjs|cjs|js)$/.test(e.name) ? [path.join(dir, e.name).replaceAll('\\', '/')] : []));
  assert.deepEqual(code('.').filter((f) => /\bapplyStaged\b/.test(fs.readFileSync(path.join(bridge, f), 'utf8'))).sort(), ['app/launch.mjs', 'update.mjs']);
});

// ---- the shortcut -----------------------------------------------------------------------------
const shortcutIn = (platform) => {
  const at = folder('shortcut'), dir = path.join(at, 'CanUEven'), home = path.join(at, 'home');
  fs.mkdirSync(dir); fs.mkdirSync(home);
  for (const f of ['windows-start.bat', 'mac-start.command', 'linux-start.sh']) fs.writeFileSync(path.join(dir, f), '');
  return { platform, project: dir, home, local: path.join(dir, 'bridge', '.local'), system: { HOME: home, BRIDGE_TOKEN: 'made-up-key-0123456789abcdefghij', OPENAI_API_KEY: 'sk-made-up-0123456789' } };
};

test('the shortcut holds the place of the start file and nothing else of CanUEven\'s', async () => {
  // a folder of Windows' own cannot stand in a shell script's quotes, so the two are written there with what they get
  const linuxOne = shortcutIn('linux'), mac = shortcutIn('darwin');
  assert.deepEqual([await makeShortcut(linuxOne), await makeShortcut(mac)], [{ said: 'made' }, { said: 'made' }]);
  const entry = fs.readFileSync(path.join(linuxOne.home, '.local', 'share', 'applications', 'canueven.desktop'), 'utf8').split('\n');
  assert.deepEqual(entry.filter((l) => !l.startsWith('Exec=')), ['[Desktop Entry]', '# Starts CanUEven. Made by CanUEven itself.', 'Type=Application', 'Name=CanUEven', 'Comment=Answers and your own apps for Even G2 glasses', 'Terminal=true', 'Categories=Utility;', '']);
  assert.match(entry.find((l) => l.startsWith('Exec=')), /^Exec=\/bin\/bash ".*linux-start\.sh"$/);
  const script = fs.readFileSync(path.join(mac.home, 'Applications', 'CanUEven.app', 'Contents', 'MacOS', 'start'), 'utf8').split('\n');
  assert.deepEqual([script[0], script[1], script[3], script.length], ['#!/bin/bash', '# Starts CanUEven. Made by CanUEven itself.', '', 4]);
  assert.match(script[2], /^exec \/usr\/bin\/open '.*mac-start\.command'$/);
});

test('Windows: PowerShell gets no switch that loosens the computer\'s rules, and none of the keys', { skip: windows && 'a script cannot stand in for powershell.exe there' }, async () => {
  const o = shortcutIn('win32'), system32 = path.join(o.project, '..', 'Windows'), ps = path.join(system32, 'System32', 'WindowsPowerShell', 'v1.0'), saw = path.join(o.project, '..', 'saw');
  fs.mkdirSync(ps, { recursive: true });
  fs.writeFileSync(path.join(ps, 'powershell.exe'), `#!/bin/sh\nprintf '%s\\0' "$@" > '${saw}'\nenv > '${saw}.env'\nexit 1\n`, { mode: 0o755 });
  o.system.SystemRoot = system32;
  assert.deepEqual(await makeShortcut(o), { said: 'refused' });
  assert.deepEqual(fs.readFileSync(saw, 'utf8').split('\0').slice(0, -1), ['-NoProfile', '-NonInteractive', '-Command', POWERSHELL]);
  assert.doesNotMatch(POWERSHELL, /ExecutionPolicy|Bypass|Unrestricted|RunAs|Invoke-|New-ItemProperty|Startup|https?:/i);
  assert.doesNotMatch(fs.readFileSync(`${saw}.env`, 'utf8'), /made-up/, 'no key is handed over');
});

// ---- the window -------------------------------------------------------------------------------
/** app/main.cjs with a stand-in for Electron: where it keeps things, and what it says about spelling. */
function windowsWords() {
  const data = folder('window');
  const script = `
    const { seen, app, session } = require('electron');
    const paths = {};
    let spelling = null;
    app.setPath = (name, value) => { paths[name] = value; };
    app.setAppLogsPath = (value) => { paths.logs = value; };
    session.defaultSession.setSpellCheckerLanguages = (languages) => { spelling = { languages, windowsBefore: seen.windows.length }; };
    require(${JSON.stringify(path.join(bridge, 'app', 'main.cjs'))});
    setImmediate(() => process.stdout.write(JSON.stringify({ paths, spelling, forks: seen.forks.map((f) => f.file) })));
  `;
  return { data, ...JSON.parse(execFileSync(process.execPath, ['-r', path.join(fixtures, 'electron-preload.cjs'), '-e', script], { encoding: 'utf8', env: cleanEnv({ DATA_DIR: data }) })) };
}

test('the window keeps its data, crash notes and logs inside the folder, and starts nothing but the bridge', () => {
  const { data, paths, forks } = windowsWords();
  assert.deepEqual(Object.keys(paths).sort(), ['crashDumps', 'logs', 'sessionData', 'userData'], 'each of the four places is chosen: left alone, it is in the user profile');
  for (const [name, value] of Object.entries(paths)) assert.ok(value.startsWith(path.join(data, '.local') + path.sep), `${name}: ${value}`);
  assert.deepEqual(forks, [path.join(bridge, 'app', '..', 'start.mjs')]);
});

test('the window asks nobody for a spelling dictionary', { todo: 'app/main.cjs: Electron fetches one from redirector.gvt1.com (Windows, Linux)', skip: process.platform === 'darwin' && 'a Mac has its own' }, () => {
  assert.deepEqual(windowsWords().spelling, { languages: [], windowsBefore: 0 });
});

test('the download holds no model', (t) => {
  const listed = spawnSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' });
  if (listed.status !== 0 || !listed.stdout) return t.skip('not a Git checkout');
  assert.deepEqual(listed.stdout.split('\n').filter((f) => /\.(onnx|gguf|safetensors|bin|pt|ggml)(_data)?$/i.test(f)), []);
});
