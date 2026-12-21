// Exact answers by code (features/sure.mjs): what is understood, what has to be left to the model,
// and that the answers are right. A wrong exact answer is worse than none, so there are as many
// sentences here that must not match as sentences that must.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sure, { workOut } from '../features/sure.mjs';
import { enNumber, zhNumber, show, asFraction } from '../features/sure/numbers.mjs';
import { allPlaces } from '../features/sure/cities.mjs';
import { isZone } from '../features/sure/times.mjs';
import { cleanEnv } from './helpers.mjs';

// Monday 21 December 2026, 16:24 in Berlin
const NOW = Date.parse('2026-12-21T15:24:10Z');
const say = async (text, more = {}) => (await workOut(text, { now: NOW, zone: 'Europe/Berlin', ...more }))?.text ?? null;
const all = async (pairs, more) => { for (const [said, want] of pairs) assert.equal(await say(said, more), want, said); };
const none = async (list) => { for (const said of list) assert.equal(await say(said), null, said); };

test('numbers are read as people say them, in English and Chinese, or not at all', () => {
  const en = (s) => { const n = enNumber(s); return n && asFraction(n); }, zh = (s) => { const n = zhNumber(s); return n && asFraction(n); };
  for (const [said, want] of [['twenty-five', '25'], ['one hundred and five', '105'], ['a hundred', '100'], ['fifteen hundred', '1500'], ['two thousand and twenty six', '2026'], ['1,234.5', '1234 1/2'],
    ['three point one four', '3 7/50'], ['3.5 million', '3500000'], ['two and a half', '2 1/2'], ['1 1/2', '1 1/2'], ['1½', '1 1/2'], ['three quarters', '3/4'], ['minus forty', '-40'], ['a dozen', '12'], ['one hundred twenty three thousand four hundred fifty six', '123456'],
    ['one twenty', null], ['twenty twenty', null], ['five and three', null], ['1,5', null], ['12,34', null], ['007', null], ['twenty eleven', null], ['hundred hundred', null], ['a', null], ['a few', null], ['', null], ['minus minus 5', null], ['five hundred thousand hundred', null]]) assert.equal(en(said), want, said);
  for (const [said, want] of [['二十五', '25'], ['一百零五', '105'], ['三百五', '350'], ['一万二', '12000'], ['十', '10'], ['两千零二十六', '2026'], ['二点五', '2 1/2'], ['三分之二', '2/3'], ['二又三分之一', '2 1/3'], ['3.5万', '35000'], ['负四十', '-40'], ['一亿两千万', '120000000'],
    ['一二', null], ['百', null], ['十十', null], ['零零', null], ['五十百', null], ['', null], ['点五', null]]) assert.equal(zh(said), want, said);
});

test('sums and percentages in English, with the sum as it was understood', async () => {
  await all([
    ['What is 15% of 80?', '15% of 80 = 12'], ["What's fifteen percent of eighty?", '15% of 80 = 12'], ['Hey, what is 12 times 13?', '12 × 13 = 156'], ["What's 12 x 13?", '12 × 13 = 156'], ['2 plus 3 times 4', '2 + 3 × 4 = 14'],
    ['Can you tell me what 7 times 8 is?', '7 × 8 = 56'], ['What is 0.1 plus 0.2?', '0.1 + 0.2 = 0.3'], ['What is 100 divided by 7?', '100 ÷ 7 ≈ 14.2857'], ['how much is 100/4', '100 ÷ 4 = 25'], ['3/4 + 1/2', '3/4 + 1/2 = 1.25'], ['2/3 + 1/6', '2/3 + 1/6 = 5/6 ≈ 0.8333'],
    ['(3+4)*5', '(3 + 4) × 5 = 35'], ['two thirds of 60', '2/3 of 60 = 40'], ['What is 3 squared?', '3² = 9'], ['2 to the power of 10', '2^10 = 1,024'], ['the square root of 144', '√144 = 12'], ['What is the square root of 2?', '√2 ≈ 1.414214'], ['5 factorial', '5! = 120'],
    ['20 is what percent of 80?', '20 ÷ 80 = 25%'], ['What percent of 80 is 20?', '20 ÷ 80 = 25%'], ['percentage change from 50 to 65', '50 to 65: +30%'], ['100 minus 15%', '100 − 15% = 85'], ['increase 80 by 10 percent', '80 + 10% = 88'],
    ['What is the average of 3, 5, and 10?', '(3 + 5 + 10) ÷ 3 = 6'], ['subtract 5 from 20', '20 − 5 = 15'], ['How many times does 7 go into 60?', '60 ÷ 7 = 8, remainder 4'], ['minus 5 plus 3', '-5 + 3 = -2'], ['5 divided by 0', 'Nothing can be divided by zero.'],
    ['What is 1,234 times 5', '1,234 × 5 = 6,170'], ['What does 5 plus 3 equal?', '5 + 3 = 8'], ['12 × 12 = ?', '12 × 12 = 144'],
  ]);
});

