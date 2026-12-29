// The tools on the glasses (a timer, a checklist, a quiz): what is asked for (features/basics.mjs), what
// they do with taps and swipes (glasses/), and that their screens fit on the display.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { timerRequest } from '../features/timers.mjs';
import basics, { toolRequest, lengthOfTime, readList, readQuiz, toolText } from '../features/basics.mjs';
import { makeTools } from '../glasses/index.js';
import { meaning } from '../features/talk.mjs';
import { bigDigits } from '../glasses/blocks.js';
import { wrap, cut, clock, LINES, LINE_WIDTH, pixelsOf, widthOf } from '../glasses/text.js';

const seconds = (s) => lengthOfTime(s)?.seconds ?? null;
test('lengths of time are understood as people say them, in English and Chinese', () => {
  for (const [said, want] of [['5 minutes', 300], ['five minutes', 300], ['a minute', 60], ['ninety seconds', 90], ['twenty-five minutes', 1500], ['twenty five minutes', 1500],
    ['an hour and a half', 5400], ['one and a half hours', 5400], ['1.5 hours', 5400], ['half an hour', 1800], ['a half hour', 1800], ['one hour twenty', 4800],
    ['one hour and twenty minutes', 4800], ['2 minutes 30 seconds', 150], ['two and a half minutes', 150], ['a couple of minutes', 120],
    ['五分钟', 300], ['十五分钟', 900], ['二十五分钟', 1500], ['半小时', 1800], ['半个小时', 1800], ['一个半小时', 5400], ['两小时', 7200], ['三分半钟', 210], ['九十秒', 90], ['1小时20分钟', 4800], ['五分鐘', 300],
    ['tomorrow', null], ['zero minutes', null]]) assert.equal(seconds(said), want, said);
});

test('a clear request opens a tool, with what it is for', () => {
  const start = (s, label = '') => ({ kind: 'timer', do: 'start', seconds: s, label });
  for (const [said, want] of [
    ['Set a timer for five minutes.', start(300)], ['Can you start a 10 minute timer?', start(600)], ['5 minute timer', start(300)],
    ['remind me in 20 minutes to check the oven', { ...start(1200, 'check the oven'), remind: true }], ['remind me to call mum in half an hour', { ...start(1800, 'call mum'), remind: true }],
    ['set a pasta timer for 9 minutes', start(540, 'pasta')], ['set a timer for 30 hours', { kind: 'timer', do: 'tooLong' }],
    ['stop the timer', { kind: 'timer', do: 'stop' }], ['How much time is left on the timer?', { kind: 'timer', do: 'show' }],
    ['make a shopping list with milk, eggs and bread', { kind: 'list', do: 'start', title: 'Shopping list', items: ['milk', 'eggs', 'bread'] }],
    ['add butter and jam to my list', { kind: 'list', do: 'add', title: '', items: ['butter', 'jam'] }], ['show my shopping list', { kind: 'list', do: 'show', name: 'shopping' }],
    ['make a packing list for the beach', { kind: 'list', do: 'make', topic: 'packing list for the beach' }], ['Quiz me on the planets', { kind: 'quiz', do: 'make', topic: 'the planets' }],
    ['设置一个五分钟的计时器', start(300)], ['二十分钟后提醒我关火', { ...start(1200, '关火'), remind: true }], ['取消计时器', { kind: 'timer', do: 'stop' }], ['计时器还剩多久？', { kind: 'timer', do: 'show' }],
    ['購物清單：牛奶、雞蛋和麵包', { kind: 'list', do: 'start', title: '購物清單', items: ['牛奶', '雞蛋', '麵包'] }], ['把黄油加到购物清单', { kind: 'list', do: 'add', title: '', name: 'shopping', items: ['黄油'] }],
    ['做一个去海边的行李清单', { kind: 'list', do: 'make', topic: '去海边的行李清单' }], ['考考我太阳系的知识', { kind: 'quiz', do: 'make', topic: '太阳系' }],
  ]) assert.deepEqual(toolRequest(said), want, said);
});

test('a word that only points is no line for a list: the thing has to be named', async () => {
  for (const said of ['Add this to the list', 'put that on my shopping list', 'add it to my list', 'add this one to the list', 'shopping list: this', '把这个加到清单里', '把這個加到購物清單']) {
    const asked = toolRequest(said); assert.equal(asked.do, 'unnamed', said);
    const r = await basics.run(asked, { zh: /[\u3400-\u9fff]/.test(said) }); assert.match(r.reply, /Name what to add|说出要加什么/); assert.equal(r.tool, undefined);
  }
  assert.deepEqual(toolRequest('add this weekend plans to my list').items, ['this weekend plans']);
  assert.deepEqual(toolRequest('Forget the timer'), { kind: 'timer', do: 'stop' }); assert.equal(toolRequest('forget the timer code'), null);
});

