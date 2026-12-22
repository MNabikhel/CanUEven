// Fair Split: what it takes from a sentence, the fewest payments, marking paid and taking back.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { open, codeOf } from './fixtures/glassapp.mjs';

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

test('the fewest payments: paid, taken back, and all square at the end', async () => {
  const kept = { table: { people: ['Sam', 'Ben', 'Mia'], costs: [{ p: '*', a: 1500 }, { p: 'Sam', a: 3000 }, { p: 'Mia', a: 1500 }] } };
  const a = open('fair-split', { kept }); await a.start(); await settled(a);
  assert.match(a.text, /Ben pays 15 to Sam\n1 payment/);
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
    const a = open('fair-split', { lang }); await a.start(); await talk(a, text);
    assert.deepEqual([a.kept.table?.costs[0].p, a.kept.table?.costs[0].a, a.kept.table?.cur], [payer, amount, cur], text);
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
  assert.equal(app.said(g, 'who owes who', { ask: true }), false);
  assert.equal(app.said(g, 'I paid 40 for dinner', { ask: false }), false);
  assert.match(app.said(g, 'Sam paid 12 for milk', { ask: false }), /Sam paid 12 for milk\. New here: Sam/);
  assert.match(app.said(g, 'who owes who', { ask: true }), /You pay 6 to Sam/);
  assert.equal(shown.length, 2);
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
