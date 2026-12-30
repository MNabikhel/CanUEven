// The program behind "npm test" (all.mjs, and near.mjs for "--near"), tried on made-up check files in folders of their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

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
    'bridge/test/pass.test.mjs': `${HEAD}test('goes well', () => {}); test('for later', { skip: 'not on this computer' }, () => {}); test('not yet', { todo: true }, () => { throw new Error('no'); });`,
    'bridge/test/fixtures/inside.test.mjs': `${HEAD}test('a stand-in is no check', () => { throw new Error('it was run'); });`,
    'bridge/test/broken.test.mjs': 'this is no program',
    'bridge/test/fail.test.mjs': `${HEAD}test('goes well', () => {}); test('outer', async (t) => { await t.test('two is three', () => { throw new Error('they differ'); }); });`,
    'bridge/test/empty.test.mjs': "console.log('nothing to see');",
    'bridge/test/crash.test.mjs': `${HEAD}test('goes well', () => {}); setTimeout(() => { console.error('going down'); process.exit(3); }, 50);`,
    'bridge/test/late.test.mjs': `${HEAD}test('leaves something behind', () => { setTimeout(() => { Promise.reject(new Error('the page was closed')); }, 50); }); test('goes well', () => new Promise((r) => { setTimeout(r, 200); }));`,
    'bridge/test/hang.test.mjs': `${HEAD}test('never ends', () => new Promise(() => { setInterval(() => {}, 1000); }));`,
  });
  const [pass, late, fail, empty, crash, hang, some, unknown, broken, every] = await Promise.all([run(['pass']), run(['late']), run(['fail']), run(['empty']), run(['test/crash.test.mjs']), run(['hang', '--limit', '700']), run(["'pa*'", 'fail'], { CI: 'true' }), run(['pass', 'nowhere']), run(['broken']), run(['--limit', '3000'])]);     // Windows hands the quotes on
  assert.equal(pass.code, 0, pass.out);
  assert.match(pass.out, /^1 file: 1 checks passed, 0 failed, 2 left out, in [\d.]+ s\.\n$/, 'one line when all is well');
  for (const r of [late, fail, empty, crash, hang, some, unknown, broken, every]) assert.equal(r.code, 1, r.out);
  assert.match(fail.out, /^FAILED test\/fail\.test\.mjs:2 {2}two is three\n {4}they differ\n {4}at .*fail\.test\.mjs:2/);
  assert.match(fail.out, /\nNot good: fail\n1 file: 1 checks passed, 1 failed, 0 left out/);
  assert.match(empty.out, /^FAILED test\/empty\.test\.mjs {2}NO CHECK RAN in it\n.*\n {4}nothing to see\n/);
  assert.match(crash.out, /^FAILED test\/crash\.test\.mjs {2}the file itself did not end well \(exit code 3\)\n[^]*\n {4}going down\n/);
  assert.match(late.out, /^FAILED test\/late\.test\.mjs {2}the file itself did not end well \(exit code 1\)\n[^]*Test "leaves something behind" at [^]*the page was closed/, 'an error that comes when its check has ended');
  assert.match(hang.out, /^FAILED test\/hang\.test\.mjs/);
  assert.match(some.out, /\d\/2 pass\.test\.mjs [\d.]+ s, 1 passed, 0 failed\n {4}left out: for later: not on this computer\n/, 'on GitHub every file says that it has ended, and how long it took');
  assert.match(some.out, /\d\/2 fail\.test\.mjs [\d.]+ s, 1 passed, 1 failed\n/);
  assert.match(unknown.out, /no such check file: nowhere/);
  assert.match(broken.out, /^FAILED test\/broken\.test\.mjs/);
  assert.match(every.out, /\nNot good: (?=.*broken)(?=.*crash)(?=.*empty)(?=.*fail)(?=.*hang)(?=.*late)/, 'without a name every file is run');
  assert.doesNotMatch(every.out, /inside|it was run/, 'what stands in a folder beside them is not');
  const none = folder({}); assert.equal((await none.run([])).code, 1, 'no check files at all');
  assert.match(fs.readFileSync(new URL('all.mjs', import.meta.url), 'utf8'), /: 420_000;/, 'seven minutes for each');
});

