// A next start puts right what stopped the one before: parts (node_modules) that are damaged
// (app/parts.mjs), and a port that another program holds (app/launch.mjs). npm is played by a
// function or left out; test/real-start.mjs repairs a real copy.
import test, { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lookAfterParts, listParts, compareParts } from '../app/parts.mjs';
import { cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const bridgeDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-parts-'));
const running = new Set();
after(() => { for (const c of running) c.kill(); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });

// ---- damaged parts -----------------------------------------------------------------------------
const other = process.platform === 'win32' ? 'darwin' : 'win32';
const PARTS = {
  'one/package.json': '{ "main": "lib/main.js" }', 'one/lib/main.js': 'the way in', 'one/lib/more.js': 'something more', 'one/README.md': 'read me',
  '@scope/two/package.json': '{}', '@scope/two/index.js': 'the second part',
  'machine/package.json': '{}', [`machine/bin/${process.platform}/speech.node`]: 'a program', [`machine/bin/${other}/speech.node`]: 'a program for another system',
};
const WINDOW = { 'electron/package.json': '{ "version": "45.7.0" }', 'electron/install.js': 'fetches the window' };
const lock = (files) => JSON.stringify({ packages: Object.fromEntries(Object.keys(files).filter((f) => f.endsWith('/package.json')).map((f) => path.posix.dirname(f))
  .map((name) => [`node_modules/${name}`, { version: '1.0.0', ...(name === 'machine' ? { optional: true } : name === 'electron' ? { dev: true } : {}) }])) });
function write(modules, files) {
  for (const [name, text] of Object.entries({ ...files, '.package-lock.json': lock(files) })) {
    fs.mkdirSync(path.dirname(path.join(modules, name)), { recursive: true });
    fs.writeFileSync(path.join(modules, name), text);
  }
}
/** A copy with parts, and an npm that brings them (npm: 'works', 'fails', 'half' or 'throws'). look() is one start. */
function copy(files = PARTS) {
  const base = fs.mkdtempSync(path.join(tmp, 'copy-')), modules = path.join(base, 'node_modules'), at = (name) => path.join(modules, name);
  write(modules, files);
  for (const name of ['package.json', 'package-lock.json', '.npmrc']) fs.writeFileSync(path.join(base, name), '');
  const c = {
    base, modules, before: path.join(base, '.local', 'parts-before'), list: path.join(base, '.local', 'parts.json'), asked: [], npm: 'works',
    read: (name) => { try { return fs.readFileSync(at(name), 'utf8'); } catch { return null; } },
    cut: (name) => fs.writeFileSync(at(name), 'cut'), lose: (name) => fs.rmSync(at(name), { recursive: true }),
    async look(more = {}) {
      let said = '';
      const answer = await lookAfterParts({
        base, mostMs: Infinity, free: () => 5e9, say: (line) => { said += `${line}\n`; }, ...more,
        install(dir, { withWindow }) {
          const fresh = path.join(dir, 'node_modules');
          const had = !fs.existsSync(fresh) ? [] : fs.readdirSync(fresh, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => fs.statSync(path.join(fresh, f)).isFile()).sort();
          c.asked.push({ withWindow, had, stillHere: c.read('one/lib/more.js') });
          c.during?.();
          if (c.npm === 'throws') throw new Error('no npm');
          if (c.npm !== 'works') { fs.mkdirSync(fresh, { recursive: true }); fs.writeFileSync(path.join(fresh, 'half'), ''); return c.npm === 'half'; }
          write(fresh, { ...PARTS, ...(withWindow ? WINDOW : {}) });
          return true;
        },
      });
      return { answer, said };
    },
  };
  return c;
}
/** A copy that was whole at its first start. */
async function started(files) {
  const c = copy(files);
  assert.deepEqual(await c.look(), { answer: 'whole', said: '' });
  return c;
}

test('parts that are whole: nothing is said or fetched, and the list names each file with its size', async () => {
  const c = await started({ ...PARTS, ...WINDOW });
  const { files, first } = JSON.parse(fs.readFileSync(c.list, 'utf8'));
  assert.equal(files['one/lib/more.js'], PARTS['one/lib/more.js'].length);
  assert.deepEqual(Object.keys(files).sort(), Object.keys(PARTS).filter((f) => !f.includes(`/${other}/`)).sort(), "without the window's parts and other systems' programs");
  assert.deepEqual(Object.keys(files).slice(0, first).sort(), ['@scope/two/index.js', '@scope/two/package.json', `machine/bin/${process.platform}/speech.node`, 'machine/package.json', 'one/lib/main.js', 'one/package.json'], 'what a start cannot do without comes first');
  assert.deepEqual(await c.look(), { answer: 'whole', said: '' });
  assert.deepEqual(c.asked, []);
});

/** What npm is handed of a copy that is whole: everything but the parts named, and npm's record. */
const without = (...gone) => [...Object.keys(PARTS).filter((f) => !f.includes(`/${other}/`) && !gone.some((part) => f.startsWith(`${part}/`))), '.package-lock.json'].sort();

test('a file cut short, or files that are gone: what is whole is used again, only the rest is fetched', async () => {
  for (const [hurt, how, gone] of [[(c) => c.cut('one/lib/more.js'), 'one file is', ['one']], [(c) => c.lose('@scope'), '2 files are', ['@scope/two']]]) {
    const c = await started();
    hurt(c);
    const { answer, said } = await c.look();
    assert.equal(answer, 'repaired');
    assert.match(said, new RegExp(`^  App parts:   ${how} damaged or gone\\.\\n +Fetching the parts again \\(one time, can take a few minutes\\)\\.\\.\\.\\n  App parts:   repaired\\.\\n$`));
    const [asked] = c.asked;
    assert.deepEqual(asked.had.filter((f) => !f.includes(`/${other}/`)), without(...gone), 'npm does not see a damaged part, not even its whole files: it fetches all of that part');
    for (const [name, text] of Object.entries(PARTS)) assert.equal(c.read(name), text);
    assert.deepEqual(fs.readdirSync(path.join(c.base, '.local')), ['parts.json'], 'nothing else stays');
    assert.equal((await c.look()).answer, 'whole');
  }
});

test('a file of the right size that holds nothing (after a power cut) is not used again in a repair', async () => {
  const c = await started();
  fs.writeFileSync(path.join(c.modules, '@scope', 'two', 'index.js'), Buffer.alloc(PARTS['@scope/two/index.js'].length));
  c.cut('one/lib/more.js');
  assert.equal((await c.look()).answer, 'repaired');
  assert.deepEqual(c.asked[0].had.filter((f) => !f.includes(`/${other}/`)), without('one', '@scope/two'));
  assert.equal(c.read('@scope/two/index.js'), PARTS['@scope/two/index.js']);
});

test('a file that changed and kept its size is not used again: the repair fetches its part too', async () => {
  const c = await started();
  fs.writeFileSync(path.join(c.modules, '@scope', 'two', 'index.js'), 'X'.repeat(PARTS['@scope/two/index.js'].length));
  c.cut('one/lib/more.js');
  assert.equal((await c.look()).answer, 'repaired');
  assert.deepEqual(c.asked[0].had.filter((f) => !f.includes(`/${other}/`)), without('one', '@scope/two'));
  assert.equal(c.read('@scope/two/index.js'), PARTS['@scope/two/index.js']);
});

test('with a list that holds no notes of the contents (an earlier version wrote it), a repair fetches everything', async () => {
  const c = await started();
  const { sums, ...old } = JSON.parse(fs.readFileSync(c.list, 'utf8'));
  assert.ok(Object.values(sums).every(Boolean));
  fs.writeFileSync(c.list, JSON.stringify(old));
  c.cut('one/lib/more.js');
  assert.equal((await c.look()).answer, 'repaired');
  assert.deepEqual(c.asked[0].had, []);
});

test('files that are damaged again right after a repair are not fetched at every start', async () => {
  const c = await started();
  c.lose('one/lib/more.js');
  assert.equal((await c.look()).answer, 'repaired');
  c.lose('one/lib/more.js');
  for (let i = 0; i < 2; i++) {
    const { answer, said } = await c.look();
    assert.equal(answer, 'again');
    assert.match(said, /repaired are damaged or gone again\. A security tool/);
  }
  assert.equal(c.asked.length, 1);
  c.cut('one/lib/main.js');
  assert.equal((await c.look()).answer, 'repaired', 'another file is another matter');
  assert.equal((await c.look()).answer, 'whole');
  c.cut('one/lib/main.js');
  assert.equal((await c.look()).answer, 'repaired', 'and a start that found all whole ends it');
});

test('a file that another program holds is not taken for a damaged one', { skip: process.platform === 'win32' ? 'a link needs special rights there' : false }, async () => {
  const c = await started();
  const file = path.join(c.modules, 'one', 'lib', 'main.js');
  fs.rmSync(file); fs.symlinkSync(file, file);                            // a link to itself: the system answers with an error, but not with "not there"
  assert.equal((await c.look()).answer, 'whole');
});

test('a program file that is gone is left alone, also when other files are damaged', async () => {
  const program = `machine/bin/${process.platform}/speech.node`;
  for (const hurt of [(c) => c.lose(program), (c) => fs.writeFileSync(path.join(c.modules, program), ''), (c) => { c.lose(program); c.cut('one/lib/main.js'); }]) {
    const c = await started();
    hurt(c);
    for (let i = 0; i < 2; i++) {
      const { answer, said } = await c.look();
      assert.equal(answer, 'gone');
      assert.equal(said.replace(/\s+/g, ' ').trim(), 'App parts: A program file of CanUEven is gone. A security tool on this computer may have removed it, so it is not fetched again. On a company computer, ask IT. Typed questions may still work.');
    }
    assert.deepEqual(c.asked, []);
  }
  const c = await started();
  c.lose(`machine/bin/${other}`);
  assert.equal((await c.look()).answer, 'whole', "another system's program does not matter here");
});

test('a repair that does not work puts everything back, and is tried again at the next start', async () => {
  for (const npm of ['fails', 'half', 'throws']) {
    const c = await started();
    c.cut('one/lib/main.js'); c.npm = npm;
    const { answer, said } = await c.look();
    assert.equal(answer, 'failed');
    assert.match(said, /That did not work\. CanUEven tries again at the next start\.\n$/);
    assert.doesNotMatch(said, /repaired/);
    assert.equal(c.asked.length, 1, 'one try');
    assert.deepEqual([c.read('one/lib/main.js'), c.read('one/lib/more.js'), c.read('half')], ['cut', PARTS['one/lib/more.js'], null]);
    assert.deepEqual(fs.readdirSync(path.join(c.base, '.local')), ['parts.json']);
    c.npm = 'works';
    assert.equal((await c.look()).answer, 'repaired');
  }
});

test('the window is closed during a repair: what was here stays here, and the next start clears up', async () => {
  const c = await started();
  c.cut('one/lib/main.js');
  assert.equal((await c.look()).answer, 'repaired');
  assert.equal(c.asked[0].stillHere, PARTS['one/lib/more.js'], 'nothing is taken away while the new parts are on their way');
  const gone = spawnSync(process.execPath, ['-e', '']).pid, local = path.join(c.base, '.local');
  for (const by of [gone, process.ppid]) fs.mkdirSync(path.join(local, `parts-${by}`, 'node_modules'), { recursive: true });
  assert.equal((await c.look()).answer, 'whole');
  assert.deepEqual(fs.readdirSync(local).sort(), [`parts-${process.ppid}`, 'parts.json'], 'a repair in another window goes on');
});

test('closed at the very end of a repair: the old parts are put back, or cleared away when the new ones are in place', async () => {
  let c = await started();
  fs.renameSync(c.modules, c.before);
  assert.deepEqual(await c.look(), { answer: 'whole', said: '' });
  assert.equal(c.read('one/lib/more.js'), PARTS['one/lib/more.js']);
  c = await started();
  fs.cpSync(c.modules, c.before, { recursive: true });
  assert.deepEqual(await c.look(), { answer: 'whole', said: '' });
  assert.equal(fs.existsSync(c.before), false);
});

test('CanUEven was started in another window during a repair: its parts are not changed under it', async () => {
  const c = await started();
  let open = false;
  c.cut('one/lib/main.js'); c.during = () => { open = true; };
  assert.equal((await c.look({ running: async () => open })).answer, 'running');
  assert.equal(c.read('one/lib/main.js'), 'cut');
  assert.deepEqual(fs.readdirSync(path.join(c.base, '.local')), ['parts.json']);
});

test('without a list that fits, a new one is written, unless a part is missing', async () => {
  for (const hurt of [(c) => fs.writeFileSync(c.list, '{ "lock": "x", "fil'), (c) => fs.writeFileSync(c.list, '{}'), (c) => fs.rmSync(c.list), (c) => write(c.modules, { ...PARTS, 'three/package.json': '{}' })]) {
    let c = await started();
    hurt(c);
    assert.deepEqual(await c.look(), { answer: 'whole', said: '' });
    assert.equal(JSON.parse(fs.readFileSync(c.list, 'utf8')).files['one/package.json'], PARTS['one/package.json'].length);
    c = await started();
    hurt(c); fs.writeFileSync(path.join(c.modules, 'one', 'package.json'), '{ "ma');
    const { answer, said } = await c.look();
    assert.equal(answer, 'repaired', 'old damage is not written down as good');
    assert.match(said, /one part is damaged or gone\./);
  }
  const c = copy();
  c.lose('machine');
  assert.equal((await c.look()).answer, 'whole', 'an optional part may be missing: this computer may not allow it');
  c.lose('.package-lock.json');
  assert.equal((await c.look()).answer, 'none', 'parts that never arrived whole are for the start file');
  assert.deepEqual(c.asked, []);
});

test('too little room on the disk, or CanUEven is running: nothing is changed', async () => {
  const c = await started();
  c.cut('one/lib/main.js');
  const { answer, said } = await c.look({ free: () => 9e8 });
  assert.equal(answer, 'no room');
  assert.match(said, /Free about 1 GB, then start CanUEven again\.\n$/);
  assert.deepEqual(await c.look({ running: async () => true }), { answer: 'running', said: '' });
  assert.equal(c.read('one/lib/main.js'), 'cut');
  assert.deepEqual(c.asked, []);
});

test("a repair keeps the window: its parts are asked for, and its program is not downloaded a second time", async () => {
  const program = { 'electron/path.txt': 'electron', 'electron/dist/electron': 'the window' };
  for (const [version, kept] of [['45.7.0', 'the window'], ['44.0.0', null]]) {
    const c = await started({ ...PARTS, ...WINDOW, ...program, 'electron/package.json': JSON.stringify({ version }) });
    c.cut('one/lib/main.js');
    assert.equal((await c.look()).answer, 'repaired');
    assert.equal(c.asked[0].withWindow, true);
    assert.equal(c.read('electron/dist/electron'), kept, 'only with the parts of the same version');
  }
});

test('a slow disk: only the files that matter most are looked at', async () => {
  const c = await started(), list = listParts(c.modules);
  c.cut('one/README.md'); c.cut('one/lib/main.js');
  assert.deepEqual(compareParts(c.modules, list, { mostMs: 0 }), { damaged: ['one/lib/main.js'], gone: [] });
  assert.equal(compareParts(c.modules, list, { mostMs: Infinity }).damaged.length, 2);
});

// ---- the real launcher -------------------------------------------------------------------------
let ports = Promise.resolve();                                           // one copy after the other takes its four, so that they stand in a row
/** A copy with the real launcher, whose usual port is one that is free here. whole: with the
 *  real app too, else a stand-in that says which port it would use. */
async function launcher({ whole = false, tries = 20, settings = '', asks = 1 } = {}) {
  const usual = await (ports = ports.then(async () => { const first = await freePort(); for (let i = 0; i < 3; i++) await freePort(); return first; }));   // the next ones are for this copy to move to
  const base = path.join(fs.mkdtempSync(path.join(tmp, 'launch-')), 'bridge'), file = path.join(base, '.env');
  fs.mkdirSync(base);
  const names = whole ? fs.readdirSync(bridgeDir).filter((n) => !['node_modules', 'test', '.local', '.env', '.bridge-token', '.bridge-seal', 'models', 'apps', 'kept', 'window-not-available.txt'].includes(n))
    : ['app', 'update.mjs', 'proxy.mjs', 'settings.mjs', 'copilot-models.mjs', 'lib.mjs', 'package.json'];
  for (const name of names) fs.cpSync(path.join(bridgeDir, name), path.join(base, name), { recursive: true });
  for (const [name, from, to] of [['app/launch.mjs', /USUAL_PORT = 8787, LAST_PORT = 8807/, `USUAL_PORT = ${usual}, LAST_PORT = ${usual + tries}`], ['app/launch.mjs', /ASK_TIMES = 5/, `ASK_TIMES = ${asks}`], ...(whole ? [['server.mjs', /env\.PORT \|\| 8787/, `env.PORT || ${usual}`]] : [])]) {
    const text = fs.readFileSync(path.join(base, name), 'utf8');
    assert.match(text, from);
    fs.writeFileSync(path.join(base, name), text.replace(from, to));
  }
  if (whole) fs.symlinkSync(path.join(bridgeDir, 'node_modules'), path.join(base, 'node_modules'), 'junction');
  else {
    fs.cpSync(path.join(bridgeDir, 'node_modules', 'qrcode-generator'), path.join(base, 'node_modules', 'qrcode-generator'), { recursive: true });
    fs.writeFileSync(path.join(base, 'start.mjs'), "import path from 'node:path';\nimport { fileURLToPath } from 'node:url';\nimport { dataPaths, loadSettings } from './settings.mjs';\nloadSettings(dataPaths(path.dirname(fileURLToPath(import.meta.url))).settings);\nconsole.log(`THE APP STARTED, PORT=${process.env.PORT}`);\n");
  }
  if (settings) fs.writeFileSync(file, settings.replaceAll('USUAL', usual));
  const start = (env = {}) => {
    const child = spawn(process.execPath, [path.join(base, 'app', 'launch.mjs')], { env: cleanEnv({ HOST: '127.0.0.1', OPEN_BROWSER: '0', START_LM_STUDIO: '0', LLM_URL: 'http://127.0.0.1:9/v1', STT_CMD: 'x', ...env }) });
    const run = { child, out: '' };
    running.add(child);
    for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (t) => { run.out += t; });
    run.done = new Promise((r) => child.on('close', (code) => { running.delete(child); r({ code, out: run.out }); }));
    return run;
  };
  return { usual, base, start, saved: () => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } } };
}
/** Another program on a port. heard: every byte it was sent. */
async function holds(port, kind = net) {
  const heard = [], server = kind === net ? net.createServer((s) => { s.on('error', () => {}); s.on('data', (d) => heard.push(String(d))); }) : http.createServer((req, res) => { heard.push(req.url); res.end('CanUEven'); });
  server.unref();                                                        // a check that fails is not waited for
  await new Promise((r, no) => { server.once('error', no); server.listen(port, '127.0.0.1', r); });
  return { heard, close: () => new Promise((r) => server.close(r)) };
}

