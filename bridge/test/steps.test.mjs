// "Walk me through it" (features/steps.mjs, glasses/steps.js), several timers by name (features/timers.mjs,
// glasses/timer.js), the focus session and the breathing exercise: what is asked for, what the
// display shows, and that the steps arrive while the model still writes.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { stepsRequest, duringSteps, readSteps, timeIn, aboutStep, STEPS_RULES } from '../features/steps.mjs';
import { lengthOfTime } from '../features/said.mjs';
import { timerRequest } from '../features/timers.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { DEFAULT_SYSTEM } from '../settings.mjs';
import { makeTools } from '../glasses/index.js';
import { bigDigits, hill, mirror } from '../glasses/blocks.js';
import { clock, LINES, LINE_WIDTH, pixelsOf } from '../glasses/text.js';

// ---- what is asked for ------------------------------------------------------------------
const make = (topic, urgent = false) => ({ kind: 'steps', do: 'make', topic, urgent });
const focus = (work, rest) => ({ kind: 'focus', do: 'start', work, rest });
const breaths = (pattern, n) => ({ kind: 'breathe', do: 'start', pattern, breaths: n });
test('a request for steps, a focus session or a breathing exercise is recognised, in English and Chinese', () => {
  for (const [said, want] of [
    ['Walk me through changing a tyre.', make('Changing a tyre')], ['Can you walk me through how to change a tire?', make('Change a tire')], ['How do I make pancakes, step by step?', make('Make pancakes')],
    ['Step by step, how do I reset my router?', make('Reset my router')], ['Give me step-by-step instructions for making tea', make('Making tea')], ['walk me through a pancake recipe', make('A pancake recipe')],
    ['walk me through CPR', make('CPR', true)], ['一步一步教我换轮胎', make('换轮胎')], ['怎麼換輪胎，一步一步教我', make('換輪胎')], ['手把手教我打领带', make('打领带')],
    ['next step', { kind: 'steps', do: 'go', by: 1 }], ['go to step four', { kind: 'steps', do: 'go', to: 4 }], ['back to the steps', { kind: 'steps', do: 'show' }], ['第三步', { kind: 'steps', do: 'go', to: 3 }],
    ['Start a focus session.', focus(25, 5)], ['Start a 50 minute focus session with 10 minute breaks', focus(50, 10)], ['focus for 45 minutes', focus(45, 10)], ['开始一个番茄钟', focus(25, 5)], ['专注五十分钟', focus(50, 10)],
    ['stop the focus session', { kind: 'focus', do: 'stop' }], ['how much time is left in my focus session', { kind: 'focus', do: 'show' }],
    ['guide me through a breathing exercise', breaths([4, 0, 6, 0], 12)], ['box breathing', breaths([4, 4, 4, 4], 8)], ['Bugs breathing.', breaths([4, 4, 4, 4], 8)], ['start at one minute breathing exercise', breaths([4, 0, 6, 0], 6)], ['带我做一个呼吸练习', breaths([4, 0, 6, 0], 12)],
  ]) assert.deepEqual(stepsRequest(said), want, said);
});

test('an ordinary question that only sounds like it stays a question', () => {
  for (const said of ['walk me through it', 'Walk me through the French Revolution', 'walk me through everything you know', 'walk me through marketing', 'walk me through the results', 'How do I make pancakes?',
    'How does photosynthesis work step by step?', 'what is a step by step guide', 'what does step by step mean', 'solve 3x plus 5 equals 20 step by step', "what's the next step in my career", 'what is box breathing', 'how are bugs breathing', 'bugs breathing underwater',
    "I can't breathe", 'help me breathe', 'how do I focus better', 'what is a pomodoro', 'focus on the second question', 'is a breathing exercise good for you', '什么是番茄钟', '怎么换轮胎', '下一步该怎么办',
    '深呼吸', '呼吸困难怎么办', '一步一步是什么意思', '我们一步一步走到海边', '', '  ']) assert.equal(stepsRequest(said), null, said);
});

const T = (does, more = {}) => ({ kind: 'timer', do: does, ...more });
test('timers by name: started, asked about, paused, stopped and given more time', () => {
  for (const [said, want] of [
    ['set a timer for 5 minutes for the eggs', T('start', { seconds: 300, label: 'eggs' })], ['start a 10 minute pasta timer', T('start', { seconds: 600, label: 'pasta' })], ['Set a timer for 4 minutes from the pasta', T('start', { seconds: 240, label: 'pasta' })], ['Timer, five minutes.', T('start', { seconds: 300, label: '' })],
    ['set a timer for five minutes for eggs and ten minutes for pasta', T('start', { timers: [{ seconds: 300, label: 'eggs' }, { seconds: 600, label: 'pasta' }] })],
    ['set timers for 5 and 10 minutes', T('start', { timers: [{ seconds: 300, label: '' }, { seconds: 600, label: '' }] })], ['set a timer for one hour and twenty minutes', T('start', { seconds: 4800, label: '' })],
    ['stop the pasta timer', T('stop', { name: 'pasta' })], ['stop the five minute timer', T('stop', { length: 300 })], ['cancel all my timers', T('stop', { all: true })], ['pause the timer', T('pause')],
    ['add two minutes to the pasta timer', T('add', { seconds: 120, name: 'pasta' })], ['give the pasta timer two more minutes', T('add', { seconds: 120, name: 'pasta' })], ['how long is left on the egg timer', T('show', { name: 'egg' })], ['show my timers', T('show')],
    ['設一個五分鐘的煮麵計時器', T('start', { seconds: 300, label: '煮麵' })], ['煮面计时五分钟', T('start', { seconds: 300, label: '煮面' })], ['把煮面的计时器关掉', T('stop', { name: '煮面' })], ['停止所有计时器', T('stop', { all: true })],
    ['再加两分钟', T('add', { seconds: 120 })], ['煮面计时器还剩多久', T('show', { name: '煮面' })], ['设两个计时器，五分钟煮蛋，十分钟煮面', T('start', { timers: [{ seconds: 300, label: '煮蛋' }, { seconds: 600, label: '煮面' }] })],
  ]) assert.deepEqual(timerRequest(said), want, said);
  for (const said of ['how long is an egg timer', 'how do I stop the timer on my oven', 'stop the timer app from crashing', 'add 5 minutes to 10:30', 'tell me about 5 minutes of fame', 'what is a timer', '计时器怎么用', '什么是计时器', '加班两小时有多少钱']) assert.equal(timerRequest(said), null, said);
});

test('while a step is on the display, short words move, and anything else is a question about it', async () => {
  for (const [said, want] of [['Next.', { do: 'go', by: 1 }], ["I'm done", { do: 'go', by: 1 }], ['go back', { do: 'go', by: -1 }], ['repeat that', { do: 'show' }], ['the last step', { do: 'go', to: 'last' }], ['what do I need', { do: 'go', to: 0 }],
    ['start the timer', { do: 'timer' }], ['好了', { do: 'go', by: 1 }], ['How hot should the pan be?', { do: 'ask' }], ['is it done when it is brown', { do: 'ask' }]]) assert.deepEqual(duringSteps(said), want, said);
  const about = { kind: 'steps', title: 'Pancakes', steps: ['Mix.', 'Cook.'], at: 2 };
  const wants = async (text, ctx) => (await featureFor(text, ctx))?.asked ?? null;
  assert.deepEqual(await wants('set a timer for two minutes', { about }), T('start', { seconds: 120, label: '' }), 'a timer is still a timer');
  assert.deepEqual(await wants('how hot should the pan be', { about }), { do: 'ask' });
  assert.equal(await wants('how hot should the pan be', { about: null }), null, 'without a step it is an ordinary question');
  assert.equal(await wants('when is my next meeting', { about, cfg: { workIq: {} } }), null, 'with Work IQ on, a question about work is looked up as always');
});

