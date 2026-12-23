// "Take back": what the chat changed, held in memory for ten minutes, good once.
export const TAKE_BACK_MS = 10 * 60000;
const MOST = 40;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** change = { is, read(), undo() }: undo() runs only while read() still answers what the chat set (is). */
export function makeBacks({ now = Date.now } = {}) {
  const held = new Map();
  let last = 0;
  return {
    hold(change) {
      const id = `b${++last}`;
      held.set(id, { change, until: now() + TAKE_BACK_MS });
      while (held.size > MOST) held.delete(held.keys().next().value);
      return id;
    },
    async take(id, read) {
      const one = held.get(id);
      held.delete(id);
      if (!one || now() > one.until) return 'gone';
      if (!same(await (read ?? one.change.read)(), one.change.is)) return 'changed';
      await one.change.undo();
      return 'done';
    },
    clear() { held.clear(); },
  };
}
