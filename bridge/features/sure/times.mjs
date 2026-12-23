// The time and the date, here and elsewhere, and counting between them. "Now" is this computer's
// clock; "here" is the zone the phone says it is in (ctx.zone), so a wearer on a journey gets the
// time where they are. Dates are counted as whole days, so summer time cannot lose one.
import { enNumber, enOrdinal, zhNumber, zhYear, isWhole, toFloat } from './numbers.mjs';
import { first } from './sums.mjs';
import { place as placeNamed, land as landNamed } from './cities.mjs';

const DAY = 86400000;
// ---- clocks and calendars -------------------------------------------------------------------
const formats = new Map();
function clockIn(zone) {
  if (!formats.has(zone)) formats.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  return formats.get(zone);
}
/** { y, m, d, h, min, day } in a zone; day counts days since 1970. */
function at(ms, zone) {
  const p = Object.fromEntries(clockIn(zone).formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute, s: p.second, day: dayOf(p.year, p.month, p.day) };
}
function dayOf(y, m, d) { const t = new Date(0); t.setUTCFullYear(y, m - 1, d); return Math.round(t.getTime() / DAY); }
function dateOf(day) { const t = new Date(day * DAY); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), week: t.getUTCDay() }; }
const exists = (y, m, d) => { const t = dateOf(dayOf(y, m, d)); return y >= 1583 && y <= 9999 && t.y === y && t.m === m && t.d === d; };
export const offset = (ms, zone) => { const p = at(ms, zone); return p.day * 1440 + p.h * 60 + p.min - Math.floor(ms / 60000); };   // minutes ahead of UTC
/** The moment a clock in a zone shows this; null in the hour that is skipped or comes twice. */
function moment(day, minutes, zone) {
  const wall = (day * 1440 + minutes) * 60000, hits = new Set();
  for (const guess of [wall - DAY, wall + DAY]) { const ms = wall - offset(guess, zone) * 60000, p = at(ms, zone); if (p.day === day && p.h * 60 + p.min === minutes) hits.add(ms); }
  return hits.size === 1 ? [...hits][0] : null;
}
/** The zone by its proper name ("europe/berlin" too), or '' when there is none like it. */
export const zoneName = (zone) => { try { return typeof zone === 'string' && zone && zone.length < 60 ? new Intl.DateTimeFormat('en-US', { timeZone: zone }).resolvedOptions().timeZone : ''; } catch { return ''; } };
// These places changed their clocks in 2026, and a Node.js from before does not know it: minutes ahead of
// UTC on 21 December 2026, from the time zone database 2026f. Where Node.js says otherwise, its rules are
// old, and the place is left to the model.
const CHANGED = { 'America/Vancouver': -420, 'America/Edmonton': -360, 'America/Winnipeg': -300, 'Africa/Casablanca': 0, 'America/Havana': -240 };
const known = new Map();
export function reliable(zone) {
  if (!(zone in CHANGED)) return true;
  if (!known.has(zone)) known.set(zone, offset(Date.UTC(2026, 11, 21, 12), zone) === CHANGED[zone]);
  return known.get(zone);
}
/** A place, or the places of a land, when the clocks there are known. */
const place = (s, zh) => { const p = placeNamed(s, zh); return p && reliable(p.zone) ? p : null; };
const land = (s, zh) => { const all = landNamed(s, zh)?.filter((p) => reliable(p.zone)); return all?.length ? all : null; };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], ZH_WEEK = '日一二三四五六';
const two = (n) => String(n).padStart(2, '0');
function sayDate(day, zh) { const t = dateOf(day); return zh ? `${t.y}年${t.m}月${t.d}日 星期${ZH_WEEK[t.week]}` : `${WEEK[t.week]}, ${t.d} ${MONTHS[t.m - 1]} ${t.y}`; }
function sayTime(h, min, zh) {
  if (zh) return `${h < 5 ? '凌晨' : h < 9 ? '早上' : h < 12 ? '上午' : h === 12 ? '中午' : h < 18 ? '下午' : '晚上'}${h ? h % 12 || 12 : 0}:${two(min)}`;
  return `${h % 12 || 12}:${two(min)} ${h < 12 ? 'am' : 'pm'}`;
}
const many = (n, one) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
function sayMinutes(all, zh) {
  const h = Math.floor(all / 60), m = all % 60;
  if (zh) return `${h ? `${h}小时` : ''}${m || !h ? `${m}分钟` : ''}`;
  return [h ? many(h, 'hour') : '', m || !h ? many(m, 'minute') : ''].filter(Boolean).join(' ');
}
function sayDays(n, zh) {
  const weeks = Math.floor(n / 7), rest = n % 7;
  if (n < 14) return zh ? `${n}天` : many(n, 'day');
  if (zh) return `${n}天${weeks ? `（${weeks}周${rest ? `零${rest}天` : ''}）` : ''}`;
  return `${many(n, 'day')}${weeks ? ` (${many(weeks, 'week')}${rest ? ` ${many(rest, 'day')}` : ''})` : ''}`;
}

// ---- dates as they are said --------------------------------------------------------------------
const nth = (y, m, week, n) => { const one = dayOf(y, m, 1); return one + ((week - dateOf(one).week + 7) % 7) + 7 * (n - 1); };
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return dayOf(y, Math.floor(n / 31), (n % 31) + 1);
}
// Chinese New Year, Dragon Boat and Mid-Autumn Festival for 2020 to 2050, from the tables of the Hong
// Kong Observatory. The calendar in Node.js is not used: it has New Year 2027 a day late (a new moon
// just before midnight), and a wrong day is worse than none. Other years are left to the model.
const LUNAR = ('1/25,6/25,10/1 2/12,6/14,9/21 2/1,6/3,9/10 1/22,6/22,9/29 2/10,6/10,9/17 1/29,5/31,10/6 2/17,6/19,9/25 2/6,6/9,9/15 '
  + '1/26,5/28,10/3 2/13,6/16,9/22 2/3,6/5,9/12 1/23,6/24,10/1 2/11,6/12,9/19 1/31,6/1,9/8 2/19,6/20,9/27 2/8,6/10,9/16 '
  + '1/28,5/30,10/4 2/15,6/18,9/24 2/4,6/7,9/13 1/24,5/27,10/2 2/12,6/14,9/20 2/1,6/3,9/10 1/22,6/22,9/28 2/10,6/11,9/17 '
  + '1/30,5/31,10/5 2/17,6/19,9/25 2/6,6/8,9/15 1/26,5/29,10/4 2/14,6/15,9/22 2/2,6/4,9/11 1/23,6/23,9/30').split(' ').map((y) => y.split(',').map((d) => d.split('/').map(Number)));
