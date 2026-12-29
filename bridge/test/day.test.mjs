// The day on the first screen (glasses/day.js), without painting it: whole days are played minute by minute, and the large
// thing is held against one worked out here in another way; then the edges of the display, old data, and what is not shown.
// The clocks are Amsterdam's here, whatever computer this runs on: two of the days are those on which they are changed.
process.env.TZ = 'Europe/Amsterdam';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayPicture, homeKeys, offWords, readDay, whereWords } from '../glasses/day.js';
import { L, MARK } from '../glasses/lens.js';
import { pixelsOf } from '../glasses/text.js';

const MIN = 60000, HOUR = 60 * MIN;
/** A moment of a made-up Monday, 28 December 2026. Hours from 24 on are the next day, below 0 the day before. */
const at = (h, m = 0, s = 0) => new Date(2026, 11, 28, h, m, s).getTime();
const on = (month, day, h, m = 0) => new Date(2026, month - 1, day, h, m).getTime();
const meet = (title, start, end, more = {}) => ({ kind: 'meeting', title, start, end, where: '', ...more });
const remind = (title, start) => ({ kind: 'reminder', title, start });
const timer = (start) => ({ kind: 'timer', title: 'Pasta', start });
const allDay = (title, start = at(0), end = at(24)) => meet(title, start, end, { allDay: true });
const LONG = 'Quarterly review of the budget for the northern region with everybody who has a part in it', ZH = '北部地区全体人员参加的第四季度预算执行情况评审会议以及明年计划和其他需要讨论的事项';
const LANGS = ['en', 'zh', 'zh-Hant'];
/** The picture with what was read just now, unless said otherwise. */
const picture = (now, pieces, more = {}) => dayPicture({ now, pieces, calendar: true, readAt: Math.floor(now / MIN) * MIN, ...more });

// ---- What the large thing has to be, by the plain rule and not by the code of day.js ----
const LEFT = { en: ['', ' left'], zh: ['还剩 ', ''], 'zh-Hant': ['還剩 ', ''] }, MINUTES = { en: 'min', zh: '分钟', 'zh-Hant': '分鐘' };
const HOURS = { en: 'h', zh: '小时', 'zh-Hant': '小時' }, SHORT = { en: 'min', zh: '分', 'zh-Hant': '分' };
function clockOf(t, { hour12 = false, lang = 'en' } = {}) {
  const d = new Date(t), h = d.getHours(), end = `:${d.getMinutes() < 10 ? '0' : ''}${d.getMinutes()}`;
  if (!hour12) return h + end;
  const twelve = (h === 0 ? 12 : h > 12 ? h - 12 : h) + end;
  return lang === 'en' ? `${twelve} ${h >= 12 ? 'PM' : 'AM'}` : `${h >= 12 ? '下午' : '上午'}${twelve}`;
}
function lasts(m, lang) {
  const h = (m - (m % 60)) / 60, rest = m % 60;
  return !h ? `${m} ${MINUTES[lang]}` : rest ? `${h} ${HOURS[lang]} ${rest} ${SHORT[lang]}` : `${h} ${HOURS[lang]}`;
}
/** { left } while a meeting is on, { until } when something begins within the hour, or else { } for the clock. */
function rule(now, pieces, calendar = true) {
  const shown = now - (now % MIN), up = (t) => Math.max(1, (t - (t % MIN) - shown) / MIN), meetings = calendar ? pieces.filter((p) => p.kind === 'meeting' && !p.allDay && !(p.end < p.start)) : [];
  let end = Math.max(0, ...meetings.filter((p) => p.start <= shown && shown < p.end).map((p) => p.end));
  if (end) {
    // whatever begins before this ends makes it longer, and that may bring in another one
    for (let was = 0; was !== end;) { was = end; for (const p of meetings) if (p.start < end && p.end > end) end = p.end; }
    return { left: up(end) };
  }
  const until = Math.min(...[...meetings, ...pieces.filter((p) => p.kind === 'reminder')].filter((p) => p.start > shown).map((p) => up(p.start)));
  return until <= 60 ? { until } : {};
}
/** The large words as one reads them: beside the digits a Chinese sign is a size smaller, a shape of its own. */
const largeOf = (shapes) => shapes.filter((s) => s.text !== undefined && s.at[1] > 60 && s.at[1] < 140).map((s) => s.text).join(' ');
const plain = (s) => s.replace(/\s/g, '');
function check(now, pieces, more = {}) {
  const { lang = 'en', hour12 = false, calendar = true } = more, p = picture(now, pieces, more), want = rule(now, pieces, calendar), clock = clockOf(now, { hour12, lang });
  const note = `${new Date(now).toString().slice(0, 33)} ${lang}`, heroes = p?.shapes.filter((s) => s.size === L.size.hero) ?? [];
  // null leaves it to the ordinary first screen, whose clock is large: right only when nothing else would be
  if (!p) { assert.deepEqual(want, {}, `${note}: nothing is shown`); assert.ok(!calendar, note); return p; }
  const small = p.shapes.filter((s) => s.text === clock && s.size === L.size.text && s.align === 'right').length;
  if (want.left) {
    assert.deepEqual([p.state, heroes.length, small], ['meeting', 0, 1], note);
    assert.equal(p.shapes.filter((s) => s.text === LEFT[lang].join(lasts(want.left, lang)) && s.size === L.size.small).length, 1, `${note}: ${want.left} minutes are left, shown: ${p.words}`);
  } else {
    assert.equal(heroes.length, 1, note);
    assert.equal(plain(largeOf(p.shapes)), plain(want.until ? `${want.until}${MINUTES[lang]}` : clock), `${note}: ${JSON.stringify(want)}`);
    assert.equal(small, want.until ? 1 : 0, `${note}: the small clock`);
  }
  return p;
}
/** Every minute from one moment to another. */
function play(pieces, { from = at(0), to = at(24), ...more } = {}) { const seen = []; for (let t = from; t < to; t += MIN) seen.push(check(t, pieces, more)); return seen; }
const states = (seen) => [...new Set(seen.map((p) => p?.state ?? 'none'))].sort().join(' ');

