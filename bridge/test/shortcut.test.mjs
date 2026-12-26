// The button that puts CanUEven on the desktop, in Applications or in the app menu: what is written, what is never
// touched, and who may press it. Everything happens in made-up folders. On Windows, Windows itself also writes a real
// shortcut, into a made-up desktop. Starting CanUEven with one is test/real-shortcut.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MARK, POWERSHELL, MAC_ABOUT, possible, readLink, menuEntry, macScript, makeShortcut, removeShortcut, leaveShortcut, shortcutState } from '../app/shortcut.mjs';
import { shortcutBox } from '../panel/shortcut.js';
import * as screens from '../panel/screens.js';
import { wordsIn } from '../glasses/language.js';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const windows = process.platform === 'win32', bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'canueven-shortcut-'));
test.after(() => fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
const ODD = `Can U Even (1) & it's $HOME 100% %f \`x\`${windows ? '' : ' "q" \\n'} 眼镜`;   // Windows allows no " and no \ in a name
const SYSTEMS = ['linux', 'darwin', 'win32'];
const START = { linux: 'linux-start.sh', darwin: 'mac-start.command', win32: 'windows-start.bat' };
const NAME = { linux: 'canueven.desktop', darwin: 'CanUEven.app', win32: 'CanUEven.lnk' };

/** A .lnk file as Windows lays it out: a target list and a disk part that are skipped, and three texts. */
function linkBytes({ about, folder, unicode = true }) {
  const head = Buffer.alloc(0x4c); head.writeUInt32LE(0x4c, 0); head.writeUInt32LE(0x21401, 4);
  Buffer.from('0000000c0000000000046', 'hex').copy(head, 8); head.writeUInt32LE(1 | 2 | 4 | 8 | 16 | (unicode ? 128 : 0), 20);
  const list = Buffer.from([4, 0, 9, 9, 0, 0]), disk = Buffer.alloc(28, 7); disk.writeUInt32LE(28, 0);
  const text = (s) => { const n = Buffer.alloc(2); n.writeUInt16LE(s.length); return Buffer.concat([n, Buffer.from(s, unicode ? 'utf16le' : 'latin1')]); };
  return Buffer.concat([head, list, disk, text(about), text('..\\windows-start.bat'), text(folder), Buffer.alloc(4)]);
}
let n = 0;
/** A made-up computer: a project folder, a home folder, and for Windows a PowerShell that writes what it was told. */
function computer(platform, { name = ODD, homeOf = null } = {}) {
  const at = path.join(base, `c${++n}`), project = path.join(at, name), home = homeOf ?? path.join(at, 'home');
  fs.mkdirSync(path.join(project, 'bridge'), { recursive: true }); fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(path.join(project, START[platform]), '');
  const o = { platform, project, local: path.join(project, 'bridge', '.local'), system: { HOME: home, USERPROFILE: home, BRIDGE_TOKEN: 'secret', PSModulePath: 'x' }, asked: [] };
  const desktop = path.join(home, 'Desktop'); if (platform === 'win32') fs.mkdirSync(desktop, { recursive: true });
  o.run = async (script, env) => { o.asked.push({ script, env }); fs.writeFileSync(env.CUE_LINK, linkBytes({ about: env.CUE_MARK, folder: env.CUE_PROJECT })); return `${encodeURIComponent(desktop)}\r\n`; };
  o.place = { linux: path.join(home, '.local', 'share', 'applications', NAME.linux), darwin: path.join(home, 'Applications', NAME.darwin), win32: path.join(desktop, NAME.win32) }[platform];
  o.home = home;
  return o;
}
/** Every file and folder below a folder, with what is in the files. */
const all = (dir) => Object.fromEntries(fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = path.join(dir, e.name); return e.isDirectory() ? [[p, 'folder'], ...Object.entries(all(p))] : [[p, fs.readFileSync(p).toString('hex')]]; }));

