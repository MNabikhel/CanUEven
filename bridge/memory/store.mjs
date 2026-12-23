// The memory: what the person said, one sentence a line, in one file (kept/memory.json). No answers, nothing else.
// Nothing is ever deleted by age or number: only by a press or a tap. A file that cannot be read is left as it is.
import crypto from 'node:crypto';
import path from 'node:path';
import { readText, writeText, plainSaveError } from '../lib.mjs';

export const FILE = 'memory.json';
export const MOST = 5000;                  // when it is full, nothing new is kept, and the screen says so
const EMPTY = { on: false, asked: false, lines: [] };

export function read(folder) {
  let text, d;
  try { text = readText(path.join(folder, FILE)); }
  catch (e) { return e.code === 'ENOENT' ? { ...EMPTY } : { ...EMPTY, damaged: true }; }
  try { d = JSON.parse(text); } catch { return { ...EMPTY, damaged: true }; }
  // one line that is not as this program writes it: the file stays as it is, so that nothing of it is lost
  if (!Array.isArray(d?.lines) || !d.lines.every((l) => typeof l?.id === 'string' && typeof l.said === 'string')) return { ...EMPTY, damaged: true };
  return { on: d.on === true, asked: d.asked === true, lines: d.lines };
}
function write(folder, d) {
  try { writeText(path.join(folder, FILE), `${JSON.stringify({ on: d.on, asked: d.asked, lines: d.lines })}\n`); }
  catch (e) { throw Object.assign(new Error(plainSaveError(e, folder)), { status: 500 }); }
}
function change(folder, how) {
  const d = read(folder);
  if (d.damaged) throw Object.assign(new Error('The memory file cannot be read, so it was left as it is. "Delete everything" removes it.'), { status: 500 });
  const result = how(d);
  write(folder, d);
  return result;
}
export const setOn = (folder, on) => change(folder, (d) => { d.on = Boolean(on); d.asked = true; });
/** Answers the new line's id, or null when the memory is off, full or cannot be read. */
export function add(folder, said, at = Date.now()) {
  const d = read(folder);
  if (d.damaged || !d.on || d.lines.length >= MOST) return null;
  const id = crypto.randomBytes(8).toString('hex');
  d.lines = [...d.lines.filter((l) => l.said !== said), { id, at, said }];      // said again: one line, the newest
  write(folder, d);
  return id;
}
export const remove = (folder, id) => change(folder, (d) => { const had = d.lines.length; d.lines = d.lines.filter((l) => l.id !== id); return had > d.lines.length; });
/** "Delete everything", pressed: also a file that cannot be read goes. */
export function removeAll(folder) {
  const d = read(folder);
  write(folder, { on: d.on, asked: d.asked || d.damaged, lines: [] });
}
