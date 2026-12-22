// Meeting Pilot: a small plane flies round a ring, the time left in a meeting, to read in half a second. The points to
// talk about, said once at the start, are marks on the ring; a tap ticks one off. The last five minutes
// are five blocks, the last minute is a row of seconds. At the end: how long each point took.
// The time comes from the calendar, or from a swipe. Of the calendar only a number is kept. The line below stays short:
// CanUEven may put the word Sample before it.
const EN = {
  meeting: 'Meeting', wait: 'Looking for your meeting...',
  min: 'min', sec: 'sec', left: 'min left', leftHours: 'left', hours: 'in all', long: '{h} h', both: '{h} h {m}', begun: '{t} has begun', leftSec: 'sec left', over: 'min over', until: 'until {t}', soon: 'min to go', soonHours: 'to go',
  own: 'How long is\nyour meeting?', ownSay: 'Ends at {t}', keysPick: 'Tap: start   Up: longer   Down: shorter', keysShortest: 'Tap: start   Up: longer', keysLongest: 'Tap: start   Down: shorter', keysMeetings: 'Tap: start   Up: longer   Down: meetings', keysNext: 'Tap: start now   Swipe: another', keysEarly: 'Swipe: another',
  ask: 'What will you\ntalk about?', askSay: 'Say the points, with "next" between them. They become marks on the ring.', keysAsk: 'Tap: talk   Up: back   Down: skip', keysAskAgain: 'Tap: talk   Swipe: keep them', hint: 'Say "next" between them: budget, next, hiring', hintOne: 'Say it again, or say "delete"', fix: 'Which one?', anew: 'All of them again', back: 'All is right', keysFix: 'Tap: say it again   Swipe: next', keysAnew: 'Tap: talk   Swipe: next', keysBack: 'Tap: go on   Swipe: next', nothing: 'I heard nothing. Tap to try again.',
  then: 'Then: {t}', last: 'The last point', all: 'All points done', allSay: 'You could finish early.', quiet: '5 minutes left', wrap: 'Time to wrap up', up: 'Time is up', few: 'Last minute',
  keysTick: 'Tap: done   Up: undo   Down: more', keysFirst: 'Tap: done   Up: change   Down: more', keysUndo: 'Tap: points   Up: undo   Down: more', keysNone: 'Tap: add your points   Swipe: more', keysEnd: 'Tap: finish   Up: undo   Down: more', keysOver: 'Tap: finish   Swipe: more',
  more: 'What now?', finish: 'Tap: end the meeting', add: 'Down: 5 minutes more', again: 'Up: back', keysMore: 'Tap: end   Up: back   Down: +5 min',
  sum: 'Where the time went', early: '{n} min early', late: '{n} min over', exact: 'Right on time', rest: 'The rest', notDone: 'not reached', well: 'Well flown.', keysSum: 'Tap: next meeting   Swipe: go on', remind: 'Your meeting: 5 minutes left', short: '< 1', silent: 'Your calendar did not answer', saidLeft: '{n} left, until {t}', saidOver: 'Time was up at {t}, {n} min ago', points: 'points', onePoint: 'point', forThis: 'For this meeting', forNext: 'For your next meeting', stop: '. ', and: ', ', colon: ': ', silence: 'I heard nothing',
};
const ZH = {
  meeting: '会议', wait: '正在找你的会议……',
  min: '分钟', sec: '秒', left: '剩余分钟', leftHours: '剩余', hours: '一共', long: '{h}小时', both: '{h}小时{m}分', begun: '{t} 已经开始', leftSec: '秒', over: '超出分钟', until: '到{t}', soon: '分钟后开始', soonHours: '后开始',
  own: '会议开\n多久？', ownSay: '{t}结束', keysPick: '轻点：开始   上滑：加长   下滑：缩短', keysShortest: '轻点：开始   上滑：加长', keysLongest: '轻点：开始   下滑：缩短', keysMeetings: '轻点：开始   上滑：加长   下滑：看会议', keysNext: '轻点：现在开始   滑动：换一个', keysEarly: '滑动：换一个',
  ask: '要谈\n哪几点？', askSay: '中间说“下一个”，它们会变成圆环上的记号。', keysAsk: '轻点：请说   上滑：返回   下滑：跳过', keysAskAgain: '轻点：重新说   滑动：保留', hint: '中间说“下一个”：预算，下一个，招聘', hintOne: '重新说一遍，或者说“删掉”', fix: '改哪一点？', anew: '全部重新说', back: '都对了', keysFix: '轻点：重新说   滑动：下一点', keysAnew: '轻点：说出来   滑动：下一点', keysBack: '轻点：继续   滑动：下一点', nothing: '没有听到。轻点再试。',
  then: '接着：{t}', last: '最后一点', all: '都谈完了', allSay: '可以提前结束。', quiet: '还剩5分钟', wrap: '该收尾了', up: '时间到了', few: '最后一分钟',
  keysTick: '轻点：谈完   上滑：撤回   下滑：更多', keysFirst: '轻点：谈完   上滑：修改   下滑：更多', keysUndo: '轻点：要点   上滑：撤回   下滑：更多', keysNone: '轻点：加上要点   滑动：更多', keysEnd: '轻点：结束   上滑：撤回   下滑：更多', keysOver: '轻点：结束   滑动：更多',
  more: '接下来？', finish: '轻点：结束会议', add: '下滑：再加5分钟', again: '上滑：返回', keysMore: '轻点：结束   上滑：返回   下滑：加5分',
  sum: '时间花在哪里', early: '提前{n}分钟', late: '超出{n}分钟', exact: '准时结束', rest: '其余', notDone: '没谈到', well: '飞得漂亮。', keysSum: '轻点：下一个会议   滑动：继续', remind: '你的会议还剩5分钟', short: '< 1', silent: '日历没有回应', saidLeft: '还剩{n}，到{t}', saidOver: '{t}就到时间了，已超出{n}分钟', points: '点', onePoint: '点', forThis: '这次会议要谈', forNext: '下次会议要谈', stop: '。', and: '、', colon: '：', silence: '没有听到',
};
const HANT = {
  ...ZH, meeting: '會議', wait: '正在找你的會議……', min: '分鐘', left: '剩餘分鐘', leftHours: '剩餘', hours: '一共', long: '{h}小時', both: '{h}小時{m}分', begun: '{t} 已經開始', over: '超出分鐘', soon: '分鐘後開始', soonHours: '後開始',
  own: '會議開\n多久？', ownSay: '{t}結束', keysPick: '輕點：開始   上滑：加長   下滑：縮短', keysShortest: '輕點：開始   上滑：加長', keysLongest: '輕點：開始   下滑：縮短', keysMeetings: '輕點：開始   上滑：加長   下滑：看會議', keysNext: '輕點：現在開始   滑動：換一個', keysEarly: '滑動：換一個',
  ask: '要談\n哪幾點？', askSay: '中間說「下一個」，它們會變成圓環上的記號。', keysAsk: '輕點：請說   上滑：返回   下滑：跳過', keysAskAgain: '輕點：重新說   滑動：保留', hint: '中間說「下一個」：預算，下一個，招聘', hintOne: '重新說一遍，或者說「刪掉」', fix: '改哪一點？', anew: '全部重新說', back: '都對了', keysFix: '輕點：重新說   滑動：下一點', keysAnew: '輕點：說出來   滑動：下一點', keysBack: '輕點：繼續   滑動：下一點', nothing: '沒有聽到。輕點再試。',
  then: '接著：{t}', last: '最後一點', all: '都談完了', allSay: '可以提前結束。', quiet: '還剩5分鐘', wrap: '該收尾了', up: '時間到了', few: '最後一分鐘',
  keysTick: '輕點：談完   上滑：撤回   下滑：更多', keysFirst: '輕點：談完   上滑：修改   下滑：更多', keysUndo: '輕點：要點   上滑：撤回   下滑：更多', keysNone: '輕點：加上要點   滑動：更多', keysEnd: '輕點：結束   上滑：撤回   下滑：更多', keysOver: '輕點：結束   滑動：更多',
  more: '接下來？', finish: '輕點：結束會議', add: '下滑：再加5分鐘', keysMore: '輕點：結束   上滑：返回   下滑：加5分',
  sum: '時間花在哪裡', early: '提前{n}分鐘', late: '超出{n}分鐘', exact: '準時結束', rest: '其餘', notDone: '沒談到', well: '飛得漂亮。', keysSum: '輕點：下一個會議   滑動：繼續', remind: '你的會議還剩5分鐘', silent: '日曆沒有回應', saidLeft: '還剩{n}，到{t}', saidOver: '{t}就到時間了，已超出{n}分鐘', points: '點', onePoint: '點', forThis: '這次會議要談', forNext: '下次會議要談', silence: '沒有聽到',
};
const MIN = 60000, LENGTHS = [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120], MOST = 6, USUAL = LENGTHS.indexOf(30), EARLY = 30 * MIN;      // EARLY: a tap starts a meeting of the calendar at most so long before its time
const X = 140, Y = 128, R = 106;                       // the ring
/** The words of a screen, for glasses that take no pictures: lines of 44 letters, seven at most. */
const inLines = (words) => {
  const room = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0), out = [];
  for (const line of words.split('\n')) { out.push(''); for (const part of line.match(/[^\s\u2e80-\uffef]{1,40}\s*|./gu) ?? []) { if (room((out.at(-1) + part).trimEnd()) > 44) out.push(''); out[out.length - 1] += part; } }
  const kept = out.map((l) => l.trim()).filter(Boolean); if (kept.length > 7) kept.splice(6, kept.length, '...');
  return kept.join('\n');
};
let w, screen = 'wait', events = [], picks = [], at = 0, over = [], m = null, busy = false, fresh = false, note = '', length = USUAL, shown = '', film = 0, row = 0;
// picks: the next meetings of the calendar; at: the one that is shown, or picks.length for the dial with one of the LENGTHS
// m, the meeting that runs: { start, end, plan, from (when the first point began), points: [said], ticks: [times], key, title, ended, steps: [what a swipe up takes back: 0 for a tick, or the end before 5 minutes were added] }

