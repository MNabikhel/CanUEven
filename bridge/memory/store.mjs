// The memory: what the person said to CanUEven, on this computer only, in one folder (kept/memory/).
//
//   settings.json          { on, keep: 'month' | 'year' | 'always', asked }
//   lines-2026-12.jsonl    one line of JSON for each thing said, the month it was said in (UTC)
//
// A new line is added at the end of its file, so what is there is never written over. A file is
// written anew only to take something out (the person forgot it, or it is older than is kept): next
// to the old one, then put in its place. A line that cannot be read stays as it is, unless it holds
// what is being forgotten. No copies are made anywhere else, and nothing here is ever logged.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { plainSaveError } from '../lib.mjs';
import { replaceFile } from '../update.mjs';

/** Whether "Remember what I say" is on before the person has answered. The owner decided: no. The app asks
 *  once, on the computer's Home (pc/memory-ask), and nothing is remembered until somebody says yes. */
export const ON_FROM_THE_START = false;

export const KEEP_DAYS = { month: 30, year: 366, always: 0 };
export const KEEP_USUAL = 'year';
export const MOST_SAID = 1000;             // characters of what was said
export const MOST_ANSWER = 400;            // ... and of what was answered
export const MOST_LINES = 100_000;         // then the oldest go
const DAY_MS = 86400000;

export const memoryFolder = (folder) => path.join(folder, 'memory');
const SETTINGS = 'settings.json';
const isMonth = (name) => /^lines-\d{4}-\d\d\.jsonl$/.test(name);
const monthOf = (at) => `lines-${new Date(at).toISOString().slice(0, 7)}.jsonl`;
const fail = (e, folder) => Object.assign(new Error(plainSaveError(e, memoryFolder(folder))), { status: 500 });

function makeFolder(folder) {
  const dir = memoryFolder(folder);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}
/** Next to the old file, then in its place: a full disk or a crash leaves the old one whole. */
function writeWhole(file, text) {
  const fresh = `${file}.${process.pid}.new`;
  try {
    fs.writeFileSync(fresh, text, { mode: 0o600 });
    replaceFile(fresh, file);
  } catch (e) {
    try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ }
    throw e;
  }
}

// ---- the switch and how long ----------------------------------------------------------
/** { on, keep, asked, damaged }. asked: the person has answered, or set the switch. A settings file that cannot be read: off, so that nothing is kept that may not be. */
export function settings(folder) {
  let text;
  try { text = fs.readFileSync(path.join(memoryFolder(folder), SETTINGS), 'utf8'); }
  catch (e) { return { on: e.code === 'ENOENT' ? ON_FROM_THE_START : false, keep: KEEP_USUAL, asked: e.code !== 'ENOENT', damaged: e.code !== 'ENOENT' }; }
  let data = null;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { /* below */ }
  if (!data || typeof data !== 'object') return { on: false, keep: KEEP_USUAL, asked: true, damaged: true };
  return { on: typeof data.on === 'boolean' ? data.on : ON_FROM_THE_START, keep: Object.hasOwn(KEEP_DAYS, data.keep) ? data.keep : KEEP_USUAL, asked: typeof data.on === 'boolean', damaged: false };
}

export function setSettings(folder, patch = {}) {
  const now = settings(folder), file = path.join(memoryFolder(folder), SETTINGS);
  // `on` is written only once the person has said yes or no: until then they are still asked
  const next = { ...(typeof patch.on === 'boolean' || (now.asked && !now.damaged) ? { on: typeof patch.on === 'boolean' ? patch.on : now.on } : {}), keep: Object.hasOwn(KEEP_DAYS, patch.keep ?? '') ? patch.keep : now.keep };
  try {
    makeFolder(folder);
    if (now.damaged && fs.existsSync(file)) fs.copyFileSync(file, `${file}.damaged`);       // not written over without a trace
    writeWhole(file, `${JSON.stringify(next)}\n`);
  } catch (e) { throw fail(e, folder); }
  if (next.keep !== now.keep) prune(folder);
  return settings(folder);
}

