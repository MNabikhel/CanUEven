// Ordinary sentences that did something else than what was said, or said "OK." to what was not done. Each is said to the real server
// with the real glasses code (fixtures/together.mjs), and beside it stand its neighbours, which have to go where they always went.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';

let g = await together();
const first = g, names = () => g.tools.timers.map((t) => t.label);
after(() => first.close());
/** New glasses; every sentence in turn; what came of the last one. */
async function said(...all) { g = await g.anew(); let r; for (const text of all) r = await g.say(text); return r; }

test('"thanks, that\'s all" right after a timer or a reminder leaves it running', async () => {
  for (const bye of ["thanks, that's all", "that's all", "that's all, thank you", "thank you, that's it", 'thanks, never mind', "No, that's all. Thanks!"]) {
    for (const before of [['set a pasta timer for nine minutes'], ['set a pasta timer for nine minutes', 'who wrote Hamlet?']]) {
      assert.equal((await said(...before, bye)).reply, 'OK.', bye); assert.deepEqual(names(), ['pasta'], `${before.length}: ${bye}`);
    }
  }
  await said('remind me in three hours to take my pills', "thanks, that's all"); assert.deepEqual(names(), ['take my pills']);
  await said('set a tea timer for five minutes', 'set a rice timer for ten minutes', "ok thanks, that's all"); assert.deepEqual(names(), ['tea', 'rice']);
  for (const order of ['add five minutes', 'five minutes more', 'pause it']) { await said('set a pasta timer for nine minutes', order, "thanks, that's all"); assert.deepEqual(names(), ['pasta'], order); }
  await said('set a pasta timer for nine minutes', 'set a tea timer for five minutes', 'cancel the tea timer', "thanks, that's all"); assert.deepEqual(names(), ['pasta']);
});

test('... and what is meant for the timer still stops it, above all one that rings', async () => {
  for (const stop of ["I'm done", 'all done, thanks', "it's done, thanks", 'enough, thank you', 'stop', 'cancel it', "that's all, stop the timer", "I don't need the timer, thanks"]) {
    await said('set a pasta timer for nine minutes', stop); assert.deepEqual(names(), [], stop);
  }
  for (const stop of ["thanks, that's all", "that's it"]) {
    await said('set a pasta timer for one minute'); await g.pass(62); assert.match(g.screen(), /Pasta/i);
    await g.say(stop); assert.deepEqual(names(), [], stop);
  }
});

