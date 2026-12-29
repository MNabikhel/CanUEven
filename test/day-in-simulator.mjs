// A made-up day on the first screen, played in Even's simulator on Linux: the real page, the real computer program and a
// stand-in model. The page's clock is moved from here, and the calendar is made up here, so a day takes a minute.
//   node test/day-in-simulator.mjs [folder for the pictures] [en | zh]
// Needs what run-simulator-test.sh needs, without a microphone. It uses the same ports: one at a time.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), out = path.resolve(process.argv[2] ?? path.join(here, 'out', 'day')), zh = process.argv[3] === 'zh';
const PORT = 8799, SIM = 9899, PROXY = 8798, KEY = 'simulator-test-key-0123456789abcd', work = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-day-'));
fs.mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), procs = [];
const until = async (what, ok, tries = 120) => { for (let i = 0; i < tries; i++) { if (await Promise.resolve().then(ok).catch(() => false)) return; await wait(250); } throw new Error(`this did not happen: ${what}`); };
const start = (cmd, args, env = {}, cwd = root) => { const log = fs.openSync(path.join(out, `${procs.length + 1}-${path.basename(cmd)}.log`), 'w'), p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', log, log] }); procs.push(p); return p; };

const at = (h, m) => new Date(2026, 11, 28, h, m, 5).getTime(), whole = (h, m) => new Date(2026, 11, 28, h, m).getTime();
const meet = (title, a, b, where = '') => ({ kind: 'meeting', title, start: a, end: b, where, from: 'made-up' });
const PIECES = [meet(zh ? '周会' : 'Weekly', whole(8, 30), whole(9, 0)), meet(zh ? '预算评审' : 'Budget review', whole(10, 30), whole(11, 30), zh ? '4 号会议室' : 'Room 4'), meet(zh ? '设计' : 'Design', whole(13, 0), whole(14, 0)),
  { kind: 'reminder', title: zh ? '给水管工打电话' : 'Call the plumber', start: whole(16, 0), from: 'reminders' }, meet(zh ? '一对一' : 'One to one', whole(16, 30), whole(17, 30))];
const page = { ahead: 0, down: false, type: '' };
// the simulator remembers the day before: each run begins without it, or the glasses would first say that its timers are gone
const CLOCK = `<script>{ if (localStorage.getItem('day') !== '${process.pid}') { localStorage.clear(); localStorage.setItem('day', '${process.pid}'); } localStorage.setItem('canueven-first-steps', '{"asked":true,"tips":{},"closed":2}'); const Real = Date; let ahead = __AHEAD__; globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + ahead); } static now() { return Real.now() + ahead; } };
  setInterval(async () => { const r = await fetch('/from-the-test').then((x) => x.json()).catch(() => null); if (!r) return; ahead = r.ahead; if (r.type) { document.getElementById('q').value = r.type; document.getElementById('s').click(); } }, 200); }</script>`;
const proxy = http.createServer((req, res) => {
  const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => {
    if (req.url === '/from-the-test') { res.end(JSON.stringify({ ahead: page.ahead, type: page.type })); page.type = ''; return; }
    if (page.down) { req.socket.destroy(); return; }                       // the computer cannot be reached
    if (/\/do\/day(?:\?|$)/.test(req.url)) { const now = Date.now(); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ pieces: PIECES, calendars: [{ id: 'made-up', readAt: now }], now, missing: [] })); return; }
    const on = http.request({ host: '127.0.0.1', port: PORT, method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${PORT}`, 'accept-encoding': 'identity' } }, (r) => {
      if (req.url !== `/k/${KEY}/`) { res.writeHead(r.statusCode, r.headers); r.pipe(res); return; }
      const got = []; r.on('data', (c) => got.push(c)); r.on('end', () => { res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] }); res.end(Buffer.concat(got).toString().replace(/<head[^>]*>/, (h) => h + CLOCK.replace('__AHEAD__', String(page.ahead)))); });
    });
    on.on('error', () => res.destroy()); on.end(Buffer.concat(parts));
  });
});
const api = (route, init) => fetch(`http://127.0.0.1:${SIM}/api/${route}`, init);
const drawn = async () => (await (await api('console')).json()).entries.map((e) => e.message).filter((m) => m.includes('display <-'));
const last = async () => (await drawn()).at(-1) ?? '';
const touch = (action) => api('input', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
let n = 0;
const shot = async (name) => { await wait(1200); const file = path.join(out, `${String(++n).padStart(2, '0')}-${name}.png`); fs.writeFileSync(file, Buffer.from(await (await api('screenshot/glasses')).arrayBuffer())); console.log(`${path.basename(file)}: ${(await last()).replace(/^.*?display <- /, '')}`); };
const clock = async (h, m) => { page.ahead = at(h, m) - Date.now(); await wait(1600); };
const shows = (what) => until(`the glasses show ${what}`, async () => what.test(await last()));
try {
  await new Promise((r) => { proxy.listen(PROXY, '127.0.0.1', r); });
  start('python3', [path.join(here, 'standin_lmstudio.py'), '12399']); await until('the stand-in model', () => fetch('http://127.0.0.1:12399/v1/models').then((r) => r.ok));
  start(process.execPath, ['server.mjs'], { DATA_DIR: work, SETTINGS_FILE: path.join(work, 'none.env'), PORT: String(PORT), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: 'http://127.0.0.1:12399/v1', OPEN_BROWSER: '0', START_LM_STUDIO: '0' }, path.join(root, 'bridge'));
  await until('the computer program', () => fetch(`http://127.0.0.1:${PORT}/k/${KEY}/health`).then((r) => r.json()).then((h) => h.ok), 480);
  if (!process.env.DISPLAY) { start('Xvfb', [':97', '-screen', '0', '1280x900x24']); process.env.DISPLAY = ':97'; await wait(1000); }
  page.ahead = at(9, 12) - Date.now();
  start(path.join(root, 'bridge/node_modules/@evenrealities/sim-linux-x64/bin/evenhub-simulator'), [`http://127.0.0.1:${PROXY}/k/${KEY}/`, '--no-glow', '--automation-port', String(SIM)]);
  await until('the simulator', () => api('ping').then((r) => r.ok)); await until('the first screen', async () => (await drawn()).length > 0, 80);
  await shows(/Budget review|预算评审/); await shot('free');
  await clock(10, 6); await shot('soon'); await clock(10, 29); await shot('one-minute'); await clock(11, 5); await shot('meeting'); await clock(11, 33); await shot('just-free');
  page.type = zh ? '定一个90分钟的茶计时器' : 'set a tea timer for 90 minutes'; await shows(/█/); await touch('double_click'); await shows(/up at|到点/); await shot('timer-line');
  page.down = true; await shows(/No connection|连不上/); await shot('no-connection');
  await touch('down'); await until('the timer open', async () => !/No connection|连不上/.test(await last())); await shot('timer-open'); await touch('double_click'); await shows(/No connection|连不上/);
  await clock(11, 50); await shot('as-of'); await clock(12, 45); await shot('calendar-gone');
  page.down = false; await until('the computer again', async () => !/No connection|连不上|Not ready|还没有就绪/.test(await last())); await wait(2500); await shot('there-again');
  await clock(15, 40); await shows(/█/); await wait(1500); await touch('click');      // the tea rings: a tap in its first moment does not count
  await wait(800); await shot('reminder-soon'); await clock(17, 45); await shot('done');
  console.log(`${n} pictures in ${out}`);
} catch (e) { console.log('FAIL:', e.message, '\n', (await api('console').then((r) => r.json()).then((j) => j.entries.map((e) => e.message)).catch(() => [])).slice(-12).join('\n ')); process.exitCode = 1; await shot('failed').catch(() => {}); }
for (const p of procs) p.kill(); proxy.close(); proxy.closeAllConnections?.(); fs.rmSync(work, { recursive: true, force: true }); setTimeout(() => process.exit(), 500);
