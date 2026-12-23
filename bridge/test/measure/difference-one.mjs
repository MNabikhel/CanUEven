// One code folder, one state, a list of sentences: what each one did, one JSON line each. Started by difference.mjs.
//   node --import ./difference-clock.mjs difference-one.mjs <bridge folder> <job.json> <out.jsonl>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { spawn } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { STATES } from './difference-states.mjs';
import { APP_REPLY } from './difference-shaping.mjs';

const [folder, jobFile, outFile, side] = process.argv.slice(2);
const { state: name, spoken, sentences } = JSON.parse(fs.readFileSync(jobFile, 'utf8'));
const state = STATES[name], here = path.dirname(fileURLToPath(import.meta.url));
const from = (f) => import(pathToFileURL(path.join(folder, f)).href);
const { makeTools } = await from('glasses/index.js');
const { cleanEnv } = await from('test/helpers.mjs');
const { freePort } = await from('test/fixtures/port.mjs');

// ---- stand-ins: the model on this computer, a cloud service, speech into words -----------------
let heard = '', sent = [];
const text = (c) => (Array.isArray(c) ? c.map((p) => p.text ?? p.type).join(' ') : String(c ?? ''));
const stand = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', () => {
    const out = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const id = 'google/gemma-3-4b';
    if (req.url.includes('/audio/')) return out({ text: heard });
    if (req.url.endsWith('/api/v1/models')) return out({ models: [{ type: 'llm', key: id, display_name: 'Small model', loaded_instances: [{ id, config: { context_length: 8192 } }] }] });
    if (req.url.includes('/models')) return out({ data: [{ id }, { id: 'gpt-5-mini' }] });
    if (state.noCredit && req.url.startsWith('/cloud')) {
      res.writeHead(429, { 'Content-Type': 'application/json' }); sent.push({ to: 'cloud', messages: ['(refused: no credit)'], tools: 0 });
      return res.end(JSON.stringify({ error: { message: 'You exceeded your current quota.', type: 'insufficient_quota', code: 'insufficient_quota' } }));
    }
    let ask = {}; try { ask = JSON.parse(Buffer.concat(body).toString()); } catch { /* not a question */ }
    const messages = ask.messages ?? [].concat(ask.input ?? []);
    const builds = /smart glasses\. The wearer/.test(JSON.stringify(ask));
    const reply = state.wish && builds ? APP_REPLY : 'MARKER answer.';
    if (messages.length) sent.push({ to: req.url.startsWith('/cloud') ? 'cloud' : 'model', messages: messages.filter((m) => m.role !== 'system' && m.role !== 'developer').map((m) => `${m.role}: ${text(m.content)}`), tools: (ask.tools ?? []).length, builds });
    if (ask.stream) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 0, model: id, choices: [{ index: 0, delta: { role: 'assistant', content: reply }, finish_reason: null }] })}\n\n`);
      return res.end(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 0, model: id, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
    }
    out({ id: 'x', object: 'chat.completion', created: 0, model: id, choices: [{ index: 0, message: { role: 'assistant', content: reply }, finish_reason: 'stop' }] });
  });
});
await new Promise((r) => stand.listen(0, '127.0.0.1', r));
const at = `http://127.0.0.1:${stand.address().port}`;

// ---- the program -------------------------------------------------------------------------------
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'difference-')), data = path.join(temp, 'data'), pristine = path.join(temp, 'pristine'), home = path.join(temp, 'home');
for (const d of [data, pristine, home]) fs.mkdirSync(d);
const key = 'made-up-difference-key-0123456789';
let app = null, base = '', starts = 0, logged = [];
const put = () => { for (const [f, o] of Object.entries(state.files ?? {})) { fs.mkdirSync(path.dirname(path.join(data, f)), { recursive: true }); fs.writeFileSync(path.join(data, f), JSON.stringify(o)); } };
put(); fs.cpSync(data, pristine, { recursive: true });
/** Typed into the computer's chat instead of at the glasses. */
async function chat(words) {
  await call('chat/forget', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then((r) => r.text());
  const res = await call('chat/say', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: words, language: /\p{Script=Han}/u.test(words) ? 'zh' : 'en', zone: 'Europe/Berlin', at: { screen: state.chat } }) });
  const rows = (await res.text()).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { raw: l }; } });
  const lines = rows.filter((o) => o.t !== 'thinking');
  return { screen: lines.map((o) => o.line?.text ?? o.text ?? '').filter(Boolean).join('\n'), chat: lines.length ? lines : { status: res.status }, deeds: [] };
}
async function start() {
  const port = await freePort();
  const env = cleanEnv({ PORT: String(port), HOST: '127.0.0.1', DATA_DIR: data, SETTINGS_FILE: path.join(temp, 'none.env'), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', OWN_WINDOW: '0', START_LM_STUDIO: '0', TZ: 'Europe/Berlin',
    LLM_URL: `${at}/v1`, STT_URL: `${at}/v1`, LOG_TEXT: '1', HOME: home, USERPROFILE: home, APPDATA: path.join(home, 'A'), LOCALAPPDATA: path.join(home, 'L'), ...state.env?.({ at, folder }) });
  app = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'difference-clock.mjs')).href, path.join(folder, 'server.mjs')], { env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  app.stdout.on('data', (d) => logged.push(...String(d).split('\n'))); app.stderr.resume();
  base = `http://127.0.0.1:${port}/k/${key}/`; starts++;
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${base}health`)).ok) break; } catch { /* not up yet */ }
    if (i > 600 || app.exitCode !== null) throw new Error(`did not start: ${folder} ${name}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}
