// My Week: the next seven days as columns, filled by their busy hours, and a headline that names the fullest day.
// A swipe chooses a day, a tap opens it: its events in full, beside the same column with the hours of the day.
// Today counts what is still to come, since that is what can still be planned; what is over stands above it as an
// empty box. What overlaps counts once, whole-day events are a dot, and nothing of the calendar is written down.
// The line below stays short: CanUEven may put the word Sample before it.
const EN = {
  wait: 'Looking in your calendar...', keysWait: 'One moment', days: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), long: 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '), today: 'Today', months: 'January February March April May June July August September October November December'.split(' '),
  hours: '{h} h', both: '{h} h {m}', min: '{m} min', and: ' and ',
  one: '{d} is the fullest: {t}', two: 'Fullest: {d}, {t} each', many: '{n} days are equally full: {t}', none: 'No busy hours ahead',
  busy: '{d}: {t} busy', left: 'Today: {t} still to come', idle: '{d}: no busy hours', free: '{d}: free', done: 'Today: nothing more to come', unknown: '{d}: not known yet',
  event: '1 event', events: '{n} events', ahead: '{n} still to come', over: '{t} is over', whole: '{n} all day', cut: 'only {n} of them counted', old: 'The calendar does not answer. As it was {t} ago.', dot: 'all day',
  keys: 'Tap: this day   Swipe: another', keysDay: 'Tap: the week   Swipe: next day', keysMore: 'Tap: the week   Swipe: more', keysAgain: 'Tap: look again',
  empty: '7 free days', emptySay: 'Free through {d}. Looked at {t}.', nothing: 'Nothing planned on this day.', notRead: 'The calendar has not answered for this day yet.', noTitle: 'No title', until: 'until {t}', from: 'from {t}', more: 'and {n} more',
  silent: ['Your calendar does not answer', 'Tap to try again. It is also tried again every 2 minutes.'], still: 'Still no answer',
  missing: ['No calendar connected yet', 'On the computer, open Connectors in CanUEven and add your calendar.'], stillMissing: 'Still no calendar',
  refused: ['You said no to your calendar', 'That is fine, but there is no week to draw. To be asked again, close My Week and open it once more.'],
};
const ZH = {
  wait: '正在看你的日历……', keysWait: '请稍等', days: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], long: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], today: '今天',
  hours: '{h}小时', both: '{h}小时{m}分', min: '{m}分钟', and: '和',
  one: '{d}最满：{t}', two: '{d}最满：各{t}', many: '有{n}天一样满：{t}', none: '接下来都不忙',
  busy: '{d}：忙{t}', left: '今天：还要忙{t}', idle: '{d}：不忙', free: '{d}：空闲', done: '今天：后面没有安排了', unknown: '{d}：还不清楚',
  event: '1项安排', events: '{n}项安排', ahead: '还有{n}项', over: '已过去{t}', whole: '全天{n}项', cut: '只算了其中{n}项', old: '日历没有回应，这是{t}前的样子。', dot: '全天',
  keys: '轻点：看这一天   滑动：换一天', keysDay: '轻点：回到一周   滑动：下一天', keysMore: '轻点：回到一周   滑动：更多', keysAgain: '轻点：再看一次',
  empty: '7天都空闲', emptySay: '到{d}为止，日历上没有安排。{t}看过。', nothing: '这一天没有安排。', notRead: '还没有读到这一天的日历。', noTitle: '没有标题', until: '到{t}', from: '{t}起', more: '还有{n}项',
  silent: ['日历没有回应', '轻点再试一次。每2分钟也会自动再试。'], still: '还是没有回应',
  missing: ['还没有连接日历', '请在电脑上的 CanUEven 里打开 Connectors，添加你的日历。'], stillMissing: '还是没有日历',
  refused: ['你没有同意查看日历', '没关系，只是画不出你的一周。想重新选择，请关闭这个应用，再打开一次。'],
};
const HANT = {
  wait: '正在看你的行事曆……', keysWait: '請稍等', days: ['週日', '週一', '週二', '週三', '週四', '週五', '週六'], long: ['週日', '週一', '週二', '週三', '週四', '週五', '週六'], today: '今天',
  hours: '{h}小時', both: '{h}小時{m}分', min: '{m}分鐘', and: '和',
  one: '{d}最滿：{t}', two: '{d}最滿：各{t}', many: '有{n}天一樣滿：{t}', none: '接下來都不忙',
  busy: '{d}：忙{t}', left: '今天：還要忙{t}', idle: '{d}：不忙', free: '{d}：有空', done: '今天：後面沒有行程了', unknown: '{d}：還不清楚',
  event: '1個行程', events: '{n}個行程', ahead: '還有{n}個', over: '已過去{t}', whole: '全天{n}個', cut: '只算了其中{n}個', old: '行事曆沒有回應，這是{t}前的樣子。', dot: '全天',
  keys: '輕點：看這一天   滑動：換一天', keysDay: '輕點：回到一週   滑動：下一天', keysMore: '輕點：回到一週   滑動：更多', keysAgain: '輕點：再看一次',
  empty: '7天都有空', emptySay: '到{d}為止，行事曆上沒有行程。{t}看過。', nothing: '這一天沒有行程。', notRead: '還沒有讀到這一天的行事曆。', noTitle: '沒有標題', until: '到{t}', from: '{t}起', more: '還有{n}個',
  silent: ['行事曆沒有回應', '輕點再試一次。每2分鐘也會自動再試。'], still: '還是沒有回應',
  missing: ['還沒有連接行事曆', '請在電腦上的 CanUEven 裡打開 Connectors，加入你的行事曆。'], stillMissing: '還是沒有行事曆',
  refused: ['你沒有同意查看行事曆', '沒關係，只是畫不出你的一週。想重新選擇，請關閉這個應用程式，再打開一次。'],
};
const MIN = 60000, DAYS = 7, MOST = 100;                                   // MOST: more the calendar does not answer at once
const LEFT = 92, STEP = 67, WIDE = 46, TOP = 108, FOOT = 216;             // the seven columns
let w, zh, read, asked, busy, waiting, trouble, again, chosen, open, page, minute;
// read: { at, days: Map of a day's midnight -> { list, more } }, the last answer; trouble: '', 'silent', 'missing' or 'refused';
// waiting: the wearer is shown that it looks; chosen: the midnight of the day the wearer swiped to, or 0 for the fullest; open: that day fills the screen