/** What the sentence did, as "timer pasta" and "list milk", and whether the question went to the model. */
const did = (r) => [r.tool, ...(r.tool?.also ?? []), ...(r.also ?? []).map((a) => a.tool)].filter((t) => t && t.kind !== 'did').flatMap((t) => (t.kind === 'list' ? t.items.map((i) => `list ${i}`) : [`${t.kind} ${t.label || t.seconds}`]));
test('two orders and a question in one sentence: both orders are done, and the question is answered', async () => {
  const PERU = "what's the capital of Peru";
  for (const [orders, want] of [['set a ten minute timer and remind me in three hours to take my pills', ['timer 600', 'timer take my pills']], ['set a ten minute timer and add milk to my shopping list', ['timer 600', 'list milk']],
    ['set a ten minute timer, remind me in three hours to call Anna', ['timer 600', 'timer call Anna']], ['remind me in three hours to call Anna and set a ten minute timer', ['timer call Anna', 'timer 600']], ['set a pasta timer for ten minutes and a rice timer for twenty minutes', null]]) {
    for (const text of [`${orders} and ${PERU}`, `${orders}. What's the capital of Peru?`]) {
      const r = await said(text); if (want) assert.deepEqual(did(r), want, text); else assert.equal(r.also[0].tool.timers.length, 2, text);
      // read on the display, together with what was done and without closing anything
      assert.match(r.screen, /Timer 10:00[^]*An ordinary answer/, text);
      const asked = JSON.parse(g.sent.at(-1).raw).messages.at(-1).content; assert.match(asked, /capital of Peru/i, text);
    }
  }
  const zh = await said('定一个十分钟的计时器，三小时后提醒我吃药，还有秘鲁的首都是哪里'); assert.deepEqual(did(zh), ['timer 600', 'timer 吃药']); assert.match(zh.screen, /吃药[^]*An ordinary answer/);
  // what the person wants to be reminded of stays in the reminder
  for (const [say, all] of [['提醒我三小时后给妈妈打电话，顺便问她医生是谁', /给妈妈打电话.*问她医生是谁/], ['三小时后提醒我问老师考试地点，另外问他监考老师是谁', /问老师考试地点.*问他监考老师是谁/]]) { const r = await said(say); assert.match(names().join('|'), all, say); assert.doesNotMatch(r.reply, /An ordinary answer/, say); }
  // what cannot be done is said
  assert.match((await said(`set a ten minute timer and cancel my meeting and ${PERU}`)).screen, /Not done: cancel my meeting[^]*An ordinary answer/);
  // taken back are the orders; the answer can still be read
  await said(`set a ten minute timer and add milk to my shopping list and ${PERU}`); await g.pass(2); g.tools.up(); await g.pass(1);
  assert.match(g.screen(), /^Taken back\.\nAn ordinary answer/); assert.deepEqual(names(), []);
  // the computer's chat answers it too
  g = await g.anew(); const ours = { Origin: g.base }; await g.call('chat/say', { text: `set a ten minute timer and add milk to my shopping list and ${PERU}`, language: 'en' }, ours);
  const { lines } = await g.call('chat', undefined, ours); assert.match(lines.at(-1).text, /An ordinary answer/); assert.equal(lines.at(-1).tool.also.length, 2);
});

test('"ask Mum how she is and what she wants" stays whole in the reminder, and none of it goes to the AI', async () => {
  for (const [say, all, other] of [['add bread to my shopping list and remind me in three hours to ask Mum how she is and what she wants for Christmas', /^ask Mum how she is and what she wants/, 'list bread'],
    ['set a timer for ten minutes and remind me in three hours to ask Sam where we meet and who is coming', /^ask Sam where we meet and who is coming$/, 'timer 600'], ['remind me in three hours to ask Tom when he comes and what he wants to eat', /^ask Tom when he comes and what he wan/],
    ['remind me in three hours to ask Tom about the car and how he is', /^ask Tom about the car and how he is$/], ['定一个十分钟的计时器，三小时后提醒我问老师考试在哪里，还有考官是谁', /问老师考试在哪里.*考官是谁/, 'timer 600']]) {
    const r = await said(say); assert.ok(names().some((n) => all.test(n)), `${say}: ${names().join('|')}`); assert.equal(g.sent.length, 0, say); if (other) assert.ok(did(r).includes(other), say);
  }
  // a question of its own after the reminder is still answered, and an order between them done
  for (const [say, want] of [['remind me in three hours to ask Tom when he comes and set a ten minute timer and what is the capital of Peru', ['timer 600']], ['add milk to my list and remind me in three hours to check the oven and what is the capital of Peru', ['list milk', 'timer check the oven']]]) {
    const r = await said(say); for (const one of want) assert.ok(did(r).includes(one), `${say}: ${did(r)}`); assert.match(r.screen, /An ordinary answer/, say);
  }
});

