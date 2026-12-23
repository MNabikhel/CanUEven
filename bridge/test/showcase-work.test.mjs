// The included apps for a working day: Focus Tree, My Habits, Day Board and Meeting Pilot. What they understand, what
// they work out, what they keep, and that their pictures stay calm on the glasses. (All apps: showcase.test.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { tryApp } from '../glassapps/trial.mjs';
import { under } from '../glassapps/screen.mjs';
import { exampleDriver } from '../connectors/example.mjs';
import { eventsAnswer } from '../connectors/events.mjs';
import { open, aboutOf, codeOf, aFewAtATime } from './fixtures/glassapp.mjs';

const IDS = ['day-board', 'focus-tree', 'habits', 'meeting-pilot'], MIN = 60000;
const plain = (x) => JSON.parse(JSON.stringify(x));                        // what comes out of another context, to compare it
const day = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m);              // 22 December 2026 is a Tuesday
const all = (shapes) => shapes.flatMap((s) => [s, ...(s.group ? all(s.group) : [])]);
const no = (code) => async () => { throw Object.assign(new Error('It did not work.'), { code }); };

// ---- on the glasses
/** How much light a picture gives, in dots at full brightness: areas, and lines by their length and width. What is too much has a name. */
function tooBright(shapes) {
  let light = 0, wrong = '';
  const far = (p) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; }, surface = (p) => { let n = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; n += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(n) / 2; };
  const add = (list, scale) => { for (const x of list) {
    if (x.group) { add(x.group, scale * (x.scale ?? 1)); continue; }
    const area = x.box ? x.box[2] * x.box[3] : x.circle ? 3.14 * x.circle[2] ** 2 : x.area ? surface(x.area) : 0;
    const long = x.box ? 2 * (x.box[2] + x.box[3]) : x.circle ? 6.28 * x.circle[2] : x.arc ? 0.01745 * x.arc[2] * Math.min(360, Math.max(0, x.arc[4] - x.arc[3])) : far(x.path ?? x.area ?? []);
    const line = x.line ?? (x.fill === undefined && !x.text && !x.icon ? 15 : 0), dots = area * scale ** 2, drawn = long * scale * (x.width ?? 2) * (x.dash ? x.dash[0] / (x.dash[0] + x.dash[1]) : 1);
    if ((x.fill ?? 0) > 1 && !(dots < 9000 || (x.fill <= 2 && dots < 14000))) wrong = `a large bright area ${JSON.stringify(x)}`;
    if (line > 4 && long * scale > 60 && (x.width ?? 2) * scale > 18) wrong = `a line too thick ${JSON.stringify(x)}`;
    light += (dots * (x.fill ?? 0) + drawn * line) / 15;
  } };
  add(shapes, 1); return [wrong || (light > 18000 ? 'too much light in all' : ''), light];
}
test('the measure of brightness sees thick rings, many of them, and large areas', () => {
  const ring = (width, line = 15, r = 100) => ({ circle: [140, 128, r], line, width });
  assert.equal(tooBright([ring(12)])[0], ''); assert.match(tooBright([ring(40)])[0], /too thick/); assert.match(tooBright([{ arc: [140, 124, 82, 0, 360], line: 15, width: 60 }])[0], /too thick/); assert.match(tooBright([{ group: [ring(10, 15, 50)], at: [0, 0], scale: 2 }])[0], /too thick/);
  assert.match(tooBright([100, 85, 70, 55].map((r) => ring(16, 15, r)))[0], /in all/); assert.match(tooBright([{ box: [0, 0, 200, 100], fill: 9 }])[0], /large bright area/); assert.equal(tooBright([ring(30, 2)])[0], '');
});
/** Every word that is painted, in the order it is painted. */
const painted = (a) => all(a.screen.shapes).filter((x) => x.text).map((x) => x.text).join(' ').replace(/- (?=[a-z])/g, '');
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
      const [name, much] = tooBright(s.shapes); assert.equal(name, '', `${id}: ${name}, ${Math.round(much)}`);
    }
  }
});
test('in the real locked box, with lists said without commas, in three languages', async () => {
  const lists = { en: ['call Mum next buy milk next water the plants', 'budget next hiring next next steps'], zh: ['给妈妈打电话 买牛奶', '预算下一个招聘'], 'zh-Hant': ['給媽媽打電話 買牛奶', '預算下一個招聘'] };
  await aFewAtATime(IDS.flatMap((id) => ['en', 'zh', 'zh-Hant'].map((lang) => [id, lang])), async ([id, lang]) => {
    const refuse = no('not-connected'), say = { say: lists[lang][id === 'meeting-pilot' ? 1 : 0] };
    const r = await tryApp({ code: codeOf(id), about: aboutOf(id), lang, steps: ['tap', say, 'tap', 'down', say, 'tap', 'up', 'tap', 'tap', 'tap', { wait: 2000 }, 'up', 'down', 'tap'], answers: { listen: say.say, use: refuse } });
    assert.deepEqual([r.error, r.warnings], ['', []], `${id} ${lang}`); assert.ok(r.screens.length > 5 && r.screens.every((s) => s.shapes), id);
  });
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
/** The words of the board, with the lines that were broken for the width put together again. */
const board = (a) => a.text.replace(/\n(?!Now:|Later:|Not today:|Tap:|\d+ more|\.\.\.)/g, ' ');
const pilesOf = (a) => (a.kept.own?.cards ?? []).map((c) => `${c.text}:${c.pile}`);
test('Day Board: what was heard is shown first, and one card can be said again, split or deleted', async () => {
  const a = open('day-board', { says: ['call Mum water the plants, buy silk, hm', 'call Mum next water the plants', 'No, buy milk', '', 'Delete it.', 'post the letter'] });
  await a.start(); assert.match(a.text, /No cards yet/); await a.tap(); assert.match(a.text, /^3 cards[^]*Tap: my day/); assert.deepEqual(pilesOf(a), ['Call Mum water the plants:', 'Buy silk:', 'Hm:'], 'kept at once');
  await a.down(); assert.match(a.text, /1 \/ 3\nCall Mum water/); await a.tap(); assert.match(a.text, /^4 cards/);
  await a.many('down', 3); await a.tap(); assert.deepEqual(pilesOf(a), ['Call Mum:', 'Water the plants:', 'Buy milk:', 'Hm:']);
  await a.up(); assert.match(a.text, /4 \/ 4\nHm/); await a.tap(); assert.match(a.text, /heard nothing/); assert.equal(pilesOf(a).length, 4); await a.tap(); assert.match(a.text, /^3 cards/);
  assert.match(a.text, /Tap: my day/); await a.tap(); assert.match(board(a), /^Now: Call Mum, Water the plants, Buy milk\nLater: -/);
  const again = open('day-board', { kept: a.kept, at: new Date(a.now) }); await again.start(); assert.match(board(again), /^Now: Call Mum/);
});
test('Day Board: opens sorted; up deals the stack, which up, down and tap sort; done and undo; a new day brings back what is left', async () => {
  const a = open('day-board', { at: day(22, 23, 50), says: ['call Mum, buy milk, book the dentist, feed the cat'] });
  await a.start(); await a.tap(); await a.tap(); assert.match(board(a), /^Now: Call Mum, Buy milk, Book the dentist\nLater: Feed the cat\nNot today: -\nTap: start {3}Up: sort {3}Down: add/);
  await a.up(); assert.match(a.text, /Card 1 of 4: Call Mum/); await a.up(); await a.down(); await a.tap(); assert.match(a.text, /Card 4 of 4: Feed the cat/);
  const half = open('day-board', { kept: structuredClone(a.kept), at: new Date(a.now) }); await half.start(); assert.match(board(half), /^Now: Call Mum\nLater: Buy milk, Feed the cat\nNot today: Book/, 'closed halfway, the rest stays where it was');
  await a.tap(); assert.match(a.text, /Up: undo/);
  await a.up(); assert.match(a.text, /Card 4 of 4/); await a.tap(); await a.tap(); assert.match(a.text, /NOW: Call Mum\nThen: Buy milk/);
  await a.down(); assert.match(a.text, /NOW: Buy milk/); await a.tap(); await a.tap(); assert.match(a.text, /NOW: Call Mum/); assert.deepEqual(pilesOf(a), ['Book the dentist:no', 'Feed the cat:no', 'Call Mum:later', 'Buy milk:done']);
  await a.up(); await a.up(); assert.match(a.text, /NOW: Buy milk/, 'the tick is taken back'); await a.tap(); await a.tap(); await a.tap(); await a.tap(); assert.match(a.text, /2 done[^]*2 waiting for another day/);
  await a.wait(15); assert.match(board(a), /^Now: Book the dentist, Feed the cat\nLater: -\nNot today: -/, '"not today" ends with the day'); assert.equal(a.kept.week['2026-12-22 own'], 2);
  await a.tap(); await a.tap(); await a.tap(); await a.tap(); await a.tap(); assert.match(a.text, /2 done/); const b = open('day-board', { kept: a.kept, at: day(23, 9) }); await b.start(); assert.match(b.text, /2 done/);
});
const TODOS = [{ id: 'a7', text: 'Buy oat milk', due: '2026-12-22', done: false }, { id: 'b8', text: 'Renew the passport', due: '2026-12-20', done: false }, { id: 'c9', text: 'Old thing', due: '', done: true }];
const listWith = (todos, finish = async (id) => { todos.find((t) => t.id === id).done = true; return {}; }) => async (tool, args) => (tool === 'todos' ? { todos: todos.map((t) => ({ ...t })) } : finish(args.id));
test('Day Board with a to-do list: ticks off there, and writes none of its words down', async () => {
  const todos = structuredClone(TODOS), a = open('day-board', { use: listWith(todos) });
  await a.start(); assert.match(board(a), /^Now: Renew the passport, Buy oat milk\n/); await a.up(); assert.match(a.text, /Card 1 of 2: Renew the passport, was due 20\s+Dec/); await a.down(); assert.match(a.text, /Buy oat milk, due today/); await a.up(); await a.tap(); await a.tap();
  assert.deepEqual(plain(a.used.at(-1)), { connector: 'todos', tool: 'finish_todo', args: { id: 'a7' } }); assert.ok(todos[0].done); assert.doesNotMatch(JSON.stringify(a.kept), /milk|passport|a7|b8/i);
  const b = open('day-board', { kept: a.kept, use: listWith(todos), at: new Date(a.now) }); await b.start(); assert.match(board(b), /^Now: -\nLater: Renew the passport/, 'where it lay is known again'); await b.tap(); assert.match(b.text, /NOW: Renew the passport/);
});
test('Day Board: a no or a list that fails ticks nothing off', async () => {
  for (const [code, says] of [['said-no', /Still here/], ['failed', /Not ticked off/]]) {
    const a = open('day-board', { use: listWith(structuredClone(TODOS), no(code)) }); await a.start(); await a.tap(); await a.tap(); assert.match(a.text, /NOW: Renew the passport/); assert.match(a.text, says); assert.equal(a.kept.piles.done, 0);
  }
  const b = open('day-board', { use: no('failed') }); await b.start(); assert.match(b.text, /did not answer/); await b.down(); assert.match(b.text, /No cards yet/);
});
test('Day Board: cards said here are not lost when a list is connected later', async () => {
  const a = open('day-board', { says: ['feed the cat'] }); await a.start(); await a.tap(); await a.tap();
  const todos = structuredClone(TODOS), b = open('day-board', { kept: a.kept, use: listWith(todos), at: new Date(a.now) }); await b.start(); assert.match(board(b), /^Now: Renew the passport, Buy oat milk, Feed the cat/); await b.up(); await b.tap(); await b.tap(); await b.up();
  assert.match(b.text, /Now: Feed the cat/); await b.tap(); await b.tap(); assert.ok(b.used.every((u) => u.tool === 'todos'), 'the list knows nothing of it'); assert.deepEqual(pilesOf(b), ['Feed the cat:done']);
});
test('Day Board: more than twelve say so', async () => {
  const a = open('day-board', { says: [Array.from({ length: 14 }, (_, i) => `task ${i + 1}`).join(', ')] }); await a.start(); await a.tap(); assert.match(a.text, /^12 cards\n2 did not fit/);
});

test('Day Board: one swipe too many on the board wipes nothing, and a card can be added beside a list', async () => {
  const a = open('day-board', { use: listWith(structuredClone(TODOS)), says: ['feed the cat'] }); await a.start(); await a.up(); await a.down(); await a.down(); const before = a.text; assert.match(before, /Later: Renew the passport, Buy oat milk/);
  await a.down(); assert.match(a.text, /Swipe: back/); await a.down(); assert.equal(a.text, before); await a.down(); await a.tap(); await a.tap(); assert.match(board(a), /^Now: Feed the cat\nLater: Renew/);
});
const someday = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, text: `Someday ${i + 1}`, due: '', done: false }));
test('Day Board: what is due comes before the cut to twelve, and nothing slides in while cards are open', async () => {
  const todos = [...someday(12), { id: 'f', text: 'Fix the lamp', due: '2026-12-30', done: false }, { id: 'r', text: 'Pay the rent', due: '2026-12-22', done: false }, { id: 'o', text: 'Call the bank', due: '2026-12-19', done: false }];
  const again = async (a) => { const b = open('day-board', { kept: a.kept, use: listWith(todos), at: new Date(a.now) }); await b.start(); return b; };
  let a = open('day-board', { use: listWith(todos) }); await a.start(); assert.match(board(a), /^Now: Call the bank, Pay the rent, Fix the lamp\nLater: Someday 1, /); assert.match(painted(a), /3 more on your list/); await a.up(); assert.match(a.text, /Card 1 of 12: Call the bank/); assert.match(painted(a), /3 more on your list/); await a.up(); assert.match(a.text, /Pay the rent/); await a.up(); assert.match(a.text, /Fix the lamp/);
  a = await again(a); assert.match(board(a), /^Now: Call the bank, Pay the rent, Fix the lamp\nLater: Someday 1, /, 'closed halfway'); await a.tap(); await a.tap(); assert.ok(todos.at(-1).done);
  a = await again(a); await a.tap(); assert.match(a.text, /NOW: Pay the rent\nThen: Fix the lamp/, 'no thirteenth card'); assert.doesNotMatch(JSON.stringify(a.kept), /rent|someday/i);
  todos.push({ id: 'n', text: 'New today', due: '', done: false }); a = await again(a); assert.match(board(a), /^Now: Pay the rent, Fix the lamp, New today/, 'written down just now'); await a.tap(); for (let i = 0; i < 24; i += 1) await a.tap();
  assert.match(a.text, /13 done[^]*3 more on your list/); a = await again(a); assert.match(a.text, /13 done[^]*3 more/, 'the pile of the day stays'); await a.tap(); assert.match(board(a), /^Now: Someday 10, Someday 11, Someday 12/);
});
test('Day Board over midnight: what lay in Now and Later stays there, what falls due comes to Now, and only numbers are written down', async () => {
  const todos = [...someday(8), { id: 'd', text: 'Hand in the form', due: '2026-12-23', done: false }], a = open('day-board', { at: day(22, 9), use: listWith(todos) });
  await a.start(); assert.match(board(a), /^Now: Hand in the form, Someday 1, Someday 2\nLater: Someday 3/); await a.up(); await a.down(); await a.up(); await a.tap(); await a.up(); await a.many('down', 5); assert.match(board(a), /^Now: Someday 1, Someday 3\nLater: Hand in the form, Someday 4/);
  assert.doesNotMatch(JSON.stringify(a.kept), /someday|form|s\d"/i); assert.ok(a.kept.piles.at.every(([mark, pile]) => /^[a-z0-9]+-[a-z0-9]+$/.test(mark) && ['now', 'later', 'no'].includes(pile)));
  todos.push({ id: 'z', text: 'New and late', due: '2026-12-21', done: false }); await a.wait(24 * 60);
  assert.match(board(a), /^Now: New and late, Hand in the form, Someday 1, Someday 3\nLater: Someday 4/); assert.match(a.text, /Not today: -/); assert.match(a.text, /Up: sort/);
  todos.push(...Array.from({ length: 5 }, (_, i) => ({ id: `x${i}`, text: `Extra ${i + 1}`, due: '2026-12-24', done: false }))); await a.wait(24 * 60);
  assert.match(board(a), /^Now: Extra 1, Extra 2, Extra 3, Extra 4, Extra 5, New and late, /, 'twelve, and what is due is among them'); assert.match(painted(a), /3 more on your list/); assert.doesNotMatch(JSON.stringify(a.kept), /someday|extra|late"|form/i);
});
test('Day Board: with none, one, six or fourteen to-dos the first task is one tap away', async () => {
  for (const [n, now, later] of [[1, 1, 0], [6, 3, 3], [14, 3, 9]]) {
    const a = open('day-board', { use: listWith(someday(n)) }); await a.start(); assert.deepEqual(['now', 'later'].map((p) => a.kept.piles.at.filter((x) => x[1] === p).length), [now, later]); await a.tap(); assert.match(a.text, /^NOW: Someday 1/);
  }
  const none = open('day-board', { use: listWith([]) }); await none.start(); assert.match(none.text, /All clear/);
  const old = open('day-board', { at: day(22, 9), kept: { own: { day: '2026-12-21', cards: [{ id: '1', text: 'Call Mum', pile: '' }, { id: '2', text: 'Buy milk', pile: 'no' }, { id: '3', text: 'Post', pile: 'done' }] } } }); await old.start(); assert.match(board(old), /^Now: Call Mum, Buy milk\nLater: -/, 'what an earlier version kept still loads');
  const spent = open('day-board', { at: day(22, 9), kept: { own: { day: '2026-12-21', cards: [{ id: '1', text: 'Call Mum', pile: 'done' }, { id: '2', text: 'Buy milk', pile: 'later' }] } } }); await spent.start(); assert.match(board(spent), /^Now: Buy milk/, 'a new day does not begin with nothing');
});
test('Day Board: a long task can be read in full on its card, and a long word is broken, not squeezed', async () => {
  const long = "Prepare the quarterly financial report and slides for Friday's board meeting", word = 'Donaudampfschifffahrtsgesellschaft', chinese = '准备下周五董事会要用的季度财务报告和幻灯片，还要请小李核对所有数字';
  for (const [lang, t] of [['en', long], ['en', word], ['zh', chinese]]) {
    const a = open('day-board', { lang, use: listWith([{ id: '1', text: t, due: '2026-12-22', done: false }, { id: '2', text: `${word} anrufen`, due: '', done: false }]) }), flat = (x) => x.replace(/ /g, ''); await a.start(); await a.up(); assert.ok(flat(painted(a)).includes(flat(t)), painted(a));
    await a.up(); await a.up(); await a.tap(); assert.ok(flat(painted(a)).includes(flat(t)), painted(a)); assert.match(painted(a), /(Then|接着): Donaudampf\S+…/);
  }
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
  const a = open('meeting-pilot', { says: ['budget next hiring'] }); await a.start(); assert.match(a.text, /How long is your meeting\? 30 min\nEnds at 17:30/); await a.tap(); await a.tap(); assert.match(a.text, /30 min left, until 17:30\nBudget. Then: Hiring/); assert.equal(a.home.text, 'until 17:30'); assert.deepEqual(a.reminders.map((r) => r.when), [+day(22, 17, 25)]);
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

test('Meeting Pilot: above 59 minutes it counts hours, and never writes a length like a time of day', async () => {
  const at = async (minutes, lang = 'en') => { const a = open('meeting-pilot', { lang, kept: { meeting: { start: +day(22, 17), end: +day(22, 17) + minutes * MIN, plan: +day(22, 17) + minutes * MIN, from: +day(22, 17), points: ['Budget'], ticks: [], steps: [], key: '', ended: 0 } } }); await a.start(); return a; };
  for (const [minutes, says] of [[59, '59 min left'], [60, '1 h left'], [61, '1 h 01 left'], [90, '1 h 30 left'], [120, '2 h left']]) { const a = await at(minutes); assert.ok(a.text.includes(`${says},`), a.text); assert.ok(painted(a).includes(` ${says} `), painted(a)); }
  assert.match((await at(120, 'zh')).text, /2小时 剩余/); assert.match((await at(75, 'zh-Hant')).text, /1小時15分 剩餘/); assert.match((await at(45, 'zh')).text, /45 剩余分钟/);
  const a = await at(120); await a.wait(20); assert.match(a.text, /1 h 40 left/); await a.wait(41); assert.match(a.text, /59 min left/); await a.wait(134); assert.match(a.text, /75 min over/); await a.tap(); await a.tap(); assert.match(a.text, /3 h 15 in all, 75 min\s+over\nBudget: 3 h 15/);
});
test('Meeting Pilot: on the dial up is longer and down is shorter, and past the shortest are the meetings again', async () => {
  const dial = (a) => Number(/meeting\? (\d+) min/.exec(a.text)?.[1]), a = open('meeting-pilot'); await a.start(); assert.equal(dial(a), 30); assert.match(a.text, /Tap: start   Up: longer   Down: shorter/);
  await a.up(); assert.equal(dial(a), 40); await a.many('up', 20); assert.equal(dial(a), 120, 'it stops at the longest'); assert.match(a.text, /Tap: start   Down: shorter/); await a.many('down', 20); assert.equal(dial(a), 5, 'and at the shortest'); assert.match(a.text, /Tap: start   Up: longer$/m);
  const use = asCalendar([event('Budget', day(22, 17, 20), day(22, 18)), event('Review', day(22, 20), day(22, 22, 20))]), b = open('meeting-pilot', { use }); await b.start(); assert.match(b.text, /20 min to go: Budget[^]*Tap: start now   Swipe: another/);
  await b.down(); assert.match(b.text, /3 h to go: Review/); assert.doesNotMatch(b.text, /Tap: start/, 'too early to start'); await b.tap(); assert.match(b.text, /to go: Review/); assert.equal(b.kept.meeting, undefined);
  await b.down(); assert.equal(dial(b), 30, 'the dial opens at 30, not at 5'); await b.many('down', 5); assert.equal(dial(b), 5); assert.match(b.text, /Down: meetings/); await b.down(); assert.match(b.text, /Budget/); await b.up(); assert.equal(dial(b), 30);
  await b.many('down', 7); assert.match(b.text, /Review/); await b.wait(20); await b.down(); await b.tap(); assert.match(b.text, /What will you/);
});
const asCalendar = (events) => async (tool, args, now) => eventsAnswer(events, args, { now });       // as a real one: it leaves out what is over
test('Meeting Pilot: with meetings back to back the next one is not missed', async () => {
  const use = asCalendar([event('Budget review', day(22, 10), day(22, 10, 30)), event('Stand-up', day(22, 10, 30), day(22, 10, 45))]);
  const quiet = open('meeting-pilot', { use, at: day(22, 10, 5) }); await quiet.start(); await quiet.wait(24); assert.match(quiet.text, /Budget review/); await quiet.wait(1); assert.match(quiet.text, /until 10:45\nStand-up/, 'nothing was said: it goes on by itself'); assert.equal(quiet.reminders[0].when, +day(22, 10, 40));
  const late = open('meeting-pilot', { use, at: day(22, 10, 5) }); await late.start(); const back = open('meeting-pilot', { use, kept: late.kept, at: day(22, 10, 34) }); await back.start(); assert.match(back.text, /11 min left, until 10:45\nStand-up/);
  const a = open('meeting-pilot', { use, at: day(22, 10, 5), says: ['money next people'] }); await a.start(); await a.tap(); await a.wait(26); assert.match(a.text, /Stand-up has begun. 1 min over[^]*Tap: finish/); assert.match(painted(a), /Stand-up has begun/);
  const again = open('meeting-pilot', { use, kept: a.kept, at: day(22, 10, 34) }); await again.start(); assert.match(again.text, /Stand-up has begun. 4 min over/); assert.match(painted(again), /Budget review/, 'it still knows its name'); assert.doesNotMatch(JSON.stringify(again.kept), /budget|stand/i);
  await again.tap(); assert.match(again.text, /Money: 29 min[^]*Tap: next meeting/, 'where the time went is not lost'); await again.down(); assert.match(again.text, /4 min over/); await again.tap(); await again.tap(); assert.match(again.text, /11 min left, until 10:45\nStand-up/);
});
test('Meeting Pilot: undo goes back step by step, in the order it was done', async () => {
  const a = open('meeting-pilot', { says: ['money next people'] }); await a.start(); await a.tap(); await a.tap(); await a.wait(2); await a.tap(); for (let i = 0; i < 2; i += 1) { await a.down(); await a.down(); } assert.match(a.text, /until 17:40\nPeople/);
  await a.up(); assert.match(a.text, /until 17:35\nPeople/); await a.up(); assert.match(a.text, /until 17:30\nPeople/); await a.up(); assert.match(a.text, /until 17:30\nMoney/); assert.match(a.text, /Up: change/);
});
test('Meeting Pilot: the summary marks the longest point alone, and a bar shows each length', async () => {
  const s = +day(22, 16, 30), a = open('meeting-pilot', { kept: { meeting: { start: s, end: s + 30 * MIN, plan: s + 30 * MIN, from: s, points: ['Budget', 'Hiring', 'Dates'], ticks: [s + 17 * MIN, s + 26 * MIN], steps: [0, 0], key: '', ended: s + 30 * MIN } } }); await a.start();
  const arcs = a.screen.shapes.filter((x) => x.arc), bars = a.screen.shapes.filter((x) => x.path && x.path[0] === 234); assert.deepEqual(arcs.map((x) => x.line), [15, 4, 4]); assert.ok(arcs.every((x, i) => x.width <= 12 && (!i || x.arc[3] - arcs[i - 1].arc[4] >= 5)));
  assert.deepEqual(bars.map((x) => Math.round(((x.path[2] - 234) / 324) * 17)), [17, 9, 4]);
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
  await a.tap(); assert.deepEqual(a.kept.habits[0].d, [...d, today(22)]); await a.tap(); assert.deepEqual(a.kept.habits[0].d, [...d, today(22)], 'a tap to hurry the ring takes nothing back'); assert.match(a.text, /Done today[^]*Swipe: next/); assert.doesNotMatch(a.text, /Tap/);
  await a.wait(0.05); assert.match(a.text, /^All done today. 1 of 1 done/); await a.down(); assert.match(a.text, /Done today[^]*Tap: undo/); await a.wait(0.01); await a.tap(); assert.deepEqual(a.kept.habits[0].d, d); assert.match(a.text, /Today is open/); await a.tap();
  await a.wait(5); await a.down(); assert.match(a.text, /Today is open. 3 days in a row/); await a.tap(); assert.equal(a.kept.habits[0].d.at(-1), today(23));
  const b = open('habits', { at: day(22, 23, 59), kept: { habits: [{ n: 'Read', i: 'book', d: [] }] } }); await b.start(); await b.many('tap', 2); const late = open('habits', { at: day(23, 0, 1), kept: b.kept }); await late.start(); await late.tap(); assert.deepEqual(late.kept.habits[0].d, [today(22), today(23)]);
  const gap = open('habits', { at: day(26, 9), kept: { habits: [{ n: 'Read', i: 'book', d }] } }); await gap.start(); assert.match(gap.text, /2 stars in five weeks/, 'a missed day takes no star away');
});
test('My Habits: four habits with four taps, each next one comes by itself, and a double press takes nothing back', async () => {
  const four = () => ['Read', 'Walk', 'Call Mia', 'Water'].map((n) => ({ n, i: 'star', d: [] })), done = (a) => a.kept.habits?.map((h) => h.d.length).join('') ?? '0000';
  const a = open('habits', { kept: { habits: four() } }); await a.start(); for (const [n, name] of [['1000', 'Walk'], ['1100', 'Call Mia'], ['1110', 'Water']]) { await a.tap(); assert.equal(done(a), n); await a.wait(0.05); assert.match(a.text, new RegExp(`^${name}. Today is open[^]*Tap: done`)); }
  await a.tap(); await a.wait(0.05); assert.equal(done(a), '1111'); assert.match(a.text, /^All done today. 4 of 4 done/);
  const b = open('habits', { kept: { habits: four() } }); await b.start(); await b.many('tap', 2); assert.equal(done(b), '1000', 'the ring stands'); await b.wait(1 / 60 + 0.005); assert.match(b.text, /^Walk/); await b.tap(); assert.equal(done(b), '1000', 'this tap was meant for the one before'); await b.wait(0.01); await b.tap(); assert.equal(done(b), '1100');
  await b.wait(0.05); assert.match(b.text, /^Call Mia/); await b.up(); assert.match(b.text, /^Walk. Done today[^]*Tap: undo/); await b.wait(0.01); await b.tap(); assert.equal(done(b), '1000');
  const c = open('habits', { kept: { habits: four().map((h, i) => ({ ...h, d: i % 2 ? [] : [today(22)] })) } }); await c.start(); assert.match(c.text, /^Walk/); await c.down(); await c.down(); assert.match(c.text, /^Water/); await c.tap(); await c.wait(0.05); assert.match(c.text, /^Walk/, 'round to the one that is still open');
  const night = open('habits', { at: new Date(2026, 11, 22, 23, 59, 59), kept: { habits: four() } }); await night.start(); await night.tap(); await night.wait(0.05); assert.deepEqual(night.kept.habits[0].d, [today(22)]); assert.match(night.text, /^Read. Today is open/, 'midnight came while the ring stood: a new day begins'); await night.wait(0.01); await night.tap(); assert.deepEqual(night.kept.habits[0].d, [today(22), today(23)]);
});
test('My Habits: with one habit there is no page to let it go, but saying so does it, after a question', async () => {
  const one = () => ({ habits: [{ n: 'Read ten pages', i: 'book', d: [today(21)] }] }), row = async (a) => { const seen = []; for (let i = 0; i < 6; i += 1) { await a.down(); seen.push(a.text); } return seen.join(); };
  const a = open('habits', { kept: one(), says: ['Let it go.', 'let go of reading ten pages', 'delete old mails'] }); await a.start(); assert.doesNotMatch(await row(a), /Let a habit go/); while (!/A new habit/.test(a.text)) await a.down(); await a.tap(); assert.match(a.hints[0], /let it go/); assert.match(a.text, /Let this one go\?[^]*Tap: let it go {3}Swipe: keep it/); await a.down(); assert.equal(a.kept.habits.length, 1); assert.match(a.text, /^Read ten pages. Today/);
  while (!/A new habit/.test(a.text)) await a.down(); await a.tap(); assert.match(a.text, /Let this one go/); await a.up(); while (!/A new habit/.test(a.text)) await a.down(); await a.tap(); assert.match(a.text, /Delete old mails\. Is this right/, 'no habit of that name: a new one');
  const two = one(); two.habits.push({ n: 'Walk', i: 'shoe', d: [] }); const b = open('habits', { kept: two, says: ['let the walk go'] }); await b.start(); assert.match(await row(b), /Let a habit go/); while (!/A new habit/.test(b.text)) await b.down(); assert.doesNotMatch(b.text, /let it go/); await b.tap(); assert.match(b.text, /Walk. Let this one go/);
  const zh = open('habits', { lang: 'zh', kept: { habits: [{ n: '读书', i: 'book', d: [] }] }, says: ['放下它'] }); await zh.start(); while (!/新习惯/.test(zh.text)) await zh.down(); await zh.tap(); assert.match(zh.text, /放下这个吗/); await zh.tap(); assert.deepEqual(zh.kept.habits, []); assert.equal(zh.kept.away.length, 1);
});
test('My Habits: one that was let go comes back with all its stars, and there is room for six', async () => {
  const habits = Array.from({ length: 6 }, (_, i) => ({ n: `Habit ${i + 1}`, i: 'star', d: [today(20) - i] })), a = open('habits', { kept: { habits: structuredClone(habits) } }); await a.start();
  await a.up(); assert.match(a.text, /^Today. 0 of 6 done/); await a.up(); assert.match(a.text, /Let a habit go/); await a.tap(); await a.down(); assert.match(a.text, /Habit 2. Let this one go/); await a.tap(); assert.equal(a.kept.habits.length, 5); assert.equal(a.kept.away.length, 1); await a.tap(); assert.deepEqual(a.kept.habits, habits, 'the same place, the same stars'); assert.deepEqual(a.kept.away, []);
  const again = open('habits', { kept: a.kept }); await again.start(); await again.many('down', 6); assert.doesNotMatch(again.text, /new habit/i);
});
test('My Habits: let go, closed and opened again, a habit still has its stars', async () => {
  const d = Array.from({ length: 28 }, (_, i) => today(21) - i), read = { n: 'Read ten pages', i: 'book', d }, water = { n: 'Drink water', i: 'drop', d: [] };
  const letGo = async (habits, lang = 'en') => { const a = open('habits', { lang, says: [lang === 'en' ? 'let it go' : '放下它'], kept: { habits: structuredClone(habits) } }), page = habits.length > 1 ? /Let a habit go/ : /A new habit|新习惯/; await a.start(); await a.many('up', habits.length + (habits.length > 1 ? 1 : 0)); while (!page.test(a.text)) await a.down(); await a.tap(); await a.tap(); assert.match(a.text, /28 stars\s+are kept|28 颗星为/); await a.down(); return a.kept; };
  const again = async (kept, says = []) => { const a = open('habits', { kept, says }); await a.start(); return a; };
  let a = await again(await letGo([read, water]), ['read ten pages']); assert.deepEqual(a.kept.habits, [water]); while (!/A new habit/.test(a.text)) await a.down(); await a.tap(); await a.tap(); assert.deepEqual(a.kept.habits, [water, read], 'said again'); assert.match(a.text, /28 days in a\s+row/); assert.deepEqual(a.kept.away, []);
  a = await again(await letGo([read, water])); while (!/A new habit/.test(a.text)) await a.down(); await a.down(); assert.match(a.text, /Read ten pages. It still has 28 stars[^]*bring it back/); await a.tap(); assert.deepEqual(a.kept.habits, [water, read], 'picked');
  a = await again(await letGo([read])); assert.match(a.text, /One small habit/); await a.down(); assert.match(a.text, /It still has 28 stars/); await a.tap(); assert.deepEqual(a.kept.habits, [read]); await letGo([read], 'zh');
});

// ---- Focus Tree
test('Focus Tree grows by the clock, also while it is closed, and is planted once', async () => {
  const a = open('focus-tree'); await a.start(); assert.match(a.text, /25 minutes/); await a.tap(); assert.deepEqual(a.reminders.map((r) => r.when), [+day(22, 17, 25)]); await a.wait(10); assert.match(a.text, /15 minutes left/);
  const b = open('focus-tree', { kept: a.kept, at: day(22, 17, 24) }); await b.start(); assert.match(b.text, /60 seconds left/); await b.wait(1); assert.match(b.text, /Fully grown. 25 minutes/); assert.equal(b.kept.forest.all, 1); await b.tap(); assert.match(b.text, /Tap: plant/);
  const c = open('focus-tree', { kept: { ...a.kept, forest: { all: 0, list: [] }, run: { start: +day(22, 17), minutes: 25, seed: 7 } }, at: day(22, 20) }); await c.start(); assert.match(c.text, /Fully grown/); assert.equal(c.kept.forest.list[0].t, +day(22, 17, 25), 'when it was done, not when it was seen');
  const d = open('focus-tree', { kept: c.kept, at: day(22, 21) }); await d.start(); assert.match(d.text, /Tap: plant/); assert.equal(d.kept.forest.all, 1);
});
/** Opened again after CanUEven was closed: what was kept is there, the reminders are not. */
const restarted = async (id, a, minutes, more = {}) => { const b = open(id, { kept: structuredClone(a.kept), at: new Date(a.now + minutes * MIN), ...more }); await b.start(); return b; };
test('Focus Tree and Meeting Pilot: after CanUEven was restarted, opening sets the reminder again', async () => {
  const tree = open('focus-tree'); await tree.start(); await tree.tap();
  const meeting = open('meeting-pilot', { says: ['budget next hiring'] }); await meeting.start(); await meeting.tap(); await meeting.tap();
  for (const [id, a, due, words] of [['focus-tree', tree, day(22, 17, 25), [/fully grown/, /长成/]], ['meeting-pilot', meeting, day(22, 17, 25), [/5 minutes left/, /还剩5分钟/]]]) {
    for (const [lang, said] of [['en', words[0]], ['zh', words[1]]]) { const b = await restarted(id, a, 10, { lang }); assert.deepEqual(b.reminders.map((r) => r.when), [+due], `${id} ${lang}`); assert.match(b.reminders[0].text, said); }
    assert.deepEqual((await restarted(id, a, 31)).reminders, [], `${id}: over`);
  }
  assert.equal((await restarted('meeting-pilot', meeting, 24.5)).reminders.length, 1, '5 to 6 minutes before the end');
  await tree.tap(); assert.deepEqual((await restarted('focus-tree', tree, 10)).reminders, [], 'paused');
  await tree.tap(); await tree.wait(26); assert.deepEqual((await restarted('focus-tree', tree, 1)).reminders, [], 'grown');
  while (!meeting.kept.meeting.ended) await meeting.tap();
  assert.deepEqual((await restarted('meeting-pilot', meeting, 2)).reminders, [], 'ended');
});
test('Focus Tree: a pause does not count, stopping can be taken back, and a stray start leaves no stump', async () => {
  const a = open('focus-tree'); await a.start(); await a.up(); assert.match(a.text, /45 minutes/); await a.many('up', 3); await a.tap(); await a.wait(5); await a.tap(); assert.match(a.text, /Paused, 20 minutes left/); assert.equal(a.reminders.length, 0); await a.wait(30); await a.tap(); assert.match(a.text, /20 minutes left/); assert.equal(a.reminders[0].when - a.now, 20 * MIN);
  await a.tap(); await a.down(); assert.match(a.text, /little stump/); assert.equal(a.kept.forest.list.length, 1); assert.equal(a.kept.forest.all, 0); await a.tap(); assert.match(a.text, /20 minutes left/); assert.equal(a.kept.forest.list.length, 0);
  const b = open('focus-tree'); await b.start(); await b.tap(); await b.wait(0.3); await b.tap(); await b.down(); assert.match(b.text, /Seed kept/); assert.deepEqual(b.kept.forest?.list ?? [], []);
});
test('Focus Tree: the forest is of this week, over midnight and into Monday', async () => {
  const at = (d, h) => +day(d, h), kept = { forest: { all: 9, next: 102, list: [{ t: at(20, 12), m: 25, s: 100 }, { t: at(21, 9), m: 45, s: 101 }, { t: at(27, 9), m: 25, s: 103 }] } }, a = open('focus-tree', { kept, at: day(27, 23, 59) });
  await a.start(); await a.down(); assert.match(a.text, /2 trees. This week, 1 h 10 min/); await a.tap(); assert.match(a.text, /25 minutes. Sun 9:00/); await a.wait(2); assert.match(a.text, /A new week. Last week: 2 trees/, 'Monday'); await a.tap(); await a.up(); assert.match(a.text, /Tap: plant/);
  const b = open('focus-tree', { at: day(22, 23, 50) }); await b.start(); await b.tap(); await b.wait(25); assert.match(b.text, /Fully grown/); assert.equal(new Date(b.kept.forest.list[0].t).getDate(), 23);
});
test('Focus Tree: the forests of earlier weeks can be visited', async () => {
  const list = [[1, 12], [8, 9], [9, 9], [14, 9], [15, 9], [16, 9]].map(([d, h], i) => ({ t: +day(d, h), m: 25, s: 100 + i })), a = open('focus-tree', { kept: { forest: { all: 57, next: 102, list } }, at: day(28, 9) });
  await a.start(); await a.down(); assert.match(a.text, /A new week. 57 in all/); assert.match(a.text, /Down: week before/); await a.down(); assert.match(a.text, /3 trees. 2 weeks ago/, 'a week without a tree is left out'); await a.tap(); assert.match(a.text, /25 minutes. Wed 9:00/);
  await a.down(); assert.match(a.text, /2 trees. 3 weeks ago/); await a.down(); assert.match(a.text, /1 tree. 4 weeks ago[^]*Swipe: back/); await a.down(); assert.match(a.text, /Tap: plant/); await a.down(); await a.down(); await a.up(); assert.match(a.text, /Tap: plant/);
  await a.tap(); await a.wait(26); assert.equal(a.kept.forest.list.length, 7, 'a new tree drives no old one out');
  const first = open('focus-tree'); await first.start(); await first.down(); assert.match(first.text, /Your forest starts here/); assert.doesNotMatch(first.text, /week before/);
});
