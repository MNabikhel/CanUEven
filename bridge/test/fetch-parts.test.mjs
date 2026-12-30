// app/fetch-parts.mjs: the step of every start that brings the app's parts (node_modules). npm is
// played by a stand-in; test/real-start.mjs does the same with the real one.
import test, { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { standIns, ran } from './fixtures/stand-ins.mjs';
import { cleanEnv, cleared, stillRunning } from './helpers.mjs';
import { reason, inWords, codeFrom, forOtherComputer, endAll, AT_ONCE } from '../app/fetch-parts.mjs';
import { ZH } from '../app/say.mjs';
import { FOR_IT } from '../panel/setup.js';
import { ZH as HOME_ZH } from '../panel/screens.js';

const bridgeDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const windows = process.platform === 'win32';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-fetch-'));
const running = new Set();
after(() => { for (const c of running) c.kill('SIGKILL'); return cleared(tmp); });      // npm stands in it, and ends a moment after the program that was stopped
const stubs = path.join(tmp, 'stubs');
standIns(stubs, ['npm']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, ok) { for (let i = 0; !ok(); i++) { if (i > 300) throw new Error(`waited half a minute for: ${what}`); await sleep(100); } }

/** Runs Node.js with these arguments, and says how it ended and what it wrote. Not spawnSync: all the other checks would stand still meanwhile. */
function ends(args, how) {
  const child = spawn(process.execPath, args, { ...how, stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000, killSignal: 'SIGKILL' });
  let out = '', err = '';
  running.add(child);
  child.stdout.setEncoding('utf8').on('data', (t) => { out += t; });
  child.stderr.setEncoding('utf8').on('data', (t) => { err += t; });
  return new Promise((r) => child.once('close', (code) => { running.delete(child); r({ code, out: out + err, stdout: out }); }));
}

/** A copy of CanUEven with this step in it. parts: the files that are in node_modules already. */
function copy(parts, { deps = '4' } = {}) {
  const root = fs.mkdtempSync(path.join(tmp, "José's & (copy) ")), base = path.join(root, 'bridge'), at = (...p) => path.join(base, ...p), log = path.join(root, 'log');
  fs.mkdirSync(at('app'), { recursive: true });
  fs.mkdirSync(at('.local'));
  for (const f of ['app/fetch-parts.mjs', 'update.mjs', 'proxy.mjs', 'package.json', 'package-lock.json']) fs.copyFileSync(path.join(bridgeDir, f), at(f));
  const write = (files) => { for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.writeFileSync(at(f), text); } };
  if (parts) write({ ...Object.fromEntries(Object.entries({ '.package-lock.json': '{"packages":{}}', ...parts }).map(([f, t]) => [`node_modules/${f}`, t])), ...(deps ? { [`.local/deps-${deps}`]: '' } : {}) });
  const env = (more = {}) => {
    const all = { ...cleanEnv(), STUB_LOG: log, npm_config_cache: at('.local', 'npm-cache'), ...more };
    const name = Object.keys(all).find((k) => k.toUpperCase() === 'PATH');
    delete all.ONNXRUNTIME_NODE_INSTALL;
    return { ...all, [name]: `${stubs}${path.delimiter}${all[name]}`, ...(more.ONNXRUNTIME_NODE_INSTALL ? { ONNXRUNTIME_NODE_INSTALL: 'chosen' } : {}) };
  };
  return {
    base, at, write, env, npm: () => ran(log, 'npm install').length, asked: () => ran(log, 'npm install').at(-1).replace(/ --maxsockets=.*/, ''), flags: () => ran(log, 'npm install').at(-1), tried: () => ran(log, 'npm pack'),
    read: (f) => { try { return fs.readFileSync(at(...f.split('/')), 'utf8'); } catch { return null; } },
    local: () => fs.readdirSync(at('.local')).sort(),
    /** One start; before: Node.js options, such as a file to load first. */
    run: (more = {}, args = ['start', '4'], before = []) => ends([...before, 'app/fetch-parts.mjs', ...args], { cwd: base, env: env(more) }),
    begin(more = {}, before = []) {
      const child = spawn(process.execPath, [...before, 'app/fetch-parts.mjs', 'start', '4'], { cwd: base, env: env(more), stdio: ['ignore', 'pipe', 'pipe'] });
      const p = { child, out: '', code: undefined };
      running.add(child);
      for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (t) => { p.out += t; });
      p.end = new Promise((r) => child.once('close', (code, signal) => { running.delete(child); r(p.code = code ?? signal); }));
      return p;
    },
  };
}
const HERE = '  App parts:   already here, nothing to download\n';
const OLD = { 'one/index.js': 'old', 'one/package.json': '{"version":"0.9.0"}' };

