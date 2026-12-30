// Work IQ through Microsoft's own program (WORK_IQ_VIA=program), the way GitHub Copilot uses it.
//
// The program here is a stand-in (fixtures/fake-workiq.mjs) whose tool list, start-up answer
// and licence refusal were copied from the real one. LM Studio is a stand-in too: it speaks
// the ordinary chat address, asks for a look-up when the question is about work, and answers
// from what the look-up returned.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toolProgram, stopAllNow, shellLine, onWindowsPath } from '../mcp.mjs';
import { workIqConfig, programLookUp, readWrittenCall, withSource, LICENCE_FIRST, NOTHING_ASKED, WORK_IQ_PROGRAM, WORK_IQ_SYSTEM, MOST_LOOKUPS, LOOKUPS_USED_UP } from '../workiq.mjs';
import { openAiCompatible } from '../providers.mjs';
import { settingsChanges, settingsView } from '../settings.mjs';
import { stillRunning, cleanEnv } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const fixture = path.join(here, 'fixtures', 'fake-workiq.mjs');
const KEY = 'test-key-0123456789abcdef-PROGRAM';
const MEETING = 'Your next meeting is "Budget review" with Dana Whitfield at 3:30 PM today in room Maple.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the stand-in program, started the way the bridge starts the real one ---------------
const logs = [], programs = [];
// The stand-ins add to their records. A record left in the temp folder by a run that was stopped
// would be added to as well, once a later run gets the same process number: so each starts empty.
const fresh = (file) => { fs.rmSync(file, { force: true }); return file; };
function standIn(mode = 'ok') {
  const log = fresh(path.join(os.tmpdir(), `g2-fake-workiq-${process.pid}-${logs.length}.log`));
  logs.push(log);
  const program = toolProgram([process.execPath, fixture], { env: { ...process.env, FAKE_WORKIQ_MODE: mode, FAKE_WORKIQ_LOG: log, BRIDGE_TOKEN: 'must-not-be-passed-on' } });
  programs.push(program);
  return { program, calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []) };
}
const onlyAsk = { via: 'program', command: WORK_IQ_PROGRAM, tools: ['ask'] };

// ---- stand-in for LM Studio's ordinary chat address --------------------------------------
// mode: 'ok' | 'forbidden' (asks for a tool that writes) | 'written' (writes the request out as text)
//       | 'greedy' (asks again and again) | 'thinks' (thinks aloud first)
//       | 'wrongkey' (puts the question under "query", then answers anyway)
//       | 'limit-written' / 'limit-native' (keep asking, written out or made, until told the look-ups are used up)
//       | 'never-written' / 'never-native' (keep asking whatever they are told)
// A question with "slow" in it is answered only when the test lets it go (lm.hold), in any mode.
const lm = { mode: 'ok', asked: [], hold: null };
const WRITTEN = (q) => `<tool_call>\n{"name": "ask", "arguments": {"question": ${JSON.stringify(q)}}}\n</tool_call>`;
const fakeLm = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', async () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url === '/api/v1/models') return out(200, { models: [{ type: 'llm', key: 'qwen/qwen3-1.7b', display_name: 'Qwen3 1.7B', loaded_instances: [{ id: 'qwen/qwen3-1.7b' }] }] });
    if (req.url !== '/v1/chat/completions') return out(404, { error: 'not found' });
    const asked = JSON.parse(Buffer.concat(body).toString() || '{}');
    if (asked.max_tokens === 1) return out(200, { choices: [{ message: { role: 'assistant', content: '' } }] });   // the one-word request that loads a model
    lm.asked.push(asked);
    if (/slow/.test(asked.messages?.findLast((m) => m.role === 'user')?.content ?? '')) await lm.hold;
    if (!asked.stream) return out(200, { choices: [{ message: { role: 'assistant', content: 'Paris.' } }] });      // an ordinary question, with Work IQ off
    const question = asked.messages.findLast((m) => m.role === 'user')?.content ?? '';
    const results = asked.messages.filter((m) => m.role === 'tool');
    const work = /meeting|mail|会议/i.test(question);
    const deltas = [];
    const callFor = (name, args) => {                                       // a tool request arrives in pieces
      const text = JSON.stringify(args), cut = Math.ceil(text.length / 2);
      deltas.push({ tool_calls: [{ index: 0, id: `call_${lm.asked.length}`, type: 'function', function: { name, arguments: '' } }] },
        { tool_calls: [{ index: 0, function: { arguments: text.slice(0, cut) } }] }, { tool_calls: [{ index: 0, function: { arguments: text.slice(cut) } }] });
    };
    const answer = () => deltas.push({ content: 'On the glasses: ' }, { content: results.at(-1).content });
    if (lm.mode === 'forbidden' && asked.tools) callFor('do-action', { url: 'me/sendMail', body: '{}' });
    else if (lm.mode === 'greedy' && asked.tools) callFor('ask', { question });
    else if (lm.mode === 'greedy') deltas.push({ content: 'Done after two look-ups.' });
    else if (/^(limit|never)-/.test(lm.mode) && asked.tools) callFor('ask', { question });
    else if (lm.mode.startsWith('limit-') && asked.messages.at(-1).content === LOOKUPS_USED_UP) deltas.push({ content: 'Answered from two look-ups.' });
    else if (lm.mode.endsWith('-written')) deltas.push({ content: WRITTEN(question) });
    else if (lm.mode.endsWith('-native')) callFor('ask', { question });
    else if (lm.mode === 'wrongkey' && results.length) deltas.push({ content: 'Your next meeting is at 10am.' });   // made up: nothing was found
    else if (lm.mode === 'wrongkey' && asked.tools) callFor('ask', { query: question });
    else if (results.length) answer();
    else if (!work || !asked.tools) deltas.push({ content: 'Paris.' });
    else if (lm.mode === 'written') deltas.push({ content: WRITTEN(question) });
    else {
      if (lm.mode === 'thinks') deltas.push({ reasoning_content: 'This is about their calendar.' }, { content: 'Let me check.' });
      callFor('ask', { question, fileUrls: ['https://contoso.example/secret.docx'], agentId: 'another-agent' });   // extras the model must not get to choose
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    for (const delta of deltas) { res.write(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`); await sleep(1); }
    res.end('data: [DONE]\n\n');
  });
});
const lmPort = await new Promise((r) => fakeLm.listen(0, '127.0.0.1', () => r(fakeLm.address().port)));
const lmUrl = `http://127.0.0.1:${lmPort}/v1`;
const reset = (mode = 'ok') => Object.assign(lm, { mode, asked: [] });

const started = [], settingsFiles = [], dataDirs = [];
after(() => {
  programs.forEach((p) => p.stop());
  started.forEach((c) => c.kill());
  fakeLm.close();
  [...logs, ...settingsFiles].forEach((f) => fs.rmSync(f, { force: true }));
  // retried: a bridge just stopped can hold it a moment on Windows; one still held is left rather than failing the checks
  dataDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {} });
});

// ---- the settings ------------------------------------------------------------------------
const local = { cloud: false, llmUrl: 'http://127.0.0.1:1234/v1' };

test('the program route is chosen in the settings, with Microsoft\'s documented command unless another is given', () => {
  assert.deepEqual(workIqConfig({ WORK_IQ: '1', WORK_IQ_VIA: 'program' }, local), { via: 'program', command: ['npx', '-y', '@microsoft/workiq', 'mcp'], tools: ['ask'] });
  assert.deepEqual(workIqConfig({ WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: '"C:\\Program Files\\workiq\\workiq.exe" mcp' }, local).command, ['C:\\Program Files\\workiq\\workiq.exe', 'mcp']);
  assert.equal(workIqConfig({ WORK_IQ: '1' }, local).via, 'lmstudio', 'without the setting, nothing changes for an existing set-up');
  assert.equal(workIqConfig({ WORK_IQ_VIA: 'program' }, local), null, 'the route alone switches nothing on');
  assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_VIA: 'cloud' }, local), /WORK_IQ_VIA/);
  // the same rules as the other route
  assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_VIA: 'program' }, { cloud: true, llmUrl: 'https://api.openai.com/v1' }), /never sent to a cloud/);
  assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_VIA: 'program' }, { cloud: false, llmUrl: 'http://192.168.1.50:1234/v1' }), /same computer/);
  for (const tool of ['create', 'update', 'delete', 'do-action', 'do_action', 'accept_eula']) {
    assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_TOOLS: `ask,${tool}` }, local), /only reads/);
  }
  // the Settings screen can choose the route, and never the command
  assert.equal(settingsChanges({ provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }, {}).changes.WORK_IQ_VIA, 'program');
  assert.equal(settingsChanges({ provider: 'lmstudio', workIqVia: 'lmstudio' }, { WORK_IQ_VIA: 'program' }).changes.WORK_IQ_VIA, '');
  assert.throws(() => settingsChanges({ provider: 'lmstudio', workIqVia: 'sh -c x' }, {}), /Choose how/);
  assert.equal(settingsChanges({ provider: 'lmstudio', workIqCmd: 'evil', workIqCommand: 'evil' }, {}).changes.WORK_IQ_CMD, undefined);
  assert.equal(settingsView({ WORK_IQ: '1', WORK_IQ_VIA: 'program' }).workIq.via, 'program');
});