test('a question that only mentions a timer, a list or a time stays a question', () => {
  for (const said of ['How long is a five minute timer?', 'what is a checklist', 'what can I do in five minutes', 'a couple of minutes ago I saw a timer', 'make a list of games',
    'how do I add a photo to my website', 'who won the quiz show', 'what is on the top 10 list', 'make a timer app', 'set a timer', '五分钟能做什么', '什么是清单', '他五分钟后到吗', '', '   ']) assert.equal(toolRequest(said), null, said);
});

test("the lines of a list come out of a model's reply however it marks them", () => {
  assert.deepEqual(readList('Here is your list:\n\n1. **Towel**\n2. Sunscreen\n- [ ] Water\n\nHave fun!'), ['Towel', 'Sunscreen', 'Water']);
  assert.deepEqual(readList('Towel\nSunscreen\nTowel'), ['Towel', 'Sunscreen']);
  assert.deepEqual(readList('1、毛巾\n2、防晒霜'), ['毛巾', '防晒霜']);
  assert.deepEqual(readList(''), []);
  assert.equal(readList(Array.from({ length: 70 }, (_, i) => `- thing ${i}`).join('\n')).length, 60);      // the list scrolls; a model that repeats without end is stopped
});

const QUIZ = 'Q: Which planet is the largest?\nA: Mars\nB: Jupiter\nC: Venus\nRIGHT: B\n\nQ2. Which is red?\nA) Mars\nB) Earth\nC) Saturn\nAnswer: A';
test("a quiz comes out of a model's reply, and a question without a sure answer is left out", () => {
  const good = readQuiz(QUIZ);
  assert.deepEqual(good.map((q) => [q.choices.length, q.right]), [[3, 1], [3, 0]]);
  assert.deepEqual(readQuiz('Q: No answer?\nA: x\nB: y\nC: z'), []);
  assert.deepEqual(readQuiz('Q: Points at nothing?\nA: x\nB: y\nRIGHT: C'), []);
  assert.deepEqual(readQuiz('Q: Same twice?\nA: x\nB: x\nC: y\nRIGHT: A'), []);
  assert.deepEqual(readQuiz('Sorry, I cannot do that.'), []);
});

/** The time out of the large digits on a screen ("4:50"), or ''. */
function readDigits(screen) {
  const rows = screen.split('\n').filter((l) => l.includes('█')).join('\n');
  for (let s = 0; s < 6 * 3600; s++) if (bigDigits(clock(s)).join('\n') === rows) return clock(s);
  return '';
}
/** The tools with a clock of their own; drawn holds every screen. */
function setUp(more = {}) {
  const got = { drawn: [], home: [], t: 1_000_000 };
  got.tools = makeTools({ draw: (s) => got.drawn.push(s), home: (under) => got.home.push(under), now: () => got.t, ...more });
  got.pass = (s) => { for (let i = 0; i < s; i++) { got.t += 1000; got.tools.tick(); } };
  Object.defineProperty(got, 'screen', { get: () => got.drawn.at(-1) });
  Object.defineProperty(got, 'time', { get: () => readDigits(got.screen) });
  return got;
}
const five = { kind: 'timer', do: 'start', seconds: 300, label: 'pasta', lang: 'en' };

test('a reminder shows whole minutes until the last one, then seconds; a timer keeps its seconds', () => {
  for (const [said, lang, minutes] of [['remind me in 30 minutes to stir', 'en', '30 min'], ['半小时后提醒我关火', 'zh', '30分钟']]) {
    const g = setUp(), seen = new Set();
    g.tools.take({ ...timerRequest(said), lang });
    assert.ok(g.screen.includes(minutes), g.screen);
    const from = g.drawn.length;
    for (let i = 0; i < 29 * 60 - 1; i++) { g.pass(1); seen.add(g.screen); }
    assert.ok(seen.size <= 62 && g.drawn.length - from <= 62, `one picture a minute, and the clock: ${seen.size}`);   // the time of day in words is not in this screen
    g.pass(1); assert.equal(g.time, '1:00');
    g.pass(1); assert.equal(g.time, '0:59');
  }
  const t = setUp(); t.tools.take({ ...timerRequest('set a timer for 30 minutes'), lang: 'en' });
  assert.equal(t.time, '30:00'); t.pass(5); assert.equal(t.time, '29:55');
  const paused = setUp(); paused.tools.take({ ...timerRequest('remind me in 30 minutes'), lang: 'en' }); paused.pass(30); paused.tools.tap(); assert.equal(paused.time, '29:30', 'paused, it says what is left exactly');
});