// For a program that waits a second between two looks, fifteen times: up to three seconds pass 25 times as fast.
const fast = path.join(tmp, 'fast.mjs'), quickly = ['--import', pathToFileURL(fast).href];
fs.writeFileSync(fast, 'const wait = setTimeout; globalThis.setTimeout = (f, ms, ...more) => wait(f, ms <= 3000 ? ms / 25 : ms, ...more);');

// Each check has a copy of its own, so they run side by side.
describe('the step that brings the parts', { concurrency: 4 }, () => {
test('a turn left behind before the computer was switched off does not block, although its number belongs to another program now', { timeout: 120000 }, async () => {
  const c = copy();
  c.write({ '.local/parts-busy': String(process.pid) });                  // this program runs, and never touches the file
  const r = c.begin({}, quickly);
  assert.equal(await r.end, 0, r.out);
  assert.match(r.out, /another start is fetching them/, 'it looked for a while first');
  assert.equal(c.npm(), 1);
});

test('the parts are fetched once, into a folder of their own, and the next start downloads nothing', async () => {
  const c = copy();
  let r = await c.run();
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out, '  App parts:   not here yet, downloading them into this folder (one time, can take a few minutes)...\n  App parts:   downloaded.\n', 'without a terminal: a line at the start and one at the end');
  assert.equal(c.asked(), 'npm install --no-audit --no-fund --omit=dev', 'without the parts of the window');
  assert.deepEqual([c.read('node_modules/one/index.js'), fs.existsSync(c.at('node_modules', '@electron'))], ['new', false]);
  assert.equal(c.read('node_modules/linux-setting'), process.platform === 'linux' ? 'skip' : 'not set', 'no graphics-card files on Linux');
  assert.deepEqual(c.local(), ['deps-4'], 'nothing else stays');
  r = await c.run();
  assert.deepEqual([r.code, r.out, c.npm()], [0, HERE, 1]);

  fs.rmSync(c.at('.local', 'deps-4'));
  r = await c.run();
  assert.deepEqual([r.code, r.out, c.npm(), c.local()], [0, HERE, 1, ['deps-4']], 'the right parts without the marker (an update that broke off there): only the marker is written');
  fs.rmSync(c.at('node_modules'), { recursive: true });
  assert.deepEqual([(await c.run()).code, c.npm()], [0, 2], 'parts that were deleted are fetched again');

  const own = copy();
  await own.run({ ONNXRUNTIME_NODE_INSTALL: 'chosen' });
  assert.equal(own.read('node_modules/linux-setting'), 'chosen', "a person's own choice stands");
});

test('parts fetched by an earlier version are used as they are', async () => {
  const c = copy(OLD);
  assert.deepEqual([(await c.run()).out, c.npm()], [HERE, 0]);
});

test("each of npm's codes becomes one plain sentence, and no folder name is shown", async () => {
  const expected = {
    ENOSPC: /^The disk is full\. Free about 1 GB, then /, ENOTFOUND: /could not find the internet/, EAI_AGAIN: /could not find the internet/,
    ECONNREFUSED: /registry\.npmjs\.org.* could not be reached/, ECONNRESET: /registry\.npmjs\.org.* could not be reached/, ETIMEDOUT: /registry\.npmjs\.org.* could not be reached/,
    E401: /was refused.*ask IT/, E403: /was refused.*ask IT/, EACCES: /may not save in this folder/, EROFS: /may not save in this folder/,
    EPERM: /Another program is holding a file/, EBUSY: /Another program is holding a file/,
    SELF_SIGNED_CERT_IN_CHAIN: /A security check/, UNABLE_TO_VERIFY_LEAF_SIGNATURE: /A security check/, CERT_HAS_EXPIRED: /A security check/,
    ESOMETHING: /^The download did not finish\. Check the internet connection and that about 1\.5 GB .* \(code ESOMETHING\)$/,
  };
  for (const [code, sentence] of Object.entries(expected)) {
    assert.equal(codeFrom(`npm warn x\nnpm error code ${code}\nnpm error path /Users/someone\n`), code);
    assert.match(reason(code).join(' '), sentence);
    assert.equal(Object.values(expected).filter((s) => s.test(reason(code).join(' '))).length, Object.values(expected).filter((s) => String(s) === String(sentence)).length, 'and no other');
    assert.doesNotMatch(reason(code).join(' '), /switch|turn off|disable/i, 'a check is never to be switched off');
  }
  assert.equal(codeFrom('npm ERR! code EBUSY\r\n'), 'EBUSY', 'an older npm writes it differently');
  assert.equal(codeFrom('npm error code /Users/someone'), '');
  // npm has one code for two things, and its text tells them apart; a download that stops halfway has a code of its own
  const unnamed = (text) => reason(codeFrom(`npm error code FETCH_ERROR\nnpm error errno FETCH_ERROR\nnpm error ${text}\n`)).join(' ');
  assert.match(unnamed('network timeout at: https://registry.npmjs.org/ms'), expected.ETIMEDOUT);
  assert.match(unnamed('Response timeout while trying to fetch https://registry.npmjs.org/ms (over 120000ms)'), expected.ETIMEDOUT);
  assert.match(unnamed('invalid json response body at https://registry.npmjs.org/ms reason: Unexpected token \'<\', "<html>" is not valid JSON'), /What arrived was not the app parts[^]*sign in if it asks/);
  assert.match(unnamed('something else'), /\(code FETCH_ERROR\)$/);
  assert.match(reason(codeFrom('npm error code EIDLETIMEOUT\nnpm error Idle timeout reached for host `registry.npmjs.org:443`\n')).join(' '), expected.ETIMEDOUT);

  const c = copy();
  for (const [NPM, sentence] of [['code E403', /The download was refused/], ['code EODD', /\(code EODD\)/], ['silent', /could not find the internet/], ['full', /The disk is full/], ['no-record', /did not finish/]]) {
    const r = await c.run({ NPM });
    assert.equal(r.code, 1, NPM);
    assert.match(r.out, sentence);
    assert.doesNotMatch(r.out, /someone|npm (error|warn)|node_modules/, "none of npm's own text");
    assert.deepEqual([fs.existsSync(c.at('node_modules')), c.local()], [false, []], 'nothing half-done is left');
  }
  assert.equal((await c.run()).code, 0, 'the next start fetches again');
});

test('a network that is in the way: everything the first start needs is named at once, not one wall after the other', async () => {
  const c = copy();
  for (const NPM_PACK of ['E403', 'SELF_SIGNED_CERT_IN_CHAIN', 'ECONNRESET', 'ENOTFOUND', 'EINTEGRITY']) {
    const [line, ...more] = (await c.run({ NPM_PACK })).out.split('\n').filter((l) => l.startsWith('For IT'));
    assert.equal(more.length, 0, NPM_PACK);
    for (const name of ['nodejs.org', 'registry.npmjs.org', 'huggingface.co', '*.hf.co', 'us.aws.cdn.hf.co', 'us.gcp.cdn.hf.co']) assert.ok(line?.includes(name), `${NPM_PACK}: ${name}`);
    assert.match(line, /change.*so far/, 'one server alone would not do for long, and nobody promises the names'); assert.doesNotMatch(line, /github/i);
  }
  assert.equal((await c.run({ NPM_PACK: 'E403' })).out.split('\n').find((l) => l.startsWith('For IT')), FOR_IT, 'Home copies the same words'); assert.equal(HOME_ZH[FOR_IT], ZH[FOR_IT]);
  for (const NPM_PACK of ['ENOSPC', 'EACCES', 'EBUSY', 'EODD']) assert.doesNotMatch((await c.run({ NPM_PACK })).out, /For IT/, NPM_PACK);
  const guide = fs.readFileSync(path.join(bridgeDir, '..', 'docs', 'guide.md'), 'utf8'), company = guide.slice(guide.indexOf('### On a company computer'), guide.indexOf('### A window of its own'));
  const [needed, optional] = company.split('**Only if you want them:**');
  for (const name of ['nodejs.org', 'registry.npmjs.org', 'huggingface.co', '*.hf.co', 'us.aws.cdn.hf.co', 'us.gcp.cdn.hf.co']) assert.ok(needed.includes(`\`${name}\``), name);
  for (const name of ['codeload.github.com', 'raw.githubusercontent.com', 'release-assets.githubusercontent.com', 'lmstudio.ai', 'api.openai.com', 'api.anthropic.com', 'api.github.com', 'api.githubcopilot.com', 'registry.npmjs.org']) assert.ok(optional?.includes(`\`${name}\``), name);
});

test('on a computer set to Chinese, what stopped the download and what to do are said in Chinese too', async () => {
  for (const code of ['ENOSPC', 'ENOTFOUND', 'ECONNRESET', 'E403', 'EACCES', 'EBUSY', 'CERT_HAS_EXPIRED', 'EINTEGRITY', '']) for (const sentence of reason(code)) {
    const zh = inWords(sentence, 'zh'); assert.match(zh, /[一-龥].*。$/, `${code}: ${sentence}`); assert.doesNotMatch(zh, /\$|start|again/, zh); assert.equal(inWords(sentence, 'en'), sentence);
  }
  for (const again of ['start this file again', 'double-click this file again']) assert.match(ZH[again], /这个文件$/);
  if (process.platform !== 'linux') return;                               // only there a check can choose the language for one program
  for (const [LC_ALL, refused] of [['zh_CN.UTF-8', '下载被拒绝了。'], ['zh_TW.UTF-8', '下載被拒絕了。']]) {
    const c = copy();
    for (const f of ['app/say.mjs', 'glasses/traditional.js']) { fs.mkdirSync(path.dirname(c.at(f)), { recursive: true }); fs.copyFileSync(path.join(bridgeDir, f), c.at(f)); }
    const { out } = await c.run({ NPM_PACK: 'E403', LC_ALL });
    assert.ok(out.includes(refused), out); assert.doesNotMatch(out, /[A-Za-z]{3,} [A-Za-z]{3,} [A-Za-z]{3,}/, 'no English sentence between them');
    assert.match((await c.run({ NPM_PACK: 'EODD', LC_ALL })).out, /1\.5 GB.*EODD/);
  }
});

test('a network that says no is found out with one small part, and npm is not set loose on all of them', async () => {
  for (const [code, sentence] of [['E403', /refused[\s\S]*not this computer[\s\S]*ask IT to allow registry\.npmjs\.org/], ['E407', /refused/], ['E451', /refused/], ['ECONNREFUSED', /could not be reached/], ['ENOTFOUND', /could not find/], ['SELF_SIGNED_CERT_IN_CHAIN', /security check/]]) {
    const c = copy(), r = await c.run({ NPM_PACK: code });
    assert.deepEqual([r.code, c.npm(), c.tried().length, fs.existsSync(c.at('node_modules')), c.local()], [1, 0, 1, false, []], code);
    assert.match(r.out, sentence);
  }
  const c = copy();
  assert.equal((await c.run()).code, 0);
  assert.match(c.flags(), / --maxsockets=100 --fetch-retries=5 /, 'more connections than parts, so npm cannot loop');
  assert.match(c.tried()[0], /^npm pack ms@[\d.]+ --dry-run --prefer-online --maxsockets=100 --fetch-retries=3 /);
  for (const asked of [c.flags(), c.tried()[0]]) assert.match(asked, / --fetch-timeout=120000 /, 'silence ends after two minutes, not after five');
});

test('in a terminal one line says how much has arrived', async () => {
  const terminal = path.join(tmp, 'terminal.mjs');
  fs.writeFileSync(terminal, 'process.stdout.isTTY = true;');
  const { out } = await copy().run({}, ['start', '4'], ['--import', pathToFileURL(terminal).href]);
  assert.match(out, /\r  App parts:   \d+ MB so far \r +\r  App parts:   downloaded\.\n$/);
});

test('in a terminal, when nothing has arrived for a minute the line says so, and stops saying so when something arrives', async () => {
  const terminal = path.join(tmp, 'terminal-fast.mjs');                    // a clock on which the minute is over as soon as the check says so
  fs.writeFileSync(terminal, "import fs from 'node:fs'; process.stdout.isTTY = true; const now = Date.now; Date.now = () => now() + (fs.existsSync(process.env.MINUTE_OVER) ? 61000 : 0);");
  const c = copy(), go = c.at('go'), over = c.at('over'), one = c.begin({ NPM: 'waits', GO: go, MINUTE_OVER: over }, [...quickly, '--import', pathToFileURL(terminal).href]);
  const still = /\r  App parts:   0 MB so far, nothing has arrived for a minute, still trying $/;
  try {
    // two counts, one after the other: for the small part that is asked for first, and for all of them. This is about the second
    await until('npm at all the parts', () => c.npm() === 1); const from = one.out.length;
    await until('its count', () => /\r  App parts:   0 MB so far \r/.test(one.out.slice(from))); assert.doesNotMatch(one.out, /for a minute/, 'not from the first moment');
    fs.writeFileSync(over, ''); await until('the line', () => still.test(one.out));
    fs.writeFileSync(c.at('more'), Buffer.alloc(3e6));                     // whole at once: the count would show a part of it first
    fs.renameSync(c.at('more'), c.at('.local', c.local().find((name) => /^parts-\d+$/.test(name)), 'more'));
    await until('the count going on', () => /still trying \r {79}\r  App parts:   3 MB so far (?!,)/.test(one.out));
  } finally { fs.writeFileSync(go, ''); }
  assert.equal(await one.end, 0, one.out);
  const [last, wiped] = one.out.match(/\r([^\r]+)\r( +)\r  App parts:   downloaded\.\n$/).slice(1);
  assert.ok(wiped.length >= last.length && wiped.length < 80, `"${last}" is wiped, on one line of a window`);

  // a network that is silent from the start: npm is still at the one small part that is asked for first
  const d = copy(), go2 = d.at('go'), over2 = d.at('over'), two = d.begin({ NPM_PACK: 'waits', GO: go2, MINUTE_OVER: over2 }, [...quickly, '--import', pathToFileURL(terminal).href]);
  try { await until('the count', () => /0 MB so far /.test(two.out)); fs.writeFileSync(over2, ''); await until('the line at the first small part', () => still.test(two.out)); } finally { fs.writeFileSync(go2, ''); }
  assert.equal(await two.end, 0, two.out);
  assert.match(two.out, /still trying \r {79}\r/, 'wiped before the next line');
});

test('two starts at once: the second waits, and npm runs once', async () => {
  const c = copy(), go = c.at('go'), one = c.begin({ NPM: 'waits', GO: go });
  await until('npm', () => fs.existsSync(`${go}.here`));
  const two = c.begin();
  await until('the second start waiting', () => /another start is fetching them/.test(two.out));
  fs.writeFileSync(go, '');
  assert.deepEqual([await one.end, await two.end, c.npm()], [0, 0, 1], one.out + two.out);
  assert.deepEqual(c.local(), ['deps-4']);

  const d = copy(), both = [d.begin(), d.begin(), d.begin()];                // within the same moment
  assert.deepEqual([...await Promise.all(both.map((p) => p.end)), d.npm(), d.local()], [0, 0, 0, 1, ['deps-4']]);
});

test('a start that was ended outright while npm ran: the next one goes straight on, from nothing', async () => {
  for (const waiting of [false, true]) {                                  // also when another start was waiting for it
    const c = copy(), go = c.at('go'), one = c.begin({ NPM: 'waits', GO: go });
    await until('npm', () => fs.existsSync(`${go}.here`) && fs.readFileSync(`${go}.here`, 'utf8'));
    const two = waiting ? c.begin() : null;
    if (two) await until('the second start waiting', () => /another start is fetching them/.test(two.out));
    one.child.kill('SIGKILL');
    await one.end.catch(() => {});
    if (!windows) try { process.kill(Number(fs.readFileSync(`${go}.here`, 'utf8')), 'SIGKILL'); } catch { /* gone */ } else fs.writeFileSync(go, '');
    if (!two) assert.ok(c.local().includes('parts-busy') && !fs.existsSync(c.at('node_modules')), 'it left its things behind, but no half parts');
    const next = two ?? c.begin();
    assert.equal(await next.end, 0, next.out);
    assert.equal(c.read('node_modules/one/index.js'), 'new');
    assert.ok(c.local().includes('deps-4') && !c.local().includes('parts-busy'));
  }
});

test('closing the window (or Ctrl+C) stops npm too', { skip: windows && 'Windows ends all programs of a window itself' }, async () => {
  const c = copy(), go = c.at('go'), one = c.begin({ NPM: 'waits', GO: go });
  await until('npm', () => fs.existsSync(`${go}.here`) && fs.readFileSync(`${go}.here`, 'utf8'));
  const npm = Number(fs.readFileSync(`${go}.here`, 'utf8'));
  one.child.kill('SIGHUP');
  assert.equal(await one.end, 1);
  await until('npm ending', () => !stillRunning(npm));
  assert.ok(!c.local().includes('parts-busy'));
});

test('broken off between the two moves at the very end: the parts from before come back, or the new ones stay', async () => {
  const moved = (files) => Object.fromEntries(Object.entries({ '.package-lock.json': '{}', ...files }).map(([f, t]) => [`.local/parts-before/${f}`, t]));
  let c = copy();
  c.write({ ...moved(OLD), '.local/deps-4': '' });
  assert.deepEqual([(await c.run()).code, c.npm(), c.read('node_modules/one/index.js'), c.local()], [0, 0, 'old', ['deps-4']]);
  c = copy();
  c.write({ ...moved(OLD), '.local/deps-3': '' });
  assert.equal((await c.run({ NPM: 'code ENOTFOUND' })).code, 1);
  assert.equal(c.read('node_modules/one/index.js'), 'old', 'offline, with a version that needs other parts: the old ones are still not lost');
  await c.run();
  assert.deepEqual([c.read('node_modules/one/index.js'), c.local()], ['new', ['deps-4']], 'the marker of the parts from before is gone');
});

test('broken off after the new parts were in place: the next start clears up, and the window is not lost', async () => {
  const electron = (dir, files) => Object.fromEntries(Object.entries({ 'package.json': '{"version":"45.7.0"}', ...files }).map(([f, t]) => [`${dir}/electron/${f}`, t]));
  const program = { 'dist/program': 'the window' }, name = { 'path.txt': 'program' };
  for (const [when, old, now] of [['before the window moved over', { ...program, ...name }, {}], ['half way through that', name, program], ['after it', {}, { ...program, ...name }]]) {
    const c = copy({ ...OLD, 'one/index.js': 'new' });
    c.write({ '.local/parts-before/.package-lock.json': '{}', ...electron('.local/parts-before', old), ...electron('node_modules', now), '.local/npm-cache/_cacache/x': '', '.local/parts-999999999/x': '' });
    const r = await c.run();
    assert.deepEqual([r.out, r.code, c.npm(), c.local()], [HERE, 0, 0, ['deps-4']], when);
    assert.deepEqual([c.read('node_modules/one/index.js'), c.read('node_modules/electron/dist/program'), c.read('node_modules/electron/path.txt')], ['new', 'the window', 'program'], when);
  }
  const c = copy(OLD);
  c.write({ '.local/parts-before/x': '', [`.local/parts-${process.pid}/x`]: '' });
  assert.equal((await c.run()).out, HERE);
  assert.ok(fs.existsSync(c.at('.local', 'parts-before')), 'not while another start is still at work');
});

test('where nothing may be saved: a start says so instead of waiting for ever, and one that needs nothing goes on', async () => {
  // What Windows and a read-only disk answer, played by a file that is loaded first.
  const refuse = (name, code, windows) => {
    const file = path.join(tmp, `refuse-${name}.mjs`);
    fs.writeFileSync(file, `import fs from 'node:fs';
import crypto from 'node:crypto';
      ${windows ? "Object.defineProperty(process, 'platform', { value: 'win32' });" : ''}
      for (const f of ['writeFileSync', 'mkdirSync']) { const real = fs[f]; fs[f] = (p, ...rest) => { if (String(p).endsWith(${JSON.stringify(name)})) throw Object.assign(new Error('no'), { code: '${code}' }); return real(p, ...rest); }; }`);
    return ['--import', pathToFileURL(file).href];
  };
  const said = /^\nCanUEven may not save in this folder\. Move the CanUEven folder into your own user folder, then start it there\.\n$/;
  for (const how of [['parts-busy', 'EPERM', true], ['.local', 'EPERM', true], ['.local', 'ENOENT', false]]) {
    const r = await copy().run({}, ['start', '4'], refuse(...how));
    assert.match(r.out, said, how.join(' '));
    assert.equal(r.code, 1);
  }
  const c = copy();
  await c.run();
  fs.rmSync(c.at('.local', 'deps-4'));
  let r = await c.run({}, ['start', '4'], refuse('deps-4', 'EROFS', false));
  assert.deepEqual([r.out, r.code], [HERE, 0], 'whole parts, and only the marker cannot be written');
  c.write({ '.local/deps-4': '', '.local/parts-before/x': '' });
  r = await c.run({}, ['start', '4'], refuse('parts-busy', 'EROFS', false));
  assert.deepEqual([r.out, r.code], [HERE, 0], 'nor does something left over stop a start');
});

test("npm's copies of downloads go when they are of no more use, and Microsoft's Work IQ program in the same folder stays", async () => {
  for (const [NPM, left] of [['works', false], ['code ENOSPC', false], ['code ECONNRESET', true]]) {
    const c = copy();
    c.write({ '.local/npm-cache/_cacache/x': '' });
    await c.run({ NPM });
    assert.equal(fs.existsSync(c.at('.local', 'npm-cache')), left, NPM);
    c.write({ '.local/npm-cache/_cacache/x': '', '.local/npm-cache/_npx/work-iq': 'program' });
    fs.rmSync(c.at('node_modules'), { recursive: true, force: true });
    await c.run({ NPM });
    assert.deepEqual([c.read('.local/npm-cache/_npx/work-iq'), fs.existsSync(c.at('.local', 'npm-cache', '_cacache'))], ['program', left], NPM);
  }
});

test('an update that was cut off, without internet: the parts stay, and the start goes on so that the version before comes back', async () => {
  const c = copy(OLD, { deps: '3' });
  c.write({ '.local/update/ready.json': '{}' });
  const r = await c.run({ NPM: 'silent' });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /This computer could not find the internet\.\n +CanUEven goes on with the parts that are here\.\n$/);
  assert.deepEqual([c.read('node_modules/one/index.js'), c.local()], ['old', ['deps-3', 'update']], 'and is not marked as having the new parts');

  const none = copy();
  none.write({ '.local/update/ready.json': '{}' });
  assert.equal((await none.run({ NPM: 'silent' })).code, 1, 'without any parts there is nothing to go on with');
  const plain = copy(OLD, { deps: '3' });
  assert.equal((await plain.run({ NPM: 'silent' })).code, 1, 'nor without an update that waits: these parts are for another version');
  assert.equal(plain.read('node_modules/one/index.js'), 'old');
});