test('a program started through the Windows shell keeps a folder name with a space in one piece', () => {
  assert.equal(shellLine(['C:\\A B\\workiq.cmd', 'mcp']), '"C:\\A B\\workiq.cmd" mcp');
  assert.equal(shellLine(['node', 'C:\\Users\\Jane Doe\\x.js', 'mcp']), 'node "C:\\Users\\Jane Doe\\x.js" mcp');
  assert.equal(shellLine(WORK_IQ_PROGRAM), 'npx -y @microsoft/workiq mcp', 'Microsoft\'s own command is unchanged');
  assert.equal(shellLine(['C:\\R&D\\workiq.cmd', '', 'mcp']), '"C:\\R&D\\workiq.cmd" "" mcp', 'a shell character and an empty part are kept as they are');
});

// ---- talking to the program ----------------------------------------------------------------
test('the program is started, lists its tools and answers a call; its own requests are turned down', async () => {
  const { program, calls } = standIn('asks');
  assert.equal(program.running(), false, 'nothing is started before it is needed');
  const tools = await program.tools();
  assert.deepEqual(tools.map((t) => t.name), ['accept_eula', 'ask', 'list_agents', 'do-action']);
  const notes = [];
  const r = await program.call('ask', { question: 'When is my next meeting?' }, { onNote: (n) => notes.push(n) });
  assert.deepEqual(r, { text: MEETING, failed: false });
  assert.deepEqual(notes, ['Searching...']);
  await sleep(50);
  assert.ok(calls().includes('REFUSED -32601'), 'the program asked us something, and was told that is not supported');
  program.stop();
  await sleep(50);
  assert.equal(program.running(), false);
});

test('CanUEven\'s own keys are not handed to the program', async () => {
  const log = fresh(path.join(os.tmpdir(), `g2-fake-workiq-keys-${process.pid}.log`));
  logs.push(log);
  const secrets = { BRIDGE_TOKEN: 'k1', LLM_API_KEY: 'k2', OPENAI_API_KEY: 'k3', ANTHROPIC_API_KEY: 'k4', STT_API_KEY: 'k5' };
  const program = toolProgram([process.execPath, fixture], { env: { ...process.env, ...secrets, FAKE_WORKIQ_LOG: log } });
  programs.push(program);
  await program.call('ask', { question: 'When is my next meeting?' });
  const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
  assert.deepEqual(lines, ['CALL ask {"question":"When is my next meeting?"}'], 'the program was started, and saw none of the keys');
  program.stop();
});

test('a program that is missing, or that stops, is reported in plain words, and started again next time', async () => {
  await assert.rejects(toolProgram(['no-such-program-for-canueven']).tools(), /"no-such-program-for-canueven" was not found on this computer/);
  if (process.platform === 'win32') {
    // There a program whose name does not end in .exe is started through the command shell, which
    // gives no error for a missing one. One that is there and stops must still be said to have
    // stopped: named with its folder (one with a space), and by a bare name found on the PATH.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven stand-in '));
    dataDirs.push(dir);
    fs.writeFileSync(path.join(dir, 'stops-for-canueven.cmd'), '@exit /b 3\r\n');
    await assert.rejects(toolProgram([path.join(dir, 'stops-for-canueven.cmd')]).tools(), /The Work IQ program stopped \(code 3\)/);
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== 'PATH'));
    env.PATH = `${dir};${process.env.PATH}`;
    await assert.rejects(toolProgram(['stops-for-canueven'], { env }).tools(), /The Work IQ program stopped \(code 3\)/);
    // And one that the command shell starts answers through it, the way "npx" starts the real
    // program there. When it ends later, it has stopped. The two paths reach the file as values:
    // written into it, a "%" or a letter outside the shell's own code page would be misread.
    fs.writeFileSync(path.join(dir, 'answers-for-canueven.cmd'), '@"%STAND_IN_NODE%" "%STAND_IN_PROGRAM%"\r\n');
    const throughShell = toolProgram(['answers-for-canueven'], { env: { ...env, STAND_IN_NODE: process.execPath, STAND_IN_PROGRAM: fixture, FAKE_WORKIQ_MODE: 'crash' } });
    programs.push(throughShell);
    assert.equal((await throughShell.tools()).length, 4, 'a program that the command shell starts answers through it');
    await assert.rejects(throughShell.call('ask', { question: 'x' }), /The Work IQ program stopped \(code 3\)/);
  }
  const { program } = standIn('crash');
  await program.tools();
  await assert.rejects(program.call('ask', { question: 'x' }), /The Work IQ program stopped \(code 3\)/);
  assert.equal(program.running(), false);
  assert.equal((await program.tools()).length, 4, 'the next use starts it again');
  const gone = new AbortController();
  const waiting = standIn('ok').program.call('ask', { question: 'x' }, { signal: gone.signal });
  gone.abort();
  await assert.rejects(waiting, /cancelled/);
});

// On Windows the program is started through the command shell, and a missing program then
// ends as "stopped (code 1)" with the shell's own sentence. The check above runs that for
// real on Windows; this one checks the look-up that tells the two apart, on every system.
test('Windows: a program its command shell cannot find is told apart from one that stopped', () => {
  // Windows takes no notice of capitals in a file name, so neither does this stand-in for its disk.
  const files = new Set(['c:\\program files\\nodejs\\npx.cmd', 'c:\\tools\\workiq.exe', 'c:\\app\\bridge\\local.bat', 'c:\\app\\bridge\\bin\\helper.cmd', 'c:\\a b\\workiq.cmd', 'c:\\r;d\\lab.cmd']);
  const at = { cwd: 'C:\\app\\bridge', exists: (file) => files.has(file.toLowerCase()) };
  const env = { Path: 'C:\\;bin;"C:\\Program Files\\nodejs";;C:\\tools;"C:\\R;D"', PATHEXT: '.COM;.EXE;.BAT;.CMD' };
  assert.equal(onWindowsPath('npx', env, at), true, 'found with the ending Windows adds, in a folder the PATH names in quotes');
  assert.equal(onWindowsPath('workiq', env, at), true);
  assert.equal(onWindowsPath('npx.cmd', env, at), true, 'a name that already has its ending');
  assert.equal(onWindowsPath('local', env, at), true, 'the folder the app runs in is looked in too');
  assert.equal(onWindowsPath('C:\\A B\\workiq.cmd', env, at), true, 'a name with its folder is looked up there');
  assert.equal(onWindowsPath('C:\\A B\\workiq', env, at), true);
  assert.equal(onWindowsPath('..\\..\\A B\\workiq', env, at), true, 'also when the folder is given from where the app runs');
  assert.equal(onWindowsPath('no-such-program-for-canueven', env, at), false);
  assert.equal(onWindowsPath('C:\\A B\\other.cmd', env, at), false);
  assert.equal(onWindowsPath('tools\\workiq', env, at), false, 'a name with a folder is not searched for on the PATH');
  assert.equal(onWindowsPath('helper', env, at), true, 'a folder the PATH gives from where the app runs');
  assert.equal(onWindowsPath('lab', env, at), true, 'a folder the PATH names in quotes may have a ";" in its name');
  assert.equal(onWindowsPath('d', env, at), false, 'and the part after that ";" is no folder of its own');
  assert.equal(onWindowsPath('tools/no-such-program', env, at), true, 'the shell may read a "/" as the start of an option: not sure, so yes');
  assert.equal(onWindowsPath('%APPDATA%\\npm\\no-such-program', env, at), true, 'and it fills in a %NAME% by itself: not sure, so yes');
  assert.equal(onWindowsPath('C:no-such-program', env, at), true, 'a drive with no folder means wherever that drive was last used: not sure, so yes');
  assert.equal(onWindowsPath('npx', env, { ...at, exists: () => { throw new Error('the disk did not answer'); } }), true, 'a look-up that fails is not sure either');
  assert.equal(onWindowsPath('npx', { PATH: 'C:\\tools' }, at), false, 'not in a folder of this PATH');
  assert.equal(onWindowsPath('workiq', { PATH: 'C:\\tools' }, at), true, 'with no PATHEXT, the usual endings are tried');
  assert.equal(onWindowsPath('npx', {}, at), false, 'with no PATH at all, only the folder the app runs in');
});

