// What a page hands the computer for "cancel my 9:30 alarm" (the time of day of each reminder, and from the chat and
// the Try box their names too) stays on the computer: it stands in no request to a model or a cloud service, in no
// log and in no saved file. On the real bridge, with one stand-in for every model that writes down all it is sent.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'alarm-bytes-check-key-0123456789';
const sent = [];
const model = http.createServer(async (req, res) => {
  const parts = []; for await (const c of req) parts.push(c);
  const raw = Buffer.concat(parts).toString(), body = raw ? JSON.parse(raw) : null;
  sent.push(`${req.method} ${req.url} ${raw}`);
  const out = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (req.url === '/api/v1/models') return out({ models: [{ type: 'llm', key: 'local-model', loaded_instances: [{ id: 'local-model', config: { context_length: 32768 } }], max_context_length: 32768 }] });
  if (!body) return out({ data: [{ id: 'local-model', created: 1 }] });
  if (req.url === '/api/v1/chat') return out({ output: [{ type: 'message', content: 'An answer.' }] });
  if (body.max_tokens === 1 || !body.stream) return out({ choices: [{ message: { role: 'assistant', content: 'none' }, finish_reason: 'stop' }] });
  res.setHeader('Content-Type', 'text/event-stream');
  res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'An answer.' } }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
});
await new Promise((r) => model.listen(0, '127.0.0.1', r));
const at = `http://127.0.0.1:${model.address().port}`;
after(() => { model.closeAllConnections(); model.close(); });

const PHONE = [{ seconds: 3600, label: 'Zuluring', left: 3000, at: true, clock: 193 }, { seconds: 3600, label: 'Zulutwo', left: 3000, at: true, clock: 193 }];   // 3:13
const TYPED = [{ label: 'Zuluchat', clock: 271 }, { label: 'Zuluother', clock: 271 }];                                                                               // 4:31
const PLAIN = ['What is the capital of France?', 'Tell me a joke.', 'What did I just do?', 'How long until my alarm?', 'Do I have anything later?', 'What do you know about me?',
  'What is next for me?', 'Should I leave now?', 'No, make it ten minutes.', 'Cancel the next one.', 'Undo that.', 'And the other one?', 'When do I have to get up?', '我接下来有什么安排？', 'Summarize this.',
  'Brief me.', "What's on today?", 'Is anything running?', 'And in an hour?', 'Ask the model what I should wear.', 'Stop it.'];
// said by the person, so the time is in their own words; what is answered must not travel on with the next question
const BY_TIME = [['Cancel my 3:13 alarm', 'What did you just tell me?'], ['Cancel my 4:31 alarm', 'Say that again.'], ['Cancel my 5:55 alarm', 'Why?'], ['取消3点13分的闹钟', '你刚才说了什么？']];
const NAMES = /zulu(?:ring|two|chat|other)/i, TIMES = /\b0?3:13\b|\b0?4:31\b|"clock"\s*:\s*"?(?:193|271)\b|3点13|4点31/i, REPLIES = /More than one is set|Nothing is set for|不止一个提醒/i;

// the present time is in some requests and in the log: at 3:13, or 3 minutes and 13 seconds past any hour, it was taken
// for one of the reminders above
const TEST_CLOCK_START = process.env.TEST_CLOCK_START ?? '12:10';

