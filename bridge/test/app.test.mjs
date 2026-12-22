// The page the Even app shows on the phone, and that draws on the glasses (app.html), runs
// here with the real Even SDK and a stand-in for the Even app. Glasses and the Even app
// itself can't be used in these checks: what the stand-in answers is what the SDK expects
// from the Even app as of the SDK version installed. Each scenario runs in a process of its
// own, because the SDK replaces the timers of the page it runs in and the page keeps
// repeating ones going: the process is ended when the scenario is done.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { withSource } from '../workiq.mjs';
import { makeTools, makeFirst } from '../glasses/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const appFile = path.join(here, '..', 'app.html');
const sdkFile = path.join(here, '..', 'node_modules', '@evenrealities', 'even_hub_sdk', 'dist', 'index.js');
const html = fs.readFileSync(appFile, 'utf8');

/** One change to the page's script; a check that no longer finds its place fails instead of testing something else. */
function replaceOnce(src, from, to) {
  const found = src.split(from).length - 1;
  assert.equal(found, 1, `app.html should hold ${JSON.stringify(from)} exactly once, found ${found} times: update test/app.test.mjs`);
  return src.replace(from, () => to);
}

let askLimits = [];                                         // how long call() and callAsk() wait, in app.html
function pageScript() {
  const scripts = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1, 'app.html should have one <script type="module">');
  let src = scripts[0][1];
  src = replaceOnce(src, "from './sdk.js'", `from ${JSON.stringify(pathToFileURL(sdkFile).href)}`);
  for (const file of ['index.js', 'card.js', 'blocks.js', 'live.js', 'tiles.js']) src = replaceOnce(src, `from './glasses/${file}'`, `from ${JSON.stringify(pathToFileURL(path.join(here, '..', 'glasses', file)).href)}`);
  // the 30 seconds the microphone may stay on, shortened by the scenario that waits for it
  src = replaceOnce(src, 'const MAX_LISTEN_MS = 30000', 'const MAX_LISTEN_MS = globalThis.testListenMs');
  // how often the page asks again until the computer is ready, shortened in the same way
  src = replaceOnce(src, 'const RECHECK_MS = 9000', 'const RECHECK_MS = globalThis.testRecheckMs');
  // how long a tool waits for the microphone to start, shortened in the same way
  src = replaceOnce(src, 'const HEAR_START_MS = 10000', 'const HEAR_START_MS = globalThis.testHearMs');
  // and how long it waits for the display to take a screen
  src = replaceOnce(src, 'const DRAW_MS = 3000', 'const DRAW_MS = globalThis.testDrawMs');
  // how long the page waits for an answer, shortened by the scenarios that wait for it
  const limits = /^(function (?:call|callAsk)\([^)]*timeoutMs = )(\d+)\)/gm;
  askLimits = [...src.matchAll(limits)].map((m) => Number(m[2]));
  assert.equal(askLimits.length, 2, 'app.html should have call() and callAsk() with a time limit: update test/app.test.mjs');
  src = src.replace(limits, '$1globalThis.testAskMs)');
  return src;
}

/** What stood on the display after each change of its middle text: "Q: <top line>\n\n<text>" for an
 *  answer, the text alone for anything else. The bottom line is left out (see screens()). */
function screens(calls) {
  const now = { top: '', main: '', bottom: '' }, out = [];
  for (const c of calls) {
    if (c.method === 'textContainerUpgrade') now[c.data.containerName] = c.data.content.trim();
    else if (c.method === 'rebuildPageContainer' && out.started) { now.top = now.bottom = ''; for (const t of c.data.textObject) now[t.containerName] = t.content.trim(); }
    else { if (c.method === 'createStartUpPageContainer' || c.method === 'rebuildPageContainer') out.started = true; continue; }
    if (c.method === 'rebuildPageContainer' && out.length === 0 && now.main.endsWith('Starting...')) continue;
    if (c.method === 'rebuildPageContainer' || c.data.containerName === 'main') out.push({ ...now }); else if (out.length && c.data.containerName === 'bottom') out.at(-1).bottom = now.bottom;   // the top line is drawn before its text, the bottom line after it
  }
  return [...out];
}
const framesOf = (calls) => screens(calls).map((s) => (s.top ? `Q: ${s.top}\n\n${s.main}` : s.main));
const STARTING_LM = 'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.';
// The stand-in for the phone: a page with the few elements app.html uses, the Even app's
// side of the SDK's bridge (window.flutter_inappwebview), and the computer's answers (fetch).
const RUNNER = String.raw`
const opts = JSON.parse(process.argv[2]);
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
if (opts.simulator) window.__TAURI__ = {};                 // Even's simulator is a Tauri program
const els = record.elements;
// what the page builds itself: the large letters of the interpreter. How they look is tried in a browser.
const built = () => ({
  textContent: '', hidden: false, value: '', style: {}, append() {}, setAttribute() {}, addEventListener() {}, focus() {},
  classList: { toggle() {}, remove() {}, contains: () => false }, scrollHeight: 0, scrollWidth: 0, clientHeight: 0, clientWidth: 0,
});
globalThis.document = {
  readyState: 'complete', title: '', addEventListener() {}, createElement: built, head: built(), body: built(), activeElement: null,
  getElementById: (id) => (els[id] ??= {
    textContent: '', className: '', hidden: false, attributes: {}, style: {},
    setAttribute(name, value) { this.attributes[name] = String(value); },
    removeAttribute(name) { delete this.attributes[name]; },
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
    const main = msg.method === 'rebuildPageContainer' ? msg.data.textObject.find((o) => o.containerName === 'main').content : msg.method === 'textContainerUpgrade' && msg.data.containerName === 'main' ? msg.data.content : null;
    if (main !== null && page.draw) { const ok = await page.draw(main); if (ok) (page.arrived ??= []).push(main); return Boolean(ok); }
    if (msg.method === 'audioControl' && !msg.data?.isOpen && page.refuseOff) { page.refuseOff = false; return false; }
    // what the Even app keeps for the page (opts.store: what it holds at the start). Without it the
    // answer is not one the page can read, and then it shows no first steps and no tips.
    if (msg.method === 'getLocalStorage' && opts.store !== undefined) return opts.store;
    if (msg.method === 'getGlassesInfo') return { model: 'g2', sn: 'x' };
    if (msg.method === 'createStartUpPageContainer') return 0;      // StartUpPageCreateResult.success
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
// the Even app's side of the bridge can appear a moment after the page has started
if (opts.evenApp && opts.evenAppLateMs) nativeSetTimeout(() => { window.flutter_inappwebview = evenAppSide; }, opts.evenAppLateMs);
else if (opts.evenApp) window.flutter_inappwebview = evenAppSide;
const json = (body) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (route, init = {}) => {
  route = String(route);
  const body = init.body instanceof Uint8Array ? [...init.body] : init.body ?? null;
  record.fetches.push({ route, method: init.method || 'GET', body });
  if (route === 'health') {
    if (opts.holdHealth) await healthGate.shut;            // the first answer can take seconds (the speech model loads)
    else if (opts.healthDelayMs) await wait(opts.healthDelayMs);
    if (opts.healthBroken) return json({ ok: false, llm: { ok: false, error: 'LM Studio is not running.' }, stt: { ok: true }, workIq: { on: false } });
    // the computer is still starting LM Studio for the first few asks, and ready after them
    // (or, with startingUntilAsked, until a question has been sent)
    const starting = opts.startingUntilAsked ? !record.fetches.some((f) => f.route.startsWith('ask'))
      : record.fetches.filter((f) => f.route === 'health').length <= (opts.healthStartingFor ?? 0);
    if (starting) {
      return json({ ok: false, llm: { ok: false, code: 'unreachable', starting: true, error: STARTING_LM }, stt: { ok: true }, workIq: { on: false } });
    }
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
  if (opts.sent && route === 'do/stage-wait') return json(opts.sent);      // something sent from the computer waits
  if (opts.askDelayMs) await wait(opts.askDelayMs);
  if (opts.ask) {
    const aborted = () => new DOMException('This operation was aborted', 'AbortError');
    // the computer can't be reached at all: fetch fails at once
    if (opts.ask === 'refuse') throw new TypeError('Failed to fetch');
    // the computer takes the question and does not answer in time: only the page's own limit ends it
    if (opts.ask === 'hang') return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(aborted())));
    // "show thinking": a line arrives, then nothing more ('stall'), or the connection breaks ('drop');
    // without it, one plain reply starts and then stops coming ('stall-plain')
    const plain = opts.ask === 'stall-plain';
    const body = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode(plain ? '{"heard":' : JSON.stringify({ heard: 'what is two plus two' }) + '\n'));
        init.signal.addEventListener('abort', () => c.error(aborted()));   // as a real fetch does
        if (opts.ask === 'drop') nativeSetTimeout(() => c.error(new TypeError('network error')), 50);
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
  fetched: (route) => record.fetches.some((f) => f.route.startsWith(route)),
  drawn: () => framesOf(record.calls),
  screen: () => screens(record.calls).at(-1),             // { top, main, bottom } as it is now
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

let dir, pageUrl, runner;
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
function runPage({ evenApp = true, steps = async () => {}, ...more } = {}) {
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
const drawn = (r) => framesOf(r.calls);
const mic = (r) => r.calls.filter((c) => c.method === 'audioControl').map((c) => c.data.isOpen);

test('every name the page takes from the SDK is in the installed SDK', async () => {
  const names = html.match(/import \{([^}]*)\} from '\.\/sdk\.js'/)?.[1].split(',').map((s) => s.trim()).filter(Boolean);
  assert.ok(names?.length, 'app.html imports from ./sdk.js');
  // the SDK expects a page around it, and keeps its own timers going: a process of its own
  const load = `globalThis.window = globalThis; globalThis.document = { readyState: 'complete', addEventListener() {} };
    window.addEventListener = () => {}; const log = console.log; console.log = () => {};
    const sdk = await import(${JSON.stringify(pathToFileURL(sdkFile).href)}); log(JSON.stringify(Object.keys(sdk))); process.exit(0);`;
  const exported = await new Promise((resolve, reject) => execFile(process.execPath, ['--input-type=module', '-e', load], { timeout: 15000 },
    (err, stdout, stderr) => (err ? reject(new Error(`the SDK did not load: ${stderr}`)) : resolve(JSON.parse(stdout)))));
  for (const name of names) assert.ok(exported.includes(name), `the installed SDK no longer has ${name}, which app.html uses`);
});

test('glasses: the page starts and says it is ready', async () => {
  const r = await runPage();
  assert.equal(r.calls[0]?.method, 'createStartUpPageContainer', 'the page is put on the glasses first');
  assert.deepEqual(drawn(r), ['Local AI ready.\nTap to talk.']);
  assert.equal(r.elements['c-glasses'].textContent, 'Glasses: connected');
  assert.notEqual(r.elements['talk-row']?.hidden, true, 'the Talk button stays');
});

test('glasses: a tap before the computer has first answered is not covered by the start-up text', async () => {
  const r = await runPage({
    holdHealth: true, whileStarting: true,
    steps: async (page) => {
      await page.until('the page on the glasses', () => page.calls('createStartUpPageContainer').length > 0);
      await page.wait(30);
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.releaseHealth();                                 // only now does the first answer from the computer come
      await page.until('the first answer from the computer', () => document.getElementById('st').textContent === 'Ready.');
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.deepEqual(drawn(r), ['Listening...\nTap to send.', 'Thinking...', 'Q: what is two plus two\n\nFour.'], 'no "Tap to talk" while listening');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the second tap sends');
  assert.deepEqual(mic(r), [true, false]);
  assert.equal(r.elements.st.textContent, 'Answered.');
});

test('glasses: when the computer is not ready, the page says so', async () => {
  const r = await runPage({ healthBroken: true });
  assert.deepEqual(drawn(r), ['Not ready: LM Studio is not running.']);
  // the phone's status line and a screen reader say the reason in plain words; the console keeps its note
  assert.equal(r.elements.st.textContent, 'LM Studio is not running.');
  assert.equal(r.elements.say.textContent, 'LM Studio is not running.');
  assert.ok(r.logs.some((l) => l[0] === '[app]' && l[1] === 'not ready: LM Studio is not running.'));
});

test('phone: a start-up problem is not read out over a question already under way', async () => {
  const r = await runPage({
    healthBroken: true, holdHealth: true, whileStarting: true,
    steps: async (page) => {
      await page.until('the page on the glasses', () => page.calls('createStartUpPageContainer').length > 0);
      await page.wait(30);
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.releaseHealth();                                 // only now does the first answer from the computer come
      await page.until('the first answer from the computer', () => document.getElementById('st').textContent === 'LM Studio is not running.');
      const said = document.getElementById('say').textContent;
      if (said !== '') throw new Error('read out while listening: ' + said);
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.elements.say.textContent, 'Q: what is two plus two\n\nFour.');
});

test('glasses: while LM Studio is starting, the glasses say so, and say "ready" by themselves once it is on', async () => {
  const r = await runPage({
    healthStartingFor: 2, recheckMs: 20,
    steps: async (page) => {
      await page.until('ready', () => page.drawn().includes('Local AI ready.\nTap to talk.'));
      await page.wait(150);                                 // several more turns of the re-check
    },
  });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, 'Local AI ready.\nTap to talk.'], 'drawn once each, nothing drawn again');
  assert.equal(r.elements.st.textContent, 'Ready.');
  assert.equal(r.elements.say.textContent, 'Local AI ready.');
  assert.equal(r.elements['c-llm'].textContent, 'Model: stand-in');
  assert.equal(r.fetches.filter((f) => f.route === 'health').length, 3, 'once ready, the page stops asking');
});

test('phone without the glasses: while LM Studio is starting, the answer box says so, and says "ready" by itself once it is on', async () => {
  const r = await runPage({
    refuse: 'page', healthStartingFor: 1, recheckMs: 20,   // the glasses took no page: quicker than waiting for no Even app
    steps: async (page) => { await page.until('ready', () => document.getElementById('st').textContent === 'Ready.'); await page.wait(100); },
  });
  assert.equal(r.elements.lens.textContent, 'Local AI ready.');
  assert.equal(r.elements.say.textContent, 'Local AI ready.');
  assert.equal(r.elements['c-llm'].textContent, 'Model: stand-in');
  assert.equal(r.fetches.filter((f) => f.route === 'health').length, 2);
});

test('glasses: when LM Studio comes on while the microphone is on, "ready" is not drawn over it', async () => {
  const r = await runPage({
    healthStartingFor: 1, recheckMs: 20,
    steps: async (page) => {
      await page.until('not ready', () => page.drawn().length === 1);
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      await page.until('the computer is ready', () => document.getElementById('c-llm').textContent === 'Model: stand-in');
      await page.wait(60);
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, 'Listening...\nTap to send.', 'Thinking...', 'Q: what is two plus two\n\nFour.']);
  assert.equal(r.elements.st.textContent, 'Answered.');
});

test('glasses: while a question is on its way, the page does not ask whether the computer is ready', async () => {
  const r = await runPage({
    healthStartingFor: 1000, recheckMs: 20, askDelayMs: 200,
    steps: async (page) => {
      await page.until('not ready', () => page.drawn().length === 1);
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      await page.wait(60);                                  // the page asks again while it listens
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  const routes = r.fetches.map((f) => (f.route.startsWith('ask-audio') ? 'ask' : f.route));
  assert.ok(routes.filter((f) => f === 'health').length > 1, 'it asked again before the question');
  // the answer took 200 ms, ten turns of the re-check: at most the one under way at the end follows
  assert.ok(routes.slice(routes.indexOf('ask')).filter((f) => f === 'health').length <= 1, routes.join(' '));
  assert.ok(drawn(r).at(-1).includes('Four.'), 'the answer stays in view');
});

test('glasses: when LM Studio could not be started after all, the glasses say the new reason once, not "starting" for good', async () => {
  const press = "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen.";
  const r = await runPage({
    healthStartingFor: 2, recheckMs: 20,
    healthAfterStarting: { ok: false, llm: { ok: false, code: 'unreachable', error: press }, stt: { ok: true }, workIq: { on: false } },
    steps: async (page) => {
      await page.until('the new reason', () => page.drawn().some((t) => t.includes('Press Start')));
      await page.wait(150);                                 // several more turns of the re-check
    },
  });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, `Not ready: ${press}`], 'drawn once each, nothing drawn again');
  assert.equal(r.elements.st.textContent, press);
  assert.equal(r.elements.say.textContent, press);
});

test('phone without the glasses: a press of Talk while LM Studio is starting does not keep "Not ready" in the answer box once it is on', async () => {
  const r = await runPage({
    refuse: 'page', healthStartingFor: 1, recheckMs: 20,
    steps: async (page) => {
      await page.until('not ready', () => document.getElementById('lens').textContent.startsWith('Not ready: '));
      window.toggleMic();                                   // without glasses this only says to type instead
      await page.until('ready', () => document.getElementById('lens').textContent === 'Local AI ready.');
    },
  });
  assert.equal(r.elements.st.textContent, 'Ready.');
  assert.equal(r.elements.say.textContent, 'Local AI ready.');
});

test('glasses: when LM Studio comes on and Work IQ turns this connection away, the glasses say to scan again, not "ready"', async () => {
  const r = await runPage({
    healthStartingFor: 1, recheckMs: 20,
    healthAfterStarting: { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: true, needsEncryption: true } },
    steps: async (page) => { await page.until('scan again', () => page.drawn().some((t) => t.includes('scan the code again'))); await page.wait(100); },
  });
  const why = 'Work IQ is on, and this connection is not encrypted. In CanUEven on the computer, open Home and scan the code again.';
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, why]);
  assert.equal(r.elements.st.textContent, why);
  assert.equal(r.fetches.filter((f) => f.route === 'health').length, 2, 'it stops asking once the computer answers');
});

const askedTooSoon = 'LM Studio is starting its server on the computer. This can take a minute. Ask again in a moment.';
test('the stand-in computer says what the real one says while LM Studio is starting, and the page knows the answer to a question by its start', () => {
  const server = fs.readFileSync(path.join(here, '..', 'server.mjs'), 'utf8');
  assert.ok(server.includes(`const LM_STARTING = '${STARTING_LM}';`), 'server.mjs no longer holds this sentence as LM_STARTING: update test/app.test.mjs');
  assert.ok(server.includes(`const LM_STARTING_ASKED = '${askedTooSoon}';`), 'server.mjs no longer holds this sentence as LM_STARTING_ASKED: update test/app.test.mjs');
  const known = html.match(/was\.startsWith\('([^']+)'\) && !now\?\.llm\?\.starting/);
  assert.ok(known && askedTooSoon.startsWith(known[1]), 'app.html should know the answer to a question asked too soon by how it starts');
  // the glasses put "Tap to try again." under it: it must not also say that there is nothing to press
  assert.doesNotMatch(askedTooSoon, /nothing to press/);
});
const askWhileStarting = async (page) => {
  await page.until('not ready', () => page.drawn().length === 1);
  page.tap();
  await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
  page.audio([1, 2, 3]);
  page.tap();
  await page.until('the problem', () => page.drawn().some((t) => t.endsWith('Tap to try again.')));
  await page.wait(150);                                     // several more turns of the re-check
};

test('glasses: a question asked while LM Studio is starting says so, and "ready" takes its place by itself once LM Studio is on', async () => {
  const r = await runPage({ startingUntilAsked: true, recheckMs: 20, askError: askedTooSoon, steps: askWhileStarting });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, 'Listening...\nTap to send.', 'Thinking...', `${askedTooSoon}\nTap to try again.`,
    'Local AI ready.\nTap to talk.'], 'drawn once each, nothing drawn again');
  assert.equal(r.elements.st.textContent, 'Ready.');
});

test('glasses: the re-check leaves any other problem from a question in view, and draws nothing over "starting" while LM Studio is still starting', async () => {
  const other = await runPage({ startingUntilAsked: true, recheckMs: 20, askError: 'The model server stopped in the middle of its reply.', steps: askWhileStarting });
  assert.equal(drawn(other).at(-1), 'The model server stopped in the middle of its reply.\nTap to try again.');
  const still = await runPage({ healthStartingFor: 1000, recheckMs: 20, askError: askedTooSoon, steps: askWhileStarting });
  assert.equal(drawn(still).at(-1), `${askedTooSoon}\nTap to try again.`);
  assert.equal(drawn(still).length, 4, 'nothing drawn again');
});

test('glasses: a question asked while LM Studio is starting, and the start then fails: the glasses say what to press, not "ask again in a moment"', async () => {
  const press = "LM Studio's server isn't answering on the computer. Press Start LM Studio's server on CanUEven's Home screen.";
  const r = await runPage({
    startingUntilAsked: true, recheckMs: 20, askError: askedTooSoon, steps: askWhileStarting,
    healthAfterStarting: { ok: false, llm: { ok: false, code: 'unreachable', error: press }, stt: { ok: true }, workIq: { on: false } },
  });
  assert.deepEqual(drawn(r), [`Not ready: ${STARTING_LM}`, 'Listening...\nTap to send.', 'Thinking...', `${askedTooSoon}\nTap to try again.`,
    `Not ready: ${press}`], 'drawn once each, nothing drawn again');
  assert.equal(r.elements.st.textContent, press);
  assert.equal(r.elements.say.textContent, press);
});

test('glasses: tap, speak, tap sends what was heard once and shows the answer, with the microphone on and then off', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3, 4]);
      page.audio([5, 6, 7, 8, 9, 10]);
      await page.wait(20);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.equal(asked.length, 1, 'one question');
  assert.equal(asked[0].method, 'POST');
  assert.deepEqual(asked[0].body, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'the sound as it came from the glasses');
  assert.deepEqual(mic(r), [true, false]);
  assert.deepEqual(drawn(r).slice(1), ['Listening...\nTap to send.', 'Thinking...', 'Q: what is two plus two\n\nFour.']);
});

test('glasses: an event of a type the page does not know is not taken for a tap', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.event('sysEvent', { eventType: 11 });            // newer than the SDK installed
      page.event('sysEvent', { eventType: 'CONTEXT_MENU_EVENT' });
      page.event('textEvent', { containerID: 1, eventType: 12 });
      await page.wait(100);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(100);
    },
  });
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.equal(asked.length, 1, 'one question');
  assert.deepEqual(asked[0].body, [1, 2, 3]);
  assert.deepEqual(mic(r), [true, false], 'the microphone is not turned on again');
  assert.equal(drawn(r).at(-1), 'Q: what is two plus two\n\nFour.');
});

test('glasses: a tap still counts when the Even app sends its type as text or empty', async () => {
  for (const jsonData of [{ eventType: '0' }, { eventType: 0 }, { eventType: '' }, { Event_Type: 'CLICK_EVENT' }]) {
    // the steps run in the page's own process, so the event is written into them
    const steps = `async (page) => {
      page.event('sysEvent', ${JSON.stringify(jsonData)});
      await page.until('listening', () => page.drawn().includes('Listening...\\nTap to send.'));
    }`;
    const r = await runPage({ steps });
    assert.deepEqual(mic(r), [true], `a tap sent as ${JSON.stringify(jsonData)}`);
  }
});

test('glasses: questions and answers are not written to the console on the phone, only in the simulator', async () => {
  const steps = async (page) => {
    page.tap();
    await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3]);
    page.tap();
    await page.until('the answer', () => page.drawn().some((t) => t.startsWith('Q: ')));
    await page.wait(50);
  };
  const phone = await runPage({ reply: 'The secret answer.', steps });
  const said = phone.logs.flat().join('\n');
  assert.ok(phone.logs.some((l) => l[0] === '[app] display <-' && /^\d+ chars$/.test(l[1])), 'the length is logged');
  assert.ok(!said.includes('two plus two') && !said.includes('secret answer'), `logged: ${said}`);

  const simulator = await runPage({ simulator: true, steps });
  assert.ok(simulator.logs.some((l) => l[0] === '[app] display <-' && l[1].startsWith('"Q: what is two plus two')), 'the simulator test reads the text');

  // a question that fails with a reason that repeats it, or what Work IQ found
  const askError = 'Work IQ could not answer "what is the secret plan": timed out.';
  const failing = async (page) => {
    page.tap();
    await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3]);
    page.tap();
    await page.until('the error', () => page.drawn().some((t) => t.startsWith('Work IQ could not')) && !document.getElementById('s').disabled);
    window.askText('what is the secret plan');
    await page.until('the second error', () => document.getElementById('st').textContent.startsWith('Work IQ could not') && !document.getElementById('s').disabled);
  };
  const phoneError = await runPage({ askError, steps: failing });
  const phoneNotes = phoneError.logs.flat().join('\n');
  assert.ok(!phoneNotes.includes('secret plan'), `logged: ${phoneNotes}`);
  assert.equal(phoneError.logs.filter((l) => l[0] === '[app]' && l[1] === `error: ${askError.length} chars`).length, 2, 'both ways of asking log the length');
  assert.equal(phoneError.elements.st.textContent, askError, 'the phone page still shows the reason');
  assert.ok(drawn(phoneError).some((t) => t === `${askError}\nTap to try again.`), 'the glasses still show the reason');
  const simulatorError = await runPage({ simulator: true, askError, steps: failing });
  assert.equal(simulatorError.logs.filter((l) => l[0] === '[app]' && l[1] === `error: ${askError}`).length, 2, 'the simulator test reads the reason');

  // the page's own messages hold no question, and stay word for word on a phone
  const typed = async (page) => {
    window.askText('what is the secret plan');
    await page.until('the error', () => !document.getElementById('s').disabled && document.getElementById('st').textContent !== 'Asking the model...');
  };
  for (const [opts, message] of [
    [{ ask: 'refuse' }, "Can't reach the computer. Is the app running there, and is the phone on the same Wi-Fi?"],
    [{ askError: '' }, 'The bridge answered 500.'],
  ]) {
    const own = await runPage({ ...opts, steps: typed });
    assert.ok(own.logs.some((l) => l[0] === '[app]' && l[1] === `error: ${message}`), `logged: ${own.logs.flat().join('\n')}`);
  }
});

test('the page still writes the log lines the simulator test waits for', () => {
  // test/run-simulator-test.sh runs rarely and only where the simulator is installed, so a
  // reworded line here would otherwise go unnoticed until that script times out.
  const why = 'test/run-simulator-test.sh waits for this; change both together';
  assert.match(html, /const st = \([^)]*\) => \{[^}]*console\.log\('\[app\]', tag\)/, why);
  for (const tag of ['ready', 'listening', 'answered', 'closed']) assert.match(html, new RegExp(`st\\('[^']*', '${tag}'\\)`), `${why} (${tag})`);
  assert.match(html, /console\.log\('\[app\] display <-', inSimulator \? JSON\.stringify\(content\)/, why);
  for (const text of ['Closed with a double tap.', 'Tap to talk.', 'Q: ${', 'Thinking...']) assert.ok(html.includes(text), `${why} (${text})`);
});