test('in parts, as GitHub shares them out: together every check file, each once; a wrong part is an error, never fewer files without a word', async () => {
  const real = path.join(import.meta.dirname, 'all.mjs'), every = fs.readdirSync(import.meta.dirname).filter((f) => f.endsWith('.test.mjs')).map((f) => f.replace('.test.mjs', '')).sort();
  const times = JSON.parse(fs.readFileSync(new URL('times.json', import.meta.url), 'utf8'));
  assert.ok(times.others > 0 && Object.values(times.files).every((s) => s > times.others), 'times.json: seconds, and it names only files longer than the others');
  const listed = (part) => execFileSync(process.execPath, [real, '--list'], { encoding: 'utf8', env: { ...process.env, CHECKS_PART: part } }).split('\n')[0].split(' ');
  for (const of of [1, 2, 3]) {
    const parts = Array.from({ length: of }, (_, i) => listed(`${i + 1}/${of}`));
    assert.deepEqual(parts.flat().sort(), every, `${of} parts: these very check files, none left out and none twice`);
    const long = parts.map((p, i) => p.reduce((sum, f) => sum + (times.files[f] ?? times.others), times.beside[`${process.platform} ${i + 1}/${of}`] ?? 0));
    assert.ok(Math.max(...long) - Math.min(...long) <= times.others + 1e-6, `${of} parts of one length, by times.json, but for one ordinary file: ${long}`);
  }
  // and run, not only listed. A check that starts this program again gets all its files: the part is not handed on
  const alone = `${HEAD}test('the part is not handed on', () => { if ('CHECKS_PART' in process.env) throw new Error('it was'); });`;
  const { run } = folder({ 'bridge/test/a.test.mjs': alone, 'bridge/test/b.test.mjs': alone, 'bridge/test/c.test.mjs': alone });
  const [first, second, whole] = await Promise.all(['1/2', '2/2', '1/1'].map((CHECKS_PART) => run([], { CHECKS_PART, CI: 'true' }))), ran = (r) => [...r.out.matchAll(/\/\d+ (\w)\.test\.mjs/g)].map((m) => m[1]).sort().join('');
  for (const r of [first, second, whole]) assert.equal(r.code, 0, r.out);
  assert.deepEqual([first, second, whole].map(ran), ['ac', 'b', 'abc']);
  assert.match(first.out, /\n2 files: 2 checks passed, .*\nThis was part 1 of 2: 2 of 3 check files\. The others are in the other part\.\n$/);
  assert.doesNotMatch(whole.out, /This was part/);
  for (const wrong of ['', '0/2', '3/2', '2', '1/2/3', 'x']) { const r = await run([], { CHECKS_PART: wrong }); assert.equal(r.code, 1, wrong); assert.match(r.out, /^CHECKS_PART is ".*"\. It has to be a part such as 1\/2/); }
  assert.equal((await run([], { CHECKS_PART: '4/4' })).code, 1, 'a part with no file in it is no pass');
  assert.equal((await run(['a'], { CHECKS_PART: '1/2' })).code, 1, 'a part of files that were named');
});

