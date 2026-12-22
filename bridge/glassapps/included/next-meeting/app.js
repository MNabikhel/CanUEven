// Next Meeting: what is next, where, and how long until then; while it runs, how much is left. One
// line said afterwards comes back before the next meeting with the same name. Without a calendar
// it shows made-up meetings, and says so.
const WORDS = {
  en: {
    title: 'Next Meeting', sample: 'SAMPLE', wait: 'Looking at your calendar...', connect: ['These meetings are made up, to show you', 'how it looks. For your own: on the', 'computer, open Connectors and add', 'your calendar.'], keysSample: 'Swipe: back',
    in: 'In {t}', soon: 'Starting now', left: 'NOW   {t} left', wrap: '{t} left: who does what, by when?', over: 'It is over.', min: '{n} min', day: '{n} days', after: 'Straight after: {e}', free: 'Then free for {t}', same: 'At the same time: {e}', read: 'Calendar last read at {t}', last: 'LAST TIME: "{s}"', noted: 'FOR NEXT TIME: "{s}"', tip: 'After it, tap and add a note. You see it before the next one.',
    keys: 'Tap: add a note   Swipe: next', keysOver: 'Tap: add a note for next time', hint: 'A note to see next time, like:\n"bring the new numbers"', deaf: 'I did not hear anything. Tap to try again.', keysDeaf: 'Tap: talk again   Swipe: back', none: 'No meetings in the next 7 days.', keysAgain: 'Tap: look again', week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), tomorrow: 'tomorrow', allDay: 'All day, {d}: {e}', today: 'today',
    samples: [['Budget with Priya', 'Room 4'], ['Design review', 'Room 4'], ['Lunch with Sam', 'Corner Café']], said: 'Tom waits for legal, I owe him dates', minutes: 'minutes', hours: 'hours', days: 'days', daysLeft: 'days left', until: 'until {t}', minLeft: 'min left', hoursLeft: 'hours left', headLast: 'LAST TIME', headNext: 'FOR NEXT TIME',
  },
  zh: {
    title: '下个会议', sample: '示例', wait: '正在看你的日历……', connect: ['这些会议是编的，只为演示。', '想看自己的：在电脑上打开 Connectors，', '添加你的日历。'], keysSample: '滑动：返回',
    in: '还有{t}', soon: '现在开始', left: '进行中   还剩{t}', wrap: '还剩{t}：谁做什么，何时完成？', over: '结束了。', min: '{n}分钟', day: '{n}天', after: '紧接着：{e}', free: '之后空闲{t}', same: '同时还有：{e}', read: '日历上次读取：{t}', last: '【上次】“{s}”', noted: '【留给下次】“{s}”', tip: '会后轻点，说一条备注。下次开会前你会看到它。',
    keys: '轻点：加备注   滑动：下一个', keysOver: '轻点：给下次加备注', hint: '下次想看到的备注，比如：\n“带上新数字”', deaf: '什么也没听到。轻点再试一次。', keysDeaf: '轻点：再说一次   滑动：返回', none: '未来7天没有会议。', keysAgain: '轻点：再看一次', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], tomorrow: '明天', allDay: '{d}全天：{e}', today: '今天',
    samples: [['和小李谈预算', '4号会议室'], ['设计评审', '4号会议室'], ['和小王吃午饭', '街角咖啡馆']], said: '老张在等法务，我欠他日期', minutes: '分钟后', hours: '小时后', days: '天后', daysLeft: '天剩余', until: '到{t}', minLeft: '分钟剩余', hoursLeft: '小时剩余', headLast: '上次', headNext: '留给下次',
  },
};
const MIN = 60000;
let w, events = [], days = [], sample = false, trouble = '', chosen = null, asked = 0, busy = false, notes = {}, loaded = false, read = 0, deaf = false;
const ms = (g) => g.now().getTime();
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
let clock = String;                        // g.time: the way the phone writes it
const zhText = (s) => /[\u4e00-\u9fff]/.test(s);
const wideText = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0);
const span = (t) => { const zhHours = (m) => `${Math.floor(m / 60)}小时${m % 60 ? `${m % 60}分钟` : ''}`, m = Math.max(1, Math.ceil(t / MIN)); return m < 60 ? say(w.min, { n: m }) : m < 48 * 60 ? zhText(w.min) ? zhHours(m) : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : say(w.day, { n: Math.round(m / 1440) }); };
/** Cut to a width: a Chinese character is as wide as two letters. */
const short = (s, n = 42) => { let out = '', wide = 0; for (const c of s) { wide += c > '\u2e7f' ? 2 : 1; if (wide > n) return `${out.slice(0, -2).trim()}...`; out += c; } return out; };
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

