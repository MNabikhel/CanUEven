// Work IQ: company information from Microsoft 365, reached through LM Studio.
//
// The stand-in for LM Studio below answers POST /api/v1/chat the way LM Studio's
// documentation describes and the way a real LM Studio 0.4 answered when it was asked:
// the refusals are copied from it word for word. Real Work IQ needs a company's Microsoft
// 365, so it is not part of these tests.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv } from './helpers.mjs';
import { openAiCompatible } from '../providers.mjs';
import { privacyOf, privacyOnPhone } from '../glasses/privacy.js';
import { workIqConfig, transcript, workIqProblem, fromOutput, withSource, WORK_IQ_SYSTEM, NEEDS_ENCRYPTION, writtenToolCall } from '../workiq.mjs';
import { settingsChanges, settingsView, readSettings } from '../settings.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const KEY = 'test-key-0123456789abcdefghijklmn';
const LM_TOKEN = 'sk-lm-test-TOKENTOKEN-9876';
const MEETING = 'Your next meeting is Budget review at 3:30 PM in room Maple.';
const ZH_MEETING = '下午三点开会。';
const ZH_OWN = '台北是首都。（来自 Work IQ）';                               // the model's own words, falsely marked as looked up
const SECRET_QUESTION = 'when is my next meeting about the secret merger';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// What a real LM Studio answered (Dec 14, 2026) when its settings did not allow it:
const DENIED = { error: { message: "Permission denied to use plugin 'mcp/workiq'. Ensure that the server configuration allows plugin usage and, if using an API token, it has the necessary permissions.", type: 'invalid_request', param: 'integrations', code: null } };
const WRITTEN = '{"name": "ask", "arguments": {"question": "What\'s the date and time of my next scheduled meeting?"}}';
const NOT_REACHED = { error: { message: "Unable to connect to remote MCP server 'workiq' at url 'http://127.0.0.1:18111/mcp'. URL resolves to a non-public address. We only allow public addresses for dynamic remote MCP connections.", type: 'mcp_connection_error', param: 'integrations' } };

// ---- stand-in for LM Studio ------------------------------------------------------------
// mode: 'ok' | 'denied' | 'token' | 'write-tool' | 'broken' | 'old' | 'written' | 'zh' (looks up, answers in Chinese) | 'zh-own' (answers in Chinese from its own knowledge, with a made-up mark)
// hold: a promise the next one-word check waits for before it answers (one check only); held and
// dropped count the checks that waited, and those whose request was given up before the answer
const lm = { mode: 'ok', chats: [], completions: [], auth: [], cutOff: false, hold: null, held: 0, dropped: 0 };
const plugin = { type: 'plugin', plugin_id: 'mcp/workiq' };
const fakeLm = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', async () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url === '/api/v1/models') return out(200, { models: [{ type: 'llm', key: 'qwen/qwen3-1.7b', display_name: 'Qwen3 1.7B', loaded_instances: [{ id: 'qwen/qwen3-1.7b' }] }] });
    const asked = JSON.parse(Buffer.concat(body).toString() || '{}');
    if (req.url === '/v1/chat/completions') {
      lm.completions.push(asked);
      if (lm.words) return out(200, { choices: [{ message: { role: 'assistant', content: lm.words } }] });
      return out(200, { choices: [{ message: { role: 'assistant', content: asked.max_tokens === 1 ? '' : '<!doctype html><html><head><title>Tip Sheet</title></head><body><h1>Tips</h1><script>1</script></body></html>' } }] });
    }
    if (req.url !== '/api/v1/chat') return out(404, { error: 'not found' });
    lm.chats.push(asked);
    lm.auth.push(req.headers.authorization || '');
    if (lm.mode === 'old') return out(404, { error: 'Unexpected endpoint or method. (POST /api/v1/chat)' });
    if (lm.mode === 'token' && req.headers.authorization !== `Bearer ${LM_TOKEN}`) return out(401, { error: { message: 'An API token is required.', type: 'invalid_request' } });
    if (lm.mode === 'denied') return out(403, DENIED);
    if (!asked.stream) {                                                    // the one-word check before Work IQ is switched on
      if (lm.hold) {
        const hold = lm.hold;
        lm.hold = null; lm.held += 1;
        res.on('close', () => { if (!res.writableEnded) lm.dropped += 1; });
        await hold;
        if (res.destroyed) return;
      }
      return out(200, { model_instance_id: asked.model, output: [{ type: 'message', content: 'Hi' }], stats: {} });
    }
    const tool = lm.mode === 'write-tool' ? 'do_action' : 'ask';
    const args = { question: 'next meeting' };
    const found = JSON.stringify({ response: MEETING, conversationId: 'c-1' });
    const events = lm.mode === 'broken'
      ? [{ type: 'chat.start', model_instance_id: asked.model }, { type: 'error', error: { type: 'plugin_connection_error', message: "Failed to connect to plugin 'mcp/workiq': sign-in required." } }]
      : lm.mode === 'written'                                               // what a real 7B coding model did (Dec 14, 2026): the request, as text
        ? [{ type: 'chat.start', model_instance_id: asked.model }, { type: 'message.delta', content: WRITTEN },
          { type: 'chat.end', result: { model_instance_id: asked.model, output: [{ type: 'message', content: WRITTEN }], stats: {} } }]
        : lm.mode === 'zh-own'
          ? [{ type: 'chat.start', model_instance_id: asked.model }, { type: 'message.delta', content: ZH_OWN },
            { type: 'chat.end', result: { model_instance_id: asked.model, output: [{ type: 'message', content: ZH_OWN }], stats: {} } }]
          : lm.mode === 'zh'
            ? [{ type: 'chat.start', model_instance_id: asked.model },
              { type: 'tool_call.success', tool, arguments: args, output: found, provider_info: plugin },
              { type: 'chat.end', result: { model_instance_id: asked.model, output: [
                { type: 'tool_call', tool, arguments: args, output: found, provider_info: plugin }, { type: 'message', content: ZH_MEETING },
              ], stats: {} } }]
        : [
        { type: 'chat.start', model_instance_id: asked.model },
        { type: 'reasoning.delta', content: 'This is about their calendar.' },
        { type: 'message.delta', content: 'Let me check.' },
        { type: 'tool_call.start', tool, provider_info: plugin },
        { type: 'tool_call.arguments', tool, arguments: args, provider_info: plugin },
        { type: 'tool_call.success', tool, arguments: args, output: found, provider_info: plugin },
        { type: 'message.delta', content: 'Your next meeting is Budget review ' },
        { type: 'message.delta', content: 'at 3:30 PM in room Maple.' },
        { type: 'chat.end', result: { model_instance_id: asked.model, output: [
          { type: 'reasoning', content: 'This is about their calendar.' }, { type: 'message', content: 'Let me check.' },
          { type: 'tool_call', tool, arguments: args, output: found, provider_info: plugin }, { type: 'message', content: MEETING },
        ], stats: {} } },
      ];
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.on('close', () => { if (!res.writableEnded) lm.cutOff = true; });
    for (const ev of events) {
      if (res.destroyed) return;
      res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
      await sleep(ev.content?.startsWith('Your next') && lm.slow ? lm.slow : lm.mode === 'write-tool' ? 40 : 2);
    }
    res.end();
  });
});
const lmPort = await new Promise((r) => fakeLm.listen(0, '127.0.0.1', () => r(fakeLm.address().port)));
const lmUrl = `http://127.0.0.1:${lmPort}/v1`;
const reset = (mode = 'ok') => Object.assign(lm, { mode, chats: [], completions: [], auth: [], cutOff: false, hold: null, held: 0, dropped: 0, words: '', slow: 0 });

