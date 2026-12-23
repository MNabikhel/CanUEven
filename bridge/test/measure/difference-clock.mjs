// Preloaded into the program under difference.mjs: the date stands at one moment (and goes on from it), random numbers repeat.
import { performance } from 'node:perf_hooks';
const Real = Date, T0 = Real.UTC(2026, 2, 10, 10, 0, 0);
let mark = performance.now(), seed = 1;
const now = () => T0 + Math.floor((performance.now() - mark) / 250) * 250;
globalThis.Date = class extends Real {
  constructor(...a) { if (a.length) super(...a); else super(now()); }
  static now() { return now(); }
};
Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
globalThis.__again = () => { mark = performance.now(); seed = 1; };
process.on?.('message', (m) => { if (m === 'again') { globalThis.__again(); process.send?.('again'); } });
process.channel?.unref();
