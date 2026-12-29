// Orders about timers as they are spoken in a kitchen: a time put right in the middle, "never mind" at the end, a timer
// called by its name. Said to the real server, with the real timer and list of the glasses and a stand-in model.
// Beside each kind stands what must not change: a question stays one, and a timer that runs keeps running.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { meaning } from '../features/talk.mjs';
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

const TWO = ['set a pasta timer for 10 minutes', 'set a fish timer for 20 minutes'], ZH_TWO = ['煮面计时10分钟', '煎鱼计时20分钟'];
test('with two timers, the time goes to the one that is named, and the answer says which', async () => {
  for (const s of ["the pasta isn't done, five more minutes", 'the pasta is not done, five more minutes', 'the pasta timer, five more minutes', 'add five minutes to the timer, the pasta is still hard']) {
    const got = await say(...TWO, s);
    assert.deepEqual([got.timers, got.reply], [['fish 20', 'pasta 15'], '5 more minutes for pasta.'], s);
  }
  const set = await say(...TWO, "the pasta isn't done, make it fifteen minutes");
  assert.deepEqual([set.timers, set.reply], [['fish 20', 'pasta 15'], 'Changed pasta to 15 minutes.']);
  for (const s of ['煮面那个还没好，再加五分钟', '再加五分钟，煮面还硬着呢']) {
    const got = await say(...ZH_TWO, s);
    assert.deepEqual([got.timers, got.reply], [['煎鱼 20', '煮面 15'], '给煮面加5分钟。'], s);
  }
  assert.deepEqual((await say('煮麵計時10分鐘', '煎魚計時20分鐘', '煮麵那個還沒好，再加五分鐘')).timers, ['煎魚 20', '煮麵 15']);
  assert.deepEqual((await say('set a potato timer for 10 minutes', 'set a sweet potato timer for 20 minutes', "the sweet potato isn't done, five more minutes")).timers, ['potato 10', 'sweet potato 25']);
  // no name: the one that was set last, as before; one timer: that one
  assert.deepEqual((await say(...TWO, 'five more minutes')).timers, ['fish 25', 'pasta 10']);
  assert.deepEqual((await say(...ZH_TWO, '再加五分钟')).timers, ['煎鱼 25', '煮面 10']);
  assert.deepEqual((await say(TWO[0], "the pasta isn't done, five more minutes")).timers, ['pasta 15']);
});

test('"再来一个蒸蛋的计时器" is one more timer, with its name and without the words before it', async () => {
  for (const [s, timer] of [['再来一个蒸蛋的计时器，十二分钟', '蒸蛋 12'], ['再加一个烤箱的计时器，十分钟', '烤箱 10'], ['再来一个十二分钟的蒸蛋计时器', '蒸蛋 12'], ['再定一个烤箱计时器二十分钟', '烤箱 20'], ['再開一個烤箱的計時器，二十分鐘', '烤箱 20'], ['再给我来一个面包计时器，五分钟', '面包 5']]) {
    const got = await say(ZH_TWO[0], s), first = (await say(ZH_TWO[0])).timers;
    assert.deepEqual(got.timers, [...first, timer].sort(), s);
  }
  // more time for the one that runs, and more time for one by its name, stay what they were
  assert.deepEqual((await say(...ZH_TWO, '再加五分钟')).timers, ['煎鱼 25', '煮面 10']);
  assert.deepEqual((await say(...ZH_TWO, '给煮面计时器再加五分钟')).timers, ['煎鱼 20', '煮面 15']);
  assert.deepEqual((await say(...ZH_TWO, '再加五分钟煮面计时器')).timers, ['煎鱼 20', '煮面 15']);
});

test('"not for the bath", or two names: nothing is changed, and the sentence it offers works', async () => {
  for (const [s, offered] of [['five more minutes, not for the fish', 'add 5 minutes to the pasta timer'], ["the pasta is done but the fish isn't, five more minutes", 'add 5 minutes to the pasta timer']]) {
    const got = await say(...TWO, s);
    assert.deepEqual(got.timers, ['fish 20', 'pasta 10'], s); assert.ok(got.reply.startsWith('Nothing was changed.') && got.reply.includes(offered), got.reply);
    assert.deepEqual((await say(...TWO, s, offered)).timers, ['fish 20', 'pasta 15'], offered);
  }
  const zh = await say(...ZH_TWO, '加五分钟，别动煎鱼');
  assert.deepEqual(zh.timers, ['煎鱼 20', '煮面 10']); assert.match(zh.reply, /^什么都没有改。.*给煮面加5分钟/);
  assert.deepEqual((await say(...ZH_TWO, '加五分钟，别动煎鱼', '给煮面加5分钟')).timers, ['煎鱼 20', '煮面 15']);
  const one = await say('set a bath timer for 10 minutes', 'five more minutes, not for the bath');
  assert.deepEqual([one.timers, one.reply], [['bath 10'], 'Nothing was changed. No other timer is running.']);
});

