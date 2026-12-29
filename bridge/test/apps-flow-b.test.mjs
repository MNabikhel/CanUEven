// The apps that come with CanUEven as people met them in an ordinary week, part b: what went wrong for them, step by step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, hears } from './fixtures/glassapp.mjs';
import { pixelsOf } from '../glasses/text.js';

const day = (h, m = 0) => new Date(2026, 11, 29, h, m), clock = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };      // a Tuesday
const waiting = (a) => a.reminders.map((r) => clock(r.when)).sort();

// ---- Promises
test('Promises: what is promised for later today reminds you today, and the card says when', async () => {
  for (const [said, at, when, lang = 'en'] of [
    ['call Anna at 4 today', day(14), '16:00'], ['call Anna today at 4', day(14), '16:00'], ['call Anna this afternoon', day(14), '15:00'], ['call Anna tonight', day(14), '19:00'], ['call Anna tonight at ten', day(9, 30), '22:00'], ['call Anna tonight at eleven fifty', day(14), '23:50'], ['call Anna today', day(14), '17:00'], ['call Anna today', day(18), '20:00'], ['call Anna today', day(7), '9:00'],
    ['send the budget by 5 today', day(14), '16:30'], ['send the budget today by 5', day(16, 45), '17:00'],
    ['今天下午四点给安娜打电话', day(14), '16:00', 'zh'], ['今晚给安娜打电话', day(14), '19:00', 'zh'], ['今晚十点给安娜打电话', day(9, 30), '22:00', 'zh'], ['今天五点前把预算发给小李', day(14), '16:30', 'zh'], ['今天下午四點給安娜打電話', day(14), '16:00', 'zh-Hant'],
  ]) {
    const a = open('promises', { lang, at }); await a.start(); await a.say(said); assert.ok(a.text.includes(lang === 'en' ? `today, I remind you at ${when}` : `今天，${when}提醒你`), `${said}\n${a.text}`);
    await a.tap(); assert.deepEqual(waiting(a), [when], said); assert.match(a.reminders[0].text, /Anna|budget|安娜|预算/);
    const again = open('promises', { lang, at: new Date(a.now + 60000), kept: a.kept }); await again.start(); assert.deepEqual(waiting(again), [when], `opened again: ${said}`);
  }
});
test('Promises: a reminder that has come does not come again by itself, and nothing is said about one that cannot come', async () => {
  const kept = { items: [{ text: 'Call Anna at 4', due: '2026-12-29' }] };
  const a = open('promises', { kept: structuredClone(kept), at: day(16, 10) }); await a.start(); assert.deepEqual(waiting(a), []);
  const b = open('promises', { kept: structuredClone(kept), at: day(7) }); await b.start(); assert.deepEqual(waiting(b), ['16:00', '9:00'], 'in the morning, and at its hour');
  const c = open('promises', { at: day(21, 30) }); await c.start(); await c.say('call Anna today'); assert.match(c.text, /by today, Tue 29 Dec/); await c.tap(); assert.deepEqual(waiting(c), []);
  const d = open('promises', { at: day(14) }); await d.start(); await d.say('call Anna at 4 tomorrow'); assert.match(d.text, /by tomorrow, Wed 30 Dec/); await d.tap(); assert.deepEqual(waiting(d), ['9:00']);
});
test('Promises: two for the same hour today come as one reminder', async () => {
  const a = open('promises', { at: day(14), kept: { items: [{ text: 'Call Anna at 4', due: '2026-12-29' }, { text: 'Send the budget at 4', due: '2026-12-29' }, { text: 'Water the plants', due: '2026-12-29' }] } }); await a.start();
  assert.deepEqual(a.reminders.map((r) => `${clock(r.when)} ${r.text}`), ['16:00 Today: Call Anna at 4 and 1 more', '17:00 Today: Water the plants']);
});
test('Promises: said with the app closed, today has its reminder too', async () => {
  for (const [said, want] of [['I promised to call Anna today at 4', /^Noted\.\nCall Anna at 4\ntoday, I remind you at 16:00/], ['我答应了今天下午四点给安娜打电话', /^记下了。\n四点给安娜打电话（下午）\n今天，16:00提醒你/], ['我答应了小李今天五点前交报告', /五点前交报告（小李）\n今天，16:30提醒你/]]) { const r = await hears('promises', said, { at: day(14) }); assert.match(r.text, want); assert.equal(r.reminders.length, 1, said); }
});
test('Promises: the hour behind the day does not hide the day', async () => {
  const { inside } = open('promises', { inside: ['understand'] });
  for (const [said, text, due] of [['call Anna tomorrow at four', 'Call Anna at four', '2026-12-30'], ['see Tom Friday morning at 9.', 'See Tom at 9 (morning)', '2027-01-01'], ['send the budget by Friday at noon', 'Send the budget at noon', '2027-01-01'], ['be there today by five thirty', 'Be there by five thirty', '2026-12-29']]) assert.deepEqual({ ...inside.understand(said, day(14)) }, { text, due }, said);
});
test('Promises: a promise just made says it is noted, kept is what you have done', async () => {
  const a = open('promises', { at: day(14) }); await a.start(); await a.say('call Anna'); await a.tap(); assert.match(a.text, /NOTED/); assert.doesNotMatch(a.text, /KEPT/);
});
test('Promises: saying that it is done ends the one promise with the same words, and nothing else', async () => {
  const list = [['Send Priya the budget at 4', '2026-12-29'], ['The report (Anna)', '2026-12-31'], ['Send Tom the photos'], ['Finish the slides'], ['Call the school (morning)', '2026-12-30'], ['把预算发给小王（下午）', '2026-12-30'], ['Bring Anna to Tom'], ['Send the notes (Ben)']], kept = { items: list.map(([text, due = '']) => ({ text, due })) }, left = (k) => list.map(([t]) => t).filter((t) => !k.items.some((i) => i.text === t));
  for (const [said, gone, only] of [['I sent Priya the budget', 0], ["I've just sent the budget to Priya.", 0], ['I sent Anna the report', 1], ['I finished the slides', 3], ['I called the school this morning', 4, 'open'], ['sent Tom the photos', 2, 'open'], ['I brought Anna to Tom', 6], ['I sent Ben the notes', 7], ['I sent the notes to Ben', 7], ['我把预算发给小王了', 5], ['我刚把预算发给小王了。', 5]]) {
    if (!only) { const r = await hears('promises', said, { at: day(9, 30), kept }); assert.ok(r?.mine, said); assert.deepEqual(left(r.kept), [list[gone][0]], said); assert.match(r.text, /Done\. Well kept!|做完了/); assert.ok(!r.reminders.some((x) => x.text.includes(list[gone][0]))); }
    const a = open('promises', { at: day(9, 30), kept: structuredClone(kept) }); await a.start(); await a.say(said); assert.match(a.text, /Done\. Well kept![^]*Down: not done yet/, said); assert.deepEqual(left(a.kept), [list[gone][0]], said); await a.down(); assert.deepEqual(left(a.kept), [], 'and it comes back');
  }
  for (const said of ['I sent Priya the invoice', 'I sent the budget', 'I sent Priya', 'I sent Tom the budget', 'I sent Priya the budget but she lost it', 'I finished the slides for Anna', 'I finished school', 'I brought Anna flowers', 'I brought Tom to Anna', '我把预算发给小李了', '我把照片发给小王了']) {
    const r = await hears('promises', said, { at: day(9), kept }); assert.ok(!r || !r.mine, said);
    const a = open('promises', { at: day(9), kept: structuredClone(kept) }); await a.start(); await a.say(said); assert.match(a.text, /Is this right\?/, said); assert.deepEqual(left(a.kept), [], said);
  }
  const twice = { items: [{ text: 'Send Priya the budget', due: '2026-12-29' }, { text: 'Send the budget to Priya', due: '' }] }; assert.ok(!(await hears('promises', 'I sent Priya the budget', { at: day(9), kept: twice })).mine, 'two that fit: neither');
  assert.ok(!(await hears('promises', 'I sent Priya the budget', { at: day(9) })).mine, 'never used');
});

