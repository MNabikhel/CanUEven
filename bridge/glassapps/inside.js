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
  const isDate = (kind) => kind === 'DateTimeFormat';
  const format = (kind, locale, options, args) => (isDate(kind) && args.some((v) => v !== v) ? 'Invalid Date' : sure('format', { kind, locale, options, args }));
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
  const early = (v) => { if (v instanceof Promise) throw failure({ message: 'This is still a Promise: write "await" before g.ask(...), g.listen(...) or g.use(...).', code: 'failed' }); return v; };
  const text = (v) => {
    if (early(v) === undefined || v === null) return '';
    if (typeof v !== 'object' || v instanceof Real || Array.isArray(v)) return String(v);
    if (v instanceof Error) return String(v.message);
    const said = ['text', 'title', 'name'].map((k) => v[k]).find((x) => typeof x === 'string');
    return said === undefined ? String(v) : said;
  };
  // the marks of Markdown and HTML that say nothing on a display with one kind of letter
  const plain = (s) => s.replace(/\*\*(\S(?:[^*\n]*\S)?)\*\*/g, '$1').replace(/^#{1,6} (?=\S)/gm, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(?:b|i|u|em|strong|p|div|span|h[1-6])>/gi, '');
  const shown = (v) => plain(text(v));
  const firstOf = (o, names) => { for (const k of names) if (o[k] !== undefined) return o[k]; };
  // a time is kept as a time, and comes back as what g.now() gives
  const keep = (value) => str(value, function (k, v) { return this[k] instanceof Real ? { $time: this[k].getTime() } : early(v); });
  const timeAt = (n) => { const d = now(); d.setTime(n); return d; };
  const back = (v) => {
    if (typeof v !== 'object' || v === null) return v;
    if (typeof v.$time === 'number' && Object.keys(v).length === 1) return timeAt(v.$time);
    for (const k of Object.keys(v)) { const b = back(v[k]); if (b !== v[k]) v[k] = b; }
    return v;
  };
  const own = Object.freeze({
    show(s, more) {
      early(s);
      const asIs = typeof s === 'object' && s !== null && !Array.isArray(s) && !(s instanceof Real) && !(s instanceof Error);
      const it = asIs ? { top: firstOf(s, ['top', 'title', 'header']), body: firstOf(s, ['body', 'text', 'content', 'lines']), bottom: firstOf(s, ['bottom', 'footer', 'hint']) } : more === undefined ? { body: s } : { top: s, body: more };
      // cut here too: a screen of a million lines is not worth carrying over
      const body = Array.isArray(it.body) ? it.body.slice(0, 200).map((v) => shown(v).slice(0, 2000)) : shown(it.body).slice(0, 8000).split('\n');
      sure('show', { top: it.top === undefined || it.top === null ? null : shown(it.top).slice(0, 300), body, bottom: it.bottom === undefined || it.bottom === null ? null : shown(it.bottom).slice(0, 300) });
    },
    draw(s, more) {
      early(s);
      const it = Array.isArray(s) ? { ...more, shapes: s } : s;
      if (typeof it !== 'object' || it === null) throw failure({ message: 'g.draw takes { shapes: [ ... ], bottom, words }.', code: 'failed' });
      const said = (v, most) => (v === undefined || v === null ? null : shown(Array.isArray(v) ? v.map(shown).join('\n') : v).slice(0, most));
      sure('draw', { shapes: it.shapes === undefined ? null : it.shapes, bottom: said(firstOf(it, ['bottom', 'footer', 'hint']), 300), words: said(it.words, 1000) });
    },
    ask: (q) => call('ask', { text: text(q) }),
    listen: (hint) => call('listen', { hint: text(hint).slice(0, 300) }),
    use: (connector, tool, args) => call('use', { connector: text(connector), tool: text(tool), args: args === undefined ? {} : args }),
    choices: (connector, tool, field) => call('choices', { connector: text(connector), tool: text(tool), field: text(field) }),
    has: (connector) => call('has', { connector: text(connector) }),
    save(key, value) { sure('save', { key: String(key), value: value === undefined ? null : parse(keep(value) || 'null') }); },
    load(key, otherwise = null) { const r = ask('load', String(key)); return r ? back(r.value) : otherwise; },
    now,
    get lang() { return LANG; },
    remind(when, what) { return sure('remind', when === null || when === undefined ? null : { at: typeof when === 'number' && when >= 0 && when < 1e11 ? When.now() + when : ms(when), text: text(what) }); },
    time: (when) => sure('time', ms(when)),
    /** What was said, taken apart (spoken.mjs). */
    parts(said, when) { const p = sure('parts', { said: text(said).slice(0, 600), past: when === 'past' }); return { ...p, times: p.times.map(timeAt), day: p.day === null ? null : timeAt(p.day) }; },
    find: (said, list) => sure('find', { said: text(said).slice(0, 600), names: (Array.isArray(list) ? list : []).slice(0, 500).map((n) => text(n).slice(0, 200)) }),
    /** One line for the first screen, for while the app is closed. then: the lines that take its place, each when the one before it is over. */
    home(what, until, then) {
      const line = (t, u) => ({ text: text(t), until: u === undefined || u === null ? null : typeof u === 'number' && u >= 0 && u < 1e11 ? When.now() + u : ms(u) });
      return sure('home', what === null || what === undefined ? null : { ...line(what, until), then: (Array.isArray(then) ? then : []).map((x) => line(x?.text, x?.until)) });
    },
    close() { sure('close'); },
  });
  const g = Object.create(own);             // an app may keep things of its own on g, but g.show stays g.show
  hide(globalThis, 'g', g);
  const LANG = ask('lang').value;
  const ALSO = { start: ['onStart', 'init', 'onOpen'], tap: ['onTap', 'onClick'], up: ['onUp', 'swipeUp', 'onSwipeUp'], down: ['onDown', 'swipeDown', 'onSwipeDown'], tick: ['onTick'], said: [] };
  const names = (o) => { const all = new Set(); for (let p = o; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) if (k !== 'constructor') all.add(k); return [...all]; };
  hide(globalThis, 'app', (it) => {
    const made = typeof it === 'function' ? (/^class\b/.test(Function.prototype.toString.call(it)) ? new it(g) : it(g)) : it;
    if (typeof made !== 'object' || made === null) throw new Error('app() needs an object with start(g) and the touches: app({ start(g) { ... }, tap(g) { ... } }).');
    parts = {};
    for (const k of Object.keys(ALSO)) { const name = [k, ...ALSO[k]].find((n) => typeof made[n] === 'function'); if (name) parts[k] = (...a) => made[name](...a); }
    if (!parts.start) throw failure({ message: 'The app has no start(g). It has: ' + (names(made).slice(0, 12).join(', ') || 'nothing') + '.', code: 'failed' });
    ask('has', Object.keys(parts));
  });

  const run = (what, fn) => {
    try {
      const r = fn();
      // "not mine", the answer of said(g, words, found) to a sentence that is for another app
      const end = (v) => { if (what === 'said' && v === false) ask('notMine'); else if (what === 'said' && typeof v === 'string') ask('sentence', v.slice(0, 1000)); ask('settled', what); };
      if (r && typeof r.then === 'function') r.then(end, (e) => { host('failed', str({ what, error: parse(told(e)) })); });
      else end(r);
    } catch (e) { host('failed', str({ what, error: parse(told(e)) })); }
  };
  /** What the outside calls: an event, an answer, a timer. */
  return (kind, json) => {
    const m = parse(json);
    if (kind === 'skew') { skew = m; return; }
    if (kind === 'said') { run('said', () => (parts && parts.said ? parts.said(g, m.words, m.found) : false)); return; }
    if (kind === 'event') { if (parts && typeof parts[m] === 'function') run(m, () => parts[m](g)); return; }
    if (kind === 'answer') { const w = waiting.get(m.id); waiting.delete(m.id); if (w) { if (m.error) w.no(failure(m.error)); else w.yes(m.value); } return; }
    if (kind === 'timer') { const t = timers.get(m); if (!t) return; if (!t.again) timers.delete(m); run('timer', () => t.fn(...t.args)); }
  };
})
