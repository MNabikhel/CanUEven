// An answer of the model is never thrown away unless it claims a deed itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { withoutClaims } from '../assistant/meant.mjs';
import { lacking } from '../features/cant.mjs';

const PLAIN = 'Here is one way to put it.';
const KEPT = ['Email subject line for asking for a raise', "Message for Mum's birthday card", 'Reply to this: can you make Friday?', 'Remove red wine stain from a carpet?', 'Pay the rent or the car first?',
  'Caption for a photo of my dog', 'Name for a cat', 'Plan for a rainy Sunday', 'Turn of phrase for saying no kindly', 'Set menu or a la carte', 'Cancel culture and its critics', 'Book like Dune', 'Order of the planets', 'Text for a thank you card', 'Call option in one line',
  '订婚戒指戴哪只手', '定价策略有几种', '取消订阅的英文', '预订酒店用英语说', '发工资一般是几号', '关灯睡觉好不好', '设计一个标志要注意什么', '添加剂有害吗', '停车费怎么算', '删除线怎么打'];

test('a draft, a how-to, a translation or a question keeps its answer word for word', () => {
  for (const said of KEPT) assert.deepEqual(withoutClaims(said, PLAIN), { claimed: false, rest: PLAIN }, said);
});
test('only the sentence that claims a deed is taken out', () => {
  for (const [said, reply, rest] of [['send it to Sam', 'Done, I have sent it.', ''], ['the dentist one goes to Friday', 'I will change the appointment to Friday.', ''], ['turn off the lights', 'I have turned off the lights. The switch is by the door.', 'The switch is by the door.'], ['关灯', '已经关了。', '']]) assert.deepEqual(withoutClaims(said, reply), { claimed: true, rest }, said);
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
  const reply = 'Here is a reminder text.\n"Rent is due at 5."\n(Sent from my phone)';
  assert.deepEqual(withoutClaims('the rent is due at 5', reply), { claimed: false, rest: reply });
});
