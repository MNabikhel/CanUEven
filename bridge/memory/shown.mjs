// What is on the display from the memory, and what waits for a tap to be forgotten. In memory only.
import crypto from 'node:crypto';

const WAITS_MS = 10 * 60000;
const JUST_MS = 5 * 60000;                 // how long "forget that" is about what was said last
const offers = new Map();                  // id -> { ids, notes, all, until }
let pending = null;                        // the remembered lines this answer shows
let last = null;                           // the sentence before this one: { id of its line or null, shown: ids or null, at }
export function offerForget(what) {
  const id = `mem:${crypto.randomBytes(6).toString('hex')}`;
  offers.set(id, { ...what, until: Date.now() + WAITS_MS });
  while (offers.size > 10) offers.delete(offers.keys().next().value);
  return id;
}
export const offered = (id) => { const o = offers.get(id); return o && o.until > Date.now() ? o : null; };
export const takenBack = (id) => offers.delete(id);
export const see = (ids) => { pending = ids?.length ? [...ids] : null; };
/** A sentence is over: id of the line it left, or null. "Forget that" is about this one. */
export const turnDone = (id) => { last = { id, shown: pending, at: Date.now() }; pending = null; };
export const lastTurn = () => (last && Date.now() - last.at < JUST_MS ? last : null);
/** The person swiped to one of the shown lines: that one is meant. */
export const lookingAt = (id) => { if (last?.shown?.includes(id)) last.shown = [id]; };
export const clearShown = () => { pending = null; if (last) last.shown = null; };