test('a question of its own behind "remind me to check if ..." or "to tell Tom what ..." is answered, and the reminder keeps only its own words', async () => {
  for (const [say, order, question] of [["Remind me in ten minutes to check if the rice is done. What's the weather like in Paris?", 'check if the rice is done', "What's the weather like in Paris"], ['remind me in three hours to check if the door is locked. How tall is Everest?', 'check if the door is locked', 'How tall is Everest'],
    ['remind me in three hours to tell Tom what I found. What is the capital of Peru?', 'tell Tom what I found', 'What is the capital of Peru'], ['remind me in ten minutes to see if the rice is done. And who wrote Hamlet?', 'see if the rice is done', 'who wrote Hamlet'],
    ['remind me in ten minutes to check if the rice is done and what is the capital of Chile', 'check if the rice is done', 'what is the capital of Chile'], ['add milk to my list and remind me in three hours to check if the rice is done and why is the sky blue', 'check if the rice is done', 'why is the sky blue']]) {
    const r = await said(say); assert.ok(did(r).includes(`timer ${order}`), `${say}: ${did(r)}`); assert.match(r.screen, /An ordinary answer/, say); assert.equal(JSON.parse(g.sent.at(-1).raw).messages.at(-1).content, question, say);
  }
  // what he or she wants is no question for the AI, whatever stands before it
  for (const [say, all] of [['remind me in three hours to ask Mum how she is. And what she wants.', /^ask Mum how she is\. And what she wants$/], ['remind me in three hours to ask Tom when he comes and what does he eat', /^ask Tom when he comes and what does h/]]) {
    await said(say); assert.ok(names().some((n) => all.test(n)), `${say}: ${names().join('|')}`); assert.equal(g.sent.length, 0, say);
  }
});

test('"ask the doctor how long it takes and what is the dose" stays whole in the reminder, whatever was ordered before it', async () => {
  for (const [say, all, other] of [['add bread to my list and remind me in three hours to ask the doctor how long it takes and what is the dose', /^ask the doctor how long it takes and/, 'list bread'], ['set a timer for ten minutes and remind me in three hours to ask Anna where we meet and what are the plans', /^ask Anna where we meet and what are t/, 'timer 600'],
    ['add bread to my list and remind me in three hours to tell Tom where we meet and what is the plan', /^tell Tom where we meet and what is th/, 'list bread'], ['add bread to my list and remind me in three hours to find out when the train leaves and what does the ticket cost', /^find out when the train leaves and wh/, 'list bread'],
    ['remind me in three hours to ask the doctor how long it takes and what is the dose', /^ask the doctor how long it takes and/]]) {
    const r = await said(say); assert.ok(names().some((n) => all.test(n)), `${say}: ${names().join('|')}`); assert.equal(g.sent.length, 0, say); if (other) assert.ok(did(r).includes(other), say);
  }
});

test('"ask the doctor about the pills and what is the dose" and 问医生要多久，还有剂量是多少 stay whole too, and a question of its own is still answered', async () => {
  for (const [say, all] of [['add bread to my list and remind me in three hours to ask the doctor about the pills and what is the dose', /^ask the doctor about the pills and wh/], ['add bread to my list and remind me in three hours to tell Anna about the party and what is the address', /^tell Anna about the party and what is/],
    ['把面包加到清单，三小时后提醒我问医生要多久，还有剂量是多少', /^问医生要多久，还有剂量是多少$/], ['把麵包加到清單，三小時後提醒我問醫生能不能喝酒，還有劑量是多少', /^問醫生能不能喝酒，還有劑量是多少$/], ['把面包加到清单，三小时后提醒我问房东来吗，还有房租是多少', /^问房东来吗，还有房租是多少$/], ['把面包加到清单，三小时后提醒我问医生药的事，还有剂量是多少', /^问医生药的事，还有剂量是多少$/]]) {
    const r = await said(say); assert.ok(names().some((n) => all.test(n)), `${say}: ${names().join('|')}`); assert.equal(g.sent.length, 0, say); assert.match(did(r).join('|'), /list (?:bread|面包|麵包)/, say);
  }
  for (const [say, order] of [['remind me in three hours to ask Tom about the car. What is the capital of Peru?', 'ask Tom about the car'], ['把面包加到清单，三小时后提醒我吃药，还有秘鲁的首都是哪里', '吃药']]) {
    const r = await said(say); assert.ok(did(r).includes(`timer ${order}`), `${say}: ${did(r)}`); assert.match(r.screen, /An ordinary answer/, say);
  }
});

