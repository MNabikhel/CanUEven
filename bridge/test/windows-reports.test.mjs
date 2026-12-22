// On Windows the library that runs the speech models (onnxruntime) signs up as "Microsoft.ML.ONNXRuntime", a source of
// reports that Windows may pass on to Microsoft. server.mjs stops that with ORT_RUNNING_UNIT_TESTS, a switch the library
// has for its own tests. It is not offered to others, so these checks see that it is still there and still works.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withoutSecrets } from '../settings.mjs';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const bridge = fileURLToPath(new URL('..', import.meta.url));
/** A second of sound with something said in its second half. */
const sound = () => { const pcm = Buffer.alloc(32000); for (let i = 8000; i < 16000; i++) pcm.writeInt16LE(Math.round(9000 * Math.sin(i / 6)), i * 2); return pcm; };
const windows = process.platform === 'win32';
const onlyWindows = windows ? false : 'only Windows has these reports to Windows';
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : [path.join(dir, d.name)]));

test('every Windows copy of the speech library that is installed still knows the switch', () => {
  const libraries = files(path.join(bridge, 'node_modules')).filter((f) => /[\\/]win32[\\/].*onnxruntime\.dll$/i.test(f));
  assert.ok(libraries.length >= 2, `for both kinds of Windows computer: ${libraries}`);
  for (const file of libraries) assert.ok(fs.readFileSync(file).includes('ORT_RUNNING_UNIT_TESTS'), `${file} no longer has the switch: it would report to Microsoft`);
});

test('a program that CanUEven starts is not given the switch', () => {
  assert.deepEqual(withoutSecrets({ ORT_RUNNING_UNIT_TESTS: '1', PATH: 'p' }), { PATH: 'p' });
});

test('the bridge has set the switch when it loads the speech library, and a speech program of your own does not get it', { skip: onlyWindows }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'win-reports-'));
  const port = await freePort(), key = 'a-made-up-key-0123456789abcdefg';
  let out = '', child;
  t.after(async () => { if (child) await stopped(child); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
  // In the library's place: it says what it was told, and does not load.
  const standIn = `data:text/javascript,${encodeURIComponent(`import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s, c, next) { return s === 'onnxruntime-node' ? { url: \\"data:text/javascript,console.log('library loaded with ' + process.env.ORT_RUNNING_UNIT_TESTS); throw new Error('stand-in')\\", shortCircuit: true } : next(s, c); }"));`)}`;
  const start = async (env) => {
    if (child) await stopped(child);
    out = '';
    child = spawn(process.execPath, [path.join(bridge, 'server.mjs')], { cwd: dir, env: cleanEnv({
      DATA_DIR: dir, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, LLM_URL: 'http://127.0.0.1:9/v1', START_LM_STUDIO: '0', OPEN_BROWSER: '0',
      ORT_RUNNING_UNIT_TESTS: undefined, ...env,
    }) });
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
  };
  const listen = () => new Promise((resolve) => {
    const r = http.request({ host: '127.0.0.1', port, method: 'POST', path: `/k/${key}/ask-audio` }, (res) => { res.resume().on('end', () => resolve(res.statusCode)); });
    r.on('error', () => resolve(0)).end(sound());
  });
  const until = async (seen) => {
    for (const end = Date.now() + 60000; !seen(); await new Promise((r) => setTimeout(r, 200))) {
      assert.ok(Date.now() < end && child.exitCode === null, out);
      await listen();
    }
  };
  await start({ BETTER_HEARING: '1', LANGUAGES: 'en', NODE_OPTIONS: `--import=${standIn}` });
  await until(() => out.includes('library loaded with'));
  assert.match(out, /library loaded with 1\b/);
  const stt = path.join(dir, 'stt.mjs'), told = path.join(dir, 'told.txt');
  fs.writeFileSync(stt, `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(told)}, String(process.env.ORT_RUNNING_UNIT_TESTS)); console.log('hello');\n`);
  await start({ STT_CMD: `"${process.execPath}" "${stt}"` });
  await until(() => fs.existsSync(told) && fs.readFileSync(told, 'utf8'));
  assert.equal(fs.readFileSync(told, 'utf8'), 'undefined');
});

// Windows itself is asked which sources of reports the running program has signed up.
const HOLD = `const ort = require('onnxruntime-node');
ort.InferenceSession.create(Buffer.from('no model')).catch(() => {}).then(() => { console.log('ready'); setInterval(() => {}, 1000); });`;
const REPORTS = /\{3a26b1ff-7484-7484-7484-15261f42614d\}|Microsoft\.ML\.ONNXRuntime/i;

test('asked of Windows: the source "Microsoft.ML.ONNXRuntime" is there without the switch, and not with it', { skip: onlyWindows, timeout: 120000 }, async (t) => {
  const signedUp = async (set) => {
    const child = spawn(process.execPath, ['-e', HOLD], { cwd: bridge, env: cleanEnv({ ORT_RUNNING_UNIT_TESTS: set }) });
    let out = '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
    try {
      for (const end = Date.now() + 30000; !out.includes('ready'); await new Promise((r) => setTimeout(r, 100))) assert.ok(Date.now() < end && child.exitCode === null, out);
      // Windows error 4200 (ERROR_WMI_GUID_NOT_FOUND, "The GUID passed was not recognized..."): seen once on GitHub's
      // machines, probably a source that ended between being listed and being asked about. Asked again only then; a
      // question that keeps failing is a failed check, never "not there".
      for (let tries = 1; ; tries++) {
        const asked = spawnSync('logman', ['query', 'providers', '-pid', String(child.pid)], { encoding: 'utf8', timeout: 30000 });
        if (tries === 5 || asked.status >>> 0 !== 0x80071068) return asked;
        await new Promise((r) => setTimeout(r, 500));
      }
    } finally { await stopped(child); }
  };
  const without = await signedUp(undefined);
  // A computer that does not let this be asked is not a fault of CanUEven; GitHub's machines do.
  if ((without.status !== 0 || !REPORTS.test(without.stdout)) && !process.env.GITHUB_ACTIONS) return t.skip('this computer does not tell which sources a program has');
  assert.equal(without.status, 0, `${without.stdout}${without.stderr}`);
  assert.match(without.stdout, REPORTS, 'without the switch it is there, so the question can see it');
  const withIt = await signedUp('1');
  assert.equal(withIt.status, 0, `${withIt.stdout}${withIt.stderr}`);
  assert.doesNotMatch(withIt.stdout, REPORTS);
});