const started = [];
const settingsFiles = [], dataDirs = [];
after(() => {
  started.forEach((c) => c.kill()); fakeLm.close(); settingsFiles.forEach((f) => fs.rmSync(f, { force: true }));
  // retried: a bridge just stopped can hold it a moment on Windows; one still held is left rather than failing the checks
  dataDirs.forEach((d) => { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {} });
});

// ---- the rules, on their own ------------------------------------------------------------
const local = { cloud: false, llmUrl: 'http://127.0.0.1:1234/v1' };

test('Work IQ is off unless it is switched on, and then offers only the "ask" tool', () => {
  assert.equal(workIqConfig({}, local), null);
  assert.equal(workIqConfig({ WORK_IQ: '0' }, local), null);
  assert.deepEqual(workIqConfig({ WORK_IQ: '1' }, local), { via: 'lmstudio', server: 'workiq', tools: ['ask'] });
  assert.deepEqual(workIqConfig({ WORK_IQ: '1', WORK_IQ_SERVER: 'work-iq', WORK_IQ_TOOLS: 'ask, list_agents' }, local), { via: 'lmstudio', server: 'work-iq', tools: ['ask', 'list_agents'] });
});

test('it never goes together with a cloud AI service, or with an LM Studio on another computer', () => {
  assert.throws(() => workIqConfig({ WORK_IQ: '1' }, { cloud: true, llmUrl: 'https://api.openai.com/v1' }), /never sent to a cloud/);
  assert.throws(() => workIqConfig({ WORK_IQ: '1' }, { cloud: false, llmUrl: 'http://192.168.1.50:1234/v1' }), /same computer/);
  assert.ok(workIqConfig({ WORK_IQ: '1' }, { cloud: false, llmUrl: 'http://localhost:1234/v1' }));
  assert.ok(workIqConfig({ WORK_IQ: '1' }, { cloud: false, llmUrl: 'http://[::1]:1234/v1' }));
  // a name that starts like this computer's address can point anywhere
  assert.throws(() => workIqConfig({ WORK_IQ: '1' }, { cloud: false, llmUrl: 'http://127.0.0.1.nip.io:1234/v1' }), /same computer/);
});

test('the tools that change things in Microsoft 365 cannot be offered', () => {
  for (const tool of ['create_entity', 'update_entity', 'delete_entity', 'do_action']) {
    assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_TOOLS: `ask,${tool}` }, local), /only reads/);
  }
  for (const tool of ['acceptEula', 'accept-eula', 'Do_Action', 'delete-entity', 'Update.Entity']) {   // the same tools, written another way
    assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_TOOLS: `ask ${tool}` }, local), /changes things in Microsoft 365/);
  }
  assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_TOOLS: 'ask;rm -rf' }, local), /not a tool name/);
  assert.throws(() => workIqConfig({ WORK_IQ: '1', WORK_IQ_SERVER: '../x' }, local), /WORK_IQ_SERVER/);
});

test("LM Studio's refusals are explained with what to do", () => {
  const w = { via: 'lmstudio', server: 'workiq', tools: ['ask'] };
  assert.match(workIqProblem(403, JSON.stringify(DENIED), w), /Require Authentication.*Allow calling servers from mcp\.json/);
  assert.match(workIqProblem(400, JSON.stringify(NOT_REACHED), w), /could not use the server "workiq".*mcp\.json.*signed in/);
  assert.match(workIqProblem(401, '{"error":"auth"}', w), /API token.*Manage Tokens.*Settings/);
  assert.match(workIqProblem(404, '{"error":"Unexpected endpoint or method. (POST /api/v1/chat)"}', w), /too old.*0\.4/);
  assert.equal(workIqProblem(500, '<html><body><pre>Internal Server Error</pre></body></html>', w), 'LM Studio answered 500. LM Studio said: Internal Server Error');
});

test('the conversation is sent as text, and only the words after a look-up count as the answer', () => {
  assert.equal(transcript([{ role: 'user', content: 'Hello?' }]), 'Hello?');
  assert.equal(transcript([{ role: 'user', content: 'Who wrote?' }, { role: 'assistant', content: 'Dana.' }, { role: 'user', content: 'When?' }]),
    'The conversation so far:\nUser: Who wrote?\nYou: Dana.\n\nThe user now asks: When?');
  const got = fromOutput([{ type: 'message', content: 'Let me check.' }, { type: 'tool_call', tool: 'ask' }, { type: 'message', content: 'At 3.' },
    { type: 'invalid_tool_call', reason: 'Cannot find tool with name send_mail.', metadata: { type: 'invalid_name', tool_name: 'send_mail' } }]);
  assert.deepEqual(got, { content: '', reasoning_content: '', used: ['ask'], failed: [{ tool: 'send_mail', reason: 'Cannot find tool with name send_mail.' }] });
  assert.equal(fromOutput([{ type: 'message', content: 'Four.' }]).content, 'Four.');
  assert.equal(withSource('At 3.', { used: ['ask'] }), 'At 3.\n(from Work IQ)');
  assert.equal(withSource('下午三点。', { used: ['ask'] }), '下午三点。\n（来自 Work IQ）');
  assert.equal(withSource('Four.', { used: [] }), 'Four.\n(not from Work IQ)', 'the model\'s own words say so too');
  assert.equal(withSource('四。', { used: [] }), '四。\n（未使用 Work IQ）');
  assert.equal(withSource('Four.', undefined), 'Four.', 'with Work IQ off, nothing is added');
  assert.equal(withSource('You have 2 unread emails.\n(from Work IQ)', { used: [] }), 'You have 2 unread emails.\n(not from Work IQ)', 'a line the model wrote itself does not count');
  assert.equal(withSource('（来自 Work IQ）下午三点。', { used: [] }), '下午三点。\n（未使用 Work IQ）');
  assert.equal(withSource('(from Work IQ)', { used: ['ask'] }), '(empty reply)\n(from Work IQ)');
  // a mark the model wrote in Traditional characters, or with a full stop or square brackets, is taken out too
  assert.equal(withSource('台北。（來自 Work IQ）', { used: [] }, true), '台北。\n（未使用 Work IQ）');
  assert.equal(withSource('台北。（沒有使用 Work IQ）', { used: ['ask'] }, true), '台北。\n（来自 Work IQ）');
  assert.equal(withSource('Meeting at 3. (From Work IQ.)', { used: [] }, true), 'Meeting at 3.\n(not from Work IQ)');
  assert.equal(withSource('Meeting at 3. [from Work IQ]', { used: [] }, true), 'Meeting at 3.\n(not from Work IQ)');
  assert.equal(withSource('I used Work IQ before.', { used: [] }, true), 'I used Work IQ before.\n(not from Work IQ)', 'words about Work IQ outside brackets stay');
});

