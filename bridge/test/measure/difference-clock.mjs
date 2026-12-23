// Preloaded into the program under difference.mjs: the date stands at one moment (and goes on from it), random numbers repeat.
const Real = Date, T0 = Real.UTC(2026, 2, 10, 10, 0, 0);
let seed = 1;
// the date stands still within a sentence (timers of the program run on their own clock), so two runs read the same
let later = 0;
const now = () => T0 + later;
// a person says one thing after another: with no time between them, "undo" would refuse
globalThis.__tick = () => { later += 2000; };
globalThis.Date = class extends Real {
  constructor(...a) { if (a.length) super(...a); else super(now()); }
  static now() { return now(); }
};
Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
globalThis.__again = () => { seed = 1; later = 0; };
process.on?.('message', (m) => { if (m === 'again') { globalThis.__again(); process.send?.('again'); } });
process.channel?.unref();
