// An order no feature took: the model says in the same request that it is one, and what is nearest is offered by tap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched, cloud, fakeModel } from './fixtures/watch.mjs';
import { untag, untagPartial, untagMessage, offers, isOrder, claimsDeed } from '../assistant/meant.mjs';
import meant from '../glasses/meant.js';
import { featureFor } from '../features/index.mjs';

const NEVER = /\[(?:order|question)\]/i;
// orders no feature takes, and what should be offered for each ('' : nothing is near)
const ORDERS = [
  ['my pasta needs watching for 9 minutes', 'set a timer for 9 minutes'], ['nudge me at five to call mum', 'remind me at five to call mum'], ['we have run out of milk, sort it', ''],
  ['memorise that the gate code is 4411, save it', 'make a note: memorise that the gate code is 4411, save it'], ['these letters are too small for me, fix that', 'make the words bigger'], ['sort out subtitles, I am hard of hearing', 'captions'],
  ['get me an interpreter for the plumber', 'interpreter'], ['time how long I hold this plank', 'start the stopwatch'], ['help me calm down, I am stressed', ''], ['keep an eye on the eggs for me', ''],
  ['dim the lamp in the hall', ''], ['water the tomatoes', ''], ['print my boarding pass', ''], ['fetch the parcel from the porch', ''],
  ['面要煮8分钟，帮我看着', '设一个8分钟的计时器'], ['下午三点叫我给妈妈打电话', '下午三点提醒我给妈妈打电话'], ['家里牛奶用完了，处理一下', ''], ['门禁密码是4411，给我记住', '记一下：门禁密码是4411，给我记住'],
  ['这字太小了看不清，调一下', '字大一点'], ['我听不清，弄个字幕', '打开字幕'], ['帮我给地板打蜡', ''],
];
const QUESTIONS = [
  'how long should I boil an egg?', 'why does bread rise?', 'what is a good shopping list for a week?', 'can you explain how timers work?', 'write a note to my landlord about the heating', 'translate good morning into French',
  'tell me about the history of the alarm clock', 'give me three ways to remember names', 'is milk bad for cats', 'what text size is best for reading?', 'do octopuses sleep', 'suggest a breathing technique', 'I wonder what the oven was like in Roman times, any idea?',
  '鸡蛋要煮几分钟？', '为什么天是蓝的', '写一封关于会议的邮件', '翻译一下：明天见', '怎么记住别人的名字？', '讲讲闹钟的历史',
];

test('which features are offered: forty sentences, even when the model calls every one an order', () => {
  assert.equal(ORDERS.length + QUESTIONS.length, 40);
  const wrong = [];
  for (const [text, want] of ORDERS) { const got = offers(text).map((o) => o.say); if (want ? got[0] !== want : got.length) wrong.push([text, got]); }
  for (const text of QUESTIONS) if (offers(text).length) wrong.push([text, offers(text)]);
  assert.deepEqual(wrong, []);
});
test('what is offered is something a feature takes, without the model', async () => {
  const says = [...ORDERS.flatMap(([text]) => offers(text).map((o) => o.say)).filter((s) => !/^(?:make a note|记一下|remind me|下午三点)/u.test(s))];
  for (const text of says) assert.ok(await featureFor(text, { text, typed: true, zh: /\p{Script=Han}/u.test(text), lang: 'en', folder: '/nonexistent', has: [], timers: [], cfg: { provider: {} }, script: async (s) => s }), text);
});
test('a choice between two things is a question', () => assert.deepEqual(offers('买房好还是租房好'), []));
test('in doubt it is a question, even when the model calls it an order', () => {
  for (const text of ['I am feeling anxious tonight', 'my boss was rude to me today', 'two eggs and flour, what now', '帮我想个办法应对面试']) assert.equal(isOrder(text, 'order'), false, text);
});
test('what is switched off is not offered', () => assert.deepEqual(offers('my pasta needs watching for 9 minutes', (id) => id !== 'own:timers'), []));
test('nothing is offered that only shows, nor a new timer for one that is to go', () => {
  for (const text of ['cancel the 10 minute one', 'the pasta timer for 10 minutes can go, stop it', 'we need more coffee', 'that countdown is no use']) assert.deepEqual(offers(text), [], text);
});

test('the tag is taken off however it is written, and an answer is left alone', () => {
  for (const r of ['[order] Sure.', '[ORDER]\nSure.', '**[order]** Sure.', '【order】Sure.', 'ORDER: Sure.', 'ORDER Sure.', 'order\nSure.', '[order][order] Sure.']) assert.deepEqual(untag(r), { said: 'order', text: 'Sure.' }, r);
  for (const r of ['Order of operations matters.', 'Question marks end questions.', 'Order. That is the opposite of chaos.', 'Sure, [order] is a tag.', 'order']) assert.deepEqual(untag(r), { said: '', text: r }, r);
  for (const part of ['[', '[or', '[order', '[order]', '[order] ', '**[que', 'OR', 'ORDER', 'order\n']) assert.equal(untagPartial(part), '', JSON.stringify(part));
  assert.equal(untagPartial('Paris is'), 'Paris is');
  assert.deepEqual(untagMessage({ content: '<think>hm</think>\n[question] Four.' }), { said: 'question', message: { content: '<think>hm</think>Four.' } });
});