// ---- the question, as LM Studio receives it --------------------------------------------
const provider = (apiKey = '') => openAiCompatible({ name: 'LM Studio', cloud: false, url: lmUrl, apiKey, wanted: '', maxTokens: 500, retryMs: 20 });
const workIq = { via: 'lmstudio', server: 'workiq', tools: ['ask'] };
const question = { system: 'Be brief.', history: [{ role: 'user', content: 'When is my next meeting?' }] };

test('a question with Work IQ asks LM Studio for that one server and tool, and not to keep the conversation', async () => {
  reset();
  const seen = [];
  const r = await provider(LM_TOKEN).ask({ ...question, workIq, onProgress: (p) => seen.push(p) });
  assert.equal(lm.chats.length, 1);
  assert.equal(lm.completions.length, 0, 'nothing went to the ordinary chat address');
  const asked = lm.chats[0];
  assert.deepEqual(asked.integrations, [{ type: 'plugin', id: 'mcp/workiq', allowed_tools: ['ask'] }]);
  assert.equal(asked.store, false);
  assert.equal(asked.input, 'When is my next meeting?');
  assert.equal(asked.system_prompt, `Be brief. ${WORK_IQ_SYSTEM}`);
  assert.equal(asked.max_output_tokens, 500);
  assert.equal(lm.auth[0], `Bearer ${LM_TOKEN}`);
  // the answer is what came after the look-up; what was said before it is dropped
  assert.equal(r.message.content, MEETING);
  assert.equal(r.message.reasoning_content, 'This is about their calendar.');
  assert.deepEqual(r.tools, { used: ['ask'], failed: [] });
  // while Work IQ is asked, the display says so; then the answer replaces it
  assert.ok(seen.some((p) => /Asking Work IQ\.\.\.$/.test(p.thinking) && p.answer === ''));
  assert.equal(seen.at(-1).answer, MEETING);
});

test('without Work IQ the same provider uses the ordinary chat address, with no server attached', async () => {
  reset();
  await provider().ask(question);
  assert.equal(lm.chats.length, 0);
  assert.equal(lm.completions.length, 1);
  assert.equal(lm.completions[0].integrations, undefined);
});

test('a tool that is not on the list stops the question, and the request is cut off', async () => {
  reset('write-tool');
  await assert.rejects(provider().ask({ ...question, workIq }), /stopped: the model used "do_action", which is not on the list/);
  await sleep(150);
  assert.equal(lm.cutOff, true, 'LM Studio saw the connection close before it had finished');
});

test('refusals and failures from LM Studio reach the person in plain words', async () => {
  reset('denied');
  await assert.rejects(provider().ask({ ...question, workIq }), /did not let CanUEven use Work IQ.*Allow calling servers from mcp\.json/);
  await assert.rejects(provider().checkWorkIq(workIq), /did not let CanUEven use Work IQ/);
  reset('token');
  await assert.rejects(provider().ask({ ...question, workIq }), /asks for an API token/);
  await provider(LM_TOKEN).checkWorkIq(workIq);                             // with the token, the check passes
  assert.equal(lm.chats.at(-1).max_output_tokens, 1, 'the check asks for one token: too short for a look-up');
  assert.equal(lm.chats.at(-1).store, false);
  reset('broken');
  await assert.rejects(provider().ask({ ...question, workIq }), /could not use the server "workiq".*sign-in required/);
  reset('old');
  await assert.rejects(provider().ask({ ...question, workIq }), /too old for Work IQ/);
});

test('a model that writes the look-up out as text gets a plain message, not that text on the glasses', async () => {
  assert.equal(writtenToolCall(WRITTEN), true);
  assert.equal(writtenToolCall('<' + WRITTEN), true);
  assert.equal(writtenToolCall('<tool_call>\n{"name":"ask","arguments":{"question":"x"}}\n</tool_call>'), true);
  assert.equal(writtenToolCall('```json\n{"name": "ask", "parameters": {}}\n```'), true);
  assert.equal(writtenToolCall('Your next meeting is at 3.'), false);
  assert.equal(writtenToolCall('The name is "ask", and the arguments are short.'), false);
  assert.equal(writtenToolCall(''), false);
  reset('written');
  await assert.rejects(provider().ask({ ...question, workIq }), /wrote the request out as text.*another model in Settings/);
});

// ---- the Settings screen's rules --------------------------------------------------------
test('switching it on takes a tick; a cloud service switches it off; the token is never shown', () => {
  assert.throws(() => settingsChanges({ provider: 'lmstudio', workIq: true }, {}), /Tick the box/);
  assert.equal(settingsChanges({ provider: 'lmstudio', workIq: true, workIqOk: true }, {}).changes.WORK_IQ, '1');
  assert.equal(settingsChanges({ provider: 'lmstudio', workIq: true }, { WORK_IQ: '1' }).changes.WORK_IQ, '1', 'already on: no second tick');
  assert.equal(settingsChanges({ provider: 'lmstudio', workIq: false }, { WORK_IQ: '1' }).changes.WORK_IQ, '');
  assert.throws(() => settingsChanges({ provider: 'openai', apiKey: 'k', cloudOk: true, workIq: true, workIqOk: true }, {}), /never sent to a cloud/);
  assert.equal(settingsChanges({ provider: 'openai', apiKey: 'k', cloudOk: true }, { WORK_IQ: '1' }).changes.WORK_IQ, '');
  assert.throws(() => settingsChanges({ provider: 'lmstudio', workIqServer: 'a b' }, {}), /not a server name/);
  assert.equal(settingsChanges({ provider: 'lmstudio', workIqServer: 'work-iq' }, {}).changes.WORK_IQ_SERVER, 'work-iq');
  assert.equal(settingsChanges({ provider: 'lmstudio', lmToken: LM_TOKEN }, {}).changes.LLM_API_KEY, LM_TOKEN);
  assert.throws(() => settingsChanges({ provider: 'lmstudio', lmToken: 'two words' }, {}), /no spaces/);
  const view = settingsView({ WORK_IQ: '1', LLM_API_KEY: LM_TOKEN });
  assert.deepEqual(view.workIq, { on: true, via: 'lmstudio', server: 'workiq' });
  assert.equal(view.keys.lmstudio, 'saved, ends in ...9876');
  assert.doesNotMatch(JSON.stringify(view), /TOKENTOKEN/);
});

