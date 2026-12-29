// The program behind "npm test" (all.mjs, and near.mjs for "--near"), tried on made-up check files in folders of their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HEAD = "import test from 'node:test';\n", good = (words = '') => `${HEAD}test('goes well', () => {}); // ${words}\n`;
const made = [];
test.after(() => { for (const dir of made) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); });

/** A folder laid out like CanUEven's, with the program in it and these files. */
function folder(files) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-all-')), write = (name, text) => { fs.mkdirSync(path.dirname(path.join(top, name)), { recursive: true }); fs.writeFileSync(path.join(top, name), text); };
  made.push(top);
  for (const f of ['all.mjs', 'near.mjs']) write(`bridge/test/${f}`, fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
  for (const [name, text] of Object.entries(files)) write(name, text);
  // NODE_TEST_CONTEXT goes along as it is: a check starts the program here, and it has to run the files all the same
  const run = (args, env = {}) => new Promise((resolve) => execFile(process.execPath, [path.join(top, 'bridge', 'test', 'all.mjs'), ...args], { cwd: os.tmpdir(), env: { ...process.env, CI: '', ...env } },
    (e, out, err) => resolve({ code: e ? e.code : 0, out: out + err })));
  return { top, write, run };
}
/** The same as a Git checkout: one commit on the branch CLAUDE.md names, and a branch for the work. */
function repository(files) {
  const f = folder({ 'CLAUDE.md': 'It is so. The development branch is `the/line`. And so on.', ...files });
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Nobody', '-c', 'user.email=nobody@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: f.top, stdio: 'pipe' });
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'made up'); };
  git('init', '-q'); git('checkout', '-qb', 'the/line'); commit(); git('checkout', '-qb', 'work');
  return { ...f, commit };
}
const STILL = /This was a choice, \d+ of \d+ check files\. The full "npm test" is still needed before a push\./;
const chosen = (r) => { assert.match(r.out, STILL); return r.out.trim().split('\n').at(-2).split(' '); };

test('a file that passes ends with 0; one that fails, crashes, hangs or has no check in it ends with 1 and says why', async () => {
  const { run } = folder({
    'bridge/test/pass.test.mjs': `${HEAD}test('goes well', () => {}); test('for later', { skip: 'not on this computer' }, () => {});`,
    'bridge/test/fail.test.mjs': `${HEAD}test('goes well', () => {}); test('outer', async (t) => { await t.test('two is three', () => { throw new Error('they differ'); }); });`,
    'bridge/test/empty.test.mjs': "console.log('nothing to see');",
    'bridge/test/crash.test.mjs': `${HEAD}test('goes well', () => {}); setTimeout(() => { console.error('going down'); process.exit(3); }, 50);`,
    'bridge/test/hang.test.mjs': `${HEAD}test('never ends', () => new Promise(() => { setInterval(() => {}, 1000); }));`,
  });
  const [pass, fail, empty, crash, hang, some, unknown] = await Promise.all([run(['pass']), run(['fail']), run(['empty']), run(['test/crash.test.mjs']), run(['hang', '--limit', '700']), run(['pa*', 'fail'], { CI: 'true' }), run(['pass', 'nowhere'])]);
  assert.equal(pass.code, 0, pass.out);
  assert.match(pass.out, /^1 file: 1 checks passed, 0 failed, 1 left out, in [\d.]+ s\.\n$/, 'one line when all is well');
  for (const r of [fail, empty, crash, hang, some, unknown]) assert.equal(r.code, 1, r.out);
  assert.match(fail.out, /^FAILED test\/fail\.test\.mjs:2 {2}two is three\n {4}they differ\n {4}at .*fail\.test\.mjs:2/);
  assert.match(fail.out, /\nNot good: fail\n1 file: 1 checks passed, 1 failed, 0 left out/);
  assert.match(empty.out, /^FAILED test\/empty\.test\.mjs {2}NO CHECK RAN in it\n.*\n {4}nothing to see\n/);
  assert.match(crash.out, /^FAILED test\/crash\.test\.mjs {2}the file itself did not end well \(exit code 3\)\n[^]*\n {4}going down\n/);
  assert.match(hang.out, /^FAILED test\/hang\.test\.mjs/);
  assert.match(some.out, /\d\/2 pass\.test\.mjs [\d.]+ s, 1 passed, 0 failed\n {4}left out: for later: not on this computer\n/, 'on GitHub every file says that it has ended, and how long it took');
  assert.match(some.out, /\d\/2 fail\.test\.mjs [\d.]+ s, 1 passed, 1 failed\n/);
  assert.match(unknown.out, /no such check file: nowhere/);
});

