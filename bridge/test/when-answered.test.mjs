// "Remind me to call Anna" is answered "When?", and what is said next is its time: it gives what the whole sentence would have
// given. Said to the real server, with the real timers of the glasses, the notes switched on and a stand-in model.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

// a time zone in which it is now about ten in the morning, so that "at eight tonight" is still to come
const off = ((new Date().getUTCHours() - 10 + 36) % 24) - 12, HERE = off ? `Etc/GMT${off > 0 ? '+' : ''}${off}` : 'UTC';
let w;
const ends = [];
before(async () => {
  w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' });
  assert.equal((await w.post('pc/kept-switch', { on: true }, { from: 'computer', headers: { 'Content-Type': 'application/json' } })).status, 200);
});
after(async () => { for (const end of ends) await end(); });

/** What the last of these sentences gives: "timer call Anna 1800", "timer call Anna at 20:00", "Friday 8 January, 9:00 Call Anna", or the reply. */
let running = [];                          // what is there on the glasses after it: "bread 1200", "take pills (reminder)"
async function last(...said) {
  await w.post('reset', {});
  const tools = makeTools({ draw() {}, post: async () => ({}) });
  let got;
  for (const text of said) {
    tools.away();
    got = await w.ask(text, { query: `zone=${encodeURIComponent(HERE)}`, headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, card: tools.card, has: tools.has, timers: tools.timers })).toString('base64') } });
    if (got.tool) tools.take(got.tool);
  }
  running = tools.timers.map((t) => `${t.label} ${t.at ? '(reminder)' : t.seconds}`);
  const t = got.tool;
  return !t ? got.reply : t.kind === 'timer' ? `timer ${t.label} ${t.clock !== undefined ? `at ${Math.floor(t.clock / 60)}:${String(t.clock % 60).padStart(2, '0')}` : t.seconds}` : String(t.text ?? t.kind).replaceAll('\n', ' ');
}
const ANNA = 'remind me to call Anna', ZH = '提醒我给安娜打电话';

test('"When?": a time or a day alone gives the same as the whole sentence', async () => {
  assert.match(await last(ANNA), /^When\?/); assert.match(await last(ZH), /^什么时候/);
  for (const time of ['in half an hour', 'In an hour and a half.', 'tonight at eight', 'at three pm please', 'tomorrow morning', 'on friday at ten', 'tomorrow', 'tomorrow at nine', 'in an hour', 'at noon', 'friday at 10', 'next monday at nine',
    'at seven thirty', 'this afternoon at four', 'at 8 pm tonight', 'friday', 'the day after tomorrow', 'in three days', 'at quarter to nine', 'at 15:30', 'at half past eight', 'on the 5th', 'january 8 at nine', 'in two weeks']) {
    const whole = await last(`${ANNA} ${time}`);
    assert.match(whole, /call Anna/i, time); assert.equal(await last(ANNA, time), whole, time);
  }
  // shorter than in a whole sentence
  for (const [time, whole] of [['ten minutes', 'in ten minutes'], ['eight tonight', 'at eight tonight'], ['8:30', 'at 8:30'], ['three', 'at three'], ['maybe at five', 'at five'], ['in the morning', 'tomorrow morning'], ['in 10', 'in ten minutes'], ['in ten', 'in ten minutes'], ['and friday', 'on friday']]) assert.equal(await last(ANNA, time), await last(`${ANNA} ${whole}`), time);
  for (const time of ['半小时后', '今晚八点', '明天', '明天早上', '周五十点', '下午三点', '九点半', '三天后', '后天']) {
    const whole = await last(`${time}${ZH}`);
    assert.match(whole, /给安娜打电话/, time); assert.equal(await last(ZH, time), whole, time); assert.equal(await last(ZH, `${time}吧。`), whole, time);
  }
  assert.equal(await last('提醒我給安娜打電話', '下午三點'), 'timer 給安娜打電話 at 15:00');
  assert.equal(await last('Remind me before the call with Meridian to print the numbers', 'At three'), await last('Remind me before the call with Meridian to print the numbers at three'));
  assert.equal(await last('set a reminder to call Anna', 'tonight at eight'), 'timer call Anna at 20:00');
});

