// "What time is it in Tokyo?": a band of day and night for here and for each city, one above the other, so
// that the same moment stands at the same place in all of them. One bright line through all bands is the
// moment that is looked at; a swipe takes it an hour on or back. Where the hour is fair on every clock the
// bands grow into one bright field: a good hour for a call is seen, not worked out.
//
// The phone's own time zone data is not used, it can be older or wrong. The computer sends for every place
// clocks: [[from (ms), minutes ahead of UTC], ...], with each change of the clocks in the time that can be
// reached; here it is only added. features/sure/bands.mjs works with the same functions.
import { cut, cutDots, wrapDots, atTheEnd, inLanguage, pixelsOf, LINE_PIXELS, LINES, PASS } from './text.js';
import { keys } from './menu.js';
import { picture, canPaint } from './pick.js';
import { LINE } from './draw.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, QUARTER = 15 * MIN;
export const FAIR = [8 * 60, 21 * 60];     // from 8 in the morning to 9 in the evening nobody is woken by a call
const LEAST = 30 * MIN;                    // a shorter time that all have in common is of no use

// ---- the clocks -------------------------------------------------------------------------------
/** What a clock shows: minutes since midnight, and the days since 1970 there. */
export function wall(place, ms) {
  let ahead = place.clocks[0][1];
  for (const [from, minutes] of place.clocks) if (from <= ms) ahead = minutes;
  const all = Math.floor(ms / MIN) + ahead, day = Math.floor(all / 1440);
  return { min: all - day * 1440, day, ahead };
}
const changes = (place) => place.clocks.slice(1).map(([from]) => from);
/** The next moment a clock shows a full hour (or, back, the last one before). A change of the clocks counts as it comes. */
export function fullHour(place, ms, back = false) {
  if (!back) {
    const next = ms + (60 - (wall(place, ms).min % 60)) * MIN - (ms % MIN), change = changes(place).find((c) => c > ms && c <= next);
    return change === undefined ? next : wall(place, change).min % 60 === 0 ? change : fullHour(place, change);
  }
  const before = ms - 1, last = before - (wall(place, before).min % 60) * MIN - (before % MIN), change = changes(place).findLast((c) => c > last && c <= before);
  return change === undefined ? last : wall(place, change).min % 60 === 0 ? change : fullHour(place, change, true);
}
/** The stretches between two moments in which holds(minutes of the day) is true for every place: [[from, to], ...]. */
export function stretches(places, from, to, holds) {
  const out = [];
  for (let t = Math.floor(from / QUARTER) * QUARTER; t < to; t += QUARTER) {
    if (!places.every((p) => holds(wall(p, t).min))) continue;
    if (out.at(-1)?.[1] === t) out.at(-1)[1] = t + QUARTER; else out.push([t, t + QUARTER]);
  }
  return out;
}
/** The stretches in which the hour is fair in all places. */
export const fairHours = (places, from, to) => stretches(places, from, to, (min) => min >= FAIR[0] && min < FAIR[1]).filter(([a, b]) => b - a >= LEAST);
/** Those worth saying at a moment: the one it is in or the next one, and another one on the same day. */
export function nextFair(places, ms) {
  const [first, second] = fairHours(places, ms - DAY, ms + 2 * DAY).filter(([, to]) => to > ms);
  return !first ? [] : second && second[0] - first[0] < 20 * HOUR ? [first, second] : [first];
}
const two = (n) => String(n).padStart(2, '0');
/** A time of day as the answers of the computer write it (sayTime in features/sure/times.mjs); short: "8 am" for a full hour. */
export function hourText(min, zh, short = false) {
  const h = Math.floor(min / 60), m = min % 60;
  if (zh) return `${h < 5 ? '凌晨' : h < 9 ? '早上' : h < 12 ? '上午' : h === 12 ? '中午' : h < 18 ? '下午' : '晚上'}${h ? h % 12 || 12 : 0}${short && !m ? '点' : `:${two(m)}`}`;
  return `${h % 12 || 12}${short && !m ? '' : `:${two(m)}`} ${h < 12 ? 'am' : 'pm'}`;
}

