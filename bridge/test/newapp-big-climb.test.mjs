// Big Climb: what it understands, where the two climbers stand, and what a tap and a swipe do.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { open, aboutOf, codeOf, INCLUDED } from './fixtures/glassapp.mjs';

const at = new Date(2026, 11, 22, 17, 0);                                  // a Tuesday
const app = (more = {}) => open('big-climb', { at, inside: ['understand', 'target', 'sound'], ...more });
const heard = (a, said, lang = 'en') => { const h = a.inside.understand(said, +at, lang); return h && [h.total, h.unit, h.due === null ? null : new Date(h.due).getDate()]; };

test('a pile and its day are understood, in words or digits; a number is never made up', () => {
  const a = app();
  for (const [said, want] of [['31 essays by Thursday', [31, 'essays', 24]], ['Thirty-one essays by Thursday.', [31, 'essays', 24]], ['I have to answer a hundred and twenty emails by tomorrow', [120, 'emails', 23]],
    ['pack 40 boxes in 3 days', [40, 'boxes', 25]], ['200 pages by the 28th', [200, 'pages', 28]], ['twelve reports', [12, 'reports', null]], ['by next tuesday 9 forms', [9, 'forms', 29]]]) assert.deepEqual(heard(a, said), want, said);
  for (const said of ['essays by Thursday', 'a lot of emails by the 3rd', '', 'by friday']) assert.equal(heard(a, said), null, said);
  for (const [said, want] of [['周四前31篇作文', [31, '篇作文', 24]], ['三十一篇作文，周四前', [31, '篇作文', 24]], ['明天前要回一百二十封邮件', [120, '封邮件', 23]], ['3天内打包四十个箱子', [40, '个箱子', 25]]]) assert.deepEqual(heard(a, said, 'zh'), want, said);
  assert.equal(heard(a, '周四前很多作文', 'zh'), null);
});

test('the example is marked and never saved; a tap says the pile, a tap climbs, a swipe takes one back', async () => {
  const a = app({ says: ['', '31 essays by Thursday'] });
  await a.start(); assert.match(a.text, /EXAMPLE/); assert.deepEqual(a.kept, {});
  await a.tap(); assert.match(a.text, /heard nothing/); assert.deepEqual(a.kept, {});
  await a.tap(); assert.match(a.text, /31 essays to go, by Thursday\. 11 more today/); assert.match(a.screen.bottom, /say again/);
  assert.ok(a.screen.shapes.some((s) => s.text === '31' && s.size === 96)); assert.ok(a.hints.at(-1).includes('"31 essays by Thursday"'));
  await a.many('tap', 4); assert.equal(a.kept.climb.done, 3); assert.equal(a.home.text, '28 essays to go');
  await a.down(); assert.equal(a.kept.climb.done, 2);
  await a.many('tap', 29); assert.match(a.text, /Summit!/); assert.match(a.text, /2 days early/); assert.equal(a.home, null);
  const still = JSON.stringify(a.screen.shapes); await a.wait(1); assert.notEqual(JSON.stringify(a.screen.shapes), still, 'the fireworks move');
  await a.down(); assert.equal(a.kept.climb.done, 30);
});

test('the climber steps up with each tap, and tonight is an even share of the days', async () => {
  const a = app({ says: ['31 essays by Thursday', '40 emails by Friday'] });
  await a.start(); await a.tap();
  const lit = () => a.screen.shapes.filter((s) => s.circle?.[2] === 5 && s.fill === 15).at(-1).circle[1];
  await a.tap();
  let height = lit(); for (let i = 0; i < 5; i += 1) { await a.tap(); assert.ok(lit() <= height); height = lit(); }
  assert.ok(height < 218);
  assert.equal(a.inside.target(a.kept.climb, +at), 11);
  assert.equal(a.inside.target(a.kept.climb, +new Date(2026, 11, 24, 8)), 31);
  await a.wait(60 * 24); assert.match(a.text, /16 more today/, 'by itself, the next day');
  // a new pile does not lose the one half done
  await a.up(); await a.tap(); assert.match(a.text, /40 emails to go/); await a.down(); assert.match(a.text, /26 essays to go/);
});

test('whatever was kept, it opens', async () => {
  for (const climb of [7, 'x', [], {}, { total: NaN }, { total: 1e9, start: 0 }, { total: 5, done: 99, start: 0, due: 'soon', unit: 3 }, { total: 9999, done: -4, start: -1e15, due: 1e300 }]) {
    for (const lang of ['en', 'zh']) { const a = app({ lang, kept: { climb, old: climb } }); await a.start(); await a.tap(); await a.down(); await a.up(); assert.ok(a.screen.shapes.length > 3); }
  }
});