const DAYS = {
  empty: [],
  'back to back': [meet('Weekly', at(9), at(9, 30)), meet('Design', at(9, 30), at(10)), meet('Budget', at(10), at(11)), meet('Talk', at(13), at(14)), meet('Plan', at(14), at(15, 15))],
  overlapping: [meet('Long one', at(9), at(12)), meet('Inside', at(10), at(10, 30)), meet('Over its end', at(11, 45), at(12, 30)), meet('And on', at(12, 20), at(13, 10)), meet('Same start', at(15), at(15, 30)), meet('Same start, longer', at(15), at(16)), remind('Call', at(9, 20))],
  'all-day only': [allDay('Holiday'), allDay('Trip', at(-48), at(72))],
  'all-day and others': [allDay('Holiday'), meet('Design', at(11), at(12)), allDay('Trip', at(-48), at(72)), remind('Call', at(16))],
  'past midnight': [meet('From yesterday', at(-1), at(0, 40)), meet('Late', at(22, 30), at(25, 10)), remind('Bed', at(25, 45)), meet('Night', at(26), at(26, 30))],
  'more than 8 pieces': [...Array.from({ length: 12 }, (_, i) => meet(`Number ${i + 1}`, at(8, i * 45), at(8, i * 45 + 30))), remind('Call', at(9, 40)), timer(at(12, 12))],
  'reminders and timers, no calendar': [remind('Tablets', at(8)), timer(at(8, 20)), timer(at(12)), remind('Call', at(12, 30)), remind('Shop', at(17, 5)), timer(at(23, 30))],
  'odd seconds': [meet('Odd', at(10, 0, 20), at(10, 30, 40)), meet('Within one minute', at(12, 0, 10), at(12, 0, 50)), meet('Next to it', at(13, 0, 59), at(13, 45, 1)), remind('Call', at(15, 15, 30))],
  'without an end': [meet('Pick up the children', at(9), at(9)), meet('Weekly', at(11), at(12)), meet('Inside it', at(11, 30), at(11, 30)), meet('Doorbell', at(15, 0, 30), at(15, 0, 30)), meet('Backwards', at(17), at(16))],
  'a long title and none': [meet(LONG, at(9), at(10)), meet('', at(11), at(12)), meet(undefined, at(13), at(14)), remind(LONG, at(16)), remind('', at(18))],
};
const without = (name) => (name.includes('no calendar') ? { calendar: false } : {});
const SEEN = { empty: 'done', 'all-day only': 'done', 'past midnight': 'free justFree meeting soon', 'reminders and timers, no calendar': 'free none soon' };

