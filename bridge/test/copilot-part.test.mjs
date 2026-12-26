// copilot-part.mjs: GitHub's program for Copilot comes when somebody asks for it, whole and unchanged, and goes again.
// npm is played by a stand-in; test/real-copilot.mjs does it with the real one.
import './fixtures/new-enough-node.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fetchPart, loadPart, nodeFits, NODE_OLD, partReason, partView, programIn, removePart, stopFetch } from '../copilot-part.mjs';

const windows = process.platform === 'win32';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'copilot-part-'));
after(() => { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });
const fixture = new URL('./fixtures/copilot-part.mjs', import.meta.url).href;
let n = 0;
/** An npm that writes down how it was called and does what is asked: 'whole', or a code to fail with, or 'slow'. */
function npm(does) {
  const at = path.join(tmp, `npm${++n}`), js = path.join(at, 'npm.mjs'), log = path.join(at, 'called.json');
  fs.mkdirSync(at);
  fs.writeFileSync(js, `#!/usr/bin/env node
import fs from 'node:fs'; import path from 'node:path';
fs.writeFileSync(${JSON.stringify(log)}, JSON.stringify({ args: process.argv.slice(2), files: fs.readdirSync('.'), lock: fs.readFileSync('package-lock.json', 'utf8'), env: process.env }));
const does = ${JSON.stringify(does)};
fs.mkdirSync('node_modules'); fs.writeFileSync('node_modules/half', 'half');
if (does === 'slow') setTimeout(() => {}, 60000);
else if (does !== 'whole') { console.error('npm error code ' + does); process.exit(1); }
else { const { putPart } = await import(${JSON.stringify(fixture)}); const x = path.resolve('made'); putPart(x); fs.rmSync('node_modules', { recursive: true }); fs.renameSync(path.join(x, 'copilot', 'node_modules'), 'node_modules'); }
`, { mode: 0o755 });
  if (!windows) return { npm: js, called: () => JSON.parse(fs.readFileSync(log, 'utf8')) };
  fs.writeFileSync(path.join(at, 'npm.cmd'), `@"${process.execPath}" "${js}" %*\r\n`);
  return { npm: `"${path.join(at, 'npm.cmd')}"`, called: () => JSON.parse(fs.readFileSync(log, 'utf8')) };
}
const place = () => { const local = path.join(tmp, `José's & local ${++n}`); fs.mkdirSync(local); return local; };
const left = (local) => fs.readdirSync(local).filter((name) => name !== 'copilot-cache').sort();

test('it is fetched as it is pinned, no script of it runs, no key goes along, and it is used from then on', async () => {
  const local = place(), it = npm('whole');
  process.env.COPILOT_REQUESTS_KEY = 'github_pat_made_up_made_up_made_up';
  try { await fetchPart(local, it); } finally { delete process.env.COPILOT_REQUESTS_KEY; }
  assert.deepEqual([partView(local).state, partView(local).problem], ['here', '']);
  const { args, files, lock, env } = it.called();
  assert.equal(args[0], 'ci'); assert.ok(args.includes('--ignore-scripts'));
  assert.deepEqual(files.sort(), ['package-lock.json', 'package.json']);
  assert.equal(env.COPILOT_REQUESTS_KEY, undefined);
  const parts = Object.entries(JSON.parse(lock).packages).filter(([name]) => name);
  assert.ok(parts.some(([name, p]) => name === 'node_modules/@microsoft/copilot-sdk' && p.version === '2.0.16'));
  for (const [name, p] of parts) assert.ok(/^sha512-/.test(p.integrity) && p.resolved.startsWith('https://registry.npmjs.org/'), name);
  const { sdk, program } = await loadPart(local);
  assert.equal(typeof sdk.CopilotClient, 'function'); assert.ok(fs.existsSync(program));
  assert.deepEqual(fs.readdirSync(local), ['copilot'], 'nothing else is left');
  await removePart(local);
  assert.deepEqual([fs.readdirSync(local), partView(local).state], [[], 'none']);
});