test('a reminder is a timer in whatever order it is said, and a time of day is answered in plain words', async () => {
  for (const [said, seconds, label] of [['提醒我十分钟后关火', 600, '关火'], ['提醒我十分鐘後關火', 600, '關火'], ['十分钟后提醒我关火', 600, '关火'], ['提醒我十分钟后给妈妈打电话', 600, '给妈妈打电话'], ['二十分钟后叫醒我', 1200, ''],
    ['In ten minutes, remind me to turn off the oven', 600, 'turn off the oven'], ['Wake me up in 20 minutes', 1200, 'Wake up'], ['定时十分钟', 600, ''], ['设个闹钟，十分钟', 600, ''], ['Pasta timer eight minutes', 480, 'Pasta']]) assert.deepEqual(timerRequest(said), T('start', { seconds, label, ...(/remind|提醒/i.test(said) ? { remind: true } : {}) }), said);
  const basics = FEATURES.find((f) => f.name === 'basics');
  const C = (h, m, half, label, day = '') => T('clock', { h, m, half, day, label });
  for (const [said, want, zh] of [['Set an alarm for 7 am', 'alarm'], ['設一個七點的鬧鐘', 'alarm', true], ['wake me up at half past seven', 'wake'], ['明天早上七点叫醒我', 'wake', true]]) {
    assert.deepEqual(timerRequest(said), T(want), said);
    const got = await basics.run(basics.match(said), { zh, text: said }); assert.equal(got.tool, undefined); assert.match(got.reply, zh ? /没有声音/ : /make no sound/);
  }
  for (const [said, want] of [['Remind me at five to call Ann', C(5, 0, '', 'call Ann')], ['remind me to call Ann at 5 pm', C(5, 0, 'pm', 'call Ann')]]) {
    assert.deepEqual(timerRequest(said), want, said);
    const got = await basics.run(basics.match(said), { text: said, zone: 'UTC' }); if (got.tool) assert.ok(got.tool.at > Date.now() && got.tool.seconds <= 24 * 3600);    // "at five" said in the evening is tomorrow's else assert.match(got.reply, /too far ahead|AM or/);
  }
  for (const said of ['in 20 minutes what can I cook', 'remind me what happened at 5 pm', 'How long is a pasta timer eight minutes', 'I sleep in 20 minutes', 'why does the egg timer say 5 minutes', '他叫我十分钟后来', '三点提醒了我什么']) assert.equal(timerRequest(said), null, said);
  // a verb before "timer" is not its name, and the time cannot be set or made less this way
  for (const verb of ['Increase the timer to', 'Reduce the timer', 'Decrease timer', 'Shorten timer', 'Lower the timer', 'Change timer', 'Adjust pasta timer', 'Snooze timer', 'Skip timer', 'Advance timer', 'Continue timer', 'Turn timer', 'Get timer', 'Move timer', 'Boil the timer']) assert.equal(timerRequest(`${verb} five minutes`), null, verb);
  for (const [said, more] of [['Increase timer five minutes', {}], ['increase the timer by five minutes', {}], ['Increase pasta timer five minutes', { name: 'pasta' }], ['Lengthen the pasta timer by five minutes', { name: 'pasta' }], ['Prolong the timer five minutes', {}]]) assert.deepEqual(timerRequest(said), T('add', { seconds: 300, ...more }), said);
  // only the unit was left out: not a time of day
  for (const said of ['Set a timer for 5', 'Set a timer for ten', 'start a timer for one', 'set a timer for 45', 'set a timer for twenty', 'set a timer to 5']) assert.equal(timerRequest(said), null, said);
  for (const [said, want] of [['Set a timer for 5 pm', C(5, 0, 'pm', '')], ["set a timer for ten o'clock", C(10, 0, '', '')], ['set a timer for half past five', C(5, 30, '', '')], ['set a timer for noon', C(12, 0, 'exact', '')], ['set a timer for 7:30', C(7, 30, '', '')], ['Set an alarm for 5', T('alarm')], ['set an alarm for ten', T('alarm')]]) assert.deepEqual(timerRequest(said), want, said);
  // 一点 is also "a bit", 三点 "three points", and a question about a time is not a request
  for (const said of ['提醒我一点事情', '提醒我一點事情', '提醒我一点小事', '提醒我一点', '一点叫我生气的事', '十点叫我起床的人是谁', '七点叫我的人是誰', '一点提醒我都没有', '提醒我三点注意事项', '提醒我两点建议', '提醒我一点一滴']) assert.equal(timerRequest(said), null, said);
  for (const [said, want] of [['提醒我一点钟开会', C(1, 0, '', '开会')], ['提醒我下午一点开会', C(1, 0, 'pm', '开会')], ['提醒我一点开会', C(1, 0, '', '开会')], ['提醒我一點開會', C(1, 0, '', '開會')], ['提醒我一点半吃药', C(1, 30, '', '吃药')], ['提醒我在一点打电话', C(1, 0, '', '打电话')], ['一点提醒我关火', C(1, 0, '', '关火')],
    ['一点叫我起床', T('wake')], ['提醒我十一点睡觉', C(11, 0, '', '睡觉')], ['叫我七点起床', T('wake')], ['三点提醒我给妈妈打电话', C(3, 0, '', '给妈妈打电话')], ['七点提醒我拿我的药', C(7, 0, '', '拿我的药')]]) assert.deepEqual(timerRequest(said), want, said);
  for (const [said, more] of [['forget the timer', {}], ['forget my pasta timer', { name: 'pasta' }], ['忘掉计时器', {}], ['忘掉煮面的计时器', { name: '煮面' }], ['忘了那个计时器', {}]]) assert.deepEqual(timerRequest(said), T('stop', more), said);
  for (const said of ['忘了设计时器', 'forget what I said about the timer', '忘掉关于计时器']) assert.equal(timerRequest(said), null, said);
});

// ---- what the model writes ---------------------------------------------------------------
test("the steps come out of a model's reply however it marks them", () => {
  const texts = (s) => readSteps(s).steps.map((x) => x.text);
  assert.deepEqual(readSteps('NEED: flour, 2 eggs, milk\n1. Mix.\n2. Cook 3 minutes.'), { need: ['flour', '2 eggs', 'milk'], steps: [{ text: 'Mix.', seconds: 0 }, { text: 'Cook 3 minutes.', seconds: 180 }], more: false });
  const messy = readSteps('Here is how:\n\n**Ingredients:**\n1. 2 cups flour\n2. 1 egg\n\n**Instructions:**\n1. **Mix**: Combine them.\n2. **Cook**\n   - Heat the pan\n   - Cook for 2-3 minutes\n\nEnjoy!');
  assert.deepEqual([messy.need, messy.steps.map((x) => x.text)], [['2 cups flour', '1 egg'], ['Mix: Combine them.', 'Cook: Heat the pan. Cook for 2-3 minutes']]);
  assert.deepEqual(texts('### Step 1: Park safely\nPull over.\n\n### Step 2: Loosen the nuts\nTurn left.'), ['Park safely: Pull over.', 'Loosen the nuts: Turn left.']);
  assert.deepEqual(readSteps('需要：面粉、鸡蛋\n第一步：混合。\n第二步：煎3分钟。'), { need: ['面粉', '鸡蛋'], steps: [{ text: '混合。', seconds: 0 }, { text: '煎3分钟。', seconds: 180 }], more: false });
  assert.deepEqual(texts('- Fill the kettle\n- Boil it'), ['Fill the kettle', 'Boil it']);
  // what a 1.5B model really wrote: NEED again in every step, or as the first step
  assert.deepEqual(readSteps('1. NEED: flour, milk. Mix them.\n2. NEED: butter. Melt it.\n3. NEED: heat'), { need: ['flour', 'milk', 'butter', 'heat'], steps: [{ text: 'Mix them.', seconds: 0 }, { text: 'Melt it.', seconds: 0 }], more: false });
  assert.deepEqual(readSteps('1. 需要大米、水和电。\n2. 洗米。\n3. 煮15分钟。'), { need: ['大米', '水和电'], steps: [{ text: '洗米。', seconds: 0 }, { text: '煮15分钟。', seconds: 900 }], more: false });
  assert.deepEqual(readSteps('NEED: none\n1. Sit.\n2. Stand.').need, []);
  // a step's text after an empty line is still the step: amounts, waits and warnings are in it
  assert.deepEqual(texts('1. **Get ready:**\n\n   Get a kettle and descaler.\n\n2. **Fill and soak:**\n\n   Fill it half and wait 20 minutes.\n\n3. Rinse it three times.\n\nWarning: do not drink the first boil.'),
    ['Get ready: Get a kettle and descaler.', 'Fill and soak: Fill it half and wait 20 minutes.', 'Rinse it three times. Warning: do not drink the first boil.']);
  assert.deepEqual(texts('1. Weigh:\n\n- 200 g flour\n- 100 g sugar\n\n2. Mix.'), ['Weigh: 200 g flour. 100 g sugar', 'Mix.']);
  assert.deepEqual(texts('**第一步：准备**\n\n拔掉电源。\n\n**第二步：清洗**\n\n用温水洗。'), ['准备，拔掉电源。', '清洗，用温水洗。']);
  assert.deepEqual(texts('### Step 1: Prepare the area\n\nPut newspaper down.\n\n### Step 2: Paint\n\nBrush it on.'), ['Prepare the area: Put newspaper down.', 'Paint: Brush it on.']);
  // the model's goodbye after the last step is no part of it
  for (const bye of ['Enjoy!', 'I hope this helps!', 'That is it, you are done.', 'Let me know if you have questions.', '祝你好运！', 'Good luck with it.']) assert.deepEqual(texts(`1. Sit.\n2. Stand.\n\n${bye}`), ['Sit.', 'Stand.'], bye);
  assert.deepEqual(texts(''), []); assert.deepEqual(texts('Sorry, I cannot help with that.'), []);
  assert.ok(texts(`1. ${'Do this thing with great care. '.repeat(20)}\n2. Stop.`).every((t) => t.length <= 200), 'a step too long for the display becomes several');
  assert.equal(texts(Array.from({ length: 40 }, (_, i) => `${i + 1}. Step number ${i}`).join('\n')).length, 15);
});

test('a time in a step is one to wait for', () => {
  for (const [text, want] of [['Boil for 8 to 10 minutes', 480], ['Bake 20-25 minutes', 1200], ['Simmer for twenty to twenty-five minutes', 1200], ['Bake for 1 hour and 15 minutes', 4500], ['煮8到10分钟', 480], ['Stir every 5 minutes for half an hour', 1800],
    ['Stir every 5 minutes', 0], ['每隔5分钟翻一次', 0], ['Wait a few seconds', 0], ['Eat within 10 minutes', 0], ['Chill for 12 hours', 0], ['Turn it left', 0]]) assert.equal(timeIn(text), want, text);
});

// ---- on the display -------------------------------------------------------------------------
function setUp(more = {}) {
  const got = { drawn: [], home: [], said: [], t: 1_000_000 };
  got.tools = makeTools({ draw: (s) => got.drawn.push(s), say: (s) => got.said.push(s), home: (under) => got.home.push(under), now: () => got.t, ...more });
  got.pass = (s) => { for (let i = 0; i < s; i++) { got.t += 1000; got.tools.tick(); } };
  Object.defineProperty(got, 'screen', { get: () => got.drawn.at(-1) });
  return got;
}
const settle = () => new Promise((r) => setImmediate(r));
const PANCAKES = { kind: 'steps', do: 'start', title: 'Pancakes', need: ['flour', 'milk'], steps: [{ text: 'Mix it all.', seconds: 0 }, { text: 'Cook for 2 minutes.', seconds: 120 }, { text: 'Turn it over.', seconds: 0 }], lang: 'en' };