/** The words of a menu entry's Exec line, taken apart as the desktop entry rules say. */
function execWords(line) {
  const value = line.replace(/^Exec=/, '').replace(/\\([\\sntr])/g, (_, c) => ({ '\\': '\\', s: ' ', n: '\n', t: '\t', r: '\r' })[c]);
  return [...value.matchAll(/"((?:[^"\\]|\\.)*)"|(\S+)/gs)].map(([, quoted, plain]) => { assert.doesNotMatch((quoted ?? plain).replace(/%%/g, ''), /%/); return (quoted ?? plain).replace(/%%/g, '%').replace(/\\(["`$\\])/g, '$1'); });
}

test('the menu entry and the Mac app start the right file, whatever the folder is called', () => {
  const l = computer('linux'), line = menuEntry(l).split('\n').find((x) => x.startsWith('Exec='));
  assert.deepEqual(execWords(line), ['/bin/bash', path.join(l.project, 'linux-start.sh')]);
  assert.match(menuEntry(l), /^\[Desktop Entry\]\n[^]*\nTerminal=true\n/);
  const m = computer('darwin'), script = macScript(m);
  assert.match(script, /^#!\/bin\/bash\n[^]*\nexec \/usr\/bin\/open '/);
  if (!windows) assert.equal(execFileSync('bash', ['-c', script.replace('exec /usr/bin/open', "printf '%s|'")]).toString(), `${path.join(m.project, 'mac-start.command')}|`);
  assert.doesNotMatch(script, /xattr|chmod|quarantine/);
  // Windows gets the folder's name as a variable, and no switch that loosens its rules
  assert.doesNotMatch(POWERSHELL, /policy|bypass|"/i);
});

test('macOS and the menu find nothing wrong with the files', { skip: process.platform === 'win32' && 'neither is on Windows' }, async (t) => {
  if (process.platform === 'darwin') { const f = path.join(base, 'Info.plist'); fs.writeFileSync(f, MAC_ABOUT); assert.match(execFileSync('/usr/bin/plutil', ['-lint', f]).toString(), /OK/); return; }
  const f = path.join(base, 'canueven.desktop'); fs.writeFileSync(f, menuEntry(computer('linux')));
  try { execFileSync('desktop-file-validate', [f], { stdio: 'pipe' }); } catch (e) { if (e.code === 'ENOENT') return t.skip('desktop-file-validate is not here'); throw new Error(`${e.stdout}${e.stderr}`); }
});

for (const platform of SYSTEMS) {
  test(`${platform}: made on request, once, and removed without a trace`, async () => {
    const o = computer(platform), before = all(o.home);
    assert.equal(possible(o), true); assert.deepEqual(shortcutState(o), { state: 'none', ask: 'make' });
    assert.deepEqual(all(o.home), before, 'looking writes nothing'); assert.equal(fs.existsSync(o.local), false); assert.equal(o.asked.length, 0, 'and starts nothing');
    assert.deepEqual(await makeShortcut(o), { said: 'made' });
    assert.deepEqual(shortcutState(o), { state: 'here', ask: '' }); assert.ok(fs.existsSync(o.place));
    const made = all(o.home), names = Object.keys(made).filter((p) => !(p in before) && made[p] !== 'folder');
    assert.equal(names.length, platform === 'darwin' ? 2 : 1); assert.ok(names.every((p) => p.startsWith(o.place)), names.join());
    if (platform === 'darwin' && !windows) assert.ok(fs.statSync(path.join(o.place, 'Contents', 'MacOS', 'start')).mode & 0o100);
    if (platform === 'win32') {
      const { env, script } = o.asked[0]; assert.equal(script, POWERSHELL);
      assert.equal(env.CUE_START, path.join(o.project, 'windows-start.bat')); assert.equal(env.CUE_PROJECT, o.project); assert.equal(env.CUE_PLAIN, '');
      assert.ok(!('BRIDGE_TOKEN' in env)); assert.ok(!('PSModulePath' in env));
      assert.deepEqual(fs.readdirSync(path.join(o.local, 'tmp')), []);
    }
    const asked = o.asked.length;
    assert.deepEqual(await makeShortcut(o), { said: 'made' }); assert.deepEqual(all(o.home), made, 'a second press changes nothing'); assert.equal(o.asked.length, asked);
    assert.deepEqual(removeShortcut(o), { said: 'removed' });
    assert.deepEqual(Object.entries(all(o.home)).filter(([p, what]) => !(p in before) && what !== 'folder'), []); assert.equal(fs.existsSync(o.place), false);
    assert.deepEqual(shortcutState(o), { state: 'none', ask: '' }, 'and Home does not ask again');
    assert.deepEqual(await makeShortcut(o), { said: 'made' }, 'but Settings can');
  });

  test(`${platform}: something else of that name is left alone`, async () => {
    const o = computer(platform), app = platform === 'darwin';
    fs.mkdirSync(app ? path.join(o.place, 'Contents') : path.dirname(o.place), { recursive: true });
    fs.writeFileSync(app ? path.join(o.place, 'Contents', 'Info.plist') : o.place, platform === 'win32' ? linkBytes({ about: 'mine', folder: o.project }) : '[Desktop Entry]\nExec=/bin/true\n');
    const before = all(o.home);
    for (const point of [false, true]) assert.deepEqual(await makeShortcut(o, { point }), { said: 'foreign' });
    removeShortcut(o); assert.deepEqual(all(o.home), before);
    if (windows) return;                                                    // a link needs rights of its own there
    fs.rmSync(o.place, { recursive: true }); const real = path.join(o.home, 'real'); fs.mkdirSync(real); fs.symlinkSync(real, o.place);
    assert.deepEqual(await makeShortcut(o), { said: 'foreign' }); removeShortcut(o); assert.equal(fs.readlinkSync(o.place), real);
  });

  test(`${platform}: one that starts another folder is reported, and changed only when asked`, async () => {
    const old = computer(platform), o = computer(platform, { homeOf: old.home, name: 'CanUEven new' });
    await makeShortcut(old); const before = all(o.home);
    assert.deepEqual(shortcutState(o), { state: 'elsewhere', ask: 'point', copy: true });
    const start = path.join(old.project, START[platform]); fs.renameSync(start, `${start}.gone`);
    assert.deepEqual(shortcutState(o), { state: 'elsewhere', ask: 'point' }, 'the old folder moved away: no second copy'); fs.renameSync(`${start}.gone`, start);
    assert.deepEqual(await makeShortcut(o), { said: 'elsewhere' }); assert.deepEqual(all(o.home), before);
    leaveShortcut(o); assert.deepEqual(shortcutState(o), { state: 'elsewhere', ask: '', copy: true }); assert.deepEqual(all(o.home), before);
    assert.deepEqual(await makeShortcut(o, { point: true }), { said: 'made' });
    assert.equal(shortcutState(o).state, 'here'); assert.equal(shortcutState(old).state, 'elsewhere');
    assert.deepEqual(Object.keys(all(o.home)).sort(), Object.keys(before).sort(), 'nothing is left beside it');
  });

  test(`${platform}: when it is not allowed, nothing stays behind and Home does not ask again`, async (t) => {
    const o = computer(platform), before = all(o.home), real = fs.renameSync;
    t.mock.method(fs, 'renameSync', (a, b) => { if (b === o.place) throw Object.assign(new Error('no'), { code: 'EPERM' }); return real(a, b); });
    assert.deepEqual(await makeShortcut(o), { said: 'refused' }); assert.deepEqual(all(o.home), before); assert.deepEqual(shortcutState(o), { state: 'none', ask: '' });
    t.mock.restoreAll();
    // one that is there already stays as it was
    await makeShortcut(o); const was = all(o.home), other = computer(platform, { homeOf: o.home, name: 'other' });
    let first = true;                                                      // the Mac puts the old one back with a second one
    t.mock.method(fs, 'renameSync', (a, b) => { if (b === o.place && first) { first = false; throw Object.assign(new Error('no'), { code: 'EPERM' }); } return real(a, b); });
    assert.deepEqual(await makeShortcut(other, { point: true }), { said: 'refused' }); assert.deepEqual(all(o.home), was); assert.deepEqual(shortcutState(other), { state: 'elsewhere', ask: '', copy: true });
  });
}

test('two computers with one OneDrive: the shortcut of the other one is not asked about again after this one was removed', async () => {
  const o = computer('win32', { name: 'here' }), other = path.join(o.home, 'OneDrive', 'Desktop', NAME.win32), theirs = linkBytes({ about: MARK, folder: 'C:\\Users\\else\\CanUEven' });
  fs.mkdirSync(path.dirname(other), { recursive: true }); fs.writeFileSync(other, theirs); o.system.OneDrive = path.join(o.home, 'OneDrive');
  assert.deepEqual(await makeShortcut(o, { point: true }), { said: 'made' }); assert.equal(shortcutState(o).state, 'here'); assert.ok(fs.existsSync(o.place));
  assert.deepEqual(removeShortcut(o), { said: 'removed' }); assert.equal(fs.existsSync(o.place), false); assert.deepEqual(fs.readFileSync(other), theirs);
  assert.equal(shortcutState(o).ask, '');
});

test('darwin: an app that cannot be deleted is still there, as the box says', async (t) => {
  const o = computer('darwin'); await makeShortcut(o); const was = all(o.home);
  t.mock.method(fs, 'rmSync', () => { throw Object.assign(new Error('no'), { code: 'EPERM' }); });
  assert.deepEqual(removeShortcut(o), { said: 'kept' }); assert.deepEqual(all(o.home), was);
});

test('Windows: a shortcut that lost letters of the folder name, or a PowerShell that is not allowed, leaves nothing', async () => {
  for (const run of [async (s, env) => { fs.writeFileSync(env.CUE_LINK, linkBytes({ about: env.CUE_MARK, folder: env.CUE_PROJECT.replace(/[^\x20-\x7e]/g, '?') })); return encodeURIComponent('x'); }, async () => { throw new Error('blocked'); }, async () => '']) {
    const o = computer('win32'), before = all(o.home); Object.assign(o, { run, desktop: path.dirname(o.place) });
    assert.deepEqual(await makeShortcut(o), { said: 'refused' }); assert.deepEqual(all(o.home), before); assert.deepEqual(fs.readdirSync(path.join(o.local, 'tmp')), []);
  }
  assert.deepEqual(readLink(linkBytes({ about: MARK, folder: 'C:\\x', unicode: false })), { about: MARK, folder: 'C:\\x' });
  const whole = linkBytes({ about: MARK, folder: 'C:\\眼镜' }); assert.deepEqual(readLink(whole), { about: MARK, folder: 'C:\\眼镜' });
  for (let i = 0; i < whole.length - 4; i += 3) assert.equal(readLink(whole.subarray(0, i)), null, `cut at ${i}`);
});

test('Windows itself writes the shortcut, for a plain folder name and for any other', { skip: !windows && 'only on Windows' }, async () => {
  for (const name of ['CanUEven main (1)', ODD]) {
    const o = computer('win32', { name }); Object.assign(o, { run: undefined, system: process.env, desktop: path.dirname(o.place), wait: 120000 });   // a busy machine may take its time
    assert.deepEqual(await makeShortcut(o), { said: 'made' }, name);
    const link = fs.readFileSync(o.place); assert.deepEqual(readLink(link), { about: MARK, folder: o.project }, name);
    assert.ok(['utf16le', 'latin1'].some((letters) => link.includes(Buffer.from('windows-start.bat', letters))), `${name}: it starts something`);
  }
});

test('the menu folder can be another one, and a folder name with a line break gets no shortcut', { skip: windows && 'not a name Windows allows' }, async () => {
  const o = computer('linux', { name: 'plain' }), data = path.join(o.home, 'data'); o.system.XDG_DATA_HOME = data;
  await makeShortcut(o); assert.ok(fs.existsSync(path.join(data, 'applications', NAME.linux))); assert.equal(fs.existsSync(o.place), false);
  o.system.XDG_DATA_HOME = 'not/absolute'; await makeShortcut(o); assert.ok(fs.existsSync(o.place));
  assert.equal(possible(computer('linux', { name: 'a\nb' })), false); assert.equal(possible({ ...o, platform: 'freebsd' }), false);
  fs.rmSync(path.join(o.project, 'linux-start.sh')); assert.equal(possible(o), false, 'nothing to start');
});

test('the box says what to do in both languages, and offers no second way after a refusal', () => {
  const zh = wordsIn('zh', screens.ZH, screens.FORMS), seen = new Set();
  const box = (more) => { const b = shortcutBox({ home: true, ...more }); if (more.home !== false) for (const [x] of [...b.lines, ...b.buttons]) { seen.add(x); assert.match(zh(x), /[\u3400-\u9fff]/, x); } return b; };
  const does = (b) => b.buttons.map(([, what]) => what);
  for (const platform of SYSTEMS) {
    const none = { offered: true, platform, state: 'none', ask: 'make' }, there = { ...none, state: 'here', ask: '' }, moved = { ...none, state: 'elsewhere', ask: 'point' };
    assert.equal(box({ now: none, ready: false }).hidden, true, 'first this computer has to be ready');
    assert.deepEqual(does(box({ now: none })), ['make', 'no']);
    assert.deepEqual(does(box({ now: there, said: 'made' })), ['remove']); assert.equal(box({ now: there }).hidden, true);
    assert.deepEqual(does(box({ now: moved, ready: false })), ['point', 'no']);
    assert.match(box({ now: { ...moved, copy: true } }).lines[0][0], /second copy[^]*keeps its own settings/); assert.match(box({ now: moved }).lines[0][0], /points to another folder/);
    for (const said of ['refused', 'foreign', 'removed', 'kept']) { const b = box({ now: { ...none, ask: '' }, said }); assert.equal(b.hidden, false); assert.deepEqual(does(b), []); }
    assert.equal(box({ now: { ...none, ask: '' }, said: 'no' }).hidden, true);
    assert.deepEqual([none, there, moved].map((now) => does(box({ now, home: false }))), [['make'], ['remove'], ['point', 'remove']]);
  }
  const stopped = box({ now: { offered: true, platform: 'linux', state: 'none', ask: 'make' }, problem: 'CanUEven has stopped. Double-click the start file again and leave its window open.' });
  assert.match(stopped.lines.at(-1)[0], /^CanUEven has stopped/); assert.deepEqual(does(stopped), ['make', 'no'], 'and it can be pressed again');
  assert.equal(box({ now: { offered: false } }).hidden, true); assert.equal(box({ now: null }).hidden, true);
  for (const x of ['Start CanUEven from the desktop', 'Start CanUEven from Applications', 'Start CanUEven from the app menu', 'Put it there', 'No thanks', 'Removed. The CanUEven folder is as it was.']) assert.ok(seen.has(x), x);
  for (const said of ['refused', 'foreign']) assert.match(box({ now: { offered: true, platform: 'linux', state: 'none', ask: '' }, said }).lines[0][0], /Start CanUEven from its folder, as before\.$/, 'and what to do now');
});

// ---- the real program, in a copy of its folder and with a made-up home ---------------------
const LEFT_OUT = new Set(['node_modules', 'test', 'models', 'apps', 'kept', '.local', '.env', '.bridge-token', '.bridge-seal']);
function copyFolder(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) if (!LEFT_OUT.has(e.name)) { if (e.isDirectory()) copyFolder(path.join(from, e.name), path.join(to, e.name)); else fs.copyFileSync(path.join(from, e.name), path.join(to, e.name)); }
}
async function program(project, extra = {}) {
  const port = await freePort(), key = 'test-key-0123456789abcdefghijklmn', home = path.join(path.dirname(project), 'home'); fs.mkdirSync(home, { recursive: true });
  const child = spawn(process.execPath, ['server.mjs'], { cwd: path.join(project, 'bridge'), stdio: ['ignore', 'pipe', 'pipe'],
    env: cleanEnv({ HOME: home, USERPROFILE: home, OneDrive: undefined, OneDriveCommercial: undefined, XDG_DATA_HOME: undefined, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: key, LLM_URL: 'http://127.0.0.1:9/v1', START_LM_STUDIO: '0', STT_CMD: 'none', ...extra }) });
  let said = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { said += d; });
  const ask = (method, body, headers = {}) => new Promise((resolve, reject) => {
    const req = http.request({ agent: false, host: '127.0.0.1', port, method, path: `/k/${key}/pc/shortcut`, headers: { 'Content-Type': 'application/json', ...headers } }, (res) => { let t = ''; res.on('data', (d) => { t += d; }).on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* words */ } resolve({ status: res.statusCode, ...j }); }); });
    req.on('error', reject).end(body && JSON.stringify(body));
  });
  for (const until = Date.now() + 60000; ;) { try { await ask('GET'); break; } catch (e) { if (child.exitCode !== null || Date.now() > until) { child.kill(); throw new Error(`${e.message}\n${said}`); } await new Promise((r) => setTimeout(r, 50)); } }
  return { ask, home, own: { Origin: `http://127.0.0.1:${port}` }, stop: () => new Promise((r) => { if (child.exitCode !== null || child.signalCode !== null) return r(); child.once('exit', r); child.kill(); }) };
}

