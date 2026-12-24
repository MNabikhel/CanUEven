// After Work IQ goes off, the phone page keeps the wearer's own timers and sends nothing about them
// (glasses/index.js): only how many. A question about them is answered from that number, here on this
// computer, and never with "there are none".

import { readReminders } from './reminders.mjs';
import { timerRequest } from './timers.mjs';

// The list needs nothing here: its own orders work on it (glasses/list.js, talk/list.mjs).
// A question about the wearer's own timers, and the whole sentence of it: "what is a timer interrupt"
// is for the model. The kind follows "my", "our" or "the" at once
// ("my egg timer" may carry one name). "clear", "delete" and "check … off" are orders, left to the list.
const LEAD = String.raw`^(?:(?:please|ok(?:ay)?|hey|and|so)[, ]+)*(?:(?:can|could) you (?:please )?)?`, TAIL = String.raw`(?: (?:please|now|again|today))*\s*[.?!]*$`;
const whole = (...forms) => new RegExp(`${LEAD}(?:${forms.join('|')})${TAIL}`, 'iu');
const KIND = '(?:timers?|reminders?|alarms?)', OWN = `(?:(?:all (?:of )?)?(?:my|our) (?:[\\p{L}\\p{N}-]+ )?|(?:all (?:of )?)?the )?${KIND}`;
const TIMERS_EN = whole(
  `how (?:long|much time)(?: is)?(?: there)? (?:left|remaining)(?: on ${OWN})?`,
  `how (?:many|much) ${KIND}(?: and ${KIND})?(?: do i have| have i (?:set|got)| i have| are(?: there)?)?(?: (?:running|set|left|going|on))?`,
  `(?:what|which) ${KIND}(?: and ${KIND})? (?:do i have|have i (?:set|got)|are(?: there)?)(?: (?:running|set|left|going|on))?`,
  `(?:what(?:['’]s| is| are)?|show(?: me)?|list|read(?: me| out)?|check) ${OWN}(?: and ${OWN})?`,
  `(?:do i have|are there|is there) (?:a |any )?${KIND}(?: (?:running|set|left|going|on))?`);
const ZH_LEAD = '^(?:请|請|帮我|幫我|麻烦|麻煩)?\\s*', ZH_TAIL = '[吗嗎呢啊呀]?\\s*[。？！.?!]*$';
const wholeZh = (...forms) => new RegExp(`${ZH_LEAD}(?:${forms.join('|')})${ZH_TAIL}`, 'u');
const MINE = '(?:我(?:们|們)?的?|现在的?|現在的?)?', ZH_KIND = '(?:计时器|計時器|计时|計時|定时器|定時器|提醒|闹钟|鬧鐘)', LOOK = '(?:看看|看一下|看下|查一下|查看|显示|顯示|打开|打開|读一下|讀一下|读|讀|念)(?:一下)?';
const ASK = '(?:什么|什麼|哪些|几个|幾個|多少个?|多少個?)', LEFT = '(?:还|還)?(?:剩下?|有)(?:多久|多长时间|多長時間|多少时间|多少時間|几分钟|幾分鐘)';
const TIMERS_ZH = wholeZh(
  `(?:我(?:们|們)?)?(?:现在|現在|今天)?(?:还|還)?有${ASK}${ZH_KIND}(?:在(?:跑|走|计时|計時))?`,
  `${MINE}${ZH_KIND}(?:都)?(?:有${ASK}|是(?:什么|什麼)|${LEFT})`,
  `${MINE}(?:${ZH_KIND})?${LEFT}`,
  `${LOOK}${MINE}${ZH_KIND}`,
  `(?:我)?(?:现在|現在)?(?:有没有|有沒有|有)${ZH_KIND}`);

/**
 * How many older ones the question is about: a question about reminders is about reminders only, one about
 * timers about timers, "how long is left" about whatever runs. ctx.older: { timers, reminders, list }.
 */
function about(text, ctx) {
  if (!TIMERS_EN.test(text.trim()) && !TIMERS_ZH.test(text.trim())) return null;
  // "stop the timer" is for the glasses, which have the older one: it is stopped, not only spoken of
  if ((timerRequest(text)?.do ?? 'show') !== 'show') return null;
  const reminder = /remind|提醒/i.test(text), timer = /timer|alarm|计时|計時|定时|定時|闹钟|鬧鐘/i.test(text);
  const timers = reminder && !timer ? 0 : ctx.older?.timers ?? 0, reminders = timer && !reminder ? 0 : ctx.older?.reminders ?? 0;
  return timers || reminders ? { timers, reminders } : null;
}
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** also: under an answer about newer ones. "Older" would be wrong of one set a minute ago: what tells them apart is named. */
function timersLine({ timers, reminders }, zh, also = false) {
  if (zh) return `眼镜上${also ? '另外' : ''}还有 ${[timers && `${timers} 个关闭 Work IQ 之前设的计时器`, reminders && `${reminders} 个关闭 Work IQ 之前设的提醒`].filter(Boolean).join('和 ')}。`;
  const which = [timers && many(timers, also ? 'more timer' : 'timer'), reminders && many(reminders, also ? 'more reminder' : 'reminder')].filter(Boolean).join(' and ');
  return `${which} from before Work IQ went off ${timers + reminders === 1 ? 'runs' : 'run'} on the glasses.`;
}
/** Are there dated reminders on this computer? Then a question about reminders is theirs, and the line goes under it. */
function dated(ctx) { try { return readReminders(ctx.folder).length > 0; } catch { return false; } }

/** The line to put under an ordinary answer about timers, reminders or the list; '' for any other sentence. */
export function olderLine(text, ctx) {
  const found = about(text, ctx);
  return found ? timersLine(found, ctx.zh, true) : '';
}

export default {
  name: 'older',
  match(text, ctx) {
    const found = about(text, ctx);
    // only where there would be nothing else to say: no newer timer, and no dated reminder
    return !found || ctx.timers?.length || (/remind|提醒/i.test(text) && dated(ctx)) ? null : found;
  },
  async run(asked, ctx) {          // async: the server waits on what it gives back
    // the glasses open their own screen, so there is something to see: the computer has only the numbers
    return { still: true, reply: timersLine(asked, ctx.zh), tool: { kind: 'timer', do: 'show' } };
  },
};
