// "npm test" (all.mjs) in a folder of its own with made-up check files: what is good, what fails, and that nothing goes missing in silence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const program = fs.readFileSync(new URL('all.mjs', import.meta.url), 'utf8');
const T = "import test from 'node:test';\n";
const GOOD = `${T}test('one', () => {}); test('two', async (t) => { await t.test('inside', () => {}); }); test('left out', { skip: 'not here' }, () => {});`;

/** Runs all.mjs over these files: { code, out }. */
async function runs(t, files, names = [], source = program) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-all-'))), dir = path.join(root, 'test');
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  fs.mkdirSync(path.join(dir, 'fixtures'), { recursive: true });
  for (const [name, text] of Object.entries({ 'all.mjs': source, ...files })) fs.writeFileSync(path.join(dir, name), text);
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(dir, 'all.mjs'), ...names], { cwd: root }); let out = '';
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({ code, out }));
  });
}
const count = (out, what) => Number(out.match(new RegExp(`^\\S+ ${what} (\\d+)$`, 'm'))?.[1]);

test('all is good: every check file runs, a stand-in does not, and the totals are said at the end', async (t) => {
  const r = await runs(t, { 'a.test.mjs': GOOD, 'b.test.mjs': GOOD, 'real-thing.mjs': 'process.exit(7);', 'fixtures/c.test.mjs': `${T}test('no', () => { throw new Error('a stand-in ran'); });` });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(['tests', 'pass', 'fail', 'cancelled', 'skipped'].map((w) => count(r.out, w)), [8, 6, 0, 0, 2], r.out);
});

test('it ends with an error for a check that fails, a file that breaks off, one that does not start and a check that takes too long', async (t) => {
  const SLOW = `${T}test('takes too long', () => new Promise((r) => { setTimeout(r, 6000); }));`, soon = program.replace('420_000', '1500');
  assert.notEqual(soon, program, 'all.mjs gives each check 420 seconds');
  const all = await Promise.all([[`${T}test('one', () => {}); test('wrong', () => { throw new Error('four is not five'); });`], [`${T}test('one', () => {}); setTimeout(() => process.exit(3), 300);`], ['this is no program'], [SLOW, soon]]
    .map(([text, source]) => runs(t, { 'a.test.mjs': GOOD, 'bad.test.mjs': text }, [], source)));
  for (const r of all) { assert.equal(r.code, 1, r.out); assert.ok(count(r.out, 'fail') + count(r.out, 'cancelled') > 0, r.out); }
  assert.match(all[0].out, /four is not five/);
});

test('a file in which no check ran is an error and is named; so is a name that is not there', async (t) => {
  const [empty, gone, none, only] = await Promise.all([
    runs(t, { 'a.test.mjs': GOOD, 'empty.test.mjs': "console.log('nothing here');" }), runs(t, { 'a.test.mjs': GOOD }, ['a', 'elsewhere']), runs(t, {}),
    runs(t, { 'a.test.mjs': GOOD, 'bad.test.mjs': 'process.exit(1);' }, ['test/a.test.mjs'])]);
  assert.equal(empty.code, 1); assert.match(empty.out, /No check ran in test\/empty\.test\.mjs/); assert.doesNotMatch(empty.out, /No check ran in test\/a\./);
  assert.equal(gone.code, 1); assert.match(gone.out, /There is no such check file .*: elsewhere\.test\.mjs/);
  assert.equal(none.code, 1);
  assert.equal(only.code, 0, only.out); assert.equal(count(only.out, 'tests'), 4);
});
