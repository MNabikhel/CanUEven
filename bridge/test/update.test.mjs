// Updating from inside the app. A stand-in for GitHub runs on this computer; the checks
// make sure that a version is offered only when it is newer, that a download is refused
// on any doubt, and that putting a version in place never touches what belongs to this
// computer and is undone when anything fails. Nothing here contacts the real GitHub.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import {
  REPO, updateSource, isVersion, compareVersions, safePath, isProtected, readTar,
  checkForUpdate, downloadUpdate, updateState, forgetUpdate, applyStaged, isCheckout,
} from '../update.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const bridgeDir = path.join(here, '..');
const SHA = '4f'.repeat(20);
const KEY = 'test-key-0123456789abcdefghijklmn';
const temps = [];
const tempDir = (name) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `canueven-${name}-`)); temps.push(d); return d; };
const isBat = (p) => /\.(bat|cmd)$/i.test(p);
const crlf = (data) => Buffer.from(data.toString('latin1').replace(/\r?\n/g, '\r\n'), 'latin1');

// ---- a .tar.gz the way GitHub makes one ---------------------------------------------
function header(name, size, type, mode = 0o644, link = '') {
  const h = Buffer.alloc(512);
  h.write(name, 0, 100, 'utf8');
  h.write(`${mode.toString(8).padStart(7, '0')}\0`, 100);
  h.write('0000000\0', 108); h.write('0000000\0', 116);
  h.write(`${size.toString(8).padStart(11, '0')}\0`, 124);
  h.write('00000000000\0', 136);
  h.fill(' ', 148, 156);
  h.write(type, 156);
  h.write(link, 157, 100, 'utf8');
  h.write('ustar\x0000', 257);
  let sum = 0; for (const b of h) sum += b;
  h.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  return h;
}
const padded = (data) => Buffer.concat([data, Buffer.alloc((512 - (data.length % 512)) % 512)]);
function note(key, value) {                                    // "<length> key=value\n", the length counting itself
  const rest = Buffer.byteLength(` ${key}=${value}\n`);
  let n = rest + String(rest).length;
  if (String(n).length + rest !== n) n = rest + String(n).length;
  return Buffer.from(`${n} ${key}=${value}\n`);
}
/** entries: [{ path, data, exec, link }]. Start files for Windows get Windows line ends, as in GitHub's archives. */
function archive(entries, { commit = SHA, top = 'CanUEven-HEAD' } = {}) {
  const parts = [];
  if (commit) { const n = note('comment', commit); parts.push(header('pax_global_header', n.length, 'g'), padded(n)); }
  parts.push(header(`${top}/`, 0, '5', 0o755));
  for (const e of entries) {
    const name = `${top}/${e.path}`;
    if (e.link) { parts.push(header(name, 0, '2', 0o777, e.link)); continue; }
    const data = isBat(e.path) ? crlf(e.data) : e.data;
    if (Buffer.byteLength(name) > 100) { const n = note('path', name); parts.push(header('PaxHeader', n.length, 'x'), padded(n)); }
    parts.push(header(name.slice(0, 100), data.length, '0', e.exec ? 0o755 : 0o644), padded(data));
  }
  parts.push(Buffer.alloc(1024));
  return Buffer.concat(parts);
}

/** The files of a version, as GitHub keeps them. */
const version = (v, more = {}) => new Map(Object.entries({
  'README.md': `CanUEven ${v}\n`,
  'mac-start.command': '#!/bin/bash\nDEPS=3\necho start\n',
  'windows-start.bat': '@echo off\necho start\n',
  'bridge/package.json': JSON.stringify({ name: 'canueven', version: v }),
  'bridge/package-lock.json': JSON.stringify({ name: 'canueven', version: v, packages: { '': { name: 'canueven', version: v }, 'node_modules/part': { version: '1.0.0' } } }),
  'bridge/server.mjs': `// the server of ${v}\n`,
  'bridge/app/launch.mjs': `// the launcher of ${v}\n`,
  'bridge/.env.example': 'PORT=8787\n',
  ...more,
}).filter(([, d]) => d !== null).map(([p, d]) => [p, Buffer.from(d)]));
const EXEC = new Set(['mac-start.command']);

// ---- the stand-in for GitHub --------------------------------------------------------
// repo.files is what "GitHub holds"; the other fields bend single answers for a test.
const repo = { files: version('0.5.0'), sha: SHA, entries: null, commit: SHA, packed: null, raw: null, status: 0, asked: [], drop: new Map() };
function reset(files = version('0.5.0')) { Object.assign(repo, { files, sha: SHA, entries: null, commit: SHA, packed: null, raw: null, status: 0, asked: [], drop: new Map() }); }
const gitHub = http.createServer((req, res) => {
  repo.asked.push(req.url);
  for (const [part, times] of repo.drop) if (times > 0 && req.url.endsWith(part)) { repo.drop.set(part, times - 1); return req.socket.destroy(); }   // an answer that never comes
  if (repo.status) { res.writeHead(repo.status); return res.end('<html>blocked</html>'); }
  if (req.url === `/files/${REPO}/tar.gz/HEAD`) {
    const entries = repo.entries ?? [...repo.files].map(([p, data]) => ({ path: p, data, exec: EXEC.has(p) }));
    res.writeHead(200, { 'Content-Type': 'application/x-gzip' });
    return res.end(repo.packed ?? zlib.gzipSync(archive(entries, { commit: repo.commit })));
  }
  const m = req.url.match(/^\/raw\/[^/]+\/[^/]+\/([^/]+)\/(.+)$/);
  const file = m && req.url.startsWith(`/raw/${REPO}/`) && (m[1] === 'HEAD' || m[1] === repo.sha) ? (repo.raw ?? repo.files).get(decodeURIComponent(m[2])) : undefined;
  if (file === undefined) { res.writeHead(404); return res.end('404: Not Found'); }
  res.writeHead(200); res.end(file);
});
let source;
before(async () => {
  await new Promise((r) => gitHub.listen(0, '127.0.0.1', r));
  source = updateSource({ UPDATE_TEST_SOURCE: `http://127.0.0.1:${gitHub.address().port}` });
});
after(() => { gitHub.close(); for (const d of temps) fs.rmSync(d, { recursive: true, force: true }); });

// ---- a copy of CanUEven on "this computer", with what belongs to this computer ---------
const OWN = {
  'bridge/.env': 'PROVIDER=openai\nOPENAI_API_KEY=sk-this-must-stay\n',
  'bridge/.bridge-token': 'the-key-in-the-code-on-the-phone',
  'bridge/.bridge-seal': '{"made":"up"}',
  'bridge/apps/0123456789ab/index.html': '<h1>a game the AI built</h1>',
  'bridge/models/speech/model.bin': 'the speech model',
  'bridge/node_modules/part/index.js': 'export default 1;',
  'bridge/window-not-available.txt': 'not on this computer',
  'bridge/.local/deps-3': '',
  'my-notes.txt': 'something the owner put in the folder',
};
function installed(files = version('0.4.0')) {
  const dir = tempDir('copy');
  const write = (p, data) => { const to = path.join(dir, ...p.split('/')); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); };
  for (const [p, data] of files) write(p, isBat(p) ? crlf(data) : data);
  for (const [p, data] of Object.entries(OWN)) write(p, data);
  return { dir, local: path.join(dir, 'bridge', '.local'), write };
}
const read = (dir, p) => { try { return fs.readFileSync(path.join(dir, ...p.split('/')), 'utf8'); } catch { return null; } };
const ownData = (dir) => Object.fromEntries(Object.keys(OWN).map((p) => [p, read(dir, p)]));
const download = (copy, current = '0.4.0') => downloadUpdate({ current, projectDir: copy.dir, localDir: copy.local, source });
const noParts = () => { throw new Error('no parts should be fetched here'); };

// ---- the small pieces -----------------------------------------------------------------
test('version numbers: only plain ones count, and they are compared as numbers', () => {
  for (const v of ['0.4.0', '1.0.0', '12.345.6']) assert.ok(isVersion(v), v);
  for (const v of ['', '1.0', 'v1.0.0', '1.0.0-beta', '1.0.0\n', '1.0.0 ; rm', 100, null, undefined]) assert.ok(!isVersion(v), String(v));
  assert.ok(compareVersions('0.10.0', '0.9.9') > 0);
  assert.ok(compareVersions('1.0.0', '0.99.99') > 0);
  assert.ok(compareVersions('0.4.1', '0.4.0') > 0);
  assert.equal(compareVersions('0.4.0', '0.4.0'), 0);
  assert.ok(compareVersions('0.3.9', '0.4.0') < 0);
});

