// A stand-in for the locked box: runs an app from glassapps/ in this process with a clock that the
// check moves, and says what a wearer would see. Every screen is measured as it is drawn.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { wrap, widthOf, LINE_WIDTH } from '../../glasses/text.js';

export const INCLUDED = new URL('../../glassapps/included/', import.meta.url);
export const aboutOf = (id) => JSON.parse(fs.readFileSync(new URL(`${id}/about.json`, INCLUDED), 'utf8'));
export const codeOf = (id) => fs.readFileSync(new URL(`${id}/app.js`, INCLUDED), 'utf8');

/** inside: names from the app's own code to look at ("understand"). */
export function open(id, { lang = 'en', at = new Date(2026, 11, 22, 17, 0), kept = {}, says = [], use = null, inside = [] } = {}) {
  let now = +at, app = null, screen = null;
  const reminders = [], used = [], heard = [...says];
  const context = vm.createContext({ app: (a) => { app = a; }, setTimeout, console, Date });
  vm.runInContext(`${codeOf(id)}\n;globalThis.inside = { ${inside.join(', ')} };`, context, { filename: `${id}/app.js` });
  const g = {
    lang, now: () => new Date(now),
    show({ top = 'name', body = '', bottom = 'Double tap: close' }) {
      const lines = (Array.isArray(body) ? body : String(body).split('\n')).flatMap((l) => (widthOf(l) <= LINE_WIDTH ? [l] : wrap(l, LINE_WIDTH, 9)));
      const text = [top, ...lines, bottom].join('\n');
      assert.ok(!/undefined|NaN|\[object|\{\w\}|null/.test(text), `${id}: ${text}`);
      assert.ok(lines.length <= 7, `${id}: ${lines.length} lines\n${text}`);
      for (const l of [top, bottom]) assert.ok(widthOf(l) <= LINE_WIDTH, `${id}: too wide (${widthOf(l)}): ${l}`);
      screen = { top, lines, bottom, text };
    },
    listen: async () => heard.shift() ?? '',
    ask: async () => { throw new Error('no model here'); },
    async use(connector, tool, args) {
      assert.ok(aboutOf(id).uses.some((u) => u.connector === connector && u.tools.includes(tool)), `${id} did not name ${connector}.${tool}`);
      used.push({ connector, tool, args });
      if (!use) throw Object.assign(new Error('No calendar is connected.'), { code: 'not connected' });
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
    kept, reminders, used, inside: context.inside, get text() { return screen.text; }, get screen() { return screen; }, get now() { return now; },
    start: () => does('start'), tap: () => does('tap'), up: () => does('up'), down: () => does('down'), say: (t) => { heard.push(t); return does('tap'); },
    /** Lets time pass; the app is asked to draw once a second at the end of it. */
    async wait(minutes) { now += minutes * 60000; await does('tick'); return screen; },
    async many(what, n) { for (let i = 0; i < n; i += 1) { now += 1000; await does(what); } return screen; },
  };
}
