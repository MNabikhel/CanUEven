// The start window (app/print.mjs): what it says once CanUEven runs, and that a window which
// stands still (a click in it on Windows, Ctrl+S elsewhere) does not hold up the answers.
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, stillRunning } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { runningText, nextTime, stateText, firstStartNote, LEFT_OUT } from '../app/print.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const KEY = 'made-up-bridge-key-0123456789abcdef';
const SECRETS = { BRIDGE_TOKEN: KEY, LLM_API_KEY: 'made-up-1', OPENAI_API_KEY: 'made-up-2', ANTHROPIC_API_KEY: 'made-up-3', STT_API_KEY: 'made-up-4' };
const until = async (what, ok, ms = 20000) => { for (const t0 = Date.now(); !(await ok()); await sleep(25)) assert.ok(Date.now() - t0 < ms, `not within ${ms / 1000} s: ${typeof what === 'function' ? what() : what}`); };

// ---- the text --------------------------------------------------------------------------------
const screen = `http://localhost:8787/k/${KEY}/panel`;
const READY = {
  opened: true, screen, ways: [{ url: `http://192.168.1.7:8787/k/${KEY}/`, label: 'Same Wi-Fi: Home' }, { url: `https://pc.example.com/k/${KEY}/`, label: 'From anywhere: pc' }],
  localOnly: false, provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', lmComing: false, sttMode: 'built-in', sttModel: 'small', workIq: null, logText: false,
  health: { llm: { ok: true, model: 'qwen', note: 'loaded' }, stt: { ok: true } },
};
const text = (extra = {}) => { const facts = { ...READY, ...extra }, rest = stateText(facts); return `${runningText(facts)}\n${rest && `${rest}\n`}`; };
const FIVE = `
CanUEven is running. Its screen opens in your web browser.
Leave this window open: closing it stops CanUEven.
No screen? Copy this address into a browser on this computer:
  ${screen}
Keep that address to yourself: it holds the key to CanUEven.

`;
const program = { via: 'program', command: ['npx', 'workiq'], tools: ['ask'] };
const noModel = { ...READY.health, llm: { ok: false, error: 'No model is there.' } }, noSpeech = { ...READY.health, stt: { ok: false, error: 'No internet.' } }, fetching = { ...READY.health, stt: { ok: false, loading: true, error: 'x' } };

