// The apps that come with CanUEven as people met them in an ordinary week, part a: what went wrong for them, step by step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, hears } from './fixtures/glassapp.mjs';

const at = (h, m = 0) => new Date(2026, 11, 22, h, m), times = (a) => a.reminders.map((r) => [new Date(r.when).toTimeString().slice(0, 5), r.text]);

// ---- Door Run
test('Door Run: a word when it is time to begin, not only when it is time to be out', async () => {
  const early = await hears('door-run', 'We leave at quarter past eight', { at: at(6, 50) });
  assert.deepEqual(times(early), [['07:35', 'Start now: Wash. You leave at 8:15.'], ['08:15', 'Time to leave. Out of the door!']]);
  assert.deepEqual(times(await hears('door-run', '我们八点一刻出门', { at: at(6, 50) }))[0], ['07:35', '现在开始：洗漱。8:15出门。']);
  assert.equal((await hears('door-run', 'We leave at quarter past eight', { at: at(7, 50) })).reminders.length, 1, 'the start is behind you');
  const a = open('door-run', { at: at(7), kept: early.kept, says: ['the airport'] }); await a.start(); assert.equal(a.reminders.length, 2);
  await a.tap(); assert.deepEqual(times(a).map(([t]) => t), ['08:15'], 'begun: no more word to begin');
  await a.up(); assert.equal(a.reminders.length, 2); await a.down(); await a.tap();
  assert.deepEqual(times(a)[0], ['07:22', 'Start now: Shower. You leave at 8:15.'], 'other steps begin at another time');
});

test('Door Run: one swipe too many does not lose the morning', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const { kept } = await hears('door-run', 'We leave at quarter past eight', { at: at(7, 30) });
    const a = open('door-run', { at: at(7, 36), lang, kept }); await a.start(); await a.tap(); const main = a.text; await a.up(); await a.up();
    assert.match(a.text, lang === 'en' ? /Run stopped\.\nLeave at 8:15 again\?[^]*Tap: go on   Swipe: new run/ : /停下了[^]*轻点：继续   滑动：重新开始/); assert.equal(a.home, null); assert.equal(a.reminders.length, 0);
    await a.tap(); assert.match(a.text, /First: Wash|先洗漱/); assert.ok(a.home); assert.equal(times(a).at(-1)[0], '08:15'); await a.tap(); assert.equal(a.text, main);
  }
});
test('Door Run: after a stop a swipe goes to a new run, with the same steps', async () => {
  const a = open('door-run', { at: at(7), says: ['8:15', 'nine'] }); await a.start(); await a.down(); await a.tap(); assert.match(a.text, /Wake the kids/);
  await a.up(); await a.up(); assert.match(a.text, /Say when you leave[^]*School run[^]*Tap: talk/); await a.tap(); assert.match(a.text, /Leave 9:00/);
});
test('Door Run is asked and told in ordinary words with the app closed', async () => {
  const { kept } = await hears('door-run', '我们八点一刻走', { at: at(7) }); assert.equal(new Date(kept.state.run.leave).toTimeString().slice(0, 5), '08:15');
  for (const said of ['when do I have to leave', 'when do I leave', '我们几点走']) assert.match((await hears('door-run', said, { at: at(7), kept }))?.text ?? '', /8:15/, said);
  for (const said of ['我们一步一步走', '我们明天一起走', '我们几点能走', 'when do I have to leave the EU']) assert.ok(!(await hears('door-run', said, { at: at(7), kept }))?.mine, said);
});

