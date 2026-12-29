// Door Run: say when you leave, and race your own ghost along a road to the front door. The ghost is where you should be by
// now; your dot moves a step on with each tap. The minutes between you are what you have to spare, or how late you are.
// Three ready-made sets of steps, so only the time is ever said. All is worked out from kept moments.
const EN = {
  sets: ['Work morning', 'School run', 'Airport'],
  steps: [['Wash', 'Get dressed', 'Breakfast', 'Pack your bag', 'Shoes on'], ['Wake the kids', 'Dress the kids', 'Breakfast', 'Teeth', 'Bags and lunch', 'Shoes and coats'], ['Shower', 'Get dressed', 'Last packing', 'Passport, tickets', 'Windows, lights', 'Lock up']],
  hint: 'When do you leave? Like:\n"quarter past eight"', nothing: 'I did not hear anything.', what: 'I heard no time to leave.', retry: 'Tap to try again.', stopped: 'Run stopped.',
  example: 'EXAMPLE', ask: 'Say when you leave', like: '"Quarter past eight"', again: 'Leave at {t} again?', summary: '{s}: {n} steps, {m} min', you: 'you', ghost: 'ghost', starts: 'starts {t}',
  leave: 'Leave {t}', first: 'First: {a}, {m} min', now: '{m} min, leave {t}', spare: 'min to spare', late: 'min late', level: 'right on time', longSpare: 'to spare', longLate: 'late', longEarly: 'early',
  span: '{h} h {m} min', hoursOnly: '{h} h', minute: '1 minute', minutes: '{m} minutes',
  won: 'Ghost beaten!', lost: 'Your ghost won', even: 'Dead heat!', out: 'Out {a}, due {b}', early: 'min early', change: 'Other steps?', newTime: 'Tap to say a new time',
  home: 'Leave at {t}', remind: 'Time to leave. Out of the door!', begin: 'Start now: {a}. You leave at {t}.', saySpare: 'Leaving at {t}: {m} to spare', sayLate: 'Leaving at {t}: {m} late', sayDone: 'You are out of the door',
  keysAsk: 'Tap: talk   Swipe: other steps', keysAgain: 'Tap: go   Swipe: another time', keysFirst: 'Tap: done   Up: stop   Down: change', keysRun: 'Tap: done   Up: back   Down: change', keysChange: 'Tap: new time   Up: keep   Down: next', keysDone: 'Tap: new run   Up: back', keysStopped: 'Tap: go on   Swipe: new run',
  words: '{n} {u}', wNow: 'Now: {a}',
};
const ZH = {
  sets: ['上班早晨', '送孩子上学', '去机场'],
  steps: [['洗漱', '穿衣服', '吃早饭', '收拾包', '穿鞋'], ['叫孩子起床', '给孩子穿衣', '吃早饭', '刷牙', '书包和午饭', '穿鞋穿外套'], ['洗澡', '穿衣服', '最后装箱', '护照和机票', '关窗关灯', '锁门']],
  hint: '几点出门？比如：\n“八点一刻”', nothing: '没有听到。', what: '没听出几点出门。', retry: '轻点再试。', stopped: '已经停下了。',
  example: '示例', ask: '说出几点出门', like: '“八点一刻”', again: '还是{t}出门？', summary: '{s}：{n}步，{m}分钟', you: '你', ghost: '影子', starts: '{t}出发',
  leave: '{t}出门', first: '先{a}，{m}分钟', now: '{m}分钟，{t}出门', spare: '分钟富余', late: '分钟，晚了', level: '刚刚好', longSpare: '富余', longLate: '晚了', longEarly: '提早',
  span: '{h}小时{m}分', hoursOnly: '{h}小时', minute: '1分钟', minutes: '{m}分钟',
  won: '你赢了影子！', lost: '影子先到了', even: '打成平手！', out: '{a}出门，原定{b}', early: '分钟，提早', change: '换一套步骤？', newTime: '轻点说新的时间',
  home: '{t}出门', remind: '该出门了！', begin: '现在开始：{a}。{t}出门。', saySpare: '{t}出门，还富余{m}', sayLate: '{t}出门，晚了{m}', sayDone: '你已经出门了',
  keysAsk: '轻点：说话   滑动：换步骤', keysAgain: '轻点：出发   滑动：换时间', keysFirst: '轻点：完成   上滑：停止   下滑：修改', keysRun: '轻点：完成   上滑：撤回   下滑：修改', keysChange: '轻点：新时间   上滑：确定   下滑：下一套', keysDone: '轻点：再来   上滑：撤回', keysStopped: '轻点：继续   滑动：重新开始',
  words: '{n}{u}', wNow: '现在：{a}',
};
// usual minutes of each step
const MINUTES = [[10, 10, 12, 5, 3], [5, 10, 15, 5, 7, 5], [10, 10, 20, 5, 5, 3]];
const MIN = 60000, DAY = 1440 * MIN, GRACE = 20 * MIN, OLD = 180 * MIN, SHOWN = 60 * MIN;
const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const sum = (list) => list.reduce((a, b) => a + b, 0);

