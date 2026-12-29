// Work IQ: two promises of docs/security.md, checked on the real bridge with stand-ins for LM Studio and
// Microsoft's program. "Unticking Work IQ in Settings stops it at once", and "While Work IQ is on, every
// answer to a question ends with (from Work IQ) or (not from Work IQ)".
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv } from './helpers.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const fixture = path.join(here, 'fixtures', 'fake-workiq.mjs');
const KEY = 'test-key-0123456789abcdef-SECWORKIQ';
const SECRET = 'Budget review with Dana Whitfield';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, ok) => { for (let i = 0; i < 300 && !ok(); i++) await sleep(10); assert.ok(ok(), what); };

// held: the answering request is kept open until the test lets it go. closed: the bridge cut it off.
const lm = { held: null, waiting: 0, closed: 0 };
const hold = () => { let letGo; lm.held = new Promise((r) => { letGo = r; }); Object.assign(lm, { waiting: 0, closed: 0 }); return () => { letGo(); lm.held = null; }; };
async function held(res) {
  if (!lm.held) return;
  lm.waiting++;
  res.on('close', () => { if (!res.writableEnded) lm.closed++; });
  await lm.held;
}
const fakeLm = http.createServer((req, res) => {
  const parts = [];
  req.on('data', (c) => parts.push(c));
  req.on('end', async () => {
    const out = (obj) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const sse = (delta) => { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.end(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\ndata: [DONE]\n\n`); };
    if (req.url === '/api/v1/models') return out({ models: [{ type: 'llm', key: 'qwen/qwen3-1.7b', loaded_instances: [{ id: 'qwen/qwen3-1.7b' }] }] });
    const asked = JSON.parse(Buffer.concat(parts).toString() || '{}');
    if (asked.max_tokens === 1) return out({ choices: [{ message: { role: 'assistant', content: '' } }] });
    if (req.url === '/api/v1/chat') {                                       // LM Studio looks up in Work IQ itself
      await held(res);
      return out({ output: [{ type: 'tool_call', tool: 'ask' }, { type: 'message', content: SECRET }] });
    }
    const system = asked.messages[0]?.content ?? '', question = asked.messages.findLast((m) => m.role === 'user')?.content ?? '';
    if (/quiz/i.test(system)) return sse({ content: 'Q: Which planet is red?\nA) Mars\nB) Venus\nC) Saturn\nD) Earth\nRight: A' });
    if (/packing/i.test(question)) return sse({ content: '- socks\n- shirt\n- toothbrush' });
    if (/card/i.test(system + question)) return sse({ content: 'Mars = red planet\nVenus = hot planet\nJupiter = big planet\nSaturn = ringed planet\nMercury = small planet' });
    if (/^Request: /m.test(question)) return sse({ content: 'none' });         // the assistant's own sorting, which looks nothing up
    const found = asked.messages.findLast((m) => m.role === 'tool');
    if (!found && asked.tools) return sse({ tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'ask', arguments: '{"question":"next meeting"}' } }] });
    await held(res);                                                        // the look-up is done, the answer is being written
    sse({ content: SECRET });
  });
});
const lmPort = await new Promise((r) => fakeLm.listen(0, '127.0.0.1', () => r(fakeLm.address().port)));

const started = [], made = [];
after(() => {
  started.forEach((c) => c.kill());
  fakeLm.closeAllConnections();
  fakeLm.close();
  made.forEach((f) => { try { fs.rmSync(f, { recursive: true, force: true, maxRetries: 5 }); } catch {} });
});

function request(port, method, route, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: `localhost:${port}`, 'Content-Type': 'application/json', ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => { const text = Buffer.concat(parts).toString(); let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ } resolve({ status: res.statusCode, text, json }); });
    });
    r.on('error', reject);
    r.end(body && JSON.stringify(body));
  });
}
async function startBridge(extra) {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-sec-workiq-'));
  made.push(dir);
  const unset = Object.fromEntries(['PROVIDER', 'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'ANTHROPIC_API_KEY', 'LLM_MODEL', 'LLM_API_KEY', 'MAX_TOKENS', 'SYSTEM', 'REMOTE_URL', 'SHOW_THINKING', 'ALLOWED_HOSTS', 'ALLOW_REMOTE', 'LOG_TEXT', 'STT_URL', 'STT_MODEL', 'STT_LANGUAGE', 'STT_CHINESE', 'FORGET_AFTER_MIN', 'WORK_IQ', 'WORK_IQ_VIA', 'WORK_IQ_CMD', 'WORK_IQ_SERVER', 'WORK_IQ_TOOLS'].map((n) => [n, '']));
  const child = spawn(process.execPath, [serverFile], {
    env: cleanEnv({ ...unset, SETTINGS_FILE: path.join(dir, 'settings.env'), DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY,
      LLM_URL: `http://127.0.0.1:${lmPort}/v1`, STT_CMD: 'x', WORK_IQ: '1', WORK_IQ_CMD: `"${process.execPath}" "${fixture}"`, FAKE_WORKIQ_LOG: path.join(dir, 'program.log'), ...extra }),
  });
  started.push(child);
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, 'GET', 'health')).status === 200) return port; } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('bridge did not start');
}