const lunar = (y, which) => (LUNAR[y - 2020] ? dayOf(y, ...LUNAR[y - 2020][which]) : null);
const newYear = (y) => lunar(y, 0);
/** [names said in English, in Chinese, shown, shown in Chinese, day in year y] */
const FEASTS = [
  ["christmas|christmas day|xmas", '圣诞节|圣诞', 'Christmas Day', '圣诞节', (y) => dayOf(y, 12, 25)], ['christmas eve', '平安夜', 'Christmas Eve', '平安夜', (y) => dayOf(y, 12, 24)],
  ['boxing day', '', 'Boxing Day', '节礼日', (y) => dayOf(y, 12, 26)],
  ["new year|new years|new year's|new year's day|new years day", '元旦', "New Year's Day", '元旦', (y) => dayOf(y, 1, 1)], ["new year's eve|new years eve", '跨年夜', "New Year's Eve", '跨年夜', (y) => dayOf(y, 12, 31)],
  ["valentine's day|valentines day|valentine's", '情人节', "Valentine's Day", '情人节', (y) => dayOf(y, 2, 14)], ["st patrick's day|st patricks day|saint patrick's day|st. patrick's day", '', "St Patrick's Day", '圣帕特里克节', (y) => dayOf(y, 3, 17)],
  ['halloween', '万圣节前夜', 'Halloween', '万圣节前夜', (y) => dayOf(y, 10, 31)], ['independence day us|us independence day', '', 'Independence Day (US)', '美国独立日', (y) => dayOf(y, 7, 4)],
  ['easter|easter sunday', '复活节', 'Easter Sunday', '复活节', easter], ['good friday', '', 'Good Friday', '耶稣受难日', (y) => easter(y) - 2],
  ['thanksgiving|thanksgiving day', '感恩节', 'Thanksgiving (US)', '感恩节（美国）', (y) => nth(y, 11, 4, 4)], ['black friday', '黑色星期五', 'Black Friday', '黑色星期五', (y) => nth(y, 11, 4, 4) + 1],
  ['chinese new year|lunar new year', '春节|农历新年|过年', 'Chinese New Year', '春节', newYear], ['', '除夕|年三十|大年三十', "Chinese New Year's Eve", '除夕', (y) => newYear(y) && newYear(y) - 1],
  ['', '元宵节', 'Lantern Festival', '元宵节', (y) => newYear(y) && newYear(y) + 14], ['dragon boat festival', '端午节|端午', 'Dragon Boat Festival', '端午节', (y) => lunar(y, 1)],
  ['mid autumn festival|mid-autumn festival|moon festival', '中秋节|中秋', 'Mid-Autumn Festival', '中秋节', (y) => lunar(y, 2)],
  ['', '国庆节|国庆', 'National Day', '国庆节（中国）', (y) => dayOf(y, 10, 1)], ['', '劳动节|五一劳动节|五一', 'Labour Day', '劳动节', (y) => dayOf(y, 5, 1)], ['', '儿童节', "Children's Day", '儿童节', (y) => dayOf(y, 6, 1)],
];
const feast = (s, zh) => { const f = s && FEASTS.find((x) => x[zh ? 1 : 0].split('|').includes(s)); return f ? { name: f[zh ? 3 : 2], in: f[4] } : null; };
const month = (s) => MONTHS.findIndex((m) => { const low = m.toLowerCase(), t = s.replace(/\.$/, ''); return t === low || (t.length >= 3 && t === low.slice(0, 3)) || (low === 'september' && t === 'sept'); }) + 1;
const year = (s) => {
  if (/^[12]\d{3}$/.test(s)) return Number(s);
  const m = s.match(/^(nineteen|twenty|eighteen) (.+)$/), n = m && enNumber(m[2].replace(/^(?:oh|o) /, ''));
  if (m && n && isWhole(n) && n.n > 0n && n.n < 100n && (n.n >= 10n || /^(?:oh|o) /.test(m[2]))) return { eighteen: 1800, nineteen: 1900, twenty: 2000 }[m[1]] + Number(n.n);
  const t = /^two thousand/.test(s) ? enNumber(s) : null;
  return t && t.n < 2100n ? Number(t.n) : 0;
};
const dayNumber = (s) => { const n = /^[1-9]\d?$/.test(s) ? Number(s) : enOrdinal(s) ?? (enNumber(s) && isWhole(enNumber(s)) ? Number(enNumber(s).n) : 0); return n >= 1 && n <= 31 ? n : 0; };
const YEAR = '(?:[12]\\d{3}|(?:eighteen|nineteen|twenty) [a-z -]+|two thousand[a-z -]*)';

/** A date as it is said: { day, name? } when it names one day, { in: (year) => day, name? } when it comes every
 *  year, { week: 0..6 } for a weekday; or null. "3/5" is March or May: null. */
