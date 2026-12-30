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
  assert.match(a.text, /210 left this month/); assert.match(a.text, /21 a day for 10 days/); assert.match(a.text, /120 ahead of plan/);
  const surface = () => a.screen.shapes.find((s) => s.path && s.smooth).path[1];
  const before = surface(); await a.tap(); assert.match(a.text, /200 left/); assert.match(a.text, /10 on lunch/); assert.ok(a.screen.shapes.some((s) => s.text === '-10'));
  await a.wait(0.03); assert.ok(surface() > before, 'lower'); assert.ok(!a.screen.shapes.some((s) => s.text === '-10'), 'the water settles');
  await a.down(); assert.match(a.text, /210 left/); assert.match(a.text, /Taken back: 10 on lunch/); assert.equal(a.kept.tank.spends.length, 2);
  await a.up(); assert.match(a.text, /200 left/); assert.equal(a.kept.tank.spends.length, 3);
  await a.up(); assert.match(a.text, /Last 7 days: 10/); await a.up(); assert.match(a.text, /200 left/);
});

test('"no, 15" puts the amount just said right, and is not one more thing that was paid for', async () => {
  const spends = (a) => a.kept.tank.spends.map((s) => [s.n, s.what]);
  for (const said of ['no, 15', 'No. Fifteen.', 'no 15', 'sorry, it was 15', 'I meant fifteen', 'no, sorry, 15 on lunch', '不对，十五', '不對，十五塊']) {
    const a = open('money-tank', { at, kept: tank([[100, 3]]), says: ['twelve on lunch', said] }); await a.start(); await a.tap(); assert.match(a.text, /198 left/);
    await a.tap(); assert.match(a.text, /195 left/, said); assert.match(a.text, /15 on lunch/, said); assert.deepEqual(spends(a).slice(1), [[15, 'lunch']], said);
    await a.down(); assert.match(a.text, /210 left/, 'one swipe takes it back');
  }
  // something else that was bought, a budget, and an amount from long before are left as they are
  const more = open('money-tank', { at, kept: tank([[100, 3]]), says: ['twelve on lunch', 'no name soap 5', 'no, 400 a month'] }); await more.start(); await more.tap(); await more.tap(); assert.equal(spends(more).length, 3); await more.tap(); assert.equal(more.kept.tank.budget, 400); assert.equal(spends(more).length, 3);
  const old = open('money-tank', { at, kept: tank([[100, 3]]), says: ['no, 15'] }); await old.start(); await old.tap(); assert.deepEqual(spends(old).map(([n]) => n), [100, 15]); assert.doesNotMatch(old.text, /on no/);
});