const ms = (g) => g.now().getTime();
const say = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
let clock = String, left;                  // clock: g.time, the way the phone writes it. left: the line on the first screen of the glasses
/** While a meeting runs, the first screen says until when. */
function leave(g) {
  const line = m && !m.ended && m.end > ms(g) ? say(w.until, { t: clock(m.end) }) : '';
  if (line !== left) { left = line; g.home(line || null, line ? m.end : null); }
}
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
function mark(text) { let a = 7, b = 52711; for (const c of text) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761) ^ (a >>> 13); b = Math.imul(b ^ n, 1597334677) ^ (b >>> 15); } return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`; }

// ---- keeping: the times and the points said here; the name of a meeting stays in the calendar. 
function keep(g) { if (m) { const { title, ...rest } = m; g.save('meeting', rest); } }
function remind(g, it = m, least = 6 * MIN) {
  if (!it) return;
  try { g.remind(null); if (!it.ended && it.end - ms(g) > least) g.remind(it.end - 5 * MIN, w.remind); } catch { /* the ring says it too */ }
}
/** The meeting that was kept. Of one that is damaged, or has not begun by this clock, only the mark is left. */
function read(g) {
  const k = g.load('meeting', null), all = (list, kind) => Array.isArray(list) && list.every((x) => typeof x === kind);
  if (!k || typeof k !== 'object') return null;
  const key = typeof k.key === 'string' ? k.key : '', steps = k.steps ?? [], ended = k.ended || 0;
  return all([k.start, k.end, k.plan, k.from, ended], 'number') && k.end > k.start && k.start < ms(g) + 60 * MIN && all(k.points, 'string') && all(k.ticks, 'number') && all(steps, 'number') ? { ...k, key, ticks: k.ticks.slice(0, k.points.length), steps, ended } : { key };      // no tick without its point
}

async function look(g) {
  busy = true; screen = 'wait'; draw(g);
  const kept = m ?? read(g); let known = [];
  if (!m && kept?.end) remind(g, kept, 5 * MIN);                                  // gone when CanUEven was closed. Set before the calendar is asked: that can take a while
  try {
    // a calendar leaves out what is over: the meeting that was kept is asked for from its start, for its name
    const since = !m && kept?.key && kept.end > ms(g) - 60 * MIN && kept.start < ms(g) ? new Date(kept.start) : null, two = (n) => String(n).padStart(2, '0');
    const answer = await g.use('calendar', 'events', since ? { from: `${since.getFullYear()}-${two(since.getMonth() + 1)}-${two(since.getDate())}T${two(since.getHours())}:${two(since.getMinutes())}`, days: 3, most: 50 } : { days: 2, most: 30 }), now = ms(g);
    known = (Array.isArray(answer?.events) ? answer.events : []).filter((e) => e && !e.allDay).map((e) => ({ title: clean(e.title) || w.meeting, where: clean(e.where), start: new Date(e.start).getTime(), end: new Date(e.end).getTime() }))
      .map((e) => ({ ...e, key: mark(`${e.start} ${e.title}`) })).sort((a, b) => a.start - b.start);
    events = known.filter((e) => e.end > now + MIN && e.end > e.start && e.start < now + 12 * 60 * MIN);
  } catch (error) { events = []; note = ['said-no', 'not-connected'].includes(error.code) ? '' : w.silent; }                                                // without a calendar: a swipe sets the time
  busy = false;
  if (m?.ended) g.save('meeting', { key: m.key, seen: true });                    // its summary was read
  const now = ms(g), live = events.filter((e) => e.start <= now + MIN && !over.includes(e.key) && e.key !== kept?.key).at(-1);
  if (live && kept && !m && now > kept.end + (kept.points?.length ? 5 * MIN : 0)) return begin(g, live);              // the one before was never finished
  if (kept?.end && !m && now < kept.end + 60 * MIN && (!kept.ended || now - kept.ended < 10 * MIN)) {   // opened again during or just after a meeting
    m = { ...kept, title: known.find((e) => e.key === kept.key)?.title ?? w.meeting }; screen = m.ended ? 'sum' : 'run'; return draw(g);
  }
  if (live) return begin(g, live);
  return choose(g);
}
function choose(g) {
  const now = ms(g);
  picks = [...events.filter((e) => !over.includes(e.key) && e.end > now).slice(0, 3)];
  at = 0; length = USUAL; m = null; screen = 'pick'; draw(g);
}
/** What a tap on the first screen starts: a meeting of the calendar that is near, or the time on the dial. */
const picked = (now) => (at === picks.length ? { length: LENGTHS[length] } : picks[at].start - now <= EARLY ? picks[at] : null);
function begin(g, e) {
  const now = ms(g), early = !e.length && e.start > now + MIN;
  const start = e.length || early ? now : e.start, end = e.length ? now + e.length * MIN : early ? now + e.end - e.start : e.end;
  const ahead = g.load('ahead', null), points = ahead && now - ahead.on < 12 * 60 * MIN ? ahead.points : [];      // said before it, with the app closed
  if (ahead) g.save('ahead', null);
  m = { start, end, plan: end, from: now, points, ticks: [], key: e.key ?? '', title: e.title ?? w.meeting, ended: 0, steps: [] };
  screen = (e.length || early) && !points.length ? 'ask' : 'run'; fresh = screen === 'ask'; note = ''; keep(g); remind(g); draw(g);
}

/** Another meeting of the calendar that has begun, once the planned end of this one is over. */
const waiting = (g) => (m && !m.ended && ms(g) >= m.plan ? events.filter((e) => e.key !== m.key && !over.includes(e.key) && e.start <= ms(g) && e.end > ms(g) + MIN).at(-1) : undefined);

// ---- drawing
const text = (words, x, y, size, more) => ({ text: words, at: [x, y], size, ...more });
const on = (a, r) => [X + r * Math.sin((a * Math.PI) / 180), Y - r * Math.cos((a * Math.PI) / 180)];
/** The number in the middle of the ring, with what it counts below. */
const middle = (n, unit, light = 15) => [text(String(n), X, Y - 10, /小[时時].*分/.test(n) ? 29 : /[h小]/.test(n) ? (String(n).length > 6 ? 42 : 48) : String(n).length > 3 ? 54 : String(n).length > 2 ? 68 : 88, { bold: true, align: 'center', light }), text(unit, X, Y + 46, 20, { align: 'center', light: 10, room: 150 })];
const lines = (words, x, y, size, room = 278, more = {}) => words.split('\n').map((l, i) => text(l, x, y + i * size * 1.18, size, { bold: true, room, ...more }));
/** Large words at the right: smaller when there are many. */
const title = (t, y) => { let wide = 0; for (const c of t) wide += c > '\u2e7f' ? 1.8 : 1; return text(t, 284, y, wide > 30 ? 28 : 34, { bold: true, room: 276, lines: 2 }); };
/** 90 minutes are "1 h 30": a colon is only for a time of day. */
const list = (n) => (n > 59 ? say(n % 60 ? w.both : w.long, { h: Math.floor(n / 60), m: w === EN ? String(n % 60).padStart(2, '0') : n % 60 }) : String(n));

function pickScreen(g) {
  const now = ms(g), shapes = [], e = picks[at] ?? { length: LENGTHS[length] };
  if (!e.length) {                                                                        // the next meeting: the ring closes in on its start
    const wait = Math.max(0, e.start - now), n = Math.max(1, Math.ceil(wait / MIN)), part = Math.min(360, (wait / (60 * MIN)) * 360);
    for (let i = 0; i < 60; i++) shapes.push({ path: [...on(i * 6, R - 8), ...on(i * 6, R + 8)], line: i * 6 < part ? 13 : 3, width: 4 });
    shapes.push(...middle(list(n), n > 59 ? w.soonHours : w.soon), title(e.title, 84), text(`${clock(e.start)} - ${clock(e.end)}`, 284, 150, 24, { light: 12 }));
    if (e.where) shapes.push({ icon: 'pin', at: [294, 188], size: 22, light: 8 }, text(e.where, 312, 188, 20, { light: 9, room: 244 }));
    return { shapes, bottom: picked(now) ? w.keysNext : w.keysEarly, words: `${list(n)} ${n > 59 ? w.soonHours : w.soon}: ${e.title}\n${clock(e.start)} - ${clock(e.end)}${e.where ? `, ${e.where}` : ''}` };
  }
  const part = Math.min(360, e.length * 6), end = clock(now + e.length * MIN);                // a dial of one hour; what is more goes round again
  shapes.push({ circle: [X, Y, R], line: 1, width: 12 }, { arc: [X, Y, R, 0, part], line: 14, width: 12, blunt: true });
  if (e.length > 60) shapes.push({ arc: [X, Y, R - 17, 0, (e.length - 60) * 6], line: 9, width: 6 });
  for (let i = 0; i < 12; i++) shapes.push({ path: [...on(i * 30, R - 7), ...on(i * 30, R + 7)], line: 0, width: 3 });
  if (part < 360) shapes.push({ circle: [...on(part, R), 13], fill: 15 });
  shapes.push(...middle(e.length, w.min), ...lines(w.own, 284, 84, 33), { icon: 'flag', at: [296, 176], size: 24, light: 9 }, text(say(w.ownSay, { t: end }), 316, 176, 22, { light: 11 }));
  if (note) shapes.push(text(note, 284, 218, 19, { light: 8, room: 276 }));
  return { shapes, bottom: length === LENGTHS.length - 1 ? w.keysLongest : length ? w.keysPick : picks.length ? w.keysMeetings : w.keysShortest, words: `${w.own.replace('\n', ' ')} ${e.length} ${w.min}\n${say(w.ownSay, { t: end })}` };
}
function askScreen() {
  const shapes = [{ circle: [X, Y, R], line: 2, width: 6 }];
  [0, 72, 144, 216, 288].forEach((a, i) => shapes.push({ circle: [...on(a, R), 15], fill: 0, line: 15 - i * 2, width: 4 }));
  shapes.push({ icon: 'speech', at: [X, Y + 3], size: 96, width: 5 }, ...lines(w.ask, 284, 66, 33), text(note || w.askSay, 284, 172, 21, { light: note ? 14 : 10, room: 272, lines: 3 }));
  return { shapes, bottom: m.points.length ? w.keysAskAgain : w.keysAsk, words: `${w.ask.replace('\n', ' ')}\n${note || w.askSay}` };
}
/** What the ring shows now. Below five minutes it is another ring, so that a glance is enough. */
function phase(g) {
  const left = m.end - ms(g);
  if (left <= 0) return { kind: 'over', n: Math.floor(-left / MIN) };
  if (left <= MIN) return { kind: 'last', n: Math.ceil(left / 5000) * 5 };
  return { kind: left <= 5 * MIN ? 'five' : 'long', n: Math.ceil(left / MIN) };
}
/** The plane that flies round the ring; it leaves a dotted trail. */
const plane = (a, scale = 1.3) => ({ group: [{ area: [16, 0, 11, 3, 4, 3, -4, 16, -8, 16, -4, 3, -11, 3, -15, 8, -18, 8, -15.5, 0, -18, -8, -15, -8, -11, -3, -4, -3, -8, -16, -4, -16, 4, -3, 11, -3], fill: 15, line: 0, width: 4 }, { area: [16, 0, 11, 3, 4, 3, -4, 16, -8, 16, -4, 3, -11, 3, -15, 8, -18, 8, -15.5, 0, -18, -8, -15, -8, -11, -3, -4, -3, -8, -16, -4, -16, 4, -3, 11, -3], fill: 15 }], at: on(a, R), turn: a, scale });
function ring(p, pop) {
  const out = [], points = m.points.length;
  if (p.kind === 'over') {
    for (let i = 0; i < 12; i++) out.push({ arc: [X, Y, R, i * 30 + 5, i * 30 + 25], line: 15, width: 5, blunt: true }, { arc: [X, Y, R - 13, i * 30 + 5, i * 30 + 25], line: 4, width: 4, blunt: true });
    return [...out, plane(p.n * 30), ...middle(p.n ? `+${p.n}` : '0', p.n ? w.over : w.left)];   // round and round, waiting to land
  }
  if (p.kind === 'last') {
    for (let i = 0; i < 60; i++) out.push({ path: [...on(i * 6, R - 13), ...on(i * 6, R + 11)], line: i >= 60 - p.n ? 15 : 3, width: 4 });
    return [...out, ...middle(p.n, w.leftSec)];
  }
  if (p.kind === 'five') {
    for (let i = 0; i < 5; i++) { const lit = i >= 5 - p.n; out.push({ arc: [X, Y, R - 3, i * 72 + 5, i * 72 + 67], line: lit ? 15 : 2, width: lit ? 17 : 6, blunt: true }); }
    return [...out, plane((5 - p.n) * 72, 1.5), ...middle(p.n, w.left)];
  }
  const long = m.end - m.start, gone = Math.min(359, Math.max(0, ((long - p.n * MIN) / long) * 360));
  out.push({ arc: [X, Y, R, 0, gone], line: 7, width: 5, dash: [1, 11] }, { arc: [X, Y, R, gone, 360], line: 10, width: 9, blunt: true });
  // each point has the same share of the time from when they were said: its mark is where it should be done
  const first = ((m.from - m.start) / long) * 360;
  for (let i = 0; i < Math.min(points, pop ?? points); i++) {
    const [x, y] = on(first + ((360 - first) * (i + 1)) / points, R), done = i < m.ticks.length, now = i === m.ticks.length;
    out.push({ circle: [x, y, now ? 16 : 13], fill: done ? 15 : 0, line: 15, width: now ? 5 : 3 });
    if (done) out.push({ group: [{ path: [-6, 0, -1.5, 5, 6, -5], line: 0, width: 4 }], at: [x, y] }); else if (now) out.push({ circle: [x, y, 5], fill: 15 });
  }
  return [...out, plane(gone), ...middle(list(p.n), p.n > 59 ? w.leftHours : w.left)];
}
/** A name that leaves room for the words after it. */
const short = (t) => { let room = 28; const kept = [...t].filter((c) => (room -= c > '\u2e7f' ? 2 : 1) >= 0).join(''); return kept === t ? t : `${kept.trim()}...`; };
function runScreen(g, pop) {
  const p = phase(g), shapes = ring(p, pop), points = m.points.length, k = m.ticks.length, ends = say(w.until, { t: clock(m.end) }), late = p.kind === 'over', next = waiting(g);
  const quiet = next ? say(w.begun, { t: short(next.title) }) : late ? w.up : p.kind === 'last' ? w.few : p.kind === 'five' ? (p.n === 5 ? w.quiet : w.wrap) : '';
  const big = points ? (k < points ? m.points[k] : w.all) : m.title, small = points ? (k < points - 1 ? say(w.then, { t: m.points[k + 1] }) : k < points ? w.last : p.kind === 'long' ? w.allSay : '') : '';
  shapes.push(text(points ? `${ends}, ${m.title}` : ends, 284, 44, 20, { light: 9, room: 276 }), title(big, 107));
  if (small) shapes.push(text(small, 284, 168, 21, { light: 9, room: 276 }));
  const y = !points ? 176 : next ? 214 : 206;
  if (quiet) shapes.push({ icon: late && !next ? 'flag' : 'bell', at: [296, y], size: 26 }, text(quiet, 318, y, 22, { light: 14, room: 240, lines: 2 }));
  else for (let i = 0; i < points; i++) shapes.push({ box: [284 + i * 34, 206, 26, 7], round: 3, fill: i < k ? 13 : i === k ? 6 : 2 });
  const bottom = late && next ? w.keysOver : points ? (k === points ? w.keysEnd : m.steps.length ? w.keysTick : w.keysFirst) : late ? w.keysOver : m.steps.length ? w.keysUndo : w.keysNone;
  const time = late ? `${p.n} ${w.over}` : p.kind === 'last' ? `${p.n} ${w.leftSec}` : `${list(p.n)} ${p.n > 59 ? w.leftHours : w.left}`;
  return { shapes, bottom, words: `${quiet ? `${quiet}. ` : ''}${time}, ${ends}\n${[big, small].filter(Boolean).join('. ')}` };
}
/** Which point to say again, beside the ring. */
function fixScreen(g) {
  const p = phase(g), shapes = ring(p), rows = [...m.points, w.anew, w.back], high = Math.min(38, 212 / rows.length), n = m.points.length;
  shapes.push(text(note || w.fix, 284, 24, 22, { bold: true, room: 276 }));
  rows.forEach((t, i) => {
    const y = 40 + high * (i + 0.5), on = i === row, light = on ? 15 : 9;
    if (on) shapes.push({ box: [280, y - high / 2 + 1, 284, high - 2], round: 8, line: 15, width: 2 });
    shapes.push(i < n ? { circle: [298, y, 6], line: light, width: 2 } : { icon: i === n ? 'speech' : 'check', at: [298, y], size: 20, light }, text(t, 316, y + 1, 20, { bold: on, light, room: 240, lines: 1 }));
  });
  return { shapes, bottom: row < n ? w.keysFix : row === n ? w.keysAnew : w.keysBack, words: `${note || w.fix}\n${rows[row]}` };
}
function moreScreen(g) {
  const p = phase(g), shapes = [...ring(p), ...lines(w.more, 284, 48, 34)];
  [['up', w.again], ['check', w.finish], ['plus', w.add]].forEach(([icon, t], i) => shapes.push({ circle: [306, 104 + i * 54, 20], line: i === 1 ? 15 : 7 }, { icon, at: [306, 104 + i * 54], size: 24, light: i === 1 ? 15 : 10 }, text(t.split(/: |：/)[1], 338, 104 + i * 54, 22, { light: i === 1 ? 15 : 11, room: 222 })));
  return { shapes, bottom: w.keysMore, words: `${w.more}\n${w.finish}. ${w.add}. ${w.again}` };
}
/** The whole meeting as a ring of parts, one for each point: the longest is bright, and a bar behind each name shows how long it was. */
function sumScreen() {
  const all = m.ended - m.start, parts = [], shapes = [], much = (t) => { const n = Math.round(t / MIN); return n > 59 ? list(n) : `${t < 30000 ? w.short : n} ${w.min}`; };
  let t = m.from - m.start > 2 * MIN && m.points.length ? m.from : m.start;
  const before = t - m.start;
  m.ticks.forEach((x, i) => { parts.push({ name: m.points[i], from: t, time: x - t }); t = x; });
  if (m.ticks.length < m.points.length) { parts.push({ name: m.points[m.ticks.length], from: t, time: m.ended - t }); for (const name of m.points.slice(m.ticks.length + 1)) parts.push({ name, from: 0, time: 0, none: true }); }
  else if (m.points.length && m.ended - t > MIN) parts.push({ name: w.rest, from: t, time: m.ended - t });
  const most = Math.max(1, ...parts.map((q) => q.time)), longest = parts.find((q) => q.time === most), light = (q) => (q === longest ? 15 : 4), angle = (x) => ((x - m.start) / Math.max(1, all)) * 360;
  if (!parts.length) shapes.push({ circle: [X, Y, R], line: 12, width: 8 }); else if (before > 0) shapes.push({ arc: [X, Y, R, 0, angle(m.from)], line: 2, width: 3, dash: [1, 8] });
  for (const q of parts) { const a = angle(q.from) + 3, b = Math.max(a + 2, angle(q.from + q.time) - 3); if (q.time) shapes.push({ arc: [X, Y, R, a, b], line: light(q), width: q === longest ? 12 : 8, blunt: true }); }
  shapes.push(plane(0));                                                                  // back where it took off
  const off = Math.round((m.ended - m.plan) / MIN), verdict = off > 0 ? say(w.late, { n: off }) : off < 0 ? say(w.early, { n: -off }) : w.exact;
  const long = Math.max(1, Math.round(all / MIN)), unit = long > 59 ? w.hours : w.min;
  shapes.push(...middle(list(long), unit));
  if (!parts.length) shapes.push(title(m.title, 86), { icon: off > 0 ? 'clock' : 'star', at: [297, 150], size: 28 }, text(verdict, 322, 150, 24, { room: 236 }), text(`${clock(m.start)} - ${clock(m.ended)}`, 284, 194, 21, { light: 9 }));
  else {
    const high = parts.length > 5 ? 26 : parts.length > 4 ? 33 : 42, top = high > 26 ? 88 : 84, bar = high > 33 ? 17 : 13;
    shapes.push(text(verdict, 284, 36, 26, { bold: true, room: 274 }), { path: [284, 60, 558, 60], line: 3 });
    parts.forEach((q, i) => { const y = top + i * high, none = q.none; if (!none) shapes.push({ path: [286, y + bar, 286 + Math.max(3, 270 * (q.time / most)), y + bar], line: light(q), width: high > 33 ? 5 : 3 }); shapes.push(text(q.name, 284, y, 20, { bold: q === longest, light: none ? 8 : 13, room: none ? 160 : 196 }), text(none ? w.notDone : much(q.time), 558, y, none ? 18 : 20, { align: 'right', bold: !none, light: none ? 8 : 15, room: 108 })); });
  }
  return { shapes, bottom: w.keysSum, words: `${w.sum}: ${list(long)} ${unit}, ${verdict}\n${parts.map((q) => `${q.name}: ${!q.none ? much(q.time) : w.notDone}`).join(', ') || w.well}` };
}
function waitScreen() {
  const shapes = [{ circle: [288, 112, 74], line: 1, width: 10 }];
  for (let i = 0; i < 6; i++) shapes.push({ arc: [288, 112, 74, i * 22, i * 22 + 20], line: 2 + i * 2.5, width: 10, blunt: true });
  return { shapes: [...shapes, { icon: 'calendar', at: [288, 112], size: 58, width: 4 }, text(w.wait, 288, 222, 22, { align: 'center', light: 10 })], words: w.wait };
}
const show = (g, picture) => g.draw({ ...picture, words: inLines(picture.words) });
function draw(g) { leave(g); film++; shown = sign(g); show(g, { wait: waitScreen, pick: pickScreen, ask: askScreen, run: runScreen, fix: fixScreen, more: moreScreen, sum: sumScreen }[screen](g)); }
/** What the picture depends on: a tick draws only when this has changed. */
const sign = (g) => (['run', 'more', 'fix'].includes(screen) ? JSON.stringify([screen, phase(g), waiting(g)?.key]) : screen === 'pick' ? `pick ${at} ${length} ${clock(ms(g))}` : screen);

// ---- points
const NUMBERS = { five: 5, ten: 10, fifteen: 15, twenty: 20, 'twenty-five': 25, 'twenty five': 25, thirty: 30, forty: 40, 'forty-five': 45, 'forty five': 45, fifty: 50, sixty: 60, ninety: 90, 五: 5, 十: 10, 十五: 15, 二十: 20, 三十: 30, 四十: 40, 四十五: 45, 五十: 50, 六十: 60, 九十: 90 };
// Speech recognition often leaves the commas out, so words can stand between two points as well.
const PART = '|', DAYS = 'mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun', STEPS = /(?<=[a-z\d]\s)(?<!\b(?:the|our|my|your|their|its|on|for|of|about|to|discuss|agree|plan|define|decide|review|clear|some|any|what|what's)\s)(?=next steps?\b)/gi;
const NEXT = new RegExp(`(?<!\\b(?:the|my|our|your|his|their|what's)\\s)\\b(?:and\\s+)?next\\b(?!\\s+(?:steps?|week(?:end)?|month|year|quarter|time|day|morning|spring|summer|autumn|fall|winter|to|version|release|sprint|phase|stage|meeting|few|generation|(?:${DAYS})(?:day)?|january|february|march|april|june|july|august|september|october|november|december)\\b)`, 'gi');
const PAIR = /\b(?:q and a|r and d|research and development|profits? and loss(?:es)?|pros and cons|health and safety|food and drinks?|terms and conditions|ups and downs|supply and demand|sales and marketing|questions and answers|dos and don'ts)\b/i;
const FILLER = /^(?:(?:and|then|also|for|firstly|secondly|thirdly|finally|lastly|first(?!\s+(?:quarter|half|round|draft|version|release|phase|day|week|aid|steps?|impressions?|results?)\b)|(?:we |i )?(?:will |want to |need to |have to |should |'ll )?(?:talk about|discuss|cover)(?! next)|let's (?:talk about|discuss)|the points are|the agenda is|um+|uh+)\b|首先|最后(?!一|的)|最後(?!一|的)|我们?要?(?:谈|讨论)|我們?要?(?:談|討論)|(?:讨论|討論)(?!会|會)(?=.{2}))[\s,，]*/i;
/** "30 minutes: budget, hiring" -> { length: 30, points: ['Budget', 'Hiring'] } */
function understand(said) {
  let s = clean(said).replace(/\|/g, ' ').replace(/^(?:we have|it's|it is|for|in)\s+(?=an? |half |one |\d|[a-z]+(?:[- ]five)? min)/i, '').replace(/^(?:我们|我們)?有(?=[\d一二三四五六九半十])/, ''), length = 0; const take = (n) => { length = n; return PART; };
  s = s.replace(/^(half an hour|半小时|半小時|半个小时|半個小時)/i, () => take(30)).replace(/^(an hour and a half|one and a half hours|一个半小时|一個半小時)/i, () => take(90)).replace(/^(an hour|one hour|1 hour|一小时|一小時|一个小时|一個小時)/i, () => take(60))
    .replace(/^(\d+|[a-z]+(?:[- ]five)?|[五十二三四六九]+)\s*(minutes?|mins?|分钟|分鐘)/i, (all, n) => { const v = Number(n) || NUMBERS[n.toLowerCase()]; return v > 0 && v <= 480 ? take(v) : all; });
  if (/^\|?\s*1[.)]\s/.test(s)) s = s.replace(/(^|\s)\d{1,2}[.)]\s+/g, PART);                 // "1. Budget 2. Hiring"
  s = s.replace(/\b(Mr|Mrs|Ms|Dr|St)\.\s/gi, '$1 ').replace(/[,，](?!\d{3}\b)|:(?!\d)|[;、；：。！？\n]|[.!?]+(?=\s|$)|(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, PART).replace(NEXT, PART).replace(STEPS, PART)
    .replace(/(?<!\b(?:by|until|till|since|back|now and|before|just)\s)\b(?:and\s+)?(?:then|after that)\b/gi, PART).replace(/(?<!\b(?:i|we|you|it|is|are|should|must|can|could|will|but|not)\s)\b(?:and\s+)?also\b/gi, PART)
    .replace(/下一[个個](?!季|版|月|星期|礼拜|禮拜|阶段|階段|项目|項目|会议|會議|人)|然后|然後|接下[来來](?!的|怎|会|會)|[还還]有(?!没|沒|多|几|幾|人)|另外(?!一)|以及/g, PART)
    .replace(/(?<=[\u4e00-\u9fff]{2})(?<![的定谈談论論说說看聊划劃和确確])下一步/g, `${PART}下一步`);
  let parts = s.split(PART).map((x) => clean(x).replace(/ and$/i, '')).filter(Boolean);
  // "budget, hiring and next steps" are three, "budget and hiring" are two, "the food and drinks" are one
  const last = parts.at(-1) ?? '', few = (x, n) => x.split(' ').length <= n, by = PAIR.test(last) || /^and /i.test(last) ? [last] : last.split(/ and /i), zh = last.match(/^([\u4e00-\u9fff]{2,4})和(?![平谐諧])([\u4e00-\u9fff]{2,4})$/);
  if (by.length > 1 && (parts.length > 1 ? by.length === 2 : by.length === 2 ? few(by[0], 1) && few(by[1], 2) : by.every((x) => few(x, 3)))) parts.splice(-1, 1, ...by); else if (zh) parts.splice(-1, 1, zh[1], zh[2]);
  parts = parts.map((x) => { let t = clean(x), before; do { before = t; t = clean(t.replace(FILLER, '')); } while (t !== before); return t; }).filter((x) => /[\p{L}\p{N}]/u.test(x)).map((x) => x[0].toUpperCase() + x.slice(1));
  if (parts.length > MOST) parts = [...parts.slice(0, MOST - 1), parts.slice(MOST - 1).join(', ')];      // the ring has room for six: the last mark takes the rest
  return { length, points: parts.map((x) => x.slice(0, 90)) };
}
const DROP = /^(?:delete|remove|drop|cancel|skip|take|forget)(?: (?:it|this|that|one|off|out|away|point|please))*$|^(?:删掉|刪掉|删除|刪除|去掉|不要|取消)(?:它|这个|這個|这点|這點|了|吧)*$/i, NO = /^(?:no|sorry|i said|i meant|it's|不是|不对|不對|我说的是|我說的是)[,，\s]+/i;
/** One point said again: it may become two, or go. */
async function change(g) {
  busy = true; let said = '';
  try { said = clean(await g.listen(w.hintOne)).replace(NO, ''); } catch { /* the same as nothing heard */ } finally { busy = false; }
  const gone = DROP.test(said.replace(/[\s.。!！]+$/, '')), fresh = gone ? [] : understand(said).points.slice(0, MOST + 1 - m.points.length);
  note = gone || fresh.length ? '' : w.silence;
  if (!note) { m.points.splice(row, 1, ...fresh); keep(g); row = m.points.length + 1; if (!m.points.length) screen = 'run'; }
  draw(g);
}
async function hear(g) {
  busy = true; let got = { length: 0, points: [] };
  try { got = understand(await g.listen(w.hint)); } catch { /* the same as nothing heard */ } finally { busy = false; }
  if (!got.points.length && !got.length) { screen = 'ask'; note = w.nothing; return draw(g); }
  const now = ms(g); note = '';
  if (got.length && !m.key) { m.end = m.plan = m.start + Math.max(1, got.length) * MIN; m.steps = []; }
  fresh = false; if (got.points.length) { m.points = got.points; m.ticks = []; m.steps = m.steps.filter(Boolean); } m.from = now - m.start < 2 * MIN ? m.start : now; screen = 'run'; keep(g); remind(g);
  if (m.end - now <= 5 * MIN || !m.points.length) return draw(g);
  film++; const mine = film; shown = sign(g); show(g, runScreen(g, 0));                    // the marks appear one by one
  for (let i = 1; i <= m.points.length; i++) setTimeout(() => { if (film === mine) show(g, runScreen(g, i)); }, i * 350);
  return undefined;
}

// ---- touches
function finish(g) { m.ended = Math.max(m.start + 1000, ms(g)); if (m.key) over.push(m.key); screen = 'sum'; keep(g); remind(g); draw(g); }
function go(g, to) { screen = to; note = ''; draw(g); }

// ---- said while the app is closed: only a meeting that was started here is known
function answer(g, found) {
  const kept = g.load('meeting', null), now = ms(g), runs = Boolean(kept?.end) && !kept.ended && now < kept.end + (found.ask ? 60 * MIN : 0);
  if (runs) { m = { ...kept, steps: kept.steps ?? [], title: w.meeting }; screen = 'run'; }
  if (found.ask) {
    if (!runs || (/next|下一点/.test(found.say) && !m.points.length)) return false;
    const p = phase(g), k = m.ticks.length, gap = w === EN ? ' ' : '', n = p.kind === 'last' ? `${p.n}${gap}${w.sec}` : p.n > 59 ? list(p.n) : `${p.n}${gap}${w.min}`, time = say(p.kind === 'over' ? w.saidOver : w.saidLeft, { t: clock(m.end), n: p.kind === 'over' ? p.n : n });
    const point = !m.points.length ? '' : k >= m.points.length ? w.all : m.points[k], then = m.points[k + 1] ? say(w.then, { t: m.points[k + 1] }) : '', next = /next|下一点/.test(found.say);
    const lines_ = (next ? [then || (k < m.points.length ? w.last : w.all), time] : [time, point, then]).filter(Boolean);
    show(g, { ...runScreen(g), words: lines_.join('\n') }); return lines_.join(w.stop);
  }
  let { points } = understand(found.text);
  // "three points budget hiring and dates": without a pause the number says that each word is one
  if (found.number && points.length !== found.number) { const each = found.text.split(/\s+(?:and\s+)?|和/).filter(Boolean); if (each.length === found.number && each.length <= MOST) points = each.map((x) => x[0].toUpperCase() + x.slice(1)); }
  if (!points.length) return false;
  if (runs) { m.points = points; m.ticks = []; m.steps = m.steps.filter(Boolean); m.from = now - m.start < 2 * MIN ? m.start : now; keep(g); } else g.save('ahead', { points, on: now });
  const line = `${runs ? w.forThis : w.forNext}${w.colon}${points.join(w.and)}`, high = Math.min(38, 190 / points.length);
  show(g, { shapes: [{ circle: [X, Y, R], line: 7, width: 6 }, ...middle(points.length, points.length > 1 ? w.points : w.onePoint), text(runs ? w.forThis : w.forNext, 284, 30, 22, { light: 11, room: 276 }), ...points.flatMap((t, i) => [{ circle: [294, 66 + high * i, 6], line: 13, width: 2 }, text(t, 312, 67 + high * i, 21, { bold: true, room: 248 })])], words: line });
  return line;
}

app({
  said(g, words, found) { w = !g.lang.startsWith('zh') ? EN : g.lang === 'zh' ? ZH : HANT; clock = (t) => g.time(t); return answer(g, found); },
  start(g) { w = !g.lang.startsWith('zh') ? EN : g.lang === 'zh' ? ZH : HANT; clock = (t) => g.time(t); return look(g); },
  tap(g) {
    if (busy) return undefined;
    if (screen === 'pick') { const e = picked(ms(g)); return e ? begin(g, e) : draw(g); }
    if (screen === 'ask') return hear(g);
    if (screen === 'more') return finish(g);
    if (screen === 'fix') return row < m.points.length ? change(g) : go(g, row > m.points.length ? 'run' : 'ask');
    if (screen === 'sum') return look(g);
    if (waiting(g) && m.end <= ms(g)) return finish(g);                                       // the next one has begun: this one ends, and a swipe goes on with it
    if (m.ticks.length < m.points.length) { m.ticks.push(ms(g)); m.steps.push(0); keep(g); return draw(g); }
    if (m.points.length || m.end <= ms(g)) return finish(g);
    return hear(g);
  },
  up(g) {
    if (busy) return undefined;
    if (screen === 'pick') return this.move(g, -1);
    if (screen === 'sum') return this.on(g);
    if (screen === 'fix') return this.pick(g, -1);
    if (screen === 'ask' && fresh) { fresh = false; g.save('meeting', null); g.remind(null); return choose(g); }   // started by a stray tap
    if (screen !== 'run') return go(g, 'run');
    if (m.steps.length) { const end = m.steps.pop(); if (end) { m.end = end; remind(g); } else m.ticks.pop(); } else { row = 0; return go(g, m.points.length ? 'fix' : 'more'); }
    keep(g); return draw(g);
  },
  down(g) {
    if (busy) return undefined;
    if (screen === 'pick') return this.move(g, 1);
    if (screen === 'sum') return this.on(g);
    if (screen === 'fix') return this.pick(g, 1);
    if (screen === 'run') return go(g, 'more');
    if (screen === 'more') { m.steps.push(m.end); m.end = Math.max(m.end, ms(g)) + 5 * MIN; keep(g); remind(g); }
    return go(g, 'run');
  },
  /** The meeting was not over after all. */
  on(g) { m.ended = 0; over = over.filter((k) => k !== m.key); keep(g); remind(g); go(g, 'run'); },
  pick(g, by) { row = (row + by + m.points.length + 2) % (m.points.length + 2); note = ''; draw(g); },
  /** Through the meetings, and past them to the dial, where up is longer. Down from the shortest leads back to the meetings. */
  move(g, by) {
    if (at < picks.length) { at = (at + by + picks.length + 1) % (picks.length + 1); length = USUAL; }
    else if (by > 0 && !length && picks.length) at = 0;
    else length = Math.max(0, Math.min(LENGTHS.length - 1, length - by));
    draw(g);
  },
  tick(g) {
    if (busy || screen === 'wait') return undefined;
    const now = ms(g);
    if (screen === 'pick' && picks[at]?.start <= now) return begin(g, picks[at]);   // it starts: so does the ring
    if (screen === 'run' && !m.points.length && m.end <= now && waiting(g)) return begin(g, waiting(g));      // nothing was said for this one: the next takes over
    if (m && !m.ended && m.end - now <= 5 * MIN + 3000 && m.end - now > 5 * MIN) g.remind(null);   // this screen says it itself
    return sign(g) !== shown ? draw(g) : undefined;
  },
});
