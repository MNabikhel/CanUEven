// Work Time: a bar for each project, as long as the time you gave it today. The large line is the project the clock is
// for: bright while it counts, quiet while it stands still. A swipe down hands the clock to the next one.
// Only the moment of the start is kept, so the clock goes on while the app is closed. After three hours without a touch
// it asks until when you worked, and nothing of that stretch is counted before the answer. Midnight splits the days.
const EN = {
  min: '{m} min', hours: '{h} h', both: '{h} h {m}', now: 'now', yesterday: 'yesterday', Yesterday: 'Yesterday',
  counting: 'since {t}', midnight: 'since midnight', total: 'today {d}', today: 'Today', stopped: 'stopped', stoppedAt: 'stopped at {t}',
  hello: 'What are you\nworking on?', helloSay: 'Say one project, or several: website, tax return, garden.', hint: 'Say a project, like: website', hintRight: 'Say the right name', heardNothing: 'I heard nothing. Tap and say it again.', renameTitle: 'What is the\nright name?', another: 'Which project?', anotherSay: 'One from your list, or a new one.',
  known: 'From your list?', fresh: 'A new project?', several: '{n} new projects?', rightNameAsk: 'The right name?', again: 'Something else?', againSay: 'Say it once more', ownSay: 'Say it yourself', ideas: ['Meetings', 'Mail', 'Planning', 'Writing'], full: 'Six projects are the most. Take one off first.', cut: 'Only {n} more fit on your list.', twice: 'That one is on your list already.',
  more: ['Another project', 'Earlier days', 'Rename: {p}', 'Take off: {p}', 'Back to the bars'],
  off: 'Take it off\nyour list?', offSay: 'Its time stays in Earlier days for four weeks. Say its name to bring it back.', nothing: 'Nothing was counted', others: 'Others',
  late: 'Did you work on {p}', until: 'until {t}?', length: 'That is {d}', from: 'from {t}', home: '{p} since {t}', remind: '{p} has been counting for three hours. Still at it?',
  keysRun: 'Tap: stop   Up: more   Down: next project', keysStop: 'Tap: start   Up: more   Down: next project', keysRunOne: 'Tap: stop   Swipe: more', keysStopOne: 'Tap: start   Swipe: more', keysHello: 'Tap: talk   Swipe: ready names', keysSay: 'Tap: talk   Swipe: back',
  keysPick: 'Tap: start it   Swipe: no', keysName: 'Tap: yes   Swipe: no', keysAgain: 'Tap: talk   Swipe: next', keysMore: 'Tap: choose   Swipe: next', keysOff: 'Tap: take it off   Swipe: keep it', keysLate: 'Tap: yes   Up: later   Down: earlier', keysDay: 'Tap: back   Up: later   Down: earlier', keysFirst: 'Tap: back   Down: earlier', keysLast: 'Tap: back   Up: later', keysOnly: 'Tap: back',
};
const ZH = {
  min: '{m}分钟', hours: '{h}小时', both: '{h}小时{m}分', now: '现在', yesterday: '昨天', Yesterday: '昨天',
  counting: '{t}开始', midnight: '零点开始', total: '今天{d}', today: '今天', stopped: '已停止', stoppedAt: '{t}停止',
  hello: '你在做\n什么项目？', helloSay: '说一个或几个项目，比如：网站，报税，花园。', hint: '说一个项目，比如：网站', hintRight: '说出正确的名字', heardNothing: '没有听到。轻点再说一遍。', renameTitle: '正确的\n名字是？', another: '哪个项目？', anotherSay: '说列表里的，或者说一个新的。',
  known: '是列表里的这个？', fresh: '新项目？', several: '{n}个新项目？', rightNameAsk: '改成这个名字？', again: '都不是？', againSay: '再说一遍', ownSay: '自己说一个', ideas: ['开会', '邮件', '计划', '写作'], full: '最多六个项目，请先移除一个。', cut: '列表里只能再放{n}个。', twice: '列表里已经有这个了。',
  more: ['换一个项目', '历史记录', '改名：{p}', '移除：{p}', '回到时间条'],
  off: '从列表里\n移除？', offSay: '已记下的时间在“历史记录”里保留四周。说出名字就能找回来。', nothing: '没有记录', others: '其他',
  late: '{p}这个项目', until: '做到{t}？', length: '一共{d}', from: '{t}开始', home: '{p}，{t} 开始', remind: '{p}已经计时三个小时，还在做吗？',
  keysRun: '轻点：停止   上滑：更多   下滑：换项目', keysStop: '轻点：开始   上滑：更多   下滑：换项目', keysRunOne: '轻点：停止   滑动：更多', keysStopOne: '轻点：开始   滑动：更多', keysHello: '轻点：说话   滑动：现成的名字', keysSay: '轻点：说话   滑动：返回',
  keysPick: '轻点：开始   滑动：不是', keysName: '轻点：对   滑动：不对', keysAgain: '轻点：说话   滑动：下一个', keysMore: '轻点：选这个   滑动：下一个', keysOff: '轻点：移除   滑动：留着', keysLate: '轻点：对   上滑：晚一点   下滑：早一点', keysDay: '轻点：返回   上滑：后一天   下滑：前一天', keysFirst: '轻点：返回   下滑：前一天', keysLast: '轻点：返回   上滑：后一天', keysOnly: '轻点：返回',
};
const HANT = {
  ...ZH, min: '{m}分鐘', hours: '{h}小時', both: '{h}小時{m}分', now: '現在',
  counting: '{t}開始', midnight: '零點開始',
  hello: '你在做\n什麼專案？', helloSay: '說一個或幾個專案，比如：網站，報稅，花園。', hint: '說一個專案，比如：網站', hintRight: '說出正確的名字', heardNothing: '沒有聽到。輕點再說一遍。', renameTitle: '正確的\n名字是？', another: '哪個專案？', anotherSay: '說清單裡的，或者說一個新的。',
  known: '是清單裡的這個？', fresh: '新專案？', several: '{n}個新專案？', rightNameAsk: '改成這個名字？', again: '都不是？', againSay: '再說一遍', ownSay: '自己說一個', ideas: ['開會', '郵件', '計畫', '寫作'], full: '最多六個專案，請先移除一個。', cut: '清單裡只能再放{n}個。', twice: '清單裡已經有這個了。',
  more: ['換一個專案', '歷史記錄', '改名：{p}', '移除：{p}', '回到時間條'],
  off: '從清單裡\n移除？', offSay: '已記下的時間在「歷史記錄」裡保留四週。說出名字就能找回來。', nothing: '沒有記錄',
  late: '{p}這個專案', until: '做到{t}？', length: '一共{d}', from: '{t}開始', home: '{p}，{t} 開始', remind: '{p}已經計時三個小時，還在做嗎？',
  keysRun: '輕點：停止   上滑：更多   下滑：換專案', keysStop: '輕點：開始   上滑：更多   下滑：換專案', keysRunOne: '輕點：停止   滑動：更多', keysStopOne: '輕點：開始   滑動：更多', keysHello: '輕點：說話   滑動：現成的名字', keysSay: '輕點：說話   滑動：返回',
  keysPick: '輕點：開始   滑動：不是', keysName: '輕點：對   滑動：不對', keysAgain: '輕點：說話   滑動：下一個', keysMore: '輕點：選這個   滑動：下一個', keysOff: '輕點：移除   滑動：留著', keysLate: '輕點：對   上滑：晚一點   下滑：早一點', keysDay: '輕點：返回   上滑：後一天   下滑：前一天', keysFirst: '輕點：返回   下滑：前一天', keysLast: '輕點：返回   上滑：後一天', keysOnly: '輕點：返回',
};
const MIN = 60000, HOUR = 60 * MIN, MOST = 6, DAYS = 28;
const LONG = 3 * HOUR, NIGHT = 8 * HOUR, CAP = 12 * HOUR;   // without a touch: when it asks, when "until now" is no longer the first guess, and the most it ever offers

