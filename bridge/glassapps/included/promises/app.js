// Promises: "send Priya the budget by Friday", said while walking out of the room. It works out the
// day, shows it before it is kept, and can put it in your to-do list. What is late or due today is on the first screen.
const WORDS = {
  en: {
    title: 'Promises', hello: ['What did you say you would do?', '', '"send Priya the budget by Friday"', '"call the school tomorrow"'], keysHello: 'Tap: talk', hint: 'What will you do, and by when? Like:\n"send Priya the budget by Friday"', deaf: 'I did not hear anything. Tap to try again.', keysDeaf: 'Tap: talk again   Swipe: back', noAdd: 'Nothing was added.', make: 'Make a promise',
    keysNew: 'Tap: talk   Swipe: your promises', keysDue: 'Tap: talk   Down: open it', keysItem: 'Tap: done or change   Swipe: move', lateBy: '{n} days late', lateOne: '1 day late', moreToday: '+{n} today', moreLate: '+{n} late', and: ', ', noDay: 'no day', by: 'by {d}', today: 'today', tomorrow: 'tomorrow', inDays: '{d}, in {n} days', late: '{d}, {n} days late', yesterday: 'yesterday',
    check: 'Is this right?', keysCheck: 'Tap: keep it   Swipe: another day', menu: { done: 'Done', day: 'Another day', list: 'Into my to-do list', drop: 'Delete it', back: 'Back' }, keysMore: 'Tap: choose   Swipe: move', gone: 'Deleted', keysGone: 'Tap: my list   Down: bring it back', done: 'Done. Well kept!', keysDone: 'Tap: my list   Down: not done yet', sending: 'One moment...', inList: 'in your to-dos', keysBack: 'Tap: my list',
    full: 'That is 40 promises. Finish one first.', remind: 'Today: {t}', soon: 'today, I remind you at {t}', others: ' and {n} more', week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), stampKept: 'NOTED', stampSent: 'ADDED', stampDone: 'DONE',
  },
  zh: {
    title: '承诺', hello: ['你答应了要做什么？', '', '“周五前把预算发给小李”', '“明天给学校打电话”'], keysHello: '轻点：说话', hint: '要做什么？什么时候之前？比如：\n“周五前把预算发给小李”', deaf: '什么也没听到。轻点再试一次。', keysDeaf: '轻点：再说一次   滑动：返回', noAdd: '没有添加任何内容。', make: '许个承诺',
    keysNew: '轻点：说话   滑动：看承诺', keysDue: '轻点：说话   下滑：打开', keysItem: '轻点：完成或更改   滑动：移动', lateBy: '晚了{n}天', lateOne: '晚了1天', moreToday: '今天还有{n}个', moreLate: '还有{n}个晚了', and: '，', noDay: '没有日期', by: '期限：{d}', today: '今天', tomorrow: '明天', inDays: '{d}，还有{n}天', late: '{d}，晚了{n}天', yesterday: '昨天',
    check: '对吗？', keysCheck: '轻点：记下   滑动：换日期', menu: { done: '完成', day: '改天', list: '加到待办清单', drop: '删掉', back: '返回' }, keysMore: '轻点：选择   滑动：移动', gone: '已删除', keysGone: '轻点：我的清单   下滑：恢复', done: '做完了，说到做到！', keysDone: '轻点：列表   下滑：还没做完', sending: '请稍等……', inList: '已在待办里', keysBack: '轻点：列表',
    full: '已有40个承诺，请先完成一个。', remind: '今天：{t}', soon: '今天，{t}提醒你', others: '，还有{n}件', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], months: [], stampKept: '已记下', stampSent: '已加入', stampDone: '做到了',
  },
};
let w, zh, items = [], at = 0, view = 'list', one = null, pick = 0, moving = false, message = '', busy = false, ended = 0, connected = false, flash = null;      // connected: there is a to-do list. flash: { one, text }, the stamp on a card for two seconds
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const two = (n) => String(n).padStart(2, '0');