// ---- the real bridge --------------------------------------------------------------------
function request(port, method, route, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: route.startsWith('/') ? route : `/k/${KEY}/${route}`, headers: { Host: `localhost:${port}`, ...headers } }, (res) => {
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
const onWifi = (port) => ({ Host: `192.168.1.20:${port}` });                 // a phone on the same Wi-Fi, unencrypted
const REMOTE = 'glasses.tail1234.ts.net';
const viaRemote = { Host: REMOTE, 'X-Forwarded-For': '100.101.102.103' };    // through the https address, served on this computer

const unset = { PROVIDER: '', OPENAI_API_KEY: '', OPENAI_BASE_URL: '', ANTHROPIC_API_KEY: '', LLM_MODEL: '', LLM_API_KEY: '', MAX_TOKENS: '', SYSTEM: '', REMOTE_URL: '', SHOW_THINKING: '', ALLOWED_HOSTS: '', ALLOW_REMOTE: '', LOG_TEXT: '', STT_URL: '', STT_MODEL: '', STT_LANGUAGE: '', STT_CHINESE: '', FORGET_AFTER_MIN: '', WORK_IQ: '', WORK_IQ_SERVER: '', WORK_IQ_TOOLS: '' };
async function startBridge(extra = {}) {
  const port = await freePort();
  const settingsFile = path.join(os.tmpdir(), `g2-workiq-test-${process.pid}-${port}.env`);
  fs.rmSync(settingsFile, { force: true });                               // one left by a stopped run: it starts empty
  settingsFiles.push(settingsFile);
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-workiq-'));
  dataDirs.push(dataDir);
  const child = spawn(process.execPath, [serverFile], {
    env: cleanEnv({ ...unset, SETTINGS_FILE: settingsFile, DATA_DIR: dataDir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: lmUrl, STT_CMD: 'x', ...extra }),
  });
  started.push(child);
  const b = { port, child, settingsFile, log: '' };
  child.stdout.on('data', (d) => { b.log += d; });
  child.stderr.on('data', (d) => { b.log += d; });
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, 'GET', 'health')).status === 200) return b; } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error(`bridge did not start:\n${b.log}`);
}
const refusesToStart = (extra) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-workiq-none-'));   // its own, even for a bridge that should not start
  dataDirs.push(dataDir);
  return spawnSync(process.execPath, [serverFile], {
    env: cleanEnv({ ...unset, SETTINGS_FILE: path.join(os.tmpdir(), `g2-workiq-none-${process.pid}.env`), DATA_DIR: dataDir, PORT: '0', BRIDGE_TOKEN: KEY, LLM_URL: lmUrl, ...extra }), encoding: 'utf8', timeout: 20000,
  });
};

test('the bridge refuses to start with Work IQ and a cloud service, a distant LM Studio, or a tool that writes', () => {
  const cloud = refusesToStart({ WORK_IQ: '1', PROVIDER: 'openai', OPENAI_API_KEY: 'k' });
  assert.equal(cloud.status, 1);
  assert.match(cloud.stderr, /Refusing to start.*WORK_IQ=1 only works with LM Studio/s);
  const far = refusesToStart({ WORK_IQ: '1', LLM_URL: 'http://192.168.1.50:1234/v1' });
  assert.equal(far.status, 1);
  assert.match(far.stderr, /same computer/);
  const writes = refusesToStart({ WORK_IQ: '1', WORK_IQ_TOOLS: 'ask,do_action' });
  assert.equal(writes.status, 1);
  assert.match(writes.stderr, /only reads/);
});

test('with Work IQ on: answered on this computer and over the encrypted address, marked "(from Work IQ)", never over plain Wi-Fi', async () => {
  reset();
  const b = await startBridge({ WORK_IQ: '1', REMOTE_URL: `https://${REMOTE}`, LOG_TEXT: '1' });
  const here = await ask(b.port, SECRET_QUESTION);
  assert.equal(here.status, 200);
  assert.equal(here.json.reply, `${MEETING}\n(from Work IQ)`);
  assert.equal(here.json.workIq, true);
  assert.deepEqual(lm.chats[0].integrations, [{ type: 'plugin', id: 'mcp/workiq', allowed_tools: ['ask'] }]);
  assert.equal(lm.chats[0].store, false);

  const remote = await ask(b.port, 'and after that?', viaRemote);
  assert.equal(remote.json.reply, `${MEETING}\n(from Work IQ)`);
  assert.match(lm.chats[1].input, /The conversation so far:\nUser: when is my next meeting.*\nYou: Your next meeting.*\n\nThe user now asks: and after that\?/s);
  assert.doesNotMatch(lm.chats[1].input, /from Work IQ/, 'the mark is for the display, not for the model');

  // a phone on plain Wi-Fi: told why, and nothing is asked of the model or of Work IQ
  const before = lm.chats.length;
  const wifi = await ask(b.port, 'what is in my inbox', onWifi(b.port));
  assert.equal(wifi.status, 200);
  assert.deepEqual(wifi.json, { heard: '', reply: NEEDS_ENCRYPTION, refused: true });
  assert.equal(lm.chats.length, before);
  assert.equal((await request(b.port, 'GET', 'health', { headers: onWifi(b.port) })).json.workIq.needsEncryption, true);
  assert.equal((await request(b.port, 'GET', 'health', { headers: viaRemote })).json.workIq.needsEncryption, undefined);

  // Home offers the phone only the encrypted way in
  const pc = (await request(b.port, 'GET', 'pc')).json;
  assert.equal(pc.encryptedOnly, true);
  assert.deepEqual(pc.targets.map((t) => t.kind), ['remote']);
  assert.deepEqual((await request(b.port, 'GET', 'health')).json.workIq, { on: true, via: 'lmstudio', server: 'workiq' });

  // even with LOG_TEXT=1, company information is not printed
  await sleep(100);
  assert.doesNotMatch(b.log, /secret merger|Budget review|inbox/);
  assert.match(b.log, /WORK IQ:\s+on/);
  assert.match(b.log, /with Work IQ -> \d+ chars/);
  assert.match(b.log, /not answered: Work IQ is on/);
});

