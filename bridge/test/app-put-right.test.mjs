// "No, Friday", said after "I promised Tom the slides on Thursday": the app that noted the first sentence has it once
// afterwards, put right. The real server and glasses, and a stand-in for the AI.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { together } from './fixtures/together.mjs';
import { correction, unsaid } from '../answers.mjs';

// It is early afternoon there at every hour, and the days are the next ones from today: an app reads the computer's own clock.
const off = 13 - new Date().getUTCHours(), TZ = `Etc/GMT${off > 0 ? '-' : '+'}${Math.abs(off)}`;
const inDays = (n) => new Date(Date.now() + off * 3600000 + n * 864e5).getUTCDay(), EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const [two, three, four] = [2, 3, 4].map((n) => EN[inDays(n)]), [er, san] = [2, 3].map((n) => '日一二三四五六'[inDays(n)]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-right-')), file = path.join(dir, 'ahead'), later = (min) => fs.writeFileSync(file, String(min * 60000));
let g;
before(async () => { later(0); g = await together({ nodeArgs: ['--import', new URL('./fixtures/set-clock.mjs', import.meta.url).href], env: { TZ, TEST_CLOCK_FILE: file, FORGET_AFTER_MIN: '60' } }); });
after(async () => { await g?.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const say = async (text) => (await g.say(text)).reply;
/** One promise to this person, for this day. */
async function one(who, thing, day) {
  const zh = /\p{Script=Han}/u.test(who), all = await say(zh ? `我答应了${who}什么` : `what did I promise ${who}`);
  assert.ok(all.startsWith(zh ? `承诺\n${thing}（${who}）\n` : `Promises\n${thing} (${who})\n`) && all.includes(day), `${who}: ${all}`);
}

test('a promise put right takes the place of the one before, in both languages', async () => {
  for (const [who, first, right, day] of [['Tom', `on ${two}`, `No, ${three}`, 'in 3 days'], ['Anna', 'tomorrow', `No, I meant ${three}`, 'in 3 days'], ['Ben', 'tomorrow', `No, ${three}`, 'in 3 days'], ['Lucy', `on ${three}`, 'No, tomorrow', 'tomorrow, ']]) {
    await say(`I promised ${who} the slides ${first}`);
    assert.match(await say(right), new RegExp(`^Noted\\.\\nThe slides \\(${who}\\)\\n.*${day}`), right);
    await one(who, 'The slides', day);
  }
  for (const [who, first, right] of [['小王', `周${er}`, `不是周${er}，是周${san}`], ['小张', '明天', `不对，我说的是周${san}`], ['小陈', '明天', `不对，周${san}`], ['小林', `週${er}`, `不對，週${san}`]]) {
    await say(`我答应${who}${first}交报告`);
    assert.match(await say(right), new RegExp(`^记下了。\\n交报告（${who}）\\n.*还有3天`), right);
    await one(who, '交报告', '还有3天');
  }
  // the name was wrong
  await say(`我答应小赵周${er}交报告`); await say('不对，我说的是小李'); await one('小李', '交报告', '还有2天'); assert.match(await say('我答应了小赵什么'), /没有提到/);
});
test('put right twice it is still one, and "undo" goes back one step', async () => {
  await say(`I promised Mia the cake on ${two}`); await say(`No, ${three}`); await say(`No, ${four}`); await one('Mia', 'The cake', 'in 4 days');
  await say(`I promised Leo the cake on ${two}`); await say(`No, ${three}`); assert.equal(await say('undo'), 'Taken back.'); await one('Leo', 'The cake', 'in 2 days');
});
test('also with a list changed shortly before, and when the promise was opened with a tap', async () => {
  await say('add milk to my list'); await say(`I promised Zoe the photos on ${two}`); await say(`No, ${three}`); await one('Zoe', 'The photos', 'in 3 days');
  await say(`I promised Max the photos on ${two}`); await g.tap(); await say(`No, ${three}`); await one('Max', 'The photos', 'in 3 days');
});
test('what is about something else leaves the promise alone, and the app never gets words nobody said', async () => {
  for (const [who, other] of [['Eva', 'No, I said banana'], ['Kurt', 'No, I said Anna'], ['Joe', 'No, I said come here']]) {
    await say(`I promised ${who} the keys on ${two}`);
    assert.equal(await say(other), 'Nothing was changed in Promises. To do that, say: open Promises.', other);
    await one(who, 'The keys', 'in 2 days');
  }
  await say('what is the capital of Austria'); await say('No, I said Australia'); await one('Eva', 'The keys', 'in 2 days');
  // and after such a sentence the day can still be put right
  await say(`I promised Ida the keys on ${two}`); await say('No, I said banana'); await say(`No, ${three}`); await one('Ida', 'The keys', 'in 3 days');
  await say(`我答应小周周${er}交报告`); assert.equal(await say('不对，我说的是香蕉'), '“承诺”里什么都没有改。要改，请说：打开承诺。'); await one('小周', '交报告', '还有2天');
});
test('a note that cannot be taken back any more stays, and that is said', async () => {
  await say(`I promised Kim the tickets on ${two}`); later(11);
  assert.equal(await say(`No, ${three}`), 'Nothing was changed in Promises. To do that, say: open Promises.');
  await one('Kim', 'The tickets', 'in 2 days');
});
test('the other apps too: a sum that was put right counts once', async () => {
  await say('Ana paid 30 for the wine'); assert.match(await say('No, I said 40'), /^Ana paid 40 for wine\./);
  assert.match(await say('who owes who?'), /You pay 20 to Ana/);
});
test('a day takes the place of a day in a question as well, and a little word is not what was misheard', () => {
  for (const [said, was, want] of [
    ['No, Friday', 'What is the weather tomorrow?', 'What is the weather Friday?'], ['No, tomorrow', 'is the shop open next Friday', 'is the shop open tomorrow'], ['No, tonight', 'what is on TV on Friday', 'what is on TV tonight'],
    ['不对，明天', '今天天气怎么样', '明天天气怎么样'], ['不对，我说的是下周五', '周五开会吗', '下周五开会吗'], ['周五', '今天天气怎么样', null], ['不对，今天', '今天天气怎么样', null],
    ['No, I said Anna', 'the slides on Thursday', 'the slides on Thursday (I said: Anna)'],
  ]) assert.equal(correction(said, was), want, `${said} / ${was}`);
  assert.deepEqual(['What is it (I said: banana)', '几点（我说的是：香蕉）', '幾點（我說的是：香蕉）', 'I said: banana'].map(unsaid), [true, true, true, false]);
});