const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const two = (n) => String(n).padStart(2, '0');
/** The midnight that begins a day; counted in days, not in 24 hours, for the change to summer time. */
const midnight = (t, days = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime(); };
let clock = String;                                                         // g.time, the way the phone writes it
function span(ms) { const m = Math.ceil(ms / MIN), h = Math.floor(m / 60); return say(!h ? w.min : m % 60 ? w.both : w.hours, { h, m: h ? two(m % 60) : m }); }
const dateText = (t) => { const d = new Date(t); return zh ? `${d.getMonth() + 1}月${d.getDate()}日` : `${d.getDate()} ${w.months[d.getMonth()]}`; };

// ---- the calendar
/** Seven days in one question. When that is more than one answer holds, each day is asked for by itself. */
async function ask(g, from) {
  const events = async (t, days) => {
    const d = new Date(t), answer = await g.use('calendar', 'events', { from: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, days, most: MOST });
    if (!Array.isArray(answer?.events)) throw new Error('no events');
    const list = answer.events.map((e) => ({ title: String(e?.title ?? '').replace(/\s+/g, ' ').trim(), start: Number(e?.start), end: Math.max(Number(e?.start), Number(e?.end) || 0), whole: Boolean(e?.allDay) }));
    return { list: list.filter((e) => e.start), more: Number(answer.more) || 0 };
  };
  const week = await events(from, DAYS).catch((error) => { if (error.code === 'limit') return null; throw error; }), days = new Map();
  for (let i = 0; i < DAYS; i += 1) {
    const a = midnight(from, i), b = midnight(from, i + 1), { list, more } = week && !week.more ? week : await events(a, 1);
    days.set(a, { more, list: list.filter((e) => e.start < b && (e.end > a || e.start >= a)).sort((x, y) => y.whole - x.whole || x.start - y.start) });
  }
  return days;
}
async function look(g, byHand = false) {
  if (busy) { if (byHand && !waiting) { waiting = true; draw(g); } return; }  // a tap while it looks by itself: say so
  const before = trouble;
  busy = true; waiting = byHand || !read; asked = g.now().getTime(); if (waiting) draw(g);
  try { read = { days: await ask(g, midnight(asked)), at: asked }; trouble = ''; } catch (error) {
    trouble = { 'not-connected': 'missing', 'said-no': 'refused' }[error.code] ?? 'silent';
    if (trouble !== 'silent') read = null;                                 // the calendar is gone, and so is what it said
  } finally { busy = false; waiting = false; }
  again = trouble !== '' && trouble === before;
  draw(g);
}