test('steps: one at a time, a timer is offered on the way past a step with a time, and the end says so', () => {
  const g = setUp();
  g.tools.take(PANCAKES); assert.match(g.screen, /^Pancakes[\s\S]*You need: flour, milk[\s\S]*can be wrong/);
  g.tools.up(); assert.match(g.screen, /You need/, 'nothing before the first screen');
  g.tools.down(); assert.match(g.screen, /^1\/3 {3}Pancakes\n\nMix it all\./);
  g.tools.down(); assert.match(g.screen, /^2\/3[\s\S]*Tap: ask {3}Up: back {3}Down: 2 min timer$/);
  g.tools.down(); assert.match(g.screen, /Start a timer for 2 min\?/);
  g.tools.up(); assert.match(g.screen, /Cook for 2 minutes/); g.tools.down();
  g.pass(1); g.tools.tap(); assert.match(g.screen, /Cook for 2 minutes[\s\S]*Timer: 2:00 left/, 'the step stays, with its timer');
  g.pass(10); assert.match(g.screen, /Timer: 1:50 left/);
  g.tools.down(); assert.match(g.screen, /^3\/3[\s\S]*Step 2 timer: 1:50 left\nTap: ask {3}Up: back {3}Down: finish/, 'no second offer, and the timer is still in view');
  g.pass(111); assert.match(g.screen, /Time's up[^]*Pancakes, step 2\nCook for 2 minutes/, 'the timer takes the display');
  g.pass(1); g.tools.tap(); assert.match(g.screen, /^3\/3/, 'and gives it back');
  g.tools.down(); assert.match(g.screen, /That was the last step/); g.tools.up(); g.tools.down();
  g.pass(1); g.tools.tap(); assert.equal(g.tools.open, ''); assert.equal(g.tools.note, '', 'finished steps are gone');
});

test("steps: a step's timer that was taken away is offered again, and only one that rang is done", () => {
  const EGGS = { kind: 'steps', do: 'start', title: 'Eggs', need: [], steps: [{ text: 'Boil the eggs for 8 minutes.', seconds: 480 }, { text: 'Rest them for 2 minutes.', seconds: 120 }], lang: 'en' };
  const T = (does, more = {}) => ({ kind: 'timer', do: does, lang: 'en', ...more }), started = () => { const g = setUp(); g.tools.take(EGGS); g.tools.down(); g.tools.tap(); assert.match(g.screen, /Timer: 8:00 left/); return g; };
  const back = (g) => { g.tools.take({ kind: 'steps', do: 'show', lang: 'en' }); return g.screen; };
  for (const [how, take] of [
    ['stopped', (g) => g.tools.take(T('stop'))], ['all stopped', (g) => g.tools.take(T('stop', { all: true }))], ['chosen from the list and stopped', (g) => { g.tools.take(T('start', { seconds: 900, label: 'rice' })); g.tools.take(T('stop')); g.tools.tap(); }],
    ['closed while it was paused', (g) => { g.tools.close(); g.tools.take(T('pause')); assert.match(g.screen, /Double tap: remove/); g.tools.close(); }], ['stopped while it was paused', (g) => { g.tools.take(T('pause')); g.tools.take(T('stop')); }],
    ['started by a tap that was meant for the menu', (g) => { g.tools.untap(); g.tools.up(); }], ['from the start again, then stopped', (g) => { g.tools.take(T('restart')); g.tools.take(T('stop')); }],
  ]) {
    const g = started(); g.pass(5); take(g);
   
    assert.doesNotMatch(back(g), /Timer: /, how); assert.match(g.screen, /Down: 8 min timer$/, how);
    g.tools.take({ kind: 'steps', do: 'timer', lang: 'en' }); assert.match(g.screen, /Timer: 8:00 left/, `${how}: it starts again`);
  }
  // misheard: only what that request started goes, the timer of the step runs on
  const misheard = started(); misheard.tools.take(T('start', { seconds: 300, label: '' })); misheard.tools.take(T('stop', { instead: [{ seconds: 300, label: '' }] })); assert.match(back(misheard), /Timer: 8:00 left/);
  for (const [how, end] of [['a tap', (g) => g.tools.tap()], ['a double tap', (g) => g.tools.close()], ['the glasses taken off', (g) => { g.pass(1); g.tools.away(); }], ['a minute more, then stopped', (g) => { g.tools.up(); g.tools.take(T('stop')); }]]) {
    const g = started(); g.pass(480); assert.match(g.screen, /Time's up/); end(g);
    assert.match(back(g), /Timer: done\nTap: ask {3}Down: next$/, how);
  }
  // two that are up at the same moment: the one still waiting to be shown has run out as well
  const two = started(); two.pass(360); two.tools.down(); two.tools.down(); two.tools.tap(); assert.match(two.screen, /Timer: 2:00 left/);
  two.pass(120); assert.match(two.screen, /One more is up too/); two.tools.take(T('stop', { all: true })); assert.match(back(two), /Timer: done/);
  two.tools.take({ kind: 'steps', do: 'go', to: 1, lang: 'en' }); assert.match(two.screen, /Timer: done/);
  // everything forgotten, and the same steps asked for anew: nothing of the old timers is left
  const g = started(); g.tools.take({ kind: 'touch', do: 'forget', lines: ['Gone.'], lang: 'en' }); assert.match(back(g), /There are no steps yet/); g.tools.take(EGGS); assert.match(g.screen, /Down: 8 min timer$/); assert.doesNotMatch(g.screen, /Timer: /);
});

test('steps: the timer of a step is found by what its step says, and stops only after a tap', () => {
  const DINNER = { kind: 'steps', do: 'start', title: 'Making dinner', need: [], steps: [{ text: 'Bake the bread for 8 minutes.', seconds: 480 }, { text: 'Cook the eggs for 3 minutes.', seconds: 180 }, { text: 'Eat.' }], lang: 'en' };
  const cooking = () => { const g = setUp(); g.tools.take(DINNER); for (const n of [1, 2]) { g.tools.down(); g.tools.tap(); if (n === 1) g.tools.down(); } return g; };
  const names = (g) => g.tools.timers.map((x) => x.label).sort(), BOTH = ['Making dinner, step 1', 'Making dinner, step 2'];
  const g = cooking(); assert.deepEqual(names(g), BOTH);
  g.tools.away(); g.tools.take(T('stop', { name: 'bread' })); assert.match(g.screen, /^Which one should stop\?\n.*step 2\n> .*step 1/); assert.deepEqual(names(g), BOTH, 'nothing stops before the tap');
  g.tools.tap(); assert.match(g.screen, /Making dinner, step 1: stopped/); assert.deepEqual(names(g), BOTH.slice(1));
  g.tools.away(); g.tools.take(T('show', { name: 'egg' })); assert.match(g.screen, /^Making dinner, step 2/);
  g.tools.away(); g.tools.take(T('stop', { name: 'bread' })); assert.match(g.screen, /There is no "bread timer"/); assert.deepEqual(names(g), BOTH.slice(1), 'the step of the other one says nothing of bread');
  // a timer of that name comes first
  const own = cooking(); own.tools.away(); own.tools.take(T('start', { seconds: 600, label: 'bread' })); own.tools.away(); own.tools.take(T('stop', { name: 'bread' })); assert.match(own.screen, /Bread: stopped/); assert.deepEqual(names(own), BOTH);
  // also when the step's timer is the one that rings: "bread" is the name of the other
  const both = setUp(); both.tools.take(DINNER); both.tools.down(); both.tools.tap(); both.tools.away(); both.tools.take(T('start', { seconds: 600, label: 'bread' })); both.pass(481); assert.match(both.screen, /Making dinner, step 1/);
  both.tools.away(); both.tools.take(T('stop', { name: 'bread' })); assert.match(both.screen, /Bread: stopped/); assert.ok(!names(both).includes('bread'));
  const zh = setUp(); zh.tools.take({ ...DINNER, title: '做晚饭', steps: [{ text: '烤面包8分钟。', seconds: 480 }], lang: 'zh' }); zh.tools.down(); zh.tools.tap(); zh.tools.away();
  zh.tools.take(T('stop', { name: '面包', lang: 'zh' })); assert.match(zh.screen, /停止哪一个？/); zh.tools.tap(); assert.deepEqual(names(zh), []);
});

test('"how do I make that step by step": what "that" is stands in the answer before, so no steps are made up for it', () => {
  for (const said of ['how do I make that step by step', 'How do I do it, step by step?', 'how do I set it up step by step', 'how do I turn that off, step by step', 'how do I make that please, step by step', 'step by step, how do I make it?', 'give me step by step instructions for that', 'show me how to do this step by step', 'can you walk me through making that', 'walk me through it',
    '一步一步教我做这个', '这个怎么做，一步一步教我', '怎么做，一步一步教我', '這個怎麼做，一步一步教我', '一步一步教我做这道菜']) assert.equal(stepsRequest(said), null, said);
  // what it is was said
  for (const [said, topic] of [['how do I make that cake step by step', 'Make that cake'], ['the tap drips, how do I fix it step by step', 'Fix it'], ['walk me through changing it to winter time', 'Changing it to winter time'], ['how do I make pancakes step by step', 'Make pancakes'], ['how do I make them crispy step by step', 'Make them crispy'],
    ['这个蛋糕怎么做，一步一步教我', '这个蛋糕怎么做'], ['一步一步教我做饭', '做饭']]) assert.equal(stepsRequest(said)?.topic, topic, said);
});

test('steps: with nothing to get ready, the first step is there at once', () => {
  const g = setUp();
  g.tools.take({ ...PANCAKES, need: [] }); assert.match(g.screen, /^1\/3[\s\S]*Mix it all[\s\S]*can be wrong/);
  g.tools.up(); assert.match(g.screen, /^1\/3/); g.tools.down(); assert.doesNotMatch(g.screen, /can be wrong/);
  g.tools.take({ kind: 'steps', do: 'go', to: 0, lang: 'en' }); assert.match(g.screen, /^1\/3/);
});

test('steps: a tap asks about this step, the answer turns pages, and the display goes back to the step', () => {
  const g = setUp();
  g.tools.take(PANCAKES); g.tools.down(); g.tools.down();
  assert.equal(g.tools.tap(), false, 'the tap is for the page, which asks');
  g.tools.away();
  assert.deepEqual([g.tools.about.kind, g.tools.about.at, g.tools.about.steps[1]], ['steps', 2, 'Cook for 2 minutes.']);
  g.tools.take({ kind: 'steps', do: 'answer', ask: 'how hot', answer: 'Medium heat is right. '.repeat(45), lang: 'en' });
  assert.match(g.screen, /^Q: how hot\nMedium[\s\S]*Tap: back to step 2 {3}Swipe: page 1 of 3$/);
  g.tools.down(); g.tools.down(); g.tools.down(); assert.match(g.screen, /page 3 of 3/);
  g.tools.tap(); assert.match(g.screen, /^2\/3/);
  g.tools.take({ kind: 'steps', do: 'answer', ask: 'how hot', answer: 'Medium.', lang: 'en' }); g.tools.close(); assert.match(g.screen, /^2\/3/, 'a double tap goes one step back'); assert.ok(g.tools.open);
  g.tools.away(); assert.equal(g.tools.about.before.q, 'how hot', 'the next question knows the last one');
});

test('steps: after a question that something else answered, a tap goes back to the step, but never while the page is busy', () => {
  let free = true;
  const g = setUp({ free: () => free });
  g.tools.take(PANCAKES); g.tools.down();
  g.tools.away(); free = false;
  assert.equal(g.tools.tap(), false, 'the tap that sends the question is not taken');
  free = true;
  g.tools.take({ kind: 'timer', do: 'start', seconds: 60, label: '', lang: 'en' }); g.tools.close();
  assert.match(g.screen, /^1\/3/, 'closing the timer');
  g.tools.away(); assert.equal(g.tools.tap(), true); assert.match(g.screen, /^1\/3/, 'after a plain answer');
  g.tools.away(); g.tools.take({ kind: 'steps', do: 'stop', lang: 'en' }); assert.match(g.screen, /The steps are closed/);
  assert.equal(g.tools.tap(), false, 'steps that were closed do not come back');
  g.tools.away(); assert.equal(g.tools.about?.kind, undefined);       // only what was done last goes along
});

test('steps: closed with "stop", "back to the steps" opens them where they were, until they are forgotten or new ones come', () => {
  const say = (g, tool) => { g.tools.away(); g.tools.take({ kind: 'steps', lang: 'en', ...tool }); return g.screen; };
  const g = setUp(); g.tools.take(PANCAKES); g.tools.down(); g.tools.down();
  assert.match(say(g, { do: 'stop' }), /The steps are closed\.\nSay "back to the steps" to open them again\./);
  g.tools.away();
  assert.deepEqual([g.tools.about?.kind, g.tools.has.includes('steps'), g.tools.note], [undefined, false, ''], 'nothing of closed steps goes along with a question, and "next" is not theirs');
  assert.match(say(g, { do: 'show' }), /^2\/3/);
  for (const [lang, words] of [['zh', /步骤已关闭。\n想再打开，请说“回到步骤”。/], ['zh-Hant', /步驟已關閉。\n想再打開，請說「回到步驟」。/]]) { assert.match(say(g, { do: 'stop', lang }), words); assert.match(say(g, { do: 'show' }), /^2\/3/); }
  // while they are closed, "next" and a second "stop" say so: it is not true that there are none
  say(g, { do: 'stop' }); for (const tool of [{ do: 'go', by: 1 }, { do: 'stop' }]) assert.match(say(g, tool), /^The steps are closed\.\nSay "back to the steps"/);
  assert.match(say(g, { do: 'show' }), /^2\/3/);
  // a timer of a step goes on, and that is said
  g.tools.take({ kind: 'steps', do: 'timer', lang: 'en' }); assert.equal(g.tools.timers.length, 1);
  assert.match(say(g, { do: 'stop' }), /open them again\.\nTimers you started here stay\./); assert.equal(g.tools.timers.length, 1); assert.match(say(g, { do: 'show' }), /^2\/3[\s\S]*Timer: /);
  say(g, T('stop')); g.tools.take(T('stop')); assert.equal(g.tools.timers.length, 0); assert.doesNotMatch(say(g, { do: 'stop' }), /stay/); say(g, { do: 'show' });
  const gone = (g, how) => assert.match(say(g, { do: 'show' }), /There are no steps yet/, how);
  // closed with words of their own (another model, a paper that is gone), or forgotten: gone
  assert.match(say(g, { do: 'stop', text: 'They are gone.' }), /They are gone\./); gone(g, 'closed with a text');
  g.tools.take(PANCAKES); assert.doesNotMatch(say(g, stepsRequest('forget the steps')), /open them again/); gone(g, 'forget the steps');
  g.tools.take(PANCAKES); say(g, { do: 'stop' }); say(g, stepsRequest('忘掉步骤')); gone(g, 'closed, then forgotten');
  g.tools.take(PANCAKES); say(g, { do: 'stop' }); g.tools.take({ kind: 'touch', do: 'forget', lines: ['Gone.'], lang: 'en' }); assert.match(g.screen, /Pancakes/, 'forget everything says what went'); gone(g, 'forget everything');
  // new steps take their place
  g.tools.take(PANCAKES); g.tools.down(); say(g, { do: 'stop' }); g.tools.take({ ...PANCAKES, title: 'Tea' }); assert.match(say(g, { do: 'show' }), /^Tea/);
  say(g, { do: 'stop', text: 'They are gone.' }); gone(g, 'the older ones do not come back');
});

test('steps: left halfway they are mentioned, asked for again, and gone to by number', () => {
  const g = setUp();
  g.tools.take({ kind: 'steps', do: 'show', lang: 'en' }); assert.match(g.screen, /There are no steps yet/);
  g.tools.take(PANCAKES); g.tools.down(); g.tools.down(); g.tools.close();
  assert.match(g.tools.note, /^Pancakes: step 2$/);
  g.tools.take({ kind: 'steps', do: 'show', lang: 'en' }); assert.match(g.screen, /^2\/3/);
  g.tools.take({ kind: 'steps', do: 'go', to: 'last', lang: 'en' }); assert.match(g.screen, /^3\/3/);
  g.tools.take({ kind: 'steps', do: 'go', to: 9, lang: 'en' }); assert.match(g.screen, /There is no step 9/);
  g.tools.close(); g.pass(31 * 60); assert.equal(g.tools.note, '');
});

test('steps: those still being written arrive by themselves, and a lost connection is said', async () => {
  const replies = [{ steps: PANCAKES.steps.slice(0, 2), done: false }, { steps: PANCAKES.steps, done: true }], asked = [];
  const g = setUp({ get: async (name) => { if (!name.startsWith('steps-')) return {}; asked.push(name); return replies.shift(); } });    // others ask for things of their own
  g.tools.take({ ...PANCAKES, steps: PANCAKES.steps.slice(0, 1), id: 'x1' });
  g.tools.down(); assert.match(g.screen, /^Step 1 {3}/, 'no total before it is known');
  g.tools.down(); assert.match(g.screen, /Step 2 is still being written/);
  g.pass(1); await settle(); assert.match(g.screen, /^Step 2[\s\S]*Cook/, 'it appears where the wearer waits');
  g.pass(1); await settle(); assert.match(g.screen, /^2\/3/);
  g.pass(3); assert.deepEqual(asked, ['steps-more?id=x1', 'steps-more?id=x1'], 'nothing is asked once all is there');
  const lost = setUp({ get: async () => { throw new Error('gone'); } });
  lost.tools.take({ ...PANCAKES, steps: PANCAKES.steps.slice(0, 1), id: 'x2' }); lost.tools.down(); lost.tools.down();
  for (let i = 0; i < 6; i++) { lost.pass(1); await settle(); }
  assert.match(lost.screen, /did not arrive/);
});

const timer = (seconds, label = '') => ({ kind: 'timer', do: 'start', seconds, label, lang: 'en' });
test('timers: several run at once, in a list with the next one first, and are found by name', () => {
  const g = setUp(), say = (does, more) => g.tools.take({ kind: 'timer', do: does, lang: 'en', ...more });
  g.tools.take(timer(600, 'pasta')); g.tools.take(timer(300, 'eggs'));
  assert.match(g.screen, /^2 timers\n> 5:00 {3}Eggs\n {3}10:00 {3}Pasta/);
  g.tools.down(); g.tools.tap(); assert.match(g.screen, /^Pasta/); g.tools.down(); assert.match(g.screen, /^2 timers/, 'and back to the list');
  say('pause', { name: 'egg' }); assert.match(g.screen, /^Eggs {2}\(paused\)/, '"egg" finds "eggs"');
  g.pass(60); say('add', { name: 'pasta', seconds: 120 }); assert.match(g.said.at(-1), /Pasta: 11:00/, 'the picture of digits is read out as a time');
  say('stop', { name: 'rice' }); assert.match(g.screen, /There is no "rice timer"[\s\S]*Eggs[\s\S]*Pasta/);
  say('stop'); assert.match(g.screen, /Which one should stop\?/); g.tools.tap(); assert.match(g.screen, /Eggs: stopped/);
  assert.match(g.tools.note, /^Pasta: up at/);
  g.tools.take(timer(300)); say('show', { length: 300 }); assert.match(g.said.at(-1), /5:00 timer: 5:00/);
  say('stop', { all: true }); assert.match(g.screen, /All timers stopped/); assert.equal(g.tools.note, '');
  for (let i = 0; i < 8; i++) g.tools.take(timer(300)); g.tools.take(timer(300)); assert.match(g.screen, /8 timers at once is the most/);
});

test('"cancel all timers", with or without the reminders: the glasses name what stopped and what is still there', () => {
  for (const [lang, off, stay, none, gone, todays] of [['en', 'All timers stopped.', 'Your reminders stay.', 'No timer is running.', 'All reminders removed.', "Today's reminders are removed."], ['zh', '所有计时都已停止。', '提醒还在。', '现在没有计时。', '提醒都取消了。', '今天的提醒都取消了。'], ['zh-Hant', '所有計時都已停止。', '提醒還在。', '現在沒有計時。', '提醒都取消了。', '今天的提醒都取消了。']]) {
    const after = (what, more) => {
      const g = setUp();
      if (what.includes('t')) g.tools.take({ ...timer(600, 'tea'), lang }); if (what.includes('r')) g.tools.take({ ...timer(1200, 'call Sam'), remind: true, lang });
      g.tools.take({ kind: 'timer', do: 'stop', all: true, lang, ...more }); return g.screen;
    };
    const has = (screen, yes, no) => { for (const x of yes) assert.ok(screen.includes(x), `${x} is not in: ${screen}`); for (const x of no) assert.ok(!screen.includes(x), `${x} is in: ${screen}`); };
    has(after('tr', { only: true }), [off, stay], [gone]); has(after('r', { only: true }), [none], [off, gone]); has(after('t', { only: true }), [off], [stay, gone]);
    has(after('tr', { both: true }), [off, gone], [stay]); has(after('r', { both: true }), [gone], [off]); has(after('t', { both: true }), [off], [gone]);
    // with one saved for another day: those of today went, and no timer is named that was not there
    has(after('tr', { both: true, stays: 'One is saved.' }), [off, todays, 'One is saved.'], [`\n${gone}`]); has(after('r', { both: true, stays: 'One is saved.' }), [todays, 'One is saved.'], [off]); has(after('t', { both: true, stays: 'One is saved.' }), [off, 'One is saved.'], [todays]);
  }
});

test('timers: a name is found as whole words, never as letters inside another', () => {
  const g = setUp(), say = (does, name) => g.tools.take({ kind: 'timer', do: does, name, lang: 'en' });
  g.tools.take(timer(300, 'tea')); g.tools.take(timer(600, 'Joanne')); g.tools.take(timer(900, 'Toner for Jade')); g.tools.take(timer(400, 'eggs'));
  say('stop', 'steak'); assert.match(g.screen, /There is no "steak timer"/, '"steak" is not "tea"');
  say('stop', 'Ann'); assert.match(g.screen, /There is no "Ann timer"/, '"Ann" is not "Joanne"');
  say('stop', "Jade's"); assert.match(g.screen, /Toner for Jade: stopped/);
  say('stop', 'egg'); assert.match(g.screen, /Eggs: stopped/);
});

test('timers: two that are up at once ring one after the other, and a late one says how late', () => {
  let free = false;
  const g = setUp({ free: () => free });
  g.tools.take(timer(60, 'eggs')); g.tools.take(timer(60, 'pasta')); g.tools.close();
  g.pass(90); free = true; g.pass(1);
  assert.match(g.screen, /Time's up[\s\S]*0:30 ago\nOne more is up too/);
  g.pass(1); g.tools.tap(); assert.match(g.screen, /Time's up/); assert.equal(g.home.length, 1, 'the second at once');
  g.pass(1); g.tools.tap(); assert.equal(g.tools.open, ''); assert.equal(g.tools.note, '');
  // one that was watched: the others stay on the display
  g.tools.take(timer(5, 'tea')); g.tools.take(timer(500, 'cake')); g.pass(6); g.pass(1); g.tools.tap(); assert.match(g.said.at(-1), /Cake/);
  // one more minute
  g.tools.take(timer(5, 'rice')); g.pass(6); g.tools.up(); assert.match(g.screen, /^Rice/); g.pass(61); assert.match(g.screen, /Time's up/);
});

test('focus: work, a rest that starts by itself, and a next round only after a tap', () => {
  const g = setUp({ current: () => 'an answer' });
  g.tools.take({ ...focus(25, 5), lang: 'en' }); assert.match(g.screen, /Focus, round 1[\s\S]*25 min left/);
  const drawn = g.drawn.length; g.pass(300); assert.equal(g.drawn.length - drawn, 5, 'one change a minute');
  g.tools.close(); assert.match(g.tools.note, /^Focus until/);
  g.pass(1201); assert.match(g.screen, /Round 1 is done/); g.tools.tap(); assert.equal(g.home.at(-1), 'an answer');
  assert.match(g.tools.note, /^Rest until/);
  g.pass(301); assert.match(g.screen, /The rest is over[\s\S]*Tap: start round 2/); g.pass(3600); assert.match(g.screen, /start round 2/, 'it waits');
  g.tools.tap(); assert.match(g.screen, /round 2[\s\S]*25 min left/);
  g.tools.take({ kind: 'focus', do: 'stop', lang: 'en' }); assert.match(g.screen, /Rounds done: 1/); assert.equal(g.tools.note, '');
});

test('breathing: a hill rises and sinks, a tap pauses, and it ends by itself', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const g = setUp(), pass = (s) => { for (let i = 0; i < s * 2; i++) { g.t += 500; t.mock.timers.tick(500); } };
  const blocks = () => (g.screen.match(/[▁-█]/g) ?? []).length;
  g.tools.take({ ...breaths([4, 0, 6, 0], 2), lang: 'en' }); assert.match(g.screen, /Stop if you feel dizzy/);
  pass(4.5); assert.match(g.screen, /Breathe in {3}4/); const low = blocks(); pass(3); assert.ok(blocks() > low * 1.5, 'it rises');
  pass(1); assert.match(g.screen, /Breathe out/);
  g.tools.tap(); const at = g.drawn.length; pass(5); assert.equal(g.drawn.length, at, 'nothing moves while it is paused'); g.tools.tap();
  pass(16); assert.match(g.screen, /Well done/); const end = g.drawn.length; pass(10); assert.equal(g.drawn.length, end);
  g.tools.tap(); assert.equal(g.tools.open, '');
});

test('pictures of blocks: digits, and a hill of always the same height', () => {
  assert.deepEqual(bigDigits('1:0').map((l) => l.length), [8, 8, 8, 8, 8].map((n, i) => bigDigits('1:0')[i].length));
  assert.equal(new Set(Array.from({ length: 600 }, (_, s) => bigDigits(clock(s)).join('\n'))).size, 600, 'every time looks different');
  assert.deepEqual([0, 0.5, 1].map((f) => hill(f).length), [5, 5, 5]);
  const box = { style: {} };
  mirror(box, '█\u3000█'); assert.equal(box.textContent, '█ █'); assert.match(box.style.fontFamily, /monospace/);
  mirror(box, '你\u3000好'); assert.equal(box.textContent, '你\u3000好'); assert.equal(box.style.fontFamily, '', 'words keep the font of the page');
});

test('every screen of the new tools fits on the display, in each language', () => {
  const long = 'a very long line that goes on and on until it has been cut off somewhere here and there', zh = '很长的一行字一直写下去写到电脑把它截断为止所以这里已经很长很长了还要再长一点点';
  // a line of blocks is measured as the simulator draws it: 20 dots a block, 5 a space, 560 in all
  const measure = (s) => (/^[▁-█\u3000 ]+$/.test(s) ? ([...s].reduce((n, ch) => n + (ch === ' ' ? 5 : 20), 0) / 560) * LINE_WIDTH
    : (pixelsOf(s) / 560) * LINE_WIDTH);
  const widths = new Map(), widthOf = (s) => { if (!widths.has(s)) widths.set(s, measure(s)); return widths.get(s); };      // the same line stands on thousands of these screens
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const text of [long, zh]) {
    const g = setUp(), mark = '(not from Work IQ)';
    g.tools.take({ kind: 'steps', do: 'start', title: text, urgent: true, need: [text, `${text}2`, `${text}3`, `${text}4`], steps: [{ text: `${text} ${text}`, seconds: 120 }, { text: text.repeat(3), seconds: 0 }], mark, lang });
    g.tools.down(); g.tools.down(); g.tools.tap(); g.tools.down(); g.tools.down();
    g.tools.take({ kind: 'steps', do: 'answer', ask: text, answer: `${text}\n`.repeat(12), mark, lang }); g.tools.down(); g.tools.tap();
    g.tools.close(); g.pass(125); g.tools.tap();
    for (let i = 0; i < 8; i++) g.tools.take({ kind: 'timer', do: 'start', seconds: 86400 - i, label: text.slice(0, 40), lang });
    for (const more of [{ do: 'stop' }, { do: 'stop', name: 'xyz' }, { do: 'add', seconds: 300 }, { do: 'show' }]) g.tools.take({ kind: 'timer', lang, ...more });
    g.tools.tap(); g.tools.tap(); assert.ok(widthOf(g.tools.note) <= LINE_WIDTH + 4); g.pass(90000); g.tools.tap();
    g.tools.take({ ...focus(25, 5), lang }); g.tools.tap(); g.tools.tap(); g.pass(1501); g.pass(301);
    g.tools.take({ ...breaths([4, 0, 6, 0], 3), lang }); g.tools.away();
    for (const s of g.drawn) {
      const lines = s.split('\n');
      assert.ok(lines.length <= LINES, `${lines.length} lines:\n${s}`);
      for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH, `${widthOf(l)} wide: ${l}`);
      assert.ok(Buffer.byteLength(s) <= 999, `${Buffer.byteLength(s)} bytes: ${s}`);
    }
  }
});

test('what goes along with a question about a step fits in a header, also in Chinese', () => {
  const g = setUp();
  g.tools.take({ kind: 'steps', do: 'start', title: '字'.repeat(100), need: Array(20).fill('字'.repeat(60)), steps: Array(15).fill({ text: '字'.repeat(100), seconds: 0 }), lang: 'zh' });
  g.tools.take({ kind: 'steps', do: 'answer', ask: '字'.repeat(4000), answer: '字'.repeat(4000), lang: 'zh' }); g.tools.away();
  assert.ok(Buffer.from(JSON.stringify({ about: g.tools.about })).toString('base64').length < 8000);
});

// ---- faults a reviewer found ------------------------------------------------------------------
test('amounts and times are read as they are written', () => {
  assert.deepEqual(readSteps('Ingredients:\n- 1.5 cups flour\n- 2.5 tsp salt\n1. Mix.\n2. Bake.').need, ['1.5 cups flour', '2.5 tsp salt']);
  assert.deepEqual(readSteps('1. Pour.\n1.5 ml is enough.\n2. Stop.').steps.map((s) => s.text), ['Pour. 1.5 ml is enough.', 'Stop.']);
  for (const [text, want] of [['a quarter of an hour', 900], ['three quarters of an hour', 2700], ['an hour and a quarter', 4500], ['1/2 hour', 1800], ['1 1/2 hours', 5400], ['2 1/2 minutes', 150], ['½ hour', 1800], ['one hundred and twenty minutes', 7200], ['100 minutes', 6000],
    ['一刻钟', 900], ['three quarters of an hour', 2700]]) assert.equal(lengthOfTime(text)?.seconds, want, text);
});

test('more sentences: some are requests, some are not', () => {
  for (const [said, want] of [['Cancel the timer for the pasta', T('stop', { name: 'pasta' })], ['how much time is left on the timer for the eggs', T('show', { name: 'eggs' })], ['set a timer for five minutes. Thank you.', T('start', { seconds: 300, label: '' })],
    ['extend the timer by 5 minutes', T('add', { seconds: 300 })], ['stop the first timer', T('stop', { order: 1 })], ['stop the other timer', T('stop')], ['再过五分钟提醒我', T('start', { seconds: 300, label: '', remind: true })], ['设定闹钟五分钟', T('start', { seconds: 300, label: '' })],
    ['设一个一刻钟的计时器', T('start', { seconds: 900, label: '' })]]) assert.deepEqual(timerRequest(said), want, said);
  for (const said of ['Tell me about the French Revolution in two minutes', 'Create a 10 minute presentation about timers', 'make a 5 minute video with a timer']) assert.equal(timerRequest(said), null, said);
  for (const [said, want] of [['I want to make pancakes step by step', make('Make pancakes')], ['walk me through building a shed', make('Building a shed')], ['walk me through training a puppy', make('Training a puppy')], ['I want to focus for 30 minutes', focus(30, 5)]]) assert.deepEqual(stepsRequest(said), want, said);
  for (const said of ['walk me through how you got that answer', 'show me the steps', 'walk me through housing prices', 'walk me through Wyoming', 'help me with my breathing', 'my breathing', '如何逐步提高英语水平', '罗马帝国是如何一步步衰落的', '他是怎么一步一步成功的']) assert.equal(stepsRequest(said), null, said);
});

test('with Work IQ on, a question about people or papers at work is not answered from the steps', async () => {
  const about = { kind: 'steps', title: 'Pancakes', steps: ['Mix.'], at: 1 }, cfg = { workIq: {} };
  for (const said of ['what did Priya say about the budget', 'who is on the Contoso account', 'walk me through preparing for my meeting with Priya']) assert.equal(await featureFor(said, { about, cfg }), null, said);
  assert.equal((await featureFor('how hot should the pan be', { about, cfg })).asked.do, 'ask');
});

test('a tool that ended while two others covered it is not gone back to', () => {
  const g = setUp();
  g.tools.take({ ...focus(25, 5), lang: 'en' }); g.tools.take(timer(26 * 60, 'cake'));
  g.pass(25 * 60 + 1); assert.match(g.screen, /Round 1 is done/); g.pass(60); assert.match(g.screen, /Time's up/);
  g.pass(1); g.tools.tap(); assert.match(g.screen, /Round 1 is done/); g.pass(1); g.tools.tap(); assert.equal(g.tools.open, ''); g.pass(2);
});

test('focus: a change waits while a timer is up', () => {
  const g = setUp();
  g.tools.take({ ...focus(1, 1), lang: 'en' }); g.tools.take(timer(55, 'tea')); g.pass(70);
  assert.match(g.screen, /Time's up/); g.tools.tap(); g.pass(1); assert.match(g.screen, /Round 1 is done/);
});

test('"Tap to try again" does, also with steps waiting', () => {
  const g = setUp({ talks: () => true });                                 // what app.html answers while such a message is on the display
  g.tools.take(PANCAKES); g.tools.away();
  assert.equal(g.tools.tap(), false); g.tools.away(); assert.equal(g.tools.about.kind, 'steps', 'and it is still about the step');
});

test('steps that were cut off are never called the last ones', () => {
  const g = setUp();
  g.tools.take({ ...PANCAKES, need: [], steps: PANCAKES.steps.slice(0, 1), broken: true }); g.tools.down(); assert.match(g.screen, /did not arrive/);
  assert.equal(readSteps(Array.from({ length: 20 }, (_, i) => `${i + 1}. Step number ${i}`).join('\n')).more, true);
  assert.deepEqual(readSteps('# How to Make Pancakes\nHere is a recipe.\n', { partial: true }).steps, [], 'an introduction is not a step');
  // a long step keeps its end: the hints make room
  const text = `${'Take care with this. '.repeat(8)}The tray is very hot.`;
  g.tools.take({ ...PANCAKES, need: [], mark: '(not from Work IQ)', steps: [{ text, seconds: 60 }, { text: 'x', seconds: 0 }] }); assert.match(g.screen.replace(/\n/g, ' '), /tray is very hot\.[\s\S]*not from Work IQ/);
});

// ---- with the other tools ---------------------------------------------------------------------
test('"forget everything" lets go of the steps, the timers and the focus session, and says what they were', () => {
  const g = setUp();
  g.tools.take(PANCAKES); g.tools.take(timer(300, 'tea')); g.tools.take(timer(600, 'pasta')); g.tools.take(focus(25, 5));
  g.tools.take({ kind: 'touch', do: 'forget', lines: ['Gone.'], lang: 'en' });
  let all = '', was; do { was = g.screen; all += `${was} `; g.tools.down(); } while (g.screen !== was);
  for (const what of ['2 timers: 5:00 (tea), 10:00 (pasta)', 'Pancakes (3)', 'Focus']) assert.ok(all.replace(/\s+/g, ' ').includes(what), `${what} in ${all}`);
  assert.equal(g.tools.note, ''); assert.equal(g.tools.about, null); g.tools.close(); assert.equal(g.tools.tap(), false, 'no step comes back');
  g.pass(700); assert.equal(g.tools.open, '', 'nothing rings');
});

test('on a step, "start over" and "the first step" are about the steps, not the conversation or the tour', async () => {
  const about = { kind: 'steps', title: 'Pancakes', need: [], steps: ['Mix.', 'Cook it.'], at: 2 };
  const goes = async (text, on) => { const f = await featureFor(text, { text, cfg: {}, about: on, features: FEATURES, talk: () => [] }); return [f?.feature.name, f?.asked.do, f?.asked.to]; };
  for (const text of ['Start over.', 'the first step', 'Show the first step', 'Repeat the first step', '重新开始']) {
    assert.deepEqual(await goes(text, about), ['steps', 'go', 1], text); assert.equal((await goes(text, null))[0], 'touch', text);
  }
  assert.deepEqual(await goes('How does it work?', about), ['steps', 'ask', undefined]);
  for (const text of ['help', 'forget everything']) assert.equal((await goes(text, about))[0], 'touch', text);
});

// ---- what a wearer ran into --------------------------------------------------------------------
test('a timer that came over something else says "back", not "back to the steps"', () => {
  const g = setUp();
  g.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['Milk', 'Eggs'], lang: 'en' });
  g.tools.away(); g.tools.take(timer(300, 'tea'));
  assert.match(g.screen, /Tap: back   Up: \+1 min/); assert.doesNotMatch(g.screen, /the steps/);
});
test('a timer looked at from the steps: a tap goes back and does not stop it', () => {
  const g = setUp();
  g.tools.take(PANCAKES); g.tools.down(); g.tools.away(); g.tools.take(timer(300, 'tea'));
  assert.match(g.screen, /Tap: back to the steps[\s\S]*Down: pause/);
  g.tools.tap(); assert.match(g.screen, /^1\/3/); g.pass(60);
  g.tools.away(); g.tools.take({ kind: 'timer', do: 'show', lang: 'en' }); assert.match(g.said.at(-1), /^Tea: 4:00$/, 'it ran on');
  g.tools.down(); g.tools.close(); assert.match(g.screen, /^1\/3/); assert.match(g.tools.note, /^Tea: paused/, 'a double tap does not remove it here');
});

test('steps left by a stray double tap come back with a swipe, but only from the screen that says so', () => {
  let shown = '';
  const g = setUp({ current: () => shown });
  g.tools.take(PANCAKES); g.tools.down(); g.tools.close();
  shown = 'Q: why\n\nBecause.'; assert.equal(g.tools.down(), false);
  shown = `${g.tools.note}\n\nLocal AI ready.`; assert.equal(g.tools.down(), true); assert.match(g.screen, /^1\/3/);
  assert.deepEqual([stepsRequest('Back to the stamps.'), stepsRequest('start at 1 minute focus session with 1 minute breaks')], [{ kind: 'steps', do: 'show' }, focus(1, 1)], 'as it was heard');
});

// ---- with the real bridge, and a stand-in for the model that writes slowly --------------------
const KEY = 'test-key-0123456789abcdefghijklmn', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-steps-'));
const lm = { requests: [], lines: [], pause: 0, stopped: 0, other: '' };      // other: the answer, at once, to whatever is not a wish for steps
let bridge, port, log = '';
const fake = http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; });
  req.on('end', async () => {
    if (req.url === '/v1/models') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'stand-in' }] })); }
    if (req.url !== '/v1/chat/completions') { res.statusCode = 404; return res.end('{}'); }
    const mine = JSON.parse(body); lm.requests.push(mine);
    res.on('close', () => { if (!res.writableEnded) lm.stopped++; });
    const quick = lm.other && mine.messages[0].content !== STEPS_RULES;
    if (!mine.stream) { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: quick ? lm.other : lm.lines.join('') } }] })); }
    res.setHeader('Content-Type', 'text/event-stream');
    for (const line of quick ? [lm.other] : lm.lines) {
      if (res.destroyed) return undefined;
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: line } }] })}\n\n`);
      await new Promise((r) => { const wait = setTimeout(r, quick ? 0 : lm.pause); res.once('close', () => { clearTimeout(wait); r(); }); });
    }
    return res.end('data: [DONE]\n\n');
  });
});
const listen = (server) => new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)));
before(async () => {
  const lmPort = await listen(fake);
  port = await freePort();
  bridge = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs')], { env: cleanEnv({
    DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${lmPort}/v1`, LLM_MODEL: 'stand-in', STT_CMD: 'x' }) });
  for (const out of [bridge.stdout, bridge.stderr]) out.on('data', (d) => { log += d; });
  // not kept open: the checks above take longer than the bridge keeps a quiet connection, and the first question would go into a closed one
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/k/${KEY}/health`, { headers: { Connection: 'close' } })).ok) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`the bridge did not start:\n${log}`);
});
after(async () => {
  await stopped(bridge);
  fake.closeAllConnections(); fake.close(); fs.rmSync(dir, { recursive: true, force: true });
});
const ask = async (text, about, page = '') => (await fetch(`http://127.0.0.1:${port}/k/${KEY}/ask-text`, { method: 'POST', body: JSON.stringify({ text }),
  headers: { 'Content-Type': 'application/json', ...(page ? { 'X-Page': page } : {}), ...(about === undefined ? {} : { 'X-Tools': Buffer.from(JSON.stringify({ about })).toString('base64') }) } })).json();
