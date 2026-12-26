// A whole day with CanUEven, for real: the app is started as the start files start it, and lived
// with from the first start to the evening, with stand-ins for LM Studio, a cloud service and the
// things that can be connected. Not part of "npm test": by hand it is "node test/real-day.mjs",
// on Windows, a Mac or Linux. It needs no internet, no keys and no LM Studio. Where Playwright's
// browser is present it also opens the computer's screens and the phone page.
//
// After every step it compares with what a person should see and looks at the files left behind.
// One line for each step; a line that starts with FAULT says what did not happen, and the program
// then ends with a failure. Everything happens in a temporary folder with made-up values, which is
// removed at the end ("--keep" leaves it; "--verbose" also shows what the app printed).
//
// This same file is also loaded into the app under test: as the clock that can be moved (the
// computer that sleeps) and as the speech-to-text program ("say"), which "hears" what a file says.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const me = fileURLToPath(import.meta.url);
const here = path.dirname(me);

if (new URL(import.meta.url).searchParams.has('app')) {   // (said in the address: paths can be spelled two ways)
  // ---- inside the app: a clock that the day can move forward ------------------------------
  const Real = Date;
  let ahead = 0;
  globalThis.Date = class extends Real {
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + ahead); }
    static now() { return Real.now() + ahead; }
  };
  process.on('message', (m) => { if (typeof m?.ahead === 'number') { ahead = m.ahead; process.send({ ahead }); } });
  process.channel?.unref();
} else if (process.argv[2] === 'say') {
  process.stdout.write(fs.readFileSync(process.env.DAY_SAID, 'utf8'));
} else {
  await day();
}

async function day() {
const { cleanEnv } = await import('./helpers.mjs');
const { freePort } = await import('./fixtures/port.mjs');
const { fakeService, fakeCalendar } = await import('./fixtures/connect-servers.mjs');
const { phone: sealedPhone, fetchAs } = await import('./fixtures/listener.mjs'), { savedCode } = await import('../sealed.mjs');
const { watchEnv, readLog } = await import('./fixtures/watch.mjs');       // watches the app from outside: every file, connection and program

const keep = process.argv.includes('--keep'), verbose = process.argv.includes('--verbose');
const temp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'canueven-day-'));
const data = path.join(temp, "José's data & more"), home = path.join(temp, 'home');
fs.mkdirSync(data); fs.mkdirSync(home);
const saidFile = path.join(temp, 'said.txt'), watchedLog = path.join(temp, 'watched.jsonl');
// Made-up words that must never be on disk (questions and answers are not saved), and some that are kept on purpose.
const UNSAVED = ['zumbrella', 'tamarind', 'marzipan', 'marigold', 'sassafras', 'snapdragon', 'persimmon', 'hollyhock', 'foxgloves'], KEPT = 'Quokkalane';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const began = Date.now();

// ---- the report ------------------------------------------------------------------------------
const faults = [];
let current = '', unseen = false;
const fault = (what) => { faults.push(`${current}: ${what}`); console.log(`        FAULT  ${what}`); };
const expect = (ok, what) => { if (!ok) fault(what); return Boolean(ok); };
const shows = (got, pattern, what) => expect(pattern.test(got ?? ''), `${what}: expected ${pattern}, the person saw ${JSON.stringify(String(got ?? '').slice(0, 200))}`);
const note = (text) => console.log(`        ${text}`);
async function step(name, does) {
  current = name;
  const at = Date.now(), before = faults.length;
  try { await does(); } catch (e) { fault(`${e.message}${verbose ? `\n${e.stack}` : ''}`); }
  console.log(`${faults.length === before ? 'ok   ' : 'FAIL '} ${((Date.now() - at) / 1000).toFixed(1).padStart(5)} s  ${name}`);
}