test('glasses: the microphone goes off and the question is sent by itself when the time is up', async () => {
  const r = await runPage({
    listenMs: 150,
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      await page.until('the answer, without a second tap', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
  assert.deepEqual(mic(r), [true, false]);
});

// docs/security.md promises that recordings stop after 30 seconds: the timer above is checked
// with a shorter time, so the 30 seconds themselves, and the cap on the sound kept, are checked here.
test('glasses: the microphone stays on 30 seconds at most, and no more than 30 seconds of sound is sent', async () => {
  assert.match(html, /const MAX_LISTEN_MS\s*=\s*30000\s*;/, 'the microphone goes off by itself after 30 seconds');
  const second = 32000;                                     // 16 kHz, 16-bit, mono
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      for (let i = 0; i < 32; i++) page.audio(new Array(32000).fill(i % 256));   // the glasses send 32 seconds
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.equal(asked.length, 1);
  assert.equal(asked[0].body.length, 30 * second, 'the sound past 30 seconds is not kept');
  assert.equal(asked[0].body.at(-1), 29, 'what is kept is the first 30 seconds');
});

test('glasses: a question sent with a tap before the time is up is not sent again when the time is up', async () => {
  const r = await runPage({
    listenMs: 1000,
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(1300);                                // past the time the microphone may stay on
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'one question');
  assert.deepEqual(mic(r), [true, false], 'the microphone is not turned on again by itself');
});

test('glasses: taps while the microphone is starting are ignored, and it never turns on by itself later', async () => {
  const r = await runPage({
    holdMic: true, listenMs: 300,
    steps: async (page) => {
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      page.tap();                                           // while the microphone is still starting
      page.releaseMic();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(600);                                 // well past the time the microphone may stay on
    },
  });
  assert.deepEqual(mic(r), [true, false], 'the microphone was turned on once, and not again without a tap');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'one question');
});

test('phone: a typed question is not sent while the microphone is starting or on, Ask is greyed out, and the text stays in the box', async () => {
  const r = await runPage({
    holdMic: true,
    steps: async (page) => {
      const q = document.getElementById('q'), s = document.getElementById('s');
      const tryTyped = (when, expected) => {
        q.value = 'what is the capital of France';
        q.onkeydown({ key: 'Enter' });
        s.onclick();
        if (page.asked().length || q.value !== 'what is the capital of France') throw new Error(`${when}: the typed question went out or the box was emptied`);
        if (s.disabled !== true) throw new Error(`${when}: Ask can still be pressed`);
        if (!document.getElementById('st').textContent.startsWith(expected)) throw new Error(`${when}: the status line does not say why`);
      };
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      tryTyped('while the microphone is starting', 'The microphone is starting.');
      page.releaseMic();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      tryTyped('while the microphone is on', 'The microphone is on. Tap "Listening. Tap to send"');
      // the sentence names the button by what it really says now
      if (!document.getElementById('st').textContent.includes(`"${document.getElementById('b').textContent}"`)) throw new Error('the status line names a button that is not there');
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 0, 'no typed question was sent');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the spoken question was sent once');
  assert.equal(r.elements.q.value, 'what is the capital of France', 'the typed text is still there to send next');
  assert.equal(r.elements.s.disabled, false, 'Ask comes back after the answer');
});

// docs/security.md promises the microphone is on 30 seconds at most, whatever else the page is doing.
test('glasses: a typed question tried just before the time is up does not keep the microphone on', async () => {
  const r = await runPage({
    listenMs: 200, askDelayMs: 400,                         // the answer comes after the time is up
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      const q = document.getElementById('q');
      q.value = 'what is two plus two';
      q.onkeydown({ key: 'Enter' });
      await page.until('the microphone off by itself', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(200);                                 // anything sent late
    },
  });
  assert.deepEqual(mic(r), [true, false], 'the microphone went off once, at the time limit');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the spoken question was sent once');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 0, 'the typed one was not');
  assert.equal(r.elements.b.attributes['aria-pressed'], 'false', 'Talk no longer says it is listening');
  assert.equal(r.elements.s.disabled, false, 'Ask comes back after the answer');
});

test('glasses: when the page is busy at the time limit, the microphone goes off all the same and what it heard is not sent', async () => {
  // A page in which a typed question can still go out while the microphone is on, as an
  // earlier version allowed: the time limit must hold by itself, not only because of that rule.
  const file = path.join(dir, 'page-busy-while-listening.mjs');
  fs.writeFileSync(file, replaceOnce(pageScript(), 'if (micWanted()) {', 'if (false) {'));
  const r = await runPage({
    pageUrl: pathToFileURL(file).href,
    listenMs: 200, askDelayMs: 500,                         // still busy with the typed question when the time is up
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      window.askText('what is two plus two');
      await page.until('the microphone off by itself', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      if (!page.drawn().every((t) => !t.includes('Four.'))) throw new Error('the microphone went off only after the answer');
      await page.until('the typed answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(200);                                 // anything sent late
    },
  });
  assert.deepEqual(mic(r), [true, false], 'the microphone went off once');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0, 'what it heard was not sent, not even late');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 1);
  assert.equal(r.elements.b.attributes['aria-pressed'], 'false', 'Talk no longer says it is listening');
  assert.equal(r.elements.s.disabled, false, 'Ask comes back after the answer');
});

test('glasses: a double tap while the microphone is starting leaves it off', async () => {
  const r = await runPage({
    holdMic: true,
    steps: async (page) => {
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      page.doubleTap();
      await page.until('asked to close', () => page.calls('shutDownPageContainer').length > 0);
      page.releaseMic();                                    // the start answers only after the double tap
      await page.until('the microphone turned off once more after its start', () => page.calls('audioControl').filter((c) => !c.data.isOpen).length >= 2);
      await page.wait(50);                                  // anything the page would still draw
    },
  });
  assert.equal(mic(r)[0], true);
  assert.equal(mic(r).at(-1), false, 'the microphone ends off');
  assert.ok(!drawn(r).some((t) => t.startsWith('Listening')), 'the glasses never say they are listening');
});

test('glasses: after a double tap while the microphone is starting, a typed question goes out even if the start never answers', async () => {
  const r = await runPage({
    holdMic: 'first', listenMs: 300,                        // the start never answers; the page gives up on it at the limit
    steps: async (page) => {
      const status = () => document.getElementById('st').textContent;
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      window.askText('what is the capital of France');      // refused: the microphone is starting
      if (!status().startsWith('The microphone is starting.')) throw new Error('the typed question was not refused while the microphone was starting');
      page.doubleTap();
      await page.until('asked to close', () => page.calls('shutDownPageContainer').length > 0);
      if (status().startsWith('The microphone is')) throw new Error(`the status line still says: ${status()}`);
      if (document.getElementById('s').disabled) throw new Error('Ask is still greyed out');
      window.askText('what is two plus two');
      await page.until('the typed answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(400);                                 // past the time the page gives up on the start
    },
  });
  assert.deepEqual(mic(r), [true, false], 'the microphone was turned on once, and is off');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 1, 'the typed question went out');
  assert.equal(r.elements.st.textContent, 'Answered.', 'no sentence about the microphone is left on the phone');
});

// The microphone may already be on before the Even app says so: the time limit counts from the ask.
test('glasses: the time limit counts from when the microphone was asked for, not from when it said it was on', async () => {
  const r = await runPage({
    listenMs: 1200, micDelayMs: 700,                        // the start is confirmed 700 ms after it was asked for
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      const confirmed = Date.now();
      await page.until('the microphone off by itself', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      const offAfterMs = Date.now() - confirmed;
      // about 500 ms when the limit counts from the ask, 1200 ms when it counts from the answer
      if (offAfterMs > 850) throw new Error(`the microphone went off ${offAfterMs} ms after it said it was on`);
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: a clock set back while the microphone starts does not stretch the time limit', async () => {
  const r = await runPage({
    holdMic: true, listenMs: 1000,
    steps: async (page) => {
      const clock = Date.now;
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      Date.now = () => clock() - 60000;                     // the phone's clock is put back a minute
      await page.wait(600);                                 // and the start takes most of the time limit
      page.releaseMic();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      Date.now = clock;
      const on = performance.now();
      // About 400 ms are left of the second. A page that believed the clock would keep the microphone on a
      // minute longer; one that only refused to count backwards would give it a whole second from here.
      await page.until('the microphone off by itself', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      const offAfterMs = performance.now() - on;
      if (offAfterMs > 800) throw new Error(`the microphone went off ${Math.round(offAfterMs)} ms after it said it was on: the time its start took was not counted`);
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: a start that never answers is called off at the time limit; a typed question and a new tap then work', async () => {
  const r = await runPage({
    holdMic: 'first', listenMs: 600,                        // the first start never answers, a later one at once
    steps: async (page) => {
      const off = () => page.calls('audioControl').filter((c) => !c.data.isOpen).length;
      page.tap();
      await page.until('the microphone asked to start', () => page.calls('audioControl').length > 0);
      await page.until('the start called off', () => off() === 1);
      await page.wait(50);
      if (document.getElementById('s').disabled) throw new Error('Ask is still greyed out');
      if (!document.getElementById('st').textContent.startsWith("The microphone didn't start.")) throw new Error('the status line does not say the microphone did not start');
      if (document.getElementById('b').attributes['aria-pressed'] === 'true') throw new Error('Talk says it is listening');
      window.askText('what is two plus two');
      await page.until('the typed answer', () => page.drawn().some((t) => t.includes('Four.')));
      await page.wait(450);                                 // a tap sooner than that is taken for a late "stop"
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.releaseMic();                                    // the first start answers now, late
      await page.wait(100);
      if (off() !== 1) throw new Error('the late answer turned off the new recording');
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the spoken answer', () => page.asked().length === 1 && page.drawn().filter((t) => t.includes('Four.')).length === 2);
      await page.wait(100);                                 // anything sent late
    },
  });
  assert.deepEqual(mic(r), [true, false, true, false], 'off once at the limit, then the new recording on and off');
  assert.ok(drawn(r).includes("The microphone didn't start.\nCheck the microphone permission in the Even app, then tap to try again."));
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-text')).length, 1, 'the typed question went out');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the new recording was sent once');
  assert.deepEqual(r.fetches.find((f) => f.route.startsWith('ask-audio')).body, [1, 2, 3]);
});

test('glasses: a start that answers after it was called off leaves the microphone off', async () => {
  const r = await runPage({
    holdMic: true, listenMs: 300,
    steps: async (page) => {
      page.tap();
      await page.until('the start called off', () => page.calls('audioControl').some((c) => !c.data.isOpen));
      page.releaseMic();                                    // the start answers now, late
      await page.until('the microphone off again', () => page.calls('audioControl').filter((c) => !c.data.isOpen).length === 2);
      await page.wait(50);
    },
  });
  assert.deepEqual(mic(r), [true, false, false], 'the microphone ends off');
  assert.ok(!drawn(r).some((t) => t.startsWith('Listening')), 'the glasses never say they are listening');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

// The Even app can answer two starts out of order: the first one, given up on at the time limit, says yes
// only while the second is under way. That yes is kept until the second has answered.
test('glasses: an old start that says yes while a new one is under way: when the new one is refused, the microphone is switched off', async () => {
  const r = await runPage({
    listenMs: 600, micStarts: [{ hold: true }, { hold: true, answer: false }],
    steps: async (page) => {
      const sent = (open) => page.calls('audioControl').filter((c) => c.data.isOpen === open).length;
      page.tap();
      await page.until('the first start called off', () => sent(false) === 1);
      await page.until('told that it did not start', () => document.getElementById('st').textContent.startsWith("The microphone didn't start."));
      page.tap();
      await page.until('the second start asked for', () => sent(true) === 2);
      page.releaseStart(0);                                 // the first start says yes now, late
      await page.wait(120);
      if (sent(false) !== 1) throw new Error('the late yes cut off the start that is under way');
      page.releaseStart(1);                                 // the second start says no
      await page.until('the microphone switched off', () => sent(false) === 2);
      page.audio([1, 2, 3]);                                // sound that still comes in is not kept
      await page.wait(150);
      if (document.getElementById('s').disabled) throw new Error('Ask is still greyed out');
      if (document.getElementById('b').attributes['aria-pressed'] === 'true') throw new Error('Talk says it is listening');
    },
  });
  assert.deepEqual(mic(r), [true, false, true, false], 'the last thing the Even app is asked is to switch the microphone off');
  assert.ok(!drawn(r).some((t) => t.startsWith('Listening')), 'the glasses never say they are listening');
  assert.ok(r.elements.st.textContent.startsWith("The microphone didn't start."), r.elements.st.textContent);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0, 'nothing was sent as a question');
});

test('glasses: an old start that says yes while a new one is under way: when the new one is accepted, it records for its own time and is sent once', async () => {
  const r = await runPage({
    listenMs: 600, micStarts: [{ hold: true }, { hold: true }],
    steps: async (page) => {
      const sent = (open) => page.calls('audioControl').filter((c) => c.data.isOpen === open).length;
      page.tap();
      await page.until('the first start called off', () => sent(false) === 1);
      await page.until('told that it did not start', () => document.getElementById('st').textContent.startsWith("The microphone didn't start."));
      const asked = performance.now();
      page.tap();
      await page.until('the second start asked for', () => sent(true) === 2);
      page.releaseStart(0);                                 // the first start says yes now, late
      await page.wait(120);
      page.releaseStart(1);                                 // the second start says yes
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      await page.wait(100);
      if (sent(false) !== 1) throw new Error('the recording was cut off before its time was up');
      await page.until('the microphone off by itself', () => sent(false) === 2);
      const offAfterMs = performance.now() - asked;
      // "Its own 600 ms", less a few. The page takes the time gone from whichever of two clocks says
      // more, and one of them counts whole milliseconds; a timer waits whole milliseconds too,
      // counted from the last full one. Together that can end the time up to 3 ms early on the fine
      // clock used here, and in about one run in four it does, by a millisecond or so. A recording
      // cut short by an older start's time would be off far sooner than the 590 asked for here.
      if (offAfterMs < 590) throw new Error('the microphone went off ' + Math.round(offAfterMs) + ' ms after the second tap: before its own 600 ms were over');
      await page.until('the answer', () => page.asked().length === 1 && page.drawn().some((t) => t.includes('Four.')));
      await page.wait(100);                                 // anything sent late
    },
  });
  assert.deepEqual(mic(r), [true, false, true, false], 'off at the first limit, then the new recording on and off');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1, 'the recording was sent once');
  assert.deepEqual(r.fetches.find((f) => f.route.startsWith('ask-audio')).body, [1, 2, 3]);
});

test('glasses: an old start that says yes after a double tap stopped the new one: the microphone is switched off at once, and once more only if the stopped start then says yes', async () => {
  const listenMs = 1500;
  const run = (second) => runPage({
    listenMs, micStarts: [{ hold: true }, { hold: true, answer: second === 'yes' }], second,
    steps: async (page) => {
      const sent = (open) => page.calls('audioControl').filter((c) => c.data.isOpen === open).length;
      page.tap();
      await page.until('the first start called off', () => sent(false) === 1);
      await page.until('told that it did not start', () => document.getElementById('st').textContent.startsWith("The microphone didn't start."));
      page.tap();
      const tapped = Date.now();
      await page.until('the second start asked for', () => sent(true) === 2);
      page.doubleTap();                                     // the second start is called off while it is under way
      await page.until('the microphone switched off for the double tap', () => sent(false) === 2);
      page.releaseStart(0);                                 // only now does the first start say yes
      await page.until('the microphone switched off after the late yes', () => sent(false) === 3);
      // the second start has not answered and its time is not up: nothing but the late yes can have sent this
      if (Date.now() - tapped >= page.opts.listenMs - 100) throw new Error('the microphone stayed on until the time of the stopped start was up');
      if (page.opts.second === 'never') {                   // its time runs out: nothing is left to switch off
        await page.wait(page.opts.listenMs - (Date.now() - tapped) + 250);
        return;
      }
      page.releaseStart(1);                                 // the stopped start answers after all
      if (page.opts.second === 'yes') await page.until('the microphone switched off after the stopped start said yes', () => sent(false) === 4);
      await page.wait(150);
    },
  });
  const [no, yes, never] = await Promise.all([run('no'), run('yes'), run('never')]);
  assert.deepEqual(mic(no), [true, false, true, false, false], 'the stopped start said no: nothing more to switch off');
  assert.deepEqual(mic(yes), [true, false, true, false, false, false], 'the stopped start said yes: switched off once more');
  assert.deepEqual(mic(never), [true, false, true, false, false], 'the stopped start never answered: nothing more to switch off');
  for (const r of [no, yes, never]) {
    assert.ok(!drawn(r).some((t) => t.startsWith('Listening')), 'the glasses never say they are listening');
    assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
  }
});

test('glasses: a double tap asks the system to close the app and turns the microphone off', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.doubleTap();
      await page.until('asked to close', () => page.calls('shutDownPageContainer').length > 0);
    },
  });
  const shut = r.calls.filter((c) => c.method === 'shutDownPageContainer');
  assert.equal(shut.length, 1);
  assert.equal(shut[0].data.exitMode, 1, "the system's own question whether to leave");
  assert.equal(mic(r).at(-1), false, 'the microphone ends off');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0, 'nothing is sent');
});

test('glasses: after a double tap that stops a recording, the glasses say what the next tap does before the system asks to leave', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.doubleTap();
      await page.until('asked to close', () => page.calls('shutDownPageContainer').length > 0);
      await page.wait(50);
      page.tap();                                           // the person stayed: this starts a new recording
      await page.until('listening again', () => page.drawn().filter((t) => t.startsWith('Listening')).length === 2);
      page.audio([7, 8]);
      page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  const order = r.calls.filter((c) => c.method === 'textContainerUpgrade' || c.method === 'shutDownPageContainer')
    .map((c) => (c.method === 'shutDownPageContainer' ? 'exit?' : c.data.content));
  assert.deepEqual(order.slice(1, 4), ['Listening...\nTap to send.', 'Recording stopped.\nTap to talk.', 'exit?'], 'drawn before the question, nothing drawn over it');
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.equal(asked.length, 1);
  assert.deepEqual(asked[0].body, [7, 8], 'only the new recording is sent');
  assert.deepEqual(mic(r), [true, false, true, false]);
});

test('simulator: a double tap while an answer is on its way keeps the "closed" screen, and a tap opens the app again', async () => {
  const r = await runPage({
    simulator: true, askDelayMs: 200,
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('thinking', () => page.drawn().includes('Thinking...'));
      page.doubleTap();
      await page.until('closed', () => page.drawn().some((t) => t.startsWith('Closed with a double tap')));
      await page.wait(400);                                 // the answer has arrived by now
      page.tap();
      await page.until('open again', () => page.drawn().at(-1) === 'Local AI ready.\nTap to talk.');
      page.tap();
      await page.until('listening again', () => page.drawn().filter((t) => t.startsWith('Listening')).length === 2);
    },
  });
  const shown = drawn(r);
  const closedAt = shown.findIndex((t) => t.startsWith('Closed with a double tap'));
  assert.deepEqual(shown.slice(closedAt + 1), ['Local AI ready.\nTap to talk.', 'Listening...\nTap to send.'], 'the answer is not drawn over the "closed" screen');
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
});

test('glasses: when the system closes the app, the microphone is turned off', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.systemExit();
      await page.until('microphone off', () => page.calls('audioControl').length === 2);
    },
  });
  assert.deepEqual(mic(r), [true, false]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

test('glasses: leaving the app stops the recording and throws it away; coming back says what the next tap does', async () => {
  const r = await runPage({
    listenMs: 200,
    steps: async (page) => {
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.foregroundExit();
      page.audio([4, 5, 6]);                                // heard in the background
      await page.wait(400);                                 // past the time the microphone may stay on
      page.foregroundEnter();
      await page.until('back', () => page.drawn().length === 4);
      page.tap();
      await page.until('listening again', () => page.drawn().filter((t) => t.startsWith('Listening')).length === 2);
    },
  });
  assert.deepEqual(mic(r), [true, false, true]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0, 'nothing is sent');
  // said when the app goes, for a timer that rings meanwhile, and again on coming back
  assert.deepEqual(drawn(r).slice(1), ['Listening...\nTap to send.', 'Recording stopped.\nTap to talk.', 'Recording stopped.\nTap to talk.', 'Listening...\nTap to send.']);
});

test('glasses: leaving and coming back with no recording on changes nothing', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.foregroundExit();
      page.foregroundEnter();
      await page.wait(100);
    },
  });
  assert.deepEqual(drawn(r), ['Local AI ready.\nTap to talk.']);
  assert.deepEqual(mic(r), []);
});

