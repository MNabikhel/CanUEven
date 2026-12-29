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

// ---- Friend Sky
const NIGHT = new Date(2026, 11, 22, 20, 0), LONG_AGO = +new Date(2026, 11, 2, 12);
const friends = (...names) => ({ people: names.map((name, i) => ({ name, circle: '', last: LONG_AGO, x: 100 + 70 * i, y: 100, note: '' })) });
const daysSince = (h, name) => 22 - new Date(h.kept.people.find((p) => p.name === name).last).getDate();

test('Friend Sky: the ordinary ways to say that you talked are heard with the app closed', async () => {
  const kept = friends('妈妈', '李雷', '王芳', 'Mum', 'Li Lei', 'Anna');
  for (const [text, who, days] of [['跟妈妈视频了', '妈妈', 0], ['昨晚跟妈妈视频了', '妈妈', 1], ['刚跟妈妈打了电话', '妈妈', 0], ['跟妈妈打电话了', '妈妈', 0], ['给妈妈打过电话了', '妈妈', 0], ['昨晚给妈妈打了电话', '妈妈', 1], ['今天见到王芳了', '王芳', 0], ['我刚跟李雷聊过', '李雷', 0], ['跟媽媽視訊了', '妈妈', 0],
    ['I video called Mum', 'Mum', 0], ['just got off the phone with Mum', 'Mum', 0], ['I just got off the phone with Mum', 'Mum', 0], ['I FaceTimed Li Lei', 'Li Lei', 0], ['I met with Anna', 'Anna', 0], ['I chatted with Anna', 'Anna', 0]]) {
    const h = await hears('friend-sky', text, { kept, at: NIGHT }); assert.equal(h?.mine, true, text); assert.equal(daysSince(h, who), days, text);
  }
  // nobody of the sky, or a question
  for (const text of ['跟老板打了电话', '跟客户视频了', '见到彩虹了', '给妈妈打过电话了吗', '昨晚跟妈妈视频了吗', '跟妈妈聊过离婚的事', 'I video called the bank', 'I got off the phone with the bank']) assert.notEqual((await hears('friend-sky', text, { kept, at: NIGHT }))?.mine, true, text);
});

test('Friend Sky: 把李雷删掉 takes 李雷 out, and no sentence about a name becomes a star', async () => {
  for (const text of ['把李雷删掉', '把李雷删了', '请把李雷去掉吧', '把李雷刪掉']) {
    const a = open('friend-sky', { lang: 'zh', at: NIGHT, kept: friends('李雷', '王芳') }); await a.start(); await a.say(text); assert.deepEqual(a.kept.people.map((p) => p.name), ['王芳'], text);
    await a.up(); assert.equal(a.kept.people.length, 2, 'a swipe brings the star back');
  }
  for (const text of ['李雷改成李磊', '把小赵删掉', '把李雷的提醒删掉']) {
    const a = open('friend-sky', { lang: 'zh', at: NIGHT, kept: friends('李雷', '王芳') }); await a.start(); await a.say(text); assert.deepEqual((a.kept.people).map((p) => p.name), ['李雷', '王芳'], text);
  }
  // a star that got such a name before can still be taken out
  const a = open('friend-sky', { lang: 'zh', at: NIGHT, kept: friends('李雷', '把李雷删掉') }); await a.start(); await a.say('删掉把李雷删掉'); assert.deepEqual(a.kept.people.map((p) => p.name), ['李雷']);
});