test('a part of a day has no hour yet: that is asked, and the reminder is not lost', async () => {
  for (const [want, ...said] of [
    ['timer call Anna at 20:00', 'tonight', 'at eight'], ['timer call Anna at 20:00', 'this evening', 'eight'], ['timer call Anna at 14:00', 'after lunch', 'at two'], ['timer call Anna 3600', 'later', 'in an hour'],
    ['timer call Anna at 16:00', 'after lunch', 'this afternoon', 'at four'], ['timer call Anna at 22:00', 'at ten', 'pm'], ['timer call Anna at 22:00', 'ten', 'in the evening'],
  ]) {
    assert.match(await last(ANNA, ...said.slice(0, -1)), /^At what time\?|AM or/, said.join(' > ')); assert.equal(await last(ANNA, ...said), want, said.join(' > '));
  }
  assert.equal(await last('remind me at ten to call Anna', 'pm'), 'timer call Anna at 22:00');
  assert.equal(await last(ANNA, 'at ten', 'am'), await last(`${ANNA} at ten am`));
  // a day or a length of its own takes the place of the part of the day, also of one in the first sentence; what gives no time leaves nothing behind
  const tomorrow = await last(`${ANNA} tomorrow`);
  for (const said of [[ANNA, 'tonight', 'tomorrow'], ['remind me tonight to call Anna', 'tomorrow'], [ANNA, 'after lunch', 'tomorrow']]) assert.equal(await last(...said), tomorrow, said.join(' > '));
  assert.equal(await last(ANNA, 'tonight', 'in an hour'), 'timer call Anna 3600'); assert.equal(await last('remind me tonight to call Anna', 'at nine'), 'timer call Anna at 21:00');
  assert.match(await last(ANNA, 'a half'), /^When\?/); assert.equal(await last(ANNA, 'a half', 'at eight'), 'timer call Anna at 20:00');
  assert.equal(await last(ZH, '今晚', '明天'), await last(`明天${ZH}`)); assert.equal(await last(ZH, '今晚', '半小时后'), 'timer 给安娜打电话 1800');
  assert.match(await last(ZH, '今晚'), /^几点/);
  assert.equal(await last(ZH, '今晚', '八点'), 'timer 给安娜打电话 at 20:00'); assert.equal(await last(ZH, '午饭后', '两点'), 'timer 给安娜打电话 at 14:00');
});

test('"Which day?" of next week is a day of next week, not of this one', async () => {
  const here = new Date(new Date().toLocaleString('en-US', { timeZone: HERE })), monday = new Date(here.getFullYear(), here.getMonth(), here.getDate() + 7 - ((here.getDay() + 6) % 7));
  const days = ['monday', 'wednesday', 'friday', 'sunday'], months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  for (const [i, n] of [[0, 0], [1, 2], [2, 4], [3, 6]]) for (const said of [['remind me next week to pay the rent'], ['remind me to pay the rent', 'next week']]) {
    const day = new Date(monday); day.setDate(day.getDate() + n);
    const got = await last(...said, `${days[i]} at ten`);
    assert.ok(got.includes(` ${day.getDate()} ${months[day.getMonth()]}`) && /10:00 Pay the rent$/.test(got), `${said} > ${days[i]}: ${got}`);
    const zh = await last('下周提醒我交房租', `周${'一三五日'[i]}十点`);
    assert.ok(zh.includes(`${day.getMonth() + 1}月${day.getDate()}日`) && /10:00 交房租$/.test(zh), zh);
  }
});

test('after "When?", a question is a question, and only the next sentence is the answer', async () => {
  const whole = 'remind me to call Anna';
  for (const said of [['what is the capital of France'], ['what is the capital of France', 'at eight'], ['tonight', 'what is the capital of France', 'at eight'], ['tell me about tomorrow']]) assert.equal(await last(whole, ...said), 'MODEL', said.join(' > '));
  for (const said of [['remind me what a haiku is', 'at three'], ['what is a haiku', 'at three'], ['tell me a joke', 'tomorrow'], ['remind me to call Anna at 5 pm', 'at six'], [ZH, '法国的首都是哪里'], [ZH, '明天天气怎么样']]) assert.equal(await last(...said), 'MODEL', said.join(' > '));
  assert.match(await last(whole, 'never mind'), /^OK/); assert.match(await last(ZH, '算了'), /^好/);
  assert.equal(await last(whole, 'what time is it in Paris'), await last('what time is it in Paris'));
  // a long row of numbers is read as fast as anything else
  const from = performance.now();
  for (const said of [[ANNA, '12 '.repeat(19) + 'x'], [ANNA, '12 '.repeat(120) + 'x'], [ZH, '1'.repeat(58) + '好'], [ZH, '11月'.repeat(19) + '好'], [ZH, '1'.repeat(390) + '好'], [ZH, '后天'.repeat(150) + '好'], [ZH, '半个'.repeat(150) + '好']]) await last(...said);
  assert.ok(performance.now() - from < 10_000, `${Math.round(performance.now() - from)} ms`);
  // Reset forgets what waited
  await last(whole, 'tonight'); assert.equal(await last('at eight'), 'MODEL');
});