test('money: tips, discounts, tax and splitting a bill', async () => {
  await all([
    ["What's a 20% tip on $64?", '$64 + 20% tip = $76.80\nTip: $12.80'], ['20 percent tip on 64 dollars split 3 ways', '$64 + 20% tip = $76.80\nTip: $12.80\n$76.80 ÷ 3 = $25.60 each'], ['tip on $64', 'Tip on $64\n15%: $9.60, total $73.60\n18%: $11.52, total $75.52\n20%: $12.80, total $76.80'],
    ['Split $120 between 4 people.', '$120 ÷ 4 = $30 each'], ['split $100 three ways', '$100 ÷ 3 ≈ $33.34 each, rounded up'], ['split 120 between 4', '120 ÷ 4 = 30 each'], ['What is 20% off $85?', '$85 − 20% = $68\nYou save $17'], ['add 8% tax to $50', '$50 + 8% tax = $54\nTax: $4'],
    ['3 times $19.99', '3 × $19.99 = $59.97'], ['5 dollars and 20 cents times 3', '$5.20 × 3 = $15.60'], ['$84 split three ways with a 20 percent tip', null],
  ]);
});

test('units, with the size that was taken, and kitchen ones', async () => {
  await all([
    ['How many ounces are in 3 cups?', '3 US cups = 24 US fluid ounces'], ['how many ounces in a pound', '1 pound = 16 ounces'], ['What is 5 foot 11 in centimeters?', '5 feet 11 inches = 180.34 cm'], ['5\'11" in cm', '5 feet 11 inches = 180.34 cm'], ['180 cm in feet', '180 cm ≈ 5.906 feet\n≈ 5 feet 10.9 inches'],
    ['350 degrees Fahrenheit in Celsius', '350°F ≈ 176.7°C'], ['350 degrees in celsius', '350°F ≈ 176.7°C'], ['minus 40 celsius in fahrenheit', '-40°C = -40°F'], ['Convert 5 miles to kilometres.', '5 miles ≈ 8.047 km'], ['how many litres in a gallon', '1 US gallon ≈ 3.785 L\n1 UK gallon ≈ 4.546 L'],
    ['How many tablespoons in a quarter cup?', '1/4 US cup = 4 tablespoons'], ['2 cups of flour in grams', '2 US cups of flour ≈ 250 g\n(at about 125 g a cup)'], ['how many weeks in 100 days', '100 days ≈ 14.29 weeks\n= 14 weeks 2 days'], ['60 mph in km/h', '60 mph ≈ 96.56 km/h'], ['two thirds of a cup in ml', '2/3 US cup ≈ 157.7 ml'],
    ['五英里是多少公里？', '5 英里 ≈ 8.047 公里'], ['华氏350度是多少摄氏度', '350°F ≈ 176.7°C'], ['180斤是多少公斤', '180 斤 = 90 公斤'], ['一杯面粉是多少克', '1 美制杯面粉 ≈ 125 克\n（按一杯约 125 克算）'], ['一个半小时是多少分钟', '1.5 小时 = 90 分钟'],
  ]);
  assert.equal(await say('180斤是多少公斤', { taiwan: true }), null, 'a jin has another size in Taiwan');
});

