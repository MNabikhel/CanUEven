// A screen that waits for an answer keeps a short answer and lets a new question or order go on; a hard choice is offered help, not opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { meantElsewhere, makeSpeaker } from '../glasses/speak.js';
import { practiceRequest, decideOffer } from '../features/practice.mjs';
import { answerKind } from '../builder/wish.mjs';

const NEW = ['Tell me a joke', "What's a good book for a long flight", 'What time is it', 'Set a timer for five minutes', 'How do I boil an egg', 'Open Time Plan', 'Remind me to call mom', 'Who is Ada Lovelace', 'Why is the sky blue', 'Can you tell me the capital of Peru', 'Translate good morning', 'What can you do',
  '讲个笑话', '給我講個笑話', '告诉我明天是星期几', '怎么煮鸡蛋', '什么是黑洞', '现在几点', '打开两小时计划', '提醒我给妈妈打电话', '帮我设个闹钟', '为什么天是蓝的', '谁是鲁迅', '翻译早上好'];
const ANSWERS = ['It costs too much', 'My friends are there', "I'm tired", 'What I would miss is the garden', 'Nothing really', 'How much it would cost', 'Better pay', 'Tell them I am not sure', '太贵了', '我很累', '朋友都在那里', '没有', '怎么说呢，有点远', '工资更高', '离家近', '不知道'];

test('a new question or order is not taken for an answer; a short answer is', () => {
  for (const s of NEW) assert.equal(meantElsewhere(s), true, s);
  for (const s of ANSWERS) assert.equal(meantElsewhere(s), false, s);
  for (const s of ['Why do you want this job', 'What is the budget', 'Tell me about the team', 'How do you see my future here', '为什么不行', '怎么样']) assert.equal(meantElsewhere(s, { orders: true }), false, s);
  for (const s of ['Tell me a joke', 'Set a timer for five minutes', 'What time is it', '讲个笑话', '打开两小时计划']) assert.equal(meantElsewhere(s, { orders: true }), true, s);
});

test('spoken on a screen that waits: a question leaves it and is asked, an answer goes in', async () => {
  for (const [heard, asked] of [['Tell me a joke', true], ['It costs too much', false]]) {
    const got = [], went = [];
    const speaker = makeSpeaker({ hear: async (on) => { on(new Uint8Array(2)); return true; }, deaf() {}, post: async () => ({ heard }), now: () => 0, redraw() {}, leave: () => went.push('left'), ask: (s) => went.push(s) }, (s) => got.push(s));
    speaker.tap(); await new Promise((r) => setImmediate(r)); speaker.tap(); await new Promise((r) => setImmediate(r));
    assert.deepEqual([got, went], asked ? [[], ['left', heard]] : [[heard], []]);
  }
});

test('a hard choice that asks for nothing opens no helper: one is offered', () => {
  for (const s of ["I can't decide between staying in or going out tonight", 'I need to decide whether to sell the car']) {
    assert.equal(practiceRequest(s), null, s);
    const [offer] = decideOffer(s);
    assert.equal(practiceRequest(offer.say)?.kind, 'decide', offer.say);
  }
  assert.equal(practiceRequest('Help me decide between staying in or going out')?.kind, 'decide');
  assert.deepEqual(decideOffer('Tell me a joke'), []);
});

test('while an app being built asks something, an order is not its answer', () => {
  for (const s of ['Tell me a joke', 'Set a timer for ten minutes', '讲个笑话']) assert.equal(answerKind(s), 'other', s);
  for (const s of ['push-ups', 'eight glasses', '每天八杯']) assert.equal(answerKind(s), 'answer', s);
});

test('under an app builder question: more orders are not its answer, and answers that sound like one are', () => {
  for (const s of ['Explain how tides work', 'Start a stopwatch', 'Do I have any meetings today', 'Take a note: buy batteries', '帮我翻译一下早上好', '开始计时', '今天有什么会议', '给我讲个笑话']) assert.equal(answerKind(s), 'other', s);
  for (const s of ['How about badminton', 'What about Paris and New York', 'Tell me when to stretch', '什么都行', 'How many glasses I drink']) assert.equal(answerKind(s), 'answer', s);
});

test('"move the meeting to Friday" is not a change to the app on the display; "move the total to the bottom" is', async () => {
  const { changeFor } = await import('../builder/wish.mjs');
  const open = { names: [], current: 'x', open: true };
  assert.equal(changeFor('move the meeting to Friday', open), null);
  assert.ok(changeFor('move the total to the bottom', open));
});

test('an open app leaves a timer, a reminder, a list and "stop the app" to the page; its own words stay', async () => {
  const { leavesApp } = await import('../glasses/speak.js');
  for (const s of ['Set a timer for five minutes', 'Remind me to call mom', 'Stop the timer', 'Close the app', 'Open Time Plan', 'Add milk to my shopping list', '定个十分钟的计时', '提醒我喝水', '打开两小时计划', '关闭应用']) assert.equal(leavesApp(s), true, s);
  for (const s of ['stop', 'add five', 'stop the round', 'start the meeting', 'read ten pages', 'next', 'open it up', '读十页书', '下一个', '停']) assert.equal(leavesApp(s), false, s);
});

test('"set the table" is part of a message, "set a timer" is an order', () => {
  assert.equal(meantElsewhere('Please set the table before dinner', { orders: true }), false);
  assert.equal(meantElsewhere('Set a ten minute timer', { orders: true }), true);
});

test('a remark starts no build; an app described without asking is offered', async () => {
  const { wishFor, offerFor } = await import('../builder/wish.mjs');
  for (const s of ['An app to order food is what he showed me', 'Another app to install, great', 'I want an app that works for once', '我想要一个应用，可是太贵了']) assert.equal(wishFor(s), null, s);
  assert.equal(wishFor('An app that counts my push-ups'), null);
  assert.ok(offerFor('An app that counts my push-ups'));
  assert.ok(wishFor('Make me an app that counts my push-ups'));
});

test('under an app builder question a sentence in question form waits for a tap; "move my meeting to four" changes no app', async () => {
  const { asksLike, changeFor, YES_ANSWER } = await import('../builder/wish.mjs');
  for (const s of ['What about my password hunter2', 'How about badminton', 'Should it use my salary', 'Could it be Paris?']) assert.equal(asksLike(s), true, s);
  for (const s of ['push-ups', 'How many glasses I drink', 'Tell me when to stretch', '每天八杯']) assert.equal(asksLike(s), false, s);
  assert.equal('answer: How about badminton'.replace(YES_ANSWER, ''), 'How about badminton');
  const open = { names: [], current: 'x', open: true };
  for (const s of ["Move my meeting with Dana to four o'clock", 'Move lunch with Sam to 2 pm', 'Change my reminder to noon', 'Cancel the three o clock meeting', '把会议改到下午四点']) assert.equal(changeFor(s, open), null, s);
  for (const s of ['move the total to the bottom', 'make the text shorter', 'Show only the first meeting']) assert.ok(changeFor(s, open), s);
});
