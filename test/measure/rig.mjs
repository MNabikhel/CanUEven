// What the measurements in this folder share: a stand-in for LM Studio with a realistic speed, the real
// bridge with a folder of its own, and the real page in Chromium with a stand-in for the Even app that
// writes down everything that would go to the glasses. Not part of "npm test": see docs/lanes/instant.md.
//
// How fast real glasses take text and pictures is not known. LINK is a guess, so every table also has
// what does not depend on it: the number of calls, and the bytes after LZ4, which Even's SDK says it uses.
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cleanEnv } from '../../bridge/test/helpers.mjs';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BRIDGE = path.join(ROOT, 'bridge');
export const KEY = 'measure-key-0123456789abcdef0123';
export const LINK = { ms: 40, kBs: 30 };   // each call to the glasses: this long, and then this many kilobytes a second
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const median = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });

/** Only one measurement at a time on this computer: two at once make both numbers worthless. */
const LOCK = path.join(os.tmpdir(), 'canueven-measuring');
export async function alone() {
  for (;;) {
    try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); break; } catch { /* somebody measures */ }
    let pid = 0;
    try { pid = Number(fs.readFileSync(LOCK, 'utf8')); } catch { continue; }
    try { process.kill(pid, 0); } catch (e) { if (pid && e.code === 'ESRCH') { fs.rmSync(LOCK, { force: true }); continue; } }
    await sleep(300);
  }
  process.on('exit', () => { try { if (Number(fs.readFileSync(LOCK, 'utf8')) === process.pid) fs.rmSync(LOCK); } catch { /* gone */ } });
}