// A typed question, as from the box on the phone; the steps run in the page's own process.
const typed = (question) => `async (page) => {
  window.askText(${JSON.stringify(question)});
  await page.until('the answer', () => document.getElementById('st').textContent === 'Answered.');
}`;

// Turns every page, and gives back what stood on each.
const everyPage = (question) => `async (page) => {
  window.askText(${JSON.stringify(question)});
  await page.until('the answer', () => document.getElementById('st').textContent === 'Answered.' && !document.getElementById('s').disabled);
  const count = Number(page.screen().bottom.match(/^1\\/(\\d+)/)?.[1] ?? 1);
  for (let n = 2; n <= count; n++) { page.swipeDown(); await page.until('page ' + n, () => page.screen().bottom.startsWith(n + '/')); }
}`;
const pagesSeen = (r) => { const all = screens(r.calls).filter((s) => s.top && s.main !== 'Thinking...'); return all.filter((s, i) => s.main !== all[i - 1]?.main); };

test('glasses: a long answer is turned page by page, and nothing of it is cut off', async () => {
  const many = (n, one) => Array.from({ length: n }, (_, i) => one(i)).join('');
  for (const reply of [many(400, (i) => `é${i}`), many(40, (i) => `The meeting went over plan ${i} for the third quarter. `).trim(), many(40, (i) => `会议讨论了第${i}季度的路线图。`)]) {
    const r = await runPage({ reply, steps: everyPage('what is two plus two') });
    const pages = pagesSeen(r), bare = (t) => t.replace(/\s+/g, '');
    assert.ok(pages.length >= 3, `${pages.length} pages`);
    assert.equal(bare(pages.map((p) => p.main).join('')), bare(reply), 'the pages together are the whole answer');
    for (const p of pages) { assert.ok(Buffer.byteLength(p.main) <= 999); assert.equal(p.top, 'what is two plus two'); }
    assert.equal(r.elements.lens.textContent, `Q: what is two plus two\n\n${reply}`, 'the phone shows all of it');
  }
});

test('glasses: every page of a Work IQ answer says whether it came from Work IQ', async () => {
  const chinese = withSource('会议讨论了第三季度的路线图。'.repeat(25), { used: ['ask'] }, true);
  const english = withSource('The meeting went over the plan for the third quarter. '.repeat(20), { used: [] }, true);
  // With Traditional characters chosen in Settings, the bridge turns the whole reply, its last line included, into Traditional.
  const traditional = chinese.replace('（来自 Work IQ）', '（來自 Work IQ）').replace(/会议讨论了第三季度的路线图。/g, '會議討論了第三季度的路線圖。');
  for (const [reply, mark] of [[chinese, '（来自 Work IQ）'], [english, '(not from Work IQ)'], [traditional, '（來自 Work IQ）'], ['At three.\n(from Work IQ)', '(from Work IQ)']]) {
    const r = await runPage({ reply, steps: everyPage('what did the meeting decide') });
    const pages = pagesSeen(r);
    for (const p of pages) { assert.ok(p.bottom.includes(mark), `the bottom line says ${mark}: ${p.bottom}`); assert.ok(!p.main.includes('Work IQ'), 'once is enough'); }
    assert.equal(r.elements.lens.textContent, `Q: what did the meeting decide\n\n${reply}`, 'the phone shows all of it');
  }
});

test('glasses: with Work IQ on, an answer says that its source is open while it is written and after a stop', async () => {
  const r = await runPage({ asks: [[[{ ...Q1, source: 'open' }, 0], [{ answer: 'The moon is' }, 50], [done('never'), 5000]], [[{ ...Q1, source: 'open' }, 0], [{ answer: 'A rock.' }, 50], [done('A rock.\n(from Work IQ)'), 600]]],
    steps: steps(`${speak} await page.until('some words', () => page.screen().main === 'The moon is' && page.screen().bottom.includes('(source not known yet)'));
      page.tap(); await page.until('stopped', () => page.screen().bottom.includes('Stopped')); if (!page.screen().bottom.includes('(source not known')) throw new Error(page.screen().bottom);
      await page.until('free', idle); await page.wait(450); ${speak} await page.until('the source', () => page.screen().bottom.includes('(from Work IQ)') && !page.screen().bottom.includes('not known'));`) });
  assert.match(r.elements.lens.textContent, /A rock\.\n\(from Work IQ\)$/);
});

test('glasses: a long typed question is cut to one line, so that the answer still shows', async () => {
  const question = 'x'.repeat(1200);
  const r = await runPage({ reply: 'Paris.', steps: typed(question) });
  assert.match(drawn(r).at(-1), /^Q: x{40,60}\.\.\.\n\nParis\.$/);
  assert.equal(r.elements.lens.textContent, `Q: ${question}\n\nParis.`, 'the phone shows the whole question');
});

test('phone: a screen reader reads out the answer once it is complete, and the status line is in plain words', async () => {
  const say = html.match(/<p id="say"[^>]*>/)?.[0] ?? '';
  assert.match(say, /role="status"/);
  assert.match(say, /aria-live="polite"/);
  const r = await runPage({ reply: 'Paris.', steps: typed('what is the capital of France') });
  assert.equal(r.elements.say.textContent, 'Paris.');
  assert.equal(r.elements.st.textContent, 'Answered.');
  assert.equal(r.elements.lens.attributes['aria-busy'], undefined, 'the answer box is no longer busy');
  // the console keeps the short notes the simulator test reads, and no question or answer
  const notes = r.logs.filter((l) => l[0] === '[app]').map((l) => l[1]);
  assert.deepEqual(notes, ['ready', 'asking', 'answered']);
});

test('phone: while an answer streams in, the answer box is busy and nothing is read out; then the problem is', async () => {
  const r = await runPage({
    ask: 'stall', askMs: 300,
    steps: async (page) => {
      const lens = document.getElementById('lens'), say = document.getElementById('say');
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.audio([1, 2, 3]);
      page.tap();
      await page.until('the first line', () => page.drawn().includes('Q: what is two plus two\n\nThinking...'));
      if (lens.attributes['aria-busy'] !== 'true') throw new Error('the answer box is not marked busy');
      if (say.textContent !== 'Local AI ready.') throw new Error('read out while streaming: ' + say.textContent);
      await page.until('an error', () => page.drawn().at(-1).endsWith('Tap to try again.'));
    },
  });
  assert.equal(r.elements.say.textContent, TOO_SLOW);
  assert.equal(r.elements.st.textContent, TOO_SLOW);
  assert.equal(r.elements.lens.attributes['aria-busy'], undefined);
});

test('phone: the question box has a name for a screen reader and a Send key on the phone keyboard', () => {
  const box = html.match(/<input [^>]*id="q"[^>]*>/)?.[0] ?? '';
  assert.match(box, /aria-label="Your question"/);
  assert.match(box, /enterkeyhint="send"/);
  assert.match(box, /placeholder="Type a question"/, 'the hint in the box stays');
  assert.match(html.match(/<button id="b"[^>]*>/)?.[0] ?? '', /aria-pressed="false"/, 'the Talk button starts as not listening');
});

test('phone: the Talk button says when it is listening, and stops saying so however the listening ends', async () => {
  const r = await runPage({
    steps: async (page) => {
      const b = document.getElementById('b');
      const expect = (pressed, text, when) => {
        if (b.attributes['aria-pressed'] !== pressed || b.textContent !== text) throw new Error(`${when}: ${b.attributes['aria-pressed']} ${JSON.stringify(b.textContent)}`);
      };
      page.tap();
      await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      expect('true', 'Listening. Tap to send', 'listening');
      page.audio([1, 2, 3]);
      page.tap();                                           // sent
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      expect('false', 'Talk (tap again to send)', 'after sending');
      await page.wait(450);                                 // a tap sooner than that is taken for a late "stop"
      page.tap();
      await page.until('listening again', () => page.drawn().filter((t) => t.startsWith('Listening')).length === 2);
      expect('true', 'Listening. Tap to send', 'listening again');
      page.doubleTap();                                     // thrown away
      await page.until('asked to close', () => page.calls('shutDownPageContainer').length > 0);
      expect('false', 'Talk (tap again to send)', 'after a double tap');
    },
  });
  assert.equal(r.elements.b.attributes['aria-pressed'], 'false');
});

test('phone: the Ask button is greyed out while a question is on its way, and comes back after an answer or a problem', async () => {
  const whileAsking = `async (page) => {
    const s = document.getElementById('s');
    window.askText('what is two plus two');
    await page.wait(50);
    if (s.disabled !== true) throw new Error('Ask can still be pressed while the question is on its way');
    await page.until('the end', () => !document.getElementById('st').textContent.startsWith('Asking'));
  }`;
  // The three pages do not depend on each other: they run side by side, to keep this file quick.
  // The typed questions go through the Even app stand-in: the Ask button is the same on the
  // phone with or without glasses, and an ordinary browser costs three seconds of waiting.
  const [answered, failed, spoken] = await Promise.all([
    runPage({ askDelayMs: 300, steps: whileAsking }),
    runPage({ ask: 'hang', askMs: 300, steps: whileAsking }),
    // a spoken question greys it out too
    runPage({
      askDelayMs: 300,
      steps: async (page) => {
        page.tap();
        await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
        page.tap();
        await page.until('thinking', () => page.drawn().includes('Thinking...'));
        if (document.getElementById('s').disabled !== true) throw new Error('Ask can still be pressed while a spoken question is on its way');
        await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      },
    }),
  ]);
  assert.equal(answered.elements.st.textContent, 'Answered.');
  assert.equal(answered.elements.s.disabled, false);
  assert.equal(failed.elements.st.textContent, TOO_SLOW);
  assert.equal(failed.elements.s.disabled, false);
  assert.equal(spoken.elements.s.disabled, false);
});

