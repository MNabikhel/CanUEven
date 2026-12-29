// A stand-in for the locked box: runs an app from glassapps/ in this process with a clock that the
// check moves, and says what a wearer would see. Every screen is measured as it is drawn.
import './engine.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { ICON_NAMES } from '../../glasses/paint.js';
import { whatFits } from '../../glassapps/hears.mjs';
import { parts } from '../../glassapps/spoken.mjs';
import { wrap, widthOf, timeText, LINE_WIDTH, nextLine } from '../../glasses/text.js';

export const INCLUDED = new URL('../../glassapps/included/', import.meta.url);
export const aboutOf = (id) => JSON.parse(fs.readFileSync(new URL(`${id}/about.json`, INCLUDED), 'utf8'));
export const codeOf = (id) => fs.readFileSync(new URL(`${id}/app.js`, INCLUDED), 'utf8');

/** Does it for each, a few at a time. With 30 real boxes at once Node.js 24 can stand still for good, and a check with 12 may have done so on a Mac; CanUEven itself never has more than a handful. */
export async function aFewAtATime(list, does, most = 4) {
  const left = [...list.entries()];
  await Promise.all(Array.from({ length: most }, async () => { while (left.length) { const [i, x] = left.shift(); await does(x, i); } }));
}

/** The clocks of another place, until the function it gives is called. The zone is put back by its name: with TZ only taken away, Windows stays in the other place, and the checks after it are an hour off. */
export function clocksOf(place) {
  const own = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
  process.env.TZ = place; return () => { process.env.TZ = own; };
}

