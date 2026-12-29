import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { open, aboutOf, codeOf } from './fixtures/glassapp.mjs';

const texts = (a) => a.screen.shapes.filter((s) => s.text !== undefined).map((s) => s.text);
const names = (a) => a.kept.items.map((x) => x.n);

test('first open shows an example that says so and is not kept', async () => {
  for (const lang of ['en', 'zh']) {
    const a = open('fridge-shelf', { lang }); await a.start();
    assert.ok(texts(a).includes(lang === 'en' ? 'EXAMPLE' : '示例'));
    assert.deepEqual(a.kept, {});
  }
});

test('said in the app: three days, a swipe changes them, a tap keeps; opened again it can be taken out and put back', async () => {
  const a = open('fridge-shelf', { says: ['I put tomato sauce in the fridge'] });
  await a.start(); await a.tap();
  assert.deepEqual(names(a), ['Tomato sauce']); assert.ok(texts(a).includes('3')); assert.doesNotMatch(a.text, /check it first/, 'fresh food asks for no check');
  await a.up(); assert.ok(texts(a).includes('4'));
  await a.down(); await a.down(); assert.ok(texts(a).includes('2'));
  await a.tap(); await a.tap(); assert.match(a.text, /> Done/);
  await a.down(); await a.down(); await a.down(); assert.match(a.text, /> Take out/);
  await a.tap(); assert.deepEqual(names(a), []); assert.match(a.text, /TAKEN OUT: Tomato sauce/);
  await a.wait(10); assert.match(a.text, /TAKEN OUT/, 'the way back does not go away by itself');
  await a.up(); assert.deepEqual(names(a), ['Tomato sauce']);
});

test('no number of swipes on the days takes anything out', async () => {
  const a = open('fridge-shelf', { says: ['milk, eggs, spinach'] });
  await a.start(); await a.tap();
  for (let i = 0; i < 9; i += 1) await a.down();
  assert.deepEqual(names(a).sort(), ['Eggs', 'Milk', 'Spinach']); assert.match(a.text, /1 day left\ncheck it first/);
});

test('each thing has its own days, and they can be changed later', async () => {
  const a = open('fridge-shelf', { says: ['milk, cheese, spinach'] });
  await a.start(); await a.tap();
  const days = () => Object.fromEntries(a.kept.items.map((x) => [x.n, x.by - 20809]));
  assert.match(a.text, /NEW 1\/3: Milk/); await a.up(); await a.up(); await a.tap(); assert.match(a.text, /NEW 2\/3: Cheese/); await a.down(); await a.tap(); await a.tap();
  assert.deepEqual(days(), { Milk: 5, Cheese: 2, Spinach: 3 });
  // later: open the first on the shelf, a day more, a day less, done
  await a.start(); await a.tap(); await a.down(); await a.tap(); await a.down(); await a.tap(); await a.up(); await a.up(); assert.match(a.text, /> Done/); await a.tap();
  assert.deepEqual(days(), { Milk: 5, Cheese: 2, Spinach: 3 }, 'one more and one less');
  await a.tap(); await a.down(); await a.tap(); assert.deepEqual(days(), { Milk: 5, Cheese: 3, Spinach: 3 });
});