// ---- what the days hold
/** How long something is on between two moments; what overlaps counts once. The list goes by start. */
function filled(list, from, to) {
  let sum = 0, till = from;
  for (const e of list) { const a = Math.max(e.start, till), b = Math.min(e.end, to); if (b > a) { sum += b - a; till = b; } }
  return sum;
}
function week(now) {
  return Array.from({ length: DAYS }, (_, i) => {
    const from = midnight(now, i), to = midnight(now, i + 1), known = read.days.get(from), list = known?.list ?? [], timed = list.filter((e) => !e.whole), start = i ? from : now;
    return { i, from, to, known: Boolean(known), more: known?.more ?? 0, list, timed, whole: list.length - timed.length, sum: filled(timed, start, to), past: i ? 0 : filled(timed, from, now), ahead: timed.filter((e) => e.end > start || e.start >= start).length };
  });
}
const nameOf = (d) => (d.i ? w.long[new Date(d.from).getDay()] : w.today);
/** The day by itself, in one line. */
const lineOf = (d) => say(!d.known ? w.unknown : d.sum ? (d.i ? w.busy : w.left) : !d.i && d.timed.length ? w.done : d.list.length ? w.idle : w.free, { d: nameOf(d), t: span(d.sum) });
/** The answer to "which day is full". */
function answer(days, top) {
  const full = days.filter((d) => d.sum === top), t = span(top);
  if (!top) return w.none;
  return full.length === 1 ? say(w.one, { d: nameOf(full[0]), t }) : full.length === 2 ? say(w.two, { d: full.map((d) => (d.i ? w.days[new Date(d.from).getDay()] : w.today)).join(w.and), t }) : say(w.many, { n: full.length, t });
}
/** The small line: the date (today needs none), how many, and what the picture leaves out. */
function detail(d, now) {
  if (trouble) return say(w.old, { t: span(Math.max(MIN, now - read.at)) });
  const n = d.i ? d.timed.length + d.more : d.ahead + d.more;
  return [d.i && dateText(d.from), n && (d.i ? (n === 1 ? w.event : say(w.events, { n })) : say(w.ahead, { n })), d.more && say(w.cut, { n: d.list.length }), d.past && say(w.over, { t: span(d.past) }), d.whole && say(w.whole, { n: d.whole })].filter(Boolean).join(' · ');
}

// ---- drawing
const T = (text, x, y, size, more) => ({ text, at: [x, y], size, ...more });
const put = (g, shapes, words, bottom) => g.draw({ shapes: shapes.flat(9).filter(Boolean), words: words.join('\n'), ...(bottom ? { bottom } : {}) });
const frames = (days) => Array.from({ length: DAYS }, (_, i) => ({ box: [LEFT + i * STEP, TOP, WIDE, FOOT - TOP], round: 6, line: 3, width: 2, ...(days && !days[i].known ? { dash: [4, 6] } : {}) }));