// ---- the words --------------------------------------------------------------------------------
const WORDS = {
  en: {
    here: 'Here', week: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], day: 'day', night: 'night', now: 'Now', colon: ': ', comma: ', ',
    after: (t) => `In ${t}`, before: (t) => `${t} ago`, h: (n) => `${n} h`, m: (n) => `${n} min`, space: ' ',
    call: (all) => `Good to call: ${all.map(([a, b]) => `${a} to ${b}`).join(', ')}`, never: 'No hour suits every place',
    keys: `Down: later   Up: earlier   ${keys('en', 'close')}`,
  },
  zh: {
    here: '这里', week: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], day: '白天', night: '夜里', now: '现在', colon: '：', comma: '，',
    after: (t) => `${t}后`, before: (t) => `${t}前`, h: (n) => `${n}小时`, m: (n) => `${n}分钟`, space: '',
    call: (all) => `适合通话：${all.map(([a, b]) => `${a}到${b}`).join('，')}`, never: '没有各地都合适的时间',
    keys: `下滑：晚一小时   上滑：早一小时   ${keys('zh', 'close')}`,
  },
  'zh-Hant': {
    here: '這裡', week: ['週日', '週一', '週二', '週三', '週四', '週五', '週六'], day: '白天', night: '夜裡', now: '現在', colon: '：', comma: '，',
    after: (t) => `${t}後`, before: (t) => `${t}前`, h: (n) => `${n}小時`, m: (n) => `${n}分鐘`, space: '',
    call: (all) => `適合通話：${all.map(([a, b]) => `${a}到${b}`).join('，')}`, never: '沒有各地都合適的時間',
    keys: `下滑：晚一小時   上滑：早一小時   ${keys('zh-Hant', 'close')}`,
  },
};
const isDay = (min) => min >= 6 * 60 && min < 18 * 60;                    // by the clock, not by the sun of that day

// ---- the drawing ------------------------------------------------------------------------------
const LEFT = 16, SIDE = 160, WIDE = 400;   // the words at the left edge, and the bands up to 560
const DOT = DAY / WIDE;                    // how long one dot of a band is
const NIGHT = 1, DAWN = 2, LIGHT = 4, FIELD = 8, LINE_NOW = 5;
const levelAt = (min) => (min >= 7 * 60 && min < 18 * 60 ? LIGHT : min >= 6 * 60 && min < 19 * 60 ? DAWN : NIGHT);
const PITCH = { 1: 108, 2: 96, 3: 72, 4: 54 }, THICK = { 1: 64, 2: 60, 3: 46, 4: 36 };

/** The bands as shapes (paint.js) in a picture WIDE by high. */
function shapes(places, { from, at, now, fair, pitch, thick }) {
  const x = (ms) => Math.round((ms - from) / DOT), out = [], high = places.length * pitch, top = (i) => i * pitch + (pitch - thick) / 2, end = from + DAY;
  const field = fair.map(([a, b]) => [Math.max(0, x(a)), Math.min(WIDE, x(b))]).filter(([a, b]) => b > a);
  if (places.length > 1) for (const [a, b] of field) out.push({ box: [a, top(0), b - a, top(places.length - 1) + thick - top(0)], fill: DAWN });
  places.forEach((p, i) => {
    const drawn = new Set();                                           // the night the clocks go back has 1 o'clock twice
    for (let t = from, begun = from; t < end; t += QUARTER) {             // pieces of the same light in one
      const light = levelAt(wall(p, t).min), next = t + QUARTER;
      if (next < end && levelAt(wall(p, next).min) === light) continue;
      out.push({ box: [x(begun), top(i), x(next) - x(begun), thick], fill: light }); begun = next;
    }
    if (places.length > 1) for (const [a, b] of field) out.push({ box: [a, top(i), b - a, thick], fill: FIELD });
    for (let t = from; t < end; t += QUARTER) {
      const { min, day } = wall(p, t), icon = min >= 12 * 60 && min < 13 * 60 ? 'sun' : min >= 60 && min < 3 * 60 ? 'moon' : '', mid = x(t);   // 1 o'clock can be skipped
      if (!icon || drawn.has(`${day}${icon}`)) continue;
      drawn.add(`${day}${icon}`);
      if (mid > 16 && mid < WIDE - 16) out.push({ icon, at: [mid, i * pitch + pitch / 2], size: Math.min(28, thick * 0.6), light: icon === 'sun' ? 15 : 6, width: 2 });
    }
  });
  const line = (ms, light, width, more = {}) => { const at = Math.min(WIDE - 3, Math.max(3, x(ms))); return [{ path: [at, 0, at, high], line: 0, width: width + 6, blunt: true }, { path: [at, 2, at, high - 2], line: light, width, ...more }]; };
  if (at !== now && now >= from && now < end) out.push(...line(now, LINE_NOW, 2, { dash: [6, 6], blunt: true }));
  return [...out, ...line(at, 15, 4)];
}

