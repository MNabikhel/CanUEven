// Home By: the time it gives is counted, so every number here is worked out by hand and compared.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from './fixtures/glassapp.mjs';

const at = (h, m = 0, day = 22) => +new Date(2026, 11, day, h, m);
const NOW = at(15);
const meet = (title, from, to, allDay = false) => ({ title, start: from, end: to, allDay });
const todoOf = (id, text, due = '2026-12-22') => ({ id, text, due, done: false });
const no = (code, message = 'It did not work.') => Object.assign(new Error(message), { code });
const plain = (x) => JSON.parse(JSON.stringify(x));
const inside = ['plan', 'takeApart', 'D'];

/** A calendar and a to-do list that a check can change, or make fail. */
function world({ events = [], todos = [] } = {}) {
  const w = { events, todos, calendar: null, list: null, finish: null, finished: [] };
  w.use = async (tool, args) => {
    if (tool === 'events') { if (w.calendar) throw w.calendar; return { events: w.events }; }
    if (tool === 'todos') { if (w.list) throw w.list; return { todos: w.todos }; }
    if (w.finish) throw w.finish;
    w.finished.push(args.id); return { done: true };
  };
  return w;
}
const spoken = (...list) => list.map(([name, min, more], i) => ({ id: `s${i}`, name, min, guess: false, came: false, day: '2026-12-22', ...more }));
async function started(w, more = {}) {
  const a = open('home-by', { at: new Date(NOW), use: w?.use ?? null, inside, ...more });
  await a.start();
  return a;
}
const bigTime = (a) => { const s = a.screen.shapes, i = s.findIndex((x) => x.size === 112); return [s[i].text, ...(s[i + 1].size === 36 ? [s[i + 1].text] : [])].join(' '); };
const line = (a) => a.screen.shapes.filter((s) => s.size === 20 && s.at?.[1] === 238).map((s) => s.text).join(' | ');
/** Lets the picture on the way become the new one. */
const settle = (a) => a.wait(0.03);
/** Swipes until the line under the strip begins so. */
async function choose(a, begins) {
  for (let i = 0; i < 60; i += 1) { if (line(a).startsWith(begins) || line(a).startsWith(`If you skip ${begins}`) || line(a).startsWith(`Now: ${begins}`) || line(a).startsWith(`First: ${begins}`)) return; await a.down(); }
  assert.fail(`a swipe never reaches ${begins}: ${a.text}`);
}
/** Opens a task, goes to a choice (0 Done .. 5 Back), and gives the home time written beside it. */
async function beside(a, name, i) {
  await choose(a, name); await a.tap();
  for (let k = 0; k < i; k += 1) await a.down();
  if (i === 5) for (let k = 0; k < 3 && !a.text.includes('> Back'); k += 1) await a.down();   // your own has "Delete" before it
  return a.screen.shapes.find((s) => s.size === 60).text;
}

test('the day is laid out: a gap under a quarter of an hour is passed, a task is cut by a meeting, overlaps count once, all day counts not', async () => {
  const a = await started(world());
  const lay = (meetings, tasks, leave = at(18)) => plain(a.inside.plan(NOW, leave, meetings, tasks));
  const task = (id, min) => ({ id, name: id, min });
  const spans = (p) => p.pieces.map((x) => [x.id[0] === 'm' ? 'meeting' : x.id, (x.start - NOW) / 60000, (x.end - NOW) / 60000]);

  let p = lay([meet('A', at(15, 10), at(15, 40))], [task('x', 30)]);
  assert.deepEqual(spans(p), [['meeting', 10, 40], ['x', 40, 70]]);
  p = lay([meet('A', at(15, 10), at(15, 40))], [task('x', 10)]);            // it fits the short gap whole
  assert.deepEqual(spans(p), [['x', 0, 10], ['meeting', 10, 40]]);
  p = lay([meet('A', at(15, 15), at(15, 45))], [task('x', 30)]);            // a quarter of an hour is used
  assert.deepEqual(spans(p), [['x', 0, 15], ['meeting', 15, 45], ['x', 45, 60]]);
  assert.equal(p.finish, at(16));
  p = lay([meet('A', at(15), at(16)), meet('B', at(15, 30), at(16, 30))], [task('x', 30)]);
  assert.equal(p.finish, at(17)); assert.equal(p.pieces.filter((x) => x.kind === 'meeting').length, 1);
  p = lay([meet('Holiday', at(0), at(0, 0, 23), true)], [task('x', 30)]);
  assert.equal(p.finish, at(15, 30));
  p = lay([meet('Late', at(18, 30), at(19))], [task('x', 30)]);             // after the leaving time: you are still there for it
  assert.equal(p.finish, at(19));
  p = lay([meet('Over', at(13), at(14))], [task('x', 30)]);
  assert.equal(p.finish, at(15, 30));
});