test('a file name that could leave the folder, or that Windows reads differently, is refused', () => {
  for (const p of ['bridge/server.mjs', 'README.md', 'docs/work-iq.md', 'bridge/test/fixtures/fake-electron/install.js', 'bridge/console.mjs', 'bridge/null.js']) assert.equal(safePath(p), p);
  for (const p of ['bridge/nul', 'bridge/CON.js', 'aux', 'bridge/com1.txt', 'LPT9', '../outside.txt', 'bridge/../../x', '/etc/passwd', 'C:/Windows/x', 'bridge\\server.mjs', 'bridge//x', 'bridge/./x', 'bridge/x.', 'bridge/x ', 'a:b', '', 'x\0y', 'x'.repeat(301), null]) {
    assert.throws(() => safePath(p), /not safe to use/, String(p));
  }
});

test('what belongs to this computer is known as such', () => {
  for (const p of ['bridge/.env', 'bridge/.env.local', 'bridge/.ENV', 'bridge/.bridge-token', 'bridge/.bridge-seal', 'bridge/.bridge-seal.new', 'bridge/apps/abc/index.html', 'bridge/models/x.bin', 'bridge/.local/update/ready.json',
    'bridge/node_modules/x/index.js', 'bridge/window-not-available.txt', '.git/config', '.git']) assert.ok(isProtected(p), p);
  for (const p of ['bridge/.env.example', 'bridge/server.mjs', 'bridge/app/launch.mjs', 'bridge/apps.mjs', '.gitignore', '.gitattributes', 'README.md']) assert.ok(!isProtected(p), p);
});

test('an archive is read: files, which may be run, long names, and the exact version it says it is', () => {
  const long = `bridge/${'deep/'.repeat(25)}file.mjs`;
  const { files, commit } = readTar(archive([
    { path: 'mac-start.command', data: Buffer.from('#!/bin/bash\n'), exec: true },
    { path: 'bridge/server.mjs', data: Buffer.from('x'.repeat(1500)) },
    { path: long, data: Buffer.from('far down') },
    { path: 'empty.txt', data: Buffer.alloc(0) },
  ]));
  assert.equal(commit, SHA);
  assert.deepEqual(files.map((f) => [f.path, f.data.length, f.exec]), [
    ['CanUEven-HEAD/mac-start.command', 12, true], ['CanUEven-HEAD/bridge/server.mjs', 1500, false], [`CanUEven-HEAD/${long}`, 8, false], ['CanUEven-HEAD/empty.txt', 0, false],
  ]);
  assert.equal(readTar(archive([], { commit: '' })).commit, '');
  assert.throws(() => readTar(archive([{ path: 'bridge/link', link: '/etc/passwd' }])), /does not handle/);
  assert.throws(() => readTar(archive([{ path: 'bridge/server.mjs', data: Buffer.from('x'.repeat(1500)) }]).subarray(0, 1800)), /cut short or damaged/);
});

test('the stand-in for GitHub is accepted only on this computer', () => {
  assert.match(updateSource({}).raw, /^https:\/\/raw\.githubusercontent\.com$/);
  assert.match(updateSource({}).files, /^https:\/\/codeload\.github\.com$/);
  for (const elsewhere of ['http://example.com:8080', 'https://127.0.0.1:8080', 'http://192.168.1.5:8080']) {
    assert.throws(() => updateSource({ UPDATE_TEST_SOURCE: elsewhere }), /only for the automated checks/, elsewhere);
  }
});

