// What a tool of a connector may do, and what is shown before it does it. A connector is somebody
// else's program: what it says about itself is a claim, and every word from it is only text.
import { plain } from './store.mjs';

// Marks nobody sees that can hide or turn around what is shown: control characters, zero-width
// ones, the ones that change the direction of writing, and Unicode's invisible "tag" letters.
const UNSEEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\ufffb\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]/gu;
/** Text from outside, without invisible marks and on one line, at most so long. */
export const oneLine = (s, most = 300) => { const t = String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(UNSEEN, '').replace(/ {2,}/g, ' ').trim(), all = [...t]; return all.length > most ? `${all.slice(0, most - 3).join('').trimEnd()}...` : t; };
export const seen = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(UNSEEN, '');

/** The same for everything written in an answer's data. */
export const seenAll = (v, hide = (s) => s, depth = 0) => (typeof v === 'string' ? hide(seen(v)) : !v || typeof v !== 'object' ? v : depth > 30 ? null : Array.isArray(v) ? v.map((x) => seenAll(x, hide, depth + 1))
  : Object.fromEntries(Object.entries(v).filter(([k]) => k !== '__proto__').map(([k, x]) => [hide(seen(k)), seenAll(x, hide, depth + 1)])));

// A name that says it changes something counts as changing, whatever the tool claims.
const CHANGES = new Set(('add append apply approve archive assign book buy cancel change checkin clear close commit complete compose copy create decline delete destroy disable dismiss draft drop duplicate edit enable erase execute exec finish forward '
  + 'grant import insert invite install lock log mark merge modify move mute mutate notify open order patch pause pay play post publish purchase purge push put reboot reject remove rename reopen replace reply reschedule reserve reset resolve restart resume revoke run save schedule send sendmail sync '
  + 'set share skip start stop submit subscribe toggle transfer trash trigger turn unlock unsubscribe update upload upsert wipe write').split(' '));
const REMOVES = new Set('archive cancel clear delete destroy drop erase purge remove reset revoke trash wipe'.split(' '));
// these count as changing even after a word for looking: "get_send_email", "query_execute"
const STRONG = new Set([...REMOVES, ...'exec execute pay replace send transfer update write'.split(' ')]);
const NOUNS = new Set(['email', 'message']);                             // "email_bob" sends one, "message_search" looks for one
const words = (name) => String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** "get_open_tasks" and "list_play_history" only look: a word for looking at the front of the name decides, unless what follows is joined to it with "and" or "or". */
const LOOKS = new Set('get list search find read fetch query lookup look show view describe count check retrieve browse'.split(' '));
export function saysItChanges(name) {
  let w = words(name);
  if (NOUNS.has(w[0]) && !w.some((x) => LOOKS.has(x))) return true;
  // many services put their own name in front: notion-search, todoist_get_tasks
  const first = w.findIndex((x) => LOOKS.has(x) || CHANGES.has(x));
  if (first > 0) w = w.slice(first);
  if (LOOKS.has(w[0]) && !w.some((x) => ['and', 'or', 'then'].includes(x)) && !w.some((x) => STRONG.has(x))) return false;
  return w.some((x) => CHANGES.has(x));
}

