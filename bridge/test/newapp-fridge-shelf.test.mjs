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

test('said in the app: three days, a swipe changes them, a tap keeps, a tap eats, a swipe puts back', async () => {
  const a = open('fridge-shelf', { says: ['I put tomato sauce in the fridge'] });
  await a.start(); await a.tap();
  assert.deepEqual(names(a), ['Tomato sauce']); assert.ok(texts(a).includes('3'));
  await a.up(); assert.ok(texts(a).includes('4'));
  await a.down(); await a.down(); assert.ok(texts(a).includes('2'));
  await a.tap(); assert.match(a.text, /check it first/);
  await a.tap(); assert.deepEqual(names(a), []); assert.match(a.text, /EATEN: Tomato sauce/i);
  await a.up(); assert.deepEqual(names(a), ['Tomato sauce']);
});

test('a new thing can be taken out again: down below one day', async () => {
  const a = open('fridge-shelf', { says: ['soup, 1 day'] });
  await a.start(); await a.tap(); assert.match(a.screen.bottom, /take out/);
  await a.down(); assert.deepEqual(names(a), []);
});

test('the one to use first comes first, the days go by the date, and nothing is called safe', async () => {
  const a = open('fridge-shelf', { says: ['rice, five days, milk for 1 day'] });
  await a.start(); await a.tap();
  assert.deepEqual(names(a), ['Milk', 'Rice']); assert.equal(a.home.text, 'Use first: Milk');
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
  assert.deepEqual(put.kept.items.map((x) => x.n), ['Leftover soup']); assert.match(put.said, /3 days\. Check it first/); assert.ok(put.drawn.words);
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
  const a = open('fridge-shelf', { kept: { items: [{ n: 'W'.repeat(40), by: 20810 }] } }); await a.start(); await a.tap(); assert.match(a.text, /EATEN/);
  const items = Array.from({ length: 23 }, (_, i) => ({ n: `Tub ${i}`, by: 20812 }));
  assert.equal(hear('', { ask: false, say: line(0), text: 'soup, rice' }, { items }).said, false);
});
