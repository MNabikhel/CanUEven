// After Work IQ goes off, the phone page keeps the wearer's own timers and list and sends nothing about them
// (glasses/index.js): only how many. A question about them is answered from that number, here on this
// computer, and never with "there are none".

import { readReminders } from './reminders.mjs';
import { timerRequest } from './timers.mjs';

const TIMERS_EN = /^(?:(?:please|ok(?:ay)?|hey|and|so)[, ]+)*(?:(?:can|could) you (?:please )?)?(?:(?:what|which|how (?:many|much|long)|do i have|are there|is there|show|list|read|check|cancel|stop|delete|clear|remove|pause|end|turn off)\b.*\b(?:timers?|reminders?|alarms?)\b|how (?:long|much time)(?: is)? left\b)/i;
const TIMERS_ZH = /(?:什么|什麼|哪|几个|幾個|多少|还有|還有|取消|停|删|刪|清除|看|查|关|關).{0,8}(?:计时|計時|定时|定時|提醒|闹钟|鬧鐘)|(?:计时|計時|定时|定時|提醒|闹钟|鬧鐘).{0,8}(?:什么|什麼|几|幾|多少|多久|取消|停|删|刪|关掉|關掉)|还剩多|還剩多/;
const LIST_EN = /^(?:(?:please|ok(?:ay)?|hey|and|so)[, ]+)*(?:what(?:['’]s| is| do i have)?|read|show|check|open|clear|delete)\b.*\b(?:my|the) (?:[\p{L}-]+ )?(?:list|to[- ]?dos?)\b/iu;
const LIST_ZH = /(?:清单|清單|待办|待辦).{0,6}(?:什么|什麼|哪些)|(?:看|读|讀|念|打开|打開).{0,6}(?:清单|清單|待办|待辦)/;

const asksList = (text) => LIST_EN.test(text) || LIST_ZH.test(text);
/**
 * How many older ones the question is about: a question about reminders is about reminders only, one about
 * timers about timers, "how long is left" about whatever runs. ctx.older: { timers, reminders, list }.
 */
function about(text, ctx) {
  if (!TIMERS_EN.test(text) && !TIMERS_ZH.test(text)) return null;
  // "stop the timer" is for the glasses, which have the older one: it is stopped, not only spoken of
  if ((timerRequest(text)?.do ?? 'show') !== 'show') return null;
  const reminder = /remind|提醒/i.test(text), timer = /timer|alarm|计时|計時|定时|定時|闹钟|鬧鐘/i.test(text);
  const timers = reminder && !timer ? 0 : ctx.older?.timers ?? 0, reminders = timer && !reminder ? 0 : ctx.older?.reminders ?? 0;
  return timers || reminders ? { timers, reminders } : null;
}
const many = (n, one) => `${n} older ${one}${n === 1 ? '' : 's'}`;
/** also: under an answer about newer ones. Nothing is said about how to get there: the screen is opened, or already is. */
function timersLine({ timers, reminders }, zh, also = '') {
  if (zh) return `眼镜上${also ? '另外' : ''}还有 ${[timers && `${timers} 个之前的计时器`, reminders && `${reminders} 个之前的提醒`].filter(Boolean).join('和 ')}。`;
  return `${[timers && many(timers, 'timer'), reminders && many(reminders, 'reminder')].filter(Boolean).join(' and ')}${also ? ` ${also}` : ''} ${timers + reminders === 1 ? 'runs' : 'run'} on the glasses.`;
}
const listLine = (zh, also = false) => (zh ? `你之前的清单${also ? '也' : ''}在眼镜上。` : `Your list from before is ${also ? 'also ' : ''}on the glasses.`);
/** Are there dated reminders on this computer? Then a question about reminders is theirs, and the line goes under it. */
function dated(ctx) { try { return readReminders(ctx.folder).length > 0; } catch { return false; } }

/** The line to put under an ordinary answer about timers, reminders or the list; '' for any other sentence. */
export function olderLine(text, ctx) {
  const found = about(text, ctx);
  if (found) return timersLine(found, ctx.zh, 'also');
  return ctx.older?.list && asksList(text) ? listLine(ctx.zh, true) : '';
}

export default {
  name: 'older',
  match(text, ctx) {
    const found = about(text, ctx);
    // only where there would be nothing else to say: no newer timer, and no dated reminder
    if (found) return ctx.timers?.length || (/remind|提醒/i.test(text) && dated(ctx)) ? null : found;
    if (ctx.older?.list && asksList(text)) return { list: true };
    return null;
  },
  async run(asked, ctx) {          // async: the server waits on what it gives back
    // the glasses open their own screen, so there is something to see: the computer has only the numbers
    return { still: true, reply: asked.list ? listLine(ctx.zh) : timersLine(asked, ctx.zh), tool: { kind: asked.list ? 'list' : 'timer', do: 'show' } };
  },
};