let w, lang, screen = 'bars', busy = false, shown = '', note = '', row = 0, rows = 0, options = [], naming = false, ends = [], at = 0, moved = false;
// k, all that is kept. projects: [{ id, name, off }]; sel: the id the clock is for; since: when it began to count, 0 while it
// stands; seen: the last touch; last: the latest time read while it counts;
// stopped: when it stopped; days: { '2026-12-22': { id: milliseconds } }
let k;
const keep = (g) => g.save('work', k);

// ---- time
const ms = (g) => g.now().getTime();
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, x) => o[x]);
const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** The beginning of the day `by` days later. By the calendar, because a day can have 23 or 25 hours. */
const midnight = (t, by = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + by).getTime(); };
let clock = String;                                                         // g.time, the way the phone writes it
const weekday = (t) => new Date(t).toLocaleDateString(lang === 'zh' ? 'zh-CN' : lang === 'zh-Hant' ? 'zh-TW' : 'en-GB', { weekday: lang === 'en' ? 'short' : 'long' });
/** "13:00", "yesterday 20:00", "Fri 20:00" */
const moment = (t, now) => { const d = dayOf(t); return d === dayOf(now) ? clock(t) : `${d === dayOf(midnight(now, -1)) ? w.yesterday : weekday(t)} ${clock(t)}`; };
const long = (t) => { const m = Math.floor(t / MIN), h = Math.floor(m / 60); return say(!h ? w.min : m % 60 ? w.both : w.hours, { h, m: m % 60 }); };

