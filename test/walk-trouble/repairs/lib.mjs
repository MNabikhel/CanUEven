import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
const REPO = process.env.REPO || new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { cleanEnv } = await import(REPO + '/bridge/test/helpers.mjs'); const { freePort } = await import(REPO + '/bridge/test/fixtures/port.mjs');
export const require = createRequire('/opt/node-tools/node_modules/'); export const { chromium } = require('playwright');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const KEY = 'doubt-test-key-00000000001', fake = REPO + '/bridge/test/fixtures/fake-workiq.mjs', SHOTS = '/tmp/workiq-doubt-shots';
fs.mkdirSync(SHOTS, { recursive: true });
let n = 0; const all = [];
export async function bridge({ mode = 'ok', login = 'ok', settings = '', state = [], port, dir, ...more } = {}) {
  dir ??= fs.mkdtempSync('/tmp/workiq-doubt-run-'); port ??= await freePort();
  const st = path.join(dir, 'state'), log = path.join(dir, 'calls.log'), file = path.join(dir, 'settings.env');
  fs.mkdirSync(st, { recursive: true }); if (!fs.existsSync(file)) fs.writeFileSync(file, settings); for (const s of state) fs.writeFileSync(path.join(st, s), '');
  const child = spawn(process.execPath, [REPO + '/bridge/server.mjs'], { stdio: ['ignore', 'pipe', 'pipe'], env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: file, HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', START_LM_STUDIO: '0', STT_CMD: 'x', LLM_URL: 'http://127.0.0.1:9/v1', WORK_IQ_CMD: `"${process.execPath}" "${fake}" mcp`, FAKE_WORKIQ_MODE: mode, FAKE_WORKIQ_LOGIN: login, FAKE_WORKIQ_STATE: st, FAKE_WORKIQ_LOG: log, ...more }) });
  all.push(child); let printed = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { printed += d; });
  const ask = (method, route, body, headers = {}) => new Promise((resolve, reject) => { const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { host: `localhost:${port}`, 'content-type': 'application/json', ...headers } }, (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch {} resolve({ status: res.statusCode, text: t, json: j }); }); }); r.on('error', reject); r.end(body && JSON.stringify(body)); });
  for (let i = 0; ; i++) { if (await ask('GET', 'health').then((r) => r.status === 200, () => false)) break; if (i > 300) throw new Error(printed); await sleep(100); }
  const press = (what, body = { company: true, ...(what === 'terms' ? { accept: true } : {}) }) => ask('POST', `workiq/${what}`, body);
  const settled = async () => { for (;;) { const { json } = await ask('GET', 'workiq'); if (!json.doing) return json; await sleep(50); } };
  return { dir, file, st, child, port, ask, press, settled, does: async (w) => { await press(w); return settled(); }, printed: () => printed, url: `http://localhost:${port}/k/${KEY}/panel`, calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : []) };
}
export const box = (p) => p.evaluate(() => { const b = document.getElementById('workiq-setup'); const vis = (e) => e.checkVisibility(); return { box: [...b.querySelectorAll('p,button,a')].filter((e) => vis(e) && (e.tagName !== 'P' || !e.querySelector('button,a'))).map((e) => (e.tagName === 'BUTTON' ? `[${e.textContent}]` : e.textContent)), warn: document.getElementById('workiq-warn').checkVisibility(), bar: document.getElementById('unsaved').textContent, saveOff: document.getElementById('save').getAttribute('aria-disabled'), saved: document.getElementById('saved').textContent }; });
export async function open(browser, b, { width = 1280, height = 900, lang = 'en-US', dsf = 1 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: lang, deviceScaleFactor: dsf }); const p = await ctx.newPage(); p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  await p.goto(b.url + '#settings'); await sleep(1500); await go(p); return p;
}
export async function go(p) { await p.evaluate(() => { document.querySelector('[data-go=settings]')?.click(); }); await sleep(700); await p.evaluate(() => { document.getElementById('line-workiq').open = true; }); await sleep(300); }
export const tick = (p, id, on = true) => p.evaluate(([id, on]) => { const e = document.getElementById(id); if (e.checked !== on) e.click(); }, [id, on]).then(() => sleep(400));
export const click = (p, words) => p.locator('#workiq-setup button', { hasText: words }).filter({ visible: true }).first().click();
export const end = async (browser) => { await browser?.close(); for (const c of all) c.kill(); await sleep(500); };
process.on('exit', () => { for (const c of all) c.kill(); });