// ---- a calendar as a real one: it leaves out what is over
const meet = (title, start, end) => ({ title, start: +start, end: +end, allDay: false, where: '' }), calendar = (...events) => async (tool, args, now) => ({ events: events.filter((e) => e.end > now) });

// ---- Meeting Pilot
test('Meeting Pilot: started a few minutes early, a meeting still ends when the calendar says', async () => {
  for (const [lang, until] of [['en', /1 h 08 left, until 11:00/], ['zh', /到11:00/]]) {
    const a = open('meeting-pilot', { lang, at: day(9, 52), use: calendar(meet('Budget', day(10), day(11))) }); await a.start(); await a.tap(); await a.say(lang === 'en' ? 'status next risks' : '进度下一个风险');
    assert.match(a.text, until); assert.deepEqual(waiting(a), ['10:55']);
    await a.wait(61); assert.doesNotMatch(a.text, /Time is up|时间到/, 'at 10:53 there are minutes left');
  }
});

// ---- Next Meeting
test('Next Meeting: a note tapped in before the meeting is for this meeting, one said during it for next time', async () => {
  const use = calendar(meet('Stand-up', day(9, 15), day(9, 30)));
  for (const [lang, mine, next, hint] of [['en', /YOUR NOTE: "bring the list"/, /FOR NEXT TIME: "ask Tom"/, /^A note for this meeting/], ['zh', /【你记的】“bring the list”/, /【留给下次】“ask Tom”/, /^给这个会议记一句/]]) {
    const a = open('next-meeting', { lang, at: day(8, 55), use }); await a.start(); await a.say('bring the list'); assert.match(a.hints[0], hint); assert.match(a.text, /^Stand-up\n/); await a.tap(); assert.match(a.text, mine);
    await a.wait(21); assert.match(a.text, mine, 'and during it'); await a.say('ask Tom'); assert.doesNotMatch(a.text, /^Stand-up\n/); await a.tap(); assert.match(a.text, next);
    const week = open('next-meeting', { lang, at: new Date(2027, 0, 5, 9), kept: a.kept, use: calendar(meet('Stand-up', new Date(2027, 0, 5, 9, 15), new Date(2027, 0, 5, 9, 30))) }); await week.start(); assert.match(week.text, lang === 'en' ? /LAST TIME: "ask Tom"/ : /【上次】“ask Tom”/); assert.deepEqual(week.reminders, [], 'what was said last time does not ring');
  }
});
test('Next Meeting: a note for a meeting comes up by itself just before it, in your own words only', async () => {
  const use = calendar(meet('Project Harbor', day(10), day(11)), meet('Budget', day(14), day(15))), a = open('next-meeting', { at: day(9), use });
  await a.start(); assert.deepEqual(a.reminders, [], 'without a note it stays quiet'); await a.say('ask about dates'); await a.tap(); assert.deepEqual(a.reminders.map((r) => [clock(r.when), r.text]), [['9:58', 'ask about dates']]);
  await a.down(); await a.say('bring the numbers'); await a.tap(); assert.deepEqual(a.reminders.map((r) => [clock(r.when), r.text]), [['9:58', 'ask about dates'], ['13:58', 'bring the numbers']]); assert.doesNotMatch(JSON.stringify(a.reminders), /Harbor|Budget/);
  await a.down(); await a.say('delete it'); await a.tap(); assert.deepEqual(waiting(a), ['9:58'], 'a deleted note does not come');
  const moved = open('next-meeting', { at: day(9, 30), kept: a.kept, use: calendar(meet('Budget', day(14), day(15))) }); await moved.start(); assert.deepEqual(moved.reminders, [], 'a meeting that is gone does not ring');
});
test('Next Meeting: a note said with the app closed comes up before the next meeting it knows of, and says when', async () => {
  const use = calendar(meet('Stand-up', day(8), day(9, 10)), meet('Project Harbor', day(10), day(11))), a = open('next-meeting', { at: day(8, 30), use }); await a.start(); const kept = a.kept;
  const r = await hears('next-meeting', 'make a note for my next meeting to ask about dates', { at: day(9), kept }); assert.match(r.text, /"ask about dates"\nYou see it just before 10:00\./); assert.deepEqual(r.reminders.map((x) => [clock(x.when), x.text]), [['9:57', 'ask about dates']]);
  const more = await hears('next-meeting', '给下个会议记一下带上数字', { at: day(9, 5), kept: r.kept }); assert.match(more.text, /10:00开始前会显示给你/); assert.deepEqual(more.reminders.map((x) => x.text), ['ask about dates; 带上数字']);
  const later = open('next-meeting', { at: day(9, 30), kept: more.kept, use }); await later.start(); assert.match(later.text, /YOUR NOTE: "ask about dates; 带上数字"/); assert.deepEqual(waiting(later), ['9:58'], 'once, not twice');
  for (const [known, at] of [[{}, day(9)], [kept, day(9, 58)], [kept, day(12)]]) { const quiet = await hears('next-meeting', 'make a note for my next meeting to ask about dates', { at, kept: known }); assert.match(quiet.text, /It waits in Next Meeting\./); assert.deepEqual(quiet.reminders, []); }
  const wed = await hears('next-meeting', 'make a note for my next meeting to ask about dates', { at: day(9), kept: { soon: [[+new Date(2026, 11, 30, 10), 'x']] } }); assert.match(wed.text, /just before Wed 10:00\./);
});
test('Next Meeting: "the next meeting" is heard like "my next meeting"', async () => {
  for (const said of ['Make a note for the next meeting to ask about dates', 'For the next meeting note that the room changed', 'What did I note for the next meeting?', 'What are my notes for the next meeting', 'Read me my notes for the next meeting']) assert.ok((await hears('next-meeting', said, { at: day(9) }))?.mine, said);
  for (const said of ['When is the next meeting?', 'What is the next meeting about?', 'Write an agenda for the next meeting', 'Make a note', 'Take notes for the next lecture', 'What should I say in the next meeting']) assert.equal(await hears('next-meeting', said, { at: day(9) }), null, said);
});