test('timer: it counts down, pauses, goes on, takes a minute more, and rings', () => {
  const g = setUp();
  g.tools.take(five);
  assert.match(g.screen, /^Pasta/); assert.equal(g.time, '5:00');
  g.pass(10); assert.equal(g.time, '4:50');
  g.tools.tap(); assert.match(g.screen, /paused/); g.pass(60); g.tools.tap(); assert.equal(g.time, '4:50', 'time does not run while it is paused');
  g.tools.up(); assert.equal(g.time, '5:50');
  g.pass(351); assert.match(g.screen, /Time's up/);
  g.tools.tap(); assert.equal(g.tools.open, ''); assert.equal(g.home.length, 1);
  g.pass(5); assert.equal(g.home.length, 1, 'it rings once');
});

test('timer: before the last minute the display changes every five seconds, in it every second', () => {
  const g = setUp();
  g.tools.take(five);
  g.pass(240); assert.equal(g.drawn.length, 1 + 48);
  g.pass(59); assert.equal(g.drawn.length, 1 + 48 + 59);
});

test('timer: it runs on behind other screens, waits for the microphone, and gives back what it covered', () => {
  let free = false;
  const g = setUp({ free: () => free, current: () => 'Q: why\n\nBecause.' });
  g.tools.take(five); g.tools.close();
  assert.match(g.tools.note, /^Pasta: up at \d/);
  g.pass(400); assert.equal(g.drawn.length, 1, 'nothing is drawn over the microphone');
  free = true; g.pass(1); assert.match(g.screen, /Time's up/);
  g.pass(1); g.tools.tap(); assert.equal(g.home.at(-1), 'Q: why\n\nBecause.');
  // the same over an open list: the list comes back
  g.tools.take(five); g.tools.take({ kind: 'list', do: 'start', title: 'List', items: ['a'], lang: 'en' });
  g.pass(301); assert.match(g.screen, /Time's up/); g.pass(1); g.tools.tap(); assert.match(g.screen, /^List/);
});

test('timer: stop and show say so when there is none', () => {
  const g = setUp();
  g.tools.take({ kind: 'timer', do: 'show', lang: 'en' }); assert.match(g.screen, /No timer is running/); assert.equal(g.tools.open, '');
  g.tools.take(five); g.tools.close(); g.tools.take({ kind: 'timer', do: 'stop', lang: 'en' }); assert.match(g.screen, /Pasta: stopped/); assert.equal(g.tools.note, '');
});

test('timer: what is said over the one that rings is for that one, not for another that runs', () => {
  const egg = { kind: 'timer', do: 'start', seconds: 3, label: 'egg', lang: 'en' }, order = (more) => ({ kind: 'timer', lang: 'en', ...more });
  const ring = () => { const g = setUp(); g.tools.take({ ...five, seconds: 2400, label: 'roast' }); g.tools.close(); g.tools.take(egg); g.pass(4); assert.match(g.screen, /Time's up[^]*Egg/); g.tools.away(); return g; };   // holding to talk
  let g = ring(); g.tools.take(order({ do: 'stop' })); assert.match(g.screen, /Egg: stopped/); g.tools.take(order({ do: 'show' })); assert.match(g.screen, /Roast/);
  g = ring(); g.tools.take(order({ do: 'add', seconds: 300 })); assert.match(g.screen, /Egg/); assert.equal(g.time, '5:00');
  g = ring(); g.tools.take(order({ do: 'restart' })); assert.match(g.screen, /Egg/); assert.equal(g.time, '0:03');
  g = ring(); g.tools.take(order({ do: 'stop', name: 'roast' })); assert.match(g.screen, /Roast: stopped/);
  g = ring(); g.pass(120); g.tools.take(order({ do: 'stop' })); assert.match(g.screen, /Roast: stopped/, 'two minutes later it is the one that runs');
});

test('list: swipes move, a tap ticks and goes on, more can be added, and it is still there later', () => {
  const g = setUp();
  g.tools.take({ kind: 'list', do: 'start', title: 'Shopping list', items: ['milk', 'eggs', 'bread'], lang: 'en' });
  g.tools.tap(); assert.match(g.screen, /1\/3[\s\S]*\[x\] milk\n> \[ {2}\] eggs/);
  g.tools.down(); g.tools.down(); g.tools.down(); assert.match(g.screen, /> \[ {2}\] bread/);
  g.tools.close(); assert.equal(g.tools.open, '');
  g.tools.take({ kind: 'list', do: 'add', items: ['jam'], lang: 'en' }); assert.match(g.screen, /1\/4[\s\S]*> \[ {2}\] jam/);
  g.tools.tap(); g.tools.up(); g.tools.tap(); g.tools.up(); g.tools.tap(); assert.match(g.screen, /4\/4 {2}All done!/);
  g.tools.tap(); assert.match(g.screen, /3\/4/, 'a second tap takes the tick away');
});

test('quiz: choose, answer, see the right one, and get a score', () => {
  const g = setUp();
  g.tools.take({ kind: 'quiz', do: 'start', title: 'Planets', questions: readQuiz(QUIZ), lang: 'en' });
  g.tools.down(); g.tools.tap(); assert.match(g.screen, /Right!\nB\. Jupiter/);
  g.tools.down(); g.tools.tap(); g.tools.down(); g.tools.tap(); assert.match(g.screen, /Not quite\. It is:\nA\. Mars/);
  g.tools.tap(); assert.match(g.screen, /Your score: 1\/2[\s\S]*can be wrong[\s\S]*> The missed ones again/);
  g.tools.down(); g.tools.tap(); assert.equal(g.tools.open, ''); assert.equal(g.home.length, 1);
});

test('nothing is open: taps and swipes belong to the page', () => {
  const g = setUp();
  assert.deepEqual([g.tools.tap(), g.tools.up(), g.tools.down(), g.tools.close()], [false, false, false, false]);
  assert.equal(g.tools.take({ kind: 'something new' }), false);
});

test('every screen fits on the display, in each language, with the longest words the computer sends', () => {
  const long = 'a very long line that goes on and on until the computer has cut it off here...', zh = '很长的一行字，一直写下去，写到电脑把它截断为止，所以这里已经很长很长了，还要再长一点点才行，这样才够长';
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const text of [long, zh, 'x'.repeat(80)]) {
    const g = setUp(), mark = '(not from Work IQ)';
    g.tools.take({ ...five, label: text, lang }); g.tools.tap(); g.tools.tap(); g.pass(301); g.tools.tap();
    g.tools.take({ kind: 'list', do: 'start', title: text, items: Array(12).fill(text), mark, lang });
    for (let i = 0; i < 12; i++) g.tools.tap();
    g.tools.take({ kind: 'quiz', do: 'start', title: text, mark, questions: [{ ask: text + text, choices: [text, `${text}2`, `${text}3`], right: 1 }], lang });
    g.tools.tap(); g.tools.tap();
    for (const s of g.drawn) {
      const lines = s.split('\n');
      assert.ok(lines.length <= LINES, `${lines.length} lines:\n${s}`);
      for (const l of lines) assert.ok(pixelsOf(l) <= 560, `${pixelsOf(l)} wide: ${l}`);
      assert.ok(Buffer.byteLength(s) <= 999, s);
    }
  }
});

test('text is broken between words, and cut with "..."', () => {
  assert.deepEqual(wrap('one two three four', 6, 3), ['one two', 'three', 'four']);
  assert.deepEqual(wrap('one two three four', 5.7, 2), ['one two', 'three...']);
  assert.equal(cut('one two three', 6), 'one tw...');
  assert.equal(clock(3725), '1:02:05'); assert.equal(clock(59.2), '1:00');
});

test('a screen without the tools gets the same thing as text', () => {
  assert.match(toolText({ kind: 'timer', do: 'start', seconds: 300, label: 'pasta' }), /Timer 5:00\npasta/);
  assert.match(toolText({ kind: 'list', do: 'start', title: 'List', items: ['a', 'b'] }), /List\n- a\n- b/);
  assert.match(toolText({ kind: 'quiz', title: 'Planets', questions: readQuiz(QUIZ) }), /1\. Which planet[\s\S]*B\. Jupiter/);
});

test('a quiz or a practice talk from before the settings changed, refused while a timer rings over it: it says so afterwards, and nothing breaks', async () => {
  const OLD = 'The settings were changed. Start this again.', soon = () => new Promise((r) => { setTimeout(r, 5); });
  const start = {
    quiz(t) { t.take({ kind: 'quiz', title: 'Planets', about: 'planets', lang: 'en', since: 'old', questions: [{ ask: 'Which?', choices: ['a', 'b'], right: 0 }] }); t.tap(); t.tap(); t.tap(); },
    practice(t) { t.take({ kind: 'practice', do: 'talk', about: 'x', role: 'the boss', lang: 'en', talk: [], since: 'old' }); t.typed('Hello.'); },
  };
  for (const [kind, go] of Object.entries(start)) {
    let on = '', at = 1000, answer = null;
    const t = makeTools({ draw: (x) => { on = x; }, home: (x) => { on = x || 'home'; }, now: () => at, post: () => new Promise((r) => { answer = r; }) });
    t.take({ kind: 'timer', do: 'start', seconds: 60, label: '', lang: 'en' });
    go(t); assert.ok(answer, `${kind} waits for the computer`);
    at += 61000; t.tick(); assert.ok(t.rings, 'the timer covers it');
    answer({ over: OLD }); await soon(); assert.ok(t.rings, 'and goes on ringing');
    at += 700; t.tap(); assert.equal(t.open, kind); assert.match(on.replace(/\s+/g, ' '), /settings were changed/, kind);
  }
});

test('timer: "remove two minutes from the pasta timer" takes time off it and does not stop it', () => {
  const less = (seconds, which = {}) => ({ kind: 'timer', do: 'add', seconds: -seconds, ...which });
  for (const [said, want] of [['Remove two minutes from the pasta timer', less(120, { name: 'pasta' })], ['delete one minute from the egg timer', less(60, { name: 'egg' })],
    ['clear 5 minutes from the timer', less(300)], ['Take two minutes off the pasta timer, please', less(120, { name: 'pasta' })], ['take a minute off of the timer', less(60)],
    ['从意面计时器减掉两分钟', less(120, { name: '意面' })], ['把计时器减少一分钟', less(60)], ['從計時器去掉兩分鐘', less(120)],
    ['remove the two minute timer', { kind: 'timer', do: 'stop', length: 120 }], ['delete the pasta timer', { kind: 'timer', do: 'stop', name: 'pasta' }], ['删掉两分钟的计时器', { kind: 'timer', do: 'stop', length: 120 }]]) assert.deepEqual(toolRequest(said), want, said);
  const g = setUp(), say = (said) => { g.tools.away(); g.tools.take({ ...toolRequest(said), lang: 'en' }); };
  g.tools.take(five); say('remove two minutes from the pasta timer'); assert.equal(g.time, '3:00');
  say('take five minutes off the pasta timer'); assert.equal(g.time, '0:00', 'never below zero'); g.pass(1); assert.match(g.screen, /Time's up/); assert.doesNotMatch(g.screen, / ago/, 'it has only just rung');
});

test('timer: more time for one that rings, or the same again, though the question has taken it off the display', () => {
  const rings = () => { const g = setUp(); g.tools.take({ ...five, seconds: 60 }); g.pass(65); assert.ok(g.tools.rings); g.say = (said) => { g.tools.away(); g.tools.take({ ...toolRequest(said), lang: 'en' }); }; return g; };
  let g = rings(); g.say('add 2 minutes to the pasta timer'); assert.equal(g.time, '2:00');
  g = rings(); g.say('restart the timer'); assert.equal(g.time, '1:00');
  g = rings(); g.say('add 2 minutes to the egg timer'); assert.match(g.screen, /No timer is running/);
  g = rings(); g.tools.away(); g.pass(121); g.say('add 2 minutes'); assert.match(g.screen, /No timer is running/, 'too long ago');
  g = rings(); g.say('show the timer'); g.say('add 2 minutes'); assert.match(g.screen, /No timer is running/, 'only the first thing asked after it');
});

test('"make it ten" changes what was just started, and "undo" puts it back, a timer and a line on a list', () => {
  const g = setUp();
  const say = (said) => {
    g.pass(1);                                                          // which tool did something last goes by the clock
    g.tools.away();
    const got = meaning(said, { about: g.tools.about, has: g.tools.has, last: null, apps: [], calendar: false });
    g.tools.take({ ...(got.tool ?? toolRequest(got.say)), lang: 'en' });
  };
  g.tools.take(five);
  say('make it ten minutes'); assert.match(g.time, /^(10:00|9:5)/);
  say('undo'); assert.match(g.time, /^(5:00|4:5)/);
  say('undo'); assert.match(g.time, /^(10:00|9:5)/, 'once more puts it forward again');
  g.tools.take({ kind: 'list', do: 'start', title: 'Shopping list', items: ['milk', 'eggs'], lang: 'en' });
  say('chuck some bread on there'); assert.match(g.screen, /bread/);
  say('undo'); assert.doesNotMatch(g.screen, /\] bread/); assert.match(g.screen, /\] eggs/);
});

test('a long name gives way, never the fact: that a timer is paused and at what, on the first screen and in the list', () => {
  const long = "grandmother's slow beef stew in the oven with all the vegetables";
  const g = setUp();
  g.tools.take({ ...five, label: long });
  g.tools.tap(); g.tools.away();
  assert.match(g.tools.note, /\.\.\.: paused at 5:00$/);
  g.tools.take({ kind: 'timer', do: 'start', seconds: 600, label: 'tea', lang: 'en' });
  g.tools.take({ kind: 'timer', do: 'show', lang: 'en' });
  assert.match(g.screen.split('\n').find((l) => l.includes('5:00')), /\.\.\.  \(paused\)$/);
});

test('timer: a list in words that does not hold them all says how many more there are', () => {
  const g = setUp();
  g.tools.take({ kind: 'timer', do: 'start', timers: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ seconds: n * 60, label: '' })), lang: 'en' });
  assert.match(g.screen, /and 2 more/);
  assert.ok(g.screen.split('\n').length <= LINES);
});

