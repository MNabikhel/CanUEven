// "Build it with me" as the glasses see it: the real server, the real glasses
// screens, and stand-ins for LM Studio and OpenAI that write down every request. No browser: what app.html does
// around a sentence (tools.away, X-Tools, tools.take) is done here the same way.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeTools } from '../../glasses/index.js';
import { cleanEnv, stopped } from '../helpers.mjs';
import { freePort } from './port.mjs';

/** The outcomes of trial runs, for all the bridges of this check file. */
const TRIALS = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-trials-')), ONCE = ['--import', new URL('./trials-once.mjs', import.meta.url).href];
process.on('exit', () => { try { fs.rmSync(TRIALS, { recursive: true, force: true }); } catch { /* a bridge that is ending still has one open */ } });
const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'together-check-key-0123456789', CLOUD_KEY = 'made-up-cloud-key';
export const COUNTER = `app({
  start(g) { this.n = g.load('n') || 0; this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Wave: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },
});`;
export const reply = (name = 'Push-Ups', mark = 'days in a row', next = '') => `NAME: ${name}\nABOUT: ${mark}\n${next ? `NEXT: ${next}\n` : ''}\`\`\`js\n${COUNTER.replace("'Wave: '", `'${mark}: '`)}\n\`\`\``;

export const until = async (fn, ms = 60000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('that did not happen in time'); await new Promise((r) => setTimeout(r, 25)); } };

/** cloud: the builder is OpenAI, chosen with a made-up key; else the model "on this computer". */
/** nodeArgs, env: more for the bridge, such as a clock the check can move or a stand-in for Work IQ.
 *  The same small app is written in most of these checks: each is really tried once in a check file (trials-once.mjs). */