// ---- Paper Kites
test('Paper Kites: on the first screen the word for an example does not run into the sentence to say', async () => {
  for (const lang of ['en', 'zh']) {
    const a = open('paper-kites', { lang, at: day(9) }); await a.start(); const texts = a.screen.shapes.filter((s) => s.text), mark = texts.find((s) => /EXAMPLE|示例/.test(s.text)); assert.ok(mark);
    const across = (s) => { const wide = pixelsOf(s.text) * s.size / 20, from = s.at[0] - (s.align === 'right' ? wide : s.align === 'center' ? wide / 2 : 0); return [from - 8, from + wide + 8]; }, [from, to] = across(mark);
    assert.deepEqual(texts.filter((s) => s !== mark && Math.abs(s.at[1] - mark.at[1]) < 22 && across(s)[0] < to && across(s)[1] > from).map((s) => s.text), []);
  }
});
const kitesOf = async (said, lang = /\p{Script=Han}/u.test(said) ? 'zh' : 'en') => { const a = open('paper-kites', { lang, at: day(9) }); await a.start(); await a.say(said); const d = (t) => (t ? new Date(t).getDate() : 0); return (a.kept.kites ?? []).map((k) => [k.name, k.what, d(k.due), d(k.made)]); };
test('Paper Kites and Promises: a day that is corrected while speaking is the day that counts', async () => {
  for (const [said, name, what, due] of [['Leo owes me his essay by Friday, no, by Wednesday', 'Leo', 'essay', 30], ['Leo owes me his essay by Friday, sorry, I mean Thursday.', 'Leo', 'essay', 31], ['小王周五前要给我照片，不对，周四前', '小王', '照片', 31], ['小王週五前要給我照片，不對，週四前', '小王', '照片', 31],
    ['Leo owes me his essay no later than Friday', 'Leo', 'essay', 1], ['小王周五要给我照片，不是周四', '小王', '照片，不是周四', 1]]) assert.deepEqual(await kitesOf(said), [[name, what, due, 29]], said);
  assert.match((await hears('paper-kites', 'Leo owes me his essay by Friday, no, by Wednesday', { at: day(9) })).text, /Leo: essay, due tomorrow/);
  const { inside } = open('promises', { inside: ['understand'] });
  for (const [said, text, due] of [['mark the tests by Friday, no, by Wednesday', 'Mark the tests', '2026-12-30'], ['on Friday call Tom, no, on Monday', 'Call Tom', '2027-01-04'], ['周五前把预算发给小李，不对，周四前', '把预算发给小李', '2026-12-31'], ['send the report no later than Friday', 'Send the report', '2027-01-01'], ['tell Tom no by Friday', 'Tell Tom no', '2027-01-01']]) assert.deepEqual({ ...inside.understand(said, day(9)) }, { text, due }, said);
  for (const [said, text] of [['I promised Priya the budget by Friday, no, Thursday', 'The budget (Priya)'], ['我答应了安娜周五交报告，不对，周四', '交报告（安娜）']]) assert.deepEqual((await hears('promises', said, { at: day(9) })).kept.items, [{ text, due: '2026-12-31' }], said);
});
test('Paper Kites: what you lent is something you wait for', async () => {
  for (const [said, name, what, due = 0, made = 29] of [['I lent Anna my projector', 'Anna', 'projector'], ['I lent my projector to Anna', 'Anna', 'projector'], ['I lent my sister the car until Friday', 'Sister', 'car', 1], ['I lent Anna 20 euros yesterday', 'Anna', '20 euros', 0, 28], ['I lent Anna my projector today', 'Anna', 'projector'], ['Anna borrowed my projector', 'Anna', 'projector'], ['Anna still has my projector', 'Anna', 'projector'], ['Marco has to give me back my book', 'Marco', 'book'],
    ['我借给安娜一台投影仪', '安娜', '一台投影仪'], ['我把投影仪借给安娜了', '安娜', '投影仪'], ['安娜借了我的投影仪', '安娜', '投影仪'], ['安娜借了我的投影仪，周五前还我', '安娜', '投影仪', 1], ['安娜借了我的投影儀', '安娜', '投影儀']]) assert.deepEqual(await kitesOf(said), [[name, what, due, made]], said);
  for (const said of ['I lent my old projector', 'I lent out my projector', 'I lent him my bike', 'Tom has a dog', '安娜借给我一本书', '他借了我的书']) assert.deepEqual(await kitesOf(said), [], said);
});