function draw(g) {
  const now = Math.floor(g.now().getTime() / MIN) * MIN;
  minute = now;
  if (read && !read.days.has(midnight(now))) read = null;                  // a pause of a week: nothing of it is left
  if (!read || waiting) {
    if (waiting || !trouble) return put(g, [T(w.wait, 24, 34, 28, { light: 10, room: 528 }), frames()], [w.wait], w.keysWait);
    const [head, text] = w[trouble], title = !again ? head : trouble === 'silent' ? w.still : trouble === 'missing' ? w.stillMissing : head;
    return put(g, [{ icon: 'calendar', at: [288, 54], size: 72, light: 9 }, { path: [248, 104, 328, 104], line: 4, width: 2 }, T(title, 288, 124, 32, { bold: true, align: 'center', room: 540 }), T(text, 288, 196, 24, { light: 11, align: 'center', room: 500, lines: 3 })], [title, text], trouble === 'refused' ? '' : w.keysAgain);
  }
  const days = week(now), top = Math.max(...days.map((d) => d.sum));
  if (days.every((d) => d.known && !d.list.length)) {
    const text = trouble ? detail(days[0], now) : say(w.emptySay, { d: nameOf(days[6]), t: clock(read.at) });
    open = false;
    return put(g, [{ icon: 'calendar', at: [288, 62], size: 84, light: 9 }, T(w.empty, 288, 146, 48, { bold: true, align: 'center', room: 540 }), T(text, 288, 208, 24, { light: 10, align: 'center', room: 500, lines: 2 })], [w.empty, text], w.keysAgain);
  }
  if (chosen && !days.some((d) => d.from === chosen)) { chosen = 0; open = false; }       // that day is over
  const day = dayOf(days);
  return open ? drawDay(g, days, day, now) : drawWeek(g, days, day, top, now);
}
/** The day the wearer chose, or the fullest, or the first with anything in it. */
const dayOf = (days) => { const top = Math.max(...days.map((d) => d.sum)); return days.find((d) => (chosen ? d.from === chosen : top ? d.sum === top : d.list.length)) ?? days[0]; };

function drawWeek(g, days, day, top, now) {
  const head = chosen && (day.sum < top || !top || days.filter((d) => d.sum === top).length > 1) ? lineOf(day) : answer(days, top), small = detail(day, now);
  const hours = Math.max(8, Math.ceil(Math.max(...days.map((d) => d.sum + d.past)) / 60 / MIN)), high = (ms) => ((FOOT - TOP) * ms) / (hours * 60 * MIN);   // a full column is a working day, or the longest day
  put(g, [
    T(head, 24, 32, 32, { bold: true, room: 540 }), T(small, 24, 68, 21, { light: 10, room: 540 }),
    T(say(w.hours, { h: hours }), 78, TOP + 7, 18, { light: 6, align: 'right' }),
    days.some((d) => d.whole) && T(w.dot, 78, TOP - 14, 18, { light: 6, align: 'right' }),
    frames(days),
    days.map((d, i) => {
      const x = LEFT + i * STEP, mid = x + WIDE / 2, on = d === day, tall = d.sum ? Math.max(5, high(d.sum)) : 0, gone = high(d.past);
      return [
        tall > 0 && { box: [x, FOOT - tall, WIDE, tall], round: Math.min(6, tall / 2), fill: on ? 13 : 6 },
        gone > 4 && { box: [x + 5, FOOT - tall - gone + 2, WIDE - 10, gone - 4], round: Math.min(4, gone / 3), line: 5, width: 1, dash: [3, 4] },
        d.whole > 0 && { circle: [mid, TOP - 13, 5], fill: on ? 14 : 8 },
        !d.known && T('?', mid, (TOP + FOOT) / 2, 28, { light: 8, align: 'center' }),
        T(i ? w.days[new Date(d.from).getDay()] : w.today, mid, 236, 20, { bold: on, light: on ? 15 : 9, align: 'center', room: STEP - 2 }),
      ];
    }),
  ], [head, small, days.filter((d) => d.sum).map((d) => `${d.i ? w.days[new Date(d.from).getDay()] : w.today} ${span(d.sum)}`).join(zh ? '，' : ', ')].filter(Boolean), w.keys);
}

