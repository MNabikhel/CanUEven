// Next Meeting: what is next, where, and how long until then; while it runs, how much is left. One
// line said afterwards comes back before the next meeting with the same name. What it saw of today
// stays on the first screen of the glasses, each meeting until it starts.
const WORDS = {
  en: {
    title: 'Next Meeting', head: 'Next meeting', wait: 'Looking at your calendar...', missing: ['No calendar connected yet', 'On the computer, open Connectors in CanUEven and add your calendar.'], stillMissing: 'Still no calendar',
    in: 'In {t}', soon: 'Starting now', left: 'NOW   {t} left', wrap: '{t} left: who does what, by when?', over: 'It is over.', min: '{n} min', day: '{n} days', after: 'Straight after: {e}', free: 'Then free for {t}', same: 'At the same time: {e}', read: 'Calendar last read at {t}', last: 'LAST TIME: "{s}"', noted: 'FOR NEXT TIME: "{s}"',
    keys: 'Tap: add a note', keysAfter: 'Tap: note on {e}', keysMove: '   Swipe: next', hint: 'A note to see next time, like:\n"bring the new numbers"', hintNow: 'A note for this meeting, like:\n"bring the new numbers"', hintGone: '\nor "delete it"', about: '{e}, for next time', keysKeep: 'Tap: keep   Swipe: say it again', delete: '{e}: delete this note?', keysDelete: 'Tap: delete   Swipe: leave it', noNote: 'There is no note on this meeting yet.', deaf: 'I did not hear anything. Tap to try again.', keysDeaf: 'Tap: talk again   Swipe: back', none: 'No meetings in the next 7 days.', keysAgain: 'Tap: look again', week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), tomorrow: 'tomorrow', allDay: 'All day, {d}: {e}', today: 'today',
    minutes: 'min to go', hours: 'to go', days: 'days', daysLeft: 'days left', until: 'until {t}', minLeft: 'min left', hoursLeft: 'left', long: '{h} h', both: '{h} h {m}', comma: ', ', headLast: 'Last time: {s}', headNext: 'Next time: {s}',
    mine: 'YOUR NOTE: "{s}"', headMine: 'Your note: {s}', headAhead: 'NEXT MEETING', kept: 'Noted for your next meeting', where: 'It waits in Next Meeting.', seen: 'You see it just before {t}.', yours: 'For your next meeting', noneYet: 'No note for your next meeting', unread: 'Open Next Meeting for that: it has to look at your calendar.', full: 'No more room in this note',
  },
  zh: {
    title: '下个会议', head: '下个会议', wait: '正在看你的日历……', missing: ['还没有连接日历', '请在电脑上打开 CanUEven 的“连接”，添加你的日历。'], stillMissing: '还是没有日历',
    in: '还有{t}', soon: '现在开始', left: '进行中   还剩{t}', wrap: '还剩{t}：谁做什么，何时完成？', over: '结束了。', min: '{n}分钟', day: '{n}天', after: '紧接着：{e}', free: '之后空闲{t}', same: '同时还有：{e}', read: '日历上次读取：{t}', last: '【上次】“{s}”', noted: '【留给下次】“{s}”',
    keys: '轻点：记一句', keysAfter: '轻点：给“{e}”记一句', keysMove: '   滑动：下一个', hint: '下次想看到的话，比如：\n“带上新数字”', hintNow: '给这个会议记一句，比如：\n“带上新数字”', hintGone: '\n或者“删掉”', about: '{e}，留给下次', keysKeep: '轻点：保存   滑动：重说', delete: '{e}：删掉这一句？', keysDelete: '轻点：删掉   滑动：留着', noNote: '这个会议还没有记录。', deaf: '什么也没听到。轻点再试一次。', keysDeaf: '轻点：再说一次   滑动：返回', none: '未来7天没有会议。', keysAgain: '轻点：再看一次', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], tomorrow: '明天', allDay: '{d}全天：{e}', today: '今天',
    minutes: '分钟后', hours: '后开始', days: '天后', daysLeft: '天剩余', until: '到{t}', minLeft: '分钟剩余', hoursLeft: '剩余', long: '{h}小时', both: '{h}小时{m}分', comma: '，', headLast: '上次：{s}', headNext: '留给下次：{s}',
    mine: '【你记的】“{s}”', headMine: '你记的：{s}', headAhead: '下个会议', kept: '给下个会议记下了', where: '打开“下个会议”就能看到。', seen: '{t}开始前会显示给你。', yours: '下个会议', noneYet: '下个会议还没有记过话', unread: '请打开“下个会议”：要先看你的日历。', full: '这一句放不下更多了',
  },
};
const MIN = 60000, AFTER = 10 * MIN, SHOWN = 5000, BEFORE = 2 * MIN;
let w, events = [], days = [], missing = '', trouble = '', chosen = null, asked = 0, busy = false, notes = {}, loaded = false, read = 0, deaf = '', pending = null, back = 0, looked = '', waits = null;
// missing: there is no calendar, and what to say about it; chosen: the meeting swiped to; looked: the present one, once the wearer has swiped back to it: the tap is for it then;
// pending: { e, text, gone } heard, and not yet kept (gone: to be deleted); back: when to go from the meeting with the new note to the present one;
// waits: the reminders that are set
const ms = (g) => g.now().getTime();
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
let clock = String;                        // g.time: the way the phone writes it
const wideText = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
/** "2 h 30": a colon is only for a time of day. */
const hoursOf = (m) => say(m % 60 ? w.both : w.long, { h: Math.floor(m / 60), m: w.both.includes('分') ? m % 60 : String(m % 60).padStart(2, '0') });
const span = (t) => { const m = Math.max(1, Math.ceil(t / MIN)); return m < 60 ? say(w.min, { n: m }) : m < 48 * 60 ? hoursOf(m) : say(w.day, { n: Math.round(m / 1440) }); };
/** Cut to a width: a Chinese character is as wide as two letters. */
const short = (s, n = 42) => { let out = '', wide = 0; for (const c of s) { wide += c > '\u2e7f' ? 2 : 1; if (wide > n) return `${out.slice(0, -2).trim()}...`; out += c; } return out; };
/** The start of a name, as long as a line has room, counted in letters of the glasses' own font. */
const fitting = (s, room) => { const wide = (t) => [...t].reduce((n, c) => n + (c > '\u2e7f' ? 1.7 : /[mwMW%&@]/.test(c) ? 1.35 : c > '\u024f' ? 1.4 : /[ iljIt.,;:'!()]/.test(c) ? 0.55 : 1), 0); if (wide(s) <= room) return s; const out = [...s]; while (out.length > 1 && wide(out.join('')) + 1.5 > room) out.pop(); return `${out.join('').trim()}...`; };
/** A number for a text. What comes from the calendar is not written down: a line is kept under the number of its meeting's name. */
function mark(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of text) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/** "Budget with Priya (3)" and "budget with Priya" are the same meeting, again. */
const nameKey = (title) => mark(title.toLowerCase().replace(/[\d\s().,:;#/_-]+/g, ' ').trim() || title);
const id = (e) => `${e.start} ${e.title}`;

/** What was said about meetings of this name, the newest first. Earlier versions kept one, not a list. */
const notesOf = (e) => (Object.hasOwn(notes, nameKey(e.title)) ? [notes[nameKey(e.title)]].flat() : []);
/** The meetings of today that are still to come, for the first screen of the glasses: each until it starts, then the next. */
function leave(g) {
  const now = ms(g), today = new Date(now).toDateString(), lines = [];
  for (const e of events) if (e.start > (lines.at(-1)?.until ?? now) && new Date(e.start).toDateString() === today && lines.length < 12) { const at = `${w.comma}${clock(e.start)}`; lines.push({ text: `${fitting(e.title, 39 - wideText(at))}${at}`, until: e.start }); }
  const [first, ...then] = lines; if (first) g.home(first.text, first.until, then); else g.home(null);
}
const since = (from, now) => { const d = new Date(from), two = (n) => String(n).padStart(2, '0'); return { from: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`, days: d.getDate() === new Date(now).getDate() ? 7 : 8, most: 40 }; };
/** The meeting a line was said ahead for has begun, and is not among those that go on: the line stays with that name, and is for no other. */
function past(g, now, live = []) {
  const ahead = g.load('ahead', null), [start, name] = (ahead && g.load('soon', []).find(([t]) => t > ahead.on)) || [];
  if (!start || start > now || live.some((x) => x.start === start)) return;
  notes = { ...notes, [name]: [{ text: ahead.text, on: ahead.on }, ...(Object.hasOwn(notes, name) ? [notes[name]].flat() : [])].slice(0, 2) }; g.save('notes', notes); g.save('ahead', null);
}
/** A line said ahead, with the app closed, belongs to the first meeting after that moment. Of what is to come only the starts and the numbers of the names are kept. */
function arrive(g) {
  const now = ms(g); past(g, now, events.filter((x) => x.end > now));
  const ahead = g.load('ahead', null), e = ahead && events.find((x) => x.start > ahead.on && x.end > now);
  if (e) { notes = { ...notes, [nameKey(e.title)]: [{ text: ahead.text, on: ahead.on, for: mark(id(e)), at: e.start }, ...notesOf(e)].slice(0, 2) }; g.save('notes', notes); g.save('ahead', null); }
  // a meeting that was moved is still that one: its line goes along to where it lies now. Another of that name, which was there
  // before the move, is not it: then the line stays with the name
  const known = g.load('soon', []), stood = (x) => known.some(([start, name]) => start === x.start && name === nameKey(x.title));
  const there = new Set(events.map((x) => mark(id(x)))), moved = (name, n) => { const to = n?.for && n.at > now && !there.has(n.for) && events.filter((x) => x.start > now && nameKey(x.title) === name && !stood(x)).sort((a, b) => Math.abs(a.start - n.at) - Math.abs(b.start - n.at))[0]; return to ? { ...n, for: mark(id(to)), at: to.start } : n; };
  const was = JSON.stringify(notes); notes = Object.fromEntries(Object.entries(notes).map(([name, list]) => [name, [list].flat().map((n) => moved(name, n))])); if (JSON.stringify(notes) !== was) g.save('notes', notes);
  g.save('soon', events.filter((x) => x.start > now).slice(0, 40).map((x) => [x.start, nameKey(x.title)])); remind(g);
}
/** What was said for a meeting comes up by itself just before it: only the wearer's own words, never the name of the meeting. */
function remind(g) {
  const all = new Map(), now = ms(g);
  for (const e of events) { const mine = notesOf(e).filter((n) => n.for === mark(id(e))).map((n) => n.text), at = e.start - BEFORE; if (mine.length && at > now) all.set(at, [...(all.get(at) ?? []), ...mine]); }
  const list = [...all].slice(0, 10).map(([at, texts]) => [at, short(texts.join('; '), 118)]);
  if (JSON.stringify(list) === waits) return;
  try { g.remind(null); for (const [at, text] of list) g.remind(at, text); waits = JSON.stringify(list); } catch { /* it still stands beside the meeting */ }
}
/** Reads the calendar, from ten minutes ago: a line can still be said about what has just ended. */
async function look(g) {
  if (busy) return;
  busy = true; asked = ms(g);
  try {
    const answer = await g.use('calendar', 'events', since(ms(g) - AFTER, ms(g))), all = (answer?.events ?? []).map((e) => ({ title: String(e.title || '?').trim(), where: String(e.where ?? '').trim(), start: Number(e.start), end: Number(e.end), allDay: Boolean(e.allDay) }));
    const fresh = all.filter((e) => !e.allDay), old = events.filter((e) => e.end <= ms(g) && e.end > ms(g) - AFTER);
    days = all.filter((e) => e.allDay); read = ms(g); events = [...old.filter((o) => !fresh.some((e) => id(e) === id(o))), ...fresh].sort((x, y) => x.start - y.start);
    missing = trouble = ''; leave(g); arrive(g);
  } catch (error) {
    if (error.code === 'not-connected') { missing = missing ? w.stillMissing : w.missing[0]; trouble = ''; events = []; days = []; read = 0; pending = null; g.home(null); } else if (!read) { trouble = error.message; events = []; missing = ''; }
  } finally { busy = false; loaded = true; }
  draw(g);
}
/** The one to show when the wearer has not swiped: just over, or going on, or next. */
function current(now) {
  const live = events.filter((e) => e.start <= now + MIN && e.end > now), over = events.filter((e) => e.end <= now && e.end > now - 4 * MIN);
  return live.at(-1) ?? over.at(-1) ?? events.find((e) => e.start > now) ?? events.at(-1);
}
/** The meeting a tap says something about: the one swiped to; else, for ten minutes, the one that has just ended; else the present one. */
function about(now) {
  const here = current(now), own = events.find((e) => id(e) === chosen) ?? (here && looked === id(here) ? here : null);
  return own ?? events.filter((e) => e.end <= now && e.end > now - AFTER).sort((a, b) => b.end - a.end)[0] ?? here;
}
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
/** The picture, and the same screen in words: for a screen reader, and for glasses that take no pictures. */
const put = (g, { top, body, bottom }, shapes) => (g.draw ? g.draw({ shapes, bottom, words: [top, ...[body].flat()].filter((l) => l.trim()).join('\n') }) : g.show({ top, body, bottom }));
const HOUR = 60 * MIN;
/** The number that matters, large, and the small word under it. */
function hero(now, e, day) {
  const left = e.end - now, till = e.start - now;
  if (left <= 0) return ['✓', ''];
  const t = till > 0 ? till : left, m = Math.max(1, Math.ceil(t / MIN));
  if (till > 12 * HOUR) return [clock(e.start), day];
  if (till <= 0 && till > -MIN) return ['0', w.soon];
  if (m >= 48 * 60) return [`${Math.round(m / 1440)}`, till > 0 ? w.days : w.daysLeft];
  return [m < 60 ? `${m}` : hoursOf(m), till > 0 ? (m < 60 ? w.minutes : w.hours) : m < 60 ? w.minLeft : w.hoursLeft];
}
function draw(g) {
  const now = ms(g), top = `${w.title}   ${clock(now)}`;
  if (!loaded) return put(g, { top: w.title, body: [w.wait], bottom: '' }, [...D.top(w.head), ...D.sign('calendar', w.wait)]);
  if (trouble) return put(g, { top, body: trouble, bottom: w.keysAgain }, [...D.top(w.head, clock(now)), ...D.sign('calendar', trouble)]);
  if (missing) return put(g, { top: missing, body: w.missing[1], bottom: w.keysAgain }, [...D.top(w.head), ...D.sign('calendar', missing, w.missing[1])]);
  if (pending) {
    const { e, text, gone } = pending, head = say(gone ? w.delete : e.start > now ? '{e}' : w.about, { e: fitting(e.title, 30) }), said = D.fit(`"${text}"`, 544, [[36, 4], [24, 6], [20, 7]]);
    return put(g, { top: head, body: `"${short(text, 250)}"`, bottom: gone ? w.keysDelete : w.keysKeep }, [...D.top(head), D.T(`"${text}"`, 16, 62 + (said.rows * said.size * 1.22) / 2, said.size, { bold: true, room: 544, lines: said.lines })]);
  }
  events = events.filter((e) => e.end > now - AFTER);
  if (back && now >= back) { back = 0; chosen = null; }
  if (deaf) return put(g, { top, body: [deaf], bottom: w.keysDeaf }, [...D.top(w.head, clock(now)), ...D.sign(deaf === w.deaf ? 'mic' : 'speech', deaf)]);
  const e = events.find((x) => id(x) === chosen) ?? current(now);
  const dayName = (t) => { const d = new Date(t), next = new Date(now); next.setDate(next.getDate() + 1); return t <= now ? w.today : d.toDateString() === next.toDateString() ? w.tomorrow : w.week[d.getDay()]; };
  const wholeDays = days.filter((d) => d.end > now).map((d) => short(say(w.allDay, { d: dayName(d.start), e: d.title })));
  if (!e) return put(g, { top, body: [w.none, ...wholeDays.slice(0, 4)], bottom: w.keysAgain }, [...D.top(w.head, clock(now)), ...D.sign('calendar', w.none, wholeDays.slice(0, 3).join('   '))]);
  // everything that overlaps this one counts as one stretch: free is only what comes after all of it
  let until = e.end, same = null;
  for (const x of events) if (x !== e && x.start < until - MIN && x.end > e.start + MIN) { if (x.end > e.end) until = Math.max(until, x.end); if (x.start < e.end - MIN) same ??= x; }
  const next = events.find((x) => x !== e && x.start >= until - MIN), [note, before] = notesOf(e);
  const day = dayName(e.start) === w.today || new Date(now).toDateString() === new Date(e.start).toDateString() ? '' : `${dayName(e.start)} `;
  const left = e.end - now, first = left <= 0 ? w.over : e.start > now + 12 * 60 * MIN ? `${dayName(e.start)} ${clock(e.start)}` : e.start > now ? say(w.in, { t: span(e.start - now) }) : now - e.start < MIN ? w.soon : left <= 5 * MIN ? say(w.wrap, { t: span(left) }) : say(w.left, { t: span(left) });
  // over several days: until when, with its day
  const many = e.end - e.start > 24 * HOUR, hours = many && e.start <= now ? say(w.until, { t: `${dayName(e.end)} ${clock(e.end)}` }) : `${day}${clock(e.start)} - ${many ? `${dayName(e.end)} ` : ''}${clock(e.end)}`;
  const body = [first.charAt(0).toUpperCase() + first.slice(1), short(e.title, note ? 42 : 80), ...(e.where && wideText(`${hours}, ${e.where}`) > 42 ? [hours, short(e.where, 80)] : [`${hours}${e.where ? `, ${e.where}` : ''}`])];
  // said during or just after this one: for next time; said before it: from last time
  if (note) body.push('', short(say(note.for === mark(id(e)) ? w.mine : note.about === mark(id(e)) ? w.noted : w.last, { s: note.text }), before ? 84 : 100), ...(before ? [short(`"${before.text}"`, 42)] : []));
  if (same) body.push(short(say(w.same, { e: same.title })));
  if (next && next.start < until + 12 * 60 * MIN) body.push(next.start - until < 10 * MIN ? short(say(w.after, { e: next.title })) : say(w.free, { t: span(next.start - until) }));
  if (read && now - read > 11 * MIN) body.splice(1, 0, say(w.read, { t: clock(read) }));
  body.splice(note ? 6 : 5);
  // the picture: the last hour before it, or how much is left of it, as a ring; beside it the meeting, and one quiet line of what was said last time
  const lines = [...(same ? [say(w.same, { e: same.title })] : []), ...(next && next.start < until + 12 * HOUR ? [next.start - until < 10 * MIN ? say(w.after, { e: next.title }) : say(w.free, { t: span(next.start - until) })] : [])];
  const today = days.find((d) => d.start <= now && d.end > now);
  if (today) { lines.push(say(w.allDay, { d: w.today, e: today.title })); if (body.length < 5) body.push(short(lines.at(-1))); }
  const wrapUp = left > 0 && left <= 5 * MIN && e.start <= now, line1 = left <= 0 ? w.over : wrapUp ? say(w.wrap, { t: span(left) }).replace(/^[^:：]*[:：]\s*/, '') : '', noteNow = note && note.about === mark(id(e));
  const head = read && now - read > 11 * MIN ? say(w.read, { t: clock(read) }) : `${w.head}${events.length > 1 ? `   ${events.indexOf(e) + 1}/${events.length}` : ''}`;
  const [number, unit] = hero(now, e, dayName(e.start)), minutes = Math.ceil(Math.abs(e.start - now) / MIN), share = left <= 0 ? 1 : e.start > now ? (e.start > now + 12 * HOUR ? 0 : minutes / 60) : Math.ceil(left / MIN) / Math.ceil((e.end - e.start) / MIN);
  const picture = [...D.top(head, clock(now)), ...D.ring(share), ...(left <= 0 ? [{ icon: 'check', at: [108, 138], size: 88, width: 6 }] : D.middle(number, unit)),
    ...D.beside(e.title, [line1 && { text: line1, lit: true }, hours, e.where, note && { text: say(note.for === mark(id(e)) ? w.headMine : noteNow ? w.headNext : w.headLast, { s: note.text }), most: 3 }, before && { text: `"${before.text}"` }, ...lines])];
  return put(g, { top: events.length > 1 ? `${top}   ${events.indexOf(e) + 1}/${events.length}` : top, body, bottom: keysFor(now) }, picture);
}
/** What a tap does now: for ten minutes it names the meeting that has just ended. */
function keysFor(now) {
  const e = about(now), move_ = events.length > 1 ? w.keysMove : '';
  return (e.end <= now ? say(w.keysAfter, { e: fitting(e.title, 44 - wideText(say(w.keysAfter, { e: '' }) + move_) - (w.comma === '，' ? 1 : 0)) }) : w.keys) + move_;
}
function move(g, by) {
  if (deaf) { deaf = ''; return draw(g); }
  back = 0;
  const now = ms(g), list = events.map(id), here = chosen && list.includes(chosen) ? chosen : id(current(now) ?? { start: 0, title: '' });
  const to = list[Math.max(0, Math.min(list.length - 1, list.indexOf(here) + by))];
  chosen = events.length && to === id(current(now)) ? null : to ?? null;   // back on the present one: follow the clock again
  looked = to ?? '';
  return draw(g);
}
/** Asks for a line about a meeting, and shows it before it is kept. */
async function hear(g, e) {
  const [last] = notesOf(e); let text = '', failed = null;
  busy = true;
  try { text = String(await g.listen((e.start > ms(g) ? w.hintNow : w.hint) + (last ? w.hintGone : '')) ?? '').trim().replace(/[.。]$/, '').slice(0, 160); } catch (error) { failed = error; } finally { busy = false; }
  if (failed && !pending) throw failed;
  if (!text) deaf = pending ? '' : w.deaf;                                 // what was heard before is still there
  else if (/^((forget|delete|remove|erase)( (it|that|(this|the|that) note))?|(把(它|这一?句|這一?句))?(忘掉|删掉|刪掉|删除|刪除)(它|这一?句|這一?句)?)[!！]?$/i.test(text)) { pending = last ? { e, text: last.text, gone: true } : null; deaf = last ? '' : w.noNote; } else { pending = { e, text }; deaf = ''; }
  return draw(g);
}
/** A swipe on what was heard: say it again, or leave the note that was to be deleted. */
function again(g) { if (!pending.gone) return hear(g, pending.e); pending = null; return draw(g); }
/** The tap on what was heard: at most two for each name, and the sixty newest names. */
function settle(g) {
  const { e, text, gone } = pending, now = ms(g), had = notesOf(e), list = gone ? had.slice(1) : [{ text, on: now, [e.start > now ? 'for' : 'about']: mark(id(e)), ...(e.start > now ? { at: e.start } : {}) }, ...had].slice(0, 2);
  pending = null; notes = { ...notes, [nameKey(e.title)]: list };
  notes = Object.fromEntries(Object.entries(notes).filter(([, n]) => [n].flat().length).sort((a, b) => [b[1]].flat()[0].on - [a[1]].flat()[0].on).slice(0, 60)); g.save('notes', notes); remind(g);
  if (events.some((x) => id(x) === id(e)) && id(e) !== id(current(now))) { chosen = id(e); back = now + SHOWN; }      // where it lies now is seen for a moment
  return draw(g);
}

/** Said while the app is closed: the calendar cannot be asked then. */
function answer(g, found) {
  const now = ms(g); past(g, now);
  const ahead = g.load('ahead', null), zh = w.comma === '，', end = zh ? '' : '.', q = (s) => (zh ? `“${s}”` : `"${s}"`);
  const tell = (head, text, small = '') => {
    const said = D.fit(text, 544, [[36, 3], [24, 5], [20, 6]]);
    g.draw({ shapes: [...D.top(head), D.T(text, 16, Math.round(56 + (said.rows * said.size * 1.22) / 2), said.size, { bold: true, room: 544, lines: said.lines }), ...(small ? [D.quiet(small, 16, 236, 20, { room: 544 })] : [])], words: [head, text, small].filter(Boolean).join('\n') });
    return `${head}${zh ? '：' : ': '}${text}`;
  };
  const next = g.load('soon', []).find(([start]) => start > now), day = next && new Date(next[0]).toDateString() !== new Date(now).toDateString() ? `${w.week[new Date(next[0]).getDay()]} ` : '';
  const only = (text) => { g.draw({ shapes: [...D.top(w.head), ...D.sign('speech', text)], words: text }); return text; };
  if (!found.ask) {
    const text = [ahead?.text, found.text.trim()].filter(Boolean).join('; ');
    if ([...text].length > 160) return only(w.full);
    // a minute before the reminder of a line that was said in the app: two within a minute would take each other's place
    const at = (next?.[0] ?? 0) - BEFORE - MIN, seen = at > now; if (seen) g.remind(at, short(text, 118));
    g.save('ahead', { text, on: now }); return tell(w.kept, q(text), seen ? say(w.seen, { t: `${day}${clock(next[0])}` }) : w.where);
  }
  if (ahead) return tell(w.yours, q(ahead.text), w.where);
  const [note] = next && Object.hasOwn(notes, next[1]) ? [notes[next[1]]].flat() : [];
  if (note) return tell(`${w.yours}${w.comma}${day}${clock(next[0])}`, q(note.text));
  return only(next || !Object.keys(notes).length ? w.noneYet + end : w.unread);
}

app({
  said(g, words, found) { w = g.lang === 'en' ? WORDS.en : WORDS.zh; notes = g.load('notes', {}); clock = (t) => g.time(t); return answer(g, found); },
  start(g) { w = g.lang === 'en' ? WORDS.en : WORDS.zh; notes = g.load('notes', {}); clock = (t) => g.time(t); draw(g); return look(g); },
  tap(g) {
    if (busy) return undefined;
    if (pending) return settle(g);
    if (trouble || missing || !events.length) return look(g);
    return hear(g, about(ms(g)));
  },
  up(g) { return busy ? undefined : pending ? again(g) : move(g, -1); },
  down(g) { return busy ? undefined : pending ? again(g) : move(g, 1); },
  tick(g) { if (busy) return undefined; if (loaded && !trouble && !missing && ms(g) - asked > 5 * MIN) return look(g); return draw(g); },
});