export async function together({ cloud = false, nodeArgs = [], env = {}, slow = null, busy = 0 } = {}) {
  const sent = [], answers = [];                                        // every request to a model; the builder's replies, in turn
  const model = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null, who = req.headers.authorization?.includes(CLOUD_KEY) || req.headers.authorization?.includes('another-cloud-key') || req.headers['x-api-key'] ? 'cloud' : 'local';
    const building = /smart glasses\. The wearer/.test(raw);
    if (body && body.max_tokens !== 1) sent.push({ who, building, raw });
    const send = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    if (/models/.test(req.url)) return send(req.url.startsWith('/api') ? { models: [{ type: 'llm', key: 'local-model', loaded_instances: [{ id: 'local-model', config: { context_length: 32768 } }], max_context_length: 32768 }] } : { data: [{ id: who === 'local' ? 'local-model' : 'gpt-6.3-astra', created: 1 }] });
    if (!body) { res.statusCode = 404; return send({}); }
    const text = building ? await (answers.shift() ?? reply()) : 'An ordinary answer.';       // a promise: held until the check says
    if (!body.stream) return send({ choices: [{ message: { content: text }, finish_reason: 'stop' }] });
    res.setHeader('Content-Type', 'text/event-stream');
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`);
    res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`);
    res.end('data: [DONE]\n\n');
  });
  model.keepAliveTimeout = 120000;                       // as in watch.mjs: after Node's own 5 s, a bridge that a busy computer held up would ask on a connection just closed
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${model.address().port}`, port = await freePort();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-together-'));
  const start = () => spawn(process.execPath, [...ONCE, ...nodeArgs, path.join(here, '../../server.mjs')], { env: cleanEnv({ DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `${at}/v1`, OPENAI_BASE_URL: `${at}/v1`, ANTHROPIC_BASE_URL: at, STT_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', START_LM_STUDIO: '0', TRIALS_DIR: TRIALS, ...env }), stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', bridge;
  const run = () => { bridge = start(); bridge.stdout.on('data', (d) => { out += d; }); bridge.stderr.on('data', (d) => { out += d; }); };
  const up = () => until(async () => { if (bridge.exitCode !== null) throw new Error(`bridge did not start:\n${out}`); return fetch(`http://127.0.0.1:${port}/k/${KEY}/pc`).then((r) => r.ok, () => false); });
  run();
  const call = async (route, body, headers = {}) => {
    const r = await fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, body === undefined ? { headers } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    return r.json().catch(() => ({}));
  };
  await up();
  if (cloud) { const r = await call('settings', { build: { provider: 'openai', model: 'gpt-6.3-astra', apiKey: CLOUD_KEY, cloudOk: true } }); if (r.error) throw new Error(r.error); }

  /** The glasses with the page on them, new and empty. */
  const glasses = () => {
    const drawn = []; let clock = 1e6;
    const tools = makeTools({ draw: (t) => drawn.push(t), now: () => clock, get: (route) => late(() => call(`do/${route}`), /^(?:stage|app-look|brief-more)\b/.test(route)), post: (name, body) => (g.loses === name ? losing(() => call(`do/${name}`, body ?? {})) : late(() => call(`do/${name}`, body ?? {}))), ask: (text) => { asked.push(text); }, hear: async () => false, deaf() {} });
    const asked = [];
    // slow: { up, down } milliseconds, as a poor connection between the glasses and the computer; down may be a function that says
      // when an answer has come
    const nap = (ms) => new Promise((r) => setTimeout(r, ms));
    // busy: every answer takes so many milliseconds longer, as on a computer that has much else to do
    let waiting = 0, kept = 0; const quiet = [], turn = () => new Promise((r) => { setImmediate(r); });
    const late = async (go, held = false) => {
      if (slow) { await nap(slow.up); const got = await go(); await (typeof slow.down === 'function' ? slow.down() : nap(slow.down)); return got; }
      if (held) { kept++; try { if (busy) await nap(busy); return await go(); } finally { kept--; } }      // a question the computer may keep until there is news
      waiting++;
      try { if (busy) await nap(busy); return await go(); } finally { if (!--waiting) setImmediate(() => { if (!waiting) for (const go of quiet.splice(0)) go(); }); }
    };
    // the computer has done it, and the glasses hear nothing of it until the check says that the answer is lost
    const losing = async (go) => { await late(go); await new Promise((r) => { g.lost = r; }); throw new Error('the answer was lost'); };
    // A second on the glasses goes by at once here, and then what they asked the computer for is waited for: a busy computer takes
    // long, and the check would look at a screen that is still the old one. What the computer keeps until there is news is not
    // waited for: one more question is put behind it instead, and what the computer had to say before that has come by then.
    // A slow connection is not waited for: there a second is 30 ms.
    const settle = async (s = 2) => { for (let i = 0; i < s; i++) { clock += 1000; tools.tick(); if (slow) await nap(30); else await arrived(); } };
    const arrived = async () => {
      await turn();
      for (const end = Date.now() + 5000; waiting && Date.now() < end;) await new Promise((r) => { const late = setTimeout(r, end - Date.now()); quiet.push(() => { clearTimeout(late); r(); }); });
      if (kept) { await fetch(`http://127.0.0.1:${port}/k/${KEY}/health`).then((r) => r.text(), () => ''); await turn(); }
    };
    const g = {
      /** The name of what the computer does while its answer gets lost; the glasses find that out with lost(). */
      loses: '', lost() {},
      tools, sent, answers, call, asked, log: () => out, base: `http://127.0.0.1:${port}`, key: KEY,
      screen: () => String(drawn.at(-1) ?? ''),
      /** The requests that would build or change an app. */
      builds: (who) => sent.filter((s) => s.building && (!who || s.who === who)).length,
      /** A sentence said by holding and speaking. */
      async say(text) {
        tools.away();
        const x = Buffer.from(JSON.stringify({ about: tools.about, card: tools.card, offered: tools.offered, has: tools.has, timers: tools.timers, older: tools.older, hour12: false })).toString('base64');
        const before = drawn.length, r = await call('ask-text', { text }, { 'X-Tools': x });
        const took = Boolean(r.tool) && tools.take(r.tool);
        await settle();
        return { ...r, screen: took || drawn.length > before ? g.screen() : String(r.reply ?? '') };
      },
      async tap() { tools.tap(); await settle(); return g.screen(); },
      async doubleTap() { tools.close(); await settle(); return g.screen(); },
      async down() { tools.down?.(); await settle(); return g.screen(); },
      pass: settle,
      /** Until what the glasses have sent has been answered. No time goes by on them. */
      arrived,
      /** Until the screen says it, asking the computer as the glasses do. As patient as until(): a new app's trial alone may take 30 s (glassapps/trial.mjs). */
      async shows(re, ms = 60000) { for (const end = Date.now() + ms; !re.test(g.screen()) && Date.now() < end;) await settle(1); return re.test(g.screen()); },
      /** The computer's program ends and starts again; the page on the glasses stays as it is. */
      async restart() { bridge.kill(); await stopped(bridge).catch(() => {}); run(); await up(); },
      /** Another wearer at the same computer, for a check that needs one that has said and made nothing yet (reminders and notes that were kept stay): "forget everything", the apps that were
       *  made deleted, what the others have kept deleted, and glasses that have shown nothing. Quicker than another start. Not after a build
       *  that still runs, a restart or a changed setting: those need a computer of their own. */
      async anew() {
        await call('holding/forget', {});
        for (const a of (await call('pc/glassapps')).apps) if (!a.included || a.kept) await call(`pc/glassapp-${a.included ? 'forget' : 'delete'}`, { id: a.id });
        const left = (await call('pc/glassapps')).apps.filter((a) => !a.included || a.kept || a.fault);
        if (left.length) throw new Error(`still there: ${left.map((a) => a.name)}`);
        sent.length = 0; answers.length = 0;
        return glasses();
      },
      async close() { if (bridge.exitCode === null) { bridge.kill(); await stopped(bridge).catch(() => {}); } model.close(); fs.rmSync(dir, { recursive: true, force: true }); },
    };
    return g;
  };
  return glasses();
}