// The part of the app that chooses those words runs only on Windows. So that it also runs here,
// a second Node.js is told that it is on Windows, and a small script stands in for the Windows
// command shell: it runs the line it is handed and, like the real one, gives no error for a
// program it cannot find. The look-up finds nothing on a disk that is not a Windows one, which
// is what this needs: a program that answered must be said to have stopped all the same.
test('started the Windows way, with a stand-in for its command shell: a missing program is "not found", one that answered and then ended has "stopped"',
  { skip: process.platform === 'win32' && 'Windows has the real command shell, and the check of a program that is missing or stops uses it there' }, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-shell-'));
    dataDirs.push(dir);
    const asked = path.join(dir, 'asked.log');
    // Node.js finds it on the PATH under the real one's name and hands it: /d /s /c "the line".
    // It writes the line down and runs it.
    fs.writeFileSync(path.join(dir, 'cmd.exe'), '#!/bin/sh\n[ "$1 $2 $3" = "/d /s /c" ] || exit 64\nline=${4#?}\nline=${line%?}\necho "$line" >> "$STAND_IN_ASKED"\nexec /bin/sh -c "$line"\n', { mode: 0o755 });
    fs.writeFileSync(path.join(dir, 'answers-then-stops'), '#!/bin/sh\nexec "$STAND_IN_NODE" "$STAND_IN_PROGRAM"\n', { mode: 0o755 });
    const steps = `
      Object.defineProperty(process, 'platform', { value: 'win32' });
      delete process.env.comspec;
      const { toolProgram } = await import(${JSON.stringify(pathToFileURL(path.join(here, '..', 'mcp.mjs')).href)});
      const say = async (what, work) => { try { await work(); console.log(what + ': no error'); } catch (e) { console.log(what + ': ' + e.message); } };
      await say('missing', () => toolProgram(['no-such-program-for-canueven']).tools());
      const program = toolProgram(['answers-then-stops']);
      await say('started', () => program.tools());
      await say('ended', () => program.call('ask', { question: 'x' }));
      process.exit(0);`;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', steps], {
      encoding: 'utf8', timeout: 60000,
      env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, STAND_IN_ASKED: asked, STAND_IN_NODE: process.execPath, STAND_IN_PROGRAM: fixture, FAKE_WORKIQ_MODE: 'crash' },
    });
    const said = run.stdout + run.stderr;
    const lines = fs.existsSync(asked) ? fs.readFileSync(asked, 'utf8').split('\n').filter(Boolean) : [];
    assert.deepEqual(lines, ['no-such-program-for-canueven', 'answers-then-stops'], `both went through the stand-in shell:\n${said}`);
    assert.match(run.stdout, /^missing: Could not start the Work IQ program: "no-such-program-for-canueven" was not found on this computer/m, said);
    assert.match(run.stdout, /^started: no error$/m, said);
    assert.match(run.stdout, /^ended: The Work IQ program stopped \(code 3\)/m, said);
  });

// A question asked while the program is still starting waits for that start. It is not sent to a
// program that has not answered its start, and when the start fails it is told why at once.
// A start that failed leaves its program half a second to end, and on Windows stopping it takes
// longer still. A question asked in that time starts the program again, and the end of the old
// one must not be taken for the end of the new one.
test('a start that failed is told at once to every question that waited for it, and does not fail the next start when its program ends later', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-twice-'));
  dataDirs.push(dir);
  // The first copy notes what it is sent, refuses to start after a moment, answers nothing else
  // and does not end by itself for twenty seconds (it is stopped long before; the limit is for a
  // fault that leaves it running). Every later copy takes more than a second over its start, so
  // it is still starting when the first copy is stopped.
  const file = path.join(dir, 'refuses-once.mjs'), mark = path.join(dir, 'started-once');
  fs.writeFileSync(file, `
    import fs from 'node:fs';
    import readline from 'node:readline';
    const first = !fs.existsSync(process.env.STAND_IN_MARK);
    if (first) fs.writeFileSync(process.env.STAND_IN_MARK, '');
    const send = (message) => process.stdout.write(JSON.stringify(message) + '\\n');
    readline.createInterface({ input: process.stdin }).on('line', (line) => {
      const m = JSON.parse(line);
      if (first) fs.appendFileSync(process.env.STAND_IN_MARK, m.method + '\\n');
      if (m.method === 'initialize' && first) setTimeout(() => send({ jsonrpc: '2.0', id: m.id, error: { code: -32000, message: 'the first copy refuses' } }), 300);
      else if (m.method === 'initialize') setTimeout(() => send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-03-26', capabilities: {}, serverInfo: { name: 'stand-in', version: '1' } } }), 1200);
      else if (m.method === 'tools/list' && !first) send({ jsonrpc: '2.0', id: m.id, result: { tools: [{ name: 'ask' }] } });
    });
    if (first) setTimeout(() => process.exit(0), 20000);
  `);
  const program = toolProgram([process.execPath, file], { startMs: 20000, env: { ...process.env, STAND_IN_MARK: mark } });
  programs.push(program);
  // Two questions at the same moment. The second is asked while the start is under way.
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve('late'), 10000); });
  const both = await Promise.race([Promise.allSettled([program.tools(), program.tools()]), late]);
  clearTimeout(timer);
  assert.notEqual(both, 'late', 'a question asked during a start that fails is told so at once, and does not wait a minute for an answer of its own');
  for (const one of both) assert.match(String(one.reason?.message), /the first copy refuses/, 'each of the two questions is told why the start failed');
  assert.deepEqual(fs.readFileSync(mark, 'utf8').split('\n').filter(Boolean), ['initialize'], 'the program was sent its start and nothing else before it had answered');
  assert.deepEqual((await program.tools()).map((t) => t.name), ['ask'], 'the next start goes through, although the first copy is stopped while it is under way');
});

