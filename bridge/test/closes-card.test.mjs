// "No thanks" over a card (an offer to tap, or what was taken along) closes that card. What runs behind it stays as it is.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { together } from './fixtures/together.mjs';
import { saysNo } from '../features/closes-card.mjs';

let g;
before(async () => { g = await together(); });
after(async () => { await g?.close(); });
const OFFER = 'My wife wants me to set a timer for twenty minutes', NO = ['no thanks', 'No, thank you.', 'cancel', 'cancel that', 'stop', 'not now', 'forget it', 'never mind', '不要', '不用了，谢谢', '取消', '别', '算了'];
const running = () => g.tools.timers.map((t) => t.label);

test('a no closes an offer, and the timer behind it runs on', async () => {
  await g.say('set a rice timer for 40 minutes'); assert.deepEqual(running(), ['rice']);
  for (const no of NO) {
    await g.say(OFFER); assert.equal(g.tools.open, 'meant', no);
    const got = await g.say(no);
    assert.match(got.reply, /^OK, closed\.|^好的，已关闭/, `${no}: ${got.reply}`); assert.equal(got.tool, undefined, no);
    assert.deepEqual(running(), ['rice'], no); assert.equal(g.tools.open, '', no);
  }
  await g.say(OFFER); await g.tap(); assert.match(g.asked.at(-1), /timer for (?:20|twenty) minutes/i, 'the tap still says yes');
});
test('a no over what was taken along closes the card, and the cards and the timer stay', async () => {
  await g.call('pc/along-add', { text: 'Gate 7391', lang: 'en', sure: true }); await g.pass(3);
  for (const no of NO) {
    await g.say('Show what I took along'); assert.equal(g.tools.open, 'along', no);
    const got = await g.say(no); assert.match(got.reply, /closed|已关闭/, `${no}: ${got.reply}`); assert.deepEqual(running(), ['rice'], no); assert.equal(g.tools.open, '', no);
  }
  await g.say('Show what I took along'); assert.equal(g.tools.open, 'along');
});
test('"undo" after the cards are gone says that it cannot, and takes back nothing older', async () => {
  for (const [gone, undo] of [['Done with these', 'undo'], ['Delete what I took along', 'undo that'], ['删掉我随身带着的东西', '撤销']]) {
    await g.call('pc/along-add', { text: 'Gate 7391', lang: 'en', sure: true }); await g.pass(3);
    await g.say('add ten minutes to the rice timer'); const left = g.tools.timers[0].left;
    await g.say('Show what I took along');
    assert.match((await g.say(gone)).reply, /^Done\. Nothing is with you|都清除了/, gone);
    const got = await g.say(undo); assert.match(got.reply, /cannot be taken back|没法撤销/, `${gone}: ${got.reply}`);
    assert.ok(Math.abs(g.tools.timers[0].left - left) < 60, `${gone}: ${left} -> ${g.tools.timers[0].left}`);
  }
});
test('without a card the same words mean what they meant', async () => {
  assert.ok(running().includes('rice')); g.tools.close();
  const got = await g.say('cancel the rice timer'); assert.equal(got.tool?.do, 'stop', got.reply); assert.ok(!running().includes('rice'));
  for (const s of ['stop the timer', 'no, the other one', 'no milk', 'cancel the reminder', '不要糖', '取消计时器', '别删']) assert.equal(saysNo(s), false, s);
});