test('what npm of an earlier version had set aside goes back to its place, so that this version still runs and can be updated', async () => {
  const lock = { packages: Object.fromEntries(['one', 'two', '@s/three'].map((n) => [`node_modules/${n}`, { version: '1.0.0' }])) };
  const v = (version) => JSON.stringify({ version });
  const c = copy({
    '.package-lock.json': JSON.stringify(lock), '.bin/tool': '', '.one-AbCd1234/package.json': v('1.0.0'), '.one-AbCd1234/index.js': 'before', 'one/index.js': 'half',
    'two/package.json': v('1.0.0'), 'two/index.js': 'good', '.two-AbCd1234/package.json': v('0.9.0'), '@s/.three-AbCd1234/package.json': v('1.0.0'), '.four-AbCd1234/README.md': '',
  }, { deps: '3' });
  c.write({ '.local/update/ready.json': '{}' });
  assert.equal((await c.run({ NPM: 'code ENOTFOUND' })).code, 0);
  assert.deepEqual(fs.readdirSync(c.at('node_modules')).sort(), ['.bin', '.package-lock.json', '@s', 'one', 'two']);
  assert.deepEqual([c.read('node_modules/one/index.js'), c.read('node_modules/two/index.js'), fs.readdirSync(c.at('node_modules', '@s'))], ['before', 'good', ['three']]);

  // Also when the marker says that all is well: the update that goes on after this step compares the
  // parts before and after, and must not take the repair for damage (it would remove the marker).
  const d = copy({ '.package-lock.json': JSON.stringify(lock), '.one-AbCd1234/package.json': v('1.0.0'), '.one-AbCd1234/index.js': 'before' });
  assert.deepEqual([(await d.run()).out, d.read('node_modules/one/index.js')], [HERE, 'before']);
});