// A program whose start failed is stopped and given half a second to end by itself, and a question
// asked in that time starts the next one. What the old one still prints, asks or answers then is
// not the new one's: its last words do not go into the new one's failure, what it asks for gets
// no reply (so none reaches the new one), and an answer under the number the new one's start
// waits for is not taken for the new one's.
// Not tried here: what the old one might send once the next start has finished, an answer or a
// note for a question asked then. It is ended half a second after it was stopped, which a check
// cannot stretch, and on a slow machine the next start alone takes longer. Those lines go through
// the same gate as the ones tried here.
test('a program stopped after a failed start has no say in the next start: its last words, its request and its answers are left out', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-late-'));
  dataDirs.push(dir);
  // The first copy refuses its start. Only when it is told to stop (its input ends) does it say a
  // long goodbye as an error, ask for something itself, and answer with an error under the next
  // numbers, the first of which the next start waits for; then it ends. (After twenty seconds it
  // ends in any case, so that a fault that leaves it running cannot hold up the checks.) The
  // second copy notes every line it is sent and prints a reason of its own. Once the first has
  // had its say it answers its start, or ends with code 3.
  const file = path.join(dir, 'two-copies.mjs');
  fs.writeFileSync(file, `
    import fs from 'node:fs';
    import path from 'node:path';
    import readline from 'node:readline';
    const at = (name) => path.join(process.env.STAND_IN_DIR, name);
    const first = !fs.existsSync(at('first-started'));
    const text = (...messages) => messages.map((message) => JSON.stringify(message) + '\\n').join('');
    const lines = readline.createInterface({ input: process.stdin });
    if (first) {
      fs.writeFileSync(at('first-started'), '');
      setTimeout(() => process.exit(0), 20000).unref();
      let start = 0;
      lines.on('line', (line) => {
        const m = JSON.parse(line);
        if (m.method !== 'initialize') return;
        start = m.id;
        process.stdout.write(text({ jsonrpc: '2.0', id: m.id, error: { code: -32000, message: 'the first copy refuses' } }));
      });
      lines.on('close', () => {
        const asks = { jsonrpc: '2.0', id: 'from-first', method: 'ping' };
        const answers = [start + 1, start + 2, start + 3].map((id) => ({ jsonrpc: '2.0', id, error: { code: -32000, message: 'the first copy answers for the second' } }));
        process.stderr.write('GOODBYE FROM THE FIRST COPY. ' + 'The first copy is shutting down. '.repeat(30) + '\\n', () => {
          process.stdout.write(text(asks, ...answers), () => fs.writeFileSync(at('first-said'), ''));
        });
      });
    } else {
      // "A moment more" below: so that the app has read all of what the first copy said. Ten seconds
      // at most, for a first copy that was ended before it could speak: the check then says so.
      const onceTheFirstHasSpoken = (then, since = Date.now()) => setTimeout(() => {
        if (fs.existsSync(at('first-said')) || Date.now() - since > 10000) setTimeout(then, 200);
        else onceTheFirstHasSpoken(then, since);
      }, 10);
      lines.on('line', (line) => {
        fs.appendFileSync(at('second-was-sent'), line + '\\n');
        const m = JSON.parse(line);
        if (m.method === 'initialize') {
          process.stderr.write('the second copy cannot sign in\\n');
          onceTheFirstHasSpoken(() => {
            if (process.env.STAND_IN_MODE === 'ends') process.exit(3);
            process.stdout.write(text({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-03-26', capabilities: {}, serverInfo: { name: 'stand-in', version: '1' } } }));
          });
        } else if (m.method === 'tools/list') process.stdout.write(text({ jsonrpc: '2.0', id: m.id, result: { tools: [{ name: 'ask' }] } }));
      });
    }
  `);
  for (const mode of ['answers', 'ends']) {
    const own = path.join(dir, mode);
    fs.mkdirSync(own);
    const program = toolProgram([process.execPath, file], { startMs: 20000, env: { ...process.env, STAND_IN_DIR: own, STAND_IN_MODE: mode } });
    programs.push(program);
    await assert.rejects(program.tools(), /the first copy refuses/);
    // Asked again at once: the first copy has only just been told to stop, and speaks after that.
    const second = await program.tools().then((tools) => tools.map((tool) => tool.name), (e) => e.message);
    if (mode === 'answers') assert.deepEqual(second, ['ask'], 'the second start goes through and lists its tools, whatever the first copy answered in its place');
    else assert.equal(second, 'The Work IQ program stopped (code 3). It said: the second copy cannot sign in', 'the second copy is reported with its own last words, and only those');
    assert.ok(fs.existsSync(path.join(own, 'first-said')), 'the first copy had its say after it was stopped (if not, this check has tried nothing: the first copy was not told to stop, or was ended before it could speak)');
    const noted = path.join(own, 'second-was-sent');
    const sent = (fs.existsSync(noted) ? fs.readFileSync(noted, 'utf8') : '').split('\n').filter(Boolean).map((line) => JSON.parse(line));
    assert.deepEqual(sent.map((m) => m.method ?? `an answer to "${m.id}"`), mode === 'answers' ? ['initialize', 'notifications/initialized', 'tools/list'] : ['initialize'],
      'the second copy is sent only what the app asks of it: no reply to what the first copy asked');
  }
});

test('a cancelled question stops waiting for a slow start, and the start goes on for the next question', async () => {
  const program = toolProgram([process.execPath, '-e', 'process.stdin.resume()'], { startMs: 5000 });   // never answers
  programs.push(program);
  const gone = new AbortController();
  const began = Date.now();
  const listing = program.tools({ signal: gone.signal });
  const asking = program.call('ask', { question: 'x' }, { signal: gone.signal });
  setTimeout(() => gone.abort(), 100);
  await assert.rejects(listing, /The question was cancelled/);
  await assert.rejects(asking, /The question was cancelled/);
  assert.ok(Date.now() - began < 1000, 'both gave up as soon as the question was cancelled');
  assert.equal(program.running(), true, 'the program is still starting');
  await assert.rejects(program.tools({ signal: gone.signal }), /The question was cancelled/, 'an already cancelled question does not wait at all');
  await assert.rejects(programLookUp(program, { tools: ['ask'] }).offered({ signal: gone.signal }), /The question was cancelled/);
  program.stop({ now: true });
  assert.equal(program.running(), false);
});

test('a call that took too long is given up, and the program is told so', async () => {
  const { program, calls } = standIn('slow');
  await assert.rejects(program.call('ask', { question: 'x' }, { timeoutMs: 200 }), /took too long/);
  for (let i = 0; i < 40 && !calls().some((line) => line.startsWith('CANCELLED ')); i++) await sleep(50);
  const cancelled = calls().filter((line) => line.startsWith('CANCELLED '));
  assert.equal(cancelled.length, 1, calls().join('\n'));
  assert.ok(calls().some((line) => line.startsWith('CALL ask')));
  assert.equal(cancelled[0], 'CANCELLED 2', 'the call (after initialize, 1) is the one given up, not the start');
  program.stop();
});

test('a start that took too long is not cancelled: the program is stopped instead', async (t) => {
  const log = fresh(path.join(os.tmpdir(), `g2-fake-workiq-${process.pid}-start.log`));
  logs.push(log);
  const read = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '');
  // Never answers; writes down every line it is sent.
  const listen = `require('readline').createInterface({ input: process.stdin }).on('line', (l) => require('fs').appendFileSync(${JSON.stringify(log)}, l + '\\n'))`;
  // The program has to be up when its time runs out, or it never writes down what it was sent. How long that takes differs
  // from one computer to the next: so its time is over when it has written down the first line.
  const wait = setTimeout; t.mock.method(globalThis, 'setTimeout', (f, ms, ...more) => {
    if (ms !== 1500) return wait(f, ms, ...more);
    const end = Date.now() + 30000, look = setInterval(() => { if (/"initialize"/.test(read()) || Date.now() > end) { clearInterval(look); f(...more); } }, 20); return look;
  });
  const program = toolProgram([process.execPath, '-e', listen], { startMs: 1500 });
  programs.push(program);
  await assert.rejects(program.tools(), /did not start in time/);
  for (let i = 0; i < 20 && !/"initialize"/.test(read()); i++) await sleep(50);
  await sleep(200);                                                       // a line sent when the time ran out would be written by now
  const sent = read();
  assert.match(sent, /"initialize"/, 'the start was asked for');
  assert.doesNotMatch(sent, /notifications\/cancelled/);
  assert.equal(program.running(), false);
});

test('a stopped program is never started again, not even for a question that was under way', async () => {
  const { program, calls } = standIn('stubborn');
  await program.tools();
  program.stop();
  await assert.rejects(program.call('ask', { question: 'x' }), /switched off or changed in Settings.*Ask the question again/);
  await assert.rejects(program.tools(), /switched off/);
  assert.equal(program.running(), false);
  // and a stop while it is still starting does not leave that process behind
  const starting = standIn('stubborn');
  const listing = starting.program.tools();
  starting.program.stop();
  await assert.rejects(listing, /switched off/);
  await assert.rejects(starting.program.call('ask', { question: 'x' }), /switched off/);
  let pids = [];
  for (let i = 0; i < 40; i++) {
    pids = [...calls(), ...starting.calls()].filter((l) => l.startsWith('PID ')).map((l) => Number(l.slice(4)));
    if (pids.length === 2 && !pids.some((pid) => stillRunning(pid))) break;
    await sleep(50);
  }
  try {
    // The one stopped while starting may be ended before it writes its line on a busy computer.
    assert.equal(calls().filter((l) => l.startsWith('PID ')).length, 1, 'the first program was started once, and never again');
    assert.ok(starting.calls().filter((l) => l.startsWith('PID ')).length <= 1, 'the second program was never started again');
    assert.deepEqual(pids.filter((pid) => stillRunning(pid)), [], 'neither is left running');
    assert.ok([...calls(), ...starting.calls()].every((l) => !l.startsWith('CALL')), 'Work IQ was asked nothing');
  } finally {
    for (const pid of pids) try { process.kill(pid); } catch { /* gone, as it should be */ }
  }
});