for (const via of ['lmstudio', 'program']) {
  test(`unticking Work IQ stops a question that is under way at once (${via})`, async () => {
    const port = await startBridge({ WORK_IQ_VIA: via });
    const letGo = hold();
    try {
      let answered = null;
      const asking = request(port, 'POST', 'ask-text', { text: 'When is my next meeting?' }).then((r) => { answered = r; });
      await until('the model has the question', () => lm.waiting === 1);
      const off = await request(port, 'POST', 'settings', { provider: 'lmstudio', workIq: false });
      assert.equal(off.status, 200, off.text);
      await until('the question ends without waiting for the model', () => answered);
      await until('and the request to LM Studio is cut off', () => lm.closed === 1);
      assert.notEqual(answered.status, 200, answered.text);
      assert.match(answered.json.error, /Work IQ was switched off/);
      assert.doesNotMatch(answered.text, /Dana Whitfield/);
      await asking;
    } finally { letGo(); }
  });
}

let one;
/** One bridge for the three that only write something, each in a new conversation. */
async function writing() {
  const port = await (one ??= startBridge({ WORK_IQ_VIA: 'lmstudio' }));
  assert.equal((await request(port, 'POST', 'reset')).status, 200);
  assert.equal((await request(port, 'GET', 'health')).json.workIq?.on, true, 'Work IQ is on');
  return port;
}
for (const [what, said, kind] of [['a list', 'make a packing list for a weekend', 'list'], ['a quiz', 'quiz me on the planets', 'quiz']]) {
  test(`${what} the model writes while Work IQ is on says so in the text too`, async () => {
    const port = await writing();
    const got = await request(port, 'POST', 'ask-text', { text: said }, { 'X-Tools': '1' });
    assert.equal(got.json.tool?.kind, kind, got.text);
    assert.match(got.json.reply, /\(not from Work IQ\)$/);
  });
}

test('flash cards made while Work IQ is on say that they are not from Work IQ, also in the text', async () => {
  const port = await writing();
  const got = await request(port, 'POST', 'ask-text', { text: 'make 5 flash cards about planets' }, { 'X-Tools': '1' });
  assert.equal(got.status, 200, got.text);
  assert.equal(got.json.tool?.kind, 'cards', got.text);
  assert.match(got.json.reply, /\(not from Work IQ\)$/);
});

