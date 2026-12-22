// Work Time: a bar for each project, as long as the time you gave it today. The large bar is the project the clock is
// for: solid with an arrow while it counts, hollow while it stands still. A swipe down hands the clock to the next one.
// Only the moment of the start is kept, so the clock goes on while the app is closed. After three hours without a touch
// it asks until when you worked, and nothing of that stretch is counted before the answer. Midnight splits the days.
const EN = {
  min: '{m} min', hours: '{h} h', both: '{h} h {m}', now: 'now', yesterday: 'yesterday', Yesterday: 'Yesterday',
  counting: 'since {t}', midnight: 'since midnight', total: 'today {d}', stopped: 'STOPPED', stoppedAt: 'STOPPED at {t}',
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
  counting: '{t}开始', midnight: '零点开始', total: '今天{d}', stopped: '已停止', stoppedAt: '{t}停止',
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
const LEFT = 16, WIDE = 544, BAR = 426;                      // where every bar begins, how wide a row is, and how long a bar can get: the times stand beside it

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
  add(k.sel, k.since, now); k.since = 0; k.stopped = now;
  tidyUp(now);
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
const text = (words, x, y, size, more) => ({ text: words, at: [x, y], size, ...more });
const round = (n) => Math.round(n * 10) / 10;
/** About how wide a text is, in dots. */
const width = (s, size, bold) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 1 : /[A-Zmw0-9]/.test(c) ? 0.63 : /[ il.,:'1]/.test(c) ? 0.33 : 0.54), 0) * size * (bold ? 1.08 : 1);
/** The words of a screen, for glasses that take no pictures: seven lines at most. */
const inLines = (list) => list.filter(Boolean).map((s) => short(s, /\p{Script=Han}/u.test(s) ? 21 : 42)).slice(0, 7).join('\n');
/** How much time a bar of full length is: the longest one always fills more than a third of it. */
const scale = (most) => [0.5, 1, 2, 3, 4, 6, 8, 12, 16].map((h) => h * HOUR).find((t) => t >= most) ?? 25 * HOUR;
/** A bar, cut at every full hour (or every ten minutes while all are short), so that its length can be counted. */
function bar(time, all, y, high, look) {
  const step = all > HOUR ? HOUR : 10 * MIN, out = [], x = (t) => LEFT + (t / all) * BAR;
  for (let t = 0; t < Math.max(time, look === 'run' ? 1 : 0); t += step) {              // the arrow is there from the first second
    const last = t + step >= time, a = x(t), b = Math.max(a + (last ? 5 : 0), x(Math.min(time, t + step)) - (last ? 0 : 3));
    if (last && look === 'run') { const tip = Math.max(a + 14, b), neck = Math.max(a, tip - high * 0.6); out.push({ area: [a, y, neck, y, tip, y + high / 2, neck, y + high, a, y + high].map(round), fill: 14 }); }
    else out.push({ box: [a, y, b - a, high].map(round), ...(look === 'run' ? { fill: 14 } : look === 'stop' ? { line: 9, width: 2 } : { fill: 5 }) });
  }
  return out;
}
/** A project that is not counted: its name and time stand on its bar. */
function lane(name, time, all, y, high) {
  const size = Math.min(24, Math.max(18, Math.round(high * 0.62))), t = long(time), used = width(t, size, true);
  return [{ path: [LEFT, y + high, LEFT + WIDE, y + high], line: 3, width: 1.5 }, ...bar(time, all, y, high, 'rest'), text(name, LEFT + 10, y + high / 2, size, { light: 12, room: Math.floor(WIDE - 40 - used), lines: 1 }), text(t, LEFT + WIDE - 6, y + high / 2, size, { light: 12, bold: true, align: 'right' })];
}
function barsScreen(g) {
  const now = ms(g), list = listed(), me = chosen(), times = list.map((p) => Math.floor(had(p.id, now, now) / MIN) * MIN),   // by the minute: the picture stays still in between
     all = scale(Math.max(...times)), on = k.since > 0;
  const gap = 6, high = Math.min(38, Math.floor(126 / Math.max(1, list.length - 1)) - gap), big = 240 - (list.length - 1) * (high + gap), shapes = [];
  const at = (words, t) => say(words, { t: clock(t) }).replace(/M(?=[^\sM])/, 'M ');        // 3:20 PM needs its space before Chinese
  const state = on ? (k.since < midnight(now) ? w.midnight : at(w.counting, k.since)) : k.stopped && dayOf(k.stopped) === dayOf(now) ? at(w.stoppedAt, k.stopped) : w.stopped;
  // what all of them together have today: with one of them it is the large number already
  const sum = k.projects.reduce((n, p) => n + Math.floor(had(p.id, now, now) / MIN) * MIN, 0), total = sum > times[list.indexOf(me)] ? say(w.total, { d: long(sum) }) : '';
  let y = 10;
  list.forEach((p, i) => {
    if (p !== me) { shapes.push(...lane(p.name, times[i], all, y, high)); y += high + gap; return; }
    // the one the clock is for: name, time and what the clock does over a thick bar
    const roomy = big > 150, t = long(times[i]), thick = roomy ? 30 : 24, beside = (s) => 26 + width(state, s, !on) + 16 + (total ? width(total, s) : 0), roomFor = (s) => Math.floor(WIDE - Math.min(300, width(t, s, true)) - 26);
    const size = (roomy ? [60, 48, 42] : [46, 40]).find((s) => beside(18) <= roomFor(s)) ?? (roomy ? 42 : 40), room = roomFor(size), small = [roomy && !on ? 24 : 20, 20, 18].find((s) => beside(s) <= room) ?? 18;      // the number gives way to the line below the name
    const title = roomy ? 34 : 28, wide = width(p.name, title, true) > room, low = wide && !roomy ? 9 : 0, top = y + (big - gap - (roomy ? 118 : 88) - low) / 2, line = top + (roomy ? 64 : 47) + low, light = on ? 15 : 9;
    shapes.push(text(p.name, LEFT, top + (roomy ? 20 : 16) + low / 2, wide ? (roomy ? 25 : 20) : title, { bold: true, light, room, lines: wide ? 2 : 1 }));
    shapes.push({ icon: on ? 'play' : 'pause', at: [LEFT + 9, line], size: 20, light: 15 }, text(state, LEFT + 26, line, small, { bold: !on, light: on ? 11 : 15, room: room - 26, lines: 1 }));
    if (total && beside(small) <= room) shapes.push(text(total, LEFT + beside(small) - width(total, small), line, small, { light: 11 }));
    shapes.push(text(t, LEFT + WIDE, top + (roomy ? 36 : 28), size, { bold: true, light, align: 'right', room: 310 }));
    const base = top + (roomy ? 86 : 62) + low;
    shapes.push({ path: [LEFT, base + thick, LEFT + WIDE, base + thick], line: 4, width: 2 }, ...bar(times[i], all, base, thick, on ? 'run' : 'stop'));
    y += big;
  });
  const one = list.length < 2;
  return { shapes, bottom: on ? (one ? w.keysRunOne : w.keysRun) : one ? w.keysStopOne : w.keysStop, words: inLines([`${short(me.name, 24)}: ${long(times[list.indexOf(me)])}`, total ? `${state}   ${total}` : state, ...list.flatMap((p, i) => (p === me ? [] : [`${short(p.name, 26)}: ${long(times[i])}`]))]) };
}
/** Large words at the left, and a sentence below. */
const words = (big, small, light = 11) => [...big.split('\n').map((l, i) => text(l, 24, 66 + i * 44, 36, { bold: true, room: 330 })), text(small, 24, 176, 22, { light, room: 330, lines: 3 })];
function sayScreen() {                                      // bars without names, waiting for one
  const big = naming ? w.renameTitle : listed().length ? w.another : w.hello, small = note || (naming ? short(chosen().name, 60) : listed().length ? w.anotherSay : w.helloSay);
  const shapes = [...words(big, small, note ? 15 : 11), ...[[150, 60], [90, 104], [120, 148], [55, 192]].map(([l, y], i) => ({ box: [390, y, l, 30], line: i ? 5 : 14, width: i ? 2 : 3 }))];
  return { shapes, bottom: listed().length ? w.keysSay : w.keysHello, words: inLines([big.replace('\n', lang === 'en' ? ' ' : ''), ...(small.match(lang === 'en' ? /.{1,42}(?:\s|$)/g : /.{1,20}/gu) ?? [])]) };
}
function pickScreen() {
  const o = options[at], many = o.names?.length > 1, label = o.again ? w.again : o.rename ? w.rightNameAsk : o.id ? w.known : many ? say(w.several, { n: o.names.length }) : w.fresh;
  const list = o.names ?? [o.rename ?? (o.own ? w.ownSay : o.again ? w.againSay : k.projects.find((p) => p.id === o.id).name)], step = many ? Math.min(38, 170 / list.length) : 0;
  const shapes = [text(label, 288, 34, 24, { light: 11, align: 'center' }), ...list.map((n, i) => (many ? text(n, 288, 132 + (i - (list.length - 1) / 2) * step, Math.min(30, step * 0.8), { bold: true, align: 'center', room: 520, lines: 1 }) : text(n, 288, 126, 44, { bold: true, align: 'center', room: 520, lines: 3 })))];
  if (o.cut) shapes.push(text(say(w.cut, { n: o.cut }), 288, 238, 20, { light: 11, align: 'center', room: 540 }));
  return { shapes, bottom: o.again ? w.keysAgain : o.rename ? w.keysName : w.keysPick, words: inLines([label, ...list]) };
}
/** [number in w.more, its words]: Earlier days only when there are some. */
const moreItems = (now) => w.more.map((t, i) => [i, say(t, { p: chosen().name })]).filter(([i]) => i !== 1 || past(now).length);
function moreScreen(g) {
  const some = moreItems(ms(g)), items = some.map(([, t]) => t);
  if (row) row += items.length - rows;                       // midnight took Earlier days away, or brought it: the frame stays on its words
  rows = items.length;
  const icons = some.map(([i]) => ['speech', 'calendar', 'right', 'cross', 'left'][i]), shapes = [{ box: [16, 11 + row * 47, 544, 45], round: 10, line: 14, width: 2.5 }];
  items.forEach((t, i) => shapes.push({ icon: icons[i], at: [44, 33.5 + i * 47], size: 24, light: i === row ? 15 : 8 }, text(t, 74, 33.5 + i * 47, 26, { bold: i === row, light: i === row ? 15 : 9, room: 470, lines: 1 })));
  return { shapes, bottom: w.keysMore, words: inLines(items.map((t, i) => (i === row ? `> ${t}` : t))) };
}
function offScreen() { return { shapes: [...words(w.off, w.offSay), { icon: 'cross', at: [468, 74], size: 60 }, text(chosen().name, 468, 160, 26, { bold: true, align: 'center', room: 180, lines: 3 })], bottom: w.keysOff, words: inLines([w.off.replace('\n', lang === 'en' ? ' ' : ''), chosen().name]) }; }
/** The question after a long time: the stretch as a bar, bright up to the chosen end. */
function lateScreen(g) {
  const now = ms(g), end = ends[at], from = Math.max(k.since, 0), last = ends.at(-1), x = (t) => 40 + ((t - from) / Math.max(MIN, last - from)) * 496, until = say(w.until, { t: end === last && last > now - MIN * 5 ? w.now : moment(end, now) }), size = Math.min(56, 56 * (500 / width(until, 56, true)));
  const shapes = [text(say(w.late, { p: chosen().name }), 288, 34, 26, { align: 'center', light: 12, room: 540, lines: 1 }), text(until, 288, 92, Math.floor(size), { bold: true, align: 'center', room: 548 }), { box: [40, 146, 496, 24], line: 6, width: 1.5, dash: [4, 5] }];
  if (end > from) for (let a = 40; a < x(end); a += 125) shapes.push({ box: [a, 146, Math.min(125, x(end) - a), 24].map(round), fill: 13 });
  shapes.push({ path: [round(x(end)), 138, round(x(end)), 178], line: 15, width: 4 }, text(say(w.from, { t: moment(from, now) }), 40, 206, 22, { light: 9 }), text(say(w.length, { d: long(end - from) }), 536, 206, 26, { bold: true, align: 'right' }));
  return { shapes, bottom: w.keysLate, words: inLines([say(w.late, { p: short(chosen().name, 20) }), until, say(w.length, { d: long(end - from) })]) };
}
/** The days before today that have something, the last one first. */
const past = (now) => Array.from({ length: DAYS }, (_, i) => midnight(now, -1 - i)).filter((t) => k.projects.some((p) => had(p.id, t, now) >= MIN));
function dayScreen(g) {
  const now = ms(g), days = past(now), day = days[at = Math.min(at, days.length - 1)], d = new Date(day), name = day === midnight(now, -1) ? w.Yesterday : `${weekday(day)} ${lang === 'en' ? d.getDate() : `${d.getMonth() + 1}月${d.getDate()}日`}`;
  let list = k.projects.map((p) => ({ name: p.name, time: had(p.id, day, now) })).filter((p) => p.time >= MIN).sort((a, b) => b.time - a.time);
  const sum = list.reduce((n, p) => n + p.time, 0);
  if (list.length > MOST) list = [...list.slice(0, MOST - 1), { name: w.others, time: list.slice(MOST - 1).reduce((n, p) => n + p.time, 0) }];
  const all = scale(Math.max(0, ...list.map((p) => p.time))), high = Math.min(36, Math.floor(186 / Math.max(1, list.length)) - 6), shapes = [text(name, LEFT, 34, 34, { bold: true })];
  if (list.length) shapes.push(text(long(sum), LEFT + WIDE, 34, 40, { bold: true, align: 'right' })); else shapes.push(text(w.nothing, 288, 140, 30, { light: 10, align: 'center' }));
  list.forEach((p, i) => shapes.push(...lane(p.name, p.time, all, 66 + i * (high + 6), high)));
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
  const most = scale(Math.max(0, ...list.map((x) => x.time))), high = Math.min(36, Math.floor(186 / Math.max(1, list.length)) - 6);
  return g.draw({
    shapes: [text(name, LEFT, 34, 34, { bold: true }), ...(sum ? [text(long(sum), LEFT + WIDE, 34, 40, { bold: true, align: 'right' })] : []), ...(list.length ? [] : [text(w.nothing, 288, 140, 30, { light: 10, align: 'center' })]), ...list.flatMap((x, i) => lane(x.name, x.time, most, 66 + i * (high + 6), high))],
    words: inLines([`${name}: ${sum ? long(sum) : w.nothing}`, ...list.map((x) => `${short(x.name, 26)}: ${long(x.time)}`)]),
  });
}
/** A forgotten clock: its open question comes first, and nothing is counted or lost before the answer. */
function drawLate(g) {
  const t = HEARD[lang] ?? HEARD.en;
  askLate({ now: () => g.now(), draw() {}, home() {} });                    // only the times to choose from
  const late = lateScreen(g);
  return g.draw({ shapes: [...late.shapes, text(t.first, 288, 242, 20, { align: 'center', light: 12, room: 550, lines: 1 })], words: `${late.words}\n${t.first}` });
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