test('the time and the date, here and elsewhere', async () => {
  await all([
    ['What time is it?', '4:24 pm\nMonday, 21 December 2026'], ["What's the time in Tokyo?", '12:24 am in Tokyo, Japan\nTuesday, 22 December 2026'], ['What time is it in New York right now?', '10:24 am in New York, USA\nToday, Monday, 21 December 2026'], ['What time is it in 3 hours?', '7:24 pm\nMonday, 21 December 2026'],
    ["What's the time difference between London and Tokyo?", 'Tokyo, Japan is 9 hours ahead of London, UK now\nLondon, UK: 3:24 pm, Mon\nTokyo, Japan: 12:24 am, Tue'], ["If it's 3 PM in London, what time is it in Tokyo?", '3:00 pm in London, UK =\n12:00 am in Tokyo, Japan, the next day'],
    ['How long until 530p?', '1 hour 6 minutes\nfrom 4:24 pm to 5:30 pm'], ['How long until 5 pm?', '36 minutes\nfrom 4:24 pm to 5:00 pm'], ["What's today's date?", 'Monday, 21 December 2026'], ['How many days until Christmas?', 'Christmas Day: Friday, 25 December 2026\nin 4 days'], ['How many days until Monday?', 'Monday, 28 December 2026\nin 7 days (1 week)'],
    ['What day of the week was July 20th, 1969?', 'Sunday, 20 July 1969'], ["What's the date in 45 days?", '45 days from now:\nThursday, 4 February 2027'], ['When is Chinese New Year?', 'Chinese New Year:\nSaturday, 6 February 2027'], ['When is Easter 2027?', 'Easter Sunday:\nSunday, 28 March 2027'],
    ['When is next Friday?', 'The coming Friday: 25 December 2026\nThe one after: 1 January 2027'], ['Is 2028 a leap year?', 'Yes, 2028 is a leap year:\nFebruary has 29 days'], ['Is 2100 a leap year?', 'No, 2100 is not a leap year:\nFebruary has 28 days'],
    ['How many days between March 3rd and April 5th?', 'Tuesday, 3 March 2026\nto Sunday, 5 April 2026:\n33 days (4 weeks 5 days)'],
    ['现在几点了？', '下午4:24\n2026年12月21日 星期一'], ['东京现在几点？', '凌晨0:24，东京\n2026年12月22日 星期二'], ['今天星期几', '2026年12月21日 星期一'], ['离圣诞节还有多少天？', '圣诞节：2026年12月25日 星期五\n还有4天'], ['春节是哪天', '春节：\n2027年2月6日 星期六'],
    ['2027年3月5日是星期几？', '2027年3月5日 星期五'], ['下午三点北京时间是纽约几点', '北京下午3:00 =\n纽约凌晨2:00'], ['離聖誕節還有幾天？', '圣诞节：2026年12月25日 星期五\n还有4天'],
  ]);
  // the last hour of the year, and an hour that summer time skips
  assert.match(await say('what day is tomorrow', { now: Date.parse('2026-12-31T23:30:00Z'), zone: 'UTC' }), /1 January 2027/);
  assert.equal(await say('what is 2:30 am in New York in London', { now: Date.parse('2027-03-14T05:30:00Z') }), null, '2:30 does not exist that night');
  assert.match(await say('what time is it', { zone: 'America/New_York' }), /^10:24 am/);
  assert.ok(await say('what time is it', { zone: 'Not/AZone' }), 'an unknown zone from the phone does no harm');
});

test('sums in Mandarin, Simplified and Traditional', async () => {
  await all([
    ['十五乘以八等于多少？', '15 × 8 = 120'], ['3加5等于几', '3 + 5 = 8'], ['請問三加五等於多少？', '3 + 5 = 8'], ['80的百分之十五是多少', '80 × 15% = 12'], ['85块打八折是多少', '85元 × 0.8 = 68元\n省 17元'], ['120块四个人平分每人多少钱', '120元 ÷ 4 = 30元（每人）'],
    ['16的平方根是多少', '√16 = 4'], ['64美元加百分之二十的小费是多少', '64美元 + 20% 小费 = 76.80美元\n小费：12.80美元'], ['200的四分之三是多少', '200 × 3/4 = 150'],
  ]);
});