/** A tool counts as one that only looks when it says so and nothing speaks against it. */
export function onlyReads(tool) {
  const a = tool?.annotations;
  return Boolean(a) && Object.hasOwn(a, 'readOnlyHint') && a.readOnlyHint === true && a.destructiveHint !== true && !saysItChanges(tool.name);
}
// Services mark everything that changes something as "destructive", also ticking off a task and switching on a lamp. Said of
// those, "this can not be undone" is soon not read any more where it is true.
const GENTLE = new Set('complete uncomplete finish reschedule turn dim start stop pause unpause resume play log add create vacuum temperature brightness volume'.split(' '));
export const removes = (tool) => { const w = words(tool?.name); return w.some((x) => REMOVES.has(x)) || (tool?.annotations?.destructiveHint === true && !(w.some((x) => GENTLE.has(x)) && !/delet|remov|erase|permanent|trash|cannot be undone|can't be undone/i.test(tool.description ?? ''))); };
/** What a tool is called on the display: its title, or its name without the name of the service in front ("clickup_update_task": update task). */
export function titleOf(tool, service = '') {
  const own = tool.title || tool.annotations?.title;
  if (own) return oneLine(own, 80);
  const w = String(tool.name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean), s = words(service).join('');
  for (let n = 1; n < w.length; n++) if (w.slice(0, n).join('').toLowerCase() === s) { w.splice(0, n); break; }
  const t = w.join(' ').replace(/^(?:intent|light|climate|homeassistant|todo|media player) (?=Hass|Get)/i, '').replace(/^.{0,30}?\bHass /, '').toLowerCase();
  return oneLine(t.charAt(0).toUpperCase() + t.slice(1), 80);
}

const typeOf = (p) => {
  const t = Array.isArray(p?.type) ? p.type.find((x) => x !== 'null') : p?.type;
  if (t) return String(t);
  if (Array.isArray(p?.enum)) return typeof p.enum[0];
  const one = [...(Array.isArray(p?.anyOf) ? p.anyOf : []), ...(Array.isArray(p?.oneOf) ? p.oneOf : [])].find((x) => x?.type && x.type !== 'null');
  return one ? String(Array.isArray(one.type) ? one.type[0] : one.type) : 'any';
};
/** The fields inside a field: of an object, or of each thing in a list. */
const inside = (p) => { const o = p?.properties ? p : p?.items?.properties ? p.items : [...(Array.isArray(p?.anyOf) ? p.anyOf : []), ...(Array.isArray(p?.oneOf) ? p.oneOf : [])].find((x) => x?.properties || x?.items?.properties); return o?.items?.properties ? o.items : o; };
const ARG = /^[\w.$@-]{1,64}$/;
/** Names that lead out of the data and into the program itself, also as one part of a longer one. */
const leadsOut = (name) => String(name).split('.').some((p) => ['__proto__', 'constructor', 'prototype'].includes(p));
/** The fields of a tool in a plain list: [{ name, type, needed, about, choices?, least?, most?, fields? }]. fields: the ones inside an object, or inside each thing of a list. */
export function argsOf(tool, depth = 0) {
  const s = tool?.inputSchema, props = s && typeof s.properties === 'object' && s.properties ? s.properties : {}, needed = Array.isArray(s?.required) ? s.required : [];
  return Object.entries(props).filter(([name]) => ARG.test(name) && !leadsOut(name)).slice(0, 40).map(([name, p]) => ({
    name, type: oneLine(typeOf(p), 20), needed: needed.includes(name), about: oneLine(p?.description, 160),
    ...(Array.isArray(p?.enum) ? { choices: p.enum.filter((x) => ['string', 'number', 'boolean'].includes(typeof x)).slice(0, 30).map((x) => (typeof x === 'string' ? oneLine(x, 60) : x)) } : {}),
    ...(Number.isFinite(p?.minimum) ? { least: p.minimum } : {}), ...(Number.isFinite(p?.maximum) ? { most: p.maximum } : {}),
    ...(depth < 2 && inside(p) ? { fields: argsOf({ inputSchema: inside(p) }, depth + 1) } : {}),
  }));
}

const MOST_ARGS = 20000;
const clean = (v, depth = 0) => {
  if (depth > 6) throw plain('That is nested too deeply.', 'bad-args');
  if (typeof v === 'string') return seen(v);
  if (Array.isArray(v)) return v.map((x) => clean(x, depth + 1));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k, x]) => !leadsOut(k) && x !== undefined).map(([k, x]) => [seen(k), clean(x, depth + 1)]));
  return v;
};
/** The fields as they will be sent: a copy, checked against what the tool says it takes. */
export function checkArgs(tool, given) {
  let args;
  try { args = JSON.parse(JSON.stringify(given ?? {})); } catch { throw plain(`What was given to "${tool.name}" is not plain data.`, 'bad-args'); }
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw plain(`"${tool.name}" takes its fields by name, such as { days: 1 }.`, 'bad-args');
  args = clean(args);
  if (JSON.stringify(args).length > MOST_ARGS) throw plain('That is too much to send at once.', 'bad-args');
  const fields = argsOf(tool), known = new Map(fields.map((f) => [f.name, f])), props = tool.inputSchema?.properties ?? {};
  for (const [name, value] of Object.entries(args)) {
    const f = known.get(name);
    if (!f) { if (tool.inputSchema?.additionalProperties === false || !ARG.test(name)) throw plain(`"${tool.name}" has no field "${oneLine(name, 40)}". It has: ${fields.map((x) => x.name).join(', ') || 'none'}.`, 'bad-args'); continue; }
    if (value === null) { if (f.needed) throw plain(`"${tool.name}" needs "${name}".`, 'bad-args'); delete args[name]; continue; }
    let v = value;
    if ((f.type === 'number' || f.type === 'integer') && typeof v === 'string' && /^-?\d+(?:\.\d+)?$/.test(v.trim())) v = Number(v);
    if (f.type === 'boolean' && /^(?:true|false)$/i.test(String(v))) v = /^true$/i.test(String(v));
    if (f.type === 'string' && ['number', 'boolean'].includes(typeof v)) v = String(v);
    if (f.type === 'array' && !Array.isArray(v) && typeof v !== 'object') v = [v];
    const is = Array.isArray(v) ? 'array' : typeof v, p = props[name];
    if (f.type === 'integer' ? !Number.isInteger(v) : ['string', 'number', 'boolean', 'array', 'object'].includes(f.type) && is !== f.type) throw plain(`"${name}" of "${tool.name}" has to be ${f.type === 'integer' ? 'a whole number' : `of the type ${f.type}`}.`, 'bad-args');
    if (f.choices?.length && !p.enum.includes(v)) throw plain(`"${name}" of "${tool.name}" has to be one of: ${f.choices.join(', ')}.`, 'bad-args');
    if (typeof v === 'number' && ((typeof p.minimum === 'number' && v < p.minimum) || (typeof p.maximum === 'number' && v > p.maximum))) throw plain(`"${name}" of "${tool.name}" has to be from ${p.minimum ?? 'any'} to ${p.maximum ?? 'any'}.`, 'bad-args');
    args[name] = v;
  }
  for (const f of fields) if (f.needed && args[f.name] === undefined) throw plain(`"${tool.name}" needs "${f.name}"${f.about ? ` (${f.about})` : ''}.`, 'bad-args');
  return args;
}

/** What will happen, in full, for the display: one line for each field, nothing left out. */
export function linesOf(args, before = '') {
  return Object.entries(args).flatMap(([name, v]) => {
    const label = `${before}${String(name).replace(/[_-]+/g, ' ')}`;
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) return linesOf(v, `${label} / `);
    if (Array.isArray(v) && v.some((x) => x && typeof x === 'object')) return v.flatMap((x, i) => linesOf({ [String(i + 1)]: x }, `${label} / `));
    // a value of several lines must not look like further fields, nor one thing in a list like two
    const quoted = Array.isArray(v) && v.some((x) => typeof x !== 'string' || /[,"\n]|^\s*$/.test(x));
    return [`${label}: ${Array.isArray(v) ? (quoted ? v.map((x) => JSON.stringify(x)).join(', ') : v.join(', ')) || '(empty)' : v === null ? '(empty)' : typeof v === 'object' ? JSON.stringify(v) : String(v).replace(/\n/g, '\n| ')}`];
  });
}