test('with the screen in the browser the window says five lines, and more only when it matters', () => {
  assert.equal(text(), FIVE);
  for (const [name, extra, lines] of [
    ['model', { health: noModel }, ['  Model server:   http://127.0.0.1:1234/v1: NOT READY. No model is there.']],
    ['LM Studio starting', { health: noModel, lmComing: true }, [/^ {2}Model server: .*: LM Studio is starting its server\. This can take a minute, and there is nothing to press/]],
    ['speech', { health: noSpeech }, ['  Speech-to-text: built-in (small): NOT READY. No internet.']],
    ['speech download', { health: fetching }, ['  Speech-to-text: built-in (small): being downloaded, this window says when it is ready.']],
    ['cloud', { provider: { cloud: true, name: 'OpenAI' } }, [/^ {2}CLOUD: .*sent to OpenAI over the internet\.$/, /Do not use it for company or confidential information/, /no audio is sent/]],
    ['Work IQ', { workIq: program }, [/^ {2}WORK IQ: .*Microsoft's Work IQ program \(npx workiq\) \(tools: ask\)\.$/, /only over an encrypted connection, and are never printed here/]],
    ['LOG_TEXT', { logText: true }, ['  Privacy:        questions and replies are PRINTED BELOW because LOG_TEXT=1.']],
    ['this computer only', { ways: [], localOnly: true }, []],
  ]) {
    const said = text(extra);
    assert.ok(said.startsWith(FIVE), name);
    assert.equal(said.split(KEY).length, 2, `${name}: one address with the key`);
    const more = said.slice(FIVE.length).split('\n').filter(Boolean);
    assert.equal(more.length, lines.length, `${name}: ${more.join('\n')}`);
    lines.forEach((l, i) => (l instanceof RegExp ? assert.match(more[i], l, name) : assert.equal(more[i], l, name)));
  }
});

test('with no browser to open, the window says everything, as before', () => {
  assert.equal(text({ opened: false }), `
CanUEven is running.

  App screen:     ${screen}
                  (on this computer only; it shows the QR code for the phone and the settings)
  For the phone:  http://192.168.1.7:8787/k/${KEY}/   [Same Wi-Fi]
                  https://pc.example.com/k/${KEY}/   [From anywhere]

  Model server:   http://127.0.0.1:1234/v1: OK, will use "qwen" (loaded)
  Speech-to-text: built-in (small): OK
  Privacy:        questions and replies are not logged or saved.
                  Keep the addresses above private: they hold the key to CanUEven.

`);
  const full = (extra) => text({ opened: false, ...extra });
  assert.match(full({ ways: [], localOnly: true }), /For the phone: {2}none\. CanUEven listens only to this computer/);
  assert.match(full({ ways: [], workIq: program }), /no encrypted connection is set up[^]*WORK IQ: +on\./);
  assert.match(full({ ways: [] }), /no network connection found on this computer/);
  assert.match(full({ provider: { cloud: true, name: 'OpenAI' } }), /Model: {10}OpenAI \(cloud\): OK[^]*CLOUD:[^]*not logged or saved on this computer/);
  assert.match(full({ health: noModel }), /NOT READY\. No model is there\./);
  assert.match(full({ health: fetching, logText: true }), /being downloaded[^]*PRINTED BELOW/);
});

// ---- the helper, without a terminal (every system) -------------------------------------------
/** Runs `code` in a program whose lines are printed by the helper. `p` is the helper in there. */
function printing(code, { options = '{}', stdio = ['ignore', 'pipe', 'pipe', 'ipc'] } = {}) {
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import { setTimeout as sleep } from 'node:timers/promises';
    const { printApart } = await import(${JSON.stringify(pathToFileURL(path.join(here, '../app/print.mjs')).href)});
    process.on('message', (m) => { if (m === 'end') process.exit(0); });
    const p = printApart(process.env, ${options}); ${code}`], { stdio });
  const run = { child, out: '', err: '', messages: [], ended: new Promise((r) => { child.once('close', (status) => r(status)); }) };
  child.on('message', (m) => run.messages.push(m));
  child.stderr.on('data', (d) => { run.err += d; });
  // The app is ended only once all has been printed: on Windows the helper ends in the same moment.
  run.finish = async (last) => { await until(() => `${last}:\n${run.out}${run.err}`, () => (run.out + run.err).includes(last)); child.send('end'); return run.ended; };
  run.read = () => { child.stdout.setEncoding('utf8').on('data', (d) => { run.out += d; }); return run; };
  return run;
}

test('the helper prints every line in order, text or bytes, and write() keeps its contract', async () => {
  const run = printing(`
    const o = process.stdout, called = [];
    console.log('one'); console.error('two');
    const said = [o.write('three\\n', () => called.push(1)), o.write('Zm91cgo=', 'base64', () => called.push(2)), o.write(new Uint8Array([102, 105, 118, 101, 10])), o.write('')];
    const bytes = Buffer.from('six 你好\\n'); o.write(bytes.subarray(0, 5)); o.write(bytes.subarray(5)); bytes.fill(33);
    const early = called.length; let refused = ''; try { o.write(5); } catch (e) { refused = e.code; }
    await sleep(20); console.log(JSON.stringify([said, early, called, refused]));`).read();
  assert.equal(await run.finish('ERR_INVALID_ARG_TYPE"]\n'), 0, run.err);
  assert.equal(run.out, 'one\ntwo\nthree\nfour\nfive\nsix 你好\n[[true,true,true,true],0,[1,2],"ERR_INVALID_ARG_TYPE"]\n');
  assert.equal(run.err, '');
});

test('a helper that is stopped, or that cannot start, gives the ordinary printing back', async () => {
  const lines = "console.log('first'); await sleep(300); const gone = new Promise((r) => { if (!p || p.exitCode !== null || p.signalCode) r(); else p.once('exit', r); }); p?.kill('SIGKILL'); console.log('second'); await gone; console.log('third'); console.error('fourth');";
  const stopped = printing(lines).read(), none = printing(lines, { options: "{ program: 'no-such-program-anywhere' }" }).read();
  // One that starts and ends at once: what it was given and did not print is printed after all.
  const quits = printing(lines, { options: `{ program: '${process.platform === 'win32' ? 'where.exe' : 'false'}' }` }).read();
  for (const run of [stopped, none, quits]) { await until('the third line', () => run.out.includes('third\n')); assert.equal(await run.finish('fourth\n'), 0); }
  assert.equal(stopped.out, 'first\nsecond\nthird\n'); assert.equal(stopped.err, 'fourth\n');
  assert.equal(none.out, 'first\nsecond\nthird\n');
  assert.equal(quits.out, 'first\nsecond\nthird\n');
});

test('while the output is held only so much waits, and a note stands once where lines are missing', async () => {
  // Held here by not reading it. 2 MB are far more than the 64 KB that may wait and what the systems keep in between.
  const run = printing(`
    const before = process.memoryUsage().rss, line = 'x'.repeat(90);
    let held = false, printed = 0, moved = 0;                             // 100 lines at a time, each time until all are printed; once they no longer are, all at once
    p.on('message', (n) => { printed += n; moved = Date.now(); });
    for (let i = 0; i < 20000; i++) {
      console.log(String(i).padStart(6, '0') + line);
      if (!held && i % 100 === 99) for (moved = Date.now(); !held && printed < (i + 1) * 97; held = Date.now() - moved > 2000) await sleep(2);
    }
    process.send(process.memoryUsage().rss - before);
    process.once('message', async () => { console.log('after'); });`);
  try {
    await until(() => `the app went on while held ${run.err}`, () => run.messages.length > 0);
    assert.ok(run.messages[0] < 100e6, `${run.messages[0]} bytes more`);
    run.read();
    await until('the note', () => run.out.includes(LEFT_OUT));
    run.child.send('go');
    assert.equal(await run.finish('after\n'), 0, run.err);
  } finally { run.child.kill('SIGKILL'); }
  const said = run.out.trimEnd().split('\n'), gap = said.indexOf(LEFT_OUT);
  assert.equal(said.lastIndexOf(LEFT_OUT), gap); assert.deepEqual(said.slice(gap + 1), ['after']);
  said.slice(0, gap).forEach((l, i) => assert.equal(l.length === 96 && Number(l.slice(0, 6)), i));
  assert.ok(gap > 500 && gap < 15000, `${gap} lines were kept`);
});

// ---- the start window, for real --------------------------------------------------------------
/** start.mjs with a home of its own. A small file loaded first (also by the helper) notes which program is the
 *  helper and the names in its environment and, where there is no terminal, says that there is one. */
async function startWindow({ pty, terminal = true, more = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-print-')), port = await freePort(), closed = await freePort();
  const note = path.join(dir, 'helper.json'), first = path.join(dir, 'first.cjs').replaceAll('\\', '/');
  fs.writeFileSync(first, `if (process.argv[2] === 'print-helper') require('fs').writeFileSync(${JSON.stringify(note)}, JSON.stringify({ pid: process.pid, names: Object.keys(process.env) }));
    else if (${!pty && terminal}) process.stdout.isTTY = true;
    else if (/start\\.mjs$/.test(process.argv[1] ?? '')) require('fs').writeFileSync(${JSON.stringify(path.join(dir, 'app'))}, String(process.pid));`);
  for (const name of ['xdg-open', 'open']) fs.writeFileSync(path.join(dir, name), '#!/bin/sh\n', { mode: 0o755 });      // the web browser
  const env = cleanEnv({
    ...SECRETS, HOME: dir, USERPROFILE: dir, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), PORT: String(port), HOST: '127.0.0.1', START_LM_STUDIO: '0', OPEN_BROWSER: '0',
    LLM_URL: `http://127.0.0.1:${closed}/v1`, STT_CMD: 'x', NODE_OPTIONS: `--require "${first}"`, PATH: `${dir}${path.delimiter}${process.env.PATH}`, ...more,
  });
  const start = [process.execPath, path.join(here, '../start.mjs')];
  const child = pty ? spawn('python3', [path.join(here, 'fixtures/terminal.py'), ...start], { env }) : spawn(start[0], start.slice(1), { env, stdio: ['ignore', 'pipe', 'pipe'] });
  const w = { child, out: '', port, dir };
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (d) => { w.out += d; });
  w.type = (keys) => child.stdin.write(keys);
  w.helper = () => { try { return JSON.parse(fs.readFileSync(note, 'utf8')); } catch { return null; } };
  w.app = () => (pty ? Number(fs.readFileSync(path.join(dir, 'app'), 'utf8')) : child.pid);
  w.ask = async (words = 'set a timer for five minutes') => {
    const t0 = Date.now();
    const status = await new Promise((resolve) => {
      const r = http.request({ host: '127.0.0.1', port, path: `/k/${KEY}/ask-text`, method: 'POST', timeout: 8000, headers: { Host: `localhost:${port}`, 'Content-Type': 'application/json' } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
      r.on('timeout', () => r.destroy()); r.on('error', () => resolve(0)); r.end(JSON.stringify({ text: words }));
    });
    return { status, ms: Date.now() - t0 };
  };
  w.lines = () => w.out.split('\n').filter((l) => /^\[\d\d:\d\d:\d\d\]/.test(l)).length;
  w.gone = async (ms, what) => { const pids = [w.app(), w.helper()?.pid].filter(Boolean); await until(what, () => !pids.some(stillRunning), ms); };
  w.end = async () => {
    for (const pid of [w.helper()?.pid, child.pid, ...(pty && fs.existsSync(path.join(dir, 'app')) ? [w.app()] : [])]) { try { if (pid) process.kill(pid, 'SIGKILL'); } catch { /* gone */ } }
    await sleep(50); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  };
  try { await until(() => `the start:\n${w.out}`, () => /Leave this window open/.test(w.out) && (!terminal || w.helper()), 30000); } catch (e) { await w.end(); throw e; }
  return w;
}

// Each start has a folder, a port and a terminal of its own and mostly waits for its programs: side by side.
describe('the start window, started for real', { concurrency: 4 }, () => {
test('the start window has a helper that prints, which gets no keys and ends with the app', async () => {
  const w = await startWindow();
  try {
    const { names } = w.helper();
    assert.ok(names.includes('LLM_URL')); for (const name of Object.keys(SECRETS)) assert.ok(!names.includes(name), name);
    assert.match(w.out, /App screen: [^]*To open the app screen, copy the address/, 'without a browser everything is said');
    assert.ok(w.out.includes(nextTime(path.join(here, '..', '..'), { home: w.dir })), `the folder it runs from:\n${w.out}`);
    assert.equal((await w.ask()).status, 200);
    await until(() => `the line of the question:\n${w.out}`, () => w.lines() > 0);
    w.child.kill('SIGKILL');                                              // its end cannot be tidied up after
    await w.gone(8000, 'no program is left');
  } finally { await w.end(); }
});

test('without a terminal nothing is changed: no helper, and everything is said', async () => {
  const w = await startWindow({ terminal: false, more: { OPEN_BROWSER: '' } });
  try { assert.match(w.out, /App screen: [^]*Leave this window open while you use the glasses/); await sleep(300); assert.equal(w.helper(), null); } finally { await w.end(); }
});

// On a Mac without Apple's tools, "python3" would only open a window that offers them.
const noTerminal = process.platform === 'win32' ? 'a terminal cannot be made here on Windows'
  : (process.platform === 'darwin' && spawnSync('xcode-select', ['-p']).status !== 0) || spawnSync('python3', ['-c', 'import pty']).status !== 0 ? 'no python3 here to make a terminal with' : false;

test('while the window is held (Ctrl+S), questions are answered; released, it says the rest in order', { skip: noTerminal }, async () => {
  const w = await startWindow({ pty: true, more: { OPEN_BROWSER: '', DISPLAY: ':0' } });
  try {
    const said = w.out.replaceAll('\r', '');
    assert.match(said, /CanUEven is running\. Its screen opens in your web browser\.\nLeave this window open: closing it stops CanUEven\./);
    assert.equal(said.split(KEY).length, 2, 'one address with the key'); assert.doesNotMatch(said, /█|For the phone/, 'no code for the phone');
    assert.match(said, /AI model: not chosen yet/);
    assert.equal((await w.ask()).status, 200); await until('the first line', () => w.lines() === 1);
    w.type('\x13'); await sleep(1000);
    for (let i = 0; i < 4; i++) { const a = await w.ask(); assert.equal(a.status, 200, `question ${i + 1} while held`); assert.ok(a.ms < 5000, `${a.ms} ms`); }
    assert.equal(w.lines(), 1, 'the window stood still');
    w.type('\x11'); await until(() => `the waiting lines:\n${w.out}`, () => w.lines() === 5);
    const times = [...w.out.matchAll(/^\[(\S+)\]/gm)].map((m) => m[1]); assert.deepEqual(times, [...times].sort());
  } finally { await w.end(); }
});

for (const [how, act] of [['closing the window', (w) => w.child.stdin.end()], ['Ctrl+C', (w) => w.type('\x03')], ['an ordinary end of the app', (w) => process.kill(w.app(), 'SIGTERM')], ['the app being killed outright', (w) => process.kill(w.app(), 'SIGKILL')]]) {
  test(`${how} while it is held leaves no program behind`, { skip: noTerminal }, async () => {
    const w = await startWindow({ pty: true });
    try {
      w.type('\x13'); await sleep(300); for (let i = 0; i < 3; i++) assert.equal((await w.ask()).status, 200);
      act(w); await w.gone(8000, `${how}: both programs are gone`);
    } finally { await w.end(); }
  });
}
});

test('nothing chosen is said plainly, and Windows\'s question is announced before it comes, once', () => {
  const none = 'No AI is chosen yet. Open Home and choose where the answers come from.';
  const said = stateText({ opened: true, provider: {}, llmUrl: 'http://127.0.0.1:1234/v1', health: { llm: { ok: false, error: none }, stt: { ok: true } }, sttMode: 'built-in', sttModel: 'x' });
  assert.match(said, /AI model: not chosen yet\. Choose on the Home screen/);
  assert.doesNotMatch(said, /NOT READY/);
  const win = { platform: 'win32', localOnly: false, firstTime: true };
  assert.match(firstStartNote(win), /Windows may now ask[^]*computer from work[^]*ask IT first[^]*Private/);
  for (const other of [{ platform: 'darwin' }, { localOnly: true }, { firstTime: false }]) assert.equal(firstStartNote({ ...win, ...other }), '');
});

test('the start window speaks Chinese on a computer set to Chinese, in the writing used there', async () => {
  const { say, startLanguage, ZH } = await import('../app/say.mjs');
  for (const [locale, lang] of [['zh-CN', 'zh'], ['zh-Hans-SG', 'zh'], ['zh-TW', 'zh-Hant'], ['zh-HK', 'zh-Hant'], ['en-US', 'en'], ['ja-JP', 'en']]) assert.equal(startLanguage(locale), lang, locale);
  const running = runningText({ opened: true, screen: 'http://localhost:1/', lang: 'zh' });
  assert.match(running, /CanUEven 已启动[^]*不要关闭这个窗口[^]*http:\/\/localhost:1\//); assert.doesNotMatch(running, /Leave this window/);
  assert.match(runningText({ opened: true, screen: 'x', lang: 'zh-Hant' }), /已啟動/);
  assert.match(firstStartNote({ platform: 'win32', firstTime: true, localOnly: false, lang: 'zh' }), /专用网络/);
  assert.equal(say('Starting CanUEven...', 'en'), 'Starting CanUEven...'); assert.equal(say('No such sentence', 'zh'), 'No such sentence');
  // every sentence with a translation is one the start window really prints
  const source = ['../start.mjs', '../app/print.mjs', '../app/main.cjs', '../app/fetch-parts.mjs', '../server.mjs', '../lmstudio.mjs'].map((f) => fs.readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8')).join('');
  for (const english of Object.keys(ZH)) assert.ok(source.includes(english), english);
});

test('the window says in the same breath that the speech model is still on its way', () => {
  const said = runningText({ opened: true, screen: 'x', coming: 77, lang: 'en' }).split('\n');
  assert.match(said[1], /^CanUEven is running\./);
  assert.equal(said[2], 'One part is still coming: the speech model (about 77 MB). You can already set up the rest.');
  assert.match(runningText({ opened: false, screen: 'x', ways: [], coming: 77 }), /CanUEven is running\.\nOne part is still coming/);
  assert.match(runningText({ opened: true, screen: 'x', coming: 77, lang: 'zh' }), /语音模型（约 77 MB）/);
  assert.match(runningText({ opened: true, screen: 'x', coming: 77, lang: 'zh-Hant' }), /語音模型（約 77 MB）/);
  assert.doesNotMatch(runningText({ opened: true, screen: 'x', lang: 'en' }), /still coming/);
});

test('the window says how to start CanUEven the next time: the real folder, and the start file of this system', () => {
  const said = (platform, folder, home, lang = 'en') => nextTime(folder, { platform, home, lang });
  assert.equal(said('darwin', '/Users/sam/CanUEven-main', '/Users/sam'), 'Next time: open the folder ~/CanUEven-main and double-click mac-start.command.');
  assert.equal(said('linux', '/home/sam/My $& apps/CanUEven-main', '/home/sam/'), 'Next time: open the folder ~/My $& apps/CanUEven-main and start linux-start.sh.');
  assert.equal(said('win32', 'C:\\Users\\Sam\\CanUEven-main', 'C:\\Users\\Sam'), 'Next time: open the folder C:\\Users\\Sam\\CanUEven-main and double-click windows-start.bat.');
  assert.match(said('darwin', '/Users/samantha/CanUEven-main', '/Users/sam'), / \/Users\/samantha\/CanUEven-main /, 'the home folder of somebody else');
  assert.match(said('linux', '/opt/CanUEven-main', '/'), / \/opt\/CanUEven-main /);
  assert.equal(said('darwin', '/Users/sam/CanUEven-main', '/Users/sam', 'zh'), '下次启动：打开文件夹 ~/CanUEven-main，双击 mac-start.command。');
  assert.equal(said('linux', '/home/sam/CanUEven-main', '/home/sam', 'zh-Hant'), '下次啟動：打開資料夾 ~/CanUEven-main，啟動 linux-start.sh。');
  const root = path.join(here, '..', '..');
  for (const platform of ['darwin', 'win32', 'linux']) assert.ok(fs.existsSync(path.join(root, said(platform, '/x', '/y').match(/(\S+)\.$/)[1])), `${platform}: that file is in the folder`);
  // right after the line that says what closing the window does; and where everything is said, before what is not ready
  const lines = runningText({ opened: true, screen: 'x', folder: '/srv/CanUEven-main', lang: 'en' }).split('\n');
  assert.match(lines[lines.indexOf('Leave this window open: closing it stops CanUEven.') + 1], /^Next time: open the folder \/srv\/CanUEven-main and /);
  assert.match(runningText({ opened: false, screen: 'x', ways: [], folder: '/srv/CanUEven-main', lang: 'en' }), /\n\nNext time: open the folder \/srv\/CanUEven-main and [^\n]+$/);
});
