// The included apps for a working day: Focus Tree, My Habits, Day Board and Meeting Pilot. What they understand, what
// they work out, what they keep, and that their pictures stay calm on the glasses. (All apps: showcase.test.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { tryApp } from '../glassapps/trial.mjs';
import { under } from '../glassapps/screen.mjs';
import { exampleDriver } from '../connectors/example.mjs';
import { open, aboutOf, codeOf } from './fixtures/glassapp.mjs';

const IDS = ['day-board', 'focus-tree', 'habits', 'meeting-pilot'], MIN = 60000;
const plain = (x) => JSON.parse(JSON.stringify(x));                        // what comes out of another context, to compare it
const day = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m);              // 22 December 2026 is a Tuesday
const all = (shapes) => shapes.flatMap((s) => [s, ...(s.group ? all(s.group) : [])]);
const no = (code) => async () => { throw Object.assign(new Error('It did not work.'), { code }); };

// ---- on the glasses
const SAID = ['call Mum next buy milk next book the dentist for the very long appointment about the wisdom teeth', 'budget, hiring, dates, office, party, next steps, holidays', '30 minutes: budget next hiring', 'read ten pages', 'delete', '', '给妈妈打电话 买牛奶', '预算下一个招聘', '删掉', 'one, two, three, four, five, six, seven, eight, nine, ten, eleven, twelve, thirteen, fourteen'];
test('any touch in any order: the line below has room for the word Sample, and no large area is bright', async () => {
  let seed = 11; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (const id of IDS) for (const [lang, sample] of [['en', 'Sample'], ['zh', '示例'], ['zh-Hant', '示例']]) for (const connected of aboutOf(id).uses.length ? [true, false] : [false]) {
    let now = +day(22, 17); const example = exampleDriver({ now: () => now });
    const a = open(id, { lang, says: Array.from({ length: 200 }, () => SAID[random(SAID.length)]), use: connected ? async (tool, args, t) => { now = t; return (await example.call(tool, args)).data; } : null });
    await a.start();
    for (let i = 0; i < 150; i += 1) { const what = random(9); if (what < 4) await a.tap(); else if (what < 6) await a.down(); else if (what < 8) await a.up(); else await a.wait([0.1, 3, 45, 700][random(4)]); }
    for (const s of a.drawn) {
      assert.ok(!under(s.bottom, '', aboutOf(id).uses.length ? sample : '').endsWith('...'), `${id} ${lang}: ${s.bottom}`);
      assert.doesNotMatch(JSON.stringify([s.shapes, s.text]), /sample|示例/i, 'CanUEven says it');
      for (const x of all(s.shapes)) if ((x.fill ?? 0) > 1) {
        const p = x.box ? x.box[2] * x.box[3] : x.circle ? 3.1 * x.circle[2] ** 2 : x.area ? (Math.max(...x.area.filter((_, k) => k % 2 === 0)) - Math.min(...x.area.filter((_, k) => k % 2 === 0))) * (Math.max(...x.area.filter((_, k) => k % 2)) - Math.min(...x.area.filter((_, k) => k % 2))) : 0;
        assert.ok(p < 9000 || x.fill <= 2 && p < 14000, `${id}: a large bright area ${JSON.stringify(x)}`);
      }
    }
  }
});
test('in the real locked box, with lists said without commas, in three languages', async () => {
  const lists = { en: ['call Mum next buy milk next water the plants', 'budget next hiring next next steps'], zh: ['给妈妈打电话 买牛奶', '预算下一个招聘'], 'zh-Hant': ['給媽媽打電話 買牛奶', '預算下一個招聘'] };
  await Promise.all(IDS.flatMap((id) => ['en', 'zh', 'zh-Hant'].map(async (lang) => {
    const refuse = no('not-connected'), say = { say: lists[lang][id === 'meeting-pilot' ? 1 : 0] };
    const r = await tryApp({ code: codeOf(id), about: aboutOf(id), lang, steps: ['tap', say, 'tap', 'down', say, 'tap', 'up', 'tap', 'tap', 'tap', { wait: 2000 }, 'up', 'down', 'tap'], answers: { listen: say.say, use: refuse } });
    assert.deepEqual([r.error, r.warnings], ['', []], `${id} ${lang}`); assert.ok(r.screens.length > 5 && r.screens.every((s) => s.shapes), id);
  })));
});

