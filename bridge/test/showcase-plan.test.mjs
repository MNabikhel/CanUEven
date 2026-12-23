// Four of the apps that come with CanUEven, for the working day: Time Plan (two-hour-plan), My Week, Speaking Time (fair-talk) and Work Time (work-bars).
// Each has its own part below, in brackets of its own. (What holds for all apps: showcase.test.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { tryApp } from '../glassapps/trial.mjs';
import { open, aboutOf, codeOf, clocksOf, open as openApp } from './fixtures/glassapp.mjs';
import { under } from '../glassapps/screen.mjs';
import { exampleDriver } from '../connectors/example.mjs';
import { eventsAnswer } from '../connectors/events.mjs';

// ----
// Time Plan (glassapps/included/two-hour-plan): what it understands, how it shares the two hours, what happens when a
// block ends, and that an old plan never looks like one of today.
{
const ID = 'two-hour-plan', at = (h, m = 0, d = 22) => new Date(2026, 11, d, h, m), { inside } = open(ID, { inside: ['understand'] });
const heard = (said) => inside.understand(said).map((x) => x.title + (x.said ? ` ${x.said}` : '')).join(' | ');
const clock = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const blocks = (a) => a.kept.plan.blocks.map((b) => `${b.title} ${b.min}`).join(' | ');
const told = (a) => a.reminders.map((r) => `${clock(r.when)} ${r.text}`);
const texts = (a) => a.screen.shapes.filter((s) => s.text);
/** The largest words on the display, and what stands under them in the ring. */
const hero = (a) => { const unit = texts(a).find((s) => s.at[0] === 108 && s.at[1] === 172)?.text; return texts(a).reduce((big, s) => (s.size > big.size ? s : big)).text + (!unit ? '' : unit === 'min' ? ' min left' : ` ${unit}`); };
const painted = (a) => texts(a).map((s) => s.text).join(' ');
async function planned(said, more = {}) { const a = open(ID, { says: [said], at: at(17), ...more }); await a.start(); await a.tap(); return a; }
async function running(said, more) { const a = await planned(said, more); await a.tap(); return a; }

test('it hears what to do, with and without commas and minutes', () => {
  for (const [said, want] of [
    ['write the report, answer mails and call Sam', 'Write the report | Answer mails | Call Sam'], ['Write the report, answer mails, and call Sam.', 'Write the report | Answer mails | Call Sam'], ['write the report answer mails call Sam', 'Write the report | Answer mails | Call Sam'],
    ['email 20 minutes, then a walk', 'Email 20 | Walk'], ['email 20 minutes walk 30 minutes', 'Email 20 | Walk 30'], ['20 minutes email 30 minutes walk', 'Email 20 | Walk 30'], ['email, 20 minutes, walk, 30 minutes.', 'Email 20 | Walk 30'], ['email 20, walk 30, read chapter 5', 'Email 20 | Walk 30 | Read chapter 5'],
    ['I want to spend twenty minutes on email and half an hour on the report, then lunch.', 'Email 20 | The report 30 | Lunch'], ['In the next two hours I want to write the report for an hour and a half, and then take a break.', 'Write the report 90 | Take a break'],
    ['write the report for a hundred minutes and call Sam for twenty-five minutes', 'Write the report 100 | Call Sam 25'], ['Report 1 hour 15 minutes. Break 5 minutes. Slides.', 'Report 75 | Break 5 | Slides'], ['report, mails, call Sam, 20 minutes each', 'Report 20 | Mails 20 | Call Sam 20'], ['slides 45 to 50 minutes, reading 20-30 minutes', 'Slides 50 | Reading 30'],
    ['First email next walk next prepare next week', 'Email | Walk | Prepare next week'], ['read ten pages and practise the piano for a quarter of an hour', 'Read ten pages | Practise the piano 15'], ['um, okay', ''], ['20 minutes', ''],
  ]) assert.equal(heard(said), want, said);
});
test('one thing or two: what stands after "and" decides', () => {
  for (const one of ['Write the report and the summary', 'Call mum and dad', 'Call Sam and ask him about the invoice', 'Read and answer mails', 'Clean the kitchen and the bathroom', 'Write the mail and send it to Priya', 'Buy milk, bread and eggs', 'Help Anna write the letter', 'Prepare the project review meeting', 'Do the laundry and the dishes']) assert.equal(heard(one), one);
  for (const [said, want] of [['clean the kitchen and take out the trash', 'Clean the kitchen | Take out the trash'], ['email and a walk', 'Email | Walk'], ['report, email and gym', 'Report | Email | Gym'], ['relax and call Sam', 'Relax | Call Sam'], ['buy milk, bread and eggs, then cook dinner', 'Buy milk, bread and eggs | Cook dinner']]) assert.equal(heard(said), want);
});
test('it hears Mandarin, Simplified and Traditional', () => {
  for (const [said, want] of [
    ['先写报告，然后回邮件，再给小李打电话', '写报告 | 回邮件 | 给小李打电话'], ['写报告回邮件给小李打电话散步', '写报告 | 回邮件 | 给小李打电话 | 散步'], ['写报告 回邮件 散步', '写报告 | 回邮件 | 散步'], ['写报告和总结', '写报告和总结'], ['写报告和回邮件', '写报告 | 回邮件'],
    ['邮件二十分钟，然后散步', '邮件 20 | 散步'], ['花二十分钟回邮件用半小时写报告', '回邮件 20 | 写报告 30'], ['写报告一个半小时回邮件20分钟', '写报告 90 | 回邮件 20'], ['接下来两个小时我想写报告，散步三十分钟左右，最后休息一刻钟', '写报告 | 散步 30 | 休息 15'], ['写报告、回邮件、散步，每个二十分钟', '写报告 20 | 回邮件 20 | 散步 20'],
    ['一个小时二十分钟写报告', '写报告 80'], ['和妈妈打电话半小时，陪孩子写作业', '和妈妈打电话 30 | 陪孩子写作业'], ['给妈妈和爸爸打电话，买牛奶和面包', '给妈妈和爸爸打电话 | 买牛奶和面包'], ['寫報告四十分鐘，回郵件，買花', '寫報告 40 | 回郵件 | 買花'], ['嗯', ''],
  ]) assert.equal(heard(said), want, said);
});

test('closed while it runs: the first screen says what is on now, block after block, until the last one is over', async () => {
  const a = await planned('write the report 25 minutes, then a walk 30 minutes', { hour12: true }); assert.equal(a.home, null, 'only planned'); await a.tap(); a.wait(1);
  assert.equal(a.home.text, 'Write the report until 5:25 PM'); a.wait(25); assert.equal(a.home.text, 'Walk until 5:55 PM'); a.wait(30); assert.equal(a.home, null);
  const zh = await running('写报告二十五分钟，然后散步', { lang: 'zh', hour12: true }); assert.match(zh.home.text, /^写报告，到.*5:25/);
  const off = await running('write the report'); await off.down(); for (let i = 0; i < 9 && !/Start over/i.test(off.screen.bottom); i++) await off.down(); await off.tap(); assert.equal(off.home, null, 'the plan is gone, and so is its line');
});
test('said minutes are kept, the others share what is left, and too much is said honestly', async () => {
  for (const [said, want, words] of [
    ['report, mails, call Sam', 'Report 40 | Mails 40 | Call Sam 40', /Your next two hours/], ['email 20 minutes, walk, reading, slides', 'Email 20 | Walk 35 | Reading 35 | Slides 30', /Your next two hours/],
    ['email 20 minutes, walk 30 minutes', 'Email 20 | Walk 30', /1 h 10 free at the end/], ['email 90 minutes, walk 60 minutes', 'Email 90 | Walk 60', /2 h 30 in all: 30 min more than two hours/], ['email 2 hours, a walk', 'Email 120 | Walk 5', /2 h 05 in all: 5 min more/],
  ]) { const a = await planned(said); assert.equal(blocks(a), want); assert.match(painted(a), words); assert.deepEqual(told(a), [], 'nothing runs before the start'); }
});
test('the first screen asks, says how, and what time it is', async () => {
  for (const [lang, ask, tap] of [['en', /What do you want to do\?/, 'Tap: talk'], ['zh', /想做什么/, '轻点：说话'], ['zh-Hant', /想做什麼/, '輕點：說話']]) { const a = open(ID, { lang, at: at(17) }); await a.start(); assert.match(painted(a), ask); assert.match(painted(a), /17:00/); assert.match(painted(a), /Like: |比如：/); assert.equal(a.screen.bottom, tap); }
});
test('while it runs the time left is the largest, and the end of each block brings the next at once', async () => {
  const a = await running('write the report, answer mails and call Sam');
  assert.equal(hero(a), '40 min left'); assert.match(painted(a), /Write the report .*until 17:40 then Answer mails/);
  assert.deepEqual(told(a), ['17:40 Now: Answer mails, 40 min', '18:20 Now: Call Sam, 40 min', '19:00 Time is up: that was your last block']);
  await a.wait(39.5); assert.equal(hero(a), '1 min left');
  await a.wait(0.5); assert.equal(hero(a), 'Answer mails'); assert.match(painted(a), /Answer mails 40 min, until 18:20/);
  await a.wait(2); assert.equal(hero(a), '38 min left');
  await a.wait(50); assert.equal(hero(a), '28 min left'); assert.match(painted(a), /Call Sam .*the last block/);
  await a.wait(28.1); assert.equal(hero(a), 'Time is up'); assert.equal(a.screen.bottom, 'Tap: new plan   Up: back');
  await a.say('email'); assert.equal(blocks(a), 'Email 120');
});
test('done early, five minutes more, and back again: the rest moves along, and so do the reminders', async () => {
  const a = await running('report 30 minutes, mails, call Sam');
  await a.wait(10); await a.up(); assert.equal(hero(a), '25 min left'); assert.equal(blocks(a), 'Report 35 | Mails 45 | Call Sam 40');
  await a.wait(5); await a.tap(); assert.equal(hero(a), 'Mails'); assert.equal(blocks(a), 'Report 15 | Mails 55 | Call Sam 50');
  assert.deepEqual(told(a), ['18:10 Now: Call Sam, 50 min', '19:00 Time is up: that was your last block']);
  await a.up(); assert.equal(hero(a), '20 min left'); assert.equal(blocks(a), 'Report 35 | Mails 45 | Call Sam 40', 'done by mistake: as it was');
  await a.wait(20); assert.equal(hero(a), 'Mails'); await a.up(); assert.equal(hero(a), '5 min left'); assert.equal(told(a)[0], '17:40 Now: Mails, 40 min');
  await a.tap(); await a.tap(); await a.tap(); assert.equal(hero(a), 'All done'); assert.match(painted(a), /Free until 19:00/); assert.deepEqual(told(a), []);
  await a.up(); assert.equal(hero(a), '1 h 25 left'); assert.equal(told(a).length, 1);
});
test('a wrong block is taken off by saying so, before the start and while it runs', async () => {
  const a = await planned('report, the summary, call Sam'); await more(a, 'skip the summary'); assert.match(a.hints.at(-1), /or "skip the walk"/); assert.equal(blocks(a), 'Report 60 | Call Sam 60');
  await a.tap(); assert.equal(hero(a), '1 h left');
  await a.wait(10); await more(a, 'skip the report'); assert.equal(blocks(a), 'Call Sam 110', 'the one of now: the next begins'); assert.deepEqual(told(a), ['19:00 Time is up: that was your last block']);
  await more(a, 'skip call Sam'); assert.match(painted(a), /What do you want to do/); assert.deepEqual(told(a), [], 'dropped: no reminder is left');
  await a.up(); assert.match(painted(a), /Call Sam/); assert.equal(a.screen.bottom, 'Tap: start   Swipe: change');
});
test('a tap in the list takes nothing off: before the start it brings a block to the front, and while it runs it begins now', async () => {
  const sum = (a) => a.kept.plan.blocks.reduce((n, b) => n + b.min, 0), names = (a) => a.kept.plan.blocks.map((b) => b.title).join(' | '), a = await planned('report 50 minutes, mails, call Sam 20 minutes, a walk'), had = sum(a);
  await a.down(); assert.equal(a.screen.bottom, 'Swipe: move', 'it is the first already'); await a.tap(); await a.many('down', 2); assert.equal(a.screen.bottom, 'Tap: do this first   Swipe: move'); await a.many('tap', 2); assert.equal(blocks(a), 'Call Sam 20 | Report 50 | Mails 25 | Walk 25'); assert.match(a.screen.text, /> Call Sam/);
  await a.up(); await a.tap(); assert.equal(hero(a), '20 min left'); await a.tap(); assert.equal(hero(a), '20 min left', 'the second press of a double one is no "done"');
  await a.wait(5); await a.down(); assert.match(painted(a), /Until 19:00/); assert.match(painted(a), /15 min left/); assert.doesNotMatch(JSON.stringify(a.screen.shapes), /cross/); await a.down(); assert.equal(a.screen.bottom, 'Tap: go on   Swipe: change'); await a.tap(); assert.equal(hero(a), '15 min left'); assert.equal(sum(a), had);
  await a.down(); await a.many('down', 3); assert.equal(a.screen.bottom, 'Tap: do this now   Swipe: move'); assert.match(a.screen.text, /> Mails, 25 min/); await a.tap(); await a.tap();
  assert.equal(hero(a), '25 min left'); assert.match(painted(a), /Mails until 17:30 then Call Sam/); assert.equal(blocks(a), 'Call Sam 5 | Mails 25 | Call Sam 15 | Report 50 | Walk 25'); assert.equal(sum(a), had); assert.deepEqual(told(a).map((x) => x.slice(0, 15)), ['17:30 Now: Call', '17:45 Now: Repo', '18:35 Now: Walk', '19:00 Time is u']);
  await a.wait(0.5); await a.down(); await a.many('down', 2); assert.match(a.screen.text, /> Call Sam, 15 min/); await a.tap(); assert.equal(hero(a), '15 min left'); assert.equal(blocks(a), 'Call Sam 20 | Mails 25 | Report 50 | Walk 25', 'taken back: in one piece again'); assert.equal(sum(a), had);
  await a.wait(3); await a.down(); await a.many('down', 2); await a.tap(); const b = open(ID, { kept: structuredClone(a.kept), at: at(22) }); await b.start(); await b.up(); assert.equal(names(b), 'Mails | Call Sam | Report | Walk', 'offered again: each once'); assert.deepEqual(b.kept.plan.blocks.map((x) => x.said), [0, 20, 50, 0]);
  const zh = await running('写报告，回邮件，散步', { lang: 'zh' }); await zh.wait(5); await zh.down(); assert.match(painted(zh), /到19:00/); assert.match(painted(zh), /剩35分钟/); await zh.many('down', 2); assert.equal(zh.screen.bottom, '轻点：现在做这个   滑动：移动');
});
test('say more: something new is added, and new minutes for a known one count', async () => {
  const a = await planned('report, a walk');
  for (const [said, want] of [['walk 40 minutes', 'Report 80 | Walk 40'], ['call Sam', 'Report 40 | Walk 40 | Call Sam 40']]) { await a.up(); await a.up(); assert.equal(a.screen.bottom, 'Tap: talk   Swipe: move'); await a.say(said); assert.equal(blocks(a), want); }
  await a.tap(); await a.wait(10); await a.down(); await a.up(); await a.up(); await a.say('lunch 20 minutes'); assert.equal(blocks(a), 'Report 40 | Walk 40 | Call Sam 20 | Lunch 20'); assert.equal(told(a).length, 4);
  await a.up(); await a.up(); await a.say('one, two, three, four, five, six, seven, eight'); assert.match(painted(a), /8 blocks are the most/); assert.equal(a.kept.plan.blocks.length, 8); assert.equal(told(a).length, 8);
});
test('nothing heard, no activity, or no microphone: it says what to do and keeps what was there', async () => {
  const a = open(ID, { at: at(17), says: [''] }); await a.start(); await a.tap(); assert.match(painted(a), /I heard nothing\. Tap to try again/);
  await a.say('20 minutes'); assert.match(painted(a), /I heard no activity/); await a.say('report, mails'); const was = blocks(a);
  await a.up(); await a.up(); await a.say(''); assert.match(painted(a), /I heard nothing/); assert.equal(blocks(a), was);
  const code = codeOf(ID), broken = await tryApp({ code, about: aboutOf(ID), steps: [{ say: 'report, mails' }, 'tap', 'up', 'up', ...Array(61).fill('tap')], answers: { listen: '' } });
  assert.equal(broken.error, '', 'the box refuses to listen after sixty times'); assert.match(broken.screens.at(-1).words, /did not work\. Tap to try again/); assert.match(JSON.stringify(broken.screens.at(-1).shapes), /Report.*Mails/);
});
test('opened again: a running plan goes on, an old one is put aside and offered', async () => {
  const a = await running('report, mails, call Sam'), again = async (when) => { const b = open(ID, { kept: structuredClone(a.kept), at: when }); await b.start(); return b; };
  let b = await again(at(17, 50)); assert.equal(hero(b), '30 min left'); assert.equal(told(b).length, 2, 'its reminders are set again');
  b = await again(at(19, 10)); assert.equal(hero(b), 'Time is up');
  b = await again(at(22)); assert.match(painted(b), /What do you want to do\? Your last plan ended at 19:00\./); assert.doesNotMatch(painted(b), /Report|left/); assert.equal(b.screen.bottom, 'Tap: talk   Up: last plan again');
  b = await again(at(17, 10, 23)); assert.match(painted(b), /on another day/); await b.up(); assert.match(painted(b), /Report.*17:10 19:10/); assert.deepEqual(told(b), []); await b.tap(); assert.equal(hero(b), '40 min left');
  const c = await planned('report, mails'); const d = open(ID, { kept: c.kept, at: at(20) }); await d.start(); assert.match(painted(d), /was not started/);
});
test('over midnight, and when the clock changes', async () => {
  const a = await running('report, mails, call Sam', { at: at(23, 10) }); await a.down(); assert.match(painted(a), /23:10 1:10/); await a.tap(); await a.wait(60); assert.equal(hero(a), '20 min left'); assert.match(painted(a), /until 0:30/);
  // the hour that is left out in Berlin, 28 March 2027: two hours stay two hours
  const back = clocksOf('Europe/Berlin');
  try { const b = await running('report, mails', { at: new Date(2027, 2, 28, 1, 30) }); assert.match(painted(b), /until 3:30/); await b.down(); assert.match(painted(b), /1:30 4:30/); await b.tap(); await b.wait(59); assert.equal(hero(b), '1 min left'); await b.wait(3); assert.equal(hero(b), '58 min left'); }
  finally { back(); }
});
test('any touch in any order: every touch that is offered changes the picture, and nothing runs over', async () => {
  let seed = 5; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const said = ['write the report, answer mails and call Sam', 'email 90 minutes, walk 60 minutes', 'walk 40 minutes', `${'a very long name of a thing nobody owns '.repeat(5)}, five`, 'a, b, c, d, e, f, g, h, i, j, k', 'call Sam 1 minute, break 2 minutes, email 3 minutes', '', '20 minutes', '写报告九十分钟，散步一个小时，看书，休息', '看书十分钟，准备下个季度的财务部门全体会议要用的演示文稿和所有的讲稿'];
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const a = open(ID, { lang, at: at(17), says: Array.from({ length: 700 }, () => said[random(said.length)]) }); await a.start();
    for (let i = 0; i < 700; i += 1) {
      await a.wait(0.02);                                                    // no double press: that one is checked above
      const what = random(12), touch = what < 4 ? 'tap' : what < 7 ? 'down' : what < 10 ? 'up' : '', before = JSON.stringify(a.screen), keys = a.screen.bottom, n = a.drawn.length;
      if (!touch) { await a.wait([0.02, 1, 3, 17, 45, 200, 1500][random(7)]); continue; }
      const offered = { tap: /Tap|轻点|輕點/, up: /Up|Swipe|上滑|滑动|滑動/, down: /Down|Swipe|下滑|滑动|滑動/ }[touch].test(keys); await a[touch]();
      if (offered && touch !== 'tap') assert.notEqual(JSON.stringify(a.screen), before, `${lang} ${touch}: ${keys}`);
      if (offered) assert.ok(a.drawn.length > n);
      const plan = a.kept.plan; if (plan?.begin) plan.blocks.slice(1).forEach((b, k) => assert.ok(b.from >= plan.blocks[k].from + plan.blocks[k].min * 60000, 'no block begins before the one ahead of it is over'));
    }
  }
});
test('it stays still between two minutes, and runs in the real box in three languages', async () => {
  const a = await running('report, mails'), n = a.drawn.length; await a.many('tick', 50); assert.ok(a.drawn.length - n <= 1, 'one picture a minute');
  assert.ok(codeOf(ID).length < 47000);                                  // the box takes 60,000; the numbers all apps for work share are 5,000 of them
  for (const [lang, said] of [['en', 'write the report, answer mails and call Sam'], ['zh', '写报告，回邮件，再给小李打电话'], ['zh-Hant', '寫報告，回郵件，再給小李打電話']]) {
    const r = await tryApp({ code: codeOf(ID), about: aboutOf(ID), lang, steps: [{ say: said }, 'tap', 'down', 'down', 'tap', 'up', 'up', 'tap', { wait: 3000 }, 'up', 'tap', 'up', 'down', 'down', 'up', 'up', 'tap', 'up', 'tap', 'tap', 'tap'], answers: { listen: '' } });
    assert.deepEqual([r.error, r.warnings], ['', []], lang); assert.ok(r.screens.length > 12 && r.screens.every((s) => s.shapes && s.pages === 1));
  }
});