function samples(now) {
  const from = Math.ceil((now + 6 * MIN) / (5 * MIN)) * 5 * MIN, [a, b, c] = w.samples, make = ([title, where], start, long) => ({ title, where, start, end: start + long * MIN });
  return [make(a, from, 30), make(b, from + 30 * MIN, 45), make(c, from + 150 * MIN, 60)];
}
/** Reads the calendar. What is over stays a few minutes, so that a line can still be said about it. */
async function look(g) {
  if (busy) return;
  busy = true; asked = ms(g);
  try {
    const answer = await g.use('calendar', 'events', { days: 7, most: 40 }), all = (answer?.events ?? []).map((e) => ({ title: String(e.title || '?').trim(), where: String(e.where ?? '').trim(), start: Number(e.start), end: Number(e.end), allDay: Boolean(e.allDay) }));
    const fresh = all.filter((e) => !e.allDay), old = sample ? [] : events.filter((e) => e.end <= ms(g) && e.end > ms(g) - 10 * MIN);
    days = all.filter((e) => e.allDay); read = ms(g); events = [...old.filter((o) => !fresh.some((e) => id(e) === id(o))), ...fresh].sort((x, y) => x.start - y.start);
    sample = false; trouble = '';
  } catch (error) {
    if (error.code === 'not-connected') { if (!sample || !events.some((e) => e.start > ms(g))) { events = samples(ms(g)); days = []; } sample = true; trouble = ''; } else if (!read || sample) { trouble = error.message; events = []; sample = false; }
  } finally { busy = false; loaded = true; }
  draw(g);
}
/** The one to show when the wearer has not swiped: just over, or going on, or next. */
function current(now) {
  const live = events.filter((e) => e.start <= now + MIN && e.end > now), over = events.filter((e) => e.end <= now && e.end > now - 4 * MIN);
  return live.at(-1) ?? over.at(-1) ?? events.find((e) => e.start > now) ?? events.at(-1);
}
const T = (text, x, y, size = 22, more = {}) => ({ text: String(text), at: [x, y], size, ...more });
/** The picture, and the same screen in words: for a screen reader, and for glasses that take no pictures. */
const put = (g, { top, body, bottom }, shapes) => (g.draw ? g.draw({ shapes, bottom, words: [top, ...[body].flat()].filter((l) => l.trim()).join('\n') }) : g.show({ top, body, bottom }));
const HOUR = 60 * MIN;
/** The next twelve hours as the face of a clock: each meeting is an arc at its own time, the hand is now. */
function dial(at0, e, big, unit) {
  const now = Math.floor(at0 / MIN) * MIN;
  const cx = 130, cy = 128, r = 104, angle = (t) => { const d = new Date(t); return ((d.getHours() % 12) + d.getMinutes() / 60) * 30; }, out = [];
  for (let h = 0; h < 12; h += 1) { const a = h * 30 * Math.PI / 180, long = h % 3 ? 5 : 11; out.push({ path: [cx + Math.sin(a) * (r - 14), cy - Math.cos(a) * (r - 14), cx + Math.sin(a) * (r - 14 - long), cy - Math.cos(a) * (r - 14 - long)].map(Math.round), line: h % 3 ? 5 : 9, width: 2 }); }
  out.push({ circle: [cx, cy, r], line: 3, width: 2 });
  for (const x of [...events.filter((y) => y !== e), ...(e ? [e] : [])]) {
    if (x.end <= now || x.start > now + 11.5 * HOUR) continue;
    const from = angle(Math.max(x.start, now)), long = Math.min(345, ((Math.min(x.end, now + 11.8 * HOUR) - Math.max(x.start, now)) / HOUR) * 30), mine = x === e;
    out.push({ arc: [cx, cy, r, from + 1, from + Math.max(3, long - 1)], line: mine ? 15 : 7, width: mine ? 15 : 9, blunt: true });
  }
  const a = angle(now) * Math.PI / 180, at = (d, side = 0) => [cx + Math.sin(a) * d + Math.cos(a) * side, cy - Math.cos(a) * d + Math.sin(a) * side].map((n) => Math.round(n * 10) / 10);
  out.push({ area: [...at(r - 10), ...at(r + 14, -8), ...at(r + 14, 8)], fill: 15 });
  return [...out, T(big, cx, unit ? cy - 10 : cy, big.length > 4 ? 40 : big.length > 2 ? 58 : 92, { align: 'center', bold: true, room: 170 }), ...(unit ? [T(unit, cx, cy + 46, 20, { align: 'center', light: 10, room: 140 })] : [])];
}
/** The number that matters, large, and the small word under it. */
function hero(now, e, day) {
  const left = e.end - now, till = e.start - now;
  if (left <= 0) return ['✓', ''];
  const t = till > 0 ? till : left, m = Math.max(1, Math.ceil(t / MIN));
  if (till > 12 * HOUR) return [clock(e.start), day];
  if (till <= 0 && till > -MIN) return ['0', w.soon];
  if (m >= 48 * 60) return [`${Math.round(m / 1440)}`, till > 0 ? w.days : w.daysLeft];
  return [m < 60 ? `${m}` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, till > 0 ? (m < 60 ? w.minutes : w.hours) : m < 60 ? w.minLeft : w.hoursLeft];
}
/** What was said last time, on a card of its own: that is what this app is for. */
const quote = (head, text, y) => [{ box: [262, y, 308, 254 - y], round: 14, line: 12, width: 2, fill: 0 }, T(head, 278, y + 19, 18, { light: 9, bold: true, room: 280 }), T(text, 278, y + 58, wideText(text) > 46 ? 18 : 23, { bold: true, room: 282, lines: wideText(text) > 46 ? 3 : 2 })];
const markSample = () => (sample ? [{ box: [478, 3, 94, 26], round: 13, line: 8, width: 1, fill: 0 }, T(w.sample, 525, 17, 18, { align: 'center', light: 10, room: 88 })] : []);
function draw(g) {
  const now = ms(g), top = `${sample ? `${w.sample}   ` : ''}${w.title}   ${clock(now)}`;
  if (!loaded) return put(g, { top: w.title, body: [w.wait], bottom: '' }, [...dial(now, null, clock(now).split(' ')[0], clock(now).split(' ')[1] ?? ''), T(w.wait, 418, 128, 26, { align: 'center', light: 10, room: 290, lines: 3 })]);
  if (trouble) return put(g, { top, body: trouble, bottom: w.keysAgain }, [{ icon: 'calendar', at: [288, 60], size: 80, light: 10 }, T(trouble, 288, 178, 24, { align: 'center', bold: true, room: 540, lines: 5 })]);
  events = events.filter((e) => e.end > now - 10 * MIN);
  if (sample && !events.some((e) => e.end > now)) events = samples(now);
  if (deaf) return put(g, { top, body: [w.deaf], bottom: w.keysDeaf }, [...markSample(), { icon: 'mic', at: [288, 84], size: 72, light: 9 }, T(w.deaf, 288, 176, 28, { align: 'center', bold: true, room: 550, lines: 2 })]);
  if (chosen === 'connect' && sample) return put(g, { top, body: w.connect, bottom: w.keysSample }, [...markSample(), { icon: 'calendar', at: [96, 122], size: 130, light: 13 }, T(w.connect.join(zhText(w.sample) ? '' : ' '), 196, 128, 25, { room: 365, lines: 7, bold: true })]);
  const e = events.find((x) => id(x) === chosen) ?? current(now);
  const dayName = (t) => { const d = new Date(t), next = new Date(now); next.setDate(next.getDate() + 1); return t <= now ? w.today : d.toDateString() === next.toDateString() ? w.tomorrow : w.week[d.getDay()]; };
  const wholeDays = days.filter((d) => d.end > now).map((d) => short(say(w.allDay, { d: dayName(d.start), e: d.title })));
  if (!e) return put(g, { top, body: [w.none, ...wholeDays.slice(0, 4)], bottom: w.keysAgain }, [...dial(now, null, clock(now).split(' ')[0], clock(now).split(' ')[1] ?? ''), T(w.none, 262, 96, 30, { bold: true, room: 304, lines: 3 }), ...wholeDays.slice(0, 3).map((d, n) => T(d, 262, 168 + n * 30, 20, { light: 9, room: 304 }))]);
  // everything that overlaps this one counts as one stretch: free is only what comes after all of it
  let until = e.end, same = null;
  for (const x of events) if (x !== e && x.start < until - MIN && x.end > e.start + MIN) { if (x.end > e.end) until = Math.max(until, x.end); if (x.start < e.end - MIN) same ??= x; }
  const next = events.find((x) => x !== e && x.start >= until - MIN), key = nameKey(e.title), note = sample ? { text: w.said, on: 0 } : Object.hasOwn(notes, key) ? notes[key] : null;
  const day = dayName(e.start) === w.today || new Date(now).toDateString() === new Date(e.start).toDateString() ? '' : `${dayName(e.start)} `;
  const left = e.end - now, first = left <= 0 ? w.over : e.start > now + 12 * 60 * MIN ? `${dayName(e.start)} ${clock(e.start)}` : e.start > now ? say(w.in, { t: span(e.start - now) }) : now - e.start < MIN ? w.soon : left <= 5 * MIN ? say(w.wrap, { t: span(left) }) : say(w.left, { t: span(left) });
  // over several days: until when, with its day
  const many = e.end - e.start > 24 * HOUR, hours = many && e.start <= now ? say(w.until, { t: `${dayName(e.end)} ${clock(e.end)}` }) : `${day}${clock(e.start)} - ${many ? `${dayName(e.end)} ` : ''}${clock(e.end)}`;
  const body = [first.charAt(0).toUpperCase() + first.slice(1), short(e.title, note ? 42 : 80), ...(e.where && wideText(`${hours}, ${e.where}`) > 42 ? [hours, short(e.where, 80)] : [`${hours}${e.where ? `, ${e.where}` : ''}`])];
  // said during or just after this one: for next time; said before it: from last time
  if (note) body.push('', short(say(note.about === mark(id(e)) ? w.noted : w.last, { s: note.text }), 100));
  if (same) body.push(short(say(w.same, { e: same.title })));
  if (next && next.start < until + 12 * 60 * MIN) body.push(next.start - until < 10 * MIN ? short(say(w.after, { e: next.title })) : say(w.free, { t: span(next.start - until) }));
  if (!sample && read && now - read > 11 * MIN) body.splice(1, 0, say(w.read, { t: clock(read) }));
  if (!note && body.length < 5 && !Object.keys(notes).length) body.push(w.tip);
  body.splice(note ? 6 : 5);
  // the picture: the dial with the minutes, beside it the meeting and what was said last time
  const lines = [...(same ? [say(w.same, { e: same.title })] : []), ...(next && next.start < until + 12 * HOUR ? [next.start - until < 10 * MIN ? say(w.after, { e: next.title }) : say(w.free, { t: span(next.start - until) })] : [])];
  const today = days.find((d) => d.start <= now && d.end > now);
  if (today) { lines.push(say(w.allDay, { d: w.today, e: today.title })); if (body.length < 5) body.push(short(lines.at(-1))); }
  const wrapUp = left > 0 && left <= 5 * MIN && e.start <= now, line1 = left <= 0 ? w.over : wrapUp ? say(w.wrap, { t: span(left) }).replace(/^[^:：]*[:：]\s*/, '') : '', noteNow = note && note.about === mark(id(e));
  const head = !sample && read && now - read > 11 * MIN ? say(w.read, { t: clock(read) }) : events.length > 1 ? `${events.indexOf(e) + 1} / ${events.length}` : '';
  // from the top down: the name, the time, the whole place on lines of its own; what follows only where there is room for it
  const wide = wideText(e.title), size = wide > 34 || (note && wide > 18 && e.where) ? 24 : 30, titled = Math.min(2, Math.ceil(wide * size * 0.56 / 300)) * size * 1.22, placed = e.where ? Math.min(2, Math.ceil(wideText(e.where) * 11.4 / 300)) * 25 : 0;
  const from = 30, at = from + titled + 14, under = at + 14 + placed;
  const picture = [...dial(now, e, ...hero(now, e, dayName(e.start))), ...markSample(), T(head, 262, 17, 18, { light: 7, room: 200 }), T(e.title, 262, from + titled / 2, size, { bold: true, room: 308, lines: 2 }), T(hours, 262, at, 21, { light: 13, room: 308 }), ...(placed ? [T(e.where, 262, at + 14 + placed / 2, 20, { light: 11, room: 308, lines: 2 })] : [])];
  const more = [...(line1 ? [line1] : []), ...lines, ...(note || Object.keys(notes).length ? [] : [w.tip])], end = note ? 150 : 250;
  let y = under + 6;
  for (const l of more) {
    const s = l === w.tip || note ? 18 : 20, rows = Math.min(2, Math.ceil(wideText(l) * s * 0.55 / 300)), high = rows * s * 1.22 + 6;
    if (y + high > end) break;
    picture.push(T(l, 262, y + high / 2, s, { light: l === line1 ? 14 : 8, room: 308, lines: rows })); y += high;
  }
  if (note) picture.push(...quote(noteNow ? w.headNext : w.headLast, `"${note.text}"`, Math.max(150, Math.min(170, Math.round(under + 5)))));
  return put(g, { top: events.length > 1 ? `${top}   ${events.indexOf(e) + 1}/${events.length}` : top, body, bottom: left <= 0 ? w.keysOver : w.keys }, picture);
}
function move(g, by) {
  if (deaf) { deaf = false; return draw(g); }
  const now = ms(g), list = [...events.map(id), ...(sample ? ['connect'] : [])], here = chosen && list.includes(chosen) ? chosen : id(current(now) ?? { start: 0, title: '' });
  const to = list[Math.max(0, Math.min(list.length - 1, list.indexOf(here) + by))];
  chosen = events.length && to === id(current(now)) ? null : to ?? null;   // back on the present one: follow the clock again
  draw(g);
}