/** The mark steps on the page came with; the program answers questions about them only with the one it has now. */
const mark = async () => (await ask('next', { kind: 'steps', title: 'x', need: [], steps: ['a', 'b'], at: 1 })).tool.since;
const fetchMore = async (id) => (await fetch(`http://127.0.0.1:${port}/k/${KEY}/do/steps-more?id=${id}`)).json();

test('the first step is there before the model has written the others; the page fetches those', async () => {
  Object.assign(lm, { lines: ['NEED: a jack\n', '1. Park.\n', '2. Lift.\n', '3. Turn for 2 minutes.\n', '4. Lower.\n'], pause: 300 });
  const first = await ask('Walk me through changing a tyre', null);
  assert.deepEqual([first.tool.need, first.tool.steps, first.tool.lang], [['a jack'], [{ text: 'Park.', seconds: 0 }], 'en']); assert.ok(first.tool.id);
  let got; for (let i = 0; i < 40 && !got?.done; i++) { got = await fetchMore(first.tool.id); await new Promise((r) => setTimeout(r, 100)); }
  assert.deepEqual([got.steps.map((s) => s.text), got.steps[2].seconds, got.broken], [['Park.', 'Lift.', 'Turn for 2 minutes.', 'Lower.'], 120, false]);
  assert.equal((await fetchMore(first.tool.id)).steps.length, 4, 'an answer that got lost can be fetched again');
  assert.deepEqual(await fetchMore('nothing'), { need: [], steps: [], done: true, broken: true });
  assert.equal(lm.requests.at(-1).messages[0].content, STEPS_RULES);
  // a screen without the tools waits for all of them, as text
  const plain = await ask('Walk me through changing a tyre');
  assert.match(plain.reply, /You need: a jack\n1\. Park\.[\s\S]*4\. Lower\./); assert.equal(plain.tool.id, undefined);
});

