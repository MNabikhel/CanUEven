// Runs the checks: every *.test.mjs in this folder, as many side by side as this computer has cores.
//   npm test                        every check
//   npm test -- orders 'hears*'     only orders.test.mjs and the files whose names begin with "hears"
//   npm test -- --near              the check files that fit what was changed (near.mjs says how); --near COMMIT: changed since then
//   npm test -- --near --list       only their names
// It prints what failed and one line at the end. A full run or a --near that passed is remembered until a file changes or the
// day ends, and is then answered at once; --again runs it all the same.
import { run } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fingerprint, near } from './near.mjs';

process.exitCode = 1;                             // until every file has been heard and nothing failed
const dir = path.dirname(fileURLToPath(import.meta.url)), github = Boolean(process.env.CI), args = process.argv.slice(2), began = Date.now();
process.chdir(path.join(dir, '..'));
const flag = (name) => { const at = args.indexOf(name); return at >= 0 && Boolean(args.splice(at, 1)); };
const again = flag('--again'), list = flag('--list'), choose = flag('--near'), limit = flag('--limit') ? Number(args.pop()) : 420_000;   // --limit is for all.test.mjs
const stop = (why) => { console.error(why); process.exit(1); };
const all = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort();
const plain = (w) => w.replace(/^.*[\\/]/, '').replace(/\.test\.mjs$/, ''), fits = (f, w) => (w.endsWith('*') ? f.startsWith(plain(w).slice(0, -1)) : f === `${plain(w)}.test.mjs`);

let files = all;
if (choose) {
  if (args.length > 1) stop('Give --near one commit, or none.');
  try { const picked = near(dir, all, args[0]); files = picked.files; console.log(picked.said); } catch (e) { stop(e.message); }
} else if (args.length) {
  const unknown = args.filter((w) => w.startsWith('--') || !all.some((f) => fits(f, w)));
  if (unknown.length) stop(`There is no such check file: ${unknown.join(' ')}`);
  files = all.filter((f) => args.some((w) => fits(f, w)));
}
if (!files.length && !choose) stop(`There are no check files in ${dir}`);
const still = () => { if (choose) console.log(`This was a choice, ${files.length} of ${all.length} check files. The full "npm test" is still needed before a push.`); };
if (list) { console.log(files.map(plain).join(' ')); still(); process.exit(0); }

// What passed before on the very same files. A run begins by forgetting it and writes it back when it has passed, so one that fails or is broken off leaves nothing.
const now = () => { try { return fingerprint(dir); } catch { return {}; } }, { print, kept } = github ? {} : now();
const key = JSON.stringify([print, files, process.version, process.platform, process.env.TZ, new Date().toDateString()]);
let passed = {};
if (kept) { try { passed = JSON.parse(fs.readFileSync(kept, 'utf8')); } catch { /* nothing remembered */ } }
if (Object.hasOwn(passed, key) && !again && (choose || !args.length)) {
  console.log(`Not run again: nothing has changed since this passed. ${passed[key]}\nTo run it all the same, add --again.`); still(); process.exit(0);
}
if (kept) fs.rmSync(kept, { force: true });

delete process.env.ORT_DISABLE_TELEMETRY;         // some cloud computers set it; it would hide that the app no longer does
delete process.env.NODE_TEST_CONTEXT;             // set when a check starts this program: run() would then run nothing and say nothing
// The checks start the app hundreds of times. Node.js (22.1 or newer) keeps what it has made of the app's code here, for this run only.
const compiled = process.env.NODE_COMPILE_CACHE = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-checks-'));
process.on('exit', () => {
  for (const { off } of running.values()) off.abort();   // broken off: the check files still running end too
  try { fs.rmSync(compiled, { recursive: true, force: true }); } catch { /* still held by a program that is ending */ }
});
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));
process.setMaxListeners(0);                       // each run() listens for the end of this program

