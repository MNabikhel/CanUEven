// Unfinished (lane-steady): one sweep of dates for TZ=<zone>; run from bridge/ (copy it there first).
import { nextTime } from './features/hours.mjs';
import { daysOf } from './features/connect.mjs';
import { dayOf } from './glasses/kept.js';
const zone = process.env.TZ; let bad = {}, n = 0;
const add = (k, v) => { (bad[k] ??= []).length < 3 && bad[k].push(v); };
const dstr = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
for (let now = new Date(2026, 11, 25).getTime(); now < new Date(2028, 0, 10).getTime(); now += 47 * 60000) {
  const d = new Date(now); n++;
  const tm = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  const got = daysOf('tomorrow', now); if (got && got.from !== dstr(tm)) add('tomorrow', [d.toString(), got]);
  const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12);
  if (!/yesterday|昨/i.test(dayOf(y.getTime(), now))) add('yesterday', [d.toString(), dayOf(y.getTime(), now)]);
  if (n % 7 === 0) for (const h of [2, 3, 9, 12]) for (const half of ['', 'am']) {
    const r = nextTime({ h, m: 30, half }, { zone, now });
    if (r.at) { const w = new Date(r.at); if (!(r.at > now && r.at - now <= 12 * 3600000 && w.getMinutes() === 30 && w.getHours() % 12 === h % 12)) add('next', [d.toString(), h, half, w.toString()]); }
    else if (!half) add('none', [d.toString(), h]);
  }
}
console.log(zone, n, JSON.stringify(bad, null, 0).slice(0, 900));