test('a reminder is still called one while it is paused', () => {
  const g = setUp();
  g.tools.take({ kind: 'timer', do: 'start', seconds: 600, label: '', at: g.t + 600000, lang: 'en' });
  g.tools.take({ kind: 'timer', do: 'pause', lang: 'en' });
  assert.match(g.screen, /^Reminder  \(paused\)/);
});

test('focus: a pause keeps the round in sight; breathing: no "last breath" before the first one', () => {
  const g = setUp();
  g.tools.take({ kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'en' });
  g.tools.tap();
  assert.match(g.screen, /^Focus, paused\nRound 1\n/);
  const b = setUp();
  b.tools.take({ kind: 'breathe', do: 'start', pattern: [4, 0, 6, 0], breaths: 1, lang: 'en' });
  assert.doesNotMatch(b.screen, /Last breath/);
  b.t += 5000; b.tools.tap();                  // paused, which draws it again
  assert.match(b.screen, /^Last breath/);
});

test('"forget everything" leaves the display alone unless the screen of that tool is up, for every tool', async () => {
  const dir = new URL('../glasses/', import.meta.url), looked = [];
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    if (!/export default \{[^{}]*\bkind\b/.test(fs.readFileSync(new URL(name, dir), 'utf8'))) continue;     // a tool, not a page script
    const tool = (await import(new URL(name, dir))).default;
    if (!tool?.kind || !tool.create) continue;
    const moved = [], more = new Proxy({ now: Date.now, isOpen: () => false }, { get: (o, k) => o[k] ?? ((...a) => { if (['open', 'leave', 'tell', 'takeOver', 'redraw'].includes(k)) moved.push(k); return undefined; }) });
    tool.create(more).forget?.();
    assert.deepEqual(moved, [], `${name}: forget() moved the display`); looked.push(tool.kind);
  }
  assert.ok(looked.length > 15 && looked.includes('counter') && looked.includes('stopwatch') && looked.includes('captions'), looked.join(' '));
});

