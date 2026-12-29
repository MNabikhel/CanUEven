// The locked box as the rest of CanUEven sees it: open one for an app, send it touches, hear what
// it wants to show and ask. Each box is a thread of its own (box-worker.mjs). When it does not
// answer in time it is ended from here, whatever it is doing.
import fs from 'node:fs';
import v8 from 'node:v8';
import { Worker } from 'node:worker_threads';
import { hintFor, tidyCode } from './hints.mjs';

// Node.js 24 and newer can stand still for good when threads come and go: a thread waits for the helpers that make its
// code faster, and they wait for the thread to clear its memory. After four of those no box starts or ends any more, and
// CanUEven hangs. Without this kind of speeding up, as in Node.js 22, it does not happen (a check in test/glassapps.test.mjs).
v8.setFlagsFromString('--no-maglev');
v8.setFlagsFromString('--no-concurrent-sparkplug');

// Every box still reads and starts the engine for itself (box-worker.mjs). Node.js recognises the same bytes as long as somebody
// holds them compiled, and does not work them out again. So they are held here from the first box on: a sentence for an app
// takes about a third less time. It is the engine's program only, the same for everyone: a box is given nothing of it, and what an
// app does or keeps in memory is in its own box, as before.
let held;
function holdEngine() {
  if (held !== undefined) return;
  held = null;                             // not there or not readable: the box says so itself, as before
  try { held = new WebAssembly.Module(fs.readFileSync(new URL(import.meta.resolve('@jitl/quickjs-wasmfile-release-sync/wasm')))); } catch { /* then without */ }
}

export const LIMITS = {
  code: 100 * 1024,                        // bytes
  turnMs: 500, loadMs: 1000,               // working time of one turn; of reading the code
  answerMs: 4000, startMs: 15000,          // no sign of the thread for this long: it is ended (starting the engine can be slow)
  memory: 16 * 1024 * 1024, stack: 256 * 1024,
  windowMs: 10 * 60000,
  often: { ask: 30, use: 120, choices: 120, has: 120, listen: 60, remind: 300 }, atOnce: { ask: 3, use: 4, choices: 4, has: 4, listen: 1, remind: Infinity },
  question: 4000, args: 20000,
  storage: 64 * 1024, keys: 100,
  timers: 20, timerMs: 100,
  remindMs: 30 * 24 * 3600000,
};

/** on: show(screen) save(changed) call({ id, op, args }) failed({ what, message, hint, line, ours, code })
 *  settled(what) remind({ at, text } | { none }) home({ lines: [{ text, until }] } | { none }) log(line) close() late() ended(why)
 *  notMine() after said() answered false, sentence({ text }) after it answered one. said: true for a box that takes one sentence and nothing else (api.md, "hears").
 *  ended is called once, when the box is over other than by end(): 'slow', 'broken' or 'memory'. */
export function openBox({ code, lang = 'en', hour12, kept = {}, trial = false, said = false, limits = {}, on = {} }) {
  const L = { ...LIMITS, ...limits };
  code = tidyCode(code);
  holdEngine();
  const worker = new Worker(new URL('./box-worker.mjs', import.meta.url), {
    workerData: { code, lang, hour12, kept, trial, said, limits: { ...L, atOnce: { ...L.atOnce } } },
    env: {}, argv: [], execArgv: [], stdin: false, stdout: true, stderr: true,
    resourceLimits: { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 16, stackSizeMb: 8 },
  });
  worker.unref();
  worker.stdout?.resume(); worker.stderr?.resume();
  let over = false, turns = 0, isReady;
  const ready = new Promise((r) => { isReady = r; }), open = new Map();      // turn -> { resolve, timer }
  function finish(why) {
    if (over) return;
    over = true;
    for (const { resolve, timer } of open.values()) { clearTimeout(timer); resolve({ ok: false, ms: 0 }); }
    open.clear(); isReady({ ok: false, has: [] });
    worker.terminate().catch(() => {});
    if (why) on.ended?.(why);
  }
  /** Answers are waited for so long. This computer may have been busy itself, so what has come in is read first. */
  function watch(key, ms, resolve) {
    const timer = setTimeout(() => setTimeout(() => { if (open.has(key)) finish('slow'); }, 250), ms);
    open.set(key, { resolve, timer });
  }
  const settle = (key, value) => { const o = open.get(key); if (!o) return; open.delete(key); clearTimeout(o.timer); o.resolve(value); };
  watch('ready', L.startMs, isReady);
  worker.on('message', (m) => {
    if (over) return;
    if (m.t === 'ready') settle('ready', { ok: m.ok, has: m.has });
    else if (m.t === 'done') settle(m.turn, { ok: true, ms: m.ms });
    else if (m.t === 'broken') finish('broken');
    else if (m.t === 'show') on.show?.(m.screen);
    else if (m.t === 'save') on.save?.(m.changed);
    else if (m.t === 'failed') on.failed?.({ ...m, hint: m.ours ? '' : hintFor(m.message, code, m.line) });
    else on[m.t]?.(m.t === 'settled' ? m.what : m.t === 'log' ? m.line : m);
  });
  worker.on('error', (e) => finish(e?.code === 'ERR_WORKER_OUT_OF_MEMORY' ? 'memory' : 'broken'));
  worker.on('exit', () => finish('broken'));
  const send = (m, allow = L.answerMs) => new Promise((resolve) => {
    if (over) return resolve({ ok: false, ms: 0 });
    const turn = ++turns;
    watch(turn, allow, resolve);
    worker.postMessage({ ...m, turn });
  });
  return {
    ready,
    get over() { return over; },
    get waiting() { return open.size; },
    /** start, tap, up, down or tick. Resolves when the app has done what it does at once: { ok, ms }. */
    event: (name) => send({ t: 'event', name }),
    /** A sentence for an app that is not open, instead of start. */
    said: (words, found) => send({ t: 'said', words, found }),
    answer: (id, value) => send({ t: 'answer', id, value }),
    refuse: (id, message, code = 'failed') => send({ t: 'answer', id, error: { message: String(message), code: String(code) } }),
    pause: (yes) => send({ t: 'pause', on: Boolean(yes) }),
    wait: (ms) => send({ t: 'wait', ms: Math.min(ms, 10 * 60000) }, 30000),
    end: () => finish(''),
  };
}
