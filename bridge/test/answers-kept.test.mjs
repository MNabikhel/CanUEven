// An answer of the model is never thrown away unless it claims a deed itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { above } from '../assistant/meant.mjs';
import { lacking } from '../features/cant.mjs';

const PLAIN = 'Here is one way to put it.';
const KEPT = ['Email subject line for asking for a raise', "Message for Mum's birthday card", 'Reply to this: can you make Friday?', 'Remove red wine stain from a carpet?', 'Pay the rent or the car first?',
  'Caption for a photo of my dog', 'Name for a cat', 'Plan for a rainy Sunday', 'Turn of phrase for saying no kindly', 'Set menu or a la carte', 'Cancel culture and its critics', 'Book like Dune', 'Order of the planets', 'Text for a thank you card', 'Call option in one line',
  '订婚戒指戴哪只手', '定价策略有几种', '取消订阅的英文', '预订酒店用英语说', '发工资一般是几号', '关灯睡觉好不好', '设计一个标志要注意什么', '添加剂有害吗', '停车费怎么算', '删除线怎么打'];

test('a draft, a how-to, a translation or a question is never said to be all claim', () => {
  for (const said of KEPT) assert.notEqual(above(said, PLAIN), 'all', said);
});
test('an answer that claims a deed gets the line above it; one that is nothing but the claim was not done', () => {
  for (const [said, reply, kind] of [['send it to Sam', 'Done, I have sent it.', 'all'], ['the dentist one goes to Friday', 'I will change the appointment to Friday.', 'line'], ['turn off the lights', 'I have turned off the lights. The switch is by the door.', 'line'], ['unlock my bike', 'Your bike is now unlocked.', 'line'], ['关灯', '已经关了。', 'line']]) assert.ok(above(said, reply) === kind || (kind === 'line' && above(said, reply) === 'all'), `${said}: ${above(said, reply)}`);
});
test('a question by its mark, and what only sounds like an order, goes to the model', () => {
  for (const said of ['Buy or rent?', 'Book a flight?', 'Play some jazz?', 'Get me to sleep', 'Guide me to better sleep', 'Take me to the best part of Rome', 'Buy low sell high']) assert.equal(lacking(said), null, said);
  for (const said of ['can you call mum?', 'Book a flight', 'Play some jazz', 'take me to the station']) assert.ok(lacking(said), said);
});

test('through the real server: the answer comes word for word', async (t) => {
  const { watched } = await import('./fixtures/watch.mjs');
  const w = await watched(t, { answer: () => PLAIN });
  for (const said of KEPT) { const got = await w.ask(said); if (got.reply.includes(PLAIN)) continue; assert.fail(`${said} -> ${got.reply}`); }
});

test('a signature under a draft is no claim', () => {
  assert.equal(above('the rent is due at 5', 'Here is a reminder text.\n"Rent is due at 5."\n(Sent from my phone)'), '');
});
