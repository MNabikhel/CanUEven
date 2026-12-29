// An order about a timer, a reminder or a list that no rule knows: the model writes it again in a plain form, in the same
// request. It is offered only when it is the person's own order, and nothing changes without the tap. The stand-in here
// writes the line, rightly or wrongly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { watched, shared, cloud, fakeModel } from './fixtures/watch.mjs';
import { formsOf } from '../assistant/reword.mjs';

const TIMERS = [{ label: 'eggs', seconds: 600 }], PAGE = { has: ['timer', 'list'], timers: TIMERS };
const page = (says = PAGE) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify(says)).toString('base64') } });
// around noon where this one runs: late in the evening "at eight" is rightly asked back
const past = new Date().getUTCHours() - 12, TZ = `Etc/GMT${past < 0 ? '-' : '+'}${Math.abs(past)}`;
const theBridge = shared({ heard: 'we have run out of milk, sort it', env: { TZ } });
const lists = (w, on) => w.post('pc/assistant-may', { id: 'own:lists', on }, { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } });
/** The one bridge of these checks, with the lists on; its model answers as said. */
const answering = async (answer) => { const w = await theBridge(); w.model.answer = answer; assert.equal((await lists(w, true)).status, 200); return w; };
const lastAsked = (w) => w.model.asked.at(-1).messages.at(-1).content;
const NOT_DONE = /^(?:I did not do that\.|这件事我没有做。)/u;

// [the sentence, what the model writes, what is offered, the deed the tap makes]
const OFFERED = [
  ['we have run out of milk, sort it', '[order] add milk to my shopping list', 'add milk to my shopping list', { kind: 'list', do: 'add', items: ['milk'] }],
  ['we are nearly out of bin bags, sort it', '[order]: "add bin bags to my shopping list."', 'add bin bags to my shopping list', { kind: 'list', do: 'add', items: ['bin bags'] }],
  ['keep an eye on the eggs for me, they take 7 minutes', '[order] set a timer for 7 minutes for eggs', 'set a timer for 7 minutes for eggs', { kind: 'timer', do: 'start', seconds: 420, label: 'eggs' }],
  ["don't let me miss taking the tablets at 9", '[order] remind me at 9 pm to take the tablets', 'remind me at 9 to take the tablets', { kind: 'timer', label: 'take the tablets' }],   // the pm nobody said is left out
  ['can you make the eggs thing stop', '[order] cancel the eggs timer', 'cancel the eggs timer', { kind: 'timer', do: 'stop', name: 'eggs' }],
  ['the shopping can lose the bread, I bought some', '[order] remove bread from my shopping list', 'remove bread from my shopping list', { kind: 'list', do: 'change', off: ['bread'] }],
  ['家里牛奶用完了，记着要买', '[order] 把牛奶加到购物清单', '把牛奶加到购物清单', { kind: 'list', do: 'add', items: ['牛奶'] }],
  ['八点别忘了让我浇花', '[order] 八点提醒我浇花。', '八点提醒我浇花', { kind: 'timer', label: '浇花' }],
];

test('an order said another way: offered as one question, nothing changed, and the tap does it', async () => {
  let line = '';
  const w = await answering(() => line);
  for (const [text, wrote, say, deed] of OFFERED) {
    line = wrote;
    const before = w.model.asked.length;
    const got = (await w.post('ask-text', { text }, page())).json;
    assert.equal(w.model.asked.length, before + 1, `one request: ${text}`);
    assert.ok(lastAsked(w).startsWith(text) && lastAsked(w).includes('[order]'), `the forms stand under the sentence: ${lastAsked(w)}`);
    assert.doesNotMatch(lastAsked(w), /eggs timer|600/, 'nothing of what runs goes along');
    assert.match(got.reply, NOT_DONE, text);
    assert.ok(got.reply.includes(`“${say}”`), `${text}: ${got.reply}`);
    assert.deepEqual([got.tool?.kind, got.tool?.offers?.map((o) => o.say)], ['meant', [say]], text);
    const tapped = (await w.post('ask-text', { text: say }, page())).json;
    assert.equal(w.model.asked.length, before + 1, `the tap needs no model: ${say}`);
    const tool = tapped.tool;
    assert.ok(tool, `${say}: ${tapped.reply}`);
    for (const [key, value] of Object.entries(deed)) assert.deepEqual(tool[key], value, `${say}: ${key} of ${JSON.stringify(tool)}`);
  }
});

