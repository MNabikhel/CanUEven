// "What is on my calendar tomorrow?" "In Todoist, add buy milk." Questions for what the owner has
// connected (connectors/), and the addresses of the screen Connectors.
//
// A calendar is read by the code below; no model sees it. For another service the model that answers
// questions picks one tool and fills in its fields, from the wearer's own words alone. Only then is
// the service asked, once, and what it says goes to the model as material for the answer. Nothing is
// chosen or called after that, so words hidden in a mail or a note can start nothing. What changes
// something is shown on the glasses exactly as it will be sent, and only a tap there sends it.
//
// Nothing a connector says becomes part of the conversation: that could go to a cloud service later.
import { tableInTaiwan } from './taiwan.mjs';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { isChinese, othersWait, phonePage } from '../lib.mjs';
import { withoutSecrets } from '../settings.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { mayUse } from '../assistant/allowed.mjs';
import { OFF, isOff } from './off.mjs';
import { besideCalendar, hasOwn, ownAnswer } from './day.mjs';
import { CALENDARS, SERVICES } from '../connectors/catalog.mjs';
import { dayText } from '../connectors/events.mjs';
import { notDone } from '../connectors/known.mjs';
import { timeText as phoneTime } from '../glasses/text.js';
import { wordsIn } from '../glasses/language.js';
import { ZH as CHINESE, FORMS as CHINESE_FORMS } from '../panel/settings-words.js';
import { ONLY_POINTS } from './basics.mjs';
import { serviceAnswer, aboutShown, forgetThings, holdList, readChoice, ORDERS } from './connect-service.mjs';
export { readChoice };
import { slotsRequest, slotsAgain, slotsAnswer, slotsOver } from './connect-slots.mjs';     // "When can we meet?"
import { T, ZH_HOUR, clockOf, zhClockOf } from './hours.mjs';

const WAITS_MS = 3 * 60000;                // how long "Do this?" is good for
const FOLLOW_MS = 5 * 60000;               // how long "and tomorrow?" is about the calendar
const FIND_MS = 3000;                      // how long "when is my flight?" waits for the calendar
const EVERYDAY = /^(?:close|granola|linear)$/i;
const TASKS = ['ticktick', 'anydo'];         // to-do lists that are asked through the model; the others have todos() (connectors/shared.mjs)

// ---- days ---------------------------------------------------------------------------------
const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const COUNTS = ['two', 'three', 'four', 'five', 'six', 'seven'];
const MONTH = `(?:${MONTHS.map((m) => (m.length > 4 ? `${m.slice(0, 3)}(?:${m.slice(3)})?` : m)).join('|')})`, NTH = '\\d{1,2}(?:st|nd|rd|th)?', PART = '(?:morning|afternoon|evening|night)';
const DATE = `(?:on )?(?:the )?(?:${MONTH} (?:the )?${NTH}|${NTH} (?:of )?${MONTH}|\\d{1,2}(?:st|nd|rd|th)|christmas(?: eve| day)?|boxing day|new year'?s(?: eve| day)?)`;
export const WHEN = `(?:later )?today|tonight|this ${PART}|tomorrow(?: ${PART})?|the day after tomorrow|the rest of the week|this week|next week|the week after next|in (?:${COUNTS.join('|')}|[2-9]|1\\d) days|this month|next month|the next (?:${COUNTS.join('|')}|[2-9]|1\\d) days|(?:this |the |at the |on the |next )?weekend|(?:on |this |next )?(?:${WEEK.join('|')})(?: next week)?(?: ${PART})?|${DATE}(?: ${PART})?`;
const ZH_PART = '(?:早上|上午|中午|下午|晚上)', ZH_NUM = '[一二三四五六七八九十\\d]{1,3}';
export const ZH_WHEN = `(?:今天|明天|大?后天|(?:这|下)?(?:周|星期|礼拜)[一二三四五六日天]|(?:${ZH_NUM}月)?${ZH_NUM}[号日])${ZH_PART}?|今晚|明晚|下周末|下个周末|下个?星期末|下下周|这周末|这个周末|周末|这周|这个星期|这星期|本周|下周|下个星期|下星期|这个月|下个月`;
export const zhNumber = (t) => { if (/^\d+$/.test(t)) return Number(t); const m = t.match(/^([一二三四五六七八九])?(十)?([一二三四五六七八九])?$/), n = (c) => '一二三四五六七八九'.indexOf(c) + 1; return !m ? 0 : m[2] ? (m[1] ? n(m[1]) : 1) * 10 + (m[3] ? n(m[3]) : 0) : n(m[1] ?? ''); };

/** "December 24th", "the 24th", "christmas eve", "十二月二十四号" -> { m, d }; m: 0 when only the day was said. */
function dateOf(w) {
  if (/christmas eve/.test(w)) return { m: 12, d: 24 };
  if (/christmas/.test(w)) return { m: 12, d: 25 };
  if (/boxing day/.test(w)) return { m: 12, d: 26 };
  if (/new year/.test(w)) return /eve/.test(w) ? { m: 12, d: 31 } : { m: 1, d: 1 };
  const zh = w.match(new RegExp(`(?:(${ZH_NUM})月)?(${ZH_NUM})[号日]`, 'u'));
  if (zh) return { m: zh[1] ? zhNumber(zh[1]) : 0, d: zhNumber(zh[2]) };
  const month = w.match(new RegExp(`\\b${MONTH}\\b`, 'i'))?.[0], d = Number(w.match(/\b(\d{1,2})(?:st|nd|rd|th)?\b/)?.[1] ?? 0);
  return d && (month || /\d(?:st|nd|rd|th)\b/.test(w)) ? { m: month ? MONTHS.findIndex((x) => x.toLowerCase().startsWith(month.slice(0, 3).toLowerCase())) + 1 : 0, d } : null;
}
/** The hours of a part of the day, [from, to), or null. */
export function hoursOf(when) {
  const w = String(when ?? '').toLowerCase();
  return /morning|早上|上午/.test(w) ? [0, 12] : /afternoon|下午/.test(w) ? [12, 18] : /中午/.test(w) ? [11, 14] : /tonight|evening|night|晚/.test(w) ? [17, 24] : null;
}
/** "tomorrow", "next week", "周五", "December 24th" -> { from, days }: the first day and how many. */
export function daysOf(when, now = Date.now()) {
  const w = String(when ?? '').toLowerCase().trim(), today = new Date(now).getDay();
  const from = (n, days = 1) => { const d = new Date(now); d.setDate(d.getDate() + n); return { from: n ? dayText(d) : '', days }; };
  const some = w.match(/^the next (\w+) days$/);
  if (some) return from(0, COUNTS.includes(some[1]) ? COUNTS.indexOf(some[1]) + 2 : Math.min(62, Number(some[1])) || 1);
  const later = w.match(/^in (\w+) days$/);
  if (later) return from(COUNTS.includes(later[1]) ? COUNTS.indexOf(later[1]) + 2 : Number(later[1]) || 1);
  if (/this month|这个月|next month|下个月/.test(w)) {
    const d = new Date(now), next = /next|下/.test(w) ? 1 : 0, last = new Date(d.getFullYear(), d.getMonth() + 1 + next, 0).getDate();
    return next ? { from: dayText(new Date(d.getFullYear(), d.getMonth() + 1, 1)), days: last } : from(0, last - d.getDate() + 1);
  }
  const date = dateOf(w);
  if (date) {
    // the next day with that date; one that does not exist (30 February) is no day
    const d = new Date(now);
    for (let i = 0; i < 48; i++) {
      const x = date.m ? new Date(d.getFullYear() + i, date.m - 1, date.d) : new Date(d.getFullYear(), d.getMonth() + i, date.d);
      if (x.getDate() === date.d && dayText(x) >= dayText(d)) return { from: dayText(x) === dayText(d) ? '' : dayText(x), days: 1 };
    }
    return null;
  }
  if (!w || /today|tonight|this (?:morning|afternoon|evening|night)|今天|今晚/.test(w)) return from(0);
  if (/大后天/.test(w)) return from(3);
  if (/day after tomorrow|后天/.test(w)) return from(2);
  if (/tomorrow|明天|明晚/.test(w)) return from(1);
  if (/next weekend|下(?:个)?(?:周|星期)末/.test(w)) return from(today === 0 ? 6 : 13 - today, 2);
  if (/weekend|周末/.test(w)) return today === 0 ? from(0) : from(6 - today, 2);
  const monday = (8 - today) % 7 || 7;
  if (/week after next|下下周/.test(w)) return from(monday + 7, 7);
  const day = WEEK.findIndex((d) => w.includes(d)), zh = w.match(/(下)?(?:周|星期|礼拜)([一二三四五六日天])/u);
  if (zh) { const n = '日一二三四五六'.indexOf(zh[2].replace('天', '日')); return zh[1] ? from(monday + (n + 6) % 7) : from((n - today + 7) % 7); }
  if (day >= 0 && /next week/.test(w)) return from(monday + (day + 6) % 7);          // "Wednesday next week", as 下周三
  if (day >= 0) return from((day - today + 7) % 7 || (/next/.test(w) ? 7 : 0));
  if (/next week|下周|下个星期|下星期/.test(w)) return from(monday, 7);
  return from(0, monday);                                                  // the rest of this week
}