/** About how wide words are, in letters as high as they are wide; rather too much than too little. */
const broad = (v) => [...v].reduce((n, c) => n + (c > '\u2e7f' ? 1 : /[ilj.,:;'!|]/.test(c) ? 0.36 : /[mwMW@]/.test(c) ? 0.98 : /[A-Z]/.test(c) ? 0.76 : /[frt -]/.test(c) ? 0.46 : 0.64), 0);
/** A title in lines, all of it: broken between words, and a word longer than a line inside it. */
function inLines(text, wide) {
  const out = [''];
  for (const piece of text.match(/[\u2e80-\uffef][，。、！？：；）”」]*|\s+|[^\s\u2e80-\uffef]+/g) ?? []) {
    if (broad((out.at(-1) + piece).trim()) <= wide) { out[out.length - 1] += piece; continue; }
    if (out.at(-1).trim()) out.push('');
    for (const c of piece.trimStart()) { if (broad(out.at(-1) + c) > wide) out.push(''); out[out.length - 1] += c; }
  }
  return out.map((l) => l.trim()).filter(Boolean);
}
/** When an event is, seen from this day: over midnight it says until or from when. */
function when(e, d) {
  if (e.whole || (e.start < d.from && e.end >= d.to)) return w.dot;
  if (e.start < d.from) return say(w.until, { t: clock(e.end) });
  if (e.end > d.to + 720 * MIN) return say(w.from, { t: clock(e.start) });
  return e.end > e.start && !twelve() ? `${clock(e.start)}-${clock(e.end)}` : clock(e.start);   // "10:30 AM-12:00 PM" is too long: the column shows how long it is
}
const LINE = 27, ROOM = 7;                                                  // the list of a day: seven lines, 27 dots each
/** The events of a day on pages. An event is never torn apart, and only a title longer than a whole page is cut. */
function pagesOf(d, now) {
  const rows = d.list.map((e) => ({ e, time: when(e, d), lines: inLines(e.title || w.noTitle, 310 / 22), over: !e.whole && e.end <= now && !d.i })), pages = [[]];
  if (d.more) rows.push({ time: '', lines: [say(w.more, { n: d.more })] });
  for (const r of rows) {
    if (r.lines.length > ROOM) { r.lines.length = ROOM; r.lines[ROOM - 1] = `${r.lines[ROOM - 1].slice(0, -2)}…`; }
    if (pages.at(-1).reduce((n, x) => n + x.lines.length, r.lines.length) > ROOM) pages.push([]);
    pages.at(-1).push(r);
  }
  return pages;
}
/** The phone writes "3:07 PM". */
const twelve = () => clock(new Date(2026, 0, 1, 13)) !== '13:00';
/** The hours of the day as one tall column; what is on at the same time stands side by side. */
function column(d, shown, now) {
  const hour = (t) => (t <= d.from ? 0 : t >= d.to ? 24 : new Date(t).getHours() + new Date(t).getMinutes() / 60), x = 62, y0 = 66, y1 = 240, wide = 48;
  const from = Math.min(8, ...d.timed.map((e) => Math.floor(hour(e.start)))), to = Math.max(18, ...d.timed.map((e) => Math.ceil(hour(e.end)))), y = (h) => y0 + ((y1 - y0) * (h - from)) / (to - from);
  const lanes = [], at = new Map();
  for (const e of d.timed) { let n = lanes.findIndex((end) => end <= e.start); if (n < 0) n = lanes.length; lanes[n] = e.end; at.set(e, n); }
  const each = wide / Math.max(1, lanes.length), h = hour(now);
  return [
    [from, Math.round((from + to) / 2), to].map((n) => T(twelve() ? clock(new Date(2026, 0, 1, n)).replace(':00', '') : `${n}:00`, 54, y(n), 18, { light: 7, align: 'right' })),
    { box: [x, y0, wide, y1 - y0], round: 6, line: 3, width: 2 },
    d.timed.map((e) => { const a = y(hour(e.start)), b = Math.max(a + 4, y(hour(e.end)) - 1); return { box: [x + at.get(e) * each + 1, a, Math.max(2, each - 2), b - a], round: Math.min(4, (b - a) / 2, each / 3), fill: e.end <= now ? 3 : shown.includes(e) ? 12 : 6 }; }),
    !d.i && h > from && h < to && { path: [x - 5, y(h), x + wide + 5, y(h)], line: 15, width: 2 },
  ];
}
function drawDay(g, days, d, now) {
  const pages = pagesOf(d, now), head = lineOf(d), empty = !d.list.length && (d.known ? w.nothing : w.notRead);
  page = Math.min(page, pages.length - 1);
  let y = 78;
  const rows = pages[page], shapes = rows.map((r) => {
    const here = y; y += r.lines.length * LINE;
    return [T(r.time, 124, here, twelve() ? 18 : 19, { light: r.over ? 5 : 10, room: twelve() ? 130 : 110 }), r.lines.map((l, i) => T(l, twelve() ? 256 : 250, here + i * LINE, 22, { light: r.over ? 6 : 15, room: 312 }))];
  });
  const old = trouble && say(w.old, { t: span(Math.max(MIN, now - read.at)) }), count = pages.length > 1 ? `${page + 1} / ${pages.length}` : '';
  put(g, [
    T(head, 24, 24, 30, { bold: true, room: count ? 460 : 540 }), count && T(count, 560, 24, 20, { light: 9, align: 'right' }),
    old && T(old, 24, 50, 18, { light: 9, room: 540 }), column(d, rows.map((r) => r.e), now), shapes, empty && T(empty, 124, 150, 24, { light: 11, room: 430, lines: 2 }),
  ], [head, ...(empty ? [empty] : rows.map((r) => `${r.time} ${r.lines.join(zh ? '' : ' ')}`.trim()))], page < pages.length - 1 ? w.keysMore : w.keysDay);
}

/** A swipe: in the week to another day; in an open day first through its pages. After the last day comes the first. */
function move(g, by) {
  if (!read || waiting) return;
  draw(g);                                                                 // what a pause or midnight changed comes first
  if (!read) return;
  const now = minute, days = week(now), day = dayOf(days);
  if (days.every((d) => d.known && !d.list.length)) return;
  if (open && page + by >= 0 && page + by < pagesOf(day, now).length) page += by;
  else { const to = days[(day.i + by + DAYS) % DAYS]; chosen = to.from; page = by < 0 ? pagesOf(to, now).length - 1 : 0; }
  draw(g);
}

app({
  start(g) {
    clock = (t) => g.time(t);
    zh = g.lang !== 'en'; w = g.lang === 'zh-Hant' ? HANT : zh ? ZH : EN;
    read = null; asked = 0; busy = false; waiting = false; trouble = ''; again = false; chosen = 0; open = false; page = 0;
    return look(g);
  },
  tap(g) {
    if (waiting) return undefined;
    draw(g);
    if (!read) return trouble === 'refused' ? undefined : look(g, true);
    const days = week(minute), day = dayOf(days);
    if (days.every((d) => d.known && !d.list.length)) return look(g, true);
    if (open) open = false;
    else { open = true; chosen = day.from; page = Math.max(0, pagesOf(day, minute).findIndex((p) => p.some((r) => !r.over && !r.e?.whole))); }        // today opens at what is still to come
    return draw(g);
  },
  up(g) { move(g, -1); },
  down(g) { move(g, 1); },
  tick(g) {
    const now = g.now().getTime();
    if (busy || trouble === 'refused') return undefined;
    if (now < asked || now - asked >= (trouble ? 2 : 5) * MIN || midnight(now) !== midnight(asked)) return look(g);
    if (Math.abs(now - minute) >= MIN) draw(g);                                      // today gets less with every minute
    return undefined;
  },
});
