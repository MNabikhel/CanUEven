// Door Run: the times it understands, the minutes it works out, and what a touch does.
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { open, codeOf, INCLUDED } from './fixtures/glassapp.mjs';
import { pixelsOf } from '../glasses/text.js';

const at = new Date(2026, 11, 22, 7, 25);
const texts = (a) => a.screen.shapes.filter((s) => s.text !== undefined).map((s) => s.text);

test('times of day in words and digits, English and Chinese; nothing else is taken for one', () => {
  const read = open('door-run', { inside: ['readTime', 'moment'] }).inside;
  const when = (s) => { const t = read.readTime(s), m = t && read.moment(t, +at); if (!m) return null; const d = new Date(m); return `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  for (const [said, time] of [['quarter past eight', '22 8:15'], ['8:15', '22 8:15'], ['eight fifteen', '22 8:15'], ['half past eight', '22 8:30'], ['quarter to nine', '22 8:45'], ['twenty five to nine', '22 8:35'], ['nine', '22 9:00'], ['half eight', '22 8:30'], ['8 pm', '22 20:00'], ['in forty minutes', '22 8:05'], ['eight tomorrow', '23 8:00'], ['7:10', '22 7:10'],
    ['八点一刻', '22 8:15'], ['八点十五', '22 8:15'], ['8点15分', '22 8:15'], ['我们八点半', '22 8:30'], ['差一刻九点', '22 8:45'], ['九点差五分', '22 8:55'], ['晚上八点', '22 20:00'], ['明天早上八点零五', '23 8:05'], ['四十分钟后', '22 8:05']]) assert.equal(when(said), time, said);
  for (const said of ['the end of the month', 'twelve people', 'quarter', 'the station at 8', '8:75', '25', '他昨天', '几点', '']) assert.equal(when(said), null, said);
});

test('one sentence starts the race, a tap moves you on, a swipe takes it back', async () => {
  const a = open('door-run', { at, says: ['school run, quarter past eight'] });
  await a.start(); assert.ok(texts(a).includes('EXAMPLE')); assert.equal(a.kept.state, undefined, 'the example is not kept');
  await a.tap(); assert.match(a.text, /3 min to spare/); assert.match(a.text, /Leave 8:15/);
  assert.equal(a.home.text, 'Leave at 8:15'); assert.equal(a.reminders.length, 2, 'one to begin, one to be out');
  await a.wait(4); await a.tap(); assert.equal(a.reminders.length, 1); assert.match(a.text, /4 min to spare[\s\S]*Dress the kids/);
  await a.wait(25); assert.match(a.text, /11 min late/); assert.ok(a.screen.shapes.some((s) => s.dash && s.line === 15), 'the gap to the ghost is marked');
  await a.tap(); assert.match(a.text, /Breakfast/); await a.up(); assert.match(a.text, /Dress the kids/);
  for (let i = 0; i < 5; i += 1) await a.tap();
  assert.match(a.text, /min to spare|min early/); assert.match(a.text, /Ghost beaten/); assert.equal(a.home, null); assert.equal(a.reminders.length, 0);
});

test('the other steps, a new time, and the same time the next morning', async () => {
  const a = open('door-run', { at, says: ['八点一刻', '九点'], lang: 'zh' });
  await a.start(); await a.down(); await a.down(); await a.tap(); assert.match(a.text, /洗澡/);
  await a.tap(); await a.down(); await a.tap(); assert.match(a.text, /9:00出门[\s\S]*撤回/, 'a new time keeps the step that is done');
  await a.up();
  await a.up(); assert.match(a.text, /已经停下了/); assert.equal(a.home, null);
  const next = open('door-run', { at: new Date(2026, 11, 23, 8, 0), kept: a.kept });
  await next.start(); assert.match(next.text, /Leave at 9:00 again\?/); await next.tap(); assert.match(next.text, /Leave 9:00/);
});

test('the time of the day before is offered with a tap; a swipe asks for another one, and nothing starts by then', async () => {
  for (const [lang, first, other, ask, go] of [['en', '9:15', 'half past eight', /Say when you leave/, /Tap: go   Swipe: another time/], ['zh', '九点一刻', '八点半', /说出几点出门/, /轻点：出发   滑动：换时间/]]) {
    const a = open('door-run', { at, says: [first], lang }); await a.start(); await a.tap(); const morning = new Date(2026, 11, 23, 7, 30);
    const next = open('door-run', { at: morning, kept: a.kept, says: [other], lang }); await next.start();
    assert.match(next.text, go); assert.doesNotMatch(next.text, ask, 'a tap goes: nothing is said to it');
    await next.up(); assert.match(next.text, ask); assert.match(next.text, lang === 'en' ? /Work morning[^]*Tap: talk/ : /上班早晨[^]*轻点：说话/, 'the steps stay'); assert.equal(next.kept.state.run, null);
    await next.tap(); assert.match(next.text, lang === 'en' ? /Leave 8:30/ : /8:30出门/); assert.deepEqual([...next.kept.state.run.taps], []);
    const third = open('door-run', { at: new Date(2026, 11, 24, 7, 30), kept: next.kept, lang }); await third.start(); assert.match(third.text, /8:30/); await third.tap(); assert.ok(third.kept.state.run, 'the tap still goes');
  }
});

test('a time beside the name of the steps is not dropped without a word', async () => {
  for (const [said, want, lang = 'en'] of [['we leave for school at quarter past nine', /Leave 9:15\n/], ["we're leaving for work at quarter past nine", /Leave 9:15\n/], ["I'm leaving for work at quarter past nine", /Leave 9:15\n/],
    ['work at quarter past nine', /I heard no time to leave\.[^]*Work morning/], ['my flight is at nine', /I heard no time to leave\.[^]*Airport/], ['飞机九点起飞', /没听出几点出门。[^]*去机场/, 'zh'], ['school run', /^Say when you leave\n[^]*School run/], ['去机场', /^说出几点出门\n[^]*去机场/, 'zh']]) {
    const a = open('door-run', { at, says: [said], lang }); await a.start(); await a.tap(); assert.match(a.text, want, said);
  }
  // in a run: what was ticked stays until a time is understood
  const a = open('door-run', { at, says: ['8:40', 'my flight is at nine'] }); await a.start(); await a.tap(); await a.tap(); await a.tap(); await a.down(); await a.tap();
  assert.match(a.text, /Airport\nI heard no time to leave\./); assert.deepEqual([a.kept.state.run.set, a.kept.state.run.taps.length], [0, 2]);
});

test('nothing heard or no time says so, and damaged data still opens', async () => {
  const a = open('door-run', { says: ['', 'banana'] });
  await a.start(); await a.tap(); assert.match(a.text, /did not hear/); await a.tap(); assert.match(a.text, /no time/);
  for (const state of [5, 'x', { set: 99, run: { leave: 'soon', taps: {} }, last: { at: -3 } }, { run: { set: 0, leave: 0, from: 0, taps: [] } }, { run: { set: 1, leave: +at, from: +at, taps: Array(999).fill(1) } }]) {
    const b = open('door-run', { at, kept: { state } }); await b.start(); assert.ok(texts(b).includes('EXAMPLE'), JSON.stringify(state).slice(0, 80));
  }
});

test('the picture stays the same within a minute', async () => {
  const a = open('door-run', { at: new Date(2026, 11, 22, 7, 25, 5), says: ['8:15'] }); await a.start(); await a.tap();
  const before = a.drawn.length; for (let i = 0; i < 40; i += 1) await a.wait(1 / 60);
  assert.equal(a.drawn.length, before);
});

test('midnight, noon and the small hours are the ones meant', () => {
  const read = open('door-run', { inside: ['readTime', 'moment'] }).inside;
  for (const [said, want] of [['twelve tonight', '23 0:00'], ['12 at night', '23 0:00'], ['two at night', '23 2:00'], ['twelve tomorrow', '23 12:00'], ['中午12点', '23 12:00'], ['夜里两点', '23 2:00'], ['晚上12点', '23 0:00']]) {
    const d = new Date(read.moment(read.readTime(said), +new Date(2026, 11, 22, 17, 0))); assert.equal(`${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, want, said);
  }
});