test('with Work IQ on: the page is told the source is open, and what came from company data stays marked, also after a stop and in other words', async () => {
  const b = await startBridge({ WORK_IQ: '1', REMOTE_URL: `https://${REMOTE}` });
  const lines = (r) => r.text.trim().split('\n').map((l) => JSON.parse(l));
  const live = async (route, body, headers = {}) => lines(await request(b.port, 'POST', `${route}?stream=live`, { headers: { ...json, ...headers }, body: JSON.stringify(body) }));
  reset('zh-own');                                                          // the model's own words: no look-up
  const first = await live('ask-text', { text: 'what is the capital' });
  assert.equal(first[0].source, 'open', 'known before the first word is shown');
  const { turn } = first.at(-1);

  // "more" looks something up and is stopped halfway
  reset(); lm.slow = 1500;
  await new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: b.port, method: 'POST', path: `/k/${KEY}/ask-again?stream=live`, headers: { Host: `localhost:${b.port}`, ...json } }, (res) => {
      let got = '';
      res.on('data', (d) => { got += d; if (got.includes('Your next meeting')) { r.destroy(); resolve(); } });
      res.on('end', () => reject(new Error(got)));
    });
    r.on('error', () => {}); r.end(JSON.stringify({ how: 'more', turn }));
  });
  for (let i = 0; i < 50 && !lm.cutOff; i++) await sleep(40);
  reset(); lm.words = 'Budget review.';
  const short = (await live('ask-again', { how: 'shorter', turn }, viaRemote)).at(-1);
  assert.equal(short.reply, 'Budget review.\n(from Work IQ)');

  const before = lm.completions.length;                                     // plain Wi-Fi gets nothing of it
  assert.deepEqual((await live('ask-again', { how: 'shorter', turn }, onWifi(b.port))), [{ done: true, heard: '', reply: NEEDS_ENCRYPTION, refused: true }]);
  assert.equal(lm.completions.length, before);
  assert.doesNotMatch(b.log, /Budget/);
});

test('with Traditional characters chosen, the mark is written in them, and a made-up mark from the model is taken out', async () => {
  const b = await startBridge({ WORK_IQ: '1', STT_CHINESE: 'traditional' });
  reset('zh');
  assert.equal((await ask(b.port, '下午幾點開會')).json.reply, '下午三點開會。\n（來自 Work IQ）');
  reset('zh-own');
  assert.equal((await ask(b.port, '台灣的首都是哪裡')).json.reply, '台北是首都。\n（未使用 Work IQ）');
});

// the next two only look, or build an app: one bridge
let justOn = null;
const withWorkIq = () => (justOn ??= startBridge({ WORK_IQ: '1' }));
test('with Work IQ on and no encrypted address, Home has no code to offer and says why', async () => {
  const b = await withWorkIq();
  const pc = (await request(b.port, 'GET', 'pc')).json;
  assert.equal(pc.encryptedOnly, true);
  assert.equal(pc.targets.filter((t) => t.kind === 'wifi').length, 0);
  assert.match(fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8'), /id="no-safe-way"/);
});

test('apps the AI builds never use Work IQ', async () => {
  reset();
  const b = await withWorkIq();
  const made = await request(b.port, 'POST', 'apps', { headers: json, body: JSON.stringify({ request: 'a tip sheet' }) });
  assert.equal(made.status, 200);
  for (let i = 0; i < 50 && !(await request(b.port, 'GET', 'apps')).json.apps.some((a) => a.state === 'ready'); i++) await sleep(100);
  assert.equal(lm.chats.length, 0, 'the build did not go to the address that can use Work IQ');
  assert.equal(lm.completions.filter((c) => c.max_tokens !== 1).length, 1);
  assert.equal(lm.completions.at(-1).integrations, undefined);
});

test('Settings: Work IQ is switched on only after LM Studio allows it, shows a failed question on Home, and can be switched off', async () => {
  reset('denied');
  const b = await startBridge();
  const save = (data) => request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify(data) });
  assert.deepEqual((await request(b.port, 'GET', 'settings')).json.workIq, { on: false, via: 'lmstudio', server: 'workiq' });

  const noTick = await save({ provider: 'lmstudio', workIq: true });
  assert.equal(noTick.status, 400);
  assert.match(noTick.json.error, /Tick the box/);

  const refused = await save({ provider: 'lmstudio', workIq: true, workIqOk: true });
  assert.equal(refused.status, 400);
  assert.match(refused.json.error, /Require Authentication.*Allow calling servers from mcp\.json/);
  assert.equal(readSettings(b.settingsFile).WORK_IQ, undefined, 'nothing was saved');
  assert.equal((await request(b.port, 'GET', 'health')).json.workIq.on, false);

  reset('token');                                                           // LM Studio now allows it, with a token
  const noToken = await save({ provider: 'lmstudio', workIq: true, workIqOk: true });
  assert.match(noToken.json.error, /asks for an API token/);
  const yes = await save({ provider: 'lmstudio', workIq: true, workIqOk: true, lmToken: LM_TOKEN, workIqServer: 'workiq' });
  assert.equal(yes.status, 200);
  assert.deepEqual(yes.json.workIq, { on: true, via: 'lmstudio', server: 'workiq' });
  assert.equal(yes.json.keys.lmstudio, 'saved, ends in ...9876');
  assert.doesNotMatch(yes.text, /TOKENTOKEN/);
  assert.equal(readSettings(b.settingsFile).WORK_IQ, '1');
  assert.equal(readSettings(b.settingsFile).LLM_API_KEY, LM_TOKEN);
  assert.equal(lm.chats.at(-1).max_output_tokens, 1, 'the check before saving asked for one word');

  // in use from the next question, with the token
  const r = await ask(b.port, 'when is my next meeting');
  assert.equal(r.json.reply, `${MEETING}\n(from Work IQ)`);
  assert.equal(lm.auth.at(-1), `Bearer ${LM_TOKEN}`);

  // a failed question shows on Home, and clears with the next one that works
  reset('broken');
  assert.equal((await ask(b.port, 'and tomorrow?')).status, 500);
  assert.match((await request(b.port, 'GET', 'health')).json.workIq.error, /could not use the server "workiq"/);
  reset('token');
  await ask(b.port, 'and tomorrow?');
  assert.equal((await request(b.port, 'GET', 'health')).json.workIq.error, undefined);

  // switching it off: questions go the ordinary way again
  const off = await save({ provider: 'lmstudio', workIq: false });
  assert.equal(off.json.workIq.on, false);
  assert.equal(readSettings(b.settingsFile).WORK_IQ, undefined);
  reset();
  await ask(b.port, 'what comes after three');
  assert.equal(lm.chats.length, 0);
  assert.equal(lm.completions.length, 1);
  assert.doesNotMatch(JSON.stringify(lm.completions[0].messages), /Budget review/, 'what Work IQ answered earlier is not carried over');
});

test('Settings: when Work IQ is switched on, Home stops calling a phone on plain Wi-Fi connected at once, and keeps one on the encrypted address', async () => {
  reset();
  const b = await startBridge({ REMOTE_URL: `https://${REMOTE}` });
  const save = (data) => request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', ...data }) });
  const phone = async () => (await request(b.port, 'GET', 'pc')).json;
  await request(b.port, 'GET', 'health', { headers: onWifi(b.port) });       // the phone's sign of life, over plain Wi-Fi
  const before = await phone();
  assert.ok(before.phoneSeenAt > 0 && !before.phoneRefusedAt, 'without Work IQ it counts as connected');
  assert.equal((await save({ workIq: true, workIqOk: true, workIqVia: 'lmstudio' })).status, 200);
  const after = await phone();                                              // with no new sign of life from the phone
  assert.equal(after.phoneSeenAt, 0, 'it is not connected any more');
  assert.equal(after.phoneRefusedAt, before.phoneSeenAt, 'and Home can say why');

  assert.equal((await save({ workIq: false })).status, 200);
  await request(b.port, 'GET', 'health', { headers: viaRemote });            // now over the encrypted address
  const safe = (await phone()).phoneSeenAt;
  assert.ok(safe > 0);
  assert.equal((await save({ workIq: true, workIqOk: true, workIqVia: 'lmstudio' })).status, 200);
  assert.equal((await phone()).phoneSeenAt, safe, 'a phone on the encrypted address stays connected');
});

