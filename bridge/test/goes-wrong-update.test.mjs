// An update that was cut off part-way, and something else gone wrong by the next start.
// Made-up copies in a temporary folder; nothing is downloaded.
import test, { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyStaged } from '../update.mjs';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const bridgeDir = fileURLToPath(new URL('..', import.meta.url));
const temps = [];
after(() => { for (const d of temps) fs.rmSync(d, { recursive: true, force: true }); });

const OLD = { 'bridge/package.json': '{"version":"1.0.0"}', 'bridge/a.mjs': 'a of 1.0.0', 'bridge/server.mjs': "console.log('THE APP OF 1.0.0 STARTED');" };
const NEW = { 'bridge/a.mjs': 'a of 2.0.0', 'bridge/b.mjs': 'only in 2.0.0', 'bridge/package.json': '{"version":"2.0.0"}', 'bridge/server.mjs': "console.log('THE APP OF 2.0.0 STARTED');" };

/** A copy whose install of 2.0.0 was cut off (the power went) after a.mjs and b.mjs were replaced. */
function cutOff() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-cut-'));
  temps.push(dir);
  const write = (p, data) => { const to = path.join(dir, ...p.split('/')); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); };
  for (const [p, data] of Object.entries(OLD)) write(p, data);
  const files = Object.entries(NEW).map(([p, data]) => { write(`bridge/.local/update/staged/${p}`, data); return { path: p, sha256: crypto.createHash('sha256').update(data).digest('hex'), exec: false }; });
  write('bridge/.local/update/ready.json', JSON.stringify({ version: '2.0.0', from: '1.0.0', sha: 'x', files }));
  write('bridge/.local/previous/files/bridge/a.mjs', OLD['bridge/a.mjs']);
  write('bridge/.local/previous/files/bridge/package.json', OLD['bridge/package.json']);
  write('bridge/.local/previous/files/bridge/server.mjs', OLD['bridge/server.mjs']);
  write('bridge/.local/previous/previous.json', JSON.stringify({ version: '1.0.0', replacedBy: '2.0.0', files: ['bridge/a.mjs', 'bridge/package.json', 'bridge/server.mjs'], added: ['bridge/b.mjs'], finished: false }));
  write('bridge/a.mjs', NEW['bridge/a.mjs']);
  write('bridge/b.mjs', NEW['bridge/b.mjs']);
  const read = (p) => { try { return fs.readFileSync(path.join(dir, ...p.split('/')), 'utf8'); } catch { return null; } };
  return { dir, local: path.join(dir, 'bridge', '.local'), write, read };
}
const allOld = (copy) => { for (const [p, data] of Object.entries(OLD)) assert.equal(copy.read(p), data, p); assert.equal(copy.read('bridge/b.mjs'), null, 'the added file is gone again'); };

test('cut off, and the download is damaged by the next start: the version before is put back whole', () => {
  const copy = cutOff();
  fs.rmSync(path.join(copy.local, 'update', 'staged', 'bridge', 'server.mjs'));   // a security tool took it
  const r = applyStaged({ projectDir: copy.dir, localDir: copy.local, log() {} });
  assert.equal(r.applied, false);
  assert.match(r.error, /changed or damaged/);
  assert.ok(!r.half);
  allOld(copy);                                                          // "Nothing was changed. CanUEven starts as it was" is true
});

test('cut off, damaged, and a file cannot be put back: not called undone, and tried again', (t) => {
  const copy = cutOff();
  fs.rmSync(path.join(copy.local, 'update', 'staged', 'bridge', 'server.mjs'));
  const real = fs.copyFileSync;
  t.mock.method(fs, 'copyFileSync', (from, to) => { if (String(to).endsWith('a.mjs')) throw Object.assign(new Error('busy'), { code: 'EBUSY' }); return real(from, to); });
  const r = applyStaged({ projectDir: copy.dir, localDir: copy.local, log() {} });
  assert.equal(r.half, true);
  assert.ok(fs.existsSync(path.join(copy.local, 'update', 'ready.json')));
});

test('cut off, the download damaged, but the new version is already whole: it is not put back', () => {
  const copy = cutOff();
  for (const [p, data] of Object.entries(NEW)) copy.write(p, data);      // all written, or a ZIP of it unzipped over the folder
  fs.rmSync(path.join(copy.local, 'update', 'staged', 'bridge', 'server.mjs'));
  const r = applyStaged({ projectDir: copy.dir, localDir: copy.local, log() {} });
  assert.ok(!r.half);
  assert.ok(!r.error, r.error);
  for (const [p, data] of Object.entries(NEW)) assert.equal(copy.read(p), data, p);
  assert.equal(JSON.parse(copy.read('bridge/.local/previous/previous.json')).finished, true);
  assert.equal(copy.read('bridge/.local/update/ready.json'), null);
});

