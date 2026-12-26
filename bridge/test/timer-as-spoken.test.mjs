// Orders about timers as they are spoken in a kitchen: a time put right in the middle, "never mind" at the end, a timer
// called by its name. Said to the real server, with the real timer and list of the glasses and a stand-in model.
// Beside each kind stands what must not change: a question stays one, and a timer that runs keeps running.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';
import { duringSteps } from '../features/steps.mjs';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default];
let w;
const ends = [];
before(async () => { w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' }); });
after(async () => { for (const end of ends) await end(); });

/** Says one after the other on a page of its own: the timers and the lines there are then, and the last reply. */
async function say(...said) {
  let time = Date.now(), got;
  const tools = makeTools({ draw() {}, kinds, now: () => time, get: async () => ({}), post: async (name, body) => (await w.post(`do/${name}`, body ?? {}, { headers: { 'Content-Type': 'application/json' } })).json });
  await w.post('reset', {});
  for (const text of said) {
    time += 1000;
    tools.away();
    got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
    // what is started beside a result: the page does the same (glasses/did.js)
    for (const tool of [...(got.also ?? []).map((a) => a.tool), ...(got.tool?.kind === 'did' ? got.tool.also.map((a) => a.tool ?? a) : [])]) tools.behind(structuredClone(tool));
    if (got.tool && !['meant', 'did'].includes(got.tool.kind)) tools.take(structuredClone(got.tool));
    await new Promise((r) => setTimeout(r, 15));
  }
  return { timers: tools.timers.map((t) => `${t.label || '-'} ${Math.round(t.left / 60)}`).sort(), lines: (tools.list?.items ?? []).map((i) => i.text), reply: String(got.reply), tool: got.tool };
}
const POTATO = 'set a potato timer for 20 minutes';

test('a timer called by its name gets more time, and no second one starts', async () => {
  for (const s of ['the potato timer needs five more minutes', 'the potatoes need five more minutes', 'the potatoes want another five minutes', 'the potatoes need five minutes longer', 'the potato needs an extra five minutes'])
    assert.deepEqual((await say(POTATO, s)).timers, ['potato 25'], s);
  assert.deepEqual((await say('set a potatoes timer for 20 minutes', 'the potatoes need five more minutes')).timers, ['potatoes 25']);
  assert.deepEqual((await say(POTATO, 'set a rice timer for 10 minutes', 'the potatoes need five more minutes')).timers, ['potato 25', 'rice 10']);
  // another thing's name, a no and a question change nothing on this one
  for (const s of ['the potato salad needs five more minutes', 'the soup needs five more minutes']) assert.ok((await say(POTATO, s)).timers.includes('potato 20'), s);
  for (const s of ["the potatoes don't need five more minutes", 'do the potatoes need five more minutes?']) assert.deepEqual((await say(POTATO, s)).timers, ['potato 20'], s);
  assert.deepEqual((await say("the potatoes don't need five more minutes")).timers, []);
});

test('how long a timer called by its name still has is looked up on the glasses, a question about cooking is not', async () => {
  for (const s of ['how much longer do the potatoes need', 'how long do the potatoes have left', 'how long are the potatoes going to take', 'how long until the potatoes are done', 'how much longer for the potatoes'])
    assert.equal((await say(POTATO, s)).tool?.do, 'show', s);
  for (const s of ['how long do potatoes need to boil', 'how long do potatoes need', 'how long do the potatoes need to boil', 'how much longer does the rice need', 'how long do potatoes take'])
    assert.equal((await say(POTATO, s)).reply, 'MODEL', s);
  assert.equal((await say('how much longer do the potatoes need')).reply, 'MODEL', 'no such timer');
});

test('a time put right in the middle: the last one holds, the name stays, and nothing is called "not done"', async () => {
  for (const [s, want] of [['set a potato timer for twenty no thirty minutes', 'potato 30'], ['Set a potato timer for twenty, no, thirty minutes.', 'potato 30'], ['set a potato soup timer for an hour no fifty minutes', 'potato soup 50'],
    ['start a ten no fifteen minute gravy timer', 'gravy 15'], ['start a pie timer for ten i mean twenty minutes', 'pie 20'], ['set a carrot timer for ten minutes no make that twelve', 'carrot 12'], ['set a timer for twenty no thirty minutes', '- 30'],
    ['set a timer for ten minutes no twelve no fifteen', '- 15'], ['set a timer for the potatoes for twenty no thirty minutes', 'potatoes 30']]) {
    const got = await say(s);
    assert.deepEqual(got.timers, [want], s); assert.doesNotMatch(got.reply, /Not done/, s);
  }
  assert.deepEqual((await say('set a timer for ten minutes and one for five no six minutes')).timers, ['- 10', '- 6']);
  // the "a" of another thing is no time
  assert.match((await say('set a timer for five minutes, actually a potato timer')).timers.join(), / 5$/);
  assert.deepEqual((await say('set a timer for ten minutes sorry a rice timer')).timers, ['- 10']);
  const two = await say('set a timer for ten no fifteen minutes and add milk to my shopping list');
  assert.deepEqual([two.timers, two.lines], [['- 15'], ['milk']]);
});

test('"no, I said fifteen" after a time that was put right already', async () => {
  for (const [first, then, want] of [['set a leek timer for ten minutes no make that twelve', 'no i said fifteen', 'leek 15'], ['set a pea timer for ten minutes no twelve', 'no fifteen', 'pea 15'],
    ['set a timer for ten minutes no make that twelve', 'no i said fifteen minutes', '- 15'], ['set a leek timer for ten minutes', 'no i said fifteen', 'leek 15'], ['set a leek timer for ten minutes no make that twelve', 'no, i said leaf', 'leaf 12']])
    assert.deepEqual((await say(first, then)).timers, [want], `${first} / ${then}`);
});

test('the answer to "How long for the cake?" starts the timer of the cake', async () => {
  for (const [first, then, want] of [['set a timer for the cake', 'thirty five minutes', 'cake 35'], ['set a timer for the cake', 'for 35 minutes', 'cake 35'], ['set a timer for the cake', 'thirty five', 'cake 35'], ['can you set a timer for the cake', 'half an hour', 'cake 30'],
    ['set a cake timer', 'an hour', 'cake 60'], ['set a timer', 'thirty five minutes', '- 35']]) assert.deepEqual((await say(first, then)).timers, [want], `${first} / ${then}`);
  assert.equal((await say('set a timer for the cake', 'what is the capital of France')).reply, 'MODEL');
  assert.deepEqual((await say('set a timer for the cake', 'what is the capital of France', 'thirty five minutes')).timers.filter((t) => t.startsWith('cake')), [], 'asked too long ago');
});

test('several timers with their names in a row: each has its own, and none is called "not done"', async () => {
  for (const s of ['set three timers potatoes twenty minutes rice twelve minutes and beans eight minutes', 'Set three timers: potatoes twenty minutes, rice twelve minutes and beans eight minutes.', 'set three timers potatoes twenty minutes and rice twelve minutes and beans eight minutes']) {
    const got = await say(s);
    assert.deepEqual(got.timers, ['beans 8', 'potatoes 20', 'rice 12'], s); assert.doesNotMatch(got.reply, /Not done/, s);
  }
});

test('called off in the same breath: nothing starts, and what runs goes on', async () => {
  for (const s of ['never mind', 'actually never mind', "no wait don't", 'oh forget it', 'no stop', 'actually no', "no no don't do that"]) {
    const got = await say(`set a timer for ten minutes ${s}`);
    assert.deepEqual([got.timers, got.reply], [[], 'OK, nothing was set.'], s);
  }
  for (const s of ["Set a timer for ten minutes. No, don't.", "set a timer for ten minutes, no, don't.", 'Set a timer for ten minutes, actually no.', 'set a potato timer for ten minutes never mind', 'start a ten minute timer never mind', 'set a timer for ten minutes for the rice never mind'])
    assert.deepEqual((await say(s)).timers, [], s);
  assert.deepEqual((await say('set a rice timer for 5 minutes', 'set a timer for ten minutes never mind')).timers, ['rice 5']);
  // the same words where they belong to the order
  for (const [s, want] of [['set a timer for ten minutes to stop', 'stop 10'], ["set a timer for ten minutes and don't forget the rice", '- 10'], ['set a timer for ten minutes no five', '- 5']]) assert.deepEqual((await say(s)).timers, [want], s);
});

test('"add rice and set a timer" with the list on the display: both are done', async () => {
  const open = ['make a shopping list', 'add milk'];
  for (const s of ['add rice and set a timer for ten minutes', 'add rice then set a ten minute timer', 'set a timer for ten minutes and add rice']) {
    const got = await say(...open, s);
    assert.deepEqual([got.timers, got.lines.slice(-2)], [['- 10'], ['milk', 'rice']], s); assert.doesNotMatch(got.reply, /Not done/, s);
  }
  // more time is no line of a list, and without a list on the display nothing is put on one
  assert.ok(!(await say(POTATO, ...open, 'add five minutes and set a timer for ten minutes')).lines.some((l) => /five/.test(l)));
  const none = await say('add rice and set a timer for ten minutes');
  assert.deepEqual([none.timers, none.lines], [['- 10'], []]); assert.match(none.reply, /Not done: add rice/);
});

test('the step of a recipe is shown again, however it is asked for', () => {
  for (const s of ['repeat that step', 'repeat this step', 'read that step again', 'what does it say again', 'read it again', 'repeat the step', 'say that again']) assert.deepEqual(duringSteps(s), { do: 'show' }, s);
  for (const s of ['what does it say about salt', 'why do i repeat this step', 'do i repeat that step', 'read me my notes again']) assert.deepEqual(duringSteps(s), { do: 'ask' }, s);
});