// ---- found when the whole change was read once more
test('Next Meeting: a line said ahead is for the meeting it was promised for, and for no later one', async () => {
  const use = calendar(meet('Harbor', day(10), day(11)), meet('Budget', day(14), day(15))), first = open('next-meeting', { at: day(8, 30), use }); await first.start();
  const said = await hears('next-meeting', 'make a note for my next meeting to ask about dates', { at: day(9), kept: first.kept }); assert.match(said.text, /10:00/);
  const later = open('next-meeting', { at: day(11, 5), kept: structuredClone(said.kept), use }); await later.start(); assert.match(later.text, /Budget/); assert.doesNotMatch(later.text, /ask about dates/); assert.deepEqual(later.reminders, []);
  const next = await hears('next-meeting', 'make a note for my next meeting to bring the numbers', { at: day(12), kept: structuredClone(said.kept) }); assert.doesNotMatch(next.text, /ask about dates/); assert.match(next.text, /bring the numbers/);
  const during = open('next-meeting', { at: day(10, 5), kept: structuredClone(said.kept), use }); await during.start(); assert.match(during.text, /ask about dates/, 'while it goes on, the line stands beside it');
});
test('Next Meeting: a meeting that is moved takes its line and its reminder along', async () => {
  const a = open('next-meeting', { at: day(12), use: calendar(meet('Budget', day(14), day(15))) }); await a.start(); await a.tap(); await a.say('bring the numbers'); await a.tap(); assert.deepEqual(waiting(a), ['13:58']);
  const b = open('next-meeting', { at: day(12, 30), kept: a.kept, use: calendar(meet('Budget', day(15), day(16))) }); await b.start(); assert.deepEqual(waiting(b), ['14:58']); assert.match(b.text, /YOUR NOTE: "bring the numbers"/i);
});
test('Promises: eight in the morning does not become eight in the evening once it is over', async () => {
  for (const [said, at] of [['call the school today at 8', day(7, 30)], ['call Anna today at 10', day(8)], ['be at the school by 8 today', day(7)], ['今天八点给学校打电话', day(7, 30)]]) {
    const a = open('promises', { at, lang: /\p{Script=Han}/u.test(said) ? 'zh' : 'en' }); await a.start(); await a.say(said); await a.tap();
    const later = open('promises', { at: day(12, 30), kept: structuredClone(a.kept) }); await later.start(); assert.deepEqual(waiting(later), [], said);
  }
  const old = open('promises', { at: day(8, 30), kept: { items: [{ text: 'Call the school at 8', due: '2026-12-29' }] } }); await old.start(); assert.ok(!waiting(old).includes('20:00'), 'one that was kept before has no hour of its own');
  const evening = open('promises', { at: day(17) }); await evening.start(); await evening.say('call Anna today at 8'); assert.match(evening.text, /20:00/); await evening.tap(); assert.deepEqual(waiting(evening), ['20:00']);
});
test('Promises: an hour that is corrected while speaking is the hour that counts', async () => {
  for (const said of ['call Anna today at 4, no, at 5', '今天四点,不对,五点给安娜打电话', '今天四点给安娜打电话，不对，五点']) { const a = open('promises', { at: day(14), lang: /\p{Script=Han}/u.test(said) ? 'zh' : 'en' }); await a.start(); await a.say(said); await a.tap(); assert.deepEqual(waiting(a), ['17:00'], said); assert.doesNotMatch(a.kept.items[0].text, /\b4\b|四点|no,|不对/); }
});
test('Paper Kites: 我把书借给小王了，周五还 is a kite for 小王', async () => {
  for (const [said, name, what] of [['我把书借给小王了，周五还', '小王', '书'], ['我把書借給小王了，週五還', '小王', '書'], ['小王借走了雨伞，周五前还', '小王', '雨伞'], ['我借给小王一本书，周五还', '小王', '一本书']]) assert.deepEqual(await kitesOf(said), [[name, what, 1, 29]], said);
  const a = open('paper-kites', { lang: 'zh', at: day(9) }); await a.start(); await a.say('我把书借给小王了，周五还'); await a.tap(); await a.say('小王把书还给我了'); assert.doesNotMatch(a.text, /没有这只风筝/);
});
test('Next Meeting: one of several with the same name is moved or cancelled, and its line rings at no other', async () => {
  const on = (d, h) => new Date(2026, 11, d, h), daily = (h) => calendar(meet('Stand-up', on(29, 10), on(29, 11)), meet('Stand-up', on(30, 10), on(30, 11)), ...(h ? [meet('Stand-up', on(31, h), on(31, h + 1))] : []));
  const a = open('next-meeting', { at: day(9), use: daily(10) }); await a.start(); await a.down(); await a.down(); await a.tap(); await a.say('show the demo'); await a.tap();
  const rings = (x) => x.reminders.map((r) => `${new Date(r.when).getDate()} ${clock(r.when)}`); assert.deepEqual(rings(a), ['31 9:58']);
  for (const [h, want] of [[11, ['31 10:58']], [0, []]]) { const b = open('next-meeting', { at: day(9, 30), kept: structuredClone(a.kept), use: daily(h) }); await b.start(); assert.deepEqual(rings(b), want); }
});