test('a tap or a double tap right as a screen comes by itself is not for that screen', async () => {
  const { makeTools } = await import('../glasses/index.js');
  let t = 1e6;
  const tools = makeTools({ draw() {}, post: async () => ({}), now: () => t, free: () => true });
  tools.behind({ kind: 'timer', do: 'start', seconds: 30, label: 'egg', lang: 'en' });
  t += 31000; tools.tick();
  assert.ok(tools.rings, 'the timer took the display');
  t += 50; assert.equal(tools.tap(), true); assert.ok(tools.rings, 'a tap 50 ms later does not stop it');
  tools.close(); assert.ok(tools.rings, 'nor does a double tap put it away');
  t += 1000; tools.tap(); assert.ok(!tools.rings, 'a tap a second later does');
});

test('a double tap that was meant for the screen before does not put away what came up by itself: a reminder, an app\'s reminder, the end of a rest', async () => {
  const soon = () => new Promise((r) => { setImmediate(r); });
  const setUpWith = (more) => { const g = setUp({ get: async () => ({}), post: async () => ({}), current: () => 'An answer.', ...more }); g.go = async (s) => { for (let i = 0; i < s; i++) { g.pass(1); await soon(); await soon(); } }; g.ms = (n) => { g.t += n; }; return g; };
  /** Too early: nothing happens. Later: it is put away. */
  const both = (g, there) => { g.ms(200); g.tools.close(); assert.match(g.screen, there); assert.notEqual(g.tools.open, '', 'still there'); g.ms(200); g.tools.tap(); assert.notEqual(g.tools.open, ''); g.ms(300); g.tools.close(); assert.equal(g.tools.open, '', 'a moment later it closes'); };
  const sent = [], due = [{ id: 'r', at: 1_000_000, label: 'Call Ann', lang: 'en' }];
  const kept = setUpWith({ get: async (n) => (n === 'reminders-due' ? { due } : {}), post: async (n) => { sent.push(n); return {}; } });
  while (!/Call Ann/.test(kept.screen ?? '')) await kept.go(1); kept.ms(200); kept.tools.close(); await soon(); assert.deepEqual(sent, [], 'not yet counted as seen'); kept.ms(500); kept.tools.close(); await soon(); assert.deepEqual(sent, ['reminders-seen']);
  // the same while the answer to another reminder is still on the display
  const over = setUpWith({ get: async (n) => (n === 'reminders-due' ? { due } : {}), post: async (n) => { sent.push(n); return { ok: true }; } });
  over.tools.take({ kind: 'reminders', do: 'set', id: 'n', text: 'Monday\nCall Bob', lang: 'en' }); over.ms(1000); over.tools.tap(); await soon(); await soon(); assert.match(over.screen, /Reminder set/); while (!/Call Ann/.test(over.screen)) await over.go(1); both(over, /Call Ann/);
  let asked = 0; const app = setUpWith({ get: async (n) => (n === 'app-reminders' && !asked++ ? { reminders: [{ id: 'a', in: 2000 }] } : {}), post: async (n) => (n === 'app-due' ? { name: 'Water', text: 'Drink a glass', lang: 'en' } : {}) });
  while (!/Drink/.test(app.screen ?? '')) await app.go(1); both(app, /Drink a glass/);
  const focus = setUpWith(); focus.tools.take({ kind: 'focus', do: 'start', work: 1, rest: 1, lang: 'en' }); focus.tools.close(); while (!/time to rest/i.test(focus.screen)) await focus.go(1); both(focus, /time to rest/i);
  while (!/The rest is over/.test(focus.screen)) await focus.go(1); focus.ms(200); focus.tools.close(); assert.equal(focus.tools.open, 'focus'); focus.tools.away(); assert.match(focus.tools.note, /The rest is over/, 'the session is still there');
});

