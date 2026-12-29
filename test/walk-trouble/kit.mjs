// A living room for CanUEven: the real program, a stand-in for LM Studio / cloud whose behaviour can be switched while it
// runs, a "Wi-Fi" between phone and computer that can be cut, the real phone page in Chromium with a stand-in for the
// Even app (records what the glasses show), and the computer page in Chromium. See README.md in this folder.
import http from 'node:http'; import net from 'node:net'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url';
const me = fileURLToPath(import.meta.url);
if (process.argv[2] === 'say') { process.stdout.write(fs.readFileSync(process.env.DAY_SAID, 'utf8')); process.exit(0); }
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const REPO = process.env.REPO || path.join(path.dirname(me), '..', '..');
const GB = 1e9;
export async function lab({ repo = REPO, out, env = {}, data: givenData, nodeArgs = [], start: startNow = true, startLm = false, browserLang = 'en-US' } = {}) {
  const bridge = path.join(repo, 'bridge'), imp = (f) => import(pathToFileURL(path.join(bridge, f)).href);
  const { cleanEnv } = await imp('test/helpers.mjs'), { freePort } = await imp('test/fixtures/port.mjs'), { savedCode } = await imp('sealed.mjs').catch(() => ({}));
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'walk-')), data = givenData ?? path.join(temp, 'data'), home = path.join(temp, 'home');
  fs.mkdirSync(data, { recursive: true }); fs.mkdirSync(home, { recursive: true }); out ??= path.join(temp, 'pictures'); fs.mkdirSync(out, { recursive: true });
  const T0 = Date.now(), at = () => ((Date.now() - T0) / 1000).toFixed(1);
  const log = (...a) => console.log(`[${at().padStart(6)} s]`, ...a);

  // ---------------- the model: change model.X at any moment -----------------
  const model = {
    mode: 'ok',          // ok | refuse500 | unauthorized | nocredit | toomany | overloaded | memory (does not fit) | hang (takes the question, says nothing) | midcut (breaks off in the middle) | empty | webpage
    firstMs: 200,        // before the first word
    wordMs: 15,          // between words
    loadMs: 0,           // extra wait on the first question while not loaded
    loaded: true, haveModel: true, sizeBytes: 2.5 * GB, key: 'qwen/qwen3-4b', name: 'Qwen3 4B',
    text: 'This is the answer of the stand-in model to your question.', // or (question) => string
    asked: [], open: new Set(),
  };
  const sockets = new Set(); let server = null, mport = await freePort();
  const handler = async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    let body = null; try { body = raw ? JSON.parse(raw) : null; } catch {}
    const json = (code, o, h = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(o)); };
    const claude = /\/messages/.test(req.url), cloud = Boolean(req.headers['x-api-key'] || /made-up/.test(req.headers.authorization || ''));
    if (model.mode === 'webpage') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!doctype html><title>Sign in</title><h1>Hotel Wi-Fi</h1>'); }
    if (model.mode === 'unauthorized') return json(401, { error: { type: 'authentication_error', code: 'invalid_api_key', message: 'Incorrect API key provided.' }, type: 'error' });
    const list = () => json(200, { models: model.haveModel ? [{ type: 'llm', key: model.key, display_name: model.name, size_bytes: model.sizeBytes, max_context_length: 32768, loaded_instances: model.loaded ? [{ id: model.key, config: { context_length: 8192 } }] : [] }] : [] });
    if (req.url.endsWith('/api/v1/models') && !cloud) return list();
    if (/\/models/.test(req.url) && req.method === 'GET') return json(200, { data: cloud ? [{ id: 'gpt-6.3-astra', created: 1 }, { id: 'claude-opus-5-5', type: 'model', display_name: 'Claude', created_at: '2026-01-01T00:00:00Z' }] : model.haveModel ? [{ id: model.key }] : [], has_more: false });
    if (!body) return json(404, { error: 'not found' });
    const last = body.messages?.at?.(-1)?.content ?? body.input ?? '', q = typeof last === 'string' ? last : (last.map?.((p) => p.text || '').join(' ') ?? '');
    model.asked.push({ at: at(), url: req.url, q: q.slice(0, 300), max: body.max_tokens ?? body.max_output_tokens, body });
    if (model.mode === 'nocredit') return claude ? json(400, { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }) : json(429, { error: { type: 'insufficient_quota', code: 'insufficient_quota', message: 'You exceeded your current quota, please check your plan and billing details.' } });
    if (model.mode === 'toomany') return json(429, { type: 'error', error: { type: claude ? 'rate_limit_error' : 'requests', code: 'rate_limit_exceeded', message: 'Rate limit reached for requests per min.' } }, model.retryAfter ? { 'retry-after': String(model.retryAfter) } : {});
    if (model.mode === 'overloaded') return json(claude ? 529 : 503, { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    if (model.mode === 'memory') { await sleep(model.loadMs); return json(500, { error: { message: `Failed to load model "${model.key}". Error: Model loading was stopped due to insufficient system resources.` } }); }
    if (model.mode === 'refuse500') return json(500, { error: { message: 'Internal error' } });
    if (!model.haveModel) return json(400, { error: { message: 'No models loaded.' } });
    if (!model.loaded) { await sleep(model.loadMs); model.loaded = true; }
    if (model.mode === 'hang') { model.open.add(res); return; }
    const text = model.mode === 'empty' ? '' : typeof model.text === 'function' ? model.text(q, body) : model.text;
    if (/\/api\/v1\/chat/.test(req.url)) return json(200, { output: [{ type: 'message', content: 'Hi' }] });
    await sleep(model.firstMs);
    if (req.url.endsWith('/messages')) {       // Claude
      if (!body.stream) return json(200, { id: 'm', type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } });
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const ev = (o) => res.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
      ev({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: body.model, content: [], usage: { input_tokens: 1, output_tokens: 1 } } });
      ev({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
      const ws = text.match(/\S+\s*/g) ?? [];
      for (let i = 0; i < ws.length; i++) { if (model.mode === 'midcut' && i > ws.length / 2) return res.destroy(); ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: ws[i] } }); if (model.wordMs) await sleep(model.wordMs); if (res.destroyed) return; }
      ev({ type: 'content_block_stop', index: 0 }); ev({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } }); ev({ type: 'message_stop' }); return res.end();
    }
    if (!body.stream) return json(200, { choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const ws = text.match(/\S+\s*/g) ?? [];
    for (let i = 0; i < ws.length; i++) {
      if (model.mode === 'midcut' && i > ws.length / 2) return res.destroy();
      res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: ws[i] }, finish_reason: null }] })}\n\n`);
      if (model.wordMs) await sleep(model.wordMs); if (res.destroyed) return;
    }
    res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\n`); res.end('data: [DONE]\n\n');
  };
  /** LM Studio's server switched on / quit (everything open is cut). */
  model.on = () => new Promise((r) => { if (server) return r(); server = http.createServer(handler); server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); }); server.listen(mport, '127.0.0.1', r); });
  model.off = async () => { if (!server) return; const s = server; server = null; for (const x of sockets) x.destroy(); await new Promise((r) => s.close(r)); };
  await model.on();
  // `lms`, LM Studio's command, as a stand-in in the made-up home folder: `lms server start` asks this process to switch the server on after lmsMs.
  const lms = { ms: 1500, works: true, ran: 0 }, lmsPort = await freePort();
  http.createServer(async (q, r) => { lms.ran++; log('lms was run:', decodeURIComponent(q.url.slice(1))); if (/server(,| )start/.test(decodeURIComponent(q.url)) && lms.works) { await sleep(lms.ms); await model.on(); r.end('ok'); } else { r.statusCode = 500; r.end('no'); } }).listen(lmsPort, '127.0.0.1').unref();
  if (startLm) { const d = path.join(home, '.lmstudio', 'bin'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'lms'), `#!/bin/sh\nexec curl -sf "http://127.0.0.1:${lmsPort}/$(echo "$*" | tr ' ' ',')"\n`, { mode: 0o755 }); }

  // ---------------- the program ---------------------------------------------
  const port = await freePort(), said = path.join(temp, 'said.txt'); fs.writeFileSync(said, 'hello');
  let child = null, printed = '', key = '';
  const clockFile = path.join(temp, 'clock.mjs');
  fs.writeFileSync(clockFile, `const Real = Date; let ahead = 0; globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + ahead); } static now() { return Real.now() + ahead; } }; process.on('message', (m) => { if (typeof m?.ahead === 'number') { ahead = m.ahead; process.send?.({ ahead }); } }); process.channel?.unref();`);
  let ahead = 0;
  const g = {
    out, data, home, temp, port, model, lms, log, repo, printed: () => printed, at,
    get key() { return key; },
    async start({ file = 'start.mjs', extra = {} } = {}) {
      const t = Date.now(), from = printed.length;
      const e = cleanEnv({ PORT: String(port), DATA_DIR: data, SETTINGS_FILE: path.join(data, '.env'), OPEN_BROWSER: '0', OWN_WINDOW: '0', START_LM_STUDIO: startLm ? '1' : '0', LLM_URL: `http://127.0.0.1:${mport}/v1`, OPENAI_BASE_URL: `http://127.0.0.1:${mport}/v1`, ANTHROPIC_BASE_URL: `http://127.0.0.1:${mport}`, HOME: home, USERPROFILE: home, STT_CMD: `"${process.execPath}" "${me}" say`, DAY_SAID: said, ...env, ...extra });
      for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k];
      child = spawn(process.execPath, ['--import', pathToFileURL(clockFile).href, ...nodeArgs, path.join(bridge, file)], { env: e, cwd: bridge, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
      for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (d) => { printed += d; });
      const c = child; c.once('exit', (code, sig) => log(`the program ended (${code ?? sig})`));
      for (;;) {
        if (c.exitCode !== null) throw new Error(`did not start:\n${printed.slice(from).slice(-1500)}`);
        if (Date.now() - t > 90000) throw new Error('not up after 90 s');
        try { key = fs.readFileSync(path.join(data, '.bridge-token'), 'utf8').trim(); if (key && (await fetch(`http://localhost:${port}/k/${key}/pc`)).ok) break; } catch {}
        await sleep(50);
      }
      if (ahead) child.send({ ahead });
      log(`CanUEven is up after ${((Date.now() - t) / 1000).toFixed(1)} s`);
    },
    /** closed as a person closes the start window (hard: true = the computer lost power) */
    async stop({ hard = false } = {}) { if (!child) return; const c = child; child = null; if (c.exitCode !== null) return; const gone = new Promise((r) => c.once('exit', r)); c.kill(hard ? 'SIGKILL' : 'SIGTERM'); await gone; },
    /** the computer sleeps: the program is frozen, the line to the phone is dead; on waking the clock is `minutes` further. */
    async sleepComputer(realMs, minutes = 0) { log(`computer sleeps (${minutes} min on the clock)`); line.cut(); child.kill('SIGSTOP'); await sleep(realMs); child.kill('SIGCONT'); if (minutes) { ahead += minutes * 60000; child.send({ ahead }); } line.heal(); log('computer awake'); },
    async call(route, body) { const r = await fetch(`http://localhost:${port}/k/${key}/${route}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const t = await r.text(); try { return JSON.parse(t); } catch { return t; } },
    /** choose a cloud service with a made-up key: 'openai' or 'anthropic' */
    cloud: (provider = 'openai') => g.call('settings', { provider, apiKey: 'sk-made-up-0000', model: provider === 'openai' ? 'gpt-6.3-astra' : 'claude-opus-5-5', cloudOk: true }),
    async close() { await browser?.close().catch(() => {}); await g.stop({ hard: true }).catch(() => {}); await model.off(); line.server.close(); line.cut(); if (!givenData) fs.rmSync(temp, { recursive: true, force: true }); },
  };
  // ---------------- the Wi-Fi: the phone reaches the computer only through this ------------
  const lport = await freePort(), pairs = new Set();
  const line = { port: lport, state: 'ok', lagMs: 0,
    /** how: 'silent' (Wi-Fi gone: nothing answers, as in life) or 'refused' (connection refused at once) */
    cut(how = 'silent') { this.state = how; if (how === 'refused') for (const p of pairs) { p[0].destroy(); p[1].destroy(); } log(`Wi-Fi cut (${how})`); },
    heal() { if (this.state === 'silent') for (const p of pairs) { p[0].destroy(); p[1].destroy(); } this.state = 'ok'; log('Wi-Fi back'); } };
  line.server = net.createServer((a) => {
    if (line.state === 'refused') return a.destroy();
    const b = net.connect(port, '127.0.0.1'), p = [a, b]; pairs.add(p); const end = () => { a.destroy(); b.destroy(); pairs.delete(p); };
    a.on('error', end); b.on('error', end); a.on('close', end); b.on('close', end);
    const pass = (to) => async (d) => { if (line.lagMs) await sleep(line.lagMs); if (line.state === 'ok' && !to.destroyed) to.write(d); };
    a.on('data', pass(b)); b.on('data', pass(a));
  }).listen(lport, '127.0.0.1');
  g.line = line;

  // ---------------- browsers ------------------------------------------------
  let browser = null;
  const chrome = async () => (browser ??= await createRequire(path.join(bridge, 'x.js'))('playwright').chromium.launch());
  let shots = 0; const shot = async (p, name) => { const f = path.join(out, `${String(++shots).padStart(2, '0')}-${name}.png`); await p.screenshot({ path: f }); log(`picture: ${f}`); return f; };
  /** The computer page. const pc = await g.computer(); pc.page is a Playwright page. */
  g.computer = async ({ width = 1200, height = 850, to = 'panel' } = {}) => {
    const page = await (await chrome()).newPage({ viewport: { width, height }, locale: browserLang });
    page.on('pageerror', (e) => log('ERROR IN THE COMPUTER PAGE', e.message));
    await page.goto(`http://localhost:${port}/k/${key}/${to}`); await page.waitForTimeout(800);
    return { page, shot: (n) => shot(page, `pc-${n}`), text: () => page.evaluate(() => document.body.innerText),
      async until(re, ms = 30000) { const t = Date.now(); for (;;) { const s = await page.evaluate(() => document.body.innerText).catch(() => ''); if (re.test(s)) { log(`computer shows ${re} after ${((Date.now() - t) / 1000).toFixed(1)} s`); return true; } if (Date.now() - t > ms) { log(`computer did NOT show ${re} within ${ms / 1000} s`); return false; } await sleep(100); } } };
  };
  /** The phone with the glasses: the real phone page, with a stand-in for the Even app that takes what is drawn. */
  g.phone = async ({ code } = {}) => {
    const ctx = await (await chrome()).newContext({ viewport: { width: 390, height: 780 }, locale: browserLang });
    const page = await ctx.newPage(); page.on('pageerror', (e) => log('ERROR IN THE PHONE PAGE', e.message));
    let seen = '';
    await page.exposeFunction('__screen', (s) => { if (s !== seen) { seen = s; if (ph.trace) log(`GLASSES: ${s.replaceAll('\n', ' | ')}`); ph.history.push({ at: Number(at()), s }); } });
    await page.addInitScript(() => {
      const now = {}; let pictures = 0; const told = () => { const s = ['top', 'main', 'tip', 'bottom'].concat(Object.keys(now).filter((k) => !['top', 'main', 'tip', 'bottom'].includes(k))).filter((k) => (now[k] || '').trim()).map((k) => now[k].trim()).join('\n~\n'); window.__screen(s + (pictures ? `\n[drawn picture; words on the phone: ${document.getElementById('lens')?.textContent ?? ''}]` : '')); };
      let store = ''; try { store = localStorage.getItem('__even') ?? ''; } catch {}
      window.flutter_inappwebview = { callHandler: async (name, raw) => {
        const m = typeof raw === 'string' ? JSON.parse(raw) : raw, d = m.data;
        if (m.method === 'setLocalStorage') { store = d?.value ?? store; const all = JSON.parse(localStorage.getItem('__evenkv') || '{}'); all[d.key] = d.value; localStorage.setItem('__evenkv', JSON.stringify(all)); return true; }
        if (m.method === 'getLocalStorage') return JSON.parse(localStorage.getItem('__evenkv') || '{}')[d?.key ?? d] ?? '';
        if (m.method === 'getGlassesInfo') return { model: 'g2', sn: 'x' };
        if (m.method === 'createStartUpPageContainer' || m.method === 'rebuildPageContainer') { for (const k of Object.keys(now)) delete now[k]; pictures = (d.imageObject || []).length; for (const t of d.textObject || []) now[t.containerName] = t.content || ''; setTimeout(told, 30); return m.method === 'createStartUpPageContainer' ? 0 : true; }
        if (m.method === 'textContainerUpgrade') { now[d.containerName] = d.content; setTimeout(told, 30); return true; }
        if (m.method === 'updateImageRawData') { setTimeout(told, 60); return 'success'; }
        if (m.method === 'audioControl') { window.__mic = d.isOpen; if (d.isOpen) window.__feed?.(); return true; }
        return true;
      } };
      const even = (type, jsonData) => window._listenEvenAppMessage?.({ type: 'listen_even_app_data', method: 'evenHubEvent', data: { type, jsonData } });
      window.__even = even;
      window.__feed = () => { clearInterval(window.__t); let i = 0; window.__t = setInterval(() => { if (!window.__mic) return clearInterval(window.__t); const b = new Uint8Array(3200), v = new DataView(b.buffer); for (let k = 0; k < 1600; k++, i++) v.setInt16(k * 2, Math.round(Math.sin(i / 6) * 9000 * (i % 8000 < 6000 ? 1 : .02)), true); even('audioEvent', { audioPcm: [...b] }); }, 100); };
    });
    const address = () => code ?? (savedCode ? savedCode(path.join(data, '.bridge-seal'), key) : '') ?? '';
    const ph = {
      page, history: [], trace: true, screen: () => seen, shot: (n) => shot(page, `phone-${n}`),
      /** scan the code in the Even app (again) */
      async scan() { const c = address() || `/k/${key}/`; log('the code is scanned'); await page.goto(`http://localhost:${lport}${c}`, { timeout: 20000 }).catch((e) => log(`scan failed: ${e.message.split('\n')[0]}`)); await sleep(1500); },
      tap: () => page.evaluate(() => window.__even('sysEvent', {})), doubleTap: () => page.evaluate(() => window.__even('sysEvent', { eventType: 3 })),
      up: () => page.evaluate(() => window.__even('textEvent', { containerID: 1, containerName: 'main', eventType: 1 })), down: () => page.evaluate(() => window.__even('textEvent', { containerID: 1, containerName: 'main', eventType: 2 })),
      background: () => page.evaluate(() => window.__even('sysEvent', { eventType: 5 })), foreground: () => page.evaluate(() => window.__even('sysEvent', { eventType: 4 })),
      /** tap, speak, tap (the words are "heard" from a file) */
      async say(words, { ms = 1500 } = {}) { fs.writeFileSync(said, words); await sleep(1300); log(`said: "${words}"`); await ph.tap(); await sleep(ms); await ph.tap(); },
      /** typed on the phone page */
      async type(words) { log(`typed on the phone: "${words}"`); const t = page.locator('#to-type'); if (await t.isVisible()) await t.click(); await page.fill('#q', words); await page.click('#s'); },
      async until(re, ms = 30000) { const t = Date.now(); for (;;) { if (re.test(seen)) { log(`glasses show ${re} after ${((Date.now() - t) / 1000).toFixed(1)} s`); return true; } if (Date.now() - t > ms) { log(`glasses did NOT show ${re} within ${ms / 1000} s; they show: ${seen.replaceAll('\n', ' | ')}`); return false; } await sleep(50); } },
      /** the phone page is closed or the phone locked for good */
      close: () => ctx.close(),
    };
    return ph;
  };
  if (startNow) await g.start();
  return g;
}