test('"and what I should buy" behind a reminder belongs to it: nothing of it is lost, or goes to the AI', async () => {
  for (const [say, all] of [['ask Mum for the recipe and what I should buy', /^ask Mum for the recipe and what I sh/], ['text Anna the address and when the party starts', /^text Anna the address and when the p/], ['check the oven and what the temperature is', /^check the oven and what the temperat/]]) {
    const r = await said(`add bread to my list and remind me in three hours to ${say}`);
    assert.ok(names().some((n) => all.test(n)), `${say}: ${names().join('|')}`); assert.equal(g.sent.length, 0, say); assert.match(did(r).join('|'), /list bread/, say);
  }
});

test('"p.m." with dots, as the hearing writes it, is no end of a sentence: nothing set is called not done', async () => {
  const { notUsed } = await import('../assistant/nothing.mjs'), set = (label) => ({ reply: '', tool: { kind: 'timer', do: 'start', timers: [{ label, clock: 23 * 60 + 50, seconds: 60 }] } });
  for (const say of ['remind me at 11:50 p.m. to call Anna', 'Remind me at 11:50 p.m. to call Anna.', 'remind me to call Anna at 11:50 p.m.']) assert.deepEqual(notUsed(say, set('call Anna')), [], say);
  assert.deepEqual(notUsed('Remind me at 11:50 p.m. to call Anna. Add milk to my list.', set('call Anna')).length, 1);
});

test('"him" in a reminder stays "him", and is never the milk just put on the list', async () => {
  for (const [say, label] of [['把牛奶加到清单，三小时后提醒我问汤姆他几点来', /问汤姆他几点来/], ['把牛奶加到清單，三小時後提醒我問湯姆他幾點來', /湯姆他幾點來/], ['add milk to my list and remind me in three hours to ask Tom when I can see him?', /ask Tom when I can see him/]]) {
    const r = await said(say); assert.match(names().join('|'), label, say); assert.match(did(r).join('|'), /list (?:milk|牛奶)/, say);
  }
});

test('... and one order with a question, or a question that holds "and", goes where it went', async () => {
  for (const [text, want] of [['set a timer for ten minutes, and why is the sky blue?', ['timer 600']], ['set a timer for two hours and ten minutes and who wrote Hamlet', ['timer 7800']], ['add milk, eggs and bread to my list and how long do eggs keep', ['list milk', 'list eggs', 'list bread']],
    ['remind me in three hours to call Anna and Tom and who wrote Hamlet', ['timer call Anna and Tom']], ["what's the capital of Peru and set a timer for three minutes", ['timer 180']], ["what's the capital of Peru and who wrote Hamlet", []]]) {
    const r = await said(text); assert.deepEqual(did(r), want, text); assert.match(`${r.reply}${r.under ?? ''}`, /An ordinary answer/, text);
  }
});

test('the same thing at two times: both reminders say what it is, and none is called not done', async () => {
  const words = () => names().sort().join('|');
  for (const [say, what, n] of [['remind me to take my tablets in one hour and again in five hours', 'take my tablets', 2], ['remind me in ten minutes to check the oven and again in twenty minutes', 'check the oven', 2]]) {
    const r = await said(say);
    assert.equal(words(), Array(n).fill(what).join('|'), say);
    assert.doesNotMatch(r.reply, /Not done|Nothing/, say);
  }
  // times of day: whether they are still to come today depends on the clock, so here the sentence is only read
  const { timerRequest } = await import('../features/timers.mjs'), { notUsed } = await import('../assistant/nothing.mjs');
  for (const [say, times] of [['remind me to take my tablets at 1 pm and again at 9 pm', '1 9'], ['remind me at 3 pm to take my pills and again at 9 pm', '3 9'], ['remind me at 1 pm and 9 pm to take my tablets', '1 9'], ['remind me at 1 pm and at 9 pm to take my tablets', '1 9'], ['remind me to take my tablets at 1 pm, 5 pm and 9 pm', '1 5 9']]) {
    const items = timerRequest(say)?.items ?? [];
    assert.equal(items.map((i) => i.asked.h).join(' '), times, say);
    assert.equal(new Set(items.map((i) => i.asked.label)).size, 1, say);
    assert.match(items[0].asked.label, /^take my (?:tablets|pills)$/, say);
    const timers = items.map((i) => ({ label: i.asked.label, clock: (i.asked.h + 12) * 60, seconds: 60 }));
    assert.deepEqual(notUsed(say, { reply: '', tool: { kind: 'timer', do: 'start', timers } }), [], say);
  }
});

