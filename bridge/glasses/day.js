// The day on the first screen: what is next and how long there is until then, read in one second. Plain code
// picks one of five screens from the clock and from what is known of today; no model has any part in it.
//
//   free      the clock large, "Next 10:30, Budget review" under it
//   soon      something begins within the hour: the minutes until then are large, the clock is small
//   meeting   one is on: nearly dark, only how much of it is left
//   justFree  ten minutes long after a meeting: "Free until 14:00, then Design"
//   done      nothing is left today
//
// Under it lies the day as one strip, always at one place: what is to come keeps its place on it, the mark of now moves
// along, and what is over is gone. Everything is worked out from the whole minute, so the picture changes once a minute at most.
import { L, T, quiet, bar, MARK } from './lens.js';
import { wideOf, canPaint, clockShapes } from './pick.js';
import { keys } from './menu.js';
import { pixelsOf, timeText } from './text.js';

const MIN = 60000, HOUR = 60 * MIN, SOON = 60, JUST = 10, MOST = 8;
export const OLD_MS = 15 * MIN, GONE_MS = HOUR;   // what was read longer ago than this is marked, and then not shown any more
const Z = L.size, S = L.strip, ROOM = 400;       // ROOM: for the small line at the top, beside the clock

const WORDS = {
  en: { next: 'Next {t}, {n}', in: 'in {d}', at: '{t}  {n}', until: 'Free until {t}, then {n}', done: 'No more meetings today', left: '{d} left', min: '{m} min', hours: '{h} h', both: '{h} h {m} min', meeting: 'Meeting', reminder: 'Reminder', off: ['No connection', 'No connection to the computer.'], noAi: ['No AI yet', 'No AI yet. Choose one in CanUEven on the computer.'], lmOff: ['Start LM Studio\'s server on the computer', 'Start LM Studio\'s server on the computer.'], starts: ['The AI is starting', 'The AI is starting. This can take a minute.'], gone: ['The AI is not ready', 'The AI is not ready. CanUEven on the computer says why.'], asOf: 'as of {t}', part: 'A calendar did not answer', and: ', ', status: ['', 'Cloud AI', 'Work IQ'] },
  zh: { next: '下一个 {t}，{n}', in: '{d}后', at: '{t}  {n}', until: '{t} 前有空，然后{n}', done: '今天没有会议了', left: '还剩 {d}', min: '{m} 分钟', hours: '{h} 小时', both: '{h} 小时 {m} 分', meeting: '会议', reminder: '提醒', off: ['没有连接', '现在连不上电脑。'], noAi: ['还没有 AI', '还没有 AI。请在电脑上的 CanUEven 里选择一个。'], lmOff: ['请在电脑上启动 LM Studio 的服务器', '请在电脑上启动 LM Studio 的服务器。'], starts: ['AI 正在启动', 'AI 正在启动，可能要等一分钟。'], gone: ['AI 还没有就绪', 'AI 还没有就绪。电脑上的 CanUEven 写着原因。'], asOf: '{t} 的日程', part: '有日历没有回应', and: '，', status: ['', '云端 AI', 'Work IQ'] },
  'zh-Hant': { next: '下一個 {t}，{n}', in: '{d}後', at: '{t}  {n}', until: '{t} 前有空，然後{n}', done: '今天沒有會議了', left: '還剩 {d}', min: '{m} 分鐘', hours: '{h} 小時', both: '{h} 小時 {m} 分', meeting: '會議', reminder: '提醒', off: ['沒有連線', '現在連不上電腦。'], noAi: ['還沒有 AI', '還沒有 AI。請在電腦上的 CanUEven 裡選擇一個。'], lmOff: ['請在電腦上啟動 LM Studio 的伺服器', '請在電腦上啟動 LM Studio 的伺服器。'], starts: ['AI 正在啟動', 'AI 正在啟動，可能要等一分鐘。'], gone: ['AI 還沒有就緒', 'AI 還沒有就緒。電腦上的 CanUEven 寫著原因。'], asOf: '{t} 的行程', part: '有行事曆沒有回應', and: '，', status: ['', '雲端 AI', 'Work IQ'] },
};
const offIn = (w, off) => ({ ai: w.noAi, lm: w.lmOff, starts: w.starts, gone: w.gone, deaf: w.gone })[off] ?? w.off;
/** Where the AI is, as far as it is a warning: nothing for this computer's own. kind: 0 on this computer, 1 a cloud service, 2 with
 *  Work IQ. off: the computer cannot be reached, which counts for more; 'ai': it can, and only the AI is not chosen yet; 'lm': only LM Studio's server is off;
 *  'starts': the AI is starting; 'gone' and 'deaf': it is missing for another reason, and with 'deaf' a tap records nothing.
 *  With 'starts' and 'gone' a tap may still ask a cloud service, or Work IQ: that stays said beside it. */