// ---- stand-in: the model (LM Studio on this computer, and a cloud service) -------------------
const APP = `app({
  start(g) { this.n = g.load('n') || 0; this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Glasses: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },
});`;
const model = { local: [], cloud: [], slow: 0, down: false };
const chinese = (t) => /[㐀-鿿]/.test(t);
function answerFor(asked) {
  const all = JSON.stringify(asked.messages), last = String(asked.messages.at(-1)?.content?.[0]?.text ?? asked.messages.at(-1)?.content ?? '');
  if (/g\.draw|g\.show/.test(all) && /CANNOT:/.test(all)) return `NAME: Water Count\nABOUT: Counts glasses of water\n\`\`\`js\n${APP}\n\`\`\``;
  if (/add-task/.test(all) && !/find-tasks result/.test(all)) return 'add-task\ncontent: buy lamp oil';
  if (/find-tasks/.test(all)) return 'find-tasks\nquery: lamp';
  const wish = last.split('\n')[0];
  return chinese(wish) ? '这是模型的回答。snapdragon' : 'The model says: noted, snapdragon.';
}
function standInModel(into) {
  return http.createServer((req, res) => {
    const body = [];
    req.on('data', (c) => body.push(c));
    req.on('end', () => {
      const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      if (model.down) return res.destroy();
      if (req.url.endsWith('/api/v1/models')) return out(200, { models: [{ type: 'llm', key: 'google/gemma-3-4b', display_name: 'Gemma 3 4B', loaded_instances: [{ id: 'google/gemma-3-4b' }] }] });
      if (req.url.startsWith('/v1/models')) return out(200, { data: [{ id: 'gpt-6.3-astra' }] });
      if (!req.url.startsWith('/v1/chat/completions')) return out(404, { error: 'not found' });
      const asked = JSON.parse(Buffer.concat(body).toString());
      into.push(asked);
      const content = answerFor(asked);
      const t = setTimeout(() => {
        if (!asked.stream) return out(200, { choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] });
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.end(`data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
      }, model.slow);
      res.on('close', () => clearTimeout(t));
    });
  });
}
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)));
const lmServer = standInModel(model.local), cloudServer = standInModel(model.cloud);
const lmUrl = await listen(lmServer), cloudUrl = await listen(cloudServer);
const service = await fakeService({ twist: { call: (m, res, answer) => answer({ content: [{ type: 'text', text: m.params.name === 'find-tasks' ? 'Buy lamp wick' : 'Added.' }] }) } });
const ahead = (days, hour) => { const d = new Date(Date.now() + days * 86400000), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(hour)}0000`; };
// (something on each of the next days, so that "tomorrow" has it after the night too)
const events = [1, 2, 3].map((d) => `BEGIN:VEVENT\r\nUID:${d}\r\nDTSTART:${ahead(d, 16)}\r\nDTEND:${ahead(d, 17)}\r\nSUMMARY:Quillfeather dentist\r\nEND:VEVENT\r\n`).join('');
const calendar = await fakeCalendar(() => [200, { 'Content-Type': 'text/calendar' }, `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${events}END:VCALENDAR\r\n`]);

// ---- the app under test ----------------------------------------------------------------------
const port = await freePort();
const env = cleanEnv({
  PORT: String(port), HOST: '127.0.0.1', DATA_DIR: data, SETTINGS_FILE: path.join(data, '.env'), OPEN_BROWSER: '0', OWN_WINDOW: '0',
  START_LM_STUDIO: '0', LLM_URL: `${lmUrl}/v1`, OPENAI_BASE_URL: `${cloudUrl}/v1`, HOME: home, USERPROFILE: home,
  APPDATA: path.join(home, 'AppData'), LOCALAPPDATA: path.join(home, 'Local'),
  STT_CMD: `"${process.execPath}" "${me}" say`, DAY_SAID: saidFile,
  ...watchEnv(watchedLog, [...UNSAVED, KEPT]),
});
let app = null, scanned = null, key = '', printed = '', clockAhead = 0;
/** also, extra: further stand-ins to load into it, and settings that differ (undefined: not set). */
async function startApp({ also = [], extra = {} } = {}) {
  const hooks = [`${pathToFileURL(me).href}?app`, ...also.map((f) => pathToFileURL(path.join(here, 'fixtures', f)).href)].flatMap((f) => ['--import', f]);
  const set = Object.fromEntries(Object.entries({ ...env, ...extra }).filter(([, v]) => v !== undefined));
  const at = Date.now();
  const child = spawn(process.execPath, [...hooks, path.join(here, '..', 'start.mjs')], { env: set, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (t) => { printed += t; if (verbose) process.stdout.write(t); });
  child.on('error', () => {});
  app = { child, gone: new Promise((r) => child.once('exit', r)) };
  const from = printed.length;
  for (; ; await sleep(50)) {
    if (child.exitCode !== null) throw new Error(`the app ended at its start:\n${printed.slice(from).slice(-1500)}`);
    if (Date.now() - at > 60000) throw new Error('the app was not up after 60 seconds');
    try { key = fs.readFileSync(path.join(data, '.bridge-token'), 'utf8').trim(); if (key && (await call('pc', undefined, { quick: true })).status === 200) break; } catch { /* not yet */ }
  }
  if (clockAhead) await moveClock(0);
  return Date.now() - at;
}
async function endApp({ outright = false } = {}) {
  if (!app) return;
  app.child.kill(outright ? 'SIGKILL' : 'SIGTERM');
  await app.gone;
  app = null;
}
function moveClock(ms) {
  clockAhead += ms;
  const gone = app.gone.then(() => { throw new Error('the app is not running any more'); });
  return Promise.race([gone, new Promise((r) => { app.child.once('message', r); app.child.send({ ahead: clockAhead }, () => {}); })]);
}

// ---- what the computer's screen and the phone send -------------------------------------------
/** route as the page names it. from: 'pc' (a browser on this computer), 'phone' or 'old phone'. */
async function call(route, body, { from = 'pc', type, headers = {}, raw, quick = false, abortAfter } = {}) {
  if (from === 'phone') return fromPhone(route, body, { type, headers, raw, abortAfter });
  const host = from === 'pc' ? `localhost:${port}` : `192.168.1.20:${port}`;                  // 'old phone': it still has a code from before, and does not seal
  const bytes = raw ?? (body === undefined ? undefined : Buffer.from(JSON.stringify(body)));
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method: bytes === undefined ? 'GET' : 'POST', path: `/k/${key}/${route}`,
      headers: { Host: host, ...(bytes === undefined ? {} : { 'Content-Type': type ?? 'application/json', 'Content-Length': bytes.length, Origin: `http://${host}` }), ...headers } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('close', () => { if (!res.complete) reject(new Error(`${route}: the answer broke off`)); });
      res.on('end', () => {
        const text = Buffer.concat(parts).toString();
        let json = null; try { json = JSON.parse(/ndjson/.test(res.headers['content-type']) ? text.trim().split('\n').at(-1) : text); } catch { /* not JSON */ }
        resolve({ status: res.statusCode, text, json, type: res.headers['content-type'] });
      });
    });
    r.on('error', reject);
    r.setTimeout(quick ? 2000 : 60000, () => r.destroy(new Error(`${route}: no answer after ${quick ? 2 : 60} seconds`)));
    if (abortAfter) setTimeout(() => { r.destroy(); resolve({ status: 0, text: '', json: null }); }, abortAfter);
    r.end(bytes);
  });
}
/** The phone scans the code on Home once in the morning, and sends everything sealed (glasses/line.js). */
async function fromPhone(route, body, { type = 'application/json', headers, raw, abortAfter }) {
  scanned ??= sealedPhone(port, savedCode(path.join(data, '.bridge-seal'), key), { fetch: fetchAs(port, `192.168.1.20:${port}`) });
  const { ask: send } = await scanned, bytes = raw ?? (body === undefined ? undefined : JSON.stringify(body)), signal = AbortSignal.timeout(abortAfter ?? 60000);
  try {
    const res = await send(route, { method: bytes === undefined ? 'GET' : 'POST', headers: { ...(bytes === undefined ? {} : { 'Content-Type': type }), ...headers }, body: bytes, signal });
    const text = await res.text(), kind = res.headers.get('content-type');
    let json = null; try { json = JSON.parse(/ndjson/.test(kind) ? text.trim().split('\n').at(-1) : text); } catch { /* not JSON */ }
    return { status: res.status, text, json, type: kind };
  } catch (e) { if (abortAfter && signal.aborted) return { status: 0, text: '', json: null }; throw e; }
}
/** A call that must work: its answer. */
async function ok(route, body, opts) {
  const r = await call(route, body, opts);
  if (r.status !== 200) throw new Error(`${route} answered ${r.status}: ${r.text.slice(0, 200)}`);
  return r.json ?? r.text;
}
const phone = (route, body) => ok(route, body, { from: 'phone' });
const tools = () => ({ 'X-Tools': Buffer.from(JSON.stringify({ about: null })).toString('base64') });
/** Everything the model was given for the last question. */
const told = () => JSON.stringify(model.local.at(-1)?.messages ?? '');
/** Typed on the phone page. */
async function ask(text) {
  const r = await call('ask-text?stream=live', { text }, { from: 'phone', headers: tools() });
  if (r.status !== 200) throw new Error(`"${text}" answered ${r.status}: ${r.text.slice(0, 200)}`);
  return r.json;
}
/** So many seconds of something like speech, as the glasses send sound: 16000 numbers a second. */
function sound(seconds) {
  const pcm = Buffer.alloc(16000 * 2 * seconds);
  for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.round(Math.sin(i / 6) * 9000 * (i % 8000 < 6000 ? 1 : 0.02)), i * 2);
  return pcm;
}
/** Spoken to the glasses: sound goes to the computer, is turned into words, and is answered. */
async function speak(text) {
  fs.writeFileSync(saidFile, text);
  const pcm = sound(2);
  const r = await call('ask-audio?stream=live', null, { from: 'phone', raw: pcm, type: 'application/octet-stream', headers: tools() });
  if (r.status !== 200) throw new Error(`spoken "${text}" answered ${r.status}: ${r.text.slice(0, 200)}`);
  expect(r.json?.heard === text, `the words shown as heard are ${JSON.stringify(r.json?.heard)}, not ${JSON.stringify(text)}`);
  return r.json;
}

// ---- looking at the files --------------------------------------------------------------------
function files(dir = data) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
const holding = (word) => files().filter((f) => fs.readFileSync(f).includes(word)).map((f) => path.relative(data, f));
const leftOvers = () => files().filter((f) => /\.(tmp|new|part|partial)$/.test(f)).map((f) => path.relative(data, f));
function tidy(when) { expect(!leftOvers().length, `half-written files ${when}: ${leftOvers().join(', ')}`); }

// =============================================================================================
console.log(`A day with CanUEven on ${os.type()} ${os.release()}, ${process.arch}, Node.js ${process.versions.node}`);
try {
await step('first start, nothing chosen', async () => {
  note(`the app was up in ${((await startApp()) / 1000).toFixed(1)} s`);
  const s = await ok('settings'), h = await ok('health'), pc = await ok('pc');
  expect(s.provider === 'lmstudio' && !s.workIq?.on, `nothing chosen should mean the model on this computer and Work IQ off, not ${s.provider}, Work IQ ${JSON.stringify(s.workIq)}`);
  expect(h.llm.ok, `the status says the model is not ready: ${h.llm.error}`);
  expect(pc.version && pc.localOnly === true, 'Home knows the version and that only this computer is listened to');
  expect(/\/k\/[^/\s]+\//.test(printed), 'the start window prints the address of the screen');
  expect(fs.existsSync(path.join(data, '.bridge-token')), 'a key for the phone was made');
});

await step("the computer's screen loads whole", async () => {
  const seen = new Set();
  const load = async (route) => {
    if (seen.has(route)) return;
    seen.add(route);
    const r = await call(route);
    if (!expect(r.status === 200, `${route} answered ${r.status}`)) return;
    const base = route.includes('/') ? route.slice(0, route.lastIndexOf('/') + 1) : '';
    for (const [, to] of r.text.matchAll(/(?:<script[^>]*\ssrc=|^\s*(?:import|export)\b[^'"\n]*?from\s*|^\s*import\s*|\bimport\()\s*['"]([^'"]+\.js)['"]/gm)) await load(new URL(to, `http://x/${base}`).pathname.slice(1));
  };
  await load('panel');
  await load('');
  note(`${seen.size} parts of the screen and the phone page were fetched`);
});

await step('choosing an AI: a cloud service and back', async () => {
  const models = await ok('settings/models', { provider: 'openai', apiKey: 'sk-made-up-0000' });
  expect(models.models?.some((m) => m.id === 'gpt-6.3-astra'), 'the list of models of the service is shown');
  const unticked = await call('settings', { provider: 'openai', apiKey: 'sk-made-up-0000' });
  shows(unticked.json?.error, /Tick the box/, 'without the tick, no cloud service');
  await ok('settings', { provider: 'openai', apiKey: 'sk-made-up-0000', model: 'gpt-6.3-astra', cloudOk: true });
  const local = model.local.length, cloud = model.cloud.length;
  shows((await ask('Why is the sky blue?')).reply, /The model says/, 'a question to the cloud service');
  expect(model.cloud.length === cloud + 1 && model.local.length === local, 'the question went to the chosen cloud service only');
  const seen = JSON.stringify(await ok('settings'));
  expect(!seen.includes('sk-made-up-0000'), 'Settings does not show the key again');
  await ok('settings', { provider: 'lmstudio' });
  await ok('settings', { removeKey: 'openai' });
  expect(!holding('sk-made-up-0000').length, `the removed key is still in ${holding('sk-made-up-0000').join(', ')}`);
  tidy('after saving Settings');
});

await step('the phone page connects', async () => {
  const page = await phone('');
  shows(page, /CanUEven/, 'the page');
  expect((await phone('health')).ok === true, 'the phone is told the computer is ready');
  expect((await ok('pc')).phoneSeenAt > 0, 'Home notices the phone');
  expect((await call('settings', undefined, { from: 'phone' })).status === 404, 'the phone cannot read Settings');
  // a phone that still holds the code of an earlier time: it is told, and so is Home
  const mine = key;
  key = 'an-old-code-0000000000000000000';
  const old = await call('', undefined, { from: 'old phone', headers: { Accept: 'text/html' } }).finally(() => { key = mine; });
  expect(old.status === 404 && /scan|code/i.test(old.text), `a phone with an old code sees: ${JSON.stringify(old.text.slice(0, 120))}`);
  expect((await ok('pc')).phoneOldCodeAt > 0, 'Home is told that a phone came with an old code');
});

await step('questions and orders, typed and spoken, English and Chinese', async () => {
  // [how, sentence, what the person sees: a tool that opens, or words of the reply]
  const MODEL = /The model says|这是模型的回答|這是模型的回答/;
  const day = [
    ['ask', 'Why is the sky blue?', MODEL], ['ask', 'Why is that?', MODEL], ['ask', '天为什么是蓝色的？', MODEL], ['speak', 'What goes well with roast persimmon?', MODEL], ['speak', '烤茴香配什么好吃？', MODEL],
    ['ask', `Tell me something about a ${UNSAVED[0]}`, MODEL],
    ['ask', 'What is a 20% tip on $64?', /12\.80/], ['speak', 'What is 15 times 12?', /180/], ['ask', '120块四个人平分每人多少钱？', /30/], ['ask', 'What time is it in Tokyo?', /Tokyo/i], ['ask', '东京现在几点？', /东京/], ['ask', 'How many days until Christmas?', /\d|today|tomorrow/i],
    ['ask', 'Set a timer for ten minutes', { kind: 'timer' }], ['speak', 'Set a timer for five minutes', { kind: 'timer' }], ['ask', '十分钟计时', { kind: 'timer' }], ['ask', 'Remind me in an hour to call home', { kind: 'timer' }], ['ask', '一小时后提醒我打电话回家', { kind: 'timer' }],
    ['ask', 'Shopping list with milk, eggs and bread', { kind: 'list' }], ['speak', 'Shopping list with rice and tea', { kind: 'list' }], ['ask', '购物清单，牛奶、鸡蛋和面包', { kind: 'list' }],
    ['ask', 'Start a focus session', { kind: 'focus' }], ['ask', 'Start a breathing exercise', /./], ['speak', '开始专注', { kind: 'focus' }],
    ['ask', 'Start captions', { kind: 'captions' }], ['ask', '开始字幕', { kind: 'captions' }],
    ['ask', 'Open Time Plan', { kind: /app/ }], ['speak', '打开两小时计划', { kind: /app/ }], ['ask', 'Show my apps', /app|Time Plan/i], ['ask', '我有哪些应用？', /应用|两小时计划/],
    ['ask', 'What can you do?', /./], ['speak', '你能做什么？', /./], ['ask', 'What do you hold?', /./], ['ask', 'Which model are you?', /gemma/i], ['ask', '你用的是什么模型', /gemma/i], ['ask', 'Is this private?', /./],
    ['ask', 'New conversation', /forgotten/], ['ask', '新的对话', /忘掉/],
    ['ask', 'Where did I park?', /./], ['speak', 'Why do cats purr?', MODEL], ['ask', '猫为什么打呼噜？', MODEL],
    ['ask', 'Explain inflation in simple words', MODEL], ['speak', '用简单的话解释通货膨胀', MODEL],
  ];
  let slowest = 0, total = 0;
  for (const [how, text, want] of day) {
    current = `questions and orders: "${text}"`;
    const at = Date.now();
    const got = await (how === 'speak' ? speak(text) : ask(text));
    if (text === 'Why is that?') expect(told().includes('Why is the sky blue?'), 'the model is not told what was asked just before, so a follow-up cannot be understood');
    const took = Date.now() - at;
    total += took; slowest = Math.max(slowest, took);
    if (want instanceof RegExp) shows(got.reply, want, `"${text}"`);
    else expect(got.tool && (want.kind instanceof RegExp ? want.kind.test(got.tool.kind) : got.tool.kind === want.kind), `"${text}" should open ${want.kind} on the glasses, got ${got.tool?.kind ?? 'no tool'} and ${JSON.stringify(got.reply?.slice(0, 120))}`);
    if (chinese(text) && got.reply && got.tool?.kind !== 'glassapp') expect(chinese(got.reply), `"${text}" was answered without Chinese: ${JSON.stringify(got.reply.slice(0, 120))}`);
  }
  current = 'questions and orders';
  note(`${day.length} said; ${Math.round(total / day.length)} ms on average, the slowest ${slowest} ms`);
  expect(!holding(UNSAVED[0]).length, `a question was saved, in ${holding(UNSAVED[0]).join(', ')}`);
  tidy('after the questions');
});

await step('the sound in pieces, as the glasses send it', async () => {
  const id = 'ab'.repeat(12);
  const first = await call(`hear?id=${id}&from=0`, null, { from: 'phone', raw: Buffer.alloc(0), type: 'application/octet-stream' });
  expect(first.status === 200 && (first.json.got === 0 || first.json.off === true), `the first piece: ${first.status} ${first.text.slice(0, 100)}`);
  const last = await call(`ask-audio?stream=live&id=${id}&from=32000`, null, { from: 'phone', raw: Buffer.alloc(3200), type: 'application/octet-stream' });
  expect(last.json?.resend === true, 'a recording whose first pieces never arrived is asked for again, whole');
});

// The hearing that comes with CanUEven: the sound arrives in pieces while the person speaks. Only the
// speech model itself is made up (its words are among the few in fixtures/fake-model.mjs).
await step('speaking, with the hearing built into CanUEven', async () => {
  const { FILES } = await import('./fixtures/fake-model.mjs');
  const models = path.join(data, 'models', 'sensevoice-small');
  fs.mkdirSync(models, { recursive: true });
  for (const f of FILES) fs.writeFileSync(path.join(models, f.name), f.text);
  await endApp();
  await startApp({ also: ['fake-speech-hook.mjs', 'fake-transformers-hook.mjs'], extra: { STT_CMD: undefined, BETTER_HEARING: '1', FAKE_SPEECH: 'what is the secret', FAKE_SPEECH_FROM: 'http://127.0.0.1:9' } });
  const h = (await phone('health')).stt;
  if (!expect(h.ok, `the hearing is not ready: ${h.error ?? JSON.stringify(h)}`)) return;
  const all = sound(3), id = 'cd'.repeat(12);
  let sent = 0, words = '';
  for (const to of [32000, 64000, all.length]) {
    const r = await ok(`hear?id=${id}&from=${sent}`, null, { from: 'phone', raw: all.subarray(sent, to), type: 'application/octet-stream' });
    if (!expect(r.got > sent, `a piece of the sound was not taken: ${JSON.stringify(r)}`)) break;
    sent = r.got; words = r.text || words;
    await sleep(100);
  }
  shows(words, /what/, 'words appear while the person speaks');
  const got = await ok(`ask-audio?stream=live&id=${id}&from=${sent}`, null, { from: 'phone', raw: all.subarray(sent), type: 'application/octet-stream' });
  shows(got.heard, /what is the secret/, 'what was heard');
  shows(got.reply, /The model says/, 'and it is answered');
  const caption = await ok('do/captions-hear?lang=en', null, { from: 'phone', raw: sound(2), type: 'application/octet-stream' });
  shows(caption.text, /what/, 'a caption');
  await endApp();
  await startApp();
  tidy('after speaking');
});

await step('notes and papers', async () => {
  shows((await ask(`Remember that I parked at ${KEPT}`)).reply, /My things/i, 'before keeping is switched on, how to switch it on is said');
  await ok('pc/kept-switch', { on: true });
  const kept = await ask(`Remember that I parked at ${KEPT}`);
  if (!expect(kept.tool?.id, `a note should wait for a tap: ${JSON.stringify(kept.reply)}`)) return;
  expect(!holding(KEPT).length, 'nothing is kept before the tap');
  expect((await phone('do/kept-yes', { id: kept.tool.id })).ok !== false, 'the tap kept it');
  shows((await ask('Where did I park?')).reply, new RegExp(KEPT), 'the note is found again');
  expect((await ok('pc/kept')).items.some((i) => JSON.stringify(i).includes(KEPT)), 'My things shows the note');
  await ok('pc/papers-paste', { name: 'Lease', text: 'The rent for Marmalade Cottage is due on the third of each month. The notice period is two months.' });
  expect((await ok('pc/papers')).papers.length === 1, 'the paper is listed');
  shows((await ask('In my papers, when is the rent due?')).reply, /third of each month/, 'the sentence of the paper');
  tidy('after notes and papers');
});

await step('an app asked for, built, opened and tapped', async () => {
  const wish = await ask('Make me an app that counts glasses of water and draws a wave');
  if (!expect(wish.tool?.id, `asking for an app showed no progress on the glasses: ${JSON.stringify(wish.reply)}`)) return;
  let news;
  for (let i = 0; i < 200; i++) { news = await phone(`do/builder-news?id=${wish.tool.id}`); if (news.state === 'ready' || news.state === 'failed') break; await sleep(100); }
  expect(news.state === 'ready', `the app was not built: ${news.state} ${news.why ?? ''}`);
  const own = await ok('pc/own-apps');
  const made = own.apps.find((a) => a.name === 'Water Count');
  if (!expect(made, 'the new app is listed on the computer')) return;
  const opened = await ask('Open Water Count');
  expect(/app/.test(opened.tool?.kind ?? ''), `the new app does not open by its name: ${JSON.stringify(opened.reply)}`);
  const run = await phone('do/app-open', { id: made.id, lang: 'en' });
  shows(JSON.stringify(run), /Glasses: 0/, "the app's first screen");
  const tapped = await phone('do/app-touch', { s: run.view.id, n: run.view.n, what: 'tap', seen: 2000, lang: 'en' });
  shows(JSON.stringify(tapped), /Glasses: 1/, 'a tap counts one');
  await phone('do/app-close', { s: run.view.id });
  tidy('after building');
});

await step('a calendar and a service connected, read, changed after the tap', async () => {
  await ok('pc/connect-calendar', { address: calendar.address, name: 'Home' });
  shows((await ask('What is on my calendar tomorrow?')).reply, /Quillfeather dentist/, 'the calendar');
  await ok('pc/connect-service', { address: service.address, name: 'Notes box' });
  expect((await ok('pc/connect')).list.length === 2, 'Connectors lists both');
  shows((await ask('Ask Notes box for the lamp task')).reply, /The model says[^]*Notes box/, 'a look in the service');
  expect(service.calls.some((c) => c[0] === 'find-tasks'), 'the service was not asked');
  expect(told().includes('Buy lamp wick'), 'what the service answered did not reach the model');
  const before = service.calls.length;
  const change = await ask('In Notes box, add buy lamp oil');
  if (!expect(change.tool?.kind === 'connect' && change.tool.id, `a change should wait for a tap: ${JSON.stringify(change.reply)}`)) return;
  expect(!service.calls.slice(before).some((c) => c[0] === 'add-task'), 'nothing was sent before the tap');
  expect((await phone('do/connect-yes', { id: change.tool.id })).ok === true, 'the tap did it');
  expect(service.calls.slice(before).filter((c) => c[0] === 'add-task').length === 1, 'and it was sent once');
  await call('do/connect-yes', { id: change.tool.id }, { from: 'phone' });
  expect(service.calls.slice(before).filter((c) => c[0] === 'add-task').length === 1, 'a second tap sends nothing more');
});

await step('Wi-Fi lost and back', async () => {
  model.slow = 3000;
  await call('ask-text?stream=live', { text: 'A question that the Wi-Fi cuts off, about marzipan' }, { from: 'phone', abortAfter: 500 });
  model.slow = 0;
  await sleep(200);
  shows((await ask('Why do leaves turn red?')).reply, /The model says/, 'the next question after the Wi-Fi is back');
  expect(!JSON.stringify(model.local.at(-1).messages).includes('marzipan'), 'the question that got no answer is not part of the conversation');
  model.down = true;
  const failed = await call('ask-text', { text: 'Is anybody there?' }, { from: 'phone' });
  model.down = false;
  const words = failed.json?.error ?? failed.json?.reply;
  shows(words, /LM Studio|model|No AI is chosen/i, 'with the model gone, a sentence that says what is wrong');
  expect(!/ECONN|TypeError|fetch failed|\bat \w+ \(/.test(words ?? ''), `not a program's error: ${words}`);
  shows((await ask('Are you back?')).reply, /The model says/, 'and it works again');
});

await step('the computer asleep for the night (the clock jumps)', async () => {
  await ask('Tell me about the marigold');
  await moveClock(9 * 3600 * 1000);
  shows((await ask('Why is that?')).reply, /The model says/, 'a question after the sleep');
  expect(!JSON.stringify(model.local.at(-1).messages).includes('marigold'), 'last night\'s conversation is not carried over');
  shows((await ask('Where did I park?')).reply, new RegExp(KEPT), 'the note is still there');
  expect((await phone('health')).ok === true, 'the phone is told it is ready');
});

await step('the app ended outright and started again', async () => {
  const oldKey = key; 
  model.slow = 4000;
  const cut = ask('An answer that never comes, about tamarind').catch(() => null);
  await sleep(300);
  await endApp({ outright: true });
  model.slow = 0;
  await cut;
  note(`up again in ${((await startApp()) / 1000).toFixed(1)} s`);
  expect(key === oldKey, 'the phone\'s key is the same, so the phone keeps working');
  shows((await ask('Where did I park?')).reply, new RegExp(KEPT), 'the note');
  expect((await ok('pc/papers')).papers.length === 1, 'the paper is there');
  expect((await ok('pc/own-apps')).apps.some((a) => a.name === 'Water Count'), 'the built app is there');
  shows((await ask('What is on my calendar tomorrow?')).reply, /Quillfeather dentist/, 'the calendar');
  expect(!holding('tamarind').length, `the question under way was saved, in ${holding('tamarind').join(', ')}`);
  tidy('after the restart');
});

await step('Settings changed in two windows at once', async () => {
  const [a, b] = await Promise.all([call('settings', { language: 'zh' }), call('settings', { showThinking: true })]);
  for (const r of [a, b]) expect(r.status === 200 || (r.status === 409 && /another window/.test(r.json?.error ?? '')), `one window got ${r.status}: ${r.text.slice(0, 200)}`);
  expect(a.status === 200 || b.status === 200, 'neither window saved');
  const now = await ok('settings');
  if (a.status === 200) expect(now.language === 'zh', `the first window was told it was saved, but the language is ${JSON.stringify(now.language)}`);
  if (b.status === 200) expect(now.showThinking === true, 'the second window was told it was saved, but it is not');
  await endApp();
  await startApp();
  const after = await ok('settings');
  expect(after.language === now.language && after.showThinking === now.showThinking, 'what the screen showed is what the next start uses');
  await ok('settings', { language: '', showThinking: false });
  tidy('after saving');
});

await step('"Forget everything", and deleting what was kept', async () => {
  for (const [word, say] of [['sassafras', 'Forget everything'], ['hollyhock', '忘掉一切'], ['foxgloves', 'New conversation']]) {
    await ask(`Please explain the word ${word}`);
    await ask('Why is that?');
    expect(told().includes(word), `before "${say}", the model is not told what was just asked`);
    shows((await ask(say)).reply, /gone|forgot|清除|忘/i, `"${say}"`);
    await ask('What did we talk about?');
    expect(!told().includes(word), `after "${say}" the model is still told what was asked before`);
  }
  await ok('pc/kept-delete-all', {});
  await ok('pc/papers-clear', {});
  const connected = JSON.stringify(await ok('pc/connect'));
  for (const item of JSON.parse(connected).list) await ok('pc/connect-remove', { id: item.id });
  for (const a of (await ok('pc/own-apps')).apps.filter((x) => x.name === 'Water Count')) await ok('pc/own-apps-delete', { id: a.id });
  await phone('do/app-forget', {});
  expect((await ok('pc/kept')).items.length === 0, 'no notes are listed');
  expect((await ok('pc/papers')).papers.length === 0, 'no papers are listed');
  const left = JSON.stringify(await ok('pc/connect'));
  expect(!left.includes('Notes box') && !left.includes(calendar.address), 'nothing is listed as connected');
  for (const [word, what] of [[KEPT, 'the deleted note'], ['Marmalade Cottage', 'the deleted paper'], [calendar.address, "the disconnected calendar's address"], [service.address, "the disconnected service's address"], ['Quillfeather', "the calendar's content"], ['Water Count', 'the deleted app']]) {
    expect(!holding(word).length, `${what} is still on disk, in ${holding(word).join(', ')}`);
  }
  tidy('after deleting');
});

await step('the screens in a browser', async () => { await browser(); });

await step('the evening', async () => {
  shows((await ask('What a day. Tell me a short poem.')).reply, /The model says/, 'the last question');
  await endApp();
  const watched = readLog(watchedLog);
  const out = [...new Set(watched.filter((e) => e.outside).map((e) => `${e.host}${e.port ? `:${e.port}` : ''}`))];
  expect(!out.length, `the app tried to reach the internet: ${out.join(', ')}`);
  const ours = [port, 9, ...[lmUrl, cloudUrl, service.address, service.auth, calendar.address].filter(Boolean).map((u) => Number(new URL(u).port))];
  const others = [...new Set(watched.filter((e) => e.did === 'connect' && !e.outside && !ours.includes(e.port)).map((e) => e.port))];
  expect(!others.length, `the app connected to something else on this computer, port ${others.join(', ')}`);
  expect(watched.some((e) => e.did === 'write'), 'the watcher saw no file being written, so it did not watch');
  // every write of the whole day, also of files that are gone again
  for (const word of UNSAVED) expect(!watched.some((e) => e.marks?.includes(word)), `a question ("${word}") was written to disk or given to a program`);
  const strays = [...new Set(watched.filter((e) => e.did === 'write' && e.marks.includes(KEPT)).map((e) => path.relative(data, e.file).replaceAll('\\', '/')).filter((f) => !f.startsWith('kept/')))];
  expect(!strays.length, `a note was written outside the folder for kept things: ${strays.join(', ')}`);
  const bad = printed.split('\n').filter((l) => /TypeError|ReferenceError|RangeError|SyntaxError|Unhandled|^\s+at .+:\d+:\d+/.test(l));
  expect(!bad.length, `the start window showed a program error: ${bad.slice(0, 5).join(' | ')}`);
  expect(![...UNSAVED, KEPT].some((w) => printed.includes(w)), 'the start window printed a question or a note');
  tidy('in the evening');
});
} finally {
  await endApp({ outright: true }).catch(() => {});
  for (const s of [lmServer, cloudServer]) { s.close(); s.closeAllConnections(); }
  await Promise.resolve(service.close?.()).catch(() => {});
  await Promise.resolve(calendar.close?.()).catch(() => {});
  if (keep) console.log(`The day's folder is kept: ${temp}`);
  else try { fs.rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (e) { console.log(`The temporary folder was not removed: ${e.message}`); }
}
console.log(`\n${faults.length ? `${faults.length} FAULT${faults.length === 1 ? '' : 'S'}:\n  ${faults.join('\n  ')}` : unseen ? 'All that was tried worked. The screens were NOT tried: there is no browser here.' : 'All of it worked.'}\nThe day took ${Math.round((Date.now() - began) / 1000)} s.`);
process.exitCode = faults.length ? 1 : 0;

// ---- the screens, when there is a browser ------------------------------------------------------
async function browser() {
  let chromium, b;
  try { ({ chromium } = createRequire(import.meta.url)('playwright')); b = await chromium.launch(); }
  catch (e) { unseen = true; note(`NOT CHECKED: the screens, because no browser is here (${e.message.split('\n')[0]})`); note('To check them too: npm install --no-save playwright, then npx playwright install chromium'); return; }
  try {
    for (const [name, route, size] of [["the computer's screen", 'panel', { width: 1200, height: 800 }], ["the computer's screen, narrow window", 'panel', { width: 390, height: 780 }], ['the phone page', '', { width: 390, height: 780 }]]) {
      const context = await b.newContext({ viewport: size });
      const p = await context.newPage();
      const errors = [];
      let requests = 0;
      p.on('pageerror', (e) => errors.push(e.message));
      // (a refusal such as "400" is how the app says no, with words on the screen; a 500 is a fault)
      p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
      p.on('response', (r) => { if (r.status() >= 500) errors.push(`${new URL(r.url()).pathname.replace(/\/k\/[^/]+/, '')} answered ${r.status()}`); });
      p.on('request', () => { requests += 1; });
      p.on('dialog', (d) => d.dismiss().catch(() => {}));
      context.on('page', (other) => other.close().catch(() => {}));
      // What would change this computer or go out to the internet (a shortcut, the simulator, LM
      // Studio, an update, a new connection) is only played.
      await p.route(/\/(shortcut|simulator|start-lm-studio|lmstudio\/|update\/|app-window|quit|connect-(service|program|calendar|again))/, (r) => (r.request().method() === 'POST' ? r.fulfill({ json: { ok: true } }) : r.continue()));
      // While buttons are tried, what the page does by itself every few seconds stands still: it would
      // make a button that does nothing look as if it did something.
      await p.addInitScript(() => { for (const name of ['setTimeout', 'setInterval']) { const real = window[name].bind(window); window[name] = (f, ms, ...a) => real(typeof f === 'function' && ms >= 1000 ? (...b) => { if (!window.__still) f(...b); } : f, ms, ...a); } });
      p.on('request', (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.hostname !== 'localhost') errors.push(`it asks ${u.host}`); });
      await p.goto(`http://localhost:${port}/k/${key}/${route}`);
      await p.waitForTimeout(1200);
      const sideways = () => p.evaluate(() => [document.documentElement, document.body, ...document.querySelectorAll('main')].some((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'hidden'));
      const wide = async (where) => { if (await sideways()) fault(`${name}${where}: it scrolls sideways`); };
      // a narrow window may keep its menu behind one button
      const openMenu = async () => { const shut = await p.$('nav button[aria-expanded="false"]:visible'); if (shut) { await shut.click({ timeout: 2000 }); await p.waitForTimeout(300); } };
      // folded parts are unfolded, so that what is in them is tried too (all of them, also where only one stays open)
      const unfold = () => p.evaluate(() => { for (const d of document.querySelectorAll('details')) { d.removeAttribute('name'); d.open = true; } });
      if (route === 'panel') await openMenu();
      // the menu: whatever moves between the screens of one page (not the choice of language)
      const items = () => p.$$('nav button:visible:not([lang]):not([aria-expanded]), nav a[href^="#"]:visible');
      const screens = route === 'panel' ? await Promise.all((await items()).map((e) => e.evaluate((x) => x.firstChild?.textContent.trim() || x.textContent.trim()))) : [''];
      expect(route !== 'panel' || screens.length >= 3, `${name}: the menu has ${screens.length} entries`);
      const goTo = async (i) => { if (route === 'panel') { await openMenu(); await (await items())[i]?.click({ timeout: 2000 }).catch(() => fault(`${name}: the menu item "${screens[i]}" cannot be pressed`)); await p.waitForTimeout(200); } await unfold(); };
      const dead = [], looked = new Set();
      const inScreen = () => p.$$(route === 'panel' ? 'main button:visible' : 'button:visible');
      for (const [i, screen] of screens.entries()) {
        await goTo(i);
        await p.waitForTimeout(300);
        await wide(screen ? `, ${screen}` : '');
        // every button that can be seen does something a person can notice
        // (in the narrow window only the look is compared: the buttons are the same ones)
        const count = size.width < 600 && route === 'panel' ? 0 : (await inScreen()).length;
        for (let n = 0; n < Math.min(count, 60); n += 1) {
          await goTo(i);
          // a button that asks or saves what is typed needs something typed
          if (route === '') for (const f of await p.$$('textarea:visible, input[type="text"]:visible')) if (!(await f.inputValue())) await f.fill('Why is the sea salty?');
          const button = (await inScreen())[n];
          if (!button) continue;
          const label = await button.evaluate((e) => (e.getAttribute('aria-label') || e.textContent || e.id || '').trim().replace(/\s+/g, ' ').slice(0, 50)).catch(() => null);
          if (label === null || looked.has(`${screen}/${label}`) || !(await button.isEnabled().catch(() => false))) continue;
          looked.add(`${screen}/${label}`);
          await p.evaluate(() => { window.__moved = 0; window.__watch?.disconnect(); window.__watch = new MutationObserver(() => { window.__moved += 1; }); window.__watch.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true }); });
          const before = { requests, url: p.url(), focus: await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 100)) };
          let asked = false;
          const chooser = () => { asked = true; };
          p.once('filechooser', chooser); p.once('dialog', chooser);
          await p.evaluate(() => { window.__still = true; });
          if (!(await button.click({ timeout: 2000 }).then(() => true, () => false))) { if (await button.isVisible().catch(() => false)) fault(`${name}: ${screen}: "${label}" cannot be pressed`); await p.evaluate(() => { window.__still = false; }); continue; }
          await p.waitForTimeout(250);
          p.off('filechooser', chooser); p.off('dialog', chooser);
          const moved = await p.evaluate(() => ({ n: window.__moved, focus: document.activeElement?.outerHTML.slice(0, 100) })).catch(() => ({ n: 1 }));
          const pressed = await button.evaluate((e) => e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-current') !== null || e.getAttribute('aria-selected') === 'true').catch(() => false);
          if (!asked && !pressed && !moved.n && requests === before.requests && p.url() === before.url && (moved.focus === before.focus || moved.focus?.startsWith('<button'))) dead.push(`${screen ? `${screen}: ` : ''}"${label}"`);
          await p.keyboard.press('Escape').catch(() => {});
          await p.evaluate(() => { window.__still = false; }).catch(() => {});
        }
      }
      if (route === '') {
        const field = await p.$('textarea:visible, input[type="text"]:visible, input:not([type]):visible');
        if (expect(field, `${name}: there is no field to type a question in`)) {
          await field.fill('Why is the sea salty?');
          await field.press('Enter');
          const seen = await p.waitForFunction(() => /The model says/.test(document.body.innerText), null, { timeout: 8000 }).then(() => true, () => false);
          expect(seen, `${name}: a typed question shows no answer`);
          await wide(' with an answer');
        }
      }
      expect(!dead.length, `${name}: buttons that do nothing: ${dead.join(', ')}`);
      expect(!errors.length, `${name}: errors in the page: ${[...new Set(errors)].slice(0, 5).join(' | ')}`);
      note(`${name}: ${screens.length} screen${screens.length === 1 ? '' : 's'}${looked.size ? `, ${looked.size} buttons pressed` : ' looked at'}`);
      await context.close();
    }
  } finally { await b.close(); }
}
}