test('"expires in three days" is how long it keeps, not a second food', async () => {
  for (const [said, want] of [['milk, expires in three days', { Milk: 3 }], ['milk that expires in two days', { Milk: 2 }], ["cream, it'll go off in five days", { Cream: 5 }], ['milk, best before in a week, and rice', { Milk: 7, Rice: 3 }], ['milk, expires tomorrow', { Milk: 1 }], ['milk, expires today', { Milk: 0 }], ['milk, only four days left', { Milk: 4 }],
    ['牛奶，三天后过期', { 牛奶: 3 }], ['牛奶还有两天就过期了', { 牛奶: 2 }], ['牛奶，保质期五天', { 牛奶: 5 }], ['牛奶，兩天後過期，還有米飯', { 牛奶: 2, 米飯: 3 }], ['牛奶，明天到期', { 牛奶: 1 }], ['牛奶，今天过期', { 牛奶: 0 }], ['牛奶，大后天过期', { 牛奶: 3 }], ['米饭两天', { 米饭: 2 }],
    // the day by its name, said on a Tuesday; on that very day it is today
    ['milk, expires on Friday', { Milk: 3 }], ['milk, expires Friday, and rice', { Milk: 3, Rice: 3 }], ['cream, use by Monday', { Cream: 6 }], ['soup, best before Tuesday', { Soup: 0 }], ['牛奶，周五过期', { 牛奶: 3 }], ['牛奶，週五過期', { 牛奶: 3 }], ['牛奶星期天就到期了', { 牛奶: 5 }], ['牛奶，下周五过期', { 牛奶: 10 }], ['牛奶，周二过期', { 牛奶: 0 }], ["Friday's leftovers", { "Friday's leftovers": 3 }],
    ['牛奶，下个星期五过期', { 牛奶: 10 }], ['牛奶，本周五过期', { 牛奶: 3 }], ['牛奶，這個星期五過期', { 牛奶: 3 }],
    // a day that is over is not one to come
    ['soup from last Sunday', { 'Soup from last Sunday': 3 }], ['牛奶周日过期了', { 牛奶周日过期: 3 }], ['牛奶上周日过期', { 牛奶上周日过期: 3 }],
    ['expired milk', { 'Expired milk': 3 }], ['过期的牛奶', { 过期的牛奶: 3 }], ['rice, 2 days', { Rice: 2 }], ['two day old rice', { Rice: 3 }]]) {
    const a = open('fridge-shelf', { says: [said], lang: /[一-鿿]/.test(said) ? 'zh' : 'en' }); await a.start(); await a.tap(); assert.deepEqual(Object.fromEntries(a.kept.items.map((x) => [x.n, x.by - 20809])), want, said);
  }
});

test('"and" splits foods in both languages, but not the names that hold it', async () => {
  for (const [said, want, lang] of [
    ['Milk, three eggs, spinach and yogurt', ['Milk', 'Spinach', 'Yogurt', 'Three eggs'], 'en'],
    ['Milk. And rice, two days.', ['Rice', 'Milk'], 'en'],
    ['milk and rice & soup', ['Milk', 'Rice', 'Soup'], 'en'],
    ['mac and cheese, fish and chips and a ham and cheese sandwich', ['Mac and cheese', 'Fish and chips', 'Ham and cheese sandwich'], 'en'],
    ['soup and that is all', ['Soup'], 'en'],
    ['牛奶和鸡蛋还有菠菜跟酸奶', ['牛奶', '菠菜', '酸奶', '鸡蛋'], 'zh'],
    ['和牛', ['和牛'], 'zh'],
  ]) {
    const a = open('fridge-shelf', { says: [said], lang }); await a.start(); await a.tap(); assert.deepEqual(names(a), want, said);
  }
  const b = open('fridge-shelf', { says: ['I ate the milk and the rice'], kept: { items: [{ n: 'Milk', by: 20812 }, { n: 'Rice', by: 20812 }, { n: 'Soup', by: 20812 }] } });
  await b.start(); await b.down(); await b.down(); await b.down(); await b.tap();
  assert.deepEqual(names(b), ['Soup']); await b.up(); assert.deepEqual(names(b).sort(), ['Milk', 'Rice', 'Soup']);
});

test('a name under a tub is held to its own place inside the fridge', async () => {
  const a = open('fridge-shelf'); await a.start();
  const label = a.screen.shapes.find((s) => s.text === 'Salsa');
  assert.ok(label.room && label.at[0] - label.room / 2 > 52 && label.room <= 104);
});

test('the one to use first comes first, the days go by the date, and nothing is called safe', async () => {
  const a = open('fridge-shelf', { says: ['rice, five days, milk for 1 day'] });
  await a.start(); await a.tap();
  assert.deepEqual(names(a), ['Milk', 'Rice']); assert.equal(a.home.text, 'Use first: Milk');
  await a.tap(); await a.tap(); assert.doesNotMatch(a.text, /Rice: 5 days left\ncheck/);
  const b = open('fridge-shelf', { kept: a.kept, at: new Date(2026, 11, 26, 9, 0) }); await b.start();
  assert.ok(texts(b).includes('past')); assert.match(b.text, /3 days over/); assert.match(b.text, /check it first/);
  assert.doesNotMatch(b.text, /safe/i);
});

test('a swipe to the plus and a tap listens; nothing heard is said', async () => {
  const a = open('fridge-shelf', { says: ['两样：剩汤', ''], kept: { items: [] }, lang: 'zh' });
  await a.start(); await a.tap(); await a.tap(); await a.down(); await a.tap();
  assert.equal(a.hints.length, 2); assert.match(a.text, /什么也没听到/);
});