test('a kept time or day that is none does not stop it opening', async () => {
  for (const state of [{ last: { at: 500, day: { toString: 1 } } }, { run: { set: 0, leave: -1e300, from: 0, taps: [+at, +at, +at, +at, +at] } }]) {
    const a = open('door-run', { at, kept: { state } }); await a.start(); assert.match(a.screen.bottom, /swipe|Swipe/);
  }
});

// ---- what a wearer found
const label = (a, word) => a.screen.shapes.find((s) => s.text === word);
const circles = (a, r) => a.screen.shapes.filter((s) => s.circle?.[2] === r);

test('the finish line about leaving fits on a twelve-hour phone', async () => {
  for (const at of [new Date(2026, 11, 22, 21, 46), new Date(2026, 11, 22, 11, 46)]) {
    const a = open('door-run', { at, hour12: true, says: [at.getHours() > 12 ? 'ten thirty' : 'half past twelve'] });
    await a.start(); for (let i = 0; i < 6; i += 1) await a.tap();
    const out = a.screen.shapes.find((s) => s.text?.startsWith('Out '));
    assert.match(out.text, /^Out \d+:46 [AP]M, due \d+:30 [AP]M$/); assert.ok(pixelsOf(out.text) <= out.room, `${pixelsOf(out.text)}: ${out.text}`);
  }
});