// ---- what this copy would offer as a release ---------------------------------------------
// A raised version on the default branch is offered to every copy, and the app links to
// CHANGELOG.md for what changed, so the version comes with its entry and its lockfile.
test('the version in package.json is also in package-lock.json and heads CHANGELOG.md', () => {
  const { version: v } = JSON.parse(fs.readFileSync(path.join(bridgeDir, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(bridgeDir, 'package-lock.json'), 'utf8'));
  const message = `Raise version in bridge/package-lock.json too (both places) to ${v}`;
  assert.equal(lock.version, v, message);
  assert.equal(lock.packages?.['']?.version, v, message);
  const changelog = fs.readFileSync(path.join(bridgeDir, '..', 'CHANGELOG.md'), 'utf8').replace(/\r\n/g, '\n');
  const heading = changelog.match(/^## (.+)$/m)?.[0] ?? '';
  assert.equal(heading, `## ${v}`, `CHANGELOG.md must start its list with an entry headed '## ${v}' for the version in bridge/package.json (found '${heading}')`);
});

// The updater refuses a whole version when one file in it has a name it will not use, a
// name of this computer's own, or is a link, so one such file on the default branch would
// stop "Download version..." for everyone. Git's own list is what GitHub packs; a copy
// without Git (a ZIP) has nothing to check here.
test('every file of this project is one the updater accepts', (t) => {
  const root = path.join(bridgeDir, '..');
  if (!fs.existsSync(path.join(root, '.git'))) return t.skip('not a Git checkout');
  const r = spawnSync('git', ['ls-files', '-s', '-z'], { cwd: root, encoding: 'utf8' });
  if (r.error || r.status !== 0) return t.skip('git is not available');
  const seen = new Map();
  const problems = [];
  for (const row of r.stdout.split('\0').filter(Boolean)) {
    const tab = row.indexOf('\t');
    const [mode] = row.slice(0, tab).split(' ');
    const p = row.slice(tab + 1);
    if (seen.get(p.toLowerCase()) === p) continue;                       // the same file again, in the middle of a merge
    try { safePath(p); } catch { problems.push(`${p}: a name the updater will not use`); }
    if (isProtected(p)) problems.push(`${p}: a name that belongs to each computer`);
    if (mode !== '100644' && mode !== '100755') problems.push(`${p}: not a plain file (a link or another repository)`);
    if (p.split('/').some((part) => /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i.test(part))) problems.push(`${p}: a name Windows keeps for a device`);
    const lower = p.toLowerCase();
    if (seen.has(lower)) problems.push(`${p}: the same name as ${seen.get(lower)} on Windows and macOS`);
    else seen.set(lower, p);
  }
  for (const p of ['bridge/package.json', 'bridge/app/launch.mjs', 'bridge/server.mjs']) if (!seen.has(p)) problems.push(`${p}: missing`);
  assert.deepEqual(problems, [], `Files the updater would refuse, so every update would fail: ${problems.join('; ')}`);
});

// ---- is there a newer version? --------------------------------------------------------
test('checking: a higher number is newer; the same or a lower one never is', async () => {
  reset();
  assert.deepEqual(await checkForUpdate({ current: '0.4.0', source }), { current: '0.4.0', latest: '0.5.0', newer: true });
  assert.deepEqual(repo.asked, [`/raw/${REPO}/HEAD/bridge/package.json`], 'one request, for one public file');
  assert.equal((await checkForUpdate({ current: '0.5.0', source })).newer, false);
  assert.equal((await checkForUpdate({ current: '0.6.0', source })).newer, false);
  assert.equal((await checkForUpdate({ current: '0.10.0', source })).newer, false);
});

test('checking: a blocked network, or a reply that is not a version, gives a plain reason', async () => {
  reset();
  repo.status = 403;
  await assert.rejects(checkForUpdate({ current: '0.4.0', source }), /GitHub is not answering this network right now/);
  repo.status = 0;
  repo.raw = new Map([['bridge/package.json', Buffer.from('<html>This site is blocked by your administrator</html>')]]);
  await assert.rejects(checkForUpdate({ current: '0.4.0', source }), /did not send a version number that can be read/);
  repo.raw = new Map([['bridge/package.json', Buffer.from(JSON.stringify({ version: '9.9.9; rm -rf' }))]]);
  await assert.rejects(checkForUpdate({ current: '0.4.0', source }), /did not send a version number that can be read/);
  const nowhere = updateSource({ UPDATE_TEST_SOURCE: `http://127.0.0.1:${await freePort()}` });
  await assert.rejects(checkForUpdate({ current: '0.4.0', source: nowhere }), /Can't reach GitHub from this computer/);
});

// ---- downloading ----------------------------------------------------------------------
test('downloading: every file is compared with what GitHub holds, then kept for the next start', async () => {
  reset();
  const copy = installed();
  const before = ownData(copy.dir);
  assert.deepEqual(await download(copy), { version: '0.5.0', sha: SHA });
  assert.deepEqual(updateState(copy.local), { ready: '0.5.0', failed: null });
  const ready = JSON.parse(read(copy.local, 'update/ready.json'));
  assert.equal(ready.from, '0.4.0');
  assert.deepEqual(ready.files.map((f) => f.path).sort(), [...repo.files.keys()].sort());
  assert.deepEqual(ready.files.filter((f) => f.exec).map((f) => f.path), ['mac-start.command']);
  assert.equal(read(copy.local, 'update/staged/bridge/server.mjs'), '// the server of 0.5.0\n');
  assert.equal(read(copy.local, 'update/staged/windows-start.bat'), '@echo off\r\necho start\r\n', 'the Windows start file keeps its Windows line ends');
  // nothing of the copy itself has changed yet
  assert.equal(read(copy.dir, 'bridge/server.mjs'), '// the server of 0.4.0\n');
  assert.deepEqual(ownData(copy.dir), before);
  // GitHub was asked for the download and for each file of exactly that version, and nothing else
  assert.equal(repo.asked[0], `/files/${REPO}/tar.gz/HEAD`);
  assert.ok(repo.asked.slice(1).every((u) => u.startsWith(`/raw/${REPO}/${SHA}/`)), repo.asked.join('\n'));
  // a file that is here already, byte for byte, is not asked for
  const same = ['mac-start.command', 'windows-start.bat', 'bridge/.env.example'];
  for (const p of same) assert.ok(!repo.asked.some((u) => u.endsWith(`/${p}`)), p);
  assert.equal(repo.asked.length, 1 + repo.files.size - same.length);

  forgetUpdate(copy.local);
  assert.deepEqual(updateState(copy.local), { ready: '', failed: null });
  assert.equal(fs.existsSync(path.join(copy.local, 'update')), false);
});

test('downloading: refused on any doubt, and then nothing is left waiting', async (t) => {
  const refused = async (name, bend, reason, current = '0.4.0') => {
    await t.test(name, async () => {
      reset();
      const copy = installed();
      bend(copy);
      await assert.rejects(download(copy, current), reason);
      assert.deepEqual(updateState(copy.local), { ready: '', failed: null });
      assert.equal(fs.existsSync(path.join(copy.local, 'update', 'ready.json')), false);
      assert.equal(read(copy.dir, 'bridge/server.mjs'), '// the server of 0.4.0\n');
    });
  };
  const withEntry = (entry) => () => { repo.entries = [...repo.files].map(([p, data]) => ({ path: p, data })).concat(entry); };

  await refused('the same version', () => {}, /nothing newer than version 0\.5\.0/, '0.5.0');
  await refused('an older version', () => {}, /nothing newer than version 0\.6\.0/, '0.6.0');
  await refused('a file that is not the one GitHub holds', () => {
    repo.raw = new Map(repo.files); repo.raw.set('bridge/server.mjs', Buffer.from('// the server of 0.5.0, as GitHub has it\n'));
  }, /"bridge\/server\.mjs" in the download is not the file GitHub holds/);
  await refused('a file GitHub does not have', withEntry({ path: 'bridge/extra.mjs', data: Buffer.from('slipped in') }), /"bridge\/extra\.mjs", which GitHub does not have in this version/);
  await refused('a file that would replace the settings and keys', withEntry({ path: 'bridge/.env', data: Buffer.from('PROVIDER=openai\n') }), /wants to replace "bridge\/\.env", which belongs to this computer/);
  await refused('a file that would replace an app the AI built', withEntry({ path: 'bridge/apps/0123456789ab/index.html', data: Buffer.from('x') }), /belongs to this computer/);
  await refused('a file name that leaves the folder', withEntry({ path: '../../outside.txt', data: Buffer.from('x') }), /not safe to use/);
  await refused('two files whose names differ only in capital letters', withEntry({ path: 'readme.md', data: Buffer.from('x') }), /differ only in capital letters/);
  await refused('a link', withEntry({ path: 'bridge/link', link: '../../outside' }), /does not handle/);
  await refused('a download that does not say which version it is', () => { repo.commit = ''; }, /does not say which version it is/);
  await refused('a page instead of the download', () => { repo.packed = Buffer.from('<html>This download is blocked by your administrator</html>'); }, /What arrived was not the new version/);
  await refused('a download cut short', () => { repo.packed = zlib.gzipSync(archive([...repo.files].map(([p, data]) => ({ path: p, data }))).subarray(0, 2000)); }, /cut short or damaged/);
  await refused('a download that stops part-way', () => { repo.packed = zlib.gzipSync(archive([...repo.files].map(([p, data]) => ({ path: p, data })))).subarray(0, 300); }, /What arrived was not the new version/);
  await refused('something that is not CanUEven', () => { repo.entries = [{ path: 'README.md', data: Buffer.from('another project') }]; }, /not a version of CanUEven/);
  await refused('a version number that cannot be read', () => { repo.files = version('0.5.0', { 'bridge/package.json': '{"version":"latest"}' }); }, /does not carry a version number/);
  await refused('a blocked network', () => { repo.status = 403; }, /GitHub is not answering this network/);
  await refused('a copy that is a Git checkout', (copy) => { fs.mkdirSync(path.join(copy.dir, '.git')); }, /Git checkout.*git pull/);
});

test('downloading: once one file is refused, the others are no longer fetched', async () => {
  const more = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`bridge/f${i}.mjs`, `// file ${i}\n`]));
  reset(version('0.5.0', more));
  // the file inserted last is the one compared first
  repo.raw = new Map(repo.files); repo.raw.set('bridge/f99.mjs', Buffer.from('// not the same\n'));
  const copy = installed();
  await assert.rejects(download(copy), /"bridge\/f99\.mjs" in the download is not the file GitHub holds/);
  const at = repo.asked.length;
  await new Promise((r) => setTimeout(r, 300));
  assert.ok(at < 20, `${at} requests before the refusal`);
  assert.ok(repo.asked.length - at <= 6, `${repo.asked.length - at} more requests after the refusal`);
});

const many = () => version('0.5.0', Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`bridge/f${i}.mjs`, `// file ${i}\n`])));
const fetched = (part) => repo.asked.filter((u) => u.endsWith(part)).length;

test('downloading: an answer that is dropped is asked for again, up to four times more', async () => {
  reset(many());
  repo.drop = new Map([['/tar.gz/HEAD', 2], ['/bridge/f7.mjs', 4]]);
  const copy = installed(), seen = [];
  await downloadUpdate({ current: '0.4.0', projectDir: copy.dir, localDir: copy.local, source, pauseMs: 1, onProgress: (done, total) => seen.push([done, total]) });
  assert.equal(fetched('/tar.gz/HEAD'), 3);
  assert.equal(fetched('/bridge/f7.mjs'), 5);
  assert.deepEqual(updateState(copy.local), { ready: '0.5.0', failed: null });
  // how far it is: from the files that are here already to all of them
  assert.deepEqual(seen[0], [3, repo.files.size]);
  assert.deepEqual(seen.at(-1), [repo.files.size, repo.files.size]);
  assert.ok(seen.every(([done], i) => !i || done === seen[i - 1][0] + 1));
});

test('downloading: what is not there is not asked for again', async () => {
  reset();
  repo.raw = new Map(repo.files); repo.raw.delete('bridge/server.mjs');
  const copy = installed();
  await assert.rejects(downloadUpdate({ current: '0.4.0', projectDir: copy.dir, localDir: copy.local, source, pauseMs: 1 }), /GitHub does not have in this version/);
  assert.equal(fetched('/bridge/server.mjs'), 1);
});

