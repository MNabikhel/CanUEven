// The apps that come with CanUEven as people met them in an ordinary week, part d: what went wrong for them, step by step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, hears } from './fixtures/glassapp.mjs';


// ---- Fair Split
const table = (people, costs = []) => ({ table: { people, costs, paid: [], cur: '' } });
const ripple = async (a) => { await a.wait(0.1); return a.text; };

test('Fair Split: whoever opens it to add a cost taps and talks, and no debt is marked as paid', async () => {
  for (const [lang, text, talk, pays] of [['en', 'I paid 12 for milk', /Tap: talk {3}Down: settle up/, /You pay 15 to Ben/], ['zh', '我付了12买牛奶', /轻点：说话 {3}下滑：结清/, /我付 15 给Ben/]]) {
    const a = open('fair-split', { lang, kept: table(['Ben'], [{ p: 'Ben', a: 3000, w: ['*', 'Ben'] }]) }); await a.start(); await ripple(a);
    assert.match(a.text, talk); assert.ok(a.screen.shapes.some((s) => s.text === '15'), 'the debt is still seen at once');
    await a.down(); assert.match(a.text, pays, 'one swipe to settle up'); await a.up();
    await a.say(text); assert.equal(a.hints.length, 1); assert.equal(a.kept.table.costs.length, 2); assert.equal(a.kept.table.paid.length, 0);
  }
});

test('Fair Split: a tap in the first seconds listens too, while the arrows still run together', async () => {
  const a = open('fair-split', { kept: table(['Ben', 'Cat'], [{ p: 'Ben', a: 3000 }, { p: 'Cat', a: 1500 }, { p: '*', a: 600 }]) }); await a.start();
  assert.match(a.text, /IOUs\nTap: talk/); await a.say('I paid 12 for milk'); assert.equal(a.kept.table.costs.length, 4); assert.equal(a.kept.table.paid.length, 0);
});

test('Fair Split: whoever settles up goes from one payment to the next, and back to the one not paid', async () => {
  const a = open('fair-split', { kept: table(['Ben', 'Cat', 'Dan'], [{ p: 'Ben', a: 4000 }, { p: 'Cat', a: 3200 }]) }); await a.start(); await ripple(a);
  await a.down(); await a.down(); const second = a.text; await a.tap(); assert.match(a.text, /^Paid/); await a.down(); assert.equal(a.text, second);
  await a.tap(); await a.tap(); assert.match(a.text, /Tap: paid/);
  for (let i = 0; i < 9 && !/All square/.test(a.text); i += 1) await a.tap();
  assert.match(a.text, /^Paid[^]*All square/); await a.tap(); assert.match(a.text, /^All square\nSay a cost\nTap: talk/);
});

test('Fair Split: the question who owes who still names the payment', async () => {
  const kept = table(['Ben'], [{ p: 'Ben', a: 3000 }]);
  assert.match((await hears('fair-split', 'who owes who', { kept })).text, /^You pay 15 to Ben/); assert.match((await hears('fair-split', '谁欠谁钱', { kept })).text, /^我付 15 给Ben/);
});

test('Fair Split: the first screen says large what to say', async () => {
  for (const [lang, want] of [['en', 'Say who paid what'], ['zh', '说说谁付了什么']]) {
    const a = open('fair-split', { lang }); await a.start(); await ripple(a);
    const big = a.screen.shapes.find((s) => s.text === want); assert.ok(big && big.size >= 28 && (big.light ?? 15) === 15, a.text);
  }
});

