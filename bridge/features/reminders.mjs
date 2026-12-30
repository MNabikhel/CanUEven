import { clockAnswer, withColon } from './timers.mjs';
// "Remind me on Friday at nine to call Sam." A reminder for another day. Times within today stay
// timers (timers.mjs); what names another day comes here. One typed on this computer for a time of
// day comes here for today too (typedHere): a page's timer would be lost with the page.
//
// Kept the way kept things are (kept.mjs): only while notes are switched on under My things, only
// after a tap on the words the glasses show, in one plain file (reminders.json in ctx.folder), shown
// only over an encrypted connection when that is ticked, and never logged or given to a model.
// The page asks now and then what is due (glasses/reminders.js), so a reminder rings only while
// CanUEven is open; what fell due in the meantime is shown as missed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { isChinese, plainSaveError, readText, othersWait, phonePage } from '../lib.mjs';
import { replaceFile } from '../update.mjs';
import { number, zhNumber, bare, bareZh, simplified, tidy, short } from './said.mjs';
import { T, ZH_HOUR, ZH_EARLIER, ZH_AHEAD, clockOf, zhClockOf, nextTime, timeIn, halfPast } from './hours.mjs';
import { TIME, OTHER_DAY, ZH_TIME, ZH_DAY } from '../talk/redo.mjs';
import { zoneName } from './sure/times.mjs';
import { simplifiedNow } from './chinese.mjs';
import { thatOneNotWanted } from './calledoff.mjs';
import { readKept, find, FILE as KEPT_FILE } from './kept.mjs';
import { toolOff, offSaid } from './off.mjs';

export const FILE = 'reminders.json';
const MOST = 200, LONGEST_LABEL = 120;
const RUN = crypto.randomBytes(8).toString('hex');   // another one at each start, in memory only: by it an open page hears that this program's memory is empty (glasses/carried.js)
const WAITS_MS = 10 * 60000;               // how long "Set this reminder?" stays good
const HELD_MS = 60000;                     // so long a reminder waits for its words when the notes file cannot be opened
const LATE_MS = 90000;                     // due longer ago than this when the page first asks: missed

const plain = (message, status = 500) => Object.assign(new Error(message), { status });

// ---- the file --------------------------------------------------------------------------
/** Throws a plain sentence for a file that cannot be read, so that it is never written over. */
export function readReminders(folder, tries = 0) {
  const file = path.join(folder, FILE);
  let data = null;
  try { data = JSON.parse(readText(file, tries)); }
  catch (e) {
    if (e.code === 'ENOENT') return [];
    throw plain(`The file with your reminders cannot be read: ${file}. Nothing was changed in it. Close other programs that use it, or move it somewhere else to start again.`);
  }
  if (!Array.isArray(data?.items)) throw plain(`The file with your reminders is damaged: ${file}. Nothing was changed in it. Move it somewhere else to start again.`);
  return data.items.filter((i) => typeof i?.id === 'string' && Number.isFinite(i.at)).sort((a, b) => a.at - b.at);
}
function write(folder, items) {
  const file = path.join(folder, FILE), fresh = `${file}.${process.pid}.new`;
  try {
    if (!items.length) { fs.rmSync(file, { force: true }); return; }
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    fs.writeFileSync(fresh, `${JSON.stringify({ items }, null, 2)}\n`, { mode: 0o600, flush: true });
    replaceFile(fresh, file);
  } catch (e) {
    try { fs.rmSync(fresh, { force: true }); } catch { /* the first problem is the one to tell */ }
    throw plain(plainSaveError(e, folder));
  }
}
/** The two switches of My things, which stand in the file of what is kept. A file that is damaged or cannot be
 *  opened is not "switched off": what was set still rings. Whether words may go over plain Wi-Fi is not known
 *  then, so they do not. unread names the trouble, for SAY. */
export function switches(folder) {
  try { const { on, encryptedOnly } = readKept(folder); return { on, encryptedOnly }; }
  catch (e) { return { on: true, encryptedOnly: true, unread: e.damaged ? 'damaged' : 'shut' }; }
}

/** Which reminders this page may show, as a mark that is another one after every change to them or to their switches. It says when they
 *  were changed and how many there are, and no word of them. '' when their file cannot be read. */
export function markOf(ctx) {
  const { on, encryptedOnly } = switches(ctx.folder);
  if (!on || (encryptedOnly && !ctx.encrypted)) return on ? 'hidden' : 'off';
  try { const many = readReminders(ctx.folder).length; return many ? `${many}.${fs.statSync(path.join(ctx.folder, FILE)).mtimeMs}` : 'none'; } catch { return ''; }
}

// ---- the clock of the phone ----------------------------------------------------------------
export function wallClock(zone) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: zoneName(zone) || undefined, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
  return (t) => Object.fromEntries(f.formatToParts(t).filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]));
}
/** The moment at which a clock there shows this day and time. */
function momentOf({ y, mo, d, h, m }, zone) {
  const read = wallClock(zone), wanted = Date.UTC(y, mo - 1, d, h, m);
  const off = (t) => { const c = read(t); return Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute) - t; };
  const first = wanted - off(wanted);
  return wanted - off(first);
}

/** The day that was meant, as { y, mo, d } in the zone, or null when there is no such date.
 *  day: { plus } days from today, { weekday, nextWeek }, or { date, month, year }. */
export function dayMeant(day, now, zone) {
  const c = wallClock(zone)(now), today = Date.UTC(c.year, c.month - 1, c.day);
  const as = (t) => { const x = new Date(t); return { y: x.getUTCFullYear(), mo: x.getUTCMonth() + 1, d: x.getUTCDate() }; };
  if (day.plus !== undefined) return as(today + day.plus * 864e5);
  if (day.weekday !== undefined) {
    const by = (day.weekday - new Date(today).getUTCDay() + 7) % 7;
    if (day.nextWeek) return as(today + (7 - (new Date(today).getUTCDay() + 6) % 7 + (day.weekday + 6) % 7) * 864e5);      // 下周五: of the week that begins next Monday
    return as(today + (by || (day.thisOne ? 0 : 7)) * 864e5);
  }
  const real = (y, mo) => { const t = Date.UTC(y, mo - 1, day.date); return new Date(t).getUTCDate() === day.date ? t : null; };
  if (day.month) {
    for (const y of day.year ? [day.year] : [c.year + (day.nextYear ? 1 : 0), c.year + 1, c.year + 4]) {
      const t = real(y, day.month);
      if (t !== null && (day.year || t >= today)) return as(t);
    }
    return null;
  }
  for (let i = day.nextMonth ? 1 : 0; i < 14; i++) {                       // "on the 31st": the next month that has one
    const t = real(c.year, c.month + i);
    if (t !== null && t >= today) return as(t);
  }
  return null;
}

/** The moment a request (day, part of the day, time) stands for: { at } or { bad: true }. */
export function momentFor({ day, part = '', time = null }, { zone = '', now = Date.now() } = {}) {
  const meant = dayMeant(day, now, zone);
  if (!meant) return { bad: true };
  let h = { morning: 9, afternoon: 15, evening: 19, night: 21 }[part] ?? 9, m = 0, extra = 0;
  if (time) {
    let { half } = time;
    if (!half && part === 'morning') half = 'am';
    if (!half && (part === 'afternoon' || part === 'evening')) half = 'pm';
    if (!half && part === 'night') half = time.h % 12 < 5 ? 'am' : 'pm';
    if (!half) half = time.h >= 1 && time.h <= 6 ? 'pm' : 'exact';          // "at two" on a day is the afternoon
    h = half === 'am' ? time.h % 12 : half === 'pm' ? (time.h % 12) + 12 : time.h; m = time.m;
    if (part === 'night' && half === 'am') extra = 1;                        // "Friday night at one" is after Friday
  }
  return { at: momentOf({ ...meant, d: meant.d + extra, h, m }, zone) };
}

