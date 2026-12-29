// Short, plain orders to a timer that is spoken of as one: "make the pasta timer two minutes shorter" changes the pasta
// timer and starts no other; a name that no timer has is said not to be there, and the one that runs goes on; and "stop the
// timer" takes no reminder away. Said to the real server, with the real timer of the glasses and a stand-in model.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const kinds = [(await import('../glasses/timer.js')).default, (await import('../glasses/list.js')).default];
// a time zone in which it is now about ten in the morning, so that "at 5 pm" is later today
const off = ((new Date().getUTCHours() - 10 + 36) % 24) - 12, ZONE = encodeURIComponent(off ? `Etc/GMT${off > 0 ? '+' : ''}${off}` : 'UTC');
let w;
const ends = [];
before(async () => { w = await watched({ after: (fn) => ends.push(fn) }, { answer: 'MODEL' }); });
after(async () => { for (const end of ends) await end(); });

/** Says one after the other on a page of its own. timers: "pasta 480" is the pasta with eight minutes left; screen: what is drawn last. */
async function session(...said) {
  let time = Date.now(), screen = '', got;
  const tools = makeTools({ draw(s) { screen = String(s); }, kinds, now: () => time, post: async () => ({}) });
  await w.post('reset', {});
  for (const text of said) {
    if (text === '<rings>') { time += 5 * 60000 + 500; tools.tick(); continue; }          // the timer of five minutes is up
    tools.away();
    got = await w.ask(text, { query: `zone=${ZONE}`, headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
    if (got.tool) tools.take(got.tool);
  }
  return { reply: got.reply, screen, timers: tools.timers.map((t) => `${t.label || '-'} ${t.at ? 'at' : t.left}${t.paused ? ' paused' : ''}`).sort() };
}
const PASTA = 'set a pasta timer for ten minutes', TEA = 'set a tea timer for five minutes', NOODLES = '定一个十分钟的煮面计时器', NOODLES_TW = '定一個十分鐘的煮麵計時器', MOM = 'remind me at 5 pm to call Mom', PILLS = '下午五点提醒我吃药';
const all = async (first, rows) => { for (const [said, ...want] of rows) { const got = await session(...first, said); assert.deepEqual(got.timers, want, `${said}: ${got.reply}`); } };

test('more or less time, or another length, for the timer that is named: that one changes and none is started', async () => {
  await all([PASTA], [
    ['make the pasta timer two minutes shorter', 'pasta 480'], ['make the pasta timer a minute longer', 'pasta 660'], ['make the pasta timer one minute shorter', 'pasta 540'], ['make the pasta timer two minutes longer', 'pasta 720'],
    ['shorten the pasta timer by two minutes', 'pasta 480'], ['reduce the pasta timer by two minutes', 'pasta 480'], ['cut the pasta timer by two minutes', 'pasta 480'], ['make the pasta timer shorter by two minutes', 'pasta 480'],
    ['extend the pasta timer by two minutes', 'pasta 720'], ['two more minutes on the pasta timer', 'pasta 720'], ['the pasta timer needs two more minutes', 'pasta 720'], ['can you make the pasta timer two minutes longer?', 'pasta 720'],
    ['no, make the pasta timer two minutes shorter', 'pasta 480'], ['make the pasta timer an hour and a half longer', 'pasta 6000'], ['take a minute off the pasta timer', 'pasta 540'],
    ['cut the pasta timer to two minutes', 'pasta 120'], ['extend the pasta timer to twenty minutes', 'pasta 1200'], ['make the pasta timer two minutes', 'pasta 120'],
    ['make my timer two minutes shorter', 'pasta 480'], ['make the timer a minute longer', 'pasta 660'], ['shorten the timer by two minutes', 'pasta 480'], ['shorten the timer to five minutes', 'pasta 300'],
  ]);
  await all([PASTA, TEA], [['make the pasta timer two minutes shorter', 'pasta 480', 'tea 300'], ['make the tea timer a minute longer', 'pasta 600', 'tea 360'], ['shorten the pasta timer to five minutes', 'pasta 300', 'tea 300']]);
});

test('the same in Chinese, in Simplified and in Traditional characters', async () => {
  await all([NOODLES], [['把煮面计时器缩短两分钟', '煮面 480'], ['让煮面计时器长一分钟', '煮面 660'], ['煮面计时器短两分钟', '煮面 480'], ['延长煮面计时器两分钟', '煮面 720'], ['缩短煮面计时器两分钟', '煮面 480'], ['给煮面计时器加一分钟', '煮面 660'], ['把煮面计时器缩短到五分钟', '煮面 300'], ['延长计时器两分钟', '煮面 720']]);
  await all([NOODLES_TW], [['把煮麵計時器縮短兩分鐘', '煮麵 480'], ['把煮麵計時器延長兩分鐘', '煮麵 720'], ['延長煮麵計時器兩分鐘', '煮麵 720'], ['煮麵計時器減兩分鐘', '煮麵 480'], ['把煮麵計時器縮短到五分鐘', '煮麵 300']]);
});

test('a name that no timer has: the glasses say so, none is started and the one that runs goes on', async () => {
  for (const said of ['make the tea timer a minute longer', 'make the tea timer two minutes shorter', 'shorten the tea timer by two minutes', 'extend the tea timer to twenty minutes', 'the tea timer needs two more minutes',
    'tea timer off', 'turn the tea timer off', 'shut the tea timer off', 'close the tea timer', 'the tea timer is done', "I'm done with the tea timer", 'no more tea timer', 'put the tea timer on hold', 'start the tea timer again', 'stop the tea timer']) {
    const got = await session(PASTA, said);
    assert.deepEqual(got.timers, ['pasta 600'], said); assert.match(got.screen, /There is no "tea timer"/, said);
  }
  for (const said of ['把泡茶计时器延长两分钟', '把泡茶计时器缩短两分钟', '延长泡茶计时器两分钟', '把泡茶计时器缩短到五分钟', '把泡茶计时器停了', '泡茶计时器停掉', '把泡茶的计时器关了', '泡茶计时器不要了', '泡茶计时器可以停了']) {
    const got = await session(NOODLES, said);
    assert.deepEqual(got.timers, ['煮面 600'], said); assert.match(got.screen, /没有"泡茶/u, said);
  }
  for (const said of ['把泡茶計時器縮短兩分鐘', '把泡茶計時器停了', '暫停泡茶計時器']) assert.deepEqual((await session(NOODLES_TW, said)).timers, ['煮麵 600'], said);
  // and with none at all
  for (const said of ['make the pasta timer two minutes shorter', 'make the timer two minutes longer', 'change the timer to five minutes', '把煮面计时器延长两分钟', '把煮麵計時器縮短兩分鐘']) assert.deepEqual((await session(said)).timers, [], said);
});

test('"stop the timer" with only a reminder for a time of day: the reminder stays, and it is said how to remove it', async () => {
  for (const said of ['stop the timer', 'cancel the timer', 'turn off the timer', 'pause the timer', 'restart the timer', 'add five minutes to the timer', 'take five minutes off the timer', 'make the timer five minutes longer']) {
    const got = await session(MOM, said);
    assert.deepEqual(got.timers, ['call Mom at'], said); assert.match(got.reply, /^No timer is running\. Your reminder stays\./, said);
  }
  // what does mean it, and a reminder that was set as a timer
  for (const said of ['stop', 'cancel it', 'cancel the reminder', 'stop the call Mom timer', 'stop the alarm']) assert.deepEqual((await session(MOM, said)).timers, [], said);
  for (const said of ['取消提醒', '取消闹钟', '关掉闹钟']) assert.deepEqual((await session(PILLS, said)).timers, [], said);
  assert.deepEqual((await session('set a timer for 5 pm', 'stop the timer')).timers, []);
});

test('without "by", without a name, and 改成: the one that runs is changed, and what is said is what happens', async () => {
  await all([PASTA], [
    ['shorten the timer two minutes', 'pasta 480'], ['cut the pasta timer two minutes', 'pasta 480'], ['cut the pasta timer down to five minutes', 'pasta 300'], ['the pasta timer two minutes longer', 'pasta 720'], ['I want the pasta timer two minutes longer', 'pasta 720'],
    ["don't make the pasta timer five minutes", 'pasta 600'], ["don't shorten the pasta timer two minutes", 'pasta 600'],
  ]);
  await all([NOODLES], [['把计时器改成五分钟', '煮面 300'], ['将计时器改成五分钟', '煮面 300'], ['把煮面计时器调成五分钟', '煮面 300'], ['别延长煮面计时器两分钟', '煮面 600'], ['不要改煮面计时器', '煮面 600'], ['不要动计时器', '煮面 600'], ['别动煮面计时器', '煮面 600']]);
  await all([NOODLES_TW], [['把煮麵計時器改成五分鐘', '煮麵 300'], ['將計時器改成五分鐘', '煮麵 300']]);
  // two, and none is meant clearly: the glasses ask, and the answer does not claim a change
  const two = await session(NOODLES, '定一个五分钟的泡茶计时器', '把计时器缩短两分钟');
  assert.deepEqual(two.timers, ['泡茶 300', '煮面 600']); assert.doesNotMatch(two.reply, /减2/u); assert.match(two.screen, /哪一个/u);
  const eggs = await session('set an eggs timer for eight minutes', 'set an egg noodles timer for five minutes', 'shorten the egg timer to two minutes');
  assert.deepEqual(eggs.timers, ['egg noodles 300', 'eggs 480']); assert.doesNotMatch(eggs.reply, /Changed/);
  // longer than a timer can be
  assert.deepEqual((await session(PASTA, 'extend the pasta timer to thirty hours')).timers, ['pasta 600']);
});

test('a reminder for a time of day beside a timer: "the timer" is the timer, and no reminder is made into one', async () => {
  for (const first of [[PASTA, MOM], [MOM, PASTA]]) await all(first, [['change the timer to five minutes', 'call Mom at', 'pasta 300'], ['make the timer two minutes longer', 'call Mom at', 'pasta 720'], ['shorten the timer by two minutes', 'call Mom at', 'pasta 480']]);
  await all(['set a timer for ten minutes', MOM], [['change the timer to five minutes', '- 300', 'call Mom at'], ['make the timer two minutes longer', '- 720', 'call Mom at']]);
  for (const [first, said, stays] of [[MOM, 'change the call Mom timer to five minutes', 'call Mom at'], ['remind me at 5 pm to buy pasta', 'shorten the pasta timer to five minutes', 'buy pasta at'], ['remind me at 5 pm to buy pasta', 'make the pasta timer two minutes shorter', 'buy pasta at'], [PILLS, '把吃药计时器缩短到五分钟', '吃药 at'], ['set a timer for 5 pm', 'change the timer to five minutes', '- at']]) {
    const got = await session(first, said);
    assert.deepEqual(got.timers, [stays], said); assert.match(got.reply, /^Nothing was changed\.|^什么都没改。/u, said);
  }
  // 推迟: it is not moved yet, but no timer is started for it
  for (const said of ['提醒推迟十分钟', '把提醒推迟十分钟', '把吃药的提醒推迟十分钟', '把闹钟推迟十分钟']) assert.deepEqual((await session(PILLS, said)).timers, ['吃药 at'], said);
});

test('"turn the first timer off" is "stop the first timer": the one that was set last is not taken away', async () => {
  await all([PASTA, TEA], [['turn the first timer off', 'tea 300'], ['turn the ten minute timer off', 'tea 300'], ['turn the pasta timer off', 'tea 300'], ['turn the other timer off', 'pasta 600', 'tea 300'], ['turn the kitchen timer off', 'pasta 600', 'tea 300']]);
  await all([PASTA], [['turn the ten minute timer off'], ['turn the kitchen timer off'], ['turn the timer off']]);
});

test('"the first timer" is none of the reminders, and "the first reminder" none of the timers', async () => {
  await all([MOM, TEA], [
    ['turn the first timer off', 'call Mom at'], ['stop the first timer', 'call Mom at'], ['pause the first timer', 'call Mom at', 'tea 300 paused'], ['make the first timer two minutes shorter', 'call Mom at', 'tea 180'],
    ['stop the first reminder', 'tea 300'], ['stop the second reminder', 'call Mom at', 'tea 300'], ['stop the second timer', 'call Mom at', 'tea 300'],
  ]);
  await all([MOM, 'remind me at 5:30 pm to lock up', TEA], [['cancel the second reminder', 'call Mom at', 'tea 300']]);
  await all([PASTA, TEA], [['stop the second timer', 'pasta 600']]);
  assert.deepEqual((await session(TEA, 'stop the first reminder')).timers, ['tea 300']);
});

test('a timer that has just rung, with a reminder beside it: "the timer" is the one that rang', async () => {
  for (const [said, left] of [['extend the timer to fifteen minutes', 599], ['make the timer two minutes longer', 120], ['make the timer five minutes', 300]]) {
    const got = await session(MOM, TEA, '<rings>', said);
    assert.equal(got.timers.length, 2, `${said}: ${got.reply}`); assert.equal(got.timers[0], 'call Mom at', said);
    assert.ok(Math.abs(Number(got.timers[1].split(' ')[1]) - left) <= 2, `${said}: ${got.timers[1]}`);
  }
  // it is over: "the timer" is still not the reminder
  assert.deepEqual((await session(MOM, TEA, '<rings>', 'stop', 'stop the timer')).timers, ['call Mom at']);
});

test('what was understood before stays so: words before an order are no name, and a timer without a name can be any', async () => {
  for (const said of ['快取消计时器', '还是取消计时器吧', '谢谢计时器不要了', '快把计时器停了', '好了计时器关掉吧']) assert.deepEqual((await session(NOODLES, said)).timers, [], said);
  assert.deepEqual((await session(NOODLES_TW, '還是取消計時器吧')).timers, []);
  await all(['set a timer for ten minutes'], [['turn the oven timer off'], ["I'm done with the egg timer"]]);
  await all([PASTA], [['turn that annoying timer off'], ['just stop timer'], ['thanks timer off']]);
  assert.deepEqual((await session('make the tea timer five minutes')).timers, ['tea 300']);
  assert.deepEqual((await session('set a timer for 5 pm for the pasta', 'cancel the timer')).timers, []);
  assert.deepEqual((await session('remind me at 5 pm to buy milk', 'add milk to my shopping list', 'show my shopping list', 'remove buy milk')).timers, []);
});

test('"remove pasta" with the list on the display takes it off the list, and the pasta timer goes on', async () => {
  const list = ['add pasta to my shopping list', PASTA, 'show my shopping list'];
  assert.deepEqual((await session(...list, 'remove pasta')).timers, ['pasta 600']);
  assert.deepEqual((await session(...list, 'cancel the pasta timer')).timers, []);
  for (const first of [[PASTA], [PASTA, 'add milk to my shopping list', 'show my shopping list']]) assert.deepEqual((await session(...first, 'remove pasta')).timers, []);
  assert.deepEqual((await session(MOM, 'cancel the reminder')).timers, []);
});

test('near sentences that mean something else are what they were', async () => {
  await all([PASTA], [
    ['set a pasta timer for two minutes', 'pasta 120', 'pasta 600'], ['make a pasta timer for two minutes', 'pasta 120', 'pasta 600'], ['set a tea timer for two minutes', 'pasta 600', 'tea 120'], ['make a tea timer two minutes', 'pasta 600', 'tea 120'],
    ["don't make the pasta timer two minutes longer", 'pasta 600'], ['did you make the pasta timer two minutes longer?', 'pasta 600'], ['how do I make the pasta timer two minutes longer?', 'pasta 600'],
    ['make the meeting two minutes shorter', 'pasta 600'], ['cut the pasta into two minute pieces', 'pasta 600'],
    ['stop my timer'], ['stop this timer'], ['stop timer'], ['please finish timer'], ['timer off'], ['pasta timer off'], ['kitchen timer off'], ['turn the pasta timer off'],
  ]);
  await all([NOODLES], [['设一个两分钟的煮面计时器', '煮面 120', '煮面 600'], ['不要把煮面计时器延长两分钟', '煮面 600'], ['不要停煮面计时器', '煮面 600'], ['把这个计时器停了'], ['把刚才的计时器停了'], ['把计时器停了'], ['把煮面计时器停了'], ['把所有计时器停了']]);
});
