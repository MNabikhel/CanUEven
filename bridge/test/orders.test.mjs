// Plain orders: who takes a sentence. An order that CanUEven can carry out must never reach the AI, which would
// answer "done!" although nothing happened; a question that only sounds like one must stay an ordinary question.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { convert } from './make-traditional.mjs';
import { fakeCalendar } from './fixtures/connect-servers.mjs';
import { nextTime } from '../features/hours.mjs';
import { clockAnswer, timerRequest } from '../features/timers.mjs';
import connect, { askedMoment, calendarRequest } from '../features/connect.mjs';
import { makeTools } from '../glasses/index.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-orders-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const dirs = { bare: path.join(root, 'bare'), calendar: path.join(root, 'calendar'), notes: path.join(root, 'notes') };
for (const d of Object.values(dirs)) fs.mkdirSync(d);
fs.writeFileSync(path.join(dirs.notes, 'remembered.json'), JSON.stringify({ on: true, items: [] }));
await connectorsFor(dirs.calendar).addExample();

const APPS = [{ id: 'a1', name: 'Push-Up Counter', included: false }, { id: 'b2', name: 'Next Up', included: true }];
/** Where it is said. bare: nothing connected, notes off, nothing on the display. app: an own app is open. making: an app is being
 *  built and the display shows it; away: it is being built, and something else is on the display. */
const WHERE = {
  bare: {}, calendar: { dir: 'calendar' }, notes: { dir: 'notes' }, app: { current: 'a1' },
  making: { job: true, about: { kind: 'builder', id: 'j1' } }, away: { job: true }, steps: { dir: 'calendar', about: { kind: 'steps', title: 'Pancakes', steps: ['Mix.', 'Cook.'], at: 1 } },
};
const makerFor = ({ current = '', job = false }) => ({
  answering: () => '', current: () => ({ id: current, open: Boolean(current) }), names: () => APPS, look() {}, passed() {},
  jobs: () => (job ? [{ id: 'j1', name: 'Water', request: 'Water', state: 'building' }] : []), job: () => null, news: () => ({ state: job ? 'building' : 'gone' }),
});
async function who(text, where) {
  const w = WHERE[where], zh = /[\u3400-\u9fff]/u.test(text), folder = dirs[w.dir ?? 'bare'];
  let ctx; const got = await featureFor(text, ctx = { later: () => ctx, text, zh, lang: zh ? 'zh' : 'en', typed: true, folder, appsFolder: path.join(root, 'apps'), script: (t) => t, about: w.about ?? null, cfg: { workIq: false }, maker: makerFor(w) });
  // the steps on the display take every question about them: for the rest of CanUEven that is an ordinary one
  return !got || got.asked.do === 'ask' ? '' : `${got.feature.name}:${got.asked.kind ? `${got.asked.kind}.` : ''}${got.asked.do}`;
}
const TIMER = 'basics:timer.', BUILD = 'builder:build', OFFER = 'builder:offer', CHANGE = 'builder:change', DELETE = 'builder:delete', STOP = 'builder:stop';