// ---- what a fresh reviewer found
test('only what is bought makes a list, and never across a full stop', () => {
  for (const [said, want] of [
    ['email, report, lunch', 'Email | Report | Lunch'], ['Email. Report. Slides.', 'Email | Report | Slides'], ['call Sam, report, lunch', 'Call Sam | Report | Lunch'], ['order lunch, budget, slides', 'Order lunch | Budget | Slides'], ['pack, report', 'Pack | Report'],
    ['Buy milk. Report. Slides.', 'Buy milk | Report | Slides'], ['buy milk, then the report', 'Buy milk | The report'], ['buy milk, bread and eggs, call Sam', 'Buy milk, bread and eggs | Call Sam'],
  ]) assert.equal(heard(said), want, said);
});
test('a comma parts two things to do, and keeps together what only says more about one', () => {
  for (const [said, want] of [
    ['Buy milk, report', 'Buy milk | Report'], ['buy milk, haircut, slides', 'Buy milk | Haircut | Slides'], ['get a new badge, budget and slides', 'Get a new badge | Budget | Slides'], ['buy stamps, taxes, and call Sam', 'Buy stamps | Taxes | Call Sam'], ['call Sam, my report', 'Call Sam | My report'], ['buy a gift, the report 30 minutes', 'Buy a gift | The report 30'],
    ['买牛奶，报告', '买牛奶 | 报告'], ['买牛奶，报告和预算', '买牛奶 | 报告和预算'], ['给小李打电话，周报', '给小李打电话 | 周报'], ['买花，理发，写报告', '买花 | 理发 | 写报告'],
  ]) assert.equal(heard(said), want, said);
  for (const [said, want = said] of [
    ['Report on milk'], ['Write the report, the long one'], ['Call Sam, my brother'], ['a quick, easy walk', 'Quick, easy walk'], ['Write a short, clear summary'], ['Lunch with Priya, my boss'], ['Buy milk, bread and eggs'], ['Buy coffee, tea and sugar'], ['write the report, the long one, 40 minutes', 'Write the report, the long one 40'],
    ['写牛奶的报告'], ['写报告，长的那份'], ['给小李打电话，我弟弟'], ['买牛奶、面包和鸡蛋', '买牛奶，面包和鸡蛋'], ['寫報告，長的那份'],
  ]) assert.equal(heard(said), want, said);
});
test('more ways to say minutes, and no words left over in the names', () => {
  for (const [said, want] of [
    ['email 20 and walk 30', 'Email 20 | Walk 30'], ['email 20 and walk 30 minutes', 'Email 20 | Walk 30'], ['write code 45, read chapters 5 and 6', 'Write code 45 | Read chapters 5 and 6'], ['写代码45，休息15', '写代码 45 | 休息 15'], ['写代码45 休息15', '写代码 45 | 休息 15'], ['写代码四十五，看第20章', '写代码 45 | 看第20章'],
    ['1 hour 30 report', 'Report 90'], ['1h30 report', 'Report 90'], ['report 1h30, an hour thirty of slides', 'Report 90 | Slides 90'], ['1 hour 30 pages', '30 pages 60'],
    ['do the deck in 45 minutes', 'Do the deck 45'], ['next: the deck', 'The deck'], ['Report: 30 minutes', 'Report 30'], ['写报告一个小时，剩下的时间看邮件', '写报告 60 | 看邮件'], ['剩下的时间看邮件', '看邮件'],
  ]) assert.equal(heard(said), want, said);
});
/** Opens the list and says something at "Say more". */
async function more(a, said) { if (!/Start|Go on|开始|继续/.test(painted(a))) await a.down(); for (let i = 0; i < 12 && !/talk|说话/.test(a.screen.bottom); i += 1) await a.up(); return a.say(said); }
test('a correction changes or takes off the block, and is no new one', async () => {
  for (const [said, want] of [
    ['make the walk 40 minutes', 'Write the report 80 | Walk 40'], ['change walk to 40 minutes', 'Write the report 80 | Walk 40'], ['change the walk to forty', 'Write the report 80 | Walk 40'], ['walk only 10 minutes', 'Write the report 110 | Walk 10'], ['the report only 30 minutes', 'Write the report 30 | Walk 90'],
    ['remove the walk', 'Write the report 120'], ['take the walk off', 'Write the report 120'], ['no walk', 'Write the report 120'], ['no walk, email', 'Write the report 60 | Email 60'], ['no swimming', 'Write the report 40 | Walk 40 | No swimming 40'],
    ...['cancel', 'Never mind.', 'stop', '算了', '取消'].map((x) => [x, 'Write the report 60 | Walk 60']), ['cancel the gym contract', 'Write the report 40 | Walk 40 | Cancel the gym contract 40'], ['make lunch 20 minutes', 'Write the report 50 | Walk 50 | Make lunch 20'],
  ]) { const a = await planned('write the report, a walk'); await more(a, said); assert.equal(blocks(a), want, said); }
  for (const [said, want] of [['散步改成四十分钟', '写报告 80 | 散步 40'], ['把散步改成40分钟', '写报告 80 | 散步 40'], ['散步只要十分钟', '写报告 110 | 散步 10'], ['不要散步', '写报告 120'], ['把散步去掉', '写报告 120'], ['算了', '写报告 60 | 散步 60']]) { const a = await planned('写报告，散步', { lang: 'zh' }); await more(a, said); assert.equal(blocks(a), want, said); }
  const a = await running('write the report, a walk'); await a.wait(10); await more(a, 'remove the report'); assert.equal(blocks(a), 'Walk 110', 'the one of now'); assert.equal(told(a).length, 1);
  const b = await planned('no email, the report'); assert.equal(blocks(b), 'No email 60 | The report 60', 'nothing there has that name: it is seen, and can be taken off');
  const c = open(ID, { at: at(17), says: ['never mind'] }); await c.start(); await c.tap(); assert.equal(c.kept.plan?.blocks.length ?? 0, 0);
});
test('the frame stays on its block when another block begins', async () => {
  const a = await running('tea 10 minutes, email, call Sam, slides'); await a.wait(9.5); await a.down(); await a.down(); await a.down(); await a.down();
  const framed = () => texts(a).filter((s) => s.bold && s.size === 20 && !/min/.test(s.text)).map((s) => s.text).join(); assert.equal(framed(), 'Call Sam');
  await a.wait(0.8); assert.equal(framed(), 'Call Sam'); await a.tap(); assert.deepEqual(a.kept.plan.blocks.map((b) => b.title), ['Tea', 'Call Sam', 'Email', 'Slides']);
});
test('the clock is put back: the plan goes on with the time it had left', async () => {
  const a = await running('report, mails, call Sam'); await a.wait(20);                                     // 17:20, and the clock goes back to 16:50
  const b = open(ID, { kept: structuredClone(a.kept), at: at(16, 30) }); await b.start();                   // kept last at 17:00
  assert.equal(hero(b), '40 min left'); assert.deepEqual(told(b).map((x) => x.slice(0, 5)), ['17:10', '17:50', '18:30']);
  await b.wait(20); await b.wait(-30); assert.equal(hero(b), '20 min left', 'while it is open too'); assert.deepEqual(told(b).map((x) => x.slice(0, 5)), ['16:40', '17:20', '18:00']); assert.match(painted(b), /until 16:40/);
  const c = await running('report'); await c.wait(200); assert.match(painted(c), /ended at 19:00/); assert.deepEqual(c.kept.plan.last.ended, +at(19)); const d = open(ID, { kept: c.kept, at: at(16, 50) }); await d.start(); assert.doesNotMatch(painted(d), /19:00|today|another day/);
});
test('a "done" that comes just after a block ended by itself was meant for that block', async () => {
  const a = await running('report, mails, call Sam'); await a.wait(40); assert.equal(hero(a), 'Mails'); assert.equal(a.screen.bottom, 'Up: back   Down: plan');
  await a.tap(); assert.equal(hero(a), 'Mails'); assert.equal(blocks(a), 'Report 40 | Mails 40 | Call Sam 40');
  await a.wait(0.06); assert.equal(a.screen.bottom, 'Tap: done   Up: back   Down: plan'); await a.wait(1); await a.tap(); assert.equal(hero(a), 'Call Sam'); await a.tap(); assert.equal(hero(a), 'All done', 'after a tap the next tap counts at once');
  const b = await running('report'); await b.wait(120); assert.equal(b.screen.bottom, 'Up: back'); await b.say('email'); assert.equal(hero(b), 'Time is up'); await b.wait(0.06); assert.equal(b.screen.bottom, 'Tap: new plan   Up: back');
});
test('many changes in a short time: the reminders are set again as soon as the box allows it', async () => {
  const eight = Array.from({ length: 8 }, (_, i) => `${'bcdefghj'[i]} 14 minutes`).join(', '), steps = [{ say: eight }, 'tap', 'tap', ...Array(60).fill('up')];
  const run = async (more) => { const r = await tryApp({ code: codeOf(ID), about: aboutOf(ID), steps: [...steps, ...more] }); assert.equal(r.error, ''); return { ...r, calls: r.calls.filter((c) => c.op === 'remind') }; };
  const now = await run([]); assert.ok(now.calls.length < 300); assert.ok(now.calls.slice(now.calls.findLastIndex((c) => c.none)).filter((c) => c.at).length === 8, 'never called off without new ones');
  const later = await run([{ wait: 10 * 60000 }, { wait: 5 * 60000 }, 'tick']), plan = later.kept.plan, set = later.calls.slice(later.calls.findLastIndex((c) => c.none)).filter((c) => c.at).map((c) => c.at);
  assert.deepEqual(set, plan.blocks.map((b) => b.from + b.min * 60000), 'those of the plan as it is now'); assert.ok(later.calls.length - now.calls.length <= 9, 'once is enough');
});

