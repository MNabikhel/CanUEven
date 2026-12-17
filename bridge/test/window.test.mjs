// The app's own window is drawn by a program that is fetched at the first start. These
// checks cover what happens on a computer that does not allow it: one plain reason, no
// endless wait, the browser instead, and no second try at the next start.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOTE_NAME, programOnDisk, programPath, windowPlan, plainReason, fetchProgram, rememberNoWindow, noted } from '../app/window.mjs';

const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'fake-electron', 'install.js');

/** A project folder of its own, with a stand-in for the fetching program among its parts. */
function folder() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-window-'));
  const dir = path.join(root, 'node_modules', 'electron');
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(fixture, path.join(dir, 'install.js'));
  return { root, dir, local: path.join(root, '.local'), note: path.join(root, NOTE_NAME) };
}
const fetchAs = (f, how, more = {}) => fetchProgram({ dir: f.dir, local: f.local, env: { ...process.env, FAKE_FETCH: how, FAKE_FETCH_INTO: f.dir }, ...more });

test('what the launcher does follows the owner\'s choice, then the note, then what is on the computer', () => {
  assert.equal(windowPlan({ choice: '0', noted: false, onDisk: true }), 'browser, chosen');
  assert.equal(windowPlan({ choice: undefined, noted: true, onDisk: true }), 'browser, remembered', 'a note stops even a window that is on the disk');
  assert.equal(windowPlan({ choice: undefined, noted: true, onDisk: false }), 'browser, remembered', 'and nothing is fetched');
  assert.equal(windowPlan({ choice: undefined, noted: false, onDisk: true }), 'open');
  assert.equal(windowPlan({ choice: '1', noted: false, onDisk: false }), 'fetch');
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
  for (const said of ['HTTPError: Response code 403 (Forbidden) for https://example.invalid/e.zip\n    at x (y.js:1:1)', 'RangeError: Odd\n    at somewhere (x.js:1:1)']) {
    assert.doesNotMatch(plainReason(said), /\n|\bat \w|https?:/, 'no stack and no address');
  }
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

test('a slow download that keeps arriving is waited for, and its progress is reported', async () => {
  const f = folder();
  const seen = [];
  const got = await fetchAs(f, 'slow', { stuckMs: 400, onProgress: (bytes) => seen.push(bytes) });
  assert.deepEqual(got, { ok: true });
  assert.equal(programPath(f.dir), path.join(f.dir, 'dist', 'electron'));
  assert.ok(seen.length >= 2 && seen.every((bytes, i) => i === 0 || bytes > seen[i - 1]), `progress grows: ${seen}`);
});

test('a full disk is not remembered as "this computer does not allow it"', async () => {
  const f = folder();
  fs.writeFileSync(path.join(f.dir, 'install.js'), "console.error('Error: ENOSPC: no space left on device, write'); process.exit(1);");
  assert.deepEqual(await fetchAs(f, 'works'), { ok: false, why: 'the disk is full', lasting: false });
});

test('the note says what happened and how to try again, and it is what stops further tries', () => {
  const f = folder();
  assert.equal(noted(f.note), false);
  rememberNoWindow(f.note, 'the download was refused (403 Forbidden)', new Date('2026-12-17T10:00:00Z'));
  assert.equal(noted(f.note), true);
  const text = fs.readFileSync(f.note, 'utf8');
  assert.match(text, /opens in your web browser on this computer/);
  assert.match(text, /\(2026-12-17\):\n {2}the download was refused \(403 Forbidden\)/);
  assert.match(text, /To let it try again, delete this file and start CanUEven\./);
  assert.equal(windowPlan({ choice: undefined, noted: noted(f.note), onDisk: false }), 'browser, remembered');
  fs.rmSync(f.note);
  assert.equal(windowPlan({ choice: undefined, noted: noted(f.note), onDisk: false }), 'fetch', 'deleting the note lets it try again');
});