test('the sample picture is there in both languages', () => {
  const sample = JSON.parse(fs.readFileSync(new URL('big-climb/sample.json', INCLUDED), 'utf8'));
  for (const lang of ['en', 'zh']) assert.ok(sample[lang].shapes.length > 20 && sample[lang].words && sample[lang].bottom);
  assert.equal(aboutOf('big-climb').hears.en.length <= 8 && aboutOf('big-climb').hears.zh.length <= 8, true);
});

// said() runs with no app open: a box of its own, with only what it may use
function said(kept, words, found) {
  let app, drawn = null;
  vm.runInContext(codeOf('big-climb'), vm.createContext({ app: (a) => { app = a; }, Date }));
  const g = { lang: /[\u4e00-\u9fff]/.test(words) ? 'zh' : 'en', now: () => new Date(at), home() {}, draw: (p) => { drawn = p; },
    load: (k) => structuredClone(kept[k] ?? null), save: (k, v) => { kept[k] = JSON.parse(JSON.stringify(v)); } };
  return app.said(g, words, found) === false ? false : drawn;
}
test('a sentence starts a pile and climbs it; an ordinary sentence is not taken', () => {
  const kept = {}, start = '(big|new) climb {text}', grade = 'I [have] to (grade|mark|write|answer|pack|read) {text}';
  assert.equal(said(kept, 'I to read one book by Friday', { say: grade, text: 'one book by Friday' }), false);
  assert.equal(said(kept, '我要看电影', { say: '我(要|得)(看){text}', text: '电影' }), false);
  assert.equal(said(kept, 'how is my climb', { ask: true, say: 'how is my climb' }), false);
  assert.deepEqual(kept, {});
  assert.match(said(kept, 'I to grade 31 essays by Thursday', { say: grade, text: '31 essays by Thursday' }).words, /31 essays to go/);
  assert.match(said(kept, 'I finished three essays', { say: 'I finished {number} essays', number: 3 }).words, /28 essays to go/);
  assert.equal(said(kept, 'I finished 3 boxes', { say: 'I finished {number} boxes', number: 3 }), false);
  assert.equal(said(kept, 'how many boxes are left', { ask: true, say: 'how many boxes are left' }), false);
  assert.match(said(kept, 'how many essays are left', { ask: true, say: 'how many essays are left' }).words, /28 essays/);
  assert.match(said(kept, 'big climb 5 boxes', { say: start, text: '5 boxes' }).words, /5 boxes to go, no day given/);
});

test('a time, a stretch of days or a vague amount is never taken for the count', () => {
  const a = app();
  for (const said of ['1.5 thousand words by Friday', 'a few hundred emails', 'answer by 5 pm tomorrow', 'five or six essays', 'pack for my 7 day trip tomorrow', 'twenty twenty essays', '2 million emails']) assert.equal(heard(a, said), null, said);
  for (const [said, total] of [['3k emails by Friday', 3000], ['two dozen essays', 24], ['by 9am Friday 31 essays', 31], ['chapter 3 read 40 pages', 40], ['I have 2 days to grade 31 essays', 31], ['a hundred and twenty emails', 120]]) assert.equal(heard(a, said)?.[0], total, said);
  for (const said of ['十几篇作文', '几十封邮件', '两三百封邮件', '1.5万字', '周五前要改完三十多篇作文']) assert.equal(heard(a, said, 'zh'), null, said);
  for (const [said, total] of [['一共31篇作文', 31], ['我要改一下31篇作文', 31], ['高三的31篇作文', 31], ['第3章要读40页', 40]]) assert.equal(heard(a, said, 'zh')?.[0], total, said);
});

test('long words still fit the first line', async () => {
  const climb = { total: 9999, done: 0, unit: '长'.repeat(18), start: +new Date(2026, 11, 1), due: +new Date(2026, 11, 2) };
  for (const lang of ['en', 'zh']) { const a = app({ lang, kept: { climb } }); await a.start(); assert.match(a.text, /9999/); }
});

const textOf = (a, text) => a.screen.shapes.find((s) => s.text === text);
const head = (a) => a.screen.shapes.filter((s) => s.circle?.[2] === 5 && s.fill === 15).at(-1).circle;

test('you are named, and where to be tonight is a dashed ghost, not a second climber', async () => {
  const a = app({ says: ['31 essays by Thursday'] }); await a.start(); await a.tap();
  assert.ok(textOf(a, 'you')); assert.ok(textOf(a, 'tonight'));
  assert.equal(a.screen.shapes.filter((s) => s.circle?.[2] === 5).length, 1, 'one climber');
  assert.ok(a.screen.shapes.some((s) => s.dash?.[0] === 4 && s.width === 2), 'a dashed outline');
});

