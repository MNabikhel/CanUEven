// The apps for work that hear a sentence while they are closed: which sentences are theirs, what they do and say, and that
// ordinary questions are not theirs. Most of it in the stand-in; at the end each app once in a real box.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open, hears, aboutOf } from './fixtures/glassapp.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { checkHears, whatFits } from '../glassapps/hears.mjs';

const IDS = ['day-board', 'two-hour-plan', 'next-meeting', 'meeting-pilot', 'fair-talk'];
const MIN = 60000, AT = +new Date(2026, 11, 22, 17, 0), at = new Date(AT);
/** Says it, and answers { mine, kept, text, ... }; it has to be the app's. */
async function done(id, text, kept = {}, more = {}) { const r = await hears(id, text, { at, kept, ...more }); assert.ok(r, `fits no line: ${text}`); assert.equal(r.mine, true, `not mine: ${text}`); return r; }
const notMine = async (id, text, kept = {}, more = {}) => { const r = await hears(id, text, { at, kept, ...more }); assert.ok(!r || r.mine === false, `${id} took: ${text}`); };
const first = (r) => r.text.split('\n')[0];

test('the lines of about.json can be used, and ordinary sentences are nobody\'s', async () => {
  for (const id of IDS) assert.ok(checkHears(aboutOf(id).hears), id);
  assert.equal(aboutOf('my-week').hears, undefined);
  const board = { own: { day: '2026-12-22', cards: [{ id: '1', text: 'Call Mum', pile: 'now' }] } };
  for (const id of IDS) for (const text of [
    'Plan a trip to Rome', 'Plan a 30 minute workout', 'Plan a birthday party for Anna and a trip to Rome', 'Plan the next two hours around my meetings', 'Plan my next two hours', 'Plan a three hour hike and then dinner', 'Skip this song', 'Give me ten more minutes', 'Give the baby ten more minutes',
    'Do it later', 'Put it to the top', 'Move my dentist appointment to tomorrow', 'Who talked the most in the debate', 'Who talked the most?', 'How long did Napoleon talk?', 'How much time is left in my meeting?', 'What is my next meeting?', 'When is my next meeting?', 'What is next?', 'What is in the news?', 'Take a note', 'Write a note for my boss',
    '计划去日本旅游', '计划一下明天的晚饭', '跳过这首歌', '把灯放到下午', '先做饭', '谁说得最多', '会议还剩多久', '下个会议是什么时候', '下个会议记得提醒我', '我的会议有三点钟的吗',
  ]) await notMine(id, text, id === 'day-board' ? board : {});
});