// ---- found when the whole change was read once more
test('Fair Split: a cost nobody at the table shares any more goes with the last of them, and is no debt of somebody else', async () => {
  const a = open('fair-split', { kept: table(['Ben', 'Cat', 'Dan']), says: ['I paid 20 for tickets for Ben and Cat', 'remove Ben', 'remove Cat'] }); await a.start(); for (let i = 0; i < 3; i++) { await a.wait(0.1); await a.tap(); await a.wait(0.1); await a.tap(); }
  assert.deepEqual(a.kept.table.people, ['Dan']); const again = open('fair-split', { kept: a.kept }); await again.start(); assert.doesNotMatch(again.text, /1 payment|pays/);
});
test('Fair Split: a limit it cannot follow is asked again, not split between everybody', async () => {
  for (const said of ['Ben paid 40 for dinner for everyone except me', 'Ben paid 40 for dinner without Dan', 'Ben paid 40 for dinner for Cat, Dan and Zoe', 'Ben花了16块买奶茶，除了我', 'Ben花了16块买奶茶，我们俩平分']) { const a = open('fair-split', { kept: table(['Ben', 'Cat', 'Dan']), says: [said], lang: /\p{Script=Han}/u.test(said) ? 'zh' : 'en' }); await a.start(); await a.tap(); assert.deepEqual(a.kept.table.costs, [], said); }
  for (const [said, n, w] of [['Ben paid 40 for dinner for me and Ben only', 1, 2], ['Ben花了16块买奶茶给我', 1, 1], ['Ben paid 4 for coffee without milk', 1, 4], ['Ben paid 40 for dinner for everyone', 1, 4]]) { const a = open('fair-split', { kept: table(['Ben', 'Cat', 'Dan']), says: [said] }); await a.start(); await a.tap(); assert.deepEqual([a.kept.table.costs.length, a.kept.table.costs[0]?.w.length], [n, w], said); }
});
test('Money Tank: a taxi back is a ride that was paid for', async () => {
  const b = open('money-tank', { says: ['400 a month'] }); await b.start(); await b.tap();
  for (const [said, left] of [['got a taxi back for fifteen', 385], ['got a train back to London 30', 370], ['paid 20 for a refundable ticket', 380], ['I got 50 back', 0], ['got fifty euros back from Tom', 0], ['got my deposit back', 0], ['I got refunded 30', 0]]) { const a = open('money-tank', { kept: structuredClone(b.kept), says: [said] }); await a.start(); await a.tap(); if (left) assert.match(a.text, new RegExp(`${left} left`), said); else assert.match(a.text, /only count what you spend/, said); }
});
test('Far Windows: a long sentence without a city is answered on one line', async () => {
  for (const [said, lang] of [['鸡75分钟，土豆40分钟，六点半吃', 'zh'], ['chicken 75 minutes, potatoes 40', 'en']]) { const a = open('far-windows', { lang, says: [said] }); await a.start(); await a.tap(); assert.match(a.text, /没找到城市|No city in/, said); }
});

// ---- Look Up and Far Windows
const OUTSIDE = new Date(2026, 11, 29, 19, 30);

test('Look Up: the plain questions about the sky are heard with the app closed', async () => {
  const kept = { city: 'Madrid' };
  for (const [text, want] of [['月亮在哪', /月亮/], ['木星在哪儿', /木星/], ['火星在哪边', /火星/], ['今晚有月亮吗', /月亮/], ["what's in the sky tonight", /\n/], ["what's in the sky right now", /\n/], ["where's Saturn tonight", /Saturn/], ['is Jupiter visible tonight', /Jupiter/], ['is the moon up', /Moon/]]) {
    const h = await hears('look-up', text, { kept, at: OUTSIDE }); assert.equal(h?.mine, true, text); assert.match(h.text, want, text);
    assert.notEqual((await hears('look-up', text, { at: OUTSIDE }))?.mine, true, `${text}: it knows no place yet`);
  }
  for (const text of ['where is Mars', 'is Mars a planet', '火星上有水吗', '今晚有火星任务吗', "what's in the fridge tonight"]) assert.equal(await hears('look-up', text, { kept, at: OUTSIDE }), null, text);
});