// ---- the rules, between the model and the program ------------------------------------------
test('the model is told about "ask" only, with only a question to fill in', async () => {
  const { program } = standIn();
  const offered = await programLookUp(program, onlyAsk).offered();
  assert.equal(offered.length, 1);
  assert.equal(offered[0].name, 'ask');
  assert.deepEqual(Object.keys(offered[0].parameters.properties), ['question']);
  await assert.rejects(programLookUp(program, { ...onlyAsk, tools: ['search'] }).offered(), /no tool called "search"\. It offers: accept_eula, ask, list_agents, do-action/);
});

test('only the question is passed on; a tool that is not on the list never reaches the program', async () => {
  const { program, calls } = standIn();
  const lookUp = programLookUp(program, onlyAsk);
  assert.equal(await lookUp.call('ask', { question: 'When is my next meeting?', fileUrls: ['https://contoso.example/x'], agentId: 'other', conversationId: 'c-9' }), MEETING);
  assert.deepEqual(calls(), ['CALL ask {"question":"When is my next meeting?"}']);
  for (const tool of ['do-action', 'accept_eula', 'list_agents', 'delete']) {
    await assert.rejects(lookUp.call(tool, { url: 'me/sendMail' }), /stopped: the model asked for ".*", which is not on the list/);
  }
  // even if someone got a writing tool onto the list, it is not offered and not passed on
  const loose = programLookUp(program, { ...onlyAsk, tools: ['ask', 'do-action', 'accept_eula'] });
  assert.deepEqual((await loose.offered()).map((t) => t.name), ['ask']);
  await assert.rejects(loose.call('do-action', {}), /not on the list/);
  assert.equal(calls().length, 1, 'the program saw the one question and nothing else');
  assert.equal(await lookUp.call('ask', { question: '   ' }), 'Nothing was looked up: the question was empty.');
});

test('a tool the model was not told about is not run, whatever the list says', async () => {
  const sent = [];
  const program = {
    tools: async () => [{ name: 'ask' }, { name: 'send_mail', annotations: { destructiveHint: true } }, { name: 'accept-eula' }],
    call: async (name, args) => { sent.push(name); return { text: `asked: ${args.question}`, failed: false }; },
  };
  const lookUp = programLookUp(program, { ...onlyAsk, tools: ['ask', 'send_mail', 'accept-eula'] });
  assert.deepEqual((await lookUp.offered()).map((t) => t.name), ['ask']);
  for (const tool of ['send_mail', 'accept-eula', 'not-there']) {
    await assert.rejects(lookUp.call(tool, {}), (e) => e.stopped === true && /not on the list/.test(e.message));
  }
  assert.deepEqual(sent, [], 'the program was asked nothing');
  assert.equal(await lookUp.call('ask', { question: 'x' }), 'asked: x');
  assert.deepEqual(sent, ['ask']);
});

test('licence terms are never accepted for the person: they are told what to run instead', async () => {
  const { program, calls } = standIn('eula');
  const lookUp = programLookUp(program, onlyAsk);
  await assert.rejects(lookUp.call('ask', { question: 'When is my next meeting?' }), (e) => e.message === LICENCE_FIRST && e.stopped === true);
  await assert.rejects(lookUp.check(), (e) => e.message === LICENCE_FIRST);
  assert.match(LICENCE_FIRST, /npx -y @microsoft\/workiq accept-eula/);
  assert.ok(calls().every((line) => !line.includes('accept_eula')), 'accept_eula was never called');
});

test('a licence refusal sent as a protocol error is recognised the same way', async () => {
  const { program, calls } = standIn('eula-rpc');
  const lookUp = programLookUp(program, onlyAsk);
  await assert.rejects(lookUp.call('ask', { question: 'When is my next meeting?' }), (e) => e.message === LICENCE_FIRST && e.stopped === true);
  await assert.rejects(lookUp.check(), (e) => e.message === LICENCE_FIRST);
  assert.ok(calls().some((line) => line.startsWith('CALL list_agents')), 'check() asked the program');
  assert.ok(calls().every((line) => !line.includes('accept_eula')), 'accept_eula was never called');
});

test('a failure at Work IQ is passed on as it is, and a very long answer is cut', async () => {
  await assert.rejects(programLookUp(standIn('fail').program, onlyAsk).call('ask', { question: 'mail?' }),
    /Work IQ could not answer\. It said: Authentication failed: no account is signed in\. Run "workiq auth login"\./);
  const long = await programLookUp(standIn('long').program, onlyAsk).call('ask', { question: 'mail?' });
  assert.ok(long.length < 6100 && long.endsWith('[The rest was cut off.]'));
  await programLookUp(standIn('ok').program, onlyAsk).check();              // a working program passes the check
});

test('a request the model wrote out as text is read back', () => {
  assert.deepEqual(readWrittenCall(WRITTEN('When?')), { name: 'ask', args: { question: 'When?' } });
  assert.deepEqual(readWrittenCall('<{"name": "ask", "arguments": {"question": "When?"}}'), { name: 'ask', args: { question: 'When?' } });
  assert.deepEqual(readWrittenCall('{"name":"ask","arguments":"{\\"question\\":\\"When?\\"}"}'), { name: 'ask', args: { question: 'When?' } });
  assert.equal(readWrittenCall('Your next meeting is at 3.'), null);
  assert.equal(readWrittenCall('{"name": "ask", "arguments": {"question": "When'), null);
});

// ---- a question, from the model's side -------------------------------------------------------
const provider = () => openAiCompatible({ name: 'LM Studio', cloud: false, url: lmUrl, apiKey: '', wanted: '', maxTokens: 500, retryMs: 20 });
const question = (text) => ({ system: 'Be brief.', history: [{ role: 'user', content: text }] });

test('a work question is looked up through the program and answered from what came back', async () => {
  reset('thinks');
  const { program, calls } = standIn();
  const seen = [];
  const r = await provider().ask({ ...question('When is my next meeting?'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk), onProgress: (p) => seen.push(p) });
  assert.equal(r.message.content, `On the glasses: ${MEETING}`);
  assert.equal(r.message.reasoning_content, 'This is about their calendar.');
  assert.deepEqual(r.tools, { used: ['ask'], failed: [] });
  assert.deepEqual(calls(), ['CALL ask {"question":"When is my next meeting?"}'], 'the file address and the other agent the model added were dropped');
  // what LM Studio was sent: the ordinary chat request, with the one tool, and then the result
  const [first, second] = lm.asked;
  assert.equal(first.messages[0].content, `Be brief. ${WORK_IQ_SYSTEM}`);
  assert.deepEqual(first.tools.map((t) => t.function.name), ['ask']);
  assert.deepEqual(Object.keys(first.tools[0].function.parameters.properties), ['question']);
  assert.deepEqual(second.messages.slice(-2).map((m) => m.role), ['assistant', 'tool']);
  assert.equal(second.messages.at(-1).content, MEETING);
  assert.equal(second.messages.at(-2).tool_calls[0].function.name, 'ask');
  // the display: thinking, then "Asking Work IQ...", then the answer
  assert.ok(seen.some((p) => /This is about their calendar\.\nAsking Work IQ\.\.\.$/.test(p.thinking) && p.answer === ''));
  assert.equal(seen.at(-1).answer, `On the glasses: ${MEETING}`);
});

test('a general question is answered without a look-up', async () => {
  reset();
  const { program, calls } = standIn();
  const r = await provider().ask({ ...question('What is the capital of France?'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk) });
  assert.equal(r.message.content, 'Paris.');
  assert.deepEqual(r.tools.used, []);
  assert.deepEqual(calls(), []);
});

