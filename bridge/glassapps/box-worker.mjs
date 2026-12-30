// The locked box: one app in an engine of its own (QuickJS, in WebAssembly), in a thread of its
// own. The app's code can only reach what "host" below offers, and that takes and gives nothing
// but text. The limits are kept here, where the app cannot change them:
//   - working time: the engine stops the app's code when a turn takes too long. Some of the
//     engine's own functions cannot be stopped that way; for those box.mjs ends this thread;
//   - memory: an app is told that it has 16 MB. The engine with everything in it has 32: when it needs more, the app's
//     code is stopped as it is for time, and the box ends. In the middle of something it can reach 48 MB, and no more;
//   - calls: so many at once, and so many in ten minutes. Refusals are made here, without a
//     message to the rest of CanUEven, so an app that keeps asking keeps only itself busy;
//   - only the newest screen of a turn is passed on, and what was kept only once a turn.
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import { newQuickJSWASMModuleFromVariant, newVariant } from 'quickjs-emscripten-core';
import { checkShapes, wordsIn, fewWords } from './picture.mjs';
import { parts, find } from './spoken.mjs';
import { timeText } from '../glasses/text.js';
import engine from '@jitl/quickjs-wasmfile-release-sync';

const { code, lang, hour12, kept, trial, said, limits: L } = workerData;
const tell = (m) => parentPort.postMessage(m);
const clock = () => performance.now();
const real = () => Date.now() + skew;
let skew = workerData.limits?.skew ?? 0;   // a trial run does not wait: it moves the clock. A check starts it at a set time.

// ---- limits ------------------------------------------------------------------------------
const LONG = L.windowMs, used = { ask: [], use: [], choices: [], has: [], listen: [], remind: [] }, open = new Map();   // open: id -> op
const no = (message, code) => ({ error: { message, code } });
function mayCall(op) {
  const atOnce = [...open.values()].filter((o) => o === op).length;
  if (atOnce >= L.atOnce[op]) return `g.${op} is still busy with the one before. Wait for it with await.`;
  const t = clock(), list = used[op].filter((x) => t - x < LONG);
  used[op] = list;
  if (list.length >= L.often[op]) return `The app used g.${op} too often. It works again in some minutes.`;
  list.push(t);
  return '';
}

// ---- what the app can reach ----------------------------------------------------------------
const store = new Map(Object.entries(kept ?? {}).map(([k, v]) => [k, JSON.stringify(v)]));
let screen, changed = null, asked = [], timers = new Map(), closing = false, has = [], logged = 0, homes = 0;
const formats = new Map();
const plainSpaces = (s) => (typeof s === 'string' ? s.replace(/[\u00a0\u2009\u202f]/g, ' ') : s);
const sizeOf = (s) => Buffer.byteLength(s);

