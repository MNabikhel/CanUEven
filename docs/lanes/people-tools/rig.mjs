// One person's glasses: the real app (start.mjs) with a stand-in model and stand-in speech-to-text,
// and the real phone/glasses page in Chromium with a stand-in for the Even app's bridge.
// MODEL_URL=http://127.0.0.1:8080/v1 puts a real model server behind the stand-in: requests are still
// kept in r.asked, and passed on to it.
// Usage:  import { startRig } from '<this file>';
//   const r = await startRig({ name: 'nurse' });         // fresh data folder
//   await r.say('set a timer for ten minutes');          // tap, speak, tap; waits for the screen to settle
//   console.log(r.screen());                             // the words on the glasses now
//   await r.png('/path/x.png');                          // picture of the glasses display (look at it with Read)
//   await r.tap(); await r.doubleTap(); await r.swipeUp(); await r.swipeDown(); await r.holdMenu(id);
//   r.asked      // every request the stand-in model got (empty means a rule did it)
//   await r.close();                                     // or r.close({ keep: '/path/folder' }) to keep the data folder
// startRig({ from: '/path/folder' }) starts on a COPY of a kept folder (week.mjs makes one of a week's use).
// startRig({ at: new Date(2027, 0, 5, 8, 30) }) starts with the app's and the page's clock at that moment.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const REPO = process.env.REPO || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const BRIDGE = path.join(REPO, 'bridge');
const require = createRequire(path.join(BRIDGE, 'package.json'));
const me = fileURLToPath(import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((r) => { const s = http.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

// Moves Date forward or back by `off` ms, here and in the app's own worker threads. Timers run as always.
function shiftDate(off) {
  const Real = globalThis.Date;
  function Shifted(...a) {
    if (!new.target) return new Real(Real.now() + off).toString();
    return Reflect.construct(Real, a.length ? a : [Real.now() + off], new.target);
  }
  Shifted.prototype = Real.prototype; Shifted.now = () => Real.now() + off; Shifted.parse = Real.parse; Shifted.UTC = Real.UTC;
  Real.prototype.constructor = Shifted; globalThis.Date = Shifted;
}
/** A preload for the app: the same shift in its process and in every worker it starts. */
function preload(file, off) {
  fs.writeFileSync(file, `import wt from 'node:worker_threads'; import { syncBuiltinESMExports } from 'node:module';
(${shiftDate})(${off});
const Real = wt.Worker;
wt.Worker = class extends Real { constructor(f, o = {}) { super(f, { ...o, execArgv: [...(o.execArgv ?? []), '--import', import.meta.url] }); } };
syncBuiltinESMExports();
`);
  return pathToFileURL(file).href;
}
const PHONE = 'phone-storage.json';                  // what the phone page keeps, saved beside the computer's files

/** answer(asked, lastText) may return a string; by default "MODEL: <sentence>". */
export async function startRig({ name = 'person', answer, env: extra = {}, from, at } = {}) {
  const off = at === undefined ? 0 : Math.round(new Date(at).getTime() - Date.now()), began = Date.now();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), `rig-${name}-`));
  const data = path.join(temp, 'data'), home = path.join(temp, 'home');
  fs.mkdirSync(data); fs.mkdirSync(home);
  if (from) { if (!fs.statSync(from).isDirectory()) throw new Error(`not a folder: ${from}`); fs.cpSync(from, data, { recursive: true, preserveTimestamps: true }); }
  let phone = {};
  try { phone = JSON.parse(fs.readFileSync(path.join(data, PHONE), 'utf8')); } catch { /* a new phone */ }
  const saidFile = path.join(temp, 'said.txt'), stt = path.join(temp, 'say.mjs');
  fs.writeFileSync(stt, `import fs from 'node:fs'; process.stdout.write(fs.readFileSync(${JSON.stringify(saidFile)}, 'utf8'));`);
  const asked = [];
  let pending = 0;                                   // requests the real model server is still working on
  const model = http.createServer((req, res) => {
    const body = [];
    req.on('data', (c) => body.push(c));
    req.on('end', () => {
      const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      if (req.url.endsWith('/api/v1/models')) return out(200, { models: [{ type: 'llm', key: 'google/gemma-3-4b', display_name: 'Gemma 3 4B', loaded_instances: [{ id: 'google/gemma-3-4b' }] }] });
      if (req.url.startsWith('/v1/models')) return out(200, { data: [{ id: 'google/gemma-3-4b' }] });
      if (!req.url.startsWith('/v1/chat/completions')) return out(404, {});
      const q = JSON.parse(Buffer.concat(body).toString());
      asked.push(q);
      if (process.env.MODEL_URL) {
        // the app gives up, or stops the answer: the real server is told too, or it goes on writing for nobody
        const gone = new AbortController();
        res.on('close', () => gone.abort());
        pending++;
        fetch(`${process.env.MODEL_URL.replace(/\/+$/, '')}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: Buffer.concat(body), signal: gone.signal })
          .then(async (got) => {
            res.writeHead(got.status, { 'Content-Type': got.headers.get('content-type') || 'application/json' });
            for await (const part of got.body) res.write(part);
            res.end();
          })
          // broken off half way: broken off for the app too, not ended as if it were the whole answer
          .catch((e) => (res.headersSent ? res.destroy() : out(502, { error: e.message })))
          .finally(() => { pending--; });
        return;
      }
      const last = q.messages.at(-1)?.content;
      const text = String(Array.isArray(last) ? last.map((p) => p.text ?? '').join(' ') : last ?? '');
      const content = answer?.(q, text) ?? `MODEL: ${text.split('\n')[0]}`;
      if (!q.stream) return out(200, { choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] });
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.end(`data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
    });
  });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const port = await freePort();
  const env = {
    PATH: process.env.PATH, HOME: home, USERPROFILE: home, LANG: 'C.UTF-8', TZ: process.env.TZ || 'Europe/London',
    PORT: String(port), HOST: '127.0.0.1', DATA_DIR: data, SETTINGS_FILE: path.join(data, '.env'), OPEN_BROWSER: '0', OWN_WINDOW: '0',
    START_LM_STUDIO: '0', LLM_URL: `http://127.0.0.1:${model.address().port}/v1`, STT_CMD: `"${process.execPath}" "${stt}"`, ...extra,
  };
  if (off) env.NODE_OPTIONS = [env.NODE_OPTIONS, `--import ${preload(path.join(temp, 'shift.mjs'), off)}`].filter(Boolean).join(' ');
  const child = spawn(process.execPath, [path.join(BRIDGE, 'start.mjs')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let printed = '';
  for (const s of [child.stdout, child.stderr]) s.setEncoding('utf8').on('data', (t) => { printed += t; });
  let key = '';
  for (let i = 0; i < 600; i++) {
    await sleep(100);
    if (child.exitCode !== null) throw new Error('app ended:\n' + printed.slice(-1500));
    try { key = fs.readFileSync(path.join(data, '.bridge-token'), 'utf8').trim(); if (key && (await fetch(`http://127.0.0.1:${port}/k/${key}/pc`)).ok) break; } catch { /* not yet */ }
  }
  const base = `http://127.0.0.1:${port}/k/${key}/`;

  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (off) await page.addInitScript(`(${shiftDate})(${off});`);
  await page.addInitScript((kept) => {
    if (!sessionStorage.getItem('rig')) { sessionStorage.setItem('rig', '1'); for (const [k, v] of Object.entries(kept)) localStorage.setItem(k, v); }
  }, phone);
  await page.addInitScript(() => {
    const store = {};
    window.__calls = [];
    window.__glass = { text: {}, images: {}, boxes: {}, mic: false };
    const lay = (d) => {
      const g = window.__glass; g.boxes = {}; g.text = {}; g.images = {};
      for (const t of d.textObject || []) { g.boxes[t.containerName] = t; g.text[t.containerName] = t.content ?? ''; }
      for (const l of d.listObject || []) { g.boxes[l.containerName] = l; g.text[l.containerName] = (l.itemContainer?.itemName || []).join('\n'); }
      for (const im of d.imageObject || []) g.boxes[im.containerName] = im;
    };
    window.flutter_inappwebview = { callHandler: async (name, raw) => {
      const m = typeof raw === 'string' ? JSON.parse(raw) : raw; const d = m.data;
      window.__calls.push({ method: m.method, t: Date.now() });
      if (m.method === 'createStartUpPageContainer') { lay(d); return 0; }
      if (m.method === 'rebuildPageContainer') { lay(d); return true; }
      if (m.method === 'textContainerUpgrade') { window.__glass.text[d.containerName] = d.content; return true; }
      if (m.method === 'updateImageRawData') { window.__glass.images[d.containerName] = Array.from(d.imageData || []); return 'success'; }
      if (m.method === 'audioControl') { window.__glass.mic = Boolean(d?.isOpen); return true; }
      if (m.method === 'setLocalStorage') { store[d.key] = d.value; try { localStorage.setItem('even:' + d.key, d.value); } catch {} return true; }
      if (m.method === 'getLocalStorage') return localStorage.getItem('even:' + d.key) ?? '';
      if (m.method === 'getGlassesInfo') return { model: 'g2', sn: 'x', status: { sn: 'x', connectType: 'connected', isWearing: true, batteryLevel: 80 } };
      return true;
    } };
    window.__even = (type, jsonData) => window._listenEvenAppMessage({ type: 'listen_even_app_data', method: 'evenHubEvent', data: { type, jsonData } });
  });
  await page.goto(base);

  const calls = () => page.evaluate(() => window.__calls.length);
  /** waits until the display has been still for `still` ms (and at least `least`). */
  async function settle({ still = 900, most = 5000, least = 500 } = {}) {
    const t0 = Date.now(); let n = await calls(), since = Date.now();
    while (Date.now() - t0 < most) {
      await sleep(100);
      const m = await calls();
      if (m !== n) { n = m; since = Date.now(); } else if (Date.now() - since >= still && Date.now() - t0 >= least) break;
    }
    await read();
  }
  let glass = null;
  const read = async () => { glass = await page.evaluate(() => window.__glass); return glass; };
  const event = async (type, data) => { await page.evaluate(([t, d]) => window.__even(t, d), [type, data]); };
  const act = async (type, data, o) => { await event(type, data); await settle(o); return screen(); };
  const screen = () => Object.entries(glass?.text ?? {}).filter(([, v]) => String(v).trim()).map(([k, v]) => `[${k}] ${String(v).trimEnd()}`).join('\n') + (Object.keys(glass?.images ?? {}).length ? `\n[drawn picture: ${Object.keys(glass.images).join(',')} — r.png() to look]` : '');

  await settle({ still: 1200, least: 1500 });
  const rig = {
    base, port, key, data, asked, errors, page, temp,
    pending: () => pending,
    screen, settle, read,
    printed: () => printed,
    /** Tap, speak the sentence, tap. Returns the screen; rig.took is seconds from the second tap to stillness. */
    async say(sentence, { hold = false, ...o } = {}) {
      await sleep(1800);   // a person is never back within a second and a half: a hold so soon after a tap is taken for Even's menu
      fs.writeFileSync(saidFile, sentence);
      await event('sysEvent', hold ? { eventType: 9, eventSource: 1 } : {});
      for (let i = 0; i < 60 && !(await read()).mic; i++) await sleep(50);
      if (!glass.mic) { rig.took = null; await settle(); return 'THE TAP DID NOT START THE MICROPHONE (it did something else on this screen). Screen now:\n' + screen(); }
      await page.evaluate(() => { const n = 16000 * 2 * 2, pcm = []; for (let i = 0; i < n / 2; i++) { const v = Math.round(Math.sin(i / 6) * 9000 * (i % 8000 < 6000 ? 1 : 0.02)) & 0xffff; pcm.push(v & 255, v >> 8); } for (let i = 0; i < pcm.length; i += 3200) window.__even('audioEvent', { audioPcm: pcm.slice(i, i + 3200) }); });
      await sleep(hold ? 1500 : 250);
      const t0 = Date.now();
      await event('sysEvent', hold ? { eventType: 10, eventSource: 1 } : {});
      await settle(o);
      rig.took = (Date.now() - t0) / 1000;
      return screen();
    },
    tap: (o) => act('sysEvent', {}, o),
    doubleTap: (o) => act('sysEvent', { eventType: 3 }, o),
    swipeUp: (o) => act('textEvent', { containerID: 1, containerName: 'main', eventType: 1 }, o),
    swipeDown: (o) => act('textEvent', { containerID: 1, containerName: 'main', eventType: 2 }, o),
    holdMenu: (itemID, o) => act('menuItemClickEvent', { itemID }, o),
    event, act,
    async png(file) {
      await read();
      const url = await page.evaluate(() => {
        const g = window.__glass, c = document.createElement('canvas'); c.width = 576; c.height = 288;
        const p = c.getContext('2d'); p.fillStyle = '#000'; p.fillRect(0, 0, 576, 288); p.textBaseline = 'top'; p.font = '20px sans-serif';
        for (const [name, b] of Object.entries(g.boxes)) {
          if (name in g.images) {
            const { width: w, height: h, xPosition: x, yPosition: y } = b, im = p.createImageData(w, h), d = g.images[name];
            for (let i = 0; i < w * h; i++) { const v = i % 2 ? d[i >> 1] & 15 : d[i >> 1] >> 4; const gl = Math.sqrt(v / 15); im.data.set([51 * gl, 255 * gl, 51 * gl, 255], i * 4); }
            p.putImageData(im, x, y);
          } else if (g.text[name]) {
            p.fillStyle = b.textColor === 2 ? '#2a2' : '#3f3';
            const x = b.xPosition + (b.paddingLength || 0), wide = b.width - 2 * (b.paddingLength || 0); let y = b.yPosition + (b.paddingLength || 0);
            for (const line of String(g.text[name]).split('\n')) {
              let cur = '';
              for (const ch of line) { if (p.measureText(cur + ch).width > wide) { p.fillText(cur, x, y); y += 27; cur = ch.trimStart(); } else cur += ch; }
              if (y + 20 <= b.yPosition + b.height) p.fillText(cur, x, y); y += 27;
            }
          }
        }
        return c.toDataURL();
      });
      fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      return file;
    },
    /** what the computer or phone would send: route after /k/key/ */
    async api(route, body) { const r = await fetch(base + route, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: `http://127.0.0.1:${port}` }, body: JSON.stringify(body) }); const t = await r.text(); try { return JSON.parse(t); } catch { return t; } },
    /** keep: a folder to leave the data in (made anew), for startRig({ from }). */
    async close({ keep } = {}) {
      if (keep) fs.writeFileSync(path.join(data, PHONE), JSON.stringify(await page.evaluate(() => ({ ...localStorage })), null, 1));
      await browser.close();
      const gone = child.exitCode !== null || child.signalCode !== null ? null : new Promise((r) => child.once('exit', r));
      child.kill(); model.close(); await gone;
      if (keep) {
        // files written in this session are dated by the app's clock, not by today's
        if (off) for (const f of fs.readdirSync(data, { recursive: true })) {
          const file = path.join(data, f), st = fs.statSync(file);
          if (st.isFile() && st.mtimeMs >= began - 1000) { const t = new Date(st.mtimeMs + off); fs.utimesSync(file, t, t); }
        }
        fs.rmSync(keep, { recursive: true, force: true });
        fs.cpSync(data, keep, { recursive: true, preserveTimestamps: true, filter: (f) => !['.local', '.bridge-token'].includes(path.relative(data, f)) });
      }
      fs.rmSync(temp, { recursive: true, force: true });
    },
  };
  return rig;
}