test('the parts are equally long, not equally many; a file nobody has timed counts as an ordinary one; the longest is begun first', async () => {
  const names = ['a', 'b', 'c', 'd', 'e'], files = Object.fromEntries(names.map((n) => [`bridge/test/${n}.test.mjs`, good()]));
  const part = async (f, CHECKS_PART) => { const r = await f.run(['--list'], { CHECKS_PART }); assert.equal(r.code, 0, r.out); return r.out.split('\n')[0]; };
  const timed = folder({ ...files, 'bridge/test/times.json': '{ "others": 2, "files": { "b": 6, "gone": 90 }, "browser": { "d": 50 } }' });
  assert.deepEqual([await part(timed, '1/2'), await part(timed, '2/2')], ['b e', 'd a c'], 'the long one with one other, against three; a file that is gone counts for nothing, and one that needs a browser nothing more than any other');
  const busy = folder({ ...files, 'bridge/test/times.json': JSON.stringify({ others: 2, files: { b: 6 }, beside: { [`${process.platform} 1/2`]: 7, 'another 2/2': 90 } }) });
  assert.deepEqual([await part(busy, '1/2'), await part(busy, '2/2')], ['c e', 'b a d'], 'a part whose run has more to do gets fewer files, on that system only');
  assert.equal((await timed.run(['--list'], { CI: 'true' })).out, 'b a c d e\n', 'and this is the order they are begun in');
  assert.equal((await timed.run(['--list'])).out, 'd b a c e\n', 'on a computer that may have a browser, what needs one is begun before'); assert.equal((await timed.run(['--list', 'a', 'b'])).out, 'b a\n');
  for (const broken of [undefined, '', '{}', 'null', '{ "files": null }', '{ "others": "2", "files": { "b": "x", "c": -3, "d": "1" } }']) {
    const f = folder(broken === undefined ? files : { ...files, 'bridge/test/times.json': broken });
    assert.deepEqual([...(await part(f, '1/3')).split(' '), ...(await part(f, '2/3')).split(' '), ...(await part(f, '3/3')).split(' ')].sort(), names, `with this list no file is lost either: ${broken}`);
  }
  // Written anew after a whole run that went well, and only then.
  const slow = `${HEAD}test('takes its time', () => new Promise((r) => setTimeout(r, 1200)));`;
  const f = folder({ 'bridge/test/q1.test.mjs': good(), 'bridge/test/q2.test.mjs': good(), 'bridge/test/q3.test.mjs': good(), 'bridge/test/z.test.mjs': slow }), list = path.join(f.top, 'bridge', 'test', 'times.json');
  const r = await f.run(['--times'], { CI: 'true' }); assert.equal(r.code, 0, r.out);
  const kept = JSON.parse(fs.readFileSync(list, 'utf8')); assert.ok(kept.others > 0, JSON.stringify(kept));
  assert.match(r.out, new RegExp(`\\ntimes\\.json names the ${Object.keys(kept.files).length} longest files; every other counts as ${kept.others} s\\.`));
  // Held against the times the run itself printed (to a tenth of a second), so that a busy computer changes nothing: named is what took more than twice the one in the middle.
  const took = [...r.out.matchAll(/\/4 (\w+)\.test\.mjs ([\d.]+) s/g)].map(([, n, s]) => [n, Number(s)]), middle = took.map(([, s]) => s).sort((a, b) => b - a)[2];
  assert.equal(took.length, 4, r.out);
  for (const [n, s] of took) if (Math.abs(s - 2 * middle) > 0.2) assert.equal(kept.files[n] === undefined, s < 2 * middle, `${n}: ${s} s, the one in the middle ${middle} s, ${JSON.stringify(kept)}`);
  f.write('bridge/test/z.test.mjs', good());
  fs.writeFileSync(list, '{ "others": 1, "files": { "z": 9 } }'); f.write('bridge/test/q1.test.mjs', `${HEAD}test('fails', () => { throw new Error('no'); });`);
  assert.equal((await f.run(['--times'])).code, 1); assert.equal(fs.readFileSync(list, 'utf8'), '{ "others": 1, "files": { "z": 9 } }', 'a run with a failure measures nothing');
  assert.equal((await f.run(['--times', 'z'])).code, 1, 'nor do files that were named'); assert.equal((await f.run(['--times'], { CHECKS_PART: '1/2' })).code, 1, 'nor a part');
});

