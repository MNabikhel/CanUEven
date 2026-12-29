// Fair Split: what it takes from a sentence, the fewest payments, marking paid and taking back.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { open, aboutOf, codeOf } from './fixtures/glassapp.mjs';

const plain = (x) => JSON.parse(JSON.stringify(x));
const settled = async (a) => { await a.wait(0.1); await a.wait(0.1); return a.screen; };
const talk = async (a, text) => { await a.say(text); await settled(a); };

test('first open is a marked example that collapses into one payment, and nothing of it is kept', async () => {
  for (const [lang, mark] of [['en', 'Example'], ['zh', '示例']]) {
    const a = open('fair-split', { lang }); await a.start();
    assert.match(a.text, /9/); await settled(a);
    assert.ok(a.screen.shapes.some((s) => s.text === mark));
    assert.match(a.text, lang === 'en' ? /Ben pays 15 to Sam/ : /小王付 15 给小李/);
    assert.deepEqual(a.kept, {});
    await a.tap(); assert.match(a.hints[0], /["“]/);
  }
});

test('a cost is shown with its new name, shared with me, and can be taken back', async () => {
  const a = open('fair-split'); await a.start(); await talk(a, 'Sam paid twelve for milk');
  assert.match(a.text, /Sam paid 12 milk/); assert.match(a.text, /New here: Sam/);
  assert.doesNotMatch(JSON.stringify(a.screen.shapes), /[$£€]/);
  await a.down(); assert.deepEqual(plain(a.kept.table), { people: [], costs: [], paid: [], cur: '' });
});

// "Ana paid 30", "Tom paid 15": Tom shares the 15 alone, so I owe 20 and not an equal third. Nothing on the screen said so
test('somebody who comes with a later cost: it says that the earlier ones are not theirs', async () => {
  for (const [lang, first, second, line, foot] of [['en', 'Ana paid 30 for the wine', 'Tom paid 15 for the dessert', 'New here: Tom, only new costs', 'only new costs'], ['zh', '小李付了晚饭三十块', '小王付了打车十五块', '新加入：小王，不平摊之前的花销', '不平摊之前的花销']]) {
    const a = open('fair-split', { lang }); await a.start(); await talk(a, first);
    assert.doesNotMatch(a.text, /only|不平摊/, 'the first cost: there is nothing before it'); await a.tap(); await talk(a, second);
    assert.ok(a.text.includes(line), a.text); assert.ok(a.screen.shapes.some((s) => s.text === foot));
    const was = plain(a.kept), said = (words) => { const b = open('fair-split', { lang, kept: structuredClone({ table: was.table }) }); return b.said(words, {}); };
    assert.doesNotMatch(await said(first), /only|不平摊/, 'somebody who was there');
    assert.match(await said(lang === 'en' ? 'Ben paid 9 for the taxi' : '小张付了打车九块'), lang === 'en' ? /New here: Ben, only new costs$/ : /小张，不平摊之前的花销$/);
  }
});

test('the fewest payments: paid, taken back, and all square at the end', async () => {
  const kept = { table: { people: ['Sam', 'Ben', 'Mia'], costs: [{ p: '*', a: 1500 }, { p: 'Sam', a: 3000 }, { p: 'Mia', a: 1500 }] } };
  const a = open('fair-split', { kept }); await a.start(); await settled(a);
  assert.match(a.text, /1 payment\nSay a cost/); await a.down(); assert.match(a.text, /Ben pays 15 to Sam\n1 payment/);
  await a.tap(); assert.match(a.text, /All square/); assert.equal(a.kept.table.costs.length, 0); assert.equal(a.kept.table.people.length, 3);
  await a.down(); assert.equal(a.kept.table.costs.length, 3); await a.tap(); assert.match(a.text, /All square/);
});

test('two even pairs need two payments, not three', async () => {
  // me and Cy are owed 5 and 3, Al and Bo owe 5 and 3
  const costs = [{ p: '*', a: 1300 }, { p: 'Cy', a: 1100 }, { p: 'Bo', a: 500 }, { p: 'Al', a: 300 }];
  const a = open('fair-split', { kept: { table: { people: ['Al', 'Bo', 'Cy'], costs } } }); await a.start(); await settled(a);
  assert.match(a.text, /2 payments/);
});

test('English and Chinese, words and digits, money only when said', async () => {
  for (const [lang, text, payer, amount, cur] of [['en', 'Priya spent $12.50 on bread', 'Priya', 1250, '$'], ['en', 'I paid a hundred and five pounds for the hotel', '*', 10500, '£'], ['en', 'Sam bought milk for twelve', 'Sam', 1200, ''],
    ['zh', '小李花了十二块五买牛奶', '小李', 1250, '元'], ['zh', '我付了一百二买菜', '*', 12000, ''], ['zh', '小王买电影票花了80元', '小王', 8000, '元']]) {
    const a = open('fair-split', { lang, kept: { table: { people: ['Jo'] } } }); await a.start(); await settled(a); await a.up(); while (!/Say a cost|说一笔花销/.test(a.text)) await a.up(); await talk(a, text);
    assert.deepEqual([a.kept.table?.costs[0].p, a.kept.table?.costs[0].a, a.kept.table?.cur], [payer, amount, cur], text);
  }
});

test('Chinese has no spaces: what was paid for is not part of the name, and a made-up person shares no bill', async () => {
  for (const [text, payer, amount, what] of [['小王晚饭花了一百二', '小王', 12000, '晚饭'], ['小王付了晚饭一百二十块', '小王', 12000, '晚饭'], ['小王付了晚饭十二块五', '小王', 1250, '晚饭'], ['晚饭小李付了一百二', '小李', 12000, '晚饭'], ['晚饭我付了一百二', '*', 12000, '晚饭'], ['小李 花了八十', '小李', 8000, ''], ['Jo 花了80', 'Jo', 8000, ''], ['小王飞机票花了八百', '小王', 80000, '飞机票'], ['我打车花了三十', '*', 3000, '打车'],
    ['小王昨天花了八十', '小王', 8000, ''], ['小王电影票花了80元', '小王', 8000, '电影票'], ['小王晚飯花了一百二', '小王', 12000, '晚飯'], ['小王付了門票六十塊錢', '小王', 6000, '門票'], ['小王花了八十', '小王', 8000, ''], ['小王付了一百二买晚饭', '小王', 12000, '晚饭'], ['小王子花了八十买菜', '小王子', 8000, '菜']]) {
    const a = open('fair-split', { lang: 'zh', kept: { table: { people: ['小李'] } } }); await a.start(); await settled(a); await talk(a, text);
    const [cost] = a.kept.table?.costs ?? []; assert.deepEqual([cost?.p, cost?.a, cost?.f], [payer, amount, what], text); assert.deepEqual(plain(a.kept.table.people), ['*', '小李'].includes(payer) ? ['小李'] : ['小李', payer], text);
  }
  // not sure: nothing is noted, and it says how to say it
  for (const text of ['晚饭花了一百二', '小李按摩花了两百', '小李妈妈花了两百', '我妈花了八十', '小王没付一百二', '小王替小李付了晚饭一百二', '小王付了小李的晚饭一百二', '小王付了一百二十块三十',
    '水电煤花了两百', '酒店房间花了八百', '晚饭小王付了一百二', '中午打车花了三十', '昨晚火锅花了三百', '周六晚饭花了三百', '小王付了阿明一百块', '小王付了阿明晚饭一百二', '小王给小李付了打车三十']) {
    const a = open('fair-split', { lang: 'zh', kept: { table: { people: ['小李'] } } }); await a.start(); await settled(a); await talk(a, text);
    assert.match(a.text, /请说谁付了多少钱/, text); assert.equal(a.kept.table?.costs?.length ?? 0, 0, text);
  }
});

test('no number or name is made up; nothing heard says so; people are added and removed', async () => {
  for (const text of ['Sam paid for milk', 'Sam paid twelve fifty for milk', 'he paid 5 for it', 'Sam paid 5 for me', '']) {
    const a = open('fair-split'); await a.start(); await talk(a, text);
    assert.match(a.text, /did not hear|how much/, text); assert.deepEqual(a.kept, {}, text);
  }
  const a = open('fair-split'); await a.start(); await talk(a, 'add Priya and Ben'); assert.deepEqual(plain(a.kept.table.people), ['Priya', 'Ben']);
  await a.tap(); await talk(a, 'remove Ben'); assert.deepEqual(plain(a.kept.table.people), ['Priya']);
});

test('damaged data still opens', async () => {
  for (const table of [null, 7, 'x', [], { people: 'no', costs: 3 }, { people: [1, '', 'A'.repeat(99), 'Sam', 'Sam'], costs: [null, { p: 'Sam', a: NaN }, { p: 'Zed', a: 5 }, ...Array(500).fill({ p: 'Sam', a: 100 })], paid: [{ from: 'Sam', to: 'Sam', a: 1 }], cur: 9 }]) {
    const a = open('fair-split', { kept: { table, last: { what: 3 } } }); await a.start(); await settled(a); await a.down(); await a.up();
  }
});

test('said with no app open: does a cost, only looks for a question, and leaves the rest', async () => {
  let app; const kept = {}, shown = [];
  vm.runInContext(codeOf('fair-split'), vm.createContext({ app: (a) => { app = a; }, setTimeout, clearTimeout }));
  const g = { lang: 'en', load: (k) => kept[k] ?? null, save: (k, v) => { kept[k] = plain(v); }, draw: (s) => shown.push(s) };
  assert.equal(app.said(g, 'who owes who', { ask: true }), 'All square');
  shown.length = 0;
  assert.equal(app.said(g, 'I paid 40 for dinner', { ask: false }), false);
  assert.match(app.said(g, 'Sam paid 12 for milk', { ask: false }), /Sam paid 12 for milk\. New here: Sam/);
  for (const mine of ['I spent 8 on lunch', 'I just spent 8 on lunch', '我花了8块钱买午饭', '我买午饭花了8块']) assert.equal(app.said(g, mine, { ask: false }), false, mine);      // one's own money, not Sam's too
  assert.match(app.said(g, 'who owes who', { ask: true }), /You pay 6 to Sam/);
  assert.equal(shown.length, 2);
  assert.match(app.said(g, 'I paid 8 for lunch', { ask: false }), /You paid 8 for lunch/); assert.match(app.said(g, 'Sam spent 5 on bread', { ask: false }), /Sam paid 5 for bread/);
});

test('words that are not part of a name, and two costs in one sentence, are asked again', async () => {
  for (const text of ['Sam never paid 5 for milk', 'Sam also paid 5 for milk', 'Sam paid twelve for milk and Ben paid 5 for bread', '小李和小王花了20', '小李花了5块买奶小王付了3块']) {
    const a = open('fair-split'); await a.start(); await talk(a, text); assert.deepEqual(a.kept, {}, text);
  }
  const a = open('fair-split', { lang: 'zh' }); await a.start(); await talk(a, '小李付了十二块五毛买菜'); assert.equal(a.kept.table.costs[0].a, 1250);
});

test('a second kind of money does not rename the first amounts', async () => {
  const a = open('fair-split'); await a.start(); await talk(a, 'Sam paid 10 dollars for milk'); await a.tap();
  await a.tap(); while (!/Say a cost/.test(a.text)) await a.down();
  await a.tap(); await a.wait(0.1);
  await a.say('Ben paid 10 pounds for bread'); assert.match(a.text, /counts in \$/);
  assert.equal(a.kept.table.cur, '$'); assert.equal(a.kept.table.costs.length, 1);
});

test('several people added at once are each shown, none cut', async () => {
  const a = open('fair-split'); await a.start(); await settled(a); await talk(a, 'add Priya and Mia');
  const said = a.screen.shapes.filter((s) => s.at?.[0] > 390).map((s) => s.text); assert.ok(said.includes('Priya') && said.includes('Mia'), said.join(' | '));
  const many = open('fair-split'); await many.start(); await talk(many, 'add Ann, Bob, Cat, Dan, Eve, Fay and Gil');
  for (const n of ['Ann', 'Bob', 'Cat', 'Dan', 'Eve', 'Fay', 'Gil']) assert.ok(many.screen.shapes.some((s) => s.at?.[0] > 390 && new RegExp(n).test(s.text)), n);
});

test('a cost is shared by those at the table when it was paid, not by those who come later', async () => {
  const a = open('fair-split'); await a.start(); await talk(a, 'Sam paid 30 for pizza'); await a.tap();
  const next = async (text) => { while (!/Say a cost/.test(a.text)) await a.down(); await talk(a, text); await a.tap(); };
  await next('add Priya'); await a.down(); assert.match(a.text, /You pay 15 to Sam\n1 payment/);
  await next('Priya paid 30 for wine'); assert.deepEqual(plain(a.kept.table.costs.map((c) => c.w)), [['*', 'Sam'], ['*', 'Sam', 'Priya']]);
  // pizza: me to Sam 15; wine: me and Sam 10 each to Priya
  await a.down(); assert.match(a.text, /You pay 20 to Priya/); assert.match(a.text, /2 payments/); await a.down(); assert.match(a.text, /Priya|Sam/);
  // kept from before there was a list of sharers: those at the table then
  const old = open('fair-split', { kept: { table: { people: ['Sam'], costs: [{ p: 'Sam', a: 3000 }] } } }); await old.start(); await settled(old); await talk(old, 'add Priya'); assert.match(old.text, /New here: Priya/); await old.tap(); await old.down(); assert.match(old.text, /You pay 15 to Sam\n1 payment/);
});

test('my cost with nobody to share it asks for someone, and keeps nothing', async () => {
  for (const [lang, text, want] of [['en', 'I paid 60 for pizza', /Add someone to share with/], ['zh', '我付了60买披萨', /先加上一起分账的人/]]) {
    const a = open('fair-split', { lang }); await a.start(); await talk(a, text); assert.match(a.text, want); assert.deepEqual(a.kept, {});
  }
});

/** How far a point is from the middle line of an arrow's shaft. */
function off(x, y, [ax, ay, bx, by]) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - t * dx, y - ay - t * dy); }
test('each amount sits on its own arrow, and stays there while swiping', async () => {
  // the table of five from the try-out
  const people = ['Sam', 'Ben', 'Priya', 'Mia'], costs = [['*', 2400, ['*', 'Sam']], ['Ben', 3000, ['*', 'Sam', 'Ben']], ['*', 9600, ['*', 'Sam', 'Ben', 'Priya', 'Mia']], ['Ben', 4800, ['*', 'Sam', 'Ben', 'Priya', 'Mia']]].map(([p, a, w]) => ({ p, a, w }));
  for (const lang of ['en', 'zh']) {
    const a = open('fair-split', { lang, kept: { table: { people, costs } } }); await a.start(); await settled(a);
    let before = null, payments = 0;
    for (let i = 0; i < 6; i += 1) {
      const shapes = a.screen.shapes, shafts = shapes.filter((s) => s.path && s.width >= 4).map((s) => s.path);
      const amounts = shapes.filter((s) => s.text && /^\d/.test(s.text) && s.at[0] < 390);
      payments = Math.max(payments, shafts.length); assert.equal(amounts.length, shafts.length, `${amounts.map((s) => s.text)}`);
      const own = amounts.map((s) => shafts.map((p, k) => [off(s.at[0], s.at[1] - 1, p), k]).sort((x, y) => x[0] - y[0]));
      for (const [first, second] of own) { assert.ok(first[0] < 1, `${first[0]} from its arrow`); assert.ok(!second || second[0] > 14, 'far from every other'); }
      assert.equal(new Set(own.map((o) => o[0][1])).size, shafts.length, 'one amount an arrow');
      const where = JSON.stringify(amounts.map((s) => [s.text, s.at]).sort());
      before ??= where; assert.equal(where, before, 'nothing moves');
      await a.down();
    }
    assert.ok(payments >= 3);
  }
});

