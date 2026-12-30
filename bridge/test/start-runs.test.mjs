// The start file of this computer, run through what can go wrong: windows-start.bat with cmd.exe
// on Windows, mac-start.command with bash on a Mac and on Linux. curl, tar, npm and the rest are
// played by stand-ins (fixtures/stand-ins.mjs), so nothing is downloaded.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { standIns, ran } from './fixtures/stand-ins.mjs';
import { cleanEnv, cleared } from './helpers.mjs';
import { FOR_IT } from '../panel/setup.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const windows = process.platform === 'win32', linux = process.platform === 'linux';
const file = windows ? 'windows-start.bat' : 'mac-start.command';
const text = fs.readFileSync(path.join(root, file), 'utf8');
const skip = windows || (['darwin', 'linux'].includes(process.platform) && fs.existsSync('/bin/bash')) ? false : 'no start file runs here';
const again = linux ? 'start this file again' : 'double-click this file again';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-runs-'));
after(() => cleared(tmp));
const stubs = path.join(tmp, 'stubs'), home = path.join(tmp, 'home');
standIns(stubs);
fs.mkdirSync(home);
// the checksum that the file asks for on this computer
const sums = [...text.matchAll(windows ? /"NODE_SUM=([0-9a-f]{64})"/g : /^ +(\S+)\) +file=.* sum=([0-9a-f]{64})/gm)];
const machine = { 'darwin-arm64': 'Darwin-arm64', 'darwin-x64': 'Darwin-x86_64', 'linux-x64': 'Linux-x86_64', 'linux-arm64': 'Linux-aarch64' }[`${process.platform}-${process.arch}`];
const SUM_IS = windows ? sums.map((m) => m[1]).join(' ') : sums.find((m) => m[1] === machine)?.[2];

