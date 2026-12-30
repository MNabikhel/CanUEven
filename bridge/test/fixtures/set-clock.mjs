// Preloaded into a bridge under test: its clock reads off by the milliseconds that stand in the
// file named in TEST_CLOCK_FILE, which the check writes while the bridge runs. Read in the middle of a write it is
// empty: then what stood there before still counts, or the clock would jump back for a moment.
import fs from 'node:fs';
const real = Date.now.bind(Date); let off = 0;
Date.now = () => { try { const said = fs.readFileSync(process.env.TEST_CLOCK_FILE, 'utf8'); if (said) off = Number(said) || 0; } catch { /* not set */ } return real() + off; };
