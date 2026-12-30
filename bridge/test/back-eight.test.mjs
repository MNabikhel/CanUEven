// Eight repairs, said by voice on a phone that holds its timers and lists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { shared } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const theBridge = shared({ answer: 'MODEL' });                          // one for all of these checks; the timers and lists are on the phone
const kinds = await Promise.all(['timer', 'list'].map(async (n) => (await import(`../glasses/${n}.js`)).default));
async function phone() {
  const w = await theBridge();
  return () => {
    const tools = makeTools({ draw() {}, kinds, post: async () => ({}) });
    const say = async (text) => {
      tools.away();
      const got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool && !['reminders', 'meant'].includes(got.tool.kind)) tools.take(got.tool);
      return got;
    };
    return { say, tools, lines: () => (tools.list?.items ?? []).map((i) => i.text), names: () => tools.timers.map((x) => x.label).sort() };
  };
}

test('"we are out of butter" removes no line', async () => {
  const page = await phone();
  for (const said of ['we are out of butter', "we're out of butter"]) {
    const a = page(); await a.say('make a shopping list: eggs, butter'); await a.say(said);
    assert.deepEqual(a.lines(), ['eggs', 'butter'], said);
  }
});

test('"unpause it" lets the timer go on', async () => {
  const a = (await phone())(); await a.say('set a timer for 10 minutes'); await a.say('pause it'); await a.say('unpause it');
  assert.ok(!a.tools.timers[0].paused);
});

test('after "add five minutes", "make that two" and "actually two" change nothing and say so', async () => {
  const page = await phone();
  for (const said of ['make that two', 'actually two']) {
    const a = page(); await a.say('set a timer for 10 minutes'); await a.say('add five minutes');
    assert.match((await a.say(said)).reply, /^Nothing was changed/, said);
    assert.ok(a.tools.about.timers[0].left > 890);
  }
});

test('"stop" or "cancel the first one" just after a second timer takes neither unasked', async () => {
  const page = await phone();
  for (const said of ['stop', 'cancel the first one']) {
    const a = page(); await a.say('set a pasta timer for 10 minutes'); await a.say('set a rice timer for 20 minutes');
    assert.equal((await a.say(said)).reply, 'Which one should stop?', said);
    assert.deepEqual(a.names(), ['pasta', 'rice'], said);
  }
});

test('"undo that" takes back the line just added, or says truthfully that it took nothing back', async () => {
  const page = await phone(), a = page();
  await a.say('make a shopping list: eggs'); await a.say('add bred to the list'); await a.say('undo that');
  assert.deepEqual(a.lines(), ['eggs']);
  await a.say('add bred to the list'); await a.say('what is the capital of France');
  assert.match((await a.say('undo that')).reply, /^Nothing was taken back/);
  assert.deepEqual(a.lines(), ['eggs', 'bred']);
});

test('"Remind me at eight" says eight, and the card holds eight to the millisecond', async () => {
  const w = await theBridge();
  // Whatever the hour of the run, the phone stands where it is now about noon, so the next eight is in the evening.
  const east = 12 - new Date().getUTCHours();                          // hours ahead of UTC, -11 to 12
  const zone = `Etc/GMT${east > 0 ? '-' : '+'}${Math.abs(east)}`;     // these names count the other way round
  const got = await w.ask('Remind me at eight', { from: 'computer', query: `zone=${encodeURIComponent(zone)}` });
  assert.match(got.reply, /^20:00/);
  assert.equal(new Date(got.tool.until).toISOString().slice(11), `${String((44 - east) % 24).padStart(2, '0')}:00:00.000Z`);
});

test('"note the differences between ..." makes no list', async () => {
  const page = await phone();
  for (const said of ['note the differences between affect and effect', 'note the difference between affect and effect', 'oh note the difference between a and b']) {
    const a = page(); await a.say(said);
    assert.deepEqual(a.lines(), [], said);
  }
});