// ---- days. A day is written "2027-01-08"
const key = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const dayOf = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const between = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
const UNITS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const count = (s) => {
  if (/^\d+$/.test(s)) return Number(s);
  if (/^an?$/i.test(s)) return 1;
  const [first, second = ''] = s.toLowerCase().split(/[ -]/), unit = (x) => Math.max(0, UNITS.indexOf(x)), ten = TENS.indexOf(first);
  if (ten >= 0) return (ten + 2) * 10 + unit(second);
  if (unit(first)) return unit(first);
  const digit = (c) => '一二三四五六七八九'.indexOf(c.replace(/[两兩]/, '二')) + 1, [, hundreds, low] = /^(?:(.?)百零?)?(.*)$/.exec(s.replace('廿', '二十').replace('卅', '三十'));
  const [tens, ones] = low.includes('十') ? low.split('十') : ['0', low];
  return (hundreds === undefined ? 0 : (hundreds ? digit(hundreds) : 1) * 100) + (tens === '0' ? 0 : tens ? digit(tens) * 10 : 10) + (ones ? digit(ones) : 0);
};
// A number is read whole or not at all: "两三天" is not three days, "十几天" not some days, "1000天" not no days.
const NUM = `(\\d+|an?|(?:${TENS.join('|')})(?:[ -](?:${UNITS.slice(1, 10).join('|')}))?|${UNITS.slice(1).reverse().join('|')})`;
const ZN = '(?<![\\d零〇一二两兩三四五六七八九十廿卅百几幾])(\\d{1,3}|[一二两兩三四五六七八九]?百(?:零[一二三四五六七八九]|[一二三四五六七八九]?十[一二三四五六七八九]?)?|廿[一二三四五六七八九]?|卅一?|[一二两兩三四五六七八九]?十[一二三四五六七八九]?|[一二两兩三四五六七八九])';
const D = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY = '((?:sun|mon|tues|wednes|thurs|fri|satur)day)', MONTH = '(january|february|march|april|may|june|july|august|september|october|november|december)', PART = '(?: (morning|afternoon|evening|night))?', YEAR = '(?:,? (20\\d\\d)\\b)?';
/** The days people say, the longest phrase first: [what it looks like, the day it means]. */
/** "a week from Friday", "two weeks today": that day, and so many weeks on. */
const LATER = /\b(a|one|two|three|\d{1,2}) weeks? (?:(?:from|on) )?(today|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\b/i, WEEKS = ['', 'one', 'two', 'three'];
const DAYS = [
  [`(?:the )?end of next (week|month)`, (now, [k]) => (/week/i.test(k) ? inWeek(now, 5, 1) : endOfMonth(now, 1))], [`(?:the )?end of (?:the |this )?(day|week|month|year)`, (now, [k]) => (/day/i.test(k) ? now : /week/i.test(k) ? (now.getDay() === 5 ? now : ahead(now, 5)) : /year/i.test(k) ? new Date(now.getFullYear(), 11, 31) : endOfMonth(now, 0))],
  ['(?:the )?day after tomorrow()' + PART, (now) => plus(now, 2)], ['tomorrow()' + PART, (now) => plus(now, 1)], ['(?:today()|tonight()|this (?:morning|afternoon|evening)())', (now) => now],
  [`${DAY} next week`, (now, [d]) => inWeek(now, at3(D, d), 1)], [`next week (?:on )?${DAY}`, (now, [d]) => inWeek(now, at3(D, d), 1)], [`next ${DAY}${PART}`, (now, [d]) => inWeek(now, at3(D, d), 1)],
  [`this ${DAY}${PART}`, (now, [d]) => (at3(D, d) === now.getDay() ? now : ahead(now, at3(D, d)))], [`${DAY}${PART}`, (now, [d]) => ahead(now, at3(D, d))], ['next weekend', (now) => inWeek(now, 6, 1)], ['(?:this |the )weekend', (now) => (now.getDay() === 6 ? now : ahead(now, 6))],
  ['next week', (now) => inWeek(now, 5, 1)], [`(?:the )?(\\d{1,2})(?:st|nd|rd|th)? of next month`, (now, [d]) => ofMonth(now, Number(d), now.getMonth() + 1)], ['next month', (now) => endOfMonth(now, 1)],
  [`(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}${YEAR}`, (now, [d, m, y]) => ofMonth(now, Number(d), at3(M, m), true, y)], [`${MONTH}(?: the)? (\\d{1,2})(?:st|nd|rd|th)?${YEAR}`, (now, [m, d, y]) => ofMonth(now, Number(d), at3(M, m), true, y)], ['the (\\d{1,2})(?:st|nd|rd|th)', (now, [d]) => ofMonth(now, Number(d))],
];
const at3 = (names, s) => names.indexOf(s.slice(0, 3).toLowerCase());
const ahead = (now, n) => plus(now, (n - now.getDay() + 7) % 7 || 7);
/** Day n (0 is Sunday, the last of its week) of this week or of a later one. */
const inWeek = (now, n, weeks) => plus(now, (n + 6) % 7 - (now.getDay() + 6) % 7 + 7 * weeks);
const endOfMonth = (now, months) => new Date(now.getFullYear(), now.getMonth() + months + 1, 0);
/** The day some months on, on the last of that month when it has no such day. */
const monthsOn = (now, n) => new Date(now.getFullYear(), now.getMonth() + n, Math.min(now.getDate(), endOfMonth(now, n).getDate()));
function ofMonth(now, d, m, yearly, year) {
  if (yearly) {                                                                  // the next year that has this day, unless a year was said
    for (let y = year ? Number(year) : now.getFullYear(), last = year ? y : y + 8; y <= last; y += 1) { const x = new Date(y, m, d); if (x.getDate() === d && (year || between(now, x) >= 0)) return x; }
    return null;
  }
  if (m === undefined) {                                                         // "the 31st": the next month that has one
    for (let k = 0; k < 3; k += 1) { const x = new Date(now.getFullYear(), now.getMonth() + k, d); if (x.getDate() === d && between(now, x) >= 0) return x; }
    return null;
  }
  let x = new Date(now.getFullYear(), m, d); if (x.getDate() !== d) return null;
  if (between(now, x) < 0) x = new Date(now.getFullYear(), now.getMonth() + 1, d);
  return x.getDate() === d ? x : null;
}
/** An hour as it is said: "at 4", "by half past two", "before eleven fifty". */
const AT = `(?:at|by|before) (?:(?:half|quarter|five|ten|twenty|twenty[ -]five) (?:past|to) )?(?:\\d{1,2}(?:[:.]\\d\\d)?|${UNITS.slice(1, 13).join('|')}|noon)(?:[ -](?:oh )?(?:five|ten|fifteen|twenty|thirty|forty|fifty)(?:[ -]five)?)?(?: ?[ap]\\.?m\\b\\.?| o'?clock)?`;
/** "call Anna today at 4": the day before the hour at the end. */
const LAST = new RegExp(`(?<!\\b(?:by|before|until|till|due|for) )\\b(today|tonight|this (?:morning|afternoon|evening)|(?:tomorrow|(?:(?:on|next|this) )?(?:sun|mon|tues|wednes|thurs|fri|satur)day)(?: (?:morning|afternoon|evening|night))?),? (${AT})(?=[\\s.!]*$)`, 'i');
/** Takes the day out of what was said: [the rest, the day or '', the part of the day]. A day with "by" or "on"
 *  before it is meant as the day; without, only at the beginning or the end ("send the March 15 report" is no day). */
function dayIn(text, now) {
  text = text.replace(LAST, (_, day, hour) => `${hour} ${day}`);
  const NOT = "(?!['’]|\\w| (?:report|meeting|notes|figures|numbers|edition|issue|class|lunch|dinner|party|shift|newsletter|menu|paper)s?\\b)", without = (m) => `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
  const later = LATER.exec(text), of = later?.[2].toLowerCase(), weeks = later ? (/^a$/i.test(later[1]) ? 1 : WEEKS.indexOf(later[1].toLowerCase()) > 0 ? WEEKS.indexOf(later[1].toLowerCase()) : Number(later[1])) : 0;
  if (later) return [without(later), key(plus(of === 'today' ? now : of === 'tomorrow' ? plus(now, 1) : ahead(now, at3(D, of)), 7 * weeks)), ''];
  const tries = [(d) => `\\b(by|before|until|till|due|no later than)(?: on)? ${d}${NOT}`, (d) => `\\b(on|for|in time for) ${d}${NOT}`, (d) => `()\\b${d}${NOT}(?=[\\s.!,]*(?:please)?[\\s.!]*$)`, (d) => `^()${d}${NOT},?`];
  for (const make of tries) {
    for (const [say1, day] of DAYS) {
      const m = new RegExp(make(`(?:${say1})`), 'i').exec(text), x = m && day(now, m.slice(2).filter((g) => g !== undefined));
      if (!x) continue;
      const part = /tonight$/i.test(m[0].trim()) ? 'evening' : / (morning|afternoon|evening|night)$/i.exec(m[0].trim())?.[1] ?? '';
      return [without(m), key(/^before/i.test(m[1]) && between(now, x) > 0 ? plus(x, -1) : x), part.toLowerCase()];
    }
    if (make === tries[0]) { const m = new RegExp(`\\b(?:in|within) ${NUM} (day|week|month|year)s?\\b(?:['’]? time\\b)?`, 'i').exec(text); if (m) { const n = count(m[1]); return [without(m), key(/month|year/i.test(m[2]) ? monthsOn(now, /year/i.test(m[2]) ? n * 12 : n) : plus(now, /week/i.test(m[2]) ? n * 7 : n)), '']; } }
  }
  return [text, '', ''];
}
const WEEK = '(?:周|週|星期|礼拜|禮拜)', NEXT = '(下下[个個]?|下[个個]?|这[个個]?|這[个個]?|本)?', wd = (c) => '日一二三四五六'.indexOf(c.replace('天', '日'));
const on = (n) => (/下下/.test(n ?? '') ? 2 : /下/.test(n ?? '') ? 1 : 0);             // this week or month, the next, the one after
const AFTER = '(?:之内|之內|以内|以內|内|內|之后|之後|以后|以後|后|後)';
const ZH_DAYS = [
  ['(今天|今晚|明天|明晚|大后天|大後天|后天|後天)(?:早上|上午|中午|下午|晚上)?', (now, [d]) => plus(now, /今/.test(d) ? 0 : /明/.test(d) ? 1 : /大/.test(d) ? 3 : 2)],
  [`${NEXT}(?:周|週)末`, (now, [n]) => (on(n) ? inWeek(now, 6, on(n)) : now.getDay() === 6 ? now : ahead(now, 6))],
  [`${NEXT}${WEEK}([一二三四五六日天])(?:早上|上午|中午|下午|晚上)?`, (now, [n, d]) => (on(n) ? inWeek(now, wd(d), on(n)) : n && wd(d) === now.getDay() ? now : ahead(now, wd(d)))],
  [`(下下?)[个個]?${WEEK}`, (now, [n]) => inWeek(now, 5, n.length)], ['(下下?[个個]?月|这个?月|這個月|本月)?月?底', (now, [n]) => endOfMonth(now, on(n))], ['年底', (now) => new Date(now.getFullYear(), 11, 31)],
  [`(下下?)[个個]?月${ZN}[号號日]`, (now, [n, d]) => ofMonth(now, count(d), now.getMonth() + n.length)], [`(20\\d\\d)年${ZN}月${ZN}[号號日]`, (now, [y, m, d]) => ofMonth(now, count(d), count(m) - 1, true, y)],
  [`${ZN}月${ZN}[号號日]`, (now, [m, d]) => ofMonth(now, count(d), count(m) - 1, true)], [`${ZN}[号號]`, (now, [d]) => ofMonth(now, count(d))],
  [`半(个月|個月|年)${AFTER}`, (now, [k]) => (/月/.test(k) ? plus(now, 15) : monthsOn(now, 6))],
  [`${ZN}\\s*(天|周|週|[个個]?星期|[个個]?礼拜|[个個]?禮拜|个月|個月|年)${AFTER}`, (now, [n, k]) => (/月|年/.test(k) ? monthsOn(now, count(n) * (/年/.test(k) ? 12 : 1)) : plus(now, count(n) * (/天/.test(k) ? 1 : 7)))],
];
function zhDayIn(text, now) {
  const NOT = '(?![的楼樓线線床桌店院馆館程门門车車房室台臺]|会议|會議|电池|電池|电梯|電梯)';
  for (const make of [(d) => `${d}(?:之前|以前|前)`, (d) => `${d}${NOT}`]) for (const [say1, day] of ZH_DAYS) {
    const m = new RegExp(`(?:最晚|最迟|最遲|在)?(?:${make(`(?:${say1})`)})`).exec(text), x = m && day(now, m.slice(1));
    if (x) return [`${text.slice(0, m.index)}${text.slice(m.index + m[0].length)}`, key(x), /早上|上午|中午|下午|晚/.exec(m[0].replace(/最晚/, ''))?.[0].replace('晚', '晚上') ?? ''];
  }
  return [text, '', ''];
}
/** "by Friday, no, by Wednesday": the day that was taken back goes, with the word that took it back. Only when nothing but a day comes after it. */
const MEND = /^(.+?)[\s,，.。]*(?:\b(?:no|sorry|wait(?! (?:for|until|till))|i mean(?:t)?)\b[\s,.]+(?:(?:sorry|wait|i mean(?:t)?)\b[\s,.]+)?|(?:不对|不對|说错了|說錯了|不,|不，|不是,|不是，)[\s,，。]*)(.+)$/i;
function mended(text, now) {
  const m = MEND.exec(text); if (!m) return text;
  const next = mended(m[2], now).replace(/^(?:应该|應該)?是/, ''), look = /[\u4e00-\u9fff]/.test(text) ? zhDayIn : dayIn, [head, had] = look(m[1], now), [left, day] = look(next, now);
  // the hour that was taken back goes in the same way
  const at = /[\u4e00-\u9fff]/.test(text) ? ZH_AT : AT, hour = new RegExp(`^(${at})([\\s\\S]*)$`, 'i').exec(next), was = new RegExp(`^(.*?)(?<![a-z])${at}([^\\d]*)$`, 'i').exec(m[1]);
  if (hour && was) { const [, , more] = hour, [, before, after] = was; if (!more.replace(/[\s,，.。!！]|please/gi, '')) return `${before}${hour[1]}${after}`; if (!after.trim() && /[\u4e00-\u9fff]/.test(text)) return `${before}${next}`; }
  return had && day && !left.replace(/[\s,，.。!！]|please/gi, '') ? `${head.trim()} ${next}` : text;
}
const tidy = (s) => {
  let t = s.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim(), was;
  do {
    was = t;
    t = t.replace(/^(?:um|uh|okay|ok|so|well|and|please|i'll|i’ll|i will|i'd|i said (?:that )?(?:i would|i'd|i will|i'll)|i promised(?: to| that i(?:'ll| will| would))?|i promise(?: to| that i(?:'ll| will))?|i have to|i need to|i must|i should|i'm going to|remind me to|remember to|don't forget to|to|i)[\s,]+/i, '')
      .replace(/^(?:嗯|请(?=你|帮|记|提)|請(?=你|幫|記|提)|我答应了?|我答應了?|我会|我會|我要|我得|我|要(?![求点點紧緊])|记得|記得|提醒我)/, '').replace(/^[\s,，.。]+|[\s,，.。!！]+$/g, '').replace(/ (?=[,.])/g, '');
  } while (t !== was);
  return t.slice(0, 160).trim().replace(/^[a-z]/, (c) => c.toUpperCase());
};
const TH = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
/** "the first of January", "by the twenty-first": as figures, but "send the first draft" stays as it is. */
function figures(text) {
  const word = `(?:(twenty|thirty)[ -])?(${TH.slice(0, 20).join('|')}|thirtieth)`, n = (tens, one) => ({ twenty: 20, thirty: 30 }[tens?.toLowerCase()] ?? 0) + (/^thirtieth$/i.test(one) ? 30 : TH.indexOf(one.toLowerCase()) + 1);
  return text.replace(new RegExp(`\\b${word}(?= of (?:next month|${MONTH}))`, 'gi'), (_, t, o) => `${n(t, o)}th`).replace(new RegExp(`\\b((?:by|on|before|until|till) the |${MONTH} (?:the )?)${word}(?=[\\s.!,]*$)`, 'gi'), (_, lead, month, t, o) => `${lead}${n(t, o)}th`);
}
/** "I promised my mum I'd call her" is "call my mum": who it was promised to takes the place of "her". */
function promisedTo(text) {
  const en = /^\W*(?:i(?:'ve| have)? (?:just )?(?:promised|told)) ((?!to\b|that\b|i\b|i['’])[\w'’-]+(?: (?!to\b|that\b|i\b|i['’])[\w'’-]+){0,2}) (?:that )?(?:i(?:['’]ll|['’]d| will| would)|to) (.+)$/i.exec(text);
  if (en) { const [, who, what] = en, his = what.replace(/\b(?:his|their)\b|\bher(?= [a-z])(?! (?:on|at|by|back|about|with|to|for|before|tomorrow|today|tonight|when|if|and|the|a|an|this|next)\b)/i, `${who}'s`), him = what.replace(/\b(?:him|her|them)\b/i, who); return his !== what ? his : him !== what ? him : `${what.replace(/[\s.!]+$/, '')} (${who})`; }
  const cn = /^我?(?:答应|答應)了?((?!给|給|帮|幫|替|陪|跟|和|为|為|把|去|会|會|要|在|明|后|後|下|周|今)[\u4e00-\u9fff]{1,5}?)[，,]?(?:我)?(?:会|會|要)?((?:给|給|帮|幫|替|陪|跟|和|为|為|把|去|还|還|买|買|做|送|写|寫).+)$/.exec(text);
  if (cn) { const [, who, what] = cn, named = what.replace(/(?:他|她)们?/, who); return named !== what ? named : `${what.replace(/[。！\s]+$/, '')}（${who}）`; }
  return text;
}
function understand(text, now) {
  const chinese = /[\u4e00-\u9fff]/.test(text), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  text = mended(figures(text), today);
  const [rest, due, part] = (chinese ? zhDayIn : dayIn)(text.trim(), today), name = tidy(promisedTo(rest.replace(/\s+/g, ' ').trim()));
  return { text: name && part ? (chinese ? `${name}（${part}）` : `${name} (${part})`) : name, due };
}

// ---- a sentence with the app not open: "I promised Anna the report by Friday", "what did I promise Anna"
const HEARD = {
  en: { kept: 'Noted.', none: 'No promises left to keep.', noneFor: 'No promise with "{n}" in it.', yours: 'Your promises', more: 'and {n} more', full: 'Not noted: there are 40 promises already. Finish one first.' },
  zh: { kept: '记下了。', none: '没有还没做到的承诺。', noneFor: '没有提到“{n}”的承诺。', yours: '你的承诺', more: '还有{n}件', full: '没有记下：已有40个承诺，请先完成一个。' },
};
/** Whom it was promised to, when that says nothing in a list. */
const NOBODY = /^(?:him|her|them|myself|他|她|他们|他們|她们|她們|自己|我自己)$/i;
/** "I promised Anna the report", "the kids a trip": somebody, and then a thing. */
const GIVES = /^I promised (him|her|them|myself|(?:my|our|the|a|an) [\p{L}'-]+(?: [\p{L}'-]+)?(?= (?:the|a|an|my|our|his|her|some|two|three)\b)|(?!I\b|The\b|That\b|A\b|It\b)\p{Lu}[\p{L}'-]*(?: \p{Lu}[\p{L}'-]*)?(?: and \p{Lu}[\p{L}'-]*)?) ((?!to\b|that\b|I\b|and\b|about\b|he\b|she\b|they\b|we\b|it\b)(?!.*\b(?:is|are|was|were|would|will|could|can|has|had|did)\b).+)$/u;
/** "I promised my mum I'd call her": somebody, and then something to do. */
const DOES = /^I promised (?:((?!to\b|that\b|i\b)[\p{L}\d'-]+(?: (?!to\b|that\b|i\b)[\p{L}\d'-]+){0,2}) )?(?:that )?(?:i'll|i'd|i will|i would|to) (\p{L}{2}.*)$/iu;
/** What a Chinese promise begins with. */
const ZH_DO = '(?:给|給|帮|幫|替|陪|跟|和|为|為|把|去|还(?!有)|還(?!有)|买|買|做|送|写|寫|寄|交|修|接|带|帶|借|打|发|發|教(?![授练練])|参加|參加|完成|准备|準備|整理|提交|告诉|告訴|联系|聯繫|安排)';
/** "四点给安娜打电话": an hour before it is nobody's name. */
const ZH_AT = '(?:[\\d一二两兩三四五六七八九十]+[点點](?:半|[一三]刻|[钟鐘整]|[\\d一二三四五六七八九十]+分?)?(?:之前|以前|前)?)';
const ZH_DOES = new RegExp(`^我答应了(?:我?(?:会|會|要)?(?=${ZH_AT}?${ZH_DO})|((?!${ZH_DO}|${ZH_AT}|会|會|要|在|明|后|後|下|周|今)(?:[\\u4e00-\\u9fff]{1,5}?|[a-z][a-z'-]*(?: [a-z][a-z'-]*)?))\\s?(?:我|一起)?(?:会|會|要)?)((?:${ZH_AT}?${ZH_DO}|一[份顿頓个個本次张張束杯件]).+)$`, 'i');
/** No promise to keep, or already another matter: "I promised Anna but I forgot". */
const NO_PROMISE = /\b(?:you|your|not|never|nothing|too much|yesterday|ago|last (?:week|month|year|night)|but|because|although|though|forgot|broke|already|regret|and now|and i|how (?:do|can|should|would)|what|why|should i|can i|help me)\b|n't\b|[你您咱]|不|没|沒|什么|什麼|怎么|怎麼|但|可是|忘|后悔|後悔|昨天|上周|上週|的(?:邀请|邀請|要求|请求|請求|求婚|条件|條件|建议|建議|提议|提議|申请|申請)/i;
/** The promise in a whole sentence, { text, due } as the list keeps it, or null when it does not say what was promised. */
function promiseIn(words, now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), text = mended(words, today).replace(/’/g, "'").replace(/^I(?:'ve| have)?(?: just)? promised /i, 'I promised ').replace(/^我(?:刚刚|剛剛|刚才|剛才|刚|剛)?(?:答应|答應)[了过過]?/, '我答应了').replace(/(?<=[\u4e00-\u9fff])了$/, '');
  if (NO_PROMISE.test(text)) return null;
  const chinese = /[\u4e00-\u9fff]/.test(text), [left, due, part] = (chinese ? zhDayIn : dayIn)(figures(text), today), rest = left.replace(/\s+/g, ' ').replace(/[\s.!]+$/, '');
  const does = (chinese ? ZH_DOES : DOES).exec(rest), [, who = '', what] = does ?? GIVES.exec(rest) ?? [];
  // a good intention without a day would only lie in the list
  if (!what || (/^(?:myself|自己|我自己)$/i.test(who) && !due)) return null;
  let made = what;
  if (who && !NOBODY.test(who)) {
    if (chinese) made = /他|她/.test(what) ? what.replace(/(?:他|她)[们們]?/, who) : `${what}（${who}）`;
    else made = does ? promisedTo(`I promised Qwho to ${what}`).replaceAll('Qwho', who) : `${what} (${who})`;
  }
  made = tidy(made);
  return made ? { text: part ? (chinese ? `${made}（${part}）` : `${made} (${part})`) : made, due } : null;
}
/** The promises somebody is named in. */
function withName(name) {
  const plain = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), there = /[\u4e00-\u9fff]/.test(name) ? new RegExp(plain) : new RegExp(`(?<!\\p{L})${plain}(?!\\p{L})`, 'iu');
  return items.filter((i) => there.test(i.text));
}
const DID = { sent: 'send', gave: 'give', brought: 'bring', returned: 'return', finished: 'finish', paid: 'pay', called: 'call', wrote: 'write', bought: 'buy', made: 'make', fixed: 'fix', booked: 'book' };
const DONE = new RegExp(`^(?:I(?:'ve| have)? )?(?:(?:just|already) )?(${Object.keys(DID).join('|')}) (.+?)(?: (?:just now|today|yesterday|this (?:morning|afternoon|evening)))?[\\s.!]*$`, 'i'), ZH_DONE = /^我?(?:已经|已經|刚刚|剛剛|刚才|剛才|刚|剛)?把(.+)了[\s。！!.]*$/;
/** The words of a promise that count, in one order and without its hour: "send the budget to Priya" and "send the budget (Priya)" are "send Priya the budget". */
function bare(text) {
  const t = text.toLowerCase().replace(/’/g, "'").replace(/ ?[(（](?:morning|afternoon|evening|night|早上|上午|中午|下午|晚上?)[)）]$/, '');
  if (/[\u4e00-\u9fff]/.test(t)) return t.replace(new RegExp(`^${ZH_AT}`), '').replace(/^把|[\s，,。]/g, '');
  const [, who = '', name] = /^(.*) \(([^()]+)\)$/.exec(t) ?? [], s = (name ? who : t).replace(new RegExp(` ${AT}$`), ''), [, verb = '', rest] = new RegExp(`^(?:(${Object.values(DID).join('|')}) )?(.+)$`).exec(s) ?? [];
  const to = /^(.+) to (.+)$/.exec(rest ?? ''), all = name ? [verb, name, rest] : verb && to ? [verb, to[2], to[1]] : [s];
  return (all.join(' ').match(/[\p{L}\d'-]+/gu) ?? []).filter((x) => !/^(?:the|an?|to|my)$/.test(x)).join(' ');
}
/** The open promise that "I sent Priya the budget" says is done: only the one with the very same words. A near miss, or two that fit, ends nothing. */
function fulfilled(words) {
  const said = words.trim().replace(/’/g, "'"), en = DONE.exec(said), cn = ZH_DONE.exec(said); if (!en && !cn) return undefined;
  const verb = en && DID[en[1].toLowerCase()], ways = cn ? [bare(cn[1])] : [bare(`${verb} ${en[2]}`), ...(/^(?:send|give|bring)$/.test(verb) ? [bare(en[2])] : [])];      // "the report (Anna)" has no verb
  const list = items.filter((i) => ways.includes(bare(i.text))); return list.length === 1 ? list[0] : undefined;
}
/** It is done: off the list, with the way back while the app is open. */
const drawDone = (g, bottom) => put(g, { top: w.done, body: [cut(one.text, 160)], bottom }, [...paper(one, 162, 180, g.now()).map((s) => (s.text ? { ...s, light: 6 } : s.box ? { ...s, line: 4 } : s)), stamp(w.stampDone, 420, 38, 15, 0.85), ...[[532, 30, 26], [556, 62, 18], [310, 32, 20]].map(([x, y, size]) => ({ icon: 'star', at: [x, y], size, light: 11 }))]);
/** One promise as its card, with the stamp when it was just kept. */
const drawOne = (g, i, kept) => put(g, { top: kept ? HEARD[zh ? 'zh' : 'en'].kept : w.title, body: [cut(i.text, 160), '', kept ? dueSoon(g, i) : dueText(i.due, g.now())] }, kept ? [...paper(i, 162, 180, g.now(), '', dueSoon(g, i)), stamp(w.stampKept, 456, 38, 15, 0.85)] : paper(i, 128, 190, g.now()));
const drawNote = (g, text) => put(g, { top: w.title, body: text }, [{ icon: 'speech', at: [288, 66], size: 84, light: 13 }, T(text, 288, 176, 28, { align: 'center', bold: true, room: 550, lines: 4 })]);
/** What was asked for: one promise as its card, several as rows, the next one first. */
function drawAnswer(g, list, none) {
  if (!list.length) return drawNote(g, none);
  if (list.length === 1) return drawOne(g, list[0]);
  const t = HEARD[zh ? 'zh' : 'en'], now = g.now(), most = list.length > 4 ? 3 : 4, top = `${t.yours}   ${list.length}`, more = list.length > most ? say(t.more, { n: list.length - most }) : '', shown = list.slice(0, most);
  return put(g, { top, body: [...shown.map((i) => `${cut(i.text, 26)} (${dueText(i.due, now)})`), more] }, [T(top, 20, 24, 24, { light: 9 }),
    ...shown.flatMap((i, n) => { const y = 72 + n * 52; return [{ box: [10, y - 23, 556, 46], round: 12, line: n ? 5 : 12, width: 2 }, T(i.text, 26, y, 22, { bold: true, room: 280, lines: 1, light: n ? 12 : 15 }), T(dueText(i.due, now), 552, y, 18, { align: 'right', light: 9, room: 236, lines: 1 })]; }),
    ...(more ? [T(more, 288, 230, 20, { align: 'center', light: 8 })] : [])]);
}
function heard(g, words, found) {
  zh = g.lang !== 'en'; w = zh ? WORDS.zh : WORDS.en; items = g.load('items', []); order();
  const t = HEARD[zh ? 'zh' : 'en'];
  if (/^what|什么|哪些/.test(found.say)) {
    if (g.load('items', null) === null) return false;                       // never used: a question like any other
    // "我答应了谁什么" asks who and what: it names nobody
    if (found.name === undefined || /^(?:谁|誰|who|whom|anyone|anybody)$/i.test(found.name)) return drawAnswer(g, items, t.none);
    const name = found.name.replace(/^(?:to|my) /i, ''), list = withName(name);
    // "what did I promise last week" names nobody
    if (!list.length && !/^(?!I\b)\p{Lu}|^\p{Script=Han}{1,4}$/u.test(name)) return false;
    return drawAnswer(g, list, say(t.noneFor, { n: name }));
  }
  if (/sent|把/.test(found.say)) {                                     // "I sent Priya the budget"
    if (found.ask) return items.length ? drawAnswer(g, items, t.none) : false;
    one = fulfilled(words); if (!one) return false;
    items = items.filter((i) => i !== one); drawDone(g); return keep(g);
  }
  const made = promiseIn(words, g.now()), there = made && items.find((i) => i.text === made.text && i.due === made.due);
  if (!made) return false;
  if (found.ask) return drawAnswer(g, there ? [there] : items, t.none);     // after an undo
  if (there) return drawOne(g, there, true);
  if (items.length >= 40) return drawNote(g, t.full);
  setHour(g, made); items.push(made); drawOne(g, made, true);
  return keep(g);
}

// ---- the screens
const dayText = (d) => (zh ? `${d.getMonth() + 1}月${d.getDate()}日${w.week[d.getDay()]}` : `${w.week[d.getDay()]} ${d.getDate()} ${w.months[d.getMonth()]}`);
function dueText(due, now) {
  if (!due) return w.noDay;
  const d = dayOf(due), n = between(now, d);
  const comma = zh ? '，' : ', ';
  if (n < 0) return n === -1 ? `${dayText(d)}${comma}${w.yesterday}` : say(w.late, { d: dayText(d), n: -n });
  return n < 2 ? `${n ? w.tomorrow : w.today}${comma}${dayText(d)}` : say(w.inDays, { d: dayText(d), n });
}
/** What was kept, as far as it can be read: a promise without words is left out, and a day that is none is no day. */
const isDay = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && key(dayOf(k)) === k;
const sound = (list) => (Array.isArray(list) ? list : []).filter((i) => typeof i?.text === 'string' && i.text.trim()).map(({ hour, ...i }) => ({ ...i, due: isDay(i.due) ? i.due : '', ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(hour) ? { hour } : {}) }));
const order = () => items.sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
const cut = (s, n = 38) => { let out = '', wide = 0; for (const c of s) { wide += c > '\u2e7f' ? 2 : 1; if (wide > n) return `${out.slice(0, -2).trim()}...`; out += c; } return out; };
let line = Promise.resolve(), asked = 0;
/** One change after the other; of several that wait, only the newest is made. */
function remind(g) { const mine = asked += 1; line = line.then(() => (mine === asked ? setReminders(g) : undefined)); return line; }
const SAYS_WHEN = /\b[ap]\.?m\b|\b(?:morning|afternoon|evening|tonight|night|noon)\b|\b(?:0\d|1[3-9]|2[0-3])[:.]\d\d|早|上午|中午|下午|晚|凌晨|(?:1[3-9]|2[0-3]|十[三四五六七八九]|二十[一二三]?)[点點]/i;
/** The hour in the words, today. "At 8", said at half past seven in the morning, is not eight in the evening an hour later: the
 *  hour that was meant is kept with the promise. One without it: the first such hour from seven in the morning on. */
function hourOf(g, i) {
  const now = g.now(), at = (h, m) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  if (i.hour) return at(...i.hour.split(':').map(Number));
  const [next] = g.parts(i.text.replace('（晚）', '（晚上）')).times; if (!next) return null;
  const h = next.getHours() % 12; return SAYS_WHEN.test(i.text) ? next : at(h < 7 ? h + 12 : h, next.getMinutes());
}
/** Said or moved just now: the next such hour is meant, if that is still today. */
function setHour(g, i) {
  delete i.hour; const [next] = i.due === key(g.now()) ? g.parts(i.text.replace('（晚）', '（晚上）')).times : [];
  if (next && !between(g.now(), next)) i.hour = `${String(next.getHours()).padStart(2, '0')}:${String(next.getMinutes()).padStart(2, '0')}`;
}
/** When to remind of what is due today: at the hour that was said ("by 5" half an hour before), else in the part of the day
 *  that was said, else late in the afternoon. Fixed times only: this is worked out again whenever the app opens. */
function laterToday(g, i) {
  const now = g.now(), ahead = (t) => t > now && !between(now, t);
  if (i.due !== key(now)) return null;
  const hour = hourOf(g, i), part = /[(（](?:(morning|早上|上午)|(afternoon|下午)|(?:evening|night|晚上?))[)）]$/.exec(i.text);
  if (hour) return [...(/\b(?:by|before|until|till)\b|[点點半刻分钟鐘](?:之|以)?前/i.test(i.text) ? [new Date(hour - 1800000)] : []), hour].find(ahead) ?? null;
  return (!part ? [9, 17, 20] : part[1] ? [9, 11] : part[2] ? [15, 17] : [19, 21]).map((h) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), h)).find(ahead) ?? null;
}
/** The day on a card that was just made; for today with the time of the reminder. */
const dueSoon = (g, i) => { const t = laterToday(g, i); return t ? say(w.soon, { t: g.time(t) }) : dueText(i.due, g.now()); };
/** One reminder at nine on each day something is due (only as far ahead as reminders go), and one later today for what is due today. */
async function setReminders(g) {
  const days = new Map(), now = g.now(), put = (t, text) => days.set(+t, [...(days.get(+t) ?? []), text]);
  for (const i of items) if (i.due && between(now, dayOf(i.due)) < 29) { const nine = dayOf(i.due); nine.setHours(9); const later = laterToday(g, i); if (nine > now) put(nine, i.text); if (later && +later !== +nine) put(later, i.text); }
  try {
    await g.remind(null);
    for (const [when, texts] of [...days].sort((a, b) => a[0] - b[0]).slice(0, 10)) await g.remind(when, say(w.remind, { t: `${cut(texts[0], 80)}${texts.length > 1 ? say(w.others, { n: texts.length - 1 }) : ''}` }));
  } catch { /* without reminders the list still works */ }
}
const choices = () => ['done', 'day', ...(connected && !one.sent ? ['list'] : []), 'drop', 'back'];
/** What is late or due today; the list is in the order of the days, so these are its first. */
const pressing = (now) => items.filter((i) => i.due && i.due <= key(now));
/** The list with this promise in front, and for two seconds a stamp on it. */
function front(g, text) {
  const mine = flash = { one, text }; toRows(); draw(g);
  setTimeout(() => { if (flash === mine) { flash = null; if (view === 'list') draw(g); } }, 2000);
}
/** Whether there is a to-do list to offer. Asked again whenever the menu opens: one can be connected meanwhile. */
const askList = (g) => g.has('todos').then((yes) => { if (yes === connected) return; const chosen = view === 'more' ? choices()[pick] : ''; connected = yes; if (view === 'more') { pick = Math.max(0, choices().indexOf(chosen)); draw(g); } }, () => { /* then it is not offered */ });
const keep = (g) => { order(); g.save('items', items); return remind(g); };
const T = (text, x, y, size = 22, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
/** The picture, and the same screen in words: for a screen reader, and for glasses that take no pictures. */
const put = (g, { top, body, bottom }, shapes) => (g.draw ? g.draw({ shapes, bottom, words: [top, ...[body].flat()].filter((l) => l.trim()).join('\n') }) : g.show({ top, body, bottom }));
/** A leaf of a calendar with the day on it, its middle at x, y. */
function leaf(due, x, y, l = 15) {
  const d = due && dayOf(due), box = { box: [-44, -52, 88, 104], round: 10, line: l, width: 2, fill: 0 };
  if (!d) return { group: [{ ...box, dash: [5, 7] }, T('?', 0, 4, 52, { align: 'center', light: l, bold: true })], at: [x, y] };
  return { group: [box, { area: [-43, -26, 43, -26, 43, -46, 38, -51, -38, -51, -43, -46], fill: Math.max(3, l - 5) }, T(zh ? `${d.getMonth() + 1}月` : w.months[d.getMonth()], 0, -38, 20, { align: 'center', light: 0, bold: true }), T(d.getDate(), 0, 3, 36, { align: 'center', bold: true, light: l }), T(w.week[d.getDay()], 0, 37, 20, { align: 'center', light: Math.max(4, l - 5) })], at: [x, y] };
}
/** The promise as a card with its calendar leaf. */
const paper = (i, y, high, now, when = '', due = dueText(i.due, now)) => { const wide = [...i.text].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0), [size, lines] = wide <= 44 ? [32, 2] : wide <= 84 ? [24, 3] : [20, high < 150 ? 3 : 5]; return [{ box: [10, y - high / 2, 556, high], round: 18, line: 12, width: 2, fill: 0 }, leaf(i.due, 72, y), T(i.text, 138, y - 18, size, { bold: true, room: 416, lines }), T(when || due, 138, y + (lines > 2 ? high / 2 - 18 : Math.min(50, high / 2 - 24)) - (when ? 5 : 0), when ? 26 : 22, { light: when ? 15 : 4, room: 412 })]; };
const stamp = (text, x, y, l = 15, scale = 1) => ({ group: [{ box: [-88, -30, 176, 60], round: 10, line: l, width: 4, fill: 0 }, { box: [-81, -23, 162, 46], round: 6, line: l, width: 1 }, T(text, 0, 1, 36, { align: 'center', bold: true, light: l, room: 150 })], at: [x, y], turn: -9, scale });
function draw(g) {
  const now = g.now();
  if (view === 'check') return put(g, { top: w.check, body: [cut(one.text, 160), '', one.due ? say(w.by, { d: dueSoon(g, one) }) : w.noDay], bottom: w.keysCheck }, [T(w.check, 288, 26, 24, { align: 'center', light: 4 }), ...paper(one, 146, 190, now, '', dueSoon(g, one)), { icon: 'up', at: [72, 74], size: 26, light: 8 }, { icon: 'down', at: [72, 218], size: 26, light: 8 }]);
  if (view === 'more') {
    const all = choices(), icons = { done: 'check', day: 'calendar', list: 'plus', drop: 'cross', back: 'left' };
    return put(g, { top: cut(one.text), body: all.map((n, i) => `${i === pick ? '> ' : '   '}${w.menu[n]}`), bottom: w.keysMore }, [T(one.text, 288, 22, 20, { align: 'center', light: 4, room: 540 }), ...all.flatMap((n, i) => { const y = 62 + i * 43, on = i === pick; return [{ box: [60, y - 19, 456, 38], round: 13, line: on ? 15 : 4, width: 2, fill: on ? 1 : 0 }, { icon: icons[n], at: [92, y], size: 24, light: on ? 15 : 6 }, T(w.menu[n], 126, y, 24, { bold: on, light: on ? 15 : 4, room: 380 })]; })]);
  }
  if (view === 'gone') return put(g, { top: w.gone, body: [cut(one.text, 160)], bottom: w.keysGone }, [T(w.gone, 288, 36, 36, { align: 'center', bold: true }), ...paper(one, 154, 160, now).map((s) => (s.text ? { ...s, light: 6 } : s.box ? { ...s, line: 4 } : s))]);
  if (view === 'done') return drawDone(g, w.keysDone);
  if (view === 'message') return put(g, { top: w.title, body: message === w.deaf ? [message, '', w.hello[2]] : message, bottom: message === w.deaf ? w.keysDeaf : w.keysBack }, [{ icon: message === w.deaf ? 'mic' : 'speech', at: [288, 66], size: 84, light: 13 }, T(message, 288, message === w.deaf ? 158 : 176, 24, { align: 'center', bold: true, room: 550, lines: 4 }), ...(message === w.deaf ? [T(w.hello[2], 288, 224, 20, { align: 'center', light: 4, room: 550 })] : [])]);
  if (!items.length) return put(g, { top: w.title, body: w.hello, bottom: w.keysHello }, [{ group: [{ box: [-128, -60, 256, 120], round: 16, line: 5, width: 2 }], at: [430, 96], turn: 5 }, { group: [{ box: [-128, -60, 256, 120], round: 16, line: 14, width: 2, fill: 0 }, ...[-24, 0].map((y, i) => ({ path: [-40, y, 100 - i * 30, y], line: 6, width: 4 })), { box: [-108, -34, 50, 60], round: 6, line: 10, width: 2 }], at: [420, 98], turn: -3 }, stamp(w.stampKept, 470, 148), T(w.hello[0], 20, 90, 36, { bold: true, room: 235, lines: 4 }), T(w.hello[2], 288, 226, 20, { align: 'center', light: 4, room: 540 })]);
  const due = at ? [] : pressing(now);
  if (due.length) {                                                                        // what cannot wait stands under the row for a new one
    const [first, ...rest] = due, n = between(dayOf(first.due), now), when = n > 1 ? say(w.lateBy, { n }) : n ? w.lateOne : w.today, late = rest.filter((i) => i.due < key(now)).length;
    const others = [late && say(w.moreLate, { n: late }), rest.length > late && say(w.moreToday, { n: rest.length - late })].filter(Boolean).join(w.and);
    return put(g, { top: `${w.title}   ${items.length}`, body: [`> + ${w.make}`, `   ${cut(first.text)}`, `      ${when}`, ...(others ? [`   ${others}`] : [])], bottom: w.keysDue }, [{ box: [10, 6, 556, 46], round: 14, line: 15, width: 2, fill: 1 }, { icon: 'plus', at: [40, 29], size: 26 }, T(w.make, 66, 29, 24, { bold: true, room: 480 }),
      ...paper(first, others ? 134 : 146, 140, now, when), ...(others ? [T(others, 288, 232, 20, { align: 'center', light: 4, room: 540 })] : [])]);
  }
  const from = Math.max(0, Math.min(at - 2, items.length - 4));
  const body = [w.make, ...items.map((i) => cut(i.text))].slice(from, from + 5).flatMap((t, i) => (from + i !== at ? [`   ${t}`] : at ? [`> ${t}`, `      ${dueText(items[at - 1].due, now)}`] : [`> ${t}`]));
  // the chosen card in front, the ones before and after it peeping out
  const peep = (n, y) => (n < 0 || n > items.length ? [] : [{ box: [38, y - 21, 500, 42], round: 12, line: 4, width: 2 }, T(n ? items[n - 1].text : w.make, 288, y, 20, { align: 'center', light: 4, room: 470 })]);
  const mine = at ? paper(items[at - 1], 128, 142, now) : [{ box: [10, 57, 556, 142], round: 18, line: 12, width: 2, fill: 0 }, { icon: 'plus', at: [76, 128], size: 64 }, T(w.make, 138, 128, 36, { bold: true, room: 400 })];
  const it = items[at - 1], marks = flash && flash.one === it ? [stamp(flash.text, 456, 62, 15, 0.8)] : it?.sent ? [{ icon: 'check', at: [548, 180], size: 20, light: 9 }, T(w.inList, 534, 180, 20, { light: 4, align: 'right', room: 180 })] : [];
  if (it) body.push(...(flash?.one === it ? [flash.text] : it.sent ? [w.inList] : []));
  return put(g, { top: `${w.title}   ${items.length}`, body, bottom: at ? w.keysItem : w.keysNew }, [...peep(at - 1, 28), ...peep(at + 1, 228), ...mine, ...marks]);
}
async function toList(g) {
  busy = true; const it = one;
  put(g, { top: w.title, body: [w.sending], bottom: '' }, [{ icon: 'right', at: [288, 80], size: 72, light: 9 }, T(w.sending, 288, 170, 24, { align: 'center' })]);
  try {
    await g.use('todos', 'add_todo', { text: it.text, ...(it.due ? { due: it.due } : {}) });
    it.sent = true; busy = false; g.save('items', items); return front(g, w.stampSent);
  } catch (error) { message = ['said-no', 'not-connected'].includes(error.code) ? w.noAdd : error.message; } finally { busy = false; }
  view = 'message'; return draw(g);
}
function toRows() { at = Math.max(0, items.indexOf(one) + 1); view = 'list'; }

app({
  start(g) { zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh; items = sound(g.load('items', [])); order(); askList(g); draw(g); if (items.length) return remind(g); return undefined; },
  async tap(g) {
    if (busy) return undefined;
    if (view === 'check') { if (!moving) items.push(one); moving = false; const done = keep(g); front(g, w.stampKept); return done; }
    if (view === 'more') {
      const what = choices()[pick];
      if (what === 'list') return toList(g);
      if (what === 'back') toRows();
      if (what === 'day') { moving = true; view = 'check'; }
      if (what === 'done' || what === 'drop') { items = items.filter((i) => i !== one); view = what === 'done' ? 'done' : 'gone'; ended = +g.now(); draw(g); return keep(g); }
      return draw(g);
    }
    if ((view === 'done' || view === 'gone') && Math.abs(g.now() - ended) < 700) return draw(g);      // one tap too many: the way back stays
    if (view === 'done' || view === 'gone' || (view === 'message' && message !== w.deaf)) { toRows(); return draw(g); }
    if (at && view === 'list') { one = items[at - 1]; view = 'more'; pick = 0; flash = null; askList(g); return draw(g); }
    if (items.length >= 40) { message = w.full; view = 'message'; return draw(g); }
    busy = true;
    let text = '';
    try { text = String(await g.listen(w.hint) ?? '').trim(); } finally { busy = false; }
    if (!text) { message = w.deaf; view = 'message'; return draw(g); }
    const did = fulfilled(text);
    if (did) { one = did; items = items.filter((i) => i !== one); view = 'done'; ended = +g.now(); draw(g); return keep(g); }
    const made = understand(text, g.now());
    if (made.text) { one = made; setHour(g, one); view = 'check'; }
    return draw(g);
  },
  said(g, words, found) { return heard(g, words, found); },
  up(g) {
    if (busy) return undefined;
    if (view === 'more') { pick = (pick || choices().length) - 1; return draw(g); }
    if (view === 'check') { one.due = one.due ? key(plus(dayOf(one.due), 1)) : key(g.now()); setHour(g, one); }
    else if (view === 'list') at = Math.max(0, at - 1);
    return draw(g);
  },
  down(g) {
    if (busy) return undefined;
    if (view === 'more') { pick = (pick + 1) % choices().length; return draw(g); }
    if (view === 'check') { one.due = !one.due ? key(g.now()) : between(g.now(), dayOf(one.due)) > 0 ? key(plus(dayOf(one.due), -1)) : ''; setHour(g, one); }
    else if (view === 'done' || view === 'gone') { items.push(one); order(); toRows(); draw(g); return keep(g); } else if (view === 'list') at = Math.min(items.length, at + 1); else toRows();
    return draw(g);
  },
});