export const whereWords = (lang, kind = 0, off = false) => { const w = WORDS[lang] ?? WORDS.en; return off ? [['starts', 'gone'].includes(off) && w.status[kind], offIn(w, off)[0]].filter(Boolean).join('   ') : w.status[kind]; };
/** What the first screen says in words when the computer cannot be reached and something is worth keeping there all the same. */
export const offWords = (lang, off = true) => { const w = WORDS[lang] ?? WORDS.en; return offIn(w, off)[1]; };
/** What the touches do on the first screen. notes: as in homeShapes (voice.js); answer: is there a last answer to go back to; off: the
 *  computer cannot be reached, so nobody listens and there are no apps; with a word: the apps open, and it listens, for all that needs no AI, but not when it is 'deaf'. */
export function homeKeys(lang, { notes = [], answer = false, off = false } = {}) {
  // a picture in use says in its own line what a double tap does
  return keys(lang, off !== true && off !== 'deaf' && 'talk', notes[0]?.opens ? 'first' : off !== true && 'apps', answer ? 'answer' : notes.some((n) => n.ends) ? '' : 'leave');
}
const fill = (s, v) => s.replace(/\{(\w)\}/g, (all, k) => v[k] ?? all);
/** How long, in whole minutes: "25 min", "1 h 5 min". */
const span = (w, m) => (m < 60 ? fill(w.min, { m }) : fill(m % 60 ? w.both : w.hours, { h: Math.floor(m / 60), m: m % 60 }));

/** How wide words are; without a canvas (the checks) by the letters of the glasses, a little more to be safe. */
const wide = (text, size) => (canPaint() ? wideOf(text, size, size >= Z.title ? 700 : 500) : (pixelsOf(String(text)) * size) / 18);
/** A name made to fit: it ends in "..." where it is too long. */
function short(name, size, room) {
  if (wide(name, size) <= room) return name;
  const all = [...name];
  while (all.length > 1 && wide(`${all.join('').trimEnd()}...`, size) > room) all.pop();
  return `${all.join('').trimEnd()}...`;
}

/** The one large thing. Chinese signs beside the digits are a size smaller, on the same line: at full size they would reach
 *  down into the words under them. */
function large(text) {
  let x = L.left - L.ink.hero;
  const parts = text.match(/[\u2e80-\u9fff]+|[^\u2e80-\u9fff]+/g).map((t) => t.trim());
  if (parts.length < 2) return [T(text, x, 96, Z.hero, { room: 548 })];
  return parts.map((t) => { const sign = t > '\u2e7f', size = sign ? Z.number : Z.hero, one = T(t, x, sign ? 107 : 96, size); x = Math.round(x + wide(t, size) + 12); return one; });
}
const midnight = (t, days = 0) => { const d = new Date(t); d.setHours(24 * days, 0, 0, 0); return d.getTime(); };
const wholeHour = (t) => { const d = new Date(t); d.setMinutes(0, 0, 0); return d.getTime(); };