test('a correction after a reminder that was not set is about that reminder, and a timer that runs is left alone', async () => {
  const BREAD = 'set a 20 minute bread timer', PILLS = 'remind me at ten to take pills', bread = 'bread 1200';
  assert.match(await last(BREAD, PILLS), /AM or/); assert.deepEqual(running, [bread]);
  for (const [said, at] of [['no, at nine', '21:00'], ['no, nine', '21:00'], ['make it nine', '21:00'], ['no, at 9:15', '21:15'], ['sorry, I meant at quarter to nine', '20:45'], ['pm', '22:00']]) {
    assert.equal(await last(BREAD, PILLS, said), `timer take pills at ${at}`, said); assert.deepEqual(running, [bread, 'take pills (reminder)'], said);
  }
  for (const said of [[PILLS, 'no, at ten'], ['remind me to take pills', 'no, at ten']]) { assert.match(await last(BREAD, ...said), /AM or/, said.join(' > ')); assert.deepEqual(running, [bread], said.join(' > ')); }
  assert.match(await last(BREAD, 'remind me next week to pay the rent', 'no, at ten'), /^Which day/); assert.deepEqual(running, [bread]);
  assert.match(await last(BREAD, 'remind me next week to pay the rent', 'at ten', 'monday'), /10:00 Pay the rent$/);
  for (const [said, at] of [['不对，九点', '21:00'], ['不对，晚上九点', '21:00'], ['下午', '22:00']]) {
    assert.equal(await last('定一个20分钟的面包计时器', '十点提醒我吃药', said), `timer 吃药 at ${at}`, said); assert.deepEqual(running, ['面包 1200', '吃药 (reminder)'], said);
  }
  // straight after the timer: a time of day is no length, and a length still is one
  assert.match(await last(BREAD, 'no, at ten'), /^Nothing was changed/); assert.deepEqual(running, [bread]);
  for (const said of ['make it ten', 'no, ten', 'no, ten minutes']) { await last(BREAD, said); assert.deepEqual(running, ['bread 600'], said); }
  // the timer by its name is the timer; and one that was set is not set twice
  await last(BREAD, PILLS, 'make the bread timer nine minutes'); assert.deepEqual(running, ['bread 540']);
  assert.equal(await last('remind me at 5 pm to call Anna', 'at six'), 'MODEL'); assert.equal(running.length, 1);
});

/** Typed on the computer, where a reminder for today is saved too. '<yes>' presses the button of its card. The last answer. */
async function typed(...said) {
  await w.post('reset', {}); let got;
  for (const text of said) {
    if (text === '<yes>') await w.post('do/reminders-yes', { id: got.tool.id }, { from: 'computer', headers: { 'Content-Type': 'application/json' } });
    else got = await w.ask(text, { from: 'computer', query: `zone=${encodeURIComponent(HERE)}` });
  }
  return got;
}
test('a reminder that stands on its card, or was saved, is moved: there are never two', async () => {
  for (const [first, ...rest] of [['remind me at three pm to call Anna', 'no, at four', 'make it four'], ['下午三点提醒我给安娜打电话', '不对，四点']]) for (const said of rest) for (const yes of [['<yes>'], []]) {
    const got = await typed(first, ...yes, said), what = `${first} ${yes} ${said}: ${JSON.stringify(got)}`;
    assert.equal(got.tool?.kind, 'reminders', what); assert.match(got.tool.text, /16:00/, what);
    if (yes.length) assert.match(got.tool.text, /(?:Instead of|代替|取代|替换|换掉)[^\n]*15:00/, what);
    if (yes.length) await w.post('do/reminders-yes', { id: got.tool.id }, { from: 'computer', headers: { 'Content-Type': 'application/json' } });
    const all = JSON.stringify(await typed('what reminders do I have'));
    assert.ok(!all.includes('15:00'), all);
    const gone = await typed('cancel all my reminders'); if (gone.tool) await w.post('do/reminders-yes', { id: gone.tool.id }, { from: 'computer', headers: { 'Content-Type': 'application/json' } });
  }
});