test('parts made for another kind of computer are fetched again; without internet they are kept', async () => {
  const made = (cpu, os = [process.platform]) => ({ ...OLD, '.package-lock.json': JSON.stringify({ packages: { 'node_modules/one': {}, 'node_modules/x': { os, cpu } } }) });
  const other = process.arch === 'arm64' ? 'x64' : 'arm64';
  for (const [parts, answer] of [[made([process.arch]), false], [made([other]), true], [made([process.arch], ['!other']), false], [made([process.arch], [`!${process.platform}`]), true], [{ '.package-lock.json': '' }, false]]) {
    assert.equal(forOtherComputer(copy(parts).at('node_modules')), answer);
  }
  const c = copy(made([other]));
  let r = await c.run({ NPM: 'silent' });
  assert.deepEqual([r.code, c.read('node_modules/one/index.js')], [0, 'old'], r.out);
  r = await c.run();
  assert.match(r.out, /made for another kind of computer/);
  assert.equal(c.read('node_modules/one/index.js'), 'new');
  assert.equal((await c.run()).out, HERE);
});

test('the window stays with an update of the parts: its program moves over, and is not fetched again', async () => {
  const c = copy({ ...OLD, 'electron/package.json': '{"version":"45.7.0"}', 'electron/path.txt': 'program', 'electron/dist/program': 'the window' }, { deps: '3' });
  assert.equal((await c.run()).code, 0);
  assert.equal(c.asked(), 'npm install --no-audit --no-fund');
  assert.deepEqual([c.read('node_modules/one/index.js'), c.read('node_modules/electron/dist/program'), c.read('node_modules/electron/path.txt')], ['new', 'the window', 'program']);
  const empty = copy({ ...OLD, 'electron/dist/left': '' }, { deps: '3' });
  await empty.run();
  assert.match(empty.asked(), /--omit=dev$/, 'an empty folder, left by a download that broke off, is not the window');
});

