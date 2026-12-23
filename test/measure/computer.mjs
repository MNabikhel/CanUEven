// Speed of the computer's screens: until each can be read and pressed, a press until something changes,
// and what each asks for while it sits open, seen and hidden. A real bridge with much made-up data,
// the real page in Chromium, and a stand-in LM Studio that is fast, slow, silent or absent.
//   node test/measure/computer.mjs open|sit|press [fast|slow|silent|absent ...]   SIT_SCREENS: only these
// MEASURE_STT: a command in place of the built-in hearing, to leave the opening of the speech model out.
// MEASURE_MODELS: a folder that holds the speech models. SIT_S: how long each screen sits (30).
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { BRIDGE, KEY, sleep, median, freePort, alone, table } from './rig.mjs';
import { cleanEnv } from '../../bridge/test/helpers.mjs';

export const SCREENS = ['home', 'try', 'apps', 'things', 'connectors', 'settings'];
const hex = () => crypto.randomBytes(6).toString('hex');

/** 60 apps of the computer, 20 of the glasses, 300 things kept, 100 papers, 12 connections. */
export function muchData(dir) {
  const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  for (let i = 0; i < 60; i++) {
    const id = hex(), meta = { name: `Made-up app ${i}`, request: `a made-up game number ${i}`, model: 'stand-in', created: 1e12 + i, updated: 1e12 + i, stays: false };
    put(path.join(dir, 'apps', `${id}.json`), JSON.stringify(meta));
    put(path.join(dir, 'apps', `${id}.html`), `<!doctype html><title>${i}</title><script>${'// made up\n'.repeat(2000)}</script>`);
  }
  for (let i = 0; i < 20; i++) {
    const id = hex();
    put(path.join(dir, 'apps', id, 'about.json'), JSON.stringify({ kind: 'glasses', name: `Glasses app ${i}`, about: 'Made up for a measurement.', uses: [], created: 1e12, updated: 1e12 + i, stays: false }));
    put(path.join(dir, 'apps', id, 'app.js'), 'export default function app() { return { screen: () => ({ words: [] }) }; }\n');
  }
  put(path.join(dir, 'kept', 'remembered.json'), JSON.stringify({ on: true, items: Array.from({ length: 300 }, (_, i) => ({ id: `n${i}`, at: Date.now() - i * 3600e3, kind: 'said', text: `Made-up note ${i}: the blue box is on the third shelf, next to the spare cables.` })) }));
  for (let i = 0; i < 100; i++) {
    put(path.join(dir, 'kept', 'papers', `${hex()}.txt`), `${JSON.stringify({ name: `Made-up paper ${i}.txt`, kind: 'text', pages: 3, note: '', added: 1e12 + i, chars: 30000 })}\n${'A made-up sentence about nothing at all. '.repeat(750)}`);
  }
  put(path.join(dir, 'kept', 'connectors.json'), JSON.stringify({ list: Array.from({ length: 12 }, (_, i) => ({ id: `calendar-${i}`, name: `Made-up calendar ${i}`, kind: 'calendar', made: 1e12, off: [], seen: {}, secret: { address: `https://calendar.invalid/${i}.ics` } })) }));
}