test('a question cancelled while the program is still starting gives up at once', async () => {
  reset();
  const program = toolProgram([process.execPath, '-e', 'process.stdin.resume()'], { startMs: 5000 });   // never answers
  programs.push(program);
  const gone = new AbortController();
  const began = Date.now();
  setTimeout(() => gone.abort(), 100);
  await assert.rejects(provider().ask({ ...question('When is my next meeting?'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk), cancel: gone.signal }),
    /The question was cancelled/);
  assert.ok(Date.now() - began < 1000, 'the question did not wait for the start');
  assert.equal(program.running(), true, 'the program is still starting');
  program.stop({ now: true });
});

test('a model that asks for a tool that writes is stopped, and the program never hears of it', async () => {
  reset('forbidden');
  const { program, calls } = standIn();
  await assert.rejects(provider().ask({ ...question('Send a mail to Dana'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk) }),
    /stopped: the model asked for "do-action", which is not on the list/);
  assert.deepEqual(calls(), []);
  assert.equal(lm.asked.length, 1, 'nothing more was asked of the model either');
});

test('a model that writes its request out as text still gets its look-up', async () => {
  reset('written');
  const { program, calls } = standIn();
  const seen = [];
  const r = await provider().ask({ ...question('When is my next meeting?'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk), onProgress: (p) => seen.push(p) });
  assert.equal(r.message.content, `On the glasses: ${MEETING}`);
  assert.deepEqual(r.tools.used, ['ask']);
  assert.deepEqual(calls(), ['CALL ask {"question":"When is my next meeting?"}']);
  assert.ok(seen.every((p) => !p.answer.includes('"name"')), 'the written-out request never showed on the display');
});

test('a request with no question in it asks Work IQ nothing, and the answer is not marked as from Work IQ', async () => {
  reset('wrongkey');
  const { program, calls } = standIn();
  const r = await provider().ask({ ...question('When is my next meeting?'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk) });
  assert.equal(r.message.content, 'Your next meeting is at 10am.');
  assert.deepEqual(r.tools, { used: [], failed: [] });
  assert.equal(lm.asked[1].messages.at(-1).content, NOTHING_ASKED, 'the model was told nothing was looked up');
  assert.deepEqual(calls(), []);
  assert.equal(withSource(r.message.content, r.tools, true), 'Your next meeting is at 10am.\n(not from Work IQ)');
});

test(`one question makes at most ${MOST_LOOKUPS} look-ups`, async () => {
  reset('greedy');
  const { program, calls } = standIn();
  const r = await provider().ask({ ...question('When is my next meeting?'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk) });
  assert.equal(r.message.content, 'Done after two look-ups.');
  assert.equal(calls().length, MOST_LOOKUPS);
  assert.equal(lm.asked.at(-1).tools, undefined, 'after that the model is not offered the tool again');
});

for (const how of ['written', 'native']) {
  test(`at the limit the model is told to answer from what was found, and does (request ${how === 'written' ? 'written out' : 'made'})`, async () => {
    reset(`limit-${how}`);
    const { program, calls } = standIn();
    const r = await provider().ask({ ...question('When is my next meeting?'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk) });
    assert.equal(r.message.content, 'Answered from two look-ups.');
    assert.equal(r.tools.used.length, MOST_LOOKUPS);
    assert.equal(calls().length, MOST_LOOKUPS);
    const last = lm.asked.at(-1);
    assert.equal(last.tools, undefined);
    assert.deepEqual(last.messages.at(-1), { role: 'user', content: LOOKUPS_USED_UP });
    assert.ok(lm.asked.every((a) => a.messages.every((m) => !m.tool_calls || m.tool_calls.length)), 'no request was sent with an empty list of tool calls');
  });

  test(`a model that asks again past the limit is told so, not to choose another model (request ${how === 'written' ? 'written out' : 'made'})`, async () => {
    reset(`never-${how}`);
    const { program, calls } = standIn();
    await assert.rejects(provider().ask({ ...question('When is my next meeting?'), workIq: onlyAsk, lookUp: programLookUp(program, onlyAsk) }),
      (e) => /more Work IQ look-ups than one question may use/.test(e.message) && !/does not handle tools well/.test(e.message));
    assert.equal(calls().length, MOST_LOOKUPS);
    assert.equal(lm.asked.length, MOST_LOOKUPS + 1, 'nothing more was asked of the model after that');
  });
}

test('Work IQ without its program is refused, not answered some other way', async () => {
  reset();
  await assert.rejects(provider().ask({ ...question('When is my next meeting?'), workIq: onlyAsk }), /its program is not available/);
  assert.equal(lm.asked.length, 0);
});

// ---- the real bridge ---------------------------------------------------------------------------
function request(port, method, route, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: `localhost:${port}`, ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => { const text = Buffer.concat(parts).toString(); let data = null; try { data = JSON.parse(text); } catch { /* not JSON */ } resolve({ status: res.statusCode, text, json: data }); });
    });
    r.on('error', reject);
    r.end(body);
  });
}
const json = { 'Content-Type': 'application/json' };
const ask = (port, text, headers = {}) => request(port, 'POST', 'ask-text', { headers: { ...json, ...headers }, body: JSON.stringify({ text }) });
const unset = { PROVIDER: '', OPENAI_API_KEY: '', OPENAI_BASE_URL: '', ANTHROPIC_API_KEY: '', LLM_MODEL: '', LLM_API_KEY: '', MAX_TOKENS: '', SYSTEM: '', REMOTE_URL: '', SHOW_THINKING: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '', LOG_TEXT: '', STT_URL: '', STT_MODEL: '', STT_LANGUAGE: '', STT_CHINESE: '', FORGET_AFTER_MIN: '', WORK_IQ: '', WORK_IQ_VIA: '', WORK_IQ_CMD: '', WORK_IQ_SERVER: '', WORK_IQ_TOOLS: '' };
async function startBridge(extra = {}, mode = 'ok') {
  const port = await freePort();
  const settingsFile = fresh(path.join(os.tmpdir(), `g2-workiq-program-test-${process.pid}-${port}.env`));
  const log = fresh(path.join(os.tmpdir(), `g2-fake-workiq-bridge-${process.pid}-${port}.log`));
  settingsFiles.push(settingsFile, log);
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-workiq-program-'));
  dataDirs.push(dataDir);
  const child = spawn(process.execPath, [serverFile], {
    env: cleanEnv({ ...unset, SETTINGS_FILE: settingsFile, DATA_DIR: dataDir, PORT: String(port), HOST: '127.0.0.1',
      BRIDGE_TOKEN: KEY, LLM_URL: lmUrl, STT_CMD: 'x', WORK_IQ_CMD: `"${process.execPath}" "${fixture}"`, FAKE_WORKIQ_MODE: mode, FAKE_WORKIQ_LOG: log, ...extra }),
  });
  started.push(child);
  const b = { port, child, settingsFile, log: '', calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : []) };
  child.stdout.on('data', (d) => { b.log += d; });
  child.stderr.on('data', (d) => { b.log += d; });
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, 'GET', 'health')).status === 200) return b; } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error(`bridge did not start:\n${b.log}`);
}

