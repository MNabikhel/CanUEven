// Reads a calendar file (iCalendar, RFC 5545), as Google, Outlook, iCloud and most others give it
// out at a private address: single events, repeating ones with their exceptions, whole days, and
// the time zones they are written in. Only what is needed to say what is on when.
//
// The file comes from outside and can be made to keep a computer busy: every loop has an end.
import { seen } from './rules.mjs';
import { plain } from './store.mjs';

const DAY = 86400000, MOST_EVENTS = 60000, MOST_STEPS = 400000, MOST_EX = 3000;
/** Reading and working out are done in one go, and nothing else is answered meanwhile: so there is a last moment for it. */
let lastMoment = Infinity;
const inTime = () => { if (performance.now() > lastMoment) throw plain('This calendar is too complicated to read in time.', 'too-big', 502); };
function within(ms, how) { const before = lastMoment; lastMoment = Math.min(before, performance.now() + ms); try { return how(); } finally { lastMoment = before; } }
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** The lines of the file with long ones put together again: [{ name, params, value }]. */
function* linesIn(text) {
  let start = 0, held = '';
  const cut = function* (line) {
    let quoted = false, colon = -1;
    for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"') quoted = !quoted; else if (c === ':' && !quoted) { colon = i; break; } }
    if (colon < 0) return;
    const parts = line.slice(0, colon).match(/(?:"[^"]*"|[^;"])+/g) ?? [], params = {};
    for (const p of parts.slice(1)) { const eq = p.indexOf('='); if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, ''); }
    yield { name: (parts[0] ?? '').toUpperCase(), params, value: line.slice(colon + 1) };
  };
  while (start < text.length) {
    let end = text.indexOf('\n', start);
    if (end < 0) end = text.length;
    const line = text.slice(start, end).replace(/\r$/, '');
    start = end + 1;
    if (/^[ \t]/.test(line)) { if (held.length < 100000) held += line.slice(1); continue; }
    if (held) yield* cut(held);
    held = line;
  }
  if (held) yield* cut(held);
}
const words = (v, most) => seen(String(v ?? '').replace(/\\[nN]/g, '\n').replace(/\\([\\;,])/g, '$1')).replace(/\s+/g, ' ').trim().slice(0, most);

/** "20261224T153000Z" -> { y, m, d, h, i, s, utc, day }; day: no time in it. The wall clock, as numbers. */
function stamp(v) {
  const m = String(v).trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const t = { y: +m[1], m: +m[2], d: +m[3], h: +(m[4] ?? 0), i: +(m[5] ?? 0), s: +(m[6] ?? 0), utc: Boolean(m[7]), day: m[4] === undefined };
  return t.m >= 1 && t.m <= 12 && t.d >= 1 && t.d <= 31 && t.h < 25 && t.i < 60 ? t : null;
}
const wall = (t) => Date.UTC(t.y, t.m - 1, t.d, t.h, t.i, t.s);          // the wall clock as if it were Greenwich's
/** "PT1H30M", "P1D", "-P1W" in milliseconds. */
function duration(v) {
  const m = String(v).match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  return m ? (m[1] === '-' ? -1 : 1) * ((+m[2] || 0) * 7 * DAY + (+m[3] || 0) * DAY + (+m[4] || 0) * 3600000 + (+m[5] || 0) * 60000 + (+m[6] || 0) * 1000) : null;
}