test('phone: the Enter that picks Chinese characters sends nothing, and the next Enter sends the finished question once', async () => {
  const r = await runPage({
    steps: async (page) => {
      const q = document.getElementById('q');
      q.value = '中国的';
      q.onkeydown({ key: 'Enter', isComposing: true });                 // picks characters: the browser marks it composing
      if (document.getElementById('st').textContent.startsWith('Asking')) throw new Error('a composing Enter sent the question');
      q.value = '中国的首都';
      q.onkeydown({ key: 'Enter', isComposing: false, keyCode: 229 });  // Safari sends it like this just after
      await page.wait(50);
      if (document.getElementById('st').textContent.startsWith('Asking')) throw new Error('a question went out while characters were being picked');
      q.value = '中国的首都是哪里';
      q.onkeydown({ key: 'Enter', isComposing: false, keyCode: 13 });
      await page.until('the answer', () => document.getElementById('st').textContent === 'Answered.');
    },
  });
  const asked = r.fetches.filter((f) => f.route.startsWith('ask-text'));
  assert.equal(asked.length, 1, 'one question');
  assert.deepEqual(JSON.parse(asked[0].body), { text: '中国的首都是哪里' }, 'the finished text');
});

test('phone: an answer mostly in Chinese is marked as Chinese, so a screen reader reads it with a Chinese voice', async () => {
  const lang = (r) => [r.elements.lens.attributes.lang, r.elements.say.attributes.lang];
  // The four pages do not depend on each other: they run side by side, to keep this file quick.
  // They go through the Even app stand-in: the answer box on the phone is marked the same with
  // or without glasses, and an ordinary browser costs three seconds of waiting.
  const [chinese, english, japanese, after] = await Promise.all([
    runPage({ reply: '北京是中国的首都。', steps: typed('中国的首都是哪里') }),
    // an English answer that names one Chinese place stays English
    runPage({ reply: 'Beijing (北京) is the capital.', steps: typed('what is the capital of China') }),
    // Japanese shares the characters, but is not Chinese
    runPage({ reply: '東京は日本の首都です。', steps: typed('日本の首都は') }),
    // an English answer after a Chinese one is no longer marked
    runPage({
      steps: `async (page) => {
        await window.askText('中国的首都是哪里');
        if (document.getElementById('lens').attributes.lang !== 'zh') throw new Error('not marked as Chinese');
        await window.askText('what is two plus two');
      }`,
    }),
  ]);
  assert.deepEqual(lang(chinese), ['zh', 'zh']);
  assert.deepEqual(lang(english), [undefined, undefined]);
  assert.deepEqual(lang(japanese), [undefined, undefined]);
  assert.equal(after.elements.lens.textContent, 'Q: what is two plus two\n\nFour.');
  assert.deepEqual(lang(after), [undefined, undefined]);
});

const TOO_SLOW = 'The computer took too long to answer. It may still be loading the model.';
const CANT_REACH = "Can't reach the computer. Is the app running there, and is the phone on the same Wi-Fi?";
const voiceQuestion = async (page) => {
  page.tap();
  await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
  page.audio([1, 2, 3]);
  page.tap();
  await page.until('an error', () => page.drawn().at(-1).endsWith('Tap to try again.'));
};

test('the page waits for an answer longer than the computer itself may take (speech 60 s, then Work IQ 240 s)', () => {
  pageScript();
  assert.equal(askLimits.length, 2);
  for (const ms of askLimits) assert.ok(ms > 300000, `call() or callAsk() gives up after ${ms} ms`);
});

test('glasses: an answer that takes too long is reported as slow, not as a Wi-Fi problem', async () => {
  const r = await runPage({ ask: 'hang', askMs: 200, steps: voiceQuestion });
  assert.equal(drawn(r).at(-1), `${TOO_SLOW}\nTap to try again.`);
});

test('glasses: when "show thinking" is on and the answer stops coming in time, it is reported as slow', async () => {
  const r = await runPage({ ask: 'stall', askMs: 300, steps: voiceQuestion });
  assert.ok(drawn(r).includes('Q: what is two plus two\n\nThinking...'), 'the first line arrived');
  assert.equal(drawn(r).at(-1), `${TOO_SLOW}\nTap to try again.`);
});

test('glasses: a plain reply that stops coming in time is reported as slow', async () => {
  const r = await runPage({ ask: 'stall-plain', askMs: 300, steps: voiceQuestion });
  assert.equal(drawn(r).at(-1), `${TOO_SLOW}\nTap to try again.`);
});

const LOST_TEXT = 'The connection to the computer was lost. Try again.';
test('glasses: a connection that breaks while the answer comes in is still reported as lost', async () => {
  const r = await runPage({ ask: 'drop', steps: voiceQuestion });
  assert.equal(drawn(r).at(-1), 'The connection to the computer was lost. Try again.\nTap to try again.');
});

test('a computer that cannot be reached at all is still reported as that', async () => {
  const r = await runPage({
    // through the Even app stand-in: a typed question is reported the same on the phone with or
    // without glasses, and an ordinary browser costs three seconds of waiting
    ask: 'refuse',
    steps: async (page) => {
      window.askText('what is two plus two');
      await page.until('an error', () => document.getElementById('st').textContent.startsWith("Can't reach"));
    },
  });
  assert.equal(r.elements.lens.textContent, CANT_REACH);
  // a screen reader says the problem, in the same words, without "error:" in front
  assert.equal(r.elements.say.textContent, CANT_REACH);
  assert.equal(r.elements.lens.attributes['aria-busy'], undefined, 'the answer box is no longer busy');
  assert.ok(r.logs.some((l) => l[0] === '[app]' && l[1] === `error: ${CANT_REACH}`), 'the console keeps its note');
});

test('an ordinary browser (no Even app): no Talk button, and the answer box says it shows what the glasses would', async () => {
  const r = await runPage({ evenApp: false });
  assert.equal(r.elements['talk-row'].hidden, true);
  assert.equal(r.elements.hint.textContent, 'The answer appears here, as it would on the glasses:');
  assert.equal(r.elements.lens.textContent, 'Local AI ready.');
  assert.ok(r.elements['c-glasses'].textContent.includes('This is an ordinary browser'));
  assert.equal(r.calls.length, 0);
});

test('glasses that refuse the page: the phone says so, and does not call the Even app an ordinary browser', async () => {
  const r = await runPage({ refuse: 'page' });
  const line = r.elements['c-glasses'];
  assert.equal(line.textContent, 'Glasses: the Even app is open, but the glasses did not take the page. Check in the Even app that the glasses are connected, then scan the code again.');
  assert.equal(line.className, 'bad');
  assert.equal(r.elements['talk-row'].hidden, true);
  assert.equal(r.elements.lens.textContent, 'Local AI ready.');
  assert.deepEqual(drawn(r), [], 'nothing is drawn on glasses that did not take the page');
});

test('glasses after a reload: a refused new page is rebuilt, and the glasses are connected', async () => {
  const r = await runPage({ refuse: 'create' });
  assert.equal(r.elements['c-glasses'].textContent, 'Glasses: connected');
  assert.deepEqual(drawn(r), ['Local AI ready.\nTap to talk.']);
});

test("glasses: when the Even app's side of the bridge appears a moment late, the page still reaches the glasses", async () => {
  const r = await runPage({ evenAppLateMs: 1000 });
  assert.equal(r.elements['c-glasses'].textContent, 'Glasses: connected');
  assert.deepEqual(drawn(r), ['Local AI ready.\nTap to talk.']);
});

const LIST = { kind: 'list', do: 'start', title: 'Shopping list', items: ['milk', 'eggs', 'bread'], lang: 'en' };
test('glasses: an answer that is a tool opens it; taps and swipes go to the tool, a double tap closes it and does not leave the app', async () => {
  const r = await runPage({ tool: LIST, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('Shopping list: milk, eggs, bread');
    await page.until('the list', () => page.drawn().at(-1).startsWith('Shopping list  0/3'));
    page.tap(); await page.until('a tick', () => page.drawn().at(-1).includes('1/3'));
    page.swipeDown(); await page.until('the last line', () => page.drawn().at(-1).includes('> [  ] bread'));
    page.swipeUp(); await page.until('the line above', () => page.drawn().at(-1).includes('> [  ] eggs'));
    page.doubleTap(); await page.until('the first screen', () => page.drawn().at(-1).endsWith('Tap to talk.'));
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
  } });
  assert.equal(r.calls.filter((c) => c.method === 'shutDownPageContainer').length, 0);
  assert.deepEqual(mic(r), [true], 'the microphone came on only after the list was closed');
  assert.ok(r.logs.every((l) => !l.join(' ').includes('milk')), 'what is on the list is not written to the console on the phone');
});

test('glasses: swipes change nothing when no tool is open, and a double tap then leaves the app', async () => {
  const r = await runPage({ steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    const before = page.drawn().length;
    page.swipeDown(); page.swipeUp(); await page.wait(100);
    if (page.drawn().length !== before) throw new Error('a swipe drew something');
    page.doubleTap(); await page.until('the question to leave', () => page.calls('shutDownPageContainer').length === 1);
  } });
  assert.deepEqual(mic(r).filter(Boolean), []);
});

test('glasses: a timer that is up does not draw over the microphone, and gives back the answer it covered', async () => {
  await runPage({ tool: { kind: 'timer', do: 'start', seconds: 2, label: 'tea', lang: 'en' }, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('set a timer for two seconds');
    await page.until('the timer', () => /^Tea[\s\S]*█/.test(page.drawn().at(-1)));
    page.doubleTap(); await page.until('the timer runs on', () => page.drawn().at(-1).startsWith('Tea: up at '));
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
    await page.wait(2500);
    if (!page.drawn().at(-1).startsWith('Listening')) throw new Error('the timer drew over the microphone');
    page.doubleTap();                                       // stops the recording: the display is free
    await page.until('the timer rings', () => page.drawn().at(-1).includes("Time's up!"));
    page.tap(); await page.until('what was there before', () => page.drawn().at(-1).startsWith('Recording stopped'));
  } });
});

test('glasses: a timer that rang over the first screen gives back one that is true now', async () => {
  await runPage({ tool: { kind: 'timer', do: 'start', seconds: 2, label: 'tea', lang: 'en' }, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('set a timer for two seconds');
    await page.until('the timer', () => /█/.test(page.drawn().at(-1)));
    page.doubleTap(); await page.until('the timer runs on', () => page.drawn().at(-1).startsWith('Tea: up at '));
    await page.until('the timer rings', () => page.drawn().at(-1).includes("Time's up!"));
    page.tap(); await page.until('the first screen', () => page.drawn().at(-1).includes('Tap to talk'));
    if (page.drawn().at(-1).includes('Tea')) throw new Error('it still says that the timer runs');
  } });
});

test('an app that draws: when the glasses take no picture, the same screen comes in words', async () => {
  const view = { id: 's', n: 1, lines: ['Ring', '', '17 minutes left', '', 'Tap: pause'], asks: false, hear: '', reminders: [], picture: { shapes: [{ circle: [1, 2, 3] }], bottom: 'Tap: pause', words: '17 minutes left' } };
  const r = await runPage({ tool: { kind: 'app', do: 'run', app: { id: 'a', name: 'Ring' }, lang: 'en', view }, steps: async (page) => { 
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('Open Ring');
    await page.until('the words', () => page.drawn().at(-1).includes('17 minutes left'));
  } });
  const pages = r.calls.filter((c) => c.method === 'rebuildPageContainer');
  assert.ok(pages.some((c) => c.data.imageObject?.length === 4 && c.data.textObject[0].content === 'Tap: pause'), 'the page with four pictures is asked for');
  assert.equal(pages.at(-1).data.imageObject, undefined); assert.match(pages.at(-1).data.textObject[0].content, /17 minutes left/);
});

// a tool that listens: a talk (glasses/stage.js), with the stand-in's answer to a piece of its sound
const MY_TALK = { kind: 'stage', do: 'open', lang: 'en', talk: { id: 'aaaaaaaaaaaa', title: 'Update', kind: 'points', minutes: 0, text: 'Welcome everyone\nNext steps' } };
const openTalk = `await page.until('ready', () => page.drawn().length > 0);
  window.askText('open my talk'); await page.until('the talk', () => page.drawn().at(-1).startsWith('Update'));`;
const withTalk = (body) => `async (page) => { ${openTalk} ${body} }`;

test('glasses: a talk listens only after a tap, its sound goes to the computer as it is, and the background ends the listening', async () => {
  const r = await runPage({ tool: MY_TALK, steps: withTalk(`
    if (page.calls('audioControl').length) throw new Error('the microphone was on before the tap');
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Mic on'));
    const loud = Array.from({ length: 48000 }, (_, i) => (i % 4 === 1 ? 20 : i % 4 === 3 ? 236 : 0));
    page.audio(new Array(9600).fill(0)); page.audio(loud); page.audio(new Array(16000).fill(0));
    await page.until('the sound at the computer', () => page.drawn().at(-1).includes('no computer'));
    page.foregroundExit(); await page.until('paused', () => page.drawn().at(-1).startsWith('Paused'));
    const n = page.drawn().length; page.foregroundEnter(); await page.until('drawn again', () => page.drawn().length > n);
    if (!page.drawn().at(-1).startsWith('Paused')) throw new Error('the talk is gone');`) });
  assert.deepEqual(mic(r), [true, false]);
  const sent = r.fetches.find((f) => f.route.startsWith('do/stage-hear')); assert.equal(sent.method, 'POST'); assert.ok(sent.body.length > 48000 && sent.body.length < 96000, String(sent.body.length));
  assert.equal(r.fetches.some((f) => f.route.startsWith('ask-audio')), false, 'a talk is never sent as a question');
});

test('glasses: a text sent before the page is ready opens after the start-up text, and is not drawn over', async () => {
  const r = await runPage({ holdHealth: true, whileStarting: true, sent: { id: 'x1', tool: { kind: 'stage', do: 'text', title: 'Note', text: 'Read this', lang: 'en' } }, steps: async (page) => {
    await page.wait(2500);
    if (page.drawn().some((t) => t.startsWith('Note'))) throw new Error('drawn before the page had started');
    page.releaseHealth(); await page.until('the start-up text', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await page.wait(7000);
  } });
  assert.match(drawn(r).at(-1), /^Note/);
});

test('glasses: Even\'s menu over a talk switches the microphone off, and the talk is still there', async () => {
  const r = await runPage({ tool: MY_TALK, steps: withTalk(`
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Mic on'));
    await page.wait(1600); page.hold(); await page.wait(50); if (!page.drawn().at(-1).includes('Mic on')) throw new Error('a resting finger ended the talk');
    page.foregroundEnter(); await page.until('paused', () => page.drawn().at(-1).startsWith('Paused'));
    page.foregroundExit(); await page.wait(50); page.foregroundEnter(); await page.wait(50);
    if (!page.drawn().at(-1).startsWith('Paused')) throw new Error('the talk is gone');`) });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: a talk paused while its microphone is starting leaves the microphone off, however late the yes comes', async () => {
  const r = await runPage({ tool: MY_TALK, holdMic: true, steps: withTalk(`
    page.tap(); await page.until('starting', () => page.drawn().at(-1).includes('Mic starting'));
    page.doubleTap(); await page.until('paused', () => page.drawn().at(-1).startsWith('Paused'));
    const off = page.calls('audioControl').filter((c) => !c.data.isOpen).length;
    page.releaseMic(); await page.until('off once more', () => page.calls('audioControl').filter((c) => !c.data.isOpen).length > off);
    await page.wait(50); if (page.drawn().at(-1).includes('Mic on')) throw new Error('it says it listens');`) });
  assert.equal(mic(r).at(-1), false); assert.equal(r.calls.some((c) => c.method === 'shutDownPageContainer'), false, 'and the app stays open');
});

const PRACTICE = { kind: 'practice', about: 'Asking for a raise', who: 'Your boss', role: 'the boss', opener: 'You wanted to see me?', turns: 5, cloud: '', mark: '', lang: 'en' };
const ROLE = { tool: PRACTICE, do: { 'practice-hear': { heard: 'I want a raise' }, 'practice-reply': { reply: 'Why now?' } } };
test('glasses: a practice has the microphone from tap to tap, and sends the recording as it is', async () => {
  const r = await runPage({ ...ROLE, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('let me practise asking for a raise');
    await page.until('the boss', () => page.drawn().at(-1).includes('You wanted to see me?'));
    if (page.calls('audioControl').length) throw new Error('the microphone came on by itself');
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Listening'));
    page.audio([1, 2, 3, 4]); page.tap(); await page.until('the answer', () => page.drawn().at(-1).includes('Why now?'));
    await askText('Because I earned it'); await page.wait(50);
  } });
  assert.deepEqual(mic(r).slice(0, 2), [true, false]);
  assert.deepEqual(r.fetches.find((f) => f.route === 'do/practice-hear').body, [1, 2, 3, 4]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-')).length, 1, 'a typed line goes to the practice, not to the model as a question');
  assert.deepEqual(JSON.parse(r.fetches.filter((f) => f.route === 'do/practice-reply').at(-1).body).talk.map((t) => t.me), ['I want a raise', 'Because I earned it']);
  assert.ok(r.logs.every((l) => !/raise|Why now/.test(l.join(' '))), 'nothing of it is written to the console on the phone');
});
test('glasses: in the background a practice loses the microphone and stays open; a timer does not ring over it while it listens', async () => {
  const r = await runPage({ ...ROLE, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    page.opts.tool = { kind: 'timer', do: 'start', seconds: 1, label: 'tea', lang: 'en' };
    const scene = { kind: 'practice', about: 'x', who: 'Your boss', role: 'the boss', opener: 'You wanted to see me?', turns: 5, cloud: '', mark: '', lang: 'en' };
    await askText('set a timer for one second'); page.opts.tool = scene; await askText('let me practise asking for a raise');
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Listening'));
    await page.wait(2200); if (!page.drawn().at(-1).includes('Listening')) throw new Error('the timer drew over the microphone');
    page.foregroundExit(); await page.until('stopped', () => page.drawn().some((t) => t.includes('Recording stopped')));
    await page.until('the timer', () => page.drawn().at(-1).includes("Time's up!"));
    page.tap(); await page.until('the practice again', () => page.drawn().at(-1).includes('You wanted to see me?') || page.drawn().at(-1).includes('Recording stopped'));
  } });
  assert.deepEqual(mic(r)[0], true); assert.equal(mic(r).at(-1), false);
  assert.equal(r.fetches.filter((f) => f.route === 'do/practice-hear').length, 0, 'what it heard was thrown away');
});

