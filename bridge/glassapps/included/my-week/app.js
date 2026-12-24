// My Week: the next seven days as columns, filled by their busy hours, and a headline that names the fullest day.
// A swipe chooses a day, a tap opens it: its events in full, beside the same column with the hours of the day.
// Today counts what is still to come, since that is what can still be planned. What overlaps counts once, whole-day events are a dot, and nothing of the calendar is written down.
// The line below stays short: CanUEven may put the word Sample before it.
const EN = {
  head: 'My week', short: '{d}, {t}', wait: 'Looking in your calendar...', keysWait: 'One moment', days: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), long: 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' '), today: 'Today', months: 'January February March April May June July August September October November December'.split(' '),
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
  head: '我的一周', short: '{d}，{t}', wait: '正在看你的日历……', keysWait: '请稍等', days: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], long: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], today: '今天',
  hours: '{h}小时', both: '{h}小时{m}分', min: '{m}分钟', and: '和',
  one: '{d}最满：{t}', two: '{d}最满：各{t}', many: '有{n}天一样满：{t}', none: '接下来都不忙',
  busy: '{d}：忙{t}', left: '今天：还要忙{t}', idle: '{d}：不忙', free: '{d}：空闲', done: '今天：后面没有安排了', unknown: '{d}：还不清楚',
  event: '1项安排', events: '{n}项安排', ahead: '还有{n}项', over: '已过去{t}', whole: '全天{n}项', cut: '只算了其中{n}项', old: '日历没有回应，这是{t}前的样子。', dot: '全天',
  keys: '轻点：看这一天   滑动：换一天', keysDay: '轻点：回到一周   滑动：下一天', keysMore: '轻点：回到一周   滑动：更多', keysAgain: '轻点：再看一次',
  empty: '7天都空闲', emptySay: '到{d}为止，日历上没有安排。{t}看过。', nothing: '这一天没有安排。', notRead: '还没有读到这一天的日历。', noTitle: '没有标题', until: '到{t}', from: '{t}起', more: '还有{n}项',
  silent: ['日历没有回应', '轻点再试一次。每2分钟也会自动再试。'], still: '还是没有回应',
  missing: ['还没有连接日历', '请在电脑上的 CanUEven 里打开“连接”，添加你的日历。'], stillMissing: '还是没有日历',
  refused: ['你没有同意查看日历', '没关系，只是画不出你的一周。想重新选择，请关闭这个应用，再打开一次。'],
};
const HANT = {
  head: '我的一週', short: '{d}，{t}', wait: '正在看你的行事曆……', keysWait: '請稍等', days: ['週日', '週一', '週二', '週三', '週四', '週五', '週六'], long: ['週日', '週一', '週二', '週三', '週四', '週五', '週六'], today: '今天',
  hours: '{h}小時', both: '{h}小時{m}分', min: '{m}分鐘', and: '和',
  one: '{d}最滿：{t}', two: '{d}最滿：各{t}', many: '有{n}天一樣滿：{t}', none: '接下來都不忙',
  busy: '{d}：忙{t}', left: '今天：還要忙{t}', idle: '{d}：不忙', free: '{d}：有空', done: '今天：後面沒有行程了', unknown: '{d}：還不清楚',
  event: '1個行程', events: '{n}個行程', ahead: '還有{n}個', over: '已過去{t}', whole: '全天{n}個', cut: '只算了其中{n}個', old: '行事曆沒有回應，這是{t}前的樣子。', dot: '全天',
  keys: '輕點：看這一天   滑動：換一天', keysDay: '輕點：回到一週   滑動：下一天', keysMore: '輕點：回到一週   滑動：更多', keysAgain: '輕點：再看一次',
  empty: '7天都有空', emptySay: '到{d}為止，行事曆上沒有行程。{t}看過。', nothing: '這一天沒有行程。', notRead: '還沒有讀到這一天的行事曆。', noTitle: '沒有標題', until: '到{t}', from: '{t}起', more: '還有{n}個',
  silent: ['行事曆沒有回應', '輕點再試一次。每2分鐘也會自動再試。'], still: '還是沒有回應',
  missing: ['還沒有連接行事曆', '請在電腦上的 CanUEven 裡打開「連接」，加入你的行事曆。'], stillMissing: '還是沒有行事曆',
  refused: ['你沒有同意查看行事曆', '沒關係，只是畫不出你的一週。想重新選擇，請關閉這個應用程式，再打開一次。'],
};
const MIN = 60000, DAYS = 7, MOST = 100;                                   // MOST: more the calendar does not answer at once
const LEFT = 48, STEP = 80, TOP = 108, FOOT = 200;                        // the seven columns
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
// ---- The numbers every screen of CanUEven is drawn with (glassapps/api.md, "One set of numbers"). The same lines stand in each app for work.
const D = (() => {
  const T = (text, x, y, size = 24, more = {}) => ({ text: String(text), at: [x, y], size, ...(size > 24 ? { bold: true } : {}), ...more }), quiet = (text, x, y, size, more) => T(text, x, y, size, { light: 4, ...more });
  /** About how wide bold words are: an app cannot measure them. */
  const thin = 1.05;                                                          // words that are not bold are a little narrower
  const wide = (t, size) => [...String(t)].reduce((n, c) => n + (c > '\u2e7f' ? 1 : /[mwMW%&@…]/.test(c) ? 0.95 : /[ ijlI]/.test(c) ? 0.27 : /[.,;:'!()|trf1-]/.test(c) ? 0.41 : /[A-Z]/.test(c) ? 0.74 : c > '\u024f' ? 0.75 : 0.62), 0) * size;
  const parts = (t) => String(t).match(/[\u2e80-\uffef]|\s+|[^\s\u2e80-\uffef]+/g) ?? [];
  const rows = (t, size, room) => { let n = 1, at = 0; for (const p of parts(t)) { const w = wide(p, size); if (at && p.trim() && at + w > room) { n += 1; at = 0; } if (at || p.trim()) at += w; } return n; };
  /** The largest of the sizes [size, lines] the words fit in. */
  const fit = (t, room, sizes) => { const [size, lines] = sizes.find(([s, n]) => rows(t, s, room) <= n && parts(t).every((p) => wide(p, s) <= room)) ?? sizes.at(-1); return { size, lines, rows: Math.min(lines, rows(t, size, room)) }; };
  const ring = (share, [x, y, r] = [108, 138, 88], lit = true) => [{ circle: [x, y, r], line: 1, width: 8 }, ...(share >= 1 ? [{ circle: [x, y, r], line: lit ? 15 : 4, width: 8 }] : share > 0 ? [{ arc: [x, y, r, 0, Math.round(share * 3600) / 10], line: lit ? 15 : 4, width: 8 }] : [])];
  const bar = (share, y, { x = 16, room = 544, lit = true } = {}) => [{ path: [x + 4, y, x + room - 4, y], line: 1, width: 8 }, ...(share > 0 ? [{ path: [x + 4, y, x + 4 + Math.max(1, 2 * Math.round((room - 8) * Math.min(1, share) / 2)), y], line: lit ? 15 : 4, width: 8 }] : [])];
  const top = (title, clock = '') => [quiet(title, 16, 18, 20, { room: clock ? 430 : 544 }), ...(clock ? [quiet(clock, 560, 18, 20, { align: 'right' })] : [])];
  /** Words below each other from x on, as a block around the row middle: a title, then quieter lines ({ text, lit, most }). What does not fit any more is left out from the end. */
  const beside = (title, lines = [], x = 232, middle = 138) => {
    const room = 560 - x, all = lines.filter((l) => l && (l.text ?? l)).map((l) => (l.text ? l : { text: l })).map((l) => { const f = fit(l.text, room * thin, [[24, 1], [20, l.most ?? 2]]); return { ...l, ...f, high: 32 + (f.rows - 1) * f.size * 1.22 }; });
    const name = fit(title, room, all.length > 2 ? [[36, 1], [24, 2], [20, 3]] : [[36, 2], [24, 3], [20, 4]]), high = name.rows * (name.size > 24 ? 44 : name.size * 1.22) + (name.size > 24 ? 0 : 8);
    while (high + all.reduce((n, l) => n + l.high, 0) > 208) all.pop();
    let y = middle - (high + all.reduce((n, l) => n + l.high, 0)) / 2;
    const out = [T(title, x, y + high / 2, name.size, { bold: true, room, lines: name.lines })]; y += high + 18;
    for (const l of all) { out.push((l.lit ? T : quiet)(l.text, x, y + (l.rows - 1) * l.size * 0.61, l.size, { room, lines: l.lines })); y += l.high; }
    return out;
  };
  const middle = (number, unit) => [T(number, 108, unit ? 128 : 140, [60, 36, 24].find((s) => wide(number, s) <= 150) ?? 24, { bold: true, align: 'center', room: 150 }), ...(unit ? [quiet(unit, 108, 172, 20, { align: 'center', room: 130 })] : [])];
  /** An icon in a thin ring, what it is about beside it, and quieter lines from there on: a question, or what is wrong. */
  const sign = (icon, title, text = '', lit = false) => {
    const name = fit(title, 442, [[36, 2], [24, 3]]), about = fit(text, 432 * thin, [[24, 3], [20, 5]]), y = name.rows > 1 ? name.rows * name.size * 0.61 + 74 : 88, from = y + (name.rows * name.size * 1.22) / 2 + 30;
    return [{ circle: [60, 88, 40], line: lit ? 15 : 1, width: 3 }, { icon, at: [60, 88], size: 44, width: 3 }, T(title, 128, y, name.size, { bold: true, room: 440, lines: name.lines }), ...(text ? [quiet(text, 128, from + (about.rows - 1) * about.size * 0.61, about.size, { room: 432, lines: about.lines })] : [])];
  };
  /** Lines to choose from, up to eight: the chosen one is bright, with a full dot. */
  const choice = (list, at, y = 62) => {
    const high = Math.min(40, (232 - y) / Math.max(1, list.length - 1)), size = high < 32 ? 20 : 24;
    return list.flatMap((t, i) => { const on = i === at; return [{ circle: [28, y + i * high, 8], line: on ? 15 : 4, width: 3, ...(on ? { fill: 15 } : {}) }, (on ? T : quiet)(t, 64, y + i * high, size, { bold: on, room: 496 })]; });
  };
  return { T, quiet, wide, rows, fit, ring, bar, top, beside, middle, sign, choice };
})();
// ----
const put = (g, shapes, words, bottom) => g.draw({ shapes: shapes.flat(9).filter(Boolean), words: words.join('\n'), ...(bottom ? { bottom } : {}) });
function draw(g) {
  const now = Math.floor(g.now().getTime() / MIN) * MIN;
  minute = now;
  if (read && !read.days.has(midnight(now))) read = null;                  // a pause of a week: nothing of it is left
  if (!read || waiting) {
    if (waiting || !trouble) return put(g, [D.top(w.head), D.sign('calendar', w.wait)], [w.wait], w.keysWait);
    const [head, text] = w[trouble], title = !again ? head : trouble === 'silent' ? w.still : trouble === 'missing' ? w.stillMissing : head;
    return put(g, [D.top(w.head), D.sign('calendar', title, text)], [title, text], trouble === 'refused' ? '' : w.keysAgain);
  }
  const days = week(now), top = Math.max(...days.map((d) => d.sum));
  if (days.every((d) => d.known && !d.list.length)) {
    const text = trouble ? detail(days[0], now) : say(w.emptySay, { d: nameOf(days[6]), t: clock(read.at) });
    open = false;
    return put(g, [D.top(w.head, clock(now)), D.sign('calendar', w.empty, text)], [w.empty, text], w.keysAgain);
  }
  if (chosen && !days.some((d) => d.from === chosen)) { chosen = 0; open = false; }       // that day is over
  const day = dayOf(days);
  return open ? drawDay(g, days, day, now) : drawWeek(g, days, day, top, now);
}
/** The day the wearer chose, or the fullest, or the first with anything in it. */
const dayOf = (days) => { const top = Math.max(...days.map((d) => d.sum)); return days.find((d) => (chosen ? d.from === chosen : top ? d.sum === top : d.list.length)) ?? days[0]; };

function drawWeek(g, days, day, top, now) {
  const head = chosen && (day.sum < top || !top || days.filter((d) => d.sum === top).length > 1) ? lineOf(day) : answer(days, top), small = detail(day, now);
  const hours = Math.max(8, Math.ceil(Math.max(...days.map((d) => d.sum)) / 60 / MIN)), tall = (d) => ((FOOT - TOP) * d.sum) / (hours * 60 * MIN);   // a full column is a working day, or the longest day
  const legend = days.some((d) => d.whole), wide = legend ? 440 : 544, title = day.sum && (chosen || days.filter((d) => d.sum === top).length === 1) ? say(w.short, { d: nameOf(day), t: span(day.sum) }) : head, line = trouble ? small : [w.head, small].filter(Boolean).join('   ');
  put(g, [
    D.wide(line, 20) > 430 ? D.top(line) : D.top(line, clock(now)), D.T(title, 16, 66, D.fit(title, wide, [[36, 1], [24, 1], [20, 1]]).size, { bold: true, room: wide }),
    legend && [D.quiet(w.dot, 560, 66, 20, { align: 'right' }), { circle: [560 - Math.round(D.wide(w.dot, 20)) - 12, 66, 4], fill: 4 }],
    days.map((d, i) => {
      const x = LEFT + i * STEP, on = d === day, light = on ? 15 : 4;
      return [
        d.known ? { path: [x, TOP, x, FOOT], line: 1, width: 8 } : D.quiet('?', x, (TOP + FOOT) / 2, 24, { align: 'center' }),
        d.sum > 0 && { path: [x, Math.round(FOOT - Math.max(1, tall(d))), x, FOOT], line: light, width: 8 },
        d.whole > 0 && { circle: [x, TOP - 14, 4], fill: light },                   // something all day long
        (on ? D.T : D.quiet)(i ? w.days[new Date(d.from).getDay()] : w.today, x, 228, 20, { bold: on, align: 'center', room: STEP - 2 }),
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
const LINE = 27, room = () => (trouble ? 6 : 7);                            // the list of a day: seven lines, 27 dots each, one less when it has to say that it is old
/** The events of a day on pages. An event is never torn apart, and only a title longer than a whole page is cut. */
function pagesOf(d, now) {
  const rows = d.list.map((e) => ({ e, time: when(e, d), lines: inLines(e.title || w.noTitle, twelve() ? 14.8 : 16), over: !e.whole && e.end <= now && !d.i })), pages = [[]];
  if (d.more) rows.push({ time: '', lines: [say(w.more, { n: d.more })] });
  for (const r of rows) {
    if (r.lines.length > room()) { r.lines.length = room(); r.lines.push(`${r.lines.pop().slice(0, -2)}…`); }
    if (pages.at(-1).reduce((n, x) => n + x.lines.length, r.lines.length) > room()) pages.push([]);
    pages.at(-1).push(r);
  }
  return pages;
}
/** The phone writes "3:07 PM". */
const twelve = () => clock(new Date(2026, 0, 1, 13)) !== '13:00';
/** The hours of the day as a line from the top down; what is on at the same time stands side by side. */
function column(d, shown, now) {
  const hour = (t) => (t <= d.from ? 0 : t >= d.to ? 24 : new Date(t).getHours() + new Date(t).getMinutes() / 60), y0 = 62, y1 = 232;
  const from = Math.min(8, ...d.timed.map((e) => Math.floor(hour(e.start)))), to = Math.max(18, ...d.timed.map((e) => Math.ceil(hour(e.end)))), y = (h) => Math.round(y0 + ((y1 - y0) * (h - from)) / (to - from));
  const lanes = [], at = new Map();
  for (const e of d.timed) { let n = lanes.findIndex((end) => end <= e.start); if (n < 0) n = lanes.length; lanes[n] = e.end; at.set(e, n); }
  const many = lanes.length, h = hour(now), x = (n) => (many < 2 ? 88 : 82 + (n * 12) / (many - 1));
  return [
    [from, Math.round((from + to) / 2), to].map((n) => D.quiet(twelve() ? clock(new Date(2026, 0, 1, n)).replace(':00', '') : `${n}:00`, 16, y(n), 20, { room: 58 })),
    { path: [88, y0, 88, y1], line: 1, width: many < 2 ? 8 : 3 },
    d.timed.map((e) => { const a = y(hour(e.start)) + 4, b = Math.max(a + 1, y(hour(e.end)) - 5); return { path: [x(at.get(e)), a, x(at.get(e)), b], line: e.end > now && shown.includes(e) ? 15 : 4, width: many < 3 ? 8 : 3 }; }),
    !d.i && h > from && h < to && { path: [76, y(h), 100, y(h)], line: 15, width: 3 },
  ];
}
function drawDay(g, days, d, now) {
  const pages = pagesOf(d, now), head = lineOf(d), empty = !d.list.length && (d.known ? w.nothing : w.notRead);
  page = Math.min(page, pages.length - 1);
  const x = twelve() ? 256 : 232;                                          // "until 10:30 PM" is longer
  let y = trouble ? 62 + LINE : 62;
  const rows = pages[page], shapes = rows.map((r) => {
    const here = y, make = r.over ? D.quiet : D.T; y += r.lines.length * LINE;
    return [D.quiet(r.time, 108, here, 20, { room: x - 112 }), r.lines.map((l, i) => make(l, x, here + i * LINE, 20, { room: 560 - x }))];
  });
  const old = trouble && say(w.old, { t: span(Math.max(MIN, now - read.at)) }), count = pages.length > 1 ? `   ${page + 1}/${pages.length}` : '';
  put(g, empty ? [D.top(old || w.head, old ? '' : clock(now)), D.sign('calendar', head, empty)] : [
    old ? [D.top(old), D.quiet(`${head}${count}`, 108, 62, 20, { room: 452 })] : D.top(`${head}${count}`, clock(now)), column(d, rows.map((r) => r.e), now), shapes,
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