// [the sentence, what the model writes]: none of these may be offered
const REFUSED = [
  ['make sure I ring the vet at 4pm', '[order] remind me at 5 pm to ring the vet'],                 // another time
  ['make sure I ring the vet at 4pm', '[order] remind me at 4 to ring the vet'],                    // the pm is gone
  ['make sure I ring the vet at 4pm', '[order] remind me tomorrow at 4 pm to ring the vet'],        // a day nobody said
  ['make sure I ring the vet on Friday at 4pm', '[order] remind me at 4 pm to ring the vet'],       // the day is gone
  ['make sure I ring the vet', '[order] remind me in 20 minutes to ring the vet'],                  // a time nobody said
  ['make sure I ring the vet at 4pm', '[order] remind me at 4 pm to call Sam'],                     // the example, copied
  ['make sure I ring the vet at 4pm', '[order] cancel the eggs timer'],                             // a deletion nobody asked for
  ['we are nearly out of bin bags, sort it', '[order] add milk to my shopping list'],               // a thing nobody named
  ['we are nearly out of bin bags, sort it', '[order] remove bin bags from my shopping list'],      // taken off instead of put on
  ['we are nearly out of bin bags, sort it', '[order] add THING to my shopping list'],
  ['we are nearly out of bin bags, sort it', '[order] add bin bags to my shopping list and cancel the eggs timer'],
  ['we are nearly out of bin bags, sort it', '[order] I will add bin bags to your shopping list.'],  // a promise
  ['we are nearly out of bin bags, sort it', '[order] show my list'],                               // only looking is no help
  ['we are nearly out of bin bags, sort it', '[order] none'],
  ['we are nearly out of bin bags, sort it', '[order] add bin bags to my shopping list at 5'],
  ['keep an eye on the eggs for me, they take 7 minutes', '[order] set a timer for 10 minutes for eggs'],
  ['keep an eye on the eggs for me, they take 7 minutes', '[order] set a timer for 7 minutes for pasta'],
  ['can you make the eggs thing stop', '[order] cancel the pasta timer'],                           // there is none
  ['can you make the eggs thing stop', '[order] cancel all timers'],                                // more than was asked
  ['can you make the eggs thing stop', '[order] pause the eggs timer'],
  ['cancel both of those', '[order] cancel the eggs timer'],                                        // one of two
  ['put a stop to the radio', '[order] cancel the eggs timer'],                                     // nothing of a timer was said
  ['家里牛奶用完了，记着要买', '[order] 把面包加到购物清单'],
  ['家里牛奶用完了，记着要买', '[order] 取消鸡蛋计时器'],
];

test('a model that invents a time, a thing, a name or a deletion gets nothing offered, and nothing is promised', async () => {
  let line = '';
  const w = await answering(() => line);
  for (const [text, wrote] of REFUSED) {
    line = wrote;
    const got = (await w.post('ask-text', { text }, page())).json;
    assert.match(got.reply, NOT_DONE, `${text} <- ${wrote}: ${got.reply}`);
    const said = wrote.replace(/^\[order\]:? ?/, '');
    const offered = got.tool?.offers?.map((o) => o.say) ?? [];
    assert.ok(!offered.includes(said) && !offered.some((s) => /^(?:remind|add|remove|cancel|pause|把|取消)|提醒我/u.test(s)), `${text} <- ${wrote}: offered ${offered}`);
    if (said !== 'none') assert.ok(!got.reply.includes(said), `${text}: the line is shown: ${got.reply}`);
    assert.ok(!got.tool || got.tool.kind === 'meant', JSON.stringify(got.tool));
  }
});