test('npmInstall in update.mjs answers true or false, and fetches the same parts only once', async () => {
  const c = copy(OLD, { deps: '' });
  const ask = async (more, options = '') => {
    const r = await ends(['-e', `import('./update.mjs').then((m) => console.log('answer', m.npmInstall(process.cwd()${options})))`], { cwd: c.base, env: c.env(more) });
    return [r.stdout.match(/answer (\w+)/)?.[1], r.out];
  };
  const [no, said] = await ask({ NPM: 'code ENOSPC' });
  assert.deepEqual([no, said, c.read('node_modules/one/index.js')], ['false', '  App parts:   The disk is full. This needs about 1 GB of free space.\nanswer false\n', 'old'], 'the caller says how it goes on');
  assert.deepEqual([(await ask())[0], c.npm(), c.read('node_modules/one/index.js')], ['true', 2, 'new']);
  assert.deepEqual([(await ask())[0], c.npm()], ['true', 2], 'an update that is carried on after it broke off');
  assert.deepEqual([(await ask({}, ', { withWindow: true }'))[0], c.npm(), c.asked()], ['true', 3, 'npm install --no-audit --no-fund']);
  assert.doesNotMatch((await ask({ NPM: 'silent' }, ', { withWindow: false }'))[1], /Warning/, 'no warning from Node.js');
});