const ORDERS = {
  bare: [
    ['stop', 'talk:leave'], ['never mind', 'talk:leave'],
    // a wish for an app that does not say "make me an app"
    ['An app that counts my push-ups', BUILD], ['an app to track my water', BUILD], ['make something to track my water', BUILD], ['build me something that reminds me to drink', BUILD], ['create something that lists my books', BUILD],
    ['一个记录俯卧撑的应用', BUILD], ['做个东西帮我记喝水', BUILD], ['做个东西提醒我喝水', BUILD],
    // most likely one: asked first
    ['Build me a habit tracker', OFFER], ['make a water counter', OFFER], ['create a tip calculator', OFFER], ['make me a meal planner', OFFER], ['build a badminton scoreboard', OFFER], ['Can you make me a mood logger?', OFFER], ['build me a dinner picker', OFFER],
    ['做一个喝水记录器', OFFER], ['做一个每天早上和晚上都要用的喝水习惯记录器', OFFER], ['做个计数器', OFFER], ['弄一个小费计算器', OFFER], ['做一个羽毛球记分板', OFFER], ['做一个工作看板', OFFER],
    ['Delete this app', 'builder:which'], ['删掉这个应用', 'builder:which'],
    // reminders, for a time of day
    ['Remind me at 3 pm to call home', `${TIMER}clock`], ['Remind me at three to call home', `${TIMER}clock`], ['remind me at 15:30', `${TIMER}clock`], ['Remind me at free to call home.', `${TIMER}clock`], ['Remind me of the 11pm to call home.', `${TIMER}clock`], ['Remind me at noon to eat', `${TIMER}clock`], ['remind me to call Ann at half past five', `${TIMER}clock`],
    ['下午三点提醒我打电话回家', `${TIMER}clock`], ['三点提醒我打电话回家', `${TIMER}clock`], ['提醒我三点半开会', `${TIMER}clock`],
    ['remind me tomorrow to call Sam', 'reminders:set'], ['Remind me on Friday to pay the rent', 'reminders:set'], ['明天提醒我给妈妈打电话', 'reminders:set'],
    ['Wake me at 7', `${TIMER}wake`], ['wake me up at half past six', `${TIMER}wake`], ['Tomorrow at 7 wake me', `${TIMER}wake`], ['七点叫我起床', `${TIMER}wake`], ['叫醒我', `${TIMER}wake`], ['Set an alarm for 7 am', `${TIMER}alarm`],
    ['Remind me to call home', `${TIMER}when`], ['remind me', `${TIMER}when`], ['Remind me when I get home to feed the cat', `${TIMER}when`], ['提醒我打电话', `${TIMER}when`], ['remind me in ten minutes to stir', `${TIMER}start`],
    // notes, while they are switched off
    ['Take a note, buy ink', 'kept:keep'], ['make a note: buy ink', 'kept:keep'], ['New note: buy ink', 'kept:keep'], ['note that the key is with Ann', 'kept:keep'], ['take a note', 'kept:empty'], ['记一下，买墨水', 'kept:keep'], ['记一下', 'kept:empty'],
    ['remind me that the bins go out on Tuesday', 'kept:keep'],
    // the calendar, while none is connected
    ['am I free at 3', 'connect:none'], ['What is my day like', 'connect:none'], ['我三点有空吗', 'connect:none'], ['Connect my calendar', 'connect:link'], ['connect Todoist', 'connect:link'], ['连接我的日历', 'connect:link'],
    ['stop building the app', 'builder:idle'],
    // and what is next, from one's own reminders and timers
    ['What is coming up?', 'connect:next'], ['接下来有什么', 'connect:next'],
    // as people really say it: without the comma, with a word before or after
    ['I need you to remind me at three to call home', `${TIMER}clock`], ['remind me again at three', `${TIMER}clock`], ['Remind me of the meeting at 3 pm', `${TIMER}clock`], ['remind me at 1530 to call home', `${TIMER}clock`], ["don't forget to remind me at three to call", `${TIMER}clock`], ['new reminder at 3 pm', `${TIMER}clock`], ['remind me at 9 or 10 to call', `${TIMER}when`], ['reminder at 3 to call home', `${TIMER}clock`], ['set a timer until 5 pm', `${TIMER}clock`], ['中午提醒我吃饭', `${TIMER}clock`], ['零点提醒我关灯', `${TIMER}clock`], ['15点30分提醒我开会', `${TIMER}clock`], ['记得三点提醒我打电话', `${TIMER}clock`], ['别忘了三点提醒我打电话', `${TIMER}clock`], ['设个三点的提醒', `${TIMER}clock`], ['设置提醒三点打电话', `${TIMER}clock`], ['Remind me on the 5th to pay the rent', 'reminders:set'], ['remind me on March 3rd to pay', 'reminders:set'], ['remind me of the meeting tomorrow', 'reminders:set'], ['remind me if it rains to take an umbrella', `${TIMER}when`], ['remind me when the washing is done', `${TIMER}when`], ['in the evening remind me to call Ann', `${TIMER}when`], ['半夜提醒我关窗', `${TIMER}when`], ['set an alarm', `${TIMER}alarm`], ['设个闹钟', `${TIMER}alarm`], ['remind me again in ten minutes', `${TIMER}start`], ['take a note buy ink', 'kept:keep'], ['new note buy ink', 'kept:keep'], ['note down buy ink', 'kept:keep'], ['take a note please', 'kept:empty'], ['take a note for me', 'kept:empty'], ['note to self', 'kept:empty'], ['how do I connect my calendar', 'connect:link'], ['怎么连接我的日历', 'connect:link'], ['am I free from 3 to 4', 'connect:none'], ['make something to list my books', OFFER], ['remind me at 3 and at 5 to drink', `${TIMER}several`],
  ],
  calendar: [
    ['What is my day like', 'connect:day'], ['what is on today', 'connect:day'], ["What's on this week?", 'connect:day'], ['what is on next week', 'connect:day'], ['show my day', 'connect:day'], ['今天忙吗', 'connect:day'], ['what is next', 'connect:next'], ["What's next?", 'connect:next'], ['接下来有什么', 'connect:next'],
    ['am I free at 3', 'connect:free'], ['Am I free tomorrow at half past two?', 'connect:free'], ['am I busy now', 'connect:free'], ['我三点有空吗', 'connect:free'], ['明天下午三点有空吗', 'connect:free'], ['link my calendar', 'connect:link'],
    ['am I free', 'connect:free'], ['am I free from 3 to 4', 'connect:free'], ['am I free at 3 for a call', 'connect:free'], ['三点到四点有空吗', 'connect:free'], ['三点到四点我有空吗', 'connect:free'], ['我下午有空吗', 'connect:day'], ['whats next', 'connect:next'],
  ],
  notes: [['New note: buy ink', 'kept:keep'], ['Take a note', 'kept:empty'], ['make a note, buy ink', 'kept:keep'], ['记一下，买墨水', 'kept:keep']],
  app: [
    ['Delete this app', DELETE], ['remove this app', DELETE], ['get rid of this app', DELETE], ['uninstall the app', DELETE], ['delete it', DELETE], ['删掉这个应用', DELETE], ['删除这个应用', DELETE], ['把它删掉', DELETE],
    ['I want it to go up to ten', CHANGE], ["I'd like it to show the date", CHANGE], ['start at 20', CHANGE], ['count down instead', CHANGE], ['reset it every morning', CHANGE], ['bigger numbers', CHANGE], ['fewer lines', CHANGE], ['smaller text', CHANGE],
    ['我想让它倒着数', CHANGE], ['从20开始', CHANGE], ['改成倒数', CHANGE], ['每天早上清零', CHANGE], ['数字大一点', CHANGE], ['change this: bigger numbers', CHANGE], ['改一下：数字大一点', CHANGE], ['Get rid of the title', CHANGE], ['add a tracker for water', CHANGE],
    ['I want it to stop at ten', CHANGE], ['start counting at 20', CHANGE], ['start at five', CHANGE], ['change this: delete this app', DELETE], ['这个应用删掉', DELETE], ['不要这个应用了', DELETE],
  ],
  steps: [['what is next', 'steps:go']],
  // nothing on the display to stop: a short OK, not an answer of the AI
  away: ['stop', 'never mind', 'cancel', '停'].map((said) => [said, 'talk:leave']),
  making: [['stop', STOP], ['never mind', STOP], ['stop it', STOP], ['cancel', STOP], ['停', STOP], ['算了', STOP], ['stop building the app', STOP], ['stop please', STOP], ['please stop', STOP], ['ok stop', STOP], ['stop now', STOP], ['stop making it', STOP], ['停吧', STOP], ['不要做了', STOP], ['别制作了', STOP]],
  away: [['stop building the app', STOP], ['cancel the app', STOP], ['stop changing the app', STOP], ['停止制作', STOP], ['stop building the water app', STOP], ['停止修改', STOP]],
};
const ORDINARY = {
  bare: [
    'how do I build a tracker', 'how do I build an app', 'What is a habit tracker?', 'make a list of habit trackers', 'build a calculator into a spreadsheet formula?', 'what app counts push-ups', 'an app that I liked was called Clue', 'make something to eat', 'make something that rhymes with orange', 'build me a bigger vocabulary', 'make a stopwatch',
    'an app that everyone uses is WhatsApp', 'an app for that', 'make something to show at the fair', 'make something to remind people of peace', '一个好用的应用', '一个很老的应用',
    'which tracker is best', '计数器是什么', '怎么做一个记分板', '做个蛋糕', '应用是什么意思',
    'Get rid of the title', 'how do I delete an app', 'remove red wine from a carpet', 'delete it', 'start at 20', 'bigger numbers', 'I want it to rain', 'count down instead', 'how do I stop building muscle', '从20开始', '数字大一点', '删掉它',
    'remind me why the sky is blue', 'remind me who wrote Hamlet', 'remind me of the plot of Hamlet', 'what does remind me mean', 'who wakes me up at 7', 'What happened at noon', 'at 3 pm what time is it in Paris', 'remind me when Mozart was born', 'remind me when is Easter', 'remind me if we have milk', 'when I was a boy my mother would remind me to pray', '提醒我为什么天是蓝的', '提醒我什么是量子',
    'Make notes for my talk', 'write a note to my boss', 'make a note for my boss', 'make a note card', 'write a note thanking Ann', 'What is a note', '写一封信给老板', 'take notes',
    'what is on today', "what's on this week", 'what is next in the recipe', 'What is on TV today', 'am I free to go', 'how do calendars connect to phones', 'connect the dots', '今天有什么新闻',
  ],
  calendar: ['what is next in the recipe', 'what is on TV today', "what's on TV this week", "what's on this week at the cinema", 'What is next for Europe?', 'is Ann free at 3', 'am I free to leave the country', '今天有什么新闻', '他三点有空吗'],
  notes: ['Make notes for my talk', 'write a note to my boss', 'What is a note'],
  app: ['why does it start at 20', 'what is bigger than a whale', 'I want to go to Paris', 'turn the lights down in the living room', 'more about whales', 'how do I count down in French', '从上海到北京多远', '客厅的灯亮一点', 'write a poem instead', 'say it in French instead', 'change it, please', '别删这个应用', 'What does delete mean'],
  steps: ['what is on today', '接下来有什么'],
  away: ['stop building muscle'],
};

