// Runs the checks: every *.test.mjs in this folder, as many side by side as this computer has cores, and one more while a core has nothing to do.
//   npm test                        every check
//   npm test -- orders 'hears*'     only orders.test.mjs and the files whose names begin with "hears"
//   npm test -- --near              the check files that fit what was changed (near.mjs says how); --near COMMIT: changed since then
//   npm test -- --near --list       only their names
//   CHECKS_PART=1/2 npm test        half of the check files, and 2/2 the others: GitHub shares them out like that (checks.yml)
//   npm test -- --times             every check, and when all is well how long each file took is written to times.json
// The parts are made equally long, not equally many, by what times.json says; a file it does not name counts as an ordinary one.
// It prints what failed and one line at the end, and ends with 1 when anything failed or nothing ran.
import { run } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { near } from './near.mjs';

process.exitCode = 1;                             // until every file has been heard and nothing failed
const dir = path.dirname(fileURLToPath(import.meta.url)), github = Boolean(process.env.CI), args = process.argv.slice(2), began = Date.now();
process.chdir(path.join(dir, '..'));
const flag = (name) => { const at = args.indexOf(name); return at >= 0 && Boolean(args.splice(at, 1)); };
const list = flag('--list'), measure = flag('--times'), choose = flag('--near'), limit = flag('--limit') ? Number(args.pop()) : 420_000;   // --limit is for all.test.mjs
const stop = (why) => { console.error(why); process.exit(1); };
const all = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort();
const plain = (w) => w.replace(/^'|'$/g, '').replace(/^.*[\\/]/, '').replace(/\.test\.mjs$/, ''), fits = (f, w) => (plain(w).endsWith('*') ? f.startsWith(plain(w).slice(0, -1)) : f === `${plain(w)}.test.mjs`);

// Taken out of the environment at once: a check starts this program too, and would get a part of its files.
const share = process.env.CHECKS_PART; delete process.env.CHECKS_PART;
const [nth, of] = share === undefined ? [1, 1] : (share.match(/^([1-9])\/([1-9])$/) ?? []).slice(1).map(Number);
if (!(nth <= of)) stop(`CHECKS_PART is "${share}". It has to be a part such as 1/2 or 2/2.`);     // an empty one too: never a part fewer without a word
if (of > 1 && (choose || args.length)) stop('CHECKS_PART is for all the check files: name none, and leave out --near.');

// The longest first (one that began last would keep everyone waiting), each to the part that has the least to do so far. Without the list, or with an old one, the parts end less evenly; no file is lost.
const known = (() => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'times.json'), 'utf8')) ?? {}; } catch { return {}; } })();
const name = (f) => f.replace('.test.mjs', ''), seconds = (f) => [known.files?.[name(f)], known.others].find((s) => s > 0) ?? 1;
// GitHub's computers have no browser, and the files that need one end there at once. Elsewhere they are long ("browser" in the list): begun early, but not counted for the parts.
const here = (f) => (!github && known.browser?.[name(f)] > 0 ? known.browser[name(f)] : seconds(f));
const longest = (names, by = seconds) => [...names].sort((a, b) => by(b) - by(a) || (a < b ? -1 : 1));
// "beside" in the list: what a run has to do besides its part, such as using the start file on Windows. That part gets fewer files.
const parts = Array.from({ length: of }, (_, i) => ({ names: [], sum: Number(known.beside?.[`${process.platform} ${i + 1}/${of}`]) || 0 }));
for (const f of longest(all)) { const least = parts.reduce((a, b) => (b.sum < a.sum ? b : a)); least.names.push(f); least.sum += seconds(f); }

let files = longest(parts[nth - 1].names, here);
if (measure && (of > 1 || choose || args.length)) stop('--times is for every check file at once: name none, and leave out --near and CHECKS_PART.');
if (choose) {
  if (args.length > 1) stop('Give --near one commit, or none.');
  try { const picked = near(dir, all, args[0]); files = picked.files; console.log(picked.said); } catch (e) { stop(e.message); }
} else if (args.length) {
  const unknown = args.filter((w) => w.startsWith('--') || !all.some((f) => fits(f, w)));
  if (unknown.length) stop(`There is no such check file: ${unknown.join(' ')}`);
  files = longest(all.filter((f) => args.some((w) => fits(f, w))), here);
}
if (!files.length && !choose) stop(`There are no check files in ${dir}`);
const still = () => { if (choose) console.log(`This was a choice, ${files.length} of ${all.length} check files. The full "npm test" is still needed before a push.`); if (of > 1) console.log(`This was part ${nth} of ${of}: ${files.length} of ${all.length} check files. The others are in the other ${of === 2 ? 'part' : 'parts'}.`); };
if (list) { console.log(files.map(plain).join(' ')); still(); process.exit(0); }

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

