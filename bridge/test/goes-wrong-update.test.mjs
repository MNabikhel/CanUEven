// An update that was cut off part-way, and something else gone wrong by the next start.
// Made-up copies in a temporary folder; nothing is downloaded.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { applyStaged } from '../update.mjs';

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