for (const [name, pieces] of Object.entries(DAYS)) test(`a day played minute by minute: ${name}`, () => {
  // three hours of the next day too: what is known of it by then is what was known before
  for (const lang of LANGS) for (const hour12 of [false, true]) play(pieces, { lang, hour12, to: at(27), ...without(name) });
  if (SEEN[name]) assert.equal(states(play(pieces, without(name))), SEEN[name]);
});

test('the two days on which the clocks are changed have 23 and 25 hours, and every minute of them is right', (t) => {
  if (new Date(on(3, 29, 0)).getTimezoneOffset() !== -60 || new Date(on(7, 1, 0)).getTimezoneOffset() !== -120) { assert.equal(process.platform, 'win32'); t.diagnostic('this computer does not take TZ: left out'); return; }
  for (const [month, day, hours, seen] of [[3, 29, 23, '0 1 3 4 5'], [10, 25, 25, '0 1 2 2 3']]) {
    const night = on(month, day, 0), next = on(month, day + 1, 0);
    assert.equal((next - night) / HOUR, hours);
    // over the change, right after it, in the evening and into the next day
    const pieces = [meet('Over it', night + 1.5 * HOUR, night + 2.25 * HOUR), remind('After it', night + 3.2 * HOUR), meet('Morning', on(month, day, 9), on(month, day, 10)), meet('Evening', on(month, day, 23, 30), on(month, day + 1, 0, 30)), remind('Next day', on(month, day + 1, 0, 50))];
    for (const lang of LANGS) play(pieces, { from: night, to: next + HOUR, lang });
    assert.equal([0, 1, 2, 3, 4].map((h) => largeOf(picture(night + h * HOUR, []).shapes).split(':')[0]).join(' '), seen);
    const soon = picture(night + 0.75 * HOUR, pieces), late = picture(night + HOUR + 30 * MIN, pieces);
    assert.equal(largeOf(soon.shapes), '45 min'); assert.match(late.words, /45 min left/, 'the time that goes by, not the difference of the two clocks');
    for (const at of [night + 0.2 * HOUR, night + 2.5 * HOUR, on(month, day, 8)]) assert.deepEqual(outside(picture(at, pieces)), []);
  }
});

test('within one minute the picture does not change', () => {
  for (const [name, pieces] of Object.entries(DAYS)) for (let m = at(0); m < at(26); m += 7 * MIN) {
    const [first, ...others] = [0, 1, 17000, 30500, 59999].map((ms) => JSON.stringify(dayPicture({ now: m + ms, pieces, calendar: true, readAt: m - 5 * MIN, ...without(name) })));
    for (const one of others) assert.equal(one, first, `${name} ${clockOf(m)}`);
  }
});
test('within one minute it does not change either when the calendar was read at an odd second', () => {
  const pieces = [meet('Design', at(13), at(14))];
  for (const age of [14, 15, 16, 59, 60, 61]) {
    const seen = [0, 10, 29, 31, 59].map((s) => JSON.stringify(dayPicture({ now: at(10, age, s), pieces, calendar: true, readAt: at(10, 0, 30) })));
    assert.equal(new Set(seen).size, 1, `read at 10:00:30, two pictures within ${clockOf(at(10, age))}`);
  }
});