const system = windows ? [path.join(process.env.SystemRoot ?? '', 'System32')] : ['/usr/bin', '/bin', '/usr/sbin', '/sbin'];
/** One start in that folder. PATH: the stand-ins, then only what belongs to the system. */
async function run(dir, more = {}, { stand = stubs, name = file } = {}) {
  const log = `${dir}.log`, env = { ...cleanEnv(), HOME: home, STUB_LOG: log, SUM_IS, ...more };
  fs.writeFileSync(log, '');
  for (const key of Object.keys(env)) if (['PATH', 'NVM_DIR'].includes(key.toUpperCase())) delete env[key];
  env.PATH = [stand, ...system].join(path.delimiter);
  const [program, args] = windows ? ['cmd.exe', ['/d', '/c', name]] : ['/bin/bash', [name]];
  const child = spawn(program, args, { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (t) => { out += t; });
  const code = await new Promise((r) => child.once('close', r)), count = (what) => ran(log, what).length;
  return { code, out: out.replaceAll('\r', ''), curl: count('curl'), npm: count('npm install'), launched: count('launched') };
}
/** A copy with the start file, the step that fetches the parts, and an app that only says it ran. */
function copy(name = "José (Work) & it's !x") {
  const dir = path.join(fs.mkdtempSync(path.join(tmp, 'copy-')), name), bridge = path.join(dir, 'bridge');
  fs.mkdirSync(path.join(bridge, 'app'), { recursive: true });
  for (const f of [file, 'bridge/app/fetch-parts.mjs', 'bridge/package.json', 'bridge/package-lock.json']) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  fs.writeFileSync(path.join(bridge, 'app', 'launch.mjs'), "import fs from 'node:fs';\nfs.appendFileSync(process.env.STUB_LOG, 'launched\\n');\nprocess.exit(Number(process.env.LAUNCH ?? 0));\n");
  return { dir, bridge, local: () => { try { return fs.readdirSync(path.join(bridge, '.local')).sort(); } catch { return []; } }, run: (more, how) => run(dir, more, how) };
}

test('the start file alone, without the rest of CanUEven: it says what to do, and fetches and leaves nothing', { skip }, async () => {
  for (const name of [file, ...(windows ? [] : ['linux-start.sh'])]) {
    const dir = path.join(tmp, `alone & ${name}`);
    fs.mkdirSync(dir);
    fs.copyFileSync(path.join(root, name), path.join(dir, name));
    const own = path.join(tmp, 'a folder of the person'), theirs = path.join(own, 'thesis.txt');
    fs.mkdirSync(own, { recursive: true });
    fs.writeFileSync(theirs, '');
    const r = await run(dir, { NEW: own, new: own }, { name });
    assert.ok(fs.existsSync(theirs), 'a variable of the person that has the name of one in the file changes nothing');
    assert.match(r.out, /This file was started without the rest of CanUEven\.\nIf you opened the ZIP: /);
    assert.match(r.out, windows ? /choose Extract All, and start the file in the new folder\.\n/ : /put it back in the CanUEven folder and start it there\.\n/);
    assert.doesNotMatch(r.out, /internet|Node\.js/);
    assert.deepEqual([r.code, r.curl, fs.readdirSync(dir)], [1, 0, [name]]);
  }
});

test('a first start, the next one, and an app that stops with a problem', { skip }, async () => {
  const c = copy();
  let r = await c.run();
  assert.deepEqual([r.curl, r.npm, r.launched, r.code], [1, 1, 1, 0], r.out);
  assert.match(r.out, /Node\.js: +not on this (PC|computer), fetching[^]*App parts: +not here yet[^]*App parts: +downloaded\./);
  assert.deepEqual(c.local(), ['deps-6', 'node'], 'no download is left over');
  assert.match(ran(`${c.dir}.log`, 'curl')[0], / --connect-timeout 20 --speed-limit 1000 --speed-time 120 .*https:\/\/nodejs\.org\//, 'one that stands still ends');
  r = await copy().run({ NODE_OLD: '1' });
  assert.deepEqual([r.curl, r.npm, r.launched, r.code], [1, 1, 1, 0], r.out);
  assert.match(r.out, /Node\.js: +the one on this (PC is |computer does not fit \()too old/);
  r = await c.run();
  assert.deepEqual([r.curl, r.npm, r.launched, r.code], [0, 0, 1, 0], r.out);
  assert.match(r.out, /Node\.js: +already here[^]*App parts: +already here, nothing to download/);
  assert.doesNotMatch(r.out, /stopped with a problem/);
  for (const LAUNCH of ['1', ...(windows ? ['-1073741819'] : [])]) {       // on Windows also a crash, which has a negative code
    r = await c.run({ LAUNCH });
    assert.match(r.out, /The app stopped with a problem; the lines above say what\./, LAUNCH);
  }
  r = await c.run({ NPM: 'code ENOSPC' });
  assert.equal(r.launched, 1);
  fs.rmSync(path.join(c.bridge, 'node_modules'), { recursive: true });
  r = await c.run({ NPM: 'code ENOSPC' });
  assert.match(r.out, /The disk is full\. Free about 1 GB, then /);
  assert.deepEqual([r.code, r.launched], [1, 0]);
  if (linux) {
    fs.copyFileSync(path.join(root, 'linux-start.sh'), path.join(c.dir, 'linux-start.sh'));
    fs.symlinkSync(path.join(c.dir, 'linux-start.sh'), path.join(tmp, 'on the desktop'));
    r = await run(tmp, { STUB_LOG: `${tmp}.log` }, { name: 'on the desktop' });
    assert.deepEqual([r.code, r.launched], [0, 1], `through linux-start.sh, and through a link to it:\n${r.out}`);
    fs.rmSync(`${tmp}.log`);
  }
});

test('why Node.js could not be fetched: one plain sentence for each case, and nothing is left behind', { skip }, async () => {
  const c = copy(), blocked = /the download was not used\. On a company computer, ask IT whether nodejs\.org is allowed\.|was refused\. On a company computer/;
  const cases = {
    6: `This computer could not find the internet. Connect to Wi-Fi, then ${again}. If websites open in your browser, this network uses a proxy that CanUEven does not know: on a company computer, ask IT.`,
    7: 'nodejs.org could not be reached, or the download was cut off. Try again. On a company computer, ask IT whether nodejs.org is allowed.',
    22: 'The download was refused. On a company computer, ask IT whether nodejs.org is allowed.',
    23: 'The file could not be saved. The disk may be full, or CanUEven may not save in this folder. Free about 1 GB, or move the CanUEven folder into your own user folder, then start it there.',
    5: 'This computer is set to use a proxy that could not be found. On a company computer, ask IT.',
    35: 'A security check on this network stands in between, so the download was not used. On a company computer, ask IT whether nodejs.org is allowed.',
    99: 'Could not fetch Node.js. Check the internet connection and try again, or install the LTS version from https://nodejs.org. (code 99)',
  };
  for (const [same, as] of [[18, 7], [28, 7], [56, 7], [60, 35], [77, 35]]) cases[same] = cases[as];
  const sentences = [...new Set(Object.values(cases))];
  for (const [CURL, sentence] of Object.entries(cases)) {
    const r = await c.run({ CURL });
    assert.deepEqual(sentences.filter((s) => r.out.includes(s)), [sentence], `curl ending with ${CURL}:\n${r.out}`);
    assert.doesNotMatch(r.out, /checksum|switch|turn off/i);
    assert.deepEqual([r.code, r.npm, r.launched, c.local()], [1, 0, 0, []], `curl ending with ${CURL}`);
    assert.equal(r.out.split('\n').filter((l) => l === FOR_IT).length, ['23', '99'].includes(CURL) ? 0 : 1, `all that IT has to allow, once, and only where the network can be the cause: curl ending with ${CURL}\n${r.out}`);
  }
  let r = await c.run({ SUM_IS: '0'.repeat(64) });
  assert.match(r.out, /does not match Node\.js's official checksum, so it was not used\./); assert.ok(r.out.split('\n').includes(FOR_IT), r.out);
  assert.deepEqual([r.code, c.local()], [1, []]);
  assert.doesNotMatch(r.out, blocked);

  r = await c.run({ TAR: 'breaks' });
  assert.match(r.out, /Node\.js could not be unpacked\. The disk may be full: free about 1 GB, then /);
  assert.doesNotMatch(r.out, /Cannot write/, 'without the thousands of lines tar can print');
  assert.deepEqual([r.code, r.npm, c.local()], [1, 0, []], 'half a Node.js is not kept');
  r = await c.run();
  assert.deepEqual([r.code, r.curl, r.launched], [0, 1, 1], `and the next start fetches it again:\n${r.out}`);
});

test('the list for IT is the same in both start files, in the step that fetches the parts, and on Home', () => {
  for (const f of ['windows-start.bat', 'mac-start.command', 'bridge/app/fetch-parts.mjs']) assert.equal(fs.readFileSync(path.join(root, f), 'utf8').split(FOR_IT).length, 2, f);
  const bat = fs.readFileSync(path.join(root, 'windows-start.bat'), 'utf8').split(/\r?\n/), at = bat.indexOf(':for_it');
  assert.deepEqual(bat.slice(at + 1, at + 4), ['echo.', `echo ${FOR_IT}`, 'goto stop'], 'outside of any block: the line has brackets in it');
  assert.ok(bat.includes('for %%c in (5 6 7 18 22 28 35 56 60 77) do if "%CODE%"=="%%c" goto for_it'));
  assert.deepEqual(bat.slice(bat.indexOf(':not_official'), at).filter((l) => /^(?:goto|exit|:)/.test(l)), [':not_official'], 'a wrong checksum runs into it');
});

test('a private Node.js without npm, left by an earlier version, is replaced', { skip }, async () => {
  const c = copy(), bin = path.join(c.bridge, '.local', 'node', windows ? '' : 'bin');
  await c.run();
  fs.rmSync(path.join(bin, windows ? 'npm.cmd' : 'npm'));
  const none = path.join(tmp, 'no-npm');
  standIns(none, ['curl', 'tar', 'node', ...(windows ? ['certutil'] : ['shasum', 'sha256sum'])]);
  fs.writeFileSync(path.join(bin, 'broken'), '');
  const r = await c.run({}, { stand: none });
  const elsewhere = !windows && [...system, '/opt/homebrew/bin', '/usr/local/bin'].some((d) => fs.existsSync(path.join(d, 'npm')));
  if (!elsewhere) assert.equal(r.curl, 1, r.out);                         // the start file also looks in those folders
  if (!elsewhere) assert.ok(!fs.existsSync(path.join(bin, 'broken')), 'the whole folder is a new one');
  assert.deepEqual([r.code, r.launched], [0, 1], r.out);
});

test('two starts fetch Node.js at once: the slower one leaves the copy of the other, which is in use by now', { skip }, async () => {
  const c = copy(), go = path.join(tmp, 'curl may end');
  const slow = c.run({ CURL_WAITS: go });
  for (let i = 0; !fs.existsSync(`${go}.here`); i++) { assert.ok(i < 300, 'curl did not start'); await new Promise((r) => setTimeout(r, 100)); }
  const fast = await c.run(), mark = path.join(c.bridge, '.local', 'node', 'in use');
  assert.equal(fast.code, 0, fast.out);
  fs.writeFileSync(mark, '');
  fs.writeFileSync(go, '');
  const r = await slow;
  assert.deepEqual([r.code, r.launched > 0, fs.existsSync(mark)], [0, true, true], r.out);
  assert.deepEqual(c.local(), ['deps-6', 'node']);
});

test('the other start puts its Node.js there between the look and the move: that one is used, and nothing is said of a full disk', { skip: skip || (windows && 'the Windows file tries again') }, async () => {
  const race = path.join(tmp, 'race');
  standIns(race);
  const mv = (other) => fs.writeFileSync(path.join(race, 'mv'), `#!/bin/sh\n${other}\necho "mv: rename $1 to $2: Directory not empty" >&2\nexit 1\n`, { mode: 0o755 });
  mv('cp -R "$1" "$2"');
  const r = await copy().run({}, { stand: race });
  assert.deepEqual([r.code, r.launched], [0, 1], r.out);
  assert.doesNotMatch(r.out, /could not be saved|not empty/);
  mv(':');                                                                // nothing is there after it: that is still said
  const none = await copy().run({}, { stand: race });
  assert.match(none.out, /The file could not be saved\./);
  assert.deepEqual([none.code, none.launched], [1, 0]);
});

test('a second start has its Node.js in place when this one\'s download or unpacking fails: it goes on, and says nothing of a full disk', { skip }, async () => {
  for (const more of [{ TAR: 'breaks' }, { CURL: '23' }]) {
    const c = copy(), r = await c.run({ ...more, OTHER_START: '1' });
    assert.deepEqual([r.code, r.launched], [0, 1], `${JSON.stringify(more)}:\n${r.out}`);
    assert.doesNotMatch(r.out, /disk|could not|Could not/, JSON.stringify(more));
  }
});

test('no folder for a new Node.js can be made, and the private one there is broken: it is not said to have been fetched', { skip: skip || (!windows && 'a matter of the Windows file') }, async () => {
  const c = copy(), node = path.join(c.bridge, '.local', 'node');
  fs.mkdirSync(node, { recursive: true });
  fs.writeFileSync(path.join(node, 'npm.cmd'), '@exit /b 1\r\n');                 // there, and the Node.js beside it does not run
  for (let i = 1; i <= 99; i++) fs.writeFileSync(path.join(c.bridge, '.local', `node-new-${i}`), '');
  const r = await c.run();
  assert.match(r.out, /The file could not be saved\./);
  assert.doesNotMatch(r.out, /was fetched/);
  assert.deepEqual([r.code, r.launched], [1, 0], r.out);
});

// ten times on Windows, where one of the two once ended with "could not be unpacked"
test('two first starts at once: both open the app, and the parts are fetched once', { skip }, async () => {
  for (let i = 0; i < (windows ? 10 : 1); i++) {
    const c = copy(), both = await Promise.all([c.run(), c.run()]);
    for (const r of both) assert.equal(r.code, 0, both.map((b) => b.out).join('\n----\n'));
    assert.deepEqual(c.local(), ['deps-6', 'node']);
    assert.equal(both.filter((r) => /App parts: +downloaded\./.test(r.out)).length, 1);
  }
});

test('a folder name with the character that stands between folders in the PATH: said before anything is fetched', { skip }, async () => {
  const c = copy(windows ? 'mine; yours & (his)' : '12:22 AI'), r = await c.run();
  assert.match(r.out, windows ? /has a ; in it\.\nRename that folder/ : /has a "\/" or a ":" in it\. Rename that folder/);
  assert.deepEqual([r.code, r.curl], [1, 0]);
});

test("a Mac with Apple's chip gets a Node.js for that chip, also when the one that is here is for Intel", { skip: skip || (windows && 'a matter of Macs') }, async () => {
  const c = copy(), mac = path.join(tmp, 'mac');
  standIns(mac);
  const sh = (name, line) => fs.writeFileSync(path.join(mac, name), `#!/bin/sh\n${line}\n`, { mode: 0o755 });
  sh('uname', '[ "$1" = -s ] && echo Darwin || echo x86_64');              // what Terminal says under Rosetta
  sh('sysctl', 'echo 1');
  sh('node', '[ "$1" = -p ] && echo x64; exit 0');                         // new enough, but for Intel
  const r = await c.run({ SUM_IS: sums.find((m) => m[1] === 'Darwin-arm64')[2] }, { stand: mac });
  assert.equal(r.curl, 1, r.out);
  assert.match(ran(`${c.dir}.log`, 'curl')[0], /darwin-arm64\.tar\.gz$/);
  sh('sysctl', 'echo 0; exit 1');
  const intel = copy(), i = await intel.run({}, { stand: mac });
  assert.equal(i.curl, 0, 'an Intel Mac keeps its own');
});

test('Linux without curl: wget does it', { skip: skip || (!linux && 'a matter of Linux') }, async () => {
  const few = path.join(tmp, 'few');                                      // a PATH of its own, because curl is in the system's folder
  standIns(few, ['tar', 'npm', 'node', 'sha256sum']);
  for (const tool of ['dirname', 'uname', 'mkdir', 'mv', 'rm', 'cut', 'sh']) fs.symlinkSync(fs.realpathSync(['/usr/bin', '/bin'].map((d) => path.join(d, tool)).find(fs.existsSync)), path.join(few, tool));
  const wget = (body) => fs.writeFileSync(path.join(few, 'wget'), `#!/bin/sh\necho "wget $*" >> "$STUB_LOG"\n${body}\n`, { mode: 0o755 });
  const only = async (c, env) => { const kept = system.splice(0); try { return await c.run(env, { stand: few }); } finally { system.push(...kept); } };
  if (fs.existsSync('/usr/local/bin/curl') || fs.existsSync('/usr/local/bin/wget')) return;   // the start file looks there too
  const c = copy();
  let r = await only(c);
  assert.match(r.out, /neither curl nor wget/);
  wget('exit 4');
  r = await only(c);
  assert.match(r.out, /nodejs\.org could not be reached/);
  wget(`while [ "$1" != -O ]; do shift; done; printf %s "node" > "$2"`);
  r = await only(c);
  assert.deepEqual([r.code, r.launched], [0, 1], r.out);
});