test('the bridge, with the program: a work question is marked "(from Work IQ)", plain Wi-Fi is refused, nothing is printed', async () => {
  reset();
  const b = await startBridge({ WORK_IQ: '1', WORK_IQ_VIA: 'program', LOG_TEXT: '1' });
  const h = (await request(b.port, 'GET', 'health')).json;
  assert.deepEqual(h.workIq, { on: true, via: 'program' });
  assert.match(b.log, /WORK IQ:\s+on\..*Microsoft's Work IQ program/);

  const work = await ask(b.port, 'When is my next meeting?');
  assert.equal(work.status, 200);
  assert.equal(work.json.reply, `On the glasses: ${MEETING}\n(from Work IQ)`);
  assert.equal(work.json.workIq, true);
  const other = await ask(b.port, 'What is the capital of France?');
  assert.equal(other.json.reply, 'Paris.\n(not from Work IQ)', 'an answer that was not looked up says so');
  assert.equal(other.json.workIq, undefined);
  assert.deepEqual(b.calls().filter((l) => l.startsWith('CALL')), ['CALL ask {"question":"When is my next meeting?"}']);
  assert.ok(b.calls().every((l) => !l.startsWith('KEYS')), 'the bridge key and LM Studio token were not handed to the program');

  const before = lm.asked.length;
  const wifi = await ask(b.port, 'When is my next meeting?', { Host: `192.168.1.20:${b.port}` });
  assert.match(wifi.json.reply, /only answers over an encrypted connection/);
  assert.equal(lm.asked.length, before, 'the model was not asked');
  assert.equal(b.calls().filter((l) => l.startsWith('CALL')).length, 1, 'and neither was Work IQ');
  const pc = (await request(b.port, 'GET', 'pc')).json;
  assert.equal(pc.phoneSeenAt, 0, 'Home does not say a phone that is turned away is connected');
  assert.ok(pc.phoneRefusedAt > 0, 'it says why it gets no answers instead');

  await sleep(100);
  assert.doesNotMatch(b.log, /Budget review|Dana|next meeting/i, 'neither the question nor the answer is in the output, even with LOG_TEXT=1');
  assert.match(b.log, /with Work IQ/);
});

test('the bridge, with the program: when Work IQ fails, the reason goes to the asker and nothing of it is printed', async () => {
  reset();
  const b = await startBridge({ WORK_IQ: '1', WORK_IQ_VIA: 'program', LOG_TEXT: '1' }, 'echo');
  const r = await ask(b.port, 'When is my next meeting?');
  assert.match(r.text, /Work IQ could not answer/, 'the asker is told why');
  await sleep(100);
  assert.match(b.log, /error: a question could not be answered/);
  assert.doesNotMatch(b.log, /next meeting|Falcon/i, 'neither the question nor what Work IQ said is in the output, even with LOG_TEXT=1');
});

test('the bridge: a phone question on plain Wi-Fi that waited while Work IQ was switched on is refused, not answered', async () => {
  reset();
  const b = await startBridge({});
  let letGo;
  lm.hold = new Promise((resolve) => { letGo = resolve; });
  const slow = ask(b.port, 'a slow question');                          // keeps the next question waiting its turn
  try {
    await sleep(200);
    const phone = ask(b.port, 'Which meeting is about the budget?', { Host: `192.168.1.20:${b.port}` });
    await sleep(200);
    const on = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }) });
    assert.equal(on.status, 200, on.text);
    letGo();                                                            // Work IQ is on now: the waiting question gets its turn
    assert.equal((await slow).status, 200);
    const wifi = await phone;
    assert.equal(wifi.status, 200);
    assert.equal(wifi.json.heard, 'Which meeting is about the budget?', 'it was turned away when its turn came, not when it arrived');
    assert.match(wifi.json.reply, /only answers over an encrypted connection/);
    assert.equal(wifi.json.workIq, undefined);
    assert.deepEqual(b.calls().filter((l) => l.startsWith('CALL ask')), [], 'Work IQ was not asked');
  } finally { letGo(); lm.hold = null; }
  await sleep(100);
  assert.doesNotMatch(b.log, /next meeting|Budget review/i);
});

test('the bridge: a question refused when its turn comes does not stop the idle time from forgetting what came before', async () => {
  reset();
  const b = await startBridge({ FORGET_AFTER_MIN: '0.02' }, 'echo');   // 1.2 seconds
  let letGo;
  lm.hold = new Promise((resolve) => { letGo = resolve; });
  const slow = ask(b.port, 'a slow question');
  try {
    await sleep(200);
    const here = ask(b.port, 'Which meeting is about the budget?');               // from this computer: answered with Work IQ
    await sleep(100);
    const phone = ask(b.port, 'hello', { Host: `192.168.1.20:${b.port}` });   // plain Wi-Fi: refused when its turn comes
    await sleep(200);
    const on = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }) });
    assert.equal(on.status, 200, on.text);
    letGo();
    await slow;
    assert.notEqual((await here).status, 200, 'Work IQ failed, and quoted the question');
    assert.match((await phone).json.reply, /only answers over an encrypted connection/);
  } finally { letGo(); lm.hold = null; }
  assert.match((await request(b.port, 'GET', 'health')).json.workIq.error, /Work IQ could not answer/);
  await sleep(2000);
  assert.equal((await request(b.port, 'GET', 'health')).json.workIq.error, undefined, 'the idle time ran out and it was forgotten');
});

// A bridge whose Work IQ program always fails, for the checks of what becomes of its words. Those that leave the settings alone
// share one: each begins with a new conversation, sees that Home says nothing yet, and lets it fail anew. Choosing another
// model is only a change on a bridge that has not chosen it yet, so those checks start their own.
const quoting = () => startBridge({ WORK_IQ: '1', WORK_IQ_VIA: 'program' }, 'echo');
let echo = null;
async function echoing() {
  const b = await (echo ??= quoting());
  assert.equal((await request(b.port, 'POST', 'reset')).status, 200);
  assert.deepEqual((await request(b.port, 'GET', 'health')).json.workIq, { on: true, via: 'program' });
  return b;
}

test('the bridge: Reset also forgets what Work IQ said when it failed', async () => {
  reset();
  const b = await echoing();
  assert.notEqual((await ask(b.port, 'Which meeting is about the budget?')).status, 200);
  assert.match((await request(b.port, 'GET', 'health')).json.workIq.error, /Work IQ could not answer/);
  assert.equal((await request(b.port, 'POST', 'reset')).status, 200);
  const h = await request(b.port, 'GET', 'health');
  assert.equal(h.json.workIq.error, undefined);
  assert.doesNotMatch(h.text, /next meeting|Falcon/i);
});

test('the bridge: choosing another model also forgets what Work IQ said when it failed', async () => {
  reset();
  const b = await quoting();
  assert.notEqual((await ask(b.port, 'Which meeting is about the budget?')).status, 200);
  assert.match((await request(b.port, 'GET', 'health')).json.workIq.error, /Work IQ could not answer/);
  const other = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', model: 'qwen/qwen3-1.7b', workIq: true, workIqOk: true, workIqVia: 'program' }) });
  assert.equal(other.status, 200, other.text);
  const h = await request(b.port, 'GET', 'health');
  assert.equal(h.json.workIq.error, undefined);
  assert.doesNotMatch(h.text, /next meeting|Falcon/i);
});

test('the bridge: what Work IQ said when it failed is shown only on this computer', async () => {
  reset();
  const b = await echoing();
  const failed = await ask(b.port, 'Which meeting is about the budget?');
  assert.notEqual(failed.status, 200);
  const phone = await request(b.port, 'GET', 'health', { headers: { Host: `192.168.1.20:${b.port}` } });
  assert.equal(phone.json.workIq.error, undefined);
  assert.equal(phone.json.workIq.needsEncryption, true);
  assert.doesNotMatch(phone.text, /next meeting|Falcon/i);
  assert.match((await request(b.port, 'GET', 'health')).json.workIq.error, /Work IQ could not answer/);
});

// A question the model holds until the test lets it go; it starts once the model has it.
async function held(b, question) {
  let letGo;
  lm.hold = new Promise((resolve) => { letGo = resolve; });
  const asking = ask(b.port, question);
  for (let i = 0; i < 1000 && !lm.asked.length; i++) await sleep(20);          // Work IQ's program starts first: seconds on a busy computer
  assert.ok(lm.asked.length, 'the model has the question');
  return { asking, letGo: () => { letGo(); lm.hold = null; } };
}