test('every plain order goes to what can carry it out, in English and in both ways of writing Chinese', async () => {
  const wrong = [];
  for (const [where, rows] of Object.entries(ORDERS)) for (const [said, want] of rows) for (const text of new Set([said, convert(said)])) {
    const got = await who(text, where); if (got !== want) wrong.push(`${where}: "${text}" went to ${got || 'the AI'}, not to ${want}`);
  }
  assert.deepEqual(wrong, []);
});
test('what only sounds like an order stays an ordinary question', async () => {
  const wrong = [];
  for (const [where, all] of Object.entries(ORDINARY)) for (const said of all) for (const text of new Set([said, convert(said)])) {
    const got = await who(text, where); if (got) wrong.push(`${where}: "${text}" went to ${got}`);
  }
  assert.deepEqual(wrong, []);
  for (const [text, want] of [['make a timer for 5 minutes', 'timer.start'], ['make a shopping list', 'list.make'], ['make a quiz about birds', 'quiz.make']]) assert.equal(await who(text, 'bare'), `basics:${want}`, text);
});

test('no sentence that begins with "remind me" to do something, or "wake me", is left to the AI', async () => {
  for (const said of ['remind me', 'Remind me later', 'remind me to', 'remind me about the milk', 'Remind me every day to stretch', 'remind me at 25 o clock to run', 'remind me before the meeting to print it', 'Remind me when it is dark to close the window', 'wake me', 'Wake me when we land', 'wake me up please', 'Please remind me to breathe', '提醒我', '提醒我喝水', '到时候提醒我', '叫醒我吧']) {
    for (const where of ['bare', 'calendar', 'notes', 'app']) assert.match(await who(said, where), /^(?:basics|kept|connect|reminders):/, `${where}: ${said}`);
  }
});