const total = { files: 0, checks: 0, failed: 0, skipped: 0 }, bad = [], running = new Map(), took = new Map();
const long = (ms) => (ms < 60_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.floor(ms / 60_000)} min ${Math.floor(ms / 1000) % 60} s`);
const cut = (text, most) => (text.length > most ? `${text.slice(0, most)} [...]` : text).trimEnd().replace(/^/gm, '    ');

/** One check file, in a process of its own. What it has to say is printed in one piece when it has ended. */
async function check(file) {
  const from = Date.now(), full = path.join(dir, file), out = [], printed = [], left = [], behind = []; let checks = 0, failed = 0, wrong = false, tail = false;
  // Node.js 24 stops a check at the limit, but not a file that goes on after it. This does.
  const off = new AbortController(), late = setTimeout(() => off.abort(), limit * 2);
  running.set(file, { from, off });
  for await (const { type, data: d } of run({ files: [full], timeout: limit, signal: off.signal })) {
    if (type === 'test:stdout' || type === 'test:stderr') printed.push(d.message);
    // An error that comes when its check has ended makes only the file fail. Which check left it behind stands nowhere else.
    if (type === 'test:diagnostic' && /asynchronous activity after the test ended/.test(d.message)) behind.push(cut(d.message, 1500));
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    const e = d.details?.error, itself = d.nesting === 0 && d.name === full;       // the file as a whole: it crashed or hung, or it has no checks
    if (type === 'test:pass' || d.todo) { const why = [d.skip, d.todo].find((x) => x !== undefined && x !== false); if (why !== undefined) left.push(`${d.name}${typeof why === 'string' ? `: ${why}` : ''}`); else if (!itself && d.details?.type !== 'suite') checks++; continue; }
    wrong = true;
    if (e?.failureType === 'subtestsFailed') continue;                             // the ones inside it have said why
    failed++;
    const cause = e?.cause ?? e, at = String(cause?.stack ?? '').split('\n').find((l) => /^\s+at /.test(l) && l.includes('.test.mjs') && !l.includes('node:'));
    out.push(itself ? `FAILED test/${file}  the file itself did not end well${e?.exitCode ? ` (exit code ${e.exitCode})` : e?.signal ? ` (${e.signal})` : ''}` : `FAILED test/${d.file ? path.basename(d.file) : file}:${d.line}  ${d.name}`,
      cut(String(cause?.message ?? cause), 1500), ...(at && !itself ? [`    ${at.trim()}`] : []), ...(itself ? behind : []));
    if (itself || github) tail = true;
  }
  clearTimeout(late); running.delete(file); took.set(file, (Date.now() - from) / 1000);
  if (!checks && !failed && !left.length) { failed++; wrong = tail = true; out.push(`FAILED test/${file}  NO CHECK RAN in it`); }
  if (tail && printed.length) out.push('  it printed (the end of it):', cut(printed.join('').slice(-4000), 4000));
  total.files++; total.checks += checks; total.failed += failed; total.skipped += left.length;
  if (wrong) bad.push(file);
  if (github) out.push(`${total.files}/${files.length} ${file} ${long(Date.now() - from)}, ${checks} passed, ${failed} failed`, ...left.map((l) => `    left out: ${l}`));
  if (out.length) console.log(out.join('\n'));
}

const alive = setInterval(() => console.log(`${long(Date.now() - began)}: ${total.files} of ${files.length} files done, ${total.failed} failed; running: ${[...running].map(([f, { from }]) => `${plain(f)} (${long(Date.now() - from)})`).join(', ')}`), 60_000);
const queue = [...files], cores = os.availableParallelism(), most = cores + Math.ceil(cores / 2);
// One file for each core. Many files wait part of their time (for a program to start, for a second to pass), so whenever a whole core
// had nothing to do for two seconds, one more begins beside them. On a computer that is busy anyway that never happens.
await new Promise((done) => {
  const rested = () => os.cpus().reduce((sum, c) => sum + c.times.idle, 0);
  let since = Date.now(), before = rested();
  const next = () => { since = Date.now(); before = rested(); check(queue.shift()).then(go); };
  const go = () => { while (queue.length && running.size < cores) next(); if (!queue.length && !running.size) { clearInterval(look); done(); } };
  const look = setInterval(() => {
    const time = Date.now() - since; if (time < 2000) return;
    const idle = (rested() - before) / time; since = Date.now(); before = rested();
    if (idle >= 1 && queue.length && running.size < most) next();
  }, 250);
  go();
});
clearInterval(alive);

const good = !bad.length && total.files === files.length, sum = `${total.files} ${total.files === 1 ? 'file' : 'files'}: ${total.checks} checks passed, ${total.failed} failed, ${total.skipped} left out, in ${long(Date.now() - began)}.`;
if (!good) console.log(`\nNot good: ${bad.map(plain).join(' ')}`);
console.log(sum); still();
if (good && measure) {
  // Only the files that take more than twice as long as the one in the middle are named: the others hardly change how the parts end.
  const browser = Object.fromEntries(Object.entries(known.browser ?? {}).map(([n, s]) => [n, github ? s : Math.round(took.get(`${n}.test.mjs`) ?? s) || s]));
  const all = [...took].filter(([f]) => !(name(f) in browser)).sort((a, b) => b[1] - a[1]), line = 2 * all[Math.floor(all.length / 2)][1], long = all.filter(([, s]) => s > line), rest = all.slice(long.length);
  const others = Math.max(0.1, Math.round(rest.reduce((n, [, s]) => n + s, 0) / rest.length * 10) / 10);
  fs.writeFileSync(path.join(dir, 'times.json'), `${JSON.stringify({ others, files: Object.fromEntries(long.map(([f, s]) => [name(f), Math.round(s)])), browser, beside: known.beside }, null, 1)}\n`);
  console.log(`times.json names the ${long.length} longest files; every other counts as ${others} s.`);
}
if (good) process.exitCode = 0;