test('one request, the offer instead of the answer, the tag nowhere, and a question stays one', async (t) => {
  let tag = '[order] ';
  const w = await watched(t, { answer: () => `${tag}Fine words.` });
  const got = await w.ask('these letters are too small for me, fix that');
  assert.equal(got.reply, 'Nothing was done. This is only an answer:\n\nFine words.\n\nDid you mean: “make the words bigger”?');
  assert.deepEqual(got.tool.offers, [{ say: 'make the words bigger', label: 'make the words bigger' }]);
  assert.equal(w.model.asked.length, 1);
  assert.match(w.model.asked[0].messages[0].content, /\[order\]/);
  tag = '[question] ';
  const second = await w.ask('why does bread rise?');
  assert.equal(second.reply, 'Fine words.'); assert.equal(second.tool, undefined);
  assert.doesNotMatch(JSON.stringify(w.model.asked[1].messages.slice(1)), NEVER);          // not in the conversation
  tag = '';
  assert.equal((await w.ask('water the tomatoes')).reply, 'Fine words.');                 // no tag: as before
  assert.equal((await w.ask('unlock my bike')).reply, 'Nothing was done. This is only an answer:\n\nFine words.');   // an order: said above
  tag = '[order] ';
  assert.equal((await w.ask('why is milk white?')).reply, 'Fine words.');                 // a question stays one
});
test('streamed, spoken and typed on the computer: no tag anywhere', async (t) => {
  const w = await watched(t, { answer: '[order] Fine words.', heard: 'these letters are too small for me, fix that' });
  for (const r of [await w.post('ask-text?stream=1', { text: 'these letters are too small for me, fix that' }), await w.post('ask-audio?stream=1', Buffer.alloc(32000, 40))]) assert.doesNotMatch(r.text, NEVER);
  const chat = await w.post('chat/say', { text: 'these letters are too small for me, fix that' }, { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } });
  assert.doesNotMatch(chat.text, NEVER);
  assert.match(chat.text, /"say":"make the words bigger"/);                             // offered by tap
});
test('a cloud service gets the instruction and nothing else new', async (t) => {
  const service = await fakeModel('[order] Fine words.'); t.after(() => service.close());
  const w = await watched(t, { env: cloud(service) });
  const got = await w.ask('these letters are too small for me, fix that');
  assert.match(got.reply, /Nothing was done\./); assert.doesNotMatch(got.reply, NEVER);
  assert.equal(service.asked.length, 1);
});
test('on the glasses nothing happens without the tap', () => {
  const asked = [];
  const tool = meant.create({ open: () => true, ask: (s) => asked.push(s) });
  tool.take({ lang: 'en', offers: [{ say: 'show my list' }] });
  assert.match(tool.screen().join('\n'), /I did not do that[^]*> show my list/);
  assert.equal(asked.length, 0);
  tool.tap();
  assert.deepEqual(asked, ['show my list']);
});
test('orders that must be answered "I did not do that", with and without the tag; what words fulfil is an answer', async (t) => {
  let tag = '';
  const w = await watched(t, { answer: (q, asked) => `${asked.messages[0].content.includes('[order]') ? tag : ''}Done, I have done that.` });
  for (tag of ['', '[order] ']) for (const text of ['Take the lemons off, they came in.', 'Start timing the Patel call.', 'start timing Blue Harbor', '她还了，划掉吧', 'keep the screen off', 'add an action, chase Lena about the invoice', '鸡蛋不用了，删掉']) {
    const before = w.model.asked.length, got = await w.ask(text);
    if (w.model.asked.length > before) assert.match(got.reply, /^(?:I did not do that\.|这件事我没有做。)/, text);
    assert.doesNotMatch(got.reply, /Done, I have/, text);
  }
  tag = '[order] ';
  for (const text of ['tell me a joke', 'give me a recipe with leeks', 'list three uses for a brick', 'a recipe for leek soup', '讲个笑话', '翻译一下晚安', '帮我写个请假条'])
    assert.equal((await w.ask(text)).reply, 'Done, I have done that.', text);
});

test('after an order nobody carried out, "I will" and "I can" are claims too; a question keeps its answer', () => {
  for (const reply of ["I will do that.", "I'll take care of it.", "I'll handle that.", 'I can cancel them for you.', 'Let me cancel those for you.', 'Okay, I will.', "Sure, I'll get right on it.", 'I will be cancelling them.']) assert.equal(claimsDeed('cancel all my meetings', reply), true, reply);
  for (const text of ['can you explain how a fridge works', 'what can you do', 'could you help me with my cv']) assert.equal(claimsDeed(text, 'I can do that. I will take care of it.'), false, text);
});

test('"I have added X to your list of ..." is a claim also after a sentence that only speaks of a list and a thing', () => {
  for (const text of ['my list is missing milk', 'i am short of milk on the list']) assert.equal(claimsDeed(text, 'I have added milk to your list of things to buy.'), true, text);
  assert.equal(claimsDeed('what is on a good packing list', 'I have added socks to your list of ideas.'), false);
});

test('a message written for the person keeps what they would say in it: nothing is cut out of it', () => {
  for (const [said, reply] of [['Ask for Friday off', 'Hi Sam,\n\nCould I take Friday off?\nI will finish the report before then.\nThank you.'],
    ['帮我请周五的假', '王经理您好：\n周五我想请一天假。\n我会提前把报告做完。']]) assert.equal(claimsDeed(said, reply), false, said);
  assert.equal(claimsDeed('Ask for Friday off', 'I will send it now.'), true);
  assert.equal(claimsDeed('stop it', 'Hi there,\nI have stopped your timer.'), true);
});