test('"rice timer off" stops the rice, and never takes away the one that was set last', async () => {
  const two = ['set a rice timer for 10 minutes', 'set a bath timer for 20 minutes'];
  for (const s of ['rice timer off', 'rice countdown off', 'scrap my rice countdown', 'my rice timer off please']) assert.deepEqual((await say(...two, s)).timers, ['bath 20'], s);
  assert.deepEqual((await say(...two, 'bath timer off')).timers, ['rice 10']);
  assert.deepEqual((await say('米饭计时10分钟', '洗澡计时20分钟', '米饭的倒计时不要了')).timers, ['洗澡 20']);
  // not surely the rice's: asked. No name at all, right after one was set: that one, as before
  assert.deepEqual((await say(...two, 'fried rice timer off')).timers, ['bath 20', 'rice 10']);
  assert.deepEqual((await say(...two, 'scrap that')).timers, ['rice 10']);
});

test('an order to stop that is taken back with "wait, I changed my mind" stops nothing', async () => {
  for (const s of ['cancel the tea timer, wait, I changed my mind', 'cancel the tea timer. Actually, I changed my mind.', 'stop the timer, sorry, changed my mind', 'cancel the tea timer, no, I changed my mind', "cancel the tea timer, but I've changed my mind", 'cancel the tea timer wait i changed my mind']) {
    const got = await say('set a tea timer for 10 minutes', s);
    assert.deepEqual(got.timers, ['tea 10'], s); assert.match(got.reply, /You took that back/, s);
  }
  assert.deepEqual((await say('make a shopping list', 'add milk', 'take milk off the list, wait, I changed my mind')).lines.slice(-1), ['milk']);
  // alone it is the reason for the order (test/taking-back.test.mjs), and in front of it as well
  for (const s of ['cancel the tea timer, I changed my mind', 'wait, I changed my mind, cancel the tea timer']) assert.deepEqual((await say('set a tea timer for 10 minutes', s)).timers, [], s);
});

test('"make it fifteen" after a length changes that timer; after "a timer for the rice" it is the answer to "How long?"', async () => {
  for (const [first, then, after] of [
    ['set a timer for ten minutes', 'make it fifteen', ['- 15']], ['set a timer for ten minutes', 'make it an hour', ['- 60']], ['can you set a timer for twenty minutes', 'make it 25', ['- 25']],
    ['set a timer for ten minutes for the pasta', 'make it fifteen', ['pasta 15']], ['set a timer for the rice', 'make it fifteen', ['rice 15']], ['set a timer for the rice', 'ten', ['rice 10']],
    ['set a timer for seven', 'eight', ['- 7']],
  ]) assert.deepEqual((await say(first, then)).timers, after, `${first} / ${then}`);
  // a time of day is no name either (what "noon" itself starts depends on the hour)
  for (const [first, then] of [['set a timer for noon', 'one'], ['set a timer for tomorrow', 'ten']]) assert.doesNotMatch((await say(first, then)).timers.join(), /noon|tomorrow/, first);
});

test('a length beside the word timer names that timer, and is not the time that is added', async () => {
  const ten = 'set a timer for 10 minutes', long = 'set a timer for 25 minutes', rice = 'set a rice timer for 10 minutes', forty = 'set a 40 minute timer';
  for (const [said, after] of [
    [[forty, 'add five minutes to the 40 minute timer'], ['- 45']], [[ten, long, 'add five minutes to the 10 minute timer'], ['- 15', '- 25']], [[ten, long, 'add five minutes'], ['- 10', '- 30']],
    [[rice, forty, 'take five minutes off the 40 minute timer'], ['- 35', 'rice 10']], [[rice, forty, 'make the 40 minute timer thirty minutes'], ['- 30', 'rice 10']],
    [[forty, 'make a 10 minute timer'], ['- 10', '- 40']], [[forty, 'add five minutes'], ['- 45']],
  ]) assert.deepEqual((await say(...said)).timers, after, said.join(' / '));
});