// ---- time zones --------------------------------------------------------------------------
// What Windows and Outlook call a zone, without the words "Standard Time".
const WINDOWS = { 'Pacific': 'America/Los_Angeles', 'Mountain': 'America/Denver', 'US Mountain': 'America/Phoenix', 'Central': 'America/Chicago', 'Eastern': 'America/New_York', 'US Eastern': 'America/New_York', 'Atlantic': 'America/Halifax', 'Newfoundland': 'America/St_Johns', 'Alaskan': 'America/Anchorage', 'Hawaiian': 'Pacific/Honolulu', 'Canada Central': 'America/Regina', 'SA Pacific': 'America/Bogota', 'SA Western': 'America/La_Paz', 'SA Eastern': 'America/Cayenne', 'E. South America': 'America/Sao_Paulo', 'Argentina': 'America/Argentina/Buenos_Aires', 'Pacific SA': 'America/Santiago', 'Venezuela': 'America/Caracas', 'GMT': 'Europe/London', 'Greenwich': 'Atlantic/Reykjavik', 'Morocco': 'Africa/Casablanca', 'W. Europe': 'Europe/Berlin', 'Central Europe': 'Europe/Budapest', 'Central European': 'Europe/Warsaw', 'Romance': 'Europe/Paris', 'W. Central Africa': 'Africa/Lagos', 'GTB': 'Europe/Bucharest', 'E. Europe': 'Europe/Chisinau', 'FLE': 'Europe/Kiev', 'Egypt': 'Africa/Cairo', 'South Africa': 'Africa/Johannesburg', 'Israel': 'Asia/Jerusalem', 'Turkey': 'Europe/Istanbul', 'Arab': 'Asia/Riyadh', 'Arabic': 'Asia/Baghdad', 'Arabian': 'Asia/Dubai', 'Russian': 'Europe/Moscow', 'E. Africa': 'Africa/Nairobi', 'Iran': 'Asia/Tehran', 'Pakistan': 'Asia/Karachi', 'India': 'Asia/Kolkata', 'Sri Lanka': 'Asia/Colombo', 'Nepal': 'Asia/Kathmandu', 'Bangladesh': 'Asia/Dhaka', 'Myanmar': 'Asia/Yangon', 'SE Asia': 'Asia/Bangkok', 'China': 'Asia/Shanghai', 'Singapore': 'Asia/Singapore', 'Taipei': 'Asia/Taipei', 'W. Australia': 'Australia/Perth', 'Tokyo': 'Asia/Tokyo', 'Korea': 'Asia/Seoul', 'AUS Eastern': 'Australia/Sydney', 'E. Australia': 'Australia/Brisbane', 'AUS Central': 'Australia/Darwin', 'Cen. Australia': 'Australia/Adelaide', 'Tasmania': 'Australia/Hobart', 'New Zealand': 'Pacific/Auckland' };
/** The usual name of a zone that is written another way: Windows' names, and long ones that end in it ("/citadel.org/20250101_1/Asia/Shanghai"). */
function usual(zone) {
  const w = zone.replace(/ Standard Time$/, '');
  return w !== zone && Object.hasOwn(WINDOWS, w) ? WINDOWS[w] : zone.match(/^\/.*\/((?:Africa|America|Antarctica|Asia|Atlantic|Australia|Europe|Indian|Pacific)\/[\w+/-]+)$/)?.[1] ?? '';
}
const clocks = new Map();
/** How far this zone is from Greenwich at that moment, or null for a name this computer does not know. */
function offsetAt(zone, ms) {
  if (!clocks.has(zone)) {
    let f = null;
    try { f = new Intl.DateTimeFormat('en-US', { ...(zone ? { timeZone: zone } : {}), hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { /* not one of its names */ }
    if (clocks.size > 500) clocks.clear();
    clocks.set(zone, f);
  }
  const f = clocks.get(zone);
  if (!f) return null;
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
const minutesOf = (v) => { const m = String(v).match(/^([+-])(\d{2})(\d{2})(\d{2})?$/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 3600000 + +m[3] * 60000 + +(m[4] ?? 0) * 1000) : null; };

/** The rules a file brings for a zone of its own ("W. Europe Standard Time"), as a function from the wall clock to the offset. */
function ownZone(parts) {
  const rules = parts.filter((p) => p.start && p.to !== null).slice(-300);
  if (!rules.length) return null;
  const years = new Map();
  return (at) => {
    const y = new Date(at).getUTCFullYear();
    if (!years.has(y)) {
      const turns = [], budget = { left: 20000 };
      for (const r of rules) {
        const first = wall(r.start), found = r.rule ? [...times(r.start, r.rule, { from: Date.UTC(y - 1, 0, 1), to: Date.UTC(y + 1, 0, 1), budget })] : [];
        for (const t of [first, ...r.dates.map(wall), ...found]) if (t <= Date.UTC(y + 1, 0, 1)) turns.push({ t, to: r.to });
      }
      years.set(y, turns.sort((a, b) => a.t - b.t));
    }
    const turns = years.get(y);
    let now = null;
    for (const t of turns) { if (t.t > at) break; now = t; }
    return now ? now.to : rules.find((r) => r.from !== null)?.from ?? rules[0].to;
  };
}

/** The moment a wall clock shows this time. zone: '' for the clock of this computer. */
function moment(t, zone, own) {
  const w = wall(t);
  if (t.utc) return w;
  if (t.day) return new Date(t.y, t.m - 1, t.d).getTime();
  const known = offsetAt(zone, w);
  if (known === null && !own.has(zone) && usual(zone)) return moment(t, usual(zone), own);
  if (known === null) return own.has(zone) ? w - own.get(zone)(w) : new Date(t.y, t.m - 1, t.d, t.h, t.i, t.s).getTime();
  const guess = w - known, better = w - offsetAt(zone, guess);
  return offsetAt(zone, better) === w - better ? better : Math.max(guess, better);   // an hour the clocks jump over: the time after it
}

// ---- what repeats ------------------------------------------------------------------------
function ruleOf(v) {
  const r = Object.fromEntries(String(v).toUpperCase().split(';').map((p) => p.split('=')).filter((p) => p.length === 2));
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(r.FREQ)) return null;
  const nums = (x, lo, hi) => String(x ?? '').split(',').slice(0, 1000).map(Number).filter((n, i, all) => Number.isInteger(n) && n !== 0 && n >= lo && n <= hi && all.indexOf(n) === i);
  return {
    freq: r.FREQ, every: Math.max(1, Math.min(1000, parseInt(r.INTERVAL, 10) || 1)), count: r.COUNT ? Math.max(1, parseInt(r.COUNT, 10) || 1) : Infinity, until: r.UNTIL ? stamp(r.UNTIL) : null,
    days: [...new Set((r.BYDAY ?? '').split(','))].slice(0, 60).map((d) => d.match(/^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/)).filter(Boolean).map((m) => ({ nth: Number(m[1] ?? 0), day: DAYS.indexOf(m[2]) })),
    monthDays: nums(r.BYMONTHDAY, -31, 31), months: nums(r.BYMONTH, 1, 12), yearDays: nums(r.BYYEARDAY, -366, 366), weeks: nums(r.BYWEEKNO, -53, 53), pick: nums(r.BYSETPOS, -366, 366), week: Math.max(0, DAYS.indexOf(r.WKST ?? 'MO')),
  };
}
const inMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
/** The days in a month, or a year, that BYDAY names: "the last Friday", "every Monday". */
function namedDays(days, from, to) {
  const out = [];
  for (const { nth, day } of days) {
    const all = [];
    for (let t = from + ((day - new Date(from).getUTCDay() + 7) % 7) * DAY; t < to; t += 7 * DAY) all.push(t);
    if (!nth) out.push(...all); else { const one = nth > 0 ? all[nth - 1] : all[all.length + nth]; if (one !== undefined) out.push(one); }
  }
  return out;
}
/** Every wall-clock time of a repeating event from the first on, in order, as far as `to`. Only those
 *  not before `from` are given. until: the last moment as this wall clock shows it. */
function* times(start, rule, { from, to, until = Infinity, budget }) {
  const first = wall(start), clock = first % DAY < 0 ? first % DAY + DAY : first % DAY, d0 = first - clock, s = new Date(first);
  const { freq, every, days, monthDays, months, pick } = rule;
  let left = rule.count;
  // Far in the past and without a count: begin near the time asked for.
  const step = { DAILY: DAY, WEEKLY: 7 * DAY, MONTHLY: 31 * DAY, YEARLY: 366 * DAY }[freq] * every;
  let n = left === Infinity && from > first ? Math.max(0, Math.floor((from - first) / step) - 2) : 0;
  for (; ; n++) {
    inTime();
    if (--budget.left < 0) return;
    let set = [], begin;
    if (freq === 'DAILY') { begin = d0 + n * every * DAY; set = [begin]; }
    else if (freq === 'WEEKLY') {
      begin = d0 - ((s.getUTCDay() - rule.week + 7) % 7) * DAY + n * every * 7 * DAY;
      set = days.length ? days.map(({ day }) => begin + ((day - rule.week + 7) % 7) * DAY) : [begin + ((s.getUTCDay() - rule.week + 7) % 7) * DAY];
    } else if (freq === 'MONTHLY') {
      const month = s.getUTCMonth() + n * every, y = s.getUTCFullYear() + Math.floor(month / 12), m = month % 12 + 1;
      begin = Date.UTC(y, m - 1, 1);
      set = inOneMonth(y, m);
    } else {
      const y = s.getUTCFullYear() + n * every;
      begin = Date.UTC(y, 0, 1);
      const length = (Date.UTC(y + 1, 0, 1) - begin) / DAY;
      if (rule.yearDays.length) set = rule.yearDays.map((d) => begin + (d > 0 ? d - 1 : length + d) * DAY);
      else if (rule.weeks.length) {
        const jan4 = Date.UTC(y, 0, 4), week1 = jan4 - ((new Date(jan4).getUTCDay() - rule.week + 7) % 7) * DAY;
        const wanted = days.length ? [...new Set(days.map((d) => d.day))] : [s.getUTCDay()];
        set = rule.weeks.filter((w) => w > 0).flatMap((w) => wanted.map((d) => week1 + (w - 1) * 7 * DAY + ((d - rule.week + 7) % 7) * DAY));
      } else if (months.length) set = months.flatMap((m) => inOneMonth(y, m));
      else if (days.length) set = namedDays(days, begin, Date.UTC(y + 1, 0, 1));
      else if (monthDays.length) set = Array.from({ length: 12 }, (_, i) => inOneMonth(y, i + 1)).flat();
      else set = s.getUTCDate() <= inMonth(y, s.getUTCMonth() + 1) ? [Date.UTC(y, s.getUTCMonth(), s.getUTCDate())] : [];
    }
    if (begin > to || begin > until) return;
    if (freq === 'DAILY' || freq === 'WEEKLY') {
      set = set.filter((t) => { const d = new Date(t); return (freq === 'WEEKLY' || !days.length || days.some((x) => x.day === d.getUTCDay())) && (!monthDays.length || monthDays.some((x) => (x > 0 ? x : inMonth(d.getUTCFullYear(), d.getUTCMonth() + 1) + x + 1) === d.getUTCDate())); });
    }
    if (months.length) set = set.filter((t) => months.includes(new Date(t).getUTCMonth() + 1));
    set = [...new Set(set)].sort((a, b) => a - b);
    if (pick.length) set = [...new Set(pick.map((p) => (p > 0 ? set[p - 1] : set[set.length + p])).filter((t) => t !== undefined))].sort((a, b) => a - b);
    budget.left -= set.length;
    for (const t of set) {
      const at = t + clock;
      if (at < first) continue;
      if (at > until || at > to || left-- <= 0) return;
      if (at >= from) yield at;
    }
  }
  function inOneMonth(y, m) {
    const begin = Date.UTC(y, m - 1, 1), last = inMonth(y, m), dates = monthDays.map((d) => (d > 0 ? d : last + d + 1)).filter((d) => d >= 1 && d <= last);
    if (days.length) { const named = namedDays(days, begin, begin + last * DAY); return monthDays.length ? named.filter((t) => dates.includes(new Date(t).getUTCDate())) : named; }
    if (monthDays.length) return dates.map((d) => begin + (d - 1) * DAY);
    return s.getUTCDate() <= last ? [begin + (s.getUTCDate() - 1) * DAY] : [];
  }
}

/** The file read once: { name, events(from, to) }; events gives [{ title, start, end, allDay, where }]. */
export function readCalendar(text) {
  if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) throw plain('There is no calendar at that address, but something else. Copy the address of the calendar itself, as the steps say, and paste it.', 'not-calendar');
  const events = [], zones = new Map(), stack = [];
  let name = '', now = null, zone = null, part = null;
  for (const { name: key, params, value } of linesIn(text)) {
    if (key === 'BEGIN') {
      const what = value.trim().toUpperCase();
      stack.push(what);
      if (stack.length > 20) throw plain('The calendar at that address could not be read.', 'not-calendar');
      if (what === 'VEVENT') now = { ex: [], extra: [] }; else if (what === 'VTIMEZONE') zone = { id: '', parts: [] }; else if (zone && ['STANDARD', 'DAYLIGHT'].includes(what)) part = { start: null, rule: null, from: null, to: null, dates: [] };
      continue;
    }
    if (key === 'END') {
      const what = stack.pop();
      if (what === 'VEVENT' && now) { if (now.start && now.status !== 'CANCELLED') events.push(now); else if (now.uid && now.instead) events.push({ ...now, gone: true }); now = null; if (events.length > MOST_EVENTS) break; }
      if (part && ['STANDARD', 'DAYLIGHT'].includes(what)) { zone.parts.push(part); part = null; }
      if (what === 'VTIMEZONE' && zone) { if (zone.id) zones.set(zone.id, ownZone(zone.parts)); zone = null; }
      continue;
    }
    const at = stack.at(-1), when = (v = value) => { const t = stamp(v); return t && { t, zone: t.utc ? 'UTC' : params.TZID ?? '' }; };
    if (part) {
      if (key === 'DTSTART') part.start = stamp(value); else if (key === 'RRULE') part.rule = ruleOf(value); else if (key === 'TZOFFSETFROM') part.from = minutesOf(value); else if (key === 'TZOFFSETTO') part.to = minutesOf(value); else if (key === 'RDATE') part.dates.push(...value.split(',').map(stamp).filter(Boolean).slice(0, 300));
    } else if (zone) { if (key === 'TZID') zone.id = value.trim(); } else if (at === 'VEVENT' && now) {
      if (key === 'DTSTART') now.start = when(); else if (key === 'DTEND') now.end = when(); else if (key === 'DURATION') now.lasts = duration(value);
      else if (key === 'SUMMARY') now.title = words(value, 300); else if (key === 'LOCATION') now.where = words(value, 300);
      else if (key === 'RRULE') now.rule = ruleOf(value); else if (key === 'UID') now.uid = value; else if (key === 'TRANSP') now.open = value.trim().toUpperCase() === 'TRANSPARENT'; else if (key === 'STATUS') now.status = value.trim().toUpperCase();
      else if (key === 'RECURRENCE-ID') now.instead = when(); else if (key === 'EXDATE') now.ex.push(...value.split(',').slice(0, Math.max(0, MOST_EX - now.ex.length)).map((v) => when(v)).filter(Boolean)); else if (key === 'RDATE') now.extra.push(...value.split(',').slice(0, Math.max(0, MOST_EX - now.extra.length)).map((v) => when(v.split('/')[0])).filter(Boolean));
    } else if (at === 'VCALENDAR' && key === 'X-WR-CALNAME') name = words(value, 60);
  }
  if (!text.includes('END:VCALENDAR')) throw plain('The calendar came only in part. Try again in a minute.', 'not-calendar');
  const own = new Map([...zones].filter(([, f]) => f));
  const ms = (w) => moment(w.t, w.zone, own);
  // Changed or removed single times of a repeating event: by the event and the time it had.
  const instead = new Map();
  within(5000, () => { for (const e of events) if (e.instead && e.uid) { inTime(); if (!instead.has(e.uid)) instead.set(e.uid, new Set()); instead.get(e.uid).add(ms(e.instead)); } });

  return {
    name, count: events.length,
    events: (from, to) => within(1500, () => {
      const out = [], budget = { left: MOST_STEPS };
      for (const e of events) {
        inTime();
        if (e.gone) continue;
        // One time only, and days away from what is asked: left out before its zone is worked out, which is what takes long.
        if (!e.rule && !e.extra.length) {
          const first = wall(e.start.t), last = e.end ? wall(e.end.t) : first + (e.lasts ?? DAY);
          if (first > to + 2 * DAY || Math.max(first, last) < from - 2 * DAY) continue;
        }
        const allDay = e.start.t.day, base = { title: e.title || '(no title)', where: e.where ?? '', allDay, ...(e.open ? { open: true } : {}) }, start = ms(e.start);
        // A whole day is a day on the wall, 23 or 25 hours twice a year: its length is counted on the wall clock.
        const onWall = e.end ? Math.max(0, wall(e.end.t) - wall(e.start.t)) : e.lasts ?? (allDay ? DAY : 0);
        const long = e.end && !allDay ? Math.max(0, ms(e.end) - start) : Math.max(0, onWall);
        const put = (at, t) => {
          const end = allDay ? new Date(t.y, t.m - 1, t.d + Math.max(1, Math.round(onWall / DAY))).getTime() : at + long;
          if (at < to && (end > from || at >= from)) out.push({ ...base, start: at, end });
        };
        if (!e.rule && !e.extra.length) { put(start, e.start.t); continue; }
        const skip = e.skip ??= new Set(e.ex.map(ms)), days = e.skipDays ??= new Set(e.ex.filter((x) => x.t.day).map((x) => wall(x.t))), moved = (!e.instead && instead.get(e.uid)) || new Set(), given = new Set();
        const show = (t) => { const at = moment(t, e.start.zone, own); if (given.has(at) || skip.has(at) || moved.has(at) || days.has(Math.floor(wall(t) / DAY) * DAY)) return; given.add(at); put(at, t); };
        const split = (w) => { const d = new Date(w); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), i: d.getUTCMinutes(), s: d.getUTCSeconds(), utc: e.start.t.utc, day: allDay }; };
        if (e.rule) {
          // "until" is given in Greenwich time; a day more than enough either side covers every zone
          const u = e.rule.until, until = !u ? Infinity : u.utc && !e.start.t.utc ? wall(u) + (offsetAt(e.start.zone, wall(u)) ?? own.get(e.start.zone)?.(wall(u)) ?? (usual(e.start.zone) ? offsetAt(usual(e.start.zone), wall(u)) : 0)) : u.day && !allDay ? wall(u) + DAY - 1 : wall(u);
          for (const w of times(e.start.t, e.rule, { from: from - onWall - 2 * DAY, to: to + 2 * DAY, until, budget })) show(split(w));
        } else show(e.start.t);
        for (const x of e.extra) if (x.zone === e.start.zone || x.t.day) show(x.t); else { const at = ms(x); if (!given.has(at) && !skip.has(at)) { given.add(at); put(at, x.t); } }
      }
      return out;
    }),
  };
}