// ---- Day Board
test('Day Board hears a list, with commas or without', () => {
  const { split } = open('day-board', { inside: ['split'] }).inside;
  for (const [said, ...want] of [
    ['Send the slides to Sam, book the dentist, water the plants, buy oat milk.', 'Send the slides to Sam', 'Book the dentist', 'Water the plants', 'Buy oat milk'],
    ['Send the slides to Sam, Book the Dentist, Water the Plants by Oat Milk.', 'Send the slides to Sam', 'Book the Dentist', 'Water the Plants', 'Buy Oat Milk'],      // as speech recognition really wrote it
    ['call Mum next buy milk next book the dentist', 'Call Mum', 'Buy milk', 'Book the dentist'], ['Call Mum. Next, buy milk. Next, book the dentist for next week.', 'Call Mum', 'Buy milk', 'Book the dentist for next week'],
    ['Call Mum next Friday next buy milk', 'Call Mum next Friday', 'Buy milk'], ['plan the next trip next pay the rent', 'Plan the next trip', 'Pay the rent'], ['put the box next to the door', 'Put the box next to the door'],
    ['call Mum then buy milk and then the bins', 'Call Mum', 'Buy milk', 'The bins'], ['send it by then', 'Send it by then'], ['Water the plants also feed the cat', 'Water the plants', 'Feed the cat'], ['I need to call Mum. I also need to buy 3,000 screws', 'Call Mum', 'Buy 3,000 screws'],
    ['wash the car and buy milk and call Mum', 'Wash the car', 'Buy milk', 'Call Mum'], ['wash and iron the shirts', 'Wash and iron the shirts'], ['finish the report and send it to Sam', 'Finish the report and send it to Sam'], ['go and buy milk', 'Go and buy milk'], ['call Sam and Anna', 'Call Sam and Anna'],
    ['Buy milk, eggs and bread, call Sam', 'Buy milk, eggs and bread', 'Call Sam'], ['call Dr. Smith at 9 a.m. next buy milk', 'Call Dr Smith at 9 am', 'Buy milk'], ['meet at 5. Call Sam.', 'Meet at 5', 'Call Sam'], ['1. Buy milk 2. Call Mum', 'Buy milk', 'Call Mum'], ['turn the heating on next call her', 'Turn the heating on', 'Call her'],
    ['Umbrella to the repair shop, Sort the photos', 'Umbrella to the repair shop', 'Sort the photos'], ['sit by the water, pay by Friday', 'Sit by the water', 'Pay by Friday'], ['...'], [''],
    ['给妈妈打电话，买牛奶', '给妈妈打电话', '买牛奶'], ['给妈妈打电话下一个买牛奶下一个预约牙医', '给妈妈打电话', '买牛奶', '预约牙医'], ['给妈妈打电话 买牛奶 预约牙医', '给妈妈打电话', '买牛奶', '预约牙医'], ['我要买牛奶然后寄包裹还有交房租', '买牛奶', '寄包裹', '交房租'], ['記得買菜，下一個，回信。', '買菜', '回信'],
    ['准备下一个会议的报告', '准备下一个会议的报告'], ['看看还有没有票', '看看还有没有票'], ['和小李开会，要求退款', '和小李开会', '要求退款'],
  ]) assert.deepEqual(plain(split(said)), want, said);
});
const pilesOf = (a) => (a.kept.own?.cards ?? []).map((c) => `${c.text}:${c.pile}`);
test('Day Board: what was heard is shown first, and one card can be said again, split or deleted', async () => {
  const a = open('day-board', { says: ['call Mum water the plants, buy silk, hm', 'call Mum next water the plants', 'No, buy milk', '', 'Delete it.', 'post the letter'] });
  await a.start(); assert.match(a.text, /No cards yet/); await a.tap(); assert.match(a.text, /^3 cards[^]*sort them/); assert.deepEqual(pilesOf(a), ['Call Mum water the plants:', 'Buy silk:', 'Hm:'], 'kept at once');
  await a.down(); assert.match(a.text, /1 \/ 3\nCall Mum water/); await a.tap(); assert.match(a.text, /^4 cards/);
  await a.many('down', 3); await a.tap(); assert.deepEqual(pilesOf(a), ['Call Mum:', 'Water the plants:', 'Buy milk:', 'Hm:']);
  await a.up(); assert.match(a.text, /4 \/ 4\nHm/); await a.tap(); assert.match(a.text, /heard nothing/); assert.equal(pilesOf(a).length, 4); await a.tap(); assert.match(a.text, /^3 cards/);
  await a.tap(); assert.match(a.text, /Card 1 of 3: Call Mum/);
  const again = open('day-board', { kept: a.kept, at: new Date(a.now) }); await again.start(); assert.match(again.text, /Card 1 of 3: Call Mum/);
});
test('Day Board: up, down and tap sort; done and undo; a new day brings back what is left', async () => {
  const a = open('day-board', { at: day(22, 23, 50), says: ['call Mum, buy milk, book the dentist'] });
  await a.start(); await a.tap(); await a.tap(); await a.up(); await a.down(); await a.tap(); assert.match(a.text, /^Now: Call Mum\nLater: Buy milk\nNot today: Book the dentist/);
  await a.up(); assert.match(a.text, /Card 3 of 3/); await a.tap(); await a.tap(); assert.match(a.text, /NOW: Call Mum\nThen: Buy milk/);
  await a.down(); assert.match(a.text, /NOW: Buy milk/); await a.tap(); await a.tap(); assert.match(a.text, /NOW: Call Mum/); assert.deepEqual(pilesOf(a), ['Book the dentist:no', 'Call Mum:later', 'Buy milk:done']);
  await a.up(); await a.up(); assert.match(a.text, /NOW: Buy milk/, 'the tick is taken back'); await a.tap(); await a.tap(); await a.tap(); await a.tap(); assert.match(a.text, /2 done[^]*1 waiting for another day/);
  await a.wait(15); assert.match(a.text, /Card 1 of 1: Book the dentist/); assert.equal(a.kept.week['2026-12-22 own'], 2);
  await a.up(); await a.tap(); await a.tap(); await a.tap(); assert.match(a.text, /1 done/); const b = open('day-board', { kept: a.kept, at: day(23, 9) }); await b.start(); assert.match(b.text, /1 done/);
});
const TODOS = [{ id: 'a7', text: 'Buy oat milk', due: '2026-12-22', done: false }, { id: 'b8', text: 'Renew the passport', due: '2026-12-20', done: false }, { id: 'c9', text: 'Old thing', due: '', done: true }];
const listWith = (todos, finish = async (id) => { todos.find((t) => t.id === id).done = true; return {}; }) => async (tool, args) => (tool === 'todos' ? { todos: todos.map((t) => ({ ...t })) } : finish(args.id));
test('Day Board with a to-do list: ticks off there, and writes none of its words down', async () => {
  const todos = structuredClone(TODOS), a = open('day-board', { use: listWith(todos) });
  await a.start(); assert.match(a.text, /Card 1 of 2: Buy oat milk, due today/); await a.up(); assert.match(a.text, /was due 20\s+Dec/); await a.down(); await a.tap(); await a.tap();
  assert.deepEqual(plain(a.used.at(-1)), { connector: 'todos', tool: 'finish_todo', args: { id: 'a7' } }); assert.ok(todos[0].done); assert.doesNotMatch(JSON.stringify(a.kept), /milk|passport|a7|b8/i);
  const b = open('day-board', { kept: a.kept, use: listWith(todos), at: new Date(a.now) }); await b.start(); assert.match(b.text, /NOW: Renew the passport/, 'where it lay is known again'); await b.up(); await b.down(); assert.match(b.text, /Card 1 of 1/);
});
test('Day Board: a no or a list that fails ticks nothing off', async () => {
  for (const [code, says] of [['said-no', /Still here/], ['failed', /Not ticked off/]]) {
    const a = open('day-board', { use: listWith(structuredClone(TODOS), no(code)) }); await a.start(); await a.up(); await a.up(); await a.tap(); await a.tap(); assert.match(a.text, /NOW: Buy oat milk/); assert.match(a.text, says); assert.equal(a.kept.piles.done, 0);
  }
  const b = open('day-board', { use: no('failed') }); await b.start(); assert.match(b.text, /did not answer/); await b.down(); assert.match(b.text, /No cards yet/);
});
test('Day Board: cards said here are not lost when a list is connected later', async () => {
  const a = open('day-board', { says: ['feed the cat'] }); await a.start(); await a.tap(); await a.tap(); await a.up();
  const todos = structuredClone(TODOS), b = open('day-board', { kept: a.kept, use: listWith(todos), at: new Date(a.now) }); await b.start(); assert.match(b.text, /Card 2 of 3: Buy oat milk/); await b.tap(); await b.tap();
  assert.match(b.text, /Now: Feed the cat/); await b.tap(); await b.tap(); assert.ok(b.used.every((u) => u.tool === 'todos'), 'the list knows nothing of it'); assert.deepEqual(pilesOf(b), ['Feed the cat:done']);
});
test('Day Board: more than twelve say so', async () => {
  const a = open('day-board', { says: [Array.from({ length: 14 }, (_, i) => `task ${i + 1}`).join(', ')] }); await a.start(); await a.tap(); assert.match(a.text, /^12 cards\n2 did not fit/);
});