async function stop() { if (app && app.exitCode === null) { const gone = new Promise((r) => app.once('exit', r)); app.kill('SIGKILL'); await gone; } }
const files = (d, at_ = '') => fs.readdirSync(path.join(d, at_), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(d, path.join(at_, e.name)) : [path.join(at_, e.name)])).sort();
const KEPT = /remembered|kept|remind|notes|lists|apps-own|own-apps|saved/i;               // what one sentence could leave for the next
const print = () => files(data).filter((f) => KEPT.test(f)).map((f) => { try { return `${f}:${fs.readFileSync(path.join(data, f), 'utf8').replace(/\d{6,}/g, '')}`; } catch { return f; } }).join('\n');

// ---- the page ----------------------------------------------------------------------------------
let pending = 0, screen = '', deeds = [], tools = null, lastCard = '';
const track = (p) => { pending++; return p.finally(() => { pending--; }); };
const call = (route, init = {}) => track(fetch(base + route, { ...init, headers: { Origin: base.slice(0, base.indexOf('/k/')), ...init.headers }, signal: AbortSignal.timeout(8000) }));
const settle = async () => { for (let i = 0, quiet = 0; i < 800 && quiet < 2; i++) { await new Promise((r) => setImmediate(r)); await new Promise((r) => setTimeout(r, 1)); quiet = pending ? 0 : quiet + 1; } };
const page = () => makeTools({
  draw: (t) => { screen = t; }, confirms: false, say: () => {}, current: () => screen, home: (under) => { screen = under || '(home)'; }, free: () => true, sure: () => true,
  get: (n) => { deeds.push(`get ${n}`); return call(`do/${n}`).then((r) => r.json()); },
  post: (n, body) => { deeds.push(`post ${n} ${body instanceof Uint8Array ? '(bytes)' : JSON.stringify(body ?? {})}`); return call(`do/${n}`, body instanceof Uint8Array ? { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }).then((r) => r.json()); },
  ask: (t) => { deeds.push(`page asks: ${t}`); }, finish: () => {}, unfinished: () => false, hear: async () => false, deaf: () => {}, voice: () => false, sheet: (w) => { if (w) deeds.push(`sheet ${JSON.stringify(w.page ?? w)}`); },
  again: () => {}, closing: { known: () => true, done: () => {} }, forgot: () => {}, photo: () => {},
});
const audio = (() => { const b = Buffer.alloc(32000); for (let i = 0; i < 16000; i++) b.writeInt16LE(Math.round(9000 * Math.sin(i / 7) * (i % 3200 < 2400 ? 1 : 0.1)), i * 2); return b; })();
async function sentence(words, typed) {
  globalThis.__tick();
  screen = lastCard; deeds = [];
  const taken = typed ? tools.typed?.(words) ?? null : null;
  if (taken !== null) { await settle(); return { page: 'took it', screen, deeds }; }
  tools.away();
  const header = Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers, older: tools.older, hour12: false })).toString('base64');
  heard = words;
  const res = await call(`${typed ? 'ask-text' : 'ask-audio'}?stream=live`, typed
    ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tools': header }, body: JSON.stringify({ text: words }) }
    : { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Tools': header }, body: audio });
  const rows = (await res.text()).split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { raw: l }; } });
  const r = rows.findLast((o) => o.done) ?? rows.at(-1) ?? { status: res.status };
  for (const { tool } of r.also ?? []) tools.behind(tool);
  const opened = Boolean(r.tool) && tools.take(r.tool);
  if (opened && r.under) tools.under(r.under);
  await settle();
  if (!opened) screen = r.reply ?? r.error ?? JSON.stringify(r);
  lastCard = screen;
  const { done: _d, turn: _t, model: _m, ...rest } = r;
  return { screen, answer: rest, deeds };
}

