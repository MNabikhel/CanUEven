// The templates rounds, countdown and picker: their pictures in the locked box, and their time with a clock that is moved by hand.
import './fixtures/engine.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { checkApp } from '../builder/check.mjs';
import { tryApp } from '../glassapps/trial.mjs';
import { checkShapes } from '../glassapps/picture.mjs';
import { underIsCut } from '../glassapps/screen.mjs';
import { linesThatFit } from '../glasses/paint.js';

const HEAD = 'const FIELDS = {};', LANGS = ['en', 'zh', 'zh-Hant'], about = { name: 'Try', about: '', uses: [] };
const raw = Object.fromEntries(['rounds', 'countdown', 'picker'].map((k) => [k, fs.readFileSync(new URL(`../builder/recipes/${k}.js`, import.meta.url), 'utf8')]));
const codeOf = (kind, fields) => raw[kind].replace(HEAD, () => `const FIELDS = ${JSON.stringify(fields)};`);

/** The app with a clock and timers of our own. go(ms) lets the time pass, jump(ms) lets it pass while the app is covered. */
function open(kind, fields, { lang = 'en', at = new Date(2026, 11, 22, 10, 0, 0, 0), kept = {} } = {}) {
  const it = { now: +at, kept, drawn: [], timers: new Map() };
  let parts, id = 0;
  const g = {
    lang, now: () => new Date(it.now), time: (t) => new Date(+t).toTimeString().slice(0, 5), load: (k, o = null) => (k in it.kept ? JSON.parse(JSON.stringify(it.kept[k])) : o),
    save: (k, v) => { it.kept[k] = JSON.parse(JSON.stringify(v)); },
    draw(p) { const { shapes, odd } = checkShapes(p.shapes); assert.deepEqual(odd, []); assert.ok(p.words); if (p.bottom) assert.equal(underIsCut(p.bottom), false, p.bottom); it.drawn.push({ ...p, shapes, at: it.now }); sound(shapes); },
  };
  vm.runInNewContext(codeOf(kind, fields), { app: (x) => { parts = x; }, Date, clearTimeout: (n) => it.timers.delete(n), setTimeout: (fn, ms) => { it.timers.set(++id, { fn, at: it.now + Math.max(100, ms) }); return id; } });
  const due = () => [...it.timers].filter(([, t]) => t.at <= it.now).forEach(([n, t]) => { it.timers.delete(n); t.fn(); });
  it.do = (what) => { parts[what]?.(g); return it; };
  it.jump = (ms) => { it.now += ms; due(); return it; };
  it.go = (ms) => {
    const end = it.now + ms;
    for (;;) { const next = Math.min(...[...it.timers.values()].map((t) => t.at)); if (next > end) break; it.now = Math.max(it.now, next); due(); }
    it.now = end; return it;
  };
  Object.defineProperties(it, { last: { get: () => it.drawn.at(-1) }, texts: { get: () => it.last.shapes.filter((s) => s.text).map((s) => s.text) }, says: { get: () => it.texts.join(' | ') } });
  return it.do('start');
}