test('an update uses again the parts that are here; without a list of them, or with a part that is damaged, npm fetches those', async () => {
  const PARTS = { 'kept/package.json': '{"version":"1.0.0"}', 'kept/index.js': 'kept', 'hurt/package.json': '{"version":"1.0.0"}', 'hurt/index.js': 'was longer' };
  for (const listed of [true, false]) {
    const c = copy(PARTS, { deps: '' });
    const stamp = crypto.createHash('sha256').update(c.read('node_modules/.package-lock.json')).digest('hex');
    if (listed) c.write({ '.local/parts.json': JSON.stringify({
      lock: stamp, first: 0, files: Object.fromEntries(Object.entries(PARTS).map(([f, t]) => [f, t.length])),
      sums: Object.fromEntries(Object.entries(PARTS).map(([f, t]) => [f, crypto.createHash('sha1').update(f === 'hurt/index.js' ? 'was longer!' : t).digest('base64')])),
    }) });
    const before = fs.statSync(c.at('node_modules', 'kept', 'index.js')).ino;
    const r = await c.run({}, ['fetch', c.base]);
    assert.equal(r.code, 0, r.out);
    assert.equal(c.npm(), 1);
    assert.equal(c.read('node_modules/kept/index.js'), listed ? 'kept' : null, 'a whole part is there for npm to keep (this stand-in adds its own and removes nothing)');
    if (listed) assert.equal(fs.statSync(c.at('node_modules', 'kept', 'index.js')).ino, before, 'not copied: the same file under a second name');
    assert.equal(c.read('node_modules/hurt/index.js'), null, 'a damaged part is left for npm to fetch');
  }
});