test('downloading: trying again goes on where it stopped, and still refuses a wrong file', async () => {
  reset(many());
  repo.drop = new Map([['/bridge/f0.mjs', 99]]);             // the first in the archive is compared last
  const copy = installed(), again = () => downloadUpdate({ current: '0.4.0', projectDir: copy.dir, localDir: copy.local, source, pauseMs: 1 });
  await assert.rejects(again(), /Can't reach GitHub|stopped part-way/);
  assert.equal(fetched('/bridge/f0.mjs'), 5);
  assert.deepEqual(updateState(copy.local), { ready: '', failed: null });
  repo.asked = []; repo.drop = new Map();
  await again();
  assert.ok(repo.asked.length <= 9, `only what was missing is asked for: ${repo.asked.join(' ')}`);
  assert.equal(fetched('/bridge/f0.mjs'), 1);
  assert.equal(fs.existsSync(path.join(copy.local, 'update-checked.json')), false);
  // what was remembered is for that very file: another content under the same version is compared again
  reset(many()); forgetUpdate(copy.local);
  repo.drop = new Map([['/bridge/f0.mjs', 99]]);
  await assert.rejects(again());
  repo.drop = new Map(); repo.entries = [...repo.files].map(([p, data]) => ({ path: p, data: p === 'bridge/f9.mjs' ? Buffer.from('// changed on the way\n') : data }));
  await assert.rejects(again(), /"bridge\/f9\.mjs" in the download is not the file GitHub holds/);
});

test('downloading: a version already waiting is kept when a newer download fails', async (t) => {
  const waiting = async () => {
    reset();
    const copy = installed();
    await download(copy);
    assert.deepEqual(updateState(copy.local), { ready: '0.5.0', failed: null });
    reset(version('0.6.0'));
    return copy;
  };
  const stillWaiting = (copy) => {
    assert.deepEqual(updateState(copy.local), { ready: '0.5.0', failed: null });
    assert.equal(read(copy.local, 'update/staged/bridge/server.mjs'), '// the server of 0.5.0\n');
    assert.equal(fs.existsSync(path.join(copy.local, 'update.new')), false);
  };
  await t.test('a blocked network', async () => {
    const copy = await waiting();
    repo.status = 403;
    await assert.rejects(download(copy), /GitHub is not answering/);
    stillWaiting(copy);
  });
  await t.test('a file that is not the one GitHub holds', async () => {
    const copy = await waiting();
    repo.raw = new Map(repo.files); repo.raw.set('bridge/server.mjs', Buffer.from('// something else\n'));
    await assert.rejects(download(copy), /is not the file GitHub holds/);
    stillWaiting(copy);
  });
  await t.test('a newer download that succeeds takes its place', async () => {
    const copy = await waiting();
    assert.deepEqual(await download(copy), { version: '0.6.0', sha: SHA });
    assert.deepEqual(updateState(copy.local), { ready: '0.6.0', failed: null });
    assert.equal(read(copy.local, 'update/staged/bridge/server.mjs'), '// the server of 0.6.0\n');
    assert.equal(JSON.parse(read(copy.local, 'update/ready.json')).version, '0.6.0');
    assert.equal(fs.existsSync(path.join(copy.local, 'update.new')), false);
  });
  await t.test('a folder that cannot be renamed (a virus scanner reading it) is copied instead', async (tt) => {
    const copy = await waiting();
    const real = fs.renameSync;
    tt.mock.method(fs, 'renameSync', function (from, to) {
      if (String(from).endsWith(`${path.sep}update.new`)) throw Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' });
      return real.call(fs, from, to);
    });
    assert.deepEqual(await download(copy), { version: '0.6.0', sha: SHA });
    assert.deepEqual(updateState(copy.local), { ready: '0.6.0', failed: null });
    assert.equal(read(copy.local, 'update/staged/bridge/server.mjs'), '// the server of 0.6.0\n');
    assert.equal(fs.existsSync(path.join(copy.local, 'update.new')), false);
  });
});

test('downloading: a full disk gives a plain reason and leaves nothing half-kept', async (t) => {
  for (const [code, reason] of [['ENOSPC', /not enough room on this computer.*Nothing was changed/], ['EACCES', /could not be kept in CanUEven's folder \(EACCES\)/]]) {
    await t.test(code, async (tt) => {
      reset();
      const copy = installed();                        // made before writing is bent: it writes files too
      const real = fs.writeFileSync;
      tt.mock.method(fs, 'writeFileSync', function (f, ...a) {
        if (String(f).includes(`${path.sep}staged${path.sep}`)) throw Object.assign(new Error(`${code}: the disk said no, write`), { code });
        return real.call(fs, f, ...a);
      });
      await assert.rejects(download(copy), reason);
      assert.equal(fs.existsSync(path.join(copy.local, 'update.new')), false);
      assert.equal(fs.existsSync(path.join(copy.local, 'update')), false);
      assert.deepEqual(updateState(copy.local), { ready: '', failed: null });
    });
  }
});

// ---- putting it in place, at the next start ---------------------------------------------
test('a second start waits for the one that is installing, and does not call it a failure', async () => {
  reset();
  const copy = installed();
  await download(copy);
  const turn = path.join(copy.local, 'update-busy');
  fs.writeFileSync(turn, String(process.pid));                        // a start that is installing just now
  const child = spawn(process.execPath, ['--input-type=module', '-e', `import { applyStaged } from ${JSON.stringify(new URL('../update.mjs', import.meta.url).href)};
    console.log(JSON.stringify(applyStaged({ projectDir: ${JSON.stringify(copy.dir)}, localDir: ${JSON.stringify(copy.local)}, installParts: () => true, log: () => {} })));`], { env: cleanEnv() });
  let out = ''; child.stdout.on('data', (d) => { out += d; });
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(out, '', 'it waits');
  fs.rmSync(turn);
  await new Promise((r) => child.on('close', r));
  assert.match(out, /"applied":true/);
  assert.equal(fs.existsSync(turn), false);
  fs.writeFileSync(turn, '999999999');                                // left by one that is gone
  assert.deepEqual(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }), { applied: false });
  // two starts that both find it left over: only one at a time takes it over
  reset();
  const other = installed();
  await download(other);
  const left = path.join(other.local, 'update-busy');
  fs.writeFileSync(left, '999999999');
  fs.writeFileSync(`${left}.taking`, '');                            // the other one is at it
  const second = spawn(process.execPath, ['--input-type=module', '-e', `import { applyStaged } from ${JSON.stringify(new URL('../update.mjs', import.meta.url).href)};
    console.log(JSON.stringify(applyStaged({ projectDir: ${JSON.stringify(other.dir)}, localDir: ${JSON.stringify(other.local)}, installParts: () => true, log: () => {} })));`], { env: cleanEnv() });
  let answered = ''; second.stdout.on('data', (d) => { answered += d; });
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(answered, '', 'it leaves the turn to the other');
  fs.rmSync(`${left}.taking`);
  await new Promise((r) => second.on('close', r));
  assert.match(answered, /"applied":true/);
});

test('installing: the new files are put in place, and what belongs to this computer is not touched', async () => {
  reset(version('0.5.0', { 'bridge/new-part.mjs': '// new in 0.5.0\n', 'docs/new/guide.md': 'new guide\n' }));
  const copy = installed();
  const before = ownData(copy.dir);
  assert.deepEqual(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }), { applied: false }, 'nothing waiting: nothing happens');
  await download(copy);

  const lines = [];
  const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts, log: (l) => lines.push(l) });
  assert.deepEqual(done, { applied: true, version: '0.5.0', from: '0.4.0' });
  for (const [p, data] of repo.files) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), p);
  assert.deepEqual(ownData(copy.dir), before, 'settings, keys, apps, models, parts and own files are as they were');
  if (process.platform !== 'win32') {
    assert.ok(fs.statSync(path.join(copy.dir, 'mac-start.command')).mode & 0o100, 'the Mac start file can still be double-clicked');
    assert.equal(fs.statSync(path.join(copy.dir, 'bridge', 'server.mjs')).mode & 0o111, 0);
  }
  // the version before is kept, the waiting one is gone, and nothing is left half-done
  assert.equal(read(copy.local, 'previous/files/bridge/server.mjs'), '// the server of 0.4.0\n');
  assert.equal(JSON.parse(read(copy.local, 'previous/previous.json')).version, '0.4.0');
  assert.equal(JSON.parse(read(copy.local, 'installed.json')).version, '0.5.0');
  assert.deepEqual(updateState(copy.local), { ready: '', failed: null });
  assert.equal(fs.existsSync(path.join(copy.local, 'update')), false);
  assert.equal(fs.readdirSync(path.join(copy.dir, 'bridge')).some((n) => n.endsWith('.updating')), false);
  assert.deepEqual(lines, [], 'the parts are the same, so none are fetched');
  assert.deepEqual(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }), { applied: false }, 'and it is not installed twice');
});

test('installing: a waiting folder that cannot be removed yet does not turn an installed version into "nothing was changed"', async () => {
  reset();
  const copy = installed();
  await download(copy);
  const waiting = path.join(copy.local, 'update');
  const rmSync = fs.rmSync;
  fs.rmSync = (target, ...rest) => {
    if (path.resolve(String(target)) === path.resolve(waiting)) throw Object.assign(new Error(`EBUSY: resource busy or locked, rmdir '${target}'`), { code: 'EBUSY' });
    return rmSync(target, ...rest);
  };
  let done;
  try {
    done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts });
  } finally { fs.rmSync = rmSync; }
  assert.deepEqual(done, { applied: true, version: '0.5.0', from: '0.4.0' });
  for (const [p, data] of repo.files) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), p);
  assert.equal(JSON.parse(read(copy.local, 'installed.json')).version, '0.5.0');
  // the folder is still there, but it no longer counts as a version waiting to be installed
  assert.equal(fs.existsSync(path.join(waiting, 'ready.json')), false);
  assert.deepEqual(updateState(copy.local), { ready: '', failed: null });
  const kept = read(copy.local, 'previous/previous.json');
  assert.deepEqual(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }), { applied: false }, 'not installed again at the next start');
  assert.equal(read(copy.local, 'previous/previous.json'), kept, 'and the copy kept for putting things back is untouched');
});

