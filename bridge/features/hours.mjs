// A time of day as people say it, and when the clock next shows it: "remind me at three" (timers.mjs)
// and "am I free at three?" (connect.mjs).
import { number, zhNumber } from './said.mjs';
import { zoneName } from './sure/times.mjs';

export const HOUR = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)', MINUTES = '(?:five|ten|a quarter|quarter|fifteen|twenty(?:[- ]five)?|half|\\d{1,2})';
/** A time of day in English, with named groups for clockOf: "half past three", "3:30 pm", "noon", "ten in the evening". */
export const T = `(?:(?<by>${MINUTES}) (?:minutes )?(?<way>past|to) (?<of>${HOUR}|\\d{1,2}|noon|midday|midnight)(?!\\d)|(?<digits>\\d{1,2})(?:[:. ](?<min>[0-5]\\d))?(?![\\d:%])|(?<word>${HOUR})(?: (?:oh |o' ?)?(?<rest>five|ten|fifteen|twenty(?:[- ]five)?|thirty(?:[- ]five)?|forty(?:[- ]five)?|fifty(?:[- ]five)?))?|(?<named>noon|midday|midnight))`
  + "(?<strong>(?: ?(?:(?<half>[ap])\\.? ?m\\b\\.?|o'? ?clock))?)(?: (?:in the (?<part>morning|afternoon|evening)|(?<night>at night)))?";