// "A marked app asks only a model on this computer. The same holds for an app you only used in that time."
for (const [how, use] of [['opened', async () => {}], ['tapped', async (runner, view, ctx) => runner.touch(view.id, { what: 'tap', n: view.n, seen: 5000 }, ctx)]]) {
  test(`an app that was only ${how} while Work IQ was on asks no cloud service afterwards`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-sec-workiq-app-')), included = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-sec-workiq-inc-'));
    made.push(dir, included);
    const store = makeGlassStore(dir, { included }), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
    const off = { cfg: { provider: { cloud: false }, builder: { questionsHere: true } }, write: async () => 'an answer', script: async (t) => t, encrypted: true, mark: '' };
    const on = { ...off, cfg: { ...off.cfg, workIq: true } };
    const id = store.save('', { name: 'Counter', uses: [], stays: false }, `app({ start(g) { g.show('hi'); }, tap(g) { g.show('tapped'); } });`);
    const before = how === 'opened' ? on : off;
    const { view } = await runner.open(id, { lang: 'en', ctx: before });
    await use(runner, view, on);
    runner.drop(id, { keep: true });
    assert.equal(store.knowsWork(id), true);
  });
}

test('a wish spoken while Work IQ was on is not built once it has been switched off meanwhile', async () => {
  const slow = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'g2-sec-workiq-stt-')), 'slow.mjs');
  made.push(path.dirname(slow));
  fs.writeFileSync(slow, `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(`${slow}.began`)}, ''); setTimeout(() => console.log('make me an app that counts laps'), 1500);`);
  const port = await startBridge({ WORK_IQ_VIA: 'lmstudio', STT_CMD: `"${process.execPath}" "${slow}"` });
  const tone = Buffer.alloc(64000);
  for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  const asking = new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method: 'POST', path: `/k/${KEY}/ask-audio`, headers: { Host: `localhost:${port}`, 'Content-Type': 'application/octet-stream' } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => resolve(JSON.parse(Buffer.concat(parts).toString())));
    });
    r.on('error', reject);
    r.end(tone);
  });
  await until('the words are being made', () => fs.existsSync(`${slow}.began`));
  assert.equal((await request(port, 'POST', 'settings', { provider: 'lmstudio', workIq: false })).status, 200);
  assert.match((await asking).reply, /Work IQ was switched off/);
  assert.deepEqual((await request(port, 'GET', 'health')).json.workIq.on, false);
});

// A question about work goes to Work IQ. The assistant's "look everywhere" must not take it: somebody at work would
// believe a "Nothing about X was found." of which Work IQ never heard.
for (const holds of [false, true]) {
  test(`"find everything about X" is for Work IQ while it is on, ${holds ? 'also when a glass app holds something of it' : 'with nothing kept here'}`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-sec-workiq-wide-'));
    made.push(dir);
    if (holds) {
      const store = makeGlassStore(dir);
      const id = store.save('', { name: 'Trips', uses: [], stays: false }, `app({ start(g) { g.show('hi'); } });`);
      store.keep(id, { note: 'Berlin trip: train at nine. 柏林出差：九点的火车。' });
    }
    const port = await startBridge({ WORK_IQ_VIA: 'program', DATA_DIR: dir });
    // the mark is in the language of the answer, and the made-up answer here is English
    const from = /\n\(from Work IQ\)$/;
    for (const text of ['Find everything about Berlin', 'What do we know about Berlin?', 'find everything about the Berlin trip', '找一下所有关于柏林的资料', '到处查一下柏林出差']) {
      const phone = await request(port, 'POST', 'ask-text', { text }, { 'X-Tools': '1' });
      assert.equal(phone.status, 200, phone.text);
      assert.match(phone.json.reply, from, `${text} -> ${phone.json.reply}`);
      const chat = await request(port, 'POST', 'chat/say', { text, language: /\p{Script=Han}/u.test(text) ? 'zh-Hans' : 'en', at: { screen: 'home' } }, { Origin: `http://localhost:${port}` });
      assert.equal(chat.status, 200, chat.text);
      assert.match(JSON.parse(chat.text.trim().split('\n').at(-1)).line.text, from, `${text} in the chat -> ${chat.text}`);
    }
  });
}

test('a look at the calendar said beside a timer is not called "not done" while Work IQ is on', async () => {
  const port = await startBridge({ WORK_IQ_VIA: 'program' });
  const got = await request(port, 'POST', 'ask-text', { text: 'set a timer for five minutes and check my calendar' }, { 'X-Tools': '1' });
  assert.equal(got.status, 200, got.text);
  assert.doesNotMatch(got.text, /Not done|not done/, got.text);
});