test('installing: a file a later version no longer has is removed; a file of the owner never is', async () => {
  // 0.4.0 -> 0.5.0: no list of what 0.4.0 was made of, so nothing is removed
  reset(version('0.5.0', { 'bridge/server.mjs': null, 'bridge/server-new.mjs': '// renamed\n', 'bridge/tool.mjs': '// a tool\n' }));
  repo.files.set('bridge/server.mjs', Buffer.from('// still needed in this test\n'));
  const copy = installed(version('0.4.0', { 'bridge/old-leftover.mjs': '// from 0.4.0\n' }));
  await download(copy);
  assert.equal(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }).applied, true);
  assert.equal(read(copy.dir, 'bridge/old-leftover.mjs'), '// from 0.4.0\n', 'without a list, a file is left alone');
  // 0.5.0 -> 0.6.0, which drops tool.mjs: now there is a list
  reset(version('0.6.0', { 'bridge/server-new.mjs': '// renamed\n' }));
  await download(copy, '0.5.0');
  assert.equal(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }).applied, true);
  assert.equal(read(copy.dir, 'bridge/tool.mjs'), null, 'the dropped file is gone');
  assert.equal(read(copy.local, 'previous/files/bridge/tool.mjs'), '// a tool\n', 'and kept with the version before');
  assert.equal(read(copy.dir, 'bridge/old-leftover.mjs'), '// from 0.4.0\n');
  assert.equal(read(copy.dir, 'my-notes.txt'), OWN['my-notes.txt']);
  assert.equal(read(copy.dir, 'bridge/.env'), OWN['bridge/.env']);
});

test('installing: a file renamed only in its capitals is not removed', async () => {
  // On Mac and Windows disks "Foo.mjs" and "foo.mjs" are one file: removing the old name would remove the new one.
  reset(version('0.5.0', { 'bridge/foo.mjs': '// new\n' }));
  const old = version('0.4.0', { 'bridge/Foo.mjs': '// old\n' });
  const copy = installed(old);
  copy.write('bridge/.local/installed.json', JSON.stringify({ version: '0.4.0', sha: SHA, files: [...old.keys()] }));
  await download(copy);
  assert.equal(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }).applied, true);
  assert.equal(read(copy.dir, 'bridge/foo.mjs'), '// new\n');
  const oneFile = fs.existsSync(path.join(copy.dir, 'bridge', 'FOO.MJS'));   // a Mac or Windows disk: both names are the new file
  assert.equal(read(copy.dir, 'bridge/Foo.mjs'), oneFile ? '// new\n' : '// old\n', 'the old name is left, not removed');
});

test('installing: a download that was changed after it was checked is not installed', async () => {
  reset();
  const copy = installed();
  const before = ownData(copy.dir);
  await download(copy);
  fs.writeFileSync(path.join(copy.local, 'update', 'staged', 'bridge', 'server.mjs'), '// something else\n');
  const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts });
  assert.equal(done.applied, false);
  assert.match(done.error, /changed or damaged after it was checked/);
  for (const [p, data] of version('0.4.0')) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), p);
  assert.deepEqual(ownData(copy.dir), before);
  const state = updateState(copy.local);
  assert.equal(state.ready, '');
  assert.equal(state.failed.version, '0.5.0');
  assert.match(state.failed.why, /changed or damaged/);
  assert.deepEqual(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }), { applied: false }, 'it is not tried again at every start');

  // a list that names a file outside the folder, or one that belongs to this computer, is not followed either
  for (const evil of ['../../outside.txt', 'bridge/.env']) {
    await download(copy);
    const file = path.join(copy.local, 'update', 'ready.json');
    const ready = JSON.parse(fs.readFileSync(file, 'utf8'));
    ready.files.push({ path: evil, sha256: 'x', exec: false });
    fs.writeFileSync(file, JSON.stringify(ready));
    assert.equal(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }).applied, false, evil);
    assert.deepEqual(ownData(copy.dir), before, evil);
  }
});

test('installing: when a file cannot be replaced, everything is put back as it was', async () => {
  // "bridge/zz" is a plain file in this copy; the new version needs a folder of that name
  reset(version('0.5.0', { 'bridge/zz/inside.mjs': '// cannot be written\n' }));
  const copy = installed(version('0.4.0', { 'bridge/zz': 'a file where a folder has to go\n' }));
  const before = ownData(copy.dir);
  await download(copy);
  const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts });
  assert.equal(done.applied, false);
  assert.match(done.error, /a file could not be replaced/);
  for (const [p, data] of version('0.4.0')) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), `${p} is back`);
  assert.equal(read(copy.dir, 'bridge/zz'), 'a file where a folder has to go\n');
  assert.deepEqual(ownData(copy.dir), before);
  assert.equal(updateState(copy.local).failed.version, '0.5.0');
  const left = fs.readdirSync(copy.dir, { recursive: true }).filter((n) => String(n).endsWith('.updating'));
  assert.deepEqual(left, [], 'no half-written file is left');
});

test('installing: a file that cannot be replaced is explained in plain words', async (t) => {
  const failing = async (code, reason) => {
    await t.test(code, async (t) => {
      reset();
      const copy = installed();
      await download(copy);
      const rename = fs.renameSync;
      t.mock.method(fs, 'renameSync', (from, to) => {
        if (String(from).endsWith('.updating')) throw Object.assign(new Error(`${code}: refused`), { code });
        return rename(from, to);
      });
      const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts });
      t.mock.restoreAll();
      assert.equal(done.applied, false);
      assert.match(done.error, reason);
      assert.ok(done.error.length < 200, done.error);
      assert.doesNotMatch(done.error, /\.$|download it again/, 'the start window and Settings already say what to do next');
      assert.equal(updateState(copy.local).failed.why, done.error);
      for (const [p, data] of version('0.4.0')) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), `${p} is back`);
    });
  };
  await failing('ENOSPC', /the disk is full \(free some space first\)/);
  await failing('EBUSY', /another program had it open .*close other CanUEven windows first.*\[EBUSY\]/);
});

test('installing: on a full disk the new files go before the old ones come back, which need their room', async (t) => {
  reset(version('0.5.0', { 'bridge/a-new-file.mjs': '// takes room\n', 'bridge/b-new-file.mjs': '// takes the last of it\n' }));
  const copy = installed();
  await download(copy);
  const { renameSync, copyFileSync } = fs;
  const full = () => Object.assign(new Error('ENOSPC: no space left'), { code: 'ENOSPC' });
  t.mock.method(fs, 'renameSync', (from, to) => { if (String(from).endsWith('b-new-file.mjs.updating')) throw full(); return renameSync(from, to); });
  t.mock.method(fs, 'copyFileSync', (from, to) => {
    const takesRoom = fs.readdirSync(copy.dir, { recursive: true }).some((n) => /a-new-file\.mjs$|\.updating$/.test(n) && !String(n).includes('.local'));
    if (String(from).includes(path.join('previous', 'files')) && takesRoom) { fs.writeFileSync(to, ''); throw full(); }   // as a copy on a full disk ends
    return copyFileSync(from, to);
  });
  const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts });
  t.mock.restoreAll();
  assert.equal(done.applied, false);
  for (const [p, data] of version('0.4.0')) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), `${p} is back`);
  assert.equal(read(copy.dir, 'bridge/a-new-file.mjs'), null);
});

test('installing: other parts are fetched only when the version needs other parts', async () => {
  const lock = (v, part) => JSON.stringify({ name: 'canueven', version: v, packages: { '': { name: 'canueven', version: v }, 'node_modules/part': { version: part } } });
  // only the app's own version number changed in the lock file: nothing to fetch
  reset();
  let copy = installed();
  await download(copy);
  assert.equal(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }).applied, true);

  // the version needs another part: it is fetched, and the start file is told that the parts are right
  reset(version('0.5.0', { 'bridge/package-lock.json': lock('0.5.0', '2.0.0'), 'mac-start.command': '#!/bin/bash\nDEPS=4\necho start\n' }));
  copy = installed();
  await download(copy);
  const calls = [], lines = [];
  const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: (dir) => { calls.push(dir); return true; }, log: (l) => lines.push(l) });
  assert.equal(done.applied, true);
  assert.deepEqual(calls, [path.join(copy.dir, 'bridge')]);
  assert.match(lines.join('\n'), /needs other parts/);
  assert.equal(fs.existsSync(path.join(copy.local, 'deps-4')), true);

  // the parts cannot be fetched (no internet, or blocked): the version before is put back
  for (const partsIntact of [true, false]) {
    copy = installed();
    const before = ownData(copy.dir);
    await download(copy);
    const failed = applyStaged({
      projectDir: copy.dir, localDir: copy.local, log: () => {},
      installParts: (dir) => { if (!partsIntact) fs.renameSync(path.join(dir, 'node_modules', 'part'), path.join(dir, 'node_modules', '.part-half-done')); return false; },
    });
    assert.equal(failed.applied, false);
    assert.match(failed.error, /parts the new version needs could not be downloaded/);
    for (const [p, data] of version('0.4.0')) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), `${p} is back`);
    assert.equal(updateState(copy.local).failed.version, '0.5.0');
    if (partsIntact) {                                                    // the parts are as they were: the next start needs no download at all
      assert.equal(fs.existsSync(path.join(copy.local, 'deps-3')), true);
      assert.deepEqual(ownData(copy.dir), before);
    } else assert.equal(fs.existsSync(path.join(copy.local, 'deps-3')), false, 'the start file fetches the parts again at the next start');
  }
});