// ---- the second look: what was said is never lost without being seen
test('what only sounds like a correction or like minutes stays a thing to do', async () => {
  for (const [said, want] of [
    ['report, notes, lunch', 'Report | Notes | Lunch'], ['Norwegian lesson, November budget, noon walk', 'Norwegian lesson | November budget | Noon walk'], ["don't forget to call mum", "Don't forget to call mum"], ['meeting from 9 to 10, report', 'Meeting from 9 to 10 | Report'],
    ['report from 5 to 6 and lunch', 'Report from 5 to 6 | Lunch'], ['dentist between 9 and 10', 'Dentist between 9 and 10'], ['slides for July 15', 'Slides for July 15'], ['read the rest of the book', 'Read the rest of the book'], ['要点整理，就业报告，看剩下的邮件', '要点整理 | 就业报告 | 看剩下的邮件'],
  ]) assert.equal(heard(said), want, said);
  for (const said of ['report, notes, lunch', 'Norwegian lesson', "don't forget to call mum", 'cancel the walk with Priya', 'remove the walk and the wallpaper', 'make a report 20 minutes', 'read the report 20 minutes']) {
    const a = await planned('write the report, a walk'); await more(a, said); assert.match(blocks(a), /^Write the report \d+ \| Walk \d+ \| /, said); assert.equal(a.kept.plan.blocks.length, 2 + said.split(',').length, said);
  }
  const a = await planned('write the report, a walk'); await more(a, 'notes 10 minutes'); assert.equal(blocks(a), 'Write the report 55 | Walk 55 | Notes 10');
});
test('more, shorter, instead, two at once, and start over', async () => {
  for (const [said, want] of [
    ['walk 10 minutes more', 'Write the report 90 | Walk 30'], ['make the walk 10 minutes shorter', 'Write the report 110 | Walk 10'], ['the walk 40 minutes instead', 'Write the report 80 | Walk 40'], ['add 10 minutes to the walk', 'Write the report 90 | Walk 30'], ['ten more minutes for the walk', 'Write the report 90 | Walk 30'],
    ['take 5 minutes off the walk', 'Write the report 105 | Walk 15'], ['extend the walk by 20 minutes', 'Write the report 80 | Walk 40'], ['Add 10 minutes to the walk, email', 'Write the report 45 | Walk 30 | Email 45'], ['walk 30 minutes shorter', 'Write the report 119 | Walk 1'],
  ]) { const a = await planned('write the report, a walk 20 minutes'); await more(a, said); assert.equal(blocks(a), want, said); }
  for (const [said, want] of [['散步加十分钟', '写报告 90 | 散步 30'], ['散步再加10分钟', '写报告 90 | 散步 30'], ['散步少十分钟', '写报告 110 | 散步 10'], ['不散步了', '写报告 120']]) { const a = await planned('写报告，散步二十分钟', { lang: 'zh' }); await more(a, said); assert.equal(blocks(a), want, said); }
  const a = await planned('write the report, a walk, email'); await more(a, 'remove the walk and the report'); assert.equal(blocks(a), 'Email 120');
  for (const said of ['start over', 'Start over.', '重来']) { const b = await running('report, a walk'); await more(b, said); assert.match(painted(b), /What do you want to do/); assert.deepEqual(told(b), []); assert.equal(b.screen.bottom, 'Tap: talk   Up: last plan again'); }
});
test('more of a block that is over is one new block of just those minutes', async () => {
  const before = 'Walk 20 | Write the report 100';
  for (const [first, said, want, lang] of [
    ...['walk 10 minutes more', 'walk ten more minutes', 'walk 10 minutes longer', 'extend the walk by 10 minutes', 'add 10 minutes to the walk', 'ten more minutes for the walk'].map((s) => ['a walk 20 minutes, write the report', s, `${before} | Walk 10`]),
    ['a walk 20 minutes, write the report', 'walk 10 minutes more, email', `${before} | Walk 10 | Email 5`],
    ...['散步加十分钟', '散步再加10分钟', '散步延长十分钟'].map((s) => ['散步二十分钟，写报告', s, '散步 20 | 写报告 100 | 散步 10', 'zh']),
  ]) { const a = await running(first, { lang }); await a.wait(25); await more(a, said); assert.equal(blocks(a), want, said); }
});
test('one correction may name several blocks, in the words people use', async () => {
  const plan = 'Email 20 | Walk 50 | Write the report 50';
  for (const [said, want] of [
    ['change email to 30 and walk to 10', 'Email 30 | Walk 10 | Write the report 80'], ['remove the walk, the report', 'Email 20'], ['Can you remove the walk, please?', 'Email 20 | Write the report 100'], ['remove the walk please', 'Email 20 | Write the report 100'], ['no walk and no email', 'Write the report 120'], ['remove the walk and add lunch', 'Email 20 | Write the report 50 | Lunch 50'],
    ['make the walk 10 minutes longer and the report 10 minutes shorter', 'Email 20 | Walk 60 | Write the report 40'], ['make the walk 10 longer and the report 10 shorter', 'Email 20 | Walk 60 | Write the report 40'], ['add 5 minutes to email and 10 to the walk', 'Email 25 | Walk 60 | Write the report 35'],
    ['take the walk and the report off', 'Email 20'], ['report 30 minutes', 'Email 20 | Walk 70 | Write the report 30'], ['the report 30 minutes', 'Email 20 | Walk 70 | Write the report 30'], ['walk 20 minutes, report 40 minutes', 'Email 20 | Walk 20 | Write the report 40'], ['walk for an hour and a half', 'Email 20 | Walk 90 | Write the report 10'],
    ['make the walk 10', 'Email 20 | Walk 10 | Write the report 90'], ['cut the walk to 10 minutes', 'Email 20 | Walk 10 | Write the report 90'], ['skip the walk and call Sam', 'Email 20 | Write the report 50 | Call Sam 50'], ['another 10 minutes for the walk', 'Email 20 | Walk 60 | Write the report 40'], ['drop the report', 'Email 20 | Walk 100'], ['cancel the report', 'Email 20 | Walk 100'],
    ['add lunch', `Email 20 | Walk 35 | Write the report 35 | Lunch 30`], ['add 10 minutes for lunch', 'Email 20 | Walk 45 | Write the report 45 | Lunch 10'], ['remove the wallpaper and the walk', 'Email 20 | Walk 25 | Write the report 25 | Remove the wallpaper 25 | The walk 25'], ['skip the walk, write the report', 'Email 20 | Write the report 50 | Write the report 50'], ['the report by 5', 'Email 20 | Walk 35 | Write the report 35 | The report by 5 30'], ['add a 10 minute walk', 'Email 20 | Walk 45 | Write the report 45 | Walk 10'], ['remove the walk and add lunch, 20 minutes', 'Email 20 | Write the report 80 | Lunch 20'],
    ['remove the walk, the wallpaper', 'Email 20 | Write the report 50 | The wallpaper 50'],
  ]) { const a = await planned('email 20 minutes, a walk, write the report'); assert.equal(blocks(a), plan); await more(a, said); assert.equal(blocks(a), want, said); }
  for (const said of ['remove email, the walk and the report', 'no email, no walk, no report']) { const a = await planned('email 20 minutes, a walk, write the report'); await more(a, said); assert.match(painted(a), /What do you want to do/, said); }
  for (const [said, want] of [
    ['报告三十分钟', '回邮件 20 | 散步 70 | 写报告 30'], ['散步加到四十分钟', '回邮件 20 | 散步 40 | 写报告 60'], ['把散步减到十分钟', '回邮件 20 | 散步 10 | 写报告 90'], ['散步短十分钟', '回邮件 20 | 散步 40 | 写报告 60'], ['不用散步', '回邮件 20 | 写报告 100'], ['请不要散步', '回邮件 20 | 写报告 100'],
    ['取消散步和报告', '回邮件 20'], ['加午饭', '回邮件 20 | 散步 35 | 写报告 35 | 午饭 30'], ['取消报告和散步', '回邮件 20'], ['把散步和报告去掉', '回邮件 20'], ['把散步去掉，加午饭', '回邮件 20 | 写报告 50 | 午饭 50'], ['加班申请', '回邮件 20 | 散步 35 | 写报告 35 | 加班申请 30'], ['去掉散步，加午饭', '回邮件 20 | 写报告 50 | 午饭 50'],
  ]) { const a = await planned('回邮件二十分钟，散步，写报告', { lang: 'zh' }); await more(a, said); assert.equal(blocks(a), want, said); }
  const b = await planned('回邮件，散步，写报告', { lang: 'zh' }); await more(b, '去掉邮件、散步和报告'); assert.match(painted(b), /想做什么/);
  assert.equal(heard('to do list, next steps'), 'To do list | Next steps');
});
for (const [name, lang, first, cases] of [
  ['minutes in front of a thing are its own', 'en', 'lunch 30 minutes, a meeting 40 minutes', [['lunch 10 minutes longer, 20 minutes meeting', 'Lunch 40 | Meeting 20'], ['add 10 minutes to lunch and 5 to the meeting', 'Lunch 40 | Meeting 45']]],
  ['another one is a new block, more minutes are not', 'en', 'lunch 30 minutes, a meeting 40 minutes', [['another meeting 20 minutes', 'Lunch 30 | Meeting 40 | Another meeting 20'], ['add another meeting 20 minutes', 'Lunch 30 | Meeting 40 | Another meeting 20'], ['another 10 minutes for the meeting', 'Lunch 30 | Meeting 50'], ['add another 10 minutes to the meeting', 'Lunch 30 | Meeting 50']]],
  ['two things that are not wanted both go', 'zh', '午饭三十分钟，会议四十分钟，写报告', [['不要午饭和会议', '写报告 120'], ['不要午饭、会议', '写报告 120']]],
  ['one goes and a new one comes', 'en', 'lunch 30 minutes, a meeting 40 minutes', [['remove lunch, then a walk', 'Meeting 40 | Walk 80'], ['remove lunch and then a walk', 'Meeting 40 | Walk 80'], ['remove lunch, guitar', 'Meeting 40 | Guitar 80'], ['no lunch and a walk', 'Meeting 40 | Walk 80'], ['remove lunch, then a meeting', 'Meeting 40 | Meeting 80']]],
]) test(`a correction: ${name}`, async () => { for (const [said, want] of cases) { const a = await planned(first, { lang }); await more(a, said); assert.equal(blocks(a), want, said); } });
test('ordinary sentences of a working day: every thing that is named is in the name of a block', async () => {
  const days = {
    en: [
      'finish the quarterly numbers and send them to Priya: quarterly numbers, Priya', 'standup at ten, then code review, then lunch with Tom: standup, code review, lunch, Tom', 'I need to renew my passport and book a haircut: passport, haircut', 'expenses 15 minutes, onboarding plan, one on one with Lena: expenses, onboarding, Lena',
      'nothing fancy, just the invoices: invoices', 'north office lease, noise complaint, newsletter: north office lease, noise complaint, newsletter', 'review the pull request from Ben and fix the login bug: pull request, Ben, login bug', 'first draft of the speech, first aid course: draft, speech, first aid', 'call the plumber, water the plants, empty the dishwasher: plumber, plants, dishwasher',
      'interview from 2 to 3, write up my notes: interview, notes', 'reply to the landlord, check the contract and scan it: landlord, contract, scan', "um so I'd like to do the budget for about an hour and then maybe some stretching: budget, stretching", 'taxes: taxes', 'will signing, wellness survey, sort the photos: will signing, wellness survey, photos', 'pick up the kids at 4, groceries, dinner: kids, groceries, dinner',
      'prepare questions for the panel, print the badges, meet Anna: questions, panel, badges, Anna', 'test the new printer twenty minutes, order toner and paper: printer, toner, paper', 'next steps for the merger, next quarter forecast: steps, merger, quarter forecast', 'update the website, stop by the bank, drop the parcel at the post office: website, bank, parcel, post office', 'cancel the hotel, change the flight, set up the new laptop: hotel, flight, laptop',
      'read the rest of the audit, only page 12: rest, audit, page 12', 'practise my talk twice, forty minutes: talk', 'make a list for Friday, put the bins out: list, Friday, bins', "don't miss the webinar, no meetings after that: webinar, meetings", 'answer Maria and Jo, bake bread: Maria, Jo, bread', 'physio, pharmacy, phone the school: physio, pharmacy, school', 'work out for half an hour, shower, eat something: work out, shower, eat',
      'get the car washed, tyres, insurance papers: car, tyres, insurance', 'brainstorm names for the product 25 minutes and pick three: brainstorm, product, pick three', 'remove the old posters, shorten the video, add captions: posters, video, captions', 'plan the offsite, talk to finance about it, lunch: offsite, finance, lunch', 'version 12 release notes, room 20 booking: version 12, release notes, room 20',
    ],
    zh: [
      '改简历，投两份工作，然后去健身房: 简历, 工作, 健身房', '整理会议纪要，发给老王: 会议纪要, 老王', '上午先开周会，再改合同: 周会, 合同', '不动产资料，别墅报价: 不动产资料, 别墅报价', '取消酒店，改签机票: 酒店, 机票', '给客户回电话，核对发票十五分钟: 客户, 发票', '备课一个小时，批改作业: 备课, 作业', '去银行，取快递，买菜: 银行, 快递, 菜',
      '想法记录，要点整理: 想法, 要点', '就业辅导，先生的药: 就业辅导, 先生, 药', '最后一稿校对，花店订花: 最后一稿, 花店', '下午三点面试，之前准备问题: 面试, 问题', '修电脑半小时，喝咖啡: 电脑, 咖啡', '看第12章，写读书笔记: 第12章, 读书笔记', '测试新版本，和小陈对需求: 新版本, 小陈, 需求', '接孩子，做晚饭，洗碗: 孩子, 晚饭, 碗',
      '我得把报销单填完，然后睡一会儿: 报销单, 睡', '不要忘记给奶奶打电话: 奶奶', '练琴二十分钟，背单词: 琴, 单词', '写周报和回复评论: 周报, 评论', '再次确认名单，加班申请: 确认名单, 加班申请', '打扫客厅，扔垃圾，浇花: 客厅, 垃圾, 花', '做预算，只看第一季度: 预算, 第一季度', '剪视频四十分钟，加字幕: 视频, 字幕', '准备生日礼物，给小美写卡片: 生日礼物, 小美, 卡片',
      '处理剩下的工单，更新文档: 剩下的工单, 文档', '和医生预约，拿体检报告: 医生, 体检报告', '画海报草图，挑照片: 海报, 照片', '從九點到十點開會，寫提案: 開會, 提案', '訂便當，檢查庫存，倒垃圾: 便當, 庫存, 垃圾', '減少開支的計畫，少數股東名單: 減少開支, 少數股東', '要紧的事，练口语: 要紧的事, 口语',
    ],
  };
  const lost = [];
  for (const lang of ['en', 'zh']) for (const day of days[lang]) {
    const [, said, things] = day.match(/^(.*): (.*)$/);
    for (const later of [false, true]) {                                      // as the first thing said, and at "Say more", where a correction could be heard
      const a = later ? await planned(lang === 'en' ? 'write the report, a walk' : '写报告，散步', { lang }) : await planned(said, { lang }); if (later) await more(a, said);
      const names = (a.kept.plan?.blocks ?? []).map((b) => b.title.toLowerCase()); if (later && names.length < 3) lost.push(`${said} (nothing new)`);
      for (const thing of things.split(', ')) if (!names.some((n) => n.includes(thing.toLowerCase()))) lost.push(`${said} => ${thing}, in ${names.join(' | ')}`);
    }
  }
  assert.deepEqual(lost, []); assert.ok(days.en.length + days.zh.length >= 60);
});
}

// ----
// My Week: which day is the fullest, what a day holds, and what it says when the calendar is empty, cut, silent or not there.
{
const ID = 'my-week', MIN = 60000;
const day = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m);              // 22 December 2026 is a Tuesday
const event = (title, start, minutes) => ({ title, start: +start, end: +start + minutes * MIN, allDay: false, where: '' });
const whole = (title, from, to) => ({ title, start: +from, end: +to, allDay: true, where: '' });
const texts = (s) => s.shapes.filter((x) => x.text).map((x) => x.text), head = (s) => s.top;
/** These words are on the display; if not, the check says what is. */
const sees = (a, ...words) => { for (const v of words) assert.ok(texts(a.screen).includes(v), `no "${v}" in: ${texts(a.screen).join(' | ')}`); };
/** The filled columns of the week: { day: height }, and the one that is bright. */
const columns = (s) => Object.fromEntries(s.shapes.filter((x) => x.path && x.line > 1).map((x) => [(x.path[0] - 48) / 80, x.path[3] - x.path[1]]));
const bright = (s) => s.shapes.filter((x) => x.path && x.line === 15).map((x) => (x.path[0] - 48) / 80);
/** The app with a calendar of these events. cal.fail: a code, and the calendar fails with it. */
async function start(events, { at = day(22, 7), lang = 'en', most = 100 } = {}) {
  const cal = { events, fail: '' };
  const a = open(ID, { lang, at, use: async (tool, args, now) => { if (cal.fail) throw Object.assign(new Error('It did not work.'), { code: cal.fail }); return eventsAnswer(cal.events, { ...args, most: Math.min(args.most ?? 20, most) }, { now }); } });
  await a.start(); return Object.assign(a, { cal });
}
const WEEK = [event('Standup', day(23, 9), 30), event('Plan the fair', day(25, 9), 240), event('Call Priya', day(25, 11), 60), event('Print the posters', day(25, 14), 135), event('Dentist', day(28, 16), 45)];