/** What is known, put in order. pieces: [{ kind: 'meeting', 'reminder' or 'timer', title, start, end, where, line }].
 *  partly: one of the calendars did not answer, and nothing it said is held. Answers { state, blocks, marks, next, minutes, now }, or
 *  null when there is nothing to show but the clock. */
export function readDay({ now, pieces = [], calendar = false, readAt = 0, partly = false }) {
  const m = Math.floor(now / MIN) * MIN, age = m - Math.floor(readAt / MIN) * MIN, tonight = midnight(m, 1);
  // what was read long ago, or yesterday, says nothing about now
  const known = calendar && age < GONE_MS && !(age >= OLD_MS && midnight(readAt) !== midnight(m));
  // only then may it say that nothing comes: "free until", "no more meetings", the house at the end
  const sure = known && !partly && midnight(readAt) === midnight(m);
  // one without an end is a moment: it can come next, but is never on
  const good = pieces.filter((p) => Number.isFinite(p.start) && !p.allDay && (p.kind !== 'meeting' || (known && p.end >= p.start)));
  const blocks = [];
  for (const p of good.filter((x) => x.kind === 'meeting' && x.end > midnight(m)).sort((a, b) => a.start - b.start || a.end - b.end)) {
    const last = blocks.at(-1);
    if (last && p.start < last.end) { last.end = Math.max(last.end, p.end); last.of.push(p); } else blocks.push({ kind: 'meeting', start: p.start, end: p.end, of: [p] });
  }
  while (blocks.at(-1)?.start >= tonight + HOUR) blocks.pop();             // only now: one of the night can lengthen one of the evening
  const marks = good.filter((p) => p.kind !== 'meeting' && p.start > m && p.start < tonight + HOUR).sort((a, b) => a.start - b.start);
  const on = blocks.find((b) => b.start <= m && b.end > m), ahead = blocks.filter((b) => b.start > m), before = blocks.filter((b) => b.end <= m && b.end > b.start).at(-1);
  // a timer is a mark on the strip and has its own line: what is next is what begins
  const next = [...ahead, ...marks.filter((x) => x.kind === 'reminder')].sort((a, b) => a.start - b.start)[0] ?? null;
  if (!sure && !partly && !on && !next && !marks.length) return null;
  // between whole minutes, as both clocks show them: 10:00 and "20 min" is 10:20
  const until = (t) => Math.max(1, Math.floor(t / MIN) - m / MIN), minutes = on ? until(on.end) : next ? until(next.start) : 0;
  const state = on ? 'meeting' : next && minutes <= SOON ? 'soon' : sure && next && before && m - before.end < JUST * MIN ? 'justFree' : next || marks.length || !sure ? 'free' : 'done';
  return { state, sure, now: m, on, next, minutes, blocks, ahead, marks, old: known && age >= OLD_MS ? readAt : 0 };
}

