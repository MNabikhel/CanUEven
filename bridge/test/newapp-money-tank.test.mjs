// Money Tank: what it understands as an amount, what is left and where the line is, taking back,
// and that neither the example nor damaged data gets in the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { open, aboutOf, codeOf } from './fixtures/glassapp.mjs';

const at = new Date(2026, 11, 22, 17, 0);                                  // a Tuesday, ten days of December left
const tank = (spends = [], more = {}) => ({ tank: { budget: 310, per: 'month', cur: '', spends: spends.map(([n, day, what = '']) => ({ n, what, at: +new Date(2026, 11, day, 12) })), ...more } });
const plain = (x) => JSON.parse(JSON.stringify(x));

test('amounts and budgets, in words or digits, English and Chinese, and never a made-up one', () => {
  const { understand } = open('money-tank', { inside: ['understand'] }).inside;
  const spends = [['spent eight on lunch', 8, 'lunch'], ['I spent 12.50 on coffee', 12.5, 'coffee'], ['lunch twelve', 12, 'lunch'], ['eight pounds fifty for a taxi', 8.5, 'a taxi'],
    ['eight fifty', 8.5, ''], ['I bought one coffee for three', 3, 'three'], ['two hundred and ten on shoes', 210, 'shoes'], ['花了八块', 8, ''], ['午饭花了十二', 12, '午饭'], ['买两杯咖啡花了35元', 35, '两杯咖啡'], ['花了八块五', 8.5, '']];
  for (const [said, n, what] of spends) { const got = understand(said, true); assert.equal(got?.n, n, said); assert.ok(!got.budget, said); if (!/coffee for|两杯/.test(said)) assert.equal(got.what, what, said); }
  for (const [said, n, per] of [['four hundred a month', 400, 'month'], ['my budget is 100 a week', 100, 'week'], ['weekly budget of a hundred', 100, 'week'], ['four fifty a month', 450, 'month'], ['每月四百', 400, 'month'], ['一个月两千', 2000, 'month'], ['每周预算三百', 300, 'week'], ['预算每月一千二', 1200, 'month']]) {
    assert.deepEqual(plain(understand(said, true)), { budget: true, n, cur: '', per }, said);
  }
  for (const said of ['', 'spent a lot on lunch', 'I did not spend eight', '没花八块', 'what a day', '花了三个小时', 'two shirts three socks']) assert.equal(understand(said, true), null, said);
  assert.equal(understand('spent eight euros on lunch', true).cur, '€'); assert.equal(understand('花了八块', true).cur, ''); assert.equal(understand('花了八欧元', true).cur, '€');
});

test('the example is marked, asks for a budget and is never kept', async () => {
  const a = open('money-tank', { at, says: ['spent eight on lunch', 'four hundred a month'] }); await a.start();
  assert.match(a.text, /EXAMPLE/); assert.match(a.text, /four hundred a month/);
  await a.down(); assert.match(a.text, /EXAMPLE · Last 7 days/); await a.tap(); assert.deepEqual(a.kept, {});
  await a.tap(); assert.match(a.text, /Your budget first/); assert.deepEqual(a.kept, {});
  await a.tap(); assert.match(a.text, /400 left this month/); assert.doesNotMatch(a.text, /EXAMPLE/); assert.match(a.hints.at(-1), /four hundred a month/);
});

test('a spend lowers the water, a swipe down takes it back and up puts it back', async () => {
  const a = open('money-tank', { at, kept: tank([[100, 3], [500, 0]]), says: ['spent ten on lunch'] });
  await a.start();
  // 310 a month, ten days of it still to come after today: 90 should be left tonight
  assert.match(a.text, /210 left this month/); assert.match(a.text, /21 a day · 10 days left/); assert.match(a.text, /120 above the line/);
  const surface = () => a.screen.shapes.find((s) => s.path && s.smooth).path[1];
  const before = surface(); await a.tap(); assert.match(a.text, /200 left/); assert.match(a.text, /10 on lunch/); assert.ok(a.screen.shapes.some((s) => s.text === '-10'));
  await a.wait(0.03); assert.ok(surface() > before, 'lower'); assert.ok(!a.screen.shapes.some((s) => s.text === '-10'), 'the water settles');
  await a.down(); assert.match(a.text, /210 left/); assert.match(a.text, /Taken back: 10 lunch/); assert.equal(a.kept.tank.spends.length, 2);
  await a.up(); assert.match(a.text, /200 left/); assert.equal(a.kept.tank.spends.length, 3);
  await a.up(); assert.match(a.text, /Last 7 days: 10/); await a.up(); assert.match(a.text, /200 left/);
});