// ---- Time Plan
const hour = (t) => new Date(t).toTimeString().slice(0, 5).replace(/^0/, ''), laid = (a) => (a.kept.plan?.blocks ?? []).map((b) => `${hour(b.from)} ${b.title} ${b.min}`).join(' | ');
async function plan(said, more = {}) { const a = open('two-hour-plan', { says: [said], at: at(9), lang: /\p{Script=Han}/u.test(said) ? 'zh' : 'en', ...more }); await a.start(); await a.tap(); return a; }
test('Time Plan: a call at half past nine is at half past nine, and what comes before it fits in front', async () => {
  for (const [said, want] of [
    ['finish the slides and call Tom at half past nine', '9:00 Finish the slides 30 | 9:30 Call Tom at half past nine 90'],
    ['mail 20 minutes, then the call with Tom at ten, then the report', '9:00 Mail 20 | 9:20 Free 40 | 10:00 The call with Tom at ten 30 | 10:30 The report 30'],
    ['the report until ten, then mail', '9:00 The report until ten 60 | 10:00 Mail 60'], ['mail, call Tom at nine thirty for 20 minutes, slides', '9:00 Mail 30 | 9:30 Call Tom at 9:30 20 | 9:50 Slides 70'],
    ['slides, interview from 9:30 to 10, notes', '9:00 Slides 30 | 9:30 Interview from 9:30 to 10 30 | 10:00 Notes 60'], ['slides, then at ten, call Tom', '9:00 Slides 60 | 10:00 At ten call Tom 60'],
    ['写报告，十点给汤姆打电话，然后回邮件', '9:00 写报告 60 | 10:00 十点给汤姆打电话 30 | 10:30 回邮件 30'], ['写报告十点给汤姆打电话', '9:00 写报告 60 | 10:00 十点给汤姆打电话 60'], ['寫報告到十點，然後回郵件', '9:00 寫報告到十點 60 | 10:00 回郵件 60'],
    ['回邮件，九点四十分开会', '9:00 回邮件 40 | 9:40 9:40开会 80'], ['十点前写完报告，回邮件', '9:00 十点前写完报告 60 | 10:00 回邮件 60'],
    // these name no time of day
    ['look at two reports, email', '9:00 Look at two reports 60 | 10:00 Email 60'], ['review the past two weeks, email', '9:00 Review the past two weeks 60 | 10:00 Email 60'], ['做一点家务，写报告', '9:00 做一点家务 60 | 10:00 写报告 60'],
  ]) assert.equal(laid(await plan(said)), want, said);
});
test('Time Plan: the call stays at ten, begun late or done early, and free time can be ended', async () => {
  const a = await plan('mail, then the call with Tom at ten, then the report'); await a.wait(10); await a.tap();
  assert.equal(laid(a), '9:10 Mail 50 | 10:00 The call with Tom at ten 35 | 10:35 The report 35'); await a.wait(20); await a.tap();
  assert.equal(laid(a), '9:10 Mail 20 | 9:30 Free 30 | 10:00 The call with Tom at ten 35 | 10:35 The report 35'); assert.match(a.text, /NOW: Free/); assert.equal(times(a)[0][0], '10:00');
  const b = open('two-hour-plan', { at: at(9, 40), kept: structuredClone(a.kept) }); await b.start(); await b.tap(); assert.match(b.text, /NOW: The call with Tom/, 'a touch ends the free time');
  await a.wait(31); await a.tap(); await a.wait(1); await a.tap(); assert.match(a.text, /All done/); await a.wait(60); assert.deepEqual(a.kept.plan.last.items.map((x) => x.title), ['Mail', 'The call with Tom at ten', 'The report'], 'free time is nothing to do again');
});
test('Time Plan says so when something cannot be at its time', async () => {
  for (const [said, want] of [['mail 90 minutes, call Tom at ten', /Not at its time: Call Tom at ten/], ['slides, lunch at noon', /Not at its time: Lunch at noon/], ['写报告九十分钟，十点开会', /时间对不上：十点开会/], ['slides, call Tom at ten', /Your next two hours/]]) assert.match((await plan(said)).text, want, said);
});
test('Time Plan hears the usual Chinese order: 写一个小时报告 is one thing', async () => {
  const { understand } = open('two-hour-plan', { inside: ['understand'] }).inside, heard = (s) => understand(s).map((x) => x.title + (x.said || '')).join(' | ');
  for (const [said, want] of [['写一个小时报告，然后回邮件', '写报告60 | 回邮件'], ['先开半个小时的会，然后写一小时方案', '开会30 | 写方案60'], ['看二十分钟邮件，然后写一个半小时的报告', '看邮件20 | 写报告90'], ['寫一個小時報告，然後開半小時會', '寫報告60 | 開會30'], ['学习一小时英语，睡二十分钟', '学习英语60 | 睡20'],
    ['跑三十分钟写报告', '跑30 | 写报告'], ['学习一小时看书', '学习60 | 看书'], ['写报告一个半小时回邮件20分钟', '写报告90 | 回邮件20']]) assert.equal(heard(said), want, said);
});
test('Time Plan: minutes corrected while speaking are corrected, and "no sorry" is nothing to do', async () => {
  const { understand } = open('two-hour-plan', { inside: ['understand'] }).inside, heard = (s) => understand(s).map((x) => x.title + (x.said ? ` ${x.said}` : '')).join(' | ');
  for (const [said, want] of [['Mail for twenty minutes, no sorry, thirty minutes, and then the report', 'Mail 30 | The report'], ['mail 20 minutes, no, 30 minutes, then the report', 'Mail 30 | The report'], ['mail 20 minutes, I mean 30, then the report', 'Mail 30 | The report'], ['mail 20 minutes. Sorry, 30 minutes. Then the report.', 'Mail 30 | The report'],
    ['回邮件20分钟，不对，30分钟，然后写报告', '回邮件 30 | 写报告'], ['回郵件20分鐘，不對，30分鐘，然後寫報告', '回郵件 30 | 寫報告'],
    ['mail 20 minutes, no meetings, 30 minutes report', 'Mail 20 | No meetings | Report 30'], ['mail 20 minutes, wait 10 minutes, report 30 minutes', 'Mail 20 | Wait 10 | Report 30']]) assert.equal(heard(said), want, said);
});