test('--near: what changed comes first, then the rarest shared word, committed or not', async () => {
  const { run, write, commit } = repository({
    'bridge/lamp.mjs': 'export const lamp = 1;\n', 'bridge/test/fixtures/stand.mjs': 'export const stand = 1;\n',
    'bridge/test/app.test.mjs': good('flickering something'), 'bridge/test/one.test.mjs': good('something like stand.mjs'), 'bridge/test/rare.test.mjs': good('flickering'),
    'bridge/test/two.test.mjs': good('something'), 'bridge/test/uses.test.mjs': `import './fixtures/stand.mjs';\n${good()}`, 'bridge/test/zebra.test.mjs': good(),
  });
  const same = await run(['--near']);
  assert.equal(same.code, 1, 'nothing changed: that is said, and is not a pass');
  assert.match(same.out, /last commit shared with the\/line: 0 changed files\.\nNothing to choose from/);
  write('bridge/lamp.mjs', 'export const lamp = 1;\nexport const flickering = 2, something = 3;\n');
  const open = await run(['--near', '--list']);
  assert.deepEqual(chosen(open), ['rare', 'two', 'one']);
  assert.match(open.out, /Left out: app\.test\.mjs/);
  commit();
  assert.deepEqual(chosen(await run(['--near', '--list'])), ['rare', 'two', 'one'], 'the same once it is committed');
  write('bridge/test/zebra.test.mjs', good('now with stripes')); write('bridge/test/fixtures/stand.mjs', 'export const stand = 2;\n'); write('bridge/test/new.test.mjs', good());
  assert.deepEqual(chosen(await run(['--near', '--list'])), ['new', 'uses', 'zebra', 'one', 'rare', 'two'], 'a changed check, a new one and the user of a changed stand-in go first; to be spoken of in a comment is not to be used');
  commit(); write('bridge/quiet.mjs', 'unheard();\n');
  const none = await run(['--near', 'HEAD']);
  assert.equal(none.code, 1); assert.match(none.out, /No check file shares a word with bridge\/quiet\.mjs/);
  const nowhere = await run(['--near', 'elsewhere']);
  assert.equal(nowhere.code, 1); assert.match(nowhere.out, /finds no "elsewhere"/);
});

test('a pass is remembered until a file changes, and a run that has begun forgets it', async () => {
  const lamp = (n) => `export const lamp = ${n};\n`;
  const { run, write } = repository({ 'bridge/lamp.mjs': lamp(0), 'bridge/test/other.test.mjs': good(),
    'bridge/test/light.test.mjs': `${HEAD}import fs from 'node:fs'; import { lamp } from '../lamp.mjs';
test('the lamp is on', () => { if (!lamp || lamp > 2) throw new Error('dark'); });
test('while it runs nothing is remembered', () => { if (fs.existsSync('../.git/canueven-checks')) throw new Error('still there'); });` });
  const near = async (code, again) => { const r = await run(['--near']); assert.equal(r.code, code, r.out); assert.match(r.out, STILL); assert.equal(/Not run again: nothing has changed since this passed\. .*1 file: 2 checks passed/.test(r.out), again, r.out); };
  write('bridge/lamp.mjs', lamp(1));
  await near(0, false); await near(0, true);
  const [asked, full] = [await run(['--near', '--again']), await run([])];
  for (const r of [asked, full]) { assert.equal(r.code, 0, r.out); assert.doesNotMatch(r.out, /Not run again/); }
  assert.doesNotMatch(full.out, STILL, 'a full run is no choice');
  assert.match((await run([])).out, /Not run again/, 'the full run is remembered too');
  await near(0, true);                              // and the choice still is
  write('bridge/lamp.mjs', lamp(2)); await near(0, false);
  write('bridge/lamp.mjs', lamp(3)); await near(1, false); await near(1, false);
  write('bridge/lamp.mjs', lamp(2)); await near(0, false);   // it passed on these very files, but a run has failed since
});