// a drawing moves by itself, and ids are made anew: neither is compared
const tidy = (v) => JSON.stringify(v, (k, x) => (k === 'picture' || k === 'shapes' ? undefined : x)).replaceAll(temp, 'DIR').replace(/127\.0\.0\.1:\d+/g, 'HOST').replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, 'ID')
  .replace(/(builder-news\?id=)\w+/g, '$1ID').replace(/(post app-close \{)[^}]*\}/g, '$1}').replace(/\b(?=[0-9a-f]*[0-9])(?=[0-9a-f]*[a-f])[0-9a-f]{12,}\b/g, 'ID').replace(/(\\?)"(turn|ticket|id|key|since|mark)\\?":\\?"[^"\\]*\\?"/g, '$1"$2$1":$1"·$1"')
  .replace(/"(at|until|end|ends|started|made|when|due|from|endsAt|in)":\d+(\.\d+)?/g, '"$1":0').replace(/\b17\d{8}(\d{3})?\b/g, '0');
const out = fs.openSync(outFile, 'w');
await start();
/** Until no app is being made or changed. */
async function built() {
  for (let i = 0; i < 600; i++) {
    const jobs = (await (await call('pc/own-apps')).json()).jobs ?? [];
    if (!jobs.some((j) => j.state === 'building')) return;
    await new Promise((r) => setTimeout(r, 25));
  }
}
if (state.wish) {
  tools = page(); lastCard = '(home)';
  await sentence(state.wish, true); await built();
  const made = (await (await call('pc/own-apps')).json()).apps ?? [];
  if (!made.some((a) => a.name === 'Push-Ups')) throw new Error(`no app was built: ${folder} ${name} ${JSON.stringify(made).slice(0, 300)}`);
  if (state.cloud) {
    const r = await (await call('settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ build: { provider: 'openai', model: 'gpt-5-mini', apiKey: 'sk-made-up-0000000000000000000000', cloudOk: true } }) })).json();
    if (r.error) throw new Error(r.error);
  }
  await stop(); fs.rmSync(pristine, { recursive: true, force: true }); fs.cpSync(data, pristine, { recursive: true }); await start();
}
let dirty = false, keptTools = null;          // a state the program keeps on disk is set up once, the page's part again each time
for (const words of sentences) {
  let got;
  try {
    if (dirty) { keptTools = null; await stop(); fs.rmSync(data, { recursive: true, force: true }); fs.cpSync(pristine, data, { recursive: true }); await start(); }
    else await call('reset', { method: 'POST' }).then((r) => r.text());
    app.send('again'); await new Promise((r) => { app.once('message', r); }); globalThis.__again();
    tools = page(); lastCard = '(home)';
    if (keptTools) for (const t of keptTools) tools.take(t);
    else {
      const got_ = [];
      for (const s of state.setup ?? []) {
        // a tap a moment after the card came up, as a person taps: one that comes at once does not count
        if (s === 'TAP') { globalThis.__tick(); globalThis.__tick(); deeds = []; tools.tap(); await settle(); if (!deeds.some((d) => d.startsWith('post builder-start'))) throw new Error(`the tap did not start the change: ${screen.slice(0, 80)} ${deeds}`); } else got_.push((await sentence(s, true)).answer?.tool);
        if (state.wish) await built();
      }
      if (state.setupKeeps) keptTools = got_.filter(Boolean);
    }
    if (state.page) for (const t of state.page) tools.take(t);
    if (state.shelve && !(state.plainOld && side === 'old')) (tools.leaveWorkIq ?? tools.forgetAll)();
    if (state.shelve) await call('reset', { method: 'POST' }).then((r) => r.text());      // the computer forgets the talk when Work IQ goes off
    await settle();
    const before = print();
    sent = []; logged = [];
    got = state.chat ? await chat(words) : await sentence(words, !spoken);
    const building = got.answer?.tool?.kind === 'builder';
    got.sent = building ? [] : sent.filter((x) => !x.messages.some((m) => /The wearer's wish:|the complete new app|^user: Build this|^undefined: /.test(m)));
    if (building) got.screen = got.screen.replace(/\n(The model is writing it|Waiting its turn|模型正在写|在排队|模型正在寫|在排隊)[^\n]*/g, '\n(being written)');
    if (state.wish) { await built(); got.builds = sent.filter((x) => x.builds).map((x) => x.to); }
    got.went = logged.map((l) => / -> ([^|]*)/.exec(l)?.[1]?.replace(/\d+ ms.*|\d+ chars.*/, '').trim()).filter(Boolean);
    dirty = print() !== before;
  } catch (e) { got = { failed: e.message.slice(0, 200) }; dirty = true; }
  fs.writeSync(out, `${tidy({ words, ...got })}\n`);
}
await stop(); stand.close(); fs.rmSync(temp, { recursive: true, force: true });
if (process.env.DIFFERENCE_SAY) console.error(`${name}: ${sentences.length} sentences, ${starts} starts`);
process.exit(0);