// ---- Meeting Pilot
test('Meeting Pilot hears the points and the length', () => {
  const { understand } = open('meeting-pilot', { inside: ['understand'] }).inside;
  for (const [said, length, ...want] of [
    ['Budget, hiring, next steps.', 0, 'Budget', 'Hiring', 'Next steps'], ['Budget hiring next steps', 0, 'Budget hiring', 'Next steps'], ['budget next hiring next next steps', 0, 'Budget', 'Hiring', 'Next steps'], ['Budget. Next. Hiring. Next. Next steps.', 0, 'Budget', 'Hiring', 'Next steps'], ['budget next hiring next steps', 0, 'Budget', 'Hiring', 'Next steps'],
    ['agree next steps', 0, 'Agree next steps'], ['budget and hiring', 0, 'Budget', 'Hiring'], ['budget, hiring and next steps', 0, 'Budget', 'Hiring', 'Next steps'], ['budget, hiring, and research and development', 0, 'Budget', 'Hiring', 'Research and development'], ['Q and A', 0, 'Q and A'], ['budget and hiring and dates', 0, 'Budget', 'Hiring', 'Dates'],
    ['30 minutes: budget, hiring', 30, 'Budget', 'Hiring'], ['We have twenty minutes, budget next hiring', 20, 'Budget', 'Hiring'], ['half an hour budget next dates', 30, 'Budget', 'Dates'], ['an hour and a half', 90], ['First the budget then the hiring', 0, 'The budget', 'The hiring'], ['first quarter results next team lunch', 0, 'First quarter results', 'Team lunch'],
    ['plans for next week next next year budget', 0, 'Plans for next week', 'Next year budget'], ["Let's talk about the budget next we need to discuss hiring", 0, 'The budget', 'Hiring'], ['dinner at 5:30', 0, 'Dinner at 5:30'], ['a, b, c, d, e, f, g, h', 0, 'A', 'B', 'C', 'D', 'E', 'F, G, H'], ['', 0],
    ['预算，招聘，下一步', 0, '预算', '招聘', '下一步'], ['预算下一个招聘下一个下一步', 0, '预算', '招聘', '下一步'], ['预算 招聘 下一步', 0, '预算', '招聘', '下一步'], ['預算、招聘和下一步', 0, '預算', '招聘', '下一步'], ['预算和招聘', 0, '预算', '招聘'], ['我们有半小时，预算然后招聘', 30, '预算', '招聘'], ['三十分钟，预算', 30, '预算'], ['下一个季度的计划', 0, '下一个季度的计划'],
  ]) { const got = understand(said); assert.deepEqual([got.length, ...plain(got.points)], [length, ...want], said); }
});
const event = (title, start, end) => ({ title, start: +start, end: +end, allDay: false, where: '' });
test('Meeting Pilot: the ring runs, points are ticked off and taken back, and the end says where the time went', async () => {
  const a = open('meeting-pilot', { says: ['budget next hiring'] }); await a.start(); assert.match(a.text, /How long is your meeting\? 30 min\nEnds at 17:30/); await a.tap(); await a.tap(); assert.match(a.text, /30 min left, until 17:30\nBudget. Then: Hiring/); assert.deepEqual(a.reminders.map((r) => r.when), [+day(22, 17, 25)]);
  await a.wait(10); assert.match(a.text, /20 min left/); await a.tap(); assert.match(a.text, /Hiring. The last point/); await a.up(); assert.match(a.text, /Budget/); await a.tap();
  const again = open('meeting-pilot', { kept: a.kept, at: new Date(a.now) }); await again.start(); assert.match(again.text, /20 min left[^]*Hiring/, 'closing it loses nothing');
  await a.wait(15); assert.match(a.text, /5 minutes left/); await a.wait(4.5); assert.match(a.text, /Last minute. 30 sec left/); await a.wait(2.5); assert.match(a.text, /Time is up. 2 min over/);
  await a.down(); await a.down(); assert.match(a.text, /5 min left, until 17:37/); await a.up(); assert.match(a.text, /2 min over/, 'taken back'); await a.tap(); await a.tap(); assert.match(a.text, /32 min, 2 min over\nBudget: 10 min, Hiring: 22 min/);
  await a.down(); assert.match(a.text, /Time is up/, 'not over after all');
});
test('Meeting Pilot: one point can be said again, split or deleted', async () => {
  const a = open('meeting-pilot', { says: ['budget hiring next steps', 'budget next hiring', 'delete', '', 'dates'] }); await a.start(); await a.tap(); await a.tap(); assert.match(a.text, /Budget hiring/); assert.match(a.text, /Up: change/);
  await a.up(); await a.tap(); assert.deepEqual(a.kept.meeting.points, ['Budget', 'Hiring', 'Next steps']); assert.match(a.text, /All is right/); await a.many('up', 2); assert.match(a.text, /Next steps/); await a.tap(); assert.deepEqual(a.kept.meeting.points, ['Budget', 'Hiring']);
  await a.many('down', 1); assert.match(a.text, /Budget/); await a.tap(); assert.match(a.text, /heard nothing/); assert.equal(a.kept.meeting.points.length, 2); await a.many('up', 2); assert.match(a.text, /All of them again/); await a.tap(); await a.tap(); assert.deepEqual(a.kept.meeting.points, ['Dates']);
});
test('Meeting Pilot with a calendar: finds the meeting that runs, also over midnight, and keeps nothing of it', async () => {
  const use = async (tool, args) => { assert.ok(args.days >= 2, 'the first minutes of tomorrow too'); return { events: [event('Secret merger', day(22, 23, 40), day(23, 0, 20)), event('Early call', day(23, 1), day(23, 1, 30)), { ...event('Holiday', day(22), day(23)), allDay: true }] }; };
  const a = open('meeting-pilot', { use, at: day(22, 23, 50) }); await a.start(); assert.match(a.text, /30 min left, until 0:20\nSecret merger/); await a.wait(15); assert.match(a.text, /15 min left/); assert.doesNotMatch(JSON.stringify(a.kept), /merger|holiday/i);
  const b = open('meeting-pilot', { use, kept: a.kept, at: new Date(a.now) }); await b.start(); assert.match(b.text, /15 min left[^]*Secret merger/); await b.wait(16); await b.tap(); await b.tap(); assert.match(b.text, /39 min to go: Early call/); await b.wait(40); assert.match(b.text, /Early call/); assert.match(b.text, /min left, until 1:30/);
});