// ---- Day Board -------------------------------------------------------------------------------------------
const cards = (...list) => ({ own: { day: '2026-12-22', cards: list.map(([text, pile], i) => ({ id: String(i), text, pile })) } });
const piles = (kept) => Object.fromEntries(kept.own.cards.map((c) => [c.text, c.pile]));
test('Day Board: a card said here moves to another pile, whatever the words around its name', async () => {
  const kept = cards(['Write the report', 'now'], ['Call Mum', 'now'], ['Buy milk', 'later'], ['Write to Ben', 'no']);
  for (const [text, card, to, line] of [
    ['Move my report to this afternoon.', 'Write the report', 'later', 'Later: Write the report'], ['put the call to later', 'Call Mum', 'later', 'Later: Call Mum'], ['Leave the report for tomorrow', 'Write the report', 'no', 'Not today: Write the report'],
    ['Do the milk first', 'Buy milk', 'now', 'Now: Buy milk'], ['Move write to Ben to the top', 'Write to Ben', 'now', 'Now: Write to Ben'],
  ]) { const r = await done('day-board', text, kept); assert.equal(first(r), line); assert.equal(piles(r.kept)[card], to, text); assert.equal(r.kept.own.cards.length, 4); }
  assert.equal((await done('day-board', 'do the milk first', kept)).kept.own.cards[0].text, 'Buy milk');
  const zh = cards(['写报告', 'now'], ['给妈妈打电话', 'now']);
  assert.equal(first(await done('day-board', '把报告移到下午', zh)), '稍后：写报告'); assert.equal(piles((await done('day-board', '先做打电话', zh)).kept)['给妈妈打电话'], 'now');
  assert.equal(first(await done('day-board', '把報告移到明天', cards(['寫報告', 'now']), { lang: 'zh-Hant' })), '今天不做：寫報告');
});
test('Day Board: a card that is not there, is done, or is one of two is not taken', async () => {
  const kept = cards(['Write to Ben', 'now'], ['Write to Ann', 'now'], ['Pay the rent', 'done']);
  for (const text of ['Move the report to later', 'Move write to later', 'Move the rent to later', 'Move it to later', 'Move everything to tomorrow']) await notMine('day-board', text, kept);
});
test('Day Board: what comes from the to-do list stays as it lies, and is only counted', async () => {
  const list = { day: '2026-12-22', at: [['a-b', 'now'], ['c-d', 'later'], ['e-f', 'no']], waits: ['g-h'], done: 1 }, kept = { ...cards(['Call Mum', 'now'], ['Buy milk', 'later']), piles: list, week: { '2026-12-22 list': 1 } };
  const moved = await done('day-board', 'Move the call to later', kept); assert.deepEqual(moved.kept.piles, list); assert.equal(moved.kept.week['2026-12-22 list'], 1);
  const r = await done('day-board', "What's on my board?", kept); assert.equal(r.found.ask, true); assert.equal(r.text.split('\n').slice(0, 3).join('|'), 'Now: Call Mum|Later: Buy milk|3 more on your list');
  assert.equal(first(await done('day-board', 'What is on my board?')), 'No cards on your board yet'); assert.match((await done('day-board', '我的卡片上有什么？', cards(['写报告', 'now']))).text, /^现在：写报告/);
  assert.match((await done('day-board', 'What is on my board', { piles: { ...list, day: '2026-12-21' } })).text, /read when you open it/);
});

// ---- Time Plan ---------------------------------------------------------------------------------------------
const plan = async (...said) => { let kept = {}; for (const t of said) kept = (await done('two-hour-plan', t, kept)).kept; return kept; };
const blocks = (kept) => kept.plan.blocks.map((b) => `${b.title} ${b.min}`);
test('Time Plan: a sentence makes a plan, and another one starts it', async () => {
  const r = await done('two-hour-plan', 'Plan email ten minutes then the report'); assert.deepEqual(blocks(r.kept), ['Email 10', 'The report 110']);
  assert.equal(r.kept.plan.begin, 0); assert.match(r.text, /^Your next two hours\nEmail 10 min, The report 1 h 50/); assert.equal(r.reminders.length, 0);
  const s = await done('two-hour-plan', 'Start my plan', r.kept); assert.equal(s.kept.plan.begin, AT); assert.match(s.text, /^10 min left\nEmail\nuntil 17:10, then The report/); assert.equal(s.reminders.length, 2); assert.match(s.home.text, /^Email until 17:10/);
  assert.deepEqual(blocks((await done('two-hour-plan', '计划回邮件十分钟然后写报告')).kept), ['回邮件 10', '写报告 110']);
  await notMine('two-hour-plan', 'Start my plan');
});
test('Time Plan: add, skip and more minutes, in a plan that runs and in one that does not', async () => {
  const draft = await plan('Plan email ten minutes then a walk 20 minutes then the report'), runs = await plan('Plan email ten minutes then a walk 20 minutes then the report', 'Start my plan');
  for (const kept of [draft, runs]) {
    const add = await done('two-hour-plan', 'Add a break to my plan', kept); assert.deepEqual(blocks(add.kept), ['Email 10', 'Walk 20', 'The report 45', 'Break 45']); assert.match(add.text, /Email 10 min, Walk 20 min, The report 45/);
    const skip = await done('two-hour-plan', 'Skip the walk', kept); assert.deepEqual(blocks(skip.kept), ['Email 10', 'The report 110']); assert.match(first(skip), /^Walk is off/);
    assert.deepEqual(blocks((await done('two-hour-plan', 'Take the walk off my plan', kept)).kept), ['Email 10', 'The report 110']);
    const more = await done('two-hour-plan', 'Give the walk ten more minutes', kept); assert.deepEqual(blocks(more.kept), ['Email 10', 'Walk 30', 'The report 80']); assert.equal(first(more), 'Walk, 30 min');
    assert.deepEqual(blocks((await done('two-hour-plan', 'Give the report ten more minutes', kept)).kept), ['Email 10', 'Walk 20', 'The report 100']);
    for (const no of ['Skip the shower', 'Give the shower ten more minutes', 'Give the walk more minutes', 'Take the shower off my plan']) await notMine('two-hour-plan', no, kept);
  }
  assert.deepEqual((await done('two-hour-plan', 'Skip email', await plan('Plan email 10 minutes and a walk 20 minutes', 'Remove the walk from my plan'))).kept.plan.blocks, []);
  const zh = await plan('计划回邮件十分钟然后散步二十分钟然后写报告', '开始我的计划');
  assert.deepEqual(blocks((await done('two-hour-plan', '跳过散步', zh)).kept), ['回邮件 10', '写报告 110']); assert.deepEqual(blocks((await done('two-hour-plan', '给散步多十分钟', zh)).kept), ['回邮件 10', '散步 30', '写报告 80']);
  assert.equal(blocks((await done('two-hour-plan', '在我的计划里加休息', zh)).kept).length, 4); assert.equal(blocks((await done('two-hour-plan', '把散步从我的计划里去掉', zh)).kept).length, 2);
});
test('Time Plan: what is now, also later, and when there is none', async () => {
  const kept = await plan('Plan email ten minutes then the report', 'Start my plan'), look = (t, m, k = kept) => done('two-hour-plan', t, k, { at: new Date(AT + m * MIN) });
  assert.equal((await look('What is now in my plan?', 2)).text.split('\n').slice(0, 2).join('|'), '8 min left|Email'); assert.match((await look("What's in my plan now", 30)).text, /^1 h 30 left\nThe report/);
  await notMine('two-hour-plan', 'What is in my plan'); assert.equal(first(await look('What is in my plan', 125)), 'Time is up');
  assert.match((await look('我的计划里现在是什么？', 2)).text, /^剩余8分钟\nEmail/);
});