test('the climber goes up from the first step, and the words stay left of the mountain', async () => {
  const a = app({ says: ['31 essays by Thursday'] }); await a.start(); await a.tap(); await a.tap();
  let y = head(a)[1]; for (let i = 0; i < 4; i += 1) { await a.tap(); assert.ok(y - head(a)[1] >= 5, `step ${i + 1}: ${y} to ${head(a)[1]}`); y = head(a)[1]; }
  // the ridge at a height, and no word on the left reaching it
  const edge = (shapes, at) => { const p = shapes.find((s) => s.path && s.width === 3 && s.path.length === 24).path; let x = 560; for (let i = 0; i + 3 < p.length; i += 2) { const [ax, ay, bx, by] = p.slice(i, i + 4); if ((ay - at) * (by - at) <= 0 && ay !== by) x = Math.min(x, ax + ((bx - ax) * (at - ay)) / (by - ay)); } return x; };
  for (const lang of ['en', 'zh']) {
    const b = app({ lang }); await b.start(); const screens = [b.screen.shapes];
    const c = app({ lang, kept: { climb: a.kept.climb } }); await c.start(); screens.push(c.screen.shapes); await c.up(); screens.push(c.screen.shapes);
    for (const shapes of screens) for (const s of shapes.filter((x) => x.at?.[0] === 16 && x.text && x.size < 96)) {
      const wide = Math.min(s.room ?? 999, [...s.text].reduce((n, ch) => n + (ch > '\u2e7f' ? 1.05 : 0.6) * s.size, 0));
      assert.ok(16 + wide <= edge(shapes, s.at[1] + s.size / 2), `${lang}: ${s.text}`);
    }
  }
});

test('from the summit one tap asks for the next pile, and a swipe still comes back', async () => {
  const a = app({ says: ['2 essays by Thursday', '', '40 emails by Friday'] });
  await a.start(); await a.tap(); await a.many('tap', 3); assert.match(a.text, /Summit!/);
  await a.tap(); assert.match(a.text, /heard nothing/); await a.down(); assert.match(a.text, /Summit!/);
  await a.tap(); assert.match(a.text, /40 emails to go/); await a.down(); assert.match(a.text, /Summit!/);
});

// ---- what a wearer found
test('the tap that says yes to what was heard counts nothing', async () => {
  for (const lang of ['en', 'zh']) {
    const a = app({ lang, says: [lang === 'en' ? '30 essays by Thursday' : '周四前30篇作文'] }); await a.start(); await a.tap();
    await a.tap(); assert.equal(a.kept.climb.done, 0, lang); assert.doesNotMatch(a.screen.bottom, /say again|重说/);
    await a.tap(); assert.equal(a.kept.climb.done, 1, lang);
  }
});

/** A sentence as CanUEven takes it: asks for a tap first when something kept would be gone (runner.say, "less"). */
function hear(kept, words, found) {
  const before = structuredClone(kept), after = structuredClone(kept), picture = said(after, words, found);
  const asks = Object.keys(before).some((k) => before[k] !== null && after[k] === null);
  return { picture, asks, after };
}
const start = '(big|new) climb {text}', mark = 'I [have] to (grade|mark|write|answer|pack|read) {text}';
const going = (done = 6, more = {}) => ({ climb: { total: 30, done, unit: 'essays', due: +new Date(2026, 11, 24, 23, 59), start: +at, finished: null, ...more } });

test('an unfinished climb is replaced only after a tap, and is kept to go back to', async () => {
  for (const done of [6, 0]) for (const [words, found] of [['I to mark 12 essays by tomorrow', { say: mark, text: '12 essays by tomorrow' }], ['新的爬山四十封邮件周五之前', { say: '(开始爬山|爬大山|新的爬山){text}', text: '四十封邮件周五之前' }]]) {
    const first = hear(going(done), words, found);
    assert.ok(first.asks, `${done}: ${words}`); assert.match(first.picture.words, new RegExp(`[^.。][.。]\\n(In place of |换掉原来的)${30 - done}`), 'two facts, with a stop between them: the card before the tap has them in one line');
    const a = app({ kept: first.after }); await a.start(); await a.down(); assert.match(a.text, new RegExp(`${30 - done} essays to go`));
    // and the one after that is asked about too
    assert.ok(hear(first.after, 'big climb 5 boxes', { say: start, text: '5 boxes' }).asks);
  }
});

test('more than is left is asked about; up to what is left is simply counted', () => {
  for (const [words, say, n] of [['I graded one hundred essays', 'I graded {number} essays', 100], ['我改完了一百篇作文', '我改完了{number}篇作文', 100]]) {
    const r = hear(going(6, /篇/.test(words) ? { unit: '篇作文' } : {}), words, { say, number: n });
    assert.ok(r.asks, words); assert.match(r.picture.words, /You said 100\. Only 24 left|你说了100，只剩24/);
  }
  const r = hear(going(), 'I graded 24 essays', { say: 'I graded {number} essays', number: 24 });
  assert.equal(r.asks, false); assert.match(r.picture.words, /Summit!/);
});