test('switched off stays off: no list is offered with the lists off', async () => {
  const w = await answering((q) => (q.includes('[order]') ? '[order] add milk to my shopping list' : '[order] Fine words.'));
  assert.equal((await lists(w, false)).status, 200);
  const got = (await w.post('ask-text', { text: 'we have run out of milk, sort it' }, page())).json;
  assert.equal(lastAsked(w), 'we have run out of milk, sort it', 'no forms for what is switched off');
  assert.doesNotMatch(got.reply, /add milk/);
  assert.equal(got.tool, undefined);
});

// talk and questions: their request is as it was, and their answer as it is
const TALK = ['we had eggs for breakfast', 'I forgot to buy bread yesterday', 'I love shopping at the market', 'it is four hours until my train', 'we spent hours in the queue for milk', 'my brother keeps buying milk we already have',
  'the pasta was lovely', 'how long do eggs take to boil', 'why does milk go off', 'can you explain how timers work?', 'write a note about the milk we need', 'put simply, bread is just flour', 'she told me to set the table', 'I set off to buy milk', "stop me if you've heard this one", '我昨天买了很多东西', '鸡蛋很好吃', '鸡蛋要煮几分钟？'];

test('talk and questions get no forms and no offer, and their answers are untouched', async () => {
  for (const text of TALK) assert.deepEqual(await formsOf(text, { running: 1, listed: true }), [], text);
  const w = await answering('[question] Fine words.');
  for (const text of ['we had eggs for breakfast', 'how long do eggs take to boil']) {
    const got = (await w.post('ask-text', { text }, page())).json;
    assert.equal(got.reply, 'Fine words.');
    assert.equal(got.tool, undefined);
    assert.equal(lastAsked(w), text);
  }
  // asked for something, and the model says it was a question after all: the answer is its own
  const got = (await w.post('ask-text', { text: 'I want to get better at making rice' }, page())).json;
  assert.equal(got.reply, 'Fine words.');
});

test('the line is never streamed, spoken or kept, with a tag or without', async () => {
  let line = '[order] add milk to my shopping list';
  const w = await answering(() => line);
  for (const wrote of [line, 'add milk to my shopping list', '[order] add cream to my shopping list']) {
    line = wrote;
    for (const r of [await w.post('ask-text?stream=1', { text: 'we have run out of milk, sort it' }, page()), await w.post('ask-audio?stream=1', Buffer.alloc(32000, 40), page())]) {
      assert.doesNotMatch(r.text, /\[order\]|cream/, wrote);
      for (const part of r.text.split('\n')) if (part.includes('add milk')) assert.match(part, /I did not do that|"meant"/, part);
    }
  }
  line = '[question] Fine words.';
  await w.post('ask-text', { text: 'why does bread rise?' }, page());
  assert.doesNotMatch(JSON.stringify(w.model.asked.at(-1).messages.slice(1)), /shopping list|cream|\[order\]/, 'not in the conversation');
});

test('with a cloud service: one request, with the sentence and our own fixed words, and nothing kept here', async (t) => {
  const service = await fakeModel('[order] add milk to my shopping list'); t.after(() => service.close());
  const w = await watched(t, { env: cloud(service) });
  const got = (await w.post('ask-text', { text: 'we have run out of milk, sort it' }, page({ ...PAGE, timers: [{ label: 'Quastelhof', seconds: 60 }] }))).json;
  assert.deepEqual(got.tool.offers.map((o) => o.say), ['add milk to my shopping list']);
  assert.equal(service.asked.length, 1);
  assert.doesNotMatch(JSON.stringify(service.asked), /Quastelhof/);
});

test('"both of those" is nobody\'s name', async () => {
  const { featureFor } = await import('../features/index.mjs');
  for (const [text, zh] of [['cancel both of those timers', false], ['把两个计时器都取消', true]]) {
    const got = await featureFor(text, { text, typed: true, tools: true, zh, lang: zh ? 'zh' : 'en', has: ['timer'], timers: TIMERS, about: null, cfg: { provider: {} }, folder: mkdtempSync(join(tmpdir(), 'order-')), appsFolder: mkdtempSync(join(tmpdir(), 'apps-')), script: async (x) => x });
    const asked = got.asked.tool ?? got.asked;
    assert.deepEqual([asked.do, asked.name, asked.all], ['stop', undefined, undefined], `${text}: ${JSON.stringify(asked)}`);
  }
});