test('a timer that rang only for a blink before a hold or a question covered it rings again; what is said right then is about it', () => {
  const say = (more) => ({ kind: 'timer', lang: 'en', ...more });
  /** The egg timer is up and covered 0.12 s later; the roast runs on. */
  const blink = (wait = 120) => { const g = setUp({ free: () => g.free }); g.free = true; g.tools.take({ ...five, seconds: 2400, label: 'roast' }); g.tools.close(); g.tools.take({ ...five, seconds: 3, label: 'egg' }); while (!g.tools.rings) g.pass(1); g.t += wait; g.tools.away(); g.free = false; g.pass(5); assert.ok(!g.tools.rings); return g; };
  let g = blink(); g.free = true; g.pass(1); assert.ok(g.tools.rings, 'free again: it rings'); assert.match(g.screen, /Egg/); g.pass(1); g.tools.tap(); g.pass(5); assert.ok(!g.tools.rings);
  g.tools.take(say({ do: 'stop' })); assert.match(g.screen, /Roast: stopped/, 'stopped by hand, it is not meant any more');
  g = blink(700); g.free = true; g.pass(5); assert.ok(!g.tools.rings, 'one that could be seen does not come back');
  for (const which of [{}, { name: 'egg' }]) {
    g = blink(); g.tools.take(say({ do: 'stop', ...which })); assert.match(g.screen, /Egg: stopped/); g.free = true; g.pass(5); assert.ok(!g.tools.rings, 'stopped is stopped'); assert.match(g.tools.note, /^Roast/);
    g = blink(); g.tools.take(say({ do: 'add', seconds: 120, ...which })); assert.match(g.screen, /Egg/); assert.equal(g.time, '2:00'); assert.equal(g.tools.timers.length, 2, 'there once'); g.free = true; g.pass(119); assert.ok(!g.tools.rings); g.pass(2); assert.ok(g.tools.rings);
    g = blink(); g.tools.take(say({ do: 'restart', ...which })); assert.match(g.screen, /Egg/); assert.equal(g.time, '0:03'); assert.equal(g.tools.timers.length, 2);
  }
  g = blink(); g.tools.take(say({ do: 'set', seconds: 60 })); assert.match(g.screen, /Egg/); assert.equal(g.tools.timers.length, 2);
  g = blink(); g.tools.take(say({ do: 'add', seconds: 60, name: 'roast' })); assert.match(g.screen, /Roast/); g.free = true; g.pass(1); assert.match(g.screen, /Time's up[^]*Egg/, 'the other one was meant, and this one still rings');
});

test('a timer that is up while a slow answer is worked out has one short line for the page, until it rings', async () => {
  const start = (lang, label, more) => ({ kind: 'timer', do: 'start', seconds: 3, label, lang, ...more });
  for (const [lang, says] of [['en', /^Time is up: Pasta$/], ['zh', /^时间到：Pasta$/], ['zh-Hant', /^時間到：Pasta$/]]) {
    let free = false; const g = setUp({ free: () => free }); assert.equal(g.tools.dueNow, '');
    g.tools.take(start(lang, 'pasta')); g.tools.close(); g.pass(2); assert.equal(g.tools.dueNow, ''); g.pass(2); assert.match(g.tools.dueNow, says);
    free = true; g.pass(1); assert.ok(g.tools.rings); assert.equal(g.tools.dueNow, '', 'it rings: nothing waits'); g.pass(1); g.tools.tap(); assert.equal(g.tools.dueNow, '');
  }
  const g = setUp({ free: () => false }); g.tools.take(start('en', 'the very large potato gratin with all of that cheese on it')); g.tools.close(); g.pass(4); assert.ok(g.tools.dueNow.endsWith('...') && widthOf(g.tools.dueNow) <= LINE_WIDTH);
  // a saved reminder waits as well, and is not said here
  const kept = setUp({ free: () => false, get: async (n) => (n === 'reminders-due' ? { due: [{ id: 'r', at: 1, label: 'Call Ann', lang: 'en' }] } : {}), post: async () => ({}) }); kept.pass(2); await new Promise((r) => { setTimeout(r, 5); }); kept.pass(1); assert.equal(kept.tools.dueNow, '');
});

test('a timer without a name is told by its length in minutes when it is stopped, taken off or brought back: "10:00 timer" reads like ten o\'clock', () => {
  for (const [lang, name] of [['en', '10 min timer'], ['zh', '10分钟计时'], ['zh-Hant', '10分鐘計時']]) {
    const g = setUp(), start = { kind: 'timer', do: 'start', seconds: 600, label: '', lang }, has = () => { assert.ok(g.screen.includes(name), g.screen); assert.doesNotMatch(g.screen, /10:00 /); };
    g.tools.take(start); g.pass(5); g.tools.take({ kind: 'timer', do: 'stop', lang }); has();
    g.tools.take({ kind: 'timer', do: 'undo', lang }); has();
    g.pass(10); g.tools.tap(); g.tools.close(); has();                                                 // paused, then taken off by hand
    const rung = setUp(); rung.tools.take({ ...start, seconds: 600 }); rung.pass(601); assert.ok(rung.tools.rings); rung.tools.take({ kind: 'timer', do: 'stop', lang }); assert.ok(rung.screen.includes(name), rung.screen);
  }
  const g = setUp(); g.tools.take({ kind: 'timer', do: 'start', seconds: 600, label: 'pasta', lang: 'en' }); g.tools.take({ kind: 'timer', do: 'stop', lang: 'en' }); assert.match(g.screen, /^Pasta: stopped\./);
});

test('the computer\'s page speaks for itself alone when it has no timer or no list: one may be on the glasses', () => {
  for (const [lang, timer, list] of [['en', /^No timer on this page\.\nFor one on your glasses, ask there\.$/, /^No list on this page\.\nFor one on your glasses, ask there\.$/], ['zh', /^这个页面上没有计时。\n眼镜上的/, /^这个页面上没有清单。\n眼镜上的/], ['zh-Hant', /^這個頁面上沒有計時。\n眼鏡上的/, /^這個頁面上沒有清單。\n眼鏡上的/]]) for (const [kind, says] of [['timer', timer], ['list', list]]) {
    const computer = setUp({ voice: () => false }), glasses = setUp({ voice: () => true });
    for (const g of [computer, glasses]) g.tools.take({ kind, do: 'show', lang });
    assert.match(computer.screen, says); for (const line of computer.screen.split('\n')) assert.ok(widthOf(line) <= LINE_WIDTH, line);
    assert.match(glasses.screen, /No timer is running|There is no list yet|现在没有计时|还没有清单|現在沒有計時|還沒有清單/);
  }
  const g = setUp({ voice: () => false }); g.tools.take({ kind: 'timer', do: 'stop', lang: 'en' }); assert.match(g.screen, /^No timer on this page/);
});

test('a timer that lost the display to a late answer rings again, and the ones after it ring too', async () => {
  const soon = () => new Promise((r) => { setTimeout(r, 5); }), two = { kind: 'timer', do: 'start', lang: 'en', timers: [{ seconds: 5, label: 'pasta' }, { seconds: 30, label: 'eggs' }] };
  // "Send what your app holds?" was answered with a tap, and the answer comes while the timer rings: it waits behind it
  let done; let g = setUp({ post: (n, b) => (n === 'sight-send' && b.send ? new Promise((r) => { done = r; }) : Promise.resolve({})) });
  g.tools.take(two); g.tools.close(); g.tools.take({ kind: 'sight', ticket: 'x', ask: 'Send 3 lines?', lang: 'en' }); g.t += 1000; g.tools.tap(); await soon(); g.pass(6); assert.ok(g.tools.rings);
  done({ reply: 'Three glasses.' }); await soon(); assert.match(g.screen, /Time's up[^]*Pasta/, 'the ring stays'); g.tools.tap(); assert.match(g.screen, /Three glasses/, 'and the answer is there after it'); g.pass(1); g.tools.close(); g.pass(25); assert.match(g.screen, /Time's up[^]*Eggs/);
  // "Set this reminder?" was answered on the computer meanwhile
  g = setUp({ post: async () => ({}) }); g.tools.take(two); g.tools.close(); g.tools.take({ kind: 'reminders', do: 'set', id: 'q', text: 'Monday\nCall Ann', lang: 'en' }); g.pass(6); assert.ok(g.tools.rings);
  g.tools.answeredElsewhere({ kind: 'reminders', id: 'q' }); assert.ok(g.tools.rings, 'the ring stays'); g.pass(1); g.tools.tap(); assert.equal(g.tools.open, ''); g.pass(25); assert.match(g.screen, /Time's up[^]*Eggs/);
  // whatever else comes over it without asking
  g = setUp(); g.tools.take(two); g.tools.close(); g.pass(5); assert.ok(g.tools.rings); g.tools.take({ kind: 'list', do: 'start', title: 'List', items: ['a'], lang: 'en' }); assert.match(g.screen, /^List/);
  g.pass(1); assert.match(g.screen, /Time's up[^]*Pasta/); g.pass(1); g.tools.tap(); assert.match(g.screen, /^List/); g.pass(30); assert.match(g.screen, /Time's up[^]*Eggs/);
});

test('a picture the person has just chosen closes at once', async () => {
  const g = setUp({ get: () => new Promise(() => {}), post: async () => ({}) });
  g.tools.take({ kind: 'photo', do: 'send', file: {} }); assert.equal(g.tools.open, 'photo'); g.t += 100; g.tools.close(); assert.equal(g.tools.open, '');
});

test('timer: a paused one removed with a double tap can be brought back with a tap, for five seconds', () => {
  for (const bring of [true, false]) {
    const g = setUp();
    g.tools.take(five); g.tools.tap(); g.tools.close();
    assert.match(g.screen, /Removed: Pasta[\s\S]*Tap: bring back/i);
    if (bring) { g.pass(1); g.tools.tap(); assert.match(g.screen, /paused/); assert.equal(g.tools.open, 'timer'); }
    else { g.pass(6); assert.equal(g.tools.open, ''); assert.equal(g.tools.note, ''); }
  }
});

test('timer: after one was removed with a double tap, the next ones ring until they are put away', () => {
  const g = setUp();
  g.tools.take({ ...five, label: 'Tea' }); g.tools.take({ ...five, seconds: 600, label: 'Rice' }); g.tools.take(five);
  g.tools.tap(); g.tools.tap(); g.tools.close(); assert.match(g.screen, /Removed: Pasta/);   // open it, pause it, away with it
  g.tools.close(); assert.equal(g.tools.open, '');
  for (const name of [/Tea/, /Rice/]) {
    g.pass(301); assert.ok(g.tools.rings, `${name} rings`); assert.match(g.screen, name);
    g.pass(10); assert.ok(g.tools.rings, `${name} still rings ten seconds later`); assert.match(g.screen, name);
    g.tools.tap(); assert.ok(!g.tools.rings);
  }
});