test('"cancel all timers" leaves the reminders and says so, "and reminders" takes both', async () => {
  const page = await phone();
  const three = async () => { const a = page(); for (const said of ['set a timer for 10 minutes', 'remind me in 20 minutes to call', 'remind me in three hours to take the rubbish out']) await a.say(said); return a; };
  const a = await three();
  // first what was stopped: "Your reminders stay" alone reads as if nothing had happened
  assert.match((await a.say('cancel all timers')).reply, /^All timers stopped\. Your reminders stay\. To stop them too, say: stop all timers and reminders\./);
  assert.match((await a.say('cancel all timers')).reply, /^No timer is running\. Your reminders stay\./);              // now only reminders are left
  const zh = await three(); assert.match((await zh.say('取消所有计时器')).reply, /^所有计时都已停止。提醒还在。/);
  const hant = await three(); await hant.say('取消所有計時器'); assert.deepEqual(hant.names(), ['call', 'take the rubbish out']);   // it took the reminders too
  assert.deepEqual(a.names(), ['call', 'take the rubbish out']);
  for (const said of ['cancel all his timers', 'do not cancel all timers']) { const b = await three(); await b.say(said); assert.equal(b.tools.timers.length, 3, said); }
  const c = await three(); await c.say('cancel all reminders'); assert.deepEqual(c.names(), ['']);          // the plain timer is no reminder
  for (const said of ['stop all timers and reminders', '取消所有计时器和提醒']) { const b = await three(); await b.say(said); assert.deepEqual(b.names(), [], said); }
});

test('"那个……算了，不用了" with nothing asked and nothing offered deletes no timer and no reminder', async () => {
  const page = await phone();
  const says = ['那个……算了，不用了', '那個……算了，不用了', '算了，不用了', '那个，不用了', '那個……算了'];
  for (const said of says) {
    for (const order of ['定一个十分钟的计时器', '十分钟后提醒我关火', '設一個十分鐘的計時器', '一小时后提醒我开会']) {
      const a = page(); await a.say(order); await a.say(said);
      assert.equal(a.tools.timers.length, 1, `${order} / ${said}`);
    }
    const two = page(); await two.say('定两个计时器：十分钟和二十分钟'); await two.say('停'); await two.say(said);
    assert.equal(two.tools.timers.length, 2, `two timers, "停", ${said}`);
  }
  // an order to cancel is still one
  for (const said of ['取消掉', '算了，取消吧', '不要了']) {
    const a = page(); await a.say('定一个十分钟的计时器'); await a.say(said);
    assert.equal(a.tools.timers.length, 0, said);
  }
});

test('煮面八分钟计时 is a timer with a name, and "取消所有计时器" stops it; 提醒我 stays a reminder', async () => {
  const page = await phone();
  for (const all of ['取消所有计时器', 'cancel all timers', '全部停止']) {
    const a = page(); await a.say('煮面八分钟计时'); await a.say('煮蛋三分钟计时');
    assert.deepEqual(a.names(), ['煮蛋', '煮面'].sort(), all); await a.say(all);
    assert.deepEqual(a.names(), [], all);
  }
  const b = page(); await b.say('八分钟后提醒我煮面'); await b.say('取消所有计时器');
  assert.deepEqual(b.names(), ['煮面']);
});

test('"取消所有计时器和提醒" answers as neutrally as the English, saved reminders may stay', async () => {
  const a = (await phone())(); await a.say('设一个十分钟的计时器');
  assert.equal((await a.say('取消所有计时器和提醒')).reply, '（在眼镜上打开）');
});

test('a bare "stop" goes to the page when it holds older timers, and is "OK." when it holds none', async () => {
  const w = await theBridge();
  const say = (text, older) => w.ask(text, { headers: { 'x-tools': Buffer.from(JSON.stringify({ about: null, has: older ? ['timer'] : [], timers: [], older })).toString('base64') } });
  for (const text of ['stop', 'stop everything', 'turn it off', '停止']) {
    assert.equal((await say(text, { timers: 1, reminders: 0 })).tool?.do, 'stop', text);
    assert.equal((await say(text)).tool, undefined, text);
  }
});