test('"no, at four" moves a reminder also while a timer runs, a misheard time is not lost, and "around three" is a time', async () => {
  const BREAD = 'set a 20 minute bread timer', four = await last('remind me tomorrow at four pm to call Anna');
  for (const said of ['no, at four', 'sorry, at four', 'actually, at four']) {
    assert.equal(await last(BREAD, 'remind me tomorrow at three pm to call Anna', said), four, said); assert.deepEqual(running, ['bread 1200'], said);
  }
  for (const said of ['at tree', 'at free', 'around three', 'at about three']) assert.equal(await last(ANNA, said), 'timer call Anna at 15:00', said);
  assert.equal(await last(ANNA, 'in about ten minutes'), 'timer call Anna 600');
  assert.match(await last(ANNA, 'at too'), /^When/); assert.equal(await last(ANNA, 'at too', 'at two'), 'timer call Anna at 14:00');
  // typed on the computer: the one that runs in the page is moved there, with no second one beside it
  for (const said of ['no, four', 'no, at four pm']) { const { tool } = await typed(ANNA, 'at three pm', said); assert.equal(tool?.kind, 'timer', said); assert.equal(tool.clock, 960, said); assert.equal(tool.instead?.[0]?.label, 'call Anna', said); }
});

test('the same words said later, after something else, are not about that reminder', async () => {
  assert.equal(await last(ANNA, 'tonight', 'what is the capital of France', 'tonight', 'at eight'), 'MODEL'); assert.deepEqual(running, []);
  await last(ANNA, 'ten minutes', 'what is the capital of France', 'ten minutes', 'no, twenty'); assert.deepEqual(running, ['call Anna 600', ' 1200']);
});

test('a day alone keeps the hour that was said', async () => {
  const TEN = 'remind me at ten to call Anna', at = (time) => last(`${ANNA} ${time}`);
  for (const [said, whole] of [['tomorrow', 'tomorrow at ten am'], ['friday', 'on friday at ten am'], ['tomorrow morning', 'tomorrow at ten am'], ['in two days', 'in two days at ten am'], ['on friday evening', 'on friday at ten pm'], ['no, tomorrow at nine', 'tomorrow at nine'], ['tonight', 'at ten pm'], ['in two hours', 'in two hours']]) assert.equal(await last(TEN, said), await at(whole), said);
  assert.equal(await last('remind me at ten am to call Anna', 'tomorrow'), await at('tomorrow at ten am'));
  for (const [said, whole] of [['明天', '明天上午十点'], ['周五', '周五上午十点'], ['后天', '后天上午十点'], ['明天早上', '明天上午十点']]) assert.equal(await last('十点提醒我给安娜打电话', said), await last(`${whole}${ZH}`), said);
});

test('"no, Friday" after an answered "When?" puts the reminder right, and one of next week stays in next week', async () => {
  assert.equal(await last(ANNA, 'on thursday at nine', 'no, Friday'), await last(`${ANNA} on friday at nine`));
  assert.equal(await last(ANNA, 'in ten minutes', 'no, twenty'), 'timer call Anna 1200'); assert.deepEqual(running, ['call Anna 1200']);
  const RENT = 'remind me next week to pay the rent';
  assert.equal(await last(RENT, 'friday at nine', 'no, thursday'), await last(RENT, 'thursday at nine'));
});

test('an English reminder with a Chinese name in it is answered in English, or in Chinese', async () => {
  const MUM = 'remind me to call 妈妈';
  for (const time of ['tomorrow at nine', 'at 3pm', 'in ten minutes']) { const whole = await last(`${MUM} ${time}`); assert.match(whole, /妈妈/, time); assert.equal(await last(MUM, time), whole, time); }
  assert.equal(await last(MUM, '下午三点'), 'timer call 妈妈 at 15:00');
});

test('"cancel it" after "When?" is about the reminder, and a timer that runs is left alone', async () => {
  const BREAD = 'set a 20 minute bread timer';
  for (const said of [[ANNA, 'cancel it'], ['remind me at ten to call Anna', 'cancel it'], [ANNA, 'forget it']]) { assert.match(await last(BREAD, ...said), /No reminder was set|^OK/, said.join(' > ')); assert.deepEqual(running, ['bread 1200'], said.join(' > ')); }
  assert.match(await last(BREAD, ZH, '取消它'), /没有设置提醒/); assert.deepEqual(running, ['bread 1200']);
  await last(BREAD, ANNA, 'cancel the bread timer'); assert.deepEqual(running, []);
  await last(BREAD, 'cancel it'); assert.deepEqual(running, []);
});