test('glasses: a tool whose microphone answers late or not at all never leaves it on', async () => {
  const open = async (page) => { await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk'))); await askText('let me practise asking for a raise'); };
  // the first start says yes after the second was asked for, and the second says no
  const two = await runPage({ ...ROLE, micStarts: [{ hold: true }, { hold: true, answer: false }], open: open.toString(), steps: async (page) => {
    await (0, eval)(`(${page.opts.open})`)(page);
    page.tap(); await page.until('one start', () => page.calls('audioControl').length === 1);
    page.foregroundExit(); page.foregroundEnter(); page.tap(); await page.until('two starts', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === 2);
    page.releaseStart(0); await page.wait(50); page.releaseStart(1); await page.until('said', () => page.drawn().at(-1).includes('did not start')); await page.wait(50);
  } });
  assert.equal(mic(two).at(-1), false);
  // the system closes the app: the recording is thrown away, and not sent when its time is up
  const shut = await runPage({ ...ROLE, open: open.toString(), steps: async (page) => {
    await (0, eval)(`(${page.opts.open})`)(page);
    page.tap(); await page.until('listening', () => page.drawn().at(-1).includes('Listening')); page.audio([1, 2]);
    page.systemExit(); await page.until('the microphone is off', () => page.calls('audioControl').at(-1).data.isOpen === false); await page.wait(50);
  } });
  assert.equal(mic(shut).at(-1), false); assert.equal(shut.fetches.filter((f) => f.route.startsWith('do/practice')).length, 0);
});

const TALK = { kind: 'interpreter', do: 'start', mine: 'en', them: { code: 'es', name: 'Spanish', own: 'Español', listening: 'Escuchando', intro: 'Hola', online: '', dark: false, note: '' }, online: '', mark: '', lang: 'en' };
test('glasses: the interpreter opens the microphone with a tap, and it goes off when the app is closed', async () => {
  const r = await runPage({ tool: TALK, steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    await askText('interpret Spanish');
    await page.until('the interpreter', () => /Spanish/.test(page.drawn().at(-1)));
    if (page.calls('audioControl').length) throw new Error('it listens before a tap');
    page.tap(); await page.until('the microphone', () => page.calls('audioControl').length === 1 && /Listening/.test(page.drawn().at(-1)));
    page.systemExit(); await page.until('the microphone is off', () => page.calls('audioControl').at(-1).data.isOpen === false);
    await page.wait(1300);
    if (!document.getElementById('tool-row').hidden) throw new Error('the interpreter is still open');
  } });
  assert.equal(mic(r)[0], true); assert.ok(mic(r).slice(1).every((on) => !on), 'it is not switched on again');
  assert.ok(r.fetches.every((f) => !f.route.includes('interpret-hear')), 'nothing that was being said is sent');
});

test('glasses: a start of the interpreter that was called off and says yes late does not leave the microphone on', async () => {
  const r = await runPage({ tool: TALK, micStarts: [{ hold: true, answer: true }, { hold: true, answer: false }], steps: async (page) => {
    await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
    const open = async () => { await askText('interpret Spanish'); await page.until('the interpreter', () => /Spanish/.test(page.drawn().at(-1))); page.tap(); };
    await open(); await page.until('the first start', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === 1);
    page.doubleTap(); await open(); await page.until('the second start', () => page.calls('audioControl').filter((c) => c.data.isOpen).length === 2);
    page.releaseStart(0); await page.wait(50); page.releaseStart(1); await page.wait(200);
  } });
  assert.equal(mic(r).at(-1), false, 'the last word to the microphone is off');
  assert.ok(mic(r).lastIndexOf(false) > mic(r).lastIndexOf(true));
});

test('phone without the glasses: a tool is shown with buttons, and they are gone when it is closed', async () => {
  const r = await runPage({ evenApp: false, tool: LIST, steps: async (page) => {
    const $ = (id) => document.getElementById(id);
    await page.until('ready', () => $('st').textContent === 'Ready.');
    await askText('Shopping list: milk, eggs, bread');
    if ($('tool-row').hidden) throw new Error('no buttons');
    $('t-tap').onclick(); await page.until('a tick', () => $('lens').textContent.includes('1/3'));
    $('t-close').onclick(); await page.until('closed', () => $('lens').textContent .endsWith('Local AI ready.'));
    if (!$('tool-row').hidden) throw new Error('the buttons stayed');
  } });
  assert.equal(r.elements['tool-row'].hidden, true);
});

// ---- the words while they are spoken --------------------------------------------------------
test('listening along: the words show while they are spoken, and the tap sends only what the computer does not have', async () => {
  const r = await runPage({ hear: [{ text: 'what is' }], again: false, steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3, 4]);
    await page.until('the words', () => page.drawn().includes('Listening...\nTap to send.\n\nwhat is'));
    page.audio([5, 6]); page.tap();
    await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
  } });
  const [asked] = r.fetches.filter((f) => f.route.startsWith('ask-audio'));
  assert.match(asked.route, /\?id=[0-9a-f]{24}&from=4&stream=live/); assert.deepEqual(asked.body, [5, 6]);
  assert.ok(drawn(r).includes('Q: what is\n\nThinking...'));
});
test('listening along: a computer that has lost the sound gets all of it once more', async () => {
  const r = await runPage({ hear: [{ text: 'what is' }], again: true, steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3, 4]); await page.until('the words', () => page.drawn().some((t) => t.includes('what is')));
    page.tap(); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
  } });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => f.body), [[], [1, 2, 3, 4]]);
});
test('sending after a pause: the display says so, the question goes out by itself, and a tap that comes too late does not start another', async () => {
  const r = await runPage({ hear: [{ text: 'what is', auto: true }, { text: 'what is two', auto: true, done: true }], steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2]); await page.until('the promise', () => page.drawn().includes('Listening...\nPause to send, or tap.\n\nwhat is'));
    page.audio([3, 4]); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    await page.wait(20); page.tap(); await page.wait(200);
  } });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
  assert.deepEqual(mic(r), [true, false], 'the microphone did not come on again');
  assert.match(drawn(r).at(-1), /Four\./);
});
test('sending after a pause: when the computer stops listening along, the display stops promising it', async () => {
  const r = await runPage({ hear: [{ text: 'what is', auto: true }, { off: true }], steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2]); await page.until('the promise', () => page.drawn().some((t) => t.includes('Pause to send')));
    page.audio([3, 4]); await page.until('no promise', () => page.drawn().at(-1) === 'Listening...\nTap to send.\n\nwhat is');
  } });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});
test('listening along: a recording that is called off is forgotten on the computer', async () => {
  const r = await runPage({ hear: [{ text: 'what is' }], steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2]); await page.until('the words', () => page.drawn().some((t) => t.includes('what is')));
    page.foregroundExit(); await page.until('forgotten', () => page.fetched('hear/forget'));
  } });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

// ---- the microphone of a tool that listens while it is open (hear and deaf in app.html) ----------
const CAPTIONS = { kind: 'captions', do: 'start', listen: false, lang: 'en' };
/** Runs the steps with captions opened by a question and waiting for the tap that starts the microphone. */
const withCaptions = (steps, more = {}) => runPage({
  tool: CAPTIONS, ...more, then: steps.toString(),
  steps: async (page) => {
    page.voice = () => { const v = new Int16Array(1600); for (let i = 0; i < v.length; i++) v[i] = i % 1300 < 1000 ? 8000 * Math.sin(i / 5) : 0; return [...new Uint8Array(v.buffer)]; };
    page.mics = (open) => page.calls('audioControl').filter((c) => c.data.isOpen === open).length;
    page.shows = (text) => page.until(text, () => page.drawn().at(-1)?.includes(text));
    window.askText('start captions');
    await page.shows('Tap: start');
    if (page.mics(true)) throw new Error('the microphone is on before the tap');
    await (0, eval)(`(${page.opts.then})`)(page);
  },
});
const heardBy = (r, route) => r.fetches.filter((f) => f.route.startsWith(route));

test('tools: captions switch the microphone on with a tap, send the sound as it is, and closing switches it off', async () => {
  const r = await withCaptions(async (page) => {
    page.tap(); await page.shows('MIC ON');
    for (let i = 0; i < 20; i++) page.audio(page.voice());
    await page.shows('They said this');
    page.doubleTap(); await page.until('off', () => page.mics(false) === 1);
    const sent = page.sent(); for (let i = 0; i < 20; i++) page.audio(page.voice());
    await page.wait(100); if (page.sent() !== sent) throw new Error('sound was sent after closing');
  });
  assert.deepEqual(mic(r), [true, false]);
  const [first] = heardBy(r, 'do/captions-hear');
  assert.equal(first.method, 'POST'); assert.ok(Array.isArray(first.body) && first.body.length > 32000, 'bytes, not JSON');
  assert.equal(r.calls.filter((c) => c.method === 'shutDownPageContainer').length, 0, 'a double tap closes the captions, not the app');
  assert.ok(!heardBy(r, 'ask-audio').length);
});
test('tools: when the app goes to the background, the microphone goes off and the display says so, also after coming back', async () => {
  const r = await withCaptions(async (page) => {
    page.tap(); await page.shows('MIC ON');
    page.foregroundExit(); await page.shows('Microphone off');
    const n = page.drawn().length; page.foregroundEnter(); await page.until('drawn again', () => page.drawn().length > n);
    page.tap(); await page.shows('MIC ON');
  });
  assert.deepEqual(mic(r), [true, false, true]);
  assert.deepEqual(drawn(r).slice(-4).map((t) => t.split('\n')[0]), ['Microphone off', 'Microphone off', 'Captions', '● MIC ON   Captions']);
  const out = await withCaptions(async (page) => { page.tap(); await page.shows('MIC ON'); page.systemExit(); await page.shows('Tap to talk'); });
  assert.equal(mic(out).at(-1), false); assert.doesNotMatch(out.elements.lens.textContent, /MIC ON/);
});
test('tools: a start that is slow, refused, late or never answered leaves the microphone off', async () => {
  const closed = withCaptions(async (page) => {
    page.tap(); await page.shows('Starting the microphone'); page.tap(); page.doubleTap(); await page.until('off', () => page.mics(false) === 1);
    page.releaseStart(0); await page.until('off once more, after the late yes', () => page.mics(false) === 2);
  }, { micStarts: [{ hold: true }] });
  const refused = withCaptions(async (page) => { page.tap(); await page.shows('The microphone did not start'); }, { micStarts: [{ answer: false }] });
  const never = withCaptions(async (page) => {
    page.tap(); await page.shows('The microphone did not start'); page.releaseStart(0); await page.until('off after the late yes', () => page.mics(false) === 2);
  }, { micStarts: [{ hold: true }], hearMs: 200 });
  for (const [r, says] of [[await closed, 'closed'], [await refused, 'refused'], [await never, 'never']]) {
    assert.equal(mic(r).filter(Boolean).length, 1, says); assert.equal(mic(r).at(-1), false, `${says}: off at the end`); assert.ok(!drawn(r).some((t) => t.includes('MIC ON')), says);
  }
});
test('tools: Talk or a typed question ends the captions; the sound after that belongs to the question', async () => {
  const talk = await withCaptions(async (page) => {
    page.tap(); await page.shows('MIC ON'); page.opts.tool = undefined;
    window.toggleMic(); await page.shows('Listening...'); page.audio([1, 2]); window.toggleMic(); await page.shows('Four.');
  });
  assert.deepEqual(mic(talk), [true, false, true, false]); assert.deepEqual(heardBy(talk, 'ask-audio')[0].body, [1, 2]); assert.equal(heardBy(talk, 'do/captions-hear').length, 0);
  const typed = await withCaptions(async (page) => { page.tap(); await page.shows('MIC ON'); page.opts.tool = undefined; window.askText('two plus two'); await page.shows('Four.'); });
  assert.deepEqual(mic(typed), [true, false]);
});
test('tools: Talk while the captions are still starting: a late yes never leaves the microphone on when the question did not start', async () => {
  const r = await withCaptions(async (page) => {
    page.tap(); await page.shows('Starting the microphone'); window.toggleMic(); await page.until('the second start', () => page.mics(true) === 2);
    page.releaseStart(0); await page.wait(50); page.releaseStart(1); await page.until("told that it didn't start", () => page.drawn().at(-1).startsWith("The microphone didn't start")); await page.wait(50);
  }, { micStarts: [{ hold: true }, { hold: true, answer: false }] });
  assert.equal(mic(r).at(-1), false, JSON.stringify(mic(r)));
});
test('tools: a screen the glasses did not take is drawn again; when "MIC ON" cannot be shown, the microphone goes off', async () => {
  const once = await withCaptions(async (page) => {
    let lose = 1; page.draw = async (c) => !(c.includes('MIC ON') && lose-- > 0);
    page.tap(); await page.until('shown', () => page.arrived?.at(-1).includes('MIC ON')); if (page.mics(false)) throw new Error('one lost update ended it');
  });
  assert.deepEqual(mic(once), [true]);
  for (const how of ['refused', 'never answered']) {
    const r = await withCaptions(async (page) => {
      page.draw = async (c) => (c.includes('MIC ON') ? (page.opts.how === 'refused' ? false : new Promise(() => {})) : true);
      page.tap(); await page.until('off', () => page.mics(false) === 1); await page.until('said', () => page.arrived.at(-1).startsWith('Microphone off'));
    }, { how, drawMs: 100 });
    assert.deepEqual(mic(r), [true, false], how);
  }
  const off = await withCaptions(async (page) => { page.tap(); await page.shows('MIC ON'); let lose = 2; page.draw = async (c) => !(c.startsWith('Local AI') && lose-- > 0); page.doubleTap(); await page.until('home', () => page.arrived?.at(-1).startsWith('Local AI')); });
  assert.deepEqual(mic(off), [true, false]);
});
test('tools: a caption still waiting to be drawn never covers what the page shows after it', async () => {
  for (const how of ['typed', 'talk']) {
    const r = await withCaptions(async (page) => {
      page.draw = async () => { await page.wait(120); return true; };
      page.tap(); await page.shows('MIC ON'); for (let i = 0; i < 20; i++) page.audio(page.voice()); await page.shows('They said this');
      page.swipeUp(); page.tap(); page.opts.tool = undefined; page.opts.askDelayMs = 1200;
      if (page.opts.how === 'typed') window.askText('two plus two'); else window.toggleMic();
      await page.wait(900);
      const shown = page.arrived.at(-1); if (shown.includes('MIC ON') || document.getElementById('lens').textContent.includes('MIC ON')) throw new Error('still says: ' + shown);
    }, { how });
    assert.match(drawn(r).at(-1), how === 'typed' ? /Thinking\.\.\.$/ : /^Listening/);
  }
});
test('tools: sound that comes when nobody wants it switches the microphone off again', async () => {
  const r = await withCaptions(async (page) => {
    page.tap(); await page.shows('MIC ON'); page.refuseOff = true; page.doubleTap();
    for (let i = 0; i < 26; i++) { page.audio(page.voice()); await page.wait(50); }
  });
  assert.equal(mic(r).filter((on) => !on).length, 2, 'once more, not for every piece of sound');
});
test('tools: the late yes of an old question does not switch the microphone of the captions off', async () => {
  const r = await withCaptions(async (page) => {
    page.doubleTap(); page.tap(); await page.shows("The microphone didn't start"); window.askText('start captions'); await page.shows('Tap: start'); page.tap(); await page.shows('MIC ON');
    page.releaseStart(0); await page.wait(100);
  }, { micStarts: [{ hold: true }, {}], listenMs: 200 });
  assert.equal(mic(r).at(-1), true);
});
test('tools: taking the glasses off while captions listen switches the microphone off, and the display says so', async () => {
  const r = await withCaptions(async (page) => {
    page.glassesAre({ isWearing: true }); page.tap(); await page.shows('MIC ON'); page.glassesAre({ isWearing: false }); await page.shows('The glasses were taken off.');
  });
  assert.deepEqual(mic(r), [true, false]); assert.match(drawn(r).at(-1), /^Microphone off/);
});
// ---- the answer: written as it comes, stopped, turned, changed ------------------------------
const noZone = (route) => route.replace(/&zone=[^&]*$/, '');
const Q1 = { heard: 'what is the moon', turn: 't1', lang: 'en' };
const done = (reply, more = {}) => ({ done: true, ...Q1, reply, ...more });
const LONG = Array.from({ length: 60 }, (_, i) => `Fact number ${i} about the moon.`).join(' ');
const idle = "() => !document.getElementById('s').disabled && document.getElementById('st').textContent !== 'Asking the model...'";
const speak = `page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2, 3]); page.tap();`;
const steps = (body) => `async (page) => { await page.until('ready', () => page.drawn().at(-1).endsWith('Tap to talk.')); const idle = ${idle}; ${body} }`;

test('glasses: the question shows before the answer, the answer writes itself, and the bottom line says that a tap stops it', async () => {
  const r = await runPage({ asks: [[[Q1, 50], [{ answer: 'The moon' }, 600], [{ answer: 'The moon is a rock' }, 600], [done('The moon is a rock.'), 600]]],
    steps: steps(`${speak}
      await page.until('the question', () => page.screen().top === 'what is the moon' && page.screen().main === 'Thinking...');
      await page.until('the first words', () => page.screen().main === 'The moon');
      if (page.screen().bottom !== 'Tap: stop') throw new Error('bottom: ' + page.screen().bottom);
      await page.until('the end', () => page.screen().main === 'The moon is a rock.' && page.screen().bottom === 'Swipe: more');`) });
  assert.ok(r.fetches.some((f) => /^ask-audio\?stream=live&zone=./.test(f.route)), 'with the time zone, for "what time is it"');
});

test('glasses: a tap stops the answer; what was written stays, and the microphone stays off', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon is' }, 50], [done('never'), 5000]]],
    steps: steps(`${speak} await page.until('some words', () => page.screen().main === 'The moon is'); page.tap();
      await page.until('stopped', () => page.screen().bottom.startsWith('Stopped'));`) });
  assert.deepEqual(r.stopped.map(noZone), ['ask-audio?stream=live'], 'the computer is told');
  assert.equal(drawn(r).at(-1), 'Q: what is the moon\n\nThe moon is');
  assert.deepEqual(mic(r), [true, false]);
  assert.equal(r.elements.st.textContent, 'Stopped.');
});

test('glasses: a tap while nothing has come yet stops too, and the next tap talks', async () => {
  const r = await runPage({ asks: [[[Q1, 5000]]], steps: steps(`${speak} await page.until('thinking', () => page.drawn().at(-1) === 'Thinking...'); page.tap();
    await page.until('stopped', () => page.drawn().at(-1) === 'Stopped.\\nTap to talk.'); await page.until('free', idle);
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));`) });
  assert.deepEqual(mic(r), [true, false, true]);
});

test('glasses: a tap just after the last word does not start the microphone', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon is a rock.' }, 50], [done('The moon is a rock.'), 700]]],
    steps: steps(`${speak} await page.until('the end', () => page.screen().bottom === 'Swipe: more'); page.tap(); await page.wait(150);`) });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: when the connection breaks, the part of the answer that arrived can still be read', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon is' }, 50], ['drop', 600]]],
    steps: steps(`${speak} await page.until('cut off', () => page.screen().bottom.startsWith('Cut off'));`) });
  assert.equal(drawn(r).at(-1), 'Q: what is the moon\n\nThe moon is');
  assert.equal(r.elements.st.textContent, LOST_TEXT);
});

test('glasses: pages can be turned while the answer is still being written, and the page being read stays put', async () => {
  await runPage({ asks: [[[Q1, 0], [{ answer: LONG.slice(0, 900) }, 50], [{ answer: LONG.slice(0, 1500) }, 700], [done(LONG), 700]]],
    steps: steps(`${speak} await page.until('page 1', () => page.screen().bottom.startsWith('1/')); const first = page.screen().main;
      page.swipeDown(); await page.until('page 2', () => page.screen().bottom.startsWith('2/')); const second = page.screen().main;
      await page.until('the end', idle); await page.wait(50);
      if (!page.screen().bottom.startsWith('2/')) throw new Error('moved: ' + page.screen().bottom);
      if (!page.screen().main.startsWith(second.slice(0, 100)) || second === first) throw new Error('the page changed');`) });
});