/** The screen: names and times as text, the bands beside them. */
export function zonesScene({ rows, head, keys, words, ...what }) {
  const n = rows.length, pitch = PITCH[n], high = n * pitch, y = 34 + Math.round((216 - high) / 2);
  return {
    words,
    texts: [{ x: LEFT, y: 4, w: 552, h: LINE + 2, text: head, dim: true },
      ...rows.map((r, i) => ({ x: LEFT, y: y + i * pitch + Math.round((pitch - 2 * LINE) / 2), w: SIDE - LEFT - 2, h: 2 * LINE + 2, text: `${cutDots(r.name, 140)}\n${r.time}` })),
      { x: LEFT, y: 256, w: 552, h: LINE + 2, text: keys, dim: true }],
    pictures: [picture(SIDE, y, WIDE, high, shapes(what.places, { ...what, pitch, thick: THICK[n] }))],
  };
}

export default {
  kind: 'zones',
  create({ open, now: phone }) {
    let tool = null, at = null, from = 0, apart = 0, moved = false;        // at: the moment looked at, null: now, and it goes on with the clock
    const reach = () => [tool.reach[0] + DAY, tool.reach[1] - DAY], hereIs = () => tool.places.find((p) => p.here) ?? tool.places[0];
    /** The computer's clock: a phone that is minutes wrong would show another time than the answer. */
    const now = () => Math.min(reach()[1], Math.max(reach()[0], phone() + apart));
    /** A day is shown. It stays where it is until the line comes near its end, then it goes on by half. */
    const follow = () => {
      const ms = at ?? now();
      while (ms >= from + DAY - HOUR) from += DAY / 2;
      while (ms < from + HOUR) from -= DAY / 2;
    };
    const step = (back) => {
      const was = at ?? now(), next = fullHour(hereIs(), was, back), is = now(), [first, last] = reach();
      if (next < first || next > last) return;
      at = at !== null && (back ? was > is && next <= is : was < is && next >= is) ? null : next;
      moved = true;
    };
    return {
      take(what) {
        tool = what; moved = false; apart = what.now - phone(); at = what.at ?? null;
        from = Math.floor(((at ?? now()) - 5 * HOUR) / HOUR) * HOUR;
        if (at !== null && at > now() && at - now() < 18 * HOUR) from = Math.floor((now() - 3 * HOUR) / HOUR) * HOUR;   // where "now" can be seen too
        return open();
      },
      screen() {
        follow();
        const t = inLanguage(WORDS, tool.lang), zh = tool.lang !== 'en', is = now(), ms = at ?? is, hours = (min, short) => hourText(min, zh, short), hant = (s) => (tool.lang === 'zh-Hant' ? s.replace(/点/g, '點') : s);
        const rows = tool.places.map((p) => { const w = wall(p, ms); return { name: p.name || t.here, time: `${hours(w.min)} ${t.week[(w.day + 4) % 7]}`, part: isDay(w.min) ? t.day : t.night }; });
        const far = Math.round(Math.abs(ms - is) / MIN), long = [far >= 60 ? t.h(Math.floor(far / 60)) : '', far % 60 || !far ? t.m(far % 60) : ''].filter(Boolean).join(t.space);
        const when = at === null ? t.now : ms >= is ? t.after(long) : t.before(long);
        const next = nextFair(tool.places, ms).map((s) => s.map((x) => hant(hours(wall(hereIs(), x).min, true)))), call = tool.places.length < 2 ? '' : next.length ? t.call(next) : t.never;
        // the answer to a question about another moment stands there until the first swipe
        // an answer that tells the time now is right only in its own minute
        const fresh = Math.floor(is / MIN) === Math.floor(tool.now / MIN);
        const own = !moved && (fresh || !tool.passing) && tool.head, head = own ? cutDots(tool.head) : pixelsOf(when) + pixelsOf(call) + 15 < LINE_PIXELS ? atTheEnd(when, call) : cutDots(`${when}   ${call}`);
        const answer = !moved && tool.answer && (at !== null || fresh) ? tool.answer.split('\n').flatMap((l) => wrapDots(l, LINE_PIXELS, 2)) : [];
        // later on, how long it still is to the moment looked at: a change of the words also draws the picture anew
        const said = !answer.length ? [when] : at !== null && !fresh ? [...answer, when] : answer, tail = [...(call ? [cut(call)] : []), t.keys];
        // without the clocks once more when the answer has just listed them, or when they would not fit
        const again = answer.length && (tool.listed || said.length + rows.length + tail.length > LINES);
        const words = [...said, ...(again ? [] : rows.map((r) => cut(`${r.name}${t.colon}${r.time}${t.comma}${r.part}`))), ...tail];
        // the bands have one line of words. Where the answer says what that line does not ("say which"), the words are shown
        if (!canPaint() || (answer.length && (tool.must ?? []).some((l) => l !== head))) return words;
        return zonesScene({ rows, head, keys: t.keys, words, places: tool.places, from, at: ms, now: is, fair: fairHours(tool.places, from, from + DAY) });
      },
      down: () => step(false),
      up: () => step(true),
      tap: () => PASS,
      close() { tool = null; },
    };
  },
};
