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
async function session(...said) { return (await steps(...said)).at(-1); }
/** The same, with what is there after each sentence. */
async function steps(...said) {
  let time = Date.now(), screen = '', got; const after = [];
  const tools = makeTools({ draw(s) { screen = String(s); }, kinds, now: () => time, post: async () => ({}) });
  await w.post('reset', {});
  for (const text of said) {
    if (text === '<rings>') { time += 5 * 60000 + 500; tools.tick(); time += 1500; tools.tick(); }          // the timer of five minutes is up, and was seen to be
    else {
      tools.away();
      got = await w.ask(text, { query: `zone=${ZONE}`, headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool) tools.take(got.tool);
    }
    after.push({ whole: got, reply: got?.reply, screen, timers: tools.timers.map((t) => `${t.label || '-'} ${t.at ? 'at' : t.left}${t.paused ? ' paused' : ''}`).sort() });
  }
  return after;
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
    assert.deepEqual(got.timers, ['call Mom at'], said); assert.match(got.screen, /^No timer is running\. Your reminder stays\./, said);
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

// The whole table: everything that is done to "the timer", with every mix of timers and reminders there is. A reminder changes in none of it.
const RICE = 'set a rice timer for twenty minutes', IN_TEN = 'remind me in ten minutes to call Dad', TEA_ZH = '定一个五分钟的泡茶计时器', RICE_ZH = '定一个二十分钟的米饭计时器', IN_TEN_ZH = '十分钟后提醒我浇花', TEA_TW = '定一個五分鐘的泡茶計時器', PILLS_TW = '下午五點提醒我吃藥', IN_TEN_TW = '十分鐘後提醒我澆花';
const DONE = {        // what is said: [what the tea of five minutes is then, what one is that has just rung]; null: it is gone
  en: [['make the timer two minutes longer', 420, 120], ['make the timer two minutes shorter', 180, 0], ['add two minutes to the timer', 420, 120], ['change the timer to eight minutes', 480, 180], ['pause the timer', '300 paused', null], ['resume the timer', 300, null], ['stop the timer', null, null], ['turn off the timer', null, null], ['cancel the timer', null, null], ['restart the timer', 300, 300], ['how long is left on the timer', 300, null], ['rename the timer to soup', 300, null]],
  zh: [['把计时器延长两分钟', 420, 120], ['把计时器缩短两分钟', 180, 0], ['给计时器加两分钟', 420, 120], ['把计时器改成八分钟', 480, 180], ['暂停计时器', '300 paused', null], ['继续计时器', 300, null], ['停止计时器', null, null], ['关掉计时器', null, null], ['取消计时器', null, null], ['重新开始计时器', 300, 300], ['计时器还剩多久', 300, null], ['把计时器改名叫汤', 300, null]],
  tw: [['把計時器延長兩分鐘', 420, 120], ['把計時器縮短兩分鐘', 180, 0], ['把計時器改成八分鐘', 480, 180], ['暫停計時器', '300 paused', null], ['停止計時器', null, null], ['取消計時器', null, null], ['計時器還剩多久', 300, null]],
};
const THERE = { en: { tea: TEA, rice: RICE, at: MOM, in: IN_TEN }, zh: { tea: TEA_ZH, rice: RICE_ZH, at: PILLS, in: IN_TEN_ZH }, tw: { tea: TEA_TW, rice: RICE_ZH, at: PILLS_TW, in: IN_TEN_TW } };
for (const [lang, rows] of Object.entries(DONE)) test(`the timer, whatever is done to it, is never a reminder: every verb with every mix (${lang})`, async () => {
  const { tea, rice, at, in: soon } = THERE[lang], isTea = (t) => /^(?:tea|泡茶) /u.test(t), isRice = (t) => /^(?:rice|米饭) /u.test(t);
  for (const [said, then, rung] of rows) {
    const look = async (first, want) => {
      const before = (await session(...first)).timers, got = await session(...first, said), what = `${first.join(' + ')} > ${said}: ${got.reply} ${got.screen}`;
      const reminders = (timers) => timers.filter((t) => !isTea(t) && !isRice(t));
      assert.deepEqual(reminders(got.timers), reminders(before), what);
      const left = got.timers.find(isTea)?.replace(/^\S+ /, '');
      if (want === null) assert.equal(left, undefined, what);
      else if (typeof want === 'string') assert.equal(left, want, what);
      else assert.ok(Math.abs(Number(left) - want) <= 2, what);
      return got;
    };
    await look([tea], then);                                                       // the timer alone
    for (const one of [at, soon]) {
      const got = await look([one], null);                                          // a reminder alone: it is said that there is no timer
      if (!/how long|rename|多久|改名/u.test(said)) assert.match(`${got.reply} ${got.screen}`, /No timer is running\. Your reminder stays|Nothing was changed|现在没有计时。提醒还在|現在沒有計時。提醒還在|什么都没改|什麼都沒改/u, `${one} > ${said}`);
      await look([tea, one], then); await look([one, tea], then);                    // both, in either order
      await look([one, tea, '<rings>'], rung);                                      // the timer has just rung
    }
    // two of each: it is asked which timer, and nothing changes before the answer
    const asked = await look([tea, soon, rice, at], 300);
    assert.ok(asked.timers.some(isRice), said);
  }
});

// One order after another: what was said before opens no way to the reminder. Every order twice in a row, and after every other one.
for (const [lang, rows] of Object.entries(DONE)) test(`the timer is no reminder the second time either: every order twice, and after every other (${lang})`, async () => {
  const { tea, at, in: soon } = THERE[lang], isTea = (t) => /^(?:tea|泡茶) /u.test(t), said = rows.map(([what]) => what), wrong = [];
  // a walk on which every order comes after every other one, and after itself: with a reminder alone nothing may change on it
  const walk = said.flatMap((one, i) => [one, one, ...said.slice(i + 1).flatMap((other) => [other, one])]);
  assert.equal(new Set(walk.slice(1).map((what, i) => `${walk[i]} ${what}`)).size >= said.length ** 2 - said.length, true);
  for (const one of [at, soon]) {
    const [first, ...after] = await steps(one, ...walk);
    after.forEach((got, i) => { if (String(got.timers) !== String(first.timers)) wrong.push(`${one} > ${walk[i - 1] ?? ''} > ${walk[i]}: ${got.timers}`); });
  }
  // with the timer beside it, and over one that rings
  let turn = 0;
  for (const a of said) for (const b of said) for (const rings of [[], ['<rings>']]) {
    const one = turn++ % 4 < 2 ? at : soon, got = await steps(one, tea, ...rings, a, b), kept = got.map((x) => x.timers.filter((t) => !isTea(t)).map((t) => t.replace(/ \d+/, '')).join());
    if (kept.some((k) => k !== kept[0]) || got.some((x) => x.timers.length > 2)) wrong.push(`${one} + ${tea}${rings} > ${a} > ${b}: ${got.at(-1).timers}`);
  }
  assert.deepEqual(wrong, []);
});

test('"put the timer on hold" and the like set no timer: the one after it is still not for the reminder', async () => {
  for (const before of ['put the timer on hold', 'start the timer again', 'set the timer to five minutes', '停止计时', '停止定时器', '把定时器关了']) {
    const zh = /\p{Script=Han}/u.test(before), got = await session(zh ? PILLS : MOM, before, zh ? '停止计时器' : 'stop the timer');
    assert.deepEqual(got.timers, [zh ? '吃药 at' : 'call Mom at'], before);
  }
  // what does mean a reminder still does, also the second time
  assert.deepEqual((await session(PILLS, '停止计时器', '取消闹钟')).timers, []); assert.deepEqual((await session(PILLS, '停止计时器', '取消提醒')).timers, []); assert.deepEqual((await session(MOM, 'stop the timer', 'cancel the reminder')).timers, []);
  // a bare "stop" over the one that rings
  for (const [one, stop] of [['remind me in five minutes to call Dad', 'stop'], ['五分钟后提醒我浇花', '停'], ['五分钟后提醒我浇花', '停止']]) assert.deepEqual((await session(one, '<rings>', stop)).timers, [], stop);
});

test('"the timer" when something else was said since it rang, and a reminder that rings or is paused', async () => {
  for (const [said, left] of [['add two minutes to the timer', 120], ['make the timer two minutes longer', 120], ['restart the timer', 300]]) {
    const got = await session(MOM, TEA, '<rings>', 'what is the capital of France', said);
    assert.deepEqual(got.timers, ['call Mom at', `tea ${left}`], said);
  }
  const soon = 'remind me in five minutes to call Dad';
  assert.deepEqual((await session(MOM, soon, '<rings>', 'stop the timer')).timers, ['call Mom at']);
  assert.deepEqual((await session(MOM, soon, '<rings>', 'add five minutes to the timer')).timers, ['call Dad 300', 'call Mom at']);
  // "stop ringing" is for what rings, a reminder or not
  assert.deepEqual((await session(PILLS, '五分钟后提醒我浇花', '<rings>', '别响了')).timers, ['吃药 at']); assert.deepEqual((await session(PILLS, TEA_ZH, '<rings>', '别响了')).timers, ['吃药 at']);
  const paused = await session(MOM, 'pause the reminder', 'resume the timer');
  assert.deepEqual(paused.timers, ['call Mom at paused']); assert.match(paused.screen, /Your reminder is paused\. Say: resume the reminder/);
  assert.deepEqual((await session(MOM, 'pause the reminder', 'resume the reminder')).timers, ['call Mom at']);
});

test('the words as they were said are only looked at: they are in no request to the model, no answer, no file and nothing printed', async () => {
  const said = '麻烦把计时器停掉吧', asked = w.model.asked.length, got = await session(PILLS, said);
  assert.deepEqual(got.timers, ['吃药 at'], got.screen); assert.equal(w.model.asked.length, asked);
  const { heard, ...rest } = got.whole; assert.equal(heard, said);                  // the phone shows what was heard, as always; nothing else has it
  assert.doesNotMatch(JSON.stringify(rest), /麻烦|unplain/u); assert.doesNotMatch(w.printed(), /麻烦|unplain/u); assert.deepEqual(w.files('麻烦把'), []);
  // also when the sentence goes to the model: once, as the question, and under no other name
  await session(PILLS, '把计时器改名叫汤'); assert.ok(w.model.asked.length > asked); assert.doesNotMatch(JSON.stringify(w.model.asked), /unplain/);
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

test('"make the timer longer" without a number ends no timer; "no longer" still does', async () => {
  for (const said of ['make the timer longer', 'make my timer longer', 'can you make the timer longer', 'make the timer a bit longer', 'make the timer shorter']) {
    const got = await session(PASTA, said); assert.deepEqual(got.timers, ['pasta 600'], `${said}: ${got.reply} ${got.screen}`); assert.match(got.reply, /^By how much\?/, said);
  }
  for (const said of ['the timer is no longer needed', 'timer no longer needed', 'I no longer need the timer']) assert.deepEqual((await session(PASTA, said)).timers, [], said);
});

test('"By how much?" is answered by a bare length: for the timer that was asked about, and only by the next sentence', async () => {
  const PLANTS = 'remind me in ten minutes to water the plants', RICE = 'set a rice timer for twenty minutes';
  for (const [want, ...said] of [
    [['pasta 900'], PASTA, 'make it longer', 'five minutes'], [['pasta 900'], PASTA, 'make the timer longer', 'by five minutes'], [['pasta 2400'], PASTA, 'make it longer', 'half an hour'],
    [['pasta 480'], PASTA, 'make it shorter', 'two minutes'], [['pasta 480'], PASTA, 'make the timer shorter', 'two minutes'],
    [['pasta 900'], PASTA, '长一点', '五分钟'], [['pasta 480'], PASTA, '短一点', '两分钟'], [['pasta 900'], PASTA, '長一點', '五分鐘'],
    [['pasta 600', 'rice 1500'], PASTA, RICE, 'make it longer', 'five minutes'],
    // only the next sentence, and only once
    [['- 300', 'pasta 600'], PASTA, 'make it longer', 'what is the capital of France', 'five minutes'], [['- 300', 'pasta 900'], PASTA, 'make it longer', 'five minutes', 'five minutes'],
    [['- 300'], PASTA, 'make it longer', 'stop the timer', 'five minutes'],
    // more than a length is an order of its own
    [['- 300', 'pasta 600'], PASTA, 'make it longer', 'set a timer for five minutes'], [['egg 300', 'pasta 600'], PASTA, 'make it longer', 'egg timer five minutes'], [['pasta 600'], PASTA, 'make it longer', 'five minutes ago'],
    // "it" may be the reminder, "the timer" never is
    [['water the plants 900'], PLANTS, 'make it longer', 'five minutes'], [['water the plants 600'], PLANTS, 'make the timer longer', 'five minutes'],
    [['pasta 900', 'water the plants 600'], PLANTS, PASTA, 'make the timer longer', 'five minutes'],
  ]) { const got = await session(...said); assert.deepEqual(got.timers, want, `${said.join(' > ')}: ${got.reply} ${got.screen}`); }
});

test('an English word and a space in a Chinese order: it stops, pauses or resumes the timer named by its length, and starts none', async () => {
  const TEN = '定一个十分钟的计时器';
  for (const [want, ...said] of [
    [[], TEN, '帮我 cancel 十分钟的 timer'], [[], TEN, '把十分钟的 timer cancel 掉'], [[], TEN, '把十分钟的 timer 取消掉'], [[], TEN, 'cancel 掉十分钟的 timer'], [[], TEN, '十分钟的 timer 帮我 cancel'],
    [[], TEN, '幫我 cancel 十分鐘的 timer'], [[], TEN, '取消所有的 timer'], [['- 600 paused'], TEN, '暂停十分钟的 timer'], [['- 600 paused'], TEN, 'pause 十分钟的 timer'], [['- 600'], TEN, '暂停计时器', '继续十分钟的 timer'],
    // one that is not there, a refusal and a question change nothing; and a start stays one
    [['- 600'], TEN, '帮我 cancel 五分钟的 timer'], [['- 600'], TEN, '别 cancel 十分钟的 timer'], [['- 600'], TEN, '怎么 cancel 十分钟的 timer'],
    [['- 300', '- 600'], TEN, '再设一个五分钟的 timer'], [['- 600'], '帮我 set 一个十分钟的 timer'], [['- 600'], '帮我 start 十分钟的 timer'],
  ]) { const got = await session(...said); assert.deepEqual(got.timers, want, `${said.join(' > ')}: ${got.reply} ${got.screen}`); }
});

test('"By how much?": "cancel" calls the question off, "five" and "a couple of minutes" are lengths; and a timer called by its name is asked about too', async () => {
  const RICE = 'set a rice timer for twenty minutes', PLANTS = 'remind me in ten minutes to water the plants', TEN = '定一个十分钟的计时器';
  for (const [want, ...said] of [
    ...['cancel', 'cancel it', 'no', 'never mind', 'forget it'].map((no) => [['pasta 600'], PASTA, 'make it longer', no]), [['- 600'], TEN, '长一点', '取消'], [['- 600'], TEN, '长一点', '不用了'],
    [[], PASTA, 'make it longer', 'cancel the timer'], [[], PASTA, 'make it longer', 'stop'], [['- 300', 'pasta 600'], PASTA, 'make it longer', 'cancel', 'five minutes'],
    [['pasta 900'], PASTA, 'make it longer', 'five'], [['pasta 480'], PASTA, 'make it shorter', 'two'], [['pasta 720'], PASTA, 'make it longer', 'a couple of minutes'],
    [['pasta 900', 'rice 1200'], PASTA, RICE, 'make the pasta timer longer', 'five minutes'], [['pasta 900', 'rice 1200'], PASTA, RICE, 'extend my pasta timer', 'five minutes'],
    [['pasta 900'], PASTA, 'extend the timer', 'five minutes'], [['pasta 480'], PASTA, 'shorten the timer', 'two minutes'], [['pasta 900'], PASTA, 'what is the capital of France', 'make the timer longer', 'five minutes'],
    [['- 900'], TEN, '把计时器延长', '五分钟'], [['- 480'], TEN, '把计时器缩短一下', '两分钟'], [['煮面 900'], '定一个煮面的计时器，十分钟', '把煮面的计时器延长', '五分钟'], [['- 900'], TEN, '把計時器延長', '五分鐘'],
    [['pasta 600'], PASTA, 'make the egg timer longer'], [['pasta 600'], PASTA, 'extend the deadline'], [['water the plants 600'], PLANTS, 'extend the timer'], [['pasta 900', 'water the plants 600'], PLANTS, PASTA, 'extend the timer', 'five minutes'],
  ]) { const got = await session(...said); assert.deepEqual(got.timers, want, `${said.join(' > ')}: ${got.reply} ${got.screen}`); }
});

test('"When?" is answered with "at half past eight tonight", and also when the reminder began "before the call with"', async () => {
  for (const [label, ...said] of [
    ['water the plants', 'remind me to water the plants', 'At half past eight tonight'], ['water the plants', 'remind me to water the plants', 'at eight this evening'], ['water the plants', 'remind me to water the plants', 'At quarter to nine'],
    ['before the call with', 'Remind me before the call with Meridian to print the numbers', 'At three'],
  ]) { const got = await session(...said); assert.equal(got.timers.length, 1, `${said.join(' > ')}: ${got.reply}`); assert.ok(got.timers[0].startsWith(label) && got.timers[0].endsWith(' at'), got.timers[0]); }
  // "before three" set nothing and asked for an exact time: the time said next is that
  for (const said of [['提醒我三点前给客户回电话', '两点半'], ['提醒我三點前給客戶回電話', '兩點半']]) { const got = await session(...said); assert.equal(got.timers.length, 1, `${said.join(' > ')}: ${got.reply}`); assert.match(got.timers[0], / at$/); }
  // a question is no reminder that waits for its time
  for (const asked of ['remind me what a haiku is', 'remind me why the sky is blue', 'remind me how many people came']) assert.deepEqual((await session(asked, 'at three')).timers, [], asked);
});

test('"the ten minute timer" is no reminder either, nor is "timer" in a Chinese sentence', async () => {
  const PLANTS = 'remind me in ten minutes to water the plants', TEN = 'set a ten minute timer', FIVE = 'set a five minute timer', ZH = '十分钟后提醒我浇花', ZH_TEN = '定一个十分钟的计时器', kept = 'water the plants 600';
  for (const [want, ...said] of [
    ...['cancel the ten minute timer', 'stop my 10-minute timer', 'pause the ten minute timer', 'add five minutes to the ten minute timer', 'make the ten minute timer five minutes'].flatMap((order) => [[[kept], PLANTS, order], [[kept], PLANTS, order, order], [['- 300', kept], PLANTS, FIVE, order]]),
    [['water the plants 1800'], 'remind me in half an hour to water the plants', 'cancel the half hour timer'],
    ...['取消十分钟的计时器', '帮我 cancel 十分钟的 timer', '帮我 cancel 那个 timer', '取消 timer'].flatMap((order) => [[['浇花 600'], ZH, order], [['浇花 600'], ZH, ZH_TEN, order]]),
    [['浇花 600 paused'], ZH, '暂停十分钟的提醒'], [['浇花 600'], ZH, '暂停十分钟的计时器'],
    // the timer of that length beside it is meant, and none is asked about
    [[kept], PLANTS, TEN, 'cancel the ten minute timer'], [['- 600 paused', kept], PLANTS, TEN, 'pause the ten minute timer'], [['- 900', kept], PLANTS, TEN, 'add five minutes to the ten minute timer'],
    // the reminder can still be named by its length, and a start starts
    [[], PLANTS, 'cancel the ten minute reminder'], [[], ZH, '取消十分钟的提醒'], [['- 600', '浇花 600'], ZH, '设一个十分钟的 timer'], [[], TEN, 'cancel the ten minute timer'],
  ]) { const got = await session(...said); assert.deepEqual(got.timers, want, `${said.join(' > ')}: ${got.reply} ${got.screen}`); }
});

test('"By how much?" with two timers that have no name: the answer is for the one last spoken of', async () => {
  const two = ['set a timer for five minutes', 'set a timer for ten minutes'];
  assert.deepEqual((await session(...two, 'make the timer longer', 'two minutes')).timers, ['- 300', '- 720']);
  assert.deepEqual((await session(...two, 'make the timer shorter', 'two minutes')).timers, ['- 300', '- 480']);
});

test('"Which one should stop?" is answered by a row, a length or "both"; a length said to it starts no other timer', async () => {
  const TWO = ['set a ten minute timer', 'set a twenty minute timer', 'what is the capital of France'], STOP = 'stop the timer', PAUSE = 'pause the timer';
  const ZH = ['定一个十分钟的计时器', '定一个二十分钟的计时器', '法国的首都是哪里'], ZH_STOP = '停止计时器', both = ['- 1200', '- 600'], ten = ['- 600'], twenty = ['- 1200'], DAD = 'remind me in fifteen minutes to call Dad';
  assert.match((await session(...TWO, STOP)).screen, /^Which one should stop\?/); assert.match((await session(...ZH, ZH_STOP)).screen, /^停止哪一个/);
  for (const [want, ...said] of [
    ...['the first one', 'first', 'the ten minute one', 'ten minutes', 'the 10-minute timer'].map((it) => [twenty, ...TWO, STOP, it]),
    ...['the second one', 'the last one please', 'the twenty minute timer', 'Twenty minutes.', '20 minutes'].map((it) => [ten, ...TWO, STOP, it]),
    [[], ...TWO, STOP, 'both'], [[], ...TWO, STOP, 'all of them'], [['- 1200 paused', '- 600'], ...TWO, PAUSE, 'the twenty minute timer'], [['- 1200 paused', '- 600 paused'], ...TWO, PAUSE, 'both'],
    ...['第一个', '十分钟的', '十分钟', '十分钟的计时器', '十分鐘那個', '第一個'].map((it) => [twenty, ...ZH, ZH_STOP, it]), ...['第二个', '最后一个', '二十分钟那个'].map((it) => [ten, ...ZH, ZH_STOP, it]), [[], ...ZH, ZH_STOP, '两个都要'], [[], ...ZH, ZH_STOP, '兩個都要'],
    // one that is not there: the list asks on, and the next answer counts
    [both, ...TWO, STOP, 'the third one'], [both, ...TWO, STOP, 'five minutes'], [twenty, ...TWO, STOP, 'five minutes', 'ten minutes'], [both, ...TWO, STOP, 'cancel'],
    [['- 600', '- 600'], TWO[0], TWO[0], TWO[2], STOP, 'ten minutes'],
    // a whole order is one, and without a list that asks these words are read as before
    [['- 1200', '- 300', '- 600'], ...TWO, STOP, 'set a timer for five minutes'], [['- 1200', '- 600', '- 600'], ...TWO, 'ten minutes'], [both, ...TWO, 'both'],
    // a reminder in the list: "both" leaves it, and "the second one" may be it
    [['call Dad 900'], DAD, ...TWO, STOP, 'both'], [['- 1200', '- 600', 'call Dad 900'], DAD, ...TWO, STOP, 'the second one'], [['- 1200', 'call Dad 900'], DAD, ...TWO, STOP, 'the first one'], [['- 1200', '- 600', 'call Dad 900'], DAD, ...TWO, STOP, 'fifteen minutes'],
  ]) { const got = await session(...said); assert.deepEqual(got.timers.map((x) => x.replace(/\d+/, (n) => Math.ceil(n / 60) * 60)).sort(), want, `${said.join(' > ')}: ${got.reply} ${got.screen}`); }
});
