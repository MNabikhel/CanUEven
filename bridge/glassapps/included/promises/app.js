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
    title: '承诺', hello: ['您答应了要做什么？', '', '“周五前把预算发给小李”', '“明天给学校打电话”'], keysHello: '点一下：说话', hint: '要做什么？什么时候之前？', make: '记一个承诺',
    keysNew: '点一下：说话   滑动：看承诺', keysItem: '点一下：打开   滑动：移动', noDay: '没有日期', by: '{d}前', today: '今天', tomorrow: '明天', inDays: '{d}，还有{n}天', late: '{d}，晚了{n}天', yesterday: '昨天',
    check: '对吗？', keysCheck: '点一下：记下   滑动：换日期', kept: '记下了。', keysKept: '点一下：也放进待办清单   下滑：列表', keysOne: '点一下：做完了   上滑：待办清单   下滑：返回', done: '做完了，说到做到！', keysDone: '点一下：列表   下滑：还没做完', sending: '请稍等……', sent: '已放进您的待办清单。', inList: '也在待办清单里', keysBack: '点一下：列表',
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
const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const count = (s) => NUMBERS[s.toLowerCase()] ?? Number(s);
/** Takes the day out of what was said: [the rest, the day or '']. */
function dayIn(text, now) {
  const weekday = (n, next) => { const ahead = (n - now.getDay() + 7) % 7 || 7; return next ? plus(now, ((8 - now.getDay()) % 7 || 7) + (n + 6) % 7) : plus(now, ahead); };
  const ofMonth = (d, m) => { let x = new Date(now.getFullYear(), m ?? now.getMonth(), d); if (between(now, x) < 0) x = m === undefined ? new Date(now.getFullYear(), now.getMonth() + 1, d) : new Date(now.getFullYear() + 1, m, d); return x.getDate() === d ? x : null; };
  const nth = (names, s) => names.findIndex((n) => s.toLowerCase().startsWith(n));
  const D = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DAY = '(?:sun|mon|tues|wednes|thurs|fri|satur)day', MONTH = '(?:january|february|march|april|may|june|july|august|september|october|november|december)', PRE = '(?:\\b(by|on|before|until|till|for|due)\\s+)?', PART = '(?:\\s+(morning|afternoon|evening|night))?';
  const rules = [
    [new RegExp(`${PRE}\\b(?:the )?end of (?:the |this )?(week|month)\\b`, 'i'), (m) => (/week/i.test(m[2]) ? (now.getDay() === 5 ? plus(now, 0) : weekday(5)) : new Date(now.getFullYear(), now.getMonth() + 1, 0))],
    [new RegExp(`${PRE}\\b(?:the )?day after tomorrow\\b${PART}`, 'i'), () => plus(now, 2), 2],
    [new RegExp(`${PRE}\\b(today|tonight|this (?:morning|afternoon|evening)|tomorrow)\\b${PART}`, 'i'), (m) => plus(now, /tomorrow/i.test(m[2]) ? 1 : 0), 3],
    [new RegExp(`${PRE}\\bnext week\\s+(?:on )?(${DAY})\\b${PART}|${PRE}\\b(${DAY}) next week\\b`, 'i'), (m) => weekday(nth(D, m[2] ?? m[5]), true), 3],
    [new RegExp(`${PRE}\\b(next|this) (${DAY})\\b${PART}`, 'i'), (m) => weekday(nth(D, m[3]), /next/i.test(m[2])), 4],
    [new RegExp(`\\b(by|on|before|until|till|for|due)\\s+(${DAY})\\b${PART}`, 'i'), (m) => weekday(nth(D, m[2])), 3],
    [new RegExp(`()\\b(${DAY})${PART}[.!]?$`, 'i'), (m) => weekday(nth(D, m[2])), 3],
    [new RegExp(`${PRE}\\bnext week\\b`, 'i'), () => weekday(5, true)],
    [/\b()(?:in|within) (\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten) (days?|weeks?)(?: time)?\b/i, (m) => plus(now, count(m[2]) * (/week/i.test(m[3]) ? 7 : 1))],
    [new RegExp(`${PRE}\\b(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})\\b`, 'i'), (m) => ofMonth(Number(m[2]), nth(M, m[3]))],
    [new RegExp(`${PRE}\\b(${MONTH})(?: the)? (\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'), (m) => ofMonth(Number(m[3]), nth(M, m[2]))],
    [/\b(by|on|before|until|till|for)\s+the (\d{1,2})(?:st|nd|rd|th)\b/i, (m) => ofMonth(Number(m[2]))],
    [/()(今天|今晚|明天|明晚|大后天|大後天|后天|後天)(早上|上午|中午|下午|晚上)?(?:之前|以前|前)?/, (m) => plus(now, /今/.test(m[2]) ? 0 : /明/.test(m[2]) ? 1 : /大/.test(m[2]) ? 3 : 2), 3],
    [/()(下个?|下個|这个?|這個?|本)?(?:周|週|星期|礼拜|禮拜)([一二三四五六日天])(?:之前|以前|前)?/, (m) => weekday('日一二三四五六'.indexOf(m[3].replace('天', '日')), /下/.test(m[2] ?? ''))],
    [/()(?:这个?|這個?|本)?(月底|周末|週末)(?:之前|以前|前)?/, (m) => (/月/.test(m[2]) ? new Date(now.getFullYear(), now.getMonth() + 1, 0) : weekday(6))],
    [/()(\d{1,2}|[一二两兩三四五六七八九十])\s*(天|周|週|个星期|個星期)(?:之内|之內|以内|以內|内|內|之后|之後|以后|以後|后|後)/, (m) => plus(now, count(m[2]) * (/天/.test(m[3]) ? 1 : 7))],
    [/()(?:(\d{1,2})月)?(\d{1,2})[号號日](?:之前|以前|前)?/, (m) => ofMonth(Number(m[3]), m[2] ? Number(m[2]) - 1 : undefined)],
  ];
  for (const [find, make, part] of rules) {
    const m = find.exec(text), day = m && make(m);
    if (!day) continue;
    const when = /before/i.test(m[1] ?? m[4] ?? '') && between(now, day) > 0 ? plus(day, -1) : day, keep = part && m[part] ? (zh ? m[part] : ` (${m[part].toLowerCase()})`) : '';
    const rest = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
    return [zh ? `${keep}${rest}` : `${rest.replace(/[\s.!]+$/, '')}${keep}`, key(when)];
  }
  return [text, ''];
}
const tidy = (s) => {
  let t = s.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim(), was;
  do {
    was = t;
    t = t.replace(/^(?:um|uh|okay|ok|so|well|and|please|i'll|i’ll|i will|i'd|i said (?:that )?(?:i would|i'd|i will|i'll)|i promised(?: to| that i(?:'ll| will| would))?|i promise(?: to| that i(?:'ll| will))?|i have to|i need to|i must|i should|i'm going to|remind me to|remember to|don't forget to|to|i)[\s,]+/i, '')
      .replace(/^(?:嗯|请|請|我答应了?|我答應了?|我会|我會|我要|我得|我|要|得|记得|記得|提醒我|在)/, '').replace(/^[\s,，.。]+|[\s,，.。!！]+$/g, '').replace(/ (?=[,.])/g, '').replace(/\s(?:by|on|before)$/i, '');
  } while (t !== was);
  return t.slice(0, 120).trim().replace(/^[a-z]/, (c) => c.toUpperCase());
};
function understand(text, now) { const [rest, due] = dayIn(text.trim(), now); return { text: tidy(rest), due }; }

// ---- the screens
const dayText = (d) => (zh ? `${d.getMonth() + 1}月${d.getDate()}日${w.week[d.getDay()]}` : `${w.week[d.getDay()]} ${d.getDate()} ${w.months[d.getMonth()]}`);
function dueText(due, now) {
  if (!due) return w.noDay;
  const d = dayOf(due), n = between(now, d);
  if (n < 0) return n === -1 ? `${dayText(d)}, ${w.yesterday}` : say(w.late, { d: dayText(d), n: -n });
  return n < 2 ? `${n ? w.tomorrow : w.today}, ${dayText(d)}` : say(w.inDays, { d: dayText(d), n });
}
const order = () => items.sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
const cut = (s, n = zh ? 19 : 38) => (s.length > n ? `${s.slice(0, n - 3).trim()}...` : s);
/** One reminder at nine on each day something is due (only as far ahead as reminders go). */
async function remind(g) {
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
  if (view === 'check') return g.show({ top: w.check, body: [one.text, '', one.due ? say(w.by, { d: dueText(one.due, now) }) : w.noDay], bottom: w.keysCheck });
  if (view === 'kept') return g.show({ top: w.kept, body: [one.text, '', dueText(one.due, now)], bottom: w.keysKept });
  if (view === 'one') return g.show({ top: w.title, body: [one.text, '', dueText(one.due, now), ...(one.sent ? [w.inList] : [])], bottom: w.keysOne });
  if (view === 'done') return g.show({ top: w.done, body: [one.text], bottom: w.keysDone });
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
  } catch (error) { message = error.code === 'not connected' ? w.noList : error.message; } finally { busy = false; }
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