test('without internet, what is here is tried once, not a second time from an empty folder', async () => {
  const c = copy({ 'kept/package.json': '{}' }, { deps: '' });
  const stamp = crypto.createHash('sha256').update(c.read('node_modules/.package-lock.json')).digest('hex');
  c.write({ '.local/parts.json': JSON.stringify({ lock: stamp, first: 0, files: { 'kept/package.json': 2 }, sums: { 'kept/package.json': crypto.createHash('sha1').update('{}').digest('base64') } }) });
  assert.equal((await c.run({ NPM: 'code ENOTFOUND' }, ['fetch', c.base])).code, 1);
  assert.equal(c.npm(), 1);
  assert.equal((await c.run({ NPM: 'code ESOMETHING' }, ['fetch', c.base])).code, 1);
  assert.equal(c.npm(), 3, 'another failure may come from what was used again');
});

test('what an old download of Node.js left behind goes; one that may still run stays', async () => {
  const c = copy(OLD);
  c.write({ '.local/node-new-1/node.zip': '', '.local/node-new-2/node.zip': '', '.local/node/npm.cmd': '' });
  const long = new Date(Date.now() - 2 * 3600e3);
  for (const name of ['node-new-1', 'node']) fs.utimesSync(c.at('.local', name), long, long);
  fs.utimesSync(c.at('.local', 'node-new-2'), new Date(), new Date());     // now by the clock of this check: the disk may have another
  await c.run();
  assert.deepEqual(c.local(), ['deps-4', 'node', 'node-new-2']);
});

test('npm gets more connections than the list has parts, or it could loop when a proxy refuses', () => {
  const parts = Object.keys(JSON.parse(fs.readFileSync(path.join(bridgeDir, 'package-lock.json'), 'utf8')).packages).filter(Boolean).length;
  assert.ok(Number(AT_ONCE.split('=')[1]) > parts, `${AT_ONCE}, ${parts} parts`);
});

test('a npm that is given up on is ended with all it started: on Windows the whole tree, not only the shell', () => {
  const asked = [], child = { pid: 42, kill: (how) => asked.push(how) };
  endAll(child, 'win32', (program, args) => asked.push(`${program} ${args.join(' ')}`));
  endAll(child, 'linux', () => asked.push('wrong'));
  endAll(null, 'win32', () => asked.push('wrong'));
  assert.deepEqual(asked, ['taskkill /pid 42 /t /f', 'SIGKILL', 'SIGKILL']);
});
});
