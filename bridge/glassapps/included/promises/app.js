// Promises: "send Priya the budget by Friday", said while walking out of the room. It works out the
// day, shows it before it is kept, and can put it in your to-do list.
const WORDS = {
  en: {
    title: 'Promises', hello: ['What did you say you would do?', '', '"send Priya the budget by Friday"', '"call the school tomorrow"'], keysHello: 'Tap: speak', hint: 'What will you do, and by when?', make: 'Make a promise',
    keysNew: 'Tap: speak   Swipe: your promises', keysItem: 'Tap: open   Swipe: move', noDay: 'no day', by: 'by {d}', today: 'today', tomorrow: 'tomorrow', inDays: '{d}, in {n} days', late: '{d}, {n} days late', yesterday: 'yesterday',
    check: 'Is this right?', keysCheck: 'Tap: keep it   Swipe: another day', kept: 'Kept.', keysKept: 'Tap: also in my to-do list   Down: my list', keysOne: 'Tap: done   Up: to-do list   Down: back', done: 'Done. Well kept!', keysDone: 'Tap: my list   Down: not done yet', sending: 'One moment...', sent: 'It is in your to-do list.', inList: 'also in your to-do list', keysBack: 'Tap: my list',
    noList: 'It is kept here. To have it in your to-do list too, connect one on the computer, under Connectors.', full: 'That is 40 promises. Finish one first.', remind: 'Today: {t}', more: ' and {n} more', week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
  },
  zh: {
    title: '承诺', hello: ['你答应了要做什么？', '', '“周五前把预算发给小李”', '“明天给学校打电话”'], keysHello: '点一下：说话', hint: '要做什么？什么时候之前？', make: '记一个承诺',
    keysNew: '点一下：说话   滑动：看承诺', keysItem: '点一下：打开   滑动：移动', noDay: '没有日期', by: '期限：{d}', today: '今天', tomorrow: '明天', inDays: '{d}，还有{n}天', late: '{d}，晚了{n}天', yesterday: '昨天',
    check: '对吗？', keysCheck: '点一下：记下   滑动：换日期', kept: '记下了。', keysKept: '点一下：也放进待办清单   下滑：列表', keysOne: '点一下：做完了   上滑：待办清单   下滑：返回', done: '做完了，说到做到！', keysDone: '点一下：列表   下滑：还没做完', sending: '请稍等……', sent: '已放进你的待办清单。', inList: '也在待办清单里', keysBack: '点一下：列表',
    noList: '已记在这里。想同时放进待办清单，请在电脑上的“连接”里添加一个。', full: '已有40个承诺，请先完成一个。', remind: '今天：{t}', more: '，还有{n}件', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], months: [],
  },
};
let w, zh, items = [], at = 0, view = 'list', one = null, message = '', busy = false;
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const two = (n) => String(n).padStart(2, '0');

