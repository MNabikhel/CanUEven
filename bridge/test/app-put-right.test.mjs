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
// while the file named in FULL_DISK is there, what the app keeps cannot be written
const full = path.join(dir, 'full'), FULL = "import fs from 'node:fs'; const w = fs.writeFileSync; fs.writeFileSync = (f, ...more) => { if (/promises.*data\\.json/.test(String(f)) && fs.existsSync(process.env.FULL_DISK)) throw Object.assign(new Error('full'), { code: 'ENOSPC' }); return w(f, ...more); };";
let g;
before(async () => { later(0); g = await together({ nodeArgs: ['--import', new URL('./fixtures/set-clock.mjs', import.meta.url).href, '--import', `data:text/javascript,${encodeURIComponent(FULL)}`], env: { TZ, FULL_DISK: full, TEST_CLOCK_FILE: file, FORGET_AFTER_MIN: '60' } }); });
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
test('"not Friday" in Chinese names the day it is not: the promise keeps its day', async () => {
  for (const [who, not] of [['小吴', `不是周${san}`], ['小郑', `不是週${san}`]]) { await say(`我答应${who}周${er}交报告`); await say(not); await one(who, '交报告', '还有2天'); }
});
test('the disk is full: the promise from before stays, and the same words put it right when there is room again', async () => {
  for (const again of [false, true]) {
    const who = again ? 'Uma' : 'Ugo'; await say(`I promised ${who} the report on ${two}`); fs.writeFileSync(full, '');
    assert.match(await say(`No, ${three}`), /not saved, so nothing was noted/); fs.rmSync(full);
    if (again) assert.match(await say(`No, ${three}`), /^Noted\./);
    await one(who, 'The report', again ? 'in 3 days' : 'in 2 days');
  }
});
test('two phones: what the other one had noted is not changed from this one', async () => {
  const from = async (page, text) => (await g.call('ask-text', { text }, { 'X-Page': page })).reply;
  await from('phoneone', `I promised Nora the keys on ${two}`); await from('phonetwo', `I promised Otto the cake on ${two}`);
  assert.equal(await from('phoneone', `No, ${three}`), 'An ordinary answer.'); await one('Otto', 'The cake', 'in 2 days'); await one('Nora', 'The keys', 'in 2 days');
  await from('phonetwo', `I promised Pia the cake on ${two}`); assert.match(await from('phonetwo', `No, ${three}`), /^Noted\./); await one('Pia', 'The cake', 'in 3 days');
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
test('of what an app noted, a day takes the place of "tomorrow" too; a question is left as it was', () => {
  for (const [said, was, want] of [
    ['No, Friday', 'I promised Tom the slides tomorrow', 'I promised Tom the slides Friday'], ['No, tomorrow', 'I promised Tom the slides next Friday', 'I promised Tom the slides tomorrow'],
    ['不对，我说的是下周五', '我答应小王周五交报告', '我答应小王下周五交报告'], ['不是，周五', '我答应小王明天交报告', '我答应小王周五交报告'], ['不是周五', '我答应小王明天交报告', null], ['周五', '我答应小王明天交报告', null], ['不对，明天', '我答应小王明天交报告', null],
    ['No, I said Anna', 'the slides on Thursday', 'the slides on Thursday (I said: Anna)'],
  ]) assert.equal(correction(said, was, true), want, `${said} / ${was}`);
  for (const [said, was] of [['No, Friday', 'What day is tomorrow?'], ['No, Friday', 'remind me tonight at nine to call Anna'], ['不对，星期五', '明天星期几']]) assert.equal(correction(said, was), null, `${said} / ${was}`);
  assert.equal(correction('No, I said two', 'remind me in to minutes'), 'remind me in two minutes');
  assert.deepEqual(['What is it (I said: banana)', '几点（我说的是：香蕉）', '幾點（我說的是：香蕉）', 'I said: banana'].map(unsaid), [true, true, true, false]);
});