// ---- the clock
const listed = () => k.projects.filter((p) => !p.off);
const chosen = () => listed().find((p) => p.id === k.sel) ?? listed()[0];
function add(id, from, to) {                                // midnight splits it
  while (from < to) { const end = Math.min(to, midnight(from, 1)), day = k.days[dayOf(from)] ??= {}; day[id] = (day[id] ?? 0) + end - from; from = end; }
}
function stop(now) {
  if (!k.since) return;
  add(k.sel, k.since, now); k.since = 0; k.stopped = now;            // old days go when it is opened, not here: stopping takes nothing away
}
/** Four weeks are kept, and the projects that have time in them. */
function tidyUp(now) {
  for (const d of Object.keys(k.days)) if (d < dayOf(midnight(now, -DAYS))) delete k.days[d];
  k.projects = k.projects.filter((p) => !p.off || Object.values(k.days).some((d) => d[p.id]));
}
function start(now) { k.sel = chosen().id; k.since = k.seen = k.last = now; }
/** The time now. When the computer's clock was put back, the stretch that runs moves back with it: as long as before, and the question comes in time. */
function look(g) {
  const now = ms(g), back = k.last - now;
  if (!k.since) return now;
  if (back > MIN) {
    k.since -= back; k.seen -= back; k.last = now; if (screen === 'late') screen = 'bars';
    keep(g); nudge(g);
  } else if (!(now - k.last < MIN)) { k.last = now; keep(g); }
  return now;
}
/** What a project has on one day, with what is running now. */
function had(id, day, now) {
  const from = Math.max(k.since, midnight(day)), to = Math.min(now, midnight(day, 1));
  return (k.days[dayOf(day)]?.[id] ?? 0) + (k.since && id === k.sel ? Math.max(0, to - from) : 0);
}
/** After every touch: it is kept, and the question in three hours is set anew. */
function touched(g) {
  k.seen = ms(g); keep(g); nudge(g);
}
/** While it counts, the first screen says for what and since when, also with the app closed. */
let left = null;
function leave(g) {
  const p = k.since ? chosen().name : '', line = p && say(w.home, { p: short(p, /\p{Script=Han}/u.test(p) ? 10 : 20), t: clock(k.since) });
  if (line !== left) { left = line; g.home(line || null); }
}
function nudge(g) {
  leave(g);
  try { g.remind(null); if (k.since) g.remind(k.seen + LONG, say(w.remind, { p: short(chosen().name, 40) })); } catch { /* it asks when it is opened */ }
}
const forgotten = (now) => k.since > 0 && now - k.seen >= LONG;
const latest = (now) => Math.min(Math.floor(now / MIN) * MIN, k.seen + CAP);
function askLate(g) {                                       // the ends to choose from: the last touch, each half hour, and now
  const now = ms(g), last = latest(now), guess = now - k.seen > NIGHT ? k.seen + LONG : last;
  const from = Math.max(k.since, k.seen); ends = [from];
  for (let t = midnight(k.seen); t < last - 5 * MIN; t += 30 * MIN) if (t > from + 5 * MIN) ends.push(t);
  ends.push(last); at = ends.findLastIndex((t) => t <= guess); screen = 'late'; moved = false; leave(g); draw(g);
}