test('one file for each core, and one more while a core has nothing to do; never more than half as many again', async () => {
  // A made-up computer with two cores that does nothing, or is busy, and whose clock runs ten times as fast. Each file says that it is there. Once so many
  // are there together, or all have come, it stays another second (ten on that clock), so that one too many would be seen.
  const file = (together) => `import fs from 'node:fs'; import test from 'node:test'; import path from 'node:path';
    const at = path.join(import.meta.dirname, '..'), me = path.join(at, 'here-' + path.basename(import.meta.filename)), count = (what) => fs.readdirSync(at).filter((f) => f.startsWith(what)).length;
    test('waits for the others', async () => {
      fs.writeFileSync(me, ''); fs.writeFileSync(me.replace('here-', 'came-'), ''); const pause = (ms) => new Promise((r) => setTimeout(r, ms)), enough = path.join(at, 'enough'), early = !fs.existsSync(enough);
      while (count('here-') < ${together} && count('came-') < 6 && !fs.existsSync(enough)) await pause(20);
      fs.writeFileSync(enough, ''); if (early) await pause(1000);
      fs.writeFileSync(path.join(at, 'together-' + count('here-')), ''); fs.rmSync(me);
    });`;
  const computer = (idle) => `import os from 'node:os'; const real = Date.now, from = real(); Date.now = () => from + 10 * (real() - from); os.availableParallelism = () => 2; os.cpus = () => [0, 1].map(() => ({ times: { idle: ${idle} } }));`;
  const go = async (together, idle) => {
    const f = folder({ 'computer.mjs': computer(idle), ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`bridge/test/w${n}.test.mjs`, file(together)])) });
    const r = await f.run(['--limit', '30000'], { NODE_OPTIONS: `--import=${pathToFileURL(path.join(f.top, 'computer.mjs')).href}` });
    return { ...r, most: Math.max(...fs.readdirSync(path.join(f.top, 'bridge')).map((n) => Number(n.match(/^together-(\d+)$/)?.[1] ?? 0))) };
  };
  const [resting, busy] = await Promise.all([go(3, 'Date.now() - from'), go(2, '0')]);
  assert.equal(resting.code, 0, resting.out); assert.equal(resting.most, 3, 'the third begins although no other has ended, and no fourth beside them');
  assert.equal(busy.code, 0, busy.out); assert.equal(busy.most, 2, 'on a busy computer no more than its cores');
});

test('--near: what changed comes first, then the rarest shared word, committed or not', async () => {
  const { top, run, write, commit } = repository({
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
  assert.equal(none.code, 1); assert.match(none.out, /Nothing was run: no check file fits bridge\/quiet\.mjs/);
  commit(); fs.rmSync(path.join(top, 'bridge', 'test', 'zebra.test.mjs'));
  const gone = await run(['--near', 'HEAD']);
  assert.equal(gone.code, 1, 'a check that was deleted is no pass'); assert.match(gone.out, /Nothing was run: .*zebra\.test\.mjs/);
  const nowhere = await run(['--near', 'elsewhere']);
  assert.equal(nowhere.code, 1); assert.match(nowhere.out, /finds no "elsewhere"/);
});

test('no check starts the app so that it fetches and loads the real speech model: each says what hears in its place', () => {
  // With an empty folder the app gets its speech model from the internet at its start, 77 MB, loads it and tries it: seconds of work for each check, and red without a network.
  const silent = [import.meta.dirname, path.join(import.meta.dirname, 'fixtures')].flatMap((dir) => fs.readdirSync(dir).filter((f) => dir.endsWith('fixtures') || f.endsWith('.test.mjs')).map((f) => path.join(dir, f)))
    .filter((f) => f.endsWith('.mjs')).map((f) => [path.basename(f), fs.readFileSync(f, 'utf8')])
    .filter(([, text]) => /\b(?:spawn|spawnSync|fork|execFile|execFileSync)\([^;]*server\.mjs/.test(text) && !/STT_(?:URL|CMD)\b|fake-speech-hook|fake-transformers|goes-wrong-portal/.test(text)).map(([f]) => f);
  assert.deepEqual(silent, [], "give the app STT_URL: 'http://127.0.0.1:1/v1' (nothing is heard), or STT_CMD with a stand-in");
});