// Two saves at once. The first waits for LM Studio's check; the second comes in meanwhile, from
// another window. Before, both went on side by side: the second was saved, and when the first
// one's check came back it put its own, older choices into use, while the file and the Settings
// screen went on showing the second one's. Work IQ could stay in use after it was switched off.
// Now the save that came in last counts, and an earlier one that is not finished saves nothing.
// A save "as the screen sends it" carries the whole form; a "part" only what changes.
const until = async (what, ok) => { for (let i = 0; i < 500; i++) { if (ok()) return; await sleep(10); } throw new Error(`did not get to: ${what}`); };
const settled = (promise, ms = 5000) => Promise.race([promise, sleep(ms).then(() => null)]);
const wholeForm = (now, workIq) => ({
  provider: 'lmstudio', model: '', language: now.language, chinese: now.chinese, showThinking: false, ownWindow: false, remoteUrl: '', lmToken: '',
  ...workIq,
});
const NOT_SAVED = /saved again from another window.*this change was not saved.*Reload this page/;
/** Everything a person or a question can see agrees: the screen, the file, the running app, and the next question.
 *  Switching Work IQ off leaves the server's name as it was saved, for the next time it is switched on. */
async function everywhere(b, { on, server = 'workiq' }, what) {
  const file = readSettings(b.settingsFile);
  assert.deepEqual((await request(b.port, 'GET', 'settings')).json.workIq, { on, via: 'lmstudio', server }, `${what}: the Settings screen`);
  assert.equal(file.WORK_IQ, on ? '1' : undefined, `${what}: the settings file`);
  assert.equal(file.WORK_IQ_SERVER, server === 'workiq' ? undefined : server, `${what}: the server name in the settings file`);
  assert.equal((await request(b.port, 'GET', 'health')).json.workIq.on, on, `${what}: the running app`);
  const chats = lm.chats.length, completions = lm.completions.length;
  const r = await ask(b.port, 'which meeting is about the budget');
  assert.equal(r.status, 200, `${what}: the next question is answered`);
  if (on) {
    assert.equal(lm.chats.length, chats + 1, `${what}: the next question goes to Work IQ`);
    assert.deepEqual(lm.chats.at(-1).integrations.map((i) => i.id ?? i), [`mcp/${server}`], `${what}: and to the server that was saved`);
    assert.match(r.json.reply, /\(from Work IQ\)$/, what);
  } else {
    assert.equal(lm.chats.length, chats, `${what}: the next question makes no Work IQ call`);
    assert.equal(lm.completions.length, completions + 1, `${what}: it goes the ordinary way`);
    assert.doesNotMatch(r.json.reply, /Work IQ/, what);
  }
}

test('Settings, two saves at once: the window whose change was not saved shows the settings by itself, once the other save is done', async () => {
  const panel = fs.readFileSync(new URL('../panel.js', import.meta.url), 'utf8');
  const part = panel.slice(panel.indexOf('/** Another window saved while'), panel.indexOf("form.addEventListener('input'"));
  assert.match(panel.slice(panel.indexOf("form.addEventListener('submit'")), /err\.status === 409\) \{[^}]*showOtherSave\(sent\)/, 'a save that was overtaken leads here');
  const screen = (answers, typing = () => {}) => {
    const page = vm.createContext({ dirty: true, edits: 1, settings: { language: 'en' }, waysKey: 'x', said: [], drawn: [], asked: 0 });
    Object.assign(page, {
      note: (id, text, kind) => page.said.push([text, kind]), drawSettings: () => page.drawn.push(page.settings.language),
      call: async () => { page.asked += 1; return answers.shift(); }, sleep: async () => typing(page),
      refreshHealth() {}, refreshPc() {}, refreshLm() {}, whenMay() {},
    });
    return page;
  };
  const waits = screen([{ language: 'en', saving: true }, { language: 'en', saving: true }, { language: 'zh', saving: false }]);
  await vm.runInContext(`${part}; showOtherSave(1)`, waits);
  assert.deepEqual([waits.asked, waits.drawn], [3, ['zh']], 'it waits for the other save, then shows what was saved, once');
  assert.match(waits.said[0][0], /this change was not saved/);
  assert.match(waits.said.at(-1)[0], /this change was not saved.*now shows the settings as they are/);
  assert.equal(waits.said.at(-1)[1], 'bad');

  const typed = screen([{ language: 'en', saving: true }, { language: 'zh', saving: false }], (page) => { page.dirty = true; page.edits += 1; });
  await vm.runInContext(`${part}; showOtherSave(1)`, typed);
  assert.deepEqual(typed.drawn, [], 'what the person types while it waits is not wiped');
  assert.match(typed.said.at(-1)[0], /was not saved.*still on the page/, 'and the page says that it is not saved');

  // Pressing Save, and changing something more while the save is still being checked
  const submit = panel.slice(panel.indexOf("form.addEventListener('submit'"), panel.indexOf('// ---- Settings: updates'));
  const press = async (outcome, typeMore) => {
    const page = screen([{ language: 'zh', saving: false }]), fields = {};
    let pressed;
    Object.assign(page, {
      form: { addEventListener: (kind, f) => { pressed = f; }, elements: {} }, $: (id) => (fields[id] ??= { value: '', checked: false }),
      chosen: () => 'lmstudio', SERVICES: {}, windowSaved: '', asSaved: '', drawWindow() {}, drawLines() {}, drawUnsaved() {}, lacking: () => [], filledIn: () => ({ provider: 'lmstudio' }), setTimeout() {},
      post: async () => { if (typeMore) { page.dirty = true; page.edits += 1; } return outcome(); },
    });
    vm.runInContext(`${part}; ${submit}`, page);
    await pressed({ preventDefault() {} });
    assert.equal(fields.save.disabled, false, 'Save can be pressed again');
    return page;
  };
  const overtaken = () => { throw Object.assign(new Error('not saved'), { status: 409 }); }, accepted = () => ({ language: 'zh' });
  assert.deepEqual((await press(overtaken, false)).drawn, ['zh'], 'overtaken, nothing more changed: the settings are shown');
  assert.deepEqual((await press(accepted, false)).drawn, ['zh'], 'saved, nothing more changed: the settings are shown');
  for (const [outcome, says] of [[overtaken, /was not saved.*still on the page/], [accepted, /^Saved\. .*not saved yet: save again/]]) {
    const page = await press(outcome, true);
    assert.deepEqual([page.drawn, page.dirty], [[], true], 'what was changed after pressing Save stays on the page');
    assert.match(page.said.at(-1)[0], says);
  }
});