const HOUSE = [L.right - S.house - 2, S.y + S.high / 2];
/** The house at the end of the day: bright when nothing is left before it. */
function house(lit) {
  const [x, low] = HOUSE, w = S.house, roof = low - w, line = lit ? L.on : L.quiet;
  return [{ path: [x, roof + 11, x + w / 2, roof, x + w, roof + 11], line, width: L.line }, { path: [x + 4, roof + 11, x + 4, low, x + w - 4, low, x + w - 4, roof + 11], line, width: L.line }];
}
/** Where a moment lies on the strip. It begins with the hour of the first thing, or with this one, and ends with the last thing. */
function scale({ now, blocks, marks, sure }) {
  // one that lasts for days is as long as this one
  const all = [...blocks, ...marks], from = wholeHour(Math.max(midnight(now), Math.min(now, ...all.map((p) => p.start))));
  const to = Math.max(from + HOUR, now + MIN, Math.min(midnight(now, 1) + HOUR, Math.max(...all.map((p) => p.end ?? p.start)))), room = (sure ? HOUSE[0] - 10 : L.right - 6) - L.left;
  return { from, to, end: L.left + room, x: (t) => Math.round(L.left + (Math.min(to, Math.max(from, t)) - from) / (to - from) * room) };
}
function strip(day, { lang, hour12, hours }) {
  const at = scale(day), out = [], rest = [...day.ahead], empty = !rest.length && !day.marks.length;
  const here = Math.min(at.x(day.now), at.end - 12);          // what is still to come always has its place after it
  // only so many blocks, then how many more
  let shown = rest.slice(0, MOST), more = '';
  while (rest.length > shown.length) {
    more = `+${rest.length - shown.length}`;
    if (!shown.length || at.end - at.x(shown.at(-1).end) >= wide(more, Z.small) + 8) break;
    shown = shown.slice(0, -1);
  }
  if (!empty) out.push({ path: [here, S.y, at.end - (more ? wide(more, Z.small) + 8 : 0), S.y], line: L.track, width: L.line });
  for (const b of shown) { const x = Math.max(here + 4, at.x(b.start) + 1), w = Math.max(5, at.x(b.end) - 1 - x); out.push({ box: [x, S.y - S.high / 2, w, S.high], round: 3, fill: b === day.next ? L.on : L.quiet }); }
  if (more) out.push(quiet(more, at.end, S.y, Z.small, { align: 'right' }));
  for (const p of day.marks) {
    const x = Math.max(here + 10, at.x(p.start)), line = p === day.next ? L.on : L.quiet;
    // a reminder is a full dot, a timer that runs an open one; both on a stalk, so that they can be seen over a block
    out.push({ path: [x, S.mark + 6, x, more && x > at.end - wide(more, Z.small) - 6 ? S.y - 10 : S.y], line, width: L.line, blunt: true }, { circle: [x, S.mark, 5], line, width: L.line, ...(p.kind === 'reminder' ? { fill: line } : { fill: 0 }) });
  }
  if (!empty) out.push({ path: [here, S.y - S.high / 2 - 2, here, S.y + S.high / 2 + 2], line: L.on, width: L.line });
  if (day.sure) out.push(...house(empty));
  if (hours && !empty) {
    const steps = [1, 2, 3, 4, 6], per = (at.end - L.left) / ((at.to - at.from) / HOUR), step = steps.find((n) => n * per >= 52) ?? 6;
    for (const d = new Date(at.from); d.getTime() <= at.to; d.setHours(d.getHours() + 1)) {
      const h = d.getHours(), x = at.x(d.getTime());
      if (h % step || d.getTime() <= day.now || x < L.left + 6) continue;
      out.push(quiet(String(hour12 ? h % 12 || 12 : h), Math.min(x, L.right - 12), S.under, Z.small, { align: 'center' }));
    }
  }
  return out;
}

/** The picture, or null when today's ordinary first screen is the right one: nothing is known, two lines run on, or
 *  one of them needs its own double tap. kind: 0 on this computer, 1 a cloud service, 2 with Work IQ. off: the computer cannot be
 *  reached. answer: is there a last answer to go back to. Answers { shapes, words, bottom, state, notes };
 *  notes: the lines it shows;
 *  words: what is next, said in lines, without the clock and the line that runs on. */