test('what is said is taken apart', async () => {
  const a = await started(world());
  const g = { parts: (await import('../glassapps/spoken.mjs')).parts };
  const got = plain(a.inside.takeApart({ parts: (s) => { const p = g.parts(s, NOW); return { ...p, times: p.times.map((t) => new Date(t)) }; } }, 'budget 45 minutes, email 20, leave at six'));
  assert.deepEqual(got, [{ name: 'Budget', min: 45, guess: false, came: false }, { name: 'Email', min: 20, guess: false, came: false }, { leave: 18 * 60 }]);
});

// Budget 45, Email 20, Slides 30 from 15:00, a meeting 15:30 to 16:00: Budget 15:00-15:30 and 16:00-16:15, Email to 16:35, Slides to 17:05.
const three = () => ({ own: spoken(['Budget', 45], ['Email', 20], ['Slides', 30]) });
const oneMeeting = () => world({ events: [meet('Secret merger talk', at(15, 30), at(16))] });

test('each choice moves the finish by exactly what it should, and the time beside it is the time that follows', async () => {
  for (const [i, home] of [[0, '16:45'], [1, '17:15'], [2, '17:20'], [3, '16:50'], [4, '16:45'], [5, '17:05']]) {
    const a = await started(oneMeeting(), { kept: { day: three() } });
    assert.equal(bigTime(a), '17:05');
    assert.equal(await beside(a, 'Email', i), home, `choice ${i}`);
    await a.tap(); await settle(a);
    assert.equal(bigTime(a), home, `after choice ${i}`);
    assert.match(a.home.text, new RegExp(`^${home}`));
  }
});

test('"without" is what Done then gives', async () => {
  for (const name of ['Email', 'Slides']) {
    const a = await started(oneMeeting(), { kept: { day: three() } });
    await choose(a, name);
    const said = line(a).match(/^If you skip \w+: done by (\d+:\d+)/)[1];
    await a.tap(); await a.tap(); await settle(a);
    assert.equal(bigTime(a), said, name);
  }
});

test('when the day is too full, the one suggested is the smallest that makes it fit', async () => {
  const a = await started(world(), { kept: { day: { own: spoken(['Report', 120], ['Call', 15], ['Review', 45]), leave: 17 * 60 + 30 } } });
  assert.equal(bigTime(a), '18:00'); assert.match(a.text, /Leave 17:30 30 min too long/);
  assert.match(line(a), /^(?:If you skip Review: done by 17:15|(?:Now|First): Review) \| 45 min/);
  await a.tap(); await a.tap(); await settle(a);
  assert.match(a.text, /Leave 17:30 15 min spare/);
});

test('a task that runs: it counts down, and starting it again or another one moves nothing that was not shown', async () => {
  const a = await started(world(), { kept: { day: three() } });
  await beside(a, 'Budget', 1); await a.tap(); await settle(a);
  await a.wait(10);
  assert.equal(bigTime(a), '16:35');                                        // 35 left, 20, 30, from 15:10
  assert.equal(await beside(a, 'Budget', 1), '16:35');
  await a.tap(); await settle(a);
  assert.equal(bigTime(a), '16:35', 'Start on what runs already');
  assert.equal(await beside(a, 'Email', 1), '16:35');
  await a.tap(); await settle(a);
  assert.equal(bigTime(a), '16:35', 'the ten minutes done on Budget stay done');
});