// ---- the lines --------------------------------------------------------------------------
const cache = new Map();                   // folder -> { sign, lines, damaged, pruned }

function filesIn(folder) {
  let names = [];
  try { names = fs.readdirSync(memoryFolder(folder)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return names.sort();
}
const signOf = (folder, names) => names.filter(isMonth).map((n) => { const s = fs.statSync(path.join(memoryFolder(folder), n)); return `${n}:${s.size}:${s.mtimeMs}`; }).join(' ');

function parse(raw) {
  let line;
  try { line = JSON.parse(raw); } catch { return null; }
  return line && typeof line.id === 'string' && typeof line.said === 'string' && Number.isFinite(line.at) ? line : null;
}

function load(folder) {
  const names = filesIn(folder), sign = signOf(folder, names), had = cache.get(folder);
  if (had?.sign === sign) return had;
  // what a write that was cut off left behind holds lines too: it goes
  for (const name of names) if (name.endsWith('.new') && !name.endsWith(`.${process.pid}.new`)) fs.rmSync(path.join(memoryFolder(folder), name), { force: true });
  const lines = [];
  let damaged = 0;
  for (const name of names.filter(isMonth)) {
    for (const raw of fs.readFileSync(path.join(memoryFolder(folder), name), 'utf8').split('\n')) {
      if (!raw.trim()) continue;
      const line = parse(raw);
      if (line) lines.push(line); else damaged += 1;
    }
  }
  lines.sort((a, b) => a.at - b.at);
  const fresh = { sign, lines, damaged, pruned: had?.pruned ?? 0 };
  cache.set(folder, fresh);
  return fresh;
}

const oldest = (folder, now) => { const days = KEEP_DAYS[settings(folder).keep]; return days ? now - days * DAY_MS : -Infinity; };

/** Everything kept, oldest first. Do not change the list or its entries. */
export function all(folder, now = Date.now()) {
  let held = load(folder);
  if (held.lines.length && (held.lines[0].at < oldest(folder, now) || held.lines.length > MOST_LINES)) { prune(folder, now); held = load(folder); }
  return held.lines;
}
/** How many lines in the files cannot be read. */
export const damaged = (folder) => load(folder).damaged;

/** Adds one line. Answers it. */
export function add(folder, { id = crypto.randomBytes(8).toString('hex'), at = Date.now(), said, answer = '', looked = false, via = '', app = '', used = [] }) {
  // a line that stood beside the question was deleted while the answer was on its way: it may quote it
  if (used?.some((u) => deleted.has(u))) { answer = ''; used = []; }
  const line = { id, at, said: [...String(said)].slice(0, MOST_SAID).join(''), ...(answer ? { answer: cut(answer, MOST_ANSWER) } : {}), ...(looked ? { looked: true } : {}), ...(via ? { via } : {}), ...(app ? { app } : {}), ...(used?.length ? { used: used.slice(-30) } : {}) };
  const held = load(folder), month = monthOf(at);
  let file;
  try { file = path.join(makeFolder(folder), month); } catch (e) { throw fail(e, folder); }
  let size = 0, whole = true;
  try {
    size = fs.statSync(file).size;
    if (size) {                                                      // a line cut off before: this one starts on its own
      const fd = fs.openSync(file, 'r'), last = Buffer.alloc(1);
      try { fs.readSync(fd, last, 0, 1, size - 1); } finally { fs.closeSync(fd); }
      whole = last[0] === 10;
    }
  } catch (e) { if (e.code !== 'ENOENT') throw fail(e, folder); }
  try { fs.appendFileSync(file, `${whole ? '' : '\n'}${JSON.stringify(line)}\n`, { mode: 0o600 }); }
  catch (e) {
    try { fs.truncateSync(file, size); } catch { /* the half line is skipped when read */ }
    throw fail(e, folder);
  }
  held.lines.push(line);
  if (held.lines.length > 1 && held.lines.at(-2).at > at) held.lines.sort((a, b) => a.at - b.at);
  held.sign = signOf(folder, filesIn(folder));
  return line;
}

function cut(text, most) {
  const chars = [...String(text).trim()];
  return chars.length > most ? `${chars.slice(0, most - 3).join('')}...` : chars.join('');
}

/** Pieces of what is forgotten, as they would stand in a file: a damaged line with one of them goes too. */
function traces(lines) {
  const out = [];
  for (const line of lines) {
    out.push(line.id);
    for (const text of [line.said, line.answer]) {
      if (!text) continue;
      const json = JSON.stringify(text).slice(1, -1);
      for (let i = 0; i < json.length; i += 12) out.push(json.slice(i, i + 12).length >= 8 ? json.slice(i, i + 12) : json.slice(-12));
    }
  }
  return out.filter((t) => t.length >= 4);
}

const deleted = new Set();                 // ids taken out since the start
let takenOut = 0;                          // how often something was taken out, so that what still holds lines can drop them
export const removals = () => takenOut;
/** Takes the lines that goes(line) names out of the files. Answers how many. */
export function removeWhere(folder, goes) {
  const held = load(folder), gone = held.lines.filter(goes);
  if (!gone.length) return 0;
  const ids = new Set(gone.map((l) => l.id)), marks = traces(gone), dir = memoryFolder(folder);
  try {
    // first the answers that may quote a forgotten line, in every file, then the lines: a full disk half way
    // then leaves the line to be deleted again, not a quote of it that nothing points to any more
    const rewrite = (change) => {
      for (const name of filesIn(folder).filter(isMonth)) {
        const file = path.join(dir, name), raws = fs.readFileSync(file, 'utf8').split('\n').filter((r) => r.trim());
        const stay = change(raws);
        if (stay.length === raws.length && stay.every((r, i) => r === raws[i])) continue;
        if (stay.length) writeWhole(file, `${stay.join('\n')}\n`); else fs.rmSync(file);
      }
    };
    rewrite((raws) => raws.map((raw) => {
      const line = parse(raw);
      if (!line?.used?.some((id) => ids.has(id))) return raw;
      const { answer, used, ...rest } = line;
      return JSON.stringify(rest);
    }));
    rewrite((raws) => raws.filter((raw) => { const line = parse(raw); return line ? !ids.has(line.id) : !marks.some((m) => raw.includes(m)); }));
  } catch (e) { cache.delete(folder); throw fail(e, folder); }
  cache.delete(folder);
  for (const id of ids) deleted.add(id);
  takenOut += 1;
  return gone.length;
}
// who else holds a copy of a line's words (features/desk.mjs) drops it when a person has it deleted: null for everything
const listeners = new Set();
export const onRemoved = (fn) => { listeners.add(fn); };
export const remove = (folder, ids) => {
  const set = new Set(ids), gone = load(folder).lines.filter((l) => set.has(l.id)), count = removeWhere(folder, (l) => set.has(l.id));
  if (gone.length) for (const fn of listeners) fn(gone);
  return count;
};

/** Older than is kept, and beyond the most: gone from the disk. */
export function prune(folder, now = Date.now()) {
  const before = oldest(folder, now), held = load(folder), over = held.lines.length - MOST_LINES;
  const extra = new Set(over > 0 ? held.lines.slice(0, over).map((l) => l.id) : []);
  return removeWhere(folder, (l) => l.at < before || extra.has(l.id));
}

const wiped = new Map();                   // folder -> when everything, or a day, was last deleted
export const wipe = (folder) => { wiped.set(folder, Date.now()); };
export const wipedSince = (folder, at) => Number.isFinite(at) && (wiped.get(folder) ?? -Infinity) >= at;

/** Everything, with what cannot be read and what was copied aside. The switch stays. Answers how many lines. */
export function removeAll(folder) {
  const count = load(folder).lines.length, dir = memoryFolder(folder);
  wipe(folder);
  takenOut += 1;
  try { for (const name of filesIn(folder)) if (name !== SETTINGS) fs.rmSync(path.join(dir, name), { force: true, recursive: true }); }
  catch (e) { throw fail(e, folder); }
  finally { cache.delete(folder); }
  for (const fn of listeners) fn(null);
  return count;
}