test('the race says who is who, apart from each other, also when leaving is far off', async () => {
  const a = open('door-run', { at: new Date(2026, 11, 22, 21, 46), hour12: true, says: ['ten thirty'] });
  await a.start(); await a.tap();
  assert.ok(label(a, 'you') && label(a, 'starts 9:50'), 'the ghost that has not set off says when it does');
  const [[, ghostY]] = a.screen.shapes.filter((s) => s.circle?.[2] === 2.8).map((s) => [s.circle[0], s.circle[1]]), [, youY] = circles(a, 14)[0].circle;
  assert.ok(youY - ghostY >= 45, `on top of each other: ${youY - ghostY}`);
  assert.ok(Math.abs(label(a, 'you').at[1] - label(a, 'starts 9:50').at[1]) >= 20);
  await a.wait(10); assert.ok(label(a, 'ghost') && label(a, 'you'));
});

test('finishing a step jumps: a longer way, with an arc that goes again', async () => {
  const a = open('door-run', { at, says: ['8:15'] }); await a.start(); await a.tap(); await a.wait(9);
  const arc = () => a.screen.shapes.find((s) => s.dash && s.width === 4 && s.dash[0] === 3);
  assert.equal(arc(), undefined);
  const [x0] = circles(a, 14)[0].circle; await a.tap(); const [x1] = circles(a, 14)[0].circle;
  assert.ok(x1 - x0 >= 50, `moved only ${x1 - x0}`); assert.ok(arc(), 'the jump is drawn');
  await a.wait(0.1); assert.equal(arc(), undefined);
});

test('a long time is said in hours and minutes, and Chinese keeps to the 24-hour clock', async () => {
  for (const lang of ['en', 'zh']) {
    const a = open('door-run', { lang, hour12: true, at: new Date(2026, 11, 22, 22, 0), says: [lang === 'en' ? 'eight tomorrow' : '明天早上八点'] });
    await a.start(); await a.tap();
    assert.match(a.text, lang === 'en' ? /9 h 20 min to spare/ : /9小时20分富余/);
    assert.doesNotMatch(a.text, /\d:\d\d (hours|小时)|小时富余/);
    if (lang === 'zh') { assert.match(a.text, /8:00出门/); assert.doesNotMatch(a.text + a.home.text, /[AP]M/); }
  }
  const sample = JSON.parse(fs.readFileSync(new URL('door-run/sample.json', INCLUDED), 'utf8'));
  assert.doesNotMatch(JSON.stringify(sample.zh), /[AP]M/);
});

test('the spoken answer says hours and minutes too', () => {
  for (const [lang, want] of [['en', 'Leaving at 8:00: 9 h 20 min to spare'], ['zh', '8:00出门，还富余9小时20分']]) {
    let app; const now = new Date(2026, 11, 22, 22, 0);
    vm.runInContext(codeOf('door-run'), vm.createContext({ app: (a) => { app = a; }, Date }));
    const g = { lang, now: () => new Date(now), time: (t) => `${new Date(t).getHours()}:00`, load: () => null, save() {}, home() {}, remind() {}, draw() {} };
    assert.equal(app.said(g, 'leave', { ask: false, text: lang === 'en' ? 'eight tomorrow' : '明天早上八点' }), want);
  }
});