test('"tonight at 8 pm and 9 pm": the first reminder is not called not done when it is set', async () => {
  const { notUsed } = await import('../assistant/nothing.mjs'), set = (...hours) => ({ reply: '', tool: { kind: 'timer', do: 'start', timers: hours.map((h) => ({ label: 'check the oven', clock: h * 60, seconds: 60 })) } });
  for (const [say, ...hours] of [['remind me tonight at 8 pm and 9 pm to check the oven', 20, 21], ['remind me tonight at 8 pm and at 9 pm to check the oven', 20, 21], ['remind me today at 1 pm and 5 pm to check the oven', 13, 17], ['remind me today at 1 pm, 5 pm and 9 pm to check the oven', 13, 17, 21], ['remind me this evening at 8 pm and 9 pm to check the oven', 20, 21]]) {
    assert.deepEqual(notUsed(say, set(...hours)), [], say);
    // one that is not there is still named
    assert.equal(notUsed(say, set(...hours.map((h) => h - 2 + (h - 2 === hours[0] ? 1 : 0)))).length > 0, true, say);
  }
});

test('... and what has two times in it stays one reminder', async () => {
  const { timerRequest } = await import('../features/timers.mjs'), { notUsed } = await import('../assistant/nothing.mjs');
  for (const say of ['remind me the shop opens at nine and again at two', 'remind me that the bus goes at 2 pm and again at 4 pm', 'remind me to check if the shop opens at nine and again at two', 'remind me to call Sam again at 9 pm']) assert.notEqual(timerRequest(say)?.do, 'several', say);
  assert.equal(timerRequest('remind me between 1 pm and 3 pm to call')?.do === 'several', false);
  // times in what is to be told are no times to be told at
  for (const [say, h, label] of [['remind me at 6 pm to book the table for 7 pm and 8 pm', 6, /^book the table for 7 pm and 8 pm$/], ['remind me at 2 pm to tell Anna the train goes at 4 pm and 6 pm', 2, /^tell Anna the train goes at 4 pm and/],
    ['remind me at 2 pm to choose the 4 pm, 6 pm or 8 pm show', 2, /^choose the 4 pm, 6 pm or 8 pm show$/], ['remind me in one hour to book the 4 pm and 6 pm slots', undefined, /^book the 4 pm and 6 pm slots$/], ['remind me to book the 4 pm and 6 pm slots at 2 pm', 2, /^book the 4 pm and 6 pm slots$/],
    ['remind me at 6 pm, 7 pm dinner with Anna', 6, /^7 pm dinner with Anna$/i], ['remind me at 5 pm, 6 pm bus to Leeds', 5, /^6 pm bus to Leeds$/i], ['remind me at 2 pm, 3 pm is the deadline', 2, /^3 pm is the deadline$/i]]) {
    const asked = timerRequest(say); assert.ok(['clock', 'start'].includes(asked?.do), `${say}: ${asked?.do}`); assert.equal(asked.h, h, say); assert.match(asked.label, label, say);
  }
  // "tomorrow" in front is for every time behind it: nothing rings tonight
  for (const say of ['remind me tomorrow at 1 pm and 9 pm to take my pills', 'remind me tomorrow at 1 pm and again at 9 pm to take my pills', 'remind me to take my pills tomorrow at 1 pm and 9 pm']) {
    const asked = timerRequest(say); for (const one of asked?.items?.map((i) => i.asked) ?? [asked]) assert.equal(one?.do, 'far', say);
  }
  // a reminder that is not there is still named
  assert.deepEqual(notUsed('remind me at 1 pm and set a timer for ten minutes', { reply: '', tool: { kind: 'timer', do: 'start', seconds: 600 } }), ['remind me at 1 pm']);
});