export function dayPicture({ now, pieces, calendar, readAt, partly = false, notes: lines = [], lang = 'en', hour12 = false, kind = 0, off = false, answer = false }) {
  // the cards that were taken along (along.js) wait for a word of the wearer: their line gives way to one of something that runs
  const notes = lines.length > 1 ? lines.filter((n) => n.kind !== 'along') : lines;
  if (notes.length > 1 || lines.some((n) => n.ends)) return null;
  // but only to a day that the computer knows something of: a timer is told by its own line
  if (notes.length < lines.length && !readDay({ now, pieces: pieces.filter((p) => p.from), calendar, readAt, partly })) return null;
  const day = readDay({ now, pieces, calendar, readAt, partly });
  if (!day) return null;
  const w = WORDS[lang] ?? WORDS.en, time = (t) => timeText(t, { hour12, lang }), { state, next, minutes } = day;
  const news = partly && off !== true ? w.part : day.old ? fill(w.asOf, { t: time(day.old) }) : '', both = [whereWords(lang, kind, off), news].filter(Boolean).join('   ');
  // no room for all: that the AI is missing counts for more than a calendar that did not answer, and less than how old the day is
  const about = !news || typeof off !== 'string' || wide(both, Z.small) <= ROOM ? both : partly ? whereWords(lang, kind, off) : [off !== 'deaf' && whereWords(lang, kind), news].filter(Boolean).join('   ');
  const note = notes[0], bottom = homeKeys(lang, { notes, answer, off });
  const shapes = about ? [quiet(about, L.left, L.top, Z.small, { room: ROOM })] : [], clock = time(day.now), words = [news];
  const corner = () => shapes.push(quiet(clock, L.right, L.top + 4, Z.text, { align: 'right' }));
  const under = () => { if (note) shapes.push(...(note.opens ? [{ icon: 'down', at: [MARK, S.under + 2], size: L.icon.mark, width: L.line, light: L.on }] : []), (note.opens ? T : quiet)(note.text, L.mark, S.under + 2, wide(note.text, Z.text) > L.right - L.mark ? Z.small : Z.text, { room: L.right - L.mark })); };
  const done = () => ({ shapes, bottom, state, notes, words: words.filter(Boolean).join('\n') });

  if (state === 'meeting') {
    const left = fill(w.left, { d: span(w, minutes) });
    corner(); shapes.push(quiet(left, L.left, S.y - 26, Z.small), ...bar((day.on.end - day.now) / (day.on.end - day.on.start), S.y, { lit: false }));
    under(); words.push(left);
    return done();
  }
  const title = (p) => { const one = p.of?.[0] ?? p; return String(one.title ?? '').trim() || (p.kind === 'meeting' ? w.meeting : w.reminder); };
  const big = (text) => shapes.push(...large(text));
  const line = (text, more = {}) => { shapes.push(T(text, L.left, S.line, Z.text, more)); words.push(text); };
  // the one line that runs on is what is next itself: it is said once, with its arrow
  const same = Boolean(note && next?.line && next.line === note.text);
  if (state === 'soon') { const text = fill(w.min, { m: minutes }); corner(); big(text); words.push(text); } else shapes.push(...clockShapes(clock));
  if (same) {
    const much = state === 'soon' ? '' : fill(w.in, { d: span(w, minutes) }), room = L.right - L.mark - (much ? wide(much, Z.small) + 16 : 0);
    shapes.push(...(note.opens ? [{ icon: 'down', at: [MARK, S.line], size: L.icon.mark, width: L.line, light: L.on }] : []), T(note.text, L.mark, S.line, Z.text, { room }));
    if (much) { shapes.push(quiet(much, L.right, S.line, Z.small, { align: 'right' })); words.push(much); }
  } else if (state === 'done') line(w.done);
  else if (next) {
    const soon = state === 'soon', form = w[{ soon: 'at', justFree: 'until' }[state] ?? 'next'], long = span(w, minutes), much = soon ? '' : state === 'justFree' ? long : fill(w.in, { d: long });
    const where = soon ? String(next.of?.[0]?.where ?? '').trim() : '', room = L.wide - (much ? wide(much, Z.small) + 20 : 0);
    const bare = wide(fill(form, { t: time(next.start), n: '' }), Z.text), place = where && wide(where, Z.text) < room * 0.4 ? `${w.and}${where}` : '';
    line(`${fill(form, { t: time(next.start), n: short(title(next), Z.text, room - bare - wide(place, Z.text) - 4) })}${place}`);
    if (much) { shapes.push(quiet(much, L.right, S.line, Z.small, { align: 'right' })); words.push(much); }
  }
  shapes.push(...strip(day, { lang, hour12, hours: !note || same }));
  if (!same) under();
  return done();
}