for (const [what, start, forget] of [
  ['Reset', echoing, (b) => request(b.port, 'POST', 'reset')],
  ['choosing another model', quoting, (b) => request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', model: 'qwen/qwen3-1.7b', workIq: true, workIqOk: true, workIqVia: 'program' }) })],
]) {
  test(`the bridge: a Work IQ question that fails after ${what} does not bring what Work IQ said back to Home`, async () => {
    reset();
    const b = await start();
    const q = await held(b, 'slow: when is my next meeting?');
    try {
      const done = await forget(b);
      assert.equal(done.status, 200, done.text);
    } finally { q.letGo(); }
    assert.notEqual((await q.asking).status, 200, 'Work IQ failed, and quoted the question');
    const h = await request(b.port, 'GET', 'health');
    assert.equal(h.json.workIq.error, undefined);
    assert.doesNotMatch(h.text, /next meeting|Falcon/i);
  });
}

test('Settings: the program is tried before anything is saved, and switching off stops it', async () => {
  reset();
  const refused = await startBridge({}, 'eula');
  const no = await request(refused.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }) });
  assert.equal(no.status, 400);
  assert.equal(no.json.error, LICENCE_FIRST);
  assert.equal(fs.existsSync(refused.settingsFile) ? fs.readFileSync(refused.settingsFile, 'utf8').includes('WORK_IQ') : false, false, 'nothing was saved');
  assert.deepEqual((await request(refused.port, 'GET', 'health')).json.workIq, { on: false });
  assert.ok(refused.calls().every((l) => !l.includes('accept_eula')));

  const b = await startBridge();
  const yes = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }) });
  assert.equal(yes.status, 200, yes.text);
  assert.deepEqual(yes.json.workIq, { on: true, via: 'program', server: 'workiq' });
  const saved = fs.readFileSync(b.settingsFile, 'utf8');
  assert.match(saved, /WORK_IQ=1/);
  assert.match(saved, /WORK_IQ_VIA=program/);
  assert.equal((await ask(b.port, 'Which meeting is about the budget?')).json.reply, `On the glasses: ${MEETING}\n(from Work IQ)`);

  const off = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', workIq: false }) });
  assert.equal(off.status, 200);
  assert.equal((await ask(b.port, 'Which meeting is about the budget?')).json.reply, 'Paris.', 'with it off, the model answers alone and is offered no tool');
  assert.equal(lm.asked.at(-1).tools, undefined);
});

test('Settings, two saves at once: a save that waits for the program to answer is called off by a later one that switches Work IQ off', async () => {
  reset();
  const b = await startBridge({}, 'slow');                                  // the program starts, lists its tools, and never answers a call
  const save = (data) => request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify(data) });
  const settled = (promise) => Promise.race([promise, sleep(5000).then(() => null)]);
  const earlier = save({ provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' });
  for (let i = 0; i < 500 && !b.calls().some((l) => l.startsWith('CALL list_agents')); i++) await sleep(10);
  assert.ok(b.calls().some((l) => l.startsWith('CALL list_agents')), 'the earlier save is waiting for the program');
  const later = await settled(save({ provider: 'lmstudio', workIq: false }));
  assert.equal(later?.status, 200, 'the later save is not kept waiting by the earlier one');
  const first = await settled(earlier);
  assert.equal(first?.status, 409, 'the earlier save is told at once, while the program has still not answered');
  assert.match(first.json.error, /saved again from another window.*this change was not saved/);

  await sleep(300);                                                         // anything the earlier save might still do
  assert.deepEqual((await request(b.port, 'GET', 'settings')).json.workIq, { on: false, via: 'lmstudio', server: 'workiq' }, 'the Settings screen');
  assert.equal(fs.existsSync(b.settingsFile) ? fs.readFileSync(b.settingsFile, 'utf8').includes('WORK_IQ') : false, false, 'the settings file');
  assert.deepEqual((await request(b.port, 'GET', 'health')).json.workIq, { on: false }, 'the running app');
  const calls = b.calls().length;
  assert.equal((await ask(b.port, 'Which meeting is about the budget?')).json.reply, 'Paris.', 'the next question is answered by the model alone');
  assert.equal(lm.asked.at(-1).tools, undefined, 'and the model is offered no tool');
  assert.equal(b.calls().length, calls, 'the program is asked nothing more');
  assert.doesNotMatch(b.log, /Unhandled|unhandled|TypeError/, b.log);
});

test('Settings: switching off also stops Work IQ for a question that is already under way', async () => {
  reset();
  const b = await startBridge({ WORK_IQ: '1', WORK_IQ_VIA: 'program' }, 'stubborn');
  const q = await held(b, 'slow: when is my next meeting?');
  try {
    const off = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', workIq: false }) });
    assert.equal(off.status, 200, off.text);
  } finally { q.letGo(); }
  const r = await q.asking;
  assert.doesNotMatch(r.text, /from Work IQ|Budget review|Dana/, 'no answer from Work IQ');
  assert.match(r.text, /Work IQ was switched off or changed in Settings while this question was being answered\. Ask the question again\./);
  assert.deepEqual(b.calls().filter((l) => l.startsWith('CALL')), [], 'Work IQ was asked nothing');
  assert.equal(b.calls().filter((l) => l.startsWith('PID ')).length, 1, 'and it was not started again');
  assert.deepEqual((await request(b.port, 'GET', 'health')).json.workIq, { on: false });

  // switched on again, the next question is answered through Work IQ
  const on = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', workIq: true, workIqOk: true, workIqVia: 'program' }) });
  assert.equal(on.status, 200, on.text);
  assert.equal((await ask(b.port, 'Which meeting is about the budget?')).json.reply, `On the glasses: ${MEETING}\n(from Work IQ)`);
  const pids = b.calls().filter((l) => l.startsWith('PID ')).map((l) => Number(l.slice(4)));
  assert.equal(pids.length, 2, 'a new program was started for it');
  try {
    if (process.platform !== 'win32') {                                  // see "quitting the bridge" below
      b.child.kill('SIGTERM');
      for (let i = 0; i < 100 && pids.some((pid) => stillRunning(pid)); i++) await sleep(100);
      assert.deepEqual(pids.filter((pid) => stillRunning(pid)), [], 'no program is left running after the bridge');
    }
  } finally {
    for (const pid of pids) try { process.kill(pid); } catch { /* gone, as it should be */ }
  }
});

test('quitting the bridge stops the program, even one that does not stop by itself', { skip: process.platform === 'win32' && 'Windows ends a process without running its exit handlers, so this way of stopping it says nothing there' }, async () => {
  reset();
  const b = await startBridge({ WORK_IQ: '1', WORK_IQ_VIA: 'program' }, 'stubborn');
  assert.equal((await ask(b.port, 'Which meeting is about the budget?')).json.reply, `On the glasses: ${MEETING}\n(from Work IQ)`);
  const pid = Number(b.calls().find((l) => l.startsWith('PID '))?.slice(4));
  assert.ok(pid > 0, 'the program wrote its process id');
  const alive = () => stillRunning(pid);
  try {
    assert.ok(alive());
    b.child.kill('SIGTERM');
    for (let i = 0; i < 100 && alive(); i++) await sleep(100);             // at once as a rule; a busy computer gets ten seconds
    assert.equal(alive(), false, 'the program was stopped together with the bridge');
  } finally {
    try { process.kill(pid); } catch { /* gone, as it should be */ }
  }
});

test('a program told to stop a moment ago is killed at once when the bridge exits', async () => {
  const { program, calls } = standIn('stubborn');
  await program.tools();
  const pid = Number(calls().find((l) => l.startsWith('PID '))?.slice(4));
  assert.ok(pid > 0, 'the program wrote its process id');
  const alive = () => stillRunning(pid);
  try {
    const t0 = Date.now();
    program.stop();                                    // the ordinary stop: half a second to stop by itself
    stopAllNow();                                      // what the bridge does as it exits
    while (alive() && Date.now() - t0 < 400) await sleep(20);
    assert.equal(alive(), false, 'the program was killed before its half second was up');
  } finally {
    try { process.kill(pid); } catch { /* gone, as it should be */ }
  }
});

test('the bridge refuses to start with the program route and a cloud service or a tool that writes', () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-workiq-program-none-'));   // its own, even for a bridge that should not start
  dataDirs.push(dataDir);
  const run = (extra) => spawnSync(process.execPath, [serverFile], {
    env: cleanEnv({ ...unset, SETTINGS_FILE: path.join(os.tmpdir(), `g2-workiq-program-none-${process.pid}.env`), DATA_DIR: dataDir, PORT: '0', BRIDGE_TOKEN: KEY, LLM_URL: lmUrl, WORK_IQ: '1', WORK_IQ_VIA: 'program', ...extra }),
    encoding: 'utf8', timeout: 20000,
  });
  assert.match(run({ PROVIDER: 'openai', OPENAI_API_KEY: 'k' }).stderr, /Refusing to start.*only works with LM Studio/s);
  assert.match(run({ WORK_IQ_TOOLS: 'ask,do-action' }).stderr, /only reads/);
  assert.match(run({ WORK_IQ_TOOLS: 'accept_eula' }).stderr, /only reads/);
});