/** Start installing in another process that stops part-way, as when the start window is closed:
 *  inside the download of the parts, at the third file put in place, or while the list of
 *  installed files is written at the very end. */
function cutOffInstall(copy, where) {
  const script = `
    import fs from 'node:fs';
    import { applyStaged } from ${JSON.stringify(new URL('../update.mjs', import.meta.url).href)};
    let renames = 0;
    const rename = fs.renameSync, write = fs.writeFileSync;
    if (${JSON.stringify(where)} === 'replacing') fs.renameSync = (from, to) => { if (String(from).endsWith('.updating') && ++renames === 3) process.exit(9); return rename(from, to); };
    if (${JSON.stringify(where)} === 'ending') fs.writeFileSync = (file, ...rest) => { if (String(file).endsWith('installed.json.new')) process.exit(7); return write(file, ...rest); };
    applyStaged({ projectDir: ${JSON.stringify(copy.dir)}, localDir: ${JSON.stringify(copy.local)}, log: () => {}, installParts: () => process.exit(8) });
    process.exit(0);`;
  return spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' }).status;
}

test('installing: an install that was cut off is carried on at the next start, or put back whole', async () => {
  const lock = (v, part) => JSON.stringify({ name: 'canueven', version: v, packages: { '': { name: 'canueven', version: v }, 'node_modules/part': { version: part } } });
  const next = () => version('0.5.0', { 'bridge/package-lock.json': lock('0.5.0', '2.0.0') });

  // cut off while the parts were being downloaded: every file is new already, the parts are not
  reset(next());
  let copy = installed();
  await download(copy);
  assert.equal(cutOffInstall(copy, 'parts'), 8);
  assert.equal(read(copy.dir, 'bridge/server.mjs'), '// the server of 0.5.0\n', 'the files were put in place before it stopped');
  const calls = [];
  let done = applyStaged({ projectDir: copy.dir, localDir: copy.local, log: () => {}, installParts: (dir) => { calls.push(dir); return true; } });
  assert.deepEqual(done, { applied: true, version: '0.5.0', from: '0.4.0' });
  assert.deepEqual(calls, [path.join(copy.dir, 'bridge')], 'the parts are fetched at the next start');
  for (const [p, data] of repo.files) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), p);
  assert.equal(read(copy.local, 'previous/files/bridge/server.mjs'), '// the server of 0.4.0\n', 'the version before is still the one kept');
  assert.equal(JSON.parse(read(copy.local, 'previous/previous.json')).finished, true);

  // cut off after some files were replaced, and the parts cannot be fetched at the next start
  reset(next());
  copy = installed();
  const before = ownData(copy.dir);
  await download(copy);
  assert.equal(cutOffInstall(copy, 'replacing'), 9);
  assert.equal(read(copy.dir, 'README.md'), 'CanUEven 0.5.0\n', 'some files were new when it stopped');
  assert.equal(read(copy.dir, 'bridge/server.mjs'), '// the server of 0.4.0\n', 'and some were not');
  done = applyStaged({ projectDir: copy.dir, localDir: copy.local, log: () => {}, installParts: () => false });
  assert.equal(done.applied, false);
  assert.match(done.error, /parts the new version needs could not be downloaded/);
  for (const [p, data] of version('0.4.0')) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), `${p} is back`);
  assert.deepEqual(ownData(copy.dir), before);
  assert.equal(updateState(copy.local).failed.version, '0.5.0');
  assert.deepEqual(fs.readdirSync(copy.dir, { recursive: true }).filter((n) => String(n).endsWith('.updating')), [], 'no half-written file is left');

  // that attempt is over: the same version downloaded again is installed as a new one
  assert.equal(JSON.parse(read(copy.local, 'previous/previous.json')).finished, true);
  await download(copy);
  copy.write('bridge/.local/previous/files/bridge/server.mjs', '// not the one to keep\n');
  done = applyStaged({ projectDir: copy.dir, localDir: copy.local, log: () => {}, installParts: () => true });
  assert.equal(done.applied, true);
  for (const [p, data] of repo.files) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), p);
  assert.equal(read(copy.local, 'previous/files/bridge/server.mjs'), '// the server of 0.4.0\n', 'what is kept comes from this install');
});

test('installing: an install cut off at its very end is finished at the next start', async () => {
  reset();
  const copy = installed();
  await download(copy);
  assert.equal(cutOffInstall(copy, 'ending'), 7);
  assert.equal(read(copy.local, 'installed.json'), null);
  const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, log: () => {}, installParts: noParts });
  assert.deepEqual(done, { applied: true, version: '0.5.0', from: '0.4.0' });
  assert.equal(JSON.parse(read(copy.local, 'installed.json')).version, '0.5.0', 'the list of installed files is there for the next update');
  assert.equal(JSON.parse(read(copy.local, 'previous/previous.json')).finished, true);
  for (const [p, data] of repo.files) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), p);
});

test('installing: a disk that is full at the very last step does not turn an installed version into "nothing was changed"', async (t) => {
  reset();
  const copy = installed();
  await download(copy);
  const write = fs.writeFileSync;
  t.mock.method(fs, 'writeFileSync', (file, ...rest) => {
    if (String(file).endsWith('installed.json.new')) throw Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' });
    return write(file, ...rest);
  });
  let done;
  try { done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }); } finally { t.mock.restoreAll(); }
  assert.deepEqual(done, { applied: true, version: '0.5.0', from: '0.4.0' });
  assert.equal(read(copy.dir, 'bridge/server.mjs'), '// the server of 0.5.0\n');
  // with room again, the next start writes what was left to write
  assert.equal(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts, log: () => {} }).applied, true);
  assert.equal(JSON.parse(read(copy.local, 'installed.json')).version, '0.5.0');
  assert.equal(JSON.parse(read(copy.local, 'previous/previous.json')).finished, true);
  assert.equal(fs.existsSync(path.join(copy.local, 'update', 'ready.json')), false);
});

test('installing: when a file cannot be put back either, the install is not called undone, and the next start finishes it', async (t) => {
  reset();
  const copy = installed();
  await download(copy);
  const { renameSync, copyFileSync } = fs;
  const busy = () => Object.assign(new Error('EBUSY: busy'), { code: 'EBUSY' });
  t.mock.method(fs, 'renameSync', (from, to) => { if (String(from).endsWith('server.mjs.updating')) throw busy(); return renameSync(from, to); });
  t.mock.method(fs, 'copyFileSync', (from, to) => {
    if (String(from).includes(path.join('previous', 'files')) && String(to).endsWith('README.md')) throw busy();   // replaced, and now busy
    return copyFileSync(from, to);
  });
  let done;
  try { done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }); } finally { t.mock.restoreAll(); }
  assert.equal(read(copy.dir, 'README.md'), 'CanUEven 0.5.0\n', 'one file is still the new one');
  assert.equal(done.applied, false);
  assert.equal(done.half, true);
  assert.equal(JSON.parse(read(copy.local, 'previous/previous.json')).finished, false);
  assert.ok(fs.existsSync(path.join(copy.local, 'update', 'ready.json')), 'still waiting');
  assert.equal(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }).applied, true);
  for (const [p, data] of repo.files) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), p);
  assert.equal(read(copy.local, 'previous/files/README.md'), 'CanUEven 0.4.0\n');
});

test('installing: a file held by another program, which therefore never changed, does not count as not put back', async (t) => {
  reset();
  const copy = installed();
  await download(copy);
  const { renameSync, copyFileSync } = fs;
  const held = () => Object.assign(new Error('EPERM: held'), { code: 'EPERM' });
  t.mock.method(fs, 'renameSync', (from, to) => { if (String(from).endsWith('server.mjs.updating')) throw held(); return renameSync(from, to); });
  t.mock.method(fs, 'copyFileSync', (from, to) => { if (String(to) === path.join(copy.dir, 'bridge', 'server.mjs')) throw held(); return copyFileSync(from, to); });
  let done;
  try { done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }); } finally { t.mock.restoreAll(); }
  assert.equal(done.half, undefined);
  assert.equal(updateState(copy.local).failed.version, '0.5.0');
  for (const [p, data] of version('0.4.0')) assert.equal(read(copy.dir, p), (isBat(p) ? crlf(data) : data).toString(), `${p} is back`);
});

