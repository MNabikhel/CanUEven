// A clock a check can set: loaded with --import, the program's Date is FAKE_CLOCK_FILE's time (milliseconds) and runs on from there.
import fs from 'node:fs';
const Real = Date, file = process.env.FAKE_CLOCK_FILE;
let was = '', shift = 0;
const now = () => {
  let text = was;
  try { text = fs.readFileSync(file, 'utf8'); } catch { /* being written */ }
  if (text !== was && Number(text)) { was = text; shift = Number(text) - Real.now(); }
  return Real.now() + shift;
};
globalThis.Date = class extends Real {
  constructor(...a) { if (a.length) super(...a); else super(now()); }
  static now() { return now(); }
};