test('only the page on this computer can press the button, and it can name no place', async () => {
  const project = path.join(base, 'whole', 'CanUEven copy'), start = START[process.platform] ?? START.linux;
  copyFolder(bridge, path.join(project, 'bridge')); fs.symlinkSync(fs.realpathSync(path.join(bridge, 'node_modules')), path.join(project, 'bridge', 'node_modules'), 'junction');
  fs.writeFileSync(path.join(project, start), '');
  let p = await program(project);
  try {
    const first = await p.ask('GET'); assert.deepEqual([first.offered, first.platform, first.state, first.ask], [true, process.platform, 'none', 'make']);
    assert.equal((await p.ask('POST', { do: 'make' }, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await p.ask('POST', { do: 'make' }, { Origin: 'http://127.0.0.1:1' })).status, 403);
    for (const method of ['GET', 'POST']) { const r = await p.ask(method, { do: 'make' }, { 'X-Forwarded-For': '192.168.1.7' }); assert.ok([403, 404].includes(r.status), `a phone: ${r.status}`); assert.equal(r.offered, undefined); }
    for (const body of [{}, { do: 'constructor' }, { do: '/etc/passwd' }, { do: ['make'], file: '/x' }]) assert.notEqual((await p.ask('POST', body, p.own)).status, 200, JSON.stringify(body));
    assert.deepEqual(all(p.home), {}, 'nothing was written');
    if (windows) { assert.equal((await p.ask('POST', { do: 'no' }, p.own)).ask, ''); return; }        // there it would be the real desktop
    const made = await p.ask('POST', { do: 'make', file: path.join(p.home, 'elsewhere') }, p.own); assert.deepEqual([made.status, made.said, made.state], [200, 'made', 'here']);
    assert.equal(fs.existsSync(path.join(p.home, 'elsewhere')), false);
    const file = process.platform === 'darwin' ? path.join(p.home, 'Applications', NAME.darwin, 'Contents', 'MacOS', 'start') : path.join(p.home, '.local', 'share', 'applications', NAME.linux);
    assert.ok(fs.readFileSync(file, 'utf8').includes(path.join(project, start)));
    assert.equal((await p.ask('POST', { do: 'remove' }, p.own)).said, 'removed'); assert.equal(fs.existsSync(file), false);
    await p.stop();
    p = await program(project, { DATA_DIR: path.join(base, 'whole', 'data') });
    assert.equal((await p.ask('GET')).offered, false); assert.notEqual((await p.ask('POST', { do: 'make' }, p.own)).status, 200); assert.equal(fs.existsSync(file), false);
  } finally { await p.stop(); }
});