test('installing: a Git checkout is never changed', async () => {
  reset();
  const copy = installed();
  await download(copy);
  fs.mkdirSync(path.join(copy.dir, '.git'));
  assert.equal(isCheckout(copy.dir), true);
  const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts });
  assert.equal(done.applied, false);
  assert.match(done.error, /Git checkout/);
  assert.equal(read(copy.dir, 'bridge/server.mjs'), '// the server of 0.4.0\n');
});

test('installing: a waiting version that is not newer than this copy is never installed', async () => {
  // 0.5.0 downloaded in Settings, then a ZIP of the same or a later version unpacked over the folder
  for (const now of ['0.6.0', '0.5.0']) {
    reset();
    const copy = installed();
    const before = ownData(copy.dir);
    await download(copy);
    copy.write('bridge/package.json', JSON.stringify({ name: 'canueven', version: now }));
    fs.writeFileSync(path.join(copy.local, 'update-failed.json'), JSON.stringify({ version: '0.5.0', why: 'an older try' }));
    const lines = [];
    const done = applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts, log: (l) => lines.push(l) });
    assert.deepEqual(done, { applied: false }, now);
    assert.equal(read(copy.dir, 'bridge/server.mjs'), '// the server of 0.4.0\n', now);
    assert.equal(JSON.parse(read(copy.dir, 'bridge/package.json')).version, now);
    assert.equal(fs.existsSync(path.join(copy.local, 'update')), false, 'the download is not kept');
    assert.equal(fs.existsSync(path.join(copy.local, 'update-failed.json')), false, 'and nothing says it failed');
    assert.deepEqual(ownData(copy.dir), before);
    assert.match(lines.join('\n'), new RegExp(`already version ${now.replace(/\./g, '\\.')}, so the downloaded version 0\\.5\\.0 was not needed`));
  }

  // an install of this very version that was cut off after bridge/package.json was replaced is finished
  reset();
  const copy = installed();
  await download(copy);
  copy.write('bridge/package.json', JSON.stringify({ name: 'canueven', version: '0.5.0' }));
  copy.write('bridge/.local/previous/previous.json', JSON.stringify({ version: '0.4.0', replacedBy: '0.5.0', files: [] }));
  assert.equal(applyStaged({ projectDir: copy.dir, localDir: copy.local, installParts: noParts }).applied, true);
  assert.equal(read(copy.dir, 'bridge/server.mjs'), '// the server of 0.5.0\n');

  // but a note of that install does not let it put a copy that is newer still back to it
  reset();
  const newer = installed();
  await download(newer);
  newer.write('bridge/package.json', JSON.stringify({ name: 'canueven', version: '0.6.0' }));
  newer.write('bridge/.local/previous/previous.json', JSON.stringify({ version: '0.4.0', replacedBy: '0.5.0', files: [] }));
  assert.deepEqual(applyStaged({ projectDir: newer.dir, localDir: newer.local, installParts: noParts, log: () => {} }), { applied: false });
  assert.equal(read(newer.dir, 'bridge/server.mjs'), '// the server of 0.4.0\n');
  assert.equal(fs.existsSync(path.join(newer.local, 'update')), false);
});

test('the screen mentions a waiting or failed version only when it is newer than this copy', () => {
  const local = path.join(tempDir('state'), '.local');
  fs.mkdirSync(path.join(local, 'update'), { recursive: true });
  fs.writeFileSync(path.join(local, 'update', 'ready.json'), JSON.stringify({ version: '0.5.0', files: [] }));
  fs.writeFileSync(path.join(local, 'update-failed.json'), JSON.stringify({ version: '0.5.0', why: 'no internet' }));
  const both = { ready: '0.5.0', failed: { version: '0.5.0', why: 'no internet' } };
  assert.deepEqual(updateState(local, '0.6.0'), { ready: '', failed: null });
  assert.deepEqual(updateState(local, '0.5.0'), { ready: '', failed: null });
  assert.deepEqual(updateState(local, '0.4.0'), both);
  assert.deepEqual(updateState(local), both);
});

// ---- the real launcher --------------------------------------------------------------------
// A copy with the real launcher and updater, and a stand-in for the rest of the app.
function copyWithLauncher() {
  const copy = installed(version('0.4.0', {
    'bridge/app/launch.mjs': fs.readFileSync(path.join(bridgeDir, 'app', 'launch.mjs'), 'utf8'),
    'bridge/app/window.mjs': fs.readFileSync(path.join(bridgeDir, 'app', 'window.mjs'), 'utf8'),
    'bridge/update.mjs': fs.readFileSync(path.join(bridgeDir, 'update.mjs'), 'utf8'),
    'bridge/proxy.mjs': fs.readFileSync(path.join(bridgeDir, 'proxy.mjs'), 'utf8'),
    'bridge/copilot-models.mjs': fs.readFileSync(path.join(bridgeDir, 'copilot-models.mjs'), 'utf8'),
    'bridge/settings.mjs': fs.readFileSync(path.join(bridgeDir, 'settings.mjs'), 'utf8'),
    'bridge/lib.mjs': fs.readFileSync(path.join(bridgeDir, 'lib.mjs'), 'utf8'),
    'bridge/start.mjs': "console.log('THE APP OF 0.4.0 STARTED');\n",
  }));
  fs.cpSync(path.join(bridgeDir, 'node_modules', 'qrcode-generator'), path.join(copy.dir, 'bridge', 'node_modules', 'qrcode-generator'), { recursive: true });
  return copy;
}
// PORT 0: any free port, so a CanUEven running on this computer does not hold back the install.
const launch = (copy, more = {}) => spawnSync(process.execPath, [path.join(copy.dir, 'bridge', 'app', 'launch.mjs')], {
  encoding: 'utf8', timeout: 60000, env: cleanEnv({ APP_WINDOW: '0', DATA_DIR: '', SETTINGS_FILE: '', CANUEVEN_UPDATED: '', PORT: '0', HOST: '127.0.0.1', ...more }),
});

test('at the next start, the launcher installs the waiting version and carries on with the new files', async () => {
  const copy = copyWithLauncher();
  const before = ownData(copy.dir);
  assert.match(launch(copy).stdout, /THE APP OF 0\.4\.0 STARTED/, 'nothing waiting: it starts as always');

  reset(version('0.5.0', { 'bridge/app/launch.mjs': "console.log(`THE LAUNCHER OF 0.5.0 RUNS, updated=${process.env.CANUEVEN_UPDATED}`);\n" }));
  await download(copy);
  const r = launch(copy);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Update: +version 0\.5\.0 is installed \(this was 0\.4\.0\)/);
  assert.match(r.stdout, /THE LAUNCHER OF 0\.5\.0 RUNS, updated=1/);
  assert.doesNotMatch(r.stdout, /THE APP OF 0\.4\.0 STARTED/);
  assert.equal(JSON.parse(read(copy.dir, 'bridge/package.json')).version, '0.5.0');
  assert.deepEqual(ownData(copy.dir), before);
});

test('at the next start, a version that cannot be installed is said in one line, and the app starts as it was', async () => {
  const copy = copyWithLauncher();
  reset(version('0.5.0', { 'bridge/app/launch.mjs': "console.log('THE LAUNCHER OF 0.5.0 RUNS');\n" }));
  await download(copy);
  fs.appendFileSync(path.join(copy.local, 'update', 'staged', 'bridge', 'app', 'launch.mjs'), '// changed on the disk\n');
  const r = launch(copy);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Update: +the downloaded version was not installed: the downloaded version was changed or damaged after it was checked\./);
  assert.match(r.stdout, /Nothing was changed/);
  assert.match(r.stdout, /THE APP OF 0\.4\.0 STARTED/);
  assert.doesNotMatch(r.stdout, /THE LAUNCHER OF 0\.5\.0 RUNS/);
  assert.equal(JSON.parse(read(copy.dir, 'bridge/package.json')).version, '0.4.0');
  const again = launch(copy);
  assert.doesNotMatch(again.stdout, /Update:/, 'it is said once, not at every start');
  assert.match(again.stdout, /THE APP OF 0\.4\.0 STARTED/);
});

