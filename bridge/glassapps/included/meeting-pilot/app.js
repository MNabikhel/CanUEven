// Meeting Pilot: a ring is the time left in a meeting, to read in half a second. Of the points to talk about, said once
// at the start, the present one stands beside it; a tap ticks it off. At the end: how long each point took.
// The time comes from the calendar, or from a swipe. Of the calendar only a number is kept. The line below stays short:
// CanUEven may put the word Sample before it.
const EN = {
  meeting: 'Meeting', wait: 'Looking for your meeting...',
  min: 'min', sec: 'sec', left: 'min left', leftHours: 'left', hours: 'in all', long: '{h} h', both: '{h} h {m}', begun: '{t} has begun', leftSec: 'sec left', over: 'min over', until: 'until {t}', soon: 'min to go', soonHours: 'to go',
  own: 'How long is\nyour meeting?', ownSay: 'Ends at {t}', keysPick: 'Tap: start   Up: longer   Down: shorter', keysShortest: 'Tap: start   Up: longer', keysLongest: 'Tap: start   Down: shorter', keysMeetings: 'Tap: start   Up: longer   Down: meetings', keysNext: 'Tap: start now   Swipe: another', keysEarly: 'Swipe: another',
  ask: 'What will you\ntalk about?', askSay: 'Say the points, with "next" between them.', keysAsk: 'Tap: talk   Up: back   Down: skip', keysAskAgain: 'Tap: talk   Swipe: keep them', hint: 'Say "next" between them: budget, next, hiring', hintOne: 'Say it again, or say "delete"', fix: 'Which one?', anew: 'All of them again', back: 'All is right', keysFix: 'Tap: say it again   Swipe: next', keysAnew: 'Tap: talk   Swipe: next', keysBack: 'Tap: go on   Swipe: next', nothing: 'I heard nothing. Tap to try again.',
  then: 'Then: {t}', last: 'The last point', all: 'All points done', allSay: 'You could finish early.', quiet: '5 minutes left', wrap: 'Time to wrap up', up: 'Time is up', few: 'Last minute',
  keysTick: 'Tap: done   Up: undo   Down: more', keysFirst: 'Tap: done   Up: change   Down: more', keysUndo: 'Tap: points   Up: undo   Down: more', keysNone: 'Tap: add your points   Swipe: more', keysEnd: 'Tap: finish   Up: undo   Down: more', keysOver: 'Tap: finish   Swipe: more',
  more: 'What now?', finish: 'Tap: end the meeting', add: 'Down: 5 minutes more', again: 'Up: back', keysMore: 'Tap: end   Up: back   Down: +5 min',
  sum: 'Where the time went', early: '{n} min early', late: '{n} min over', exact: 'Right on time', rest: 'The rest', notDone: 'not reached', well: 'Well done.', keysSum: 'Tap: next meeting   Swipe: go on', remind: 'Your meeting: 5 minutes left', short: '< 1', silent: 'Your calendar did not answer', silence: 'I heard nothing',
  saidLeft: '{n} left, until {t}', saidOver: 'Time was up at {t}, {n} min ago', points: 'points', onePoint: 'point', forThis: 'For this meeting', forNext: 'For your next meeting', stop: '. ', and: ', ', colon: ': ',
};
const ZH = {
  meeting: '会议', wait: '正在找你的会议……',
  min: '分钟', sec: '秒', left: '剩余分钟', leftHours: '剩余', hours: '一共', long: '{h}小时', both: '{h}小时{m}分', begun: '{t} 已经开始', leftSec: '秒', over: '超出分钟', until: '到{t}', soon: '分钟后开始', soonHours: '后开始',
  own: '会议开\n多久？', ownSay: '{t}结束', keysPick: '轻点：开始   上滑：加长   下滑：缩短', keysShortest: '轻点：开始   上滑：加长', keysLongest: '轻点：开始   下滑：缩短', keysMeetings: '轻点：开始   上滑：加长   下滑：看会议', keysNext: '轻点：现在开始   滑动：换一个', keysEarly: '滑动：换一个',
  ask: '要谈\n哪几点？', askSay: '逐条说出要点，每两条之间说“下一个”。', keysAsk: '轻点：请说   上滑：返回   下滑：跳过', keysAskAgain: '轻点：重新说   滑动：保留', hint: '中间说“下一个”：预算，下一个，招聘', hintOne: '重新说一遍，或者说“删掉”', fix: '改哪一点？', anew: '全部重新说', back: '都对了', keysFix: '轻点：重新说   滑动：下一点', keysAnew: '轻点：说出来   滑动：下一点', keysBack: '轻点：继续   滑动：下一点', nothing: '没有听到。轻点再试。',
  then: '接着：{t}', last: '最后一点', all: '都谈完了', allSay: '可以提前结束。', quiet: '还剩5分钟', wrap: '该收尾了', up: '时间到了', few: '最后一分钟',
  keysTick: '轻点：谈完   上滑：撤回   下滑：更多', keysFirst: '轻点：谈完   上滑：修改   下滑：更多', keysUndo: '轻点：看要点   上滑：撤回   下滑：更多', keysNone: '轻点：加上要点   滑动：更多', keysEnd: '轻点：结束   上滑：撤回   下滑：更多', keysOver: '轻点：结束   滑动：更多',
  more: '接下来？', finish: '轻点：结束会议', add: '下滑：再加5分钟', again: '上滑：返回', keysMore: '轻点：结束   上滑：返回   下滑：加5分钟',
  sum: '时间花在哪里', early: '提前{n}分钟', late: '超出{n}分钟', exact: '准时结束', rest: '其余', notDone: '没谈到', well: '做得好。', keysSum: '轻点：下一个会议   滑动：继续', remind: '你的会议还剩5分钟', short: '< 1', silent: '日历没有回应', silence: '没有听到',
  saidLeft: '还剩{n}，到{t}', saidOver: '{t}就到时间了，已超出{n}分钟', points: '点', onePoint: '点', forThis: '这次会议要谈', forNext: '下次会议要谈', stop: '。', and: '、', colon: '：',
};
const HANT = {
  ...ZH, meeting: '會議', wait: '正在找你的會議……', min: '分鐘', left: '剩餘分鐘', leftHours: '剩餘', hours: '一共', long: '{h}小時', both: '{h}小時{m}分', begun: '{t} 已經開始', over: '超出分鐘', soon: '分鐘後開始', soonHours: '後開始',
  own: '會議開\n多久？', ownSay: '{t}結束', keysPick: '輕點：開始   上滑：加長   下滑：縮短', keysShortest: '輕點：開始   上滑：加長', keysLongest: '輕點：開始   下滑：縮短', keysMeetings: '輕點：開始   上滑：加長   下滑：看會議', keysNext: '輕點：現在開始   滑動：換一個', keysEarly: '滑動：換一個',
  ask: '要談\n哪幾點？', askSay: '說出每一點，中間說「下一個」。', keysAsk: '輕點：請說   上滑：返回   下滑：跳過', keysAskAgain: '輕點：重新說   滑動：保留', hint: '中間說「下一個」：預算，下一個，招聘', hintOne: '重新說一遍，或者說「刪掉」', fix: '改哪一點？', anew: '全部重新說', back: '都對了', keysFix: '輕點：重新說   滑動：下一點', keysAnew: '輕點：說出來   滑動：下一點', keysBack: '輕點：繼續   滑動：下一點', nothing: '沒有聽到。輕點再試。',
  then: '接著：{t}', last: '最後一點', all: '都談完了', allSay: '可以提前結束。', quiet: '還剩5分鐘', wrap: '該收尾了', up: '時間到了', few: '最後一分鐘',
  keysTick: '輕點：談完   上滑：撤回   下滑：更多', keysFirst: '輕點：談完   上滑：修改   下滑：更多', keysUndo: '輕點：看要點   上滑：撤回   下滑：更多', keysNone: '輕點：加上要點   滑動：更多', keysEnd: '輕點：結束   上滑：撤回   下滑：更多', keysOver: '輕點：結束   滑動：更多',
  more: '接下來？', finish: '輕點：結束會議', add: '下滑：再加5分鐘', keysMore: '輕點：結束   上滑：返回   下滑：加5分鐘',
  sum: '時間花在哪裡', early: '提前{n}分鐘', late: '超出{n}分鐘', exact: '準時結束', rest: '其餘', notDone: '沒談到', well: '做得好。', keysSum: '輕點：下一個會議   滑動：繼續', remind: '你的會議還剩5分鐘', silent: '日曆沒有回應', silence: '沒有聽到',
  saidLeft: '還剩{n}，到{t}', saidOver: '{t}就到時間了，已超出{n}分鐘', points: '點', onePoint: '點', forThis: '這次會議要談', forNext: '下次會議要談',
};
const MIN = 60000, LENGTHS = [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120], MOST = 6, USUAL = LENGTHS.indexOf(30), EARLY = 30 * MIN;      // EARLY: a tap starts a meeting of the calendar at most so long before its time
/** The words of a screen, for glasses that take no pictures: lines of 44 letters, seven at most. */
const inLines = (words) => {
  const room = (s) => [...s].reduce((n, c) => n + (c > '\u2e7f' ? 2 : 1), 0), out = [];
  for (const line of words.split('\n')) { out.push(''); for (const part of line.match(/[^\s\u2e80-\uffef]{1,40}\s*|./gu) ?? []) { if (room((out.at(-1) + part).trimEnd()) > 44) out.push(''); out[out.length - 1] += part; } }
  const kept = out.map((l) => l.trim()).filter(Boolean); if (kept.length > 7) kept.splice(6, kept.length, '...');
  return kept.join('\n');
};
let w, screen = 'wait', events = [], picks = [], at = 0, over = [], m = null, busy = false, fresh = false, note = '', length = USUAL, shown = '', row = 0;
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
  const start = e.length || early ? now : e.start, end = e.length ? now + e.length * MIN : e.end;           // begun early, it still ends when the calendar says
  const ahead = g.load('ahead', null), points = ahead && now - ahead.on < 12 * 60 * MIN ? ahead.points : [];      // said before it, with the app closed; docs/security.md promises the 12 hours
  if (ahead) g.save('ahead', null);
  m = { start, end, plan: end, from: now, points, ticks: [], key: e.key ?? '', title: e.title ?? w.meeting, ended: 0, steps: [] };
  screen = (e.length || early) && !points.length ? 'ask' : 'run'; fresh = screen === 'ask'; note = ''; keep(g); remind(g); draw(g);
}