for (const form of ['part', 'whole']) {
  test(`Settings, two saves at once (${form === 'part' ? 'each sends only what changes' : 'each sends the whole form, as the screen does'}): the later one counts everywhere, and the earlier one is told it was not saved`, async () => {
    reset();
    const b = await startBridge();
    const save = (data) => request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify(data) });
    const now = (await request(b.port, 'GET', 'settings')).json;
    const sends = (workIq) => form === 'whole' ? wholeForm(now, workIq) : { provider: 'lmstudio', ...workIq };
    const onWith = (server) => sends({ workIq: true, workIqOk: true, workIqVia: 'lmstudio', workIqServer: server });
    const off = () => sends({ workIq: false });
    // while Work IQ is on: another server name. As a part it does not mention Work IQ at all.
    const otherServer = (server) => form === 'whole' ? onWith(server) : { provider: 'lmstudio', workIqServer: server };

    // the control: one save after the other, each finished before the next
    assert.equal((await save(onWith('workiq'))).status, 200);
    await everywhere(b, { on: true }, 'switched on');
    assert.equal((await save(otherServer('workiq2'))).status, 200);
    await everywhere(b, { on: true, server: 'workiq2' }, 'one after the other, another server');
    assert.equal((await save(off())).status, 200);
    await everywhere(b, { on: false, server: 'workiq2' }, 'one after the other, switched off');
    assert.equal((await save(onWith('workiq'))).status, 200);
    await everywhere(b, { on: true }, 'switched on again');

    // an earlier save waits for LM Studio; a later one switches Work IQ off
    let release;
    lm.hold = new Promise((r) => { release = r; });
    try {
      const earlier = save(otherServer('workiq2'));
      await until('the earlier save waiting for LM Studio', () => lm.held === 1);
      assert.equal((await request(b.port, 'GET', 'settings')).json.saving, true, 'the settings say that a save is under way');
      const later = await settled(save(off()));
      assert.ok(later, 'the later save is not kept waiting by the earlier one');
      assert.equal(later.status, 200);
      assert.equal(later.json.workIq.on, false);
      const first = await settled(earlier);
      assert.ok(first, 'the earlier save is told at once, while LM Studio has still not answered its check');
      assert.equal(first.status, 409);
      assert.match(first.json.error, NOT_SAVED);
      await until('the check given up', () => lm.dropped === 1);
    } finally { release(); }
    await sleep(300);                                                       // anything the earlier save might still do
    assert.equal((await request(b.port, 'GET', 'settings')).json.saving, false, 'and that none is any more, also after one that was not saved');
    await everywhere(b, { on: false }, 'an earlier save waiting, switched off meanwhile');   // "workiq": the earlier one's server name was not saved either

    // an earlier save waits; a later one needs a check of its own and gets it
    assert.equal((await save(onWith('workiq'))).status, 200);
    lm.hold = new Promise((r) => { release = r; });
    try {
      const earlier = save(otherServer('workiq2'));
      await until('the earlier save waiting for LM Studio', () => lm.held === 2);
      const later = await settled(save(otherServer('workiq3')));
      assert.equal(later?.status, 200, 'the later save is checked and saved without waiting for the earlier one');
      assert.equal((await settled(earlier))?.status, 409);
    } finally { release(); }
    await sleep(300);
    await everywhere(b, { on: true, server: 'workiq3' }, 'an earlier save waiting, another server meanwhile');

    // three: the first waits, and two more come in one right after the other. The last one counts.
    lm.hold = new Promise((r) => { release = r; });
    try {
      const first = save(otherServer('workiq2'));
      await until('the first save waiting for LM Studio', () => lm.held === 3);
      const second = save(otherServer('workiq4'));
      const third = await settled(save(off()));
      assert.equal(third?.status, 200);
      assert.equal((await settled(first))?.status, 409);
      const middle = (await settled(second))?.status;
      assert.ok([200, 409].includes(middle), 'the middle one was saved before the last came in, or was told that it was not');
      await sleep(300);
      await everywhere(b, { on: false, server: middle === 200 ? 'workiq4' : 'workiq3' }, 'three saves, the last one switches off');
    } finally { release(); }
    assert.doesNotMatch(b.log, /Unhandled|unhandled|TypeError/, b.log);
  });
}
test('Work IQ and a speech server on the internet: refused at the start and when Settings are saved; one in the own network is fine', async () => {
  const both = refusesToStart({ WORK_IQ: '1', STT_CMD: '', STT_URL: 'https://speech.example.com/v1', ALLOW_REMOTE: '1' });
  assert.equal(both.status, 1); assert.match(both.stderr, /Refusing to start.*Work IQ is on.*STT_URL \(speech\.example\.com\) is on the internet.*bridge\/\.env.*starts with STT_URL.*WORK_IQ=1/s);   // Settings cannot be opened then, so the lines are named
  const b = await startBridge({ STT_CMD: '', STT_URL: 'https://speech.example.com/v1', ALLOW_REMOTE: '1' });
  const { json: now } = await request(b.port, 'GET', 'settings');
  const r = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify(wholeForm(now, { workIq: true, workIqVia: 'lmstudio', workIqServer: 'workiq', workIqOk: true })) });
  assert.equal(r.status, 400); assert.match(r.json.error, /speech must be turned into text/);
  assert.equal((await request(b.port, 'GET', 'health')).json.workIq.on, false); assert.equal(readSettings(b.settingsFile).WORK_IQ, undefined);
  assert.equal((await startBridge({ WORK_IQ: '1', STT_CMD: '', STT_URL: 'http://192.168.1.50:9000/v1' })).child.exitCode, null);
});