/** fast | slow (each answer after 2 s) | silent (takes the request, never answers) | absent (nobody listens). */
export async function standInLm(mode) {
  const seen = [];
  if (mode === 'absent') return { url: `http://127.0.0.1:${await freePort()}/v1`, seen, close() {} };
  const server = http.createServer(async (req, res) => {
    const parts = []; for await (const c of req) parts.push(c);
    seen.push({ at: performance.now(), url: req.url });
    if (mode === 'silent') return;
    if (mode === 'slow') await sleep(2000);
    const json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    if (req.url === '/api/v1/models') return json({ models: [{ type: 'llm', key: 'stand-in', display_name: 'Stand-in', loaded_instances: [{ id: 'stand-in', config: { context_length: 16384 } }], max_context_length: 32768 }] });
    if (req.url === '/v1/models') return json({ data: [{ id: 'stand-in' }] });
    if (req.url !== '/v1/chat/completions') { res.statusCode = 404; return json({ error: 'not here' }); }
    res.setHeader('Content-Type', 'text/event-stream');
    res.end(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: 'Paris.' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/v1`, seen, close() { server.closeAllConnections(); server.close(); } };
}

export async function start(mode) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-computer-')), home = path.join(dir, 'home'), port = await freePort();
  fs.mkdirSync(home);
  muchData(dir);
  if (process.env.MEASURE_MODELS) fs.symlinkSync(process.env.MEASURE_MODELS, path.join(dir, 'models'), 'junction');
  const lm = await standInLm(mode);
  const child = spawn(process.execPath, ['server.mjs'], { cwd: process.env.MEASURE_BRIDGE || BRIDGE, env: cleanEnv({ HOME: home, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, '.env'), PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', START_LM_STUDIO: '0', LLM_URL: lm.url, ...(process.env.MEASURE_STT ? { STT_CMD: process.env.MEASURE_STT } : {}) }) });
  let out = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
  const base = `http://127.0.0.1:${port}/k/${KEY}/`;
  for (let i = 0; !await fetch(base).then((r) => r.ok, () => false); i++) { if (child.exitCode !== null || i > 6000) throw new Error(out); await sleep(10); }
  return { base, lm, dir, async stop() { if (child.exitCode === null) { const gone = new Promise((r) => { child.once('exit', r); }); child.kill(); await gone; } lm.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

/** When a screen can be read: what it shows has come. Run in the page. */
export const READABLE = {
  // Home: its title says something; "still looking" counts, and finishedMs says when the looking was over
  home: () => !/^Starting/.test(document.getElementById('headline').textContent) && document.getElementById('headline').textContent !== '',
  try: () => !document.getElementById('ask').disabled && document.getElementById('lens').textContent !== '',
  apps: () => document.querySelectorAll('#app-list li').length >= 60,
  things: () => /Made-up note/.test(document.getElementById('things').textContent) || /300/.test(document.getElementById('things').textContent),
  connectors: () => /Made-up calendar 11/.test(document.getElementById('connectors').textContent),
  settings: () => !document.getElementById('form').inert,
};

export async function openPanel(base, screen, { hidden = false } = {}) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 900 } }), errors = [], asked = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => asked.push({ at: performance.now(), route: new URL(r.url()).pathname.replace(`/k/${KEY}/`, '') }));
  await page.addInitScript(() => {
    window.hide = (yes) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => yes });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (yes ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  const began = performance.now();
  await page.goto(`${base}panel#${screen}`, { waitUntil: 'commit' });
  if (hidden) try { await page.waitForLoadState('load'); await sleep(4000); await page.evaluate(() => window.hide(true)); } catch (e) { await browser.close().catch(() => {}); throw e; }
  return { page, browser, errors, asked, began, close: () => browser.close() };
}

const what = process.argv[1].endsWith('computer.mjs') ? process.argv[2] : '', modes = process.argv.slice(3).length ? process.argv.slice(3) : ['fast', 'slow', 'silent', 'absent'];
const within = async (p) => p.then(() => true, () => false);

if (what === 'open') {
  await alone();
  for (const mode of modes) {
    const s = await start(mode), rows = [];
    for (const screen of SCREENS) {
      const times = [], menus = [], done = [];
      let requests = 0, bytes = 0;
      for (let run = 0; run < 3; run++) {
        const g = await openPanel(s.base, screen);
        g.page.on('response', (r) => r.body().then((b) => { bytes += b.length; }, () => {}));
        // pressable: the page's script has run as far as the menu works
        const menu = await within(g.page.waitForFunction(() => document.querySelector('.rail [aria-current]') !== null, null, { timeout: 30000, polling: 10 }));
        menus.push(menu ? performance.now() - g.began : Infinity);
        const read = await within(g.page.waitForFunction(READABLE[screen], null, { timeout: 30000, polling: 10 }));
        times.push(read ? performance.now() - g.began : Infinity);
        requests = g.asked.length;
        if (screen === 'home') done.push(await within(g.page.waitForFunction(() => !/^(Starting|Looking|Checking)/.test(document.getElementById('headline').textContent), null, { timeout: 40000, polling: 10 })) ? performance.now() - g.began : Infinity);
        if (g.errors.length) console.log(screen, g.errors);
        await g.close();
      }
      rows.push({ mode, screen, pressableMs: Math.round(median(menus)), readableMs: Math.round(median(times)), finishedMs: done.length ? Math.round(median(done)) : '', requests, kBytes: Math.round(bytes / 3000) });
    }
    await s.stop();
    table(rows);
  }
}

if (what === 'sit') {
  const seconds = Number(process.env.SIT_S || 30);
  for (const mode of modes) {
    const s = await start(mode), rows = [];
    for (const screen of (process.env.SIT_SCREENS?.split(',') ?? SCREENS)) {
      for (const hidden of [false, true]) {
        let g = null;
        for (let go = 0; !g && go < 4; go++) g = await openPanel(s.base, screen, { hidden }).catch(async () => { await sleep(10000); return null; });   // a busy computer can take the browser down
        if (!g) continue;
        // a page that never came up asks nothing: that is not a result
        const up = await g.page.waitForFunction(READABLE[screen], null, { timeout: 60000, polling: 100 }).then(() => true, () => false);
        if (!up) { console.log(screen, hidden, 'did not come up', g.errors); await g.close().catch(() => {}); continue; }
        await sleep(hidden ? 6000 : 10000);
        const from = performance.now();
        let bytes = 0;
        g.page.on('response', (r) => r.body().then((b) => { bytes += b.length; }, () => {}));
        await sleep(seconds * 1000);
        const routes = {};
        for (const r of g.asked.filter((x) => x.at > from)) routes[r.route] = (routes[r.route] ?? 0) + 1;
        const perHour = (n) => Math.round((n * 3600) / seconds);
        rows.push({ mode, screen, hidden, requestsPerHour: perHour(g.asked.filter((x) => x.at > from).length), lmPerHour: perHour(s.lm.seen.filter((x) => x.at > from).length), kBytesPerHour: perHour(Math.round(bytes / 1000)), routes: Object.entries(routes).map(([k, v]) => `${k}:${v}`).join(' ') });
        await g.close();
      }
    }
    await s.stop();
    table(rows);
  }
}

if (what === 'press') {
  await alone();
  for (const mode of modes) {
    const s = await start(mode), rows = [];
    const g = await openPanel(s.base, 'home');
    await within(g.page.waitForFunction(READABLE.home, null, { timeout: 30000 }));
    await sleep(3000);
    for (const screen of [...SCREENS.slice(1), 'home', ...SCREENS.slice(1)]) {
      const before = g.asked.length;
      // inside the page, so that only the page's own time is measured
      const [shown, read] = await g.page.evaluate(async ([name, test]) => {
        const readable = new Function(`return (${test})()`), began = performance.now();
        document.querySelector(`.rail [data-go=${name}]`).click();
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
        const painted = performance.now() - began;
        while (!readable() && performance.now() - began < 15000) await new Promise((r) => setTimeout(r, 5));
        return [painted, performance.now() - began];
      }, [screen, READABLE[screen].toString()]);
      await sleep(1500);
      rows.push({ mode, pressed: screen, changedMs: Math.round(shown), readableMs: Math.round(read), requests1_5s: g.asked.length - before });
    }
    await g.close(); await s.stop();
    table(rows);
  }
}