test('Look Up: a planet asked for in the app is shown, and is not taken for a city', async () => {
  for (const [lang, text, want] of [['en', 'where is Jupiter', /Jupiter/], ['en', 'is the moon up', /Moon/], ['zh', '今晚能看到木星吗', /木星/]]) {
    const a = open('look-up', { lang, at: OUTSIDE, kept: { city: 'Madrid' } }); await a.start(); await a.say(text); assert.match(a.text, want, text); assert.doesNotMatch(a.text, /know a city|我认识的城市/, text); assert.equal(a.kept.city, 'Madrid');
  }
  // a city still wins, and before there is a place it is asked for
  const a = open('look-up', { at: OUTSIDE, kept: { city: 'Madrid' } }); await a.start(); await a.say('Jupiter in Shanghai'); assert.equal(a.kept.city, 'Shanghai');
  const b = open('look-up', { at: OUTSIDE }); await b.start(); await b.say('where is Jupiter'); assert.match(b.text, /know a city/);
});

test('Far Windows: 能打给伦敦吗 is answered with the app closed, and my mum is still not a city', async () => {
  for (const text of ['现在能打给伦敦吗', '能给伦敦打电话吗', '可以打电话给伦敦吗', '现在能给伦敦打电话吗']) { const h = await hears('far-windows', text, { at: OUTSIDE }); assert.equal(h?.mine, true, text); assert.match(h.text, /伦敦/); }
  for (const text of ['能打给我妈吗', '能给我打电话吗', '能打给客服吗']) assert.notEqual((await hears('far-windows', text, { at: OUTSIDE }))?.mine, true, text);
});

// ---- Mind Reader, Score and Spin It
const PARTY = new Date(2026, 11, 22, 20, 0);

test('Mind Reader: a birthday without its year asks for the year, and the year alone then does', async () => {
  for (const [lang, first, asks, year, day] of [['en', 'the third of May', /3 May\. Which year\?/, 'nineteen ninety', /3 May 1990\n[^]*Thursday/], ['en', 'May 4th', /4 May\. Which year\?/, 'I was born in 1990', /4 May 1990\n[^]*Friday/], ['en', '29 February', /29 Feb\. Which year\?/, '1992', /29 Feb 1992/],
    ['zh', '五月三号', /5月3日，哪一年？/, '一九九零年', /1990年5月3日\n[^]*星期四/], ['zh', '五月三号', /5月3日，哪一年？/, '九零年', /1990年5月3日/]]) {
    const a = open('mind-reader', { lang, at: PARTY }); await a.start(); await a.tap(); await a.say(first); assert.match(a.text, asks, first);
    await a.say(year); assert.match(a.hints.at(-1), /^(?:Only the year|只说年份)/); assert.match(a.text, day, `${first}, ${year}`);
    await a.say(year); assert.match(a.text, /No full date|没有听到带年份/, 'the next person starts anew');
  }
  // another date instead of the year, a whole one or again a half
  const a = open('mind-reader', { at: PARTY }); await a.start(); await a.tap(); await a.say('the third of May'); await a.say('15 March'); assert.match(a.text, /15 Mar\. Which year/); await a.say('fourth of June 1988'); assert.match(a.text, /^4 Jun 1988/);
  await a.say('the third of May'); await a.down(); await a.tap(); await a.say('1990'); assert.match(a.text, /No full date/, 'left for the other tricks: forgotten');
});

/** Table tennis, won 3 to 0 by us at this moment. */
const won = (at) => ({ sport: 'table', match: { sport: 'table', first: 0, points: '0'.repeat(33), at: +at } });

