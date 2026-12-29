// One person's day: the real computer program, the real glasses page in Chromium, stand-ins for the Even app, the AI,
// speech-to-text and a calendar. Commands come over HTTP from walk.mjs.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), o = JSON.parse(process.argv[2]), ROOT = o.root, BRIDGE = path.join(ROOT, 'bridge'), dir = o.dir, KEY = 'walk-key-0123456789abcdef01234567';
const { cleanEnv } = await import(pathToFileURL(path.join(BRIDGE, 'test/helpers.mjs')).href), { freePort } = await import(pathToFileURL(path.join(BRIDGE, 'test/fixtures/port.mjs')).href), { fakeCalendar } = await import(pathToFileURL(path.join(BRIDGE, 'test/fixtures/connect-servers.mjs')).href);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), f = (n) => path.join(dir, n), two = (n) => String(n).padStart(2, '0');
// ---- the clock
const [H, M] = o.at.split(':').map(Number); const day0 = new Date(); if (o.day) { const [y, m, d] = o.day.split('-').map(Number); day0.setFullYear(y, m - 1, d); } day0.setHours(H, M, 0, 0);
let ahead = day0.getTime() - Date.now(); const now = () => Date.now() + ahead;
const setClock = () => { fs.writeFileSync(f('clock.tmp'), String(now())); fs.renameSync(f('clock.tmp'), f('clock')); }; setClock();
const hhmm = () => { const d = new Date(now()); return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
// ---- the AI
const COUNTER = "app({\n  start(g) { this.n = g.load('n') || 0; this.draw(g); },\n  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Count: ' + this.n, bottom: 'Tap: one more' }); },\n  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },\n});";
const plain = [], built = []; let aiMs = o.aims ?? 700, reqs = 0;
const model = http.createServer(async (req, res) => {
  let raw = ''; for await (const c of req) raw += c;
  const send = (x) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(x)); };
  if (/models/.test(req.url)) return send(req.url.startsWith('/api') ? { models: [{ type: 'llm', key: 'local-model', loaded_instances: [{ id: 'local-model', config: { context_length: 32768 } }], max_context_length: 32768 }] } : { data: [{ id: 'local-model', created: 1 }] });
  if (!raw) { res.statusCode = 404; return send({}); }
  const body = JSON.parse(raw); if (body.max_tokens === 1) return send({ choices: [{ message: { content: 'x' }, finish_reason: 'stop' }] });
  const building = /smart glasses\. The wearer/.test(raw), forms = Boolean(body.response_format || body.tools);
  const last = body.messages.at(-1)?.content, lastText = typeof last === 'string' ? last : (last ?? []).map((p) => p.text ?? '').join(' ');
  fs.appendFileSync(f('ai.jsonl'), `${JSON.stringify({ n: ++reqs, at: hhmm(), kind: building ? 'build' : forms ? 'form' : 'plain', stream: Boolean(body.stream), messages: body.messages, response_format: body.response_format, tools: body.tools })}\n`);
  const text = building ? built.shift() ?? `NAME: My Counter\nABOUT: Counts things\n\`\`\`js\n${COUNTER}\n\`\`\`` : forms ? (o.form ?? '{}') : plain.shift() ?? (/[\u4e00-\u9fff]/.test(lastText.slice(-200)) ? '这是一个编出来的回答，大约两句话。真正的 AI 会在这里回答你的问题。' : 'This is a made-up answer of ordinary length. A real AI would answer the question here, in about two sentences.');
  await sleep(building ? o.buildms ?? 6000 : aiMs); if (res.destroyed) return undefined;
  if (!body.stream) return send({ choices: [{ message: { role: 'assistant', content: text }, finish_reason: 'stop' }] });
  res.setHeader('Content-Type', 'text/event-stream');
  for (const w of text.match(/\s*\S+/g) ?? ['']) { if (res.destroyed) return undefined; res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: w } }] })}\n\n`); await sleep(building ? 1 : 25); }
  res.end(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`); return undefined;
});
await new Promise((r) => model.listen(0, '127.0.0.1', r));
// ---- the calendar: "10:30-11:30 Budget review @ Room 4" , "+1 09:00-10:00 Dentist" (tomorrow)
let events = o.events ?? [];
const ics = () => events.map((e, i) => { const m = e.match(/^(?:\+(\d+)\s+)?(\d+):(\d+)-(\d+):(\d+)\s+(.*?)(?:\s+@\s+(.*))?$/); if (!m) throw new Error(`event? ${e}`); const d = new Date(day0.getTime() + Number(m[1] ?? 0) * 86400000), k = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T`; return `BEGIN:VEVENT\r\nUID:ev${i}\r\nDTSTART:${k}${two(m[2])}${m[3]}00\r\nDTEND:${k}${two(m[4])}${m[5]}00\r\nSUMMARY:${m[6]}\r\n${m[7] ? `LOCATION:${m[7]}\r\n` : ''}END:VEVENT\r\n`; }).join('');
const calendar = await fakeCalendar(() => [200, { 'Content-Type': 'text/calendar' }, `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${ics()}END:VCALENDAR\r\n`]);
// ---- the computer's program
const port = await freePort(), at = `http://127.0.0.1:${model.address().port}`, base = `http://127.0.0.1:${port}/k/${KEY}/`;
fs.mkdirSync(f('data'), { recursive: true }); fs.writeFileSync(f('said'), '');
let bridge; const run = () => { const log = fs.openSync(f('server.log'), 'a'); bridge = spawn(process.execPath, ['--import', pathToFileURL(path.join(BRIDGE, 'test/fixtures/clock.mjs')).href, '--import', pathToFileURL(path.join(here, 'ears.mjs')).href, 'server.mjs'], { cwd: BRIDGE, env: cleanEnv({ DATA_DIR: f('data'), SETTINGS_FILE: f('none.env'), PORT: String(port), BRIDGE_TOKEN: KEY, LLM_URL: `${at}/v1`, OPENAI_BASE_URL: `${at}/v1`, ANTHROPIC_BASE_URL: at, OPEN_BROWSER: '0', START_LM_STUDIO: '0', FAKE_CLOCK_FILE: f('clock'), WALK_SAID: f('said'), STT_CMD: `"${process.execPath}" "${path.join(here, 'heard.mjs')}"` }), stdio: ['ignore', log, log] }); };
const up = async () => { for (let i = 0; i < 600; i++) { if (await fetch(`${base}health`).then((r) => r.json()).then((h) => h.ok, () => false)) return; await sleep(100); } throw new Error('the computer program did not get ready, see server.log'); };
run(); await up();
const post = (route, body) => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }).then((r) => r.text());
if (o.lang) await post('settings', { language: o.lang });
if (!o.notesOff) await post('pc/kept-switch', { on: true });
if (events.length) fs.writeFileSync(f('calendar.txt'), await post('pc/connect-calendar', { address: calendar.address, name: 'Work' }));
// ---- the glasses
function evenApp({ ahead, seen, phoneLang }) {
  const Real = Date; window.ahead = ahead; window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + window.ahead); } static now() { return Real.now() + window.ahead; } };
  if (phoneLang) Object.defineProperty(navigator, 'language', { get: () => phoneLang });
  const store = window.store = { 'canueven-first-steps': seen ? '{"asked":true,"tips":{"timer":-1,"list":-1,"more":-1,"hold":-1,"leave":-1,"menu":-1,"help":-1,"forget":-1,"mandarin":-1},"closed":2}' : '' };
  const w = window.walk = { boxes: [], images: [], menu: [], mic: false, frames: [], exited: false, errors: [] };
  const send = (data) => window._listenEvenAppMessage({ type: 'listen_even_app_data', method: 'evenHubEvent', data });
  const event = (type, jsonData = {}) => send({ type, jsonData });
  Object.assign(w, { tap: () => event('sysEvent'), double: () => event('sysEvent', { eventType: 3 }), up: () => event('textEvent', { containerID: 1, containerName: 'main', eventType: 1 }), down: () => event('textEvent', { containerID: 1, containerName: 'main', eventType: 2 }),
    hold: () => event('sysEvent', { eventType: 9, eventSource: 1 }), letGo: () => event('sysEvent', { eventType: 10, eventSource: 1 }), pick: (itemID) => event('menuItemClickEvent', { itemID }), background: () => event('sysEvent', { eventType: 5 }), foreground: () => event('sysEvent', { eventType: 4 }), sound: (bytes) => send({ type: 'audioEvent', jsonData: { audioPcm: bytes } }) });
  const noteFrame = () => { clearTimeout(w.soon); w.soon = setTimeout(() => { const t = w.read(); if (t !== w.frames.at(-1)?.text) w.frames.push({ at: Math.round(performance.now()), text: t }); }, 60); };
  w.read = () => { const lens = document.getElementById('lens'), pics = w.images.some((i) => i.bytes); const boxes = w.boxes.filter((b) => b.containerName !== 'touch' && (b.content ?? '').trim()).map((b) => `${b.textColor === 1 ? '(small) ' : ''}${b.content.trim()}`); return `${pics ? `[drawn: ${lens?.textContent.trim().replace(/\n+/g, ' | ')}] ` : ''}${boxes.join('\n')}`; };
  window.flutter_inappwebview = { async callHandler(name, raw) {
    const { method, data } = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (method === 'getLocalStorage') return store[data?.key ?? data] ?? '';
    if (method === 'setLocalStorage') { store[data?.key] = data?.value; return true; }
    if (method === 'getGlassesInfo' || method === 'getDeviceInfo') return { model: 'g2', sn: 'x' };
    if (method === 'audioControl') { w.mic = Boolean(data?.isOpen); noteFrame(); return true; }
    if (method === 'shutDownPageContainer') { w.exited = true; w.boxes = []; w.images = []; noteFrame(); return true; }
    await new Promise((r) => setTimeout(r, 40));
    if (method === 'createStartUpPageContainer' || method === 'rebuildPageContainer') { w.boxes = structuredClone(data.textObject ?? []); w.images = structuredClone(data.imageObject ?? []); w.menu = data.menuObject?.menuItems ?? []; w.exited = false; noteFrame(); return method === 'createStartUpPageContainer' ? 0 : true; }
    if (method === 'textContainerUpgrade') { const b = w.boxes.find((x) => x.containerID === data.containerID || x.containerName === data.containerName); if (b) b.content = data.content; noteFrame(); return true; }
    if (method === 'updateImageRawData') { const i = w.images.find((x) => x.containerID === data.containerID); if (i) i.bytes = typeof data.imageData === 'string' ? Uint8Array.from(atob(data.imageData), (c) => c.charCodeAt(0)) : Uint8Array.from(data.imageData); noteFrame(); return 'success'; }
    return true;
  } };
}
const { chromium } = createRequire(path.join(BRIDGE, 'x.js'))('playwright'), browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(evenApp, { ahead, seen: !o.newcomer, phoneLang: o.lang?.startsWith('zh') ? (o.lang === 'zh-Hant' ? 'zh-TW' : 'zh-CN') : '' });
await page.goto(base); await page.waitForFunction(() => window.walk.boxes.length && !document.getElementById('lens').textContent.includes('Starting...'), null, { timeout: 60000 }).catch(() => {}); await sleep(1200);
let pc = null; const computer = async () => { if (!pc) { const c = await browser.newContext({ viewport: { width: 1200, height: 800 } }); pc = await c.newPage(); await pc.goto(`${base}panel`); await sleep(1500); } return pc; };
const still = async (quiet = 700, most = 8000) => { const t0 = Date.now(); let n = -1, since = Date.now(); while (Date.now() - t0 < most) { const [k, busy] = await page.evaluate(() => [window.walk.frames.length, document.getElementById('s').disabled]); if (k !== n || busy) { n = k; since = Date.now(); } if (Date.now() - since > quiet) return; await sleep(60); } };
const frames = (from) => page.evaluate((x) => window.walk.frames.filter((k) => k.at >= x), from), perf = () => page.evaluate(() => Math.round(performance.now()));
const state = async () => page.evaluate(() => ({ text: window.walk.read(), mic: window.walk.mic, menu: window.walk.menu.map((m) => `${m.itemID ?? m.id}:${m.itemName ?? m.name ?? m.title ?? JSON.stringify(m)}`), exited: window.walk.exited, phone: document.getElementById('st').textContent }));
let shots = 0;
async function shot(name = '') {
  const url = await page.evaluate(async (b) => {
    const { linesIn } = await import(`${b}panel/lens-paint.js`).catch(() => ({})), { pixelsOf, seen } = await import(`${b}glasses/text.js`), { FONT } = await import(`${b}glasses/paint.js`);
    const c = document.createElement('canvas'); c.width = 576; c.height = 288; const p = c.getContext('2d'); p.fillStyle = '#000'; p.fillRect(0, 0, 576, 288); p.textBaseline = 'middle'; p.font = `20px ${FONT}`;
    const EAST = /[\u2e80-\u9fff\uff00-\uffef]/, lines = linesIn ?? (({ text, w }) => { const out = []; for (const hard of text.split('\n')) { let line = '', wide = 0; for (const ch of hard) { const own = pixelsOf(ch); if (wide + own > w + 8 && line.trim()) { const cut = EAST.test(ch) ? -1 : line.lastIndexOf(' '); if (cut > 0) { out.push(line.slice(0, cut)); line = line.slice(cut + 1); } else { out.push(line); line = ''; } wide = pixelsOf(line); } line += ch; wide += own; } out.push(line); } return out; });
    for (const t of window.walk.boxes) { if (!(t.content ?? '').trim()) continue; const g = Math.round(Math.sqrt((t.textColor === 1 ? 4 : 15) / 15) * 255); p.fillStyle = `rgb(${g * .3},${g * .94},${g * .55})`; const room = Math.max(1, Math.floor((t.height + 2) / 27)); lines({ text: seen(t.content), w: t.width }).slice(0, room).forEach((line, i) => { let x = t.xPosition; for (const word of line.match(/[\u2e80-\u9fff\uff00-\uffef]|\s+|[^\s\u2e80-\u9fff\uff00-\uffef]+/g) ?? []) { const wide = pixelsOf(word); if (word.trim()) p.fillText(word, x, t.yPosition + i * 27 + 14, wide); x += wide; } }); }
    for (const i of window.walk.images) { if (!i.bytes) continue; const s = document.createElement('canvas'); s.width = i.width; s.height = i.height; const q = s.getContext('2d'), d = q.createImageData(i.width, i.height), row = Math.ceil(i.width / 2); for (let y = 0; y < i.height; y++) for (let x = 0; x < i.width; x++) { const v = (i.bytes[y * row + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15, g = Math.sqrt(v / 15) * 255, k = (y * i.width + x) * 4; d.data[k] = g * .3; d.data[k + 1] = g * .94; d.data[k + 2] = g * .55; d.data[k + 3] = 255; } q.putImageData(d, 0, 0); p.drawImage(s, i.xPosition, i.yPosition); }
    return c.toDataURL('image/png').split(',')[1];
  }, `/k/${KEY}/`);
  const file = f(`${two(++shots)}-${name.replace(/[^\w-]+/g, '-') || 'shot'}.png`); fs.writeFileSync(file, Buffer.from(url, 'base64')); return file;
}
async function report(from, what) {
  const seen = await frames(from), s = await state(), t0 = from; let out = `[${hhmm()}] ${what}\n`;
  if (seen.length > 1) out += seen.slice(-14).map((k) => `  +${((k.at - t0) / 1000).toFixed(1)}s  ${k.text.replace(/\n/g, ' / ').slice(0, 260)}`).join('\n') + '\n';
  out += `DISPLAY NOW${s.mic ? '  (MICROPHONE ON)' : ''}${s.exited ? '  (CanUEven left: the glasses show their own home)' : ''}:\n${s.text.split('\n').map((l) => `  | ${l}`).join('\n')}\n`;
  if (s.menu.length) out += `  (Even's own menu, tap then hold: ${s.menu.join(', ')})\n`;
  if (errors.length) out += `PAGE ERRORS: ${errors.splice(0).join(' ; ')}\n`;
  return out;
}
const voiceSound = (seconds, loud) => { const n = Math.round(seconds * 16000), b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) { const t = i / 16000, env = loud ? (0.55 + 0.45 * Math.sin(2 * Math.PI * 4 * t)) * 7000 : 20; b.writeInt16LE(Math.round(env * (Math.sin(2 * Math.PI * 160 * t) + 0.5 * Math.sin(2 * Math.PI * 480 * t) + 0.3 * Math.sin(2 * Math.PI * 1400 * t)) / 1.8), i * 2); } return b; };
const play = async (b) => { for (let i = 0; i < b.length; i += 3200) { await page.evaluate((x) => window.walk.sound(Uint8Array.from(atob(x), (c) => c.charCodeAt(0))), b.subarray(i, i + 3200).toString('base64')); await sleep(o.fast ? 20 : 45); } };
// a person needs a moment to see a screen before they touch it (the page ignores a tap in the first 1.2 s of some screens)
const calm = async () => { for (let i = 0; i < 40; i++) { if (await page.evaluate(() => performance.now() - (window.walk.frames.at(-1)?.at ?? 0) > 1350)) return; await sleep(80); } };
const does = {
  async say(text, how = "tap") { await calm(); fs.writeFileSync(f('said'), text); const from = await perf(); if (how === 'hold') { await page.evaluate(() => window.walk.hold()); await sleep(400); } else { await page.evaluate(() => window.walk.tap()); await sleep(500); }
    if (!(await state()).mic) { await still(); return report(from, `${how} to speak: THE MICROPHONE DID NOT COME ON (nothing was said)`); }
    await play(voiceSound(Math.min(5, 0.6 + text.length * 0.05), true)); await sleep(150); await page.evaluate((h) => (h === 'hold' ? window.walk.letGo() : window.walk.tap()), how); await sleep(200); await still(900, 25000); return report(from, `${how}, "${text}", ${how === 'hold' ? 'let go' : 'tap'}`); },
  sayhold(text) { return does.say(text, 'hold'); },
  /** What people around say while a tool listens (captions, interpreter, notes). */
  async around(text) { fs.writeFileSync(f('said'), text); const from = await perf(); if (!(await state()).mic) return report(from, 'NOTHING HEARD: the microphone is off'); await play(voiceSound(Math.min(6, 0.8 + text.length * 0.05), true)); await play(voiceSound(1.6, false)); await still(900, 15000); return report(from, `somebody says: "${text}"`); },
  async quiet(s) { const from = await perf(); await play(voiceSound(Number(s), false)); await still(); return report(from, `${s} s of quiet`); },
  async touch(what) { await calm(); const from = await perf(); await page.evaluate((w) => window.walk[w](), what); await sleep(100); await still(700, 15000); return report(from, what); },
  async pick(id) { const from = await perf(); await page.evaluate((x) => window.walk.pick(Number.isNaN(Number(x)) ? x : Number(x)), id); await still(); return report(from, `menu ${id}`); },
  async type(text) { const from = await perf(); await page.evaluate((t) => { document.getElementById('q').value = t; document.getElementById('s').click(); }, text); await sleep(200); await still(900, 25000); return report(from, `typed on the phone: ${text}`); },
  async wait(s) { const from = await perf(); await sleep(Number(s) * 1000); return report(from, `${s} s went by`); },
  async clock(to) { const from = await perf(), m = to.match(/^\+(\d+)([smhd])$/); let by; if (m) by = Number(m[1]) * { s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2]]; else { const [h, mi] = to.split(':').map(Number), d = new Date(now()); d.setHours(h, mi, 0, 0); by = d.getTime() - now(); if (by < 0) by += 86400000; }
    ahead += by; setClock(); await page.evaluate((a) => { window.ahead = a; }, ahead); await sleep(2500); await still(700, 6000); return report(from, `the clock moved to ${hhmm()}`); },
  async fasttap() { const from = await perf(); await page.evaluate(() => window.walk.tap()); await still(); return report(from, 'a quick tap'); },
  async see() { return report(await perf(), 'look'); }, shot: async (n) => `${await shot(n)}\n`,
  ai(text) { plain.push(text); return `the AI's next plain answer (${plain.length} waiting)\n`; }, app(file) { built.push(fs.readFileSync(file, 'utf8')); return 'the next app the AI writes\n'; }, aims(ms) { aiMs = Number(ms); return 'ok\n'; },
  async events(json) { events = JSON.parse(json); ics(); return `calendar changed on the service: ${events.join('; ')}\n`; },
  async net(on) { await ctx.setOffline(on === 'off'); const from = await perf(); await sleep(1500); return report(from, `Wi-Fi ${on}`); },
  async restart() { const gone = new Promise((r) => { bridge.once('exit', r); }); bridge.kill(); await gone; run(); await up(); const from = await perf(); await sleep(3000); return report(from, 'the computer program was closed and started again'); },
  async reload() { await page.addInitScript((a) => { window.ahead = a; }, ahead); await page.reload(); await sleep(3000); return report(0, 'the page on the phone was closed and opened again'); },
  async phone() { const file = f(`${two(++shots)}-phone.png`); await page.screenshot({ path: file }); return `${file}\n`; },
  async pc(what = 'shot', arg = '') { const p = await computer(); if (what === 'click') await p.getByRole('button', { name: arg }).first().click({ timeout: 3000 }).catch((e) => { throw new Error(e.message.split('\n')[0]); }); if (what === 'link') await p.getByRole('link', { name: arg }).first().click({ timeout: 3000 }); if (what === 'press') await p.keyboard.press(arg); if (what === 'typed') await p.keyboard.type(arg); await sleep(900); const file = f(`${two(++shots)}-computer.png`); await p.screenshot({ path: file }); return `${file}\n${(await p.evaluate(() => document.body.innerText)).slice(0, 2500)}\n`; },
  async paper(file) { return `${await post('pc/papers-paste', { name: path.basename(file).replace(/\.\w+$/, ''), text: fs.readFileSync(file, 'utf8') })}\n`; },
  async get(route) { return `${await fetch(base + route).then((r) => r.text())}\n`.slice(0, 6000); }, async post(route, body) { return `${await post(route, body ? JSON.parse(body) : {})}\n`.slice(0, 6000); },
  async stop() { setTimeout(async () => { await browser.close().catch(() => {}); bridge.kill(); model.close(); calendar.close(); process.exit(0); }, 50); return 'stopped\n'; },
};
let queue = Promise.resolve();
const srv = http.createServer(async (req, res) => { let raw = ''; for await (const c of req) raw += c; const [cmd, ...args] = JSON.parse(raw), touches = ['tap', 'double', 'up', 'down', 'hold', 'letGo', 'background', 'foreground'];
  queue = queue.then(async () => { let out; try { out = touches.includes(cmd) ? await does.touch(cmd) : does[cmd] ? await does[cmd](...args) : `no command ${cmd}\n`; } catch (e) { out = `HARNESS ERROR (not a finding): ${e.stack}\n`; } fs.appendFileSync(f('day.log'), `> ${cmd} ${args.join(' ')}\n${out}\n`); res.end(out); }); });
srv.listen(0, '127.0.0.1', async () => { fs.writeFileSync(f('port'), String(srv.address().port)); });
