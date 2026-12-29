// The page of app.html with stand-ins for the Even app and the computer, for app.test.mjs and
// taps.test.mjs. What it stands for is written at the top of app.test.mjs.
import { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const appFile = path.join(here, '..', 'app.html');
export const sdkFile = path.join(here, '..', 'node_modules', '@evenrealities', 'even_hub_sdk', 'dist', 'index.js');
export const html = fs.readFileSync(appFile, 'utf8');

/** One change to the page's script; a check that no longer finds its place fails instead of testing something else. */
export function replaceOnce(src, from, to) {
  const found = src.split(from).length - 1;
  assert.equal(found, 1, `app.html should hold ${JSON.stringify(from)} exactly once, found ${found} times: update test/page.mjs`);
  return src.replace(from, () => to);
}

export let askLimits = [];                                         // how long call() and callAsk() wait, in app.html
export function pageScript() {
  const scripts = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1, 'app.html should have one <script type="module">');
  let src = scripts[0][1];
  src = replaceOnce(src, "from './sdk.js'", `from ${JSON.stringify(pathToFileURL(sdkFile).href)}`);
  for (const file of ['index.js', 'card.js', 'display.js', 'blocks.js', 'live.js', 'tiles.js', 'voice.js', 'text.js', 'privacy.js', 'menu.js', 'lens.js', 'language.js', 'phone.js', 'timer.js', 'big.js', 'line.js']) src = replaceOnce(src, `from './glasses/${file}'`, `from ${JSON.stringify(pathToFileURL(path.join(here, '..', 'glasses', file)).href)}`);
  // the 30 seconds the microphone may stay on, shortened by the scenario that waits for it
  src = replaceOnce(src, 'const MAX_LISTEN_MS = 30000', 'const MAX_LISTEN_MS = globalThis.testListenMs');
  // how often the page asks again until the computer is ready, shortened in the same way
  src = replaceOnce(src, 'const RECHECK_MS = 9000', 'const RECHECK_MS = globalThis.testRecheckMs');
  // how long a tool waits for the microphone to start, shortened in the same way
  src = replaceOnce(src, 'const HEAR_START_MS = 10000', 'const HEAR_START_MS = globalThis.testHearMs');
  // and how long it waits for the display to take a screen
  src = replaceOnce(src, 'const DRAW_MS = 3000', 'const DRAW_MS = globalThis.testDrawMs');
  // how often it then stops trying, and how often the page's sign of life goes out
  src = replaceOnce(src, 'DRAW_GIVE_UP = 40;', 'DRAW_GIVE_UP = globalThis.testGiveUp;');
  src = replaceOnce(src, 'const BEAT_MS = 30000', 'const BEAT_MS = globalThis.testBeatMs');
  // how long "No connection" stays at least
  src = replaceOnce(src, 'READ_MS = 4000;', 'READ_MS = globalThis.testReadMs;');
  // how often the page looks whether the computer is there while an answer is waited for, and how long it waits for that
  src = replaceOnce(src, 'const THERE_MS = 15000, LOOK_MS = 3000;', 'const THERE_MS = globalThis.testThereMs, LOOK_MS = globalThis.testLookMs;');
  // and how long it waits to hear how the computer is
  src = replaceOnce(src, "call('health', {}, 60000)", "call('health', {}, globalThis.testHealthMs)");
  // how long a tap counts as meant for the screen before: only the scenarios about such a tap (lateTaps)
  // run with the real times, in the others the person taps as soon as a screen is there
  src = replaceOnce(src, 'const LATE_MS = 400, LATE_LONG_MS = 1200, LATE_MOST_MS = 10000', 'const [LATE_MS, LATE_LONG_MS, LATE_MOST_MS] = globalThis.testLateMs');
  // how long the page waits for an answer, shortened by the scenarios that wait for it
  const limits = /^(function (?:call|callAsk)\([^)]*timeoutMs = )(\d+)\)/gm;
  askLimits = [...src.matchAll(limits)].map((m) => Number(m[2]));
  assert.equal(askLimits.length, 2, 'app.html should have call() and callAsk() with a time limit: update test/page.mjs');
  src = src.replace(limits, '$1globalThis.testAskMs)');
  // its first line of all, once its parts are loaded, starts the clock of the scenario (RUNNER)
  return replaceOnce(src, "const $ = (id) => document.getElementById(id);\n", "globalThis.pageStarts?.();\nconst $ = (id) => document.getElementById(id);\n");
}