const filesUnder = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(path.join(dir, e.name)) : [path.join(dir, e.name)]));
async function run(extra, before) {
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-alarm-bytes-'));
  const unset = Object.fromEntries(['PROVIDER', 'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'ANTHROPIC_API_KEY', 'LLM_MODEL', 'LLM_API_KEY', 'WORK_IQ', 'WORK_IQ_CMD'].map((n) => [n, undefined]));
  const bridge = spawn(process.execPath, ['--import', new URL('./fixtures/start-clock.mjs', import.meta.url).href, path.join(here, '../server.mjs')], { env: cleanEnv({ ...unset, TZ: 'UTC', TEST_CLOCK_START, SETTINGS_FILE: path.join(dir, 'settings.env'), DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `${at}/v1`, STT_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', START_LM_STUDIO: '0', ...extra }), stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; bridge.stdout.on('data', (d) => { log += d; }); bridge.stderr.on('data', (d) => { log += d; });
  const call = (route, body, headers = {}) => fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, body === undefined ? { headers } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, text: await r.text() }));
  const wrong = [];
  try {
    for (let i = 0; ; i++) { try { if ((await call('health')).status === 200) break; } catch { /* not up yet */ } assert.ok(i < 200, `the bridge starts:\n${log}`); await new Promise((r) => setTimeout(r, 100)); }
    await before?.(call);
    sent.length = 0;
    const tools = (about) => ({ 'X-Tools': Buffer.from(JSON.stringify({ about, has: ['timer'], timers: PHONE, hour12: false })).toString('base64') });
    const ways = {
      // the glasses, with the timers on the display and without
      phone: async (text, i) => { const r = await call('ask-text', { text }, tools(i % 2 ? { kind: 'timer', timers: PHONE } : null)); return r; },
      // typed on the computer, in the chat and the Try box
      chat: async (text) => { const r = await call('chat/say', { text, language: 'en', zone: 'UTC', at: { screen: 'try', around: { alarms: TYPED } } }, { Origin: `http://127.0.0.1:${port}` }); return r; },
    };
    for (const [way, say] of Object.entries(ways)) {
      let from = sent.length, i = 0;
      for (const text of PLAIN) { const r = await say(text, i++); assert.equal(r.status, 200, `${way} ${text}: ${r.text.slice(0, 200)}`); }
      for (const s of sent.slice(from)) { if (NAMES.test(s)) wrong.push(`${way}: a name in a request: ${s.match(new RegExp(`.{0,120}${NAMES.source}.{0,60}`, 'i'))?.[0]}`); if (TIMES.test(s)) wrong.push(`${way}: a time in a request: ${s.match(new RegExp(`.{0,120}(?:${TIMES.source}).{0,60}`, 'i'))?.[0]}`); }
      // "Ask the AI anyway" in the chat goes straight to the model
      if (way === 'chat') { const r = await call('chat/say', { text: 'What is a haiku?', anyway: true, language: 'en', zone: 'UTC', at: { screen: 'try', around: { alarms: TYPED } } }, { Origin: `http://127.0.0.1:${port}` }); assert.equal(r.status, 200, r.text); for (const s of sent.slice(from)) if (NAMES.test(s) || TIMES.test(s)) wrong.push(`ask anyway: ${s.slice(0, 200)}`); }
      from = sent.length;
      for (const [order, next] of BY_TIME) { await say(order, i++); await say(next, i++); }
      for (const s of sent.slice(from)) if (NAMES.test(s) || REPLIES.test(s)) wrong.push(`${way}: the answer about a time travels on: ${s.match(new RegExp(`.{0,120}(?:${NAMES.source}|${REPLIES.source}).{0,60}`, 'i'))?.[0]}`);
    }
  } finally {
    if (bridge.exitCode === null) { bridge.kill(); await stopped(bridge).catch(() => {}); }
  }
  if (NAMES.test(log) || TIMES.test(log)) wrong.push(`in the log: ${log.match(new RegExp(`.*(?:${NAMES.source}|${TIMES.source}).*`, 'i'))?.[0]}`);
  for (const f of filesUnder(dir)) { const s = fs.readFileSync(f, 'utf8'); const hit = s.match(new RegExp(`.{0,120}(?:${NAMES.source}|${TIMES.source}).{0,60}`, 'i')); if (hit) wrong.push(`saved in ${path.relative(dir, f)}: ${hit[0]}`); }
  fs.rmSync(dir, { recursive: true, force: true });
  assert.ok(sent.some((s) => /capital of France/.test(s)), 'a model was asked, so there was something to look at');
  assert.deepEqual([...new Set(wrong)], []);
}

const cloud = { PROVIDER: 'openai', OPENAI_API_KEY: 'made-up-cloud-key', OPENAI_BASE_URL: `${at}/v1` };
test('a cloud model answers, the switch for the apps off', { timeout: 120000 }, () => run(cloud));
test('a cloud model answers, the switch for the apps on', { timeout: 120000 }, () => run(cloud, async (call) => { const r = await call('pc/assistant-may', { appsSeen: true, company: 'OpenAI' }); assert.equal(r.status, 200, r.text); }));
test('the model on this computer answers', { timeout: 120000 }, () => run({}));
test('Work IQ is on', { timeout: 120000 }, () => run({ WORK_IQ: '1', WORK_IQ_CMD: `"${process.execPath}" "${path.join(here, 'fixtures', 'fake-workiq.mjs')}"` }));