test('Score: after a win a swipe leads to the next match, and the win stays until its server is chosen', async () => {
  for (const [lang, keys, who] of [['en', /Tap: undo {3}Swipe: next match/, /Who serves first/], ['zh', /轻点：撤回 {3}滑动：下一场/, /谁先发球/]]) for (const way of ['up', 'down']) {
    const kept = won(PARTY); kept.match.points = kept.match.points.slice(1); const a = open('score', { lang, at: PARTY, kept }); await a.start(); await a.wait(0.05); await a.up(); assert.match(a.text, keys);
    await a[way](); assert.match(a.text, keys, 'one swipe too many right after the last point'); await a.wait(0.05);
    await a[way](); assert.match(a.text, who); assert.equal(a.kept.match.points.length, 33, 'the win is still kept');
    await a.wait(0.05); await a.up(); assert.match(a.text, /0 {2}: {2}0/); assert.deepEqual([a.kept.match.sport, a.kept.match.points], ['table', '']);
  }
  const a = open('score', { at: PARTY, kept: won(PARTY) }); await a.start(); await a.tap(); assert.match(a.text, /Take back the last point/); await a.down(); assert.match(a.text, /What are you playing/, 'another game: nobody is asked whether to throw a won match away');
  const b = open('score', { at: PARTY, kept: won(PARTY) }); await b.start(); await b.tap(); await b.tap(); assert.equal(b.kept.match.points.length, 32);
});

test('Score: hours later a match that was won is over, and one that was not is asked about', async () => {
  const later = new Date(+PARTY + 5 * 3600000);
  const a = open('score', { at: later, kept: won(PARTY) }); await a.start(); assert.match(a.text, /What are you playing\?[^]*> Table tennis/);
  const half = won(PARTY); half.match.points = '0'.repeat(24); const b = open('score', { at: later, kept: half }); await b.start(); assert.match(b.text, /Go on with this match\?/);
  const count = { sport: 'count', match: { sport: 'count', first: 0, points: '0'.repeat(33), at: +PARTY } }, c = open('score', { at: later, kept: count }); await c.start(); assert.match(c.text, /Go on with this match\?/);
  const soon = open('score', { at: new Date(+PARTY + 600000), kept: won(PARTY) }); await soon.start(); assert.match(soon.text, /We won!/);
});

test('Spin It: a polite word takes no name away and makes none', async () => {
  const wheel = async (lang, names, text) => { const a = open('spin-it', { lang, kept: names.length ? { names, page: 'names' } : {} }); await a.start(); await a[names.length > 1 ? 'down' : 'up'](); await a.say(text); if (/add them|加上去/.test(a.text)) await a.tap(); return a.kept.names; };
  for (const [lang, names, text, want] of [['en', [], 'Leo, Priya and Jo please', ['Leo', 'Priya', 'Jo']], ['en', ['Leo', 'Ben'], 'add Ann please', ['Leo', 'Ben', 'Ann']], ['en', ['Leo', 'Ben', 'Ann'], 'take Ben off the wheel please', ['Leo', 'Ann']], ['en', ['Leo', 'Ben'], 'yes please', ['Leo', 'Ben']], ['en', ['Leo', 'Ben'], 'no thanks', ['Leo', 'Ben']],
    ['zh', ['小明', '小红'], '加上小美', ['小明', '小红', '小美']], ['zh', ['小明', '小红'], '再加小美和小丽，谢谢', ['小明', '小红', '小美', '小丽']], ['zh', ['小明', '小红'], '加文', ['小明', '小红', '加文']], ['zh', ['小明', '小红', '小美'], '把小明去掉吧', ['小红', '小美']], ['zh', ['小明', '小红', '小美'], '把小明删了', ['小红', '小美']]]) assert.deepEqual(await wheel(lang, names, text), want, text);
});

test('Fair Split: "everyone but me" is a limit too', async () => {
  for (const said of ['Ben paid 40 for dinner for everyone but me', 'Ben paid 40 for dinner for all but Cat', 'Ben paid 40 for dinner, not me']) { const a = open('fair-split', { kept: table(['Ben', 'Cat']), says: [said] }); await a.start(); await a.tap(); assert.deepEqual(a.kept.table.costs, [], said); }
  const all = open('fair-split', { kept: table(['Ben', 'Cat']), says: ['Ben paid 40 for all but the wine'] }); await all.start(); await all.tap(); assert.equal(all.kept.table.costs.length, 1);
});