// ---- The edges ----
const wide = (s) => (pixelsOf(s.text) * s.size) / 18;
/** From where to where a text goes; one with room is made smaller by the painter, or cut, so it never goes past that. */
function reach(s) {
  const w = Math.min(wide(s), s.room ?? Infinity), x = s.align === 'right' ? s.at[0] - w : s.align === 'center' ? s.at[0] - w / 2 : s.at[0];
  return [x, x + w, s.at[1] - s.size / 2, s.at[1] + s.size / 2];
}
/** What of a picture is not in lens.js, lies outside, or lies over other words. */
function outside(p) {
  const out = [], texts = p.shapes.filter((s) => s.text !== undefined), low = 16 - 3, high = 560 + 1;
  for (const s of p.shapes) {
    const no = (why) => out.push(`${why}: ${JSON.stringify(s)}`);
    for (const light of [s.light, s.line, s.fill]) if (light !== undefined && ![L.on, L.quiet, L.track].includes(light) && !(light === 0 && s.circle)) no('light');   // an open dot is filled with nothing
    if (s.width !== undefined && ![L.line, L.share].includes(s.width)) no('width');
    let box;
    if (s.text !== undefined) {
      if (!Object.values(L.size).includes(s.size)) no('size'); if (![L.on, L.quiet].includes(s.light)) no('words too dark');
      box = reach(s);
    } else if (s.icon) { if (!Object.values(L.icon).includes(s.size) || s.at[0] !== MARK) no('icon'); box = [s.at[0] - s.size / 2, s.at[0] + s.size / 2, s.at[1] - s.size / 2, s.at[1] + s.size / 2]; }
    else if (s.circle) { const [x, y, r] = s.circle; box = [x - r, x + r, y - r, y + r]; }
    else if (s.box) { const [x, y, w, h] = s.box; if (!(w > 0 && h > 0)) no('nothing of it'); box = [x, x + w, y, y + h]; }
    else if (s.path) { const xs = s.path.filter((_, i) => i % 2 === 0), ys = s.path.filter((_, i) => i % 2); box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; }
    else { no('unknown'); continue; }
    if (!box.every(Number.isFinite)) no('not a number');
    if (box[0] < low || box[1] > high) no(`from ${box[0]} to ${box[1]}`); if (box[2] < 0 || box[3] > L.last + 2) no('too high or too low');
  }
  texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => { const [c, d] = [reach(a), reach(b)]; if (c[0] < d[1] && d[0] < c[1] && c[2] + 3 < d[3] && d[2] + 3 < c[3]) out.push(`one over the other: ${a.text} / ${b.text}`); }));
  return out;
}
const VIEWS = LANGS.flatMap((lang) => [false, true].map((hour12) => ({ lang, hour12 })));
const TITLES = ['Design', LONG, ZH, 'W'.repeat(80), '', '🙂 '.repeat(40)];

test('nothing lies outside the edges or over other words: every language, both clocks, short and long titles, a line, no connection', () => {
  const notes = ['Shopping list: 3 left', 'Pasta: up at 12:59 PM', LONG.slice(0, 48), ZH.slice(0, 24)];
  for (const view of VIEWS) for (const title of TITLES) {
    const pieces = [meet(title, at(8, 30), at(9)), meet(title, at(12, 59), at(13, 30), { where: 'Room 4' }), meet(title, at(13, 30), at(14), { where: LONG }), remind(title, at(16)), timer(at(16, 40)), meet(title, at(21, 59), at(22, 58)), remind(title, at(24, 30))];
    for (const more of [{}, { off: true, kind: 1, old: 20 }, { kind: 2, old: 59 }, { off: true, kind: 2, old: 20 }, { calendar: false }, ...notes.flatMap((text) => [{ notes: [{ text, opens: true }] }, { notes: [{ text }] }])]) {
      for (const now of [at(0), at(8, 29), at(8, 45), at(9, 5), at(10, 58), at(11, 59), at(12), at(12, 45), at(13, 40), at(14, 3), at(16, 20), at(20), at(22), at(22, 59), at(23, 45), at(23, 59)]) {
        const p = picture(now, pieces, { ...view, ...more, readAt: now - (more.old ?? 0) * MIN }); if (!p) continue;
        assert.deepEqual(outside(p), [], `${clockOf(now)} ${JSON.stringify([view, more, title.slice(0, 12)])}`);
      }
    }
  }
  // the line that runs on is what is next itself: said once, and the strip keeps its hours
  for (const view of VIEWS) for (const text of notes) for (const now of [at(9), at(15, 10)]) {
    const p = picture(now, [{ ...remind('Pasta', at(16)), line: text }, meet('Design', at(18), at(19))], { ...view, notes: [{ text, opens: true }] });
    assert.deepEqual(outside(p), [], text); assert.equal(p.shapes.filter((s) => s.text === text).length, 1, text); assert.ok(p.shapes.some((s) => s.align === 'center'), text);
  }
  for (const [name, pieces] of Object.entries(DAYS)) for (const view of VIEWS) for (let now = at(0); now < at(26); now += 11 * MIN) { const p = picture(now, pieces, { ...view, ...without(name) }); if (p) assert.deepEqual(outside(p), [], `${name} ${clockOf(now)}`); }
});