test('the first screen names the fullest day; what overlaps counts once', async () => {
  const a = await start(WEEK);
  assert.equal(head(a.screen), 'Friday is the fullest: 6 h 15'); assert.match(a.text, /25 December · 3 events/);
  const c = columns(a.screen); assert.deepEqual(Object.keys(c), ['1', '3', '6']); assert.deepEqual(bright(a.screen), [3]);
  assert.ok(Math.abs(c[3] / c[6] - 375 / 45) < 0.5, 'as high as it is long');
  assert.equal(head((await start(WEEK, { lang: 'zh' })).screen), '周五最满：6小时15分'); assert.equal(head((await start(WEEK, { lang: 'zh-Hant' })).screen), '週五最滿：6小時15分');
});
test('days that are equally full are all named', async () => {
  const same = [23, 25, 26].map((d) => event('Class', day(d, 9), 60));
  assert.equal(head((await start(same.slice(0, 2))).screen), 'Fullest: Wed and Fri, 1 h each');
  assert.equal(head((await start(same)).screen), '3 days are equally full: 1 h');
});
test('a swipe chooses a day, also round the end; a tap opens it and another goes back', async () => {
  const a = await start(WEEK);
  assert.equal(head(await a.down()), 'Saturday: free'); await a.down(); assert.equal(head(await a.down()), 'Monday: 45 min busy');
  assert.equal(head(await a.down()), 'Today: free'); assert.equal(head(await a.up()), 'Monday: 45 min busy'); assert.deepEqual(bright(a.screen), [6]);
  await a.tap(); sees(a, 'Dentist', '16:00-16:45'); assert.match(a.screen.bottom, /^Tap: the week {3}Swipe: next day$/);
  await a.up(); sees(a, 'Nothing planned on this day.'); assert.equal(head(a.screen), 'Sunday: free');
  assert.match((await a.tap()).bottom, /^Tap: this day/); assert.equal(head(a.screen), 'Sunday: free');
});
test('today counts what is still to come, and says so', async () => {
  const a = await start([event('Workshop', day(22, 9), 240), event('Review', day(22, 15), 60), event('Lunch', day(23, 12), 90)], { at: day(22, 12) });
  assert.equal(head(a.screen), 'Today is the fullest: 2 h'); assert.match(a.text, /2 still to come · 3 h is over/);
  await a.wait(60); assert.equal(head(a.screen), 'Wednesday is the fullest: 1 h 30');
  await a.up(); assert.equal(head(a.screen), 'Today: 1 h still to come'); await a.wait(200); assert.equal(head(a.screen), 'Today: nothing more to come');
});
test('whole days are marked, and fill nothing', async () => {
  const a = await start([whole('Fair', day(23), day(25)), event('Lunch', day(26, 12), 60)]);
  assert.deepEqual(Object.keys(columns(a.screen)), ['4']); assert.deepEqual(a.screen.shapes.filter((x) => x.circle?.[1] === 94).map((x) => (x.circle[0] - 48) / 80), [1, 2]); sees(a, 'all day');
  const only = await start([whole('Fair', day(23), day(25))]); assert.equal(head(only.screen), 'No busy hours ahead'); assert.match((await only.tap()).text, /all day Fair/);
});
test('with a clock of twelve hours no time of a day is cut, and the hours beside the column are written the same way', async () => {
  const a = open(ID, { at: day(22, 7), hour12: true, use: async (tool, args, now) => eventsAnswer([event('Planning', day(22, 10, 30), 90), event('Ship', day(22, 22, 30), 24 * 60)], args, { now }) });
  await a.start(); await a.down(); await a.tap();                              // Wednesday, the fullest, is chosen first: a swipe goes to the day after it
  const seen = []; for (let i = 0; i < 7; i++) { seen.push(...texts(a.screen).filter((t) => /[AP]M/.test(t))); await a.down(); }
  for (const t of ['10:30 AM', 'from 10:30 PM', 'until 10:30 PM', '8 AM', '12 AM']) assert.ok(seen.includes(t), `${t} in ${seen}`);
  assert.ok(!seen.some((t) => t.includes('-')), 'from and to together are too long for the place they have');
});
test('over midnight counts on both days', async () => {
  const a = await start([event('Night train', day(24, 22), 480)]);
  assert.equal(head(a.screen), 'Friday is the fullest: 6 h'); assert.equal(head(await a.up()), 'Thursday: 2 h busy');
  await a.tap(); sees(a, '22:00-6:00'); await a.down(); sees(a, 'until 6:00');
  // one that began before the app looked
  assert.equal(head((await start([event('Night shift', day(21, 22), 600)], { at: day(22, 5) })).screen), 'Today is the fullest: 3 h');
});
test('the night the clocks go forward is an hour shorter', async () => {
  const back = clocksOf('Europe/Berlin');
  try {
  const a = await start([event('Night shift', new Date(2027, 2, 27, 22), 480), event('Lunch', new Date(2027, 2, 29, 12), 60)], { at: new Date(2027, 2, 26, 9) });
  assert.equal(head(a.screen), 'Sunday is the fullest: 6 h'); await a.tap(); sees(a, 'until 7:00'); await a.down(); sees(a, 'Lunch');
  } finally { back(); }
});
test('more events than one answer holds: every day is asked for, and a day that is still cut says so', async () => {
  const many = Array.from({ length: 140 }, (_, i) => event(`Visit ${i}`, day(22 + (i % 7), 8, Math.floor(i / 7) * 30), i % 7 === 6 ? 30 : 20));
  const a = await start(many); assert.equal(head(a.screen), 'Monday is the fullest: 10 h'); assert.match(a.text, /20 events/); assert.doesNotMatch(a.text, /counted/);
  const b = await start(many, { most: 15 }); assert.match(b.text, /20 events · only 15 of them\scounted/);
  await b.tap(); for (let i = 0; i < 9 && /more$/.test(b.screen.bottom); i += 1) await b.down(); assert.match(b.text, /and 5 more/); assert.equal(head(b.screen), 'Monday: 7 h 30 busy');
});
test('a long day goes over pages, and every title can be read in full', async () => {
  const long = 'Budget review with the finance team, the two outside auditors and everybody who wrote a part of it', list = Array.from({ length: 12 }, (_, i) => event(`${long} ${i + 1}`, day(24, 8 + i), 30));
  const a = await start(list); await a.tap(); let read = '', pages = 1;
  for (;;) { read += ` ${texts(a.screen).slice(1).join(' ')}`; assert.ok(a.screen.shapes.every((x) => !x.text || x.at[1] < 256)); if (!/more$/.test(a.screen.bottom)) break; pages += 1; await a.down(); }
  assert.ok(pages > 3); for (let i = 1; i <= 12; i += 1) assert.ok(read.includes(`${long} ${i} `) || read.endsWith(`${long} ${i}`), `event ${i}`);
  await a.up(); assert.ok(texts(a.screen)[0].endsWith(`   ${pages - 1}/${pages}`), 'a swipe up goes back a page');
});
test('empty: says so, and a tap looks again', async () => {
  const a = await start([]); assert.match(a.text, /7 free days\nFree through Monday/); assert.equal(a.screen.bottom, 'Tap: look again');
  a.cal.events = WEEK; await a.tap(); assert.equal(head(a.screen), 'Friday is the fullest: 6 h 15');
});
test('no calendar, a no, and one that does not answer each say what to do', async () => {
  const on = async (code, lang = 'en') => { const a = open(ID, { lang, use: async () => { throw Object.assign(new Error('503 at host'), { code }); } }); await a.start(); assert.doesNotMatch(a.text, /503/); return a; };
  const none = await on('not-connected'); assert.match(none.text, /No calendar connected yet[^]*Connectors[^]*Tap: look again/); assert.match((await none.tap()).text, /Still no calendar/);
  const no = await on('said-no'), asked = no.used.length; assert.match(no.text, /You said no[^]*close My Week and open it/); assert.doesNotMatch(no.screen.bottom, /^Tap/); await no.wait(30); await no.tap(); assert.equal(no.used.length, asked, 'a no is not asked about again');
  assert.match((await on('failed')).text, /does not answer[^]*Tap to try again/); assert.match((await on('not-connected', 'zh')).text, /还没有连接日历[^]*轻点/); assert.match((await on('failed', 'zh-Hant')).text, /行事曆沒有回應[^]*輕點/);
});
test('a calendar that fails later: the last picture stays, with its age, until it answers', async () => {
  const a = await start(WEEK), before = columns(a.screen); a.cal.fail = 'failed';
  await a.wait(6); assert.equal(head(a.screen), 'Friday is the fullest: 6 h 15'); assert.deepEqual(columns(a.screen), before); sees(a, 'The calendar does not answer. As it was 6 min ago.');
  await a.wait(1); assert.match(a.text, /7\smin ago/); a.cal.fail = ''; await a.wait(2); assert.doesNotMatch(a.text, /ago/);
  a.cal.fail = 'not-connected'; await a.wait(6); assert.match(a.text, /No calendar connected/); assert.doesNotMatch(a.text, /Friday/);
});
test('it looks again every five minutes, not every second', async () => {
  const a = await start(WEEK); await a.many('tick', 240); assert.equal(a.used.length, 1); await a.many('tick', 70); assert.equal(a.used.length, 2);
});
test('midnight and a long pause: the days move on, also when the calendar is silent', async () => {
  const a = await start(WEEK, { at: day(22, 23, 58) }); await a.up(); await a.up(); await a.up(); await a.tap(); assert.equal(head(a.screen), 'Today: free');
  await a.wait(3); assert.equal(head(a.screen), 'Friday is the fullest: 6 h 15'); sees(a, 'Tue'); assert.deepEqual(bright(a.screen), [2]);
  a.cal.fail = 'failed'; await a.wait(2 * 1440); assert.equal(head(a.screen), 'Today is the fullest: 6 h 15'); assert.equal(texts(a.screen).filter((t) => t === '?').length, 2, 'two days it knows nothing of');
  await a.up(); assert.match(head(a.screen), /not known yet/); await a.wait(9 * 1440); assert.match(a.text, /Still no answer/); assert.doesNotMatch(a.text, /Today/);
});
test('nothing of the calendar is kept, and opened again it is all there', async () => {
  const a = await start(WEEK); await a.down(); await a.tap(); await a.wait(20); assert.deepEqual(a.kept, {}); await a.start(); assert.equal(head(a.screen), 'Friday is the fullest: 6 h 15');
});
test('any touch in any order: every touch that is offered changes the screen, and the line below has room for the word Sample', async () => {
  let seed = 5; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const long = Array.from({ length: 60 }, (_, i) => (i % 9 ? event(i % 2 ? 'Donaudampfschifffahrtsgesellschaft '.repeat(9) : '和财务部一起看预算'.repeat(20), day(20 + (i % 10), i % 24), 15 + i * 7) : whole('', day(22), day(26))));
  for (const [lang, sample] of [['en', 'Sample'], ['zh', '示例'], ['zh-Hant', '示例']]) for (const events of [WEEK, long, []]) {
    const a = await start(events, { lang });
    for (let i = 0; i < 150; i += 1) {
      const n = a.drawn.length, was = JSON.stringify([a.screen.shapes, a.screen.bottom]), swipe = /   /.test(a.screen.bottom), what = random(8);
      if (what < 3) await a.tap(); else if (what < 5) await a.down(); else if (what < 7) await a.up(); else { await a.wait([0.1, 3, 45, 700][random(4)]); a.cal.fail = random(3) ? '' : 'failed'; continue; }
      if (what < 3 || swipe) assert.ok(a.drawn.slice(n).some((s) => JSON.stringify([s.shapes, s.bottom]) !== was), `${lang} ${what}: ${a.text}`);
    }
    for (const s of a.drawn) { assert.ok(!under(s.bottom, '', sample).endsWith('...'), s.bottom); assert.ok(s.shapes.every((x) => !x.at || (x.at[1] > 10 && x.at[1] < 250)), s.text); }
  }
});
test('in the real locked box, with the example calendar, in three languages', async () => {
  await Promise.all(['en', 'zh', 'zh-Hant'].map(async (lang) => {
    const example = exampleDriver(), r = await tryApp({ code: codeOf(ID), about: aboutOf(ID), lang, steps: ['tap', 'tap', 'down', 'tap', 'up', { wait: 400000 }], answers: { use: async (c, tool, args) => (await example.call(tool, args)).data } });
    assert.deepEqual([r.error, r.warnings], ['', []], lang); assert.equal(r.screens.length > 6, true); assert.ok(r.screens.every((s) => s.shapes));
    assert.match(r.screens[1].words, { en: /fullest|equally full/i, zh: /最满|一样满/, 'zh-Hant': /最滿|一樣滿/ }[lang]);            // just before midnight two days are equally full
  }));
});
test('a clock that is put back: it looks again at once, not hours later', async () => {
  const a = await start(WEEK, { at: day(22, 14) }), asked = a.used.length;
  const back = open(ID, { at: day(22, 14), use: async () => ({ events: [], more: 0 }) }); await back.start(); const before = back.used.length;
  await back.wait(-180); assert.equal(back.used.length, before + 1); await back.wait(1); assert.equal(back.used.length, before + 1, 'and then every five minutes again');
  await a.wait(1); assert.equal(a.used.length, asked);
});
test('a tap on the empty week shows that it is looking, also while it was looking by itself', async () => {
  let go = null; const a = open(ID, { at: day(22, 14), use: async () => { if (go !== null) await new Promise((r) => { go = r; }); return { events: [], more: 0 }; } });
  await a.start(); assert.match(a.text, /7 free days\nFree through Monday/); go = 0;
  a.wait(6); await new Promise(setImmediate); assert.match(a.text, /7 free days/); a.tap(); await new Promise(setImmediate); assert.match(a.text, /Looking in your calendar/);
  go(); go = null; await new Promise(setImmediate); await new Promise(setImmediate); assert.match(a.text, /7 free days/);
});
}

