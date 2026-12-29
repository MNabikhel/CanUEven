// Coffee Round: orders said once, whose turn it is, the way back, and what it takes with no app open.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { open, codeOf, aboutOf, INCLUDED } from './fixtures/glassapp.mjs';

const P = (name, made = 0, last = 0) => ({ name, drink: 'tea', milk: 'milk', sugar: 2, made, last, away: '' });
const table = (...people) => ({ round: { people, by: '' } });
const people = (a) => a.kept.round.people;
const crowned = (a) => a.screen.text.match(/(\S+)'s turn to make/)?.[1];

/** The app with what it needs to be asked while it is not open: the fixture has no way to call said(). */
function closed(kept = {}, lang = 'en') {
  let app = null, drawn = null;
  vm.runInContext(codeOf('coffee-round'), vm.createContext({ app: (a) => { app = a; } }));
  const g = { lang, now: () => new Date(2026, 11, 22, 17), load: (k, o) => (kept[k] === undefined ? o : structuredClone(kept[k])), save: (k, v) => { kept[k] = JSON.parse(JSON.stringify(v)); }, draw: (p) => { drawn = p; } };
  return { kept, said: (words, found) => app.said(g, words, found), get drawn() { return drawn; } };
}

test('a first open shows a marked example and keeps nothing; the sample sentence adds a person', async () => {
  const a = open('coffee-round', { says: ['Sam, tea with milk and two sugars', 'Alex likes a flat white with oat milk, no sugar', 'Jo takes black coffee'] });
  await a.start();
  assert.match(a.text, /an example/); assert.ok(a.screen.shapes.some((s) => s.text === 'EXAMPLE')); assert.deepEqual(a.kept, {});
  await a.tap(); assert.match(a.text, /Got it\nSam: Tea, with milk, 2 sugars/);
  await a.tap(); await a.tap();
  assert.deepEqual(people(a).map((p) => [p.name, p.drink, p.milk, p.sugar]), [['Sam', 'tea', 'milk', 2], ['Alex', 'flatwhite', 'oat', 0], ['Jo', 'coffee', 'no', 0]]);
  await a.down(); assert.equal(people(a).length, 2, 'a swipe down takes the last one back'); assert.equal(crowned(a), 'Sam');
});

test('Chinese orders are understood, with numbers in characters', async () => {
  const a = open('coffee-round', { lang: 'zh', says: ['小李，茶，加奶，两块糖', '阿明喝咖啡不加糖', '王芳要拿铁加燕麦奶'] });
  await a.start(); await a.tap(); await a.tap(); await a.tap();
  assert.deepEqual(people(a).map((p) => [p.name, p.drink, p.milk, p.sugar]), [['小李', 'tea', 'milk', 2], ['阿明', 'coffee', '', 0], ['王芳', 'latte', 'oat', 0]]);
});

test('a tap passes the turn to who has made it fewest, and a swipe down takes it back', async () => {
  const a = open('coffee-round', { kept: table(P('Sam', 1, 5), P('Alex', 0, 0), P('Jo', 2, 1)) });
  await a.start(); assert.equal(crowned(a), 'Alex');
  await a.tap(); assert.match(a.text, /Round made![\s\S]*Thank you, Alex[\s\S]*Sam's turn/); assert.equal(people(a)[1].made, 1);
  const flying = JSON.stringify(a.screen.shapes); await a.wait(1 / 60); assert.notEqual(JSON.stringify(a.screen.shapes), flying, 'the crown lands');
  await a.down(); assert.equal(people(a)[1].made, 0); assert.equal(crowned(a), 'Alex');
});

test('someone away today is left out until tomorrow', async () => {
  const a = open('coffee-round', { kept: table(P('Sam'), P('Alex')) });
  await a.start(); await a.up(); assert.match(a.text, /Who is here\?/); await a.tap(); await a.tap(); assert.match(a.text, /Sam: Away today/);
  const b = open('coffee-round', { kept: structuredClone(a.kept) }); await b.start(); assert.equal(crowned(b), 'Alex');
  const c = open('coffee-round', { kept: structuredClone(a.kept), at: new Date(2026, 11, 23, 9) }); await c.start(); assert.equal(crowned(c), 'Sam');
});

test('nothing heard and words it cannot use are said, and keep nothing', async () => {
  const a = open('coffee-round', { says: ['', 'hm well'] });
  await a.start(); await a.tap(); assert.match(a.text, /did not hear anything/); await a.tap(); assert.match(a.text, /"hm well"/); assert.deepEqual(a.kept, {});
});

test('damaged kept data still opens', async () => {
  for (const round of [7, 'x', { people: 'no' }, { people: [null, {}, { name: 'Sam', drink: 'tea', made: NaN, sugar: 1e9, last: -1 }, ...Array(50).fill(P('A'))] }, { people: [{ name: '__proto__', drink: 'constructor' }] }]) {
    const a = open('coffee-round', { kept: { round } }); await a.start(); await a.tap(); await a.down(); assert.ok(a.screen.shapes.length > 5);
  }
});

test('with no app open: asks and orders, and nothing that is not about the round', async () => {
  const a = closed(table(P('Sam', 1), P('Alex')));
  assert.equal(a.said('whose turn is it to make the tea', { ask: true }), "Alex's turn to make"); assert.ok(a.drawn.shapes.length > 5);
  assert.equal(a.said('Priya takes green tea', { ask: false, name: 'Priya', text: 'green tea' }), 'Got it: Priya');
  assert.equal(a.said('Sam made the coffee', { ask: false, name: 'Sam' }), "Thank you, Sam. Alex's turn to make");
  for (const [words, found] of [['Sam takes the bus', { name: 'Sam', text: 'bus' }], ['Anna takes water samples', { name: 'Anna', text: 'water samples' }], ['Bo made the coffee', { name: 'Bo' }], ['no tea for Bo today', { name: 'Bo' }]]) assert.equal(a.said(words, { ask: false, ...found }), false, words);
  assert.equal(closed().said('who makes the tea', { ask: true }), false);
  assert.equal(closed(table(P('小李')), 'zh').said('今天小李不喝咖啡', { ask: false, name: '小李' }), '今天不在: 小李');
});

test('the sample picture is made of what the app draws', () => {
  const sample = JSON.parse(fs.readFileSync(new URL('coffee-round/sample.json', INCLUDED)));
  for (const lang of ['en', 'zh']) assert.ok(sample[lang].shapes.length > 20 && sample[lang].words && sample[lang].bottom);
  assert.equal(aboutOf('coffee-round').name, 'Coffee Round');
});

test('part of a sentence is never taken for a name, and an ordinary remark seats no one', () => {
  for (const [name, text] of [['我', '茶'], ['医生说要', '水'], ['记得', '水'], ['多', '水'], ['妈妈', '了两杯茶'], ['小李', '了两瓶水']]) {
    const a = closed({}, 'zh'); assert.equal(a.said(`${name}喝${text}`, { ask: false, name, text }), false, name + text); assert.deepEqual(a.kept, {});
  }
});

test('words around a name stay out of it, and too much sugar is not guessed at', async () => {
  for (const [said, name] of [['Sam, iced tea', 'Sam'], ['Sam wants a cup of tea', 'Sam'], ['小李，半糖奶茶', '小李']]) {
    const a = open('coffee-round', { says: [said] }); await a.start(); await a.tap(); assert.deepEqual(people(a).map((p) => p.name), [name], said);
  }
  const seven = open('coffee-round', { says: ['Sam, coffee with seven sugars'] }); await seven.start(); await seven.tap(); assert.equal(people(seven)[0].sugar, 7);
  for (const said of ["Sam doesn't drink coffee", 'Sam hates tea', 'Sam, tea, 12 sugars', '小李，十块糖的茶', '小李和小王喝茶']) {
    const a = open('coffee-round', { says: [said] }); await a.start(); await a.tap(); assert.deepEqual(a.kept, {}, said);
  }
});

test('kept things that are not words do not stop it', async () => {
  for (const bad of [{ drink: { toString: 1 } }, { milk: { toString: 1 } }]) {
    const a = open('coffee-round', { kept: table({ ...P('Sam'), ...bad }, P('Alex')) }); await a.start(); assert.ok(a.screen.shapes.length > 5);
  }
});

test('"me" is "you" on every screen, with the grammar to go with it, in both languages', async () => {
  const a = open('coffee-round', { says: ['me, black coffee'] });
  await a.start(); await a.tap(); assert.match(a.text, /You: Coffee[\s\S]*/); assert.doesNotMatch(a.text, /\bMe\b/);
  await a.tap(); assert.equal(a.hints.length, 2);
  const b = open('coffee-round', { kept: table(P('Sam', 0), P('Me', 0, 1)) });
  await b.start(); await b.tap(); assert.match(b.text, /Thank you, Sam\nYour turn to make/); await b.tap();
  assert.match(b.text, /Your turn to make/); assert.equal(b.screen.bottom, 'Tap: you made it   Swipe: seats');
  await b.tap(); assert.match(b.text, /Thank you!/); assert.doesNotMatch(b.text, /Me's|You's|, You/);
  const z = open('coffee-round', { lang: 'zh', kept: table(P('我'), P('小李', 1)) });
  await z.start(); assert.match(z.text, /这一轮你来泡/); assert.equal(z.screen.bottom, '轻点：你泡好了   滑动：换座'); await z.tap(); assert.match(z.text, /谢谢你\n/);
  const c = closed(table(P('Me'), P('Sam', 1)));
  assert.equal(c.said('who makes the tea', { ask: true }), 'Your turn to make');
});

test('what was heard and not understood leaves the whole example on the screen', async () => {
  for (const [lang, said] of [['en', 'Priya takes a note latte please and thank you very much'], ['zh', '嗯那个就是随便什么都可以吧你看着办好了真的']]) {
    const a = open('coffee-round', { lang, says: ['Sam, tea', said], kept: {} }); await a.start(); await a.tap(); await a.tap();
    for (const s of a.screen.shapes.filter((x) => x.text !== undefined)) assert.ok(s.at[1] + (s.size * 1.22 * (s.lines ?? 1)) / 2 <= 250, `${s.text} reaches below the screen`);
  }
});

test('the one in hand is a solid bright mug, and initials are large', async () => {
  const a = open('coffee-round', { kept: table(P('Sam'), P('Alex'), P('Jo')) }); await a.start(); await a.down();
  const solid = a.screen.shapes.filter((s) => s.circle?.[2] === 26 && s.fill === 15), initials = a.screen.shapes.filter((s) => ['S', 'A', 'J'].includes(s.text));
  assert.equal(solid.length, 1); assert.ok(initials.every((s) => s.size >= 24)); assert.equal(initials.find((s) => s.text === 'A').light, 0);
});

test('a round said as made in Chinese counts, and only for someone at the table', () => {
  for (const words of ['小王泡了茶', '小王冲了咖啡', '小王泡好了茶', '小王泡好茶了', '小王冲好咖啡了']) {
    const a = closed(table(P('小王'), P('小张', 0, 1)), 'zh');
    assert.equal(a.said(words, { ask: false, name: '小王' }), '谢谢你，小王. 这一轮小张来泡', words);
    assert.equal(a.kept.round.people[0].made, 1, words);
    assert.equal(a.said(words.replace('小王', '小李'), { ask: false, name: '小李' }), false, words);
  }
});

test('milk or sugar said on its own changes the order of someone at the table, and nobody else', () => {
  const a = closed(table(P('Sam'), P('Alex')));
  assert.equal(a.said('Sam takes oat milk', { ask: false, name: 'Sam', text: 'oat milk' }), 'Got it: Sam');
  assert.equal(a.said('Alex takes one sugar', { ask: false, name: 'Alex', text: 'one sugar' }), 'Got it: Alex');
  assert.deepEqual(a.kept.round.people.map((p) => [p.drink, p.milk, p.sugar]), [['tea', 'oat', 2], ['tea', 'milk', 1]]);
  const before = JSON.stringify(a.kept);
  for (const [name, text] of [['Sam', 'the bus'], ['Sam', 'soy sauce'], ['Sam', 'oat biscuits'], ['Bo', 'oat milk'], ['Bo', 'two sugars']]) assert.equal(a.said(`${name} takes ${text}`, { ask: false, name, text }), false, name + text);
  assert.equal(JSON.stringify(a.kept), before);
});

test('when nothing was heard the words say to tap once', async () => {
  for (const [lang, again] of [['en', /Tap to try again\./g], ['zh', /轻点再试一次。/g]]) {
    const a = open('coffee-round', { lang, says: [''] }); await a.start(); await a.tap();
    assert.equal(a.text.match(again)?.length, 1);
  }
});

test('the crown never lies over the empty seat', async () => {
  for (let n = 1; n <= 7; n += 1) for (let turn = 0; turn < n; turn += 1) {
    const a = open('coffee-round', { kept: table(...Array.from({ length: n }, (_, i) => P(`P${i}`, i === turn ? 0 : 1))) });
    await a.start(); for (let i = turn; i < n; i += 1) await a.down();
    const plus = a.screen.shapes.find((s) => s.circle && s.dash?.[0] === 6);
    assert.ok(plus, `${n} people: the add screen`);
    const [x, y, r] = plus.circle;
    for (const c of a.screen.shapes.filter((s) => s.area?.length === 14)) {
      const xs = c.area.filter((_, i) => !(i % 2)), ys = c.area.filter((_, i) => i % 2);
      const near = (v, list) => Math.max(Math.min(...list), Math.min(v, Math.max(...list)));
      assert.ok(Math.hypot(near(x, xs) - x, near(y, ys) - y) > r + 1.5, `${n} people, turn of seat ${turn}`);
    }
  }
});

test('what somebody does all day long is talk, and seats no one; a name that only looks like it does', () => {
  const heard = (words) => { const a = closed({}, 'zh'), m = words.match(/^(.+?)(爱喝|要喝|喝)(.*)$/u); return [a.said(words, { ask: false, name: m[1], text: m[3] }), (a.kept.round?.people ?? []).map((p) => p.name)]; };
  for (const words of ['他一天到晚都在喝茶', '我爸天天在家喝茶', '小王老在办公室喝咖啡', '小王老在辦公室喝咖啡', '小王总是喝茶', '小王總是喝茶', '小王正在喝茶', '小王一直喝茶', '小王整天喝茶', '小王在公司喝咖啡', '大家都喝茶', '我们都喝茶', '他老婆喝茶', '他喝茶']) assert.deepEqual(heard(words), [false, []], words);
  for (const [words, name] of [['小王喝茶', '小王'], ['我爸喝茶', '我爸'], ['张总喝茶', '张总'], ['老王爱喝咖啡', '老王'], ['阿都喝茶', '阿都'], ['小王也喝茶', '小王']]) assert.deepEqual(heard(words)[1], [name], words);
});