test('an ordinary question stays with the model, and so does what can be read two ways', async () => {
  await none(["What's 9/11?", 'What is 24/7?', 'what is 7-11', 'What is a 4x4?', 'what is 4x4', 'What is One Plus 12?', 'What is the OnePlus 12?', 'What is 50/50?', 'what is 1984', 'What is the difference between 5G and 4G?', 'What percentage of people are left handed?',
    'square root of 16 plus 9', '15% of 80 plus 5', 'What is 5 times', '$5 times $3', '5 dollars plus 3 euros', '3 plus 5 is 8', 'How much is 100 dollars in euros?', '50 pounds in dollars', 'how many people in a mile', 'How many cups of coffee is too much?', 'how many days in a year',
    'how far is the moon in miles', 'How long is a football game?', 'How long does it take to boil an egg?', 'What time does the store open?', 'What time is the game?', 'What time is it on Mars?', 'What time is it in Georgia?', 'What time is it in Paris, Texas?', 'what time is it in San Jose',
    'How many days until my birthday?', 'How many days until 3/5?', 'How long until 5?', 'When is the next election?', 'When is Mother\'s Day?', 'when is February 30th', 'What is the date of the moon landing?', 'What day is garbage day?', 'What are the odds of flipping a coin?', 'How do I roll a cigar?',
    'Choose between a Mac and a PC', 'pick a restaurant', 'What is 20% of my salary?', 'split the bill', 'how much should I tip', 'why is 2 plus 2 four', 'Who is number one in the world?', 'tell me a story about 3 plus 4 friends', 'One day I was at home. What is 2 plus 2? Tell me why.', '', '   ', '?',
    '100除4等于多少', '一加12多少钱', '一加12怎么样', '苹果多少钱', '一年有多少天', '三加五等于八吗', '佐治亚现在几点', '我的生日还有几天', '怎么掷骰子', '几点开门', '商店几点关门', '什么是百分之二十', '两个人', '一二三']);
  // exactly what a person says with a feature of its own
  assert.equal(await say('x'.repeat(300)), null);
});

test('a sum goes on from the last one, and from nothing else', async () => {
  assert.equal(await say('times three', { before: '15 × 8 = 120' }), '120 × 3 = 360');
  assert.equal(await say('divide that by 4', { before: '$60 + $4.80 = $64.80' }), '$64.80 ÷ 4 = $16.20');
  assert.equal(await say('and 20% of that?', { before: '15 × 8 = 120' }), '20% of 120 = 24');
  assert.equal(await say('times three', { before: '100 ÷ 7 ≈ 14.2857' }), null, 'a rounded result is not gone on with');
  assert.equal(await say('times three', { before: 'The capital is Paris.' }), null);
  assert.equal(await say('times three'), null);
});