test('"no, I said fifty" after the answer to "How long for the timer?" puts that timer right', async () => {
  for (const [first, name] of [['set a timer', ''], ['set a tea timer', 'tea']]) {
    await said(first, 'fifteen minutes', 'no I said fifty');
    assert.deepEqual(g.tools.timers.map((t) => [t.label, t.seconds]), [[name, 3000]], first);
  }
  // a bare number is minutes there, and can be put right in the same words
  for (const [first, length, fix, want] of [['start a timer', 'fifteen', 'no I said fifty', ['', 3000]], ['start a timer', 'fifteen', 'no, fifty', ['', 3000]], ['set a tea timer', 'four', 'no, five', ['tea', 300]], ['set a timer', '15', 'no, 50', ['', 3000]]]) {
    await said(first, length, fix); assert.deepEqual(g.tools.timers.map((t) => [t.label, t.seconds]), [want], `${first}, ${length}, ${fix}`);
  }
  await said('start a timer', 'fifteen', 'who wrote Hamlet?'); assert.deepEqual(g.tools.timers.map((t) => t.seconds), [900]);
  // what does not put it right leaves it alone
  for (const after of ['another ten minute timer', 'how long is left', 'thanks', 'what time is it']) {
    await said('set a timer', 'fifteen minutes', after);
    assert.ok(g.tools.timers.some((t) => t.seconds === 900), after);
  }
});

test('"how long is left" while only a focus session counts shows the session; a timer comes first', async () => {
  for (const [start, asks] of [['start a focus session', ['how long is left', 'how much time do I have left', 'time left']], ['开始专注', ['还剩多久', '还有多久']]]) {
    for (const ask of asks) { const r = await said(start, ask); assert.equal(r.tool?.kind, 'focus', ask); assert.match(g.screen(), /25 min left|还剩 25 分钟/, ask); }
  }
  for (const all of [['start a focus session', 'set a pasta timer for nine minutes', 'how long is left'], ['start a focus session', 'how long is left on the timer'], ['how long is left']]) assert.equal((await said(...all)).tool?.kind, 'timer', all.join(' / '));
  for (const other of ['how long is a marathon', 'how much milk is left', "what's left on my list"]) assert.notEqual((await said('start a focus session', other)).tool?.kind, 'focus', other);
});

test('... also when a reminder is set for later in the day: that is no time left', async () => {
  const { default: steps } = await import('../features/steps.mjs'), pills = { label: 'take my pills', at: true, clock: 1080, seconds: 28800, left: 28800 };
  for (const ask of ['how long is left', 'how much time is left', '还剩多久']) {
    const asked = (has, timers) => steps.match(ask, { text: ask, has, timers });
    assert.deepEqual(await asked(['focus', 'timer'], [pills]), { kind: 'focus', do: 'show' }, ask);
    assert.equal(await asked(['focus', 'timer'], [pills, { label: '', seconds: 540, left: 540 }]), null, ask);
    assert.equal(await asked(['timer'], [pills]), null, ask);
  }
});

test('"how long is left" after another question shows the timer, and asks back only when two fit', async () => {
  const PERU = 'what is the capital of Peru';
  for (const [start, between, asks] of [['set a timer for nine minutes', PERU, ['how long is left', 'how much is left', 'how long left', 'how much time is left']], ['set a timer for nine minutes', 'add milk to my list', ['how long is left']], ['定一个九分钟的计时器', '秘鲁的首都是哪里', ['还有多久', '还剩多久']]]) {
    for (const ask of asks) { const r = await said(start, between, ask); assert.equal(r.tool?.kind, 'timer', `${between} / ${ask}: ${r.reply}`); assert.match(g.screen(), /█/, ask); }
  }
  assert.match((await said('set a pasta timer for nine minutes', 'set an egg timer for four minutes', PERU, 'how long is left')).reply, /pasta[^]*egg|egg[^]*pasta/);
  // whether something is done can be asked of other things too
  assert.match((await said('set a timer for nine minutes', PERU, 'is it done yet')).reply, /Do you mean the timer/);
});