/** inside: names from the app's own code to look at ("understand"). */
export function open(id, { lang = 'en', at = new Date(2026, 11, 22, 17, 0), kept = {}, says = [], use = null, ask = null, inside = [], hour12 = false } = {}) {
  let now = +at, app = null, screen = null, home = null;
  const drawn = [], { uses } = aboutOf(id);
  const hints = [], reminders = [], used = [], heard = [...says];
  // setTimeout goes by the check's clock: what is due runs when the check lets time pass
  let timers = [], timer = 0;
  const later = (f, ms = 0) => { timers.push({ id: timer += 1, at: now + Math.max(100, ms), f }); return timer; }, never = (id) => { timers = timers.filter((t) => t.id !== id); };
  const pass = (ms) => { const end = now + ms; for (;;) { const t = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!t) break; never(t.id); now = t.at; t.f(); } now = end; };
  const context = vm.createContext({ app: (a) => { app = a; }, setTimeout: later, clearTimeout: never, console, Date });
  vm.runInContext(`${codeOf(id)}\n;globalThis.inside = { ${inside.join(', ')} };`, context, { filename: `${id}/app.js` });
  const g = {
    lang, now: () => new Date(now), time: (t) => { assert.ok(Number.isFinite(+t), `${id}: a time that is none`); return timeText(+t, { hour12 }); },
    home(text, until = null, then = []) { for (const x of then) assert.ok(widthOf(x.text) <= 40 && +x.until > +until, `${id}: a line for later that would be refused: ${x.text}`); if (text === null) { home = null; return; } assert.ok(typeof text === 'string' && text && widthOf(text) <= 40 && (until === null || +until > now), `${id}: a line for the first screen that would be refused: ${text}`); home = { text, until, ...(then.length ? { then: [...then].map((x) => ({ ...x })) } : {}) }; },
    show({ top = 'name', body = '', bottom = 'Double tap: close' }) {
      const lines = (Array.isArray(body) ? body : String(body).split('\n')).flatMap((l) => (widthOf(l) <= LINE_WIDTH ? [l] : wrap(l, LINE_WIDTH, 9)));
      const text = [top, ...lines, bottom].join('\n');
      assert.ok(!/undefined|NaN|\[object|\{\w\}|null/.test(text), `${id}: ${text}`);
      assert.ok(lines.length <= 7, `${id}: ${lines.length} lines\n${text}`);
      for (const l of [top, bottom]) assert.ok(widthOf(l) <= LINE_WIDTH, `${id}: too wide (${widthOf(l)}): ${l}`);
      screen = { top, lines, bottom, text };
    },
    /** The picture is held to what bridge/glasses/paint.js and the glasses can take; the words are what a check reads. A check
     *  draws thousands of them, so what is wrong is put into words only when something is, and the copy is unpacked when it is looked at. */
    draw({ shapes, bottom, words }) {
      const copy = JSON.stringify(shapes), size = copy.length, whole = (v, s) => { if (!v) assert.fail(`${id}: ${JSON.stringify(s)}`); }; let count = 0, unpacked = null;
      const all = (list) => { for (const s of list) { count += 1; if (s.group) all(s.group); for (const v of Object.values(s)) if (typeof v === 'number') whole(Number.isFinite(v), s); else if (Array.isArray(v) && v !== s.group) whole(v.every(Number.isFinite), s); if (s.text !== undefined) { assert.equal(typeof s.text, 'string'); assert.ok(s.size >= 18, `${id}: too small to read: ${s.text}`); assert.ok(!/undefined|NaN|\[object|\{\w\}|null/.test(s.text), `${id}: ${s.text}`); } if (s.icon) assert.ok(ICON_NAMES.includes(s.icon), `${id}: ${s.icon}`); } };
      all(shapes); assert.ok(count > 0 && count <= 600 && size < 60000, `${id}: ${count} shapes, ${size} characters`);
      g.show({ top: words.split('\n')[0], body: words.split('\n').slice(1), bottom }); Object.defineProperty(screen, 'shapes', { enumerable: true, get: () => (unpacked ??= JSON.parse(copy)) }); drawn.push(screen);
    },
    parts: (said) => { const p = parts(said, now); return { ...p, times: p.times.map((t) => new Date(t)) }; },
    listen: async (hint) => { hints.push(hint ?? ''); return heard.shift() ?? ''; },
    ask: async (t) => { if (!ask) throw new Error('no model here'); return ask(t); },
    async has(connector) { assert.ok(uses.some((u) => u.connector === connector), `${id} did not name ${connector}`); return Boolean(use); },
    async use(connector, tool, args) {
      assert.ok(uses.some((u) => u.connector === connector && u.tools.includes(tool)), `${id} did not name ${connector}.${tool}`);
      used.push({ connector, tool, args });
      if (!use) throw Object.assign(new Error('No calendar is connected.'), { code: 'not-connected' });
      return use(tool, args, now);
    },
    save(key, value) { kept[key] = JSON.parse(JSON.stringify(value)); },
    load: (key, otherwise = null) => (kept[key] === undefined || kept[key] === null ? otherwise : structuredClone(kept[key])),
    remind(when, text) {
      if (when === null) { reminders.length = 0; return; }
      assert.ok(+when > now && +when < now + 30 * 86400000 && text.length <= 120 && reminders.every((r) => Math.abs(r.when - when) >= 60000) && reminders.length < 10, `${id}: a reminder that would be refused: ${new Date(+when)} ${text}`);
      reminders.push({ when: +when, text });
    },
  };
  const does = async (what) => { await app[what]?.(g); await new Promise(setImmediate); return screen; };
  return {
    kept, drawn, hints, reminders, used, get home() { return nextLine(home, now); }, inside: context.inside, get text() { return screen.text; }, get screen() { return screen; }, get now() { return now; },
    async said(words, found) { const r = await app.said(g, words, found); await new Promise(setImmediate); return r; },
    start: () => does('start'), tap: () => does('tap'), up: () => does('up'), down: () => does('down'), say: (t) => { heard.push(t); return does('tap'); },
    /** Lets time pass; the app is asked to draw once a second at the end of it. */
    async wait(minutes) { pass(minutes * 60000); await does('tick'); return screen; },
    async many(what, n) { for (let i = 0; i < n; i += 1) { pass(1000); await does(what); } return screen; },
  };
}

/** A sentence said while the app is not open, as glassapps/runner.mjs does it: null when no line of its about.json fits, or
 *  { found, mine, text, screen, kept, reminders, home }. mine: false when the app says it is not for it; kept: what it keeps after it. */
export async function hears(id, text, { lang = /\p{Script=Han}/u.test(text) ? 'zh' : 'en', kept = {}, script, ...more } = {}) {
  const f = await whatFits(text, { ...aboutOf(id), included: true }, { script });
  if (!f) return null;
  const a = open(id, { lang, kept: structuredClone(kept), ...more }), mine = await a.said(f.words, f.found) !== false && Boolean(a.screen);
  assert.ok(!a.used.length && !a.hints.length, `${id}: in said nobody can be asked`);
  if (mine) assert.ok(a.screen.shapes, `${id}: said draws a picture`);
  return { found: f.found, mine, text: a.screen?.text ?? '', screen: a.screen, kept: mine && !f.found.ask ? a.kept : kept, reminders: a.reminders, home: a.home };
}