// ---- days. A day is written "2027-01-08"
const key = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const dayOf = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const between = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
const count = (s) => {
  if (/^\d+$/.test(s)) return Number(s);
  const en = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ').indexOf(s.toLowerCase());
  if (en > 0) return en;
  if (/^an?$/i.test(s)) return 1;
  const [tens, ones] = s.includes('十') ? s.split('十') : ['0', s], digit = (c) => '一二三四五六七八九'.indexOf(c.replace(/[两兩]/, '二')) + 1;
  return (tens === '0' ? 0 : tens ? digit(tens) * 10 : 10) + (ones ? digit(ones) : 0);
};
const NUM = '(\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)', ZN = '(\\d{1,2}|[一二两兩三四五六七八九]?十[一二三四五六七八九]?|[一二两兩三四五六七八九])';
const D = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY = '((?:sun|mon|tues|wednes|thurs|fri|satur)day)', MONTH = '(january|february|march|april|may|june|july|august|september|october|november|december)', PART = '(?: (morning|afternoon|evening|night))?';
/** The days people say, the longest phrase first: [what it looks like, the day it means]. */
const DAYS = [
  [`(?:the )?end of next (week|month)`, (now, [k]) => (/week/i.test(k) ? inWeek(now, 5, 1) : endOfMonth(now, 1))], [`(?:the )?end of (?:the |this )?(day|week|month|year)`, (now, [k]) => (/day/i.test(k) ? now : /week/i.test(k) ? (now.getDay() === 5 ? now : ahead(now, 5)) : /year/i.test(k) ? new Date(now.getFullYear(), 11, 31) : endOfMonth(now, 0))],
  ['(?:the )?day after tomorrow()' + PART, (now) => plus(now, 2)], ['tomorrow()' + PART, (now) => plus(now, 1)], ['(?:today()|tonight()|this (?:morning|afternoon|evening)())', (now) => now],
  [`${DAY} next week`, (now, [d]) => inWeek(now, at3(D, d), 1)], [`next week (?:on )?${DAY}`, (now, [d]) => inWeek(now, at3(D, d), 1)], [`next ${DAY}${PART}`, (now, [d]) => inWeek(now, at3(D, d), 1)],
  [`this ${DAY}${PART}`, (now, [d]) => (at3(D, d) === now.getDay() ? now : ahead(now, at3(D, d)))], [`${DAY}${PART}`, (now, [d]) => ahead(now, at3(D, d))], ['next weekend', (now) => inWeek(now, 6, 1)], ['(?:this |the )weekend', (now) => (now.getDay() === 6 ? now : ahead(now, 6))],
  ['next week', (now) => inWeek(now, 5, 1)], [`(?:the )?(\\d{1,2})(?:st|nd|rd|th)? of next month`, (now, [d]) => ofMonth(now, Number(d), now.getMonth() + 1)], ['next month', (now) => endOfMonth(now, 1)],
  [`(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}`, (now, [d, m]) => ofMonth(now, Number(d), at3(M, m), true)], [`${MONTH}(?: the)? (\\d{1,2})(?:st|nd|rd|th)?`, (now, [m, d]) => ofMonth(now, Number(d), at3(M, m), true)], ['the (\\d{1,2})(?:st|nd|rd|th)', (now, [d]) => ofMonth(now, Number(d))],
];
const at3 = (names, s) => names.indexOf(s.slice(0, 3).toLowerCase());
const ahead = (now, n) => plus(now, (n - now.getDay() + 7) % 7 || 7);
/** Day n (0 is Sunday, the last of its week) of this week or of a later one. */
const inWeek = (now, n, weeks) => plus(now, (n + 6) % 7 - (now.getDay() + 6) % 7 + 7 * weeks);
const endOfMonth = (now, months) => new Date(now.getFullYear(), now.getMonth() + months + 1, 0);
function ofMonth(now, d, m, yearly) {
  let x = new Date(now.getFullYear(), m ?? now.getMonth(), d); if (x.getDate() !== d) return null;
  if (between(now, x) < 0) x = yearly ? new Date(now.getFullYear() + 1, m, d) : new Date(now.getFullYear(), now.getMonth() + 1, d);
  return x.getDate() === d ? x : null;
}
/** Takes the day out of what was said: [the rest, the day or '', the part of the day]. A day with "by" or "on"
 *  before it is meant as the day; without, only at the beginning or the end ("send the March 15 report" is no day). */