/** What stood on the display after each change of its middle text: "Q: <top line>\n\n<text>" for an
 *  answer, the text alone for anything else. The bottom line is left out (see screens()). */
export function screens(calls) {
  const now = { top: '', main: '', tip: '', bottom: '' }, out = [];
  for (const c of calls) {
    if (c.method === 'textContainerUpgrade') now[c.data.containerName] = c.data.content.trim();
    else if (c.method === 'rebuildPageContainer' && out.started) { now.top = now.bottom = now.tip = ''; now.tool = c.data.textObject.some((t) => t.containerName === 'bottom') && !c.data.textObject.some((t) => t.containerName === 'top') && !c.data.imageObject; for (const t of c.data.textObject) now[t.containerName] = t.content.trim(); }
    else { if (c.method === 'createStartUpPageContainer' || c.method === 'rebuildPageContainer') out.started = true; continue; }
    if (c.method === 'rebuildPageContainer' && out.length === 0 && now.main.endsWith('Starting...')) continue;
    const shown = now.tool ? { top: '', main: `${now.main}\n${now.bottom}`, tip: '', bottom: '' } : { top: now.top, main: now.main, tip: now.tip, bottom: now.bottom };   // a tool: its own line with the touches belongs to its text
    if (c.method === 'rebuildPageContainer' || c.data.containerName === 'main') out.push(shown); else if (out.length && ['tip', 'bottom'].includes(c.data.containerName)) Object.assign(out.at(-1), shown);   // the top line is drawn before its text, the bottom line after it
  }
  return [...out];
}
export const framesOf = (calls) => screens(calls).map((s) => (s.top ? `Q: ${s.top}\n\n${s.main}` : s.main));
export const STARTING_LM = 'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.';
// The stand-in for the phone: a page with the few elements app.html uses, the Even app's
// side of the SDK's bridge (window.flutter_inappwebview), and the computer's answers (fetch).
const RUNNER = String.raw`
import http from 'node:http';
const opts = JSON.parse(process.argv[2]);
// The clock of this process is one that nobody has to wait for. The page, the SDK and the steps all read it and set
// their timers on it, and it goes on to the next timer as soon as everything that can happen now has happened. So ten
// seconds on the phone take no time here, and a slow computer changes nothing. It starts with the page's own first line
// (pageStarts), because loading the page's files is the one thing here that takes real time. With a real bridge
// (opts.computer) the answers take real time too, and the clock is the real one.
if (!opts.computer) {
  const timers = new Map(), dayAt = Date.now() - 200, RealDate = Date, soon = setImmediate;
  let now = 200, last = 0, going = false;                  // a page is a moment old when its first line runs
  const set = (f, ms, args, again) => { const every = Math.max(1, Math.trunc(ms) || 0); timers.set(++last, { f, args, every: again ? every : 0, at: now + every }); return last; };
  const clear = (id) => { timers.delete(id); };
  Object.assign(globalThis, { setTimeout: (f, ms, ...args) => set(f, ms, args, false), setInterval: (f, ms, ...args) => set(f, ms, args, true), clearTimeout: clear, clearInterval: clear });
  performance.now = () => now;
  globalThis.Date = class Date extends RealDate { constructor(...a) { if (a.length) super(...a); else super(globalThis.Date.now()); } static now() { return Math.floor(dayAt + now); } };
  AbortSignal.timeout = (ms) => { const c = new AbortController(); set(() => c.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), ms, [], false); return c.signal; };
  const next = () => {
    let first = null;
    for (const [id, t] of timers) if (!first || t.at < first[1].at) first = [id, t];   // of two at the same moment the older one
    if (first) { const [id, t] = first; now = Math.max(now, t.at); timers.delete(id); if (t.every) timers.set(id, Object.assign(t, { at: now + t.every })); t.f(...t.args); }
    settle();
  };
  // three rounds of the event loop: answers, streams and promises that hang together are through by then
  const settle = () => soon(() => soon(() => soon(next)));
  globalThis.pageStarts = () => { if (!going) { going = true; settle(); } };
}
const nativeSetTimeout = setTimeout;                       // before the SDK replaces it
const STARTING_LM = ${JSON.stringify(STARTING_LM)};
${screens}
const framesOf = ${framesOf};
const wait = (ms) => new Promise((r) => nativeSetTimeout(r, ms));
const record = { calls: [], fetches: [], elements: {}, errors: [], logs: [], overtook: [] };
process.on('unhandledRejection', (e) => record.errors.push(String(e?.stack || e)));
// answers held back until a step lets them go, so a scenario does not depend on how fast this computer is
const gate = () => { let open; const shut = new Promise((r) => { open = r; }); return { shut, open: () => open() }; };
const healthGate = gate(), micGate = gate();
const startGates = [];                                     // one for each start of the microphone (with micStarts)
const startGate = (n) => (startGates[n] ??= gate());

globalThis.window = globalThis;
globalThis.testListenMs = opts.listenMs ?? 30000;
globalThis.testAskMs = opts.askMs ?? 330000;
globalThis.testRecheckMs = opts.recheckMs ?? 9000;
globalThis.testHearMs = opts.hearMs ?? 10000;
globalThis.testDrawMs = opts.drawMs ?? 3000;
globalThis.testGiveUp = opts.giveUp ?? 40;
globalThis.testBeatMs = opts.beatMs ?? 30000;
globalThis.testReadMs = opts.readMs ?? 4000;
globalThis.testThereMs = opts.thereMs ?? 15000;
globalThis.testLookMs = opts.lookMs ?? 3000;
globalThis.testHealthMs = opts.healthMs ?? 60000;
globalThis.testLateMs = opts.lateTaps ? [400, 1200, 10000] : [0, 0, 0];
globalThis.location = { hostname: opts.host ?? '192.168.1.20' };
if (opts.simulator) window.__TAURI__ = {};                 // Even's simulator is a Tauri program
const els = record.elements;
// what the page builds itself: the large letters of the interpreter. How they look is tried in a browser.
const built = () => ({
  textContent: '', hidden: false, value: '', style: {}, children: [], append() {}, setAttribute() {}, hasAttribute: () => false, addEventListener() {}, focus() {},
  classList: { toggle() {}, remove() {}, contains: () => false }, scrollHeight: 0, scrollWidth: 0, clientHeight: 0, clientWidth: 0,
  ...(opts.paints ? { getContext: () => brush() } : {}),
});
// (paints) a canvas that paints nothing, but whose dots are others once something else was painted on it
const brush = () => {
  let mark = 0;
  return new Proxy({ font: '' }, { set(t, k, v) { t[k] = v; return true; }, get(t, k) {
    if (k === 'measureText') return (text) => ({ width: String(text).length * 9, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3 });
    if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(mark % 200 + 40) });
    if (k in t) return t[k];
    return (...args) => { mark = k === 'fillRect' && args[2] >= 500 ? 0 : [...k + args.join()].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 100003, mark); };
  } });
};
globalThis.document = {
  readyState: 'complete', title: '', addEventListener() {}, createElement: built, head: built(), body: built(), activeElement: null,
  getElementById: (id) => (id === 'lang-zh' ? null : els[id] ??= {   // the words of the phone page (glasses/phone.js) are tried in screens.test.mjs

    textContent: '', className: '', hidden: false, attributes: {}, style: {},
    setAttribute(name, value) { this.attributes[name] = String(value); },
    removeAttribute(name) { delete this.attributes[name]; },
    replaceChildren(...parts) { this.textContent = parts.join(''); },
  }),
};
const handlers = {};
window.addEventListener = (name, f) => { (handlers[name] ??= []).push(f); };
window.removeEventListener = (name, f) => { handlers[name] = (handlers[name] || []).filter((g) => g !== f); };
window.dispatchEvent = (e) => { for (const f of handlers[e.type] || []) f(e); return true; };
window.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
let drawing = 0;
const evenAppSide = {
  callHandler: async (name, raw) => {
    const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
    record.calls.push({ method: msg.method, data: msg.data });
    // glasses that refuse a new page (create answers StartUpPageCreateResult.invalid): after a
    // reload they still hold the old one and take a rebuild ('create'), or they take neither ('page')
    if (opts.refuse && msg.method === 'createStartUpPageContainer') return 1;
    if (opts.refuse === 'page' && msg.method === 'rebuildPageContainer') return false;
    // a display update that is lost, slow or never answered, and a microphone-off that is refused (set by a step)
    // (a new page counts as an update of its main text; the small lines above and below are always taken)
    const main = msg.method === 'rebuildPageContainer' ? msg.data.textObject.find((o) => o.containerName === 'main')?.content ?? null : msg.method === 'textContainerUpgrade' && msg.data.containerName === 'main' ? msg.data.content : null;
    if (main !== null && page.draw) { const ok = await page.draw(main); if (ok) (page.arrived ??= []).push(main); return Boolean(ok); }
    if (msg.method === 'audioControl' && !msg.data?.isOpen && page.refuseOff) { page.refuseOff = false; return false; }
    // what the Even app keeps for the page (opts.store: what it holds at the start). Without it the
    // answer is not one the page can read, and then it shows no first steps and no tips.
    if (msg.method === 'getLocalStorage' && opts.store !== undefined) return opts.store;
    if (msg.method === 'getGlassesInfo') return { model: 'g2', sn: 'x' };
    if (msg.method === 'createStartUpPageContainer') return 0;      // StartUpPageCreateResult.success
    if (msg.method === 'updateImageRawData') { await wait(opts.pictureMs ?? 0); return opts.noPictures ? 'sendFailed' : 'success'; }
    // the microphone takes a moment to start on the glasses
    // (micStarts: what each start does, in order: it can wait until a step lets it go, and can then say no)
    const starts = record.calls.filter((c) => c.method === 'audioControl' && c.data?.isOpen).length;
    if (msg.method === 'audioControl' && msg.data?.isOpen && opts.micStarts) {
      const plan = opts.micStarts[starts - 1] || {};
      if (plan.hold) await startGate(starts - 1).shut;
      return plan.answer ?? true;
    }
    // (holdMic 'first': only the first start waits, a later one answers at once)
    if (msg.method === 'audioControl' && !msg.data?.isOpen && opts.offDelayMs) await wait(opts.offDelayMs);   // so does stopping it
    if (msg.method === 'textContainerUpgrade' && opts.drawDelayMs) {   // a slow connection to the glasses
      if (drawing++) record.overtook.push(msg.data.content);           // sent while an older screen was still on its way
      await wait(opts.drawDelayMs); drawing--;
    }
    const firstStart = starts === 1;
    if (msg.method === 'audioControl' && msg.data?.isOpen && opts.holdMic && (opts.holdMic !== 'first' || firstStart)) await micGate.shut;
    else if (msg.method === 'audioControl' && msg.data?.isOpen && opts.micDelayMs) await wait(opts.micDelayMs);
    return true;
  },
};
// Node.js 20 has no navigator; every phone does.
if (!globalThis.navigator) Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: 'en-US' } });
// the Even app's side of the bridge can appear a moment after the page has started
if (opts.phoneLang) Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { language: opts.phoneLang } });
if (opts.evenApp && opts.evenAppLateMs) nativeSetTimeout(() => { window.flutter_inappwebview = evenAppSide; }, opts.evenAppLateMs);
else if (opts.evenApp) window.flutter_inappwebview = evenAppSide;
const json = (body) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
// the real way to a computer (opts.computer), as fetch is; from a phone unless a step says otherwise. Not Node's own fetch: it cannot do with the SDK's setTimeout
globalThis.reach = (route, { method = 'GET', headers = {}, body, signal, from = '192.168.1.20' } = {}) => new Promise((yes, no) => {
  const to = new URL(route, opts.computer), r = http.request(to, { method, signal, headers: { ...headers, Host: from + ':' + to.port } }, (res) => {
    const parts = []; res.on('data', (c) => parts.push(c)).on('error', no).on('end', () => yes(new Response(Buffer.concat(parts), { status: res.statusCode, headers: { 'content-type': res.headers['content-type'] ?? '' } })));
  });
  r.on('error', no).end(body);
});
globalThis.fetch = async (route, init = {}) => {
  route = String(route);
  const body = init.body instanceof Uint8Array ? [...init.body] : init.body ?? null;
  record.fetches.push({ route, method: init.method || 'GET', body, shown: init.headers?.['X-CanUEven-Shown'] });
  // (computer: the address of a real bridge, with its key: that answers then, and nothing here does. A step can hold an answer back: page.after(route))
  if (opts.computer) { const r = await reach(route, init); await page.after?.(route); return r; }
  if (route === 'health') {
    // (health: what becomes of each check in order, the last one stays: { silent }, nothing comes; { after } ms, then { down }, { oldCode }, { notRunning } or ready)
    if (opts.health) {
      const h = opts.health[Math.min(record.fetches.filter((f) => f.route === 'health').length, opts.health.length) - 1];
      if (h.silent) return new Promise((_, no) => { init.signal.addEventListener('abort', () => no(init.signal.reason)); });
      if (h.after) await wait(h.after);
      if (h.down) throw new TypeError('Failed to fetch');
      if (h.oldCode) return new Response('not found', { status: 404 });
      if (h.say) return json(h.say);
      if (h.notRunning) return json({ ok: false, llm: { ok: false, error: 'LM Studio is not running.' }, stt: { ok: true }, workIq: { on: false } });
      return json({ ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: false } });
    }
    if (opts.holdHealth) await healthGate.shut;            // the first answer can take seconds (the speech model loads)
    else if (opts.healthDelayMs) await wait(opts.healthDelayMs);
    // the speech model is still being downloaded: another percentage each time it is asked
    if (opts.download) return json({ ok: false, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: false, error: 'Getting the speech model ready (a one-time download of about 480 MB, ' + record.fetches.filter((f) => f.route === 'health').length + '% done). Typed questions already work.' }, workIq: { on: false } });
    if (opts.healthBroken) return json({ ok: false, llm: { ok: false, error: 'LM Studio is not running.' }, stt: { ok: true }, workIq: { on: false } });
    // the computer is still starting LM Studio for the first few asks, and ready after them
    // (or, with startingUntilAsked, until a question has been sent)
    const starting = opts.startingUntilAsked ? !record.fetches.some((f) => f.route.startsWith('ask'))
      : record.fetches.filter((f) => f.route === 'health').length <= (opts.healthStartingFor ?? 0);
    if (starting) {
      return json({ ok: false, llm: { ok: false, code: 'unreachable', starting: true, error: STARTING_LM }, stt: { ok: true }, workIq: { on: false } });
    }
    // the answer lay around that long before the page got to read it: the phone was asleep
    if (opts.healthLateBy && record.fetches.filter((f) => f.route === 'health').length === 1) { const real = Date.now.bind(Date); Date.now = () => real() + opts.healthLateBy; }
    // or the start did not work out: the computer then says something else
    if (opts.healthAfterStarting) return json(opts.healthAfterStarting);
    return json({ ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: false } });
  }
  if (route.startsWith('do/captions')) return json({ ok: true, text: 'They said this.', lang: 'en', held: [] });   // captions (glasses/captions.js)
  // answers written out by the scenario, one for each request in order: [[what arrives, pause before it in ms] ...];
  // 'drop' in place of what arrives breaks the connection
  if (opts.asks && route.startsWith('ask')) {
    const plan = opts.asks[record.fetches.filter((f) => f.route.startsWith('ask')).length - 1] ?? [];
    let over = false;
    return new Response(new ReadableStream({
      async start(c) {
        init.signal.addEventListener('abort', () => { if (!over) { over = true; (record.stopped ??= []).push(route); c.error(new DOMException('This operation was aborted', 'AbortError')); } });
        for (const [what, pause] of plan) {
          if (pause) await wait(pause);
          if (over) return;
          if (what === 'drop') { over = true; c.error(new TypeError('network error')); return; }
          c.enqueue(new TextEncoder().encode(JSON.stringify(what) + '\n'));
        }
        over = true; c.close();
      },
    }), { headers: { 'content-type': 'application/x-ndjson' } });
  }
  if (route === 'reset') return json({ ok: true });
  // the page's sign of life: the program answers it at once, also while an answer takes long; gone: 'silent', nothing comes back
  if (route === 'do/seen' && opts.gone === 'silent') return new Promise((_, no) => { init.signal?.addEventListener('abort', () => no(init.signal.reason)); });
  if (route === 'do/seen' && opts.gone !== 'refuse') { if (opts.seenDelayMs) await wait(opts.seenDelayMs); return json({}); }
  if (route === 'do/seen') throw new TypeError('Failed to fetch');
  if (opts.sent && route.startsWith('do/stage-wait')) return json(opts.sent);      // something sent from the computer waits
  // the answer takes a while; a question that is called off meanwhile ends at once, as a real one does
  if (opts.askDelayMs) await Promise.race([wait(opts.askDelayMs), new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('This operation was aborted', 'AbortError'))))]);
  if (opts.ask) {
    const aborted = () => new DOMException('This operation was aborted', 'AbortError');
    // the computer can't be reached at all: fetch fails at once
    if (opts.ask === 'refuse') throw new TypeError('Failed to fetch');
    // the computer takes the question and does not answer in time: only the page's own limit ends it
    if (opts.ask === 'hang') return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(aborted())));
    // "show thinking": a line arrives, then nothing more ('stall'), or the connection breaks: after the line that says it was a
    // plain question ('drop'), as the server sends it, or without that line ('drop-order'), as for anything it may have done;
    // without it, one plain reply starts and then stops coming ('stall-plain')
    const plain = opts.ask === 'stall-plain';
    const body = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode(plain ? '{"heard":' : JSON.stringify({ heard: 'what is two plus two' }) + '\n' + (opts.ask === 'drop' ? '{"question":true}\n' : '')));
        init.signal.addEventListener('abort', () => c.error(aborted()));   // as a real fetch does
        if (['drop', 'drop-order'].includes(opts.ask)) nativeSetTimeout(() => c.error(new TypeError('network error')), 50);
      },
    });
    return new Response(body, { headers: { 'content-type': plain ? 'application/json' : 'application/x-ndjson' } });
  }
  // the computer could not answer, and its reason repeats the question
  if (opts.askError !== undefined) return new Response(JSON.stringify({ error: opts.askError }), { status: 500, headers: { 'content-type': 'application/json' } });
  // listening along: what the computer answers to each piece of sound, in order; the last one stays (hear)
  if (route.startsWith('hear?') && opts.hear) {
    if (!init.body.length) return json(opts.hear[0].off ? { off: true } : { got: 0 });   // the page asks before it sends sound
    const n = record.fetches.filter((f) => f.route.startsWith('hear?') && f.body.length).length, from = Number(new URLSearchParams(route.split('?')[1]).get('from'));
    return json({ got: from + init.body.length, ...(opts.hear[n - 1] ?? opts.hear.at(-1)) });
  }
  if (route.startsWith('ask-audio') && opts.again && route.includes('id=')) return json({ resend: true });
  if (route.startsWith('ask-audio')) return json(opts.answer ?? { heard: 'what is two plus two', reply: opts.reply ?? 'Four.', ...(opts.tool ? { tool: opts.tool } : {}) });
  if (route.startsWith('ask-text')) return json({ reply: opts.reply ?? 'Four.', ...(opts.tool ? { tool: opts.tool } : {}) });
  if (route.startsWith('do/') && opts.do?.[route.slice(3)]) return json(opts.do[route.slice(3)]);
  return new Response('{}', { status: 404 });
};
const log = console.log;
// the page's own notes are kept, to see what a console on the phone would show; the SDK's are not
console.log = (...args) => { if (args[0] === '[app]' || String(args[0]).startsWith('[app] ')) record.logs.push(args.map(String)); };

const evenApp = (type, jsonData) => window._listenEvenAppMessage({ type: 'listen_even_app_data', method: 'evenHubEvent', data: { type, jsonData } });
const page = {
  calls: (method) => record.calls.filter((c) => c.method === method),
  all: record.calls,
  fetched: (route) => record.fetches.some((f) => f.route.startsWith(route)),
  drawn: () => framesOf(record.calls),
  // what can be read now: a drawn screen (a timer, say) sends pictures, and its words stand on the phone
  last: () => (els['lens-drawn']?.hidden === false ? els.lens.textContent : framesOf(record.calls).at(-1)),
  screen: () => screens(record.calls).at(-1),             // { top, main, tip, bottom } as it is now
  menu: (itemID) => evenApp('menuItemClickEvent', { itemID }),
  asked: () => record.fetches.filter((f) => f.route.startsWith('ask-audio')),
  sent: (what = '') => record.fetches.filter((f) => f.route.includes(what)).length,
  tap: () => evenApp('sysEvent', {}),                     // a click: the Even app may leave eventType out
  doubleTap: () => evenApp('sysEvent', { eventType: 3 }),
  swipeUp: () => evenApp('textEvent', { containerID: 1, containerName: 'main', eventType: 1 }),
  swipeDown: () => evenApp('textEvent', { containerID: 1, containerName: 'main', eventType: 2 }),
  systemExit: () => evenApp('sysEvent', { eventType: 7 }),
  foregroundEnter: () => evenApp('sysEvent', { eventType: 4 }),
  foregroundExit: () => evenApp('sysEvent', { eventType: 5 }),
  hold: () => evenApp('sysEvent', { eventType: 9, eventSource: 1 }),
  letGo: () => evenApp('sysEvent', { eventType: 10, eventSource: 1 }),
  glassesAre: (status) => window._listenEvenAppMessage({ type: 'listen_even_app_data', method: 'deviceStatusChanged', data: { sn: 'x', connectType: 'connected', ...status } }),
  audio: (bytes) => evenApp('audioEvent', { audioPcm: bytes }),
  event: evenApp,                                         // any other message from the Even app
  releaseHealth: healthGate.open,                         // the computer answers now (with holdHealth)
  releaseMic: micGate.open,                               // the microphone has started now (with holdMic)
  releaseStart: (n) => startGate(n).open(),               // start number n (0 is the first) answers now (with micStarts)
  opts,                                                   // what the scenario was started with
  wait,
  async until(what, ok) {
    for (let i = 0; i < 300; i++) { if (ok()) return; await wait(10); }
    throw new Error('the page did not get to: ' + what);
  },
};
let failed = null;
try {
  const started = import(opts.pageUrl);                    // returns when the page has started
  if (!opts.whileStarting) await started;                  // or the steps begin while it is still starting
  await (0, eval)('(' + opts.steps + ')')(page);
  await started;
} catch (e) { failed = String(e?.stack || e); }
console.log = log;
// end only when the line is out: on some systems a pipe takes the text later
process.stdout.write('RESULT ' + JSON.stringify({ ...record, failed }) + '\n', () => process.exit(0));
`;