test('"a list for the party with crisps, lemonade and balloons" is the party list, and crisps are its first line', async () => {
  for (const [say, title, items] of [['make a list for the party with crisps, lemonade and balloons', 'Party list', 'crisps, lemonade, balloons'], ['make a list for the soup with leeks, potatoes and cream', 'Soup list', 'leeks, potatoes, cream'],
    // as before
    ['make a list for the party: crisps, lemonade and balloons', 'Party list', 'crisps, lemonade, balloons'], ['make a list with crisps, lemonade and balloons', 'List', 'crisps, lemonade, balloons'], ['make a list for dinner with friends, wine and cheese', 'List', 'for dinner with friends, wine, cheese']]) {
    const { tool } = await said(say); assert.deepEqual([tool?.title, tool?.items?.join(', ')], [title, items], say);
  }
});

test('"cancel the one about the bins" stops that timer, and names what it did not find', async () => {
  const two = ['set a bins timer for nine minutes', 'remind me in three hours to call Anna'];
  for (const [say, left] of [['cancel the one about the bins', ['call Anna']], ['cancel the one for the bins', ['call Anna']], ['cancel the one to call Anna', ['bins']], ['cancel the bins', ['call Anna']], ['cancel the one about Tom', ['bins', 'call Anna']], ['cancel the one at nine', ['bins', 'call Anna']]]) {
    const { reply } = await said(...two, say); assert.deepEqual(names(), left, say);
    if (left.length === 2) assert.match(reply, /^No timer or reminder called/, say);
  }
});

test('"throw the shopping list away" asks before it deletes the list, and "throw milk on the list" still adds', async () => {
  const list = 'make a shopping list with milk, eggs and bread';
  for (const say of ['throw the shopping list away', 'throw my list away', 'throw the list out', 'chuck out the shopping list', 'throw away the list']) {
    const { tool } = await said(list, say); assert.equal(tool.ask, true, say); assert.match(g.screen(), /Delete Shopping list\? 3 things/, say); assert.doesNotMatch(g.screen(), /away|out/, say);
  }
  await g.tap(); await g.say('show the list'); assert.match(g.screen(), /Nothing is on the list/);
  await said(list, 'who wrote Hamlet?', 'throw the shopping list away'); assert.match(g.screen(), /Delete Shopping list/);
  for (const say of ['throw cheese on the list', 'chuck cheese on my list']) { await said(list, say); assert.match(g.screen(), /0\/4[^]*cheese/, say); }
  for (const say of ['throw the milk away', 'throw the list of names away', "don't throw the list away"]) assert.notEqual((await said(list, say)).tool?.ask, true, say);
});