test('a damaged part is repaired by the real launcher, before that part is loaded', async () => {
  const l = await launcher();
  const modules = path.join(l.base, 'node_modules'), part = path.join(modules, 'qrcode-generator');
  fs.writeFileSync(path.join(modules, '.package-lock.json'), lock({ 'qrcode-generator/package.json': '' }));
  assert.match((await l.start({ PORT: '0' }).done).out, /^THE APP STARTED/);
  // npm is played by the updater's own function, in this copy
  const whole = path.join(l.base, 'whole');
  fs.cpSync(modules, whole, { recursive: true });
  const updater = path.join(l.base, 'update.mjs'), text = fs.readFileSync(updater, 'utf8'), npm = /export function npmInstall\(/;
  assert.match(text, npm);
  fs.writeFileSync(updater, text.replace(npm, `export function npmInstall(dir) { fs.cpSync(${JSON.stringify(whole)}, path.join(dir, 'node_modules'), { recursive: true }); return true; }\nfunction realInstall(`));
  const { main } = JSON.parse(fs.readFileSync(path.join(part, 'package.json'), 'utf8'));
  const size = fs.statSync(path.join(part, main)).size;
  fs.truncateSync(path.join(part, main), 1000);
  const { code, out } = await l.start({ PORT: '0' }).done;
  assert.equal(code, 0, out);
  assert.match(out, /one file is damaged or gone\.[\s\S]*App parts: {3}repaired\.\nTHE APP STARTED/);
  assert.equal(fs.statSync(path.join(part, main)).size, size);
});

// Each has copies and ports of its own and mostly waits, for a program to start or to answer: side by side.
describe('the port', { concurrency: 4 }, () => {
test('another program holds the port: CanUEven takes the next free one, says so, and stays there', async () => {
  const l = await launcher({ settings: 'LLM_MODEL=mine\n' }), next = l.usual + 2;
  const [a, b] = [await holds(l.usual), await holds(l.usual + 1, http)];
  try {
    const { code, out } = await l.start().done;
    assert.equal(code, 0, out);
    assert.ok(out.replace(/\s+/g, ' ').includes(`Another program on this computer is using port ${l.usual}, so CanUEven uses ${next} from now on. If CanUEven is still open in another window, close that one. If a phone was connected before, scan the new code on Home. On a company computer, the number IT needs to allow is now ${next}. THE APP STARTED, PORT=${next}`), out);
    assert.equal(l.saved(), `LLM_MODEL=mine\nPORT=${next}\n`);
    assert.equal((await l.start().done).out, `THE APP STARTED, PORT=${next}\n`, 'the next start says nothing more');
    const c = await holds(next);
    assert.equal((await l.start().done).out, `THE APP STARTED, PORT=${next}\n`, 'and is not moved again: the bridge says that the port is taken');
    await c.close();
    assert.deepEqual([...a.heard, ...b.heard, ...c.heard], [], 'the other programs are sent nothing');
  } finally { await Promise.all([a.close(), b.close()]); }
  assert.equal((await l.start().done).out, `THE APP STARTED, PORT=${next}\n`, 'nor back, once the usual port is free');
});

test('the port is not changed when it was chosen, with an address of the own, or where the choice cannot be kept', async () => {
  const typed = await launcher(), inFile = await launcher({ settings: 'PORT=USUAL\n' }), address = await launcher({ settings: 'REMOTE_URL=https://pc.example.net\n' });
  const none = await launcher({ tries: 1 }), locked = await launcher(), unicode = await launcher();
  fs.writeFileSync(path.join(unicode.base, '.env'), Buffer.from(`\ufeffPORT=${unicode.usual}\r\n`, 'utf16le'));   // as Windows' own editors save "Unicode"
  fs.mkdirSync(path.join(locked.base, '.env'));                           // a folder in place of the settings file: it can be neither read nor written
  const programs = await Promise.all([typed, inFile, address, none, locked, unicode].map((l) => holds(l.usual)).concat(holds(none.usual + 1)));
  try {
    const before = [typed, inFile, address, none, unicode].map((l) => l.saved());
    const said = await Promise.all([typed.start({ PORT: String(typed.usual) }), ...[inFile, address, none, locked, unicode].map((l) => l.start())].map((r) => r.done));
    const [{ out: cannot }] = said.splice(4, 1); assert.match(cannot, /^The settings file cannot be opened, so CanUEven uses its usual settings now: .*\nTHE APP STARTED, PORT=undefined\n$/);
    for (const { out } of said) assert.match(out, /^THE APP STARTED, PORT=(\d+|undefined)\n$/);
    assert.equal(said.at(-1).out, `THE APP STARTED, PORT=${unicode.usual}\n`);
    assert.deepEqual([typed, inFile, address, none, unicode].map((l) => l.saved()), before);
  } finally { await Promise.all(programs.map((p) => p.close())); }
});

test('a CanUEven that answers late, or is just closing, does not cost the port', async () => {
  const late = await launcher({ asks: 5 }), closing = await launcher({ asks: 5 });
  const [a, b] = [await holds(late.usual), await holds(closing.usual)];
  const note = (l) => path.join(l.base, '.local', `started-again-${l.usual}`);
  const starts = [late.start(), closing.start()];
  // busy for longer than one question is given; then it looks and answers
  await new Promise((r) => setTimeout(r, 6000));
  const answers = setInterval(() => fs.rmSync(note(late), { force: true }), 100);
  await b.close();
  const said = await Promise.all(starts.map((s) => s.done));
  clearInterval(answers);
  await a.close();
  for (const { out } of said) { assert.match(out, /THE APP STARTED, PORT=undefined\n$/); assert.doesNotMatch(out, /from now on/); }
  assert.deepEqual([late.saved(), closing.saved(), ...a.heard, ...b.heard], ['', '']);
});

test('CanUEven itself holds the port: its screen comes back, and the port stays', async () => {
  const l = await launcher({ whole: true }), first = l.start();
  for (const end = Date.now() + 60000; !/Leave this window open/.test(first.out); await new Promise((r) => setTimeout(r, 100))) assert.ok(Date.now() < end && first.child.exitCode === null, first.out);
  const { code, out } = await l.start().done;
  assert.equal(code, 0, out);
  assert.match(out, /CanUEven is already running/);
  assert.ok(out.includes(`http://localhost:${l.usual}/k/`), out);
  assert.doesNotMatch(out, /Another program|damaged/);
  assert.equal(l.saved(), '');
  first.child.kill();
  await first.done;
});
});