// ---- Next Meeting ------------------------------------------------------------------------------------------
const calendar = (list) => async () => ({ events: list.map(([title, from, long]) => ({ title, start: AT + from * MIN, end: AT + (from + long) * MIN, allDay: false, where: '' })) });
test('Next Meeting: a note said ahead lies on the first meeting after that moment, and keeps the note from last time', async () => {
  const one = await done('next-meeting', 'Note for my next meeting ask about dates'); assert.equal(first(one), 'Noted for your next meeting'); assert.match(one.text, /"ask about dates"/);
  const two = await done('next-meeting', 'For my next meeting note bring the numbers', one.kept); assert.equal(two.kept.ahead.text, 'ask about dates; bring the numbers');
  assert.match((await done('next-meeting', 'What did I note for my next meeting?', two.kept)).text, /^For your next meeting\n"ask about dates; bring the numbers"/);
  // one is going on at that moment: the note is for the one after it
  const a = open('next-meeting', { at: new Date(AT + MIN), kept: structuredClone(two.kept), use: calendar([['Standup', -10, 30], ['Budget with Priya', 40, 30]]) }); await a.start();
  assert.equal(a.kept.ahead, null); assert.equal(Object.keys(a.kept.notes).length, 1); assert.doesNotMatch(JSON.stringify(a.kept), /Priya|Standup/);
  await a.wait(35); assert.match(a.text, /YOUR NOTE: "ask about dates; bring the numbers"/);
  assert.match((await done('next-meeting', 'What did I note for my next meeting', a.kept)).text, /^For your next meeting, 17:40\n"ask about dates/);
});
test('Next Meeting: no note, no calendar seen yet, no room, and Chinese', async () => {
  assert.equal(first(await done('next-meeting', 'What did I note for my next meeting?')), 'No note for your next meeting.');
  assert.match((await done('next-meeting', 'What did I note for my next meeting?', { notes: { x: { text: 'Old', on: 1, about: 'y' } } })).text, /look at your calendar/);
  const full = { ahead: { text: 'x'.repeat(150), on: AT } }, r = await done('next-meeting', 'Note for my next meeting bring numbers', full); assert.match(r.text, /No more room/); assert.deepEqual(r.kept, full);
  const zh = await done('next-meeting', '给下个会议记一下问日期'); assert.equal(zh.kept.ahead.text, '问日期'); assert.match((await done('next-meeting', '我给下个会议记了什么？', zh.kept)).text, /问日期/);
});

// ---- Meeting Pilot -------------------------------------------------------------------------------------------
const meeting = (more = {}) => ({ meeting: { start: AT - 10 * MIN, end: AT + 20 * MIN, plan: AT + 20 * MIN, from: AT - 10 * MIN, points: [], ticks: [], key: '', ended: 0, steps: [], ...more } });
test('Meeting Pilot: the time left of a meeting that runs here, and its points', async () => {
  const kept = meeting({ points: ['Budget', 'Hiring', 'Dates'], ticks: [AT - MIN] });
  assert.equal((await done('meeting-pilot', 'How much time is left in my meeting?', kept)).text.split('\n').slice(0, 3).join('|'), '20 min left, until 17:20|Hiring|Then: Dates');
  assert.equal(first(await done('meeting-pilot', "What's the next point in my meeting?", kept)), 'Then: Dates'); await notMine('meeting-pilot', "What's the next point in my meeting?", meeting());
  assert.equal(first(await done('meeting-pilot', '会议还剩多久？', kept)), '还剩20分钟，到17:20'); assert.match(first(await done('meeting-pilot', 'How long is left in the meeting', meeting({ end: AT - 3 * MIN }))), /^Time was up at 16:57, 3 min ago/);
  await notMine('meeting-pilot', 'How much time is left in my meeting?', meeting({ ended: AT - MIN })); await notMine('meeting-pilot', 'How much time is left in my meeting?', meeting({ end: AT - 90 * MIN }));
  assert.deepEqual((await done('meeting-pilot', 'My meeting has three points budget hiring and dates', meeting())).kept.meeting.points, ['Budget', 'Hiring', 'Dates']);
});
test('Meeting Pilot: points said before the meeting are there when it begins, once', async () => {
  const r = await done('meeting-pilot', 'The points for my meeting are budget next hiring plan next dates'); assert.equal(first(r), 'For your next meeting: Budget, Hiring plan,'); assert.deepEqual(r.kept.ahead.points, ['Budget', 'Hiring plan', 'Dates']);
  assert.deepEqual((await done('meeting-pilot', '我的会议要谈三点预算然后招聘然后日期')).kept.ahead.points, ['预算', '招聘', '日期']);
  const a = open('meeting-pilot', { at, kept: r.kept }); await a.start(); await a.tap(); assert.match(a.text, /Budget\. Then: Hiring plan/); assert.equal(a.kept.ahead, null); assert.deepEqual(a.kept.meeting.points, ['Budget', 'Hiring plan', 'Dates']);
  const late = open('meeting-pilot', { at: new Date(AT + 13 * 60 * MIN), kept: structuredClone(r.kept) }); await late.start(); await late.tap(); assert.match(late.text, /What will you talk about/);
});

// ---- Speaking Time -------------------------------------------------------------------------------------------
test('Speaking Time: who talked the most and the least, and how long one did', async () => {
  const person = (name, no, ms) => ({ name, no, ms: ms * MIN, then: [] }), talk = (more = {}) => ({ meeting: { people: [person('Anna', 1, 12), person('Ben', 2, 3), person('You', 3, 5)], order: [0, 1, 2], who: 0, on: false, since: AT, seen: AT - 5 * MIN, sure: [0, 0, 0], ...more } });
  assert.equal((await done('fair-talk', 'Who talked the most?', talk())).text.split('\n').slice(0, 2).join('|'), 'Anna talked the most: 12:00|Ben 3:00, You 5:00'); assert.equal(first(await done('fair-talk', 'Who spoke the least in the meeting', talk())), 'Ben talked the least: 3:00');
  assert.equal(first(await done('fair-talk', 'How long did Ben talk?', talk())), 'Ben: 3:00'); assert.equal(first(await done('fair-talk', 'How long have I talked?', talk())), 'You: 5:00'); assert.equal(first(await done('fair-talk', '谁说得最多？', talk())), 'Anna说得最多：12:00');
  // it was closed while it counted: up to that moment, not up to now
  assert.equal(first(await done('fair-talk', 'Who talked the most', talk({ on: true, since: AT - 6 * MIN }))), 'Anna talked the most: 13:00');
  await notMine('fair-talk', 'How long did Carla talk?', talk()); await notMine('fair-talk', 'Who talked the most?', talk({ seen: AT - 130 * MIN }));
  assert.equal(first(await done('fair-talk', 'Who talked the most?', talk({ people: [person('Anna', 1, 0), person('Ben', 2, 0)], who: -1 }))), 'Nobody has been counted yet');
});

// ---- the real box ----------------------------------------------------------------------------------------------
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'work-hears-')), store = makeGlassStore(dir), runner = makeRunner({ store, connectors: () => ({ mayShow() {}, list: () => [] }), limits: { saidMs: 20000 } });
after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
test('in a real box: it is done at commit, taken back by undo, and answers a sentence', async () => {
  const ctx = { cfg: {}, script: async (t) => t, encrypted: true }, say = async (id, text, zh = false) => { const f = await whatFits(text, store.get(id)); assert.ok(f, text); return runner.say(id, f.words, f.found, { ctx, lang: zh ? 'zh' : 'en', hour12: false }); };
  for (const [id, order, answer, ask, back] of [
    ['next-meeting', 'Note for my next meeting ask about dates', /ask about dates/, 'What did I note for my next meeting?', /^No note/],
  ]) {
    const it = await say(id, order); assert.match(it.said, answer); assert.equal(it.changes, true); assert.equal(it.less, false); assert.ok(it.view.picture); assert.deepEqual(store.kept(id), {});
    assert.ok((await it.commit()).ok); assert.doesNotMatch((await say(id, ask)).said, back); assert.ok((await it.undo()).ok); assert.match((await say(id, ask)).said, back); assert.deepEqual(store.kept(id), {});
  }
  assert.ok((await (await say('two-hour-plan', 'Plan email ten minutes then the report')).commit()).ok); assert.ok((await (await say('two-hour-plan', 'Start my plan')).commit()).ok); assert.ok(runner.reminders().length);
  const off = await say('two-hour-plan', 'Skip email'); assert.equal(off.less, true); assert.equal(off.said, 'Email is off');
  store.keep('day-board', { own: { day: '', cards: [{ id: '1', text: 'Write the report', pile: 'now' }] } });
  const card = await say('day-board', '把 report 移到下午', true); assert.match(card.said, /^稍后：Write the report/); assert.equal(card.less, false);
  store.keep('fair-talk', { meeting: { people: [{ name: 'Anna', no: 1, ms: 60000, then: [] }, { name: 'Ben', no: 2, ms: 0, then: [] }], order: [0, 1], who: 0, on: false, since: 0, seen: Date.now(), sure: [0, 0] } }); assert.match((await say('fair-talk', 'Who talked the most?')).said, /^Anna talked the most: 1:00/);
  store.keep('meeting-pilot', { meeting: { start: Date.now(), end: Date.now() + 9.5 * MIN, plan: 0, from: Date.now(), points: [], ticks: [], key: '', ended: 0, steps: [] } }); assert.match((await say('meeting-pilot', 'How much time is left in my meeting?')).said, /^10 min left/);
});
test('Time Plan: a plan is 計劃 and 計畫 in Taiwan, and both are understood', async () => {
  for (const p of ['計畫', '計劃']) { const r = await done('two-hour-plan', `${p}回郵件十分鐘然後寫報告`, {}, { lang: 'zh-Hant' }); assert.equal((await done('two-hour-plan', `開始我的${p}`, r.kept, { lang: 'zh-Hant' })).kept.plan.begin, AT); }
});