// ---- what was said
const short = (s, n) => ([...s].length > n ? `${[...s].slice(0, n - 1).join('')}…` : s);
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], HAN = '零一二三四五六七八九';
/** To compare names: without case, spaces and marks, and "two" or 二 is 2. */
const bare = (s) => s.toLowerCase().replace(/[a-z]+/g, (x) => (NUMBERS.includes(x) ? NUMBERS.indexOf(x) : x)).replace(/([一二三四五六七八九])?十([一二三四五六七八九])?/g, (_, a, b) => (a ? HAN.indexOf(a) : 1) * 10 + (b ? HAN.indexOf(b) : 0)).replace(/[零一二三四五六七八九]/g, (c) => HAN.indexOf(c)).replace(/[^\p{L}\p{N}]/gu, '');
/** One name, without what people say around it. */
function tidy(s) {
  let t = s.replace(/[“”"「」]/g, '').replace(/^[\s\p{P}]+|[\s.,!?;:。，！？；：、-]+$/gu, '').replace(/\s+/g, ' ');
  t = t.replace(/^(?:(?:ok|okay|um+|uh+|er+|and|then|please|no)[\s,]+)+/i, '')
    .replace(/^(?:(?:I'?m|I am|we'?re)(?: now)? (?:working|on)(?: on)?|(?:please )?(?:switch|change|go)(?: back)? to|start(?: working)? on|work(?:ing)? on|add(?: a)?(?: new)? project|(?:a )?new project|project called|call it|it'?s called)(?: called| named)?[\s,:]+(?=\S)/i, '')
    .replace(/^(?:嗯|呃|那个|那個)+[，,\s]*/, '').replace(/^(?:请|請)?(?:我(?:现在|現在)?在做|(?:切换|切換|换|換|改)(?:到|成)|新建(?:一个|一個)?(?:项目|項目|專案)|(?:一个|一個)?新(?:项目|項目|專案)|(?:开始|開始|继续|繼續)做|(?:名字)?叫(?:做)?)[，,：:\s]*(?=\S)/, '').trim();
  return t ? short(t[0].toUpperCase() + t.slice(1), 60) : '';
}
/** "back to the website", "website again", 报税的事: only to find a project, because "Back to school" can be the name of one. */
const loose = (s) => s.replace(/^(?:back (?:to|on)|continue(?: with| on)?)\s+(?=\S)/i, '').replace(/^(?:the|my)\s+(?=\S)/i, '').replace(/\s+(?:again|project)$/i, '').replace(/^(?:继续|繼續|回到)(?=.)/, '').replace(/(?<=.)(?:这个|這個)?(?:项目|項目|專案|的事情?|的工作)$/, '');
const same = (n, list = listed()) => list.find((p) => bare(p.name) === bare(n)) ?? list.find((p) => bare(p.name) === bare(loose(n)));
/** Several names: between commas, "next" or a pause. "and" parts only the last two of a list, or everything when `all`: "Research and development" is one. */
function split(said, all) {
  const s = said.replace(/,?\s+please[.!]?$/i, '').replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu, '，');
  let parts = s.split(/[,;，；、。\n]+|\.\s+|\s+next\s+|(?:下一个|下一個)/i).filter((x) => /[\p{L}\p{N}]/u.test(x));
  const and = /\s+and\s+|还有|還有|以及|和/i;
  if (all) parts = parts.flatMap((x) => x.split(and)); else if (parts.length > 1) parts.push(...parts.pop().split(and));
  const names = [];
  for (const n of parts.map(tidy)) if (/[\p{L}\p{N}]/u.test(n) && !/^(?:next|and|um+|uh+|ok|okay|(?:a )?new project|嗯+|呃+|(?:一[个個])?新(?:项目|項目|專案))$/i.test(n) && !names.some((x) => bare(x) === bare(n))) names.push(n);
  return names;
}
/** How many letters are different. */
function apart(a, b) {
  let line = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next.push(Math.min(next[j - 1] + 1, line[j] + 1, line[j - 1] + (a[i - 1] !== b[j - 1]))); line = next; }
  return line[b.length];
}
/** The project that may be meant: misheard by a few letters (it is asked first), or, unless whole, only a part of its name was said. */
function near(said, whole) {
  const name = loose(said), n = bare(name), digits = (s) => s.replace(/\D/g, ''), most = whole ? 0.25 : /\p{Script=Han}/u.test(name) ? 0.34 : 0.4;
  const close = listed().map((p) => { const b = bare(p.name); return { p, far: digits(b) === digits(n) ? apart(b, n) / Math.max(b.length, n.length) : 1 }; }).sort((a, b) => a.far - b.far)[0];
  if (close?.far <= most) return close.p;
  if (whole) return null;
  const part = listed().filter((p) => (/\p{Script=Han}/u.test(name) ? n.length > 1 && bare(p.name).includes(n) : p.name.toLowerCase().split(/\s+/).includes(name.toLowerCase())));
  return part.length === 1 ? part[0] : null;
}
async function hear(g) {
  busy = true; let said = '';
  try { said = await g.listen(naming ? w.hintRight : w.hint); } catch { /* the same as nothing heard */ }
  busy = false; shown = ''; note = '';
  if (forgotten(look(g))) return askLate(g);
  const names = split(String(said ?? '')), whole = tidy(String(said ?? '').replace(/,?\s+please[.!]?$/i, ''));
  if (!names.length) { note = w.heardNothing; screen = 'say'; return draw(g); }
  if (naming) {
    if (same(whole) && same(whole) !== chosen()) { note = w.twice; screen = 'say'; return draw(g); }
    options = [{ rename: whole }, { again: true }];
  } else if (names.length === 1 || same(whole)) {
    const known = same(whole) ?? same(names[0]); if (known) return switchTo(g, known.id);
    const like = near(names[0]), halves = split(String(said), true), on = (n) => same(n) ?? near(n, true), fresh = halves.filter((n) => !on(n));
    options = [...(like ? [{ id: like.id }] : []), { names }, { again: true }];
    // "website and garden" can be two: that comes first when one of them is on the list
    if (halves.length > 1 && halves.every((n) => bare(n).length > 1)) options.splice(fresh.length < halves.length ? 0 : options.length - 1, 0, fresh.length ? { names: fresh } : { id: on(halves[0]).id });
  } else {
    const fresh = names.filter((n) => !same(n));
    if (!fresh.length) return switchTo(g, same(names[0]).id);
    options = [{ names: fresh }, { names: [whole] }, { again: true }];
  }
  const gone = k.projects.filter((p) => p.off), room = MOST - listed().length;                    // one that was taken off is meant by its own name
  for (const o of options) if (o.names) o.names = [...new Set(o.names.map((n) => same(n, gone)?.name ?? n))];
  if (!naming && room < 1) { options = options.filter((o) => !o.names); if (options.length === 1) { note = w.full; screen = 'say'; return draw(g); } }
  for (const o of options) if (o.names?.length > room) { o.names = o.names.slice(0, room); o.cut = room; }
  at = 0; screen = 'pick'; draw(g);
}
function switchTo(g, id) { const now = ms(g); if (!k.since || id !== k.sel) { stop(now); k.sel = id; start(now); } screen = 'bars'; touched(g); draw(g); }
function take(g, names) {                                   // a name that was taken off comes back with its time
  const ids = names.map((name) => {
    const old = k.projects.find((p) => p.off && bare(p.name) === bare(name));
    if (old) { k.projects = [...k.projects.filter((p) => p !== old), { id: old.id, name }]; return old.id; }
    k.next += 1; k.projects.push({ id: `p${k.next}`, name }); return `p${k.next}`;
  });
  switchTo(g, ids[0]);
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
/** The words of a screen, for glasses that take no pictures: seven lines at most. */
const inLines = (list) => list.filter(Boolean).map((s) => short(s, /\p{Script=Han}/u.test(s) ? 21 : 42)).slice(0, 7).join('\n');
/** How much time a bar of full length is: the longest one always fills more than a third of it. */
const scale = (most) => [0.5, 1, 2, 3, 4, 6, 8, 12, 16].map((h) => h * HOUR).find((t) => t >= most) ?? 25 * HOUR;
/** The projects below each other, each with its bar; the one at `big` large, and bright when it is lit. Up to six: the more there are, the closer they stand. */
function jobs(rows, big, lit, all) {
  const step = Math.min(60, (big < 0 ? 200 : 124) / Math.max(1, rows.length - (big < 0 ? 0 : 1))), near = step < 60, shapes = [];
  let y = big === 0 ? 70 : near ? 56 : 62;
  rows.forEach(({ name, time }, i) => {
    const on = i === big, t = long(time), size = on ? 36 : near ? 20 : 24, make = on && lit ? D.T : D.quiet, { size: small, lines } = on ? D.fit(name, 520 - D.wide(t, 36), [[36, 1], [24, 1], [20, 2]]) : { size, lines: 1 };
    if (on && i) y += near ? 14 : 8;
    shapes.push(make(name, 16, y, small, { bold: on, lines, room: Math.round(520 - D.wide(t, size)) }), make(t, 560, y, size, { align: 'right', bold: on }));
    const [track, ...now] = D.bar(time / all, y + (on ? 32 : near ? step / 2 : 26), { lit: on && lit });
    if (on || step > 28) shapes.push(...[track, ...now].map((b) => (on || step > 36 ? b : { ...b, width: 3 })));      // six of them: the times alone
    y += on ? (near ? 60 : 78) : step;
  });
  return shapes;
}
function barsScreen(g) {
  const now = ms(g), list = listed(), me = chosen(), times = list.map((p) => Math.floor(had(p.id, now, now) / MIN) * MIN),   // by the minute: the picture stays still in between
     all = scale(Math.max(...times)), on = k.since > 0;
  const at = (words, t) => say(words, { t: clock(t) }).replace(/M(?=[^\sM])/, 'M ');        // 3:20 PM needs its space before Chinese
  const state = on ? (k.since < midnight(now) ? w.midnight : at(w.counting, k.since)) : k.stopped && dayOf(k.stopped) === dayOf(now) ? at(w.stoppedAt, k.stopped) : w.stopped;
  // what all of them together have today: with one of them it is the large number already
  const sum = k.projects.reduce((n, p) => n + Math.floor(had(p.id, now, now) / MIN) * MIN, 0), total = sum > times[list.indexOf(me)] ? say(w.total, { d: long(sum) }) : '';
  const shapes = [...D.top(`${w.today}   ${long(sum)}   ${state}`, clock(now)), ...jobs(list.map((p, i) => ({ name: p.name, time: times[i] })), list.indexOf(me), on, all)];
  const one = list.length < 2;
  return { shapes, bottom: on ? (one ? w.keysRunOne : w.keysRun) : one ? w.keysStopOne : w.keysStop, words: inLines([`${short(me.name, 24)}: ${long(times[list.indexOf(me)])}`, total ? `${state}   ${total}` : state, ...list.flatMap((p, i) => (p === me ? [] : [`${short(p.name, 26)}: ${long(times[i])}`]))]) };
}
const flat = (t) => t.replace('\n', lang === 'en' ? ' ' : '');
function sayScreen() {
  const big = naming ? w.renameTitle : listed().length ? w.another : w.hello, small = note || (naming ? short(chosen().name, 60) : listed().length ? w.anotherSay : w.helloSay);
  const shapes = [...D.top(w.today), ...D.sign('speech', flat(big), small)];
  return { shapes, bottom: listed().length ? w.keysSay : w.keysHello, words: inLines([big.replace('\n', lang === 'en' ? ' ' : ''), ...(small.match(lang === 'en' ? /.{1,42}(?:\s|$)/g : /.{1,20}/gu) ?? [])]) };
}
function pickScreen() {
  const o = options[at], many = o.names?.length > 1, label = o.again ? w.again : o.rename ? w.rightNameAsk : o.id ? w.known : many ? say(w.several, { n: o.names.length }) : w.fresh;
  const list = o.names ?? [o.rename ?? (o.own ? w.ownSay : o.again ? w.againSay : k.projects.find((p) => p.id === o.id).name)];
  const cut = o.cut ? say(w.cut, { n: o.cut }) : '', step = Math.min(36, 168 / list.length);
  const shapes = many ? [...D.top(cut || label), D.T(label, 16, 62, 36), ...list.map((n, i) => D.T(n, 16, 104 + i * step, step < 32 ? 20 : 24, { room: 544 }))] : [...D.top(w.today), ...D.sign(o.again ? 'speech' : o.id || o.rename ? 'check' : 'plus', list[0], label), ...(cut ? [D.quiet(cut, 16, 236, 20, { room: 544 })] : [])];
  return { shapes, bottom: o.again ? w.keysAgain : o.rename ? w.keysName : w.keysPick, words: inLines([label, ...list]) };
}
/** [number in w.more, its words]: Earlier days only when there are some. */
const moreItems = (now) => w.more.map((t, i) => [i, say(t, { p: chosen().name })]).filter(([i]) => i !== 1 || past(now).length);
function moreScreen(g) {
  const some = moreItems(ms(g)), items = some.map(([, t]) => t);
  if (row) row += items.length - rows;                       // midnight took Earlier days away, or brought it: the frame stays on its words
  rows = items.length;
  return { shapes: [...D.top(w.today), ...D.choice(items, row)], bottom: w.keysMore, words: inLines(items.map((t, i) => (i === row ? `> ${t}` : t))) };
}
const offScreen = () => ({ shapes: [...D.top(chosen().name), ...D.sign('cross', flat(w.off), w.offSay)], bottom: w.keysOff, words: inLines([flat(w.off), chosen().name]) });
/** The question after a long time: the chosen end, large, and the stretch as a bar. */
function lateScreen(g) {
  const now = ms(g), end = ends[at], from = Math.max(k.since, 0), last = ends.at(-1), until = say(w.until, { t: end === last && last > now - MIN * 5 ? w.now : moment(end, now) });
  const shapes = [...D.top(w.today, clock(now)), D.T(say(w.late, { p: chosen().name }), 16, 62, 24, { room: 544 }), D.T(until, 16, 118, D.fit(until, 544, [[60, 1], [36, 1], [24, 1]]).size, { bold: true, room: 544 }),
    ...D.bar((end - from) / Math.max(MIN, last - from), 176), D.quiet(say(w.from, { t: moment(from, now) }), 16, 214, 24), D.T(say(w.length, { d: long(end - from) }), 560, 214, 24, { align: 'right' })];
  return { shapes, bottom: w.keysLate, words: inLines([say(w.late, { p: short(chosen().name, 20) }), until, say(w.length, { d: long(end - from) })]) };
}
/** The days before today that have something, the last one first. */
const past = (now) => Array.from({ length: DAYS }, (_, i) => midnight(now, -1 - i)).filter((t) => k.projects.some((p) => had(p.id, t, now) >= MIN));
function dayScreen(g) {
  const now = ms(g), days = past(now), day = days[at = Math.min(at, days.length - 1)], d = new Date(day), name = day === midnight(now, -1) ? w.Yesterday : `${weekday(day)} ${lang === 'en' ? d.getDate() : `${d.getMonth() + 1}月${d.getDate()}日`}`;
  let list = k.projects.map((p) => ({ name: p.name, time: had(p.id, day, now) })).filter((p) => p.time >= MIN).sort((a, b) => b.time - a.time);
  const sum = list.reduce((n, p) => n + p.time, 0);
  if (list.length > MOST) list = [...list.slice(0, MOST - 1), { name: w.others, time: list.slice(MOST - 1).reduce((n, p) => n + p.time, 0) }];
  const all = scale(Math.max(0, ...list.map((p) => p.time)));
  const shapes = [...D.top(list.length ? `${name}   ${long(sum)}` : name, clock(now)), ...(list.length ? jobs(list, 0, true, all) : D.sign('clock', w.nothing))];
  return { shapes, bottom: days.length < 2 ? w.keysOnly : at === 0 ? w.keysFirst : at === days.length - 1 ? w.keysLast : w.keysDay, words: inLines([`${name}: ${list.length ? long(sum) : w.nothing}`, ...list.map((p) => `${short(p.name, 26)}: ${long(p.time)}`)]) };
}
function draw(g) {
  if (screen === 'day' && !past(ms(g)).length) screen = 'bars';            // midnight: the only earlier day is too old now
  const picture = { bars: barsScreen, say: sayScreen, pick: pickScreen, more: moreScreen, off: offScreen, late: lateScreen, day: dayScreen }[screen](g), key = JSON.stringify(picture);
  if (key !== shown) { shown = key; g.draw(picture); }       // most seconds change nothing
}

// ---- a sentence with the app not open: "start working on the website", "stop working", "how long did I work on it"
const HEARD = {
  en: { today: 'Today', first: 'Tap and answer this first, then say it again.' }, zh: { today: '今天', first: '请先轻点回答这个问题，再说一次。' }, 'zh-Hant': { today: '今天', first: '請先輕點回答這個問題，再說一次。' },
};
/** Traditional characters as simplified ones, for a project that was named in the other way of writing: 網站 is 网站. */
const SIMPLE = Object.fromEntries('網网報报稅税項项專专計计劃划畫画書书寫写錄录會会議议郵邮開开發发設设運运動动場场財财務务預预訂订單单圖图紙纸電电腦脑頁页資资論论課课練练習习業业學学園园廚厨裝装產产銷销營营團团隊队戶户採采購购檔档編编輯辑譯译測测試试調调總总結结簡简歷历視视頻频軟软體体統统標标準准'.match(/../gu).map((p) => [p[0], p[1]]));
/** The project of a sentence, by its whole name: "the website now" is Website, "a plan for my holiday" is none. */
function meant(s) {
  const less = s.replace(/\s+(?:right now|now|today)$|[吧啦了]$|今天$|昨天$/i, ''), plain = (n) => bare(n).replace(/[\u4e00-\u9fff]/g, (c) => SIMPLE[c] ?? c);
  return same(s) ?? same(less) ?? listed().find((p) => [s, less, loose(less)].some((n) => plain(p.name) === plain(n))) ?? null;
}
/** All that was done on one day. The project that was asked for is there also with nothing. */
function drawDay(g, day, name, wanted) {
  const now = ms(g), all = k.projects.map((p) => ({ p, time: had(p.id, day, now) })).filter((x) => x.time >= MIN || x.p === wanted).sort((a, b) => (b.p === wanted) - (a.p === wanted) || b.time - a.time);
  const list = all.slice(0, all.length > MOST ? MOST - 1 : MOST).map((x) => ({ name: x.p.name, time: x.time })), sum = all.reduce((n, x) => n + x.time, 0);
  if (all.length > MOST) list.push({ name: w.others, time: all.slice(MOST - 1).reduce((n, x) => n + x.time, 0) });
  const full = scale(Math.max(0, ...list.map((x) => x.time)));
  return g.draw({
    shapes: [...D.top(sum ? `${name}   ${long(sum)}` : name, clock(now)), ...(list.length ? jobs(list, 0, !!wanted, full) : D.sign('clock', w.nothing))],
    words: inLines([`${name}: ${sum ? long(sum) : w.nothing}`, ...list.map((x) => `${short(x.name, 26)}: ${long(x.time)}`)]),
  });
}
/** A forgotten clock: its open question comes first, and nothing is counted or lost before the answer. */
function drawLate(g) {
  const t = HEARD[lang] ?? HEARD.en;
  askLate({ now: () => g.now(), draw() {}, home() {} });                    // only the times to choose from
  const late = lateScreen(g);
  return g.draw({ shapes: [...late.shapes, D.T(t.first, 288, 242, 20, { align: 'center', room: 550 })], words: `${late.words}\n${t.first}` });
}
/** The bars with this project as the large one, standing still. Nothing of it is kept. */
function drawResting(g, p) { stop(ms(g)); k.sel = p.id; k.stopped = 0; screen = 'bars'; return draw(g); }
function heard(g, words, found) {
  clock = (t) => g.time(t);
  lang = g.lang; w = { en: EN, zh: ZH, 'zh-Hant': HANT }[lang] ?? EN;
  k = g.load('work', null);
  if (!k || !listed().length) return false;
  const p = found.text === undefined ? null : meant(found.text), what = found.say.startsWith('what'), asks = what || /^how|多/.test(found.say), stops = /stop|不做|停止/.test(found.say), does = !found.ask;
  if (found.text !== undefined && !p) return false;
  if (!k.since && (what || (does && stops && !p))) return false;             // nothing is counting
  if (forgotten(ms(g)) && ((!asks && !stops) || !p || p === chosen())) return drawLate(g);
  if (asks && /yesterday$|昨天/.test(words)) return drawDay(g, midnight(ms(g), -1), w.Yesterday, p);
  if (asks && !p && !what) return drawDay(g, midnight(ms(g)), (HEARD[lang] ?? HEARD.en).today);
  if (p && (asks || (does && stops)) && !(k.since && p === chosen())) return drawResting(g, p);     // not counting: only shown
  const now = look(g); screen = 'bars';
  if (does && !asks) { if (!stops) return switchTo(g, p.id); stop(now); touched(g); }
  return draw(g);
}

// ---- touches
function swipe(g, by) {
  if (busy) return;
  const now = look(g), list = listed();
  if (screen !== 'late' && forgotten(now)) return askLate(g);
  if (screen === 'late') { at = (at + (by < 0 ? 1 : -1) + ends.length) % ends.length; moved = true; }
  else if (screen === 'bars') {
    if (by < 0 || list.length < 2) { screen = 'more'; row = 0; } else {
      const next = list[(list.indexOf(chosen()) + 1) % list.length].id, on = k.since > 0;
      stop(on ? now : 0); k.sel = next; if (on) start(now);
    }
  } else if (screen === 'more') { const n = moreItems(now).length; row = (row + by + n) % n; }
  else if (screen === 'pick') at = (at + 1) % options.length;
  else if (screen === 'day') at = Math.min(past(now).length - 1, Math.max(0, at + by));
  else if (list.length) screen = 'bars';
  else { options = [...w.ideas.map((n) => ({ names: [n] })), { again: true, own: true }]; at = 0; naming = false; screen = 'pick'; }   // to begin without a word
  if (screen !== 'late') touched(g);
  draw(g);
}
app({
  start(g) {
    clock = (t) => g.time(t);
    lang = g.lang; w = { en: EN, zh: ZH, 'zh-Hant': HANT }[lang] ?? EN;
    k = g.load('work', null) ?? { projects: [], sel: '', since: 0, seen: 0, stopped: 0, days: {}, next: 0 };
    const now = look(g); tidyUp(now); if (k.next) keep(g);
    if (forgotten(now)) return askLate(g);
    screen = listed().length ? 'bars' : 'say'; draw(g);
    if (k.since) touched(g);                                // looked at while it counts: it is not forgotten
  },
  said(g, words, found) { return heard(g, words, found); },
  up(g) { swipe(g, -1); },
  down(g) { swipe(g, 1); },
  async tap(g) {
    if (busy) return;
    const now = look(g);
    if (screen !== 'late' && forgotten(now)) return askLate(g);
    if (screen === 'late') {
      const end = ends[at];
      if (at < ends.length - 1 || end < now - 5 * MIN) stop(end);          // "until now": it goes on
      screen = 'bars';
    } else if (screen === 'bars') { if (k.since) stop(now); else start(now); }
    else if (screen === 'say') return hear(g);
    else if (screen === 'pick') {
      const o = options[at];
      if (o.again) return hear(g);
      if (o.names) return take(g, o.names);
      if (o.id) return switchTo(g, o.id);
      chosen().name = o.rename; screen = 'bars';
    } else if (screen === 'more') {
      const [what] = moreItems(now)[row] ?? [4]; naming = what === 2;
      if (what === 0 || what === 2) return hear(g);
      screen = ['', 'day', '', 'off', 'bars'][what]; at = 0;
    } else if (screen === 'off') {
      const list = listed(), me = chosen(), next = list[(list.indexOf(me) + 1) % list.length];
      stop(now); me.off = true; k.sel = next === me ? '' : next.id; screen = listed().length ? 'bars' : 'say'; naming = false; note = '';
    } else screen = 'bars';
    touched(g); draw(g);
  },
  tick(g) {
    if (busy) return;
    if (forgotten(look(g))) {
      if (screen !== 'late' || !moved) return askLate(g);
      if (at === ends.length - 1) ends[at] = latest(ms(g));       // "until now" stays now
    }
    draw(g);
  },
});