test('something started yesterday does not run today', async () => {
  const a = open('home-by', { at: new Date(at(9)), use: world().use, kept: { day: { ...three(), run: { id: 's0', since: at(17, 0, 21) } } } });
  await a.start();
  assert.equal(bigTime(a), '10:35'); assert.doesNotMatch(a.text, /running/);
});

test('nothing connected: a sample day until something of your own is there, and never again that day', async () => {
  const a = await started(null);
  assert.match(a.text, /a sample day[\s\S]*25 min too long[\s\S]*Slides[\s\S]*Tap: say your own day   Swipe: next/, 'the first touch is the way in');
  await a.down(); await a.up();                                                // after a swipe the sample can be tried
  assert.match(a.text, /Slides[\s\S]*Tap: not today/);
  await a.tap(); await settle(a);                                              // one tap: the slides are not done today, and it fits
  assert.match(a.text, /Leave \d+:\d\d 20 min spare[^\n]*\nSlides is off today\. It fits\nTap: say your own day   Up: take it back/);
  await a.up(); await settle(a);                                               // taken back
  assert.match(a.text, /25 min too long[^\n]*\n(?:(?:Now|First): |If you skip )Slides[\s\S]*Tap: not today/);
  await a.tap(); await settle(a);
  assert.deepEqual(plain(a.kept.day?.own ?? []), [], 'nothing of the sample is kept');
  await a.say('budget 45 minutes'); await settle(a);
  assert.equal(bigTime(a), '15:45');
  await a.tap(); await a.tap(); await settle(a);
  assert.doesNotMatch(a.text, /sample|Team meeting/); assert.match(a.text, /Done for today/);
});

test('a leaving time said on its own is kept, not covered by the sample day', async () => {
  const a = await started(null);
  await a.say('leave at half past five');
  assert.doesNotMatch(a.text, /sample/);
});

test('nothing that is kept holds a title from the calendar or the to-do list', async () => {
  const w = world({ events: [meet('Secret merger talk', at(16), at(17))], todos: [todoOf(1, 'Fire the vendor'), todoOf(2, 'Buy Northwind'), todoOf(3, 'Ask about salary')] });
  const a = await started(w);
  await beside(a, 'Fire', 2); await a.tap(); await settle(a);
  await beside(a, 'Buy', 4); await a.tap(); await settle(a);
  await beside(a, 'Ask', 1); await a.tap(); await settle(a);
  await beside(a, 'Fire', 0); await a.tap(); await settle(a);
  assert.deepEqual(w.finished, ['1']);
  assert.doesNotMatch(JSON.stringify(a.kept) + JSON.stringify(a.home), /merger|vendor|Northwind|salary/i);
});

test('a to-do that could not be ticked off stays, and the screen says so', async () => {
  for (const code of ['said-no', 'failed']) {
    const w = world({ todos: [todoOf(1, 'Taxes')] }); w.finish = no(code, 'You said no.');
    const a = await started(w);
    await beside(a, 'Taxes', 0); await a.tap();
    assert.match(a.text, /Not ticked off/);
    await a.tap();
    assert.match(line(a), /Taxes/); assert.equal(a.kept.day?.todo?.[1]?.done, undefined);
  }
});