test('the time and the minutes are never cut: a long title gives way to them', () => {
  for (const view of VIEWS) for (const title of TITLES) for (const where of ['', 'Room 4', LONG]) for (const start of [at(10, 5), at(12, 59), at(23, 59)]) {
    const pieces = [meet('Before', start - 3 * HOUR, start - 2 * HOUR), meet(title, start, start + HOUR, { where })];
    for (const before of [1, 9, 59, 60, 61, 115, 119, 200]) {
      const now = start - before * MIN, p = picture(now, pieces, { ...view, off: true, kind: 1, readAt: now - 20 * MIN }), note = `${clockOf(now)} ${JSON.stringify([view, title.slice(0, 9), where.slice(0, 9)])}`, clock = clockOf(now, view);
      // no words but a running line may need the painter to make them smaller or to cut them
      for (const s of p.shapes) if (s.text !== undefined && s.room) assert.ok(wide(s) <= s.room, `${note}: ${s.text} is ${wide(s)} wide`);
      assert.ok(p.shapes.some((s) => s.text?.includes(clockOf(now - 20 * MIN, view))), `${note}: from when it is`);
      if (before <= 60) assert.equal(plain(largeOf(p.shapes)), `${before}${MINUTES[view.lang]}`, note); else if (before < 180) assert.equal(plain(largeOf(p.shapes)), plain(clock), note);
      if (before >= 180) continue;          // the one before has not ended yet: what is next is not said
      const line = p.shapes.find((s) => s.text !== undefined && s.at[0] === L.left && s.at[1] === L.strip.line).text, when = clockOf(start, view);
      assert.ok(line.includes(when), `${note}: "${line}" without ${when}`);
      const rest = line.slice(line.indexOf(when) + when.length), name = title.trim();
      if (name && !rest.includes(name)) { const [, kept] = rest.match(/^(?: 前有空，然後|前有空，然后| 前有空，然后|, then |, |，| {2})(.*?)\.\.\./u) ?? []; assert.ok(kept && name.startsWith(kept), `${note}: "${line}"`); }
      if (!name) assert.ok(/Meeting|会议|會議/.test(rest), `${note}: "${line}" has no name`);
      if (before > 60) assert.ok(p.shapes.some((s) => s.align === 'right' && s.at[1] === L.strip.line && s.text.includes(lasts(before, view.lang))), `${note}: how long until then`);
    }
  }
});

test('at most 8 blocks, and then how many more there are', () => {
  let most = 0;
  for (const count of [7, 8, 9, 10, 12, 30]) for (const [each, long] of [[45, 30], [30, 30], [20, 5], [31, 1]]) for (const view of VIEWS) {
    const pieces = Array.from({ length: count }, (_, i) => meet(`Number ${i}`, at(8, i * each), at(8, i * each + long)));
    for (const now of [at(0), at(7, 30), at(8, 40), at(9, 15), at(11, 59)]) {
      const p = picture(now, pieces, view), blocks = p.shapes.filter((s) => s.box), more = p.shapes.filter((s) => /^\+/.test(s.text ?? '')), note = `${count} of ${long} minutes, every ${each}, at ${clockOf(now)}`;
      if (p.state === 'meeting') { assert.equal(blocks.length + more.length, 0, note); continue; }
      const ahead = pieces.filter((x) => x.start > now && x.start < at(25)).length;
      assert.ok(blocks.length <= 8, note); assert.equal(more.map((s) => s.text).join(), ahead > blocks.length ? `+${ahead - blocks.length}` : '', note);
      if (ahead <= 8) assert.equal(blocks.length, ahead, `${note}: all of them have their place`);
      for (const s of more) for (const { box: [x, , w] } of blocks) assert.ok(x + w <= reach(s)[0], `${note}: ${s.text} lies over a block`);
      assert.deepEqual(outside(p), [], note); most = Math.max(most, blocks.length);
    }
  }
  assert.equal(most, 8);
});