test('chance: every side comes up, nothing outside does', async () => {
  const seen = async (text, n = 200) => { const got = new Set(); for (let i = 0; i < n; i++) got.add(await say(text)); return got; };
  assert.deepEqual([...await seen('Flip a coin.')].sort(), ['Heads', 'Tails']);
  assert.deepEqual([...await seen('roll a die', 400)].sort(), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual([...await seen('pick a number between 3 and 5')].sort(), ['3\n(from 3 to 5)', '4\n(from 3 to 5)', '5\n(from 3 to 5)']);
  assert.deepEqual([...await seen('抛硬币')].sort(), ['反面', '正面']);
  assert.deepEqual([...await seen('randomly choose between pizza, sushi and tacos')].sort(), ['pizza', 'sushi', 'tacos']);
  const low = () => 1;
  assert.equal((await workOut('roll two dice', { random: low })).text, '1 + 1 = 2');
});

test('a thousand sums come out as an exact calculation of their own does', async () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const OPS = [['plus', '+'], ['minus', '−'], ['times', '×']];
  for (let i = 0; i < 1000; i++) {
    const cents = [rnd(100000), rnd(100000)], [word, sign] = OPS[rnd(3)], [a, b] = cents.map((c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`);
    const exact = sign === '+' ? (cents[0] + cents[1]) * 100 : sign === '−' ? (cents[0] - cents[1]) * 100 : cents[0] * cents[1];      // in ten-thousandths, whole numbers
    const got = await say(`what is ${a} ${word} ${b}?`);
    assert.ok(got?.includes(` ${sign} `) && got.includes(' = '), `${a} ${word} ${b}: ${got}`);
    assert.equal(Math.round(Number(got.split(' = ')[1].replace(/,/g, '')) * 10000), exact, `${a} ${word} ${b}: ${got}`);
  }
  assert.equal(show(enNumber('1/3')).exact, false);
});

test('every place has a clock this computer knows', () => {
  for (const [name, p] of allPlaces()) { assert.ok(isZone(p.zone), `${name}: ${p.zone}`); assert.ok(p.en && p.zh, name); }
});

test('the answer says that it was worked out, is part of the conversation, and is short enough for the display', async () => {
  const kept = [];
  const ctx = { text: 'What is 15% of 80?', lang: 'en', zone: '', mark: '', script: async (t) => t, talk: () => [], keepInTalk: (q, a) => kept.push([q, a]) };
  const { reply, tool } = await sure.run(await sure.match(ctx.text, ctx), ctx);
  assert.equal(reply, '15% of 80 = 12\n\n(worked out)');
  assert.equal(tool, undefined);
  assert.deepEqual(kept, [['What is 15% of 80?', '15% of 80 = 12']]);
  const withWork = await sure.run({ text: '1 + 1 = 2' }, { ...ctx, mark: '(not from Work IQ)' });
  assert.ok(withWork.reply.endsWith('\n(not from Work IQ)'), 'while Work IQ is on every answer still says so on its last line');
});

test('the computer answers at once without asking the model, and by the clock of the phone', async (t) => {
  let asked = 0;
  const lm = http.createServer((req, res) => { if (req.url.includes('chat')) asked++; res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(req.url.includes('chat') ? { choices: [{ message: { role: 'assistant', content: 'From the model.' } }] } : { data: [{ id: 'm' }], models: [{ type: 'llm', key: 'm', display_name: 'm', loaded_instances: [{ id: 'm' }] }] })); });
  await new Promise((r) => lm.listen(0, '127.0.0.1', r));
  const port = await new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'test-key-0123456789abcdefghijklmn';
  const child = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { stdio: 'ignore', env: cleanEnv({ PORT: port, HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_MODEL: 'm', LLM_URL: `http://127.0.0.1:${lm.address().port}/v1`, SETTINGS_FILE: path.join(os.tmpdir(), `sure-none-${process.pid}.env`), STT_URL: 'http://127.0.0.1:9/v1' }) });
  t.after(() => { child.kill(); lm.close(); lm.closeAllConnections(); });
  const ask = async (text, zone = '') => (await fetch(`http://127.0.0.1:${port}/k/${KEY}/ask-text?stream=auto&zone=${encodeURIComponent(zone)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })).json();
  for (let i = 0; ; i++) { try { await fetch(`http://127.0.0.1:${port}/`); break; } catch (e) { if (i > 100) throw e; await new Promise((r) => setTimeout(r, 100)); } }
  assert.equal((await ask('What is 12 times 13?')).reply, '12 × 13 = 156\n\n(worked out)');
  assert.equal((await ask('times 2')).reply, '156 × 2 = 312\n\n(worked out)');
  const [tokyo, lima] = [await ask('what time is it', 'Asia/Tokyo'), await ask('what time is it', 'America/Lima')];
  assert.notEqual(tokyo.reply, lima.reply);
  assert.equal(asked, 0, 'the model was not asked');
  assert.equal((await ask('Why is the sky blue?')).reply, 'From the model.');
});
