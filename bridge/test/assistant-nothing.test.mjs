// A model that says "Done" must not be believed: an order that no feature took is answered "I did not do that", without its words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { nothingDone } from '../assistant/nothing.mjs';

test('orders are told apart from questions and from work a model can do', () => {
  for (const text of ['Set a timer for when the pasta is done', 'remind me about the milk somehow', 'Can you send an email to Bob', 'email Priya the slides', 'order me a pizza', 'turn off the lights', 'add eggs to my shopping list',
    'book a table for two', 'call my mum', 'clear my list', '清空清单', 'remind me about the dentist at 3', 'cancel the dentist thing, I already called them', 'got the brackets, take them off', 'Stop the clock.', 'okay, start a counter', '帮我给小王发邮件', '提醒我喝水', '订一张机票', '把牛奶加到清单里', '关掉客厅的灯']) assert.ok(nothingDone(text), text);
  for (const text of ['What is the capital of France?', 'how do I set a timer on my oven?', 'add 2 and 3', 'turn 5 miles into kilometres', 'write an email to Bob', 'draft a message to my boss', 'order these words by length', 'book recommendations please',
    'call it what you like', 'email etiquette tips', 'give me three dinner ideas', 'remind me what a prime number is', 'carry on', 'set out the pros and cons', 'call me Sam', 'send me a joke', 'count the letters in banana', 'log of 100', 'cancel culture explained', 'call option meaning', 'phone number format in France', 'change the subject', 'stop the bleeding, first aid', 'buy vs rent', 'add some humour to my story', 'set up a meeting agenda', 'remind me the capital of Peru', 'remind me of the plot of Hamlet', '数一下这句话有几个字', '帮我加上标点', '再加个笑话', '帮我订一个健身计划', '删掉废话，润色一下这段', '提醒我相对论的要点', '取消文化', '买车建议', '设想一下没有互联网的生活', 'tell me about Rome', '设计师是做什么的？', '定义一下熵', '发邮件有什么礼节吗？', '给我讲个故事']) assert.equal(nothingDone(text), '', text);
});

test('on the display: the plain words, not those of a model that claims it did it', async (t) => {
  const w = await watched(t, { answer: 'Done, I have sent it.' });
  // an order to send is a draft now (features/desk.mjs), and says first that nothing was sent
  assert.match((await w.ask('send an email to Bob about Friday')).reply, /^Not sent\./);
  const order = await w.ask('unlock my bike');
  assert.equal(order.reply, 'I did not do that.');
  assert.match((await w.ask('turn off the lights')).reply, /^I can't do that yet\./);   // features/cant.mjs: the model is not asked
  const question = await w.ask('why is the sky blue?');
  assert.equal(question.reply, 'Nothing was done. This is only an answer:\n\nDone, I have sent it.');   // whole; "I have sent" is said to be untrue
});