// ---- Big Climb
test('Big Climb: the name of a class is no number of tests, and the pile you are on stays', async () => {
  const a = open('big-climb', { at: at(9), says: ['28 essays by Friday'] }); await a.start(); await a.tap(); await a.tap(); const { kept } = a;
  for (const said of ["I have to mark 7b's tests by Friday", 'I have to mark the 9C tests by Friday', 'I have to grade 7 B papers by Friday']) assert.ok(!(await hears('big-climb', said, { at: at(9), kept }))?.mine, said);
  assert.match((await hears('big-climb', 'I marked three essays', { at: at(9), kept })).text, /^25 essays to go/);
  const { understand } = open('big-climb', { inside: ['understand'] }).inside, many = (s) => { const u = understand(s, +at(9), 'en'); return u && `${u.total} ${u.unit}`; };
  for (const [said, want] of [["mark 7b's tests, there are 24, by Monday", '24 things'], ['30 tests for 10a by Monday', '30 tests'], ['3k words by Friday', '3000 words'], ['28 essays i think by Friday', '28 essays'], ['7 books by Friday', '7 books']]) assert.equal(many(said), want, said);
});

// ---- Home By
test('Home By: with nothing said yet the first touch says your own day, and the sample can be tried after a swipe', async () => {
  for (const [lang, own, off, said] of [['en', /Tap: say your own day   Swipe: next$/, /Tap: not today   Swipe: next$/, 'the report two hours'], ['zh', /轻点：说说你的一天   滑动：下一项$/, /轻点：今天不做/, '报告两小时'], ['zh-Hant', /輕點：說說你的一天/, /輕點：今天不做/, '報告兩小時']]) {
    const a = open('home-by', { lang, at: at(9) }); await a.start(); assert.match(a.text, own); await a.say(said); await a.wait(1);
    assert.equal(a.kept.day.own[0].min, 120, lang); assert.doesNotMatch(a.text, /sample|示例/);
    const b = open('home-by', { lang, at: at(9) }); await b.start(); await b.down(); await b.up(); assert.match(b.text, off);
  }
});
test('Home By says "Now" only for what is running: before that it is "First", and a touch can start it', async () => {
  for (const [lang, first, now, key] of [['en', 'First: Report', 'Now: Report', /Tap: change or start   Swipe: next piece$/], ['zh', '先做：Report', '现在：Report', /轻点：修改或开始   滑动：下一项$/], ['zh-Hant', '先做：Report', '現在：Report', /輕點：修改或開始   滑動：下一項$/]]) {
    const a = open('home-by', { lang, at: at(9), kept: { day: { own: [{ id: 'r', name: 'Report', min: 120, guess: false, came: false, day: '2026-12-22' }], leave: 1020 } } }); await a.start(); await a.wait(1);
    assert.ok(a.text.includes(first) && !a.text.includes(now), a.text); assert.match(a.text, key);
    await a.tap(); await a.down(); await a.tap(); await a.wait(1); assert.ok(a.text.includes(now) && !a.text.includes(first), a.text); assert.doesNotMatch(a.text, key);
  }
});
test('"When can I go home today?" is Home By\'s question, and the bank is not', async () => {
  for (const said of ['When can I go home?', 'When can I go home today?', 'When can I leave today?', 'When will I be done today?', 'When can I stop working?', 'When will I finish work today?', 'Can I go home yet?', 'Am I done today?', '我今天几点能下班']) assert.ok((await hears('home-by', said, { at: at(9) }))?.found.ask, said);
  for (const said of ['When can I leave Berlin?', 'When will I be done with school?', 'When can I go home with the baby?', 'When will it finish?', 'When can I stop taking the pills?']) assert.equal(await hears('home-by', said, { at: at(9) }), null, said);
});