// ---- English --------------------------------------------------------------------------
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const ONES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
const ORDINALS = [...ONES, 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', ...ONES.map((o) => `twenty[ -]${o}`), 'thirtieth', 'thirty[ -]first'];
const NTH = `(?:\\d{1,2}(?:st|nd|rd|th)|${[...ORDINALS].reverse().join('|')})`;
const nthOf = (w) => Number(w.match(/^\d+/)?.[0]) || ORDINALS.findIndex((o) => new RegExp(`^${o}$`, 'i').test(w)) + 1;
const PART = '(?:\\s+(?<part>morning|afternoon|evening|night))?';
const COUNT = '(?:\\d{1,2}|a|one|two|three|four|five|six|seven|eight|nine|ten)';
const MONTH = `(?<month>${MONTHS.join('|')})`;
export const DAY_EN = [
  [`(?:on )?the day after tomorrow${PART}`, () => ({ plus: 2 })],
  [`tomorrow${PART}`, () => ({ plus: 1 })],
  [`(?:(?:on|next|this|this coming|on this|on next) )?(?<weekday>${WEEKDAYS.join('|')})(?! ?'s)${PART}`, (g, all) => ({ weekday: WEEKDAYS.indexOf(g.weekday.toLowerCase()), thisOne: /this/i.test(all) })],
  [`(?:on )?(?:the )?(?<nth>${NTH}|\\d{1,2}) (?:of )?${MONTH}(?: (?<year>20\\d\\d))?${PART}`, (g) => ({ date: nthOf(g.nth), month: MONTHS.indexOf(g.month.toLowerCase()) + 1, year: Number(g.year) || 0 })],
  [`(?:on )?${MONTH} (?:the )?(?<nth>${NTH}|\\d{1,2})(?![:.\\d])(?: (?<year>20\\d\\d))?${PART}`, (g) => ({ date: nthOf(g.nth), month: MONTHS.indexOf(g.month.toLowerCase()) + 1, year: Number(g.year) || 0 })],
  [`on the (?<nth>${NTH})${PART}(?=$|,| (?:at|to|about|by)\\b)`, (g) => ({ date: nthOf(g.nth) })],
  [`in (?<n>${COUNT}) (?<unit>days?|weeks?)(?: time)?`, (g) => ({ plus: number(g.n) * (/week/i.test(g.unit) ? 7 : 1) })],
  [`(?:every|each) (?:day|morning|afternoon|evening|night|week|month|year|weekday|${WEEKDAYS.join('|')})`, () => ({ repeat: true })],
  [`(?:next (?:week|month|year)|(?:(?:on|at|over) )?(?:this |next |the )?weekend)`, () => ({ vague: true })],
];
const TIME_EN = T.replace(/\?<\w+>/g, '?:');

/** Takes the day and the time off the start and the end of a sentence: what is left is the reason. */
function takeWhen(text, dayKnown = false) {
  const got = { day: null, part: '', time: null, rest: tidy(text) };
  const keep = (t) => { const g = t.match(new RegExp(T, 'i'))?.groups; const at = g && clockOf(g); if (at) got.time = at; return Boolean(at); };
  for (let was; was !== got.rest;) {
    was = got.rest;
    for (const [shape, make] of DAY_EN) {
      if (got.day) break;
      for (const end of [false, true]) {
        const m = got.rest.match(new RegExp(end ? `(?:^|[\\s,]+)(?:${shape})$` : `^(?:${shape})(?=$|[\\s,])[\\s,]*`, 'i'));
        if (!m) continue;
        // "to ring Devlin about Monday": what it is about, not when. "remind me about Monday" alone still names the day
        const about = end && got.rest.slice(0, m.index).match(/(?:^|\s)(?:about|regarding)$/i);
        if (about && (about.index > 0 || dayKnown)) continue;
        got.day = make(m.groups ?? {}, m[0]); got.part = (m.groups?.part ?? '').toLowerCase();
        got.rest = end ? got.rest.slice(0, m.index) : got.rest.slice(m[0].length);
        break;
      }
    }
    if (got.time) continue;
    const first = got.rest.match(new RegExp(`^(?:(?<at>at|by|around) )?${T}(?=$|[\\s,])[\\s,]*`, 'i'));
    if (first && (first.groups.at || first.groups.strong || first.groups.min || first.groups.named || first.groups.by) && keep(first[0].replace(/^(?:at|by|around) /i, ''))) { got.rest = got.rest.slice(first[0].length); continue; }
    const last = got.rest.match(new RegExp(`(?:^|[\\s,]+)(?:at|by) (${TIME_EN})$`, 'i'));
    if (last && keep(last[1])) got.rest = got.rest.slice(0, last.index);
  }
  return got;
}
const TELLS = /^(?:again$|that\b|of\b|what\b|which\b|who\b|whose\b|why\b|how\b|where\b|if\b|whether\b|when\b)/i;
const HEAD = /^(?:(?:set|create|add|make|give me|start)(?: me)? (?:a |an |another |new )?reminder|(?:a )?(?:new )?reminder(?= (?:for|at|on|to|about|tomorrow)\b))\b[\s,:]*(?:for (?=me\b)me\b[\s,]*)?/i;

function enSet(said) {
  const s = bare(said).replace(/^(?:don't forget to|remember to|(?:make|be) sure (?:to|you)) (?=remind me\b)/i, '');
  let before = '', after = null;
  const direct = s.match(/^remind me\b[\s,]*(.*)$/i);
  if (direct) after = direct[1];
  else if (HEAD.test(s)) after = s.replace(HEAD, '').replace(/^for (?=(?:tomorrow|the|next|this|on|in|\d|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b)/i, '');
  else { const late = s.match(/^(.{3,60}?),?\s+(?:please )?remind me\b[\s,]*(.*)$/i); if (late) [, before, after] = late; }
  after = after?.replace(/^of (?!(?:what|who|why|how|where|when)\b)/i, 'about ') ?? null;       // "of the meeting tomorrow"
  if (after === null || TELLS.test(after) || /\b(?:in|to|on) my (?:calendar|agenda|diary|(?:to-?\s?do )?list)\b/i.test(after)) return null;
  const first = takeWhen(before);
  // a second reminder in the same sentence, with another day in it: one of the two would be lost
  const second = !first.rest && OTHER.test(s) && secondOne(after);
  if (second) return { do: 'set', second };
  if (first.rest) return null;                                             // "did he remind me": more than a day and a time stands before it
  const then = takeWhen(after.replace(first.day ? /^to\s+(?=(?:tomorrow|on|next)\b)/i : /^(?:to|about)\s+(?=(?:tomorrow|on|next)\b)/i, ''), Boolean(first.day));
  const day = first.day ?? then.day;
  if (!day) return null;
  const rest = tidy(then.rest.replace(/^(?:to|about|that)\b\s*/i, ''));
  return { do: 'set', day, part: first.part || then.part, time: then.time ?? first.time, label: rest };
}

const OTHER = new RegExp(`\\b(?:tomorrow|${WEEKDAYS.join('|')}|next (?:week|month)|on the \\d|${MONTHS.filter((m) => m !== 'may').join('|')})\\b`, 'i');
const A_DAY = `(?:(?:the )?day after tomorrow|tomorrow|today|tonight|(?:on |next |this )?(?:${WEEKDAYS.join('|')}))(?: (?:morning|afternoon|evening|night))?`;
const A_TIME = `(?:at|by) (?:${TIME_EN})`;
const AGAIN = `(?:(?:one|another(?: one)?) (?:for )?)?`;
const SECOND = new RegExp(`^${AGAIN}(?:(?:please )?remind me\\b|${A_DAY},? ${A_TIME}|(?:${A_DAY}|${A_TIME}(?: ${A_DAY})?)(?: again)? (?:to|about|remind me)\\b)`, 'i');
/** The part of a reminder's words that is another reminder, or ''. */
function secondOne(after) {
  for (const gap of after.matchAll(/(?:\s*[,;.]\s*(?:(?:and|then|also|plus)\b[\s,]*)*|\s+(?:(?:and|then|also|plus)\b[\s,]*)+)/gi)) {
    const rest = after.slice(gap.index + gap[0].length), head = takeWhen(after.slice(0, gap.index));
    // "tomorrow, at two to call Sam": only a day stands before it, so it is the first one's time
    if (SECOND.test(rest) && (head.rest || head.time)) return tidy(rest);
  }
  return '';
}

// ---- Chinese --------------------------------------------------------------------------
const FORMS = new Map('週周 禮礼 號号 後后 設设 個个 點点 兩两 幾几 記记 刪删 顯显 開开 麼么 嗎吗 誰谁 沒没 為为'.split(' ').map((p) => [...p]));
const plainZh = (s) => [...simplified(s)].map((c) => FORMS.get(c) ?? c).join('');
const ZN = '[\\d一二两三四五六七八九十]{1,3}';
const partOf = (p = '') => (/早|上午|凌晨/.test(p) ? 'morning' : /下午|中午/.test(p) ? 'afternoon' : /傍晚/.test(p) ? 'evening' : /晚|夜/.test(p) ? 'night' : '');
const DAY_ZH = [
  [`大后天`, () => ({ plus: 3 })], [`后天`, () => ({ plus: 2 })], [`明天|明日`, () => ({ plus: 1 })],
  [`明(?=早|晚)`, () => ({ plus: 1 })],
  [`(?<next>下个?)?(?:周|星期|礼拜)(?<w>[一二三四五六日天])`, (g) => ({ weekday: '日一二三四五六'.indexOf(g.w === '天' ? '日' : g.w), ...(g.next ? { nextWeek: true } : {}) })],
  [`(?<y>明年)?(?<mo>${ZN})月(?<d>${ZN})[日号]`, (g) => ({ date: zhNumber(g.d), month: zhNumber(g.mo), nextYear: Boolean(g.y) })],
  [`(?<next>下个?月)?(?<d>${ZN})[日号](?!线|楼|门|房|车)`, (g) => ({ date: zhNumber(g.d), nextMonth: Boolean(g.next) })],
  [`(?<n>${ZN})天(?:以后|之后|后)`, (g) => ({ plus: zhNumber(g.n) })],
  [`每(?:天|周|星期|个?月|年)[一二三四五六日天]?`, () => ({ repeat: true })],
  [`下?(?:个)?周末|下(?:个)?(?:周|星期|礼拜|月)(?![\\d一二三四五六七八九十])`, () => ({ vague: true })],
];
/** The day and time at the start of a piece of Chinese: { day, part, time, used } (used: how many characters). */
export function zhWhen(s) {
  const got = { day: null, part: '', time: null, used: 0 };
  for (;;) {
    const rest = s.slice(got.used), skip = rest.match(/^(?:[，,、\s]|在|的时候|于)+/u);
    if (skip) { got.used += skip[0].length; continue; }
    let took = false;
    if (!got.day) {
      for (const [shape, make] of DAY_ZH) {
        const m = rest.match(new RegExp(`^(?:${shape})`, 'u'));
        if (m) { got.day = make(m.groups ?? {}); got.used += m[0].length; took = true; break; }
      }
      if (took) { if (s.slice(got.used - 1, got.used) === '明') got.part = /^早/.test(s.slice(got.used)) ? 'morning' : 'night'; continue; }
    }
    if (!got.time) {
      const t = rest.match(new RegExp(`^${ZH_HOUR}`, 'u'));
      const at = t && zhClockOf(t.groups, '');
      if (at) { got.time = at; got.part ||= partOf(t.groups.part); got.used += t[0].length; continue; }
      const alone = rest.match(/^(?:早上|早晨|早(?!点)|上午|中午|下午|傍晚|晚上|晚(?!点)|夜里)/u);
      if (alone) { got.part = partOf(alone[0]); got.used += alone[0].length; if (alone[0] === '中午') got.time = { h: 12, m: 0, half: 'exact' }; continue; }
    }
    return got;
  }
}
const ZH_A_DAY = '(?:大后天|后天|明天|今天|今晚|下?(?:个)?(?:周|星期|礼拜)[一二三四五六日天])';
const ZH_OTHER_DAY = new RegExp(`大后天|后天|明[天早晚]|(?:周|星期|礼拜)[一二三四五六日天]|${ZN}月${ZN}[日号]`, 'u');
const ZH_A_TIME = ZH_HOUR.replace(/\?<\w+>/g, '?:');
const ZH_SECOND = new RegExp(`(?:[，,、；;。]|然后|还有|另外|并且|再|和)\\s*(?:(?:然后|还有|另外|并且|再)[，,]?)*((?:提醒我|${ZH_A_DAY}[，,]?${ZH_A_TIME}|(?:${ZH_A_DAY})?${ZH_A_TIME}(?:再)?(?:提醒|叫)我|${ZH_A_DAY}(?:再)?(?:提醒|叫)我).*)$`, 'u');
function zhSet(text) {
  const { s: spoken, said } = bareZh(text);
  let s = plainZh(spoken);
  const lead = s.match(/^(?:记得|别忘了?|不要忘了)[，, ]*(?=.*提醒)/u)?.[0].length ?? 0;
  s = s.slice(lead);
  const asSaid = said.slice(lead);
  if (/[吗嗎嘛?？][。\s]*$/u.test(text) || /[为什]么|怎么|[谁哪]|什么(?!时候)/u.test(s.slice(0, s.indexOf('提醒')))) return null;
  const head = s.match(/提醒我(?:一下)?|(?:设定|设置|设|定|加|添加|新建)(?:一)?(?:个)?(?=.{0,20}提醒)/u);
  if (!head) return null;
  const two = s.slice(head.index + head[0].length).match(ZH_SECOND);
  if (two && ZH_OTHER_DAY.test(s)) return { do: 'set', second: two[1] };
  const before = zhWhen(s.slice(0, head.index));
  if (before.used !== head.index) return null;                             // something else stands before it
  let from = head.index + head[0].length;
  const after = zhWhen(s.slice(from));
  from += after.used;
  const notThen = (after.used && ZH_EARLIER.test(s.slice(from))) || ZH_AHEAD.test(s.slice(from));      // "提醒我明天三点前交报告": before it, so it is asked
  let label = asSaid.slice(from);
  if (!/提醒我/u.test(head[0])) label = label.replace(/^(?:的)?提醒(?:我)?/u, '');
  const day = before.day ?? after.day;
  if (!day) return null;
  return { do: 'set', day, part: before.part || after.part, time: after.time ?? before.time, label: tidy(label.replace(/^[，,:：\s]+/u, '')), ...(notThen ? { early: true } : {}) };
}

// ---- seeing and cancelling --------------------------------------------------------------
function asksFor(text) {
  if (isChinese(text)) {
    const s = plainZh(bareZh(text).s);
    if (/^(?:我)?(?:都)?(?:有|设了|定了)?(?:什么|哪些)提醒$|^(?:我)?(?:今天|明天|后天)(?:我)?(?:都)?(?:有|设了|定了)(?:什么|哪些)提醒$|^(?:我)?有没有提醒$|^(?:看看?|显示|查看|打开)(?:一下)?(?:我的?)?(?:所有的?|全部的?)?提醒(?:事项)?$|^我的提醒(?:有哪些|有什么)?$|^(?:我的?)?下一?个提醒(?:是|在)?(?:什么(?:时候)?|几点)$/u.test(s)) return { do: 'list' };
    if (/^(?:取消|删除|删掉|清除|清空)(?:掉)?(?:我的)?(?:所有|全部)(?:的)?提醒$|^把(?:我的)?(?:(?:所有|全部)(?:的)?提醒(?:都|全部?)?|提醒(?:都|全部))(?:给我)?(?:取消|删除|删掉|清除|清空)(?:掉|了)?$/u.test(s)) return { do: 'cancel', all: true };
    const m = s.match(/^(?:取消|删除|删掉)(?:掉)?(?:我的)?提醒(?:我)?[：:，, ]*(.+)$/u) ?? s.match(/^(?:取消|删除|删掉)(?:掉)?(?:我的|那个|这个)?(?:关于)?(.+?)的提醒$/u);
    return m ? { do: 'cancel', name: m[1], sure: /^(?:取消|删除|删掉)(?:掉)?(?:我的)?提醒/u.test(s) } : null;
  }
  const s = bare(text);
  if (/^(?:(?:what|which) reminders (?:do i have|have i got|are (?:there|set|coming up))(?: (?:set|coming up))?|what are my reminders|(?:show|list|read)(?: me)? (?:my|all(?: my)?|the) reminders|do i have any reminders|my reminders)(?: (?:for )?(?:today|tomorrow))?$|^(?:when|what)(?:['’]?s| is) (?:my|the) next reminder$/i.test(s)) return { do: 'list' };
  if (/^(?:cancel|delete|remove|clear|forget|wipe|scrap|drop|get rid of)(?: all)?(?: of)?(?: (?:my|the))?(?: all)? reminders$|^(?:cancel|delete|remove|clear|wipe|scrap|drop|get rid of) every(?: single)?(?: one of my)? reminder$/i.test(s)) return { do: 'cancel', all: true };
  // one day's only: they are listed, for one to be chosen
  if (/^(?:cancel|delete|remove|clear)(?: all)?(?: of)? (?:tomorrow|today|[a-z]+day)'s reminders$/i.test(s)) return { do: 'list' };
  const verb = '^(?:cancel|delete|remove|stop|clear|forget(?: about)?)';
  const to = s.match(new RegExp(`${verb}(?: (?:the|my|that))? reminder (?:to|about|for|that|called|named) (.+)$`, 'i'));
  if (to) return { do: 'cancel', name: to[1], sure: true };
  const named = s.match(new RegExp(`${verb} (?:the|my) (.+?) reminder(?: for (?:tomorrow|today|(?:on )?[a-z]+day))?$`, 'i'));
  return named ? { do: 'cancel', name: named[1] } : null;
}

/** What a sentence wants of the reminders for other days, by its wording, or null. */
const N = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\\d{1,2})';
const UNREAD_TIME = new RegExp(`\\bmid[- ]?(?:morning|afternoon|day|week)\\b|\\bfirst thing\\b|下班[之以]?[前后]|^(?:after|before|when|once|as soon as)\\b|\\bend of (?:the )?(?:day|week|month)\\b|\\b(?:five|ten|a quarter|quarter|twenty(?:[- ]five)?|half) past\\b|\\bbefore (?:i|we) (?:leave|go|set off)\\b|\\b(?:before|after) (?:lunch|dinner|tea|work|school|breakfast|the (?:train|bus|flight|meeting))\\b|午饭[之以]?[后前]|晚饭[之以]?[后前]|睡觉?前|走之前|\\b(?:at|by|around|about|before|after) (?:about |around )?(?:${N}(?![\\w'-])(?! (?:of|the|pm\\b)\\b)|half\\b|quarter\\b|noon|midnight|midday|lunch ?time|dinner ?time|tea ?time|bed ?time)|\\b(?:half|quarter)[- ](?:past |to )?${N}\\b(?! (?:dozen|hours?|minutes?|of)\\b)|\\b(?:half|quarter) (?:past|to|of) |\\bo'? ?clock\\b|\\bin the (?:morning|afternoon|evening)\\b|\\bat night\\b|\\b\\d{1,2}(?:[:.h]\\d\\d)? ?[ap]\\.? ?m\\b|\\b\\d{1,2}[:h]\\d\\d\\b|\\bat \\d{3,4}\\b|\\bat (?:[a-z]+[- ])?[a-z]+teen hundred\\b|\\bat twenty(?:[- ][a-z]+)? hundred\\b|^(?:after|before) (?:lunch|dinner|tea|work|school|breakfast)\\b|下班[以之]?[后前]|\\b${N}[- ]?ish\\b|^(?:noon|midnight|midday)\\b|[\\d二两三四五六七八九十]+[点點](?![儿心东西])|一[点點](?:钟|半|[一三]刻)|[点點]半|半[点點]|刻钟?|中午|半夜|午夜|凌晨`, 'iu');
export function reminderRequest(text) {
  text = withColon(text);
  const said = halfPast(String(text ?? '').trim()).replace(/^(?:(?:actually|oh|so|and|also)[,. ]+)+(?=remind me\b)/i, '');
  if (!said || said.length > 300) return null;
  const got = asksFor(said) ?? (isChinese(said) ? zhSet(said) : enSet(said));
  // a time was said that was not read: the usual 9:00 is never put in its place
  return got?.do === 'set' && !got.time && !got.second && (UNREAD_TIME.test(got.label) || /下班[之以]?[前后]/u.test(said)) ? { ...got, unread: true } : got;
}

const flat = (s) => plainZh(String(s).toLowerCase()).replace(/[^\p{L}\p{N}]+/gu, '');
/** The reminders a name means. */
function named(items, name) {
  const exact = items.filter((i) => flat(i.label) && flat(i.label) === flat(name));
  if (exact.length) return exact;
  const found = find(items.map((i) => ({ ...i, text: i.label, kind: 'said' })), name).map((i) => i.id);
  return items.filter((i) => found.includes(i.id) || (flat(name).length > 1 && flat(i.label).includes(flat(name))));
}

// ---- "no, make that ten", right after a reminder was offered or set ----------------------------
/** Did this sentence bring a reminder's card, tapped or not? (talk/timer.mjs) */
export const reminderCard = (turn) => Boolean(turn && latest?.item && latest.turn === turn);
let latest = null;                         // { turn, asked, item, id, before: the ones it takes the place of }, or item: null
const BACK = /^(?:(?:no|wait|actually|oh|sorry)[,.]? )*(?:(?:cancel|delete|remove|undo|forget|scratch) (?:that|it|this|the reminder|that reminder|that one)|undo)(?: please)?$/i;
const ZH_BACK = /^(?:(?:不对|不|算了)[，, ]*)*(?:取消|删掉|删除|撤销|撤回)(?:掉)?(?:它|这个|那个)?(?:提醒)?(?:吧)?$/u;
const NEW_NAME = /^(?:(?:no|sorry|actually|wait)[,.]? )+to (.{2,60})$/i;
const CHANGES = /^(?:(?:no|wait|actually|sorry|oh)[,.]? )*(?:(?:move|change|make|set|switch|push|put|bring) (?:it|that|this|the reminder)\b|(?:at |half past |quarter (?:past|to) )(?:\\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve).{0,30}$|not .{0,40}$)|^(?:(?:no|wait|actually|sorry)[,.]? )+.*\b(?:\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|quarter|noon|minutes?|hours?|tomorrow|[a-z]+day)\b/i;
const ZH_CHANGES = /^(?:(?:不对|不是|不|错了)[，,。 ]*)*(?:改|挪|调|换)|^(?:不对|错了)/u;
/** What a short sentence does to the reminder that was just offered or set, or null when it is about something else. */
function follow(text, ctx) {
  if (!latest || (ctx.last?.turn ?? ctx.typedBefore) !== latest.turn || latest.until < Date.now() || ctx.about?.last?.did === 'rang') return null;
  const zh = isChinese(text), s = (zh ? plainZh(bareZh(text).s) : halfPast(String(text).trim()).replace(/[’‘]/g, "'")).replace(/[.!。！\s]+$/u, '');
  if ((zh ? ZH_BACK : BACK).test(s) || thatOneNotWanted(text)) return { do: 'back' };
  // "sorry, quarter past" says no hour: nothing is guessed
  if (!zh && /\b(?:quarter|half) (?:past|to)$/i.test(s)) return { do: 'cannot' };
  const { asked } = latest, clock = (t) => t.match(new RegExp(zh ? ZH_HOUR : T, zh ? 'u' : 'i'))?.groups;
  const at = s.match(zh ? ZH_TIME : TIME), time = at && (zh ? zhClockOf(clock(at[3]) ?? {}, '') : clockOf(clock(at[3]) ?? {}));
  const day = !time && s.match(zh ? ZH_DAY : OTHER_DAY)?.[1];
  const other = day ? (zh ? zhWhen(day).day : takeWhen(day).day) : null;
  const name = !zh && !time && !other && s.match(NEW_NAME)?.[1];
  // a vague time beside the new day is asked, never filled in from the one before
  if (asked && !time && /\bmid[- ]?(?:morning|afternoon|day)\b|\bfirst thing\b|\bafter lunch\b|\bbefore i (?:leave|go)\b|下班[之以]?[前后]|午饭[之以]?[前后]/iu.test(s)) return { do: 'cannot' };
  if (asked && (time || other || name)) {
    if (time && !time.half && ['am', 'pm'].includes(asked.time?.half)) time.half = asked.time.half;
    return { do: 'set', day: other ?? asked.day, part: time?.half ? '' : asked.part, time: time ?? asked.time, label: name || asked.label, again: true };
  }
  // "no, set a timer for ten minutes" is an order of its own
  const own = (zh ? /计时|定时|提醒我|清单|秒表|闹钟/u : /\b(?:timers?|countdown|stopwatch|remind|reminder to|list|alarm)\b/i).test(s);
  return time || other || name || (!own && (zh ? ZH_CHANGES : CHANGES).test(s)) ? { do: 'cannot' } : null;
}
const same = (a, b) => a.at === b.at && a.label === b.label;

// ---- "move the call mum reminder to ten" -------------------------------------------------------
// One reminder named by what it is for, today's or a saved one, and another time or day. Only an order that begins
// the sentence; of two that fit, none is moved.
const MOVE = /^(?:(?:ok|okay|hey|please|oh|actually|no|and|can you|could you|would you|will you)\b[,.]? *)*(?:move|change|push|put|shift|set|switch|reschedule|bring) (?:the|my|that) (?:(?!reminder\b)([\w\u3400-\u9fff': -]{1,40}?) )??reminder\b(.*)$/i;
const ZH_MOVE = /^(?:请|帮我|麻烦你?)?(?:把)?(.{0,20}?)的?提醒(?:的时间|时间)?(?:改|挪|调|移|换|推迟|延)(?:到|成|为|至)(.+?)(?:吧)?$/u;
/** { day, part, time } when the words say a time or a day and nothing else. */
function newTime(words) {
  const got = takeWhen(words, true), bare = got.rest && !got.time && got.rest.match(new RegExp(`^(?:at )?${T}$`, 'i'));
  const time = bare ? clockOf(bare.groups) : got.time, rest = bare ? '' : got.rest;
  return !rest && (time || got.day) && !got.day?.repeat && !got.day?.vague ? { day: got.day, part: got.part, time } : null;
}
/** { name, when } of a sentence that moves a reminder, or null. */
function moveSaid(text) {
  if (isChinese(text)) {
    const got = plainZh(bareZh(text).s).replace(/[.!。！\s]+$/u, '').match(ZH_MOVE);
    if (!got || /[别不没]|[吗嘛?？]/u.test(got[1] + got[2])) return null;
    const when = zhWhen(got[2]), name = got[1].replace(/^(?:那个|那条|这个|我的)+/u, '').replace(/(?:的|那个|那条)+$/u, '');
    return when.used === got[2].length && (when.time || when.day) && !when.day?.repeat && !when.day?.vague ? { name, when } : null;
  }
  const said = halfPast(String(text).trim()).replace(/[’‘]/g, "'");
  if (/\?$/.test(said) && !/\b(?:can|could|would|will) you\b/i.test(said)) return null;
  const got = said.replace(/[.!?\s]+$/u, '').replace(/(?:[, ]+(?:please|instead|thanks|thank you|now))+$/i, '').match(MOVE);
  if (!got) return null;
  const tail = got[2].replace(/^ (?:back|forward|up)\b/i, '');
  // "the reminder to call mum to quarter to ten": the first "to" behind which only a time stands
  for (const gap of tail.matchAll(/ (?:to|for|until|till) /gi)) {
    const before = tail.slice(0, gap.index), after = before ? before.match(/^ (?:to|about|for) (.+)$/i)?.[1] : '';
    if (after === '' && !got[1] && /\b(?:set|put) (?:the|my|that) reminder\b/i.test(said)) continue;
    const when = after !== undefined && newTime(tail.slice(gap.index + gap[0].length));
    if (when) return { name: got[1] ?? after, when };
  }
  return null;
}
/** Is the name said in this reminder's words? Whole words; Chinese has no spaces. */
const holdsName = (label, name) => (/\p{Script=Han}/u.test(name) ? plainZh(simplifiedNow(label)).includes(plainZh(simplifiedNow(name)))
  : new RegExp(`(?<![a-z0-9'])${name.toLowerCase().replace(/^(?:the|my) /, '').replace(/[^a-z0-9' ]/g, '')}(?![a-z0-9'])`).test(String(label).toLowerCase()));
/** "The five o'clock reminder", 三点的提醒, 明天三点的提醒: when the name is a time and nothing else, does it stand for this moment? A bare hour is both halves of the day. */
function timeNamed(name, zh, ctx) {
  const said = name && (zh ? zhWhen(name) : newTime(name));
  if (!said?.time || (zh && said.used !== name.length) || said.day?.repeat || said.day?.vague) return null;
  const { h, m, half } = said.time, read = wallClock(ctx.zone), day = said.day && dayMeant(said.day, Date.now(), ctx.zone);
  // one on the glasses says itself which minute of the day it shows (clock)
  return ({ at, timer }) => {
    const c = read(at), minute = timer ? timer.clock : c.hour * 60 + c.minute;
    if (said.day && !(day && c.year === day.y && c.month === day.mo && c.day === day.d)) return false;
    return half === 'exact' ? minute === h * 60 + m : half ? minute === ((h % 12) + (half === 'pm' ? 12 : 0)) * 60 + m : minute % 720 === (h % 12) * 60 + m;
  };
}
function movesOne(text, ctx) {
  if (!ctx.tools || ctx.about?.kind === 'list' || ctx.about?.last?.did === 'rang') return null;
  const got = moveSaid(String(text ?? ''));
  if (!got) return null;
  const { name = '', when } = got, now = Date.now(), byTime = timeNamed(name, isChinese(String(text)), ctx);
  // "my next reminder" is no name by its words, and neither is one with a number that is no time
  if (!byTime && /^(?:next|last|first|second|other|new)$|\d/i.test(name)) return null;
  let kept = [];
  try { kept = readReminders(ctx.folder); } catch { return { do: 'unreadable' }; }
  const all = [...(ctx.about?.timers ?? ctx.timers ?? []).filter((t) => t.at || t.remind).map((timer) => ({ label: timer.label, timer, at: timer.at ? Math.round((now + timer.left * 1000) / 60000) * 60000 : 0 })), ...kept.filter((i) => i.at > now).map((item) => ({ label: item.label, item, at: item.at }))];
  if (!all.length) return null;
  const exact = name ? all.filter((i) => i.label && flat(i.label) === flat(name)) : [];
  // one with those words and another at that time: two that fit
  const found = byTime ? all.filter((i) => (i.at && byTime(i)) || (i.label && holdsName(i.label, name))) : exact.length ? exact : all.filter((i) => !name || (i.label && holdsName(i.label, name)));
  return { do: 'move', name, found, when, byTime: Boolean(byTime) };
}
/** "Ten", said of one at nine in the evening, is ten in the evening: the nearer of the two, and of two as near, neither. */
function halfNear(time, part, clock) {
  if (time.half) return time.half;
  if (part) return part === 'morning' ? 'am' : part === 'night' && time.h % 12 < 5 ? 'am' : 'pm';
  const am = (time.h % 12) * 60 + time.m;
  // as for a new one: "three" is not in the night, but for one that stands about there: from 3 AM to "four"
  if (time.h >= 1 && time.h <= 6) return Math.abs(am - clock) < 180 ? 'am' : 'pm';
  const away = (c) => Math.min(Math.abs(c - clock), 1440 - Math.abs(c - clock));
  return away(am) === away(am + 720) ? '' : away(am) < away(am + 720) ? 'am' : 'pm';
}
async function move({ found, when, byTime }, ctx) {
  const say = ctx.zh ? SAY.zh : SAY.en, now = Date.now(), kept = switches(ctx.folder);
  if (!found.length) return { reply: say.noMove };
  // the words of a saved one are shown only where they may be
  if (kept.encryptedOnly && !ctx.encrypted && found.some((i) => i.item)) return { reply: say.hidden };
  if (found.length > 1) return { reply: [say.which, ...(byTime ? found.slice(0, 5).map((i) => `${i.at ? `${whenText(i.at, ctx, now)}: ` : ''}${i.label ? i.label[0].toUpperCase() + i.label.slice(1) : say.nothing}`) : [])].join('\n') };
  const [{ timer, item }] = found, read = wallClock(ctx.zone);
  const was = read(item ? item.at : now + (timer.left ?? 0) * 1000), clock = timer?.at ? timer.clock : was.hour * 60 + was.minute;
  // a saved one moved to a day that was said: the hour is read as for a new reminder (momentFor)
  const fresh = Boolean(item && when.day);
  const half = when.time && !fresh ? halfNear(when.time, when.part, clock) : '';
  if (when.time && !fresh && !half) return { reply: say.ampm };
  if (item) {
    // the saved one stays until the tap on the new words, which then takes its place
    latest = { turn: ctx.turn, item, before: [] };
    const day = when.day ?? { date: was.day, month: was.month, year: was.year };
    return reminders.run({ do: 'set', day, part: when.time && !fresh ? '' : when.part, time: when.time ? (fresh ? when.time : { ...when.time, half }) : { h: was.hour, m: was.minute, half: 'exact' }, label: item.label, again: true }, ctx);
  }
  // one on the glasses runs within today: another day is said again whole
  if (!when.time || (when.day && when.day.plus !== 0)) return { reply: say.cannot };
  const off = toolOff(ctx, { kind: 'timer', do: 'move' });
  if (off) return offSaid(ctx, off);
  // late in the evening, 4 AM is the one that comes
  const next = (day) => nextTime({ ...when.time, half, day }, { zone: ctx.zone, now }).at, at = next('today') || (!when.day && next(''));
  if (!at) return { reply: say.passedMove };
  const c = read(at), label = timer.label;
  const reply = [timeIn(at, ctx), label && label[0].toUpperCase() + label.slice(1), ctx.zh ? await ctx.script('（在眼镜上打开）') : '(Opens on the glasses.)'].filter(Boolean).join('\n');
  return { reply, tool: { kind: 'timer', do: 'move', label, name: label, of: timer.seconds, at, clock: c.hour * 60 + c.minute, seconds: Math.max(1, Math.round((at - now) / 1000)) } };
}

/** "Cancel everything" stops what runs on the glasses. Said with it: the reminders saved for another day stay. */
export async function savedStay(tool, ctx) {
  if (tool?.kind !== 'timer' || tool.do !== 'stop' || !tool.all || tool.only || !ctx.folder) return '';
  try { if (!readReminders(ctx.folder).some((i) => i.at > Date.now())) return ''; } catch { return ''; }
  return ctx.zh ? (ctx.script ? await ctx.script(SAY.zh.stay) : SAY.zh.stay) : SAY.en.stay;
}

// ---- what is said back -----------------------------------------------------------------
const SAY = {
  en: {
    off: 'Not set: reminders for another day are kept on your computer, and notes are switched off. On the computer, open My things, then Notes, and switch them on. Then say it again.',
    offList: 'The reminders kept on your computer are not shown, and do not ring, while notes are switched off. On the computer, open My things, then Notes, and switch them on.',
    hidden: 'Your reminders are shown only over an encrypted connection, and this one is not. In CanUEven on the computer, open Home and scan the code for "From anywhere".',
    damaged: (file) => `A file on your computer is damaged: ${file}. It holds your notes and whether they are switched on. Reminders you already set still ring, but no new one can be set. To fix it: move that file somewhere else, for example to the desktop (your notes stay in it). Then open My things and switch notes on again: until you do, reminders do not ring.`,
    shut: (file) => `A file on your computer cannot be opened: ${file}. It holds your notes and whether they are switched on. Reminders you already set still ring, but no new one can be set. Close other programs that may be using the file, then try again.`,
    set: 'Set this reminder?', cancel: 'Remove this reminder?', cancelAll: (n) => `Remove all ${n} reminders?`,
    tapSet: '(Only a tap on the glasses sets it.)', tapCancel: '(Only a tap on the glasses removes it.)',
    open: 'It rings only while CanUEven is open on the phone.', openHere: 'It rings only while CanUEven is open, here or on the phone.', listOpen: '(They ring only while CanUEven is open on the phone.)',
    repeat: 'A reminder rings once. It cannot repeat. Say which day, for example: remind me on Friday at nine to call Sam.',
    vague: 'Which day? Say, for example: remind me on Friday at nine to call Sam.',
    bad: 'There is no such date. Say, for example: remind me on the 3rd of January at two to call Sam.',
    passed: 'That time has already passed.', far: 'A reminder can be at most five years ahead.', full: `There are ${MOST} reminders already. Cancel some first.`,
    late: 'Not done: that was too long ago. Say it once more.', unknown: 'Not done. Say it once more.', empty: 'You have no reminders.', what: 'Not set: at what time? Say it all again with the time, for example: remind me on Friday at 6:30 to call Sam.',
    stay: 'Reminders saved for another day stay. To remove them, say: cancel all reminders.',
    noMove: 'There is no reminder like that. Nothing was changed.', ampm: 'AM or PM? Nothing was changed. Say it again with one of the two.', passedMove: 'That time has already passed. Nothing was changed.',
    cannot: 'Nothing was changed. Say the whole reminder again, with its day and time.', unset: 'Not set.', stays: 'Not changed. The reminder from before stays.', instead: 'Instead of:', insteadHidden: 'Instead of the one before.',
    second: (p) => `Nothing set. "${p}" sounds like a second reminder. Say each one by itself.`,
    unreadable: (file) => `The file with your reminders cannot be read: ${file}. Nothing was changed.`,
    head: 'Your reminders:', none: 'There is no reminder like that.', which: 'More than one reminder is like that. Say more of its words.', nothing: 'Reminder', missed: ' (missed)',
    timers: 'For what runs today, say: show my timers.', stopToday: 'This leaves what runs today. To stop that, say: stop all timers and reminders.',
  },
  zh: {
    off: '没有设置：其他日子的提醒要保存在电脑上，而记事功能没有打开。请在电脑上打开“我的内容”里的“记事”并开启，然后再说一遍。',
    offList: '记事功能关闭时，保存在电脑上的提醒不会显示，也不会响起。请在电脑上打开“我的内容”里的“记事”并开启。',
    hidden: '提醒只在加密连接上显示，现在的连接没有加密。请在电脑上的 CanUEven 里打开“主页”，扫描“在任何地方”的二维码。',
    damaged: (file) => `电脑上有一个文件损坏了：${file}。里面保存着你的记事，以及记事功能是否打开。已经设置的提醒仍会响起，但现在不能设置新的。解决办法：把这个文件移到别处，例如桌面（记事仍在文件里）。然后在电脑上打开“我的内容”，重新开启记事功能；开启之前，提醒不会响起。`,
    shut: (file) => `电脑上有一个文件打不开：${file}。里面保存着你的记事，以及记事功能是否打开。已经设置的提醒仍会响起，但现在不能设置新的。请关闭可能正在使用它的其他程序，然后再试一次。`,
    set: '要设置这个提醒吗？', cancel: '要取消这个提醒吗？', cancelAll: (n) => `要取消全部 ${n} 个提醒吗？`,
    tapSet: '（在眼镜上轻点才会设置。）', tapCancel: '（在眼镜上轻点才会取消。）',
    open: '只有手机上打开着 CanUEven 时才会提醒。', listOpen: '（只有手机上打开着 CanUEven 时才会提醒。）',
    repeat: '提醒只响一次，不能重复。请说是哪一天，例如：周五九点提醒我给小李打电话。',
    vague: '哪一天？例如：周五九点提醒我给小李打电话。',
    bad: '没有这个日期。例如：1月3日两点提醒我给小李打电话。',
    passed: '这个时间已经过了。', far: '提醒最多可以设在五年以内。', full: `已经有 ${MOST} 个提醒了。请先取消一些。`,
    late: '没有完成：时间太久了，请再说一次。', unknown: '没有完成，请再说一次。',
    empty: '你没有提醒。', what: '没有设置：几点钟？请连同时间再完整说一遍，例如：周五下午六点半提醒我给Sam打电话。',
    stay: '其他日子的提醒还在。要删除，请说“取消所有提醒”。',
    noMove: '没有这样的提醒，什么都没有改。', ampm: '上午还是下午？什么都没有改。请带上再说一遍。', passedMove: '这个时间已经过了。什么都没有改。',
    cannot: '什么都没改。请把提醒连同日期和时间再完整说一遍。', unset: '没有设置。', stays: '没有改动。原来的提醒还在。', instead: '替换：', insteadHidden: '替换前一个提醒。',
    second: (p) => `一个也没设。“${p}”像是第二个提醒。请一个一个地说。`,
    unreadable: (file) => `提醒的文件无法读取：${file}。什么都没有改。`,
    head: '你的提醒：', none: '没有这样的提醒。', which: '不止一个提醒符合。请多说几个字。', nothing: '提醒', missed: '（错过了）',
    timers: '今天正在计时的，可以说“显示计时器”。', stopToday: '今天正在计时的不会取消。要停止，请说“取消所有计时器和提醒”。',
  },
};
/** "Friday 25 December, 9:00 AM" / "12月25日星期五 09:00". */
export function whenText(at, ctx, now = Date.now()) {
  const read = wallClock(ctx.zone), c = read(at), weekday = new Date(Date.UTC(c.year, c.month - 1, c.day)).getUTCDay();
  const year = c.year !== read(now).year, time = timeIn(at, ctx);
  if (ctx.zh) return `${year ? `${c.year}年` : ''}${c.month}月${c.day}日星期${'日一二三四五六'[weekday]} ${time}`;
  const cap = (w) => w[0].toUpperCase() + w.slice(1);
  return `${cap(WEEKDAYS[weekday])} ${c.day} ${cap(MONTHS[c.month - 1])}${year ? ` ${c.year}` : ''}, ${time}`;
}

/** What runs on the glasses, as { label, at, timer, paused }. A time of day is a whole minute: what is left of it comes in seconds, and one
 *  too few would say 9:59 for 10:00. timer: a length of time, not a reminder. */
export const runsNow = (ctx, now = Date.now()) => (ctx.about?.timers ?? ctx.timers ?? []).map((t) => { const at = now + (t.left ?? t.seconds) * 1000; return { label: t.label, at: t.at ? Math.round(at / 60000) * 60000 : at, timer: !(t.at || t.remind), paused: Boolean(t.paused) }; }).sort((a, b) => a.at - b.at);
/** Why saved ones are not shown: 'offList', 'hidden' or 'unreadable', in the words of the list. */
export const notShown = (why, ctx) => { const said = (ctx.zh ? SAY.zh : SAY.en)[why]; return typeof said === 'function' ? said(path.join(ctx.folder, FILE)) : said; };

// ---- typed on this computer, for today -----------------------------------------------------------
const PAGE = {
  en: { runs: 'Runs while this page is open.', keep: 'It is gone when the page closes. To keep it, open My things, then Notes, switch notes on, and set it again.' },
  zh: { runs: '页面打开时才会计时。', keep: '页面关闭后就没有了。想保留，请打开“我的内容”里的“记事”，开启记事，然后再设一次。' },
};
const OPENS_LINE = /^[(（](?:Opens on the glasses\.|在眼镜上打开)[)）]$/;
/** What timers.mjs made of a sentence typed on this computer. A reminder for a time of day goes the way one for
 *  another day does: offered, set by one press, kept on this computer. What stays a timer of the page says so. */
export async function typedHere(got, asked, ctx, now = Date.now()) {
  const tool = got.tool, started = tool?.kind === 'timer' && tool.do === 'start';
  if (!ctx.typed || !ctx.here || got.also || asked?.kind !== 'timer' || (tool && !started)) return got;
  let at = tool?.at ?? 0;
  if (!tool) {
    // "at eleven pm", said in the morning: too far for a page's timer, not for a kept reminder
    const first = asked.do === 'clock' ? nextTime(asked, { zone: ctx.zone, now }) : { passed: true };
    if (!first.at && !first.passed) at = nextTime({ ...asked, day: 'today' }, { zone: ctx.zone, now }).at ?? 0;
    if (!at) return got;
  }
  const kept = switches(ctx.folder);
  // "no, four" after one that runs in the page takes its place there: a card beside it would make two
  if (at && !tool?.timers && kept.on && !kept.unread && !(started && ctx.corrected && ctx.last?.timers?.length)) {
    const read = wallClock(ctx.zone), c = read(at), n = read(now), day = (x) => Date.UTC(x.year, x.month - 1, x.day);
    return reminders.run({ do: 'set', day: { plus: (day(c) - day(n)) / 864e5 }, part: '', time: { h: c.hour, m: c.minute, half: 'exact' }, label: tool?.label ?? asked.label ?? '' }, ctx);
  }
  if (!started) return got;
  const say = ctx.zh ? PAGE.zh : PAGE.en, lines = got.reply.split('\n'), end = lines.findIndex((l) => OPENS_LINE.test(l));
  lines.splice(end < 0 ? lines.length : end, 0, say.runs, ...(tool.at || tool.timers?.some((t) => t.at) ? (kept.on ? [] : [say.keep]) : []));
  // until: the screen that was reloaded within this time says that the timer is not running in it
  const last = Math.max(...(tool.timers ?? [tool]).map((t) => t.seconds));
  return { ...got, reply: lines.join('\n'), tool: { ...tool, until: tool.at || now + last * 1000 } };   // a time of day is shown as said
}

const offers = new Map();                  // id -> { item } or { ids }, until: what waits for a tap, in memory only
// The id tells what was to be done, so that a tap sent again after a restart can be answered from the file:
// a new reminder is stored under the id of its question, and the id of "Remove?" names the ones to remove.
function offer(o) {
  const id = o.item ? o.item.id : `${crypto.randomBytes(8).toString('hex')}-${o.ids.join('.')}`;
  for (const [key, was] of offers) if (was.until < Date.now() || offers.size > 19) offers.delete(key);
  offers.set(id, { ...o, until: Date.now() + WAITS_MS, page: phonePage() });
  return id;
}

/** For "never mind" (takeback.mjs): what waits for its tap is dropped. 'done' when the tap came first. */
export const reminderDone = (id) => Boolean(offers.get(id)?.done);   // already tapped: "cancel that" is then for this file, which asks first
/** For "undo" (takeback.mjs) soon after the tap that removed them: when that was, while they can still come back; else 0. They are held in memory only. */
const BACK_MS = 3 * 60000;
export const removedJustNow = (id) => { const o = offers.get(id); return o?.gone && Date.now() - o.doneAt <= BACK_MS ? o.doneAt : 0; };
/** How many of the saved ones that are. */
export const heldRemoved = (id) => offers.get(id)?.gone?.length ?? 0;
/** Puts them back in the file. Answers '' when that is done, or what to say. */
export async function putBackRemoved(id, ctx) {
  const { on, unread } = switches(ctx.folder), say = ctx.zh ? SAY.zh : SAY.en, not = unread ? say[unread](path.join(ctx.folder, KEPT_FILE)) : on ? '' : say.off;
  if (not) return ctx.zh ? ctx.script(not) : not;
  const what = offers.get(id), items = readReminders(ctx.folder, 5);
  write(ctx.folder, [...items, ...what.gone.filter((i) => !items.some((o) => o.id === i.id || same(o, i)))]);
  delete what.gone;
  return '';
}
/** All that waits goes, and what was removed with it: the clock that ends its three minutes still knows it. */
function dropOffers() { for (const o of offers.values()) delete o.gone; offers.clear(); }
/** Does its question still wait for a tap (closes-card.mjs)? */
export const reminderWaits = (id) => { const o = offers.get(id); return Boolean(o && !o.done && o.until > Date.now()); };
export function withdrawReminder(id) {
  if (offers.get(id)?.done) return 'done';
  offers.delete(id);
  return 'gone';
}

// "把明天开会的提醒取消掉", "取消五分钟的那个", "不用提醒我吃药了": the one meant, by its words or its length
const CALL_OFF = '(?:取消|删掉|删除|停掉|关掉)(?:掉|了)?';
const ZH_CALLED = [
  `^(?:请|帮我)?(?:把)?(.+?)的(?:提醒|计时器?|那个)?(?:给我|帮我)?${CALL_OFF}[吧啦]?$`,
  `^(?:请|帮我)?${CALL_OFF}(.+?)的(?:那个|提醒|计时器?)?[吧啦]?$`,
  '^(?:不用|不要|别)(?:再)?提醒我(.+?)了[吧啦]?$',
].map((r) => new RegExp(r, 'u'));
function zhCalled(text, ctx) {
  const s = simplifiedNow(text).trim().replace(/[.!。！\s]+$/u, '');
  const name = ZH_CALLED.map((r) => s.match(r)?.[1]).find(Boolean)?.replace(/^(?:那个)?(?:今天|明天|后天)的?/u, '');
  if (!name || /^(?:这个?|那个?|它|我)$|刚[才刚]|所有|全部|订单|订阅|预约|机票/u.test(name)) return null;
  const long = name.match(/^([零一二两三四五六七八九十百\d]+)个?(小时|钟头|分钟|分|秒钟?)$/u);
  const seconds = long ? (/^\d+$/.test(long[1]) ? Number(long[1]) : zhNumber(long[1])) * (/小时|钟头/u.test(long[2]) ? 3600 : long[2].startsWith('分') ? 60 : 1) : 0;
  const holds = (label) => { const l = simplifiedNow(label); return Boolean(l) && l.includes(name); };
  let all = [];
  try { all = readReminders(ctx.folder); } catch { return null; }
  const found = seconds ? [] : all.filter((i) => holds(i.label)), today = (ctx.about?.timers ?? ctx.timers ?? []).filter((t) => (seconds ? t.seconds === seconds : holds(t.label)));
  if (ctx.about?.kind === 'list' && !found.length && !today.length) return null;
  return { zh: true, seconds, found, today };
}

/** "forget the bins": the reminder or timer whose words hold "bins". Asked after all that could mean something else by it. */
export const calledByName = {
  name: 'reminders', quiet: true,
  match(text, ctx) {
    if (!ctx.tools) return null;
    const zh = zhCalled(text, ctx);
    if (zh) return zh;
    if (ctx.about?.kind === 'list') return null;
    const word = String(text ?? '').trim().match(/^(?:(?:no|oh|actually)[, ]+)?(?:please )?(?:cancel|forget)(?: about)? (?:the|my) ([\w' -]{2,30}?)(?: (?:timer|reminder))?(?: please)?[.!]*$/i)?.[1].toLowerCase();
    if (!word || /\b(?:meeting|appointment|order|subscription|booking|flight|list|note|notes|picture|photo|image|answer|conversation|chat|question|all|timers?|reminders?|last|other)\b/.test(word)) return null;
    // whole words only, one or many: "the tea" is not in "steak"
    const named = new RegExp(`(?<![a-z])${word.replace(/s$/, '')}(?:e?s)?(?![a-z])`);
    const holds = (label) => named.test(String(label ?? '').toLowerCase());
    let all = [];
    try { all = readReminders(ctx.folder); } catch { return null; }
    const timers = ctx.about?.timers ?? ctx.timers ?? [], found = all.filter((i) => holds(i.label)), today = timers.filter((t) => holds(t.label));
    // "forget the password" with no timer and no reminder at all is about something else
    if (!found.length && !today.length && !all.length && !timers.length && /^(?:(?:no|oh|actually)[, ]+)?(?:please )?forget/i.test(String(text).trim())) return null;
    return { word, found, today };
  },
  async run({ zh, seconds, word, found, today }, ctx) {
    if (found.length) return reminders.run({ do: 'cancel', found }, ctx);
    if (zh) {
      if (today.length === 1) return { reply: await ctx.script(`已停止：${today[0].label || '计时器'}。`), tool: { kind: 'timer', do: 'stop', ...(seconds ? { length: seconds } : { name: today[0].label }) } };
      return { reply: await ctx.script(today.length ? '不止一个，什么都没有改。请多说几个字。' : '没有这样的提醒或计时器，什么都没有改。') };
    }
    if (today.length === 1) return { reply: `${today[0].label}: stopped.`, tool: { kind: 'timer', do: 'stop', name: today[0].label } };
    return { reply: today.length ? `More than one is called ${word}. Say more of its words.` : `No timer or reminder called ${word}.` };
  },
};

// A reminder called off without saying which. Words behind it change nothing about that ("cheers", "she rang me"),
// but for those that keep the reminder (KEEPS below)
const REASON = "(?:please|thanks|thank you|(?:i|we)(?:'ve| have)?(?: already)?(?: just)? (?:done|did|called|phoned|rung|rang|texted|emailed|sent|paid|bought|watered|fed|taken|took|finished)(?: (?:it|that|this|them|her|him))?(?: already| now)?|(?:it|that)(?:'s| is| has been) (?:already |all )?(?:done|sorted|finished)(?: already| now)?|(?:i|we) (?:don't|do not) (?:need|want) it(?: any ?more| now)?)";
const THAT_REMINDER = new RegExp(`^(?:(?:oh|no|ok|okay|actually|and|also|so|hey|please|just|you can|we can|can you|could you|would you|will you)[, ]+)*(?:drop|scrap|cancel|delete|remove|kill|stop|clear|turn off|switch off|forget(?: about)?|get rid of|(?:i )?(?:don't|do not) (?:need|want)) (?:that|the|my|this) reminder(?: (?:now|please|for me|too|any ?more))*(?:\\s*[,.;]\\s*${REASON})*$`, 'i');
const ZH_REASON = '(?:(?:我们?)?(?:已经|都)?(?:(?:打|做|办|弄|浇|发|交|买|喂|吃)(?:过|完|好)(?:电话)?|搞定|完成)了|不(?:用|要|需要)了|用不着了|谢谢(?:你|了)?)';
const ZH_THAT_REMINDER = new RegExp(`^(?:请|帮我)?(?:(?:取消|删掉|删除|去掉|关掉|停掉)(?:掉|了)?(?:那个|这个|那条|这条|我的)?提醒|(?:把)?(?:那个|这个|那条|这条|我的)?提醒(?:给我)?(?:取消|删掉|删了|删除|去掉|关掉|停掉)(?:掉|了)?|(?:那个|这个|那条|这条)?提醒(?:我)?不(?:要|用)了)[吧啦]?(?:[，,]\\s*${ZH_REASON})*$`, 'u');
const tidied = (text) => String(text ?? '').replace(/[’‘]/g, "'").trim().replace(/[.!。！\s]+$/u, '');
const thatReminder = (text) => {
  const t = tidied(text);
  return isChinese(t) ? ZH_THAT_REMINDER.test(plainZh(simplifiedNow(t))) : THAT_REMINDER.test(t);
};
// talk.mjs hands on an order without what was said around it, so the whole sentence is looked at first (features/index.mjs)
const BEHIND = /^(.*?(?:\breminder\b(?: (?:now|please|for me|too|any ?more))*|提醒(?:给我)?(?:取消|删掉|删了|删除|去掉|关掉|停掉|不要了|不用了)?(?:掉|了)?[吧啦]?))\s*[,.;，。；](.+)$/iu;
// "it can stay", "I changed my mind", "not yet", "he said": the reminder stays ("I don't need it" is no such word)
const KEEPS = /\b(?:can stay|(?:let it|it (?:can|should|has to|must)) stay|(?:leave|keep) (?:it|that|this)|changed? my mind|not yet|don't(?! (?:need|want))|do not(?! (?:need|want))|(?:he|she) said|still (?:need(?:ed|s)?|want(?:ed|s)?)|needs it|joking|done nothing|wants? another)\b|先别|先別|不行|留着|留著|算了[，, ]*别删|算了[，, ]*別刪|开玩笑|開玩笑|他说的|他說的|她说的|她說的/iu;
// a second order behind it is taken apart as before
const NEXT_ORDER = /^(?:and|then|also)[, ]+(?:please )?(?:add|set|start|stop|put|take|make|cancel|delete|remove|pause|resume|remind)\b/i;
const MAYBE_ORDER = /\b(?:add|set|start|stop|put|take|make|cancel|delete|remove|pause|resume|open|show|turn|remind|timer|stopwatch|list|note)\b|[?？]|加|设|定|计时|清单|提醒|停|记|打开|开始|取消|删/iu;
/** The words behind "cancel that reminder, ...", or null. */
function behind(text) {
  const t = tidied(text), got = (isChinese(t) ? plainZh(simplifiedNow(t)) : t).match(BEHIND);
  return got && thatReminder(got[1]) ? got[2].trim() : null;
}
// The one short list of takings-back, for every order that stops, deletes, ticks off or clears. It is closed: a reason
// ("it's done", 不用了), thanks or a second order is not on it, and neither is a "no" that goes on ("no, the pasta one").
// "I changed my mind" is not on it: behind an order to stop something it is more often the reason.
const TAKING = "(?:it can stay|keep it|(?:(?:i|we) )?still need it|not yet|no|don't|(?:i'm|i am|just|only) joking|(?:that )?is what (?:he|she) said"
  + '|先[别別]|[别別]|不行|[还還]是留[着著]吧?|[还還]要用|(?:我)?[开開]玩笑的'
  // 别删了, 还是别去掉: the verb itself, with "don't" and nothing behind it ("别删牛奶" is about another line)
  + '|(?:先|[还還]是)?(?:[别別]|不要)(?:再)?(?:[删刪]除?|[划劃]|拿掉|去掉|清空?|停止?|取消|勾|[关關])[掉了]*)';
const TAKEN = new RegExp(`(?:\\s*[,.;:!?，。；：！？…—]+|\\s+-|\\s+(?=(?:that )?is what ))\\s*(?:(?:oh|actually|wait|sorry|but)[, ]+|(?:[哦啊]?不|不[对對]|等等|等一下)[，,。！ ]+)*${TAKING}[吧啊啦呀]?(?:[\\s,.;:!?，。；：！？…—]+${TAKING}[吧啊啦呀]?)*[\\s.!。！…]*$`, 'iu');
// does what stands before it stop or delete something?
const REMOVES = /(?:^|[,.;!?]|\b(?:and|then))\s*(?:(?:no|oh|ok(?:ay)?|actually|also|so|hey|please|pls|just|now|you can|we can|can you|could you|would you|will you|um+|uh+)[, ]+)*(?:(?:stop|cancel|delete|remove|clear|erase|wipe|scrap|drop|forget|kill|end|close|dismiss|silence|tick|untick|uncheck|cross|strike|get rid of|(?:turn|switch|shut) off)\b|(?:take|check|mark|rub)\b[^,.;]*?\b(?:off|out|done|bought)\b)/i;
// Chinese puts such a word anywhere ("我把路由器关掉又打开了，不行" asks for help): it counts only in a part that is an order as a whole
const ZH_REMOVE = '(?:停(?![车車])|取消|[删刪]|[划劃](?:掉|去)|勾(?:掉|上)|去掉|拿掉|清(?:空|掉|除)|[关關](?:掉|[闭閉])|忘掉)';
const ZH_PLEASE = '(?:那|就|好的?|哦|嗯|请|請|麻[烦煩]你?|帮我|幫我|[给給]我|你|再|先|也|可以|[从從][^，,]{1,8}[上里裡])*';
const ZH_REMOVES = [`^${ZH_PLEASE}${ZH_REMOVE}[^了]{0,14}$`, `^${ZH_PLEASE}[把将將][^，,]{1,20}?${ZH_REMOVE}(?:掉|了|一下|吧)*$`,
  `^[^我他她您]{0,12}?(?:[计計][时時]器?|定[时時]器?|提醒(?!我)|清[单單]|[单單]子|[闹鬧][钟鐘]|秒表)[^，,]{0,4}?${ZH_REMOVE}(?:掉了?|一下|吧)*$`, '^[^，,我他她]{1,8}(?:[划劃]掉|勾掉|[删刪]掉|去掉|拿掉)$'].map((r) => new RegExp(r, 'u'));
const zhRemoves = (order) => order.split(/[，,。.；;！!]+|然[后後]|再|[并並]且|同[时時]|[顺順]便/u).some((p) => ZH_REMOVES.some((r) => r.test(p.trim())));
const ZH_MAKES = /^(?:请|請|你|麻[烦煩]|帮忙?|幫忙?|我(?:要|想)?|[给給]我?|[做来來][个個条條]?|[个個条條])*(?:加|添加|[记記]|[写寫]|提醒我|定|[设設]|[开開]|新建|建|[笔筆][记記]|[备備]忘)|^(?:待[办辦]|清[单單]|[笔筆][记記])[^，,：:]{0,4}(?:加|添|[记記])|^[把将將][^，,]*(?:加|添|[记記]|[写寫])(?:到|[进進]|在)/u;
// what is written down is the person's own words: "take a note: stop the direct debit, no" removes nothing
const NOTES_DOWN = /^(?:(?:oh|ok(?:ay)?|actually|also|so|hey|please|pls|just|now|can you|could you|would you|will you)[, ]+)*(?:(?:take|make|write|leave|add|save|keep|set|create)(?: me)? (?:a |an |another |the |this )?(?:quick |new )?(?:note|memo|reminder)\b|(?:note|remember|remind|jot|write)\b|(?:don't|do not) (?:forget|let me forget)\b)/i;
// and what is made with its words behind a colon: "add to my list: stop the direct debit, no"
const MAKES = /^(?:(?:oh|ok(?:ay)?|actually|also|so|hey|please|pls|just|now|can you|could you|would you|will you)[, ]+)*(?:add|put|make|create|start|set)\b[^:]*:.*$/i;
// "I changed my mind" (see TAKING) is a taking-back when a word turns round before it: "cancel the tea timer, wait, I changed my mind"
const MIND_CHANGED = /[\s,.;:!?…—-]+(?:(?:oh|actually|wait|sorry|but|no)[\s,.!…]+)+(?:(?:i|we)(?:['’]ve| have)? )?(?:just )?changed (?:my|our) mind[\s.!…]*$/i;
function removalTakenBack(text) {
  const t = tidied(text), got = TAKEN.exec(t) ?? MIND_CHANGED.exec(t);
  if (!got) return false;
  const order = t.slice(0, got.index);
  return isChinese(order) ? zhRemoves(order) && !ZH_MAKES.test(order) : !NOTES_DOWN.test(order) && !MAKES.test(order) && REMOVES.test(order);
}

/**
 * An order that was taken back in the same breath. 'all': one that stops or deletes, with words of the short list behind
 * it: nothing at all is done. 'reminder': "cancel that reminder" with words behind it that keep it (KEEPS above).
 */
export function keptAfterAll(text) {
  if (removalTakenBack(text)) return 'all';
  const tail = behind(text);
  return tail !== null && KEEPS.test(tail) && !NEXT_ORDER.test(tail) ? 'reminder' : '';
}
const calledOffWith = (text) => {
  const tail = behind(text);
  return tail !== null && !KEEPS.test(tail) && !MAYBE_ORDER.test(tail);
};

const reminders = {
  name: 'reminders',
  quiet: true,                             // its sentences stay out of the log, also with LOG_TEXT=1

  match(text, ctx) {
    // "cancel that reminder", "drop that reminder, I already called her", 取消提醒: a reminder's order, never a kitchen timer's
    if (ctx.tools && ctx.about?.last?.did !== 'rang' && !follow(text, ctx) && (thatReminder(text) || calledOffWith(text))) {
      const timers = ctx.about?.timers ?? ctx.timers ?? [];
      // typed on the computer by a page that did not say what it holds: its own glasses code decides
      // Nor does the computer offer one of another day for "that reminder": the page says that it runs none
      if (timers.some((t) => t.at || t.remind) || ctx.desk) return { do: 'today' };
      let kept = [];
      try { kept = readReminders(ctx.folder); } catch { return { do: 'unreadable' }; }
      // one saved for another day is offered, and goes on its tap
      return kept.length ? { do: 'cancel', found: kept } : { do: 'none', timers: timers.length > 0 };
    }
    // right after one was offered or set, "move it" is about that one (follow); else the one the words name
    const next = follow(text, ctx);
    let asked = (next && next.do !== 'cannot' ? next : movesOne(text, ctx) ?? next) ?? reminderRequest(text);
    // chinese.mjs leaves "下班前" out of its plain words: a time was said, so it is asked and not made 9:00
    if (asked?.do === 'set' && !asked.time && !asked.second && /(?:下班|放工|午饭|晚饭)(?:以后|之后|以前|之前|后|前)/u.test(ctx.unplain ?? '')) asked = { ...asked, unread: true };
    if (!asked || ['set', 'back', 'cannot', 'move', 'unreadable'].includes(asked.do)) return asked;
    let items;
    try { items = readReminders(ctx.folder); } catch (problem) { return { ...asked, problem }; }
    // asked for with none at all: said here, so that the model never makes some up
    if (!items.length) return asked.do === 'list' && (/[明后後]天/u.test(text) || switches(ctx.folder).unread || (!(ctx.about?.timers ?? ctx.timers ?? []).length && !ctx.timersUnknown)) ? asked : null;       // else timers.mjs answers as before; a damaged file has to be told of
    if (asked.do === 'cancel' && !asked.all) {
      // "my last reminder" is no name: the one set last is offered, and nothing goes without the tap
      const newest = /^(?:last|latest|newest|most recent)$/i.test(asked.name ?? '');
      const found = newest ? [items.at(-1)] : named(items, asked.name);
      return found.length || asked.sure ? { ...asked, found } : null;       // "cancel the pasta reminder" is a timer
    }
    return asked;
  },

  async run(asked, ctx) {
    if (asked.do === 'move') return move(asked, ctx);
    // a file that cannot be read may well hold one: never "there is none"
    const unreadable = async () => ({ reply: ctx.zh ? await ctx.script(SAY.zh.unreadable(path.join(ctx.folder, FILE))) : SAY.en.unreadable(path.join(ctx.folder, FILE)) });
    if (asked.do === 'unreadable') return unreadable();
    if (asked.do === 'none') return { reply: ctx.zh ? await ctx.script(asked.timers ? '没有提醒。计时器没有动。' : '没有提醒，什么都没有改。') : 'There is no reminder. Nothing was changed.' };
    // those that run on the glasses: only one of them is stopped, of several it is asked there (glasses/timer.js)
    if (asked.do === 'today') {
      const off = toolOff(ctx, { kind: 'timer', do: 'stop' });
      return off ? offSaid(ctx, off) : { reply: ctx.zh ? await ctx.script('（在眼镜上打开）') : '(Opens on the glasses.)', tool: { kind: 'timer', do: 'stop', reminder: true } };
    }
    const say = ctx.zh ? SAY.zh : SAY.en, now = Date.now(), kept = switches(ctx.folder);
    if (asked.problem) { if (ctx.zh) return unreadable(); throw asked.problem; }
    const line = (i) => `${whenText(i.at, ctx, now)}\n${i.label || say.nothing}${i.at <= now ? say.missed : ''}`;
    const tool = (what) => ({ kind: 'reminders', ...what });
    const none = (reply) => { latest = { turn: ctx.turn, asked: null, item: null, until: now + WAITS_MS }; return { reply }; };
    if (asked.do === 'cannot') { latest = { ...latest, turn: ctx.turn }; return { reply: say.cannot }; }
    if (asked.do === 'back') {
      const { item, before = [], id: waiting } = latest;
      if (!reminderDone(waiting)) offers.delete(waiting);                  // one already tapped stays known: "undo" where it was tapped is about it
      const saved = item && kept.on ? readReminders(ctx.folder) : [];
      const stored = saved.filter((i) => same(i, item));
      // a change that was never tapped is dropped, and the one it would have replaced stays
      const stays = !stored.length && saved.some((i) => before.some((o) => same(i, o)));
      const removal = (more) => { latest = { turn: ctx.turn, asked: null, item: null, until: now + WAITS_MS, ...more }; };
      removal();
      if (!stored.length) return { reply: stays ? say.stays : item ? say.unset : say.cannot };
      if (kept.encryptedOnly && !ctx.encrypted) return { reply: say.hidden };
      const words = stored.map(line).join('\n');
      const gone = offer({ ids: stored.map((i) => i.id) });
      removal({ id: gone });
      return { reply: [say.cancel, words, say.tapCancel].join('\n'), tool: tool({ do: 'cancel', id: gone, text: words, count: stored.length }) };
    }
    if (asked.do === 'set') {
      if (asked.second) return none(say.second(asked.second));
      if (asked.day.repeat) return none(say.repeat);
      if (asked.day.vague) return none(say.vague);
      if (kept.unread) return none(say[kept.unread](path.join(ctx.folder, KEPT_FILE)));
      if (!kept.on) return none(say.off);
      if (asked.early) return none(clockAnswer({ do: 'event' }, ctx).reply);
      if (asked.unread) return none(say.what);
      const { at, bad } = momentFor(asked, { zone: ctx.zone, now });
      if (bad) return none(say.bad);
      if (at <= now) return none(say.passed);
      if (at - now > 5 * 366 * 864e5) return none(say.far);
      const label = short(asked.label && /^[a-z]/.test(asked.label) ? asked.label[0].toUpperCase() + asked.label.slice(1) : asked.label, LONGEST_LABEL);
      const item = { id: crypto.randomBytes(8).toString('hex'), at, label, lang: ctx.lang };
      // a corrected one takes the place of the one before, whether that was tapped already or not
      // ("no, Friday" comes here as the whole sentence with Friday in it: server.mjs has put it right)
      const again = asked.again || (ctx.corrected && latest && ctx.last?.turn === latest.turn);
      const before = again && latest?.item ? [latest.item, ...(latest.before ?? [])] : [];
      if (again) offers.delete(latest?.id);
      const saved = before.length ? readReminders(ctx.folder).find((i) => before.some((o) => same(i, o))) : null;
      // what goes on the tap is always said: its words too when they are other ones, and without either where they may not be shown
      const other = saved && flat(simplifiedNow(saved.label)) !== flat(simplifiedNow(label)) ? ` ${short(saved.label || say.nothing, 40)}` : '';
      const goes = !saved ? '' : kept.encryptedOnly && !ctx.encrypted ? say.insteadHidden : `${say.instead} ${whenText(saved.at, ctx, now)}${other}`;
      const words = [whenText(at, ctx, now), label || say.nothing, ...(goes ? [ctx.zh ? await ctx.script(goes) : goes] : [])].join('\n');
      const id = offer({ item, before });
      latest = { turn: ctx.turn, asked: { day: asked.day, part: asked.part, time: asked.time, label: asked.label }, item, id, before, until: now + WAITS_MS };
      return { reply: [say.set, words, (ctx.desk && say.openHere) || say.open, say.tapSet].join('\n'), tool: tool({ do: 'set', id, text: words }) };
    }
    if (asked.do === 'list' && !kept.unread && !readReminders(ctx.folder).length) return { reply: say.empty };
    if (!kept.on) return { reply: [say.offList, ...(ctx.has?.includes('timer') ? [say.timers] : [])].join('\n') };      // today's run on the glasses, and ring
    const trouble = asked.do === 'list' && kept.unread ? [say[kept.unread](path.join(ctx.folder, KEPT_FILE))] : [];
    if (kept.encryptedOnly && !ctx.encrypted) return { reply: [...trouble, say.hidden].join('\n') };
    const items = readReminders(ctx.folder), some = (list) => [...list.slice(0, 8).map(line), ...(list.length > 8 ? ['...'] : [])];
    // today's run on the glasses: they are named first, or one of them would seem to be gone
    const todays = runsNow(ctx, now).filter((t) => !t.timer);
    if (asked.do === 'list') return { reply: [...trouble, ...(items.length ? [say.head, ...some([...todays, ...items]), say.listOpen] : []), ...(ctx.has?.includes('timer') ? [say.timers] : [])].join('\n') };
    const found = asked.all ? items : asked.found;
    if (!found.length) return { reply: [say.none, say.head, ...some(items)].join('\n') };
    if (!asked.all && found.length > 1) return { reply: [say.which, ...some(found)].join('\n') };
    // "all reminders" are today's too: they run on the glasses, and go on the same tap
    const running = asked.all ? todays : [];
    const all = [...running, ...found], head = all.length > 1 ? say.cancelAll(all.length) : say.cancel, words = some(all).join('\n');
    const today = asked.all && !running.length && ctx.has?.includes('timer') ? [say.stopToday] : [];
    const id = offer({ ids: found.map((i) => i.id) });
    latest = { turn: ctx.turn, asked: null, item: null, id, until: now + WAITS_MS };       // "cancel that" is not for a timer
    return { reply: [head, words, ...today, say.tapCancel].join('\n'), tool: tool({ do: 'cancel', id, text: words, count: all.length, ...(running.length ? { today: true } : {}) }) };
  },

  /** For "what do you hold?": how many, never what. "Forget everything" removes them: this is asked just before. */
  held(ctx, why) {
    let n;
    try { n = readReminders(ctx.folder).length; } catch { return { en: 'On disk: your reminders. The file cannot be read.', zh: '磁盘上：你的提醒。文件无法读取。' }; }
    if (why === 'everything') {
      dropOffers();
      if (!n) return null;
      write(ctx.folder, []);
      const gone = { en: n === 1 ? 'Your reminder for another day is gone.' : `Your ${n} reminders for other days are gone.`, zh: `${n} 个其他日子的提醒已经清除。` };
      return { ...gone, gone, memory: true };
    }
    return n ? {
      en: `On disk: ${n} ${n === 1 ? 'reminder' : 'reminders'} for other days. "Forget everything" removes ${n === 1 ? 'it' : 'them'}.`,
      zh: `磁盘上：${n} 个其他日子的提醒。说“忘掉一切”就会清除。`,
    } : null;
  },
  forget(why) { latest = null; for (const o of offers.values()) if (!othersWait(o) || why === 'everything') delete o.gone; if (why !== 'idle') for (const [id, o] of offers) if (why !== 'new' || !othersWait(o)) offers.delete(id); },

  /** For the screen before a company is chosen (panel/leaving.js): counted and removed, never read out. */
  pc: {
    'GET reminders': (ctx) => ({ ids: readReminders(ctx.folder).map((i) => i.id) }),
    'POST reminders-clear': (ctx, { body }) => {
      const seen = new Set(Array.isArray(body?.ids) ? body.ids : []), left = readReminders(ctx.folder).filter((i) => !seen.has(i.id));
      dropOffers(); write(ctx.folder, left);
      return { ok: true, left: left.length };
    },
  },

  phone: {
    /** What is due now. The page asks every few seconds while it is open, and by the mark it hears that its first screen is out of date. */
    'GET reminders-due': (ctx) => {
      const kept = switches(ctx.folder), now = Date.now();
      if (!kept.on) return { due: [], mark: markOf(ctx), run: RUN };
      const hidden = kept.encryptedOnly && !ctx.encrypted;
      // another program holds the notes file: a moment later it can be read, and the reminder rings with its words
      const wait = hidden && kept.unread === 'shut' ? HELD_MS : 0;
      return { due: readReminders(ctx.folder).filter((i) => i.at <= now - wait).map(({ id, at, label, lang }) => ({ id, at, label: hidden ? '' : label, lang, hidden, missed: now - at > LATE_MS })), ...(wait ? { waits: true } : {}), mark: markOf(ctx), run: RUN };      // waits: one that is due may be left out just now
    },
    'POST reminders-seen': (ctx, { body }) => {
      const ids = Array.isArray(body?.ids) ? body.ids : [], items = readReminders(ctx.folder, 5), now = Date.now();
      // one that was shown without its words (no encryption) was not read: it waits
      const kept = switches(ctx.folder), unread = kept.encryptedOnly && !ctx.encrypted;
      const hidden = Array.isArray(body?.hidden) ? body.hidden : [];
      const left = unread ? items : items.filter((i) => !(ids.includes(i.id) && !hidden.includes(i.id) && i.at <= now));
      if (left.length !== items.length) write(ctx.folder, left);
      return { ok: true };
    },
    /** The tap on "Set this reminder?" or "Remove this reminder?". It may be sent twice. */
    'POST reminders-yes': async (ctx, { body }) => {
      const id = String(body?.id ?? ''), what = offers.get(id);
      const words = (say) => (typeof say === 'function' ? say(path.join(ctx.folder, KEPT_FILE)) : say);
      const no = async (why) => ({ ok: false, en: words(SAY.en[why]), zh: await ctx.script(words(SAY.zh[why])) });
      if (what?.done) return { ok: true };
      if (!what) {                                                               // a restart forgets what was asked: the file says whether it was done
        const [, removes] = id.split('-'), there = new Set(readReminders(ctx.folder, 5).map((i) => i.id));
        return (removes ? !removes.split('.').some((i) => there.has(i)) : there.has(id)) ? { ok: true } : no('unknown');
      }
      if (what.until < Date.now()) return no('late');
      const items = readReminders(ctx.folder, 5);
      if (what.ids) {
        write(ctx.folder, items.filter((i) => !what.ids.includes(i.id)));
        what.gone = items.filter((i) => what.ids.includes(i.id)); what.doneAt = Date.now();
        setTimeout(() => { delete what.gone; }, BACK_MS).unref();
      }
      else {
        const { on, unread } = switches(ctx.folder);
        if (unread || !on) return no(unread ?? 'off');
        if (items.length >= MOST) return no('full');
        write(ctx.folder, [...items.filter((i) => ![what.item, ...(what.before ?? [])].some((o) => same(i, o))), what.item]);
      }
      what.done = true;
      return { ok: true };
    },
    'POST reminders-no': (ctx, { body }) => { offers.delete(String(body?.id ?? '')); return { ok: true }; },
  },
};
export default reminders;