test('Fair Split: a cost for some of them is shared by those alone, and the screen says by whom', async () => {
  for (const [lang, people, text, w, shown] of [
    ['en', ['Ben', 'Cat', 'Dan'], 'Cat paid 16 for the taxi for me and Cat', ['*', 'Cat'], 'only you and Cat'], ['en', ['Ben', 'Cat', 'Dan'], 'I paid 16 for me and ben', ['*', 'Ben'], 'only you and Ben'],
    ['en', ['Ben', 'Cat', 'Dan'], 'Cat paid 30 for pizza for Ben, Cat and Dan', ['Ben', 'Cat', 'Dan'], 'for 3 of 4'], ['en', ['Ben', 'Cat', 'Dan'], 'Cat paid 8 for coffee for me', ['*'], 'only you'],
    ['zh', ['小王', '小李', '小张'], '小李付了16块买奶茶给我和小李', ['*', '小李'], '只有我和小李'], ['zh', ['小王', '小李', '小张'], '小李花了16块的打车费，我和小李两个人分', ['*', '小李'], '只有我和小李'],
  ]) {
    const a = open('fair-split', { lang, kept: table(people) }); await a.start(); await a.say(text); await ripple(a);
    assert.deepEqual(a.kept.table.costs.map((c) => c.w), [w], text); assert.ok(a.screen.shapes.some((s) => s.text === shown), `${text}: ${a.text}`);
  }
  // the thing keeps its name, and what only sounds alike stays for everyone
  for (const [text, f] of [['Cat paid 16 for the taxi for everyone', 'taxi'], ['Cat paid 16 for pizza for all four of us', 'pizza'], ['Cat paid 16 for fish and chips', 'fish and chips'], ['Cat paid 16 for a gift for Ben', 'gift for Ben'], ['小李花了16块买牛奶和面包', '牛奶和面包'], ['小李花了16块买两个人的饭', '两个人的饭']]) {
    const people = /[a-z]/.test(text) ? ['Ben', 'Cat', 'Dan'] : ['小王', '小李', '小张'], a = open('fair-split', { kept: table(people) }); await a.start(); await a.say(text);
    assert.deepEqual(a.kept.table.costs.map((c) => [c.f, c.w.length]), [[f, 4]], text);
  }
});

test('Fair Split: a corrected amount, or people who are not at the table, are asked again and not noted wrong', async () => {
  for (const [people, text, want] of [[['Cat'], 'Cat paid 18 for the taxi, no wait, 16', /Say who paid/], [['Cat'], 'Cat paid 18 for the taxi, sorry, sixteen', /Say who paid/], [['小李'], '小李花了18块买菜，不对，16', /Say who paid/],
    [[], 'Ben paid 30 for pizza for all four of us', /Add someone to share with/], [['小李'], '小李花了30块买披萨，四个人分', /Add someone to share with/], [['Cat', 'Ben'], 'Cat paid 9 for coffee for me and Zoe', /Nobody by that name/]]) {
    const a = open('fair-split', { kept: table(people) }); await a.start(); await a.say(text); assert.match(a.text, want, text); assert.equal(a.kept.table.costs.length, 0, text);
  }
  const closed = async (text) => hears('fair-split', text, { kept: table(['Cat', 'Ben']) });
  assert.equal((await closed('Cat paid 18 for the taxi, no wait, 16')).mine, false); assert.deepEqual((await closed('Cat paid 16 for the taxi for me and Cat')).kept.table.costs[0].w, ['*', 'Cat']);
});

// ---- Money Tank
const water = () => ({ tank: { budget: 400, per: 'month', cur: '', spends: [] } });

test('Money Tank: money that comes back is not taken out of the tank, and it says why', async () => {
  for (const [lang, want, texts] of [['en', /I only count what you spend/, ['I got 50 back', 'I got a refund of 20', 'Ben gave me 15 for the pizza', 'Ben paid me back fifteen']], ['zh', /这里只记花出去的钱/, ['退了50块', '小明还我20块', '小明给了我15块']]]) for (const text of texts) {
    const a = open('money-tank', { lang, kept: water() }); await a.start(); await a.say(text); assert.match(a.text, want, text); assert.equal(a.kept.tank.spends.length, 0, text);
    await a.up(); assert.match(a.text, /\n400 /, text);
  }
  for (const [text, n] of [['gave mum 20', 20], ['I paid Ben back 15', 15], ['got coffee on the way back for three', 3], ['我还给小明20块', 20], ['我给了小明20块', 20], ['退房花了50块', 50]]) {
    const a = open('money-tank', { kept: water() }); await a.start(); await a.say(text); assert.deepEqual(a.kept.tank.spends.map((s) => s.n), [n], text);
  }
});

test('Money Tank: the sentence its own screen teaches is heard with the app closed too', async () => {
  for (const [text, n, what] of [['午饭花了8块', 8, '午饭'], ['今天打车花了三十五块', 35, '打车'], ['午飯花了8塊', 8, '午飯']]) {
    const h = await hears('money-tank', text, { kept: water() }); assert.deepEqual(h?.kept.tank.spends.map((s) => [s.n, s.what]), [[n, what]], text);
  }
  // somebody else's money, and questions
  for (const text of ['小明花了8块', '午饭花了8块贵吗', '午饭花了多少钱', '午饭花了很多钱', '还有多少', '还剩多少时间']) assert.equal(await hears('money-tank', text, { kept: water() }), null, text);
  for (const text of ['我还剩多少钱', '还有多少预算', '预算还剩多少', '预算还有多少钱']) assert.ok((await hears('money-tank', text, { kept: water() }))?.found.ask, text);
});
