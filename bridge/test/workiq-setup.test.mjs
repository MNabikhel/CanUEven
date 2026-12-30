// Settings, Work IQ: the terms, the sign-in and the check by three presses (workiq-setup.mjs), for somebody who never
// opens a terminal. Microsoft's program is played by fixtures/fake-workiq.mjs: the real one is never told to accept
// anything here, and nobody signs in. The refusals are in the words Microsoft's pages give; no real one was seen.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { CHECK_QUESTION, commandFor, FIRST, holdsToday, kindOf, markFor, signInLine, WHY, whyNotStarted, workIqSetup } from '../workiq-setup.mjs';
import { WORK_IQ_PROGRAM } from '../workiq.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), fake = path.join(here, 'fixtures', 'fake-workiq.mjs'), KEY = 'workiq-setup-test-key-000001';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "José's workiq setup ")), running = [];
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
after(async () => { await Promise.all(running.map((c) => stopped(c))); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); });
let n = 0;
/** CanUEven with the stand-in as Microsoft's program: nothing accepted, nobody signed in. */
async function bridge({ mode = 'ok', login = 'ok', settings = '', ...more } = {}) {
  const dir = path.join(tmp, `b${++n}`), state = path.join(dir, 'state'), log = path.join(dir, 'calls.log'), file = path.join(dir, 'settings.env'), port = await freePort();
  fs.mkdirSync(state, { recursive: true }); fs.writeFileSync(file, settings);
  const child = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: file, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', START_LM_STUDIO: '0', STT_CMD: 'x', LLM_URL: 'http://127.0.0.1:9/v1',
    WORK_IQ_CMD: `"${process.execPath}" "${fake}" mcp`, FAKE_WORKIQ_MODE: mode, FAKE_WORKIQ_LOGIN: login, FAKE_WORKIQ_STATE: state, FAKE_WORKIQ_LOG: log, OPENAI_API_KEY: 'sk-made-up', ...more }) });
  running.push(child);
  let printed = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { printed += d; });
  const ask = (method, route, body, headers = {}) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { host: `localhost:${port}`, 'content-type': 'application/json', ...headers } }, (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => { let json = null; try { json = JSON.parse(t); } catch { /* words */ } resolve({ status: res.statusCode, text: t, json }); }); });
    r.on('error', reject); r.end(body && JSON.stringify(body));
  });
  for (let i = 0; ; i++) { if (await ask('GET', 'health').then((r) => r.status === 200, () => false)) break; assert.ok(i < 300, printed); await sleep(100); }
  const it = { dir, file, state, child, ask, printed: () => printed, calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : []),
    press: (what, body = { company: true, ...(what === 'terms' ? { accept: true } : {}) }) => ask('POST', `workiq/${what}`, body),
    settled: async () => { for (let i = 0; i < 300; i++) { const { json } = await ask('GET', 'workiq'); if (!json.doing) return json; await sleep(50); } throw new Error('it never ended'); },
    does: async (what) => { const r = await it.press(what); assert.equal(r.status, 200, r.text); assert.equal(r.json.doing, what); return it.settled(); } };
  return it;
}
const accepted = (b) => fs.existsSync(path.join(b.state, 'accepted'));

