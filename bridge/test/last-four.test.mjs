// Four wrong deeds: "cancel" to "Which one?", a refusal carried out (Chinese and English), and "I did not buy the eggs".
import test from 'node:test';
import assert from 'node:assert/strict';
import { shared } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const theBridge = shared({ answer: 'MODEL' });                          // one for all of these checks; the timers and lists are on the phone
const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
async function phone() {
  const w = await theBridge();
  return () => {
    const drawn = [], tools = makeTools({ draw: (s) => drawn.push(s), kinds, post: async () => ({}) });
    const say = async (text) => {
      tools.away();
      const got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool && !['reminders', 'meant'].includes(got.tool.kind)) tools.take(got.tool);
      return got;
    };
    const times = () => tools.timers.map((x) => [x.label, Math.round(x.left / 60)]).sort();   // minutes left
    return { say, tools, times, screen: () => drawn.at(-1), lines: () => (tools.list?.items ?? []).map((i) => [i.text, Boolean(i.done)]) };
  };
}

/** The same timers with the same time left. The minute can turn between two looks: "3 pm" is not a whole number of minutes away. */
const same = (now, before, why) => { assert.deepEqual(now.map(([name]) => name), before.map(([name]) => name), why); now.forEach(([, left], i) => assert.ok(before[i][1] - left === 0 || before[i][1] - left === 1, `${why}: ${left}, not ${before[i][1]}`)); };

test('"cancel" to "Which one?" takes nothing away', async () => {
  const page = await phone();
  const pairs = [['set a timer for 10 minutes', 'set a timer for 5 minutes'], ['remind me at 3pm to call', 'remind me at 4pm to leave']];
  for (const made of pairs) for (const asked of ['stop the timer', 'pause the timer', 'cancel the reminder', 'add five minutes']) for (const no of ['cancel', 'no cancel', 'Cancel that.']) {
    const a = page(); for (const s of made) await a.say(s);
    await a.say(asked); const before = a.times();
    if (!/Which|which/.test(a.screen())) continue;
    await a.say(no);
    same(a.times(), before, `${made[0]} / ${asked} / ${no}: ${a.screen()}`);
  }
  const b = page(); await b.say('set a timer for 10 minutes'); await b.say('set a timer for 5 minutes'); await b.say('cancel');
  assert.equal(b.tools.timers.length, 1, 'a plain "cancel" with nothing asked still takes the last one back');
});

test('a refusal in Chinese changes nothing', async () => {
  const page = await phone();
  const no = ['不要重新计时', '别重新开始计时', '别继续计时', '不用重新计时', '不要加五分钟', '别加五分钟', '不用加五分钟', '我没说加五分钟', '不要减两分钟', '别改成十分钟', '不要五分钟计时', '不要重新計時', '別加五分鐘', '我沒說加五分鐘', '別改成十分鐘'];
  for (const said of no) {
    const a = page(); await a.say('定一个二十分钟的计时器'); const got = await a.say(said);
    assert.deepEqual(a.times(), [['', 20]], `${said}: ${JSON.stringify(got)} ${a.screen()}`);
    assert.notEqual(got.reply, 'MODEL', said);
  }
  for (const [said, seconds] of [['加五分钟', 25], ['不要停，加五分钟', 25]]) { const a = page(); await a.say('定一个二十分钟的计时器'); await a.say(said); assert.deepEqual(a.times(), [['', seconds]], said); }
  const b = page(); await b.say('定一个二十分钟的计时器'); await b.say('不要计时了'); assert.deepEqual(b.times(), []);
});

test('a refusal in English changes nothing', async () => {
  const page = await phone();
  for (const said of ['I do not need five more minutes', 'no need for five more minutes', 'not five more minutes', 'no more five minutes', 'no need for a five minute timer', "we don't want any more minutes", "I don't need 5 more minutes, thanks"]) {
    const a = page(); await a.say('set a timer for 20 minutes'); await a.say(said);
    assert.deepEqual(a.times(), [['', 20]], `${said}: ${a.screen()}`);
    const b = page(); await b.say(said); assert.deepEqual(b.times(), [], said);
  }
  for (const said of ['not ten minutes, make it five', 'no, five minutes']) { const a = page(); await a.say('set a timer for 10 minutes'); await a.say(said); assert.deepEqual(a.times(), [['', 5]], said); }
});

test('what was not bought stays on the list', async () => {
  const page = await phone();
  for (const said of ["I didn't buy the eggs", 'I did not buy eggs', "we didn't get the milk", "I didn't actually buy the eggs", '我没买鸡蛋', '還沒買雞蛋', '鸡蛋我没买']) {
    const zh = /\p{Script=Han}/u.test(said), a = page(); await a.say(zh ? (/雞/u.test(said) ? '做一個購物清單：雞蛋，牛奶' : '做一个购物清单：鸡蛋，牛奶') : 'make a shopping list: eggs, milk');
    const before = a.lines().map((l) => l[0]); assert.equal(before.length, 2, said);
    await a.say(said);
    assert.deepEqual(a.lines().map((l) => l[0]), before, said);
  }
});

test('"I don\'t need the tea timer" stops that one, and takes no other away', async () => {
  const page = await phone();
  const two = async () => { const a = page(); await a.say('set a tea timer for 5 minutes'); await a.say('set a timer for 20 minutes'); return a; };
  const both = [['', 20], ['tea', 5]];
  for (const [said, left] of [["I don't need the tea timer", [['', 20]]], ['I do not want the tea timer any more', [['', 20]]], ["I don't need the five minute timer anymore", [['', 20]]], ["we don't need the 20 minute timer now", [['tea', 5]]],
    ["I don't need the egg timer", both], ['no more timer', both], ['no more timers', both], ["I don't need the timer", both]]) {
    const a = await two(); await a.say(said);
    assert.deepEqual(a.times(), left, `${said}: ${a.screen()}`);
  }
  const one = page(); await one.say('set a timer for 20 minutes'); await one.say("I don't need the timer"); assert.deepEqual(one.times(), []);
  const none = page(); await none.say("I don't need the five minute timer anymore"); assert.deepEqual(none.times(), []);
});