// ---- a time of day as it is said: "quarter past eight", "8:15", "八点一刻". Only a sentence that is all time counts
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty'.split(' ');
const digits = (s) => s.replace(new RegExp(`\\b(${TENS.join('|')})(?:[ -](${ONES.slice(1, 10).join('|')}))?\\b`, 'g'), (_, t, o) => String((TENS.indexOf(t) + 2) * 10 + (o ? ONES.indexOf(o) : 0)))
  .replace(new RegExp(`\\b(?:oh|o) (${ONES.slice(1, 10).join('|')})\\b`, 'g'), (_, o) => `0${ONES.indexOf(o)}`)
  .replace(new RegExp(`\\b(${[...ONES].reverse().join('|')})\\b`, 'g'), (w) => String(ONES.indexOf(w)));
const zhDigit = (c) => '零一二三四五六七八九'.indexOf(c === '两' || c === '兩' ? '二' : c);
function zhNumber(s) {
  if (/^\d+$/.test(s)) return Number(s);
  let total = 0, digit = 0;
  for (const c of s) { if (c === '十') { total += (digit || 1) * 10; digit = 0; } else digit = zhDigit(c); }
  return total + digit;
}
// which set of steps is meant, when one is named
const NAMES = [/\b(?:work|office)(?: morning)?\b|上班|公司/, /\bschool(?: run)?\b|上学|上學|学校|學校|送孩子/, /\b(?:airport|flight|plane)\b|机场|機場|飞机|飛機|航班/];
/** { h, m, half: 'am' | 'pm' | '', tomorrow } or { in: minutes }, or null. */
function readTime(text) {
  const zh = /[一-鿿]/.test(text);
  let s = String(text).toLowerCase().replace(/[’‘]/g, "'").replace(/：/g, ':');
  for (const name of NAMES) s = s.replace(new RegExp(name, 'g'), ' ');
  let half = '', tomorrow = false, m;
  const note = (re, f) => { s = s.replace(re, (all) => { f(all); return ' '; }); };
  if (zh) {
    note(/明天|明早|明晚/g, (x) => { tomorrow = true; if (x === '明早') half = 'am'; if (x === '明晚') half = 'pm'; });
    note(/凌晨|早上|早晨|上午/g, () => { half = 'am'; });
    let night = false;
    note(/晚上|今晚|夜里|夜裡/g, () => { half = 'pm'; night = true; });
    note(/下午|傍晚/g, () => { half = 'pm'; });
    note(/中午/g, () => { half = 'noon'; });
    note(/我们|我們|我|咱们|咱們|今天|需要|打算|准备|準備|必须|必須|大概|得|要|就|在|的|吧|了|去|送|[，,。！!]+/g, () => {});
    s = s.replace(/\s+/g, '');
    const N = '(\\d{1,2}|[零一二两兩三四五六七八九十]{1,3})';
    if ((m = s.match(/^(?:再过|再過)?(半(?:个|個)?(?:小时|小時)|(?:一|1)(?:个|個)?(?:小时|小時))(?:后|後|以后|以後|之后|之後)?$/)) && /后|後|过|過/.test(s)) return { in: m[1].startsWith('半') ? 30 : 60 };
    if ((m = s.match(new RegExp(`^(?:再过|再過)?${N}分(?:钟|鐘)?(?:后|後|以后|以後|之后|之後)$`)))) return { in: zhNumber(m[1]) };
    let h, min;
    if ((m = s.match(/^(\d{1,2})[:.](\d\d)$/))) { h = +m[1]; min = +m[2]; }
    else if ((m = s.match(new RegExp(`^差(一刻|${N}分?(?:钟|鐘)?)${N}[点點](?:钟|鐘)?$`)))) { h = zhNumber(m[3]) - 1; min = 60 - (m[1] === '一刻' ? 15 : zhNumber(m[2])); }
    else if ((m = s.match(new RegExp(`^${N}[点點]差(一刻|${N}分?(?:钟|鐘)?)$`)))) { h = zhNumber(m[1]) - 1; min = 60 - (m[2] === '一刻' ? 15 : zhNumber(m[3])); }
    else if ((m = s.match(new RegExp(`^${N}[点點](?:(半)|(一刻)|(三刻)|(?:过|過)?${N}分?|钟|鐘|整)?$`)))) { h = zhNumber(m[1]); min = m[2] ? 30 : m[3] ? 15 : m[4] ? 45 : m[5] ? zhNumber(m[5]) : 0; }
    else return null;
    if (h === -1) h = 23;
    else if (h === 0 && /差/.test(s)) h = 12; // 差一刻一点 is a quarter to one
    if (half === 'pm' && h === 12) h = 0;
    if (half === 'noon') half = h < 3 || h === 12 ? 'pm' : '';
    if (night && h >= 1 && h <= 4) half = 'am'; // 夜里两点
    return h >= 0 && h < 24 && min >= 0 && min < 60 ? { h, m: min, half, tomorrow } : null;
  }
  s = digits(s);
  note(/\btomorrow\b/g, () => { tomorrow = true; });
  note(/\b(?:in the )?morning\b|\ba\.?m\.?(?![a-z])/g, () => { half = 'am'; });
  let night = false;
  note(/\bat night\b|\btonight\b/g, () => { half = 'pm'; night = true; });
  note(/\b(?:in the )?(?:afternoon|evening)\b|\bp\.?m\.?(?![a-z])/g, () => { half = 'pm'; });
  note(/\b(?:today|sharp|exactly|about|around|for the|for|o'? ?clock)\b|[,!?]|\.$/g, () => {});
  s = s.replace(/\s+/g, ' ').trim();
  if ((m = s.match(/^in (\d{1,3}) ?(?:minutes?|mins?)(?: time)?$/))) return { in: +m[1] };
  if ((m = s.match(/^in (half an|an|1) hour(?: 's time)?$/))) return { in: m[1] === 'half an' ? 30 : 60 };
  let h, min;
  if ((m = s.match(/^(?:a )?(quarter|half|\d{1,2})(?: minutes?)? (past|after|to|till|before) (\d{1,2}|noon|midnight)$/))) {
    const part = m[1] === 'quarter' ? 15 : m[1] === 'half' ? 30 : +m[1], back = !/past|after/.test(m[2]), hour = m[3] === 'noon' ? 12 : m[3] === 'midnight' ? 0 : +m[3];
    if (part > 59 || (m[1] === 'half' && back)) return null;
    h = back ? hour - 1 : hour; min = back ? (60 - part) % 60 : part;
    if (back && !part) h = hour;
    if (h === 0 && hour === 1) h = 12;
    if (h === -1) h = 23;
  } else if ((m = s.match(/^half (\d{1,2})$/))) { h = +m[1]; min = 30; }
  else if ((m = s.match(/^(\d{1,2})(?:[:. ]?(\d\d))?$/))) { h = +m[1]; min = +(m[2] ?? 0); }
  else if (s === 'noon' || s === 'midday') { h = 12; min = 0; half = 'pm'; }
  else if (s === 'midnight') { h = 0; min = 0; }
  else return null;
  if (night && h === 12) h = 0; // "twelve tonight" is midnight, "two at night" is before dawn
  else if (night && h >= 1 && h <= 4) half = 'am';
  return h < 24 && min < 60 ? { h, m: min, half, tomorrow } : null;
}
/** The moment meant: the next one that fits. A few minutes ago still counts as today: then you are late. */
function moment(t, now) {
  if (t.in !== undefined) return t.in > 0 && t.in <= 600 ? Math.floor(now / MIN) * MIN + t.in * MIN : null;
  const hours = t.h > 12 || t.h === 0 ? [t.h] : t.half === 'am' ? [t.h % 12] : t.half === 'pm' ? [(t.h % 12) + 12] : [t.h % 12, (t.h % 12) + 12];
  const on = (h, days) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, t.m, 0, 0); return d.getTime(); };
  if (t.tomorrow) return on(t.h === 12 && !t.half ? 12 : hours[0], 1);
  return Math.min(...hours.map((h) => (on(h, 0) < now - GRACE ? on(h, 1) : on(h, 0))));
}

// ---- where the race stands
const ms = (g) => g.now().getTime(), floor = (t) => Math.floor(t / MIN) * MIN, dayOf = (t) => new Date(t).toDateString();
const which = (n) => (Number.isInteger(n) && n >= 0 && n < MINUTES.length ? n : 0);
/** Only what is sound of what was kept. */
function kept(g) {
  const s = g.load('state', {}) || {}, now = ms(g), r = s.run, l = s.last;
  const run = r && Number.isFinite(r.leave) && Number.isFinite(r.from) && r.leave < now + 2 * DAY && r.leave > now - 3 * DAY && r.from <= now + 5 * MIN && Array.isArray(r.taps) && r.taps.length <= MINUTES[which(r.set)].length && r.taps.every((t) => Number.isFinite(t) && t <= now + 5 * MIN && t > now - 3 * DAY)
    ? { set: which(r.set), leave: floor(r.leave), from: r.from, taps: [...r.taps] } : null;
  const last = l && Number.isInteger(l.at) && l.at >= 0 && l.at < 1440 ? { at: l.at, day: typeof l.day === 'string' ? l.day : '' } : null;
  const state = { set: which(s.set), run, last };
  // a run long over is put away: a finished one after an hour, a forgotten one after three
  if (run) { const out = run.taps.length === MINUTES[run.set].length; if (out ? now > run.taps.at(-1) + SHOWN : now > run.leave + OLD) state.run = null; }
  return state;
}
function race(run, now) {
  const mins = MINUTES[run.set], n = mins.length, done = run.taps.length, out = done === n, total = sum(mins);
  const at = floor(out ? run.taps[n - 1] : now), past = sum(mins.slice(0, done)), since = done ? floor(run.taps[done - 1]) : floor(Math.max(run.from, run.leave - total * MIN));
  const credit = out ? 0 : Math.max(0, Math.min(mins[done], Math.round((at - since) / MIN))), left = Math.round((run.leave - at) / MIN);
  return { n, done, out, total, at, slack: out ? left : left - (total - past - credit), you: out ? 1 : (past + Math.min(credit, mins[done] / 2)) / total, ghost: Math.max(0, Math.min(1, (total - left) / total)) };
}

// ---- the picture: a winding road to a front door
const WAY = [[34, 226], [94, 236], [158, 212], [204, 170], [268, 162], [318, 198], [366, 228], [432, 228], [478, 210], [520, 208]];
const ROAD = (() => { // the same soft curve through the points, in small straight pieces, so that dots sit on it exactly
  const at = (i) => WAY[Math.min(WAY.length - 1, Math.max(0, i))], out = [WAY[0]];
  for (let i = 0; i < WAY.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 1; k <= 6; k++) {
      const t = k / 6, u = 1 - t, one = (j) => u * u * u * b[j] + 3 * u * u * t * (b[j] + (c[j] - a[j]) / 6) + 3 * u * t * t * (c[j] - (d[j] - b[j]) / 6) + t * t * t * c[j];
      out.push([one(0), one(1)]);
    }
  }
  return out;
})();
const LONG = ROAD.reduce((list, p, i) => [...list, i ? list[i - 1] + Math.hypot(p[0] - ROAD[i - 1][0], p[1] - ROAD[i - 1][1]) : 0], []);
const round = (v) => Math.round(v * 10) / 10;
/** The point a share of the way along, and the part of the road between two shares. */
function spot(f) {
  const d = Math.max(0, Math.min(1, f)) * LONG.at(-1), i = Math.max(1, LONG.findIndex((x) => x >= d)), k = (d - LONG[i - 1]) / (LONG[i] - LONG[i - 1] || 1);
  return [round(ROAD[i - 1][0] + (ROAD[i][0] - ROAD[i - 1][0]) * k), round(ROAD[i - 1][1] + (ROAD[i][1] - ROAD[i - 1][1]) * k)];
}
const part = (from, to) => [spot(from), ...ROAD.filter((_, i) => LONG[i] > from * LONG.at(-1) && LONG[i] < to * LONG.at(-1)), spot(to)].flatMap(([x, y]) => [round(x), round(y)]);
function ghost(x, y) {
  const dome = [];
  for (let a = -90; a <= 90; a += 30) dome.push(x + 14 * Math.sin((a * Math.PI) / 180), y - 14 * Math.cos((a * Math.PI) / 180));
  return [
    { area: [...dome, x + 14, y + 16, x + 9, y + 11, x + 4.5, y + 16, x, y + 11, x - 4.5, y + 16, x - 9, y + 11, x - 14, y + 16].map(round), fill: 0, line: 11, width: 3 },
    { circle: [x - 5, y - 2, 2.8], fill: 15 }, { circle: [x + 5, y - 2, 2.8], fill: 15 },
  ];
}
const you = (x, y) => [{ circle: [x, y, 14], fill: 0, line: 15, width: 3 }, { circle: [x, y, 7], fill: 15 }];
/** A word beside the dot or the ghost. */
const tag = (text, x, y, align, light) => ({ text, at: [round(x), round(y)], size: 20, align, ...(light ? { light } : {}) });
/** The jump a finished step makes: an arc from where you were, and sparks where you land. */
function leap(from, to) {
  const [a, b] = spot(from), [x, y] = spot(to), arc = [];
  for (let i = 0; i <= 10; i++) { const k = i / 10; arc.push(round(a + (x - a) * k), round(b + (y - b) * k - 4 * 34 * k * (1 - k))); }
  return [{ path: arc, line: 15, width: 4, dash: [3, 9] }, ...[[-1, 0], [-0.8, -0.6], [0.8, -0.6], [1, 0]].map(([dx, dy]) => ({ path: [x + dx * 19, y + dy * 19, x + dx * 29, y + dy * 29].map(round), line: 15, width: 3 }))];
}
/** mins: the steps, done: how many are behind you, at: your share of the way, behind: the ghost's, open: the door stands open.
 *  names: the words for the two, when they are to be written. from: where you jumped from, just now. */
function road({ mins, done, at, behind, open, won, names, from }) {
  const total = sum(mins), shapes = [{ path: part(0, 1), line: 2, width: 22 }, { path: part(at, 1), line: 5, width: 2, dash: [8, 10] }];
  if (at > 0) shapes.push({ path: part(0, at), line: 10, width: 8 });
  if (!open && behind > at) shapes.push({ path: part(at, behind), line: 15, width: 4, dash: [2, 9] }); // what you are behind by
  mins.slice(0, -1).forEach((_, i) => {
    const [x, y] = spot(sum(mins.slice(0, i + 1)) / total), light = i < done ? 9 : i === done ? 15 : 4;
    shapes.push({ path: [x, y, x, y - 30], line: light, width: 3 }, { area: [x, y - 30, x + 17, y - 24, x, y - 18], fill: i < done ? 9 : i === done ? 15 : 0, line: light, width: 2 });
  });
  shapes.push({ path: [480, 140, 520, 104, 560, 140], line: 15, width: 3 }, { path: [488, 134, 488, 208, 552, 208, 552, 134], line: 8, width: 3 });
  if (open) shapes.push({ box: [502, 148, 36, 60], fill: 7 }, { area: [502, 148, 489, 158, 489, 220, 502, 208], fill: 0, line: 15, width: 3 });
  else shapes.push({ box: [502, 148, 36, 60], round: 3, line: 15, width: 3 }, { circle: [530, 180, 3.5], fill: 15 });
  if (won) shapes.push({ icon: 'star', at: [468, 118], size: 22 }, { icon: 'star', at: [556, 106], size: 18 }, { icon: 'star', at: [448, 162], size: 18, light: 9 });
  if (open) {
    const [gx, gy] = behind < 0.9 ? spot(behind) : [456, 188];
    shapes.push(...ghost(gx, Math.min(gy - 14, 222)), ...you(520, 188));
    if (names) shapes.push(tag(names.ghost, Math.max(40, Math.min(gx, 440)), Math.min(gy - 14, 222) - 30, 'center', 9));
  } else {
    const [gx, gy] = spot(behind), [x, y] = spot(at);
    // side by side on the road they would sit on each other: the ghost floats higher, and the words go beside them
    const close = Math.abs(gx - x) < 56, high = gy - (close ? 50 : 28);
    if (from !== undefined) shapes.push(...leap(from, at));
    shapes.push(...ghost(gx, high), ...you(x, y));
    if (names && close) {
      const side = x > 430 ? -1 : 1, align = side < 0 ? 'right' : 'left';
      shapes.push(tag(names.ghost, gx + side * 20, high, align, 9), tag(names.you, x + side * 21, y - 22, align));
    } else if (names) shapes.push(gx < 90 ? tag(names.ghost, Math.max(16, gx - 40), gy - 58, 'left', 9) : tag(names.ghost, Math.min(gx, 440), gy - 58, 'center', 9), tag(names.you, Math.min(x, 462), y - 36, 'center'));
  }
  return shapes;
}

let w, state, view = 'main', pick = 0, note = '', busy = false, drawn = '', hop = null, gone = null; // gone: the run just stopped, one touch brings it back
const HOP = 2500; // how long the jump is shown
const zh = (g) => g.lang !== 'en';
// Chinese screens use the 24-hour clock: "AM" and "PM" are not Chinese words
const clock = (g, t) => { if (!zh(g)) return g.time(new Date(t)); const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
/** An hour or more as hours and minutes. */
const span = (a) => fill(a % 60 ? w.span : w.hoursOnly, { h: Math.floor(a / 60), m: a % 60 });
/** How the minutes read, large: minutes, or hours and minutes when it is long. */
function amount(slack, early) {
  const a = Math.abs(slack), long = a >= 60;
  if (long) return { long, n: span(a), u: slack < 0 ? w.longLate : early ? w.longEarly : w.longSpare };
  return { long, n: String(a), u: slack < 0 ? w.late : slack > 0 ? (early ? w.early : w.spare) : w.level };
}
function screen(g) {
  const now = ms(g), run = state.run;
  if (view === 'change' && run) {
    const mins = MINUTES[pick], r = race(run, now);
    return { shapes: [
      { text: w.change, at: [16, 30], size: 20, light: 4 }, { text: w.sets[pick], at: [16, 68], size: 36, bold: true, room: 420 },
      { text: note || `${fill(w.leave, { t: clock(g, run.leave) })}  ·  ${w.newTime}`, at: [16, 110], size: 20, light: note ? 15 : 9, room: 440 },
      ...road({ mins, done: pick === run.set ? r.done : 0, at: pick === run.set ? r.you : 0, behind: pick === run.set ? r.ghost : Math.max(0, Math.min(1, 1 - (run.leave - floor(now)) / MIN / sum(mins))), open: false })],
    bottom: w.keysChange, words: `${w.change} ${w.sets[pick]}\n${note || w.newTime}` };
  }
  if (!run) {
    const set = state.set, mins = MINUTES[set], last = offer(g), example = !last && !note, back = gone && fill(w.again, { t: clock(g, gone.leave) });
    const title = note ? note : last ? fill(w.again, { t: clock(g, last) }) : w.ask, line = note ? `${w.retry} ${w.like}` : last ? '' : w.like;
    const shapes = [
      { text: title, at: [16, 34], size: 36, bold: true, room: 544 }, ...(back || line ? [{ text: back || line, at: [16, 74], size: 20, room: 544 }] : []),
      { text: fill(w.summary, { s: w.sets[set], n: mins.length, m: sum(mins) }), at: [16, 106], size: 20, light: 4 },
      ...road({ mins, done: 2, at: (mins[0] + mins[1]) / sum(mins), behind: mins[0] / sum(mins) * 0.6, open: false, names: { you: w.you, ghost: w.ghost } })];
    if (example) shapes.push({ text: w.example, at: [560, 76], size: 20, light: 4, align: 'right' });
    return { shapes, bottom: back ? w.keysStopped : last && !note ? w.keysAgain : w.keysAsk, words: [title, back || line, w.sets[set]].filter(Boolean).join('\n') };
  }
  const r = race(run, now), mins = MINUTES[run.set], { n, u, long } = amount(r.slack, r.out);
  const head = r.out ? (r.slack > 0 ? w.won : r.slack < 0 ? w.lost : w.even) : r.done ? w.steps[run.set][r.done] : fill(w.leave, { t: clock(g, run.leave) });
  const sub = r.out ? fill(w.out, { a: clock(g, r.at), b: clock(g, run.leave) }) : r.done ? fill(w.now, { m: mins[r.done], t: clock(g, run.leave) }) : fill(w.first, { a: w.steps[run.set][0], m: mins[0] });
  // until it is time for the first step the ghost stands at the start: then it says when it sets off
  const sets = run.leave - r.total * MIN, names = { you: w.you, ghost: !r.out && sets > now ? fill(w.starts, { t: clock(g, sets).replace(/\s*[AP]M$/i, '') }) : w.ghost };
  return { shapes: [
    { text: n, at: [16, 58], size: long ? 48 : 96, bold: true }, { text: u, at: [18, 120], size: 20, light: r.slack < 0 ? 15 : 9 },
    { text: head, at: [560, 34], size: 36, bold: true, align: 'right', room: 296 }, { text: sub, at: [560, 72], size: 20, light: 9, align: 'right', room: 296 },
    ...road({ mins, done: r.done, at: r.you, behind: r.ghost, open: r.out, won: r.out && r.slack > 0, names, from: hop && now < hop.until ? hop.from : undefined })],
  bottom: r.out ? w.keysDone : r.done ? w.keysRun : w.keysFirst,
  words: `${fill(w.words, { n, u })}\n${r.out || !r.done ? head : fill(w.wNow, { a: head })}\n${sub}` };
}
/** Last time's leaving time, offered again when it is close ahead. */
function offer(g) {
  const l = state.last, now = ms(g);
  if (!l || l.day === dayOf(now)) return null;
  const d = new Date(now); d.setHours(Math.floor(l.at / 60), l.at % 60, 0, 0);
  return d.getTime() > now && d.getTime() <= now + OLD ? d.getTime() : null;
}
function draw(g) {
  const picture = screen(g), key = JSON.stringify(picture);
  if (key === drawn) return;
  drawn = key; g.draw(picture);
}
/** The line on the first screen, the reminder at leaving time, and before the first step the one to begin: at leaving time it is too late for that. */
function tell(g) {
  const run = state.run, on = run && run.taps.length < MINUTES[run.set].length && run.leave > ms(g);
  g.remind(null);
  if (!on) return g.home(null);
  const first = run.leave - sum(MINUTES[run.set]) * MIN;
  if (!run.taps.length && first > ms(g) + MIN) g.remind(first, fill(w.begin, { a: w.steps[run.set][0], t: clock(g, run.leave) }));
  g.remind(run.leave, w.remind);
  g.home(fill(w.home, { t: clock(g, run.leave) }), run.leave);
}
function begin(g, leave) {
  const d = new Date(leave), old = state.run;
  // a new time for the same steps keeps what is done already
  const same = old && old.set === state.set && old.taps.length < MINUTES[old.set].length;
  state.run = { set: state.set, leave, from: same ? old.from : ms(g), taps: same ? old.taps : [] };
  state.last = { at: d.getHours() * 60 + d.getMinutes(), day: '' };
  view = 'main'; note = ''; hop = gone = null;
  g.save('state', state); tell(g);
}
function stop(g) {
  if (state.last) state.last.day = '';
  gone = state.run; state.run = null; view = 'main'; note = w.stopped;
  g.save('state', state); tell(g);
}
const named = (text) => NAMES.findIndex((name) => name.test(String(text).toLowerCase()));
async function listen(g) {
  busy = true;
  let said = '';
  try { said = String(await g.listen(w.hint) ?? '').trim(); } catch (error) { busy = false; note = String(error.message || w.nothing).slice(0, 60); return draw(g); }
  busy = false;
  if (!said) { note = w.nothing; return draw(g); }
  if (state.run && /^(?:stop|cancel|停|停止|取消|不走了)[.。!！]?$/i.test(said)) return stop(g) ?? draw(g);
  const set = named(said), t = readTime(said.replace(/^(?:(?:we|i)(?: have to| need to| must)? leave|(?:we're|i'm) leaving|leaving|leave)?(?: for (?:the )?(?:work|office|school|airport))?\s*(?:at\s+)?|[.!。！]+$/gi, '').replace(/(?:出门|出門|出发|出發)/g, '')), leave = t && moment(t, ms(g));
  if (set >= 0) state.set = set;
  else if (state.run) state.set = view === 'change' ? pick : state.run.set;
  if (leave) { begin(g, leave); return draw(g); }
  // a set named alone changes the steps; with a time beside it that was not understood, that is said, and a run stays as it is
  if (set >= 0) { note = /\d|half|quarter|noon|[点點]/.test(digits(said.toLowerCase())) ? w.what : ''; pick = set; if (state.run && note) state.set = state.run.set; else if (state.run && state.run.set !== set) { state.run.set = set; state.run.taps = []; } g.save('state', state); if (state.run) tell(g); return draw(g); }
  note = w.what; draw(g);
}
function choose(g, by) {
  if (gone || (!note && offer(g))) { gone = null; note = ''; if (state.last) state.last.day = dayOf(ms(g)); g.save('state', state); return draw(g); } // not that time again: another can be said
  state.set = (state.set + by + MINUTES.length) % MINUTES.length; note = '';
  g.save('state', state); draw(g);
}

app({
  start(g) {
    w = zh(g) ? ZH : EN; state = kept(g); view = 'main'; note = ''; busy = false; drawn = ''; hop = gone = null;
    draw(g);
    if (state.run) tell(g);
  },
  tap(g) {
    if (busy) return;
    if (gone) { state.run = gone; gone = null; note = ''; g.save('state', state); tell(g); return draw(g); }
    const run = state.run;
    if (view === 'change' || (!run && (note || !offer(g)))) return listen(g);
    if (!run) { begin(g, offer(g)); return draw(g); }
    if (run.taps.length === MINUTES[run.set].length) { state.run = null; note = ''; state.last && (state.last.day = dayOf(ms(g))); g.save('state', state); return draw(g); }
    hop = { from: race(run, ms(g)).you, until: ms(g) + HOP };
    run.taps.push(ms(g)); g.save('state', state);
    tell(g); draw(g);
  },
  up(g) {
    if (busy) return;
    const run = state.run;
    if (!run) return choose(g, -1);
    if (view === 'change') {
      if (pick !== run.set) { run.set = state.set = pick; run.taps = []; g.save('state', state); tell(g); }
      view = 'main'; note = ''; return draw(g);
    }
    if (!run.taps.length) { stop(g); return draw(g); }
    hop = null; run.taps.pop(); g.save('state', state); tell(g); draw(g);
  },
  down(g) {
    if (busy) return;
    const run = state.run;
    if (!run) return choose(g, 1);
    if (run.taps.length === MINUTES[run.set].length) return;
    if (view === 'change') pick = (pick + 1) % MINUTES.length;
    else { view = 'change'; pick = run.set; }
    note = ''; draw(g);
  },
  tick(g) {
    if (busy) return;
    if (state.run) { const now = kept(g).run; if (!now) { state.run = null; view = 'main'; g.save('state', state); tell(g); } }
    draw(g);
  },
  said(g, words, found) {
    w = zh(g) ? ZH : EN; state = kept(g); view = 'main'; note = ''; drawn = ''; hop = gone = null;
    if (/stop|停止/.test(found.say)) { if (!state.run) return false; if (!found.ask) stop(g); draw(g); return found.ask ? undefined : w.stopped; }   // asked again after an undo: the run goes on
    if (!found.ask) {
      const t = readTime(found.text ?? ''), leave = t && moment(t, ms(g));
      if (!leave) return false; // not a time of day: not mine
      const set = named(words);
      if (set >= 0) state.set = set;
      begin(g, leave);
    } else if (!state.run) return false;
    draw(g);
    const r = race(state.run, ms(g));
    const a = Math.abs(r.slack), m = a >= 60 ? span(a) : a === 1 ? w.minute : fill(w.minutes, { m: a });
    return r.out ? w.sayDone : fill(r.slack < 0 ? w.sayLate : w.saySpare, { t: clock(g, state.run.leave), m });
  },
});