test('three presses: the terms, the sign-in, the check; then Save, and nothing of the account or the answer is kept', async () => {
  const b = await bridge();
  assert.deepEqual((await b.ask('GET', 'workiq')).json.step, 'terms');
  assert.deepEqual(b.calls(), [], 'looking starts nothing');
  assert.equal((await b.does('terms')).step, 'signin'); assert.ok(accepted(b));
  assert.deepEqual(b.calls(), ['CALL accept_eula {"eulaUrl":"https://github.com/microsoft/work-iq"}'], 'no key of CanUEven went along, and nothing else was asked');
  assert.equal((await b.does('signin')).step, 'check');
  assert.equal(b.calls().filter((l) => l.startsWith('CALL ask')).length, 0, 'signing in asks nothing');
  const last = await b.does('check');
  assert.deepEqual([last.step, last.why], ['answered', '']);
  assert.deepEqual(b.calls().filter((l) => l.startsWith('CALL ask')), [`CALL ask ${JSON.stringify({ question: CHECK_QUESTION })}`], 'one question, once');
  assert.equal(fs.readFileSync(b.file, 'utf8'), '', 'none of it switches Work IQ on');
  assert.equal((await b.ask('POST', 'settings', { provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' })).status, 200);
  const held = fs.readdirSync(b.dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && e.name !== 'calls.log').map((e) => fs.readFileSync(path.join(e.parentPath ?? e.path, e.name), 'latin1')).join('\n');
  for (const [where, words] of [['its window', b.printed()], ['its files', held], ['what the page is told', JSON.stringify(last)]]) assert.doesNotMatch(words, /jordan|example\.com|No matching work information/, where);
});

test('nothing is accepted without the company\'s yes and the press that says so, whatever else is pressed, saved or started', async () => {
  const b = await bridge();
  for (const [what, body] of [['terms', { accept: true }], ['terms', { company: true }], ['terms', {}], ['signin', {}], ['check', {}]]) assert.equal((await b.press(what, body)).status, 400, `${what} ${JSON.stringify(body)}`);
  assert.equal((await b.press('signin')).json.doing, '', 'no sign-in before the terms');
  assert.deepEqual(b.calls(), []);
  assert.equal((await b.ask('POST', 'settings', { provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' })).status, 400, 'a save is no yes to the terms');
  const got = await b.does('check');
  assert.deepEqual([got.step, got.why], ['terms', WHY.licence], 'nor is the check: it says what is missing');
  assert.ok(!accepted(b)); assert.ok(b.calls().every((l) => !/accept/.test(l)), b.calls().join('\n'));
  assert.equal((await b.ask('POST', 'workiq/terms', { company: true, accept: true }, { origin: 'http://192.168.1.20:8791' })).status, 403, 'a press on another page is none');
  const on = await bridge({ settings: 'WORK_IQ=1\nWORK_IQ_VIA=program\n' });
  await sleep(1500); assert.ok(!accepted(on), 'a start accepts nothing');
  assert.equal((await on.ask('GET', 'workiq')).json.step, 'check', 'in use already: only the check is left');
});

const SAVE = { provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' };
test('Save starts nothing of Microsoft\'s program before the check has passed, and says what is next', async () => {
  const b = await bridge(), save = async () => { const r = await b.ask('POST', 'settings', SAVE); return [r.status, r.json.error]; };
  assert.deepEqual(await save(), [400, FIRST.terms]); assert.equal((await b.ask('GET', 'workiq')).json.first, FIRST.terms);
  assert.deepEqual(b.calls(), [], 'not started, so not fetched either'); assert.equal(fs.readFileSync(b.file, 'utf8'), '');
  assert.equal((await b.ask('POST', 'settings', { provider: 'lmstudio', language: 'zh' })).status, 200, 'everything else is saved as before');
  await b.does('check'); assert.deepEqual(await save(), [400, FIRST.terms], 'a check that did not pass is none');
  const now = async () => { const v = (await b.ask('GET', 'workiq')).json; return [v.first, v.accepted]; };
  await b.does('terms'); assert.deepEqual([await save(), await now()], [[400, FIRST.signin], [FIRST.signin, true]], 'the terms alone are not enough: nobody is signed in');
  await b.does('signin'); assert.deepEqual([await save(), await now()], [[400, FIRST.check], [FIRST.check, true]], 'nor is the sign-in: the company may not allow it');
  assert.equal(fs.readFileSync(b.file, 'utf8').includes('WORK_IQ'), false);
  await b.does('check'); assert.deepEqual([await save(), await now()], [[200, undefined], ['', true]]);
  // the terms accepted before, elsewhere: the check is enough
  const c = await bridge(); fs.writeFileSync(path.join(c.state, 'accepted'), '');
  await c.does('check'); assert.deepEqual([(await c.ask('POST', 'settings', SAVE)).json.error, c.calls().length], [FIRST.signin, 1]);
  await c.does('signin'); assert.equal((await c.ask('POST', 'settings', SAVE)).json.error, FIRST.check);
  await c.does('check'); await c.does('signin'); assert.equal((await c.ask('POST', 'settings', SAVE)).json.error, FIRST.check, 'signed in again, perhaps as somebody else: checked again');
  await c.does('check'); fs.rmSync(path.join(c.state, 'signed')); await c.does('check'); assert.equal((await c.ask('POST', 'settings', SAVE)).json.error, FIRST.signin, 'the last check counts');
  await c.does('signin'); await c.does('check'); assert.equal((await c.ask('POST', 'settings', SAVE)).status, 200);
});

test('whoever has Work IQ on already notices nothing: saved, changed, off and on again with no step asked', async () => {
  const b = await bridge({ settings: 'WORK_IQ=1\nWORK_IQ_VIA=program\n' }); for (const f of ['accepted', 'signed']) fs.writeFileSync(path.join(b.state, f), '');
  assert.equal((await b.ask('GET', 'health')).json.workIq.on, true); assert.deepEqual(b.calls(), []);
  for (const more of [{ language: 'zh' }, { language: 'en', workIq: true, workIqVia: 'program' }]) assert.equal((await b.ask('POST', 'settings', { provider: 'lmstudio', ...more })).status, 200);
  assert.deepEqual((({ step, first, why }) => [step, first, why])((await b.ask('GET', 'workiq')).json), ['check', '', '']);
  assert.equal((await b.ask('POST', 'settings', { provider: 'lmstudio', workIq: false })).status, 200);
  assert.equal((await b.ask('POST', 'settings', SAVE)).status, 200, 'off and on again');
  assert.ok(b.calls().every((l) => /list_agents/.test(l)), `nothing accepted, nobody signed in, nothing asked: ${b.calls()}`);
});

test('in use, and the terms are missing after all: the button for them is there, and stays', async () => {
  const b = await bridge({ settings: 'WORK_IQ=1\nWORK_IQ_VIA=program\n' });
  assert.equal((await b.does('check')).why, WHY.licence);
  for (let i = 0; i < 3; i++) assert.equal((await b.ask('GET', 'workiq')).json.step, 'terms', 'also when the page looks again');
  assert.equal((await b.does('terms')).step, 'signin');
});

test('a yes whose reply is lost is not called refused, and a failure without its mark is not called an answer', async () => {
  const b = await bridge({ mode: 'lost' }), got = await b.does('terms');
  assert.ok(accepted(b)); assert.deepEqual([got.step, got.why], ['terms', WHY.unsure]);
  const c = await bridge({ mode: 'unflagged' }); fs.writeFileSync(path.join(c.state, 'accepted'), ''); fs.writeFileSync(path.join(c.state, 'signed'), '');
  assert.deepEqual(((v) => [v.step, v.why])(await c.does('check')), ['check', WHY.odd]);
  assert.equal((await c.press('signin')).json.doing, 'signin', 'another account can be tried after any failed check'); await c.settled();
  const now = Date.UTC(2026, 11, 29, 12);
  for (const yes of ['Today is December 29, 2026.', 'It is Tuesday the 29th.', '今天是2026年12月29日。', '29. Dezember', 'December 30']) assert.ok(holdsToday(yes, now), yes);
  for (const no of ['', 'Something went wrong.', 'Error 5290', 'Task 82291 not found', 'Error at 2026-12-29T12:00:00Z', 'The request failed (29).']) assert.ok(!holdsToday(no, now), no);
});

test('the program says no to the yes: nothing is claimed', async () => {
  const b = await bridge({ mode: 'no-yes' }), got = await b.does('terms');
  assert.deepEqual([got.step, got.why], ['terms', WHY.terms]); assert.ok(!accepted(b));
});

test('what Microsoft answers with a refusal is said as its kind, never in its words', async () => {
  for (const mode of ['consent', 'billing', 'refused', 'policy']) {
    const b = await bridge({ mode }); fs.writeFileSync(path.join(b.state, 'accepted'), ''); fs.writeFileSync(path.join(b.state, 'signed'), '');
    const got = await b.does('check');
    assert.deepEqual([got.step, got.why], ['check', WHY[mode]], mode);
    assert.doesNotMatch(b.printed() + JSON.stringify(got), /jordan|AADSTS|Forbidden/, mode);
    assert.deepEqual([(await b.ask('POST', 'settings', SAVE)).json.error, fs.readFileSync(b.file, 'utf8')], [FIRST.check, ''], `${mode}: not switched on`);
  }
  const b = await bridge(); fs.writeFileSync(path.join(b.state, 'accepted'), '');
  assert.deepEqual(((v) => [v.step, v.why])(await b.does('check')), ['signin', WHY.signin], 'not signed in: the sign-in is next');
});

const gone = async (pid) => { for (let i = 0; i < 100; i++) { try { process.kill(pid, 0); } catch { return true; } await sleep(50); } return false; };
const loginOf = async (b) => { for (let i = 0; i < 200; i++) { const line = b.calls().find((l) => l.startsWith('ORDER login')); if (line) { const [pid, window] = line.split(' ').slice(2).map(Number); return { pid, window }; } await sleep(50); } throw new Error(`no sign-in: ${b.calls()}`); };
test('a sign-in that is given up or fails: said, tried again, and the next step stays shut', async () => {
  const b = await bridge({ login: 'fail' }), windows = process.platform === 'win32'; await b.does('terms');
  // Windows: after a failure the window stays until a key is pressed or it is closed, so that Microsoft's words can be
  // read (signInLine; the page says so). Nobody presses a key here: the window is ended, as its X does.
  const waits = async () => {
    await b.press('signin'); const { pid, window } = await loginOf(b); assert.ok(await gone(pid)); await sleep(1500);
    assert.equal((await b.ask('GET', 'workiq')).json.doing, 'signin', 'it waits for its reader'); return window;
  };
  if (windows) process.kill(await waits()); else await b.press('signin');
  assert.deepEqual(((v) => [v.step, v.why])(await b.settled()), ['signin', WHY.window]);
  if (!windows) return;
  fs.rmSync(path.join(b.dir, 'calls.log')); const window = await waits();     // tried again; and Stop takes a window that waits away
  assert.deepEqual((({ step, doing, why }) => [step, doing, why])((await b.press('stop', {})).json), ['signin', '', '']);
  assert.ok(await gone(window), 'no window is left');
});

test('Stop ends the sign-in and everything it started, and so does closing CanUEven', async () => {
  const b = await bridge({ login: 'wait' }); await b.does('terms');
  assert.equal((await b.press('signin')).json.doing, 'signin');
  assert.equal((await b.press('check')).json.doing, 'signin', 'one step at a time');
  const { pid } = await loginOf(b);
  assert.deepEqual((({ step, doing, why }) => [step, doing, why])((await b.press('stop', {})).json), ['signin', '', '']);
  assert.ok(await gone(pid), 'the program is gone');
  const c = await bridge({ login: 'wait' }); await c.does('terms'); await c.press('signin');
  const { pid: other } = await loginOf(c); await stopped(c.child);
  if (process.platform !== 'win32') assert.ok(await gone(other), 'closed with CanUEven');       // a kill on Windows leaves a program no time for anything
});

test('Stop calls the check off: the question is dropped, and what was reached stays', async () => {
  const b = await bridge({ mode: 'slow' }); fs.writeFileSync(path.join(b.state, 'accepted'), ''); fs.writeFileSync(path.join(b.state, 'signed'), '');
  await b.press('check');
  for (let i = 0; i < 200 && !b.calls().some((l) => l.startsWith('CALL ask')); i++) await sleep(50);
  assert.deepEqual((({ step, doing, why }) => [step, doing, why])((await b.press('stop', {})).json), ['terms', '', '']);
});

test('a command of the owner\'s own is left to the owner', async () => {
  assert.deepEqual(commandFor(WORK_IQ_PROGRAM, ['auth', 'login']), ['npx', '-y', '@microsoft/workiq', 'auth', 'login']);
  for (const odd of [['workiq'], ['mcp'], ['workiq', 'mcp', '--account', 'x'], ['C:\\a&b\\workiq.exe', 'mcp'], [], undefined]) assert.equal(commandFor(odd, ['auth', 'login']), null, String(odd));
  const b = await bridge({ WORK_IQ_CMD: `"${process.execPath}" "${fake}"` });
  assert.equal((await b.ask('GET', 'workiq')).json.hand, true);
  assert.equal((await b.press('terms')).json.doing, ''); assert.deepEqual(b.calls(), []); assert.equal((await b.ask('GET', 'workiq')).json.first, '', 'and Save waits for no step that is not there');
});

test('Windows: the sign-in gets a window that can be seen, also from a folder with a space, and stays open after a failure', () => {
  assert.equal(signInLine(commandFor(WORK_IQ_PROGRAM, ['auth', 'login']), 'C:\\Temp\\m'), 'start "Microsoft sign-in" /wait cmd /s /c "call npx -y @microsoft/workiq auth login && echo ok>C:\\Temp\\m || (pause & exit 1)"');
  assert.match(signInLine(['C:\\Users\\Jane Doe\\workiq.exe', 'auth', 'login'], 'C:\\Users\\Jane Doe\\m'), /call "C:\\Users\\Jane Doe\\workiq\.exe" auth login && echo ok>"C:\\Users\\Jane Doe\\m" \|\|/);
  assert.equal(path.dirname(markFor(tmp)), tmp); assert.notEqual(markFor(tmp), markFor(tmp)); assert.match(markFor('C:\\Users\\A&B\\Temp'), /^canueven-signed-in-\w+$/, 'no name the window would read as an order');
  const started = [], child = { pid: 0, once() {}, kill() {} };
  const s = workIqSetup({ command: () => WORK_IQ_PROGRAM, platform: 'win32', start: (line, options) => { started.push([line, { ...options, env: { ...options.env } }]); return child; }, make: () => ({ tools: async () => [{ name: 'accept_eula' }], call: async () => ({ text: '', failed: false }), stop() {} }) });
  assert.equal(s.view().windows, true);
  s.go('terms');
  return s.done().then(async () => {
    process.env.LLM_API_KEY = 'made-up'; try { s.go('signin'); await sleep(0); } finally { delete process.env.LLM_API_KEY; }
    assert.equal(started.length, 1); assert.match(started[0][0], /^start /); assert.equal(started[0][1].stdio, 'ignore', 'what it prints is not read'); assert.equal(started[0][1].env.LLM_API_KEY, undefined);
    s.stop();
  });
});

test('Windows: how the window ended is no sign of a sign-in: only the mark that a good one writes counts, and it is taken away', async () => {
  for (const good of [false, true]) for (const code of [0, 1, 0xC000013A, null]) {      // closed with its X or by Ctrl+C: 0xC000013A
    let mark; const start = (line) => { mark = line.match(/echo ok>"?(.+?)"? \|\|/)[1]; if (good) fs.writeFileSync(mark, 'ok'); return { pid: 0, kill() {}, once(what, f) { if (what === 'exit') setTimeout(() => f(code)); } }; };
    const s = workIqSetup({ command: () => WORK_IQ_PROGRAM, platform: 'win32', start, make: () => ({ tools: async () => [{ name: 'accept_eula' }], call: async () => ({ text: '', failed: false }), stop() {} }) });
    for (const what of ['terms', 'signin']) { s.go(what); await s.done(); }
    assert.deepEqual([s.view().step, s.view().why], good ? ['check', ''] : ['signin', WHY.window], `${good} ${code}`); assert.ok(!fs.existsSync(mark));
  }
});

test('Windows: a sign-in through a .cmd file, as npx is one: a good one counts, a failed one does not', { skip: process.platform !== 'win32' && 'the command shell is there on Windows only' }, async () => {
  const npx = path.join(tmp, 'like npx.cmd'); fs.writeFileSync(npx, `@ECHO OFF\r\nSETLOCAL\r\n"%STANDIN_NODE%" "%STANDIN%" %*\r\n`);
  for (const login of ['ok', 'fail']) {
    const b = await bridge({ login, WORK_IQ_CMD: `"${npx}" mcp`, STANDIN_NODE: process.execPath, STANDIN: fake }); await b.does('terms'); await b.press('signin');
    const { pid, window } = await loginOf(b);
    if (login === 'fail') { assert.ok(await gone(pid)); await sleep(1500); assert.equal((await b.ask('GET', 'workiq')).json.doing, 'signin'); process.kill(window); }
    assert.deepEqual(((v) => [v.step, v.why])(await b.settled()), login === 'ok' ? ['check', ''] : ['signin', WHY.window], login);
  }
});

test('Windows: signed in, and the program does not see it when CanUEven starts it: that is said, not "sign in" once more', async () => {
  let ends; const child = { pid: 0, once(what, f) { if (what === 'exit') ends = f; }, kill() {} };
  const program = { tools: async () => [{ name: 'accept_eula' }, { name: 'ask' }], stop() {}, call: async (name) => (name === 'ask' ? { failed: true, text: "Please re-authenticate by running 'workiq ask' interactively." } : { failed: false, text: '' }) };
  const s = workIqSetup({ command: () => WORK_IQ_PROGRAM, platform: 'win32', start: (line) => { fs.writeFileSync(line.match(/echo ok>"?(.+?)"? \|\|/)[1], 'ok'); setTimeout(() => ends(0)); return child; }, make: () => program });
  for (const what of ['terms', 'signin', 'check']) { s.go(what); await s.done(); }
  assert.equal(s.view().why, WHY.unseen);
  // it worked once, and later the sign-in ran out: then it is a sign-in that is missing
  let said = { failed: false, text: String(new Date().getFullYear()) }; const call = program.call; program.call = async (name) => (name === 'ask' ? said : call(name));
  s.go('check'); await s.done(); assert.equal(s.view().step, 'answered');
  said = { failed: true, text: 'AADSTS700082: The refresh token has expired due to inactivity.' }; s.go('check'); await s.done(); assert.equal(s.view().why, WHY.signin);
});

test('why it did not start or answer, from the words of npm, of the starter and of Microsoft', () => {
  const npm = (code) => Object.assign(new Error('stopped'), { words: `npm error code ${code}\nnpm error something\n` });
  for (const [code, kind] of [['E403', 'blocked'], ['E407', 'blocked'], ['SELF_SIGNED_CERT_IN_CHAIN', 'blocked'], ['UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'blocked'], ['ENOTFOUND', 'offline'], ['ECONNRESET', 'offline'], ['FETCH_ERROR', 'offline'], ['ENOSPC', 'full']]) assert.equal(whyNotStarted(npm(code)), kind, code);
  assert.equal(whyNotStarted(Object.assign(new Error('x'), { words: 'Failed to start WorkIQ: spawn UNKNOWN' })), 'held');
  assert.equal(whyNotStarted(Object.assign(new Error('x'), { words: 'No compatible WorkIQ binary found for your platform' })), 'unsupported');
  assert.equal(whyNotStarted(new Error('Could not start the Work IQ program: "npx" was not found on this computer.')), 'npx');
  assert.equal(whyNotStarted(new Error('The Work IQ program did not start in time.')), 'slow');
  for (const [words, kind] of [['AADSTS650052: The app is trying to access a service that your organization lacks a service principal for.', 'consent'], ['403 Forbidden. Required scopes = [WorkIQAgent.Ask]', 'consent'], ['The caller is not entitled to use this tool', 'refused'],
    ['No such host is known.', 'offline'], ['Authentication failed: No such host is known', 'offline'], ['No connection could be made because the target machine actively refused it', 'offline'],
    ['AADSTS65004: User declined to consent', 'signin'], ['Please sign in to continue.', 'signin'], ['The token has expired.', 'signin'], ['You need to log in first.', 'signin'], ["Task 'x' not found after processing.", 'silent'], ['', 'silent']]) assert.equal(kindOf(words), kind, words);
  for (const kind of ['blocked', 'policy', 'consent', 'held']) assert.match(WHY[kind], /does not try to get around that/, kind);
});

test('every sentence of the box, and every reason, is there in Chinese', async () => {
  const { ZH } = await import('../panel/screens.js'), js = fs.readFileSync(path.join(here, '..', 'panel', 'workiq.js'), 'utf8').replace(/^\s*(?:\/\/|\/\*\*| \*).*$/gm, '');
  const said = [...js.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map((m) => (m[1] ?? m[2]).replace(/\\u201c/g, '\u201c').replace(/\\u201d/g, '\u201d')).filter((w) => /^[A-Z][a-z]*,? .|^(?:Stop|Back)$/.test(w));
  assert.ok(said.length >= 18, `${said.length} found`);
  for (const words of [...said, ...Object.values(WHY), ...Object.values(FIRST)]) assert.ok(ZH[words], words);
  assert.ok(said.some((w) => w.includes(CHECK_QUESTION)), 'the screen names the question that is really asked');
});

/** The box of the page (panel/workiq.js) with elements that only remember, and a computer that answers when it is let. */
async function page(from = '../panel/workiq.js') {
  const el = (tag) => ({ tag, hidden: false, textContent: '', className: '', kids: [], append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, setAttribute() {}, addEventListener() {}, contains() { return true; }, focus() { document.activeElement = this; } });
  globalThis.document = { createElement: el, activeElement: null, addEventListener: (name, f) => { if (name === 'pointerdown') document.down = f; } };
  const { workIqPart } = await import(from), box = Object.assign(el('div'), { id: 'box' }), sent = [], it = { ticked: true, now: { step: 'terms', doing: '', why: '' }, held: null, down: false };
  const part = workIqPart({ box, allowed: () => it.ticked, on: () => false, call: async (route, data) => {
    if (it.down) throw new Error('CanUEven is not running.');
    if (data) sent.push(route);
    if (data && it.held) await it.held;
    if (data && it.refuse) it.now = it.refuse; else if (route === 'workiq/stop') it.now = { ...it.now, doing: '' }; else if (data) it.now = { ...it.now, doing: route.slice(7) };
    return { ...it.now };
  } });
  const all = (e) => (e.hidden ? [] : [e, ...e.kids.filter((k) => k.tag).flatMap(all)]), button = (words) => all(box).find((e) => e.tag === 'button' && e.textContent === words);
  return Object.assign(it, { part, sent, button, all: () => all(box), says: () => all(box).map((e) => e.textContent).join(' ') });
}

test('the page: a tick taken back also stops the press that is still on its way, and a held Enter stops nothing', async () => {
  const p = await page(); await p.part.look(); await sleep(750);
  let letGo; p.held = new Promise((r) => { letGo = r; });
  p.button("I accept Microsoft's terms").onclick(); p.ticked = false; p.part.stop(); p.part.draw();
  p.held = null; letGo(); await sleep(20);
  assert.deepEqual(p.sent, ['workiq/terms', 'workiq/stop']);
  p.ticked = true; p.part.draw(); await sleep(750); p.button("I accept Microsoft's terms").onclick(); await sleep(20);
  p.button('Stop').onclick(); await sleep(20); assert.equal(p.sent.at(-1), 'workiq/terms', 'at once: the same Enter');
  await sleep(750); p.button('Stop').onclick(); await sleep(20); assert.equal(p.sent.at(-1), 'workiq/stop');
});

test('the page: "Work IQ answered" is said once it came, not after the tick was taken back and not from an earlier time', async () => {
  const p = await page(); p.now = { step: 'answered', doing: '', why: '' }; await p.part.look();
  assert.doesNotMatch(p.says(), /answered/); assert.match(p.says(), /Microsoft may bill it/); assert.ok(p.button('Sign in to Microsoft again'), 'another account can be chosen');
  await sleep(750); p.button('Check it').onclick(); await sleep(20); p.now = { step: 'answered', doing: '', why: '', went: 'check' }; await sleep(1100);
  assert.match(p.says(), /Work IQ answered\. Press Save/);
  assert.ok(p.button('Sign in to Microsoft again'), 'it may have been the wrong account');
  p.part.stop(); p.part.draw(); assert.doesNotMatch(p.says(), /answered/); await sleep(750);
  p.button('Check it').onclick(); await sleep(20); p.down = true; await sleep(1100);
  assert.match(p.says(), /CanUEven is not running/, 'closed in the middle: said, not waited for'); await p.part.stop(); p.down = false; p.now = { step: 'check', doing: '' }; await sleep(1100);
});

test('the page: the keyboard is never brought onto the button that accepts, and a step is said to be done only when the computer says so', async () => {
  const p = await page(); await p.part.look();
  p.button('I set this up before: go to the check').onclick(); assert.notEqual(document.activeElement.tag, 'button', 'a held Enter asks nothing');
  p.button('Back').onclick(); assert.notEqual(document.activeElement.tag, 'button', 'and accepts nothing');
  // a click meant for Stop, as it turns into the button that accepts
  const r = await page(); await r.part.look(); r.now = { step: 'check', doing: 'check', why: '' }; await r.part.look(); r.now = { step: 'terms', doing: '', why: 'x' }; await sleep(1050);
  r.button("I accept Microsoft's terms").onclick(); await sleep(20); assert.deepEqual(r.sent, []); await sleep(750); r.button("I accept Microsoft's terms").onclick(); await sleep(20); assert.deepEqual(r.sent, ['workiq/terms'], 'a press of its own counts');
  r.now = { step: 'terms', doing: '' }; r.part.stop();
  const q = await page(); q.now = { step: 'check', doing: 'signin', why: '' }; await q.part.look(); q.now = { step: 'check', doing: '', why: '' }; await sleep(1100);
  assert.doesNotMatch(q.says(), /sign-in is done/, 'stopped in another window, or CanUEven was opened again');
});

test('the page: a button whose words change under the keyboard loses it: the next Enter accepts nothing', async () => {
  const p = await page(); p.now = { step: 'signin', doing: '', why: '' }; await p.part.look(); await sleep(750);
  const go = p.button('Sign in to Microsoft'); go.focus();
  p.refuse = { step: 'terms', doing: '', why: 'x' };                      // a check in a second window was told meanwhile that the terms are missing
  document.activeElement.onclick(); await sleep(750); assert.equal(go.textContent, "I accept Microsoft's terms");
  document.activeElement.onclick?.(); await sleep(20); assert.deepEqual(p.sent, ['workiq/signin']); assert.equal(document.activeElement.tag, 'p');
});

test('the page: a slow second click where the accepting button has come is said not to count; the next one, or one elsewhere on it, does', async () => {
  const click = (b, x, y) => { document.down({ clientX: x, clientY: y }); b.onclick({ detail: 1, clientX: x, clientY: y }); };
  const p = await page(); await p.part.look(); p.button('I set this up before: go to the check').onclick(); await sleep(750);
  click(p.button('Back'), 300, 400); await sleep(1000); const yes = p.button("I accept Microsoft's terms");
  click(yes, 304, 398); assert.deepEqual(p.sent, []); assert.match(p.says(), /That press did not count/);
  await sleep(750); click(yes, 304, 398); await sleep(20); assert.deepEqual(p.sent, ['workiq/terms']); p.now = { step: 'signin', doing: '' }; p.part.stop();
  const q = await page(); await q.part.look(); q.button('I set this up before: go to the check').onclick(); await sleep(750); click(q.button('Back'), 300, 400); await sleep(750);
  click(q.button("I accept Microsoft's terms"), 200, 400); await sleep(20); assert.deepEqual(q.sent, ['workiq/terms'], 'moved there on purpose');
  // the yes failed, for want of internet: the same button comes back to the same place, and the press there is meant
  q.now = { step: 'terms', doing: '', why: 'x' }; await sleep(1900); click(q.button("I accept Microsoft's terms"), 200, 400); await sleep(20); assert.deepEqual(q.sent, ['workiq/terms', 'workiq/terms']);
  // but not one that was meant for Stop
  await sleep(750); q.now = { step: 'terms', doing: 'terms', why: '' }; document.down({ clientX: 200, clientY: 400 }); q.now = { step: 'terms', doing: '', why: 'x' }; await sleep(1900); click(q.button("I accept Microsoft's terms"), 200, 400); await sleep(20); assert.equal(q.sent.length, 2);
  q.now = { step: 'signin', doing: '' }; q.part.stop();
});

test('a save that finds the terms missing brings their button back', async () => {
  const b = await bridge({ settings: 'WORK_IQ=1\nWORK_IQ_VIA=program\n' });
  assert.equal((await b.ask('POST', 'settings', { provider: 'lmstudio', workIq: false })).status, 200);
  assert.match((await b.ask('POST', 'settings', SAVE)).json.error, /press "I accept Microsoft's terms"/);
  assert.equal((await b.ask('GET', 'workiq')).json.step, 'terms');
});

// The same with real keys and a real mouse: test/real-work-iq-terms.mjs, by hand.
test('the page: Enter or Space twice, a held key and a double click, on Save or on Back, never accept the terms', async () => {
  const p = await page(); await p.part.look(); await sleep(750);
  // Save takes the keyboard to the place its list of what is missing names (panel.js, lacking)
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), goes = [...js.matchAll(/'workiq-setup(-\w+)'\]?\.?/g)].map((m) => `box${m[1]}`);
  assert.ok(goes.length); for (const id of goes) assert.equal(p.all().find((e) => e.id === id)?.tag, 'p', `${id} is words, not a button`);
  const key = () => document.activeElement.onclick?.();                   // Enter and Space press what has the keyboard, and nothing else
  p.button('I set this up before: go to the check').onclick(); await sleep(750);
  const back = p.button('Back'); back.focus(); for (let i = 0; i < 30; i++) key(); await sleep(750); key();
  assert.deepEqual(p.sent, [], 'pressed twice, held, and once more after reading');
  p.button('I set this up before: go to the check').onclick(); await sleep(750); p.button('Back').onclick(); p.button("I accept Microsoft's terms").onclick();
  assert.deepEqual(p.sent, [], 'the second click of two lands on the button that just came');
  await sleep(750); p.button("I accept Microsoft's terms").onclick(); await sleep(20); assert.deepEqual(p.sent, ['workiq/terms']); p.now = { step: 'signin', doing: '' }; p.part.stop();
});