test('"an hour and ten" is seventy minutes, for a timer and for a reminder, and "an hour and ten people" is an hour', async () => {
  for (const [said, after] of [
    ['remind me in an hour and ten to call mum', ['call mum 70']], ['remind me in one hour ten to call mum', ['call mum 70']], ['set a timer for an hour and ten', ['- 70']], ['set a rice timer for an hour and ten', ['rice 70']],
    ['remind me in an hour to call mum', ['call mum 60']], ['set timers for an hour and for ten minutes', ['- 10', '- 60']],
  ]) { const got = await say(said); assert.deepEqual(got.timers.map((x) => x.toLowerCase()), after, `${said}: ${got.reply}`); assert.doesNotMatch(got.reply, /Not done/, said); }
  for (const s of ['remind me in an hour and ten people to greet', 'remind me in an hour and two people to greet']) assert.match((await say(s)).timers.join(), / 60$/, s);
});

test('a sentence about something else that holds a length changes no timer and no reminder: English and Chinese', async () => {
  const ELSE = ["I've put the wash on, it's an hour and ten", "The bus is late, it's ten minutes", "I'm at the dentist, it'll be half an hour", 'The pasta is in, it needs nine minutes', "Lunch is at Sam's, that's twenty-five minutes by car", 'Priya called, it was an hour',
    "The film was good and it was ninety minutes", "Priya said it's an hour", 'my boss wants to make it half an hour', 'Dinner is late, ten more minutes', '我把衣服洗上了，要一个小时', '去机场要四十分钟', '会开了一个小时', '公交车晚点了，要十分钟', '面下锅了，要九分钟', '电影不错，是九十分钟', '还要十分钟才到'];
  for (const [start, runs] of [['set a timer for 20 minutes', '- 20'], ['set a tea timer for 20 minutes', 'tea 20'], ['remind me in 20 minutes to call mum', 'call mum 20'], ['定一个20分钟的蛋糕计时器', '蛋糕 20']]) for (const s of ELSE) assert.deepEqual((await say(start, s)).timers, [runs], `${start} / ${s}`);
});

test('what puts the time right, a clear order, and the name of that very timer still change it', async () => {
  const plain = 'set a timer for 20 minutes';
  for (const [first, then, after] of [
    [plain, 'make it fifteen', '- 15'], [plain, "no, it's an hour and ten", '- 70'], [plain, 'sorry, it should be 25 minutes', '- 25'], [plain, "it's 70 minutes", '- 70'], [plain, 'oh wait, it needs twelve minutes', '- 12'], [plain, "it's too short, it should be thirty minutes", '- 30'],
    [plain, 'Mum called, make it half an hour', '- 30'], [plain, "the rice isn't done, five more minutes", '- 25'], [plain, "the kids are not finished, give it five more minutes", '- 25'], [plain, "it's still pink in the middle, let's give her another, I dunno, seven minutes", '- 27'],
    ['set a wash timer for 20 minutes', "I've put the wash on, it's an hour and ten", 'wash 70'], [plain, '改成十五分钟', '- 15'], [plain, '应该是二十五分钟', '- 25'], [plain, '不是二十分钟，是四十分钟', '- 40'], [plain, '孩子们还没有写完，请再延长三分钟', '- 23'], [plain, '饭还没好，再加五分钟', '- 25'], [plain, '再等五分钟', '- 25'], [plain, 'do not make it an hour', '- 20'], [plain, "don't change it to an hour", '- 20'], [plain, "don't change the timer to an hour", '- 20'], ['定一个20分钟的洗衣计时器', '洗衣要三十分钟', '洗衣 30'],
  ]) assert.deepEqual((await say(first, then)).timers, [after], `${first} / ${then}`);
});

test('a long number or a word said over and over is read at once', () => {
  const timers = [{ seconds: 1200, label: '', left: 1100 }];
  for (const s of [`${'1'.repeat(60)}x, it is ten minutes`, `${'还是'.repeat(60)}猫，要十分钟`, `${'let me it by '.repeat(40)}cat, it is ten minutes`]) {
    const from = performance.now(); meaning(s, { about: { kind: 'timer', timers }, timers, has: ['timer'], last: null, apps: [], calendar: false });
    assert.ok(performance.now() - from < 2000, s.slice(0, 20));
  }
});

test('"and timer for six minutes", said after another order: the "and" is no name, and a name after it stays one', async () => {
  for (const s of ['and timer for six minutes', 'And timer, six minutes.', 'and then timer for six minutes', 'also timer for six minutes', 'and another timer for six minutes']) assert.deepEqual((await say(POTATO, s)).timers, ['- 6', 'potato 20'], s);
  assert.deepEqual((await say(POTATO, 'and pasta timer for six minutes')).timers, ['pasta 6', 'potato 20']);
  assert.deepEqual((await say('pasta timer for six minutes')).timers, ['pasta 6']);
});
