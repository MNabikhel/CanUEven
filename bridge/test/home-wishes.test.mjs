// Wishes a person says at home, for study, health and errands: they make an app, and the changes said next are
// taken at once by rules, on this computer. What is made and what is ready is drawn large.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wishFor, offerFor } from '../builder/wish.mjs';
import { recipeFor, changedRecipe } from '../builder/recipes.mjs';
import { makeTools } from '../glasses/index.js';
import { checkShapes } from '../glassapps/picture.mjs';
import { together } from './fixtures/together.mjs';

test('a timer with its rounds or a countdown to a day, asked for without the word "app", is offered', () => {
  for (const said of ['Make me a timer with 25 minutes of work and 5 minutes of rest, four rounds', 'Make me a countdown to my exam on March 15', 'Make me an interval timer 40 seconds on 20 off eight rounds', '帮我做一个3月15号考试的倒计时']) assert.ok(offerFor(said) && !wishFor(said), said);
  for (const said of ['Make me a timer for ten minutes', 'make me a 25 minute timer', 'Make me a list: milk, eggs and bread', 'Make a packing list for a weekend at the beach', '帮我做一个10分钟的计时器', '帮我定一个10分钟的闹钟', 'How do I make a countdown to March 15?']) { assert.equal(wishFor(said), null, said); assert.equal(offerFor(said), '', said); }
});

test('what sounds like an app but no rules can fill is offered on a card', () => {
  for (const said of ['Make me a pomodoro timer', 'make me a study timer', '帮我做一个番茄钟', '幫我做一個番茄鐘，工作25分鐘休息5分鐘',
    'Make me a checklist for leaving the house: keys, wallet, phone and stove off', '做一個澆花打卡清單：蘭花、綠蘿、薄荷', '帮我做一个考试倒计时，考试是3月15号']) assert.ok(offerFor(said) && !wishFor(said), said);
  for (const said of ['Make me a timer', 'make me a checklist for a camping trip', 'Make me a checklist', 'Make me a sandwich: ham, cheese and bread', '考试倒计时怎么做']) assert.equal(offerFor(said), '', said);
});

test('short changes are understood: a number of rounds, several new lines, a name of eight words', () => {
  const rounds = recipeFor('a study timer, 25 minutes work 5 minutes break, four rounds');
  for (const said of ['Six rounds', 'six rounds please']) assert.equal(changedRecipe(rounds, said)?.fields.rounds, 6, said);
  assert.equal(changedRecipe(rounds, '六组')?.fields.rounds, 6);
  const daily = recipeFor('a daily checklist: take vitamins, water the plants, feed the cat and stretch');
  assert.equal(changedRecipe(daily, 'Add call mum, empty the dishwasher, practise piano and read ten pages')?.fields.items.length, 8);
  assert.equal(changedRecipe(daily, 'Add the butter'), null);
  assert.equal(changedRecipe(daily, 'Call it Morning routine before leaving the house')?.name, 'Morning Routine Before Leaving the House');
});

test('the pomodoro said in one breath is one tap away, and "six rounds" changes it, with no model asked', { timeout: 120000 }, async () => {
  const g = await together();
  try {
    await g.say('Make me a timer with 25 minutes of work and 5 minutes of rest, four rounds');
    await g.pass(2); await g.tap();
    assert.ok(await g.shows(/4 rounds/), g.screen());
    await g.say('Six rounds');
    assert.ok(await g.shows(/6 rounds/), g.screen());
    assert.equal(g.builds(), 0);
  } finally { await g.close(); }
});

/** The builder's screen for one piece of news, as words and picture. */
async function screenFor(news, lang = 'en', tool = {}) {
  let last, clock = 1e6;
  const tools = makeTools({ draw: (text, full, picture) => { last = { text: String(text), picture }; }, now: () => clock, get: async () => news, post: async () => ({}), ask() {}, deaf() {} });
  tools.take({ kind: 'builder', do: 'watch', id: 'a1', lang, ...tool });
  for (let i = 0; i < 4; i++) { await new Promise((ok) => setTimeout(ok, 5)); clock += 1000; tools.tick(); }
  return last;
}
const textsOf = (shot) => shot.picture.shapes.filter((s) => s.text !== undefined);

test('an app that is ready without a picture of its own is announced large, in three scripts', async () => {
  for (const [lang, word] of [['en', /Ready/], ['zh', /做好了/], ['zh-Hant', /做好了/]]) {
    const shot = await screenFor({ state: 'ready', name: 'Kitchen Words', idea: 'one word at a time' }, lang);
    assert.ok(shot.picture, lang); assert.deepEqual(checkShapes(shot.picture.shapes).odd, []);
    const texts = textsOf(shot), name = texts.find((s) => s.text === 'Kitchen Words');
    assert.ok(name.size >= 36, lang); assert.ok(texts.some((s) => word.test(s.text)), lang); assert.ok(texts.some((s) => /one word at a time/.test(s.text)), lang);
    assert.match(shot.picture.words, /Kitchen Words/);
  }
  assert.match((await screenFor({ state: 'ready', name: 'P', change: true })).picture.shapes.map((s) => s.text ?? '').join(' '), /Changed/);
});

test('while it is built, the wish is shown without "an app that"', async () => {
  for (const [wish, lang, shown] of [['an app that tells me which bin goes out', 'en', 'Tells me which bin goes out'], ['应用记录我家猫吃药', 'zh', '记录我家猫吃药']]) {
    const shot = await screenFor({ state: 'building', step: 'writing', request: wish }, lang, { request: wish });
    assert.ok(textsOf(shot).some((s) => s.text === shown), JSON.stringify(textsOf(shot)));
  }
});