// ----
// Speaking Time (fair-talk), the included app: who has talked how long. What it hears, whose time it is while the wearer swipes, and what it
// makes of being closed, of midnight and of yesterday. (All apps: showcase.test.mjs.)
{
const ID = 'fair-talk', SEC = 1 / 60;
const plain = (x) => JSON.parse(JSON.stringify(x));
/** sec(n): n seconds go by with a tick for each, as on the glasses. */
const open = (o) => { const a = openApp(ID, o); a.sec = async (n) => { for (let i = 0; i < n; i += 1) await a.wait(SEC); }; return a; };
const painted = (a) => a.screen.shapes.filter((s) => s.text).map((s) => s.text).join(' | ');
/** The seconds of everybody, as they were kept. */
const kept = (a) => Object.fromEntries(a.kept.meeting.people.map((p, i) => [p.name ?? i + 1, Math.round(p.ms / 1000)]));
/** The names on the board, from the top. */
const rows = (a) => a.screen.shapes.filter((s) => s.text && s.at[0] === 232).map((s) => s.text);
/** Said, seen and agreed to: the board with everybody at 0. */
const meeting = async (names, o = {}) => { const a = open({ says: [names], ...o }); await a.start(); await a.tap(); await a.tap(); return a; };

test('the first screen asks who is there; that it knows no voices stands where the first speaker is chosen, and only there', async () => {
  for (const [lang, asks, voices] of [['en', /Who is in/, /Swipe to whoever speaks\. It knows no voices\./], ['zh', /会上有谁/, /谁说话就滑到谁。它听不出是谁。/], ['zh-Hant', /會上有誰/, /誰說話就滑到誰。它聽不出是誰。/]]) {
    const a = open({ lang }); await a.start(); assert.match(painted(a), asks); assert.doesNotMatch(painted(a) + a.text, voices);
    await a.down(); assert.doesNotMatch(painted(a), voices); await a.tap(); assert.match(painted(a), voices); assert.match(a.text, voices); await a.tap(); assert.doesNotMatch(painted(a), voices);
  }
});
test('it hears names, with commas or without, and tells two Bens apart', () => {
  const a = openApp(ID, { inside: ['readNames', 'apart'] }); a.start();
  for (const [said, ...want] of [
    ['Anna, Ben and Carla.', 'Anna', 'Ben', 'Carla'], ['anna ben carla', 'Anna', 'Ben', 'Carla'], ['Anna and Ben and Carla', 'Anna', 'Ben', 'Carla'], ['Anna. Ben. Carla.', 'Anna', 'Ben', 'Carla'], ['Anna, Ben, and Carla', 'Anna', 'Ben', 'Carla'],
    ['We are Anna, Mary Ann and me.', 'Anna', 'Mary Ann', 'You'], ["Okay, so there's Andy, Sandy, um, and Alexandra, that's all.", 'Andy', 'Sandy', 'Alexandra'], ['Ben, Anna, Ben and Ben', 'Ben', 'Anna', 'Ben 2', 'Ben 3'], ['Élodie, Soña and José', 'Élodie', 'Soña', 'José'], ['soña andé', 'Soña', 'Andé'],
    ['two of us, Anna and Ben', 'Anna', 'Ben'], ['Sam, not Tom', 'Sam'], ['Sam not Tom', 'Sam'], ['Anna and Ben but not Carla', 'Anna', 'Ben'], ['everybody'], ['Anna, Ben, everybody else', 'Anna', 'Ben'], ['Mary Ann and Joe', 'Mary Ann', 'Joe'], ['Will, Grace and So Young', 'Will', 'Grace', 'So Young'], ['So Young, Will and Grace', 'So Young', 'Will', 'Grace'], ['So, Will and Grace', 'Will', 'Grace'], ['Hi-Jin and Welby', 'Hi-Jin', 'Welby'],
    ['和平、加藤、有光', '和平', '加藤', '有光'], ['加藤美、小王', '加藤美', '小王'], ['有田、和田和小王', '有田', '和田', '小王'], ['王和平、张是之和李明', '王和平', '张是之', '李明'], ['今天有小李和小王', '小李', '小王'], ['我和小李', 'You', '小李'],
    ['Will, Mark, Andy and Isla', 'Will', 'Mark', 'Andy', 'Isla'], ['Noah, Nora and Hal', 'Noah', 'Nora', 'Hal'], ['Welcome, Theo, Sol, Hugo', 'Theo', 'Sol', 'Hugo'], ['王未来、周来、马到', '王未来', '周来', '马到'], ['两个人，小李和小王', '小李', '小王'], ['小李，不是小王', '小李'], ['大家'],
    ['小李、小王和老张', '小李', '小王', '老张'], ['小李小王老张', '小李', '小王', '老张'], ['小李 小王 老张', '小李', '小王', '老张'], ['我们有张小明，王芳，还有我。', '张小明', '王芳', 'You'], ['小李、小王、小张三个人', '小李', '小王', '小张'], ['...'], [''],
  ]) assert.deepEqual(plain(a.inside.apart(a.inside.readNames(said))), want, said);
});
test('"0" as the number of people is answered like any number that does not work', async () => {
  const a = open({ says: ['0', '0'] });
  await a.start(); await a.tap(); assert.match(a.text, /2 to 8 people/); await a.up(); await a.tap(); assert.doesNotMatch(a.text, /undefined|NaN/);
});
test('somebody comes late: ordinary phrases are understood, in English and Chinese', () => {
  const a = openApp(ID, { inside: ['readNames'] }); a.start();
  for (const [said, ...want] of [
    ['Dora', 'Dora'], ['Dora is late.', 'Dora'], ['This is Dora.', 'Dora'], ['Dora came in', 'Dora'], ['we have Dora now', 'Dora'], ['Dora from sales', 'Dora'], ['Welcome Dora!', 'Dora'], ['Welcome, Dora.', 'Dora'], ["Dora's here", 'Dora'], ['Dora has just joined us', 'Dora'], ["it's Dora", 'Dora'], ['No, Dora.', 'Dora'], ['Mary Ann is late', 'Mary Ann'], ['Dora and Emil are here', 'Dora', 'Emil'], ['another Ben', 'Ben'], ['me', 'You'],
    ['no'], ['No.'], ['nobody'], ['Nobody joined.'], ['no one else'], ['小周刚来', '小周'], ['欢迎小周', '小周'], ['歡迎小周！', '小周'], ['小周来了', '小周'], ['小周到了。', '小周'], ['小周迟到了', '小周'], ['这位是小周', '小周'], ['现在小周也来了', '小周'], ['销售部的小周', '小周'], ['没有'], ['没有人'],
  ]) assert.deepEqual(plain(a.inside.readNames(said, true)), want, said);
});
test('it hears a number of people, in words, figures and Chinese', () => {
  const { readNumber } = openApp(ID, { inside: ['readNumber'] }).inside;
  for (const [said, want] of [['four', 4], ['4 people.', 4], ['There are six of us', 6], ['for people', 4], ['six or seven', 7], ['twelve', 12], ['四个人', 4], ['我们两个人。', 2], ['六位', 6], ['十二个人', 10], ['5', 5], ['0', 0], ['0个人', 0], ['八個人', 8], ['Anna and Ben', null], ['Anna, Ben, four', null], ['小李和小王', null], ['', null]]) assert.equal(readNumber(said), want, said);
});
test('nothing heard, one name, too many, a failure: it says so and keeps the names that were there', async () => {
  const a = open({ says: ['', 'Anna', 'twelve', 'Gus, Hana, Ida, Anna, Ben, Carla, Dora, Emil, Finn', 'x'] });
  await a.start(); await a.tap(); assert.match(a.text, /heard nothing. Tap/); await a.tap(); assert.match(a.text, /only heard Anna. Say at least two/); await a.tap(); assert.match(a.text, /2 to 8 people/);
  await a.tap(); assert.match(a.text, /Only the first 8 fit/); await a.tap(); assert.equal(rows(a).length, 8);
  const b = await meeting('Anna, Ben and Carla', { says: ['Anna, Ben and Carla', '', 'and Dora', 'Emil', 'Finn, Gus'] });
  await b.up(); await b.tap(); assert.match(b.text, /heard nothing/); await b.down(); assert.deepEqual(rows(b), ['Anna', 'Ben', 'Carla'], 'kept');
  await b.up(); await b.tap(); await b.tap(); assert.deepEqual(rows(b), ['Anna', 'Ben', 'Carla', 'Dora']);
  await b.up(); await b.tap(); await b.tap(); assert.deepEqual(rows(b), ['Anna', 'Ben', 'Carla', 'Dora', 'Emil'], 'one name alone is one more');
  await b.up(); await b.tap(); await b.tap(); assert.deepEqual(rows(b), ['Finn', 'Gus'], 'several are a new list');
  const f = openApp(ID, { inside: ['hear'] }); await f.start(); let shown;
  const g = { now: () => new Date(), listen: async () => { throw new Error('off'); }, draw: (p) => { shown = p; } };
  await f.inside.hear(g); await f.wait(SEC); assert.match(f.text, /did not work. Tap/); assert.equal(shown, undefined);
});
test('only a number: people get numbers, and every number from 2 to 8 can be reached', async () => {
  const a = open(); await a.start(); await a.up(); assert.match(a.text, /^4 people/);
  const seen = []; for (let i = 0; i < 4; i += 1) { await a.up(); seen.push(a.text.split('\n')[0]); } assert.deepEqual(seen, ['5 people', '6 people', '7 people', '8 people']);
  await a.up(); assert.match(a.text, /Who is in/); await a.down(); await a.down(); await a.tap(); assert.deepEqual(rows(a), ['Person 1', 'Person 2', 'Person 3']);
  const b = open({ says: ['six people'] }); await b.start(); await b.tap(); assert.match(b.text, /^6 people/);
});

test('names that are only passed get no time: it goes to the one the swipes stop at', async () => {
  const a = await meeting('Anna, Ben, Carla, Dora, Emil, Finn');
  await a.sec(30); await a.tap(); assert.match(a.text, /Anna: speaks now/); await a.sec(40);
  await a.many('down', 3); assert.match(a.text, /Dora: stay here/); await a.sec(20);
  assert.match(a.text, /Dora: speaks now/); await a.tap();
  assert.deepEqual(kept(a), { Anna: 41, Ben: 0, Carla: 0, Dora: 22, Emil: 0, Finn: 0 }, 'three swipes in three seconds: all from the first swipe on is hers');
  assert.match(a.text, /^Paused/); await a.sec(600); assert.equal(Object.values(kept(a)).reduce((x, y) => x + y), 63, 'the pause is nobody\'s');
});
test('back on the same name, nothing is lost and nobody gets a second', async () => {
  const a = await meeting('Anna, Ben and Carla'); await a.tap(); await a.sec(10); await a.many('down', 1); await a.many('up', 1); await a.sec(10); await a.tap();
  assert.deepEqual(kept(a), { Anna: 22, Ben: 0, Carla: 0 });
});
test('the one who spoke before is always one swipe down, whoever was quiet longest one swipe up', async () => {
  const a = await meeting('Anna, Ben, Carla, Dora, Emil, Finn, Gus, Hana');
  await a.tap(); await a.sec(5); await a.many('down', 4); await a.sec(5); assert.deepEqual(rows(a).slice(0, 3), ['Emil', 'Anna', 'Ben']);
  for (const name of ['Anna', 'Emil', 'Anna']) { await a.down(); await a.sec(5); assert.match(a.text, new RegExp(`^${name}: speaks now`)); assert.equal(rows(a)[0], name); }
  await a.up(); await a.sec(5); assert.match(a.text, /^Hana: speaks now/);
});
test('from the pause a swipe down goes straight to another speaker, and a tap goes on with the last', async () => {
  const a = await meeting('Anna, Ben and Carla'); await a.tap(); await a.sec(10); await a.tap(); await a.sec(30); await a.tap(); await a.sec(10); await a.tap(); assert.equal(kept(a).Anna, 20);
  await a.sec(30); await a.down(); await a.sec(10); await a.tap(); assert.deepEqual(kept(a), { Anna: 20, Ben: 10, Carla: 0 });
});
test('who has had little and who a lot, against the fair share, and not in the first two minutes', async () => {
  const a = await meeting('Anna, Ben and Carla'); await a.tap(); await a.sec(100); assert.equal(a.text.split('\n').length, 2, a.text);
  await a.sec(80); await a.up(); await a.sec(90); assert.match(a.text, /^Carla: speaks now\nBen: little so far\nTap/);
  assert.match(painted(a), /fair share 1:30/); assert.match(painted(a), /Anna \| 3:00/); assert.match(painted(a), /Carla \| 1:30/);
  await a.up(); await a.sec(90); assert.doesNotMatch(a.text, /little|a lot/);
  const b = await meeting('Ben and me'); await b.tap(); await b.sec(200); assert.match(b.text, /\nYou: little so far\nTap/);
  const c = await meeting('Anna and Ben'); await c.tap(); await c.sec(90); await c.down(); await c.sec(90); assert.doesNotMatch(c.text, /little|fair share/, 'nothing to say about');
});

test('no fair share is drawn while it is too early to compare', async () => {
  const a = await meeting('Anna, Ben and Carla'); await a.tap(); await a.wait(1);
  const words = () => a.screen.shapes.map((s) => s.text ?? '').join(' '), line = () => a.screen.shapes.some((s) => s.dash);
  assert.doesNotMatch(words(), /fair share|early/); assert.equal(line(), false);
  for (let i = 0; i < 6; i++) { await a.wait(0.5); await a.down(); } assert.match(words(), /fair share/); assert.equal(line(), true);
});
test('closed in the middle: paused, and the time it was closed is nobody\'s', async () => {
  const a = await meeting('Anna, Ben and Carla'); await a.tap(); await a.sec(60);
  const b = open({ kept: a.kept, at: new Date(a.now + 25 * 60000) }); await b.start();
  assert.match(b.text, /^Paused\nNot counted while it was closed/); assert.ok(painted(b).includes('Anna | 1:0') || painted(b).includes('Anna | 0:5'), painted(b));
  await b.sec(30); await b.tap(); await b.sec(30); await b.tap(); const { Anna } = kept(b); assert.ok(Anna >= 80 && Anna <= 90, `${Anna}`);
});
test('the glasses off for long, or the computer asleep: paused, not counted', async () => {
  const a = await meeting('Anna and Ben'); await a.tap(); await a.sec(60); await a.wait(45); assert.match(a.text, /^Paused\nNot counted while you were away/); assert.equal(kept(a).Anna, 60);
  await a.tap(); await a.sec(20); await a.wait(1); await a.tap(); assert.equal(kept(a).Anna, 140, 'a short look at something else is still the same talk');
});
test('the names on the first screen: shown before anything begins, the other way with a swipe, or said again', async () => {
  const a = open({ says: ['Anna Ben and Carla', 'Anna, Ben and Carla', 'Anna and Mary Ann'] }); await a.start(); await a.tap(); assert.match(a.text, /^Is this right\?\nAnna, Ben, Carla\n.*Down: together/, 'speech has no commas: three people'); assert.equal(a.kept.meeting ?? null, null);
  await a.down(); assert.match(a.text, /\nAnna Ben, Carla\n.*Down: separate/); await a.down(); assert.match(a.text, /\nAnna, Ben, Carla\n/); await a.tap(); assert.deepEqual(rows(a), ['Anna', 'Ben', 'Carla']);
  await a.up(); await a.tap(); assert.match(a.text, /Tap: yes   Swipe: say it again/); await a.down(); assert.match(a.text, /Who is in/); await a.tap(); await a.tap(); assert.deepEqual(rows(a), ['Anna', 'Mary Ann']);
  const b = await late(['Dora Emil', 'Anna Finn']); await joins(b); await b.down(); await b.tap(); await joins(b); await b.down(); assert.match(b.text, /\nFinn\n/, 'Anna is there'); await b.tap(); assert.deepEqual(Object.keys(kept(b)), ['Anna', 'Ben', 'Dora', 'Emil', 'Finn']);
});
test('two names in a row are two people where no comma was heard, and one where the words say so', async () => {
  for (const [said, shown] of [['Maria Tom and Priya.', 'Maria, Tom, Priya'], ['Maria Tom Priya and Ben', 'Maria, Tom, Priya, Ben'], ['Mary Ann, Tom and Priya', 'Mary Ann, Tom, Priya'], ['Maria Lopez and Tom Baker', 'Maria Lopez, Tom Baker'], ['Anna and Mary Ann', 'Anna, Mary Ann'], ['Anna and Ben', 'Anna, Ben']]) {
    const a = open({ says: [said] }); await a.start(); await a.tap(); assert.equal(a.text.split('\n')[1], shown, said);
  }
});
test('forgotten after the meeting: it asks how long the last one went on, and says nothing false about anybody', async () => {
  const a = await meeting('Anna and Ben'); await a.tap(); await a.sec(600); await a.down(); await a.sec(65 * 60);
  assert.match(a.text, /^How long did Ben go on\?\n5 min, until 17:15/); assert.doesNotMatch(a.text + painted(a), /little|a lot/); assert.deepEqual(kept(a), { Anna: 600, Ben: 0 });
  const b = open({ kept: plain(a.kept), at: new Date(a.now + 60000) }); await b.start(); assert.match(b.text, /^How long did Ben/, 'closed and opened: it still asks'); await b.down(); assert.match(b.text, /\n3 min, until 17:13/);
  await a.up(); assert.match(a.text, /\n10 min, until 17:20/); await a.tap(); assert.match(a.text, /^Paused/); assert.deepEqual(kept(a), { Anna: 600, Ben: 600 });
  await a.up(); await a.tap(); assert.match(a.text, /Everybody was near the fair share/);
  const c = await meeting('Anna and Ben'); await c.tap(); await c.sec(50 * 60); await c.tap(); assert.equal(kept(c).Anna, 3000, 'a long talk that ends with a touch counts');
});
test('closing costs nobody more than a second, also while the wearer swipes', async () => {
  const a = await meeting('Anna and Ben'); await a.tap(); await a.sec(67); assert.equal(kept(a).Anna, 67);
  await a.down(); await a.sec(1); const b = open({ kept: plain(a.kept), at: new Date(a.now + 60000) }); await b.start(); await b.tap(); await b.tap(); assert.deepEqual(kept(b), { Anna: 67, Ben: 1 });
});
test('over midnight it is the same meeting; the next day the same people are one tap away, with no time', async () => {
  const a = await meeting('Anna, Ben and Carla', { at: new Date(2026, 11, 22, 23, 50) }); await a.tap(); await a.sec(20 * 60); await a.tap(); assert.equal(kept(a).Anna, 1200);
  const night = open({ kept: plain(a.kept), at: new Date(2026, 11, 23, 0, 30) }); await night.start(); assert.match(night.text, /^Paused/);
  const next = open({ kept: plain(a.kept), at: new Date(2026, 11, 23, 10, 0) }); await next.start();
  assert.match(next.text, /The same people\?\nAnna, Ben, Carla/); assert.equal(next.kept.meeting, null, 'the old times are gone'); await next.tap(); assert.match(next.text, /Who speaks first/); assert.deepEqual(kept(next), { Anna: 0, Ben: 0, Carla: 0 });
});
test('names are deleted after two weeks, or when asked', async () => {
  const a = await meeting('Anna and Ben'), at = a.now;
  const soon = open({ kept: plain(a.kept), at: new Date(at + 14 * 86400000) }); await soon.start(); assert.match(soon.text, /same people/);
  const late = open({ kept: plain(a.kept), at: new Date(at + 16 * 86400000) }); await late.start(); assert.match(late.text, /Who is in/); assert.doesNotMatch(JSON.stringify(late.kept), /Anna/);
  for (const said of ['Forget them.', '删掉']) { const b = await meeting('Anna and Ben', { says: ['Anna and Ben', said] }); await b.up(); await b.tap(); assert.match(b.text, /names are deleted/); assert.doesNotMatch(JSON.stringify(b.kept), /Anna/); }
});
test('the clock changes: to summer time nothing jumps, and a clock put back takes nothing away', async () => {
  const a = await meeting('Anna and Ben', { at: new Date(Date.UTC(2027, 2, 28, 0, 50)) }); await a.tap(); await a.sec(20 * 60); await a.tap(); assert.equal(kept(a).Anna, 1200);
  const b = await meeting('Anna and Ben'); await b.tap(); await b.sec(60); await b.wait(-30); await b.sec(60); await b.tap(); assert.equal(kept(b).Anna, 120);
});
test('the end: in the order of the names, calm words, and a swipe goes on', async () => {
  const a = await meeting('Anna, Ben and Carla'); await a.tap(); await a.sec(300); await a.up(); await a.sec(280); await a.tap(); await a.up(); assert.match(a.text, /^> Finish/); await a.tap();
  assert.match(a.text, /^talked in all 9:40\nBen had little time today/); assert.deepEqual(rows(a), ['Anna', 'Ben', 'Carla']);
  assert.equal(a.kept.meeting, null, 'after the end no times are on the computer'); assert.doesNotMatch(JSON.stringify(a.kept), /ms/);
  const again = open({ kept: plain(a.kept), at: new Date(a.now + 60000) }); await again.start(); assert.match(again.text, /The same people/);
  await a.down(); assert.match(a.text, /^Paused/); assert.deepEqual(kept(a), { Anna: 300, Ben: 0, Carla: 280 }, 'going on writes them down again'); await a.up(); await a.tap(); await a.tap(); assert.match(a.text, /same people\?\nAnna, Ben, Carla/); assert.equal(a.kept.meeting, null);
});
/** Anna 5:00 and Ben 5:00, paused; then somebody joins. */
const late = async (says = []) => { const a = await meeting('Anna and Ben', { says: ['Anna and Ben', ...says] }); await a.tap(); await a.sec(300); await a.down(); await a.sec(300); await a.tap(); return a; };
/** From the pause to the microphone, and what was understood; a tap more says yes. */
const joins = async (a) => { await a.up(); await a.down(); await a.tap(); await a.tap(); };
test('somebody comes late: nobody loses time, and the fair share counts from when they came', async () => {
  const a = await late(['Dora is here.']); assert.match(a.text, /Up: more/); await a.up(); assert.match(a.text, /^> Finish[^]*Someone joins/); await a.down(); await a.tap(); assert.match(painted(a), /joined\?.*counts from now on/); await a.tap();
  assert.match(a.text, /^Is this right\?\nDora/); assert.deepEqual(kept(a), { Anna: 300, Ben: 300 }, 'not before the yes'); await a.tap();
  assert.match(a.text, /^Paused\nDora joined/); assert.deepEqual(kept(a), { Anna: 300, Ben: 300, Dora: 0 }); assert.equal(a.kept.meeting.on, false);
  await a.sec(30); assert.doesNotMatch(a.text, /little/, 'she has only just come');
  await a.tap(); await a.sec(110); assert.doesNotMatch(a.text, /little/, 'less than two minutes since she came');
  await a.up(); await a.sec(50); await a.tap(); assert.deepEqual(kept(a), { Anna: 300, Ben: 410, Dora: 50 }); assert.doesNotMatch(a.text, /Dora has/, '50 seconds of the 160 since she came are a fair share');
});
test('a latecomer who says nothing has little time; one who talks has not', async () => {
  const a = await late(['Dora']); await joins(a); await a.tap(); await a.tap(); await a.sec(120); assert.match(a.text, /Dora: little so far/); assert.doesNotMatch(a.text, /Anna: little/);
  await a.up(); await a.sec(180); assert.doesNotMatch(a.text, /little/, '3:00 is much of the 5:00 since she came, though little of 15:00');
  assert.match(painted(a), /fair share 6:40, came later: 1:40/, 'both lines say what they are');
  const lines = a.screen.shapes.filter((s) => s.dash).map((s) => Math.round(s.path[0])); assert.equal(lines.length, 3); assert.equal(new Set(lines).size, 2, 'her line stands further left'); assert.ok(lines[0] < lines[1]);
  const { fairOf } = (() => { const b = openApp(ID, { inside: ['fairOf'], kept: plain(a.kept), at: new Date(a.now) }); b.start(); return b.inside; })();
  assert.deepEqual(plain(fairOf(900000)).map(Math.round), [400000, 400000, 100000]);
});
test('joining: a name that is there is the same person, another Ben is not, and never more than 8', async () => {
  const a = await late(['ben', 'another Ben', 'and Carla and Dora', 'Anna and Emil', 'Finn, Gus, Hana']);
  await joins(a); assert.match(a.text, /Ben is already here. For a second one say\s"another Ben"/); assert.equal(rows(a).length, 0); await a.tap(); assert.match(a.text, /^Is this right\?\nBen\n/); await a.tap(); assert.deepEqual(Object.keys(kept(a)), ['Anna', 'Ben', 'Ben 2']);
  await joins(a); await a.tap(); assert.deepEqual(Object.keys(kept(a)), ['Anna', 'Ben', 'Ben 2', 'Carla', 'Dora']); await joins(a); assert.match(a.text, /^Is this right\?\nEmil\n/); await a.tap();
  await a.up(); await a.down(); await a.tap(); await a.down(); assert.equal(rows(a).at(-1), 'Person 7'); await joins(a); assert.match(a.text, /^Only the first 8 fit.\nFinn\n/); await a.tap(); assert.deepEqual(Object.keys(kept(a)).slice(5), ['Emil', 'Person 7', 'Finn']);
  await a.up(); assert.doesNotMatch(a.text, /joins/); await a.up(); await a.tap(); assert.match(a.text, /^Paused/); assert.equal(kept(a).Anna + kept(a).Ben, 600);
  await a.up(); await a.tap(); await a.tap(); assert.match(a.text, /The same people/); await a.tap(); assert.equal(rows(a).length, 8); assert.ok(rows(a).includes('Person 7'));
  const z = await meeting('小李和小王', { lang: 'zh', says: ['小李和小王', '小周来了'] }); await z.tap(); await z.sec(5); await z.tap(); await joins(z); await z.tap(); assert.deepEqual(rows(z), ['小李', '小王', '小周']);
});
test('the names of last time: a lone repeat adds nobody, two in one sentence are two', async () => {
  const a = await meeting('Anna and Ben', { says: ['Anna and Ben', 'Anna', 'and Ben', 'Ben, Anna and Ben'] }); await a.up(); await a.tap(); assert.match(a.text, /Anna is already here/); await a.tap(); assert.match(a.text, /Ben is already here/);
  await a.down(); assert.deepEqual(rows(a), ['Anna', 'Ben']); await a.up(); await a.tap(); await a.tap(); assert.deepEqual(rows(a), ['Ben', 'Anna', 'Ben 2']);
});
test('joining: nothing heard keeps the meeting, what was misheard can be said again, and there is a way back', async () => {
  const a = await late(['', 'nobody', 'Door', 'Dora']); await joins(a); assert.match(a.text, /heard nothing/); await a.tap(); assert.match(a.text, /no name/); await a.tap(); assert.match(a.text, /^Is this right\?\nDoor/);
  await a.down(); assert.match(a.text, /Who has joined/); await a.tap(); assert.match(a.text, /^Is this right\?\nDora\n/); assert.deepEqual(kept(a), { Anna: 300, Ben: 300 });
  const c = open({ kept: plain(a.kept), at: new Date(a.now + 60000) }); await c.start(); assert.match(c.text, /^Paused/, 'closed while asking');
  await a.up(); await a.up(); assert.match(a.text, /Someone joins/); await a.up(); await a.tap(); assert.match(a.text, /^Paused/); assert.equal(rows(a).length, 2);
});
test('somebody added wrongly can be taken out, with their time, and the shares are as if they had not been', async () => {
  const a = await late(['Dora', 'Emil']); assert.equal((await a.up()).text.includes('Take someone out'), false, 'of two nobody can go'); await a.up(); await a.tap();
  await joins(a); await a.tap(); await a.tap(); await a.sec(60); await a.up(); await a.sec(120); await a.tap(); await joins(a); await a.tap(); assert.deepEqual(kept(a), { Anna: 300, Ben: 360, Dora: 120, Emil: 0 });
  const out = async () => { await a.up(); await a.up(); await a.up(); await a.tap(); };
  await out(); assert.match(a.text, /Take out whom\?\nEmil/); await a.up(); assert.match(a.text, /Back\nTap: back/); await a.tap(); assert.equal(rows(a).length, 4);
  await out(); await a.down(); assert.match(a.text, /Dora, 2:00/); await a.tap(); assert.match(a.text, /Dora is taken out/); assert.deepEqual(kept(a), { Anna: 300, Ben: 360, Emil: 0 }); assert.deepEqual(rows(a), ['Ben', 'Anna', 'Emil']);
  assert.deepEqual(a.kept.meeting.people.map((p) => p.then), [[], [], [300000, 360000]]); assert.deepEqual(a.kept.people.names, ['Anna', 'Ben', 'Emil']);
  await a.tap(); await a.sec(10); await a.tap(); assert.equal(kept(a).Ben, 370, 'the right one goes on');
  const b = open(); await b.start(); await b.down(); await b.down(); await b.tap(); await b.tap(); await b.sec(60); await b.tap(); await b.up(); await b.up(); await b.up(); await b.tap(); await b.down(); await b.tap(); assert.deepEqual(rows(b), ['Person 1', 'Person 3'], 'numbers stay with their people');
  await b.up(); await b.down(); await b.tap(); assert.deepEqual(rows(b), ['Person 1', 'Person 3', 'Person 4']);
});
test('while the wearer swipes, only what holds for the name under the frame; a sentence says "and 2 others"', async () => {
  const a = await meeting('Anna, Ben, Carla and Dora'); await a.tap(); await a.sec(200); assert.match(a.text, /^Anna: speaks now\nBen: little so far\nTap/);
  await a.down(); assert.equal(a.text.split('\n').slice(0, 2).join('|'), 'Ben: stay here to count|Ben: little so far'); assert.doesNotMatch(painted(a), /\+2|a lot/);
  await a.sec(5); assert.match(a.text, /\nCarla: little so far\nTap/, 'the one who speaks is not asked for'); await a.tap(); await a.up(); await a.tap(); assert.match(a.text, /(Ben|Carla|Dora) and 2 others had little time today/); assert.doesNotMatch(a.text, /\+2/);
});
test('a tick paints only when something changed', async () => {
  const a = await meeting('Anna and Ben'); await a.tap(); await a.sec(70); const n = a.drawn.length; await a.sec(60); assert.ok(a.drawn.length - n <= 8, `${a.drawn.length - n}`);
  await a.tap(); const p = a.drawn.length; await a.sec(100); assert.equal(a.drawn.length, p);
});
test('very long names, eight of them, any touch: every offered line fits and no name runs over', async () => {
  const names = { en: 'Maximiliane-Charlotte, Bartholomew, Bartholomew, Alexandrina, Wolfgang-Amadeus, Christophorus, Christophorus, me', zh: '欧阳明月、欧阳明月、亚历山大、亚历山大、克里斯托弗、小李、我、王芳' }; names['zh-Hant'] = names.zh;
  let seed = 7; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const a = open({ lang, says: Array(300).fill(names[lang]) }); await a.start(); await a.tap(); await a.tap();
    for (let i = 0; i < 400; i += 1) { const before = a.screen, d = a.drawn.length, x = random(8); if (x < 5) { await a.sec(random(40)); continue; } const what = ['tap', 'up', 'down'][x - 5], was = a.screen; await a[what](); assert.ok(a.drawn.length > d); assert.notDeepEqual([a.screen.shapes, a.screen.bottom], [was.shapes, was.bottom], `${lang} ${what} on ${before.text}`); }
    for (const s of a.drawn) { assert.ok(!under(s.bottom, '').endsWith('...'), s.bottom); assert.ok(s.shapes.every((x) => !x.at || x.at[1] <= 250)); for (const l of s.lines) assert.ok(!l.endsWith('...'), l); }
    assert.equal(new Set(a.drawn.find((s) => /：|:/.test(s.text) && s.shapes.filter((x) => x.at?.[0] === 232).length === 8).shapes.filter((x) => x.at?.[0] === 232).map((x) => x.text)).size, 8, 'eight different names');
    const few = lang === 'en' ? 'Anna, Ben and Carla' : '小李、小王和老张', b = open({ lang, says: [few, ...Array.from({ length: 300 }, (_, i) => [names[lang], lang === 'en' ? 'Dora' : '小周', '', 'no'][i % 4])] }); await b.start(); await b.tap(); await b.tap(); await b.tap(); await b.sec(150);
    const seen = new Set(); for (let i = 0; i < 500; i += 1) { await b[['tap', 'up', 'down'][random(3)]](); seen.add(b.text.split('\n')[0]); if (random(4) === 0) await b.sec(3); }
    for (const x of b.drawn) { assert.ok(!under(x.bottom, '').endsWith('...'), x.bottom); assert.ok(x.shapes.every((y) => !y.at || y.at[1] <= 250)); }
    assert.ok(seen.size > 8, lang);
  }
});
test('a question or a list that stays open for hours loses nothing when the app is closed', async () => {
  const a = await meeting('Anna and Ben'); await a.tap(); await a.sec(600); await a.down(); for (let i = 0; i < 200; i += 1) await a.wait(1);
  assert.match(a.text, /^How long did Ben/); const b = open({ kept: plain(a.kept), at: new Date(a.now + 60000) }); await b.start(); assert.match(b.text, /^How long did Ben/); await b.tap(); assert.deepEqual(kept(b), { Anna: 600, Ben: 300 });
  const c = await late(); await c.up(); assert.match(c.text, /^> Finish/); for (let i = 0; i < 150; i += 1) await c.wait(1);
  const d = open({ kept: plain(c.kept), at: new Date(c.now + 60000) }); await d.start(); assert.match(d.text, /^Paused/); assert.deepEqual(kept(d), { Anna: 300, Ben: 300 });
  await c.tap(); for (let i = 0; i < 3; i += 1) await c.wait(1); assert.equal(c.kept.meeting, null, 'finished stays finished');
});
test('a talk of more than an hour: the longest answer is until now, and it goes along with the clock', async () => {
  const a = await meeting('Anna and Ben'); await a.tap(); for (let i = 0; i < 90; i += 1) await a.wait(1);
  await a.many('up', 6); assert.match(a.text, /\n60 min, until 18:00/); await a.up(); assert.match(a.text, /\n75 min, until 18:15/); await a.up(); assert.match(a.text, /\n90 min, until 18:30/);
  await a.wait(1); assert.match(a.text, /\n91 min, until 18:31/); for (let i = 0; i < 30; i += 1) await a.wait(1); const big = a.screen.shapes.find((x) => x.text === '121 min'); assert.ok(7 * 0.6 * big.size <= big.room, 'three figures have room'); await a.up(); assert.match(a.text, /\n0 min, until 17:00/); await a.down(); assert.match(a.text, /\n121 min/); await a.down(); assert.match(a.text, /\n120 min/); await a.up(); await a.tap(); assert.equal(kept(a).Anna, 121 * 60);
});
test('a clock put back while somebody speaks or while it asks: the hour stays an hour, and the times are those of the new clock', async () => {
  const a = await meeting('Anna and Ben'); await a.tap(); for (let i = 0; i < 30; i += 1) await a.wait(1); await a.wait(-60);
  for (let i = 0; i < 29; i += 1) await a.wait(1); assert.match(a.text, /^Anna: speaks now/); await a.wait(1); await a.wait(1); await a.wait(1); assert.match(a.text, /^How long did Anna go on\?\n5 min, until 16:05/);
  await a.wait(-60); assert.match(a.text, /\n5 min, until 15:05/); const b = open({ kept: plain(a.kept), at: new Date(a.now - 60 * 60000) }); await b.start(); assert.match(b.text, /\n5 min, until 14:05/);
});
test('Chinese sentences with Latin names, and names of one character, are cut where they should be', () => {
  const a = openApp(ID, { inside: ['readNames'] }); a.start();
  for (const [said, ...want] of [
    ['Anna和Ben', 'Anna', 'Ben'], ['Anna、Ben', 'Anna', 'Ben'], ['小李和Ben', '小李', 'Ben'], ['Anna 和 Ben', 'Anna', 'Ben'], ['Élodie和José', 'Élodie', 'José'], ['Anna、Ben和小李三个人', 'Anna', 'Ben', '小李'], ['今天有Anna和我', 'Anna', 'You'], ['Dora来了', 'Dora'], ['还有Dora', 'Dora'], ['和Dora', 'Dora'], ['小李 和 小王', '小李', '小王'],
    ['安娜和本', '安娜', '本'], ['本和安娜', '本', '安娜'], ['安娜、本和小李', '安娜', '本', '小李'], ['我和本', 'You', '本'], ['小李和王和平', '小李', '王和平'], ['王和平和小李', '王和平', '小李'], ['欧阳和平、小李', '欧阳和平', '小李'], ['李和平来了', '李和平'], ['销售部的李和平', '李和平'], ['加藤和和田', '加藤', '和田'],
  ]) for (const one of [false, true]) assert.deepEqual(plain(a.inside.readNames(said, one)), want, said);
});
test('whole sentences around the names, at the start and when somebody joins', () => {
  const a = openApp(ID, { inside: ['readNames'] }); a.start();
  for (const [said, ...want] of [
    ['Here are Anna and Ben', 'Anna', 'Ben'], ['With me are Anna and Ben.', 'Anna', 'Ben'], ['Here with me are Anna and Ben', 'Anna', 'Ben'], ['It was Anna and Ben', 'Anna', 'Ben'], ['I am here with Anna and Ben', 'Anna', 'Ben'], ["I'm here with Anna and Ben", 'Anna', 'Ben'], ['These are Anna and Ben', 'Anna', 'Ben'], ['There were Anna and Ben', 'Anna', 'Ben'],
    ['With me and Ben', 'You', 'Ben'], ['Ian, Itzel and Withers', 'Ian', 'Itzel', 'Withers'], ['Wasim and Heather', 'Wasim', 'Heather'],
  ]) assert.deepEqual(plain(a.inside.readNames(said)), want, said);
  for (const said of ['it was Dora', 'It was Dora who joined.', 'With me is Dora', 'I am here with Dora']) assert.deepEqual(plain(a.inside.readNames(said, true)), ['Dora'], said);
});
test('eight are there and one more is named: it says that eight are the most', async () => {
  const eight = 'Anna, Ben, Carla, Dora, Emil, Finn, Gus and Hana', a = await meeting(eight, { says: [eight, 'and Iris', 'and Ben'] });
  await a.up(); await a.tap(); assert.match(a.text, /Eight people are the most/); assert.doesNotMatch(a.text, /already here/); await a.tap(); assert.match(a.text, /Ben is already here/); await a.down(); assert.equal(rows(a).length, 8);
  const b = await meeting('Anna, Ben, Carla, Dora, Emil, Finn and Gus', { says: ['Anna, Ben, Carla, Dora, Emil, Finn and Gus', 'and Anna and Iris'] }); await b.up(); await b.tap(); assert.match(b.text, /^Is this right\?\nIris/, 'seven and one more is eight');
});
test('the question after an hour can be read with a long name, and has words of its own for the wearer', async () => {
  for (const [lang, names, asks] of [['en', 'Bartholomew and Ben', 'How long did Bartholomew go on?'], ['en', 'me and Ben', 'How long did you go on?'], ['zh', '克里斯托弗、小李', '克里斯托弗后来又说了多久？'], ['zh', '我和小李', '你自己后来又说了多久？'], ['zh-Hant', '我和小李', '你自己後來又說了多久？']]) {
    const a = await meeting(names, { lang }); await a.tap(); for (let i = 0; i < 62; i += 1) await a.wait(1);
    assert.equal(a.text.split('\n')[0], asks); const q = a.screen.shapes.filter((s) => s.text && s.size === 32); assert.equal(q.map((s) => s.text).join(lang === 'en' ? ' ' : ''), asks);
    for (const s of q) assert.ok([...s.text].reduce((n, c) => n + (c > '\u2e7f' ? 32 : 19), 0) <= s.room, `${s.text} has room`);
  }
});
test('in the real locked box, in three languages', async () => {
  const names = { en: 'Anna, Ben, Carla and Ben', zh: '小李、小王、老张和小李', 'zh-Hant': '小李、小王、老張和小李' };
  for (const lang of Object.keys(names)) {
    const r = await tryApp({ code: codeOf(ID), about: aboutOf(ID), lang, steps: [{ say: '' }, 'tap', { say: names[lang] }, 'tap', 'tap', 'tap', ...Array(130).fill('tick'), 'down', 'down', 'tick', 'tick', 'tap', 'up', 'down', 'tap', { say: names[lang].slice(0, 2) }, 'tap', { say: lang === 'en' ? 'Dora' : '小周' }, 'tap', 'tap', 'up', 'up', 'up', 'tap', 'tap', 'up', 'tap', 'down', 'up', 'tap', 'tap'] });
    assert.deepEqual([r.error, r.warnings], ['', []], lang); assert.ok(r.screens.every((s) => s.shapes)); assert.ok(r.screens.some((s) => /little so far|说得少|說得少|说得还少|說得還少/.test(s.words)), lang);
  }
});
}