/** "at half six" is half past six, as it is said in Britain. */
export const halfPast = (s) => s.replace(/\b(at|by|for|to|it|that|tomorrow|today|tonight|[a-z]+day) half (?=(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|1[0-2]|[1-9])(?![\w':])(?! (?:hours?|minutes?|of)\b))/gi, '$1 half past ');
/** A time of day in the words of T: { h, m, half }, or null. half: 'am', 'pm', 'exact', or '' when nobody said. */
export function clockOf(g) {
  if (g.named) return { h: g.named === 'midnight' ? 0 : 12, m: 0, half: 'exact' };
  const named = /noon|midday|midnight/i.test(g.of ?? '');
  let h = named ? (/midnight/i.test(g.of) ? 0 : 12) : number(g.of ?? g.digits ?? g.word), m = Number(g.min ?? (g.rest ? number(g.rest) : 0));
  if (g.by) { const n = /quarter/i.test(g.by) ? 15 : /half/i.test(g.by) ? 30 : number(g.by); m = g.way.toLowerCase() === 'to' ? 60 - n : n; if (g.way.toLowerCase() === 'to') h = (h + 23) % 24 || (Number(g.of) > 12 ? 0 : 12); }
  const said = g.half ? `${g.half.toLowerCase()}m` : g.part ? (/morning/i.test(g.part) ? 'am' : 'pm') : g.night ? (h % 12 < 5 ? 'am' : 'pm') : '';
  return h > 24 || m > 59 ? null : { h: h % 24, m, half: named || h > 12 || h === 0 || /^0\d/.test(g.digits ?? '') ? 'exact' : said };
}

/** The same in Chinese, in simplified characters, for zhClockOf. */
export const ZH_HOUR = '(?<part>早上|早晨|上午|中午|下午|傍晚|晚上|夜里|凌晨)?(?<h>\\d{1,2}|零|[一二两三四五六七八九十]{1,3})(?:[:：](?<min>\\d\\d)|点(?<rest>半|整|钟|[一三]刻|[\\d一二三四五六七八九十]{1,3}分?)?)';
const ZH_LONG = '\\s*[\\d一二两兩三四五六七八九十半]+\\s*(?:个|個)?半?(?:分|刻|小时|小時)';
/** What stands right behind a time or a day and makes it "before three" or "ten minutes before three": no time to remind at.
 *  Not 前往, 前台, 前面 and the like; of what can be both (前去) it is asked. */
export const ZH_EARLIER = new RegExp(`^(?:之前|以前|前(?!往|台(?![湾灣])|臺|面(?![试試谈談])|[后後天妻辈輩院厅廳锋鋒]|夫(?!人)|女友|男友|端(?!午)|[门門](?![诊診])|排(?![队隊]))|提前${ZH_LONG})`, 'u');
/** "提醒我三点开会，提前十分钟", and without the comma at the end; not 提前十分钟出门 */
export const ZH_AHEAD = new RegExp(`[，,]\\s*提?前${ZH_LONG}|提前${ZH_LONG}[钟鐘]?(?:提醒我?|叫我)?$`, 'u');
/** day: what was said before it, for 今晚. */
export function zhClockOf({ part = '', h: hour, min, rest = '' }, day = '') {
  const h = zhNumber(hour), m = min ? Number(min) : rest === '半' ? 30 : /刻/.test(rest) ? (rest[0] === '一' ? 15 : 45) : /^[整钟]?$/u.test(rest) ? 0 : zhNumber(rest.replace('分', ''));
  if (!(h <= 24 && m <= 59)) return null;
  const early = h % 12 < 5;
  const half = h > 12 || h === 0 || /^0\d/.test(hour) ? 'exact' : /早|上午|凌晨/.test(part) ? 'am' : /下午|傍晚/.test(part) ? 'pm' : part === '中午' ? (h === 11 ? 'am' : 'pm') : /晚|夜/.test(day + part) ? (early ? 'am' : 'pm') : '';
  return { h: h % 24, m, half };
}

const FAR = 12 * 60;                       // minutes: after that it is most likely forgotten together with the page
/** The next time a clock in this time zone shows it: { at }, { passed: true } (today, but earlier), or {} when that is too far away.
 *  "At three", said from noon on, is not three at night, which nobody means without saying so: it is the next three that is not at night,
 *  also when that is tomorrow afternoon, and night: at is the other one, for the answer to name.
 *  Asked of the clock minute by minute, so that the change to and from summer time comes out right by itself. */
export function nextTime({ h, m, half = '', day = '' }, { zone = '', now = Date.now() } = {}) {
  const wall = new Intl.DateTimeFormat('en-GB', { timeZone: zoneName(zone) || undefined, day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
  const read = (t) => Object.fromEntries(wall.formatToParts(t).map((p) => [p.type, Number(p.value)]));
  const hour = half === 'am' ? h % 12 : half === 'pm' ? (h % 12) + 12 : h, { day: today, hour: from } = read(now);
  let night = 0;
  for (let i = 1, t = Math.floor(now / 60000) * 60000 + 60000; i <= 25 * 60; i++, t += 60000) {
    const c = read(t);
    if (day && c.day !== today) return { passed: true };
    if (!half && !day && from >= 12 && c.minute === m && c.hour === h % 12 && c.hour >= 1 && c.hour < 6) { night ||= t; continue; }
    if (c.minute === m && (half ? c.hour === hour : c.hour % 12 === h % 12)) return night ? { at: t, night } : day || t - now <= FAR * 60000 ? { at: t } : {};     // "tonight", said at four in the morning, is meant
  }
  return {};
}
/** That time as the clock writes it there: "3:00 PM" or "15:00", and "下午3:00" in a Chinese answer. */
export const timeIn = (at, { zone, hour12, zh }) => new Intl.DateTimeFormat(hour12 ? (zh ? 'zh-CN' : 'en-US') : 'en-GB', { timeZone: zoneName(zone) || undefined, hour: 'numeric', minute: '2-digit', ...(hour12 ? { hour12: true } : { hourCycle: 'h23' }) }).format(at).replace(/\u202f/g, ' ').replace(/^0(?=\d:)/, '');
/** The minute of the day the clock shows then. */
export const minutesIn = (at, { zone }) => { const [h, m] = timeIn(at, { zone }).split(':').map(Number); return h * 60 + m; };
/** Is it not to be guessed whether the morning or the evening is meant? A bare hour that lands on another day, or late at night. at: nextTime's. */
export function whichHalf(asked, at, { zone, now = Date.now() }) {
  if (!at || asked.half || asked.day || !(asked.h >= 1 && asked.h <= 12)) return false;
  const dayOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: zoneName(zone) || undefined }).format(t), clock = minutesIn(at, { zone });
  return at - now > 3 * 3600000 && (dayOf(at) !== dayOf(now) || clock >= 22 * 60 || clock < 6 * 60);
}
/** Has the clock shown this time today already? For a time whose half of the day is known. */
export const passedToday = ({ h, m, half }, { zone, now = Date.now() }) => (half === 'pm' ? (h % 12) + 12 : half === 'am' ? h % 12 : h) * 60 + m <= minutesIn(now, { zone });