test('"forget what I said" forgets it: the next question goes to the model without the one before', async () => {
  const next = 'and how old was he then', sent = () => JSON.stringify(g.sent.at(-1).raw);
  for (const say of ['forget what I said', 'forget what I just asked', 'please forget my last question', 'delete my questions', 'forget I asked that', '忘掉刚才的问题', '删除我的问题',
    'no, forget what I said', 'Sorry, forget what I said.', 'you can forget what I said', 'oh, forget what I said', 'actually, forget what I said', 'just forget what I said', 'oh no, forget what I asked', 'forget what I said, never mind',
    'forget about what I said', 'forget about what I just told you', 'forget about my last question',
    'forget what I said earlier', 'forget what I asked before', 'forget that question', 'forget the question', 'erase that question', '忘掉那个问题', '刪掉這個問題',
    '忘掉我说的话', '忘掉我说过的话', '忘了我说的', '把我说的话忘掉', '把刚才的问题删掉', '把我的问题删掉', '请忘掉我说的话', '算了，忘掉我说的话', '忘掉我說的話', '算了，忘掉刚才的问题', '忘掉剛才的問題', '刪除我的問題']) {
    const { reply } = await said('who wrote Hamlet?', say); assert.match(reply, /^(?:Earlier questions are forgotten|之前的问题都忘掉了)/, say);
    await g.say(next); assert.match(sent(), /how old was he/); assert.doesNotMatch(sent(), /Hamlet/, say);
  }
  await said('set a pasta timer for nine minutes', 'forget what I said'); assert.deepEqual(names(), ['pasta']);
  // these are no order to forget the conversation, and it goes on
  for (const say of ['never mind', 'forget it', 'forget that', '没事，忘掉吧', 'forget what I said about Priya', 'forget about what I said about Priya', "don't forget what I said", "don't forget about what I said", 'forget what I said before lunch', 'forget the question about cheese', 'do not forget the question', '别忘了那个问题', '别忘了我说的话', '不要忘掉我说的话', '别把我说的话忘了', '你忘了我说的话吗', '他忘了我说的话', '忘了我说的话怎么办', 'I forgot what I asked', 'no, forget it', 'sorry, forget what I said about Priya', "oh no, don't forget what I said", 'no, I forgot what I asked', '算了，忘掉吧']) {
    assert.doesNotMatch((await said('who wrote Hamlet?', say)).reply, /are forgotten|忘掉了/, say);
    await g.say(next); assert.match(sent(), /Hamlet/, say);
  }
});

test('"forget what I told you" right after a note was kept asks about that note', async () => {
  g = await g.anew(); await g.call('pc/kept-switch', { on: true, encryptedOnly: false });
  for (const say of ['forget what I said', 'forget what I told you', 'forget what I just told you', 'forget I said that', '忘掉我说的话', '把我说的话忘掉']) {
    g = await g.anew(); await g.say('remember that my locker code is 4711'); await g.tap(); assert.match(g.screen(), /Kept/, say);
    await g.say(say); assert.match(g.screen(), /(?:Forget this\?|忘掉这个吗？)[^]*locker code is 4711/, say); await g.tap();
  }
  // with no note just kept it is the conversation, as before
  g = await g.anew(); await g.say('who wrote Hamlet?'); assert.match((await g.say('forget what I told you')).reply, /^Earlier questions are forgotten/);
  await g.call('pc/kept-switch', { on: false });
});

test('"never mind, keep it" right after a timer was cancelled brings it back, as "no, keep it" does', async () => {
  for (const back of ['never mind, keep it', 'never mind keep it', 'no, keep it']) { await said('set a tea timer for five minutes', 'cancel it', back); assert.deepEqual(names(), ['tea'], back); }
  await said('set a tea timer for five minutes', 'set a rice timer for ten minutes', 'cancel all timers', 'never mind, keep them'); assert.deepEqual(names().sort(), ['rice', 'tea']);
  await said('set a tea timer for five minutes', 'cancel it', 'never mind'); assert.deepEqual(names(), []);
});

test('a clear question about privacy gets the written answer, also in the middle of a conversation', async () => {
  for (const say of ['is this conversation private', 'is my data private?', 'does anything leave this computer?', 'where does my voice go?', 'are you sending this to OpenAI?', 'who gets my questions?', '我说的话会传出去吗？', '我的資料會傳到網上嗎？', '有東西會離開這台電腦嗎？']) {
    const { reply, tool } = await said('who wrote Hamlet?', say);
    assert.equal(tool?.do, 'hold', say); assert.match(reply, /Questions go only to the model on your computer|问题只交给你电脑上的模型/, say);
  }
  for (const say of ['is this private?', 'is this private property?', 'is my Instagram private?', 'is ChatGPT private?', 'where does my money go?', 'who gets my house when I die?', 'are you sending this to Anna?', 'is anyone listening?', '消息会传出去吗？']) assert.notEqual((await said('who wrote Hamlet?', say)).tool?.do, 'hold', say);
});