// ----
// Work Time (work-bars): what it hears, what it counts, and that a forgotten clock invents nothing.
{
const ID = 'work-bars', H = 3600000, MIN = 60000;
const plain = (x) => JSON.parse(JSON.stringify(x));
const day = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m);              // 22 December 2026 is a Tuesday
const three = (more = {}) => ({ work: { projects: [{ id: 'p1', name: 'Website' }, { id: 'p2', name: 'Tax return' }, { id: 'p3', name: 'Client report' }], sel: 'p1', since: 0, seen: 0, stopped: 0, days: {}, next: 3, ...more } });
const names = (a) => a.kept.work.projects.filter((p) => !p.off).map((p) => p.name);
const minutes = (a, date = '2026-12-22') => Object.fromEntries(Object.entries(a.kept.work.days[date] ?? {}).map(([id, t]) => [a.kept.work.projects.find((p) => p.id === id).name, Math.round(t / MIN)]));
/** The bars that are painted, by their light: how long they are together, in dots. */
const long = (a, want) => a.screen.shapes.filter((s) => s.path && want(s)).reduce((n, s) => n + s.path[2] - s.path[0], 0);
/** Opens the menu and taps the row with these words. */
const choose = async (a, words) => { await a.up(); for (let i = 0; i < 5 && !words.test(a.text.split('\n').find((l) => l.startsWith('>'))); i += 1) await a.down(); assert.match(a.text, new RegExp(`> [^\\n]*${words.source}`)); return a.tap(); };
const lit = (s) => s.line === 15, resting = (s) => s.line === 4;

