// What is on the display from the memory, and what waits for a tap to be forgotten. In memory only.
import crypto from 'node:crypto';

const WAITS_MS = 10 * 60000;
const offers = new Map();                  // id -> { ids, notes, all, until }
let seen = null;                           // { id, until }: the remembered line the person looks at
export function offerForget(what) {
  const id = `mem:${crypto.randomBytes(6).toString('hex')}`;
  offers.set(id, { ...what, until: Date.now() + WAITS_MS });
  while (offers.size > 10) offers.delete(offers.keys().next().value);
  return id;
}
export const offered = (id) => { const o = offers.get(id); return o && o.until > Date.now() ? o : null; };
export const takenBack = (id) => offers.delete(id);
export const see = (id) => { seen = id ? { id, at: Date.now(), until: Date.now() + WAITS_MS } : null; };
/** The line on the display, unless something was said after it was shown. */
export const lookedAt = (lastSaid = 0) => (seen && seen.until > Date.now() && lastSaid <= seen.at ? seen.id : '');
export const clearShown = () => { offers.clear(); seen = null; };