test('blocked, cut off, changed on the way or no room: said in plain words, and nothing half is left or used', async () => {
  for (const [code, says] of [['E403', /The network refused the download, and CanUEven does not try to get around that\..* ask IT to allow registry\.npmjs\.org/], ['ECONNRESET', /cut off/], ['ENOTFOUND', /could not find the internet/],
    ['EINTEGRITY', /was not GitHub's program, so it was not used/], ['ENOSPC', /disk is full/], ['SELF_SIGNED_CERT_IN_CHAIN', /security check on this network/], ['EPERM', /may not save in its folder/]]) {
    const local = place();
    await fetchPart(local, npm(code));
    assert.match(partView(local).problem, says, code);
    assert.deepEqual([partView(local).state, left(local)], ['none', []], code);
    await assert.rejects(loadPart(local), /not on this computer yet/);
    await removePart(local);
  }
  const local = place();
  if (!windows) { await fetchPart(local, { npm: path.join(tmp, 'no-such-npm') }); assert.match(partView(local).problem, /npm, which comes with Node\.js\) was not found/); }
  assert.match(partReason('EWHATEVER'), /did not finish.*\(code EWHATEVER\)$/);
  await removePart(local);
});

test('stopped by the person: the download ends, nothing is left and nothing is complained about', async () => {
  const local = place(), it = npm('slow'), going = fetchPart(local, it);
  for (let i = 0; i < 100 && !fs.existsSync(path.join(path.dirname(it.npm.replaceAll('"', '')), 'called.json')); i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(partView(local).state, 'busy');
  stopFetch(); await going;
  assert.deepEqual([partView(local).state, partView(local).problem, fs.readdirSync(local)], ['none', '', []]);
});

test('changed, taken away or of an older CanUEven: not started, and the reason is said', async () => {
  const { putPart } = await import(fixture), modules = (local) => path.join(local, 'copilot', 'node_modules');
  const damaged = place(); putPart(damaged);
  fs.appendFileSync(path.join(modules(damaged), '@microsoft', 'copilot-sdk', 'dist', 'index.js'), '\n// more');
  await assert.rejects(loadPart(damaged), /is damaged.*get it again/);
  assert.equal(partView(damaged).state, 'none', 'Settings offers it again');
  const taken = place(); putPart(taken);
  fs.rmSync(programIn(modules(taken)));
  await assert.rejects(loadPart(taken), /stopped or taken away, which a security tool can do\. CanUEven does not try to get around that/);
  const old = place(); putPart(old);
  const note = path.join(old, 'copilot', 'files.json'); fs.writeFileSync(note, JSON.stringify({ ...JSON.parse(fs.readFileSync(note, 'utf8')), lock: 'an older one' }));
  assert.equal(partView(old).state, 'old');
  await assert.rejects(loadPart(old), /needs a newer copy/);
  await fetchPart(old, npm('whole'));
  assert.equal(partView(old).state, 'here');
});

test('what a download or a run that was cut off left behind goes with the next one, but not that of a program still running', async () => {
  const local = place(), gone = 2 ** 22 + 12345;                            // no computer hands out this number
  for (const name of [`copilot-new-${gone}`, `copilot-run-${gone}-1`, `copilot-run-${process.ppid}-1`]) fs.mkdirSync(path.join(local, name));
  await fetchPart(local, npm('whole'));
  assert.deepEqual(fs.readdirSync(local).sort(), ['copilot', `copilot-run-${process.ppid}-1`]);
});

test('a Node.js that is too old is said before anything is downloaded', () => {
  assert.deepEqual(['18.20.0', '20.17.0', '20.19.0', '21.7.0', '22.11.0', '22.12.0', '24.0.0'].map(nodeFits), [false, false, true, false, false, true, true]);
  assert.match(NODE_OLD('20.17.0'), /needs a newer Node\.js than the one on this computer \(20\.17\.0\)/);
});

test('the program is found for each kind of computer', () => {
  for (const [platform, kind, file] of [['win32', 'win32-x64', 'copilot-runtime.exe'], ['darwin', 'darwin-arm64', 'copilot-runtime'], ['linux', 'linuxmusl-arm64', 'copilot-runtime']]) {
    const modules = place(), at = path.join(modules, '@microsoft', `copilot-sdk-${kind}`, 'prebuilds', kind);
    assert.equal(programIn(modules, platform, [kind]), '');
    fs.mkdirSync(at, { recursive: true }); fs.writeFileSync(path.join(at, file), '');
    assert.equal(programIn(modules, platform, [kind]), path.join(at, file));
  }
});