test('below the line, over the budget, and a new week fills the tank again', async () => {
  const a = open('money-tank', { at, kept: tank([[260, 4]]), says: ['', 'spent 80 on a chair'] }); await a.start();
  assert.match(a.text, /40 below the line/);
  await a.tap(); assert.match(a.text, /I heard nothing/); assert.match(a.text, /spent eight on lunch/);
  await a.tap(); assert.match(a.text, /30 over, this month/); assert.doesNotMatch(a.text, /a day/);
  const week = open('money-tank', { at: new Date(2026, 11, 28, 9, 0), kept: tank([[90, 27]], { budget: 100, per: 'week' }) }); await week.start(); assert.match(week.text, /100 left this week/);
  await week.down(); assert.match(week.text, /Nothing to take back/); assert.equal(week.kept.tank.spends.length, 1);
});

test('a new budget can be taken back', async () => {
  const a = open('money-tank', { at, kept: tank([[10, 3]]), says: ['five hundred a month'] }); await a.start(); await a.tap(); assert.match(a.text, /490 left/);
  await a.down(); assert.match(a.text, /300 left/); assert.equal(a.kept.tank.budget, 310);
});

test('damaged data still opens', async () => {
  for (const kept of [{ tank: 'x' }, { tank: [] }, { tank: { budget: 'NaN', spends: 7 } }, { tank: { budget: -1 } }, { tank: { budget: 50, per: 'year', cur: 'x', spends: [null, 1, { n: 'a', at: 0 }, { n: 5, at: 0 }, { n: 5, at: +at, what: { a: 1 } }, ...Array(5000).fill({ n: 1e300, at: +at })] } }]) {
    for (const lang of ['en', 'zh']) { const a = open('money-tank', { at, lang, kept: structuredClone(kept) }); await a.start(); await a.up(); await a.tap(); await a.down(); assert.ok(a.screen.shapes.length > 3); }
  }
});

test('said with no app open: a spend, a budget, a look, and not ours without a budget', () => {
  const say = (kept, words, found, lang = 'en') => {
    let app = null, shown = null;
    vm.runInNewContext(codeOf('money-tank'), { app: (x) => { app = x; }, Date });
    const g = { lang, now: () => new Date(at), load: (k, d) => structuredClone(kept[k] ?? d), save: (k, v) => { kept[k] = plain(v); }, draw: (p) => { shown = p; } };
    return { answer: app.said(g, words, found), shown, kept };
  };
  const spent = { say: aboutOf('money-tank').hears.en[0], ask: false, number: 8, text: 'lunch' };
  assert.equal(say({}, 'spent 8 on lunch', spent).answer, false);
  assert.equal(say({}, 'how much is left in my tank', { say: 'x', ask: true }).answer, false);
  const done = say(tank([[10, 3]]), 'spent 8 on lunch', spent);
  assert.equal(done.answer, '8 on lunch. 292 left this month'); assert.equal(done.kept.tank.spends.at(-1).what, 'lunch'); assert.match(done.shown.words, /292 left/);
  const set = say({}, 'my weekly budget is 100', { say: aboutOf('money-tank').hears.en[2], ask: false, number: 100 });
  assert.equal(set.answer, 'Budget: 100 a week. 100 left this week'); assert.equal(set.kept.tank.per, 'week');
  assert.equal(say(tank([[10, 3]]), '还剩多少钱', { say: aboutOf('money-tank').hears.zh[5].say, ask: true }, 'zh').answer, '本月还剩300');
});