test('"forget everything" with please, thanks or good night around it still clears here, and reaches no model', async () => {
  const { touchRequest } = await import('../features/touch.mjs');
  for (const s of ['forget everything, please. Good night', 'Good night. Forget everything.', 'thanks, forget everything', '忘掉一切，晚安', '请忘掉一切，谢谢', '請忘掉一切，謝謝', '晚安，忘掉一切']) assert.equal(touchRequest(s)?.do, 'forget', s);
  for (const s of ['forget everything I said about Priya', "don't forget everything", 'did I forget everything?', 'forget everything else', 'forget everything and start a timer', '不要忘掉一切', 'good night', '晚安']) assert.notEqual(touchRequest(s)?.do, 'forget', s);
});

test('a clock time the speech model wrote without its colon is read like the written one, in reminders only', async () => {
  const w = await theBridge();
  for (const [bare, colon] of [['remind me at 238 pm to call Priya', 'remind me at 2:38 pm to call Priya'], ['remind me at 214 to call Priya', 'remind me at 2:14 to call Priya'], ['remind me tomorrow at 930 to call Sam', 'remind me tomorrow at 9:30 to call Sam']]) {
    const from = Date.now();
    const one = await w.ask(bare, { query: 'zone=UTC' }); await w.ask('new conversation');
    const two = await w.ask(colon, { query: 'zone=UTC' }); await w.ask('new conversation');
    // the moment it rings (at) is the same; the seconds until then run on between the two questions
    if (one.tool?.at) {
      const less = one.tool.seconds - two.tool.seconds;
      assert.ok(less >= 0 && less <= Math.ceil((Date.now() - from) / 1000), `${bare}: ${less} seconds apart`);
      one.tool.seconds = two.tool.seconds;
    }
    assert.deepEqual([one.reply, one.tool], [two.reply, two.tool], bare);
  }
  const { timerRequest } = await import('../features/timers.mjs');
  assert.equal(timerRequest('remind me at 3 to call 214').label, 'call 214');
  for (const s of ['remind me to call room 214', 'remind me in 2027 to renew', 'remind me to meet at 214 Baker Street', 'remind me to pay 450 to Sam', 'call me at 214']) assert.equal(timerRequest(s), null, s);
});

test('only the time of a reminder gets its colon: a number in the thing to do stays as said', async () => {
  const { withColon } = await import('../features/timers.mjs');
  for (const s of ['remind me in 10 minutes to set the oven at 200 and put the pie in', 'remind me in 5 minutes to read about the flood at 1953', 'remind me at 5 pm to knock at 212', 'remind me at 5 pm to drop the keys at 214', 'remind me to visit the flat at 221 tonight', 'set a reminder for 2027 to renew the passport', 'remind me to call Sam at 930']) assert.equal(withColon(s), s, s);
  for (const [s, want] of [['remind me at 214 to call Priya', 'remind me at 2:14 to call Priya'], ['remind me on Friday at 1945 to lock the shed', 'remind me on Friday at 19:45 to lock the shed'], ['remind me to call Priya at 238 pm', 'remind me to call Priya at 2:38 pm'], ['set an alarm for 630', 'set an alarm for 6:30']]) assert.equal(withColon(s), want, s);
});


const afterwards = async (page, first, said) => { const a = page(); for (const s of first) await a.say(s); await a.say(said); return a.names(); };
test('"all my timers and my reminders" takes the reminders too, in English and Chinese', async () => {
  const page = await phone();
  for (const said of ['cancel all of my timers and my reminders', 'clear all my timers and my reminders', '取消所有的计时器和我的提醒']) {
    for (const second of ['remind me in 20 minutes to call', 'set a pasta timer for 5 minutes']) assert.deepEqual(await afterwards(page, ['set a timer for 10 minutes', second], said), [], said);
  }
});

test('words that do not name timers take reminders as well; words that do leave them', async () => {
  const page = await phone(), first = ['set a timer for 10 minutes', 'remind me in 20 minutes to call'];
  for (const said of ['cancel both', 'cancel them all', 'stop them all', 'cancel everything', 'stop everything', '全部取消', '都取消']) assert.deepEqual(await afterwards(page, first, said), [], said);
  for (const said of ['cancel all timers', '取消所有计时器']) assert.deepEqual(await afterwards(page, first, said), ['call'], said);
});