// ---- what was asked for -------------------------------------------------------------------
export const POLITE = /^(?:(?:hey|hi|um+|uh+|oh|ok|okay|please|so|well|and|now|can you|could you|would you|will you|tell me|show me|let me know)[\s,]+)*/i;
const CAL = '(?:calendar|agenda|schedule|diary)', KIND = '(?:meetings?|appointments?|events?|plans)';
const EN = [
  [new RegExp(`^my (?:own )?${CAL}(?: (?:for|on))?(?: (${WHEN}))?$`, 'i'), 'day', true],           // "show me" is gone by now
  [new RegExp(`^(?:what(?:'s| is| do i have| have i got)|show|open|read|check|look at)(?: me)?(?: (?:on|in|at))? (?:my|the) (?:own )?${CAL}(?: (?:for|on|look like))?(?: (${WHEN}))?$`, 'i'), 'day', true],
  [new RegExp(`^(?:what|how)(?:'s| is| does) my (?:day|week|${CAL})(?: (?:for|look|looking|like))*(?: (${WHEN}))?$`, 'i'), 'day', true],
  [new RegExp(`^(?:(?:show|open|read|check) )?my day(?: (?:for )?(${WHEN}))?$`, 'i'), 'day', true],
  [/^what(?:'s| is) on (?:for )?(today|tomorrow|this week|next week)$/i, 'day', 'connected'],
  [new RegExp(`^(?:do i have|have i got|is there|are there)(?: (?:anything|something|any ${KIND}|a meeting|an appointment|${KIND}))(?: (?:on|in) my ${CAL})(?: (?:for )?(${WHEN}))?$`, 'i'), 'day', true],
  [new RegExp(`^(?:do i have|have i got)(?: (?:anything|any ${KIND}|a meeting|an appointment|${KIND}))(?: (?:on|planned|scheduled|going on))? (?:for )?(${WHEN})$`, 'i'), 'day'],
  [new RegExp(`^any (?:meetings|appointments) (?:for )?(${WHEN})$`, 'i'), 'day', true],
  [new RegExp(`^am i (?:free|busy|available) (?:for )?(${WHEN})$`, 'i'), 'day', true],
  [new RegExp(`^how busy am i (${WHEN})$`, 'i'), 'day', true],
  [new RegExp(`^what (?:do i have|have i got)(?: (?:on|planned|scheduled|going on))? (?:for )?(${WHEN})$`, 'i'), 'day'],
  [new RegExp(`^(?:what|which|how many) ${KIND} do i have(?: (?:for )?(${WHEN}))?$`, 'i'), 'day', true],
  [new RegExp(`^what are my (?:plans|meetings|appointments) (?:for )?(${WHEN})$`, 'i'), 'day', true],
  [new RegExp(`^(?:what|when|what time|where)(?:'s| is| does) my first (?:meeting|appointment|event)(?: start| begin)? (${WHEN})$`, 'i'), 'day', true],
  [/^(?:what|when|what time|where)(?:'s| is| does) (?:my )?next (?:meeting|appointment|event)(?: start| begin)?$/i, 'next', true],
  [/^(?:what|when|what time|where)(?:'s| is| does) my first (?:meeting|appointment|event)(?: start| begin)?$/i, 'next', true],   // said with no day: the one that comes next
  [new RegExp(`^(?:what|when)(?:'s| is) (?:next|coming up)(?: (?:on|in) my ${CAL})$`, 'i'), 'next', true],
  [/^what do i have next$/i, 'next'],                                                                // not sure: what talk/calendar.mjs says for "what's next?"
  [/^what(?:'s| is) (?:up )?next(?: for me| today)?$|^what(?:'s| is) coming up$/i, 'next', 'connected'], [/^what (?:do i have|have i got) (?:next|coming up)$/i, 'next', true],
  [new RegExp(`^(?:what(?:'s| is| do i have)|show|check|look at)(?: (?:on|in|at))? my ${CAL} (?:for|on) .{2,40}$`, 'i'), 'which', true],       // a day that is not understood is not today
  [/^(?:when|what time|where)(?:'s| is| are) my ((?:next )?[\p{L}\p{N}' -]{2,50}?)( (?:appointment|meeting|lesson|class|call))?$/iu, 'find'],
  // "the call with Meridian", "the team meeting"; not "the station", nor "the class": "Station cleanup" would be no answer to that
  [/^(?:when|what time|where)(?:'s| is) the ((?:next )?(?:call|meeting|appointment|lesson) with [\p{L}\p{N}' -]{2,40})$/iu, 'find'], [/^(?:when|what time|where)(?:'s| is) the ([\p{L}\p{N}' -]{2,50}?) (?:appointment|meeting|lesson|class|call)$/iu, 'find'],
  [new RegExp(`^(?:when|what time)(?:'s| is) (?:my|the) (dentist|doctor|vet|optician|hairdresser|barber|haircut|check-?up)(?:'s)?(?:(?: on)? (?:${WHEN}))?$`, 'iu'), 'find'],      // one goes there by appointment
];
const ZH = [
  [new RegExp(`^(?:查看|看看?|看一下|显示|打开|查一?下?)?(?:我)?(${ZH_WHEN})?(?:我)?(?:的)?(?:日历|日程|行程|安排)(?:安排)?(?:上|里)?(?:还)?(?:有(?:什么|哪些)(?:安排|事情?|活动)?|是什么|怎么样)?$`, 'u'), 'day', true],
  [new RegExp(`^(?:我)?(${ZH_WHEN})(?:我)?(?:都|还)?有(?:什么|哪些|没有)(?:安排|日程|行程|会议?|活动|约会?|会要开)(?:吗)?$`, 'u'), 'day', true],
  [new RegExp(`^(?:我)?(${ZH_WHEN})(?:我)?有(?:会议?|安排|空)吗$`, 'u'), 'day', true],
  [new RegExp(`^我(${ZH_WHEN})(?:会|很)?忙(?:不忙|吗)$`, 'u'), 'day', true], [/^(今天|明天)(?:会|很)?忙(?:不忙|吗)$/u, 'day', 'connected'],
  [/^(?:我)?接下来(?:我)?(?:还)?(?:有(?:什么|哪些)(?:事情?)?|是什么|要做什么)$/u, 'next', 'connected'], [/^(?:我)?接下来(?:我)?(?:还)?有(?:什么|哪些)(?:安排|会议?|日程|活动)$/u, 'next', true],
  [/^(?:我(?:的)?)?下一?(?:个|场|次)(?:会议?|安排|日程|约会|活动)(?:是|在)?(?:什么时候|几点|什么|在几点|哪里|哪儿)?(?:开始)?$/u, 'next', true],
  [/^我(?:的)?第一(?:个|场|次)(?:会议?|安排|日程|约会)(?:是|在)?(?:什么时候|几点|什么|在几点|哪里|哪儿)?(?:开始)?$/u, 'next', true],
  [new RegExp(`^我(${ZH_WHEN})有什么事$`, 'u'), 'day'],
  [/^我接下来有什么事$/u, 'next'],
  [/^(?:我的?)(.{1,12}?)(预约|会议?|课)?(?:是|在)?(?:什么时候|几点)$/u, 'find'],
  [/^(?:我)?(?:什么时候|几点)(?:要|该)?(?:去)?看?(牙医|医生|兽医|理发|剪头发)$/u, 'find'], [/^(?:去)?看?(牙医|医生|兽医|理发|剪头发)(?:是|在)?(?:什么时候|几点)$/u, 'find'],
];
// "Am I free at three?" says an hour; clockOf reads it
const FREE = new RegExp(`^(?:(?:am i|will i be) (?:free|busy|available)|do i have (?:any )?time)(?: (?<before>${WHEN}))? (?:at|by|around|from|between) ${T}(?: (?:to|and|until|till) (?<end>.+?))?(?: (?<after>${WHEN}))?(?: for .+)?$`, 'i'), FREE_NOW = /^am i (?:free|busy|available)(?:(?: right)? now)?$/i;
const END = new RegExp(`^${T}$`, 'i'), ZH_END = new RegExp(`^${ZH_HOUR}$`, 'u');
const ZH_FREE = new RegExp(`^(?:我)?(?<before>${ZH_WHEN})?(?:我)?${ZH_HOUR}(?:到(?<end>[^我有忙空]{2,8}?))?(?:的时候|钟)?(?:我)?(?:有没有空|有空吗|有时间吗|有没有时间|忙吗|忙不忙|空闲吗)$`, 'u');
/** To connect something is done on the computer, whether it is connected already or not. */
const LINK = new RegExp(`^(?:how (?:do|can) i |i want to )?(?:connect|link|hook up|set up|sync)(?: to)? (?:(?:my|the) )?(?:own )?(?:(?:(?:google|outlook|apple|icloud|work|family) )?(?:calendars?|to-?\\s?do(?: list)?s?)|google calendar|outlook(?:\\.com)?|${SERVICES.map((x) => x.name.replace('.', '[. ]?')).join('|')})(?: (?:account|app))?$`, 'i');
const ZH_LINK = new RegExp(`^(?:怎么|如何)?(?:连接|连上|绑定|接入|关联)(?:一下)?(?:我的?)?(?:谷歌|google|outlook|苹果|icloud)?(?:日历|待办(?:清单|事项)?|${SERVICES.map((x) => x.name.replace('.', '[. ]?').replace(/ /g, '')).join('|')})$`, 'iu');
/** To change the calendar itself: it can only be looked at, and an order must not be answered with a list as if it was done. */
const ALTER = new RegExp(`^(?:add|put|create|make|save|note|schedule|book|delete|remove|cancel|move|change|update|write) .*\\b(?:to|in|into|on|onto|from|out of) my ${CAL}\\b|^(?:in|on|from) my ${CAL} (?:please )?(?:add|put|create|make|save|note|schedule|book|delete|remove|cancel|move|change|update|write)\\b`, 'i');
const ZH_ALTER = /(?:加到|加进|添加到|放到|写进|写到|记到|记在|存到).*日历|日历(?:里|上|中)?(?:添加|加上|加|新建|删除|删掉|取消|记下|改)|^(?:从|把).*日历.*(?:删|取消|改|移)/u;
export const plainZh = (s) => [...s].map((c) => ({ 髮: '发', 頭: '头', 曆: '历', 醫: '医', 獸: '兽', 會: '会', 議: '议', 麼: '么', 時: '时', 幾: '几', 點: '点', 個: '个', 這: '这', 後: '后', 週: '周', 禮: '礼', 們: '们', 開: '开', 顯: '显', 場: '场', 動: '动', 約: '约', 裡: '里', 樣: '样', 嗎: '吗', 請: '请', 問: '问', 辦: '办', 單: '单', 還: '还', 歷: '历', 號: '号', 閒: '闲', 幫: '帮', 給: '给', 訴: '诉', 務: '务', 買: '买', 進: '进', 寫: '写', 加: '加', 檢: '检', 沒: '没', 課: '课', 預: '预', 來: '来', 間: '间', 鐘: '钟', 連: '连', 綁: '绑', 關: '关', 聯: '联', 裏: '里' }[c] ?? c)).join('').replace(/行事历/g, '日历'); // Taiwan's word for a calendar is 行事曆

/** The same characters as they were said: an entry called 看牙醫 is not found by 看牙医. */
const asWritten = (part, said) => { const raw = said.replace(/\s+/g, ''), plain = plainZh(raw), at = plain.length === raw.length ? plain.indexOf(part) : -1; return at < 0 ? part : raw.slice(at, at + part.length); };

/** What a sentence asks of a calendar: { do: 'day' | 'next' | 'find' | 'free', when, about, at, sure }, or null. sure: it says so in as many
 *  words. connected: only somebody with a calendar can mean it ("what is next"); for all others it stays an ordinary question. */
export function calendarRequest(text) {
  const said = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '').replace(/[’‘]/g, "'");
  if (!said || said.length > 200) return null;
  const zh = isChinese(said), s = zh ? plainZh(said).replace(/^(?:请问?|帮我|给我|告诉我|[，, ])+/u, '').replace(/\s+/g, '').replace(/^(我)?(?=(?:早上|上午|中午|下午|晚上)(?:我)?有空吗$)/u, '$1今天') : said.replace(POLITE, '').replace(/,/g, '').replace(/^whats\b/i, "what's").replace(/(?: please| then)+$/i, '').replace(/\bcal[ae]nd[ae]rs?\b/gi, 'calendar').replace(/ {2,}/g, ' ');
  if ((zh ? ZH_ALTER : ALTER).test(s)) return { do: 'alter', sure: true };
  if ((zh ? ZH_LINK : LINK).test(s)) return { do: 'link', sure: true };
  // "from three to four" is not four o'clock less three minutes
  const free = (zh ? s : s.replace(/\bfrom ((?:(?:a )?quarter to )?.+?) to /i, 'from $1 till ')).match(zh ? ZH_FREE : FREE), at = free && (zh ? zhClockOf : clockOf)(free.groups);
  const till = free?.groups.end, ends = till?.match(zh ? ZH_END : END), end = ends && (zh ? zhClockOf : clockOf)(ends.groups);
  if (at && !(till && !end)) return { do: 'free', when: free.groups.before ?? free.groups.after ?? '', at, ...(end ? { end } : {}), sure: true };
  if (FREE_NOW.test(s) || /^我?现在(?:有空吗|有没有空|忙吗|有时间吗)$/u.test(s)) return { do: 'free', when: '', at: null, sure: true };
  // "what is on in town" is not about the wearer, and one word is not a question
  if (zh && ((/活动/.test(s) && !/我|日历|日程/.test(s)) || /^(?:安排|行程)$/.test(s) || /怎么(?!样)/.test(s))) return null;
  for (const [pattern, what, sure] of zh ? ZH : EN) {
    const m = s.match(pattern);
    if (!m) continue;
    if (what === 'find') return /^(?:next|birthday|name|car|keys?|phone|wallet|house|home|locker)$/i.test(m[1]) ? null : { do: 'find', about: (zh ? asWritten(m[1], said) : m[1]).replace(/^next /i, '').replace(/'s\b/g, '').replace(/\b(?:with|the|a|an|to|at|for|of|my|and)\b/gi, ' ').replace(/\s+/g, ' ').trim(), ...(m[2] ? { surely: true } : {}) };
    if (what === 'day' && !daysOf(m[1])) return { do: 'which', sure: true };
    return { do: what, when: m[1] ?? '', ...(sure === 'connected' ? { connected: true } : sure ? { sure: true } : {}) };
  }
  return null;
}
/** A calendar by its own name, when there are several: "what is on my Work calendar", "ask Family about Friday". Called Home or Work, it must not take "what can I cook at home?". */
export function namedCalendar(text, calendars) {
  const said = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '').replace(/[’‘]/g, "'").replace(/,/g, ''), zh = isChinese(said), s = zh ? plainZh(said).replace(/\s+/g, '') : said.replace(POLITE, '');
  if (!s || s.length > 200) return null;
  for (const { id, name } of calendars) {
    const n = [...squash(name)].join('[^\\p{L}\\p{N},:;]{0,3}');
    if (squash(name).length < 2) continue;
    const m = s.match(new RegExp(`^(ask|check|look in|look at|show|open|read|what(?:'s| is| do i have)(?: on| in)?) (?:my |the )?${n}( calendar)?(?: (?:about|for|on|what(?:'s| is)(?: on)?))?(?: (${WHEN}))?$`, 'iu')) ?? (zh ? s.match(new RegExp(`^(问问?|查一?下?|看看?)?(?:我的?)?${n}(的?日历)?(?:上|里)?(?:的)?(${ZH_WHEN})?(?:有(?:什么|哪些)(?:安排|事)?)?$`, 'iu')) : null);
    if (m && (m[2] || (/^(?:ask|check|look|问|查|看)/i.test(m[1] ?? '') && m[3]) || /^ask$/i.test(m[1] ?? '')) && daysOf(m[3])) return { do: 'day', when: m[3] ?? '', id };
  }
  return null;
}
/** "and tomorrow?" after an answer about the calendar. */
const followUp = (text) => { const s = String(text).trim().replace(/[.!?。！？]+$/u, ''); return s.match(new RegExp(`^(?:and|what about|how about|and what about)(?: on)? (${WHEN})$`, 'i'))?.[1] ?? plainZh(s).match(new RegExp(`^(?:那)?(${ZH_WHEN})呢$`, 'u'))?.[1] ?? ''; };

const CHANGE = new RegExp(String.raw`^(?:${ORDERS}|add|create|put|make|write|save|note|new|remind|schedule|book|tick|check off|open|play|pause|send|reply|forward|comment|invite)\b|^(?:please )?i(?:'ve| have) (?:done|finished)\b|^(?:把.*)?(?:加|添加|新建|创建|写|记|提醒|标记|完成|删|取消|移|改|更新|设|打开|开|关|锁|发|回复|播放|暂停)|^把`, 'iu');
/** Opened by a machine, not read: blinds, a garage. */
const OPENS = /^open (?:the |my |all )?.*\b(?:blinds?|curtains?|doors?|garage|gate|windows?|shutters?|covers?|locks?)$/i;
const LOOK = /^(?:find|search|show|look|list|read|get|check|tell|what|which|when|who|where|how|is|are|do|does|did|have|has|any|查|找|搜|看|列|有|什么)/iu;
const squash = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** A sentence that names something connected: { id, want, changes }, or null. names: [{ id, name }]. */
export function namedRequest(text, names) {
  const said = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '').replace(/[’‘]/g, "'"), s = said.replace(POLITE, '');
  if (!s || s.length > 1000) return null;
  // how the service itself works, or the word as a word: a question like any other
  if (/^(?:how (?:do|can|would|should|to)|what can|can i|should i|why)\b/i.test(s) || /\bnotion of\b|\b(?:in|into) an? (?:sentence|poem|story|joke)\b|\bas an? (?:verb|noun|word)\b/i.test(s) || /怎么|如何|造句/u.test(s)) return null;
  for (const { id, name } of [...names].sort((a, b) => b.name.length - a.name.length)) {
    const key = squash(name);
    if (key.length < 2) continue;
    // the name, however it was heard: "Tick Tick", "to doist", "Any.do"
    const n = [...key].map((c) => c.replace(/[^\p{L}\p{N}]/gu, '')).join('[^\\p{L}\\p{N},，:：;]*'), my = "(?:my )?";
    const forms = [
      [new RegExp(`^(?:ask|check|search|use|look in|look into|look at|go to|问问?|用|查一?下?|在|到|从)\\s*${my}${n}(?![\\p{L}\\p{N}](?<![\\u2e80-\\u9fff]))[\\s,，:：]*(?:(?:to|for|if|about|whether|and|里面?|中|上)\\s*)?(.*)$`, 'iu'), true],
      [new RegExp(`^(?:in|on|from|with|using|at)\\s+${my}${n}\\b[\\s,:]*(.+)$`, 'iu'), true],
      [new RegExp(`^${n}[\\s]*[,，:：]\\s*(.+)$`, 'iu'), true],
      [new RegExp(`^(.+?)[\\s,]+(?:in|on|to|from|into|with|using|at|out of)\\s+${my}${n}(?: (?:list|app|account|please))?$`, 'iu'), false],
      [new RegExp(`^((?:what|which|when|how many|do|show|list|read|find|is|are)\\b.*?)\\bmy ${n}\\b(.*)$`, 'iu'), true],
    ];
    for (const [form, sure] of forms) {
      const m = s.match(form);
      if (!m) continue;
      // some services are called by an everyday word: "my close friend" and "add honey to my granola" are not for them
      if (EVERYDAY.test(key) && new RegExp(`\\bmy ${n}\\b(?!\\s+(?:list|app|account|tasks|notes|issues|leads|deals)\\b)`, 'i').test(s) && !new RegExp(`(?:^(?:in|on|ask|check|search)\\s+my ${n}\\b|\\b(?:in|from) my ${n}$)`, 'i').test(s)) continue;
      const rest = m.slice(1).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(), changes = CHANGE.test(rest);
      // "What is new in Notion?" is a question about Notion, not for it
      if (!sure && !changes && !(/\b(?:i|my|me|mine|our|we)\b/i.test(rest) || /^(?:find|search|show|look|list|read|get|check)\b/i.test(rest))) continue;
      if (!rest) return null;
      return { id, want: rest, changes: changes && (OPENS.test(rest) || !/^(?:check|open|show|track|copy that)\b(?! off)/i.test(rest)) };
    }
  }
  return null;
}
/** The to-do list, when only one thing connected has one: the same, by what it is instead of its name. */
function todoRequest(text) {
  const s = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, '').replace(/[’‘]/g, "'").replace(POLITE, '').replace(/[, ]+please$/i, ''), list = "(?:to[- ]?do(?:'?s)?(?: list)?|task list|tasks)";
  let m = s.match(new RegExp(`^what(?:'s| is) due (${WHEN})$|^(?:what|which|any) tasks (?:do i have |are due )?(${WHEN})$`, 'i')) ?? s.match(new RegExp(`^(?:(?:what(?:'s| is| are)(?: on| in)?|show|read|check|list|open|do i have (?:any|anything)(?: on)?) )?my (?:own )?${list}(?: (?:for |due )?(${WHEN}))?$`, 'i')) ?? s.match(/^what do i (?:have|need) to do(?: (today|tomorrow|this week))?$/i) ?? plainZh(s).match(/^(?:请问?)?(?:看看?|查看|显示)?我?(?:的)?(今天|明天)?(?:的)?(?:待办(?:事项|清单)?|任务清单)(?:里|上)?(?:有(?:什么|哪些))?$/u) ?? plainZh(s).match(/^我?(今天|明天)有(?:什么|哪些)(?:待办|任务)(?:事项)?$/u);
  const when = m?.[1] ?? m?.[2] ?? '';
  if (m) return { want: `List my open tasks${when ? ` for ${when}` : ''}`, changes: false, plain: true, when };
  m = s.match(new RegExp(`^(?:add|put) (.+?) (?:to|on|in|onto) my (?:own )?${list}(?:,? (?:(?:for|due) )?((?:(?:by|on|before|at|next|this|in|every|until) .{1,40})|(?:the )?day after tomorrow|(?:today|tonight|tomorrow|(?:${WEEK.join('|')})|${DATE})(?: .{1,30})?))?$`, 'i'));
  // what was said about the time stays with the task: dayIn takes the day out of it
  let task = m && `${m[1]}${m[2] ? ` ${m[2]}` : ''}`;
  if (!m) { m = plainZh(s).match(/^(今天|明天|后天)?(?:把|添加|加)(.+?)(?:加到|加进|放到|写进|到)我?的?(?:待办(?:事项|清单)?|任务(?:清单)?)(?:里|中)?$/u); task = m && `${m[1] ?? ''}${m[2]}`; }
  task = task?.replace(/^a (?:new )?(?:task|to-?do)(?: to|:)\s+/i, '');
  // "add that to my to-do list": "that" is not a thing to do
  if (task && ONLY_POINTS.test(dayIn(task)?.bare ?? task)) return { do: 'unnamed' };
  const off = !task && offList(s, list);
  if (off) return { want: off, changes: true };
  return task ? { want: `Add a task: ${task}`, changes: true, task } : null;
}

/** "tick off oat milk on my to-do list", without the list: the order, done or refused as one that names its list. No model may answer it "Done". */
function offList(s, list) {
  const en = s.match(new RegExp(`^(tick|check|cross) (.+?) off (?:of )?my (?:own )?${list}$`, 'i'));
  if (en) return `tick off ${en[2].replace(/^off /i, '')}`;
  const m = s.match(new RegExp(`^((?:tick|check off|cross off|mark|delete|remove|finish|complete)\\b.+?) (?:on|from|in) my (?:own )?${list}$`, 'i'));
  if (m) return m[1].replace(/^cross off\b/i, 'tick off');
  const zh = plainZh(s), ZH = '我?的?(?:待办(?:事项|清单)?|任务清单)(?:里|上|中)?的?', ACT = '(?:删掉|删除|去掉|移除|划掉|标记为?(?:已)?完成)';
  const a = zh.match(new RegExp(`^(把.+?)从${ZH}(${ACT})$`, 'u')) ?? zh.match(new RegExp(`^(?:在|从)${ZH}(把.+?)(${ACT})$`, 'u'));
  return a ? `${a[1]}${a[2]}` : '';
}

/** One single day at the beginning or the end of what is to be added: { text, due, bare }; bare is without the day.
 *  A day in the middle ("prepare the Monday meeting notes") and "this week" stay part of the words. */
function dayIn(task, now = Date.now()) {
  const zh = isChinese(task), said = task.trim();
  const found = (day, rest, first) => {
    const d = daysOf(day, now), bare = rest.trim().replace(/[\s,;，；]+$/u, '');
    if (!d || d.days !== 1 || !bare) return null;
    // a name with a day in it ("Ruby Tuesday", "Tomorrow Never Dies"), and words that would be left hanging: the words stay, with no day
    if (/\b(?:black|good|ruby|every)$/i.test(bare) || (first && !zh && /^[A-Z][a-z]+ [A-Z]/.test(bare))) return null;
    if (/\b(?:after|about|from|of|not|got|since|than|called|named|like)$/i.test(bare) || (zh && /^(?:的|后|之后)|(?:不是?|从|关于)$/u.test(bare))) return null;
    const due = d.from || dayText(now);
    // "by the end of Friday", "before Christmas", "周五前": the day is the due day, and the words need it too
    const kept = /\b(?:before|until|till|end of)$/i.test(bare) || (zh && /^(?:之?前)/u.test(bare));
    // "tomorrow morning": the day goes into its field, the part of the day stays in the words
    return { text: kept || (hoursOf(day) && !/tonight|今晚|明晚/i.test(day)) ? said : bare, due, bare };
  };
  const EARLY = `today|tonight|tomorrow(?: ${PART})?|(?:the )?day after tomorrow`;
  let m = said.match(zh ? new RegExp(`^(${ZH_WHEN})(.+)$`, 'u') : new RegExp(`^(${EARLY})\\s+(.+)$`, 'i'));
  if (m) return /^(?:'s|’s)/.test(m[2]) ? null : found(m[1], m[2], true);
  // "一日" alone is as often "one day" as the first of a month: only with a month, or said as 号
  m = said.match(zh ? new RegExp(`^(.+?)(${ZH_WHEN})$`, 'u') : new RegExp(`^(.+?)(?:\\s+|,\\s*)(?:(?:for|on|by|due) )?((?:the )?day after tomorrow|${WHEN})$`, 'i'));
  if (!m || (zh && /^[一二三四五六七八九十\d]+日$/u.test(m[2]))) return null;
  return found(m[2], m[1], false);
}

/** The same, said to a list by its name ("what is on my Todoist?", "in Todoist, add buy milk"): when code can do all of it. */
function easyTodo(want) {
  if (/^(?:(?:what(?:'s| is| are)(?: on| in)?|show(?: me)?|read|check|list|open)?\s*(?:the |my )?(?:open )?(?:list|tasks|to[- ]?dos?)?)$/i.test(want)) return { plain: true, when: '' };
  const m = want.match(/^(?:add|put)\s+(?:a (?:new )?(?:task|to-?do)(?: to|:)?\s+)?(.{2,})$/i);
  // a day, a project or a label belongs in a field of its own: that is for the model
  return m && !new RegExp(`\\b(?:${WHEN}|project|label|priority|every|due|next|at \\d|on the \\d)\\b`, 'i').test(dayIn(m[1])?.bare ?? m[1]) ? { task: m[1] } : null;
}

// ---- words ----------------------------------------------------------------------------------
const SAY = {
  en: {
    noTodos: 'No to-do list is connected yet.\n\nOn the computer, open CanUEven, go to Connectors and add one.',
    slowly: (c) => `${c} is slow. Still waiting...`,
    none: "I can't see your calendar. Add it on the computer, under Connectors.", link: 'That is done on the computer: open CanUEven, then Connectors.',
    isFree: (t, e) => `Yes. Free until ${t}, then ${e}.`, restFree: 'Yes. Nothing after that on this day.', isBusy: (all) => `No. ${all.map(([e, t]) => `${e} until ${t}`).join(', then ')}.`, wholeDay: (e) => `All day: ${e}`,
    free: (d) => `Nothing in your calendar ${d}.`, onlyLook: 'CanUEven can only look at your calendar, not change it. Nothing was done.', whichDay: 'Which day? Say "on my calendar on Friday", for example.', elsewhen: 'The rest of that day:', online: 'Online', broken: (m) => `Your calendar could not be read. ${m}`, brokenList: (m) => `Your to-do list could not be read, so nothing was changed. ${m}`, slow: 'It is slow to answer. Ask again in a moment.', then: 'After that:', more: (n) => `and ${n} more`, allDay: 'All day', now: 'now', until: (t) => `until ${t}`, inMin: (n) => `in ${n} min`, old: (n) => `(as of ${n} min ago)`,
    mine: 'Your reminders:', minePhone: "Your reminders, by your phone's clock:", mineHere: 'Reminders kept on this computer:', timer: (l) => (l ? `Timer: ${l}` : 'Timer'), reminder: 'Reminder', paused: 'paused', comma: ', ', noCal: 'No calendar is connected.', unseen: 'What runs on your glasses is not seen here.',
    noOwn: (d) => `No reminder or timer ${d || 'is set'}.`, noKept: (d) => `This computer has no reminder${d && ` ${d}`}.`, howOwn: 'Say "remind me at three to call Sam", or connect your calendar on the computer, under Connectors.',
    noNext: 'Nothing in your calendar in the next two months.', noneRead: (w) => `Found no "${w}" in the calendars that could be read.`,
    cloud: (c, p) => `To answer from ${c}, what it finds would be sent to ${p}. If you want that, tick it under Connectors in CanUEven on the computer.`,
    off: OFF.en,
    unsure: (c) => `I could not work out what to ask ${c}. Say it another way, for example "in ${c}, find ...".`, newOnes: (c) => `${c} has new functions. On the computer, under Connectors, switch on what is new.`, noReads: (c) => `Everything that could answer that is switched off for ${c}.`,
    source: (c) => `From ${c}`, nothing: (c, q) => `${c} found nothing${q ? ` for "${q}"` : ''}. Say it with other words, or look in ${c} itself.`, which: 'which one', whichOne: 'Which one do you mean? Say its name, for example "finish the offer", with the name of the service.', several: 'More than one fits. Say "the first one", "the second one", and so on:', notFound: (c, q) => `${c} has nothing called "${q}", so nothing was changed. Say the name as it stands there.`, prepares: (c) => `${c} saves such a change only after a press in its own app, so nothing was changed. Do it in ${c} itself.`, later: (c) => `${c} is still working on it. Look there in a moment.`, cannot: (c) => `CanUEven found no way to do that in ${c}, so nothing was changed. Say it another way, or do it in ${c} itself.`, lacks: (c, w) => `${c} wants to know which ${w}. Say it with its name, for example: add the offer to the ${w} Work.`, sayFirst: (c) => `CanUEven cannot find things by their name in ${c}, so nothing was changed. Do it in ${c} itself.`, silent: (c) => `${c} does not say which of its functions only look, so CanUEven does not use them for a question. Look in ${c} itself.`, offer: (p) => `Do this?\n${p.text}\n(Only a tap does it.)`, late: 'Not done: that was too long ago. Say it once more.', done: 'Done.', failed: 'That did not work. Try again.', empty: 'Nothing is on the list.', due: 'due',
    unnamed: 'Name what to add, for example "add milk to my to-do list".', sample: 'Sample: this is made up.', todos: (n) => `${n} more on the list`, clear: 'Nothing is due by then.', part: 'Your list is longer than CanUEven read, so there may be more.', zone: (z) => `Times are the computer's (${z}).`,
  },
  zh: {
    noTodos: '还没有连接待办清单。\n\n请在电脑上打开 CanUEven，进入“连接”添加一个。',
    slowly: (c) => `${c} 回应较慢，还在等……`,
    none: '看不到你的日历。请在电脑上的“连接”里加入。', link: '请在电脑上操作：打开 CanUEven，再打开“连接”。',
    isFree: (t, e) => `有空。${t}之前没有安排，之后是${e}。`, restFree: '有空。当天后面没有安排了。', isBusy: (all) => `没空。${all.map(([e, t]) => `${e}（到${t}）`).join('，接着是')}。`, wholeDay: (e) => `全天：${e}`,
    free: (d) => `${d}日历上没有安排。`, onlyLook: 'CanUEven 只能查看你的日历，不能修改。没有做任何更改。', whichDay: '哪一天？可以说“星期五日历上有什么”或“12月24日有什么安排”。', elsewhen: '当天其他时间：', online: '线上', broken: (m) => `无法读取你的日历。${m}`, brokenList: (m) => `无法读取你的待办清单，没有做任何更改。${m}`, slow: '对方回应太慢，请稍后再问。', then: '之后：', more: (n) => `还有 ${n} 项`, allDay: '全天', now: '正在进行', until: (t) => `到 ${t}`, inMin: (n) => `${n} 分钟后`, old: (n) => `（${n} 分钟前的数据）`,
    mine: '你的提醒：', minePhone: '你的提醒（手机时间）：', mineHere: '这台电脑上的提醒：', timer: (l) => (l ? `计时：${l}` : '计时'), reminder: '提醒', paused: '已暂停', comma: '，', noCal: '还没有连接日历。', unseen: '这里看不到眼镜上正在计时的内容。',
    noOwn: (d) => `${d || '现在'}没有提醒，也没有计时。`, noKept: (d) => `${d}这台电脑上没有提醒。`, howOwn: '可以说“三点提醒我给小李打电话”，或者在电脑上的“连接”中加入日历。',
    noNext: '接下来两个月日历上没有安排。', noneRead: (w) => `能读取的日历里没有找到“${w}”。`, notSafe: '你连接的内容只在加密连接下显示，而现在的连接没有加密。请在电脑上的 CanUEven 里打开“主页”，扫描“在任何地方”的二维码。',
    cloud: (c, p) => `要用 ${c} 回答，查到的内容会发送给 ${p}。如果你同意，请在电脑上的 CanUEven 里打开“连接”勾选。`,
    off: OFF.zh,
    unsure: (c) => `我不确定要向 ${c} 查什么。请换个说法，例如“在 ${c} 里找……”。`, newOnes: (c) => `${c} 有了新功能。请在电脑上的“连接”里打开新增的项目。`, noReads: (c) => `${c} 里能回答这个问题的功能都已关闭。`,
    source: (c) => `来自 ${c}`, nothing: (c, q) => `${c} 没有找到${q ? `“${q}”` : '内容'}。请换个说法，或者直接在 ${c} 里查看。`, which: '哪一个', whichOne: '你指的是哪一个？请说出它的名字和服务的名字。', several: '有多个符合。请说“第一个”“第二个”：', notFound: (c, q) => `${c} 里没有叫“${q}”的内容，没有做任何更改。请按那里的名字说。`, prepares: (c) => `${c} 要在它自己的应用里确认后才会保存，所以没有做任何更改。请直接在 ${c} 里操作。`, later: (c) => `${c} 还在处理，请稍后在那里查看。`, cannot: (c) => `CanUEven 没有找到在 ${c} 里这样做的办法，没有做任何更改。请换个说法，或者直接在 ${c} 里操作。`, lacks: (c) => `${c} 需要知道放在哪里。请连同名字一起说。没有做任何更改。`, sayFirst: (c) => `CanUEven 无法在 ${c} 里按名字查找，没有做任何更改。请直接在 ${c} 里操作。`, silent: (c) => `${c} 没有说明哪些功能只是查看，所以 CanUEven 不用它们回答问题。请直接在 ${c} 里查看。`, offer: (p) => `要这样做吗？\n${p.text}\n（轻点才会执行。）`, late: '没有执行：时间太久了，请再说一次。', done: '完成了。', failed: '没有成功，请再试一次。', empty: '清单上没有内容。', due: '截止',
    unnamed: '请说出要加什么，例如“把牛奶加到我的待办清单”。', sample: '示例：内容是虚构的。', todos: (n) => `清单上还有 ${n} 项`, clear: '到那时没有要做的事。', part: '清单太长，没有全部读完，可能还有别的。', zone: (z) => `时间按电脑的时区（${z}）。`,
  },
};
let taiwan = null;
export const words = (ctx) => (ctx.lang === 'zh-Hant' ? (taiwan ??= tableInTaiwan(SAY.zh)) : ctx.zh ? SAY.zh : SAY.en);

/** What went wrong, for a Chinese sentence: in Chinese where it is known, else a plain Chinese sentence, never English alone. */
const inChinese = wordsIn('zh', CHINESE, CHINESE_FORMS);
export function chineseError(message) {
  const said = inChinese(message);
  return /[\u4e00-\u9fff]/.test(said) ? said : '没有成功。请稍后再试，或者直接在那个服务里查看。';
}
const problem = (ctx, message) => (ctx.zh ? chineseError(message) : message);
/** The connectors, saying on the glasses when a service is slow. */
const watched = (c, ctx) => {
  const onSlow = (name) => ctx.shows?.(words(ctx).slowly(name));
  return { ...c, call: (id, tool, args, o = {}) => c.call(id, tool, args, { ...o, onSlow }), tools: (id, o = {}) => c.tools(id, { ...o, onSlow }) };
};

// ---- a question that waits until something is connected (glasses/plug.js) -------------------------------------
// One at a time, in memory. The words of the question stay on the phone: here is only that one waits.
const WANT_MS = 10 * 60000, KEPT_MS = 60 * 60000, HOLDER_MS = 8000;
let want = null;                            // { ticket, kind: 'calendar' | 'todos' | 'service', service, name, waits, at, until, tap, page, seen }
const CONNECT = /^(?:connect|link|hook up|set up|sync)(?: to)? (?:(?:my|the) )?(?:own )?(.+?)(?: (?:account|app))?$/i, ZH_CONNECT = /^(?:连接|连上|绑定|接入|关联)(?:一下)?(?:我的?)?(.+)$/u;
/** "Connect Todoist": { kind, service }, or null. A question about how it is done is answered in words. */
function connectSaid(text) {
  const s = String(text ?? '').trim().replace(/[.!?。！？\s]+$/u, ''), m = isChinese(s) ? plainZh(s).replace(/^(?:请问?|帮我|[，, ])+/u, '').match(ZH_CONNECT) : s.replace(POLITE, '').match(CONNECT);
  if (!m) return null;
  const said = squash(m[1]), one = SERVICES.find((x) => said === squash(x.name) || said === squash(x.id));
  return one ? { kind: 'service', service: one.id, name: one.name } : { kind: /calendar|日历|outlook/i.test(m[1]) ? 'calendar' : 'todos', service: '', name: '' };
}
/** Of what was connected after it was asked for, the one that answers it, and another one: { fit, other }. */
function newSince(c, w) {
  const added = c.view().list.filter((x) => x.made >= w.at && x.state === 'ready');
  const ids = w.kind === 'calendar' ? calendars(c).map((x) => x.id) : w.kind === 'todos' ? [...lists(c), ...c.find('todos')].map((x) => x.id) : added.filter((x) => x.service === w.service).map((x) => x.id);
  const fit = added.find((x) => ids.includes(x.id));
  return { fit, other: added.find((x) => x !== fit) };
}
const hasIt = (c, w) => (w.kind === 'calendar' ? calendars(c).length > 0 : w.kind === 'todos' ? lists(c).length > 0 || c.find('todos').length > 0 : c.view().list.some((x) => x.service === w.service));
/** The plain sentence, and on a screen with tools the plug that waits for it. */
function plugged(reply, asked, ctx, question) {
  if (!ctx.tools) return { reply };
  const now = Date.now();
  // the same thing asked for again without a question ("connect my calendar"): the question that waits goes on waiting
  question ||= want?.waits && want.kind === asked.kind && now < want.until ? true : question;
  want = { ...asked, ticket: crypto.randomBytes(8).toString('hex'), waits: Boolean(question), at: now, until: now + WANT_MS, tap: 0, page: '', seen: 0 };
  const mine = want;
  setTimeout(() => { if (want === mine && Date.now() - mine.until > KEPT_MS - WANT_MS) want = null; }, KEPT_MS).unref();
  return { reply, tool: { kind: 'plug', ticket: want.ticket, what: asked.kind, name: asked.name, question: typeof question === 'string' ? question : '', ...(question === true ? { keep: true } : {}) } };
}
const ticketOf = (t) => (want && want.ticket === String(t ?? '') ? want : null);

/** For "what do you hold?" and "forget everything" (features/index.mjs). */
export const waitingQuestion = {
  name: 'connect', quiet: true, match: () => null,
  held: () => (want?.waits && Date.now() < want.until ? { en: 'In memory: that a question waits until something is connected.', zh: '内存里：有一个问题在等着连接。', memory: true, gone: { en: 'The waiting question is gone too.', zh: '等着的问题也清除了。' }, questions: 1 } : null),
  forget(why) { if (why === 'new' || why === 'everything') want = null; },
};
export function dayName(day, zh, now = Date.now()) {
  const d = new Date(`${day}T12:00`), n = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000), rest = zh ? `${d.getMonth() + 1}月${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]}` : `${WEEK[d.getDay()].replace(/^./, (c) => c.toUpperCase())} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  const near = zh ? ['今天', '明天'][n] : ['Today', 'Tomorrow'][n];
  return near ? `${near}${zh ? '，' : ', '}${rest}` : rest;
}

// ---- the calendar, by code ------------------------------------------------------------------
let followable = 0, shownDay = '', ownAt = 0;           // ownAt: when it was answered from the reminders alone, with no calendar there
/** Was the last answer about the calendar? Then "and tomorrow?" is too. */
export const calendarOpen = () => Date.now() - followable < FOLLOW_MS;
/** The day (or days) that answer was about, as it was said: "and in the evening?" is about that one, also when the reminders
 *  alone answered. '' for today or the next appointment. */
export const calendarDay = () => (Date.now() - Math.max(followable, ownAt) < FOLLOW_MS ? shownDay : '');
/** Everything with a calendar in it: the owner's own, or, with none of those, the made-up one. */
export const calendars = (c) => { const all = c.find('calendar'), own = all.filter((x) => x.kind !== 'example'); return own.length ? own : all; };
export async function eventsFrom(c, args, ctx, { id = '', signal = ctx.cancel } = {}) {
  const from = calendars(c).filter((x) => !id || x.id === id);
  if (!from.length) throw Object.assign(new Error('That calendar is not connected any more.'), { status: 404 });
  const all = await Promise.allSettled(from.map(async (x) => (await c.call(x.id, 'events', { most: 100, ...args }, { signal, encrypted: ctx.encrypted })).data));
  const good = all.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!good.length) throw all[0].reason;
  const seen = new Set(), events = good.flatMap((g) => g.events).sort((a, b) => a.start - b.start || a.end - b.end).filter((e) => { const k = `${e.title}|${e.start}|${e.end}`; return !seen.has(k) && seen.add(k); });   // the same meeting in two calendars
  // one of several did not answer: what the others say is shown, and that it is not all
  const out = all.findIndex((r) => r.status === 'rejected'), why = out < 0 ? null : all[out].reason;
  // the short wait of a search ends as "Stopped.", which says nothing: it is slow
  const missing = !why ? '' : ctx.zh ? `内容不全：无法读取“${from[out].name}”。${why.code === 'stopped' ? SAY.zh.slow : chineseError(why.message)}` : `Not all is here: "${from[out].name}" could not be read. ${why.code === 'stopped' ? SAY.en.slow : why.message}`;
  // the time as the phone writes it
  for (const e of events) if (!e.allDay && ctx.hour12) { e.at = phoneTime(e.start, { hour12: true, lang: ctx.lang }); e.till = phoneTime(e.end, { hour12: true, lang: ctx.lang }); }
  return { events, sample: from[0].kind === 'example', old: Math.max(0, ...good.map((g) => g.old ?? 0)), missing, more: good.reduce((n, g) => n + (g.more ?? 0), 0), silent: from.filter((_, i) => all[i].status === 'rejected').map((x) => x.name) };
}
const HOUR = 3600000, cut = (t, most) => { const all = [...String(t)]; return all.length > most ? `${all.slice(0, most - 3).join('').trimEnd()}...` : String(t); };
/** The time of something as it is on the day it is shown under: one that began the evening before does not begin tonight. */
function timeOf(e, say, zh, on = e.day) {
  const at = e.at ?? e.time, till = e.till ?? e.until;
  const last = dayText(Math.max(e.start, e.end - 1)), whole = e.allDay || (e.end - e.start >= 23 * HOUR && e.time === '00:00' && e.until === '00:00');
  if (whole) return say.allDay;
  if (last === e.day) return e.end > e.start ? `${at}-${till}` : at;
  if (on > e.day) return on < last ? say.allDay : say.until(till);
  if (e.end - e.start <= 12 * HOUR) return `${at}-${till}`;            // over midnight
  return `${at} ${zh ? '至' : 'to'} ${zh ? `周${'日一二三四五六'[new Date(`${last}T12:00`).getDay()]}` : dayName(last, false).replace(/^(?:Today|Tomorrow), /, '').slice(0, 3)} ${till}`;
}
const placeOf = (e, say) => (/^\s*(?:https?:\/\/|www\.)\S+\s*$/i.test(e.where) ? say.online : cut(e.where, 80));
const allDayLong = (e) => e.allDay || (e.end - e.start >= 23 * HOUR && e.time === '00:00' && e.until === '00:00');
/** The moment that is asked about. Without "am" or "pm" it is the next one that comes, but nobody asks about three in the night. */
export function askedMoment({ at, when }, now = Date.now()) {
  if (!at) return now;
  const day = daysOf(when, now), d = new Date(day?.from ? `${day.from}T00:00` : now), night = /night|evening|晚/i.test(when), hours = [];
  if (at.half) hours.push(at.half === 'am' ? at.h % 12 : at.half === 'pm' ? (at.h % 12) + 12 : at.h);
  else hours.push(...[at.h % 12, (at.h % 12) + 12].filter((h) => h >= (night || /afternoon|下午/i.test(when) ? 12 : 7)));
  const on = (h, more = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + more, h, at.m).getTime();
  if (day?.from) return on(hours[0]);
  // past three, "at three" is tomorrow's; "at nine this morning" stays this morning's
  return hours.map((h) => on(h)).find((t) => t + 60000 > now) ?? on(hours[0], when ? 0 : 1);
}
/** "From three to four": the first time after the start that a clock shows it, or the start itself. */
function endMoment(end, at) {
  const d = new Date(at), hours = !end ? [] : end.half ? [end.half === 'am' ? end.h % 12 : end.half === 'pm' ? (end.h % 12) + 12 : end.h] : [end.h % 12, (end.h % 12) + 12];
  return hours.map((h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, end.m).getTime()).find((t) => t > at) ?? at;
}
async function freeAnswer(c, asked, ctx, tail) {
  const say = words(ctx), now = Date.now(), at = askedMoment(asked, now), day = dayText(at), got = await eventsFrom(c, { from: day, days: 1 }, ctx);
  const timed = got.events.filter((e) => !allDayLong(e) && !e.open), whole = got.events.filter((e) => allDayLong(e) && e.start <= at && e.end > at), busy = [];
  // back to back: free only when the last of them is over
  for (let t = at, e; (e = timed.find((x) => x.start <= t && x.end > t && !busy.includes(x))) && busy.length < 3; t = e.end) busy.push(e);
  const next = timed.find((e) => e.start > at);
  if (!busy.length && next?.start < endMoment(asked.end, at)) busy.push(next);
  const name = (e) => cut(e.title, 60);
  return [...(day === dayText(now) ? [] : [`${dayName(day, ctx.zh)}${ctx.zh ? ' ' : ', '}${phoneTime(at, { hour12: Boolean(ctx.hour12), lang: ctx.lang })}`]),
    busy.length ? say.isBusy(busy.map((e) => [name(e), e.till ?? e.until])) : next ? say.isFree(next.at ?? next.time, name(next)) : say.restFree,
    ...(whole.length ? [say.wholeDay(whole.map(name).join(', '))] : []), ...tail(got)].join('\n');
}
/** The times of a calendar are this computer's: said when the phone is in a zone with another time. */
function zoneNote(ctx, say, now = new Date()) {
  const at = (zone) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(now);
  try { const here = Intl.DateTimeFormat().resolvedOptions().timeZone; return ctx.zone && at(ctx.zone) !== at(here) ? [say.zone(here.replace(/_/g, ' '))] : []; } catch { return []; }   // a zone nobody knows
}

/** The same line for what else goes by this computer's clock (the apps), or ''. */
export const zoneLine = (ctx) => zoneNote(ctx, words(ctx))[0] ?? '';

/** Those days in words, after "Nothing in your calendar": "for the rest of today", "tomorrow evening", "on Friday 1 January". */
export function spelled(first, days, hours, zh, now = Date.now()) {
  const part = hours && (zh ? { 0: '上午', 12: '下午', 11: '中午', 17: '晚上' } : { 0: 'in the morning', 12: 'in the afternoon', 17: 'in the evening' })[hours[0]], today = first === dayText(now), name = dayName(first, zh, now);
  if (part) return zh ? `${name.split('，')[0]}${part}` : today ? part.replace('in the', 'this') : /^Tomorrow/.test(name) ? part.replace('in the', 'tomorrow') : `on ${name} ${part}`;
  return days > 1 ? (zh ? '这段时间' : 'for those days') : today ? (zh ? '今天接下来' : 'for the rest of today') : name.replace(/^Tomorrow/, 'tomorrow').replace(/^(?=[A-Z])/, 'on ');
}
/** own: what stands above the next appointment, given its start. What this says can go to a model (assistant/services.mjs), which gives none. */
async function calendarAnswer(c, asked, ctx, own = null) {
  const say = words(ctx), now = Date.now(), tail = ({ old, missing, sample }) => [...(zoneNote(ctx, say)), ...(sample ? [say.sample] : []), ...(old ? [say.old(old)] : []), ...(missing ? [missing] : [])];
  if (asked.do === 'free') return freeAnswer(c, asked, ctx, tail);
  if (asked.do === 'next' || asked.do === 'find') {
    const got = asked.found ?? await eventsFrom(c, { days: 62 }, ctx, asked), later = got.events.filter((e) => asked.do === 'find' || e.start > now);
    // the next appointment with a time; with none at all, the next whole day
    const clocked = later.filter((e) => asked.do === 'find' || !e.allDay), timed = clocked.length ? clocked : later, e = timed[0], first = own?.(e?.start), top = first ? [first, ''] : [];
    // a search that found nothing where one calendar could not be read says nothing about the others' other entries
    if (!e) return [...top, asked.do === 'find' && got.missing ? say.noneRead(asked.about) : say.noNext, ...tail(got)].join('\n');
    const mins = Math.round((e.start - now) / 60000), more = timed[1];
    return [...top, cut(e.title, 120), `${e.day === dayText(now) && mins > 0 && mins <= 90 && !e.allDay ? `${say.inMin(mins)}, ` : `${dayName(e.day, ctx.zh)}, `}${timeOf(e, say, ctx.zh)}`, ...(e.where ? [placeOf(e, say)] : []), ...(more && asked.do === 'next' ? ['', say.then, `${more.day === e.day ? '' : `${dayName(more.day, ctx.zh)}, `}${timeOf(more, say, ctx.zh)} ${cut(more.title, 70)}`] : []), ...tail(got)].join('\n');
  }
  const { from, days } = daysOf(asked.when, now), got = await eventsFrom(c, { ...(from ? { from } : {}), days }, ctx, asked), first = from || dayText(now), hours = days === 1 ? hoursOf(asked.when) : null;
  let all = got.events, others = [];
  if (hours) {
    const at = (h) => new Date(`${first}T00:00`).setHours(h), fits = (e) => e.allDay || (e.start < at(hours[1]) && Math.max(e.end, e.start + 1) > at(hours[0]));
    others = all.filter((e) => !fits(e)); all = all.filter(fits);
  }
  if (!all.length) {
    const what = spelled(first, days, hours, ctx.zh, now);
    return [say.free(what), ...(others.length ? ['', say.elsewhen, ...others.slice(0, 8).map((e) => `${timeOf(e, say, ctx.zh, first)}  ${cut(e.title, 70)}`), ...(others.length > 8 ? [say.more(others.length - 8)] : [])] : []), ...tail(got)].join('\n');
  }
  const lines = [], shown = all.slice(0, 12);
  let day = '';
  for (const e of shown) {
    const d = e.day < first ? first : e.day;                              // it began earlier and goes on
    if (d !== day) { if (day) lines.push(''); day = d; lines.push(dayName(d, ctx.zh)); }
    lines.push(`${timeOf(e, say, ctx.zh, d)}  ${cut(e.title, 70)}${e.where && all.length <= 4 ? `\n${placeOf(e, say)}` : ''}`);
  }
  const left = all.length - shown.length + (hours ? 0 : got.more);
  if (left) lines.push(say.more(left));
  return [...lines, ...tail(got)].join('\n');
}

/** A to-do to add or to tick off can be asked as a sentence: only when its own words, and a day, are all that is sent. What is
 *  ticked off is sent as a number, so that is shown too. */
async function asTodo(c, conn, tool, args, ctx) {
  if (!c.find('todos').some((x) => x.id === conn.id)) return {};
  const only = (...names) => Object.keys(args).every((k) => names.includes(k)), oneLine = (s) => typeof s === 'string' && s.trim() && !/[\r\n]/.test(s);
  if (tool === 'add_todo' && only('text', 'due') && oneLine(args.text) && Object.keys(args)[0] === 'text') return { todo: { do: 'add', text: args.text } };
  if (tool !== 'finish_todo' || !only('id')) return {};
  const { todos = [] } = (await c.call(conn.id, 'todos', {}, { signal: ctx.cancel, encrypted: ctx.encrypted }).catch(() => ({}))).data ?? {}, one = todos.find((t) => t.id === args.id);
  return oneLine(one?.text) ? { todo: { do: 'tick', text: one.text } } : {};
}

const offers = new Map();                  // id -> { conn, made, tool, args, mark, until, doing }
const fresh = (o) => (o && o.until > Date.now() ? o : null);
/** The lines the glasses show under their question. With a to-do in words the question names it already. */
const offered = (tool, lines) => (tool.todo ? tool : { ...tool, lines });
/** more: what the question on the glasses says in words of its own (glasses/connect.js). What is sent stays in lines, whole. */
function offer(conn, tool, args, plan, more = {}) {
  return waiting({ conn: conn.id, made: conn.made, tool, args, mark: plan.mark, saw: plan.saw, more }, plan, { ...(conn.kind === 'example' ? { sample: true } : {}), ...more });
}
/** For the assistant: the same question before something of our own that takes something away. does() answers { ok, en?, zh? }. */
const offerOwn = (plan, does) => waiting({ does }, plan);
function waiting(what, plan, more = {}) {
  for (const [k, o] of offers) if (!fresh(o)) offers.delete(k);
  while (offers.size >= 10) offers.delete(offers.keys().next().value);
  const id = crypto.randomBytes(8).toString('hex');
  offers.set(id, { ...what, until: Date.now() + WAITS_MS, page: phonePage() });
  setTimeout(() => { if (!fresh(offers.get(id))) offers.delete(id); }, WAITS_MS + 1000).unref();
  return { kind: 'connect', id, connector: plan.connector, title: plan.title, lines: plan.lines, removes: plan.removes, ...more };
}

/** The to-do list, by code: no model sees it. when: only what is due by then, with what is late. */
async function todosPlain(c, conn, when, ctx) {
  const say = words(ctx), { todos: all, more } = (await c.call(conn.id, 'todos', {}, { signal: ctx.cancel, encrypted: ctx.encrypted })).data;
  let by = '';
  if (when) { const { from, days } = daysOf(when), d = new Date(`${from || dayText(Date.now())}T12:00`); d.setDate(d.getDate() + days - 1); by = dayText(d); }
  const some = by ? all.filter((t) => t.due && t.due <= by) : all, shown = some.slice(0, 12);
  const lines = shown.map((t) => `- ${t.text}${t.due ? ` (${say.due} ${dayName(t.due, ctx.zh).split(/, |，/)[0]})` : ''}`);
  holdList(ctx, conn, shown);
  return [...(lines.length ? lines : more ? [] : [by ? say.clear : say.empty]), ...(more ? [say.part] : []), ...(all.length > shown.length ? [say.todos(all.length - shown.length)] : []), ...(conn.kind === 'example' ? [say.sample] : [])].join('\n');
}

/** An order or a question about something on the list todosPlain showed: done in code, so no model can claim what did not happen. */
async function aboutList(c, conn, asked, ctx) {
  const say = words(ctx), t = asked.thing;
  if (asked.which || asked.made !== conn.made) return { reply: say.whichOne };
  if (/^(?:(?:please|now|ok|okay)[\s,]+)*(?:finish|complete|tick|check off|mark .*(?:done|complete))|完成|划掉|做完/iu.test(asked.want)) {
    if (!(await c.tools(conn.id, { signal: ctx.cancel })).some((x) => x.on && x.name === 'finish_todo')) return { reply: say.cannot(conn.name) };
    const args = { id: t.id }, plan = await c.plan(conn.id, 'finish_todo', args), lines = [`${say.which}: ${t.title}`, ...plan.lines];
    return { reply: say.offer({ text: [`${conn.name}: ${plan.title}`, ...lines].join('\n') }), tool: offered(offer(conn, 'finish_todo', args, plan, await asTodo(c, conn, 'finish_todo', args, ctx)), lines) };
  }
  if (/^(?:(?:please|now|ok|okay)[\s,]+)*(?:delete|remove|move|change|rename|update|set)\b|删|移|改/iu.test(asked.want)) return { reply: say.cannot(conn.name) };
  return { reply: [t.title, ...(t.due ? [`${say.due} ${dayName(t.due, ctx.zh)}`] : []), ...(conn.kind === 'example' ? [say.sample] : [])].join('\n') };
}

/** The days a sentence names, counted here: small models are bad at that. "Friday is 2026-12-25". */
export function datesIn(text, now = Date.now()) {
  const out = new Map();
  for (const m of String(text).matchAll(new RegExp(`\\b(?:${WHEN})(?![\\p{L}\\p{N}])`, 'giu'))) {
    const d = daysOf(m[0], now); if (!d) continue;
    const from = d.from || dayText(now), last = new Date(`${from}T12:00`); last.setDate(last.getDate() + d.days - 1);
    out.set(m[0].replace(/^(?:on|at) /i, ''), d.days > 1 ? `${from} to ${dayText(last)}` : from);
  }
  return [...out].slice(0, 3).map(([k, v]) => `"${k}" is ${v}`).join(', ');
}
const lentTo = (ctx) => ({ say: words(ctx), offer, asTodo, WHEN, daysOf, dayName, dates: datesIn, clock: (m) => (ctx.hour12 ? phoneTime(new Date(`${m.day}T${m.time}`).getTime(), { hour12: true, lang: ctx.lang }) : m.time) });

/** A sentence for the screen or the glasses; anything not made for a person is not shown. */
const told = (e) => (e.status ? e.message : 'That did not work. Try again.');
/** An address for the screen Connectors. A problem is an answer, not an error: errors go to the log, and it could name an address. */
const screen = (fn) => async (ctx, req) => { try { return { ok: true, ...(await fn(connectorsFor(ctx.folder), req.body ?? {}, ctx, req.query)) }; } catch (e) { return { ok: false, error: told(e) }; } };
const cloudOf = (ctx) => (ctx.cfg.provider.cloud ? ctx.cfg.provider.name : '');

/** The one to-do list that "my to-do list" means, or null: the owner's own; with none of those, the made-up one. */
const lists = (c) => [...c.find('todos').filter((x) => x.kind !== 'example'), ...c.list().filter((x) => TASKS.includes(x.id.replace(/-\d+$/, '')))];
function theList(c, may = () => true) {
  const all = lists(c), on = all.filter(may);
  return all.length ? (on.length === 1 ? on[0] : null) : c.find('todos').find(may) ?? null;
}
// ---- the switches of "What the assistant may use" (assistant/allowed.mjs) hold here too: off is not looked in and not changed ----
const switches = (ctx) => { const may = mayUse(ctx.folder); return (x) => may(`service:${x.id}`); };
/** The connectors with only the calendars that are on. The made-up one does not step in for one that is off. */
const onlyOn = (c, may) => ({ ...c, find: (what) => (what === 'calendar' ? calendars(c).filter(may) : c.find(what)) });      // read only when asked: a damaged file is said, not thrown
/** The name of the to-do list when every one there is is off, or ''. */
const listOff = (c, may) => { const own = lists(c), all = own.length ? own : c.find('todos').slice(0, 1); return all.length && !all.some(may) ? all[0].name : ''; };
async function wanted(text, ctx) {
  let c, all;
  if (calendarRequest(text)?.do === 'link') return { do: 'link' };
  // a file that cannot be read must not stand in the way of ordinary questions
  try { c = connectorsFor(ctx.folder); all = c.list(); } catch (e) { const cal = ctx.cfg?.workIq ? null : calendarRequest(text); return cal?.sure ? cal : unreadList(text, ctx, e); }
  const may = switches(ctx), next = Date.now() - Math.max(followable, ownAt) < FOLLOW_MS ? followUp(text) : '';
  if (next && daysOf(next)) return { do: 'day', when: next, ...(calendars(c).length ? {} : { own: true }) };
  const shown = ctx.cfg?.workIq ? null : aboutShown(text, ctx);
  if (shown && all.some((x) => x.id === shown.id)) return shown;
  const byName = namedCalendar(text, all.filter((x) => x.kind === 'calendar')) ?? namedRequest(text, all.filter((x) => x.kind !== 'calendar').map(({ id, name }) => ({ id, name })));
  if (byName) return { do: 'service', ...byName };
  // While Work IQ is on, "my next meeting" is a question for Work IQ, as before.
  if (ctx.cfg?.workIq) return null;
  const slots = slotsRequest(text) ?? slotsAgain(text);         // free times (connect-slots.mjs)
  if (slots) return calendars(c).length ? slots : { do: 'none' };
  const cal = calendarRequest(text);
  if (cal?.do === 'find') {
    if (!onlyOn(c, may).find('calendar').length || !cal.about) return null;
    // Not surely about the calendar, so it does not hold up an ordinary question for long.
    try { const found = await eventsFrom(onlyOn(c, may), { days: 62, search: cal.about }, ctx, { signal: AbortSignal.any([AbortSignal.timeout(FIND_MS), ...(ctx.cancel ? [ctx.cancel] : [])]) }); return found.events.length || (cal.surely && found.missing) ? { ...cal, found } : null; }
    catch (e) { return cal.surely && !ctx.cancel?.aborted ? { do: 'broken', code: e.code, why: e.status ? e.message : '' } : null; }
  }
  if (cal?.connected && (ctx.about?.kind === 'steps' || !calendars(c).length)) return null;      // "what is next" in a recipe
  if (cal) return calendars(c).length ? cal : cal.sure ? (ofOwn(cal, text, ctx) && hasOwn(ctx, cal) ? { ...cal, own: true } : { do: 'none' }) : null;
  const one = theList(c, may), todo = todoRequest(text);
  if (todo && one) return forList(one, todo, ctx);
  if (todo && listOff(c, may)) return { do: 'off', name: listOff(c, may) };
  // no service, but a list is held on the glasses: "我的待办有什么" reads the to-do list that lines were added to
  if (todo?.plain && !lists(c).length && ctx.has?.includes('list') && /\bmy\b|\btasks?\b/i.test(text)) return { do: 'own-list' };      // "show my to-dos"
  if (todo && !lists(c).length && ctx.has?.includes('list') && /待办|待辦/u.test(text) && /有什么|有什麼|有啥|有哪些|看|查|显示|顯示|打开|打開/u.test(text) && !/加|删|刪|完成/u.test(text)) return { do: 'own-list' };
  // "cross off pay rent on my to-do list": the one on the glasses (glasses/list.js), which says so itself when it has no such list
  if (todo?.changes && !todo.task && !lists(c).length && ctx.has?.includes('list')) return null;
  // Without a list a model would make one up. "What do I have to do today?" names no list: that stays a question.
  return todo && !lists(c).length && /\bmy\b|\btasks?\b|待办|待辦|任务|任務/i.test(text) ? { do: 'no-todos' } : null;
}

// These name the calendar, or ask for free time: a reminder is no answer to them
const CALENDARS_OWN = /\b(?:cal[ae]nd[ae]rs?|agenda|schedule|diary|meetings?|appointments?|events?|calls?|free|busy|available|time)\b|日历|日程|行程|会议|开会|有会|[个么些]会|预约|约会|活动|空|闲|(?<!帮)忙/iu;
/** Is it a question about a day, or what is next, to which one's own reminders belong? The words as they were said count, not those they were put into. */
const ofOwn = (cal, text, ctx) => ['day', 'next'].includes(cal?.do) && !CALENDARS_OWN.test(plainZh(ctx.heard ?? ctx.unplain ?? text ?? ''));
// what these show has a next one of its own
const HAS_NEXT = ['steps', 'stage', 'practice', 'quiz', 'cards', 'decide', 'app'];
/** "What is next?", "what do I have tomorrow?" with no calendar connected: from the reminders and timers, by code. Asked after everything that knows these words. */
export const ownDay = {
  name: 'connect', quiet: true,
  match(text, ctx) {
    const cal = ctx.cfg?.workIq || isOff(ctx, 'own:timers') ? null : calendarRequest(text);
    if (!cal || cal.sure || !ofOwn(cal, text, ctx)) return null;
    try { if (calendars(connectorsFor(ctx.folder)).length) return null; } catch { return null; }
    if (cal.do === 'next' && ((ctx.about?.kind && !['timer', 'did'].includes(ctx.about.kind)) || ctx.has?.some((k) => HAS_NEXT.includes(k)) || ctx.maker?.current?.().open)) return null;
    // "what's next?" in a talk with the AI is about that talk; "what is on today" can be the television
    if ((cal.connected || calendarRequest(ctx.heard)?.connected) && (cal.do === 'day' ? !hasOwn(ctx, cal) : ctx.desk ? ctx.talk?.().length : ctx.last?.answered)) return null;
    return { ...cal, own: true };
  },
  run: (asked, ctx) => connect.run(asked, ctx),
};

/** The file with what is connected cannot be read: "add eggs to my to-do list" must not go to a model, which may say it was added. */
function unreadList(text, ctx, e) {
  return !ctx.cfg?.workIq && todoRequest(text) && /\bmy\b|\btasks?\b|待办|待辦|任务|任務/i.test(text) ? { do: 'broken', list: true, code: e.code, why: e.status ? e.message : '' } : null;
}

/** For the one list. An order about something it has just shown is about that thing. */
function forList(one, todo, ctx) {
  const shown = todo.changes && !todo.task ? aboutShown(todo.want, ctx) : null;
  return shown?.id === one.id ? shown : { do: 'service', id: one.id, ...todo };
}

/** Asked before the timers and checklists: with a to-do list connected, "add milk to my to-do list" means that one. */
export const connectedTodos = {
  name: 'connect', quiet: true,
  match(text, ctx) {
    if (ctx.cfg?.workIq) return null;
    try {
      const todo = todoRequest(text), c = todo && connectorsFor(ctx.folder), may = todo && switches(ctx), one = todo && theList(c, may), off = todo && listOff(c, may);
      return one ? forList(one, todo, ctx) : off ? { do: 'off', name: off } : null;
    } catch (e) { return unreadList(text, ctx, e); }
  },
  run: (asked, ctx) => connect.run(asked, ctx),
};

const connect = {
  name: 'connect',
  quiet: true,                             // its sentences stay out of the log, also with LOG_TEXT=1
  group: 'mine',
  /** What of the examples cannot be asked before something is connected: ids of glasses/sayings.js. */
  lacks(ctx) { try { const c = connectorsFor(ctx.folder); return [...(calendars(c).length ? [] : ['calendar', 'free']), theList(c) ? '' : 'todos'].filter(Boolean); } catch { return []; } },
  /** Only what is connected can be asked. With nothing connected, "Help and privacy" says how to. */
  says(ctx) {
    try {
      const c = connectorsFor(ctx.folder), all = c.list(), other = all.find((x) => x.kind !== 'calendar' && x.kind !== 'example' && x.id !== theList(c)?.id);
      if (!all.length) return [{ group: 'about', en: 'Your own calendar and to-dos', zh: '用上你自己的日历和待办', about: { en: 'Connect them first, on the computer.', zh: '先在电脑上连接。' },
        lines: { en: ['On the computer, open CanUEven and go to Connectors. Add your calendar or another service there.', 'Then ask here: "What is on my calendar tomorrow?" Or say "connect my calendar".'], zh: ['在电脑上打开 CanUEven，进入“连接”，添加你的日历或别的服务。', '然后就可以在这里问：“我明天有什么安排？”也可以说“连接我的日历”。'] } }];
      return [
        ...(!ctx.cfg?.workIq && calendars(c).length ? [{ en: 'What is on my calendar tomorrow?', zh: '我明天有什么安排？', command: true, about: { en: 'Looked up in your calendar, never changed.', zh: '在你的日历里查看，不会修改。' } }] : []),
        ...(!ctx.cfg?.workIq && theList(c) ? [{ en: 'What is on my to-do list?', zh: '我的待办清单上有什么？', command: true, about: { en: 'You can add to it too: "add milk to my to-do list".', zh: '也可以添加：“把买牛奶加到我的待办清单”。' } }] : []),
        ...(other ? [{ en: `In ${other.name}, find ...`, zh: `在 ${other.name} 里找……`, about: { en: `Looks it up in ${other.name}.`, zh: `在 ${other.name} 里查找。` } }] : []),
      ];
    } catch { return []; }                                                  // a file that cannot be read: the screen Connectors says so
  },
  /** For "what do you know about me?" */
  held(ctx) {
    let n; try { n = connectorsFor(ctx.folder).list().filter((c) => c.kind !== 'example').length; } catch { return { en: 'On the computer: how to reach the services you connected. The file cannot be read: see Connectors.', zh: '电脑上：所连服务的设置。文件无法读取，请看“连接”。' }; }
    return n ? { en: `On the computer: how to reach ${n === 1 ? 'the service' : `the ${n} services`} you connected (under Connectors). What they answer is not saved.`, zh: `电脑上：你连接的 ${n} 个已连接服务的设置（在“连接”里）。它们的回答不会保存。`, few: { en: `how to reach ${n === 1 ? '1 service' : `${n} services`}`, zh: `${n} 个服务的设置`, at: 'Connectors' } } : null;
  },
  passed() { followable = 0; ownAt = 0; forgetThings(); slotsOver(); },
  forget(why) { if (why === 'idle') return; followable = 0; ownAt = 0; for (const [id, o] of offers) if (why !== 'new' || !othersWait(o)) offers.delete(id); forgetThings(); slotsOver(); },      // when only the time ran out, FOLLOW_MS and WAITS_MS end them

  async match(text, ctx) {
    const got = await wanted(text, ctx);
    if (!got) forgetThings();
    if (!['slots', 'alter'].includes(got?.do)) slotsOver();
    if (!got || got.do === 'slots') followable = ownAt = 0;                                             // another question came between: "and tomorrow?" is about that one
    return got;
  },

  async run(asked, ctx) {
    const say = words(ctx), all = connectorsFor(ctx.folder), may = switches(ctx), c = watched(onlyOn(all, may), ctx);
    if (asked.do === 'off') return { reply: say.off(asked.name) };
    // "the second one" is about what was last on the display: a calendar or a plain line in between ends it
    if (asked.do !== 'service') forgetThings();
    if (asked.own) { ownAt = Date.now(); shownDay = asked.when ?? ''; return { reply: ownAnswer(ctx, asked) }; }
    const question = String(ctx.text ?? '').trim().slice(0, 300);
    if (asked.do === 'none') return plugged(say.none, { kind: 'calendar', service: '', name: '' }, ctx, question);
    if (asked.do === 'own-list') return { reply: ctx.zh ? await ctx.script('（在眼镜上打开）') : '(Opens on the glasses.)', tool: { kind: 'list', do: 'show', name: 'todo' } };
    if (asked.do === 'no-todos') return plugged(say.noTodos, { kind: 'todos', service: '', name: '' }, ctx, question);
    if (asked.do === 'unnamed') return { reply: say.unnamed };
    if (asked.do === 'link') {
      // under Work IQ "my calendar" is Work IQ's; and what is there already needs no plug
      const one = connectSaid(ctx.text);
      try { if (one && !(one.kind === 'calendar' && ctx.cfg?.workIq) && !hasIt(c, one)) return plugged(say.link, one, ctx, ''); } catch { /* a file that cannot be read: the sentence */ }
      return { reply: say.link };
    }
    if (asked.do === 'alter') return { reply: say.onlyLook };
    if (asked.do === 'which') return { reply: say.whichDay };
    if (asked.do === 'broken') return { reply: (asked.list ? say.brokenList : say.broken)(asked.code === 'stopped' ? say.slow : problem(ctx, asked.why)) };
    // one's own reminders of that day stand under it, one that comes before the next appointment above that
    const own = ofOwn(asked, ctx.text, ctx), beside = (reply) => [reply, own && asked.do === 'day' ? besideCalendar(ctx, asked) : ''].filter(Boolean).join('\n\n');
    try {
      if (asked.do === 'slots' && calendars(c).length) { c.mayShow({ encrypted: ctx.encrypted }); return await slotsAnswer(c, asked, ctx, { slow: say.broken(say.slow) }); }
      c.mayShow({ encrypted: ctx.encrypted });
      if (asked.do !== 'service' && calendars(all).length && !calendars(c).length) return { reply: say.off(calendars(all)[0].name) };
      if (asked.do !== 'service') { const reply = await calendarAnswer(c, asked, ctx, own && asked.do === 'next' ? (start) => besideCalendar(ctx, asked, Date.now(), start) : null); followable = Date.now(); shownDay = asked.when ?? ''; return { reply: beside(reply) }; }
      const conn = c.list().find((x) => x.id === asked.id);
      if (!conn) return { reply: say.none };
      if (!may(conn)) return { reply: say.off(conn.name) };
      if (asked.of === 'list') return await aboutList(c, conn, asked, ctx);
      if (conn.kind === 'calendar') { forgetThings(); const reply = await calendarAnswer(c, { ...asked, do: 'day' }, ctx); followable = Date.now(); shownDay = asked.when ?? ''; return { reply }; }
      const easy = asked.plain || asked.task ? asked : (c.find('todos').some((x) => x.id === conn.id) && easyTodo(asked.want)) || {};
      if (easy.task && ONLY_POINTS.test(dayIn(easy.task)?.bare ?? easy.task)) return { reply: say.unnamed };
      const shared = easy.plain || easy.task ? (await c.tools(conn.id, { signal: ctx.cancel })).filter((t) => t.on).map((t) => t.name) : [];
      if ((easy.plain && shared.includes('todos')) || (easy.task && shared.includes('add_todo'))) forgetThings();
      if (easy.plain && shared.includes('todos')) return { reply: await todosPlain(c, conn, easy.when, ctx) };
      if (easy.task && shared.includes('add_todo')) { const day = dayIn(easy.task), args = { text: (day?.text ?? easy.task).replace(/^./u, (x) => x.toUpperCase()), ...(day ? { due: day.due } : {}) }, plan = await c.plan(conn.id, 'add_todo', args); return { reply: say.offer(plan), tool: offer(conn, 'add_todo', args, plan, await asTodo(c, conn, 'add_todo', args, ctx)) }; }
      return await serviceAnswer(c, conn, asked, ctx, lentTo(ctx));
    } catch (e) {
      // the model's own trouble. Its server can repeat what it was given, so only the plain cases keep their words.
      if (!e.status) throw ctx.cancel?.aborted || e.noCredit || ['unreachable', 'token'].includes(e.code) ? e : Object.assign(new Error(ctx.zh ? await ctx.script('这个问题 AI 没有答上来。请再试一次，或说得短一些。') : 'The AI could not answer that. Try again, or ask it in fewer words.'), { code: e.code });
      return { reply: beside((e.code === 'not-encrypted' && say.notSafe) || problem(ctx, e.message)) };
    }
  },

  phone: {
    'POST connect-want': (ctx, { body }) => {
      const w = ticketOf(body?.ticket);
      if (!w || Date.now() >= w.until) return { ok: false };
      w.tap += 1; w.until = Date.now() + WANT_MS; w.page = '';
      return { ok: true };
    },
    'GET connect-state': (ctx, { query }) => {
      const w = ticketOf(query.get('t'));
      if (!w) return { state: 'over' };
      const { fit, other } = newSince(connectorsFor(ctx.folder), w), late = Date.now() >= w.until;
      if (fit) return { state: late ? 'late' : 'connected', name: fit.name };
      if (late) return { state: 'over' };
      return { state: 'waiting', ...(other ? { other: { kind: other.kind === 'calendar' ? 'calendar' : 'service', name: other.name } } : {}) };
    },
    'POST connect-drop': (ctx, { body }) => { if (ticketOf(body?.ticket)) want = null; return { ok: true }; },
    /** The tap on "Do this?". What is sent waits here; the page only names it. Sent twice, it is done once. */
    'POST connect-yes': async (ctx, { body }) => {
      const o = fresh(offers.get(String(body?.id ?? '')));
      if (!o) return { ok: false, en: SAY.en.late, zh: await ctx.script(SAY.zh.late) };
      const c = connectorsFor(ctx.folder);
      o.doing ??= (async () => {
        try {
          if (o.does) return await o.does(ctx);
          if (!switches(ctx)({ id: o.conn })) { const { name } = c.list().find((x) => x.id === o.conn) ?? { name: '' }; return { ok: false, en: SAY.en.off(name), zh: await ctx.script(SAY.zh.off(name)) }; }
          if (c.list().find((x) => x.id === o.conn)?.made !== o.made) return { ok: false, en: 'Not done: this was disconnected or switched off meanwhile.', zh: await ctx.script(chineseError('Not done: this was disconnected or switched off meanwhile.')) };
          const r = await c.call(o.conn, o.tool, o.args, { encrypted: ctx.encrypted, saw: o.saw, confirm: async (plan) => plan.mark === o.mark });
          if (notDone(r.data)?.later) { const n = c.list().find((x) => x.id === o.conn)?.name ?? ''; return { ok: false, unsure: true, en: SAY.en.later(n), zh: await ctx.script(SAY.zh.later(n)) }; }
          return { ok: true };
        } catch (e) {
          // what was not sent is said first: the glasses have few lines, and the rest is why
          const n = c.list().find((x) => x.id === o.conn)?.name ?? '', why = e.code === 'no-tool' ? `${n} no longer offers that. Say it again, or do it in ${n} itself.` : told(e);
          const none = e.unchanged && e.status && !why.startsWith('Not done');
          const no = { ok: false, en: `${none ? 'Nothing was changed. ' : ''}${why}`, zh: await ctx.script(e.status ? `${none ? '没有做任何更改。' : ''}${chineseError(why)}` : SAY.zh.failed), ...(e.unsure ? { unsure: true } : {}) };
          if (e.code !== 'changed' || e.gone) return no;
          // it is shown as it is now, and asked again
          try {
            const conn = c.list().find((x) => x.id === o.conn), plan = await c.plan(o.conn, o.tool, o.args);
            const zh = String(body?.lang ?? '').startsWith('zh'), first = zh ? await ctx.script(`已经有变化，现在是：${e.now}`) : `It changed. It is now: ${e.now}`;
            const { todo, ...more } = o.more;
            return { ...no, again: offer(conn, o.tool, o.args, plan, { ...more, lines: [first, ...plan.lines], lang: body?.lang }) };
          } catch { return no; }
        }
      })();
      return o.doing;
    },
    'POST connect-no': (ctx, { body }) => { const id = String(body?.id ?? ''); if (!offers.get(id)?.doing) offers.delete(id); return { ok: true }; },
  },

  // The screen Connectors (panel/connect.js), only on this computer.
  pc: {
    // One open page at a time is told; another one only when that one has stopped asking. The question is never sent.
    'GET connect-wanted': screen((c, _, ctx, query) => {
      const w = want, now = Date.now(), page = String(query.get('page') ?? '').slice(0, 40);
      if (!w || !w.tap || now >= w.until || (w.page && w.page !== page && now - w.seen < HOLDER_MS)) return {};
      w.page = page; w.seen = now;
      const { fit } = newSince(c, w);
      return { ticket: w.ticket, tap: w.tap, kind: w.kind, service: w.service, waits: w.waits, ...(fit ? { answered: fit.id } : {}) };
    }),
    'GET connect': screen((c, _, ctx) => ({ ...c.view(), todos: c.find('todos').map((x) => x.id), cloud: cloudOf(ctx), workIq: Boolean(ctx.cfg?.workIq), calendars: CALENDARS.map(({ from, ...x }) => x), services: SERVICES.map(({ id, name, about, address, typed, steps }) => ({ id, name, about, steps, typed, where: address ? new URL(address).host : '' })) })),
    'GET connect-tools': screen(async (c, _, ctx, query) => ({ tools: (await c.tools(query.get('id'), { fresh: query.get('fresh') === '1' })).filter((t) => !t.via) })),
    'GET connect-flow': screen((c, _, ctx, query) => ({ ...c.flow(query.get('flow')) })),
    'POST connect-calendar': screen((c, b) => c.addCalendar({ address: b.address, name: b.name })),
    'POST connect-service': screen((c, b) => c.addService({ service: b.service, address: b.address, name: b.name, key: b.key })),
    'POST connect-program': screen((c, b) => c.addProgram({ command: b.command, name: b.name, agreed: b.agreed })),
    'POST connect-example': screen(async (c) => ({ id: await c.addExample() })),
    'POST connect-again': screen((c, b) => c.signInAgain(String(b.id))),
    'POST connect-stop': screen((c, b) => { c.stopFlow(b.flow); }),
    'POST connect-tool': screen((c, b) => c.setTool(String(b.id), String(b.tool), b.on === true)),
    'POST connect-rename': screen((c, b) => { c.rename(String(b.id), b.name); }),
    'POST connect-remove': screen(async (c, b) => ({ told: await c.remove(String(b.id)) })),
    'POST connect-set': screen((c, b, ctx) => { c.set({ ...(typeof b.encryptedOnly === 'boolean' ? { encryptedOnly: b.encryptedOnly } : {}), ...(typeof b.cloudOk === 'boolean' ? { cloudOk: b.cloudOk ? cloudOf(ctx) : '' } : {}) }); }),
    /** In the app's own window only https links open in the browser; a sign-in at home (Home Assistant) is http. */
    'POST connect-open': screen((c, b) => {
      const url = c.flowUrl(b.flow);
      if (!/^https?:\/\//.test(url) || process.env.APP_WINDOW !== '1') return { opened: false };
      const [cmd, args] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['/usr/bin/open', [url]] : ['xdg-open', [url]];
      const p = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true, env: withoutSecrets(process.env) });
      p.on('error', () => {}); p.unref();
      return { opened: true };
    }),
  },
};
export default connect;
// for the assistant (assistant/services.mjs)
export { calendarAnswer, theList, todosPlain, todoRequest, offer, offerOwn, easyTodo, squash, onlyOn, lentTo, dayIn, listOff };
