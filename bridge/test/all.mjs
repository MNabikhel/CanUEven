// "npm test": runs every *.test.mjs in this folder, as "node --test" with all their names behind it did. Windows takes no command
// longer than 8,191 characters, and the names had nearly come that far; and one that was not written down never ran.
//   npm test                      every check
//   npm test -- orders tools      only orders.test.mjs and tools.test.mjs
// It ends with 1 when a check failed, when a named file is not there, and when no check ran in a file.
import { run } from 'node:test';
import * as reporters from 'node:test/reporters';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.exitCode = 1;                                     // until all of it has been heard
const LIMIT_MS = 420_000;                                 // for each check
const dir = path.dirname(fileURLToPath(import.meta.url)), there = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort();
process.chdir(path.join(dir, '..'));
const asked = process.argv.slice(2).map((a) => `${path.basename(a.replaceAll('\\', '/')).replace(/\.test\.mjs$/, '')}.test.mjs`);
const missing = asked.filter((f) => !there.includes(f)), names = asked.length ? there.filter((f) => asked.includes(f)) : there;
if (missing.length || !names.length) { console.error(`There is no such check file in ${dir}: ${missing.join(' ') || '*.test.mjs'}`); process.exit(); }

delete process.env.NODE_TEST_CONTEXT;                     // set when a check starts this program: run() would then run nothing, and say so to nobody
const files = names.map((f) => path.join(dir, f)), silent = new Set(files);
let failed = 0;
// concurrency: true is what "node --test" does by itself, one file less at a time than the computer has cores
const events = run({ files, concurrency: true, timeout: LIMIT_MS });
events.on('test:fail', (e) => { if (e.todo === undefined || e.todo === false) failed++; });
for (const type of ['test:pass', 'test:fail']) events.on(type, (e) => {
  // a file in which no check ran is itself reported as one that passed, under its own name
  if (e.nesting === 0 && files.includes(path.resolve(e.name))) return;
  if (e.file) silent.delete(path.resolve(e.file));
});
// the same words as "node --test" writes on this version: for a program that reads them, or for a person
const plain = !process.stdout.isTTY && Number(process.versions.node.split('.')[0]) < 23;
const report = events.compose(plain ? reporters.tap : new reporters.spec());
report.pipe(process.stdout);
report.on('end', () => {
  for (const f of silent) console.error(`No check ran in test/${path.basename(f)}`);
  if (!failed && !silent.size) process.exitCode = 0;
});