// ---- What is not shown ----
test('an all-day event is never a block, never what is next, and changes nothing', () => {
  const others = DAYS['all-day and others'].filter((p) => !p.allDay), days = [allDay('Holiday'), allDay('Later today', at(15)), allDay('Tomorrow', at(24), at(48)), allDay('Trip', at(-48), at(72))];
  for (let now = at(0); now < at(24); now += 5 * MIN) {
    assert.deepEqual(picture(now, [...days, ...others]), picture(now, others), clockOf(now)); assert.deepEqual(picture(now, days), picture(now, []), clockOf(now));
    const day = readDay({ now, pieces: days, calendar: true, readAt: now });
    assert.deepEqual([day.state, day.next, day.on, day.blocks.length], ['done', null, undefined, 0]);
  }
});
test('without a calendar no piece of one is shown', () => {
  const own = [remind('Call', at(16)), timer(at(18))], pieces = [meet('Secret', at(9), at(10)), meet('Secret', at(15, 30), at(17)), ...own];
  for (let now = at(0); now < at(24); now += 5 * MIN) {
    const p = picture(now, pieces, { calendar: false });
    assert.deepEqual(p, picture(now, own, { calendar: false }), clockOf(now)); assert.doesNotMatch(JSON.stringify(p), /Secret|"box"/);
    assert.equal(p === null, now >= at(18), `${clockOf(now)}: with nothing of its own left it is the ordinary first screen`);
  }
});
test("what was read a while ago says from when it is, and is gone after an hour and on the next day", () => {
  const pieces = [meet('Design', at(13), at(14)), meet('Night', at(24, 40), at(25)), remind('Call', at(16)), remind('Late', at(25, 30))];
  for (const view of VIEWS) for (let age = 0; age < 90; age++) {
    const p = picture(at(9, age), pieces, { ...view, readAt: at(9) }), asOf = { en: 'as of T', zh: 'T 的日程', 'zh-Hant': 'T 的行程' }[view.lang].replace('T', clockOf(at(9), view));
    assert.equal(p.shapes.some((s) => s.text === asOf), age >= 15 && age < 60, `${age} minutes: ${p.words}`);
    assert.equal(p.words.includes('Design'), age < 60, `${age} minutes: ${p.words}`); assert.equal(p.shapes.some((s) => s.box), age < 60);
    if (age >= 60) assert.deepEqual(p, picture(at(9, age), pieces, { ...view, calendar: false }), 'what is left is what this app knows itself');
  }
  assert.equal(picture(at(10), [pieces[0]], { readAt: at(9) }), null, 'with nothing else to show it is the ordinary first screen');
  assert.equal(picture(at(9), [pieces[0]], { readAt: 0 }), null, 'never read');
  // read at 23:30: at midnight that was yesterday's, though it is only half an hour old
  assert.match(picture(at(23, 59), pieces, { readAt: at(23, 30) }).words, /as of 23:30[\s\S]*Night/);
  for (const m of [0, 1, 29, 31]) assert.doesNotMatch(picture(at(24, m), pieces, { readAt: at(23, 30) }).words, /Night|as of/);
});
test('a calendar that did not answer: it is said, and nothing is claimed to be free or over', () => {
  const pieces = DAYS['back to back'];
  for (const view of VIEWS) for (let now = at(0); now < at(24); now += MIN) {
    const p = picture(now, pieces, { ...view, partly: true });
    assert.match(p.words.split('\n')[0], /did not answer|没有回应|沒有回應/); assert.doesNotMatch(p.words, /Free until|No more|前有空|没有会议|沒有會議/); assert.ok(!['justFree', 'done'].includes(p.state));
    assert.ok(!p.shapes.some((s) => s.path?.length === 10 && s.path[1] > 150), 'and no house'); if (!(now % (15 * MIN))) assert.deepEqual(outside(p), []);
  }
  assert.equal(picture(at(9), [], { calendar: false, partly: true }).words, 'A calendar did not answer');
  assert.doesNotMatch(picture(at(9), [], { partly: true, off: true }).words, /did not answer/, 'without a connection that is all there is to say');
});
test('a new day is not called over or free before it was read', () => {
  assert.equal(picture(at(24, 3), [], { readAt: at(23, 58) }), null); assert.equal(picture(at(23, 59), [], { readAt: at(23, 58) }).state, 'done');
  assert.match(picture(at(24, 3), [meet('Night', at(24, 40), at(25))], { readAt: at(23, 58) }).words, /^37 min\n/);
});
test('"in 20 minutes" said at half past a minute is 20 minutes, and fits both times that are shown', () => {
  const start = at(10, 20, 30), pieces = [{ ...remind('Call Sam', start), line: 'Call Sam: up at 10:20' }], notes = [{ text: 'Call Sam: up at 10:20', opens: true }];
  assert.equal(picture(at(10, 0, 30), pieces, { notes }).words, '20 min'); assert.equal(picture(at(10, 19, 59), pieces, { notes }).words, '1 min');
  const far = picture(at(8, 5, 31), pieces, { notes }); assert.equal(far.words, 'in 2 h 15 min', 'how long is said beside the line too'); assert.deepEqual(outside(far), []);
});
test('two running lines, or one with a double tap of its own, are left to the ordinary first screen', () => {
  const pieces = DAYS['back to back'], now = at(8, 30);
  assert.ok(picture(now, pieces)); assert.ok(picture(now, pieces, { notes: [{ text: 'Shopping list: 3 left', opens: true }] }));
  assert.equal(picture(now, pieces, { notes: [{ text: 'One' }, { text: 'Two' }] }), null);
  for (const opens of [false, true]) assert.equal(picture(now, pieces, { notes: [{ text: 'Photo', opens, ends: true }] }), null);
});