function enDate(text, today) {
  const s = text.replace(/^(?:on |the date )/, '').trim();
  if (/^today$|^now$/.test(s)) return { day: today };
  if (s === 'tomorrow') return { day: today + 1 };
  if (s === 'yesterday') return { day: today - 1 };
  if (s === 'the day after tomorrow') return { day: today + 2 };
  if (s === 'the day before yesterday') return { day: today - 2 };
  const iso = s.match(/^([12]\d{3})-(\d\d)-(\d\d)$/);
  if (iso) { const [y, m, d] = iso.slice(1).map(Number); return exists(y, m, d) ? { day: dayOf(y, m, d) } : null; }
  const w = WEEK.findIndex((d) => d.toLowerCase() === s.replace(/^(?:this|this coming|the coming) /, ''));
  // on a Friday, "this Wednesday" can be the one that has been or the one to come
  if (w >= 0) return /^this (?!coming)/.test(s) && (w + 6) % 7 < (dateOf(today).week + 6) % 7 ? null : { week: w };
  const nthDay = first(s, 'the (?<n>.+)'), number = nthDay && enOrdinal(nthDay.n);
  if (number && number <= 31) return { monthly: number };
  const now = dateOf(today);
  if (/^the end of (?:the|this) year$/.test(s)) return { day: dayOf(now.y, 12, 31) };
  if (/^the end of (?:the|this) month$/.test(s)) return { day: dayOf(now.y, now.m + 1, 0) };
  // with a year, or this / next / last year
  const m = first(s, `(?:the )?(?<d>[a-z\\d-]+(?: (?:one|two|three|four|five|six|seven|eight|nine|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth))?)(?: day)?(?: of)? (?<m>[a-z]+\\.?)(?: (?:in )?(?<y>${YEAR}|this year|next year|last year))?`);
  const n = first(s, `(?<m>[a-z]+\\.?) (?:the )?(?<d>[a-z\\d-]+?(?: (?:one|two|three|four|five|six|seven|eight|nine|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth))?)(?: (?:in )?(?<y>${YEAR}|this year|next year|last year))?`);
  const hit = [n, m].find((x) => x && month(x.m) && dayNumber(x.d));
  const which = (y) => (y === 'this year' ? now.y : y === 'next year' ? now.y + 1 : y === 'last year' ? now.y - 1 : year(y));
  if (hit) {
    const mo = month(hit.m), d = dayNumber(hit.d);
    if (hit.y) { const y = which(hit.y); return y && exists(y, mo, d) ? { day: dayOf(y, mo, d) } : null; }
    return exists(2000, mo, d) ? { in: (y) => (exists(y, mo, d) ? dayOf(y, mo, d) : null) } : null;
  }
  const f = first(s, `(?:the )?(?<f>.+?)(?: (?:in |of )?(?<y>${YEAR}|this year|next year|last year))?`), named = f && feast(f.f, false);
  if (!named) return null;
  if (!f.y) return named;
  const y = which(f.y), day = y && y >= 1583 ? named.in(y) : null;
  return day ? { day, name: named.name } : null;
}
function zhDate(s, today, taiwan) {
  const near = { 今天: 0, 现在: 0, 明天: 1, 后天: 2, 大后天: 3, 昨天: -1, 前天: -2 };
  if (Object.hasOwn(near, s)) return { day: today + near[s] };
  // 这周三 is in this week, which starts on Monday, also when it is over; 下周三 is in the next
  const w = s.match(/^(这|本|下|上)?(?:个)?(?:星期|周|礼拜)([一二三四五六日天])$/);
  if (w) {
    const n = '一二三四五六日'.indexOf(w[2].replace('天', '日'));
    return w[1] ? { day: today - ((dateOf(today).week + 6) % 7) + n + (w[1] === '下' ? 7 : w[1] === '上' ? -7 : 0) } : { week: (n + 1) % 7 };
  }
  const alone = s.match(/^(?:这个月)?([\d一二三四五六七八九十]{1,3})[号日]$/), nth = alone && zhNumber(alone[1]);
  if (nth && isWhole(nth) && nth.n > 0n && nth.n < 32n) return { monthly: Number(nth.n) };
  const now = dateOf(today), which = (y) => ({ 今年: now.y, 明年: now.y + 1, 后年: now.y + 2, 去年: now.y - 1 }[y] ?? zhYear(y.replace(/年$/, '')));
  const m = s.match(/^(?:((?:[\d零〇一二三四五六七八九]{4}年)|今年|明年|后年|去年)的?)?([\d一二三四五六七八九十]{1,2})月([\d一二三四五六七八九十]{1,3})[号日]$/);
  if (m) {
    const [mo, d] = [m[2], m[3]].map((x) => { const n = zhNumber(x); return n && isWhole(n) ? Number(n.n) : 0; });
    if (m[1]) { const y = which(m[1]); return y && mo && d && exists(y, mo, d) ? { day: dayOf(y, mo, d) } : null; }
    return mo && d && exists(2000, mo, d) ? { in: (y) => (exists(y, mo, d) ? dayOf(y, mo, d) : null) } : null;
  }
  const f = s.match(/^((?:[\d零〇一二三四五六七八九]{4}年)|今年|明年|后年|去年)?的?(.+)$/), named = f && feast(f[2], true);
  // Taiwan keeps other days; 今年除夕 can be the one before or after this year's Spring Festival
  if (!named || (taiwan && /国庆|儿童/.test(f[2])) || (f[1] && /除夕|三十/.test(f[2]))) return null;
  if (!f[1]) return named;
  const y = which(f[1]), day = y ? named.in(y) : null;
  return day ? { day, name: named.name } : null;
}
/** The day meant, seen from today: the next one, or the last one for "since" and "was". */
function settle(date, today, back = false) {
  if (!date) return null;
  if (date.day !== undefined) return date.day;
  if (date.monthly) { for (let n = 0; Math.abs(n) < 62; n += back ? -1 : 1) if (dateOf(today + n).d === date.monthly) return today + n; return null; }
  if (date.week !== undefined) { const ahead = (date.week - dateOf(today).week + 7) % 7; return back ? today - ((7 - ahead) % 7 || 7) : today + ahead; }
  const y = dateOf(today).y;
  for (const n of back ? [0, -1, -2, -3, -4, -5, -6, -7, -8] : [0, 1, 2, 3, 4, 5, 6, 7, 8]) { const day = date.in(y + n); if (day !== null && (back ? day <= today : day >= today)) return day; }
  return null;
}

/** The day a date without a year most likely means when something is counted from it: the nearest one. */
function nearest(date, today) {
  const ahead = settle(date, today);
  if (!date || date.day !== undefined) return ahead;
  if (date.week !== undefined) return ahead === today ? null : ahead;
  const back = settle(date, today, true);
  return back === null || (ahead !== null && ahead - today <= today - back) ? ahead : back;
}

// ---- times of day and lengths -------------------------------------------------------------------
/** Minutes since midnight, or null: "3 pm", "3:30 p.m.", "half past" is left out, "15:00", "noon". A
 *  bare "3" or "9:30" can be morning or evening: null. */