test('a calendar or a list that cannot be read is said, and a time of old data names when it was read', async () => {
  let w = world({ todos: [todoOf(1, 'Taxes')] }); w.calendar = no('not-connected');
  let a = await started(w);
  assert.equal(bigTime(a), '15:30');
  w.list = no('failed'); await a.wait(6);
  assert.match(a.text, /as of 15:00/, 'the time of the last read');
  w.list = null; await a.wait(6);
  assert.doesNotMatch(a.text, /as of/);

  w = world({ events: [meet('A', at(16), at(17))], todos: [todoOf(1, 'Taxes')] });
  a = await started(w);
  w.calendar = no('failed'); await a.wait(6);
  assert.match(a.text, /as of 15:00/); assert.equal(bigTime(a), '17:00');

  w = world({ todos: [todoOf(1, 'Taxes')] }); w.calendar = no('failed', 'The calendar did not answer.');
  a = await started(w);
  assert.match(a.text, /did not answer/);

  w = world(); w.calendar = no('said-no'); w.list = no('said-no');
  a = await started(w);
  assert.match(a.text, /a sample day/);
});

test('twelve-hour times', async () => {
  const a = await started(oneMeeting(), { kept: { day: three() }, hour12: true });
  assert.match(bigTime(a), /^5:05\s?PM$/i);
  assert.match(await beside(a, 'Email', 2), /^5:20\s?PM$/i);
});

const strip = (a) => a.screen.shapes.filter((s) => (s.box && s.fill !== 0 && (s.box[3] === 24 || s.box[3] === 32)) || s.fill === 0 && s.line || (s.dash && s.path?.length === 10));
test('a swipe reaches every piece and "+", with twenty tasks and long names', async () => {
  const names = Array.from({ length: 20 }, (_, i) => `${String.fromCharCode(65 + i)}: a very long name of a thing that has to be done some day soon`);
  const a = await started(world({ events: [meet('A meeting with a title far too long to stand on one line of any screen at all', at(16), at(17))], todos: names.map((n, i) => todoOf(i, n)) }), { hour12: true });
  const seen = new Set();
  for (let i = 0; i < 22; i += 1) {
    seen.add(line(a).replace(/^(?:Without |If you skip |Now: |First: )/, '').slice(0, 2));
    assert.ok(strip(a).length >= 1);
    if (!line(a).startsWith('Add')) assert.ok(a.screen.shapes.some((s) => (s.box?.[3] === 32 && s.fill === 15) || s.dash && s.path?.length === 10), `the chosen one stands on the strip: ${line(a)}`);
    await a.down();
  }
  assert.equal(seen.size, 22, [...seen].join(' '));
  await a.up(); await a.down();
  await choose(a, 'T:'); assert.ok(a.screen.shapes.some((s) => s.text === '13 more'));
  await a.tap(); assert.match(a.text, /> Done/);
});

test('exactly eight pieces and "+"', async () => {
  const a = await started(world({ todos: Array.from({ length: 8 }, (_, i) => todoOf(i, `${i} thing`)) }));
  const seen = new Set();
  for (let i = 0; i < 9; i += 1) { seen.add(line(a)); await a.down(); }
  assert.equal(seen.size, 9);
});

test('meetings that overlap or follow on: the line says there is more than one, and when the first one began', async () => {
  const many = Array.from({ length: 9 }, (_, i) => meet(`Talk ${i}`, at(14, 30 + i), at(16)));
  const a = await started(world({ events: many }), { kept: { day: { leave: 1080 } } });
  assert.match(line(a), /^Talk 0, 8 more, 14:30 - 16:00/);
  await a.tap();
  assert.match(a.text, /14:30 - 16:00/);
});

test('said while closed: kept, and no time is answered', async () => {
  const a = open('home-by', { at: new Date(NOW) });
  assert.notEqual(await a.said('add budget 45 minutes', { text: 'budget', number: 45 }), false);
  assert.equal(a.kept.day.own[0].min, 45); assert.doesNotMatch(a.text, /15:45/);
});

test('work that runs far past the leaving time still goes around a meeting of that evening', async () => {
  const a = await started(world({ events: [meet('Night call', at(20, 30), at(21))] }), { kept: { day: { own: spoken(['Report', 360]) } } });
  assert.equal(bigTime(a), '21:30');
});