test('put back after a damaged download: the record of the cut-off install is closed', () => {
  const copy = cutOff();
  fs.rmSync(path.join(copy.local, 'update', 'staged', 'bridge', 'server.mjs'));
  applyStaged({ projectDir: copy.dir, localDir: copy.local, log() {} });
  assert.equal(JSON.parse(copy.read('bridge/.local/previous/previous.json')).finished, true);   // or a later start takes it for half done
});

/** The real launcher in the copy, with stand-ins for what it loads afterwards. */
function withLauncher(copy) {
  for (const p of ['app/launch.mjs', 'app/again.mjs', 'update.mjs', 'proxy.mjs', 'lib.mjs', 'settings.mjs', 'copilot-models.mjs']) copy.write(`bridge/${p}`, fs.readFileSync(path.join(bridgeDir, ...p.split('/'))));
  copy.write('bridge/app/window.mjs', "export const NOTE_NAME = 'n', OLD_NODE = ''; export const programPath = () => '', programOnDisk = () => false, partsHere = () => false, windowChoice = () => 'off', windowPlan = () => 'browser', windowNodeProblem = () => '', fetchProgram = () => {}, rememberNoWindow = () => {}, noted = () => false;");
  copy.write('bridge/start.mjs', "import './server.mjs';");
  fs.symlinkSync(path.join(bridgeDir, 'node_modules'), path.join(copy.dir, 'bridge', 'node_modules'), 'junction');
}
/** Another program holds CanUEven's port while its launcher runs. */
async function launchWithPortTaken(copy) {
  const port = await freePort();
  const other = net.createServer();
  await new Promise((r) => other.listen(port, '127.0.0.1', r));
  try {
    return await new Promise((r) => { execFile(process.execPath, [path.join(copy.dir, 'bridge', 'app', 'launch.mjs')], { encoding: 'utf8', timeout: 60000, env: cleanEnv({ PORT: String(port), HOST: '127.0.0.1', DATA_DIR: undefined }) }, (e, stdout, stderr) => r({ status: e ? e.code : 0, stdout, stderr })); });
  } finally { await new Promise((r) => other.close(r)); }
}

// Each waits for a launcher that asks the taken port a few times: side by side.
describe('another program holds the port', { concurrency: 2 }, () => {
test('cut off, damaged, and a kept file is gone too: not started, and the window says how to get out without losing anything', async () => {
  const copy = cutOff();
  withLauncher(copy);
  fs.rmSync(path.join(copy.local, 'update', 'staged', 'bridge', 'server.mjs'));
  fs.rmSync(path.join(copy.local, 'previous', 'files', 'bridge', 'a.mjs'));
  const r = await launchWithPortTaken(copy);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /only partly installed/);
  assert.match(r.stdout, /ZIP[\s\S]*next to this folder[\s\S]*Keep this folder/);
  const [, page, part] = r.stdout.match(/(\S+\.md) says which of your things to\s+copy across, under "([^"]+)"/);
  const there = fs.readFileSync(path.join(bridgeDir, '..', page), 'utf8').split(`### ${part}\n`)[1].split(/\n##/)[0];
  for (const own of ['.env', '.bridge-token', '.bridge-seal', 'kept', 'apps']) assert.ok(there.includes(own), `the page it names lists ${own}`);
});

test('cut off, and another program holds the port: a half-installed copy is not started', async () => {
  const copy = cutOff();
  withLauncher(copy);
  const r = await launchWithPortTaken(copy);
  assert.match(r.stdout, /version 2\.0\.0 is installed/, r.stdout + r.stderr);
  assert.match(r.stdout, /THE APP OF 2\.0\.0 STARTED/, r.stderr);
  assert.doesNotMatch(r.stdout, /THE APP OF 1\.0\.0/);
});
});

test('put back after a cut: no half-written copy of a new file is left behind', (t) => {
  const copy = cutOff();
  copy.write('bridge/b.mjs.updating', 'only in');                        // the power went while it was written
  const real = fs.copyFileSync;
  t.mock.method(fs, 'copyFileSync', (from, to) => { if (String(to).endsWith('server.mjs.updating')) throw Object.assign(new Error('full'), { code: 'ENOSPC' }); return real(from, to); });
  const r = applyStaged({ projectDir: copy.dir, localDir: copy.local, log() {} });
  assert.ok(!r.half, r.error);
  allOld(copy);
  assert.equal(copy.read('bridge/b.mjs.updating'), null);
});