export let dir, pageUrl, runner;
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-app-test-'));
  const pageFile = path.join(dir, 'page.mjs');
  fs.writeFileSync(pageFile, pageScript());
  pageUrl = pathToFileURL(pageFile).href;
  runner = path.join(dir, 'runner.mjs');
  fs.writeFileSync(runner, RUNNER);
});
after(() => fs.rmSync(dir, { recursive: true, force: true }));

/** Runs the page with the stand-ins, then `steps(page)`; answers what the page did. */
export function runPage({ evenApp = true, steps = async () => {}, ...more } = {}) {
  const opts = JSON.stringify({ evenApp, steps: steps.toString(), pageUrl, ...more });
  return new Promise((resolve, reject) => {
    // room for what the page sent: 30 seconds of sound is about 3 MB of text here
    execFile(process.execPath, [runner, opts], { timeout: 15000, maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      const line = stdout.split('\n').find((l) => l.startsWith('RESULT '));
      if (!line) return reject(new Error(`the page did not finish: ${err?.message || ''}\n${stderr}`));
      const result = JSON.parse(line.slice(7));
      if (result.failed) return reject(new Error(`${result.failed}\nDrawn on the glasses: ${JSON.stringify(framesOf(result.calls))}`));
      assert.deepEqual(result.errors, [], 'the page had no errors nobody caught');
      resolve(result);
    });
  });
}
export const drawn = (r) => framesOf(r.calls);
export const mic = (r) => r.calls.filter((c) => c.method === 'audioControl').map((c) => c.data.isOpen);


// ---- what the computer sends to open some of the tools ----
export const LIST = { kind: 'list', do: 'start', title: 'Shopping list', items: ['milk', 'eggs', 'bread'], lang: 'en' };
export const TALK = { kind: 'interpreter', do: 'start', mine: 'en', them: { code: 'es', name: 'Spanish', own: 'Español', listening: 'Escuchando', intro: 'Hola', online: '', dark: false, note: '' }, online: '', mark: '', lang: 'en' };
export const CAPTIONS = { kind: 'captions', do: 'start', listen: false, lang: 'en' };