/** A stand-in for LM Studio. firstMs: until the first word (or a function that answers it); then one word each wordMs. */
export async function standInModel({ firstMs = 350, wordMs = 33, reply = 'Paris is the capital of France. It lies on the river Seine and has about two million people.' } = {}) {
  const seen = [];
  const server = http.createServer(async (req, res) => {
    const parts = []; for await (const c of req) parts.push(c);
    const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    seen.push({ at: performance.now(), url: req.url });
    if (req.url === '/api/v1/models') return json({ models: [{ type: 'llm', key: 'stand-in', display_name: 'Stand-in', loaded_instances: [{ id: 'stand-in', config: { context_length: 16384 } }], max_context_length: 32768 }] });
    if (req.url === '/v1/models') return json({ data: [{ id: 'stand-in' }] });
    if (req.url !== '/v1/chat/completions') { res.statusCode = 404; return json({ error: 'not here' }); }
    const ask = JSON.parse(Buffer.concat(parts).toString());
    await sleep(typeof firstMs === 'function' ? firstMs(ask) : firstMs);
    if (!ask.stream) return json({ choices: [{ message: { role: 'assistant', content: reply }, finish_reason: 'stop' }] });
    res.setHeader('Content-Type', 'text/event-stream');
    const say = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
    for (const w of reply.match(/\S+\s*/g)) { if (res.destroyed) return undefined; say({ content: w }); await sleep(wordMs); }
    say({}, 'stop'); res.end('data: [DONE]\n\n');
    return undefined;
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/v1`, seen, close: () => { server.closeAllConnections(); server.close(); } };
}

/** The real bridge, with its data in a folder of its own. models: a folder that holds the speech models already. node: options for Node.js itself. */
export async function startBridge({ llm, models = process.env.MEASURE_MODELS, env = {}, script = 'server.mjs', node = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-measure-')), port = await freePort();
  if (models) fs.symlinkSync(models, path.join(dir, 'models'), 'junction');
  const began = performance.now();
  const child = spawn(process.execPath, [...node, script], { cwd: BRIDGE, env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', LLM_URL: llm, ...env }) });
  let out = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
  const base = `http://127.0.0.1:${port}/k/${KEY}/`;
  const until = async (ok, what) => { while (!await ok()) { if (child.exitCode !== null || performance.now() - began > 60000) throw new Error(`${what}\n${out}`); await sleep(5); } return performance.now() - began; };
  const answersMs = await until(() => fetch(base).then((r) => r.ok, () => false), 'the bridge did not start');
  const readyMs = await until(() => fetch(`${base}health`).then((r) => r.json()).then((h) => h.ok, () => false), 'the bridge did not get ready');
  return { base, port, dir, child, answersMs, readyMs, log: () => out,
    async stop() { if (child.exitCode === null) { const gone = new Promise((r) => { child.once('exit', r); }); child.kill(); await gone; } fs.rmSync(dir, { recursive: true, force: true }); } };
}

/** How many bytes LZ4 makes of these (its plain block format, greedy): what Even's SDK says goes to the glasses. */
export function lz4Size(b) {
  const last = new Map(), n = b.length;
  let size = 0, from = 0, i = 0;
  const extra = (v, base) => (v >= base ? 1 + Math.floor((v - base) / 255) : 0);
  while (i + 12 < n) {
    const four = b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24), at = last.get(four);
    last.set(four, i);
    if (at === undefined || i - at > 65535) { i++; continue; }
    let len = 4;
    while (i + len < n - 5 && b[at + len] === b[i + len]) len++;
    size += 1 + extra(i - from, 15) + (i - from) + 2 + extra(len - 4, 15);
    i += len; from = i;
  }
  return size + 1 + extra(n - from, 15) + (n - from);
}

/** Runs inside the page, before its own script: the Even app's side of the bridge. */
function evenApp({ link, lz4 }) {
  const lz4Size = new Function(`return ${lz4}`)(), text = new TextEncoder();
  const rig = window.rig = { calls: [], lines: [], long: [], link };
  let free = 0;                                                            // the way to the glasses takes one thing at a time
  const send = (data) => window._listenEvenAppMessage({ type: 'listen_even_app_data', method: 'evenHubEvent', data });
  rig.event = (type, jsonData = {}) => { rig.touchedAt = performance.now(); send({ type, jsonData }); };
  rig.tap = () => rig.event('sysEvent'); rig.double = () => rig.event('sysEvent', { eventType: 3 });
  rig.up = () => rig.event('textEvent', { containerID: 1, containerName: 'main', eventType: 1 });
  rig.down = () => rig.event('textEvent', { containerID: 1, containerName: 'main', eventType: 2 });
  rig.sound = (bytes) => send({ type: 'audioEvent', jsonData: { audioPcm: bytes } });
  window.flutter_inappwebview = { async callHandler(name, raw) {
    const { method, data } = typeof raw === 'string' ? JSON.parse(raw) : raw, at = performance.now();
    if (method === 'getLocalStorage') return '{"asked":true,"tips":{"timer":-1,"list":-1,"more":-1,"hold":-1,"leave":-1,"menu":-1,"help":-1,"forget":-1,"mandarin":-1},"closed":2}';   // somebody who knows it
    if (method === 'getGlassesInfo' || method === 'getDeviceInfo') return { model: 'g2', sn: 'x' };
    if (!/Container|Image/.test(method)) { rig.calls.push({ method, at, end: at, raw: 0, wire: 0, data }); return true; }
    const pic = method === 'updateImageRawData', bytes = pic ? Uint8Array.from(typeof data.imageData === 'string' ? atob(data.imageData) : data.imageData, (c) => (typeof c === 'string' ? c.charCodeAt(0) : c)) : text.encode(JSON.stringify(data));
    const call = { method, at, raw: bytes.length, wire: pic ? lz4Size(bytes) : bytes.length, name: data.containerName, text: pic ? '' : JSON.stringify(data).slice(0, 1500) };
    rig.calls.push(call);
    call.start = Math.max(free, performance.now()); free = call.start + rig.link.ms + call.wire / rig.link.kBs;
    await new Promise((r) => { setTimeout(r, free - performance.now()); });
    call.end = performance.now();
    return method === 'createStartUpPageContainer' ? 0 : pic ? 'success' : true;
  } };
  // when the lines of an answer arrive
  const get = window.fetch;
  window.fetch = async (route, init) => {
    const line = { route: String(route), at: performance.now(), sent: init?.body?.length ?? 0, parts: [] }; rig.lines.push(line);
    const r = await get(route, init); line.answered = performance.now();
    if (!(r.headers.get('content-type') || '').includes('ndjson')) return r;
    const [mine, theirs] = r.body.tee();
    (async () => { const d = new TextDecoder(), reader = mine.getReader(); for (;;) { const p = await reader.read().catch(() => ({ done: true })); if (p.done) break; line.parts.push({ at: performance.now(), text: d.decode(p.value) }); } })();
    return new Response(theirs, { status: r.status, headers: r.headers });
  };
}

/** Chromium with the page of the glasses. page.rig(name, ...args) runs a function of the rig in it. */
export async function openGlasses(base, { link = LINK, throttle = 1, wait = true } = {}) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (throttle > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.addInitScript(evenApp, { link, lz4: lz4Size.toString() });
  await page.goto(base, { waitUntil: 'commit' });
  const g = {
    page, browser, errors, close: () => browser.close(),
    do: (what) => page.evaluate((w) => window.rig[w](), what),
    calls: () => page.evaluate(() => window.rig.calls), lines: () => page.evaluate(() => window.rig.lines),
    clear: () => page.evaluate(() => { window.rig.calls.length = 0; window.rig.lines.length = 0; }),
    lens: () => page.evaluate(() => document.getElementById('lens').textContent),
    /** Nothing has gone to the glasses for this long. */
    async still(ms = 700, most = 15000) {
      const began = performance.now();
      while (performance.now() - began < most) { if (await page.evaluate((q) => { const c = window.rig.calls.filter((x) => x.method !== 'audioControl').at(-1); return !c || (c.end && performance.now() - c.end > q); }, ms)) return; await sleep(40); }
    },
    /** A touch, and what it made: ms until the first and the last change were on the display, calls, bytes, bytes on the way. */
    async touch(what, quiet = 700) {
      await g.still(quiet); await g.clear();
      await g.do(what); await sleep(60); await g.still(quiet);
      const [calls, from] = await page.evaluate(() => [window.rig.calls, window.rig.touchedAt]);
      return sum(calls, from);
    },
    async ask(text, quiet = 900) {
      await g.still(quiet); await g.clear();
      const from = await page.evaluate((t) => { const now = performance.now(); window.askText(t); return now; }, text);
      await page.waitForFunction(() => document.getElementById('st').textContent !== 'Asking the model...' && document.getElementById('s').disabled === false, null, { timeout: 20000 });
      await g.still(quiet);
      return sum(await g.calls(), from);
    },
  };
  if (wait) { await page.waitForFunction(() => document.getElementById('st').textContent === 'Ready.', null, { timeout: 30000 }); await g.still(); }
  return g;
}
export function sum(calls, from) {
  const drawn = calls.filter((c) => c.method !== 'audioControl' && c.end);
  return { first: drawn.length ? Math.round(drawn[0].end - from) : 0, last: drawn.length ? Math.round(drawn.at(-1).end - from) : 0, calls: drawn.length, pages: drawn.filter((c) => c.method === 'rebuildPageContainer').length,
    pictures: drawn.filter((c) => c.method === 'updateImageRawData').length, raw: drawn.reduce((n, c) => n + c.raw, 0), wire: drawn.reduce((n, c) => n + c.wire, 0) };
}

/** A sentence in a computer voice as 16 kHz 16-bit sound, cut right behind its last word. Needs espeak-ng and ffmpeg. */
export function spoken(text, voice = 'en-us') {
  const wav = execFileSync('espeak-ng', ['-v', voice, '-s', '150', '--stdout', text], { maxBuffer: 1 << 26 });
  const pcm = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-ar', '16000', '-ac', '1', '-f', 's16le', 'pipe:1'], { input: wav, maxBuffer: 1 << 26 });
  let end = pcm.length; while (end > 2 && Math.abs(pcm.readInt16LE(end - 2)) < 200) end -= 2;
  return pcm.subarray(0, end);
}
export function table(rows) { console.table(rows); if (process.env.MEASURE_OUT) fs.appendFileSync(process.env.MEASURE_OUT, `${JSON.stringify(rows)}\n`); }
/** Taps, says this in pieces of 100 ms as the glasses send them, taps again tapMs after the last word, and waits for the answer. */
export async function speak(g, sound, tapMs = 400) {
  await g.still(1300); await g.clear();
  await g.do('tap');
  await g.page.waitForFunction(() => document.getElementById('st').textContent.startsWith('Listening'));
  const said = await g.page.evaluate(async ([all, wait]) => {
    const began = performance.now(), piece = 3200, bytes = Uint8Array.from(all), n = Math.ceil(bytes.length / piece);
    for (let k = 0; k < n + Math.round(wait / 100); k++) {
      await new Promise((r) => { setTimeout(r, began + (k + 1) * 100 - performance.now()); });
      const p = new Uint8Array(piece); if (k < n) p.set(bytes.subarray(k * piece, (k + 1) * piece)); window.rig.sound(p);
    }
    const tap = performance.now(); window.rig.tap(); return { last: began + (bytes.length / 32000) * 1000, tap };
  }, [[...sound], tapMs]);
  await g.page.waitForFunction(() => document.getElementById('st').textContent === 'Answered.', null, { timeout: 60000 });
  await g.still(1300);
  const calls = await g.calls(), asked = (await g.lines()).find((l) => l.route.startsWith('ask-audio')), parts = asked.parts.flatMap((p) => p.text.split('\n').filter(Boolean).map((t) => ({ at: p.at, ...JSON.parse(t) })));
  const heard = parts.find((p) => p.heard), first = parts.find((p) => p.answer || p.reply), begins = (first.answer ?? first.reply).split(' ')[0], shown = calls.find((c) => c.at > heard.at && c.text?.includes(`"content":"${begins}`));
  return { said, asked, calls, parts, heard, first, shown, hearing: heard.at - asked.at, all: shown.end - said.last };
}