test('glasses: only a swipe past the end asks for more; it comes on a new page, and once there is no more, no swipe asks again', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('The moon is a rock.'), 0]],
    [[{ ...Q1, again: 'more' }, 0], [{ answer: 'It has' }, 50], [done('It has craters.', { again: 'more' }), 600]],
    [[{ ...Q1, again: 'more' }, 0], [done('That is all.', { again: 'more', nothing: true }), 50]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().bottom === 'Swipe: more'); await page.until('free', idle);
      page.swipeUp(); await page.wait(50); if (page.calls('audioControl').length !== 2) throw new Error('mic');
      page.swipeDown(); await page.until('more', () => page.screen().main === 'It has craters.' && page.screen().bottom.startsWith('2/2')); await page.until('free', idle);
      page.swipeUp(); await page.until('back', () => page.screen().main === 'The moon is a rock.');
      page.swipeDown(); page.swipeDown(); await page.wait(100);
      if (page.screen().bottom.includes('That is all')) throw new Error('two quick swipes asked for more');
      await page.wait(650); page.swipeDown(); await page.until('nothing more', () => page.screen().bottom.includes('That is all.')); await page.until('free', idle);
      await page.wait(650); page.swipeDown(); await page.wait(100);`) });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-again')).map((f) => JSON.parse(f.body)), [{ how: 'more', turn: 't1' }, { how: 'more', turn: 't1' }]);
});

test('glasses: the menu changes the answer; a change that fails or is stopped leaves the answer as it was', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('The moon is a big rock far away.'), 0]],
    [[{ ...Q1, again: 'shorter' }, 0], [done('A rock.', { again: 'shorter' }), 0]],
    [[{ ...Q1, again: 'simply' }, 0], [{ error: 'The model fell over.' }, 0]],
    [[{ ...Q1, again: 'simply' }, 0], [{ answer: 'Think of' }, 50], [done('never'), 5000]],
    [[{ ...Q1, again: 'mandarin' }, 0], [done('一块石头。', { again: 'mandarin' }), 0]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main.startsWith('The moon')); await page.until('free', idle);
      page.menu(1); await page.until('shorter', () => page.screen().main === 'A rock.'); await page.until('free', idle);
      page.menu(2); await page.until('the problem', () => page.screen().main === 'The model fell over.'); await page.until('free', idle);
      page.swipeUp(); await page.until('the answer again', () => page.screen().main === 'A rock.' && page.screen().top === 'what is the moon');
      page.menu(2); await page.until('some words', () => page.screen().main === 'Think of'); page.tap(); await page.until('as it was', () => page.screen().main === 'A rock.'); await page.until('free', idle);
      page.menu(3); await page.until('Mandarin', () => page.screen().main === '一块石头。');`) });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-again')).map((f) => JSON.parse(f.body).how), ['shorter', 'simply', 'simply', 'mandarin']);
  const menus = r.calls.filter((c) => c.data?.menuObject).map((c) => c.data.menuObject.menuItems.map((i) => i.itemName));
  assert.deepEqual(menus[0], ['Shorter', 'Explain simply', 'In Mandarin', "That's not what I said", 'New conversation', 'Help']);
  assert.equal(menus.at(-1)[2], 'In English', 'an answer in Mandarin offers English');
  assert.equal(menus.length, 2, 'the page is rebuilt only when the menu changes');
});

test("glasses: \"That's not what I said\" listens again, survives the menu closing, and the next question replaces the misheard one", async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('A rock.'), 0]], [[{ heard: 'what is a balloon', turn: 't2', lang: 'en' }, 0], [{ done: true, heard: 'what is a balloon', turn: 't2', lang: 'en', reply: 'A bag of air.' }, 0]], [[Q1, 0], [done('A rock.'), 0]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); await page.until('free', idle);
      page.foregroundEnter(); page.menu(4); await page.wait(200); page.foregroundExit();
      await page.until('listening', () => page.screen().main === 'Listening...\\nSay it again.\\nTap to send.'); page.audio([4]); page.tap();
      await page.until('the new answer', () => page.screen().main === 'A bag of air.'); await page.until('free', idle); await page.wait(450);
      ${speak} await page.until('the third answer', () => page.screen().main === 'A rock.'); await page.until('free', idle);`) });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => noZone(f.route)), ['ask-audio?stream=live', 'ask-audio?instead=t1&stream=live', 'ask-audio?stream=live']);
});

test('glasses: opening the menu over a recording switches the microphone off', async () => {
  const r = await runPage({ steps: steps(`page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.foregroundEnter();
    await page.until('stopped', () => page.drawn().at(-1) === 'Recording stopped.\\nTap to talk.');`) });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: an answer covered by a recording that was thrown away comes back with a swipe up', async () => {
  await runPage({ asks: [[[Q1, 0], [done('A rock.'), 0]]], steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); await page.until('free', idle); await page.wait(450);
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.doubleTap();
    await page.until('stopped', () => page.screen().main.startsWith('Recording stopped')); if (page.screen().bottom !== 'Swipe up: last answer') throw new Error(page.screen().bottom);
    page.swipeUp(); await page.until('the answer again', () => page.screen().main === 'A rock.' && page.screen().top === 'what is the moon');`) });
});