app({
  start(g) { w = g.lang === 'en' ? WORDS.en : WORDS.zh; notes = g.load('notes', {}); clock = (t) => g.time(t); draw(g); return look(g); },
  async tap(g) {
    if (busy) return;
    if (trouble || !events.length) return look(g);
    if (chosen === 'connect') { chosen = null; return look(g); }
    const e = events.find((x) => id(x) === chosen) ?? current(ms(g));
    busy = true;
    let text = '';
    try { text = String(await g.listen(w.hint) ?? '').trim().slice(0, 160); } finally { busy = false; }
    deaf = !text;
    if (text && sample) w = { ...w, said: text };                          // to try it out: a made-up meeting is not written down
    else if (text) {
      if (/^(forget (it|that)|delete (it|that)|忘掉|删掉|刪掉)[.。!]?$/i.test(text)) delete notes[nameKey(e.title)]; else notes[nameKey(e.title)] = { text: text.replace(/[.。]$/, ''), on: ms(g), about: mark(id(e)) };
      const newest = Object.entries(notes).sort((a, b) => b[1].on - a[1].on).slice(0, 60);
      notes = Object.fromEntries(newest); g.save('notes', notes);
    }
    draw(g);
  },
  up(g) { if (!busy) move(g, -1); },
  down(g) { if (!busy) move(g, 1); },
  tick(g) { if (busy) return undefined; if (loaded && !trouble && ms(g) - asked > 5 * MIN) return look(g); return draw(g); },
});
