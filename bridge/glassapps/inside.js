// The part of the locked box that runs inside it, before the app's own code (box-worker.mjs reads
// this file as text). It gives the app its "g" and the few ordinary things the engine lacks. It is
// as untrusted as the app: the app can change everything here, and gains nothing by it, because
// every rule and limit is kept on the other side of host(), which takes and gives only text.
(function (host) {
  'use strict';
  delete globalThis.SharedArrayBuffer;     // nothing here is shared, and its memory is counted another way
  const str = JSON.stringify, parse = JSON.parse, Real = Date;
  const waiting = new Map(), timers = new Map(), ours = new WeakSet();
  let parts = null, last = 0, skew = 0;
  const failure = ({ message, code }) => { const e = new Error(message); e.code = code; ours.add(e); return e; };
  /** What went wrong, as plain text whatever was thrown. */
  const told = (e) => {
    try {
      const own = typeof e === 'object' && e !== null, stack = own ? String(e.stack || '') : '';
      return str({ message: String(own && 'message' in e ? (e.name && e.name !== 'Error' && !ours.has(e) ? e.name + ': ' : '') + e.message : e).slice(0, 400), code: own ? String(e.code || '').slice(0, 40) : '', ours: own && ours.has(e), stack: stack.slice(0, 2000) });
    } catch (_) { return str({ message: 'The app failed.', code: '', ours: false, stack: '' }); }
  };
  const ask = (op, value) => { const r = host(op, str(value === undefined ? null : value)); return r ? parse(r) : undefined; };
  const sure = (op, value) => { const r = ask(op, value); if (r && r.error) throw failure(r.error); return r ? r.value : undefined; };
  const call = (op, args) => new Promise((yes, no) => {
    const id = ++last, r = ask('call', { id, op, args });
    if (r && r.error) no(failure(r.error)); else waiting.set(id, { yes, no });
  });

  // ---- the time -------------------------------------------------------------------------
  function When(...a) {
    if (!new.target) return new Real(Real.now() + skew).toString();
    return Reflect.construct(Real, a.length ? a : [Real.now() + skew], new.target);
  }
  When.prototype = Real.prototype; When.now = () => Real.now() + skew; When.parse = Real.parse; When.UTC = Real.UTC;
  const hide = (o, k, value) => Object.defineProperty(o, k, { value, writable: true, configurable: true, enumerable: false });
  hide(Real.prototype, 'constructor', When); hide(globalThis, 'Date', When);
  /** A Date that also counts as a number: g.now() + 60000 adds a minute, and it is kept as a number. */
  const now = () => {
    const d = new When();
    hide(d, Symbol.toPrimitive, (hint) => (hint === 'string' ? d.toString() : d.getTime()));
    hide(d, 'toJSON', () => d.getTime());
    return d;
  };
  const ms = (v) => (v === undefined ? When.now() : v instanceof Real ? v.getTime() : typeof v === 'string' ? new Real(v).getTime() : Number(v));
  const format = (kind, locale, options, args) => sure('format', { kind, locale, options, args });
  const isDate = (kind) => kind === 'DateTimeFormat';
  const maker = (kind) => function Format(locale, options) {
    const args = (list) => list.map((v) => (isDate(kind) ? ms(v) : typeof v === 'bigint' ? Number(v) : v));
    const it = {
      format: (...v) => format(kind, locale, options, isDate(kind) && !v.length ? [ms()] : args(v)),
      formatToParts: (...v) => sure('format', { kind, locale, options, args: isDate(kind) && !v.length ? [ms()] : args(v), parts: true }),
      select: (n) => format(kind, locale, options, [Number(n)]),
      resolvedOptions: () => sure('format', { kind, locale, options, resolved: true }),
    };
    return it;
  };
  const Intl = {};
  for (const kind of ['DateTimeFormat', 'NumberFormat', 'RelativeTimeFormat', 'ListFormat', 'PluralRules']) Intl[kind] = maker(kind);
  hide(globalThis, 'Intl', Intl);
  const some = (o, names) => o && names.some((k) => o[k] !== undefined);
  const DAY = ['weekday', 'year', 'month', 'day', 'dateStyle'], TIME = ['hour', 'minute', 'second', 'timeStyle', 'dayPeriod', 'fractionalSecondDigits'];
  const day = { year: 'numeric', month: 'numeric', day: 'numeric' }, time = { hour: 'numeric', minute: '2-digit', second: '2-digit' };
  hide(Real.prototype, 'toLocaleDateString', function (l, o) { return format('DateTimeFormat', l, some(o, [...DAY, ...TIME]) ? o : { ...day, ...o }, [this.getTime()]); });
  hide(Real.prototype, 'toLocaleTimeString', function (l, o) { return format('DateTimeFormat', l, some(o, [...DAY, ...TIME]) ? o : { ...time, ...o }, [this.getTime()]); });
  hide(Real.prototype, 'toLocaleString', function (l, o) { return format('DateTimeFormat', l, some(o, [...DAY, ...TIME]) ? o : { ...day, ...time, ...o }, [this.getTime()]); });
  hide(Number.prototype, 'toLocaleString', function (l, o) { return format('NumberFormat', l, o, [Number(this)]); });

  // ---- ordinary things the engine has not -------------------------------------------------
  const later = (again) => (fn, wait, ...args) => {
    const id = ++last;
    if (typeof fn !== 'function') throw new TypeError('setTimeout needs a function.');
    sure('timer', { id, ms: Number(wait) || 0, again });
    timers.set(id, { fn, args, again });
    return id;
  };
  const stop = (id) => { if (timers.delete(id)) ask('untimer', id); };
  hide(globalThis, 'setTimeout', later(false)); hide(globalThis, 'setInterval', later(true));
  hide(globalThis, 'clearTimeout', stop); hide(globalThis, 'clearInterval', stop);
  const line = (v) => { try { return typeof v === 'string' ? v : v instanceof Error ? String(v) : str(v) ?? String(v); } catch (_) { return String(v); } };
  const log = (...v) => { ask('log', v.map(line).join(' ').slice(0, 500)); };
  hide(globalThis, 'console', { log, info: log, warn: log, error: log, debug: log });
  if (typeof globalThis.structuredClone !== 'function') hide(globalThis, 'structuredClone', (v) => parse(str(v)));
  if (typeof globalThis.queueMicrotask !== 'function') hide(globalThis, 'queueMicrotask', (fn) => { Promise.resolve().then(fn); });

  // ---- what an app works with ----------------------------------------------------------------
  const text = (v) => (v === undefined || v === null ? '' : typeof v === 'object' && !(v instanceof Real) && !Array.isArray(v) && typeof v.text === 'string' ? v.text : String(v));
  const g = Object.freeze({
    show(s) {
      const it = typeof s === 'object' && s !== null && !Array.isArray(s) ? s : { body: s };
      // cut here too: a screen of a million lines is not worth carrying over
      const body = Array.isArray(it.body) ? it.body.slice(0, 200).map((v) => text(v).slice(0, 2000)) : text(it.body).slice(0, 8000).split('\n');
      sure('show', { top: it.top === undefined || it.top === null ? null : text(it.top).slice(0, 300), body, bottom: it.bottom === undefined || it.bottom === null ? null : text(it.bottom).slice(0, 300) });
    },
    ask: (q) => call('ask', { text: text(q) }),
    listen: (hint) => call('listen', { hint: text(hint).slice(0, 300) }),
    use: (connector, tool, args) => call('use', { connector: text(connector), tool: text(tool), args: args === undefined ? {} : args }),
    save(key, value) { sure('save', { key: String(key), value: value === undefined ? null : value }); },
    load(key, otherwise = null) { const r = ask('load', String(key)); return r ? r.value : otherwise; },
    now,
    get lang() { return LANG; },
    remind(when, what) { return sure('remind', when === null || when === undefined ? null : { at: ms(when), text: text(what) }); },
    close() { ask('close'); },
  });
  const LANG = ask('lang').value;
  hide(globalThis, 'app', (it) => {
    const made = typeof it === 'function' ? it(g) : it;
    if (typeof made !== 'object' || made === null) throw new Error('app() needs an object with start(g) and the touches: app({ start(g) { ... }, tap(g) { ... } }).');
    parts = made;
    ask('has', ['start', 'tap', 'up', 'down', 'tick'].filter((k) => typeof made[k] === 'function'));
  });

  const run = (what, fn) => {
    try {
      const r = fn();
      if (r && typeof r.then === 'function') r.then(() => { ask('settled', what); }, (e) => { host('failed', str({ what, error: parse(told(e)) })); });
      else ask('settled', what);
    } catch (e) { host('failed', str({ what, error: parse(told(e)) })); }
  };
  /** What the outside calls: an event, an answer, a timer. */
  return (kind, json) => {
    const m = parse(json);
    if (kind === 'skew') { skew = m; return; }
    if (kind === 'event') { if (parts && typeof parts[m] === 'function') run(m, () => parts[m](g)); return; }
    if (kind === 'answer') { const w = waiting.get(m.id); waiting.delete(m.id); if (w) { if (m.error) w.no(failure(m.error)); else w.yes(m.value); } return; }
    if (kind === 'timer') { const t = timers.get(m); if (!t) return; if (!t.again) timers.delete(m); run('timer', () => t.fn(...t.args)); }
  };
})
