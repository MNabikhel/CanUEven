// Preloaded into a bridge under test: its clock reads off by the milliseconds that stand in the
// file named in TEST_CLOCK_FILE, which the check writes while the bridge runs.
import fs from 'node:fs';
const real = Date.now.bind(Date);
Date.now = () => { let off = 0; try { off = Number(fs.readFileSync(process.env.TEST_CLOCK_FILE, 'utf8')) || 0; } catch { /* not set */ } return real() + off; };
