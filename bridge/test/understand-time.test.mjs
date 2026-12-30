// Everyday sentences about timers and reminders, said by voice on a phone that holds its timers, to the real computer
// part with a stand-in model. A family of sentences each; about half of every family must change nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { shared } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';
import reminders from '../features/reminders.mjs';

// Whatever the hour of the run, phone and computer stand where it is now about noon.
const east = 12 - new Date().getUTCHours();
const ZONE = `Etc/GMT${east > 0 ? '-' : '+'}${Math.abs(east)}`;                  // these names count the other way round
process.env.TZ = ZONE;
const kinds = await Promise.all(['timer', 'list', 'reminders'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
const JSON_ = { headers: { 'Content-Type': 'application/json' } }, PC = { from: 'computer', ...JSON_ };

/** A bridge, and on it a page at a time: each sentence is tried on a page of its own, after the same beginning. */
const theBridge = shared({ answer: 'MODEL' });                          // one for the checks: each page begins without a reminder kept
async function phone(bridge = theBridge) {
  const w = await bridge();
  assert.equal((await w.post('pc/kept-switch', { on: true }, PC)).status, 200);
  const stored = async () => (await w.get('pc/reminders', { from: 'computer' })).json.ids;
  return async (setup = []) => {
    await w.post('pc/reminders-clear', { ids: await stored() }, PC);
    let drawn = '';
    const tools = makeTools({ draw(text) { drawn = text; }, kinds, post: async (name, body) => (await w.post(`do/${name}`, body, JSON_)).json, get: async (name) => (await w.get(`do/${name}`)).json });
    let offered = null;
    const say = async (text) => {
      tools.away();
      const got = await w.ask(text, { query: `zone=${encodeURIComponent(ZONE)}`, headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool && got.tool.kind !== 'meant') tools.take(got.tool);
      offered = got.tool?.kind === 'reminders' ? got.tool : null;
      return got;
    };
    const page = {
      say, tools, w, screen: () => String(drawn),
      yes: () => w.post('do/reminders-yes', { id: offered.id }, JSON_),
      timers: () => tools.timers.map((x) => `${x.label}|${x.seconds}|${x.paused ? 'paused' : 'runs'}${x.at ? `|${x.clock}` : ''}`).sort(),
      one: (label) => tools.timers.find((x) => x.label === label),
      stored,
      async state() { return { timers: page.timers(), stored: await stored() }; },
    };
    for (const text of setup) { await say(text); if (offered) await page.yes(); }
    return page;
  };
}
/** Each of these, said after the same beginning, leaves every timer and reminder as it was and offers nothing. */
async function nothing(open, setup, sentences) {
  for (const said of sentences) {
    const a = await open(setup), was = await a.state(), got = await a.say(said);
    assert.deepEqual(await a.state(), was, `${said}: ${got.reply}`);
    assert.notEqual(got.tool?.kind, 'reminders', `${said}: ${got.reply}`);
  }
}

// ---- a reminder moved to another time --------------------------------------------------------------------------
test('a reminder for today is moved by its words', async () => {
  const open = await phone();
  for (const [said, clock] of [['move the call mum reminder to 10 pm', 1320], ['change the call mum reminder to 10', 1320], ['move my reminder to call mum to 8 pm', 1200], ['push the call mum reminder back to 10 pm', 1320],
    ['can you move the reminder about call mum to nine thirty', 1290], ['reschedule the call mum reminder for 11 pm please', 1380], ['actually, move the reminder to 10 pm', 1320]]) {
    const a = await open(['remind me at 9 pm to call mum']), got = await a.say(said);
    assert.deepEqual(a.timers().map((x) => x.split('|')[3]), [String(clock)], `${said}: ${got.reply}`);
    assert.equal(a.tools.timers[0].label, 'call mum', said);
  }
  for (const said of ['把关火的提醒改到晚上十一点', '关火的提醒改到十一点', '请把关火提醒挪到晚上十一点吧']) {
    const a = await open(['晚上九点提醒我关火']), got = await a.say(said);
    assert.deepEqual(a.timers().map((x) => x.split('|')[3]), ['1380'], `${said}: ${got.reply}`);
  }
  const b = await open(['remind me at 9 pm to call mum']); await b.say('move the call mum reminder to 10 pm'); await b.say('undo');
  assert.deepEqual(b.timers().map((x) => x.split('|')[3]), ['1260'], 'undo brings the time back');
});

test('a reminder saved for another day is moved after a tap, and not before', async () => {
  const open = await phone();
  for (const [said, words] of [['move the call mum reminder to 10 pm', /22:00\nCall mum\nInstead of: .*21:00/], ['change my reminder to call mum to 8', /20:00\nCall mum\nInstead of/], ['把给妈妈打电话的提醒改到晚上十点', /22:00\n给妈妈打电话/]]) {
    const zh = /提醒/.test(said);
    const a = await open([zh ? '明天晚上九点提醒我给妈妈打电话' : 'remind me tomorrow at 9 pm to call mum']), was = await a.stored(), got = await a.say(said);
    assert.equal(got.tool?.kind, 'reminders', `${said}: ${got.reply}`); assert.match(got.tool.text, words, said);
    assert.deepEqual(await a.stored(), was, 'nothing before the tap');
    await a.yes();
    const now = await a.stored(); assert.equal(now.length, 1); assert.notDeepEqual(now, was);
  }
});

test('a reminder called by its time is moved, and of two it is asked which', async (t) => {
  const open = await phone(), clocks = (a) => a.timers().map((x) => x.split('|')[3]);
  for (const [first, said, clock] of [["remind me at five o'clock to call Sam", "move my five o'clock reminder to six", 1080], ['remind me at 5 pm to call Sam', 'move the 5 pm reminder to 6 pm', 1080], ['remind me at 5:30 pm to call Sam', 'change my 5:30 reminder to 7', 1140],
    ['提醒我三点回电话', '把三点的提醒改到四点', 960], ['提醒我三点回电话', '把下午三点那个提醒改到四点半', 990], ['提醒我三點回電話', '把三點的提醒改到四點', 960]]) {
    const a = await open([first]), got = await a.say(said);
    assert.deepEqual(clocks(a), [String(clock)], `${said}: ${got.reply}`);
  }
  // a saved one: offered, and only the tap changes it
  for (const [first, said, words] of [['remind me tomorrow at 3 pm to pay rent', "move my three o'clock reminder to four", /16:00\nPay rent\nInstead of: .*15:00/], ['提醒我明天下午三点交报告', '把明天三点的提醒改到四点', /16:00\n交报告\n替换： .*15:00/]]) {
    const a = await open([first]), was = await a.stored(), got = await a.say(said);
    assert.match(got.tool?.text ?? '', words, `${said}: ${got.reply}`); assert.deepEqual(await a.stored(), was, said);
  }
  // from three in the night to "four" is four in the night, not in the afternoon
  for (const [said, words] of [['move my 3 am reminder to 4', /\b4:00\nFeed the baby/], ['move the feed the baby reminder to four', /\b4:00\nFeed the baby/], ['把凌晨三点的提醒改到四点', /\s4:00\nFeed the baby/]]) {
    const a = await open(['remind me tomorrow at 3 am to feed the baby']), got = await a.say(said); assert.match(got.tool?.text ?? '', words, `${said}: ${got.reply}`);
  }
  // two at that time: neither is moved, and the answer names both
  for (const [first, said, words] of [[['remind me at 3 pm to call Sam', 'remind me tomorrow at 3 pm to pay rent'], "move my three o'clock reminder to four", /^More than one reminder is like that\. Say more of its words\.\n.*15:00: Call Sam\n.*15:00: Pay rent$/],
    [['提醒我三点回电话', '提醒我明天下午三点交报告'], '把三点的提醒改到四点', /^不止一个提醒符合。请多说几个字。\n.*15:00: 回电话\n.*15:00: 交报告$/u]]) {
    const a = await open(first), was = await a.state(), got = await a.say(said);
    assert.match(got.reply, words); assert.equal(got.tool, undefined); assert.deepEqual(await a.state(), was);
  }
  const b = await open(['提醒我三点回电话', '提醒我明天下午三点交报告']); await b.say('把明天三点的提醒改到四点'); assert.deepEqual(clocks(b), ['900'], 'the day that was said is the other one');
  await nothing(open, ['remind me at 3 pm to call Sam'], ["move my five o'clock reminder to six", 'move the 3 am reminder to 4 am', "don't move my three o'clock reminder to four", "did you move my three o'clock reminder to four?", 'move my next reminder to four', 'move the reminder at three to four', '把五点的提醒改到六点', '把上午三点的提醒改到四点', '不要把三点的提醒改到四点', '把明天三点的提醒改到四点']);
});

test('late in the evening a reminder is moved to an hour after midnight, which has not passed', async () => {
  const off = ((new Date().getUTCHours() - 22 + 36) % 24) - 12, zone = off ? `Etc/GMT${off > 0 ? '+' : ''}${off}` : 'UTC';         // there it is after ten in the evening
  const now = new Date(), left = ((5 * 60 - now.getUTCMinutes()) * 60) - now.getUTCSeconds();                                      // until three
  const ctx = { tools: true, zone, folder: '', encrypted: true, cfg: {}, lang: 'en', timers: [{ label: 'feed the baby', seconds: left, left, at: true, clock: 180 }] };
  for (const [said, clock] of [['move my 3 am reminder to 4 am', 240], ['move the feed the baby reminder to four', 240]]) {
    const asked = reminders.match(said, ctx), got = asked && await reminders.run(asked, ctx); assert.equal(got?.tool?.clock, clock, `${said}: ${got?.reply}`);
  }
  const passed = await reminders.run(reminders.match('move my 3 am reminder to 8 pm', ctx), ctx); assert.match(passed.reply, /already passed/);
});

test('what only speaks of moving a reminder moves none', async (t) => {
  const open = await phone();
  await nothing(open, ['remind me at 9 pm to call mum'], ["don't move the call mum reminder to 10 pm", 'did you move the call mum reminder to 10 pm?', 'should I move the call mum reminder to 10 pm?', 'I moved the call mum reminder to 10 pm',
    'why did you move the reminder to 10?', 'she told me to move the reminder to 10', 'move the dentist reminder to 10 pm', 'move the call mum reminder to the kitchen', 'move the call mum reminder to my list', 'can I move a reminder to another time?',
    'move the call mum reminder to tomorrow', 'move the call mum reminder to 8 am', '别把关火的提醒改到晚上十一点', '关火的提醒能改到十一点吗？']);
  const c = await open(['remind me at 9 pm to call mum']); await c.say('set my reminder for 11 pm');
  assert.equal(c.one('call mum').clock, 1260, 'one that names no reminder sets its own');
  await nothing(open, ['remind me at 9 pm to call mum', 'remind me at 10 pm to feed the cat', 'what is 2 plus 2'], ['move the reminder to 11 pm', 'move my reminder to 11 pm', 'change the reminder to 8']);
});

// ---- "actually make that ten o'clock" ---------------------------------------------------------------------------
test('the reminder just set takes the time said after it', async () => {
  const open = await phone();
  for (const [first, said] of [['remind me at 9 pm to call mum', "actually make that ten o'clock"], ['remind me at 9 pm to call mum', "make it ten o'clock"], ['remind me at 9 pm to call mum', "no, make that 10 o'clock instead"],
    ['remind me at 9 pm to call mum', 'actually 10 pm'], ['remind me at 9 to call mum', "actually make that ten o'clock"], ['晚上九点提醒我关火', '算了，还是十点吧'], ['晚上九点提醒我关火', '还是十点吧'], ['晚上九点提醒我关火', '不对，改到十点']]) {
    const a = await open([first]), got = await a.say(said);
    assert.deepEqual(a.timers().map((x) => x.split('|')[3]), ['1320'], `${first} / ${said}: ${got.reply}`);
  }
});

test('what is no new time leaves the reminder just set', async () => {
  const open = await phone();
  await nothing(open, ['remind me at 9 pm to call mum'], ["is that ten o'clock?", "I said ten o'clock to Sam yesterday", "it is ten o'clock", "don't make that ten o'clock", "the meeting is at ten o'clock", "actually what happens at ten o'clock?",
    "she can make it at ten o'clock", "make that ten dollars", "ten o'clock news is on", 'actually never mind']);
  await nothing(open, ['晚上九点提醒我关火'], ['还是十点吗？', '算了', '现在十点了', '他十点才来', '十点的会议取消了']);
});

// ---- cancel the reminder to <do something> ----------------------------------------------------------------------
test('a reminder is cancelled by what it is for, however it was set', async () => {
  const open = await phone();
  for (const [first, said] of [['remind me in 20 minutes to call the client', 'cancel the reminder to call the client'], ['remind me in 20 minutes to call the client', 'delete the reminder to call the client please'],
    ['remind me in 20 minutes to call the client', 'remove my reminder about the client'], ['remind me at 9 pm to call the client', 'cancel the reminder to call the client'], ['remind me in half an hour to take the pills', 'cancel the reminder to take the pills'],
    ['remind me in an hour to water the plants', 'cancel that reminder to water the plants, thanks'], ['二十分钟后提醒我给客户打电话', '取消给客户打电话的提醒'], ['二十分钟后提醒我给客户打电话', '取消提醒我给客户打电话']]) {
    const a = await open([first]), got = await a.say(said);
    assert.deepEqual(a.timers(), [], `${first} / ${said}: ${got.reply}`);
  }
});

test('another thing, a question or a refusal cancels no reminder', async () => {
  const open = await phone();
  await nothing(open, ['remind me in 20 minutes to call the client'], ['cancel the reminder to call the plumber', 'cancel the reminder to call the client tomorrow', "don't cancel the reminder to call the client", 'did you cancel the reminder to call the client?',
    'should I cancel the reminder to call the client?', 'I cancelled the reminder to call the client', 'how do I cancel a reminder to call someone?', 'he asked me to cancel the reminder to call the client', 'cancel the meeting with the client', 'cancel the reminder to call the cli']);
  await nothing(open, ['二十分钟后提醒我给客户打电话'], ['别取消给客户打电话的提醒', '取消给房东打电话的提醒', '给客户打电话的提醒取消了吗', '怎么取消提醒']);
  await nothing(open, ['remind me in 20 minutes to call the client', 'remind me in 30 minutes to call the client back'], ['cancel the reminder to call']);
});

// ---- an order that names a running timer without saying "timer" ------------------------------------------------
const TWO = ['set a pasta timer for 10 minutes', 'set a rice timer for 5 minutes'];
const ZH_TWO = ['设一个十分钟的拍嗝计时器', '设一个五分钟的煮面计时器'];
const states = (a) => a.tools.timers.map((x) => `${x.label}:${x.paused ? 'paused' : 'runs'}`).sort().join(' ');

test('a timer is paused, resumed or stopped by its name alone', async () => {
  const open = await phone();
  for (const [said, after] of [['pause the pasta', 'pasta:paused rice:runs'], ['pause the rice please', 'pasta:runs rice:paused'], ['pause my pasta one', 'pasta:paused rice:runs'], ['restart the pasta', 'pasta:runs rice:runs'],
    ['can you pause the pasta', 'pasta:paused rice:runs']]) {
    const a = await open(TWO), got = await a.say(said);
    assert.equal(states(a), after, `${said}: ${got.reply}`);
  }
  const b = await open(TWO); await b.say('pause the pasta'); await b.say('resume the pasta');
  assert.equal(states(b), 'pasta:runs rice:runs');
  for (const [said, after] of [['把拍嗝那个关掉', '煮面:runs'], ['拍嗝那个关掉', '煮面:runs'], ['关掉拍嗝那个', '煮面:runs'], ['把煮面那个停掉', '拍嗝:runs'], ['取消拍嗝', '煮面:runs'], ['暂停拍嗝', '拍嗝:paused 煮面:runs'], ['把煮面暂停', '拍嗝:runs 煮面:paused']]) {
    const a = await open(ZH_TWO), got = await a.say(said);
    assert.equal(states(a), after, `${said}: ${got.reply}`);
  }
});

test('a name alone answers "Which one should stop?"', async () => {
  const open = await phone();
  for (const [order, said, after] of [['stop', 'pasta', 'rice:runs'], ['stop', 'the rice one', 'pasta:runs'], ['stop', 'the pasta timer', 'rice:runs'], ['stop', 'pasta please', 'rice:runs']]) {
    const a = await open(TWO); await a.say(order); const got = await a.say(said);
    assert.equal(states(a), after, `${order} / ${said}: ${got.reply}`);
  }
  const b = await open(TWO); await b.say('stop'); await b.say('pasta'); await b.say('undo');
  assert.equal(states(b), 'pasta:runs rice:runs', 'and can be taken back');
  const c = await open(TWO); await c.say('pause the timer'); await c.say('the rice');
  assert.equal(states(c), 'pasta:runs rice:paused');
  for (const [said, after] of [['拍嗝', '煮面:runs'], ['煮面那个', '拍嗝:runs']]) {
    const a = await open(ZH_TWO); await a.say('停止计时器'); const got = await a.say(said);
    assert.equal(states(a), after, `${said}: ${got.reply}`);
  }
});

test('a name that is not asked for, or not quite one of them, changes nothing', async () => {
  const open = await phone();
  await nothing(open, TWO, ['pasta', 'the pasta one', 'pause the video', 'pause the sauce', "don't pause the pasta", 'should I pause the pasta?', 'I paused the pasta', 'how do you pause pasta dough?', 'turn off the pasta water',
    'resume the lecture', 'hold the onions']);
  await nothing(open, [...TWO, 'stop'], ['soup', 'not the pasta', 'pasta?', 'pasta or rice', 'I had pasta for lunch']);
  await nothing(open, ZH_TWO, ['拍嗝', '别把拍嗝那个关掉', '把灯关掉', '把空调那个关掉', '拍嗝那个关掉了吗', '把煮面关掉']);
});

// ---- what timers there are, in Chinese --------------------------------------------------------------------------
test('asking in Chinese what timers run is answered on the glasses', async () => {
  const open = await phone();
  for (const said of ['我有哪些计时器', '我有哪些计时器？', '有什么计时器', '现在有哪些定时器', '我设了哪些闹钟', '计时器有哪些', '我有几个计时器', '看看我的计时器', '有哪些倒计时', '我现在有什么计时器']) {
    const a = await open(ZH_TWO), was = a.timers(), got = await a.say(said);
    assert.equal(got.tool?.do, 'show', `${said}: ${got.reply}`); assert.deepEqual(a.timers(), was, said);
  }
  for (const said of ['计时器有什么用', '哪些计时器应用比较好', '我有哪些计时器应用', '怎么设计时器', '他有哪些闹钟', '为什么计时器不响', '什么是倒计时', '计时器是谁发明的', '我有哪些问题', '有哪些好用的闹钟铃声']) {
    const a = await open(ZH_TWO), got = await a.say(said);
    assert.notEqual(got.tool?.do, 'show', `${said}: ${got.reply}`); assert.equal(a.timers().length, 2, said);
  }
});

// ---- "cancel all my timers, and my reminders" -------------------------------------------------------------------
const BOTH = ['set a pasta timer for 10 minutes', 'remind me in 30 minutes to call mum'];
test('timers and reminders are both stopped, with a comma or a thank-you in the sentence', async () => {
  const open = await phone();
  for (const said of ['cancel all my timers, and my reminders', 'cancel all my timers and my reminders thanks', 'cancel all my timers and my reminders, thank you', 'stop all timers, and all reminders please',
    'cancel all the timers. And the reminders.', 'cancel my reminders, and my timers', 'delete all timers and reminders, thanks', 'clear all my timers, and also my reminders', '取消所有计时器，还有提醒', '取消所有计时器和提醒，谢谢']) {
    const a = await open(BOTH), got = await a.say(said);
    assert.deepEqual(a.timers(), [], `${said}: ${got.reply}`);
  }
});

test('what does not ask for both leaves the reminder', async () => {
  const open = await phone();
  await nothing(open, BOTH, ["don't cancel all my timers, and my reminders", 'did you cancel all my timers, and my reminders?', 'I cancelled all my timers, and my reminders', 'should I cancel all my timers and my reminders?',
    'how do I cancel all timers and reminders?', 'she said cancel all the timers and reminders', '别取消所有计时器和提醒', '怎么取消所有计时器和提醒', '取消所有计时器和提醒了吗']);
  for (const said of ['cancel all my timers, not my reminders', 'cancel all my timers, thanks', 'delete all my timers please', 'cancel all the timers, thank you', '取消所有计时器，谢谢']) {
    const a = await open(BOTH); await a.say(said);
    assert.ok(a.one('call mum'), said);
  }
});

// ---- "cancel everything", with reminders saved for another day --------------------------------------------------
test('"cancel everything" says that the reminders saved for another day stay', async () => {
  const open = await phone(), saved = 'remind me tomorrow at 9 to call the client';
  for (const said of ['cancel everything', 'stop everything', 'cancel them all', 'stop all timers and reminders', 'cancel all my timers, and my reminders']) {
    const a = await open([saved, ...BOTH]), got = await a.say(said);
    assert.deepEqual(a.timers(), [], `${said}: ${got.reply}`);
    assert.equal((await a.stored()).length, 1, said);
    assert.match(got.reply, /another day stay/, said); assert.match(a.screen(), /another\s+day\s+stay/, said);
  }
  for (const said of ['cancel everything', '全部取消']) {
    const a = await open([saved]), got = await a.say(said);
    assert.equal((await a.stored()).length, 1, said); assert.match(got.reply, /another day stay|其他日子的提醒/, `${said}: ${got.reply}`);
  }
  for (const [first, said] of [[BOTH, 'cancel everything'], [BOTH, 'stop all timers and reminders'], [ZH_TWO, '全部取消']]) {
    const a = await open(first), got = await a.say(said);
    assert.doesNotMatch(got.reply, /another day|其他日子/, `${said}: nothing is saved`);
  }
  await nothing(open, [saved, ...BOTH], ["don't cancel everything", 'did you cancel everything?', 'I cancelled everything', 'everything is cancelled at work', 'should we cancel everything?', 'cancel everything on my calendar']);
});

// ---- "another timer for five minutes" ---------------------------------------------------------------------------
test('"another timer" with its length starts it', async () => {
  const open = await phone();
  for (const said of ['another timer for five minutes', 'another timer for 5 minutes please', 'another five minute timer', 'and another timer for five minutes', 'one more timer for five minutes', 'another timer, five minutes',
    'set another timer for five minutes', '再设一个五分钟计时器', '再来一个五分钟的计时器', '另外定一个五分钟计时器']) {
    const a = await open(['set a timer for five minutes']), got = await a.say(said);
    assert.equal(a.timers().length, 2, `${said}: ${got.reply}`);
  }
});

test('without an order or a length, "another" starts nothing', async () => {
  const open = await phone();
  await nothing(open, ['set a timer for five minutes'], ['another timer', "don't set another timer for five minutes", 'do I need another timer for five minutes?', 'another one for five minutes',
    'another timer would be nice', 'we waited another five minutes', 'another five minutes of this meeting', '再设一个计时器', '别再设一个五分钟计时器']);
});

// ---- an order for the timers while the app builder asks ---------------------------------------------------------
const asks = (q) => (/Reply with exactly/.test(q) ? 'MODEL' : 'QUESTION: What should it count?');
const theBuilder = shared({ answer: (q, request) => (JSON.stringify(request.messages).includes('water') ? 'QUESTION: What should it count?' : asks(q)) });
async function building() {
  const open = await phone(theBuilder);
  return async (setup) => { const a = await open(setup); await a.say('stop building the app'); await a.say('make me an app that counts my glasses of water'); await a.say('yes'); return a; };
}
test('"cancel both" stops the timers while the app builder waits for an answer', async () => {
  const open = await building();
  for (const said of ['cancel both', 'stop everything', 'cancel them all', 'cancel both timers', 'stop both', 'cancel everything', '全部取消', '都取消']) {
    const a = await open(TWO), got = await a.say(said);
    assert.deepEqual(a.timers(), [], `${said}: ${got.reply}`);
  }
});

test('an answer to the app builder leaves the timers', async () => {
  const open = await building();
  await nothing(open, TWO, ['both', 'count both of them', 'glasses and cups, both', 'everything I drink', 'add a button to cancel both', 'it should stop everything at midnight', "don't cancel both", 'stop at eight', '两个都要', '全部都记下来']);
});

// ---- sentences of the list that already work --------------------------------------------------------------------
test('"potato" pauses "Potatoes", and "my alarm for 930" stops "catch bus 930"', async () => {
  const open = await phone();
  const a = await open(['set a timer for Potatoes for 10 minutes']); await a.say('pause the potato timer'); assert.ok(a.one('Potatoes').paused);
  const b = await open(['set a timer for catch bus 930 for 10 minutes']); await b.say('cancel my alarm for 930'); assert.deepEqual(b.timers(), []);
  const c = await open(['remind me at 11 pm to catch bus 930']); await c.say('cancel my alarm for 930'); assert.deepEqual(c.timers(), []);
  await nothing(open, ['set a potato salad timer for 10 minutes'], ['pause the potatoes timer', 'cancel my alarm for 930', "don't pause the potato timer"]);
});