test('the program\'s own screen says where questions and speech really go', async () => {
  const says = (llm, stt = 'here', workIq = false) => { const h = llm && { llm: { cloud: false, provider: 'LM Studio', ...llm }, stt: { mode: 'x', at: stt }, workIq: { on: workIq } }, { title, text } = privacyOf(h); return `${title}: ${text}`; };
  assert.equal(says({ at: 'here' }), 'Private: Answered on this computer.');
  assert.match(says({ at: 'network' }), /another computer in your network/); assert.match(says({ at: 'llm.example.com' }), /over the internet to llm\.example\.com/);
  for (const at of ['network', 'llm.example.com']) assert.doesNotMatch(says({ at }), /Private|this computer/);
  assert.match(says({ at: 'here' }, 'speech.example.com'), /^Speech goes to the internet: .*speech\.example\.com/); assert.match(says({ at: 'here' }, 'network'), /another computer in your network/);
  assert.match(says({ cloud: true, provider: 'OpenAI' }), /go to OpenAI/); assert.match(says(null), /Not running/); assert.match(says({ at: 'here' }, 'here', true), /^Work IQ is on/);
  // a wish for an app that goes to a company is added to it, unless that company gets the questions anyway
  const wish = (llm, to) => { const { title, text } = privacyOf({ llm: { cloud: false, provider: 'LM Studio', at: 'here', ...llm }, stt: { at: 'here' } }, to); return `${title}: ${text}`; };
  assert.equal(wish({}, 'Anthropic'), 'Private questions: Answered on this computer. App wishes go to Anthropic.');
  assert.match(wish({ at: 'network' }, 'OpenAI'), /in your network\. App wishes go to OpenAI\.$/);
  assert.doesNotMatch(wish({ cloud: true, provider: 'OpenAI' }, 'OpenAI'), /App wishes/);
  // a service that is not on this computer gets words from questions: said by name, on the phone's page too
  const h = (more = {}, llm = {}) => ({ llm: { cloud: false, provider: 'LM Studio', at: 'here', ...llm }, stt: { at: 'here' }, services: { outside: [], told: false, ...more } });
  const asks = 'To look something up, words from your question can go to Todoist, Notion.';
  assert.deepEqual(privacyOf(h()), { title: 'Private', text: 'Answered on this computer.', kind: '' }); assert.deepEqual(privacyOnPhone(h()), []);
  assert.deepEqual(privacyOf(h({ outside: ['Todoist', 'Notion'] })), { title: 'Private questions', text: `The model runs on this computer. ${asks}`, kind: '' });
  assert.deepEqual(privacyOnPhone(h({ outside: ['Todoist', 'Notion'] })), ['The model runs on the computer.', asks]);
  // a company's model: the calendar and the to-dos stay away from it unless that was allowed, and papers always do
  for (const say of [(x) => privacyOf(x).text, (x) => privacyOnPhone(x).join(' ')]) {
    const cloud = { cloud: true, provider: 'OpenAI', at: undefined };
    assert.match(say(h({}, cloud)), /go to OpenAI\. Your papers never do\. Your calendar and to-dos do not, unless you allow it under Connectors\. .*unless that is approved/);
    assert.match(say(h({ told: true }, cloud)), /Your papers never do\. What your calendar and services answer can go there too: you allowed it/);
    assert.match(say(h({ outside: ['Todoist'] }, cloud)), /can go to Todoist\./);
  }
  // before the program has answered, nothing is promised
  const html = fs.readFileSync(new URL('../panel.html', import.meta.url), 'utf8'); assert.match(html, /id="privacy" hidden><summary id="privacy-short"><\/summary><div class="in" id="privacy-all"><\/div>/); assert.doesNotMatch(html, /stay on this computer\.<\/div>/);
  // and the program tells it
  const b = await startBridge({ LLM_URL: 'https://llm.example.com/v1', ALLOW_REMOTE: '1' }), near = await startBridge({ LLM_URL: 'http://192.168.1.50:1234/v1' });
  assert.deepEqual([(await request(b.port, 'GET', 'health')).json.llm.at, (await request(near.port, 'GET', 'health')).json.llm.at], ['llm.example.com', 'network']);
});
test('the status names the services that get words from questions: not the calendar, the sample or what runs here, and no address', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-services-')); dataDirs.push(dir);
  fs.mkdirSync(path.join(dir, 'kept'), { recursive: true });
  const one = (id, name, kind, address) => ({ id, name, kind, made: 1, off: [], seen: {}, ...(address ? { secret: { address } } : {}) });
  const write = (list, more = {}) => fs.writeFileSync(path.join(dir, 'kept', 'connectors.json'), JSON.stringify({ encryptedOnly: false, cloudOk: '', list, ...more }));
  const b = await startBridge({ DATA_DIR: dir }), services = async () => (await request(b.port, 'GET', 'health')).json.services;
  assert.deepEqual(await services(), { outside: [], told: true });
  write([one('example', 'Sample', 'example'), one('cal', 'My calendar', 'calendar', 'https://calendar.example/secret-1'), one('own', 'Own tool', 'web', 'http://127.0.0.1:9/mcp'), one('todoist', 'Todoist', 'web', 'https://todo.example/secret-2')]);
  const got = await services(); assert.deepEqual(got, { outside: ['Todoist'], told: true }); assert.doesNotMatch(JSON.stringify(got), /secret|example/);
  // with Work IQ on, a service that is named in a question still gets words from it (docs/security.md)
  const iq = await startBridge({ DATA_DIR: dir, WORK_IQ: '1' }); assert.deepEqual((await request(iq.port, 'GET', 'health')).json.services.outside, ['Todoist']);
});
test('without LM Studio on this computer it says that no AI is chosen, not to press a button that is not there; a Chinese question gets it in Chinese', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-nohome-')); dataDirs.push(home);
  const nowhere = { LLM_URL: `http://127.0.0.1:${await freePort()}/v1`, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, ProgramFiles: home, PATH: '' };
  const b = await startBridge(nowhere), ask = async (text) => (await request(b.port, 'POST', 'ask-text', { headers: json, body: JSON.stringify({ text }) })).json.error;
  const words = 'No AI is chosen yet. Open Home and choose where the answers come from.', { llm } = (await request(b.port, 'GET', 'health')).json;
  assert.equal(llm.error, words); assert.equal(llm.code, 'unreachable'); assert.match(llm.none.zh, /还没有选择 AI/);
  assert.equal(await ask('Why is the sky blue?'), words); assert.match(await ask('天空为什么是蓝色的？'), /^还没有选择 AI。/);
  const bin = path.join(home, '.lmstudio', 'bin'); fs.mkdirSync(path.dirname(bin));                  // installed meanwhile, and never opened: nothing could start it
  assert.equal((await request(b.port, 'GET', 'health')).json.llm.error, words);
  fs.mkdirSync(bin); fs.writeFileSync(path.join(bin, process.platform === 'win32' ? 'lms.exe' : 'lms'), '');      // opened once
  assert.match((await request(b.port, 'GET', 'health')).json.llm.error, /Press Start LM Studio's server/);
});

test('with LOG_TEXT=1: a question asked while Work IQ was on is not printed, also when it is switched off before the answer is finished', async () => {
  reset();
  const b = await startBridge({ WORK_IQ: '1', LOG_TEXT: '1' });
  lm.slow = 800;                                                            // the answer stops half-way for a moment
  const asked = ask(b.port, 'when is my secret merger meeting');
  for (let i = 0; i < 100 && !lm.chats.length; i++) await sleep(20);
  assert.equal(lm.chats.length, 1, 'the question is with the model');
  const off = await request(b.port, 'POST', 'settings', { headers: json, body: JSON.stringify({ provider: 'lmstudio', workIq: false }) });
  assert.equal(off.json.workIq.on, false);
  await asked;
  await sleep(100);
  assert.doesNotMatch(b.log, /secret merger|Budget review/);
});
