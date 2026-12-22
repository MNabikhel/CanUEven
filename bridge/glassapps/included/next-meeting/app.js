// Next Meeting: what is next, where, and how long until then; while it runs, how much is left. One
// line said afterwards comes back before the next meeting with the same name. Without a calendar
// it shows made-up meetings, and says so.
const WORDS = {
  en: {
    title: 'Next Meeting', sample: 'SAMPLE', wait: 'Looking at your calendar...', connect: ['These meetings are made up, to show you', 'how it looks. For your own: on the', 'computer, open Connectors and add', 'your calendar.'], keysSample: 'Swipe: back',
    in: 'In {t}', soon: 'Starting now', left: 'NOW   {t} left', wrap: '{t} left: who does what, by when?', over: 'It is over.', min: '{n} min', day: '{n} days', after: 'Straight after: {e}', free: 'Then free for {t}', same: 'At the same time: {e}', read: 'Calendar last read at {t}', last: 'LAST TIME: "{s}"', noted: 'FOR NEXT TIME: "{s}"', tip: 'Say one line after it: you see it next time.',
    keys: 'Swipe: next   Tap: a line for next time', keysOver: 'Tap: say one line for next time', hint: 'One line to see next time', none: 'No meetings in the next 7 days.', keysAgain: 'Tap: look again', week: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), tomorrow: 'tomorrow', allDay: 'All day, {d}: {e}', today: 'today',
    samples: [['Budget with Priya', 'Room 4'], ['Design review', 'Room 4'], ['Lunch with Sam', 'Corner Café']], said: 'Tom waits for legal, I owe him dates',
  },
  zh: {
    title: '下个会议', sample: '示例', wait: '正在看你的日历……', connect: ['这些会议是编的，只为演示。', '想看自己的：在电脑上打开“连接”，', '添加你的日历。'], keysSample: '滑动：返回',
    in: '还有{t}', soon: '现在开始', left: '进行中   还剩{t}', wrap: '还剩{t}：谁做什么，何时完成？', over: '结束了。', min: '{n}分钟', day: '{n}天', after: '紧接着：{e}', free: '之后空闲{t}', same: '同时还有：{e}', read: '日历上次读取：{t}', last: '【上次】“{s}”', noted: '【留给下次】“{s}”', tip: '结束后说一句，下次开会前会看到。',
    keys: '滑动：下一个   点一下：给下次留一句', keysOver: '点一下：给下次留一句话', hint: '下次想看到的一句话', none: '未来7天没有会议。', keysAgain: '点一下：再看一次', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], tomorrow: '明天', allDay: '{d}全天：{e}', today: '今天',
    samples: [['和小李谈预算', '4号会议室'], ['设计评审', '4号会议室'], ['和小王吃午饭', '街角咖啡馆']], said: '老张在等法务，我欠他日期',
  },
};
const MIN = 60000;
let w, events = [], days = [], sample = false, trouble = '', chosen = null, asked = 0, busy = false, notes = {}, loaded = false, read = 0;
const ms = (g) => g.now().getTime();
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const clock = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const span = (t) => { const m = Math.max(1, Math.ceil(t / MIN)); return m < 60 ? say(w.min, { n: m }) : m < 48 * 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : say(w.day, { n: Math.round(m / 1440) }); };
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
function draw(g) {
  const now = ms(g), top = `${sample ? `${w.sample}   ` : ''}${w.title}   ${clock(now)}`;
  if (!loaded) return g.show({ top: w.title, body: ['', w.wait] });
  if (trouble) return g.show({ top, body: trouble, bottom: w.keysAgain });
  events = events.filter((e) => e.end > now - 10 * MIN);
  if (sample && !events.some((e) => e.end > now)) events = samples(now);
  if (chosen === 'connect' && sample) return g.show({ top, body: w.connect, bottom: w.keysSample });
  const e = events.find((x) => id(x) === chosen) ?? current(now);
  const dayName = (t) => { const d = new Date(t), next = new Date(now); next.setDate(next.getDate() + 1); return t <= now ? w.today : d.toDateString() === next.toDateString() ? w.tomorrow : w.week[d.getDay()]; };
  const wholeDays = days.filter((d) => d.end > now).map((d) => short(say(w.allDay, { d: dayName(d.start), e: d.title })));
  if (!e) return g.show({ top, body: [w.none, ...wholeDays.slice(0, 4)], bottom: w.keysAgain });
  // everything that overlaps this one counts as one stretch: free is only what comes after all of it
  let until = e.end, same = null;
  for (const x of events) if (x !== e && x.start < until - MIN && x.end > e.start + MIN) { if (x.end > e.end) until = Math.max(until, x.end); if (x.start < e.end - MIN) same ??= x; }
  const next = events.find((x) => x !== e && x.start >= until - MIN), key = nameKey(e.title), note = sample ? { text: w.said, on: 0 } : Object.hasOwn(notes, key) ? notes[key] : null;
  const day = dayName(e.start) === w.today || new Date(now).toDateString() === new Date(e.start).toDateString() ? '' : `${dayName(e.start)} `;
  const left = e.end - now, first = left <= 0 ? w.over : e.start > now + 12 * 60 * MIN ? `${dayName(e.start)} ${clock(e.start)}` : e.start > now ? say(w.in, { t: span(e.start - now) }) : now - e.start < MIN ? w.soon : left <= 5 * MIN ? say(w.wrap, { t: span(left) }) : say(w.left, { t: span(left) });
  const body = [first.charAt(0).toUpperCase() + first.slice(1), short(e.title, note ? 42 : 80), `${day}${clock(e.start)} - ${clock(e.end)}${e.where ? `, ${short(e.where, day ? 18 : 28)}` : ''}`];
  // said during or just after this one: for next time; said before it: from last time
  if (note) body.push('', short(say(note.about === mark(id(e)) ? w.noted : w.last, { s: note.text }), 74));
  if (same) body.push(short(say(w.same, { e: same.title })));
  if (next && next.start < until + 12 * 60 * MIN) body.push(next.start - until < 10 * MIN ? short(say(w.after, { e: next.title })) : say(w.free, { t: span(next.start - until) }));
  if (!sample && read && now - read > 11 * MIN) body.splice(1, 0, say(w.read, { t: clock(read) }));
  if (!note && body.length < 5 && !Object.keys(notes).length) body.push(w.tip);
  body.splice(note ? 6 : 5);
  g.show({ top: events.length > 1 ? `${top}   ${events.indexOf(e) + 1}/${events.length}` : top, body, bottom: left <= 0 ? w.keysOver : w.keys });
}
function move(g, by) {
  const now = ms(g), list = [...events.map(id), ...(sample ? ['connect'] : [])], here = chosen && list.includes(chosen) ? chosen : id(current(now) ?? { start: 0, title: '' });
  const to = list[Math.max(0, Math.min(list.length - 1, list.indexOf(here) + by))];
  chosen = events.length && to === id(current(now)) ? null : to ?? null;   // back on the present one: follow the clock again
  draw(g);
}

app({
  start(g) { w = g.lang === 'en' ? WORDS.en : WORDS.zh; notes = g.load('notes', {}); draw(g); return look(g); },
  async tap(g) {
    if (busy) return;
    if (trouble || !events.length) return look(g);
    if (chosen === 'connect') { chosen = null; return look(g); }
    const e = events.find((x) => id(x) === chosen) ?? current(ms(g));
    busy = true;
    let text = '';
    try { text = String(await g.listen(w.hint) ?? '').trim().slice(0, 160); } finally { busy = false; }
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