test('a long line keeps the time that "without" names', async () => {
  const a = await started(world({ todos: [todoOf(1, 'WWWW MMMM WWWW MMMM WWWW'), todoOf(2, 'Other')] }), { hour12: true });
  await beside(a, 'WWWW', 2); await a.tap(); await settle(a);
  await beside(a, 'WWWW', 1); await a.tap(); await settle(a);
  await choose(a, 'WWW');
  const { wide } = a.inside.D;
  assert.match(line(a), /^(?:Now: .+|If you skip .+: done by \d+:\d\d\s?PM) \| .*running/);
  assert.ok(wide(line(a), 20) <= 570, `${Math.round(wide(line(a), 20))}: ${line(a)}`);
});

test('a calendar and a list that are connected and cannot be read give no sample day', async () => {
  const w = world(); w.calendar = no('failed', 'The calendar did not answer.'); w.list = no('failed', 'The list did not answer.');
  const a = await started(w);
  await a.tap();                                                               // the note about it
  assert.doesNotMatch(a.text, /sample|No to-do list connected/i);
  assert.match(a.text, /say a task/);
});

test('"leave at six" said at night is the evening, and "6 am" stays the morning', async () => {
  const a = await started(world()), { parts } = await import('../glassapps/spoken.mjs');
  const g = { parts: (s) => { const p = parts(s, at(1)); return { ...p, times: p.times.map((t) => new Date(t)) }; } };
  assert.deepEqual(plain(a.inside.takeApart(g, 'leave at six')), [{ leave: 18 * 60 }]);
  assert.deepEqual(plain(a.inside.takeApart(g, 'leave at 6 am')), [{ leave: 30 * 60 }]);   // said at 01:00 on the fixture's clock: the next 6 am
});

test('what came up yesterday is gone also when the app was open over midnight', async () => {
  const kept = { day: { own: [{ id: 'c', name: 'Came up', min: 30, guess: false, came: true, day: '2026-12-22' }], todo: {}, leave: 1080 } };
  const a = await started(world(), { at: new Date(at(23, 59)), kept });
  assert.match(a.text, /Came up/);
  await a.wait(2);
  assert.doesNotMatch(a.text, /Came up/);
});

test('"Not today" can be taken back with a swipe up, until the next touch', async () => {
  const a = await started(oneMeeting(), { kept: { day: three() } });
  const own = plain(a.kept.day?.own ?? three().own);
  await beside(a, 'Email', 4); await a.tap(); await settle(a);
  assert.equal(bigTime(a), '16:45'); assert.match(a.text, /Up: take it back/);
  await a.up(); await settle(a);
  assert.equal(bigTime(a), '17:05'); assert.deepEqual(plain(a.kept.day.own), own); assert.doesNotMatch(a.text, /take it back/);
  await beside(a, 'Email', 4); await a.tap(); await settle(a);
  await a.down(); await a.up(); await settle(a);                               // another touch first: it stays left out
  assert.equal(bigTime(a), '16:45');
});

test('an evening meeting decides the home time, and is never "done for today"', async () => {
  const alone = await started(world({ events: [meet('Board', at(20), at(21))] }));
  assert.equal(bigTime(alone), '21:00', alone.text);
  const after = await started(world({ events: [meet('Call', at(22), at(24, 30))], todos: [todoOf('1', 'Report')] }));
  assert.match(bigTime(after), /^0:30$/, after.text);
});
test('a leaving time past midnight is tonight; a question or a second thought is no task', async () => {
  const a = await started(world());
  const g = { parts: (s) => ({ minutes: null, times: /1 am/.test(s) ? [new Date(at(1, 0, 23))] : [], numbers: /20/.test(s) ? [20] : [], units: [], words: s }) };
  assert.deepEqual(plain(a.inside.takeApart(g, 'leave at 1 am')), [{ leave: 25 * 60 }]);
  for (const s of ['never mind', 'delete everything', 'what time', '算了', '删掉写周报', '我几点能下班']) assert.deepEqual(plain(a.inside.takeApart(g, s)), [], s);
  assert.equal(a.inside.takeApart(g, 'delete old emails 20')[0]?.name !== undefined, true);
});