// ---- My Habits
const today = (d) => Math.round(Date.UTC(2026, 11, d) / 86400000);
test('My Habits: a habit in the wearer\'s words, with its picture', async () => {
  for (const [said, name, picture] of [['I want to read ten pages.', 'Read ten pages', 'book'], ["I'd like to go for a walk", 'Go for a walk', 'shoe'], ['Every day, drink water', 'Drink water', 'drop'], ['to call Grandma', 'Call Grandma', 'speech'], ['Tomatoes for lunch', 'Tomatoes for lunch', 'star'], ['Stretch', 'Stretch', 'weight'], ['我想每天散步', '散步', 'shoe'], ['我要喝水。', '喝水', 'drop'], ['每天读十页书', '读十页书', 'book'], ['練琴', '練琴', 'music']]) {
    const a = open('habits', { says: [said] }); await a.start(); await a.tap(); assert.match(a.text, /Is this right\?/); assert.equal(a.kept.habits, undefined, 'kept only after a yes'); await a.tap(); assert.deepEqual(a.kept.habits, [{ n: name, i: picture, d: [] }], said);
  }
  const b = open('habits', { says: ['', 'read', 'Read.'] }); await b.start(); await b.tap(); assert.match(b.text, /did not hear/); await b.tap(); await b.tap(); await b.down(); await b.tap(); assert.match(b.text, /have this one/);
});
test('My Habits: a tap closes the ring, another opens it, and midnight brings a new one', async () => {
  const d = [today(20), today(21)], a = open('habits', { at: day(22, 23, 58), kept: { habits: [{ n: 'Read', i: 'book', d: [...d] }] } }); await a.start(); assert.match(a.text, /Read. Today is open. 2 days in a row/);
  await a.tap(); assert.deepEqual(a.kept.habits[0].d, [...d, today(22)]); await a.tap(); assert.deepEqual(a.kept.habits[0].d, d); assert.match(a.text, /Today is open/); await a.tap();
  await a.wait(5); assert.match(a.text, /Today is open. 3 days in a row/); await a.tap(); assert.equal(a.kept.habits[0].d.at(-1), today(23));
  const b = open('habits', { at: day(22, 23, 59), kept: { habits: [{ n: 'Read', i: 'book', d: [] }] } }); await b.start(); await b.tap(); await b.tap(); const late = open('habits', { at: day(23, 0, 1), kept: b.kept }); await late.start(); await late.tap(); assert.deepEqual(late.kept.habits[0].d, [today(23)]);
  const gap = open('habits', { at: day(26, 9), kept: { habits: [{ n: 'Read', i: 'book', d }] } }); await gap.start(); assert.match(gap.text, /2 stars in five weeks/, 'a missed day takes no star away');
});
test('My Habits: one that was let go comes back with all its stars, and there is room for six', async () => {
  const habits = Array.from({ length: 6 }, (_, i) => ({ n: `Habit ${i + 1}`, i: 'star', d: [today(20) - i] })), a = open('habits', { kept: { habits: structuredClone(habits) } }); await a.start();
  await a.up(); assert.match(a.text, /^Today. 0 of 6 done/); await a.up(); assert.match(a.text, /Let a habit go/); await a.tap(); await a.down(); assert.match(a.text, /Habit 2. Let this one go/); await a.tap(); assert.equal(a.kept.habits.length, 5); await a.tap(); assert.deepEqual(a.kept.habits, habits, 'the same place, the same stars');
  const again = open('habits', { kept: a.kept }); await again.start(); await again.many('down', 6); assert.doesNotMatch(again.text, /new habit/i);
});

