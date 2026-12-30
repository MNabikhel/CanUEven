// The promises of docs/security.md, watched from outside while the real bridge is used (fixtures/watch.mjs says how, and
// how to check a feature of your own in a few lines).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { watched, watchEnv, readLog } from './fixtures/watch.mjs';
import { marksIn } from './fixtures/marks.mjs';
import { cleanEnv, cleared, runs } from './helpers.mjs';

test('the watching itself: it sees each way out, each way onto the disk and each program', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-')), log = path.join(dir, 'log');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'try.mjs'), `
import fs, { writeFileSync } from 'node:fs'; import { open, writeFile, rename } from 'node:fs/promises'; import dns from 'node:dns/promises'; import http from 'node:http'; import tls from 'node:tls'; import { execFile, spawnSync } from 'node:child_process'; import { Worker } from 'node:worker_threads'; import { once } from 'node:events';
writeFileSync('1', 'a Wolkenspecht b'); await writeFile('2', Buffer.from('WOLKENSPECHT')); fs.appendFileSync('3', JSON.stringify({ a: 'Wolkenspecht' }));
const s = fs.createWriteStream('4'); s.end('Wolkenspecht'); await once(s, 'close'); const h = await open('5', 'w'); await h.writeFile('Wolkenspecht'); await h.close();
const fd = fs.openSync('6', 'w'); fs.writeSync(fd, Buffer.from('Wolkenspecht', 'utf16le')); fs.closeSync(fd); await rename('6', '7'); writeFileSync('8', Buffer.from('xWolkenspecht').toString('base64')); writeFileSync('9', 'nothing'); fs.rmSync('1');
await fetch('https://fetch.example/').catch(() => {}); await dns.lookup('name.example').catch(() => {});
await once(http.get('http://192.0.2.1:81/'), 'error').catch(() => {}); await new Promise((r) => tls.connect(443, 'tls.example').on('error', r));
await new Promise((r) => execFile(process.execPath, ['-e', 'fetch("http://child.example/").catch(() => {})', 'Wolkenspecht'], { env: { ...process.env, OPENAI_API_KEY: 'x' } }, r));
spawnSync(process.execPath, ['-e', '0', 'sync']);
await once(new Worker(new URL('thread.mjs', import.meta.url), { env: {}, execArgv: [] }), 'exit');`);
  fs.writeFileSync(path.join(dir, 'thread.mjs'), "await fetch('http://thread.example/').catch(() => {});");
  const ran = spawnSync(process.execPath, ['try.mjs'], { cwd: dir, env: cleanEnv(watchEnv(log, ['Wolkenspecht'])), encoding: 'utf8' });
  assert.equal(ran.status, 0, ran.stderr);
  const all = readLog(log), marked = new Set(all.filter((e) => e.did === 'write' && e.marks.length).map((e) => path.basename(e.file)));
  assert.deepEqual([...marked].sort(), ['1', '2', '3', '4', '5', '6', '7', '8']);
  assert.ok(all.some((e) => e.did === 'write' && path.basename(e.file) === '9'));
  const outside = new Set(all.filter((e) => e.outside).map((e) => e.host));
  for (const host of ['fetch.example', 'name.example', '192.0.2.1', 'tls.example', 'child.example', 'thread.example']) assert.ok(outside.has(host), `${host}: ${[...outside]}`);
  const programs = all.filter((e) => e.did === 'start');
  assert.deepEqual(programs.map((p) => [p.keys, p.marks]).slice(0, 1), [[['OPENAI_API_KEY'], ['Wolkenspecht']]]);
  assert.ok(programs.some((p) => p.args.includes('sync')));
  assert.deepEqual(marksIn('nichts davon', ['Wolkenspecht']), []);
});

test('the watching clears its folder only when all that ran there has ended, also what the bridge had started', async (t) => {
  // as on Windows, where the bridge is ended without a word and its programs find out by themselves: this one takes a second more
  const ends = [], root = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-')), slow = path.join(root, 'slow.mjs'), mark = path.join(root, 'runs'); t.after(() => cleared(root));
  fs.writeFileSync(slow, `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(mark)}, String(process.pid)); process.stdin.resume().on('close', () => setTimeout(() => process.exit(0), 1000));`);
  const w = await watched({ after: (end) => ends.push(end) }, { env: { STT_CMD: `"${process.execPath}" "${slow}"` } });
  w.listen().catch(() => {});
  for (const end = Date.now() + 30000; !(fs.existsSync(mark) && fs.readFileSync(mark, 'utf8')); await new Promise((r) => { setTimeout(r, 20); })) assert.ok(Date.now() < end, w.printed());
  const pid = Number(fs.readFileSync(mark, 'utf8')); w.child.kill('SIGKILL'); assert.ok(runs(pid));
  for (const end of ends) await end();
  assert.ok(!runs(pid), 'it was waited for'); assert.ok(!fs.existsSync(w.root), 'and the folder is gone');
});
test('a folder that is busy is tried again, and one that stays so is a failure that names what still runs', async (t) => {
  const busy = (times) => { let n = 0; return { n: () => n, rm() { if (n++ < times) throw Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' }); } }; };
  const some = busy(3); await cleared('made-up', { rm: some.rm }); assert.equal(some.n(), 4);
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); t.after(() => child.kill());
  await assert.rejects(cleared('made-up', { rm: busy(Infinity).rm, ms: 300, programs: [{ pid: child.pid, program: 'a clock' }] }), /EBUSY.*Still running: a clock \(\d+\)/);
  await assert.rejects(cleared('made-up', { rm() { throw Object.assign(new Error('another'), { code: 'EINVAL' }); } }), /another/);
});

test('questions, answers and sound are in no file and not in the window, and go to nobody but the model', async (t) => {
  const marks = ['Quittenbart', 'Hagelzucker', 'Mondfalter'];
  const w = await watched(t, { marks, heard: 'who is Mondfalter', answer: (q) => `Hagelzucker, because of ${q}` });
  assert.match((await w.ask('Who was Quittenbart?')).reply, /Hagelzucker/);
  assert.match((await w.listen()).heard, /Mondfalter/);
  await w.ask('and why?', { from: 'computer' });
  assert.ok(marks.every((m) => w.model.got(m)), 'the words did get to the model');
  for (const m of marks) w.stays(m);
});

// The library that runs the speech model of "Hears better" (onnxruntime) collects reports for its maker and sends them,
// unless it is told not to before it is loaded. It is not JavaScript, so the watching cannot see it: this looks at what it
// is told at the moment it is loaded. A stand-in takes its place, says so, and does not load.
// On Windows the library does not read this switch: docs/security.md says what it reports there.
const ORT_STAND_IN = `data:text/javascript,${encodeURIComponent(`import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s, c, next) { return s === 'onnxruntime-node' ? { url: \\"data:text/javascript,console.log('speech library loaded, reports off: ' + process.env.ORT_DISABLE_TELEMETRY); throw new Error('stand-in')\\", shortCircuit: true } : next(s, c); }"));`)}`;
test('the speech library is told to send no reports to its maker before it is loaded (Mac and Linux)', async (t) => {
  // This computer may set it itself, which would hide the fault: taken away here.
  const w = await watched(t, { env: { NODE_OPTIONS: `${watchEnv('').NODE_OPTIONS} --import=${ORT_STAND_IN}`, ORT_DISABLE_TELEMETRY: undefined, STT_CMD: undefined, BETTER_HEARING: '1', LANGUAGES: 'en' } });
  await w.listen();
  assert.match(w.printed(), /speech library loaded, reports off: 1\b/);
});