test('glasses: "New conversation" makes the computer and the page forget; Help asks "help"', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [done('A rock.'), 0]], [[{ ...Q1, heard: 'help' }, 0], [done('You can ask me things.'), 0]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); await page.until('free', idle);
      page.menu(5); await page.until('new', () => page.screen().main === 'New conversation.\\nTap to talk.'); await page.until('free', idle);
      page.swipeUp(); await page.wait(50); if (page.screen().main === 'A rock.') throw new Error('it was not forgotten');
      page.menu(1); await page.until('nothing there', () => page.screen().main.startsWith('There is no answer yet'));
      page.menu(6); await page.until('help', () => page.screen().main === 'You can ask me things.');`) });
  assert.ok(r.fetches.some((f) => f.route === 'reset' && f.method === 'POST'));
  assert.equal(JSON.parse(r.fetches.find((f) => f.route.startsWith('ask-text')).body).text, 'help');
});

test('phone without the glasses: buttons change the answer, and a misheard question comes back into the box', async () => {
  const r = await runPage({ evenApp: false, asks: [[[Q1, 0], [done('A big rock.'), 0]], [[{ ...Q1, again: 'shorter' }, 0], [done('A rock.', { again: 'shorter' }), 0]], [[Q1, 0], [done('Air.'), 0]]],
    steps: `async (page) => { const $ = (id) => document.getElementById(id), idle = ${idle};
      await page.until('ready', () => $('st').textContent === 'Ready.');
      if (!$('answer-row').hidden) throw new Error('buttons without an answer');
      await askText('what is the moon'); if ($('answer-row').hidden) throw new Error('no buttons');
      await $('a-shorter').onclick(); if ($('lens').textContent !== 'Q: what is the moon\\n\\nA rock.') throw new Error($('lens').textContent);
      await $('a-wrong').onclick(); if ($('q').value !== 'what is the moon') throw new Error('the question is not in the box');
      await askText('what is a balloon'); }` });
  assert.equal(noZone(r.fetches.filter((f) => f.route.startsWith('ask-text')).at(-1).route), 'ask-text?instead=t1&stream=live');
});

test('phone without the glasses: a Stop button is there while the answer is written, and "More" with nothing to add says so', async () => {
  const r = await runPage({ evenApp: false, asks: [[[Q1, 0], [{ answer: 'A big' }, 50], [done('never'), 5000]], [[{ ...Q1, again: 'more' }, 0], [done('That is all.', { again: 'more', nothing: true }), 0]], [[{ ...Q1, turn: 't2' }, 0], [done('一块石头。', { turn: 't2' }), 0]], [[{ ...Q1, turn: 't3' }, 0], [{ answer: 'A big' }, 50], [done('never'), 5000]]],
    steps: `async (page) => { const $ = (id) => document.getElementById(id);
      await page.until('ready', () => $('st').textContent === 'Ready.');
      const asked = askText('what is the moon'); await page.until('some words', () => $('lens').textContent.endsWith('A big'));
      if ($('talk-row').hidden || $('b').textContent !== 'Stop') throw new Error('no way to stop');
      $('b').onclick(); await asked;
      if (!$('talk-row').hidden) throw new Error('a Talk button without a microphone');
      if ($('st').textContent !== 'Stopped.') throw new Error($('st').textContent);
      await $('a-more').onclick(); if ($('st').textContent !== 'That is all.') throw new Error($('st').textContent);
      await askText('what is the moon'); if ($('a-other').textContent !== 'In English') throw new Error('the answer is Chinese');
      const again = askText('what is the moon'); await page.until('some words', () => $('lens').textContent.endsWith('A big')); $('b').onclick(); await again;
      if ($('a-other').textContent !== 'In Mandarin') throw new Error('the stopped answer is English');
      await $('a-new').onclick(); }` });
  assert.equal(r.elements.lens.textContent, 'New conversation.', 'no "Tap to talk" where nothing can be tapped');
});

// ---- found by a reviewer --------------------------------------------------------------------
const Q2 = { heard: 'what is a baboon', turn: 't2', lang: 'en' };
const answered1 = `${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); await page.until('free', idle); await page.wait(450);`;
const FIRST_ASK = [[Q1, 0], [done('A rock.'), 0]];
const notWhatISaid = `page.menu(4); page.foregroundExit(); await page.until('listening', () => page.screen().main.startsWith('Listening...\\nSay it again')); page.audio([4]); page.tap();`;
const askedAs = (r) => r.fetches.filter((f) => f.route.startsWith('ask-')).map((f) => noZone(f.route).replace(/[?&]stream=live/, ''));

test("glasses: \"That's not what I said\" replaces the misheard question, not the good one before it, also when that one was stopped or opened a tool", async () => {
  const stopped = await runPage({ asks: [FIRST_ASK, [[Q2, 0], [done('never'), 5000]], [[{ ...Q2, heard: 'what is a balloon', turn: 't3' }, 0], [done('Air.', { turn: 't3' }), 0]]],
    steps: steps(`${answered1} ${speak} await page.until('the question', () => page.screen().top === 'what is a baboon'); page.tap();
      await page.until('stopped', () => page.screen().main === 'Stopped.\\nTap to talk.'); await page.until('free', idle);
      if (page.screen().top !== 'what is a baboon' || page.screen().bottom !== 'Swipe up: last answer') throw new Error(JSON.stringify(page.screen()));
      ${notWhatISaid} await page.until('the new answer', () => page.screen().main === 'Air.');`) });
  assert.deepEqual(askedAs(stopped), ['ask-audio', 'ask-audio', 'ask-audio?instead=t2']);
  const tool = await runPage({ asks: [FIRST_ASK, [[Q2, 0], [{ done: true, heard: 'set a timer', reply: 'Timer', tool: { kind: 'timer', do: 'start', seconds: 600, label: '', lang: 'en' } }, 0]], [[Q1, 0], [done('Air.'), 0]]],
    steps: steps(`${answered1} ${speak} await page.until('the tool', () => !document.getElementById('tool-row').hidden); await page.until('free', idle);
      ${notWhatISaid} await page.until('the new answer', () => page.screen().main === 'Air.');`) });
  assert.deepEqual(askedAs(tool), ['ask-audio', 'ask-audio', 'ask-audio?instead=t2']);
});

test('glasses: leaving the app right after choosing "That\'s not what I said" does not start the microphone', async () => {
  for (const leave of ['systemExit', 'doubleTap']) {
    const r = await runPage({ asks: [FIRST_ASK], steps: steps(`${answered1} page.menu(4); await page.wait(100); page.${leave}(); await page.wait(900);`) });
    assert.equal(mic(r).filter(Boolean).length, 1, leave);
  }
});

test('the misheard question is still replaced when the second try heard nothing, and left alone when something else is chosen', async () => {
  const silent = await runPage({ asks: [FIRST_ASK, [[{ done: true, heard: '', reply: "I didn't hear anything." }, 0]], [[Q2, 0], [done('Air.', Q2), 0]]],
    steps: steps(`${answered1} ${notWhatISaid} await page.until('nothing heard', () => page.screen().main.startsWith("I didn't hear")); await page.until('free', idle); await page.wait(450);
      ${speak} await page.until('the new answer', () => page.screen().main === 'Air.');`) });
  assert.deepEqual(askedAs(silent), ['ask-audio', 'ask-audio?instead=t1', 'ask-audio?instead=t1']);
  const other = await runPage({ evenApp: false, asks: [FIRST_ASK, [[{ ...Q1, again: 'shorter' }, 0], [done('Rock.', { again: 'shorter' }), 0]], [[Q2, 0], [done('Big.', Q2), 0]]],
    steps: `async (page) => { const $ = (id) => document.getElementById(id); await page.until('ready', () => $('st').textContent === 'Ready.');
      await askText('what is the moon'); await $('a-wrong').onclick(); await $('a-shorter').onclick(); await askText('how big is it'); }` });
  assert.deepEqual(askedAs(other), ['ask-text', 'ask-again', 'ask-text']);
});

test('glasses: "shorter" after a reload with nothing to shorten says so, and does not go on "Thinking..."', async () => {
  const r = await runPage({ asks: [[[{ ...Q1, again: 'shorter' }, 0], [done('It is already short.', { again: 'shorter', nothing: true }), 0]]],
    steps: steps(`${speak} await page.until('answered', () => document.getElementById('st').textContent === 'It is already short.');`) });
  assert.equal(drawn(r).at(-1), 'It is already short.');
});

test('glasses: a refusal is a message, not the answer; "more" that breaks off can still be shortened', async () => {
  const r = await runPage({ asks: [FIRST_ASK, [[{ done: true, heard: '', reply: 'Work IQ needs an encrypted connection.' }, 0]], [[{ ...Q1, again: 'more' }, 0], [{ answer: 'It has' }, 50], [{ error: 'The model fell over.' }, 600]], [[{ ...Q1, again: 'shorter' }, 0], [done('Rock.', { again: 'shorter' }), 0]]],
    steps: steps(`${answered1} page.menu(1); await page.until('the refusal', () => page.screen().main === 'Work IQ needs an encrypted connection.'); await page.until('free', idle);
      if (page.screen().top || page.screen().bottom !== 'Swipe up: last answer') throw new Error(JSON.stringify(page.screen()));
      page.swipeUp(); await page.until('the answer', () => page.screen().main === 'A rock.'); await page.wait(650);
      page.swipeDown(); await page.until('broken off', () => page.screen().bottom.includes('Cut off')); await page.until('free', idle);
      page.menu(1); await page.until('shorter', () => page.screen().main === 'Rock.');`) });
  assert.equal(askedAs(r).length, 4);
});

test('glasses: a late tap after an answer that came in one piece does not start the microphone either', async () => {
  const r = await runPage({ asks: [FIRST_ASK], steps: steps(`${speak} await page.until('the answer', () => page.screen().main === 'A rock.'); page.tap(); await page.wait(150);`) });
  assert.deepEqual(mic(r), [true, false]);
});

// ---- found by wearing it --------------------------------------------------------------------
test('glasses: "Shorter" chosen while the answer is on its way waits for it, and a tap calls both off', async () => {
  const r = await runPage({ asks: [[[Q1, 0], [{ answer: 'The moon is' }, 400], [done('The moon is a big rock.'), 400]], [[{ ...Q1, again: 'shorter' }, 100], [done('A rock.', { again: 'shorter' }), 100]], [[Q2, 0], [done('never'), 5000]]],
    steps: steps(`${speak} await page.until('the question', () => page.screen().top === 'what is the moon'); page.menu(1);
      await page.until('it says what comes next', () => page.screen().main === 'The moon is' && page.screen().bottom.includes('Shorter'));
      await page.until('shorter', () => page.screen().main === 'A rock.'); await page.until('free', idle); await page.wait(450);
      ${speak} await page.until('the second', () => page.screen().top === 'what is a baboon'); page.menu(1); await page.wait(50); page.tap(); await page.until('stopped', () => page.screen().main.startsWith('Stopped')); await page.wait(200);`) });
  assert.deepEqual(askedAs(r), ['ask-audio', 'ask-again', 'ask-audio']);
});

test('glasses: when "more" has nothing to add, the page being read stays', async () => {
  await runPage({ asks: [[[Q1, 0], [done(LONG), 0]], [[{ ...Q1, again: 'more' }, 0], [{ answer: 'Something' }, 100], [done('That is all.', { again: 'more', nothing: true }), 1500]]],
    steps: steps(`${speak} await page.until('page 1', () => page.screen().bottom.startsWith('1/')); await page.until('free', idle); const first = page.screen().main;
      let n = 1; while (!page.screen().bottom.includes('more')) { page.swipeDown(); n++; await page.until('next', () => page.screen().bottom.startsWith(n + '/')); }
      await page.wait(650); page.swipeDown(); await page.until('more', () => page.screen().main === 'Something');
      while (n >= 1) { page.swipeUp(); n--; await page.wait(30); } await page.until('page 1 again', () => page.screen().main === first);
      await page.until('the end', () => document.getElementById('st').textContent === 'That is all.'); await page.wait(100);
      if (page.screen().main !== first || !page.screen().bottom.startsWith('1/')) throw new Error('the page moved: ' + page.screen().bottom);`) });
});

test('glasses: in a Chinese conversation, silence is answered in Chinese', async () => {
  const r = await runPage({ asks: [[[{ ...Q1, heard: '月亮是什么', lang: 'zh' }, 0], [done('一块石头。', { heard: '月亮是什么', lang: 'zh' }), 0]], [[{ done: true, heard: '', silent: true, reply: "I didn't hear anything." }, 0]]],
    steps: steps(`${speak} await page.until('the answer', () => page.screen().main === '一块石头。'); await page.until('free', idle); await page.wait(450); ${speak} await page.until('nothing heard', () => page.screen().main === '没有听到声音。\\n点一下再试一次。');`) });
  assert.equal(askedAs(r).length, 2);
});

test('glasses: the tip for someone new stands on the last page only, is not read out, and goes when the answer is changed', async () => {
  const r = await runPage({ store: '', asks: [[[Q1, 0], [done('A rock.'), 0]], [[{ ...Q1, again: 'shorter' }, 0], [done('Rock.', { again: 'shorter' }), 0]], [[{ ...Q1, turn: 't2' }, 0], [done(LONG, { turn: 't2' }), 0]]],
    steps: `async (page) => { const idle = ${idle}; await page.until('the guide', () => page.drawn().some((t) => t.includes('Your first question')));
      ${speak} await page.until('the answer', () => page.screen().main === 'A rock.\\n\\nThat is all it takes: tap, speak, tap. Ask "what can you do?" to see more.'); await page.until('free', idle);
      if (/That is all/.test(document.getElementById('say').textContent)) throw new Error('read out');
      page.menu(1); await page.until('shorter, without the tip', () => page.screen().main === 'Rock.'); await page.until('free', idle); await page.wait(450);
      ${speak} await page.until('the long answer', () => page.screen().bottom.startsWith('1/')); await page.until('free', idle);
      if (page.screen().main.includes('Tip')) throw new Error('a tip on the first page'); }` });
  assert.equal(askedAs(r).length, 3);
});

test('glasses: a new conversation, said out loud, leaves no old answer to swipe back to; a refused question leaves the answer', async () => {
  const fresh = { done: true, heard: 'new conversation', reply: 'New conversation.', tool: { kind: 'touch', do: 'new', lang: 'en', lines: ['Your last question and its answer are gone.'] } };
  await runPage({ asks: [FIRST_ASK, [[fresh, 0]]], steps: steps(`${answered1} ${speak} await page.until('the tool', () => !document.getElementById('tool-row').hidden); await page.until('free', idle);
    page.doubleTap(); await page.until('home', () => page.drawn().at(-1).endsWith('Tap to talk.')); page.swipeUp(); await page.wait(100);
    if (page.drawn().at(-1).includes('A rock.')) throw new Error('the old answer came back');`) });
  await runPage({ asks: [FIRST_ASK, [[{ done: true, heard: '', reply: 'Only encrypted.', refused: true }, 0]]], steps: steps(`${answered1} ${speak} await page.until('refused', () => page.screen().main.startsWith('Only encrypted.')); await page.until('free', idle);
    page.swipeUp(); await page.until('the answer is back', () => page.screen().main === 'A rock.');`) });
});

test('glasses: with a paused talk behind it, swipes turn the pages of an answer, and on the first screen they bring the talk back', async () => {
  await runPage({ asks: [[[{ done: true, heard: 'open my talk', reply: 'Update', tool: MY_TALK }, 0]], [[Q1, 0], [done(LONG), 0]]],
    steps: steps(`${speak} await page.until('the talk', () => page.drawn().at(-1).startsWith('Update')); await page.until('free', idle); await page.wait(450);
      for (let i = 0; i < 6 && !/Welcome everyone/.test(page.drawn().at(-1)); i++) { page.tap(); await page.wait(60); }
      page.doubleTap(); await page.until('paused', () => page.drawn().at(-1).includes('Paused'));
      for (let i = 0; i < 6 && !page.drawn().at(-1).includes('> Leave it for now'); i++) { page.swipeDown(); await page.wait(60); }
      page.tap(); await page.until('home', () => page.drawn().at(-1).includes('Talk paused.')); await page.wait(60);
      page.swipeDown(); await page.until('the talk is back', () => page.drawn().at(-1).startsWith('Paused')); await page.wait(60);
      for (let i = 0; i < 6 && !page.drawn().at(-1).includes('> Leave it for now'); i++) { page.swipeDown(); await page.wait(60); }
      page.tap(); await page.until('home', () => page.drawn().at(-1).includes('Talk paused.')); await page.wait(60);
      ${speak} await page.until('the answer', () => page.screen().bottom.startsWith('1/')); await page.until('free', idle);
      page.swipeDown(); await page.until('page 2', () => page.screen().bottom.startsWith('2/'));
      page.swipeUp(); await page.until('page 1', () => page.screen().bottom.startsWith('1/'));`) });
});

// ---- holding the touchpad, taking the glasses off, and the first steps ---------------------
const HELD = 'Listening...\nLet go to send.';
test('glasses: holding the touchpad talks and letting go sends, once, also when a tap comes with letting go', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.hold(); await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.'));
      page.audio([1, 2, 3]); await page.wait(450); page.letGo(); page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.'))); await page.wait(50); page.tap(); await page.wait(50);
    },
  });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-audio')).map((f) => f.body), [[1, 2, 3]]);
  assert.deepEqual(mic(r), [true, false]);
  assert.deepEqual(drawn(r).slice(1), [HELD, 'Thinking...', 'Q: what is two plus two\n\nFour.']);
});

test('glasses: letting go before the microphone is on sends nothing, leaves it off, and says how to do it', async () => {
  const r = await runPage({
    holdMic: true,
    steps: async (page) => {
      page.hold(); await page.until('the start', () => page.calls('audioControl').length > 0);
      page.letGo(); await page.wait(30); page.releaseMic(); await page.wait(80);
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0);
  assert.equal(mic(r).at(-1), false); assert.equal(drawn(r).at(-1), 'That was too short.\nHold the touchpad, speak, then let go.\nOr tap, speak, and tap again.');
});

test('glasses: a hold during a recording that a tap began does not end it, and leaving during a hold sends nothing', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.')); await page.wait(1600);
      page.hold(); page.letGo(); await page.wait(60);
      if (page.calls('audioControl').length !== 1) throw new Error('the hold touched the microphone');
      page.foregroundExit(); await page.wait(30); page.foregroundEnter();
      page.hold(); await page.until('listening again', () => page.drawn().includes('Listening...\nLet go to send.'));
      page.foregroundExit(); await page.wait(30); page.letGo(); await page.wait(60);
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0); assert.deepEqual(mic(r), [true, false, true, false]);
});

test('glasses: a hold longer than the time for speaking is sent at the limit, and letting go afterwards does nothing', async () => {
  const r = await runPage({
    listenMs: 200,
    steps: async (page) => {
      page.hold(); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
      page.letGo(); await page.wait(80);
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1); assert.deepEqual(mic(r), [true, false]);
});

for (const [how, status] of [['taken off', { isWearing: false }], ['put in the case', { isWearing: true, isInCase: true }], ['out of reach', { isWearing: true, connectType: 'disconnected' }]]) {
  test(`glasses: ${how}, a recording is stopped and thrown away`, async () => {
    const steps = `async (page) => {
      page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\\nTap to send.'));
      page.audio([1, 2, 3]); page.glassesAre(${JSON.stringify(status)}); await page.until('stopped', () => page.drawn().at(-1) === 'Recording stopped.\\nTap to talk.'); await page.wait(50);
    }`;
    const r = await runPage({ steps });
    assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0); assert.deepEqual(mic(r), [true, false]);
  });
}

test('glasses that do not tell whether they are worn never stop a recording by that', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.glassesAre({ batteryLevel: 50 }); page.glassesAre({ isWearing: false, batteryLevel: 49 }); page.glassesAre({ sn: 'ring', connectType: 'disconnected' }); page.audio([1]); await page.wait(50); page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
});

test('glasses: the first start guides a first question, remembers only that, and tells the computer how far it got', async () => {
  const steps = async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1]); page.tap();
    await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.'))); await page.wait(50);
  };
  const r = await runPage({ store: '', steps });
  assert.match(drawn(r)[0], /^Local AI ready\.\nYour first question:/); assert.match(drawn(r).at(-1), /Four\.\n\nThat is all it takes/);
  const saved = r.calls.filter((c) => c.method === 'setLocalStorage').map((c) => JSON.stringify(c.data)).join();
  assert.match(saved, /asked/); assert.doesNotMatch(saved, /two plus two|Four/);
  assert.equal(r.elements.say.textContent, 'Q: what is two plus two\n\nFour.', 'the tip is not read out');
  assert.deepEqual(r.fetches.filter((f) => f.route === 'do/seen').map((f) => { const { page, ...rest } = JSON.parse(f.body); assert.match(page, /^[a-z0-9]{4,16}$/); return rest; }), [{ glasses: 'glasses', asked: '' }, { glasses: 'glasses', asked: 'answered' }]);
  const again = await runPage({ store: '{"asked":true,"tips":{}}', steps });
  assert.equal(drawn(again)[0], 'Local AI ready.\nTap to talk.'); assert.match(drawn(again).at(-1), /Tip: hold the touchpad/);
});

test('glasses: a second hold straight after one let go too soon still ends when it is let go', async () => {
  const r = await runPage({
    micStarts: [{ hold: true }, { hold: true }], offDelayMs: 60,
    steps: async (page) => {
      page.hold(); await page.until('the start', () => page.calls('audioControl').length > 0);
      page.letGo(); await page.wait(120); page.releaseStart(0); await page.wait(10); page.hold(); await page.wait(150); page.releaseStart(1); await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.'));
      page.audio([1, 2]); await page.wait(450); page.letGo(); await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(mic(r).at(-1), false); assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
});

test("glasses: tap, then hold is Even's menu: that hold never starts the microphone, and the menu stops a recording", async () => {
  const r = await runPage({
    steps: async (page) => {
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
      page.hold(); await page.until('stopped', () => page.drawn().at(-1) === 'Recording stopped.\nTap to talk.');
      page.letGo(); await page.wait(1600);
      page.hold(); await page.until('listening', () => page.drawn().at(-1) === 'Listening...\nLet go to send.');
      page.foregroundEnter(); await page.until('stopped', () => page.drawn().at(-1) === 'Recording stopped.\nTap to talk.'); page.letGo(); await page.wait(450);
      page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.tap(); await page.until('the answer', () => page.drawn().at(-1).includes('Four.'));
      page.hold(); await page.wait(80); page.letGo(); await page.wait(50);
    },
  });
  assert.deepEqual(mic(r), [true, false, true, false, true, false]); assert.match(drawn(r).at(-1), /Four\./);
});

test('glasses: a status that does not say whether they are worn, or that is about the ring, stops nothing', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.')); page.audio([1]);
      page.glassesAre({ batteryLevel: 49 }); page.glassesAre({ connectType: undefined, batteryLevel: 48 }); page.glassesAre({ sn: 'ring', isWearing: false, connectType: 'disconnected' }); await page.wait(80); page.tap();
      await page.until('the answer', () => page.drawn().some((t) => t.includes('Four.')));
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 1);
});

test('glasses that are off do not listen at the first touch, only when it is repeated', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false }); page.hold(); await page.wait(60); page.letGo(); await page.wait(450);
      if (page.calls('audioControl').length) throw new Error('it listened');
      if (!/not being worn/.test(page.drawn().at(-1))) throw new Error('nothing was said: ' + page.drawn().at(-1));
      page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.')); page.foregroundExit(); await page.wait(50);
    },
  });
  assert.deepEqual(mic(r), [true, false]);
});

test('glasses: a question the computer refused is not "nothing heard", and one that never arrived is not reported as arrived', async () => {
  const steps = async (page) => {
    for (let i = 0; i < 2; i++) { const n = page.drawn().length; page.tap(); await page.until('listening', () => page.drawn().slice(n).some((t) => t.startsWith('Listening'))); page.audio([1]); page.tap(); await page.until('the end', () => /Tap to try again/.test(page.drawn().at(-1))); await page.wait(20); }
  };
  const asked = (r) => r.fetches.filter((f) => f.route === 'do/seen').map((f) => JSON.parse(f.body).asked);
  const refused = await runPage({ store: '', answer: { heard: '', reply: 'It needs an encrypted connection.', refused: true }, steps });
  assert.deepEqual(asked(refused), ['']); assert.equal(drawn(refused).at(-1), 'It needs an encrypted connection.\nTap to try again.');
  assert.deepEqual(asked(await runPage({ ask: 'refuse', steps })), ['']);
});

test('glasses: a hold let go straight after "Listening..." is not sent as silence: it says that it was too short', async () => {
  const r = await runPage({
    steps: async (page) => {
      page.hold(); await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.')); page.audio([1]); page.letGo(); await page.wait(100);
    },
  });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask')).length, 0); assert.deepEqual(mic(r), [true, false]); assert.match(drawn(r).at(-1), /^That was too short/);
});

test('glasses: a hold in which nothing was heard says how to hold, not to tap', async () => {
  const r = await runPage({
    answer: { heard: '', reply: "I didn't hear anything." },
    steps: async (page) => {
      page.hold(); await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.')); page.audio([1]); await page.wait(450); page.letGo();
      await page.until('the answer', () => page.drawn().at(-1).startsWith("I didn't hear"));
    },
  });
  assert.equal(drawn(r).at(-1), "I didn't hear anything.\nHold the touchpad, speak, then let go.");
});

test('sending after a pause: while the touchpad is held, only letting go sends', async () => {
  const r = await runPage({ hear: [{ text: 'what is two', auto: true, done: true }], steps: async (page) => {
    page.hold();
    await page.until('listening', () => page.drawn().includes('Listening...\nLet go to send.'));
    page.audio([1, 2]); await page.until('the words', () => page.drawn().includes('Listening...\nLet go to send.\n\nwhat is two'));
    await page.wait(500);
  } });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
});

test('listening along: with the standard speech model no sound leaves the page before the question is sent', async () => {
  const r = await runPage({ hear: [{ off: true }], steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().includes('Listening...\nTap to send.'));
    page.audio([1, 2, 3, 4]); await page.wait(700);
    page.foregroundExit(); await page.wait(50);
  } });
  assert.deepEqual(r.fetches.filter((f) => /^(hear|ask-audio)/.test(f.route)).map((f) => f.body), [[]], 'asked once, without any sound');
});

test('tools: a timer that rings takes the display from captions, which are off and say why afterwards', async () => {
  const r = await withCaptions(async (page) => {
    const captions = page.opts.tool; page.opts.tool = { kind: 'timer', do: 'start', seconds: 2, label: '', lang: 'en' }; window.askText('timer'); await page.shows('Tap: pause');
    page.opts.tool = captions; window.askText('start captions'); await page.shows('Tap: start'); page.tap(); await page.shows('MIC ON');
    await page.shows("Time's up"); page.tap(); await page.shows('A timer rang');
  });
  assert.deepEqual(mic(r), [true, false]);
});

test('sending after a pause: a tap that comes just after it was meant to send, and does not stop the answer', async () => {
  const r = await runPage({ hear: [{ text: 'what is', auto: true, done: true }], asks: [[[Q1, 50], [{ answer: 'The moon' }, 600], [done('The moon is a rock.'), 900]]], steps: `async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening')); page.audio([1, 2]);
    await page.until('sent', () => page.asked().length); page.tap();
    await page.until('the end', () => page.screen().main === 'The moon is a rock.');
  }` });
  assert.deepEqual(r.stopped ?? [], []); assert.deepEqual(mic(r), [true, false]);
});

test('listening along: many words show their end, and the display keeps its three parts', async () => {
  const long = [Array.from({ length: 80 }, (_, i) => `wonderful${i}`).join(' '), '明天早上的会议改到下午'.repeat(20) + '三点'];
  const r = await runPage({ hear: long.map((text) => ({ text })), steps: async (page) => {
    page.tap(); await page.until('listening', () => page.drawn().at(-1).startsWith('Listening'));
    const rebuilt = page.calls('rebuildPageContainer').length;
    page.audio([1, 2]); await page.until('the end of it', () => page.screen().main.endsWith('wonderful79'));
    page.audio([3, 4]); await page.until('the end of the Chinese', () => page.screen().main.endsWith('三点'));
    if (page.calls('rebuildPageContainer').length !== rebuilt) throw new Error('the layout changed');
  } });
  assert.match(drawn(r).at(-1), /^Listening\.\.\.\nTap to send\.\n\n\.\.\./);
});

// ---- touches while a tool is open, and Even's menu, which opens with a tap and then a hold ----
const TIMER = (seconds) => ({ kind: 'timer', do: 'start', seconds, label: 'tea', lang: 'en' });
const CLOUD_TALK = { ...TALK, online: 'OpenAI' };
/** Opens the tool of the scenario; what follows is the scenario. */
const opened = (then) => `async (page) => {
  const last = () => page.drawn().at(-1), sent = (what) => page.sent(what);
  const listens = () => page.calls('audioControl').at(-1)?.data.isOpen === true;
  await page.until('ready', () => page.drawn().some((t) => t.includes('Tap to talk')));
  await askText('open it'); await page.wait(50);
  await (${then})(page, { last, sent, listens });
}`;

test("glasses: Even's menu over the listening interpreter switches the microphone off, and nothing it heard is sent", async () => {
  for (const menu of ['hold', 'foregroundEnter']) {
    const steps = opened(`async (page, { last, sent, listens }) => {
      page.tap(); await page.until('listening', () => /Listening/.test(last())); page.audio([1, 2, 3]);
      page.${menu}(); await page.until('the microphone off', () => !listens()); await page.wait(50);
      if (!/microphone went off/.test(last())) throw new Error('it says: ' + last());
      if (sent('interpret-hear')) throw new Error('it was sent');
    }`);
    assert.deepEqual(mic(await runPage({ tool: TALK, steps })), [true, false], menu);
  }
});

test('glasses taken off while the interpreter listens: it says that the microphone went off, stays open, and the next tap is a turn', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, listens }) => {
    page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening', () => /Listening/.test(last())); page.audio([1, 2, 3]);
    page.glassesAre({ isWearing: false }); await page.until('the microphone off', () => !listens() && /microphone went off/.test(last()));
    if (!/taken off/.test(document.getElementById('st').textContent)) throw new Error('the phone says: ' + document.getElementById('st').textContent);
    page.glassesAre({ isWearing: true }); page.tap(); await page.until('listening again', () => listens() && /Tap: translate/.test(last()));
  }) });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio') || f.route.includes('interpret-hear')).length, 0);
});

test('glasses: holding while the interpreter is open is a turn there, not a question; a short one is not sent', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, sent, listens }) => {
    page.hold(); await page.until('listening', () => /Listening[^]*Let go: translate/.test(last())); page.audio([1, 2, 3]); page.letGo(); await page.wait(50);
    if (listens() || sent('interpret-hear') || !/too short/.test(last())) throw new Error('after a short hold: ' + last());
    page.hold(); await page.until('listening again', () => /Let go: translate/.test(last())); page.audio([4, 5, 6]); await page.wait(450); page.letGo(); page.tap();
    await page.until('the turn', () => sent('interpret-hear') === 1); await page.wait(50);
    if (document.getElementById('tool-row').hidden) throw new Error('the interpreter was closed');
  }) });
  assert.deepEqual(r.fetches.filter((f) => f.route.includes('interpret-hear')).map((f) => f.body), [[4, 5, 6]]);
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0); assert.deepEqual(mic(r), [true, false, true, false]);
});

test("glasses: a hold is never the yes to a cloud service, and the phone's Talk button is a turn of the interpreter", async () => {
  const no = await runPage({ tool: CLOUD_TALK, steps: opened(async (page, { last }) => {
    page.hold(); await page.wait(100); page.letGo(); document.getElementById('b').onclick(); await page.wait(100);
    if (!/sent to\nOpenAI/.test(last())) throw new Error('it says: ' + last());
  }) });
  assert.deepEqual(mic(no), []);
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, sent }) => {
    document.getElementById('b').onclick(); await page.until('listening', () => /Tap: translate/.test(last())); page.audio([1]);
    document.getElementById('b').onclick(); await page.until('the turn', () => sent('interpret-hear') === 1);
  }) });
  assert.equal(r.fetches.filter((f) => f.route.startsWith('ask-audio')).length, 0);
  // a list has no use for them: they ask a question, as ever, and tick nothing
  await runPage({ tool: LIST, steps: opened(async (page, { last }) => { document.getElementById('b').onclick(); await page.until('listening', () => last() === 'Listening...\nTap to send.'); if (page.drawn().some((t) => /1\/3/.test(t))) throw new Error('ticked'); }) });
});

test("glasses: a hold straight after a tap takes back what the tap did: the timer runs on, a yes is asked again, a turn is not sent", async () => {
  await runPage({ tool: TIMER(300), steps: opened(async (page, { last }) => {
    page.tap(); await page.until('paused', () => /^Tea {2}\(paused\)/.test(last())); page.hold(); await page.until('running', () => /^Tea\n[^]*Tap: pause/.test(last())); page.letGo();
  }) });
  await runPage({ tool: CLOUD_TALK, steps: opened(async (page, { last }) => {
    page.tap(); await page.until('the yes', () => /Tap, let one/.test(last())); page.hold(); await page.until('asked again', () => /sent to\nOpenAI/.test(last()));
  }) });
  const steps = (menu) => opened(`async (page, { last, sent, listens }) => {
    page.tap(); await page.until('listening', () => /Listening/.test(last())); page.audio([1, 2, 3]); page.tap(); await page.wait(300);
    if (listens() || sent('interpret-hear')) throw new Error('the microphone goes off at once, and the words wait a moment');
    if (${menu}) { page.hold(); await page.wait(1700); if (sent('interpret-hear') || !/microphone went off/.test(last())) throw new Error('it says: ' + last()); }
    else await page.until('the turn', () => sent('interpret-hear') === 1);
  }`);
  await runPage({ tool: TALK, steps: steps(true) }); await runPage({ tool: TALK, steps: steps(false) });
});

test("tools: what else a tap did is taken back for Even's menu: a tick, a quiz answer, a stopped alarm, a kept note", async () => {
  const drawn = [], posts = []; let t = 1e6, menu;
  const tools = makeTools({ draw: (s) => drawn.push(s), now: () => t, sure: () => new Promise((r) => { menu = () => { r(false); tools.untap(); }; }),
    post: async (name) => { posts.push(name); return { ok: true }; } });
  const settle = () => new Promise((r) => { setTimeout(r, 0); });
  tools.take(LIST); tools.tap(); assert.match(drawn.at(-1), /1\/3/); tools.untap(); assert.match(drawn.at(-1), /0\/3[^]*> \[ {2}\] milk/);
  tools.tap(); tools.down(); tools.untap(); assert.match(drawn.at(-1), /1\/3/, 'only straight after the tap');
  tools.take({ kind: 'quiz', lang: 'en', title: 'Q', questions: [{ ask: 'One?', choices: ['a', 'b'], right: 0 }] }); tools.tap(); assert.match(drawn.at(-1), /Right!/); tools.untap(); assert.match(drawn.at(-1), /> A\. a/);
  tools.take(TIMER(5)); t += 6000; tools.tick(); assert.match(drawn.at(-1), /Time's up/); tools.tap(); tools.untap(); tools.tick(); assert.equal(tools.open, 'timer'); assert.match(drawn.at(-1), /Time's up/);
  tools.tap();
  const note = (what) => ({ kind: 'kept', do: what, id: 'n1', text: 'the car is on level 3', items: [{ id: 'n1', text: 'the car is on level 3', at: t }], lang: 'en' });
  tools.take(note('forget')); t += 1000; tools.tap(); await settle(); assert.deepEqual(posts, [], 'a note is deleted only when no hold has followed');
  menu(); await settle(); assert.deepEqual(posts, []); assert.match(drawn.at(-1), /Forget this\?/);
  tools.take(note('keep')); t += 1000; tools.tap(); await settle(); assert.deepEqual(posts, ['kept-yes']); menu(); await settle(); assert.deepEqual(posts, ['kept-yes', 'kept-no']); assert.match(drawn.at(-1), /Not kept/);
});

test('glasses: a timer that rings while the app is away stays on the display, and what it covered does not say "Listening"', async () => {
  const r = await runPage({ tool: TIMER(2), steps: opened(async (page, { last }) => {
    page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); page.tap(); await page.until('listening', () => last().startsWith('Listening'));
    page.foregroundExit(); await page.until('the alarm', () => last().includes("Time's up!")); page.foregroundEnter(); await page.wait(100);
    if (!last().includes("Time's up!")) throw new Error('covered by: ' + last());
    page.tap(); await page.until('what was there before', () => last() === 'Recording stopped.\nTap to talk.');
  }) });
  assert.equal(r.elements.st.textContent, 'Recording stopped. Tap to talk.');
});

test('glasses that are not worn: the interpreter does not listen at the first tap, the phone says why, and other tools are not in the way', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, listens }) => {
    page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false }); page.tap(); await page.wait(100);
    if (listens() || !/^The glasses are not being worn/.test(last())) throw new Error('it says: ' + last());
    page.tap(); await page.until('listening', () => listens() && /Listening/.test(last()));
  }) });
  assert.deepEqual(mic(r), [true]);
  // the large letters cover the phone's status line
  const seen = await runPage({ tool: TALK, steps: async (page) => {
    const made = [], make = document.createElement; document.createElement = () => { const e = make(); made.push(e); return e; };
    await page.until('ready', () => page.drawn().length > 0); await askText('open it'); await page.wait(50);
    page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false }); made.find((e) => e.id === 'sheet-talk').onclick(); await page.wait(50);
    document.getElementById('found').textContent = made.filter((e) => !e.hidden && /not being worn/.test(e.textContent)).map((e) => e.id).join();
  } });
  assert.equal(seen.elements.found.textContent, 'sheet-note'); assert.deepEqual(mic(seen), []);
  await runPage({ tool: LIST, steps: opened(async (page, { last }) => { page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false }); page.tap(); await page.until('a tick', () => /1\/3/.test(last())); }) });
});

test('glasses: a screen of a tool that is still on its way does not cover "Listening...", nor what comes after it', async () => {
  const HELP = { kind: 'touch', do: 'hold', lang: 'en', lines: Array.from({ length: 30 }, (_, i) => 'Line number ' + i + ' of what is held.') };
  const swiped = (then) => opened(`async (page, { last, sent }) => {
    await page.until('the pages', () => last().includes('1/')); page.swipeDown(); page.swipeDown(); page.swipeDown(); ${then}
  }`);
  const r = await runPage({ tool: HELP, drawDelayMs: 150, steps: swiped("page.tap(); await page.wait(700);") });
  assert.equal(drawn(r).at(-1), 'Listening...\nTap to send.'); assert.deepEqual(r.overtook, [], 'it waits for the older screen');
  const off = await runPage({ tool: HELP, drawDelayMs: 150, steps: swiped("page.tap(); await page.wait(60); page.doubleTap(); await page.wait(700);") });
  assert.equal(drawn(off).at(-1), 'Recording stopped.\nTap to talk.');
  const typedOne = await runPage({ tool: HELP, drawDelayMs: 150, steps: swiped("page.opts.tool = null; askText('why'); await page.wait(900);") });
  assert.match(drawn(typedOne).at(-1), /Four\./); assert.ok(!drawn(typedOne).slice(drawn(typedOne).lastIndexOf('Thinking...')).some((s) => /Line number/.test(s)));
  assert.deepEqual(typedOne.overtook, []); assert.ok(!drawn(typedOne).some((s) => /4\/\d/.test(s)), 'a page nobody waits for any more is not drawn');
});

test('phone: an example ends the interpreter and is asked; the box says that typing translates, and only while it does', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page) => {
    const $ = (id) => document.getElementById(id), box = () => $('q').placeholder + ' | ' + $('s').textContent;
    if (box() !== 'Say something in Spanish | Translate') throw new Error('the box says: ' + box());
    page.opts.tool = null; await window.tryIt('Set a timer for five minutes');
    if (box() !== 'Type a question | Ask' || !$('tool-row').hidden) throw new Error('afterwards: ' + box());
  }) });
  assert.deepEqual(r.fetches.filter((f) => f.route.startsWith('ask-text')).map((f) => JSON.parse(f.body).text), ['open it', 'Set a timer for five minutes']);
  assert.equal(r.fetches.filter((f) => f.route.includes('interpret-say')).length, 0);
  assert.match(fs.readFileSync(path.join(here, '..', 'glasses', 'look.js'), 'utf8'), /window\.tryIt\(text\)/);
});

test('a picture chosen while the interpreter is open takes its large letters away; forgetting the picture brings both back', async () => {
  const drawn = []; let sheet, mic = false, t = 1e6;
  const tools = makeTools({ now: () => t, draw: (s) => drawn.push(s), sheet: (what) => { sheet = what; }, shrink: async () => 'data:,', hear: async () => { mic = true; return true; }, deaf: () => { mic = false; },
    get: async (name) => (name.startsWith('photo-read') ? { lines: ['A menu'] } : {}), post: async () => ({ id: 7 }) });
  const settle = () => new Promise((r) => { setTimeout(r, 5); });
  tools.take(TALK); assert.equal(sheet.text, 'Hola'); tools.tap(); await settle(); assert.ok(mic);
  tools.take({ kind: 'photo', do: 'send', file: {} }); await settle();
  assert.match(drawn.at(-1), /A menu/); assert.equal(sheet, null, 'no buttons that do nothing'); assert.equal(mic, false);
  tools.tick(); assert.equal(sheet, null); tools.close();
  assert.equal(tools.open, 'interpreter'); assert.match(drawn.at(-1), /Spanish > English/); assert.equal(sheet.text, 'Hola'); assert.equal(sheet.on, undefined);
  // also when a timer rang over the picture meanwhile
  tools.take(TIMER(5)); tools.take(TALK); tools.take({ kind: 'photo', do: 'send', file: {} }); await settle(); t += 6000; tools.tick(); assert.equal(tools.open, 'timer');
  tools.tap(); assert.equal(tools.open, 'photo'); tools.close(); assert.equal(tools.open, 'interpreter'); assert.equal(sheet.text, 'Hola');
  tools.close(); assert.equal(tools.open, '', 'and nothing is left under it');
  tools.take(TALK); tools.take({ kind: 'photo', do: 'send', file: {} }); await settle(); tools.away(); assert.equal(sheet, null); assert.equal(tools.open, '');
});

test('a timer that rings only covers the interpreter for a moment: typing still goes there, and a hold does not end it', async () => {
  let t = 1e6, sheet; const posts = [], tools = makeTools({ draw() {}, now: () => t, sheet: (what) => { sheet = what; }, post: async (name, body) => { posts.push(body.text); return { text: 'Hola', parts: [] }; } });
  tools.take(TIMER(5)); tools.take(TALK); t += 6000; tools.tick(); assert.equal(tools.open, 'timer');
  assert.ok(sheet, 'its large letters stay'); assert.equal(tools.hold(), true); assert.equal(tools.typed('Hello'), true); assert.deepEqual(posts, ['Hello']);
  tools.tap(); assert.equal(tools.open, 'interpreter');
});

test('the tip that a double tap leaves is not shown where a double tap does something else', async () => {
  const about = () => ({ mandarin: false }), load = async () => '{"asked":true,"tips":{"hold":-1,"timer":-1,"help":-1,"list":-1,"forget":-1}}', A = 'Q: why\n\nBecause.';
  const f = makeFirst({ load, about }); await f.start();
  assert.equal(f.answered(A, { heard: 'why', picture: true }), A);
  const own = 'Double tap: forget the picture.'; assert.equal(f.answered(own, { heard: 'why' }), own);
  for (let i = 0; i < 2; i++) assert.match(f.answered(A, { heard: 'why' }), /double tap on an answer to leave/, 'leaving it out did not count as shown');
  assert.match(html, /answered\(text, \{[^}]*picture: pictured \}\)/);
});

test('the interpreter says "Listening..." in Chinese too: that is the word the answers about the microphone name', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const drawn = [], tools = makeTools({ draw: (s) => drawn.push(s), hear: async () => true });
    tools.take({ ...TALK, lang }); tools.tap(); await new Promise((r) => { setTimeout(r, 0); });
    assert.match(drawn.at(-1), /\nListening\.\.\.\n/, lang);
  }
});

/** Tools with a wait that the check ends itself: answer(false) is a hold of Even's menu. */
function waiting(more = {}) {
  const drawn = [], posts = [], seen = {}; let answer;
  const tools = makeTools({ draw: (s) => drawn.push(s), sheet: (what) => { seen.sheet = what; }, hear: async () => true, deaf() {}, now: () => seen.t, sure: () => new Promise((r) => { answer = r; }),
    post: async (name) => { posts.push(name); return { ok: true }; }, ...more });
  seen.t = 1e6;
  return { tools, posts, seen, last: () => drawn.at(-1), answer: async (ok) => { answer(ok); await new Promise((r) => { setTimeout(r, 5); }); }, settle: () => new Promise((r) => { setTimeout(r, 5); }) };
}
const NOTE = (what, more = {}) => ({ kind: 'kept', do: what, id: 'n1', text: 'the car is on level 3', items: [{ id: 'n1', text: 'the car is on level 3', at: 1e6 }], lang: 'en', ...more });

test("glasses: a swipe between the tap and the hold of Even's menu leaves nothing waiting: the next tap works", async () => {
  await runPage({ tool: TALK, steps: opened(async (page, { last, sent, listens }) => {
    page.tap(); await page.until('listening', () => /Listening/.test(last())); page.audio([1, 2, 3]); page.tap(); await page.wait(200); page.swipeDown(); await page.wait(200); page.hold(); page.letGo();
    await page.until('taken back', () => /microphone went off/.test(last())); if (sent('interpret-hear')) throw new Error('it was sent');
    await page.wait(500); page.tap(); await page.until('listening again', () => listens() && /Listening/.test(last()));
  }) });
  await runPage({ tool: NOTE('forget'), steps: opened(async (page, { last, sent }) => {
    await page.wait(650); page.tap(); await page.until('busy', () => /One moment/.test(last())); page.swipeDown(); await page.wait(200); page.hold(); page.letGo();
    await page.until('asked again', () => /Tap: forget/.test(last())); if (sent('kept-forget')) throw new Error('it was sent');
  }) });
  // the same after a tap that stopped a timer ringing over the interpreter
  const { tools, posts, seen, last, answer, settle } = waiting();
  tools.take(TIMER(5)); tools.take(TALK); tools.tap(); await settle(); tools.tap(); assert.match(last(), /Reading the words/);
  seen.t += 6000; tools.tick(); tools.tap(); assert.equal(tools.open, 'interpreter'); tools.untap(); await answer(false); tools.tick(); assert.match(last(), /Time's up/);
  tools.tap(); assert.match(last(), /microphone went off/); assert.deepEqual(posts, []);
});

test("glasses: a timer that rings while the microphone is going off is not covered by 'Recording stopped'", async () => {
  const pages = [];
  for (const [away, says] of [['page.hold()', 'Recording stopped'], ['page.foregroundExit(); page.foregroundEnter()', 'Recording stopped'], ['page.glassesAre({ isWearing: true }); page.glassesAre({ isWearing: false })', 'taken off'],
    ['page.doubleTap()', '']]) {
    const steps = opened(`async (page, { last }) => {
      page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); await page.wait(1000); page.tap(); await page.until('listening', () => last().startsWith('Listening'));
      ${away}; await page.until('the alarm', () => last().includes("Time's up!")); await page.wait(1800);
      if (!last().includes("Time's up!")) throw new Error('covered by: ' + last());
      if (!document.getElementById('st').textContent.includes(${JSON.stringify(says)})) throw new Error('the phone says: ' + document.getElementById('st').textContent);
      page.tap(); await page.until('what was there before', () => last() === 'Recording stopped.\\nTap to talk.');
    }`);
    pages.push(runPage({ tool: TIMER(2), offDelayMs: 2500, steps }));
  }
  // the hold itself begins the recording, and the menu or a short hold ends it
  for (const [ends, says] of [['page.foregroundEnter()', 'Recording stopped'], ['page.letGo()', 'too short']]) {
    pages.push(runPage({ tool: TIMER(2), offDelayMs: 2500, steps: opened(`async (page, { last }) => {
      page.doubleTap(); await page.until('the first screen', () => last().endsWith('Tap to talk.')); await page.wait(1000); page.hold(); await page.until('listening', () => last().startsWith('Listening'));
      ${ends}; await page.until('the alarm', () => last().includes("Time's up!")); await page.wait(1800);
      if (!last().includes("Time's up!")) throw new Error('covered by: ' + last());
      if (!document.getElementById('st').textContent.includes('${says}')) throw new Error('the phone says: ' + document.getElementById('st').textContent);
    }`) }));
  }
  await Promise.all(pages);
});

test("phone: the status line says that the interpreter listens, and no longer what stopped it before", async () => {
  await runPage({ tool: TALK, steps: opened(async (page, { last, listens }) => {
    const st = () => document.getElementById('st').textContent, on = () => page.until('listening', () => listens() && /Listening/.test(last()) && st() === 'Listening.');
    page.glassesAre({ isWearing: true }); page.tap(); await on();
    page.glassesAre({ isWearing: false }); await page.until('why it stopped', () => !listens() && /taken off/.test(st()));
    page.tap(); await page.until('not worn', () => /not being worn/.test(st())); page.tap(); await on();
    page.foregroundExit(); await page.until('nothing old', () => st() === 'Ready.');
  }) });
});

test("tools: a double tap while 'forget' or 'ask the AI' still waits calls it off", async () => {
  const { tools, posts, seen, last, answer } = waiting();
  tools.take(NOTE('forget')); seen.t += 1000; tools.tap(); assert.match(last(), /One moment/); tools.close(); assert.match(last(), /It stays kept/);
  await answer(true); assert.deepEqual(posts, []); assert.match(last(), /It stays kept/); assert.equal(tools.open, 'kept'); tools.close(); assert.equal(tools.open, '');
  tools.take(NOTE('show', { ask: 'where is the car' })); seen.t += 1000; tools.tap(); tools.close(); await answer(true); assert.deepEqual(posts, []);
  // once it has been sent, a double tap only closes
  tools.take(NOTE('forget')); seen.t += 1000; tools.tap(); await answer(true); assert.deepEqual(posts, ['kept-forget']); assert.match(last(), /Forgotten/);
  // and a timer that a tap paused and a double tap closed does not come back with a hold
  tools.take(TIMER(300)); tools.tap(); tools.close(); tools.untap(); assert.equal(tools.note, '');
});

test("tools: Even's menu after 'ask the AI', a page of help or a language takes that tap back too", async () => {
  const asked = [], { tools, posts, seen, last, answer, settle } = waiting({ ask: (text) => asked.push(text) });
  tools.take(NOTE('show', { ask: 'where is the car' })); const before = last(); seen.t += 1000; tools.tap(); await settle(); assert.match(last(), /One moment/); assert.deepEqual(posts, []);
  tools.untap(); await answer(false); assert.equal(last(), before); assert.deepEqual([...posts, ...asked], []);
  tools.tap(); await answer(true); assert.deepEqual([...posts, ...asked], ['kept-ask', 'where is the car']);
  tools.take({ kind: 'touch', do: 'help', lang: 'en', items: [{ say: 'Quiz me', about: 'a quiz', lines: ['Say quiz me about rivers.'] }] }); const list = last();
  tools.tap(); assert.match(last(), /about rivers/); tools.untap(); assert.equal(last(), list);
  tools.take({ ...TALK, do: 'choose', languages: [TALK.them, { ...TALK.them, code: 'fr', name: 'French' }] }); tools.down(); const choice = last(); assert.match(choice, /> French/);
  tools.tap(); assert.match(last(), /French > English/); tools.untap(); assert.equal(last(), choice); tools.tap(); assert.match(last(), /French > English/);
});

test('glasses: a hold in the middle of a turn that a tap began does not end it', async () => {
  const r = await runPage({ tool: TALK, steps: opened(async (page, { last, sent, listens }) => {
    page.tap(); await page.until('listening', () => /Tap: translate/.test(last())); page.audio([1]); await page.wait(1600); page.hold(); await page.wait(450); page.letGo(); await page.wait(50);
    if (!listens() || sent('interpret-hear') || !/Tap: translate/.test(last())) throw new Error('it says: ' + last());
  }) });
  assert.deepEqual(mic(r), [true]);
});