test('the line of the cards that were taken along gives way to another line, never the day to it', () => {
  const pieces = DAYS['back to back'].map((p) => ({ ...p, from: 'work' })), now = at(8, 30), tea = { kind: 'timer', text: 'Tea: up at 9:10', opens: true }, cards = { kind: 'along', text: 'With you: 1', opens: true }, app = { kind: 'app', text: 'Water: 3', opens: false };
  for (const notes of [[tea, cards], [cards, tea], [cards, app]]) {
    const got = picture(now, pieces, { notes }), other = notes.find((n) => n !== cards);
    assert.deepEqual(got.notes, [other]); assert.deepEqual(got.shapes, picture(now, pieces, { notes: [other] }).shapes); assert.equal(got.bottom, picture(now, pieces, { notes: [other] }).bottom);
  }
  assert.deepEqual(picture(now, pieces, { notes: [cards] }).notes, [cards], 'alone it stands there');
  const runs = { kind: 'timer', title: 'Tea', start: at(9, 10), line: tea.text };
  assert.equal(picture(now, [runs], { notes: [tea, cards], calendar: false }), null, 'with nothing but the timer both lines stand, as before'); assert.ok(picture(now, [runs, { ...remind('Call Sam', at(11)), from: 'reminders' }], { notes: [tea, cards], calendar: false }));
  assert.equal(picture(now, pieces, { notes: [cards, { kind: 'photo', text: 'Photo', opens: false, ends: true }] }), null);
});

test('a meeting of the night that overlaps one from before midnight counts to what is left of it', () => {
  // the one that begins after 1:00 is not among today's pieces, but the meeting that is on runs into it
  play([meet('Late', at(22), at(25, 30)), meet('Runs into it', at(25, 15), at(26))], { from: at(21), to: at(27) });
});

test('with no AI chosen it says so, in each language, and a tap still talks; without the computer nobody listens', () => {
  for (const [lang, top, words, talk] of [['en', 'No AI yet', 'No AI yet. Choose one in CanUEven on the computer.', /^Tap: talk/], ['zh', '还没有 AI', '还没有 AI。请在电脑上的 CanUEven 里选择一个。', /^轻点：说话/], ['zh-Hant', '還沒有 AI', '還沒有 AI。請在電腦上的 CanUEven 裡選擇一個。', /^輕點：說話/]]) {
    assert.equal(whereWords(lang, 0, 'ai'), top); assert.equal(offWords(lang, 'ai'), words);
    const line = { notes: [{ text: 'x', opens: true }] };
    assert.match(homeKeys(lang, { ...line, off: 'ai' }), talk); assert.doesNotMatch(homeKeys(lang, { ...line, off: true }), talk);
    assert.notEqual(offWords(lang), words); assert.match(homeKeys(lang, { off: 'ai' }), /apps|应用|應用/, 'the apps need no AI'); assert.doesNotMatch(homeKeys(lang, { off: true }), /apps|应用|應用/);
  }
});