test('it hears one project or several, with and without commas, in English and Chinese', () => {
  const { split } = open(ID, { inside: ['split'] }).inside;
  for (const [said, ...want] of [
    ['Website.', 'Website'], ['website, tax return and client report', 'Website', 'Tax return', 'Client report'], ['Website, tax return, and client report.', 'Website', 'Tax return', 'Client report'], ['website next tax return next client report', 'Website', 'Tax return', 'Client report'],
    ['research and development', 'Research and development'], ["I'm working on the tax return", 'The tax return'], ['Switch to website, please.', 'Website'], ['new project called Garden', 'Garden'], ['New website', 'New website'], ['Start page', 'Start page'], ['Okay, website', 'Website'], ['Website, website', 'Website'], ['Version 2.5', 'Version 2.5'], ['...'], [''],
    ['网站，报税和客户报告。', '网站', '报税', '客户报告'], ['网站 报税 客户报告', '网站', '报税', '客户报告'], ['网站下一个报税', '网站', '报税'], ['换到报税', '报税'], ['我在做客户报告', '客户报告'], ['新项目，花园', '花园'], ['和平饭店', '和平饭店'], ['切換到報稅', '報稅'],
  ]) assert.deepEqual(plain(split(said)), want, said);
});
test('the first screens: it asks, starts the first project, and counts while it is closed', async () => {
  const a = open(ID, { says: ['', 'website, tax return and client report'] });
  await a.start(); assert.match(a.text, /What are you working on/); assert.equal(a.screen.bottom, 'Tap: talk   Swipe: ready names');
  const quiet = open(ID); await quiet.start(); await quiet.many('down', 2); assert.match(quiet.text, /A new project\?\nMail/); await quiet.tap(); assert.match(quiet.text, /^Mail: 0 min\nsince/, 'without a word');
  await a.tap(); assert.match(a.text, /heard nothing/); await a.tap(); assert.match(a.text, /3 new projects[^]*Website\nTax return\nClient report/); assert.equal(a.kept.work, undefined, 'nothing before the yes');
  await a.tap(); assert.match(a.text, /^Website: 0 min\nsince 17:00/); assert.deepEqual(names(a), ['Website', 'Tax return', 'Client report']);
  const b = open(ID, { kept: a.kept, at: day(22, 18, 24) }); await b.start(); assert.match(b.text, /^Website: 1 h 24\nsince 17:00/);
  await b.tap(); assert.match(b.text, /stopped at 18:24/); const c = open(ID, { kept: b.kept, at: day(22, 20) }); await c.start(); assert.match(c.text, /^Website: 1 h 24\nstopped at 18:24/, 'standing still is standing still');
});
test('stopping takes nothing away: a day grown too old goes when the app is next opened', async () => {
  const a = open(ID, { kept: three({ since: +day(22, 23), seen: +day(22, 23), days: { '2026-11-24': { p1: H } } }), at: day(22, 23, 59) });
  await a.start(); await a.wait(2); await a.tap(); assert.match(a.text, /stopped at/i); assert.ok(a.kept.work.days['2026-11-24'], 'still there');
  const b = open(ID, { kept: a.kept, at: day(23, 0, 2) }); await b.start(); assert.equal(b.kept.work.days['2026-11-24'], undefined);
});
test('closed while it counts: the first screen says for what and since when, and nothing once it stands still', async () => {
  for (const [lang, want] of [['en', /^Website since 2:05 PM$/], ['zh', /^Website，.*2:05.* 开始$/], ['zh-Hant', /^Website，.*2:05.* 開始$/]]) {
    const a = open(ID, { kept: three(), at: day(22, 14, 5), lang, hour12: true }); await a.start(); assert.equal(a.home, null); await a.tap(); a.wait(1); assert.match(a.home.text, want);
    a.wait(60); assert.match(a.home.text, want, 'it stays for as long as it counts');
    const again = open(ID, { kept: a.kept, at: day(22, 15, 10), lang, hour12: true }); await again.start(); assert.match(again.home.text, want); await again.tap(); assert.equal(again.home, null);
  }
  const a = open(ID, { kept: three(), at: day(22, 14) }); await a.start(); await a.tap(); await a.down(); assert.match(a.home.text, /^Tax return since/);
});
test('a swipe hands the clock on; a tap stops and starts it; the bars are as long as the time', async () => {
  const a = open(ID, { kept: three() }); await a.start(); assert.match(a.text, /stopped/); await a.tap(); await a.wait(60); await a.down(); assert.match(a.text, /^Tax return: 0 min\nsince 18:00/);
  await a.wait(30); assert.ok(Math.abs(long(a, lit) / long(a, resting) - 0.5) < 0.02, 'half an hour is half as long as an hour');
  const was = long(a, lit) + long(a, resting); await a.tap(); assert.equal(long(a, lit), 0, 'nothing bright while it stands'); assert.equal(long(a, resting), was); await a.wait(20); assert.deepEqual(minutes(a), { Website: 60, 'Tax return': 30 });
  await a.down(); assert.match(a.text, /^Client report: 0 min\nstopped/, 'choosing starts nothing'); await a.down(); await a.tap(); await a.wait(5); assert.match(a.text, /^Website: 1 h 5\n/);
});
test('under the name stands since when it counts, and what the whole day has', async () => {
  const kept = (more) => three({ days: { '2026-12-22': { p1: 65 * MIN, p2: 5 * H } }, ...more }), at = day(22, 16);
  const a = open(ID, { at, kept: kept({ since: +day(22, 15, 20), seen: +day(22, 15, 20) }), hour12: true }); await a.start(); assert.match(a.text, /^Website: 1 h 45\nsince 3:20 PM {3}today 6 h 45\n/); assert.doesNotMatch(JSON.stringify(a.screen), /[Cc]ounting/);
  await a.tap(); assert.match(a.text, /^Website: 1 h 45\nstopped at 4:00 PM {3}today 6 h 45\n/); assert.match(JSON.stringify(a.screen.shapes), /"Today {3}6 h 45 {3}stopped at 4:00 PM"/);
  for (const [lang, says] of [['zh', '15:20开始   今天6小时45分'], ['zh-Hant', '15:20開始   今天6小時45分']]) { const b = open(ID, { at, lang, kept: kept({ since: +day(22, 15, 20), seen: +day(22, 15, 20) }) }); await b.start(); assert.ok(b.text.includes(says), b.text); }
  const one = open(ID, { at, kept: three({ days: { '2026-12-22': { p1: H } } }) }); await one.start(); assert.doesNotMatch(one.text, /today/, 'the large number says it already');
});
test('the picture stays the same between two minutes', async () => {
  const a = open(ID, { kept: three() }); await a.start(); await a.tap(); await a.wait(1); const n = a.drawn.length;
  for (let i = 0; i < 50; i += 1) await a.wait(1 / 60); assert.equal(a.drawn.length, n); await a.wait(0.2); assert.equal(a.drawn.length, n + 1);
});
test('midnight splits the day, and yesterday can be looked at', async () => {
  const a = open(ID, { at: day(22, 23, 20), kept: three() }); await a.start(); await a.tap(); await a.wait(70); assert.match(a.text, /^Website: 30 min\nsince midnight/);
  await a.tap(); assert.deepEqual([minutes(a), minutes(a, '2026-12-23')], [{ Website: 40 }, { Website: 30 }]);
  await choose(a, /Earlier/); assert.match(a.text, /^Yesterday: 40 min\nWebsite: 40 min/); assert.equal(a.screen.bottom, 'Tap: back'); await a.tap(); assert.match(a.text, /stopped at 0:30/);
  const b = open(ID, { at: day(25, 9), kept: a.kept }); await b.start(); assert.match(b.text, /^Website: 0 min\nstopped\n/); await choose(b, /Earlier/); assert.match(b.text, /^Wed 23: 30 min/, 'the last day with time in it, not an empty yesterday'); assert.equal(b.screen.bottom, 'Tap: back   Down: earlier'); await b.down(); assert.match(b.text, /^Tue 22: 40 min/); assert.doesNotMatch(b.screen.bottom, /Down/);
});
test('midnight takes the only earlier day away while it is looked at: back to the bars, and in the menu the frame stays on a row', async () => {
  const kept = () => { const k = three(); k.work.days = { '2026-11-24': { p1: 40 * MIN } }; return k; };
  const a = open(ID, { at: day(22, 23, 59), kept: kept() }); await a.start(); await choose(a, /Earlier/); assert.match(a.text, /40 min/); await a.wait(2); assert.match(a.text, /^Website: 0 min/); await a.up(); assert.doesNotMatch(a.text, /Earlier/);
  const b = open(ID, { at: day(22, 23, 59), kept: kept() }); await b.start(); await b.up(); await b.up(); assert.match(b.text, /> Back/); await b.wait(2); assert.match(b.text, /> Back/); assert.doesNotMatch(b.text, /Earlier/);
});
test('after three hours without a touch it asks, and counts only what the answer says', async () => {
  const begin = async () => { const a = open(ID, { at: day(22, 9), kept: three() }); await a.start(); await a.tap(); return a.kept; };
  const a = open(ID, { at: day(22, 11, 50), kept: await begin() }); await a.start(); assert.match(a.text, /^Website: 2 h 50/, 'not yet');
  const b = open(ID, { at: day(22, 13, 40), kept: await begin() }); await b.start(); assert.match(b.text, /Did you work on Website\nuntil now\?\nThat is 4 h 40/); assert.deepEqual(minutes(b), {});
  await b.tap(); assert.match(b.text, /^Website: 4 h 40\nsince 9:00/, 'yes: it goes on');
  const c = open(ID, { at: day(22, 13, 40), kept: await begin() }); await c.start(); await c.many('down', 3); assert.match(c.text, /until 12:30\?/); await c.up(); await c.down(); await c.tap(); assert.match(c.text, /^Website: 3 h 30\nstopped at 12:30/); assert.deepEqual(minutes(c), { Website: 210 });
  const d = open(ID, { at: day(23, 9), kept: await begin() }); await d.start(); assert.match(d.text, /until yesterday 12:00\?\nThat is 3 h/, 'a whole night is not the first guess'); await d.wait(1); await d.up(); await d.many('down', 1); await d.tap(); assert.deepEqual([minutes(d), minutes(d, '2026-12-23')], [{ Website: 180 }, {}]);
  const e = open(ID, { at: day(25, 9), kept: await begin() }); await e.start(); for (let i = 0; i < 40; i += 1) { await e.up(); assert.ok(!/until now/.test(e.text) && Number(e.text.match(/That is (\d+) h/)?.[1] ?? 0) <= 12, e.text); }
  const f = open(ID, { at: day(22, 9), kept: await begin() }); await f.start(); await f.wait(200); assert.match(f.text, /until now\?/, 'also while it is open'); await f.wait(900); assert.match(f.text, /until yesterday 12:00\?/); await f.down(); await f.tap(); assert.deepEqual(minutes(f), { Website: 150 });
  const g = open(ID, { at: day(22, 9), kept: await begin() }); await g.start(); await g.wait(200); await g.down(); await g.up(); await g.wait(30); assert.match(g.text, /until now\?\nThat is 3 h 50/); await g.tap(); assert.match(g.text, /^Website: 3 h 50\nsince/);
});
test('looking or touching is a sign of life; the reminder comes three hours after the last one, and not while it stands', async () => {
  const a = open(ID, { at: day(22, 9), kept: three() }); await a.start(); await a.tap(); assert.deepEqual(a.reminders.map((r) => r.when), [+day(22, 12)]); assert.match(a.reminders[0].text, /^Website has been counting/);
  const b = open(ID, { at: day(22, 11), kept: a.kept }); await b.start(); assert.equal(b.reminders[0].when, +day(22, 14)); const c = open(ID, { at: day(22, 13, 30), kept: b.kept }); await c.start(); assert.match(c.text, /^Website: 4 h 30/); await c.tap(); assert.equal(c.reminders.length, 0);
});
test('any project by its name: known, misheard, half said, new', async () => {
  const say = async (said, kept = three()) => { const a = open(ID, { kept, says: [said] }); await a.start(); await a.up(); await a.tap(); return a; };
  let a = await say('switch to tax return'); assert.match(a.text, /^Tax return: 0 min\nsince/);
  a = await say('Web sight.'); assert.match(a.text, /From your list\?\nWebsite/); await a.down(); assert.match(a.text, /A new project\?\nWeb sight/); await a.down(); assert.match(a.text, /Something else/); await a.tap(); assert.match(a.text, /heard nothing/); await a.down(); assert.deepEqual(names(a).length, 3);
  a = await say('report'); assert.match(a.text, /From your list\?\nClient report/); await a.tap(); assert.match(a.text, /^Client report: 0 min\nsince/);
  a = await say('Website 2'); assert.match(a.text, /A new project\?\nWebsite 2/); await a.tap(); assert.equal(names(a).length, 4);
  a = await say('website two', a.kept); assert.match(a.text, /^Website 2: 0 min\nsince/);
  a = await say('garden, hiring, taxes, office'); assert.match(a.text, /3 new projects/); await a.tap(); assert.equal(names(a).length, 6); a = await say('party', a.kept); assert.match(a.text, /Six projects are the most/); assert.equal(names(a).length, 6);
  const none = open(ID, { kept: three({ since: +day(22, 16) , seen: +day(22, 16) }) }); await none.start(); await none.up(); await none.tap(); assert.match(none.text, /heard nothing/); await none.down(); assert.match(none.text, /^Website: 1 h\nsince 16:00/, 'the clock went on');
});
test('two projects joined by "and" are offered as two, first when one is on the list', async () => {
  const hear = async (said, kept = three(), lang = 'en') => { const a = open(ID, { kept, says: [said], lang }); await a.start(); if (kept.work) await a.up(); await a.tap(); return a; };
  let a = await hear('website and garden'); assert.match(a.text, /^A new project\?\nGarden\n/); await a.down(); assert.match(a.text, /\nWebsite and garden\n/); await a.up(); await a.up(); await a.tap(); assert.deepEqual(names(a), ['Website', 'Tax return', 'Client report', 'Garden']); assert.match(a.text, /^Garden: 0 min\nsince/);
  a = await hear('web site and tax returns', {}); assert.match(a.text, /\nWeb site and tax returns\n/); await a.down(); assert.match(a.text, /^2 new projects\?\nWeb site\nTax returns/); await a.tap(); assert.equal(names(a).length, 2);
  a = await hear('tax returns and website'); assert.match(a.text, /^From your list\?\nTax return\n/);
  const zh = { work: { ...three().work, projects: [{ id: 'p1', name: '网站' }] } };
  a = await hear('网站和花园', zh, 'zh'); assert.match(a.text, /^新项目？\n花园\n/);
  a = await hear('和平饭店', zh, 'zh'); assert.match(a.text, /\n和平饭店\n/); await a.down(); assert.match(a.text, /再说一遍/, 'one name stays one');
  a = await hear('research and development', { work: { ...three().work, projects: [{ id: 'p1', name: 'Development plan' }] } }); assert.match(a.text, /\nResearch and development\n/);
});
test('a project on the list is known in the words people put around it', async () => {
  for (const [said, is, lang = 'en'] of [['back to website', 'Website'], ['website again', 'Website'], ['back to the website', 'Website'], ['tax return project', 'Tax return'], ['继续做报税', '报税', 'zh'], ['报税的事', '报税', 'zh'], ['回到报税', '报税', 'zh'], ['繼續做報稅', '報稅', 'zh-Hant']]) {
    const kept = three(); kept.work.projects.push({ id: 'p4', name: lang === 'zh-Hant' ? '報稅' : '报税' });
    const a = open(ID, { kept, says: [said], lang }); await a.start(); await a.up(); await a.tap(); assert.ok(a.text.startsWith(`${is}: 0`), `${said}: ${a.text}`); assert.equal(names(a).length, 4); assert.ok(a.kept.work.since);
  }
  const a = open(ID, { says: ['back to school'] }); await a.start(); await a.tap(); assert.match(a.text, /\nBack to school\n/, 'it can also be a name');
});
test('a project that was taken off comes back by the same phrases as one on the list', async () => {
  for (const said of ['website', 'the website', 'back to website', 'website again', 'website, the website']) {
    const kept = three({ days: { '2026-12-22': { p1: H } }, sel: 'p2' }); kept.work.projects[0].off = true;
    const a = open(ID, { kept, says: [said] }); await a.start(); await a.up(); await a.tap(); await a.tap(); assert.match(a.text, /^Website: 1 h\nsince/, said); assert.deepEqual(names(a), ['Tax return', 'Client report', 'Website']);
  }
});
test('a clock that is put back loses nothing, open or closed, and an unanswered question stays', async () => {
  const run = async (hours) => { const a = open(ID, { at: day(22, 9), kept: three() }); await a.start(); await a.tap(); for (let i = 0; i < hours; i += 1) await a.wait(60); return a; };
  const a = await run(2); await a.wait(-150); assert.match(a.text, /^Website: 2 h\nsince 6:30/); await a.wait(10); await a.tap(); assert.match(a.text, /^Website: 2 h 10\nstopped at 8:40/); assert.deepEqual(minutes(a), { Website: 130 });
  const b = open(ID, { at: day(22, 8, 30), kept: (await run(2)).kept }); await b.start(); assert.match(b.text, /^Website: 2 h\nsince 6:30/); await b.tap(); assert.deepEqual(minutes(b), { Website: 120 });
  const c = await run(4); assert.match(c.text, /until now\?/); await c.wait(-90); assert.match(c.text, /until now\?\nThat is 4 h/); assert.deepEqual(minutes(c), {}); await c.tap(); await c.tap(); assert.deepEqual(minutes(c), { Website: 240 });
  const d = await run(1); await d.wait(-0.1); assert.match(d.text, /since 9:00/, 'a few seconds are no matter');
  const e = await run(2); await e.wait(-60); assert.deepEqual(minutes(e), {}, 'nothing before the answer'); assert.deepEqual(e.reminders.map((r) => r.when), [+day(22, 11)]);
  await e.wait(59); assert.match(e.text, /^Website: 2 h 59/); await e.wait(2); assert.match(e.text, /until now\?\nThat is 3 h 1\n/); assert.deepEqual(minutes(e), {});
});
test('four weeks are kept by their age, all of them are shown, and the words say so', async () => {
  const days = { '2026-01-10': { p1: H }, '2026-11-23': { p1: H }, '2026-11-24': { p4: 2 * H } }; for (let d = 10; d < 22; d += 1) days[`2026-12-${d}`] = { p1: H };
  const kept = three({ days }); kept.work.projects.push({ id: 'p4', name: 'Garden', off: true });
  const a = open(ID, { kept, says: ['garden'] }); await a.start(); await a.tap(); await a.tap(); assert.deepEqual(Object.keys(a.kept.work.days).sort().slice(0, 2), ['2026-11-24', '2026-12-10']);
  await choose(a, /Earlier/); const seen = new Set(); for (let i = 0; i < 14; i += 1) { seen.add(a.text.split('\n')[0]); await a.down(); } assert.equal(seen.size, 13); assert.match(a.text, /^Tue 24: 2 h\nGarden: 2 h/);
  const only = open(ID, { kept: three({ days: { '2026-01-10': { p1: H } } }) }); await only.start(); assert.deepEqual(only.kept.work.days, {}, 'opening is enough');
  await a.tap(); await choose(a, /Take off/); assert.match(JSON.stringify(a.screen.shapes), /stays in Earlier days for four weeks/);
});
test('a name is put right, and a project taken off keeps its time and comes back', async () => {
  const a = open(ID, { kept: three(), says: ['Webshop', 'tax return', 'webshop'] }); await a.start(); await a.tap(); await a.wait(25);
  await choose(a, /Rename/); assert.match(a.text, /The right name\?\nWebshop/); await a.tap(); assert.match(a.text, /^Webshop: 25 min\nsince/);
  await choose(a, /Rename/); assert.match(a.text, /on your list already/); await a.down(); assert.deepEqual(names(a), ['Webshop', 'Tax return', 'Client report']);
  await choose(a, /Take off/); assert.match(a.text, /Take it off/); await a.down(); assert.equal(names(a).length, 3, 'a swipe keeps it'); await choose(a, /Take off/); await a.tap(); assert.match(a.text, /^Tax return: 0 min\nstopped/); assert.doesNotMatch(a.text, /Webshop/);
  assert.match(a.text, /stopped[^\n]* {3}today 25 min/); await a.up(); assert.doesNotMatch(a.text, /Earlier/, 'there are none yet'); await a.tap(); await a.tap(); assert.match(a.text, /^Webshop: 25 min\nsince/);
  for (let i = 0; i < 3; i += 1) { await choose(a, /Take off/); await a.tap(); } assert.match(a.text, /What are you working on/);
});
test('the night the clocks change counts real minutes', async () => {
  const back = clocksOf('Europe/Berlin');
  try {                                                                    // from 23:30 to 3:25, and the hour from 2 to 3 does not exist
    const a = open(ID, { at: new Date(Date.UTC(2027, 2, 27, 22, 30)), kept: three() }); await a.start(); await a.tap(); await a.wait(175); await a.tap();
    assert.match(a.text, /stopped at 3:25/); assert.deepEqual([minutes(a, '2027-03-27'), minutes(a, '2027-03-28')], [{ Website: 30 }, { Website: 145 }]);
  } finally { back(); }
});
test('any touch in any order, in three languages: the line fits, no picture is too bright, and no time is made up', async () => {
  let seed = 5; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const said = ['website, tax return and client report', 'a very long name for the winter newsletter project that nobody can say in one breath', 'garden', '', '网站，报税和客户报告', '第二个花园计划', 'hiring next office'];
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const at = day(20, 8), a = open(ID, { lang, at, says: Array.from({ length: 300 }, () => said[random(said.length)]) }); await a.start();
    for (let i = 0; i < 400; i += 1) { const what = random(9); if (what < 4) await a.tap(); else if (what < 6) await a.down(); else if (what < 8) await a.up(); else await a.wait([0.1, 3, 45, 700][random(4)]); }
    for (const s of a.drawn) {
      assert.ok(!under(s.bottom, '').endsWith('...'), s.bottom);
      const light = s.shapes.reduce((n, x) => n + (x.box ? x.box[2] * x.box[3] * (x.fill ?? 0) : x.area ? (Math.max(...x.area.filter((_, i) => i % 2 === 0)) - x.area[0]) * 30 * x.fill : 0) / 15, 0); assert.ok(light < 18000, `${light}`);
    }
    for (const [d, x] of Object.entries(a.kept.work.days)) assert.ok(Object.values(x).reduce((n, t) => n + t, 0) <= 24 * H && Object.values(x).every((t) => t >= 0), d);
    const b = open(ID, { lang, kept: a.kept, at: new Date(a.now) }); await b.start(); assert.ok(b.text);
  }
});
test('in the real locked box, in three languages', async () => {
  await Promise.all([['en', 'website, tax return and garden', /since \d/], ['zh', '网站，报税和花园', /\d(?: [AP]M )?开始/], ['zh-Hant', '網站，報稅和花園', /\d(?: [AP]M )?開始/]].map(async ([lang, say, is]) => {
    const r = await tryApp({ code: codeOf(ID), about: aboutOf(ID), lang, steps: [{ say }, 'tap', 'tap', { wait: 120000 }, 'down', 'tap', 'up', 'down', 'tap', 'down', 'tap', 'tap', { wait: 4 * H }, 'down', 'tap'], answers: { listen: '' } });
    assert.deepEqual([r.error, r.warnings], ['', []], lang); assert.ok(r.screens.every((s) => s.shapes)); assert.ok(r.screens.some((s) => is.test(s.words)), lang);
  }));
});
}