test('a question about a step goes to the model with that step, and nothing of it is logged or kept', async () => {
  Object.assign(lm, { lines: ['**Medium** heat.'], pause: 0 });
  const about = { kind: 'steps', title: 'Pancakes', need: ['flour'], steps: ['Mix.', 'Cook it.'], at: 2, before: { q: 'why', a: 'because' }, since: await mark() };
  const got = await ask('How hot should the pan be?', about);
  assert.deepEqual(got.tool, { kind: 'steps', do: 'answer', ask: 'How hot should the pan be?', answer: 'Medium heat.', mark: '', lang: 'en', since: about.since });
  const sent = lm.requests.at(-1).messages;
  const only = DEFAULT_SYSTEM.match(/You can only answer: never say that you set[^.]*\./)[0];
  assert.ok(sent[0].content.includes(only), 'at a step, too, the model is told not to say that it set a timer: it cannot');
  assert.match(sent[0].content, /The task: Pancakes[\s\S]*2\. Cook it\. {3}<- they are on this step/); assert.deepEqual(sent.slice(1, 3).map((m) => m.content), ['why', 'because']);
  assert.deepEqual((await ask('next', about)).tool, { kind: 'steps', do: 'go', by: 1, lang: 'en', since: about.since });
  await ask('why is the sky blue'); assert.doesNotMatch(JSON.stringify(lm.requests.at(-1)), /Pancakes|pan be/);
  assert.doesNotMatch(log, /Pancakes|pan be|Cook it/); assert.deepEqual(fs.readdirSync(dir).filter((f) => f === 'kept'), []);
  // a header that is not ours is an ordinary question
  const odd = await fetch(`http://127.0.0.1:${port}/k/${KEY}/ask-text`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Tools': 'nonsense' }, body: '{"text":"hello"}' });
  assert.equal(odd.status, 200);
  for (const bad of [{ kind: 'steps' }, { kind: 'steps', steps: [1, {}, null], need: 'x', at: 'y', before: 3 }, 7]) assert.ok((await ask('hello there', bad)).reply);
});

test('what is asked after the first step is answered beside the rest of the steps, which still arrive', async () => {
  const about = { kind: 'steps', title: 'Tyre', need: [], steps: ['Park.'], at: 1, since: await mark() }, quick = async (text, on) => { const t0 = Date.now(), got = await ask(text, on, 'onephone1'); return [got.tool?.answer ?? got.reply, Date.now() - t0 < 2000]; };
  Object.assign(lm, { lines: ['1. Park.\n', '2. Lift.\n', '3. Turn.\n', '4. Lower.\n', '5. Drive.\n'], pause: 1000, other: 'Lima.' });
  const { tool } = await ask('Walk me through changing a tyre', null, 'onephone1');
  assert.deepEqual(await quick('What is the capital of Peru?', about), ['Lima.', true], 'with the steps on the display');
  assert.deepEqual(await quick('What is the capital of Peru?', null), ['Lima.', true], 'with the steps closed');
  assert.equal((await fetchMore(tool.id)).done, false, 'they are still being written');
  let got; for (let i = 0; i < 80 && !got?.done; i++) { got = await fetchMore(tool.id); await new Promise((r) => setTimeout(r, 100)); }
  assert.deepEqual([got.steps.map((s) => s.text), got.broken], [['Park.', 'Lift.', 'Turn.', 'Lower.', 'Drive.'], false], 'whole');
  // a model that goes quiet in the middle of them. Other steps, asked for on the same page, end these; those of another page do not
  Object.assign(lm, { lines: ['1. Park.\n2. Lift.\n', '3. Turn.\n'], pause: 30000 });
  const quiet = await ask('Walk me through changing a tyre', null, 'onephone1'); assert.ok(quiet.tool.id);
  assert.deepEqual(await quick('What is the capital of Peru?', about), ['Lima.', true]);
  Object.assign(lm, { lines: ['1. Mix.\n2. Bake.\n'], pause: 0 });
  const gone = lm.stopped; await ask('Walk me through baking bread', null, 'another22'); assert.equal((await fetchMore(quiet.tool.id)).done, false);
  // a wish for other steps that comes to nothing takes nothing away: only new steps come in the place of these
  lm.lines = ['Sorry.\n']; const none = await ask('Walk me through making tea', null, 'onephone1'); assert.ok(!none.tool, JSON.stringify(none));
  assert.deepEqual([(await fetchMore(quiet.tool.id)).done, lm.stopped], [false, gone]); lm.lines = ['1. Mix.\n2. Bake.\n'];
  await ask('Walk me through baking bread', null, 'onephone1'); assert.deepEqual([(await fetchMore(quiet.tool.id)).broken, lm.stopped], [true, gone + 1]);
  // "forget everything" ends a quiet one at the model too, at once
  Object.assign(lm, { lines: ['1. Park.\n2. Lift.\n', '3. Turn.\n'], pause: 30000 });
  await ask('Walk me through changing a tyre', null, 'onephone1'); await ask('Forget everything', null, 'onephone1');
  for (let i = 0; i < 40 && lm.stopped < gone + 2; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(lm.stopped, gone + 2); Object.assign(lm, { pause: 0, other: '' });
});

test('a model that gives no steps is said in plain words', async () => {
  Object.assign(lm, { lines: ['Sorry, no.'], pause: 0 });
  const got = await ask('walk me through changing a tyre', null);
  assert.equal(got.tool, undefined); assert.match(got.reply, /did not come up with steps/);
});

// ---- a step on the display comes first ----------------------------------------------------------
const TYRE = { kind: 'steps', title: 'Changing a tyre', need: ['a jack'], steps: ['Park.', 'Lift the car.', 'Turn the nuts.'], at: 2 };
const reset = () => fetch(`http://127.0.0.1:${port}/k/${KEY}/reset`, { method: 'POST' });

test('"continue" and "go on" go to the next step, whatever was asked before; "shorter" is about the step', async () => {
  Object.assign(lm, { lines: ['Use the jack.'], pause: 0 });
  const since = await mark(), tyre = { ...TYRE, since }, next = { kind: 'steps', do: 'go', by: 1, since };
  await reset();
  for (const before of ['', 'why is the sky blue']) {
    if (before) await ask(before, null);
    for (const text of ['Continue.', 'Go on', '继续']) { const { tool } = await ask(text, TYRE); assert.deepEqual({ ...tool, lang: undefined }, { ...next, lang: undefined }, `${text} after "${before}"`); }
    for (const text of ['Shorter', 'Explain that more simply', 'Tell me more', 'Say it in English', '用英语说']) {
      const got = await ask(text, { ...tyre, before: { q: 'how do I lift it', a: 'With care.' } });
      assert.equal(got.tool?.do, 'answer', `${text} after "${before}"`); assert.equal(got.tool.answer, 'Use the jack.');
      const sent = lm.requests.at(-1).messages; assert.match(sent[0].content, /Changing a tyre/); assert.equal(sent[2].content, 'With care.');
      if (text === '用英语说') assert.equal(sent.at(-1).content, text, 'no "answer in Chinese" with it');
    }
  }
  // without a step they are about the last answer, as always
  assert.equal((await ask('Shorter', null)).tool, undefined);
  await reset(); assert.match((await ask('Continue', null)).reply, /no answer yet/);
});

test('a command for the step on the display is not taken by something kept', async () => {
  const kept = { name: 'greedy', match: () => ({ do: 'show' }) };
  for (const [text, want] of [['What do I need?', { do: 'go', to: 0 }], ['需要什么', { do: 'go', to: 0 }], ['What is the next step?', { do: 'go', by: 1 }], ["What’s next?", { do: 'go', by: 1 }], ['下一步是什么？', { do: 'go', by: 1 }], ['start again from the beginning', { do: 'go', to: 1 }]]) {
    const aboutStep = FEATURES.filter((f) => f.onDisplay);
    assert.deepEqual((await featureFor(text, { about: TYRE, cfg: {} }, [kept, ...aboutStep])).asked, want, text);
    assert.equal((await featureFor(text, { about: null, cfg: {} }, [kept, ...aboutStep])).feature, kept, text);
  }
  assert.equal((await featureFor('How do I lift it?', { about: TYRE, cfg: {} }, [kept, ...FEATURES.filter((f) => f.onDisplay)])).feature, kept, 'a question still goes to whoever wants it');
});

test('"go to the last step" is the last one; "go back to the last step" the one before', async () => {
  for (const text of ['Go to the last step', 'Show me the last step', 'the last step']) assert.equal((await ask(text, TYRE)).tool.to, 'last', text);
  for (const text of ['Go back to the last step', 'previous step', 'Go to the previous step']) assert.equal((await ask(text, TYRE)).tool.by, -1, text);
});

test('a misheard timer: the right one takes its place, and "that is not what I said" stops it', async () => {
  for (const [wrong, right] of [['Set a timer for fifteen minutes', 'No, I said fifty minutes'], ['设一个十五分钟的计时器', '不对，我说的是五十分钟']]) {
    await reset(); assert.equal((await ask(wrong, null)).tool.instead, undefined);
    const { tool } = await ask(right, null);
    assert.deepEqual([tool.do, tool.seconds, tool.instead], ['start', 3000, [{ seconds: 900, label: '' }]], right);
    const { tool: other } = await ask('set a timer for five minutes', null); assert.equal(other.instead, undefined, 'a second timer is one of its own');
  }
  for (const [text, instead] of [['Set a timer for 13 minutes for the pasta', [{ seconds: 780, label: 'pasta' }]], ['set a timer for five minutes for the eggs and ten minutes for the pasta', [{ seconds: 300, label: 'eggs' }, { seconds: 600, label: 'pasta' }]]]) {
    const g = setUp(); g.tools.take(timer(1200, 'tea'));
    g.tools.take((await ask(text, null)).tool); g.tools.away();
    const no = await ask("That's not what I said", null), drawn = g.drawn.length;
    assert.deepEqual([no.tool.kind, no.tool.do, no.tool.instead], ['timer', 'stop', instead]); assert.match(no.reply, /say it again/);
    assert.equal(g.tools.take(no.tool), false, 'the page shows the reply itself'); assert.equal(g.drawn.length, drawn, 'nothing is drawn over it');
    g.tools.take({ kind: 'timer', do: 'show', lang: 'en' }); assert.match(g.said.at(-1), /^Tea: 20:00$/, 'only what was there before runs on');
    assert.equal((await ask("That's not what I said", null)).tool, undefined, 'only once');
  }
  await ask('show my timers', null); assert.equal((await ask("That's not what I said", null)).tool, undefined, 'nothing was started');
  const both = await ask('put milk on my list and give me 25 minutes for the report', null); assert.equal(both.tool.kind, 'did');
  assert.deepEqual((await ask("That's not what I said", null)).tool.instead, [{ seconds: 1500, label: 'report' }], 'a timer that was one of several orders');
});

test('"that is not what I said" says what it took away, and nothing when nothing was there any more', () => {
  const g = setUp(), T = (more) => ({ kind: 'timer', do: 'start', seconds: 300, label: '', lang: 'en', ...more }), wrong = (lang, ...instead) => { const tool = { kind: 'timer', do: 'stop', instead, lang }; assert.equal(g.tools.take(tool), false); return tool.gone; };
  const one = { seconds: 300, label: '' }, two = [{ seconds: 300, label: 'eggs' }, { seconds: 600, label: 'pasta' }];
  for (const [lang, single, both, reminder, all] of [['en', 'The timer is taken away.', 'The 2 timers are taken away.', 'The reminder is taken away.', 'What it started is taken away.'], ['zh', '计时已取消。', '这 2 个计时已取消。', '提醒已取消。', '刚才设的都已取消。'], ['zh-Hant', '計時已取消。', '這 2 個計時已取消。', '提醒已取消。', '剛才設的都已取消。']]) {
    g.tools.take(T()); g.tools.take(T()); assert.equal(wrong(lang, one), single, 'only the newer of two alike'); assert.equal(g.tools.timers.length, 1);
    assert.equal(wrong(lang, one), undefined, 'the one from before is not claimed, and stays'); assert.equal(g.tools.timers.length, 1);
    g.tools.take(T({ timers: two })); assert.equal(wrong(lang, ...two), both);
    g.tools.take(T({ timers: two })); g.tools.take({ kind: 'timer', do: 'stop', name: 'eggs', lang: 'en' }); assert.equal(wrong(lang, ...two), single, 'one of the two was stopped before');
    g.tools.take(T({ label: 'call mum', remind: true })); assert.equal(wrong(lang, { seconds: 300, label: 'call mum' }), reminder);
    g.tools.take(T({ timers: [two[0], { ...two[1], remind: true }] })); assert.equal(wrong(lang, ...two), all);
    g.tools.take({ kind: 'timer', do: 'stop', all: true, lang: 'en' });
  }
});

test('a misheard timer is taken away exactly, whatever else runs', () => {
  const g = setUp(), list = () => { g.tools.take({ kind: 'timer', do: 'show', lang: 'en' }); return g.said.at(-1); }, wrong = (...instead) => g.tools.take({ kind: 'timer', do: 'stop', instead, lang: 'en' });
  g.tools.take(timer(300, 'pasta')); g.tools.take(timer(300)); g.pass(5);
  assert.equal(wrong({ seconds: 300, label: '' }), false); assert.equal(list(), 'Pasta: 4:55', 'one of the same length, with a name, stays');
  // two that look the same: the newer one, also with a minute more on it
  g.tools.take(timer(300, 'pasta')); g.tools.up(); wrong({ seconds: 300, label: 'pasta' }); assert.equal(list(), 'Pasta: 4:55');
  // a correction puts the right one in its place, also when there is no room for one more
  for (let i = 0; i < 7; i++) g.tools.take(timer(900)); g.tools.take({ ...timer(3000), instead: [{ seconds: 900, label: '' }] });
  assert.equal(list().split('\n').length, 8); assert.match(list(), /50:00/);
  // the ninth was never started, so an older one like it is not what was misheard
  g.tools.take(timer(900)); assert.match(g.screen, /is the most/); wrong({ seconds: 900, label: '' }); assert.equal(list().split('\n').length, 8);
});

test('what is over is said to be over, not sent to the model', async () => {
  const asked = lm.requests.length;
  for (const about of [null, TYRE]) {
    for (const text of ['Stop the breathing exercise', 'end the breathing', '停止呼吸练习']) { const got = await ask(text, about); assert.equal(got.tool, undefined, text); assert.match(got.reply, /has ended|已结束/, text); }
    for (const text of ['忘掉步骤', '忘掉步驟', 'forget the steps']) assert.equal((await ask(text, about)).tool?.do, 'stop', text);
    assert.deepEqual([(await ask('forget the focus session', about)).tool?.kind, (await ask('忘掉番茄钟', about)).tool?.do], ['focus', 'stop']);
  }
  assert.equal(lm.requests.length, asked);
  for (const text of ['Why does breathing stop during sleep', 'how do I stop breathing so fast', '我忘了步骤']) assert.equal(stepsRequest(text), null, text);
});

test('a new conversation leaves the steps that are being written; "forget everything" ends them', async () => {
  const written = async (id) => { let got; for (let i = 0; i < 40 && !got?.done; i++) { got = await fetchMore(id); await new Promise((r) => setTimeout(r, 50)); } return [got.steps.length, got.broken]; };
  const slow = { lines: ['1. Park.\n', '2. Lift.\n', '3. Turn.\n', '4. Lower.\n'], pause: 200 };
  for (const how of [reset, () => ask('New conversation', null), () => ask('change the subject', null)]) {
    Object.assign(lm, slow); const { tool } = await ask('Walk me through changing a tyre', null); assert.ok(tool.id);
    await how(); assert.deepEqual(await written(tool.id), [4, false]);
  }
  Object.assign(lm, slow); const { tool } = await ask('Walk me through changing a tyre', null);
  assert.equal((await ask('Forget everything', null)).tool.do, 'forget');
  assert.deepEqual(await fetchMore(tool.id), { need: [], steps: [], done: true, broken: true }); lm.pause = 0;
});

test('forgetting at once (FORGET_AFTER_MIN=0) does not take away steps on their way or an offer on the display', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-steps-0-')), its = await freePort();
  const own = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs')], { env: cleanEnv({
    DATA_DIR: folder, SETTINGS_FILE: path.join(folder, 'settings.env'), PORT: String(its), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, LLM_MODEL: 'stand-in', STT_CMD: 'x', FORGET_AFTER_MIN: '0' }) });
  const at = (route) => `http://127.0.0.1:${its}/k/${KEY}/${route}`, headers = { 'Content-Type': 'application/json', 'X-Tools': Buffer.from('{"about":null}').toString('base64') };
  const post = async (route, body) => (await fetch(at(route), { method: 'POST', headers, body: JSON.stringify(body) })).json();
  try {
    for (let i = 0; i < 100; i++) { try { if ((await fetch(at('health'))).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
    Object.assign(lm, { lines: ['1. Park.\n', '2. Lift.\n', '3. Lower.\n'], pause: 200 });
    const { tool } = await post('ask-text', { text: 'Walk me through changing a tyre' }); assert.ok(tool.id);
    await post('ask-text', { text: 'Set a timer for five minutes' });
    let got; for (let i = 0; i < 40 && !got?.done; i++) { got = await (await fetch(at(`do/steps-more?id=${tool.id}`))).json(); await new Promise((r) => setTimeout(r, 50)); }
    assert.deepEqual([got.steps.length, got.broken], [3, false]);
    await post('pc/kept-switch', { on: true }); lm.pause = 0;
    const offer = await post('ask-text', { text: 'Remember that the door is red' }); await new Promise((r) => setTimeout(r, 200));
    await post('ask-text', { text: 'Why is the sky blue?' });
    assert.deepEqual(await post('do/kept-yes', { id: offer.tool.id }), { ok: true });
  } finally { await stopped(own); fs.rmSync(folder, { recursive: true, force: true }); }
});

test('steps: the first screen never counts past the last step, and a recipe cut off shows no total and says so', () => {
  const g = setUp();
  g.tools.take({ ...PANCAKES, need: [] }); for (let i = 0; i < 3; i++) g.tools.down();
  g.tools.away(); assert.match(g.tools.note, /step 3$/);
  g.tools.take({ ...PANCAKES, need: [], steps: PANCAKES.steps.slice(0, 2), broken: true });
  assert.match(g.screen, /^Step 1 {3}/);
  assert.doesNotMatch(g.screen, /did not arrive/, 'not before the last one that came');
  g.tools.down(); if (!/^Step 2 /.test(g.screen)) g.tools.down();
  assert.match(g.screen, /^Step 2 [\s\S]*The rest of the steps did not arrive\./);
});

test('list and cards: the Work IQ mark stands beside what else has to be said, and cards are not offered to be kept twice', async () => {
  // a canvas that only measures, so that the drawn screens are made; nothing is painted
  globalThis.document ??= { createElement: () => ({ getContext: () => ({ set font(f) {}, measureText: (s) => ({ width: s.length * 9 }) }) }) };
  const mark = '(not from Work IQ)', seen = [];
  const g = setUp({ post: () => new Promise((ok, no) => seen.push({ ok, no })), draw: (text, full, picture, drawn) => g.drawn.push(drawn ? [...drawn.texts.map((t) => t.text), ...drawn.pictures.map((p) => p.key)].join('\n') : text) });
  g.tools.take({ kind: 'list', do: 'start', title: 'Shopping', items: ['milk'], mark, lang: 'en' }); g.tools.tap();
  assert.match(g.screen, /1\/1 {3}All done! {3}\(not from Work IQ\)/);
  const deck = { kind: 'cards', do: 'start', title: 'Spanish', cards: [['gato', 'cat']], wanted: 10, mark, keep: true, lang: 'en' };
  g.tools.take(deck);
  assert.match(g.screen, /0\/1 {3}\(not from Work IQ\)\n[\s\S]*The AI wrote 1 good ones out of 10/);
  const toEnd = () => { g.tools.take(deck); g.tools.tap(); g.tools.up(); };
  const keep = () => { g.tools.down(); g.tools.down(); assert.match(g.screen, /> Keep these cards/); g.tools.tap(); };
  toEnd(); keep(); assert.doesNotMatch(g.screen, /Keep these cards/, 'not while it is being saved');
  await settle(); seen.shift().no(new Error('Close other programs that use it, then try again.')); await settle();
  assert.match(g.screen, /Keep these cards/, 'after a fault that passes it can be tried again');
  toEnd(); keep(); await settle(); seen.shift().no(new Error('While Work IQ is on, nothing from an answer is kept.')); await settle();
  assert.match(g.screen, /While Work IQ/); assert.doesNotMatch(g.screen, /Keep these cards/);
});

test('timers: a name is found as whole words, never as letters inside another', () => {
  const g = setUp(), say = (does, name) => g.tools.take({ kind: 'timer', do: does, name, lang: 'en' });
  g.tools.take(timer(300, 'tea')); g.tools.take(timer(600, 'Joanne')); g.tools.take(timer(900, 'Toner for Jade')); g.tools.take(timer(400, 'eggs'));
  say('stop', 'steak'); assert.match(g.screen, /There is no "steak timer"/, '"steak" is not "tea"');
  say('stop', 'Ann'); assert.match(g.screen, /There is no "Ann timer"/, '"Ann" is not "Joanne"');
  say('stop', "Jade's"); assert.match(g.screen, /Toner for Jade: stopped/);
  say('stop', 'egg'); assert.match(g.screen, /Eggs: stopped/);
});

test('timers: "take it back" after one that rang was tapped away takes no other timer away', () => {
  const g = setUp();
  g.tools.take(timer(60, 'tea')); g.pass(1); g.tools.take(timer(7200, 'roast')); g.pass(65);
  assert.ok(g.tools.rings); g.tools.tap();
  g.tools.take({ kind: 'timer', do: 'undo', lang: 'en' });
  assert.deepEqual(g.tools.timers.map((t) => t.label), ['roast']);
});