// ---- is anything on top of anything? Letters are measured as in a wide font.
const CJK = /[\u2e80-\u9fff\uff00-\uffef]/;
const wide = (s, size) => [...s].reduce((n, c) => n + (CJK.test(c) ? 1 : /[mwMW@%]/.test(c) ? 0.88 : /[A-Z]/.test(c) ? 0.66 : /[ iljtfrI.,:;'!|()]/.test(c) ? 0.3 : /\d/.test(c) ? 0.62 : 0.56), 0) * size;
function placed(s) {
  const all = s.room ? linesThatFit(s.text, (t) => wide(t, s.size) <= s.room) : [s.text], lines = all.slice(0, s.lines ?? 1);
  const w = Math.min(s.room ?? Infinity, Math.max(...lines.map((l) => wide(l, s.size)))), h = (lines.length - 1) * s.size * 1.22 + s.size * (CJK.test(s.text) ? 0.94 : 0.76);
  return { s, cut: all.length > lines.length, x: s.at[0] - (s.align === 'center' ? w / 2 : s.align === 'right' ? w : 0), y: s.at[1] - h / 2, w, h };
}
function sound(shapes) {
  const texts = shapes.filter((s) => s.text).map(placed), ring = shapes.find((s) => s.circle), said = (t) => JSON.stringify(t.s.text);
  for (const t of texts) {
    assert.ok([96, 60, 36, 24, 20].includes(t.s.size), `size ${t.s.size}`); assert.ok([15, 4].includes(t.s.light), `light ${t.s.light}`);
    assert.ok(t.x >= 15 && t.x + t.w <= 561 && t.y + t.h <= 251, `${said(t)} is off the picture`);
    if (t.s.at[1] !== 20) assert.ok(t.y >= 33, `${said(t)} is in the strip that has to stay free`);
    if (ring) {
      const [x, y, r] = ring.circle, inner = t.x + t.w / 2 < x + r;
      if (inner) assert.ok(Math.hypot(Math.max(x - t.x, t.x + t.w - x), t.h / 2) < r - 3, `${said(t)} crosses the ring`); else assert.ok(t.x > x + r + 10, `${said(t)} touches the ring`);
    }
  }
  texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${said(a)} and ${said(b)} overlap`)));
  for (const { box } of shapes) if (box) { assert.ok(box[0] >= 15.9 && box[0] + box[2] <= 560.1 && box[1] >= 34 && box[1] + box[3] <= 250.1, `a box is off: ${box}`); }
}

const LONG = 'The very long morning workout with Maria', LONG_ZH = '和小明一起在公园里做的早晨高强度间歇训练', ODD = 'He said "go\\on" $& `${x}` \'now\' </b>';
const TEXTS = ['The little Italian on the hill', 'Internationalisierungskonferenz'.slice(0, 30), 'Grandmother and her neighbours', 'Walk along the river with Anna', 'Understanding comprehensively'], TEXTS_ZH = ['街角那家意大利小餐馆二楼靠窗位', '和小明一起沿着河边慢慢散步回家', '在家里看一部很久以前的老电影吧'];
const many = (list, n) => Array.from({ length: n }, (_, i) => list[i % list.length]);
const nameIn = (lang, name) => (lang === 'en' ? LONG : name);
const SIZES = {
  rounds: (lang) => [{ name: 'A', work: 10, rest: 0, rounds: 2 }, { name: nameIn(lang, LONG_ZH), work: 3600, rest: 3600, rounds: 30 }],
  countdown: (lang) => [{ name: 'A', year: 2026, month: 1, day: 1, yearly: false }, { name: nameIn(lang, LONG_ZH), year: 2099, month: 12, day: 31, yearly: true }],
  picker: (lang) => [{ name: 'A', choices: ['1', '2'] }, { name: nameIn(lang, LONG_ZH), choices: many(lang === 'en' ? TEXTS : TEXTS_ZH, 12).map((t, i) => (i > 4 ? [...t].slice(1).join('') : t)) }],
};
for (const kind of Object.keys(SIZES)) {
  test(`${kind}: the builder's own check finds nothing, smallest and largest, in three languages`, async () => {
    assert.ok(raw[kind].startsWith(HEAD));
    await Promise.all(LANGS.map(async (lang) => {
      for (const f of SIZES[kind](lang)) { const r = await checkApp({ code: codeOf(kind, f), about, lang }); assert.deepEqual(r.problems, [], `${lang} ${f.name}`); assert.ok(r.preview[0].shapes); }
    }));
  });
  test(`${kind}: quotes, backslashes and signs of a program in a name are only words`, async () => {
    const f = { ...SIZES[kind]('en')[0], name: ODD, ...(kind === 'picker' ? { choices: [ODD.slice(0, 30), "it's", 'a\\'] } : {}) };
    const r = await tryApp({ code: codeOf(kind, f), about, steps: ['tap', { wait: 4000 }] });
    assert.equal(r.error, '');
    assert.ok(r.screens[0].shapes.some((s) => s.text === ODD));
  });
}

// ---- rounds
const R = { name: 'Workout', work: 40, rest: 20, rounds: 8 }, MIN = 60000;
const number = (it) => it.last.shapes.find((s) => s.size === 60 && s.align === 'center')?.text;
const arc = (it) => it.last.shapes.find((s) => s.arc);
const marks = (it) => it.last.shapes.filter((s) => s.box).map((s) => s.fill);

test('rounds: each second is one picture, none left out or shown twice, and a part changes on time', () => {
  const it = open('rounds', R).do('tap'), began = it.now, from = it.drawn.length - 1;
  it.go(125000);
  const seen = it.drawn.slice(from).map((p) => [p.at - began, p.shapes.find((s) => s.size === 60 && s.align === 'center').text, p.shapes.find((s) => s.size === 60 && !s.align).text]);
  assert.equal(seen.length, 126);
  seen.forEach(([at, left, word], i) => {
    const inn = i % 60, work = inn < 40;
    assert.ok(Math.abs(at - i * 1000) < 50); assert.equal(left, String(work ? 40 - inn : 60 - inn)); assert.equal(word, work ? 'WORK' : 'REST');
  });
});
test('rounds: thick and bright for work, thin and dim for rest, a mark for each round', () => {
  const it = open('rounds', R);
  assert.equal(it.last.bottom, 'Tap: start'); assert.deepEqual(marks(it), Array(8).fill(1));
  it.do('tap').go(10000);
  assert.deepEqual([arc(it).width, arc(it).line, arc(it).arc[4]], [8, 15, 270]);
  it.go(35000);
  assert.deepEqual([arc(it).width, arc(it).line, arc(it).arc[4]], [3, 4, 270]);
  it.go(60000);
  assert.match(it.says, /Round 2 of 8/); assert.deepEqual(marks(it), [4, 15, 1, 1, 1, 1, 1, 1]);
});
test('rounds: a pause holds the second that is seen, and it goes on from there', () => {
  const it = open('rounds', R).do('tap').go(12400).do('tap');
  assert.equal(number(it), '28'); assert.match(it.says, /PAUSED/); assert.match(it.last.bottom, /^Tap: go on/);
  it.go(5 * MIN); assert.equal(number(it), '28');
  const again = open('rounds', R, { at: it.now + MIN, kept: it.kept });
  assert.equal(number(again), '28'); assert.match(again.says, /PAUSED/);
  again.do('tap'); assert.equal(number(again), '28'); again.go(1000); assert.equal(number(again), '27');
});
test('rounds: next part, start again, the end; a touch that does nothing is not offered', () => {
  const it = open('rounds', { ...R, rounds: 2 });
  const idle = it.drawn.length; it.do('up').do('down'); assert.equal(it.drawn.length, idle);
  it.do('tap').go(5300).do('up'); assert.match(it.says, /REST/); assert.equal(number(it), '20');
  it.go(1000); assert.equal(number(it), '19');
  it.do('down'); assert.match(it.says, /WORK.*Round 1 of 2/); assert.equal(number(it), '40');
  it.do('tap').do('up'); assert.match(it.says, /PAUSED \| Round 1 of 2, rest/); it.do('tap').do('up');
  assert.match(it.last.bottom, /Up: finish/);
  it.go(40000); assert.match(it.says, /DONE/); assert.equal(it.last.bottom, 'Tap: once more');       // no rest after the last round
  const over = it.drawn.length; it.do('up').do('down'); assert.equal(it.drawn.length, over);
  it.do('tap'); assert.equal(number(it), '40'); assert.match(it.says, /Round 1 of 2/);
});
test('rounds: without a rest there are only rounds', () => {
  const it = open('rounds', { ...R, rest: 0, rounds: 3 }).do('tap').go(40000);
  assert.match(it.says, /WORK.*Round 2 of 3/); it.do('up'); assert.match(it.says, /Round 3 of 3/); it.go(40000); assert.match(it.says, /DONE/);
});
test('rounds: it goes on while covered or closed; opened long after the end it is fresh', () => {
  const it = open('rounds', R).do('tap'), began = it.now;
  it.jump(130000); assert.match(it.says, /Round 3 of 8/); assert.equal(number(it), '30');
  const at = (ms) => open('rounds', R, { at: began + ms, kept: it.kept });
  assert.match(at(6 * MIN + 45000).says, /REST \| Round 7 of 8/);
  const mid = at(10600);                                         // in the middle of a second: the coming one, once, and then on time
  assert.equal(number(mid), '29'); mid.go(500); assert.equal(number(mid), '29'); mid.go(950); assert.equal(number(mid), '28');
  assert.match(at(7 * MIN + 41000).says, /DONE/);
  assert.equal(at(60 * MIN).last.bottom, 'Tap: start');
});
test('rounds: changed lengths or a changed number keep the place', () => {
  const it = open('rounds', R).do('tap').go(2 * MIN + 15000), at = it.now, kept = () => JSON.parse(JSON.stringify(it.kept));
  const now = (f, ms = 0, k = kept()) => open('rounds', { ...R, ...f }, { at: at + ms, kept: k });
  assert.match(now({ rounds: 10 }).says, /WORK \| Round 3 of 10/); assert.equal(number(now({ rounds: 10 })), '25');
  assert.equal(number(now({ work: 60 })), '45'); assert.match(now({ work: 60 }).says, /Round 3 of 8/);
  assert.match(now({ work: 10 }).says, /REST \| Round 3 of 8/);
  assert.match(now({ rest: 0 }, 30000).says, /WORK \| Round 4 of 8/);
  assert.match(now({ rounds: 2 }).says, /DONE/);
  const k = kept(); now({ work: 60 }, 0, k); assert.equal(number(now({ work: 60 }, 5000, k)), '40');      // and it is kept that way
});
test('kept data that is damaged is a fresh start', () => {
  const t = Date.now();
  for (const bad of [null, 7, 'x', [], {}, { v: 2, began: t, paused: 0 }, { v: 1 }, { v: 1, began: 'a', paused: 0 }, { v: 1, began: t + 9e9, paused: 0 }, { v: 1, began: 5, paused: 9 }, { v: 1, began: -1, paused: 0, of: 3 }]) assert.equal(open('rounds', R, { at: t, kept: { kept: bad } }).last.bottom, 'Tap: start', JSON.stringify(bad));
  assert.equal(number(open('rounds', R, { at: t, kept: { kept: { v: 1, began: t - 5000, paused: 0, of: ['x', {}, null] } } })), '35');
  for (const bad of [null, 7, { v: 1, last: 'Tom' }, { v: 1, last: [1, null, {}] }, { v: 9, last: ['Tom'] }]) open('picker', { name: 'Who', choices: ['Tom', 'Ben'] }, { kept: { kept: bad } }).do('tap').go(3100);
});
test('rounds: nothing touches anything, in every part and language', () => {                          // sound() looks at every picture
  for (const lang of LANGS) for (const name of ['A', lang === 'en' ? LONG : LONG_ZH]) for (const [work, rest] of [[10, 0], [3599, 3599], [3600, 3600], [95, 65]]) for (const rounds of [2, 15, 16, 30]) {
    const it = open('rounds', { name, work, rest, rounds }, { lang }).do('tap').go(1000).do('tap').do('up').do('tap'); for (let i = 0; i < 60; i++) it.do('up');
    assert.match(it.says, /DONE|完成/);
  }
});

// ---- countdown
const trip = (year, month, day, yearly = false) => ({ name: 'Trip', year, month, day, yearly });
const day = (f, at, lang) => open('countdown', f, { at, lang });
test('countdown: days on the calendar, one and many, today, and what is over', () => {
  const at = new Date(2026, 11, 22, 23, 59);
  assert.match(day(trip(2026, 12, 23), at).says, /\| 1 \| day to go \| Trip \| Wednesday, December 23$/);
  assert.match(day(trip(2027, 6, 5), at).says, /\| 165 \| days to go \|/);
  assert.match(day(trip(2026, 12, 22), at).says, /\| Today \| Trip/);
  assert.match(day(trip(2026, 12, 17), at).says, /\| 5 \| days ago \|/); assert.match(day(trip(2026, 12, 21), at).says, /\| 1 \| day ago \|/);
  assert.match(day(trip(2026, 12, 17), at, 'zh').says, /\| 5 \| 天前 \| Trip \| 12月17日 星期四/); assert.match(day(trip(2026, 12, 22), at, 'zh-Hant').says, /就是今天/);
  assert.match(day(trip(2027, 12, 21), at, 'zh-Hant').says, /\| 364 \| 天後 \| Trip \| 2027年12月21日 星期二/);
  assert.equal(day(trip(2027, 6, 5), at).last.bottom, undefined);
});
test('countdown: a yearly day comes again, also 29 February', () => {
  assert.match(day(trip(2026, 12, 21, true), new Date(2026, 11, 22)).says, /\| 364 \|/);
  assert.match(day(trip(2026, 12, 22, true), new Date(2028, 11, 22, 8)).says, /Today/);
  assert.match(day(trip(2028, 2, 29, true), new Date(2028, 1, 27)).says, /\| 2 \|/);
  assert.match(day(trip(2024, 2, 29, true), new Date(2027, 1, 28)).says, /Today.*February 28/);
  assert.match(day(trip(2028, 3, 1), new Date(2028, 1, 28)).says, /\| 2 \|/); assert.match(day(trip(2027, 3, 1), new Date(2027, 1, 28)).says, /\| 1 \|/);
});
test('countdown: summer time changes nothing, and midnight does', () => {
  const zone = process.env.TZ;
  try {
    for (const tz of ['Europe/Berlin', 'America/New_York', 'Asia/Shanghai', 'Pacific/Auckland']) {
      process.env.TZ = tz;
      for (const h of [0, 1, 3, 12, 23]) {
        assert.match(day(trip(2027, 3, 29), new Date(2027, 2, 1, h, 30)).says, /\| 28 \|/, `${tz} ${h}`); assert.match(day(trip(2026, 11, 2), new Date(2026, 9, 1, h, 30)).says, /\| 32 \|/, `${tz} ${h}`);
      }
    }
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
  const it = day(trip(2026, 12, 24), new Date(2026, 11, 22, 23, 59, 58)), n = it.drawn.length;
  it.now += 1000; it.do('tick'); assert.equal(it.drawn.length, n); it.now += 1500; it.do('tick'); assert.match(it.says, /\| 1 \| day to go/);
});
test('countdown: a tall mark for each week, a short one for each day left over; nothing touches', () => {
  const at = new Date(2026, 11, 22), marks = (it) => it.last.shapes.filter((s) => s.path).map((s) => s.path[3] - s.path[1]);
  assert.deepEqual(marks(day(trip(2027, 1, 14), at)), [20, 20, 20, 8, 8]); assert.deepEqual(marks(day(trip(2026, 12, 1), at)), []);
  for (const lang of LANGS) for (const name of ['A', lang === 'en' ? LONG : LONG_ZH, LONG_ZH + LONG_ZH]) for (const n of [-30000, -11, -1, 0, 1, 6, 7, 11, 111, 365, 377, 378, 1111, 40000]) {
    const d = new Date(2026, 11, 22 + n), it = open('countdown', { name, year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), yearly: false }, { at, lang });
    if (n) assert.ok(it.texts.includes(Math.abs(n).toLocaleString('en-US').replace(',', lang === 'en' ? ',' : '')));
    for (const s of it.last.shapes) if (s.path) assert.ok(s.path[0] >= 16);
  }
});

// ---- picker
const lit = (p) => p.shapes.filter((s) => s.box && s.line === 15).length;
test('picker: three cards light up a second apart, the third grows large, and taps on the way change nothing', () => {
  for (const n of [2, 3, 7, 12]) {
    const choices = many(['Tom', 'Anna', 'Ben', 'Maria', 'Li', 'Priya', 'Sam', 'Olga', 'Max', 'Eva', 'Jo', 'Kim'], n), it = open('picker', { name: 'Who pays', choices });
    assert.equal(lit(it.last), 0); assert.equal(it.last.bottom, 'Tap: pick one');
    const from = it.drawn.length, began = it.now;
    it.do('tap').go(500).do('tap').go(700).do('tap').do('up').go(4000);
    const run = it.drawn.slice(from), bright = run.slice(0, 3).map((p) => p.shapes.find((s) => s.text && s.bold && s.light === 15).text);
    assert.deepEqual(run.map((p) => p.at - began), [0, 1000, 2000, 3000]); assert.ok(run.slice(0, 3).every((p) => lit(p) === 1 && !p.bottom));
    assert.ok(bright[0] !== bright[1] && bright[1] !== bright[2]);
    assert.ok(run[3].shapes.some((s) => s.text === bright[2] && s.size === 96)); assert.equal(it.last.bottom, 'Tap: pick again'); assert.deepEqual(it.kept.kept, { v: 1, last: [bright[2]] });
  }
});
test('picker: every choice as likely as the others, and never the same three times running', () => {
  for (const choices of [['Tom', 'Anna'], ['Tom', 'Anna', 'Ben'], ['a', 'b', 'c', 'd', 'e', 'f']]) {
    let it = open('picker', { name: 'Who', choices }); const won = [], N = 3000;
    for (let i = 0; i < N; i++) { it.do('tap').go(3000); won.push(it.kept.kept.last.at(-1)); if (i % 500 === 0) it = open('picker', { name: 'Who', choices }, { kept: it.kept }); it.drawn.length = 0; it.do('start'); }
    assert.ok(won.every((x, i) => i < 2 || x !== won[i - 1] || x !== won[i - 2])); assert.equal(it.kept.kept.last.length, 3);
    for (const c of choices) { const share = won.filter((x) => x === c).length * choices.length / N; assert.ok(share > 0.8 && share < 1.2, `${c}: ${share}`); }
  }
});
test('picker: every choice can be read whole in its card, 2 to 12, short and long, and none touches another', () => {
  const sets = { short: ['Tom', 'Anna', 'Christopher'], en: TEXTS, zh: TEXTS_ZH, one: ['Donaudampfschifffahrtskapitaen'], mixed: ['Tom', TEXTS_ZH[0], TEXTS[2]] };
  for (const [kind, list] of Object.entries(sets)) for (let n = 2; n <= 12; n++) for (const name of ['Who pays', LONG, LONG_ZH]) {
    const it = open('picker', { name, choices: many(list, n) }), cards = it.last.shapes.filter((s) => s.box);
    assert.equal(cards.length, n);
    const texts = it.last.shapes.filter((s) => s.text).map(placed), inCard = cards.map(({ box: [x, y, w, h] }) => texts.filter((t) => t.x >= x && t.x + t.w <= x + w && t.y >= y && t.y + t.h <= y + h));
    inCard.forEach((t, i) => { assert.equal(t.length, 1, `${kind} ${n}: card ${i}`); assert.equal(t[0].cut, false, `${kind} ${n}: ${t[0].s.text}`); });
    cards.forEach(({ box: a }, i) => cards.slice(i + 1).forEach(({ box: b }) => assert.ok(a[0] + a[2] < b[0] || b[0] + b[2] < a[0] || a[1] + a[3] < b[1] || b[1] + b[3] < a[1])));
    if (n < 10 || kind === 'short') assert.ok(it.texts.includes(name));
    it.do('tap').go(3000); assert.equal(placed(it.last.shapes.find((s) => s.bold)).cut, false);
  }
});

test('rounds go on when the clock is set back', () => {
  const a = open('rounds', { name: 'R', work: 40, rest: 20, rounds: 8 }); a.do('tap').go(30000);
  const before = a.drawn.at(-1).words; a.now -= 600000; for (const t of a.timers.values()) t.at -= 600000; a.go(5000);      // a real timer counts on its own, whatever the clock says
  assert.notEqual(a.drawn.at(-1).words, before, 'it counts on'); assert.match(a.drawn.at(-1).words, /Round 1 of 8/);
});

test('a birthday on 29 February comes every year', () => {
  const a = open('countdown', { name: 'Birthday', year: 2028, month: 2, day: 29, yearly: true });
  assert.match(a.do('start').drawn.at(-1).words, /February 28/);
});
