// Our side of an order: what the rules make of a sentence, and what they accept of a model's plain form of it. A right
// reading must not be thrown out, and nothing may be offered with a time, a number or a thing that was not said.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched, cloud, fakeModel } from './fixtures/watch.mjs';

// a time zone in which it is now about ten in the morning, so that "at 2" and "at 3pm" are later today
let k = new Date().getUTCHours() - 10; if (k > 12) k -= 24;
const TZ = k === 0 ? 'UTC' : `Etc/GMT${k > 0 ? '+' : ''}${k}`;

const one = (label, more = {}) => ({ label, seconds: 2400, left: 2000, ...more });
const reminder = (label, clock) => one(label, { at: true, remind: true, clock });
const page = (timers = []) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify({ has: ['timer', 'list'], timers })).toString('base64') } });
const NOT_DONE = /^(?:I did not do that\.|这件事我没有做。|這件事我沒有做。)/u;

async function bridge(t, options = {}) {
  let line = '';
  const w = await watched(t, { answer: () => line, ...options, env: { TZ, ...options.env } });
  w.send = async (text, wrote = '', timers = []) => { line = wrote; return (await w.post('ask-text', { text }, page(timers))).json; };
  return w;
}
/** Each row: [sentence, what the model writes, the timers, what the tap on the offer does]. */
async function offered(t, rows) {
  const w = await bridge(t);
  for (const [text, wrote, timers, deed] of rows) {
    const before = w.model.asked.length, say = wrote.replace(/^\[order\] /, '');
    const got = await w.send(text, wrote, timers);
    assert.equal(w.model.asked.length, before + 1, `one request: ${text}`);
    assert.match(got.reply, NOT_DONE, `${text}: ${got.reply}`);
    const offers = got.tool?.offers?.map((o) => o.say) ?? [];
    assert.equal(offers.length, 1, `${text} <- ${wrote}: ${got.reply}`);
    const tool = (await w.send(offers[0], '', timers)).tool;
    for (const [key, value] of Object.entries(deed)) assert.deepEqual(tool?.[key], value, `${say}: ${key} of ${JSON.stringify(tool)}`);
  }
}
/** Each row: [sentence, what the model writes, the timers]: nothing is offered and nothing is done. */
async function refused(t, rows) {
  const w = await bridge(t);
  for (const [text, wrote, timers] of rows) {
    const got = await w.send(text, wrote, timers);
    assert.ok(!got.tool || (got.tool.kind === 'meant' && !got.tool.offers?.some((o) => wrote.includes(o.say))), `${text} <- ${wrote}: ${JSON.stringify(got.tool)}`);
  }
}

const LAUNDRY = [one('laundry')], MUM = [reminder('给妈妈打电话', '20:00')];
test('a right reading is offered: "-ish", "quit timing it", a light verb, 撤了, words that stand apart', async (t) => {
  await offered(t, [
    ['the porridge wants eight-ish minutes, give me a shout for me', '[order] set a timer for 8 minutes for porridge', [], { kind: 'timer', do: 'start', seconds: 480 }],
    ['the washing is hung up, you can quit timing the laundry', '[order] cancel the laundry timer', LAUNDRY, { do: 'stop', name: 'laundry' }],
    ['the yeast goes in the bowl at 2, buzz me then', '[order] remind me at 2 pm to put the yeast in the bowl', [], { kind: 'timer', label: 'put the yeast in the bowl' }],
    ['妈妈已经回电话了，那个提醒撤了吧', '[order] 取消妈妈的提醒', MUM, { do: 'stop', name: '妈妈' }],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把周末拆窗帘加到待办清单', [], { kind: 'list', do: 'add', items: ['周末拆窗帘'] }],
    ['地毯要吸一吸，帮我算成一件要做的事', '[order] 把吸地毯加到待办清单', [], { kind: 'list', do: 'add', items: ['吸地毯'] }],
  ]);
});

test('and still nothing with a time, a number, a thing or a deletion that was not said', async (t) => {
  await refused(t, [
    ['the porridge wants eight-ish minutes, give me a shout for me', '[order] set a timer for 10 minutes for porridge'],
    ['the porridge wants a few-ish minutes, give me a shout for me', '[order] set a timer for 5 minutes for porridge'],
    ["don't quit timing the laundry, I need it", '[order] cancel the laundry timer', LAUNDRY],
    ["please don't cancel the laundry timer for me", '[order] cancel the laundry timer', LAUNDRY],
    ['the yeast goes in the bowl at 2, buzz me then', '[order] remind me at 3 to put the yeast in the bowl'],
    ['the yeast goes in the bowl at 2, buzz me then', '[order] remind me at 2 to put the salt in the bowl'],
    ['the yeast goes in the bowl at 2, buzz me then', '[order] remind me at 2 to throw the yeast away'],
    ['先别撤那个提醒，妈妈还没回电话', '[order] 取消妈妈的提醒', MUM],
    ['不要把妈妈的提醒删了，帮我留着', '[order] 取消妈妈的提醒', MUM],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把周末洗窗帘加到待办清单'],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把周末拆地毯加到待办清单'],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把明天拆窗帘加到待办清单'],
    ['周末得把窗帘拆一拆，给我记成一件要做的事', '[order] 把拆窗帘加到待办清单'],          // the day would be lost
    ['帮我记一下待办，我朋友在洗车', '[order] 把洗朋友加到待办清单'],
  ]);
});