const at = (iso) => Date.parse(iso);
test('three o\'clock is the next time the clock shows it, on the clock of the phone', () => {
  const next = (h, m, half, iso, zone = 'UTC', day = '') => { const got = nextTime({ h, m, half, day }, { zone, now: at(iso) }); return got.at ? new Date(got.at).toISOString().slice(0, 16) : got.passed ? 'passed' : 'far'; };
  assert.equal(next(3, 0, 'pm', '2026-12-22T12:50:00Z'), '2026-12-22T15:00');
  assert.equal(next(3, 0, '', '2026-12-22T12:50:00Z'), '2026-12-22T15:00'); assert.equal(next(3, 0, '', '2026-12-22T15:00:20Z'), '2026-12-23T15:00', 'nobody said which three, and the next one is at night (test/talk.test.mjs)');
  assert.equal(next(12, 0, 'exact', '2026-12-22T23:59:00Z'), 'far', '11:59 at night to noon: 12 hours and a minute'); assert.equal(next(12, 0, 'exact', '2026-12-23T00:00:30Z'), '2026-12-23T12:00', 'and a little later it is near enough');
  assert.equal(next(15, 1, 'exact', '2026-12-22T03:00:00Z'), 'far', '12 hours and one minute'); assert.equal(next(15, 0, 'exact', '2026-12-22T03:00:00Z'), '2026-12-22T15:00', 'just 12 hours');
  // Berlin goes from 2:00 to 3:00 on 28 March 2027 (01:00 UTC), and from 3:00 back to 2:00 on 31 October
  assert.equal(next(7, 0, 'am', '2027-03-27T23:30:00Z', 'Europe/Berlin'), '2027-03-28T05:00'); assert.equal(next(7, 0, 'am', '2027-10-30T21:30:00Z', 'Europe/Berlin'), '2027-10-31T06:00');
  assert.equal(next(3, 0, 'pm', '2026-12-22T17:00:00Z', 'America/New_York'), '2026-12-22T20:00', 'the phone is in New York, wherever the computer stands'); assert.equal(next(3, 0, 'pm', '2026-12-22T05:00:00Z', 'Asia/Shanghai'), '2026-12-22T07:00');
  assert.equal(next(3, 0, 'pm', '2026-12-22T16:00:00Z', 'UTC', 'today'), 'passed');
});