function dayIn(text, now) {
  const NOT = "(?!['’]|\\w| (?:report|meeting|notes|figures|numbers|edition|issue|class|lunch|dinner|party|shift|newsletter|menu|paper)s?\\b)", without = (m) => `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
  const tries = [(d) => `\\b(by|before|until|till|due|no later than)(?: on)? ${d}${NOT}`, (d) => `\\b(on|for|in time for) ${d}${NOT}`, (d) => `()\\b${d}${NOT}(?=[\\s.!,]*(?:please)?[\\s.!]*$)`, (d) => `^()${d}${NOT},?`];
  for (const make of tries) {
    for (const [say1, day] of DAYS) {
      const m = new RegExp(make(`(?:${say1})`), 'i').exec(text), x = m && day(now, m.slice(2).filter((g) => g !== undefined));
      if (!x) continue;
      const part = / (morning|afternoon|evening|night)$/i.exec(m[0].trim())?.[1] ?? '';
      return [without(m), key(/^before/i.test(m[1]) && between(now, x) > 0 ? plus(x, -1) : x), part.toLowerCase()];
    }
    if (make === tries[0]) { const m = new RegExp(`\\b(?:in|within) ${NUM} (day|week|month)s?\\b(?: time)?`, 'i').exec(text); if (m) { const n = count(m[1]); return [without(m), key(/month/i.test(m[2]) ? new Date(now.getFullYear(), now.getMonth() + n, Math.min(now.getDate(), endOfMonth(now, n).getDate())) : plus(now, /week/i.test(m[2]) ? n * 7 : n)), '']; } }
  }
  return [text, '', ''];
}
const WEEK = '(?:周|週|星期|礼拜|禮拜)', NEXT = '(下个?|下個|这个?|這個?|本)?', wd = (c) => '日一二三四五六'.indexOf(c.replace('天', '日'));
const ZH_DAYS = [
  ['(今天|今晚|明天|明晚|大后天|大後天|后天|後天)(?:早上|上午|中午|下午|晚上)?', (now, [d]) => plus(now, /今/.test(d) ? 0 : /明/.test(d) ? 1 : /大/.test(d) ? 3 : 2)],
  [`${NEXT}(?:周|週)末`, (now, [n]) => (/下/.test(n ?? '') ? inWeek(now, 6, 1) : now.getDay() === 6 ? now : ahead(now, 6))], [`${NEXT}${WEEK}([一二三四五六日天])(?:早上|上午|中午|下午|晚上)?`, (now, [n, d]) => (/下/.test(n ?? '') ? inWeek(now, wd(d), 1) : ahead(now, wd(d)))],
  [`下个?${WEEK}|下個${WEEK}`, (now) => inWeek(now, 5, 1)], ['(下个?月|下個月|这个?月|這個月|本月)?月?底', (now, [n]) => endOfMonth(now, /下/.test(n ?? '') ? 1 : 0)], ['年底', (now) => new Date(now.getFullYear(), 11, 31)],
  [`(?:下个?月|下個月)${ZN}[号號日]`, (now, [d]) => ofMonth(now, count(d), now.getMonth() + 1)], [`${ZN}月${ZN}[号號日]`, (now, [m, d]) => ofMonth(now, count(d), count(m) - 1, true)], [`${ZN}[号號]`, (now, [d]) => ofMonth(now, count(d))],
  [`${ZN}\\s*(天|周|週|个星期|個星期|个月|個月)(?:之内|之內|以内|以內|内|內|之后|之後|以后|以後|后|後)`, (now, [n, k]) => (/月/.test(k) ? new Date(now.getFullYear(), now.getMonth() + count(n), now.getDate()) : plus(now, count(n) * (/天/.test(k) ? 1 : 7)))],
];
function zhDayIn(text, now) {
  const NOT = '(?![的楼樓线線床桌店院馆館程门門车車房室台臺]|会议|會議)';
  for (const make of [(d) => `${d}(?:之前|以前|前)`, (d) => `${d}${NOT}`]) for (const [say1, day] of ZH_DAYS) {
    const m = new RegExp(`(?:最晚|最迟|最遲|在)?(?:${make(`(?:${say1})`)})`).exec(text), x = m && day(now, m.slice(1));
    if (x) return [`${text.slice(0, m.index)}${text.slice(m.index + m[0].length)}`, key(x), /早上|上午|中午|下午|晚上|晚/.exec(m[0].replace(/最晚/, ''))?.[0] ?? ''];
  }
  return [text, '', ''];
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
function understand(text, now) {
  const chinese = /[\u4e00-\u9fff]/.test(text), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [rest, due, part] = (chinese ? zhDayIn : dayIn)(text.trim(), today), name = tidy(rest);
  return { text: name && part ? (chinese ? `${name}（${part}）` : `${name} (${part})`) : name, due };
}

// ---- the screens
const dayText = (d) => (zh ? `${d.getMonth() + 1}月${d.getDate()}日${w.week[d.getDay()]}` : `${w.week[d.getDay()]} ${d.getDate()} ${w.months[d.getMonth()]}`);
function dueText(due, now) {
  if (!due) return w.noDay;
  const d = dayOf(due), n = between(now, d);
  if (n < 0) return n === -1 ? `${dayText(d)}, ${w.yesterday}` : say(w.late, { d: dayText(d), n: -n });
  return n < 2 ? `${n ? w.tomorrow : w.today}, ${dayText(d)}` : say(w.inDays, { d: dayText(d), n });
}
const order = () => items.sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
const cut = (s, n = 38) => { let out = '', wide = 0; for (const c of s) { wide += c > '\u2e7f' ? 2 : 1; if (wide > n) return `${out.slice(0, -2).trim()}...`; out += c; } return out; };
let line = Promise.resolve(), asked = 0;
/** One change after the other; of several that wait, only the newest is made. */
function remind(g) { const mine = asked += 1; line = line.then(() => (mine === asked ? setReminders(g) : undefined)); return line; }
/** One reminder at nine on each day something is due (only as far ahead as reminders go). */
async function setReminders(g) {
  const days = new Map(), now = g.now();
  for (const i of items) if (i.due && between(now, dayOf(i.due)) < 29) { const nine = dayOf(i.due); nine.setHours(9); if (nine > now) days.set(nine.getTime(), [...(days.get(nine.getTime()) ?? []), i.text]); }
  try {
    await g.remind(null);
    for (const [when, texts] of [...days].sort((a, b) => a[0] - b[0]).slice(0, 10)) await g.remind(when, say(w.remind, { t: `${cut(texts[0], 80)}${texts.length > 1 ? say(w.more, { n: texts.length - 1 }) : ''}` }));
  } catch { /* without reminders the list still works */ }
}
const keep = (g) => { order(); g.save('items', items); return remind(g); };
function draw(g) {
  const now = g.now();
  if (view === 'check') return g.show({ top: w.check, body: [cut(one.text, 160), '', one.due ? say(w.by, { d: dueText(one.due, now) }) : w.noDay], bottom: w.keysCheck });
  if (view === 'kept') return g.show({ top: w.kept, body: [cut(one.text, 160), '', dueText(one.due, now)], bottom: w.keysKept });
  if (view === 'one') return g.show({ top: w.title, body: [cut(one.text, 160), '', dueText(one.due, now), ...(one.sent ? [w.inList] : [])], bottom: w.keysOne });
  if (view === 'done') return g.show({ top: w.done, body: [cut(one.text, 160)], bottom: w.keysDone });
  if (view === 'message') return g.show({ top: w.title, body: message, bottom: w.keysBack });
  if (!items.length) return g.show({ top: w.title, body: w.hello, bottom: w.keysHello });
  const from = Math.max(0, Math.min(at - 2, items.length - 4));
  const body = [w.make, ...items.map((i) => cut(i.text))].slice(from, from + 5).flatMap((t, i) => (from + i !== at ? [`   ${t}`] : at ? [`> ${t}`, `      ${dueText(items[at - 1].due, now)}`] : [`> ${t}`]));
  g.show({ top: `${w.title}   ${items.length}`, body, bottom: at ? w.keysItem : w.keysNew });
}
async function toList(g) {
  busy = true; const it = one;
  g.show({ top: w.title, body: ['', w.sending] });
  try {
    await g.use('todos', 'add_todo', { text: it.text, ...(it.due ? { due: it.due } : {}) });
    it.sent = true; g.save('items', items); message = w.sent;
  } catch (error) { message = error.code === 'not-connected' ? w.noList : error.message; } finally { busy = false; }
  view = 'message'; draw(g);
}
const toRows = () => { at = Math.max(0, items.indexOf(one) + 1); view = 'list'; };

app({
  start(g) { zh = g.lang !== 'en'; w = g.lang === 'en' ? WORDS.en : WORDS.zh; items = g.load('items', []); draw(g); if (items.length) return remind(g); return undefined; },
  async tap(g) {
    if (busy) return undefined;
    if (view === 'check') { items.push(one); view = 'kept'; draw(g); return keep(g); }
    if (view === 'kept') return toList(g);
    if (view === 'one') { items = items.filter((i) => i !== one); view = 'done'; draw(g); return keep(g); }
    if (view === 'done' || view === 'message') { toRows(); return draw(g); }
    if (at) { one = items[at - 1]; view = 'one'; return draw(g); }
    if (items.length >= 40) { message = w.full; view = 'message'; return draw(g); }
    busy = true;
    let text = '';
    try { text = String(await g.listen(w.hint) ?? ''); } finally { busy = false; }
    const made = understand(text, g.now());
    if (made.text) { one = made; view = 'check'; }
    return draw(g);
  },
  up(g) {
    if (busy) return undefined;
    if (view === 'one' && !one.sent) return toList(g);
    if (view === 'check') one.due = one.due ? key(plus(dayOf(one.due), 1)) : key(g.now());
    else if (view === 'list') at = Math.max(0, at - 1);
    return draw(g);
  },
  down(g) {
    if (busy) return undefined;
    if (view === 'check') one.due = !one.due ? key(g.now()) : between(g.now(), dayOf(one.due)) > 0 ? key(plus(dayOf(one.due), -1)) : '';
    else if (view === 'done') { items.push(one); view = 'one'; draw(g); return keep(g); } else if (view === 'list') at = Math.min(items.length, at + 1); else toRows();
    return draw(g);
  },
});