function enClock(text) {
  // Whisper writes 5:30 pm as "530 pm", "5.30 p.m." and "530p", too
  const s = text.replace(/^at /, '').replace(/([ap])\.\s?m\.?/g, '$1m').replace(/^(\d{1,2}):?([0-5]\d) ?([ap])m?$/, '$1:$2 $3m').trim();
  if (s === 'noon' || s === 'midday' || s === '12 noon') return 720;
  if (s === 'midnight' || s === '12 midnight') return 0;
  const m = s.match(/^(\d{1,2})(?:[:.](\d\d))?\s?(am|pm)$/) ?? s.match(/^([a-z]+)(?: ([a-z]+(?:[ -][a-z]+)?))? ?(am|pm|o'clock in the (?:morning|afternoon|evening))$/) ?? s.match(/^(\d{1,2})(?::(\d\d))?(?: o'clock)? in the (morning|afternoon|evening)$/) ?? s.match(/^(\d{1,2})(?::(\d\d))? (?:o'clock )?at (night)$/);
  if (m) {
    const n = (x) => (/^\d/.test(x) ? Number(x) : (() => { const v = enNumber(x); return v && isWhole(v) ? Number(v.n) : NaN; })());
    const h = n(m[1]), min = m[2] ? n(m[2]) : 0;
    if (!(h >= 1 && h <= 12 && min >= 0 && min < 60) || (m[2] && /^[a-z]/.test(m[2]) && min < 10)) return null;
    if (/evening/.test(m[3]) && (h < 5 || h === 12)) return null;
    if (/night/.test(m[3]) && (h < 7 || h === 12)) return null;
    if (/afternoon/.test(m[3]) && h > 6 && h !== 12) return null;
    return ((h % 12) + (/^am$|morning/.test(m[3]) ? 0 : 12)) * 60 + min;
  }
  const day = s.match(/^(1[3-9]|2[0-3]|0\d):?([0-5]\d)$/);
  return day && (s.includes(':')) ? Number(day[1]) * 60 + Number(day[2]) : null;
}
function zhClock(s) {
  if (s === '中午' || s === '正午') return 720;
  if (s === '午夜' || s === '半夜十二点') return 0;
  const m = s.match(/^(凌晨|早上|早晨|上午|中午|下午|傍晚|晚上)?([\d零一二两三四五六七八九十]{1,3})(?:点|:|：)(?:钟|整)?(半|一刻|三刻|[\d零一二三四五六七八九十]{1,3})?分?$/);
  if (!m) return null;
  const n = (x) => { const v = zhNumber(x.replace(/^[零0](?=.)/, '')); return v && isWhole(v) ? Number(v.n) : NaN; };
  const h = n(m[2]), min = !m[3] ? 0 : m[3] === '半' ? 30 : m[3] === '一刻' ? 15 : m[3] === '三刻' ? 45 : n(m[3]);
  if (!(h >= 0 && h < 24 && min >= 0 && min < 60)) return null;
  if (!m[1]) return h > 12 ? h * 60 + min : null;
  if (h > 12) return /下午|晚上|傍晚/.test(m[1]) ? h * 60 + min : null;
  if (/凌晨|早|上午/.test(m[1])) return h === 0 ? min : h < 12 ? h * 60 + min : m[1] === '凌晨' ? min : null;
  if (m[1] === '中午') return h === 12 ? 720 + min : h === 11 ? 660 + min : h <= 2 ? (h + 12) * 60 + min : null;
  if (h === 12) return m[1] === '晚上' ? null : m[1] === '下午' ? 720 + min : null;
  if (h === 0 || (m[1] === '下午' && h > 7) || (m[1] === '晚上' && h < 5)) return null;
  return (h + 12) * 60 + min;
}
/** "3 hours and 20 minutes", "an hour and a half", "half an hour", "two weeks": { minutes } or { days } or { months }, or null. */
function enSpan(text) {
  const s = text.replace(/^(?:exactly |another )/, '').replace(/-/g, ' ').trim();
  if (/^half an hour$|^a half hour$/.test(s)) return { minutes: 30 };
  if (/^(?:a )?quarter of an hour$/.test(s)) return { minutes: 15 };
  const half = s.match(/^(?:an?|one) (hour|minute|day|week) and a half$/);
  if (half) return half[1] === 'hour' ? { minutes: 90 } : null;
  let minutes = 0, days = 0, months = 0, seen = [], rest = s;
  while (rest) {
    const m = rest.match(/^(?:and )?(.+?) (minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|fortnights?)(?: (?=\S)|$)/);
    if (!m) return null;
    const v = enNumber(/^an?$/.test(m[1]) ? 'one' : m[1]), u = m[2].replace(/s$/, '').replace('min', 'minute').replace('minuteute', 'minute').replace(/^hr$/, 'hour');
    if (!v || v.n < 0n || seen.includes(u)) return null;
    seen.push(u); rest = rest.slice(m[0].length);
    const n = toFloat(v);
    if (u === 'minute') { if (!isWhole(v)) return null; minutes += n; } else if (u === 'hour') { if (!Number.isInteger(n * 60)) return null; minutes += n * 60; } else {
      if (!isWhole(v)) return null;
      if (u === 'day') days += n; else if (u === 'week') days += 7 * n; else if (u === 'fortnight') days += 14 * n; else months += u === 'month' ? n : 12 * n;
    }
  }
  if ([minutes > 0, days > 0, months > 0].filter(Boolean).length !== 1 || minutes > 14400000 || days > 1000000 || months > 12000) return null;
  return minutes ? { minutes } : days ? { days } : { months };
}
function zhSpan(s) {
  let minutes = 0, days = 0, months = 0, rest = s.replace(/^再过/, ''), n = 0;
  while (rest) {
    const m = rest.match(/^(半|[\d.一二两三四五六七八九十百]+)(?:个)?(半)?(分钟|小时|钟头|天|日|周|星期|礼拜|月|年)(?:零)?/);
    if (!m || ++n > 3) return null;
    const v = zhNumber(m[1]);
    if (!v || (m[2] && m[1] === '半')) return null;
    const x = toFloat(v) + (m[2] ? 0.5 : 0);
    rest = rest.slice(m[0].length);
    if (m[3] === '分钟') minutes += x; else if (/小时|钟头/.test(m[3])) minutes += x * 60; else if (/天|日/.test(m[3])) days += x; else if (/周|星期|礼拜/.test(m[3])) days += 7 * x; else months += m[3] === '月' ? x : 12 * x;
  }
  if (![minutes, days, months].every(Number.isInteger) || [minutes > 0, days > 0, months > 0].filter(Boolean).length !== 1 || minutes > 14400000 || days > 1000000 || months > 12000) return null;
  return minutes ? { minutes } : days ? { days } : { months };
}
/** So many days or months from a day; null when that month has no such day. */
function move(day, span, sign) {
  if (span.days) return inRange(day + sign * span.days);
  if (!span.months) return null;
  const t = dateOf(day), all = t.y * 12 + t.m - 1 + sign * span.months, y = Math.floor(all / 12), m = (all % 12) + 1;
  return exists(y, m, t.d) ? dayOf(y, m, t.d) : null;
}
const inRange = (day) => (dateOf(day).y >= 1583 && dateOf(day).y <= 9999 ? day : null);

// ---- answers -----------------------------------------------------------------------------------
const label = (p, zh) => (p.mine ? (zh ? '你这里' : 'your time') : zh ? p.zh : p.en);
/** here: today's day where the person is, so that another day gets its name. */
function timeIn(ms, zone, p, zh, here) {
  const t = at(ms, zone);
  const off = here === undefined ? 9 : t.day - here, name = !off && !p ? '' : (zh ? { '-1': '昨天，', 0: '今天，', 1: '明天，' } : { '-1': 'Yesterday, ', 0: 'Today, ', 1: 'Tomorrow, ' })[off] ?? '';
  return `${sayTime(t.h, t.min, zh)}${p ? (zh ? `，${label(p, zh)}` : ` in ${label(p, zh)}`) : ''}\n${name}${sayDate(t.day, zh)}`;
}
const table = (places, ms, zh) => places.map((p) => { const t = at(ms, p.zone), w = dateOf(t.day).week; return `${p.mine && !zh ? 'Here' : label(p, zh)}${zh ? '：' : ': '}${sayTime(t.h, t.min, zh)}${zh ? '，周' + ZH_WEEK[w] : `, ${WEEK[w].slice(0, 3)}`}`; }).join('\n');
function difference(a, b, now, zh) {
  const d = offset(now, b.zone) - offset(now, a.zone), text = sayMinutes(Math.abs(d), zh);
  if (!d) return zh ? `${label(b, zh)}和${label(a, zh)}现在时间相同` : `${label(b)} and ${label(a)} have the same time now`;
  const line = zh ? `${label(b, zh)}现在比${label(a, zh)}${d > 0 ? '快' : '慢'}${text}` : `${label(b)} is ${text} ${d > 0 ? 'ahead of' : 'behind'} ${label(a)} now`;
  return `${line}\n${table([a, b], now, zh)}`;
}
/** A time of day at one place, told for another. */
function translate(minutes, from, to, now, zh) {
  const day = at(now, from.zone).day, ms = moment(day, minutes, from.zone);
  if (ms === null) return null;
  const t = at(ms, to.zone), rest = t.day === day ? '' : t.day > day ? (zh ? '（第二天）' : ', the next day') : (zh ? '（前一天）' : ', the day before');
  const a = sayTime(Math.floor(minutes / 60), minutes % 60, zh), b = sayTime(t.h, t.min, zh);
  return zh ? `${label(to, zh)}${b}${rest}\n${label(from, zh)}${a}的时候` : `${b} ${to.mine ? label(to) : `in ${label(to)}`}${rest}\nwhen it is ${a} ${from.mine ? label(from) : `in ${label(from)}`}`;
}
function count(day, today, name, zh, { since = false } = {}) {
  const n = day - today, head = `${name ? `${name}${zh ? '：' : ': '}` : ''}${sayDate(day, zh)}`;
  if (n === 0) return `${head}\n${zh ? '就是今天' : 'That is today'}`;
  if (since) return n > 0 ? null : zh ? `过去了${sayDays(-n, zh)}\n${head}` : `${sayDays(-n, zh)} ago\n${head}`;
  return n < 0 ? null : zh ? `还有${sayDays(n, zh)}\n${head}` : `in ${sayDays(n, zh)}\n${head}`;
}
function weekNumber(day) {                                                 // ISO 8601: week 1 has the year's first Thursday
  const thursday = day - ((dateOf(day).week + 6) % 7) + 3, y = dateOf(thursday).y;
  return { y, week: Math.floor((thursday - dayOf(y, 1, 1)) / 7) + 1 };
}
const leap = (y) => exists(y, 2, 29);

/** ctx: { now (ms), zone }. An English sentence, with or without its question word. */
export function enTimes(s, ctx) {
  if (!reliable(ctx.zone)) return null;
  const { now, zone } = ctx, here = { zone, mine: true }, t0 = at(now, zone), today = t0.day;
  let m;
  const where = (x) => (/^(?:here|my time|local time|my time zone)$/.test(x) ? here : place(x.replace(/^(?:in |the time in )/, '').replace(/ time$/, '')) ?? place(x.replace(/^in /, '')));
  s = s.replace(/^(?:what time is it|what's the time|what is the time|what time it is|what the time is|the time|the current time|current time|what is the current time|what's the current time|what is the local time|time)\b(?! (?:zone )?difference)/, 'TIME').replace(/^TIME (?:right now |now |at the moment |currently )/, 'TIME ').replace(/(?<! from) (?:right now|now|at the moment|currently)$/, '');
  if (/^TIME(?: here)?$|^(?:do you have|have you got) the time$/.test(s)) return timeIn(now, zone, null, false);
  if ((m = first(s, 'TIME (?:over )?(?:in|at) (?<p>.+)', 'TIME (?<p>gmt|utc)', '(?:the )?(?<p>.+) time'))) {
    const p = where(m.p), several = land(m.p);
    if (p?.mine) return timeIn(now, zone, null, false);
    if (p) return timeIn(now, p.zone, p, false, today);
    if (several) return table(several, now, false);
    const span = s.startsWith('TIME') && enSpan(m.p.replace(/ from$/, ''));
    if (span?.minutes) return timeIn(now + span.minutes * 60000, zone, null, false, today);
  }
  if ((m = first(s, 'what time (?:will it be|is it|is it going to be|it will be) (?:in )?(?<span>.+?)(?: from now)?'))) { const span = enSpan(m.span); if (span?.minutes) return timeIn(now + span.minutes * 60000, zone, null, false, today); }
  if ((m = first(s, 'what time was it (?<span>.+) ago'))) { const span = enSpan(m.span); if (span?.minutes) return timeIn(now - span.minutes * 60000, zone, null, false, today); }
  // two places
  if ((m = first(s, "(?:what(?: is|'s) |how (?:much|big) is )?(?:the )?time (?:zone )?difference (?:between|from) (?<a>.+?) (?:and|to) (?<b>.+)", "(?:what(?: is|'s) )?(?:the )?time (?:zone )?difference (?:with|to) (?<b>.+)",
    'how many hours (?<how>ahead|behind) (?:of us )?is (?<b>.+?)(?: (?:of|from) (?<a>.+))?', 'how many hours (?<how>ahead|behind)(?: of)? (?<a>.+?) is (?<b>.+)', 'how many hours is (?<b>.+?) (?<how>ahead|behind)(?: of)?(?: (?<a>.+))?'))) {
    const a = m.a ? where(m.a.replace(/^(?:us|me)$/, 'here')) : here, b = where(m.b);
    return a && b ? difference(a, b, now, false) : null;
  }
  // "3 pm in London" somewhere else
  if ((m = first(s, '(?:if|when) (?:it is|it\'s|its) (?<c>.+?) (?:in (?<a>.+?)|(?<h>here)) (?:then )?what time (?:is it|is that|would it be|will it be) (?:in (?<b>.+?)|(?<h2>here|for me))', '(?:TIME|what time (?:is that|would it be|will it be)) (?:in (?<b>.+?)|(?<h2>here|for me)) (?:if|when) (?:it is|it\'s|its) (?<c>.+?) (?:in (?<a>.+?)|(?<h>here))',
    "(?:what time is |what(?: is|'s) )(?<c>.+?(?:[ap]\\.? ?m\\.?|noon|midnight|\\d:\\d\\d)) (?:in )?(?<a>.+?) (?:in|to) (?<b>.+)", "(?:convert )?(?<c>.+?(?:[ap]\\.? ?m\\.?|noon|midnight|\\d:\\d\\d)) (?:in )?(?<a>.+?) (?:in|to) (?<b>.+)"))) {
    const c = enClock(m.c), a = m.h ? here : m.a && where(m.a), b = m.h2 ? here : m.b && where(m.b);
    // "9 am here in New York" on its own can mean that here is New York
    if (c !== null && a && b && a.zone !== b.zone && (!a.mine || /^(?:if|when|what|TIME)/.test(s))) return translate(c, a, b, now, false);
  }
  // counting hours
  if ((m = first(s, 'how (?:long|many hours|many minutes|much time)(?: is it| is there| are there| is left| do i have| left)? (?:until|till|to|before) (?<c>.+)'))) {
    const c = enClock(m.c.replace(/ (?:today|tonight|tomorrow)$/, ''));
    if (c !== null) {
      const mins = t0.h * 60 + t0.min, later = c <= mins || / tomorrow$/.test(m.c) ? 1 : 0, ms = moment(today + later, c, zone);
      if (ms === null || (later && / (?:today|tonight)$/.test(m.c))) return null;
      return `${sayMinutes(Math.round((ms - (now - t0.s * 1000 - (now % 1000))) / 60000), false)}\nfrom ${sayTime(t0.h, t0.min)} to ${sayTime(Math.floor(c / 60), c % 60)}${later ? ' tomorrow' : ''}`;
    }
  }
  if ((m = first(s, 'how (?:long|many hours|much time)(?: is it| is there| are there| is)? (?:between|from) (?<a>.+?) (?:and|to|until|till) (?<b>.+)'))) {
    const a = enClock(m.a), b = enClock(m.b);
    if (a !== null && b !== null && a !== b) return `${sayMinutes((b - a + 1440) % 1440, false)}\nfrom ${sayTime(Math.floor(a / 60), a % 60)} to ${sayTime(Math.floor(b / 60), b % 60)}${b < a ? ' the next day' : ''}`;
  }
  // the date
  if (/^(?:what day is it|what day is today|what day is it today|what is today|what's today|what(?: is|'s) (?:the date|today's date|the date today|the day today|the day|the current date|todays date)|what date is it|what date is today|what date is it today|today's date|todays date|the date|the date today|what day it is|what the date is|what day of the week is it today|which day is it(?: today)?|what day of the week is today|what is the day of the week)$/.test(s) || s === 'what day of the week is it') return sayDate(today);
  if ((m = first(s, "what(?: day| date) is it in (?<p>.+)", "what(?: is|'s) the date in (?<p>.+)"))) { const p = where(m.p); if (p) return `${sayDate(at(now, p.zone).day)}\nin ${label(p)}`; }
  if (/^what year (?:is it|it is|is this)$/.test(s)) return String(t0.y);
  if (/^what month is (?:it|this)$/.test(s)) return `${MONTHS[t0.m - 1]} ${t0.y}`;
  if (/^what (?:week|week number|calendar week|week of the year) is (?:it|this)$|^what(?: is|'s) the week number$/.test(s)) return `Week ${weekNumber(today).week} of ${weekNumber(today).y}\n(weeks start on Monday)`;
  if ((m = first(s, "(?:what(?: is|'s) )?(?<d>tomorrow|yesterday)(?:'?s date)?", "what (?:day|date) (?:is|was|will) (?<d>tomorrow|yesterday)(?: be)?", "what (?:day|date) (?:is it|will it be) (?<d>tomorrow)", "what(?: is|'s) the (?:date|day) (?<d>tomorrow)", "what (?:day|date) was it (?<d>yesterday)"))) return s === m.d ? null : `${m.d === 'tomorrow' ? 'Tomorrow' : 'Yesterday'}: ${sayDate(today + (m.d === 'tomorrow' ? 1 : -1))}`;
  // so many days from here
  if ((m = first(s, "(?:what(?: is|'s) (?:the )?(?:date|day)|what (?:day|date)(?: of the week)? (?:is it|will it be|is|will be)) (?:in )?(?<span>.+?)(?: (?<how>from now|from today|from tomorrow|from yesterday))?", '(?:what (?:day|date) (?:was it|was)|what was the (?:date|day)) (?<span>.+?) (?<how>ago)', "(?:what(?: is|'s) (?:the date |the day )?|what (?:day|date) (?:is|was) )?(?<span>.+?) (?<how>from today|from now|from tomorrow|ago)"))) {
    const span = enSpan(m.span);
    if (span && !span.minutes) {
      const from = today + (/tomorrow/.test(m.how ?? '') ? 1 : /yesterday/.test(m.how ?? '') ? -1 : 0), day = move(from, span, m.how === 'ago' ? -1 : 1);
      return day === null ? null : `${sayDate(day)}\n${m.span} ${m.how === 'ago' ? 'ago' : m.how ?? 'from now'}`;
    }
  }
  if ((m = first(s, "(?:what(?: is|'s) (?:the date |the day )?|what (?:day|date) (?:is|was|will be|falls) )?(?<span>.+?) (?<how>after|before|from) (?<d>.+)"))) {
    const span = enSpan(m.span), date = span && !span.minutes && enDate(m.d, today), from = nearest(date, today);
    if (from !== null && from !== undefined) { const day = move(from, span, m.how === 'before' ? -1 : 1); return day === null ? null : `${sayDate(day)}\n${m.span} ${m.how} ${sayDate(from)}`; }
  }
  // until, since, between
  const COUNT = 'how (?:many (?:more )?(?:days|weeks|sleeps)|long)';
  if ((m = first(s, `${COUNT}(?: (?:is it|are there|is there|are left|left|is left|do we have|do i have|to go|away is))? (?:until|till|til|to|before) (?<d>.+)`, 'how many days away is (?<d>.+)', '(?:the )?(?:number of )?days (?:until|till|to) (?<d>.+)', '(?:the )?countdown to (?<d>.+)'))) {
    const date = enDate(m.d, today);
    let day = settle(date, today);
    if (date?.week !== undefined && day === today) day += 7;
    return day === null ? null : count(day, today, date.name, false);
  }
  if ((m = first(s, 'how many days (?:are )?(?:left|remain|remaining|are left|are there left) (?:in |of )?(?:the |this )(?<w>year|month)'))) { const day = m.w === 'year' ? dayOf(t0.y, 12, 31) : dayOf(t0.y, t0.m + 1, 0); return `${many(day - today, 'day')} left after today\nThe last is ${sayDate(day)}`; }
  if ((m = first(s, `${COUNT}(?: (?:is it|has it been|have passed|ago is|ago was|have gone by))? since (?<d>.+)`, `how long ago (?:is|was) (?<d>.+)`))) { const date = enDate(m.d, today), day = settle(date, today, true); return day === null ? null : count(day, today, date.name, false, { since: true }); }
  if ((m = first(s, `${COUNT}(?: (?:is it|are there|is there|are))? (?:between|from) (?<a>.+?) (?:and|to|until|till) (?<b>.+)`))) {
    const a = enDate(m.a, today), b = enDate(m.b, today);
    if (!a || !b || a.week !== undefined || b.week !== undefined) return null;
    return between(a, b, today, false);
  }
  // weekdays and feasts
  if ((m = first(s, "what (?:day|weekday)(?: of the week)? (?:is|will|does) (?<d>.+?)(?: (?:be|fall|land))?(?: on)?(?<y> this year| next year)?", "what (?:day|weekday)(?: of the week)? (?<was>was) (?<d>.+?)(?: on)?", "(?:when|what date)(?: is|'s) (?<d>.+)", 'on what day (?:of the week )?(?:is|does) (?<d>.+?)(?: fall)?', "what(?: is|'s) the date of (?<d>.+)", 'when (?<was>was) (?<d>.+)'))) {
    const next = m.d.match(/^next (.+)$/), week = next && WEEK.findIndex((d) => d.toLowerCase() === next[1]);
    if (week >= 0 && next) { const soon = settle({ week }, today + 1); return `The coming ${WEEK[week]}: ${sayDate(soon).split(', ')[1]}\nThe one after: ${sayDate(soon + 7).split(', ')[1]}`; }
    const date = enDate(`${m.d}${m.y ?? ''}`, today);
    if (!date || date.week !== undefined && s.startsWith('what day')) return null;
    if (/^(?:today|tomorrow|yesterday|now)$/.test(m.d)) return null;
    const day = settle(date, today, Boolean(m.was));
    return day === null ? null : `${sayDate(day)}${date.name ? `\n${date.name}` : ''}${day === today ? '\nThat is today' : ''}`;
  }
  if ((m = first(s, '(?:is|was|will) (?<y>\\d{4})(?: be)? a leap year', 'is (?:it|this|this year) a leap year'))) { const y = Number(m.y ?? t0.y); return y < 1583 ? null : leap(y) ? `Yes, ${y} is a leap year:\nFebruary has 29 days` : `No, ${y} is not a leap year:\nFebruary has 28 days`; }
  if ((m = first(s, `how many days (?:are |are there |does )?(?:in |there in )?(?<m>[a-z]+)(?: have)?(?: (?<y>[12]\\d{3}))?`)) && month(m.m)) { const mo = month(m.m), y = Number(m.y ?? t0.y); return y < 1583 ? null : `${MONTHS[mo - 1]}${mo === 2 || m.y ? ` ${y}` : ''} has ${dateOf(dayOf(y, mo + 1, 0)).d} days`; }
  if ((m = first(s, 'how old (?:am i|are you|is someone|is somebody|is a person|would i be|will i be)(?: today| now)? (?:if |when )?(?:i was |i am |i\'m |they were |who was |who is |they are )?born (?:on |in )?(?<d>.+)'))) {
    const date = enDate(m.d, today);
    if (date?.day === undefined || date.day > today) return null;
    const b = dateOf(date.day), age = t0.y - b.y - (t0.m < b.m || (t0.m === b.m && t0.d < b.d) ? 1 : 0);
    return `${many(age, 'year')} old\nborn ${sayDate(date.day)}`;
  }
  return null;
}
function between(a, b, today, zh) {
  if (a.monthly || b.monthly) return null;
  const from = a.day ?? (b.day !== undefined ? a.in(dateOf(b.day).y) : nearest(a, today));
  if (from === null) return null;
  let to = b.day ?? b.in(dateOf(from).y);
  if (to !== null && to < from && b.day === undefined) to = b.in(dateOf(from).y + 1);
  if (to === null || to < from) return null;
  return zh ? `${sayDays(to - from, zh)}\n${sayDate(from, zh)}\n到 ${sayDate(to, zh)}` : `${sayDays(to - from)}\n${sayDate(from)}\nto ${sayDate(to)}`;
}

/** A Chinese sentence (simplified, without spaces). */
export function zhTimes(s, ctx) {
  if (!reliable(ctx.zone)) return null;
  const { now, zone } = ctx, here = { zone, mine: true }, t0 = at(now, zone), today = t0.day;
  const where = (x) => (/^(?:这里|这边|我这里|我这边|本地|当地)$/.test(x) ? here : place(x.replace(/(?:那边|那里|当地)?(?:的)?(?:时间)?$/, ''), true) ?? place(x, true));
  let m;
  s = s.replace(/(?:了|呢|啊|呀)$/, '');
  const ASK = '(?:是)?(?:几点(?:钟|几分)?|什么时间|几时)';
  if (new RegExp(`^(?:(?:现在|此刻|目前)(?:的)?(?:时间)?${ASK}|几点(?:钟)?|现在(?:的)?时间(?:是多少)?)$`).test(s)) return timeIn(now, zone, null, true);
  if ((m = first(s, `(?:现在|此刻|目前)?(?:在)?(?<p>.+?)(?:那边|那里|当地)?(?:的)?(?:时间)?(?:现在)?(?:的)?(?:时间)?${ASK}`, '(?<p>.+?)现在(?:的)?时间(?:是多少)?', '现在(?<p>.+?)(?:的)?时间(?:是多少)?'))) {
    const p = where(m.p), several = land(m.p, true);
    if (p?.mine) return timeIn(now, zone, null, true);
    if (p) return timeIn(now, p.zone, p, true, today);
    if (several) return table(several, now, true);
    const span = first(m.p, '(?<n>.+?)(?:后|之后|以后)'), len = span && zhSpan(span.n);
    if (len?.minutes) return timeIn(now + len.minutes * 60000, zone, null, true, today);
    const past = first(m.p, '(?<n>.+?)(?:前|之前|以前)'), ago = past && zhSpan(past.n);
    if (ago?.minutes) return timeIn(now - ago.minutes * 60000, zone, null, true, today);
  }
  if ((m = first(s, '(?<a>.+?)(?:和|跟|与|到)(?<b>.+?)(?:之间)?(?:的)?(?:时差(?:是)?(?:多少|多久|几个小时|几小时|多少小时)?|(?:相)?差(?:了)?(?:几个小时|几小时|多少小时|多少个小时)|时间(?:相)?差多少)', '(?<a>.+?)比(?<b>.+?)(?:快|慢|早|晚)(?:几个小时|几小时|多少小时|多少个小时)'))) { const a = where(m.a), b = where(m.b); if (a && b) return difference(a, b, now, true); }
  if ((m = first(s, '(?<a>.+?)(?:时间)?(?<c>(?:凌晨|早上|早晨|上午|中午|下午|傍晚|晚上).+?)(?:的时候)?(?:是|等于)?(?:时)?(?<b>.+?)(?:时间)?(?:是)?几点(?:钟)?')) && where(m.a)) {
    // the end of the time of day is where a place begins: try every cut
    const all = m.c + m.b;
    for (let i = 2; i < all.length; i++) { const c = zhClock(all.slice(0, i).replace(/(?:的时候|时|是|等于)$/, '')), b = where(all.slice(i).replace(/^(?:的时候|时|是|等于)+/, '')), a = where(m.a); if (c !== null && a && b && a.zone !== b.zone) return translate(c, a, b, now, true); }
  }
  if ((m = first(s, '(?<all>(?:凌晨|早上|早晨|上午|中午|下午|傍晚|晚上).+)时间(?:是|等于)(?<b>.+?)(?:时间)?(?:的)?几点(?:钟)?'))) {
    for (let i = 2; i < m.all.length; i++) { const c = zhClock(m.all.slice(0, i)), a = where(m.all.slice(i)), b = where(m.b); if (c !== null && a && b) return translate(c, a, b, now, true); }
  }
  if (/^(?:今天|现在)(?:是)?(?:几号|几月几号|几月几日|几日|星期几|周几|礼拜几|什么日期|哪天|哪一天)(?:星期几|周几)?$|^(?:今天的|今天)日期(?:是什么|是多少)?$/.test(s)) return sayDate(today, true);
  if (/^(?:今年|现在)(?:是)?(?:哪一年|哪年|几几年|几年|什么年份)$/.test(s)) return `${t0.y}年`;
  if (/^(?:现在|这个月|今天)(?:是)?几月(?:份)?$/.test(s)) return `${t0.y}年${t0.m}月`;
  if (/^(?:这周|本周|现在|今天)(?:是)?(?:今年)?(?:的)?第几周$/.test(s)) return `${weekNumber(today).y}年第${weekNumber(today).week}周\n（每周从星期一开始）`;
  const DATE = '(?:是)?(?:几号|几月几号|几月几日|星期几|周几|礼拜几|哪天|哪一天|什么时候|什么日期|几月几号星期几|几号星期几)';
  if ((m = first(s, `(?<span>.+?)(?<how>后|之后|以后|前|之前|以前)(?:的今天)?${DATE}`))) {
    const span = zhSpan(m.span.replace(/^再过/, '')), sign = /后/.test(m.how) ? 1 : -1;
    if (span && !span.minutes) { const day = move(today, span, sign); return day === null ? null : `${sayDate(day, true)}\n${m.span}${m.how}`; }
  }
  if ((m = first(s, `再过(?<span>.+?)${DATE}`))) { const span = zhSpan(m.span), day = span && !span.minutes ? move(today, span, 1) : null; if (day !== null) return `${sayDate(day, true)}\n${m.span}后`; }
  if ((m = first(s, '(?:今年|这一年)(?:还有|还剩)(?:下)?(?:多少天|几天)', '(?<month>这个月|本月)(?:还有|还剩)(?:下)?(?:多少天|几天)'))) { const day = m.month ? dayOf(t0.y, t0.m + 1, 0) : dayOf(t0.y, 12, 31); return `还有${day - today}天，今天不算\n到${sayDate(day, true)}`; }
  if ((m = first(s, `(?<d>.+?)${DATE}`))) {
    const date = zhDate(m.d, today, ctx.taiwan), day = date && date.week === undefined ? settle(date, today) : date && /号|日|月|哪/.test(s.slice(m.d.length)) ? settle(date, today) : null;
    if (day !== null) return `${sayDate(day, true)}${date.name ? `\n${date.name}` : ''}${day === today ? '\n就是今天' : ''}`;
  }
  if ((m = first(s, '(?:现在)?(?:距离|距|离|到)?(?<d>.+?)(?:还有|还剩|还要)(?:多少天|几天|多久|多长时间|多少日子)', '(?:从)?(?:现在|今天)(?:到|离|距离|距)(?<d>.+?)有(?:多少天|几天|多久)', '(?:距离|距|离)(?<d>.+?)有(?:多少天|几天|多久)', '(?:还有|还要)(?:多少天|几天|多久)(?:到|才到|就到|就是|是|才是)?(?<d>(?:过年)|(?!过).+?)'))) {
    const c = zhClock(m.d.replace(/^(?:今天|今晚)/, ''));
    if (c !== null && /多久|多长/.test(s)) {
      const later = c <= t0.h * 60 + t0.min ? 1 : 0, ms = moment(today + later, c, zone);
      if (ms === null || (later && /^今/.test(m.d))) return null;
      return `${sayMinutes(Math.round((ms - (now - t0.s * 1000 - (now % 1000))) / 60000), true)}\n从${sayTime(t0.h, t0.min, true)}到${later ? '明天' : ''}${sayTime(Math.floor(c / 60), c % 60, true)}`;
    }
    const date = zhDate(m.d, today, ctx.taiwan);
    let day = settle(date, today);
    if (date?.week !== undefined && day === today) day += 7;
    if (day !== null) return count(day, today, date.name, true);
  }
  if ((m = first(s, '(?:从)?(?<a>.+?)(?:到|至|和|与)(?<b>.+?)(?:之间|一共|总共)?(?:有|是|隔|相隔|差)?(?:了)?(?:多少天|几天)'))) { const a = zhDate(m.a, today, ctx.taiwan), b = zhDate(m.b, today, ctx.taiwan); if (a && b && a.week === undefined && b.week === undefined) return between(a, b, today, true); }
  if ((m = first(s, '(?<y>.{4})年是(?:不是)?闰年(?:吗)?', '(?<this>今年)是(?:不是)?闰年(?:吗)?'))) { const y = m.this ? t0.y : zhYear(m.y); return !y || y < 1583 ? null : leap(y) ? `是，${y}年是闰年，二月有29天` : `不是，${y}年不是闰年，二月有28天`; }
  return null;
}
