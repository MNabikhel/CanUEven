// Everyday sentences about timers and reminders, said by voice on a phone that holds its timers, to the real computer
// part with a stand-in model. A family of sentences each; about half of every family must change nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

// Whatever the hour of the run, phone and computer stand where it is now about noon.
const east = 12 - new Date().getUTCHours();
const ZONE = `Etc/GMT${east > 0 ? '-' : '+'}${Math.abs(east)}`;                  // these names count the other way round
process.env.TZ = ZONE;
const kinds = await Promise.all(['timer', 'list', 'reminders'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
const JSON_ = { headers: { 'Content-Type': 'application/json' } }, PC = { from: 'computer', ...JSON_ };

/** A bridge, and on it a page at a time: each sentence is tried on a page of its own, after the same beginning. */
async function phone(t, how = {}) {
  const w = await watched(t, { answer: 'MODEL', ...how });
  assert.equal((await w.post('pc/kept-switch', { on: true }, PC)).status, 200);
  const stored = async () => (await w.get('pc/reminders', { from: 'computer' })).json.ids;
  return async (setup = []) => {
    await w.post('pc/reminders-clear', { ids: await stored() }, PC);
    const tools = makeTools({ draw() {}, kinds, post: async (name, body) => (await w.post(`do/${name}`, body, JSON_)).json, get: async (name) => (await w.get(`do/${name}`)).json });
    let offered = null;
    const say = async (text) => {
      tools.away();
      const got = await w.ask(text, { query: `zone=${encodeURIComponent(ZONE)}`, headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool && got.tool.kind !== 'meant') tools.take(got.tool);
      offered = got.tool?.kind === 'reminders' ? got.tool : null;
      return got;
    };
    const page = {
      say, tools, w,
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
test('a reminder for today is moved by its words', async (t) => {
  const open = await phone(t);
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

test('a reminder saved for another day is moved after a tap, and not before', async (t) => {
  const open = await phone(t);
  for (const [said, words] of [['move the call mum reminder to 10 pm', /22:00\nCall mum\nInstead of: .*21:00/], ['change my reminder to call mum to 8', /20:00\nCall mum\nInstead of/], ['把给妈妈打电话的提醒改到晚上十点', /22:00\n给妈妈打电话/]]) {
    const zh = /提醒/.test(said);
    const a = await open([zh ? '明天晚上九点提醒我给妈妈打电话' : 'remind me tomorrow at 9 pm to call mum']), was = await a.stored(), got = await a.say(said);
    assert.equal(got.tool?.kind, 'reminders', `${said}: ${got.reply}`); assert.match(got.tool.text, words, said);
    assert.deepEqual(await a.stored(), was, 'nothing before the tap');
    await a.yes();
    const now = await a.stored(); assert.equal(now.length, 1); assert.notDeepEqual(now, was);
  }
});

test('what only speaks of moving a reminder moves none', async (t) => {
  const open = await phone(t);
  await nothing(open, ['remind me at 9 pm to call mum'], ["don't move the call mum reminder to 10 pm", 'did you move the call mum reminder to 10 pm?', 'should I move the call mum reminder to 10 pm?', 'I moved the call mum reminder to 10 pm',
    'why did you move the reminder to 10?', 'she told me to move the reminder to 10', 'move the dentist reminder to 10 pm', 'move the call mum reminder to the kitchen', 'move the call mum reminder to my list', 'can I move a reminder to another time?',
    'move the call mum reminder to tomorrow', 'move the call mum reminder to 8 am', '别把关火的提醒改到晚上十一点', '关火的提醒能改到十一点吗？']);
  await nothing(open, ['remind me at 9 pm to call mum', 'remind me at 10 pm to feed the cat', 'what is 2 plus 2'], ['move the reminder to 11 pm', 'move my reminder to 11 pm', 'change the reminder to 8']);
});

// ---- "actually make that ten o'clock" ---------------------------------------------------------------------------
test('the reminder just set takes the time said after it', async (t) => {
  const open = await phone(t);
  for (const [first, said] of [['remind me at 9 pm to call mum', "actually make that ten o'clock"], ['remind me at 9 pm to call mum', "make it ten o'clock"], ['remind me at 9 pm to call mum', "no, make that 10 o'clock instead"],
    ['remind me at 9 pm to call mum', 'actually 10 pm'], ['remind me at 9 to call mum', "actually make that ten o'clock"], ['晚上九点提醒我关火', '算了，还是十点吧'], ['晚上九点提醒我关火', '还是十点吧'], ['晚上九点提醒我关火', '不对，改到十点']]) {
    const a = await open([first]), got = await a.say(said);
    assert.deepEqual(a.timers().map((x) => x.split('|')[3]), ['1320'], `${first} / ${said}: ${got.reply}`);
  }
});

test('what is no new time leaves the reminder just set', async (t) => {
  const open = await phone(t);
  await nothing(open, ['remind me at 9 pm to call mum'], ["is that ten o'clock?", "I said ten o'clock to Sam yesterday", "it is ten o'clock", "don't make that ten o'clock", "the meeting is at ten o'clock", "actually what happens at ten o'clock?",
    "she can make it at ten o'clock", "make that ten dollars", "ten o'clock news is on", 'actually never mind']);
  await nothing(open, ['晚上九点提醒我关火'], ['还是十点吗？', '算了', '现在十点了', '他十点才来', '十点的会议取消了']);
});

// ---- cancel the reminder to <do something> ----------------------------------------------------------------------
test('a reminder is cancelled by what it is for, however it was set', async (t) => {
  const open = await phone(t);
  for (const [first, said] of [['remind me in 20 minutes to call the client', 'cancel the reminder to call the client'], ['remind me in 20 minutes to call the client', 'delete the reminder to call the client please'],
    ['remind me in 20 minutes to call the client', 'remove my reminder about the client'], ['remind me at 9 pm to call the client', 'cancel the reminder to call the client'], ['remind me in half an hour to take the pills', 'cancel the reminder to take the pills'],
    ['remind me in an hour to water the plants', 'cancel that reminder to water the plants, thanks'], ['二十分钟后提醒我给客户打电话', '取消给客户打电话的提醒'], ['二十分钟后提醒我给客户打电话', '取消提醒我给客户打电话']]) {
    const a = await open([first]), got = await a.say(said);
    assert.deepEqual(a.timers(), [], `${first} / ${said}: ${got.reply}`);
  }
});

test('another thing, a question or a refusal cancels no reminder', async (t) => {
  const open = await phone(t);
  await nothing(open, ['remind me in 20 minutes to call the client'], ['cancel the reminder to call the plumber', 'cancel the reminder to call the client tomorrow', "don't cancel the reminder to call the client", 'did you cancel the reminder to call the client?',
    'should I cancel the reminder to call the client?', 'I cancelled the reminder to call the client', 'how do I cancel a reminder to call someone?', 'he asked me to cancel the reminder to call the client', 'cancel the meeting with the client', 'cancel the reminder to call the cli']);
  await nothing(open, ['二十分钟后提醒我给客户打电话'], ['别取消给客户打电话的提醒', '取消给房东打电话的提醒', '给客户打电话的提醒取消了吗', '怎么取消提醒']);
  await nothing(open, ['remind me in 20 minutes to call the client', 'remind me in 30 minutes to call the client back'], ['cancel the reminder to call']);
});