test('the launcher does not say "nothing was changed" when a file could not be put back, and does not start', async () => {
  const copy = copyWithLauncher();
  reset(version('0.5.0', { 'bridge/app/launch.mjs': "console.log('THE LAUNCHER OF 0.5.0 RUNS');\n" }));
  await download(copy);
  const busy = path.join(tempDir('busy'), 'busy.mjs');
  fs.writeFileSync(busy, `import fs from 'node:fs';
    const { renameSync, copyFileSync } = fs;
    const no = () => { throw Object.assign(new Error('EBUSY: busy'), { code: 'EBUSY' }); };
    fs.renameSync = (from, to) => String(from).endsWith('server.mjs.updating') ? no() : renameSync(from, to);
    fs.copyFileSync = (from, to) => String(from).includes('previous') && String(to).endsWith('README.md') ? no() : copyFileSync(from, to);`);
  const r = launch(copy, { NODE_OPTIONS: `--import ${pathToFileURL(busy)}` });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /Update: +version 0\.5\.0 is only partly installed: a file could not be replaced .*\[EBUSY\]\./);
  assert.match(r.stdout, /start CanUEven again/);
  assert.doesNotMatch(r.stdout, /Nothing was changed|STARTED|RUNS/);
  assert.match(launch(copy).stdout, /THE LAUNCHER OF 0\.5\.0 RUNS/, 'with nothing in the way, the next start finishes it');
});

test('a start while CanUEven is still running leaves the waiting version for the next start', async () => {
  const copy = copyWithLauncher();
  reset(version('0.5.0', { 'bridge/app/launch.mjs': "console.log('THE LAUNCHER OF 0.5.0 RUNS');\n" }));
  await download(copy);
  const port = await freePort();
  const running = net.createServer();                                  // stands in for the copy that is running
  await new Promise((r) => running.listen(port, '127.0.0.1', r));
  let r;
  try { r = launch(copy, { PORT: String(port) }); } finally { await new Promise((res) => running.close(res)); }
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Update: +a new version is waiting\. It is installed at the next start when CanUEven's port is free: close CanUEven if it is running \(its start window too\), then start it again\./);
  assert.doesNotMatch(r.stdout, /installed when CanUEven is closed/, 'the port may be held by another program, not CanUEven');
  assert.doesNotMatch(r.stdout, /is installed \(this was/);
  assert.doesNotMatch(r.stdout, /THE LAUNCHER OF 0\.5\.0 RUNS/);
  assert.equal(JSON.parse(read(copy.dir, 'bridge/package.json')).version, '0.4.0', 'the running copy\'s files are left alone');
  assert.ok(fs.existsSync(path.join(copy.local, 'update', 'ready.json')), 'still waiting');
  // the port is also read from the settings file, as the bridge reads it
  const held = net.createServer();
  await new Promise((res) => held.listen(port, '127.0.0.1', res));
  const settings = path.join(copy.dir, 'bridge', '.env'), saved = fs.readFileSync(settings, 'utf8');
  fs.appendFileSync(settings, `PORT=${port}\nHOST=127.0.0.1\n`);
  try { r = launch(copy, { PORT: undefined, HOST: undefined }); } finally { await new Promise((res) => held.close(res)); fs.writeFileSync(settings, saved); }
  assert.match(r.stdout, /a new version is waiting/);
  assert.equal(JSON.parse(read(copy.dir, 'bridge/package.json')).version, '0.4.0');
  // closed, then started again: now it is installed, on the same port
  r = launch(copy, { PORT: String(port) });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Update: +version 0\.5\.0 is installed \(this was 0\.4\.0\)/);
  assert.match(r.stdout, /THE LAUNCHER OF 0\.5\.0 RUNS/);
  assert.equal(JSON.parse(read(copy.dir, 'bridge/package.json')).version, '0.5.0');
});

test('a port that is not a number does not stop the waiting version from being installed', async () => {
  const copy = copyWithLauncher();
  reset(version('0.5.0', { 'bridge/app/launch.mjs': "console.log('THE LAUNCHER OF 0.5.0 RUNS');\n" }));
  await download(copy);
  const r = launch(copy, { PORT: 'abc' });                              // the bridge says what is wrong with it itself
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /was not installed/);
  assert.match(r.stdout, /Update: +version 0\.5\.0 is installed \(this was 0\.4\.0\)/);
  assert.equal(JSON.parse(read(copy.dir, 'bridge/package.json')).version, '0.5.0');
});

test('a copy started without HOST is seen too, and the launcher never listens itself', async () => {
  const copy = copyWithLauncher();
  reset(version('0.5.0', { 'bridge/app/launch.mjs': "console.log('THE LAUNCHER OF 0.5.0 RUNS');\n" }));
  await download(copy);
  const port = await freePort();
  const running = net.createServer();                                  // it listens on all addresses; here only on this computer,
  await new Promise((r) => running.listen(port, '127.0.0.1', r));     // so the check itself raises no firewall question
  let r;
  try { r = launch(copy, { PORT: String(port), HOST: undefined }); } finally { await new Promise((res) => running.close(res)); }
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /a new version is waiting/);
  assert.equal(JSON.parse(read(copy.dir, 'bridge/package.json')).version, '0.4.0');
  // a listen on all addresses would make the firewall ask about Node.js at an update
  assert.doesNotMatch(fs.readFileSync(path.join(bridgeDir, 'app', 'launch.mjs'), 'utf8'), /\.listen\(/);
});

// ---- the bridge: only the app's own screen may ask ----------------------------------------
test('the bridge checks and downloads only when its own screen asks', async () => {
  reset(version('99.0.0'));
  const dataDir = tempDir('data'), port = await freePort();
  const current = JSON.parse(fs.readFileSync(path.join(bridgeDir, 'package.json'), 'utf8')).version;
  let log = '';
  const bridge = spawn(process.execPath, [path.join(bridgeDir, 'server.mjs')], {
    env: cleanEnv({
      DATA_DIR: dataDir, SETTINGS_FILE: path.join(dataDir, 'settings.env'), PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY,
      PROVIDER: '', LLM_URL: `http://127.0.0.1:${await freePort()}/v1`, LLM_MODEL: '', STT_URL: '', STT_CMD: 'x', REMOTE_URL: '', ALLOW_REMOTE: '',
      UPDATE_TEST_SOURCE: `http://127.0.0.1:${gitHub.address().port}`,
    }),
  });
  bridge.stdout.on('data', (d) => { log += d; });
  bridge.stderr.on('data', (d) => { log += d; });
  const ask = (method, route, headers = {}) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: `localhost:${port}`, ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}), ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => { let body = null; try { body = JSON.parse(Buffer.concat(parts).toString()); } catch { /* not JSON */ } resolve({ status: res.statusCode, body }); });
    });
    r.on('error', reject);
    r.end(method === 'POST' ? '{}' : undefined);
  });
  try {
    let up = false;
    for (let i = 0; i < 100 && !up; i++) { try { up = (await ask('GET', 'update')).status === 200; } catch { await new Promise((r) => setTimeout(r, 100)); } }
    assert.ok(up, `the bridge did not start:\n${log}`);

    // starting and looking at the screen contacts nobody
    const view = (await ask('GET', 'update')).body;
    assert.equal(view.version, current);
    assert.equal(view.ready, '');
    assert.equal(view.failed, null);
    assert.equal(view.checkout, isCheckout(path.join(bridgeDir, '..')));
    assert.deepEqual(repo.asked, [], 'GitHub is not contacted until a button is pressed');

    // another web page open on this computer, or another device, cannot make it check or download
    for (const route of ['update/check', 'update/download', 'update/forget']) {
      assert.equal((await ask('POST', route, { Origin: 'https://example.com' })).status, 403, route);
      assert.equal((await ask('POST', route, { Host: `192.168.1.20:${port}` })).status, 404, route);
    }
    assert.equal((await ask('GET', 'update', { Host: `192.168.1.20:${port}` })).status, 404);
    assert.deepEqual(repo.asked, []);

    const found = (await ask('POST', 'update/check')).body;
    assert.deepEqual([found.ok, found.current, found.latest, found.newer], [true, current, '99.0.0', true]);
    assert.deepEqual(repo.asked, [`/raw/${REPO}/HEAD/bridge/package.json`]);

    const got = await ask('POST', 'update/download');
    if (view.checkout) {                                                  // this copy is a Git checkout (a developer's): its files are left alone
      assert.equal(got.status, 400);
      assert.match(got.body.error, /Git checkout.*git pull/);
      assert.equal((await ask('GET', 'update')).body.ready, '');
    } else {                                                              // a downloaded copy: the version waits in the data folder of this test
      assert.equal(got.status, 200, JSON.stringify(got.body));
      assert.equal(got.body.ready, '99.0.0');
      assert.equal((await ask('POST', 'update/forget')).body.ready, '');
    }
    assert.equal(fs.existsSync(path.join(dataDir, '.local', 'update', 'ready.json')), false);

    repo.status = 403;
    const blocked = await ask('POST', 'update/check');
    assert.equal(blocked.status, 400);
    assert.match(blocked.body.error, /GitHub is not answering this network right now/);
  } finally { bridge.kill(); }
});