const DRAWS = /\bg\.draw\s*\(/.test(code);
// A box for one sentence (said): the app is not open, so nobody is there to be asked anything, and nothing runs after it.
const NOT_NOW = 'That does not work in said(g, words, found): the app is not open.';
const OPS = {
  lang: () => ({ value: lang }),
  // a Chinese screen has 上午 and 下午, not AM and PM
  time: (ms) => (Number.isFinite(ms) ? { value: lang !== 'en' && hour12 ? `${new Date(ms).getHours() < 12 ? '上午' : '下午'}${timeText(ms, { hour12, short: true })}` : timeText(ms, { hour12, short: false }) } : no('g.time needs a moment: g.time(g.now()).', 'failed')),
  parts: ({ said, past }) => ({ value: parts(said, real(), past) }),
  find: ({ said, names }) => ({ value: find(said, names) }),
  home(h) {
    if (h === null || !String(h.text).trim()) { asked.push({ t: 'home', none: true }); return { value: true }; }
    const lines = [h, ...(Array.isArray(h.then) ? h.then.slice(0, 12) : [])].map((l) => ({ text: String(l?.text ?? '').trim().slice(0, 200), until: l?.until === null ? 0 : Number(l?.until) }));
    if (lines.some((l) => !Number.isFinite(l.until))) return no('The end is not a moment: g.home("until 15:12", g.now() + 600000).', 'limit');
    if (++homes > 300) return no('The app used g.home too often.', 'limit');
    asked.push({ t: 'home', lines: lines.filter((l) => l.text) });
    return { value: true };
  },
  has: (names) => { has = Array.isArray(names) ? names.map(String).slice(0, 6) : []; },
  show(s) {
    const it = { top: s.top === null ? null : String(s.top), body: (Array.isArray(s.body) ? s.body : []).slice(0, 200).map(String), bottom: s.bottom === null ? null : String(s.bottom) }, shapes = DRAWS ? fewWords(it) : null;
    screen = shapes ? { shapes, odd: [], words: [it.top, ...it.body].filter((l) => l?.trim()).join('\n'), mute: false, bottom: it.bottom } : it;
  },
  draw(s) {
    let p;
    try { p = checkShapes(s.shapes); } catch (e) { return no(e.message, 'limit'); }
    const said = s.words === null ? '' : String(s.words).trim();
    screen = { shapes: p.shapes, odd: p.odd, words: said || wordsIn(p.shapes).join('\n').slice(0, 1000), mute: !said, bottom: s.bottom === null ? null : String(s.bottom) };
    return null;
  },
  close() { if (said) return no(NOT_NOW, 'not-now'); closing = true; return null; },
  log(line) { if (logged++ < 200) asked.push({ t: 'log', line: String(line).slice(0, 500) }); },
  notMine() { asked.push({ t: 'notMine' }); },
  sentence(text) { asked.push({ t: 'sentence', text: String(text).slice(0, 1000) }); },
  settled(what) { asked.push({ t: 'settled', what: String(what).slice(0, 10) }); },
  failed({ what, error }) { asked.push({ t: 'failed', what: String(what).slice(0, 10), ...problem(error) }); },
  load(key) { return store.has(key) ? { value: JSON.parse(store.get(key)) } : null; },
  save({ key, value }) {
    const text = JSON.stringify(value);
    key = String(key);
    if (!key || key.length > 200) return no('g.save needs a short name first: g.save("name", value).', 'limit');
    if (!store.has(key) && store.size >= L.keys) return no(`An app can keep ${L.keys} things at most.`, 'limit');
    let size = sizeOf(key) + sizeOf(text);
    for (const [k, v] of store) if (k !== key) size += sizeOf(k) + sizeOf(v);
    if (size > L.storage) return no(`An app can keep ${L.storage / 1024} KB at most.`, 'limit');
    if (store.get(key) === text) return null;
    store.set(key, text);
    (changed ??= new Map()).set(key, text);
    return null;
  },
  timer({ id, ms, again }) {
    if (timers.size >= L.timers) return no(`An app can have ${L.timers} timers at most.`, 'limit');
    ms = Math.max(L.timerMs, Math.min(Number(ms) || 0, 24 * 3600000));
    timers.set(Number(id), { at: real() + ms, every: again ? ms : 0 });
    return null;
  },
  untimer(id) { timers.delete(Number(id)); },
  remind(r) {
    if (r === null) { asked.push({ t: 'remind', none: true }); return { value: true }; }
    const at = Number(r.at), text = String(r.text).trim();
    if (!Number.isFinite(at)) return no('g.remind needs a time first: g.remind(new Date(...), "text").', 'limit');
    if (!text) return no('g.remind needs a text to show.', 'limit');
    if (at < real() - 60000) return no('That time is already over. For tomorrow, add a day: when.setDate(when.getDate() + 1).', 'limit');
    if (at - real() > L.remindMs) return no('A reminder can be 30 days ahead at most.', 'limit');
    const why = mayCall('remind');
    if (why) return no(why, 'limit');
    asked.push({ t: 'remind', at, text: text.slice(0, 500) });
    return { value: true };
  },
  call({ id, op, args }) {
    if (!Object.hasOwn(L.atOnce, op) || op === 'remind') return no('There is no such call.', 'failed');
    if (said) return no(NOT_NOW, 'not-now');
    if (op === 'ask' && !args.text.trim()) return no('g.ask needs a question.', 'failed');
    if (op === 'ask' && args.text.length > L.question) return no(`g.ask takes ${L.question} characters at most.`, 'limit');
    if (JSON.stringify(args).length > L.args) return no('That is too much to send at once.', 'limit');
    const why = mayCall(op);
    if (why) return no(why, 'limit');
    open.set(Number(id), op);
    asked.push({ t: 'call', id: Number(id), op, args });
    return null;
  },
  format({ kind, locale, options, args = [], parts, resolved }) {
    if (!['DateTimeFormat', 'NumberFormat', 'RelativeTimeFormat', 'ListFormat', 'PluralRules'].includes(kind)) return no('There is no such format.', 'failed');
    try {
      const where = typeof locale === 'string' || (Array.isArray(locale) && locale.length) ? locale : lang === 'en' ? undefined : lang === 'zh' ? 'zh-CN' : 'zh-TW';
      // a time of day is written as the phone does it, unless the app says how
      if (kind === 'DateTimeFormat' && typeof hour12 === 'boolean' && (options?.hour !== undefined || options?.timeStyle !== undefined) && options.hour12 === undefined && options.hourCycle === undefined) options = { ...options, hour12 };
      const key = JSON.stringify([kind, where, options]);
      if (!formats.has(key)) { if (formats.size >= 40) formats.clear(); formats.set(key, new Intl[kind](where, options ?? undefined)); }
      const f = formats.get(key);
      if (resolved) return { value: f.resolvedOptions() };
      if (kind === 'PluralRules') return { value: f.select(args[0]) };
      return { value: parts ? f.formatToParts(...args).map((p) => ({ ...p, value: plainSpaces(p.value) })) : plainSpaces(f.format(...args)) };
    } catch (e) { return no(e.message, 'failed'); }
  },
};
/** What failed, with the line of the app's own code it was in (0: not known). */
function problem(error) {
  const e = error && typeof error === 'object' ? error : {}, stack = String(e.stack ?? '');
  return { message: String(e.message ?? 'The app failed.').slice(0, 400), code: String(e.code ?? '').slice(0, 40), ours: e.ours === true, line: Number(stack.match(/app\.js:(\d+)/)?.[1] || 0) };
}

// ---- the engine ----------------------------------------------------------------------------
// The engine's own limit (setMemoryLimit) counts how many pieces there are, not how big they are: this build does not see
// their size. It only refuses a single piece that is too big. What holds is the memory it is given here. The engine itself
// takes 5 MB of it, the apps that come with CanUEven up to 1.5 MB more, and what an app has let go of can stay for a while:
// up to 21 MB in all were seen in an app that keeps to every other limit.
const PAGE = 65536, room = 2 * L.memory, memory = new WebAssembly.Memory({ initial: room / PAGE, maximum: 3 * L.memory / PAGE });
const tooFull = () => memory.buffer.byteLength > room;                     // it only grows when the room is used up
const quick = await newQuickJSWASMModuleFromVariant(newVariant(engine, { wasmMemory: memory }));
const runtime = quick.newRuntime();
runtime.setMemoryLimit(L.memory);
runtime.setMaxStackSize(L.stack);
let until = 0, late = false;
runtime.setInterruptHandler(() => { if (clock() < until && !tooFull()) return false; late = true; return true; });
const vm = runtime.newContext();

const MOST_TEXT = 1 << 20;
const host = vm.newFunction('host', (op, json) => {
  // Lengths are looked at before anything is copied out of the box.
  if (vm.typeof(op) !== 'string' || vm.typeof(json) !== 'string') return vm.undefined;
  const long = vm.getProp(json, 'length'), n = vm.getNumber(long);
  long.dispose();
  const name = vm.getString(op);
  if (!Object.hasOwn(OPS, name)) return vm.undefined;
  let r;
  if (n > MOST_TEXT) r = no('That is too much at once.', 'limit');
  else {
    try { r = OPS[name](JSON.parse(vm.getString(json))); } catch { r = no('That could not be used.', 'failed'); }
  }
  return r ? vm.newString(JSON.stringify(r)) : vm.undefined;
});

/** One turn of the app's code, with all the promises that are ready after it. */
let turnMs = 0;
function turn(budget, fn) {
  const t = clock();
  until = t + budget; late = false;
  try {
    const r = fn();
    if (tooFull()) late = true;                                            // the app may have caught it: it is over all the same
    if (r?.error) { const e = late ? null : vm.dump(r.error); r.error.dispose(); if (!late) asked.push({ t: 'failed', what: 'code', ...problem(typeof e === 'object' && e ? { ...e, message: `${e.name && e.name !== 'Error' ? `${e.name}: ` : ''}${e.message}` } : { message: String(e) }) }); } else r?.value?.dispose();
    while (!late && runtime.hasPendingJob()) {
      const jobs = runtime.executePendingJobs(200);
      if (jobs.error) { jobs.error.dispose(); if (!late) continue; }
      if (clock() > until || tooFull()) late = true;
    }
  } catch (e) { if (!tooFull()) { tell({ t: 'broken', message: String(e?.message ?? e).slice(0, 200) }); process.exit(1); } }   // the engine itself gave up: nothing in it can be trusted to go on
  turnMs = clock() - t;
  const full = tooFull();
  if (full) asked = asked.filter((m) => m.t !== 'failed');                 // what then failed in the app is not its own mistake: the end says why
  if (closing) { asked = asked.filter((m) => m.t === 'remind' || m.t === 'home' || m.t === 'log'); }
  // All of a turn goes out as one message, and what is kept is first in it: whoever sees the new screen and closes the app at once
  // loses nothing of what it stands for, a reminder or the line on the first screen neither.
  const all = [...(changed ? [{ t: 'save', changed }] : []), ...(screen !== undefined ? [{ t: 'show', screen }] : []), ...asked,
    ...(full ? [{ t: 'memory' }] : [...(late ? [{ t: 'late' }] : []), ...(closing ? [{ t: 'close' }] : [])])];
  changed = null; screen = undefined; asked = [];
  if (all.length) tell({ t: 'turn', all });
  if (full) process.exit(1);                                               // memory once taken is not given back: only a new box has room again
  return !late;
}
let inside;
const send = (kind, value) => turn(L.turnMs, () => {
  const k = vm.newString(kind), v = vm.newString(JSON.stringify(value));
  try { return vm.callFunction(inside, vm.undefined, k, v); } finally { k.dispose(); v.dispose(); }
});

// ---- timers: one real timer for the next one that is due ---------------------------------------
let ringing = null, notBefore = 0, seen = real(), ran = clock();
/** The computer's clock can be set back: the timers move back with it, or they would stand still for as long as the jump.
 *  The jump is what the clock did beyond the time that really went by: a quiet while does not hide it. */
function caughtUp() {
  const at = real(), t = clock(), by = (at - seen) - (t - ran);
  seen = at; ran = t;
  if (by < -2000) for (const each of timers.values()) each.at += by;
}
function due(at) {
  const ready = [...timers].filter(([, t]) => t.at <= at).sort((a, b) => a[1].at - b[1].at)[0];
  if (!ready) return false;
  const [id, t] = ready;
  if (t.every) t.at = Math.max(t.at + t.every, at - t.every); else timers.delete(id);
  send('timer', id);
  return true;
}
function wind() {
  clearTimeout(ringing);
  caughtUp();
  if (trial || said || !timers.size || paused) return;
  const next = Math.min(...[...timers.values()].map((t) => t.at));
  ringing = setTimeout(() => { caughtUp(); if (due(real())) notBefore = clock() + turnMs * 4; wind(); }, Math.max(1, next - seen, notBefore - clock()));   // busy code rests four times as long as it worked
}
let paused = false;

// ---- what the rest of CanUEven sends ------------------------------------------------------------
parentPort.on('message', (m) => {
  caughtUp();                                                              // before anything new is timed
  if (m.t === 'event') send('event', m.name);
  else if (m.t === 'said') send('said', { words: m.words, found: m.found });
  else if (m.t === 'answer') { if (open.delete(m.id)) send('answer', { id: m.id, value: m.value, error: m.error }); }
  else if (m.t === 'pause') paused = m.on;
  else if (m.t === 'wait') {               // a trial: the time goes by at once, second by second
    for (let left = m.ms; left > 0; left -= 1000) {
      const step = Math.min(1000, left);
      skew += step; send('skew', skew);
      for (let i = 0; i < 20 && due(real()); i++);
      if (step === 1000) send('event', 'tick');
    }
  }
  wind();
  tell({ t: 'done', id: m.id, turn: m.turn, ms: turnMs });
});

// ---- start: our own part, then the app's code -----------------------------------------------------
until = clock() + 10000;
const read = vm.unwrapResult(vm.evalCode(fs.readFileSync(new URL('./inside.js', import.meta.url), 'utf8'), 'inside.js'));
inside = vm.unwrapResult(vm.callFunction(read, vm.undefined, host));
if (skew) send('skew', skew);                                            // before the app's own code reads the time
const began = turn(L.loadMs, () => vm.evalCode(code, 'app.js'));
wind();
tell({ t: 'ready', ok: began, has });
