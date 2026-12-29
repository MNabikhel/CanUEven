// An order said without asking for anything: the plain forms are offered to the model for it too, and whether it is a
// question or an order is made plain to the model. The stand-in here writes the line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched, shared, cloud, fakeModel } from './fixtures/watch.mjs';
import { formsOf } from '../assistant/reword.mjs';

const page = (says = { has: ['timer', 'list'], timers: [] }) => ({ headers: { 'x-tools': Buffer.from(JSON.stringify(says)).toString('base64') } });
const theBridge = shared();
/** The one bridge of these checks; its model answers as said. */
const answering = async (answer) => { const w = await theBridge(); w.model.answer = answer; return w; };
const lastAsked = (w) => w.model.asked.at(-1).messages.at(-1).content;

// [the sentence, what the model writes, what is offered]
const ONLY_TOLD = [
  ['the dough has to prove for 45 minutes', '[order] set a timer for 45 minutes for dough', 'set a timer for 45 minutes for dough'],
  ['the parcel man is due at quarter past three, holler', '[order] remind me at 3:15 about the parcel', 'remind me at 3:15 about the parcel'],
  ['not a drop of shampoo left in this house', '[order] add shampoo to my shopping list', 'add shampoo to my shopping list'],
  ['洗发水只剩一点点了', '[order] 把洗发水加到购物清单', '把洗发水加到购物清单'],
];

test('something told that is to be done: the forms stand under it, and the line is offered', async () => {
  let line = '';
  const w = await answering(() => line);
  for (const [text, wrote, say] of ONLY_TOLD) {
    line = wrote;
    const got = (await w.post('ask-text', { text }, page())).json;
    assert.ok(lastAsked(w).startsWith(text) && lastAsked(w).includes('[order]'), `forms under: ${lastAsked(w)}`);
    assert.deepEqual(got.tool?.offers?.map((o) => o.say), [say], `${text}: ${got.reply}`);
  }
});

test('a thing on a list that is dealt with: ticking it is offered', async () => {
  const w = await answering('[order] tick off batteries on my shopping list');
  const got = (await w.post('ask-text', { text: 'the batteries are in my bag now' }, page({ has: ['list'], timers: [] }))).json;
  assert.deepEqual(got.tool?.offers?.map((o) => o.say), ['tick off batteries on my shopping list'], got.reply);
});

test('talk that names a length or a time still gets no forms', async () => {
  for (const text of ['I spent forty minutes on hold this morning', 'the film went on for three hours', 'it is four hours until my train', 'if only the day had two more hours', '要是每天能多出两个小时就好了', '我昨天熨衣服熨了四十分钟', 'the walk took 20 minutes']) {
    assert.deepEqual(await formsOf(text, { running: 0, listed: true }), [], text);
  }
});

test('a refusal, words that keep something, and what is over get no forms: they are asked once', async () => {
  for (const text of [
    "don't cancel that reminder", 'do not stop the timer', "please don't delete the shopping list", 'keep that reminder', 'leave the reminder alone', '保留提醒', '保留那个提醒', '别取消提醒', '不要删除清单', '把提醒留着',
    'she called me at 5 pm', 'we met at three', 'the alarm woke me at six', 'my timer rang after five minutes', 'I waited twenty minutes for the bus', 'I set a timer for ten minutes and burned the rice', 'I cancelled the reminder this morning',
    '我三点吃了药', '他三点来的', '我们三点见了面', '提醒响过了', '等了二十分钟公交车', '我定了十分钟的计时器，结果饭糊了',
  ]) assert.deepEqual(await formsOf(text, { running: 1, listed: true }), [], text);
});
test('and an order beside such words still gets them', async () => {
  for (const [text, form] of [
    ['mum called, remind me to ring her at six', 'remind'], ['the soup boiled over, give it another five minutes', 'more'], ['keep the soup going for ten more minutes', 'remind'], ['leave the pasta another two minutes', 'more'],
    ['妈妈已经回电话了，那个提醒撤了吧', 'forget'], ['牛奶没了', 'add'], ['面煮了三分钟了，还要五分钟', 'timer'],
  ]) assert.ok((await formsOf(text, { running: 1, listed: true })).includes(form), `${text}: ${await formsOf(text, { running: 1, listed: true })}`);
});

// ---- question or order ----------------------------------------------------------------------
// A small model calls "the dough has to prove for 45 minutes" a question. It is asked that first, in a short request.
const TOLD = 'the dough has to prove for 45 minutes', LINE = 'set a timer for 45 minutes for dough';
const FIRST = /probably something for you to do|多半是要你做事/u;

test('on this computer it is asked first whether it is an order: the line is offered, and no second request', async () => {
  const w = await answering((q) => (FIRST.test(q) ? `[order] ${LINE}` : '[question] Fine words.'));
  const got = (await w.post('ask-text', { text: TOLD }, page())).json;
  assert.deepEqual(got.tool?.offers?.map((o) => o.say), [LINE], got.reply);
  assert.equal(got.tool.kind, 'meant', 'nothing is started without the tap');
  assert.equal(w.model.asked.length, 1);
});

test('no line that may be offered: the sentence is asked as before, one more request, and its answer is whole', async () => {
  let first = '';
  const w = await answering((q) => (FIRST.test(q) ? first : '[question] Fine words.'));
  for (const said of ['[question] Fine words.', '[order] set a timer for 10 minutes for dough', '[order] I will set it.', '[order] none']) {
    first = said;
    const before = w.model.asked.length;
    const got = (await w.post('ask-text', { text: TOLD }, page())).json;
    assert.equal(got.reply, 'Fine words.', said);
    assert.equal(got.tool, undefined, said);
    assert.equal(w.model.asked.length, before + 2, said);
    assert.doesNotMatch(lastAsked(w), FIRST);
    assert.doesNotMatch(JSON.stringify(w.model.asked.at(-1).messages.slice(1, -1)), /probably something|I will set it/, 'the first request is not kept');
  }
});

test('a sentence that gets no forms is asked once', async () => {
  const w = await answering('[question] Fine words.');
  await w.post('ask-text', { text: 'why does dough rise?' }, page());
  assert.equal(w.model.asked.length, 1);
});

test('with a cloud service the sentence goes once, with the words it went with before', async (t) => {
  const service = await fakeModel('[question] Fine words.'); t.after(() => service.close());
  const w = await watched(t, { env: cloud(service) });
  const got = (await w.post('ask-text', { text: TOLD }, page())).json;
  assert.equal(got.reply, 'Fine words.');
  assert.equal(service.asked.length, 1);
  assert.doesNotMatch(JSON.stringify(service.asked), FIRST);
});