const total = { files: 0, checks: 0, failed: 0, skipped: 0 }, bad = [], running = new Map();
const long = (ms) => (ms < 60_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.floor(ms / 60_000)} min ${Math.floor(ms / 1000) % 60} s`);
const cut = (text, most) => (text.length > most ? `${text.slice(0, most)} [...]` : text).trimEnd().replace(/^/gm, '    ');

/** One check file, in a process of its own. What it has to say is printed in one piece when it has ended. */
async function check(file) {
  const from = Date.now(), full = path.join(dir, file), out = [], printed = [], left = []; let checks = 0, failed = 0, wrong = false, tail = false;
  // Node.js 24 stops a check at the limit, but not a file that goes on after it. This does.
  const off = new AbortController(), late = setTimeout(() => off.abort(), limit * 2);
  running.set(file, { from, off });
  for await (const { type, data: d } of run({ files: [full], timeout: limit, signal: off.signal })) {
    if (type === 'test:stdout' || type === 'test:stderr') printed.push(d.message);
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    const e = d.details?.error, itself = d.nesting === 0 && d.name === full;       // the file as a whole: it crashed or hung, or it has no checks
    if (type === 'test:pass' || d.todo) { if (d.skip !== undefined && d.skip !== false) left.push(`${d.name}${typeof d.skip === 'string' ? `: ${d.skip}` : ''}`); else if (!itself && d.details?.type !== 'suite') checks++; continue; }
    wrong = true;
    if (e?.failureType === 'subtestsFailed') continue;                             // the ones inside it have said why
    failed++;
    const cause = e?.cause ?? e, at = String(cause?.stack ?? '').split('\n').find((l) => /^\s+at /.test(l) && l.includes('.test.mjs') && !l.includes('node:'));
    out.push(itself ? `FAILED test/${file}  the file itself did not end well${e?.exitCode ? ` (exit code ${e.exitCode})` : e?.signal ? ` (${e.signal})` : ''}` : `FAILED test/${d.file ? path.basename(d.file) : file}:${d.line}  ${d.name}`,
      cut(String(cause?.message ?? cause), 1500), ...(at && !itself ? [`    ${at.trim()}`] : []));
    if (itself || github) tail = true;
  }
  clearTimeout(late); running.delete(file);
  if (!checks && !failed && !left.length) { failed++; wrong = tail = true; out.push(`FAILED test/${file}  NO CHECK RAN in it`); }
  if (tail && printed.length) out.push('  it printed (the end of it):', cut(printed.join('').slice(-4000), 4000));
  total.files++; total.checks += checks; total.failed += failed; total.skipped += left.length;
  if (wrong) bad.push(file);
  if (github) out.push(`${total.files}/${files.length} ${file} ${long(Date.now() - from)}, ${checks} passed, ${failed} failed`, ...left.map((l) => `    left out: ${l}`));
  if (out.length) console.log(out.join('\n'));
}

const alive = setInterval(() => console.log(`${long(Date.now() - began)}: ${total.files} of ${files.length} files done, ${total.failed} failed; running: ${[...running].map(([f, { from }]) => `${plain(f)} (${long(Date.now() - from)})`).join(', ')}`), 60_000);
const queue = [...files];
await Promise.all(Array.from({ length: os.availableParallelism() }, async () => { while (queue.length) await check(queue.shift()); }));
clearInterval(alive);

const good = !bad.length && total.files === files.length, sum = `${total.files} ${total.files === 1 ? 'file' : 'files'}: ${total.checks} checks passed, ${total.failed} failed, ${total.skipped} left out, in ${long(Date.now() - began)}.`;
if (!good) console.log(`\nNot good: ${bad.map(plain).join(' ')}`);
console.log(sum); still();
if (good && kept && now().print === print) {      // a file changed during the run: then it says nothing about the files as they are now
  if (choose || !args.length) passed[key] = `${new Date().toString().slice(0, 21)}, ${sum}`;
  fs.writeFileSync(kept, JSON.stringify(Object.fromEntries(Object.entries(passed).slice(-20))));
}
if (good) process.exitCode = 0;