/** Another meeting of the calendar that has begun, once the planned end of this one is over. */
const waiting = (g) => (m && !m.ended && ms(g) >= m.plan ? events.filter((e) => e.key !== m.key && !over.includes(e.key) && e.start <= ms(g) && e.end > ms(g) + MIN).at(-1) : undefined);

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
/** 90 minutes are "1 h 30": a colon is only for a time of day. */
const list = (n) => (n > 59 ? say(n % 60 ? w.both : w.long, { h: Math.floor(n / 60), m: w === EN ? String(n % 60).padStart(2, '0') : n % 60 }) : String(n));

/** The ring with its number, and the words beside it. */
const timed = (g, count, share, number, unit, name, lines) => [...D.top(`${w.meeting}${count ? `   ${count}` : ''}`, clock(ms(g))), ...D.ring(share), ...D.middle(number, unit), ...D.beside(name, lines)];
function pickScreen(g) {
  const now = ms(g), e = picks[at] ?? { length: LENGTHS[length] }, count = picks.length > 1 && at < picks.length ? `${at + 1}/${picks.length}` : '';
  if (!e.length) {                                                                        // the next meeting: the last hour before it
    const n = Math.max(1, Math.ceil(Math.max(0, e.start - now) / MIN)), unit = n > 59 ? w.soonHours : w.soon;
    return { shapes: timed(g, count, n / 60, list(n), unit, e.title, [`${clock(e.start)} - ${clock(e.end)}`, e.where]), bottom: picked(now) ? w.keysNext : w.keysEarly, words: `${list(n)} ${unit}: ${e.title}\n${clock(e.start)} - ${clock(e.end)}${e.where ? `, ${e.where}` : ''}` };
  }
  const ends = say(w.ownSay, { t: clock(now + e.length * MIN) }), own = w.own.replace('\n', w === EN ? ' ' : '');                // a dial of one hour
  return { shapes: timed(g, '', e.length / 60, e.length, w.min, own, [ends, note]), bottom: length === LENGTHS.length - 1 ? w.keysLongest : length ? w.keysPick : picks.length ? w.keysMeetings : w.keysShortest, words: `${w.own.replace('\n', ' ')} ${e.length} ${w.min}\n${ends}` };
}
const askScreen = (g) => ({ shapes: [...D.top(w.meeting, clock(ms(g))), ...D.sign('speech', w.ask.replace('\n', w === EN ? ' ' : ''), note || w.askSay)], bottom: m.points.length ? w.keysAskAgain : w.keysAsk, words: `${w.ask.replace('\n', ' ')}\n${note || w.askSay}` });
/** What the ring shows now. The last minute is counted in seconds. */
function phase(g) {
  const left = m.end - ms(g);
  if (left <= 0) return { kind: 'over', n: Math.floor(-left / MIN) };
  if (left <= MIN) return { kind: 'last', n: Math.ceil(left / 5000) * 5 };
  return { kind: left <= 5 * MIN ? 'five' : 'long', n: Math.ceil(left / MIN) };
}
/** How much is left of the meeting, the number for it, and what it counts. Once it is over the ring is full. */
const left_ = (g, p) => (p.kind === 'over' ? [1, p.n ? `+${p.n}` : '0', p.n ? w.over : w.left] : [Math.max(0, p.kind === 'last' ? m.end - ms(g) : p.n * MIN) / (m.end - m.start), p.kind === 'last' ? p.n : list(p.n), p.kind === 'last' ? w.leftSec : p.n > 59 ? w.leftHours : w.left]);
/** A name that leaves room for the words after it. */
const short = (t) => { let room = 28; const kept = [...t].filter((c) => (room -= c > '\u2e7f' ? 2 : 1) >= 0).join(''); return kept === t ? t : `${kept.trim()}...`; };
function runScreen(g) {
  const p = phase(g), points = m.points.length, k = m.ticks.length, ends = say(w.until, { t: clock(m.end) }), late = p.kind === 'over', next = waiting(g);
  const quiet = next ? say(w.begun, { t: short(next.title) }) : late ? w.up : p.kind === 'last' ? w.few : p.kind === 'five' ? (p.n === 5 ? w.quiet : w.wrap) : '';
  const big = points ? (k < points ? m.points[k] : w.all) : m.title, small = points ? (k < points - 1 ? say(w.then, { t: m.points[k + 1] }) : k < points ? w.last : p.kind === 'long' ? w.allSay : '') : '';
  // with points the top line says which one it is, and the line below the time what comes then
  const shapes = timed(g, points ? `${Math.min(k + 1, points)}/${points}` : '', ...left_(g, p), big, [quiet && { text: quiet, lit: true }, points ? `${ends}${w === EN ? ', ' : '，'}${m.title}` : ends, small]);
  const bottom = late && next ? w.keysOver : points ? (k === points ? w.keysEnd : m.steps.length ? w.keysTick : w.keysFirst) : late ? w.keysOver : m.steps.length ? w.keysUndo : w.keysNone;
  const time = late ? `${p.n} ${w.over}` : p.kind === 'last' ? `${p.n} ${w.leftSec}` : `${list(p.n)} ${p.n > 59 ? w.leftHours : w.left}`;
  return { shapes, bottom, words: `${quiet ? `${quiet}. ` : ''}${time}, ${ends}\n${[big, small].filter(Boolean).join('. ')}` };
}
/** Which point to say again. */
function fixScreen() {
  const rows = [...m.points, w.anew, w.back], n = m.points.length;
  return { shapes: [...D.top(note || w.fix), ...D.choice(rows, row)], bottom: row < n ? w.keysFix : row === n ? w.keysAnew : w.keysBack, words: `${note || w.fix}\n${rows[row]}` };
}
function moreScreen(g) {
  return { shapes: timed(g, '', ...left_(g, phase(g)), w.more, [say(w.until, { t: clock(m.end) })]), bottom: w.keysMore, words: `${w.more}\n${w.finish}. ${w.add}. ${w.again}` };
}
/** The whole meeting as a ring of parts, one for each point: the longest is bright, and a bar behind each name shows how long it was. */
function sumScreen(g) {
  const all = m.ended - m.start, parts = [], much = (t) => { const n = Math.round(t / MIN); return n > 59 ? list(n) : `${t < 30000 ? w.short : n} ${w.min}`; };
  let t = m.from - m.start > 2 * MIN && m.points.length ? m.from : m.start;
  const before = t - m.start;
  m.ticks.forEach((x, i) => { parts.push({ name: m.points[i], from: t, time: x - t }); t = x; });
  if (m.ticks.length < m.points.length) { parts.push({ name: m.points[m.ticks.length], from: t, time: m.ended - t }); for (const name of m.points.slice(m.ticks.length + 1)) parts.push({ name, from: 0, time: 0, none: true }); }
  else if (m.points.length && m.ended - t > MIN) parts.push({ name: w.rest, from: t, time: m.ended - t });
  const most = Math.max(1, ...parts.map((q) => q.time)), longest = parts.find((q) => q.time === most), light = (q) => (q === longest ? 15 : 4), angle = (x) => ((x - m.start) / Math.max(1, all)) * 360;
  const ring = parts.length ? [...D.ring(0), ...parts.filter((q) => q.time).map((q) => { const a = angle(q.from) + 5; return { arc: [108, 138, 88, a, Math.max(a + 1, angle(q.from + q.time) - 5)], line: light(q), width: 8 }; })] : D.ring(1);
  const off = Math.round((m.ended - m.plan) / MIN), verdict = off > 0 ? say(w.late, { n: off }) : off < 0 ? say(w.early, { n: -off }) : w.exact;
  const long = Math.max(1, Math.round(all / MIN)), unit = long > 59 ? w.hours : w.min;
  const shapes = [...D.top(`${w.meeting}   ${clock(m.start)} - ${clock(m.ended)}`), ...ring, ...D.middle(list(long), unit)];
  if (!parts.length) shapes.push(...D.beside(verdict, [m.title]));
  else {
    const y0 = parts.length > 5 ? 93 : parts.length > 3 ? 98 : 106, high = Math.min(42, (231 - y0) / Math.max(1, parts.length - 1)), line = high > 32 ? 17 : 12;
    shapes.push(D.T(verdict, 232, 62, D.fit(verdict, 328, [[36, 1], [24, 1]]).size, { bold: true, room: 328 }));
    parts.forEach((q, i) => {                                                               // a line under each name is as long as it took
      const y = Math.round(y0 + i * high), on = q === longest, make = on ? D.T : D.quiet, time = q.none ? w.notDone : much(q.time);
      shapes.push(make(q.name, 232, y, 20, { bold: on, room: Math.round(312 - D.wide(time, 20)) }), make(time, 560, y, 20, { align: 'right', bold: on }), ...(q.none ? [] : [{ path: [234, y + line, 234 + Math.max(3, Math.round(324 * (q.time / most))), y + line], line: light(q), width: 3 }]));
    });
  }
  return { shapes, bottom: w.keysSum, words: `${w.sum}: ${list(long)} ${unit}, ${verdict}\n${parts.map((q) => `${q.name}: ${!q.none ? much(q.time) : w.notDone}`).join(', ') || w.well}` };
}
const waitScreen = () => ({ shapes: [...D.top(w.meeting), ...D.sign('calendar', w.wait)], words: w.wait });
const show = (g, picture) => g.draw({ ...picture, words: inLines(picture.words) });
function draw(g) { leave(g); shown = sign(g); show(g, { wait: waitScreen, pick: pickScreen, ask: askScreen, run: runScreen, fix: fixScreen, more: moreScreen, sum: sumScreen }[screen](g)); }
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
  return draw(g);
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
  const head = runs ? w.forThis : w.forNext, line = `${head}${w.colon}${points.join(w.and)}`, high = Math.min(32, 140 / Math.max(1, points.length - 1));
  show(g, { shapes: [...D.top(w.meeting, clock(now)), ...D.ring(0), ...D.middle(points.length, points.length > 1 ? w.points : w.onePoint), D.T(head, 232, 62, D.fit(head, 328, [[24, 1], [20, 1]]).size, { bold: true, room: 328 }), ...points.map((t, i) => D.quiet(t, 232, Math.round(100 + high * i), 20, { room: 328 }))], words: line });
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