const ctxOf = (more = {}) => ({ zh: false, lang: 'en', zone: 'UTC', hour12: true, folder: dirs.bare, script: (t) => t, cfg: { workIq: false }, ...more });
test('a reminder says when it is, and what cannot be done is said in plain words', () => {
  const now = at('2026-12-22T12:50:00Z'), say = (text, more) => clockAnswer(timerRequest(text), ctxOf(more), now);
  const r = say('Remind me at 3 pm to call home'); assert.match(r.reply, /3:00 PM/); assert.deepEqual([r.tool.kind, r.tool.do, r.tool.seconds, r.tool.at, r.tool.label, r.tool.clock], ['timer', 'start', 7800, now + 7800000, 'call home', 900]);
  assert.match(say('下午三点提醒我打电话回家', { zh: true, lang: 'zh', hour12: false }).reply, /15:00/);
  assert.match(say('remind me tomorrow to call Sam').reply, /^That is too far ahead for a reminder here: it is lost when CanUEven closes\.$/);
  assert.match(say('remind me tomorrow to call Sam', { folder: dirs.calendar }).reply, /too far ahead[^]*\nSay: add call Sam to my to-do list\.$/, 'a list that is connected keeps it');
  assert.match(say('明天提醒我给Sam打电话', { zh: true, lang: 'zh', folder: dirs.calendar }).reply, /超过 12 小时的提醒这里设不了[^]*待办清单/);
  assert.match(say('Wake me at 7').reply, /make no sound, so they can't wake you\. Use an alarm on your phone/); assert.match(say('七点叫我起床', { zh: true }).reply, /没有声音，叫不醒你/);
  for (const text of ['Wake me at 7', 'remind me tomorrow to call Sam']) assert.equal(say(text).tool, undefined, `${text}: nothing starts`);
});

test('on the glasses a reminder shows its hour, says once when it works, and is up on time', () => {
  let t = at('2026-12-22T12:50:00Z'); const drawn = [], tools = makeTools({ draw: (s) => drawn.push(s), say() {}, home() {}, now: () => t, voice: () => true });
  const text = () => { const s = drawn.at(-1); return s.words ? [s.words].flat().join('\n') : [s].flat().join('\n'); };
  const clock = (ms) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
  tools.take({ kind: 'timer', do: 'start', seconds: 7800, at: t + 7800000, clock: clock(t + 7800000), label: 'call home', lang: 'en' });
  assert.match(text(), /^Call home\n/); assert.match(text(), /in 2 h 10\n/); assert.match(text(), /Works while CanUEven is open on the phone\./);
  tools.up(); assert.match(text(), /in 2 h 11/, 'a minute more');
  t += 7860 * 1000; tools.tick(); assert.match(text(), /^█+  Time's up  █+\n\nCall home\n\d{1,2}:\d\d\b[^]*Tap: stop {3}Up: \+1 min$/);
  assert.match(text(), new RegExp(`\n\\d{1,2}:${String(new Date(t).getMinutes()).padStart(2, '0')}\\b`), 'the minute it is now: in some zones half an hour off');
  t += 700; tools.tap();
  tools.take({ kind: 'timer', do: 'start', seconds: 600, at: t + 600000, clock: clock(t + 600000), label: 'stir', lang: 'zh' });
  assert.match(text(), /还有10分钟/); assert.doesNotMatch(text(), /才会提醒/, 'said once');
  tools.close();
  // the computer thinks that summer time still holds: the phone's own clock decides
  tools.take({ kind: 'timer', do: 'start', seconds: 3600, at: t + 3600000, clock: (clock(t + 3600000) + 60) % 1440, label: 'late', lang: 'en' }); assert.match(text(), /in 2 h/);
});

test('free at three: during, between, back to back, a whole day, and after the last one', async (t) => {
  const d = path.join(root, 'free'); fs.mkdirSync(d);
  const day = new Date(Date.now() + 86400000), on = (more = 0) => { const x = new Date(day.getFullYear(), day.getMonth(), day.getDate() + more); return `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`; };
  const timed = [['Team lunch', '1200', '1330'], ['Dentist', '1600', '1645'], ['Review', '1645', '1730']].map(([n, a, b], i) => `BEGIN:VEVENT\nUID:${i}\nDTSTART:${on()}T${a}00\nDTEND:${on()}T${b}00\nSUMMARY:${n}\nEND:VEVENT\n`).join('');
  const s = await fakeCalendar(() => [200, { 'Content-Type': 'text/calendar' }, `BEGIN:VCALENDAR\nVERSION:2.0\n${timed}BEGIN:VEVENT\nUID:9\nDTSTART;VALUE=DATE:${on()}\nDTEND;VALUE=DATE:${on(1)}\nSUMMARY:Ann's birthday\nEND:VEVENT\nEND:VCALENDAR\n`]);
  t.after(() => s.close());
  await connectorsFor(d).addCalendar({ address: s.address });
  const say = async (text, more = {}) => { const ctx = ctxOf({ folder: d, encrypted: true, zone: '', ...more }); return (await connect.run(await connect.match(text, ctx), ctx)).reply; };
  assert.match(await say('am I free tomorrow at 3'), /\nYes\. Free until 4:00 PM, then Dentist\.\nAll day: Ann's birthday$/, 'between, and a whole day does not make busy');
  assert.match(await say('am I free tomorrow at 1'), /\nNo\. Team lunch until 1:30 PM\./, 'during');
  assert.match(await say('am I free tomorrow at 4 pm'), /No\. Dentist until 4:45 PM, then Review until 5:30 PM\./, 'back to back');
  assert.match(await say('am I free tomorrow at half past five in the afternoon'), /Yes\. Nothing after that/, 'the last one is just over');
  assert.match(await say('明天下午三点有空吗', { zh: true, hour12: false }), /有空。16:00之前没有安排，之后是Dentist。/); assert.match(await say('明天下午一点有空吗', { zh: true, hour12: false }), /没空。Team lunch（到13:30）。/);
  assert.match(await say('am I free tomorrow from 3 to 4'), /Yes\. Free until 4:00 PM/); assert.match(await say('am I free tomorrow from 3 to 5'), /No\. Dentist until 4:45 PM/, 'free at three, but not until five'); assert.match(await say('明天下午三点到五点有空吗', { zh: true, hour12: false }), /没空。Dentist（到16:45）。/);
  const two = new Date(2026, 11, 22, 14).getTime(), hour = (text) => { const x = new Date(askedMoment(calendarRequest(text), two)); return [x.getDate(), x.getHours()]; };
  assert.deepEqual([hour('am I free at 3'), hour('am I free at 1'), hour('am I free at 9 am'), hour('am I free tonight at 8'), hour('am I free at 8 today')], [[22, 15], [23, 13], [23, 9], [22, 20], [22, 20]], 'the next one that comes, and nobody means three in the night');
});

test('the offer on the display: a tap builds once, a second quick tap opens no microphone, and a double tap asks the AI, also without a connection', async () => {
  let t = 1000000, answer = {}; const drawn = [], posts = [], asked = [], settle = () => new Promise((done) => setTimeout(done, 5));
  const tools = makeTools({ draw: (s) => drawn.push([s].flat().join('\n')), now: () => t, get: async () => ({ state: 'building', step: 'writing', request: 'a habit tracker' }), post: async (name, body) => { posts.push(name); if (answer instanceof Error) throw answer; return answer; }, ask: (text) => { asked.push(text); tools.away(); } });
  const offer = () => tools.take({ kind: 'builder', do: 'offer', ticket: 'a', wish: 'a habit tracker', ask: 'Build me a habit tracker', lang: 'en' });
  offer(); assert.match(drawn.at(-1), /^Build this as an app\?[^]*Tap: build it {3}Double tap: just answer$/);
  assert.equal(tools.tap(), true); await settle(); assert.deepEqual(posts, [], 'a tap this soon was for what was there before');
  t += 1000; answer = { id: 'j1' }; tools.tap(); tools.tap(); await settle(); assert.deepEqual(posts, ['builder-start'], 'two taps, one app');
  assert.match(drawn.at(-1), /Tap: stop {3}Double tap: hide$/); assert.equal(tools.tap(), true, 'still the tap for the offer'); assert.doesNotMatch(drawn.at(-1), /Stop building/);
  t += 20000; tools.tick(); assert.match(drawn.at(-1), /Tap: stop {3}Double tap: hide$/, 'the way to stop stays'); tools.close();
  offer(); answer = { ok: true }; tools.close(); await settle(); assert.deepEqual(asked, ['Build me a habit tracker']);
  offer(); answer = new Error('No connection.'); tools.close(); await settle(); assert.equal(asked.length, 2, 'the question is asked all the same, and says what is wrong');
  offer(); answer = { late: true }; tools.close(); await settle(); assert.equal(asked.length, 2); assert.match(drawn.at(-1), /^That was too long ago\. Say it once more\./);
});

// A person who does not speak: two taps stop a build, never one.
test('a build is stopped by touch: a tap asks, a swipe goes on, the second tap stops, a double tap only hides', async () => {
  let t = 1000000; const drawn = [], posts = [], settle = () => new Promise((done) => setTimeout(done, 5));
  const tools = makeTools({ draw: (s) => drawn.push([s].flat().join('\n')), now: () => t, sure: async () => true, get: async () => ({ state: 'building', step: 'writing' }), post: async (name, body) => { posts.push([name, body]); return {}; } });
  const open = async () => { tools.take({ kind: 'builder', do: 'watch', id: 'j1', lang: 'en' }); await settle(); };
  await open(); tools.tap();
  assert.match(drawn.at(-1), /^Stop building this app\?\n\nTap: yes {3}Swipe: go on$/);
  tools.tap(); await settle(); assert.deepEqual(posts, [], 'a second tap at once is not a yes');
  tools.down(); assert.match(drawn.at(-1), /Tap: stop/, 'a swipe goes on'); 
  tools.tap(); t += 1000; tools.close(); await settle(); assert.deepEqual(posts, [], 'a double tap hides, the build goes on');
  await open(); tools.tap(); t += 1000; tools.tap(); await settle();
  assert.deepEqual(posts, [['builder-stop', { id: 'j1' }]]); assert.equal(drawn.at(-1), 'Stopped. No app is built.');
});

test('a stop that comes a moment after the app was finished says so, and how to take it back', async () => {
  let t = 1000000; const drawn = [], settle = () => new Promise((done) => setTimeout(done, 5));
  for (const [change, line] of [[false, 'To drop it, say “delete this app”.'], [true, 'To take it back, say “undo that”.']]) {
    const tools = makeTools({ draw: (s) => drawn.push([s].flat().join('\n')), now: () => t, sure: async () => true, get: async () => ({ state: 'building', step: 'writing' }), post: async () => ({ ok: true, finished: true, id: 'j1', name: 'Water Count', change }) });
    tools.take({ kind: 'builder', do: 'watch', id: 'j1', lang: 'en' }); await settle(); t += 1000; tools.tap(); t += 1000; tools.tap(); await settle();
    const said = drawn.at(-1).replace(/\n+/g, ' ');
    assert.ok(said.startsWith('It was already finished.') && said.includes('Water Count') && said.includes('Tap: open'), said);
    assert.ok(said.replace(/\s+/g, ' ').includes(line), said); assert.doesNotMatch(said, /No app is built/);
  }
});
