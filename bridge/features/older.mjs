// After Work IQ goes off, the phone page keeps the wearer's own timers and list and sends nothing about them
// (glasses/index.js): only how many. A question about them is answered from that number, here on this
// computer, and never with "there are none".

import { readReminders } from './reminders.mjs';

const TIMERS_EN = /^(?:(?:please|ok(?:ay)?|hey|and|so)[, ]+)*(?:(?:can|could) you (?:please )?)?(?:(?:what|which|how (?:many|much|long)|do i have|are there|is there|show|list|read|check|cancel|stop|delete|clear|remove|pause|end|turn off)\b.*\b(?:timers?|reminders?|alarms?)\b|how (?:long|much time)(?: is)? left\b)/i;
const TIMERS_ZH = /(?:什么|什麼|哪|几个|幾個|多少|还有|還有|取消|停|删|刪|清除|看|查|关|關).{0,8}(?:计时|計時|定时|定時|提醒|闹钟|鬧鐘)|(?:计时|計時|定时|定時|提醒|闹钟|鬧鐘).{0,8}(?:什么|什麼|几|幾|多少|多久|取消|停|删|刪|关掉|關掉)|还剩多|還剩多/;
const LIST_EN = /^(?:(?:please|ok(?:ay)?|hey|and|so)[, ]+)*(?:what(?:['’]s| is| do i have)?|read|show|check|open|clear|delete)\b.*\b(?:my|the) (?:[\p{L}-]+ )?(?:list|to[- ]?dos?)\b/iu;
const LIST_ZH = /(?:清单|清單|待办|待辦).{0,6}(?:什么|什麼|哪些)|(?:看|读|讀|念|打开|打開).{0,6}(?:清单|清單|待办|待辦)/;

const asksTimers = (text) => TIMERS_EN.test(text) || TIMERS_ZH.test(text);
const asksList = (text) => LIST_EN.test(text) || LIST_ZH.test(text);
const timersLine = (n, zh) => (zh ? `眼镜上还有 ${n} 个之前的计时器。滑动查看。` : n === 1 ? '1 older timer runs on the glasses. Swipe to see it.' : `${n} older timers run on the glasses. Swipe to see them.`);
const listLine = (zh) => (zh ? '你之前的清单在眼镜上。' : 'Your list from before is on the glasses.');
/** Are there dated reminders on this computer? Then a question about reminders is theirs, and the line goes under it. */
function dated(ctx) { try { return readReminders(ctx.folder).length > 0; } catch { return false; } }

/** The line to put under an ordinary answer about timers, reminders or the list; '' for any other sentence. */
export function olderLine(text, ctx) {
  const n = ctx.older?.timers ?? 0;
  if (n && asksTimers(text)) return timersLine(n, ctx.zh);
  return ctx.older?.list && asksList(text) ? listLine(ctx.zh) : '';
}

export default {
  name: 'older',
  match(text, ctx) {
    const n = ctx.older?.timers ?? 0;
    // only where there would be nothing else to say: no newer timer, and no dated reminder
    if (n && asksTimers(text)) return ctx.timers?.length || (/remind|提醒/i.test(text) && dated(ctx)) ? null : { timers: n };
    if (ctx.older?.list && asksList(text)) return { list: true };
    return null;
  },
  async run({ timers }, ctx) {          // async: the server waits on what it gives back
    return { still: true, reply: timers ? timersLine(timers, ctx.zh) : listLine(ctx.zh) };
  },
};