/** said() on what is kept, as it is with no app open. */
function heard(kept, lang = 'en') {
  let app; const shown = [];
  vm.runInContext(codeOf('fair-split'), vm.createContext({ app: (x) => { app = x; }, setTimeout, clearTimeout }));
  const g = { lang, load: (k) => structuredClone(kept[k] ?? null), save: (k, v) => { kept[k] = plain(v); }, draw: (p) => shown.push(p) };
  return { said: (words, found = { ask: false }) => app.said(g, words, found), shown };
}

test('a currency sign before the amount is heard', () => {
  const { en } = aboutOf('fair-split').hears;
  for (const line of en.slice(0, 2)) assert.match(line, /\[\$\|€\|£\] \{number\}/);
  assert.match(heard({}).said('Leo paid $40 for dinner'), /Leo paid \$40 for dinner/);
});

test('after settling up, the next cost only adds: the kept way back never gets shorter', async () => {
  const a = open('fair-split', { kept: { table: { people: ['Leo'], costs: [{ p: 'Leo', a: 3000 }] } } }); await a.start(); await settled(a);
  await a.down(); await a.tap(); assert.match(a.text, /All square/);
  const before = structuredClone(plain(a.kept));
  const kept = structuredClone(before); heard(kept).said('Leo paid 8 for tea');
  // what CanUEven takes for "less than before": a list shorter, a part gone or of another kind
  const less = (was, now) => (was === null || was === undefined || was === '' ? false : typeof was !== 'object' ? now === '' || now === null : typeof now !== 'object' || (Array.isArray(was) ? now.length < was.length : Object.keys(was).some((k) => less(was[k], now[k]))));
  for (const [k, v] of Object.entries(kept)) assert.ok(!less(before[k], v), k);
  assert.equal(typeof kept.undo, 'string');
  // the way back kept by the earlier version still works
  const old = open('fair-split', { kept: { table: { people: ['Leo'], costs: [] }, last: { what: 'x', before: { people: ['Leo'], costs: [{ p: 'Leo', a: 500 }] } } } });
  await old.start(); await settled(old); await old.down(); await old.tap(); assert.equal(old.kept.table.costs.length, 1);
});

test('thousands in Chinese characters have their own lines', () => {
  assert.equal(aboutOf('fair-split').hears.zh.filter((l) => /千/.test(l.say ?? l)).length, 2);
  const kept = {}; heard(kept, 'zh').said('小明付了一千块买机票'); assert.equal(kept.table.costs[0].a, 100000);
});

test('who owes who with nothing on the table is all square, not the example', () => {
  for (const [lang, want] of [['en', 'All square'], ['zh', '两清了']]) {
    const h = heard({}, lang); assert.equal(h.said('x', { ask: true }), want); assert.equal(h.shown.at(-1).words, want);
  }
});