// ---- Focus Tree
test('Focus Tree grows by the clock, also while it is closed, and is planted once', async () => {
  const a = open('focus-tree'); await a.start(); assert.match(a.text, /25 minutes/); await a.tap(); assert.deepEqual(a.reminders.map((r) => r.when), [+day(22, 17, 25)]); await a.wait(10); assert.match(a.text, /15 minutes left/);
  const b = open('focus-tree', { kept: a.kept, at: day(22, 17, 24) }); await b.start(); assert.match(b.text, /60 seconds left/); await b.wait(1); assert.match(b.text, /Fully grown. 25 minutes/); assert.equal(b.kept.forest.all, 1); await b.tap(); assert.match(b.text, /Tap: plant/);
  const c = open('focus-tree', { kept: { ...a.kept, forest: { all: 0, list: [] }, run: { start: +day(22, 17), minutes: 25, seed: 7 } }, at: day(22, 20) }); await c.start(); assert.match(c.text, /Fully grown/); assert.equal(c.kept.forest.list[0].t, +day(22, 17, 25), 'when it was done, not when it was seen');
  const d = open('focus-tree', { kept: c.kept, at: day(22, 21) }); await d.start(); assert.match(d.text, /Tap: plant/); assert.equal(d.kept.forest.all, 1);
});
test('Focus Tree: a pause does not count, stopping can be taken back, and a stray start leaves no stump', async () => {
  const a = open('focus-tree'); await a.start(); await a.up(); assert.match(a.text, /45 minutes/); await a.many('up', 3); await a.tap(); await a.wait(5); await a.tap(); assert.match(a.text, /Resting/); assert.equal(a.reminders.length, 0); await a.wait(30); await a.tap(); assert.match(a.text, /20 minutes left/); assert.equal(a.reminders[0].when - a.now, 20 * MIN);
  await a.tap(); await a.down(); assert.match(a.text, /little stump/); assert.equal(a.kept.forest.list.length, 1); assert.equal(a.kept.forest.all, 0); await a.tap(); assert.match(a.text, /20 minutes left/); assert.equal(a.kept.forest.list.length, 0);
  const b = open('focus-tree'); await b.start(); await b.tap(); await b.wait(0.3); await b.tap(); await b.down(); assert.match(b.text, /Seed kept/); assert.deepEqual(b.kept.forest?.list ?? [], []);
});
test('Focus Tree: the forest is of this week, over midnight and into Monday', async () => {
  const at = (d, h) => +day(d, h), kept = { forest: { all: 9, next: 102, list: [{ t: at(20, 12), m: 25, s: 100 }, { t: at(21, 9), m: 45, s: 101 }, { t: at(27, 9), m: 25, s: 103 }] } }, a = open('focus-tree', { kept, at: day(27, 23, 59) });
  await a.start(); await a.down(); assert.match(a.text, /2 trees. This week, 1 h 10 min/); await a.tap(); assert.match(a.text, /25 minutes. Sun 9:00/); await a.wait(2); assert.match(a.text, /Your forest starts here/, 'Monday'); await a.tap(); await a.up(); assert.match(a.text, /Tap: plant/);
  const b = open('focus-tree', { at: day(22, 23, 50) }); await b.start(); await b.tap(); await b.wait(25); assert.match(b.text, /Fully grown/); assert.equal(new Date(b.kept.forest.list[0].t).getDate(), 23);
});
