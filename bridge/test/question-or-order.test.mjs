// An order said without asking for anything: the plain forms are offered to the model for it too, and whether it is a
// question or an order is made plain to the model. The stand-in here writes the line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { formsOf } from '../assistant/reword.mjs';

const page = (says = { has: ['timer', 'list'], timers: [] }) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify(says)).toString('base64') } });
const lastAsked = (w) => w.model.asked.at(-1).messages.at(-1).content;

// [the sentence, what the model writes, what is offered]
const ONLY_TOLD = [
  ['the dough has to prove for 45 minutes', '[order] set a timer for 45 minutes for dough', 'set a timer for 45 minutes for dough'],
  ['the parcel man is due at quarter past three, holler', '[order] remind me at 3:15 about the parcel', 'remind me at 3:15 about the parcel'],
  ['not a drop of shampoo left in this house', '[order] add shampoo to my shopping list', 'add shampoo to my shopping list'],
  ['洗发水只剩一点点了', '[order] 把洗发水加到购物清单', '把洗发水加到购物清单'],
];

test('something told that is to be done: the forms stand under it, and the line is offered', async (t) => {
  let line = '';
  const w = await watched(t, { answer: () => line });
  for (const [text, wrote, say] of ONLY_TOLD) {
    line = wrote;
    const got = (await w.post('ask-text', { text }, page())).json;
    assert.ok(lastAsked(w).startsWith(text) && lastAsked(w).includes('[order]'), `forms under: ${lastAsked(w)}`);
    assert.deepEqual(got.tool?.offers?.map((o) => o.say), [say], `${text}: ${got.reply}`);
  }
});

test('a thing on a list that is dealt with: ticking it is offered', async (t) => {
  const w = await watched(t, { answer: '[order] tick off batteries on my shopping list' });
  const got = (await w.post('ask-text', { text: 'the batteries are in my bag now' }, page({ has: ['list'], timers: [] }))).json;
  assert.deepEqual(got.tool?.offers?.map((o) => o.say), ['tick off batteries on my shopping list'], got.reply);
});

test('talk that names a length or a time still gets no forms', async () => {
  for (const text of ['I spent forty minutes on hold this morning', 'the film went on for three hours', 'it is four hours until my train', 'if only the day had two more hours', '要是每天能多出两个小时就好了', '我昨天熨衣服熨了四十分钟', 'the walk took 20 minutes']) {
    assert.deepEqual(await formsOf(text, { running: 0, listed: true }), [], text);
  }
});
