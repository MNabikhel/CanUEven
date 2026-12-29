// Has the phone gone? Only for what Home shows: who may come in, and which codes still work, never asks this.
//
// Every page on a phone keeps one question open (do/stage-wait, glasses/stage.js). When the page is closed, that breaks
// off before it is answered. When then nothing more comes for a few seconds, from this page or any other, the phone is
// gone. Whatever leaves a doubt counts as "still here", and Home then finds out as before, after 75 seconds without a
// sign of life: a page that holds no question (also one loaded again before it had one), one with something else on its way, a connection that hides the break.
const HERE_MS = 75000;                                       // a page gives a sign of life every 30 seconds
const WAITS = 6, WAITS_LONGER = 20;                          // seconds. Longer for a page that came back after a break: it asks again after 15 at the latest

/** tick: how long a second is, for the checks. */
export function phoneWatch({ tick = 1000 } = {}) {
  const pages = new Map();                                   // the name of a page -> { at, open: requests under way, broke: when, back: it broke off before, left: it was gone }
  let gone = false, timer = null;
  const here = () => { for (const [id, p] of pages) if (!p.open && Date.now() - p.at >= HERE_MS) pages.delete(id); return [...pages.values()]; };
  /** Counted second by second: when this computer was busy or asleep, what the phone sent meanwhile is read before the next one. */
  function count() {
    clearTimeout(timer);
    const all = here();
    if (gone || !all.length || !all.every((p) => p.broke && !p.open)) return;
    let left = all.some((p) => p.back && Date.now() - p.broke < WAITS_LONGER * tick) ? WAITS_LONGER : WAITS;
    const next = () => { timer = setTimeout(() => { if (--left > 0) next(); else { gone = true; for (const p of pages.values()) p.left = true; } }, tick); timer.unref(); };
    next();
  }
  return {
    /** A page asks for something. id: its name, '' when it has none. waits: it is the question that stays open. */
    came(id, res, waits) {
      const p = pages.get(id) ?? { open: 0, broke: 0, back: false };
      if (p.broke && !p.open) p.back = true;
      Object.assign(p, { at: Date.now(), broke: 0, left: false }); p.open++; pages.set(id, p);
      gone = false; count();
      res.on('close', () => {
        p.open--;
        if (res.writableEnded) { p.at = Date.now(); p.broke = 0; if (waits) p.back = false; } else if (waits && id) p.broke = Date.now();
        count();
      });
    },
    /** Something came that no page put its name to: one is being loaded, and the one before it is closed already. */
    loads: count,
    gone: () => gone,
    /** Was this page gone, and has not come back since? */
    left: (id) => Boolean(pages.get(id)?.left),
  };
}