test('below the line, over the budget, and a new week fills the tank again', async () => {
  const a = open('money-tank', { at, kept: tank([[260, 4]]), says: ['', 'spent 80 on a chair'] }); await a.start();
  assert.match(a.text, /40 behind plan/);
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

test('cents, big words and vague amounts are not read as whole ones', () => {
  const { understand } = open('money-tank', { inside: ['understand'] }).inside;
  for (const [said, n] of [['spent fifty cents on gum', 0.5], ['spent 50p on gum', 0.5], ['spent 5 dollars and 5 cents', 5.05], ['two grand on a car', 2000], ['spent 2 million on a house', 2000000], ['spent eight oh five', 8.05], ['spent eight and a half on lunch', 8.5],
    ['花了五毛', 0.5], ['花了8毛5', 0.85], ['花了8块50', 8.5], ['花了八块五十', 8.5], ['花了八块半', 8.5], ['花了五分钱', 0.05]]) assert.equal(understand(said, true)?.n, n, said);
  for (const said of ['spent 3 hours on homework', 'spent a hundred and a half', '花了几十块', '花了十几块', '花了三十多块']) assert.equal(understand(said, true), null, said);
  assert.ok(!understand('spent 8', false).budget && !understand('花了八块', false).budget, 'a spend is never made the budget');
});

test('every swipe down can be put back, and a budget taken back brings its currency', async () => {
  const a = open('money-tank', { at, kept: tank([[10, 3], [20, 4]], { cur: '€' }), says: ['five hundred dollars a month'] }); await a.start();
  await a.down(); await a.down(); await a.up(); await a.up(); assert.deepEqual(a.kept.tank.spends.map((s) => s.n), [10, 20]);
  await a.tap(); assert.equal(a.kept.tank.cur, '$'); await a.down(); assert.equal(a.kept.tank.cur, '€'); assert.equal(a.kept.tank.budget, 310);
});

test('a full list loses no money of this month', async () => {
  const a = open('money-tank', { at, kept: tank(Array.from({ length: 300 }, () => [1, 3]), { budget: 1000 }), says: ['spent ten on lunch'] });
  await a.start(); assert.match(a.text, /700 left/); await a.tap(); assert.match(a.text, /690 left/);
  assert.equal(a.kept.tank.spends.length, 300);
});

test('a sentence whose number is read two ways is left alone', () => {
  let app; vm.runInNewContext(codeOf('money-tank'), { app: (x) => { app = x; }, Date });
  const kept = tank(), g = { lang: 'en', now: () => new Date(at), load: () => structuredClone(kept.tank), save: () => assert.fail('saved'), draw() {} };
  const line = aboutOf('money-tank').hears.en[0];
  assert.equal(app.said(g, 'spent fifty cents on gum', { say: line, ask: false, number: 50, text: 'gum' }), false);
});

test('the day line is whole, the plan line has a name, and the water is dim', async () => {
  const a = open('money-tank', { at, says: ['four hundred dollars a month', 'spent eight on lunch'] }); await a.start(); await a.tap(); await a.tap(); await a.wait(0.03);
  const text = (re) => a.screen.shapes.find((s) => re.test(s.text ?? ''));
  assert.equal(text(/a day/).text, '$39 a day for 10 days'); assert.ok(text(/a day/).text.length <= 24); assert.ok(text(/^plan today$/)); assert.ok(text(/^right on plan$/));
  assert.ok(a.screen.shapes.filter((s) => s.area).every((s) => s.fill <= 2), 'a full tank stays dim');
  await a.up(); assert.ok(text(/^Plan line: \$12\.90 a day$/)); assert.ok(a.screen.shapes.filter((s) => s.area).every((s) => s.fill <= 4));
});

/** said() as with no app open, on what is kept. */
function heard(kept, lang = 'en') {
  let app; vm.runInNewContext(codeOf('money-tank'), { app: (x) => { app = x; }, Date });
  const g = { lang, now: () => new Date(at), load: (k, d) => structuredClone(kept[k] ?? d), save: (k, v) => { kept[k] = plain(v); }, draw() {} };
  return (words, found) => app.said(g, words, found);
}

test('a currency sign before the amount is heard', () => {
  for (const line of aboutOf('money-tank').hears.en.slice(0, 4)) assert.match(line, /\[\$\|€\|£\|¥\] \{number\}/);
  assert.match(heard(tank())('I spent $12.50 on lunch', { say: 'spent', number: 12.5, text: 'lunch' }), /^\$12\.50 on lunch/);
});

test('"1250" for a lunch is what twelve fifty sounds like; a rent stays whole', () => {
  const { understand } = open('money-tank', { inside: ['understand'] }).inside;
  assert.equal(understand('1250 on lunch', 400).n, 12.5); assert.equal(understand('12:50 on lunch', 400).n, 12.5);
  assert.equal(understand('1250 on rent', 2000).n, 1250); assert.equal(understand('$1250 on lunch', 400).n, 1250); assert.equal(understand('850 on lunch', 30000).n, 850);
  assert.match(heard(tank())('spent 1250 on lunch', { say: 'spent', number: 1250, text: 'lunch' }), /^12\.50 on lunch/);
});

test('thousands in Chinese characters have their own lines and are noted', () => {
  const zh = aboutOf('money-tank').hears.zh, lines = zh.filter((l) => /千/.test(l.say ?? l));
  assert.equal(lines.length, 2);
  const kept = {};
  assert.match(heard(kept, 'zh')('预算每月三千块', { say: lines[0] }), /^预算：每月3000/);
  assert.match(heard(kept, 'zh')('我花了三千块', { say: lines[1] }), /^花了3000/);
});

test('money of one kind is never shown as another', async () => {
  const a = open('money-tank', { at, says: ['four hundred a month', 'spent eight dollars on lunch', 'weekly budget is 100 pounds', 'spent five euros on tea'] });
  await a.start(); await a.tap(); await a.tap(); await a.tap();
  assert.match(a.text, /£100 left this week/); assert.doesNotMatch(a.text, /£8/); assert.equal(a.kept.tank.spends.length, 1);
  await a.tap(); assert.match(a.text, /This tank counts in £/); assert.equal(a.kept.tank.spends.length, 1);
  const kept = tank([], { cur: '£' });
  const said = heard(kept, 'zh')('花了35块', { say: 'x', number: 35 });
  assert.match(said, /^花了35，/); assert.match(said, /£275/);
});

test('the plan starts when the budget is said, so a new one is right on plan', async () => {
  const a = open('money-tank', { at, says: ['four hundred a month'] }); await a.start(); await a.tap();
  assert.match(a.text, /right on plan/);
  const later = open('money-tank', { at: new Date(2026, 11, 23, 9, 0), kept: structuredClone(a.kept) }); await later.start();
  assert.match(later.text, /80 ahead of plan/);
});

test('the dashed plan line stops short of the numbers', async () => {
  const a = open('money-tank', { at, kept: tank([[22, 17], [7, 18]]) }); await a.start(); await a.up();
  const shapes = a.screen.shapes, parts = shapes.filter((s) => s.path && s.dash).map((s) => s.path);
  assert.ok(parts.length > 1);
  for (const t of shapes.filter((s) => s.text && /^\d/.test(s.text))) for (const [x1, y, x2] of parts) assert.ok(Math.abs(t.at[1] - y) >= 15 || x2 <= t.at[0] - t.text.length * 5 || x1 >= t.at[0] + t.text.length * 5, t.text);
});