test('Chinese days and names', async () => {
  const a = open('fridge-shelf', { lang: 'zh', says: ['我把番茄酱放进冰箱了，剩菜两天'] });
  await a.start(); await a.tap();
  assert.deepEqual(a.kept.items.map((x) => [x.n, x.by - a.kept.items[0].by]), [['剩菜', 0], ['番茄酱', 1]]);
});

test('damaged things kept do not stop it', async () => {
  for (const items of [5, 'x', {}, [null, 3, { n: 5 }, { n: 'a', by: NaN }, { n: 'old', by: 1 }], Array.from({ length: 500 }, () => ({ n: 'x'.repeat(200), by: 20810 }))]) {
    const a = open('fridge-shelf', { kept: { items } }); await a.start(); await a.tap(); await a.down(); assert.ok(a.screen.shapes.length > 3);
  }
});

// said() as CanUEven calls it: the code read anew, and only load, save, draw and the clock
function hear(words, found, kept = {}, lang = 'en') {
  let app, drawn;
  vm.runInNewContext(codeOf('fridge-shelf'), { app: (a) => { app = a; }, Date });
  const g = { lang, now: () => new Date(2026, 11, 22, 17, 0), home: () => {}, draw: (d) => { drawn = d; }, save: (k, v) => { kept[k] = JSON.parse(JSON.stringify(v)); }, load: (k, o = null) => structuredClone(kept[k] ?? o) };
  return { said: app.said(g, words, found), kept, drawn };
}
const line = (i, lang = 'en') => aboutOf('fridge-shelf').hears[lang][i];

test('a sentence with no app open puts in, takes out, or only looks', () => {
  const put = hear('', { ask: false, say: line(0), text: 'the leftover soup' });
  assert.deepEqual(put.kept.items.map((x) => x.n), ['Leftover soup']); assert.match(put.said, /3 days\.$/); assert.ok(put.drawn.words);
  assert.equal(hear('', { ask: false, say: line(2), text: 'the cheese' }, structuredClone(put.kept)).said, false);
  assert.deepEqual(hear('', { ask: false, say: line(2), text: 'the leftover soup' }, structuredClone(put.kept)).kept.items, []);
  assert.equal(hear('', { ask: false, say: line(0), text: 'it' }).said, false);
  const look = hear('', { ask: true, say: line(3).say }, structuredClone(put.kept));
  assert.equal(look.said, true); assert.ok(look.drawn);
});

test('how old a thing is, or yesterday, is not how long it has', async () => {
  for (const [said, name] of [['two day old pizza', 'Pizza'], ['soup yesterday', 'Soup'], ['三天前的剩饭', '剩饭'], ['剩饭放了三天了', '剩饭']]) {
    const a = open('fridge-shelf', { says: [said] }); await a.start(); await a.tap();
    assert.deepEqual([names(a), a.kept.items[0].by - 20809], [[name], 3], said);
  }
  const a = open('fridge-shelf', { says: ['十五天的鸡蛋'] }); await a.start(); await a.tap(); assert.deepEqual(names(a), ['鸡蛋']);
});

test('what names no food adds none, and what was drunk or removed comes out', async () => {
  for (const said of ['never mind', 'cancel', 'thank you', '算了', '取消']) {
    const a = open('fridge-shelf', { says: [said] }); await a.start(); await a.tap(); assert.equal(a.kept.items, undefined, said);
  }
  for (const said of ['I drank the milk', 'remove the milk', 'the milk is gone', 'I threw away the milk', '牛奶我喝完了']) {
    const n = /牛奶/.test(said) ? '牛奶' : 'Milk';
    const a = open('fridge-shelf', { says: [said], kept: { items: [] } }); await a.start();
    a.kept.items = [{ n, by: 20812 }]; await a.start(); await a.down(); await a.tap();
    assert.deepEqual(names(a), [], said);
  }
  for (const [text, lang] of [['it back', 'en'], ['them all', 'en'], ['这个', 'zh'], ['milk to the shopping list', 'en']]) assert.equal(hear('', { ask: false, say: line(1), text }, {}, lang).said, false, text);
});

test('a long name fits every screen, and a nearly full list leaves nothing out without a word', async () => {
  const a = open('fridge-shelf', { kept: { items: [{ n: 'W'.repeat(40), by: 20810 }] } }); await a.start(); await a.tap(); await a.up(); await a.tap(); assert.match(a.text, /TAKEN OUT/);
  const items = Array.from({ length: 23 }, (_, i) => ({ n: `Tub ${i}`, by: 20812 }));
  assert.equal(hear('', { ask: false, say: line(0), text: 'soup, rice' }, { items }).said, false);
});
