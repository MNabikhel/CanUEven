// The apps that come with CanUEven as people met them in an ordinary week, part c: what went wrong for them, step by step.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open, hears } from './fixtures/glassapp.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { whatFits } from '../glassapps/hears.mjs';

const at = new Date(2026, 11, 22, 17, 0), ago = (hours) => +at - hours * 3600000;
const list = (...things) => ({ things: things.map(([name, ...hours]) => ({ name, times: hours.map(ago) })) });

// ---- Last Time
const asks = async (question, kept, more = {}) => { const r = await hears('last-time', question, { at, kept, ...more }); assert.ok(r?.mine && r.found.ask, question); assert.deepEqual(r.kept, kept, 'a question notes nothing'); return r.text; };
test('Last Time: a medicine that was noted in slightly other words is not "Not noted yet"', async () => {
  for (const [noted, question] of [['I just gave the baby her medicine', 'did I give the baby the medicine'], ['I just gave the baby the medicine', 'did I give the baby her medicine'], ['I gave the medicine to Tom', 'did I give Tom his medicine'], ['I took the trash out', 'did I take out the trash'], ['我刚给宝宝换了尿布', '我上次换宝宝的尿布是什么时候']]) {
    const said = await hears('last-time', noted, { at }), name = said.kept.things[0].name;
    assert.ok((await asks(question, said.kept)).startsWith(`${name}\n${/[a-z]/i.test(noted) ? 'just now' : '刚刚'}`), question);
  }
});
test('Last Time: what is only close is shown under its own name, and the screen says that it is not the same', async () => {
  for (const [name, question, not] of [['Took my vitamin D pill', 'did I take my pill', 'Take my pill'], ['Took the pill', 'did I take my tablet', 'Take my tablet'], ['Gave the baby her medicine', 'did I give the medicine', 'Give the medicine'], ['Gave the baby her medicine', 'did I give her the medicine', 'Give her the medicine'], ['Gave the medicine', 'did I give Tom the medicine', 'Give Tom the medicine'], ['Gave the medicine to Mum', 'did I give the medicine', 'Give the medicine'], ['Gave the baby her medicine', 'did I give the baby the medicine at eight', 'Give the baby the medicine at eight'], ['Changed the sheets', 'did I change the bed sheets', 'Change the bed sheets'],
    ['Fed the cat and the dog', 'did I feed the cat', 'Feed the cat'], ['Watered the plants in the kitchen', 'did I water the plants', 'Water the plants']]) assert.ok((await asks(question, list([name, 2]))).startsWith(`Not noted: ${not}. Close to it:\n${name}\n2 h ago, today 15:00`), `${question} / ${name}`);
  for (const [name, question, not] of [['换了尿布', '我上次给宝宝换尿布是什么时候', '给宝宝换尿布'], ['吃了降压药', '我吃药了吗', '吃药']]) assert.ok((await asks(question, list([name, 2]))).startsWith(`没有记录：${not}。相近的有：\n${name}\n2小时前`), `${question} / ${name}`);
  const hant = await asks('我上次給寶寶換尿布是什麼時候', list(['換了尿布', 2]), { lang: 'zh-Hant' }); assert.match(hant, /換了尿布\n2小时前/);
});
test('Last Time: nobody else\'s medicine, and no other medicine, answers for the one that was asked about', async () => {
  for (const [name, question] of [['Gave the baby her medicine', 'did I give Tom the medicine'], ['Gave the baby her medicine', 'did I give him the medicine'], ['Gave the medicine to Mum', 'did I give Tom the medicine'], ['Gave Tom the medicine', 'did I give the baby her medicine'], ['Gave the baby her vitamin', 'did I give the baby her antibiotic'], ['Took my vitamin C', 'did I take my vitamin D'], ['Took the morning pill', 'did I take the evening pill'],
    ['Took his medicine', 'did I take my medicine'], ['Took my blood pressure', 'did I take my blood pressure tablet'], ['Turned the oven off', 'did I turn off the stove'], ['Fed the dog', 'did I feed the cat']]) assert.match(await asks(question, list([name, 2])), /^.+\nNot noted yet/, `${question} / ${name}`);
  for (const [name, question] of [['给小明喂了药', '我上次给宝宝喂药是什么时候'], ['喂了小明吃药', '我上次给宝宝喂药是什么时候'], ['给宝宝吃了药', '我吃药了吗'], ['给宝宝喂了药', '我吃药了吗'], ['吃了感冒药', '我吃降压药了吗']]) assert.match(await asks(question, list([name, 2])), /^.+\n还没有记录/, `${question} / ${name}`);
  assert.equal(await hears('last-time', 'did I take the wrong pill', { at, kept: list(['Took the pill', 2]) }).then((r) => r?.mine), false, 'a question for the AI');
});
test('Last Time: the newest one counts when the same thing is noted twice in other words, and a newer one that is close is named', async () => {
  assert.match(await asks('did I give the baby the medicine', list(['Gave the baby the medicine', 26], ['Gave the baby her medicine', 1])), /^Gave the baby her medicine\n1 h ago/);
  assert.match(await asks('did I take the pill', list(['Took the pill', 26, 50], ['Took my vitamin D pill', 1])), /^Took the pill\n.*yesterday 15:00\nAlso: Took my vitamin D pill, 1 h ago$/m);
  assert.doesNotMatch(await asks('did I take the pill', list(['Took the pill', 1], ['Took my vitamin D pill', 26])), /Also/);
  const a = open('last-time', { at, kept: list(['Took the pill', 26], ['Took my vitamin D pill', 1]), says: ['did I take the pill'] }); await a.start(); await a.down(); await a.tap();
  assert.match(a.text, /^Took the pill\n[^]*Also: Took my vitamin D pill, 1 h ago\nTap: my list$/); await a.tap(); await a.tap(); await a.tap(); assert.match(a.text, /Noted: today 17:00/); assert.doesNotMatch(a.text, /Also/);
});
test('Last Time: the same question inside the app finds it too, and noting never puts two things into one', async () => {
  const kept = list(['Gave the baby her medicine', 2]), a = open('last-time', { at, kept, says: ['did I give the baby the medicine', 'did I give the medicine'] });
  await a.start(); await a.down(); await a.tap(); assert.match(a.text, /^Gave the baby her medicine\n2 h ago/); await a.tap(); await a.down(); await a.tap();
  assert.match(a.text, /^Not noted: Give the medicine. Close to it:\nGave the baby her medicine\n[^]*Tap: my list$/); await a.tap(); assert.match(a.text, /> Gave the baby her medicine/); assert.equal(a.kept.things[0].times.length, 1);
  const r = await hears('last-time', 'I gave the baby the medicine', { at, kept: list(['Gave the baby her medicine', 2]) }); assert.deepEqual(r.kept.things.map((t) => [t.name, t.times.length]), [['Gave the baby her medicine', 1], ['Gave the baby the medicine', 1]]);
});
test('Last Time: "when did I feed the baby" and 花浇了吗 are heard, without the word "last"', async () => {
  const kept = list(['Fed the baby', 2], ['浇了花', 3], ['给宝宝喂了药', 4]), is = async (question, name, hours) => assert.ok((await asks(question, kept)).startsWith(`${name}\n${hours}${/[a-z]/i.test(name) ? ' h ago' : '小时前'}`), question);
  for (const q of ['when did I feed the baby', 'When did we feed the baby?']) await is(q, 'Fed the baby', 2);
  for (const q of ['花浇了吗', '花今天浇了没有', '花澆了嗎', '什么时候浇的花', '我们什么时候浇的花？']) await is(q, '浇了花', 3);
  for (const q of ['宝宝的药喂了吗', '宝宝药喂了没', '我什么时候给宝宝喂的药', '寶寶的藥餵了嗎']) await is(q, '给宝宝喂了药', 4);
  assert.match(await asks('药吃了吗', kept), /^吃药\n还没有记录/, 'the baby had it, not I'); assert.match(await asks('给宝宝喂药了吗', list(['喂了药', 2])), /还没有记录/, 'it does not say to whom'); assert.match(await asks('我药吃了吗', kept), /^吃药\n还没有记录/); assert.match(await asks('小明的药吃了吗', kept), /还没有记录/);
  assert.match(await asks('when did I feed the cat', kept), /^Feed the cat\nNot noted yet/); assert.match(await asks('垃圾倒了吗', kept), /^倒垃圾\n还没有记录/);
  for (const q of ['when did I start school', 'when did we land on the moon', '什么时候浇花', '我们什么时候浇花最好', '什么时候换的工作', '你吃了吗', '饭吃了吗']) assert.ok(!(await hears('last-time', q, { at, kept }))?.mine, `for the AI: ${q}`);
  for (const [said, name] of [['我两小时前给猫喂了药', '给猫喂了药'], ['我八点给奶奶量了血压', '给奶奶量了血压']]) assert.equal((await hears('last-time', said, { at })).kept.things[0].name, name);
});
test('Last Time: what is said to the open app is noted at once, as with the app closed, and a swipe either way takes it back', async () => {
  for (const back of ['up', 'down']) {
    const a = open('last-time', { at, says: ['watered the plants an hour ago', 'I fed the cat'] });
    await a.start(); await a.tap(); assert.match(a.text, /^Watered the plants\n1 h ago, today 16:00\n[^]*Noted: today 16:00\nTap: my list {3}Swipe: undo$/);
    const again = open('last-time', { at, kept: structuredClone(a.kept) }); await again.start(); assert.match(again.text, /> Watered the plants/, 'closed right after it: it is kept');
    await a[back](); assert.match(a.text, /^Watered the plants\nNot noted yet/); assert.deepEqual(a.kept.things, []);
  }
  const zh = open('last-time', { at, lang: 'zh', says: ['一小时前浇了花'] }); await zh.start(); await zh.tap(); assert.match(zh.text, /已记下：今天 16:00\n轻点：列表 {3}滑动：撤回$/); assert.equal(zh.kept.things[0].name, '浇了花');
});
test('Last Time: a tap after a question notes nothing, also when it was asked in the open app', async () => {
  for (const [lang, name, question] of [['en', 'Took my pill', 'when did I last take my pill'], ['en', 'Fed the cat', 'did I feed the cat?'], ['zh', '吃了药', '我上次什么时候吃了药']]) {
    const things = [{ name, times: [+new Date(2026, 11, 22, 9, 0)] }], a = open('last-time', { lang, kept: { things: structuredClone(things) }, says: [question] });
    await a.start(); while (!a.hints.length) { await a.down(); await a.down(); await a.up(); await a.tap(); }
    assert.match(a.text, /8 h ago|8小时前/, question); assert.match(a.screen.bottom, /^(?:Tap: my list|轻点：列表)$/); assert.doesNotMatch(a.text, /Did you|Tap: yes|吗？|轻点：是/, question);
    await a.tap(); assert.deepEqual(a.kept.things, things, 'one tap leads to the list'); assert.match(a.screen.bottom, /Tap: open|轻点：打开/);
    await a.tap(); assert.match(a.screen.bottom, /Tap: yes|轻点：是/); await a.tap(); assert.equal(a.kept.things[0].times.length, 2, 'from the list it can still be noted');
  }
});
test('Last Time: it still asks when the words do not say that it is done, or name no everyday chore', async () => {
  for (const [lang, said] of [['en', 'take the pill'], ['en', 'feed the baby'], ['en', 'the pill'], ['en', 'went to the dentist'], ['en', 'took too many pills'], ['zh', '吃药'], ['zh', '去了牙医那里']]) {
    const a = open('last-time', { at, lang, says: [said] }); await a.start(); await a.tap(); assert.match(a.text, /Did you do it now\?|是现在做的吗？/, said); assert.equal(a.kept.things, undefined, said);
  }
  const old = open('last-time', { at, kept: list(['Took the pill', 9]), says: ['take the pill'] }); await old.start(); await old.down(); await old.tap(); assert.match(old.text, /^Took the pill\n9 h ago[^]*Did you do it now\?/); assert.equal(old.kept.things[0].times.length, 1);
});

// ---- Fridge Shelf
const day = Math.round(Date.UTC(2026, 11, 22) / 86400000), shelf = (...foods) => ({ items: foods.map((f, i) => ({ n: f, by: day + 2 + i })) }), left = (kept) => kept.items.map((x) => x.n);
test('Fridge Shelf: "we finished the soup" is no sentence for the closed app, and open a question or a correction takes nothing out', async () => {
  for (const said of ['we finished the soup', 'the soup is gone', 'we finished the soup, no, the milk', '汤喝完了']) assert.ok(!(await hears('fridge-shelf', said, { at, kept: shelf('Soup', 'Milk', '汤') }))?.mine, said);
  for (const [said, gone] of [['we finished the soup', ['Milk', '汤']], ['we finished the soup, no, the milk'], ['we finished the soup, I mean the milk'], ['we finished the soup?'], ['汤喝完了吗'], ['汤喝完了，不对']]) {
    const a = open('fridge-shelf', { at, kept: shelf('Soup', 'Milk', '汤'), says: [said] }); await a.start(); await a.up(); await a.tap(); assert.deepEqual(left(a.kept), gone ?? ['Soup', 'Milk', '汤'], `${said}: ${a.text}`);
  }
});
test('Fridge Shelf: raw fish and mince are to be used before eggs and butter, whatever was put in first', async () => {
  const days = (a) => a.kept.items.map((x) => [x.n, x.by - day]);
  const a = open('fridge-shelf', { at, says: ['eggs, soup, raw fish, butter'] }); await a.start(); await a.tap(); assert.deepEqual(days(a), [['Raw fish', 1], ['Soup', 3], ['Eggs', 10], ['Butter', 10]]);
  assert.match((await hears('fridge-shelf', 'what should we use up first', { at, kept: a.kept })).text, /^Raw fish: 1 day left\ncheck it first/);
  const zh = open('fridge-shelf', { at, lang: 'zh', says: ['鸡蛋，剩菜，肉末'] }); await zh.start(); await zh.tap(); assert.deepEqual(days(zh), [['肉末', 1], ['剩菜', 3], ['鸡蛋', 10]]);
  assert.deepEqual(days(await hears('fridge-shelf', '把雞蛋放進冰箱', { at, lang: 'zh-Hant' })), [['雞蛋', 10]]);
  // cooked, or only named after it: three days as before. Days that were said always count
  for (const said of ['boiled eggs', 'fish sauce', 'fish and chips', 'mac and cheese', 'bread and butter', 'cream cheese', 'smoked salmon', 'egg salad', '炒鸡蛋', '西红柿鸡蛋', '鱼香肉丝', '牛油果']) { const b = open('fridge-shelf', { at, says: [said] }); await b.start(); await b.tap(); assert.equal(days(b)[0][1], 3, said); }
  const c = open('fridge-shelf', { at, says: ['eggs for two days, fish four days'] }); await c.start(); await c.tap(); assert.deepEqual(days(c), [['Eggs', 2], ['Fish', 4]]);
  const old = open('fridge-shelf', { at, kept: { items: [{ n: 'Eggs', by: day + 3 }, { n: 'Raw fish', by: day + 3 }] } }); await old.start(); assert.match(old.text, /^Eggs: 3 days left/, 'what stood there before is left alone');
});


// ---- My Habits
test('My Habits: "did I take my vitamins" is answered by the habit too, without the word "today"', async () => {
  const kept = { habits: [{ n: 'Take my vitamins', i: 'star', d: [day] }, { n: 'Read ten pages', i: 'book', d: [] }, { n: '吃维生素', i: 'star', d: [day] }], away: [] };
  for (const [said, want] of [['did I take my vitamins', /^Take my vitamins. Done today/], ['Have I taken my vitamins?', /^Take my vitamins. Done today/], ['did I read ten pages', /^Read ten pages. Today is open/], ['我吃维生素了吗', /^吃维生素. 今天完成了/]]) { const r = await hears('habits', said, { at, kept }); assert.ok(r?.mine && r.found.ask, said); assert.match(r.text, want); assert.deepEqual(r.kept, kept); }
  for (const said of ['did I take the right train', 'did I read that right', 'did I miss anything', 'did I take my vitamins yesterday', '我看错了吗']) assert.ok(!(await hears('habits', said, { at, kept }))?.mine, said);
});

// ---- Ready Together
test('Ready Together: "the chicken is in" starts the dish as the tap does, and only a dish of this dinner', async () => {
  const eat = +at + 90 * 60000, dinner = () => ({ plan: { eat, going: true, dishes: [{ name: 'Roast chicken', min: 75 }, { name: 'Potatoes', min: 40 }, { name: '米饭', min: 20 }] } }), min = 60000;
  for (const said of ['The chicken is in', 'the roast chicken is in the oven now']) {
    const r = await hears('ready-together', said, { at: new Date(+at + 15 * min), kept: dinner() }); assert.ok(r?.mine, said); assert.match(r.text, /Eat at 18:30[^]*Next: potatoes in 35 min/); assert.equal(r.kept.plan.dishes[0].on, +at + 15 * min); assert.deepEqual(r.reminders.map((x) => (x.when - +at) / min), [50, 70]);
    const tapped = open('ready-together', { at: new Date(+at + 15 * min), kept: dinner() }); await tapped.start(); await tapped.tap(); assert.deepEqual(r.kept, JSON.parse(JSON.stringify(tapped.kept)), 'the same as the tap');
  }
  const late = await hears('ready-together', 'the chicken is in', { at: new Date(+at + 25 * min), kept: dinner() }); assert.equal(late.kept.plan.eat, eat + 10 * min, 'said late it counts from then: the chicken needs its time');
  assert.ok((await hears('ready-together', '米饭下锅了', { at, kept: dinner() })).kept.plan.dishes[2].on); assert.ok((await hears('ready-together', 'the potatoes are on', { at, kept: dinner() })).kept.plan.dishes[1].on);
  for (const said of ['the light is on', 'the results are in', 'the fish is in', '衣服放进去了']) assert.ok(!(await hears('ready-together', said, { at, kept: dinner() }))?.mine, said);
  const planned = dinner(); planned.plan.going = false; assert.ok(!(await hears('ready-together', 'the chicken is in', { at, kept: planned }))?.mine, 'not started yet'); assert.ok(!(await hears('ready-together', 'the chicken is in', { at }))?.mine);
});

test('Ready Together: "the potatoes are in" said twice changes nothing the second time, and "undo" takes the first one back', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'said-twice-')), store = makeGlassStore(dir), now = Date.now(), runner = makeRunner({ store, now: () => now }), ctx = { cfg: {}, encrypted: true, mark: '', script: async (x) => x };
  t.after(() => { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); });
  store.keep('ready-together', { plan: { eat: now + 90 * 60000, going: true, dishes: [{ name: 'Potatoes', min: 40 }, { name: 'Rice', min: 20 }] } });
  const say = async (words) => { const f = await whatFits(words, store.get('ready-together')), v = await runner.say('ready-together', f.words, f.found, { ctx }); assert.equal((await v.commit()).ok, true); return v; }, on = () => Boolean(store.kept('ready-together').plan.dishes[0].on);
  const first = await say('the potatoes are in'); assert.equal(first.changes, true); assert.match(first.view.lines.at(-1), /undo/); assert.ok(on());
  const second = await say('the potatoes are in'); assert.equal(second.changes, false); assert.doesNotMatch(second.view.lines.at(-1), /undo/, 'nothing to take back: no way back is shown'); assert.ok(on());
  assert.equal((await first.undo()).ok, true); assert.ok(!on(), 'taken back, and really so');
});

// ---- found when the whole change was read once more
test('Last Time: a question notes no dose, whether it is said with a rising voice or about somebody else', async () => {
  const kept = list(['Took the pill', 26]);
  for (const said of ['Took the pill?', 'I took the pill?', 'gave the baby her medicine?', 'locked the door?', '吃了药？', '锁门了？', 'did Tom take the pill', 'did you take the pill', 'did the baby take her medicine']) {
    for (const before of [undefined, kept]) { const a = open('last-time', { at, says: [said], lang: /\p{Script=Han}/u.test(said) ? 'zh' : 'en', kept: structuredClone(before) }); await a.start(); if (before) await a.down(); await a.tap(); assert.deepEqual(a.kept.things ?? [], before?.things ?? [], `${said}\n${a.text}`); }
    assert.ok(!(await hears('last-time', said, { at, kept: {} }))?.mine, `closed: ${said}`);
  }
  for (const said of ['did the dishes', 'did the laundry', 'I took the pill']) { const a = open('last-time', { at, says: [said] }); await a.start(); await a.tap(); assert.equal(a.kept.things?.length, 1, said); }
});

// ---- Coffee Round
test('Coffee Round: "I have green tea" sets up the wearer\'s own cup, and "I made the tea" is then theirs', async () => {
  for (const [said, drink] of [['I have green tea', 'Green tea'], ["I'd like a latte", 'Latte'], ["I'll have tea with milk", 'Tea, with milk'], ['I take coffee, no sugar', 'Coffee'], ['I love tea', 'Tea'], ["I'm having a hot chocolate", 'Hot chocolate'], ['Me, green tea', 'Green tea']]) {
    const a = open('coffee-round', { at, says: [said, 'I drink water', 'Bea, green tea'] }); await a.start(); await a.tap(); assert.ok(a.text.includes(`You: ${drink}`), `${said}: ${a.text}`);
    await a.tap(); assert.equal(a.kept.round.people.length, 1, 'the same cup, not a second one'); assert.match(a.text, /You: Water/); await a.tap();
    const r = await hears('coffee-round', 'I made the tea', { at, kept: a.kept }); assert.ok(r?.mine); assert.match(r.text, /Thank you!\nBea's turn to make/); assert.deepEqual(r.kept.round.people.map((p) => p.made), [1, 0]);
  }
  for (const said of ['I hate coffee', "I don't drink tea", 'I need tea for twelve people']) { const a = open('coffee-round', { at, says: [said] }); await a.start(); await a.tap(); assert.match(a.text, /Say the name, then the drink/, said); assert.equal(a.kept.round, undefined); }
  assert.ok(!(await hears('coffee-round', 'I made the tea', { at, kept: { round: { by: '', people: [{ name: 'Bea', drink: 'green', milk: '', sugar: 0, made: 0, last: 0, away: '' }] } } }))?.mine, 'the wearer does not sit there');
});

test('Last Time: two chores in one sentence are no question about somebody', async () => {
  for (const said of ['did the dishes and fed the cat', 'did the laundry and fed the cat', 'did my yoga and had a shower']) { const a = open('last-time', { at, says: [said] }); await a.start(); await a.tap(); assert.doesNotMatch(a.text, /Nothing was noted/, said); }
});
test('Last Time: whoever was fed a moment ago is never simply "not noted yet"', async () => {
  for (const [noted, asked, name] of [['给宝宝喂了奶', '宝宝喂了吗', '给宝宝喂奶'], ['给宝宝喂了奶', '宝宝喂了没', '给宝宝喂奶'], ['给宝宝喂了奶', '喂宝宝了吗', '给宝宝喂奶'], ['给宝宝喂了奶', '上次喂宝宝是什么时候', '给宝宝喂奶'], ['给狗喂了食', '狗喂了吗', '给狗喂食'], ['给寶寶餵了奶', '寶寶餵了嗎', '奶'],
    ['喂了宝宝', '给宝宝喂奶了吗', '喂宝宝'], ['I gave the baby milk', 'did I feed the baby', 'Gave the baby milk'], ['I fed the baby', 'did I give the baby her bottle', 'Fed the baby'], ['I took vitamin D', 'did I take my vitamins', 'Took vitamin D']]) {
    const zh = /\p{Script=Han}/u.test(noted), a = open('last-time', { at, lang: zh ? 'zh' : 'en', says: [noted, asked] }); await a.start(); await a.tap(); assert.equal(a.kept.things?.length, 1, noted); const b = open('last-time', { at: new Date(+at + 600000), lang: zh ? 'zh' : 'en', says: [asked], kept: structuredClone(a.kept) });
    await b.start(); await b.down(); await b.tap(); assert.ok(b.text.replace(/了/g, '').includes(name), `${asked}: ${b.text}`); assert.equal(b.kept.things.length, 1);
    const h = await hears('last-time', asked, { at: new Date(+at + 600000), kept: a.kept }); if (h?.mine) assert.ok(h.text.replace(/了/g, '').includes(name), `closed, ${asked}: ${h.text}`);
  }
  for (const [noted, asked] of [['给宝宝喂了奶', '猫喂了吗'], ['给宝宝喂了奶', '宝宝洗了吗'], ['I gave the baby milk', 'did I feed the cat'], ['I gave the baby a bath', 'did I feed the baby'], ['I took vitamin D', 'did I take my pills']]) {
    const zh = /\p{Script=Han}/u.test(noted), a = open('last-time', { at, lang: zh ? 'zh' : 'en', says: [noted] }); await a.start(); await a.tap(); const b = open('last-time', { at, lang: zh ? 'zh' : 'en', says: [asked], kept: structuredClone(a.kept) }); await b.start(); await b.down(); await b.tap(); assert.match(b.text, /Nothing noted for|没有记录：/, `${asked}: ${b.text}`); assert.doesNotMatch(b.text, /Close to|相近/);
  }
});
/** The critics' tables. The rule: what is close never crosses between food and medicine or between two persons or animals, and one's own comes first. */
test('Last Time: food never answers for medicine, nor one animal or person for another, and my own comes first', async () => {
  const fed = '给宝宝喂了奶', table = [
    // noted, one after the other | asked | what has to be there, or null: nothing is noted
    [['喂了宝宝'], '给宝宝喂药了吗', null], [['给宝宝喂了药'], '宝宝喂了吗', null], [['給寶寶餵了藥'], '寶寶餵了嗎', null], [['给宝宝喂了水'], '宝宝喂了吗', null], [['给宝宝喂了奶'], '给宝宝喂药了吗', null],
    [[fed, '给宝宝喂了药'], '喂宝宝了吗', /给宝宝喂了奶/, /药/], [[fed, '给宝宝喂了药'], '给宝宝喂药了吗', /给宝宝喂了药/, /奶/], [[fed], '宝宝喂了吗', /给宝宝喂了奶/],
    [['给猫喂了药'], '药吃了吗', null], [['吃了药', '给猫喂了药'], '药吃了吗', /吃了药/, /猫/], [['给狗喂了猫粮'], '猫喂了吗', null], [['给猫喂了药'], '给狗喂药了吗', null],
    [['fed the baby'], 'did I give the baby his medicine', null], [['gave the baby his medicine'], 'did I feed the baby', null], [['gave the baby water'], 'did I feed the baby', null],
    [['fed the baby', 'gave the baby his medicine'], 'did I feed the baby', /Fed the baby/, /medicine/], [['gave the baby milk', 'gave the baby his medicine'], 'did I feed the baby', /Gave the baby milk/, /medicine/], [['gave the baby milk', 'gave the baby his medicine'], 'did I give the baby his medicine', /Gave the baby his medicine/, /milk/],
    [['gave the dog cat food'], 'did I feed the cat', null], [['fed the dog'], 'did I feed the cat', null], [['gave the medicine to Mum'], 'did I give Dad the medicine', null], [['gave the cat its pill'], 'did I take the pill', null], [['took the pill', 'gave the cat its pill'], 'did I take the pill', /Took the pill/, /cat/],
  ];
  for (const [noted, asked, there, never] of table) {
    let kept, n = 0; for (const said of noted) { const r = await hears('last-time', said, { at: new Date(+at - (60 - 10 * n++) * 60000), kept }); assert.ok(r?.mine, said); kept = r.kept; }
    const { text } = await hears('last-time', asked, { at, kept }), all = `${noted.join(' + ')} | ${asked}: ${text}`;
    if (there) assert.match(text, there, all); else { assert.match(text, /Not noted yet|还没有记录/, all); assert.doesNotMatch(text, /Close to|相近/, all); }
    if (never) assert.doesNotMatch(text, never, all);
  }
});
test('Time Plan: what has no time of its own goes into the free hour before "report from six to seven", unless it was said to come after', async () => {
  const plan = async (said, lang = 'en') => { const a = open('two-hour-plan', { at, lang, says: [said] }); await a.start(); await a.tap(); return { text: a.text, blocks: a.kept.plan.blocks.map((b) => [b.gap ? '-' : b.title.split(' ')[0], (b.from - +at) / 60000, b.min]) }; };
  let p = await plan('report from six to seven, emails'); assert.deepEqual(p.blocks, [['Emails', 0, 60], ['Report', 60, 60]]); assert.doesNotMatch(p.text, /more than two hours/);
  assert.deepEqual((await plan('report from six to seven, emails, call Tom')).blocks, [['Emails', 0, 30], ['Call', 30, 30], ['Report', 60, 60]]);
  assert.deepEqual((await plan('报告六点到七点，邮件', 'zh')).blocks.map((b) => b.slice(1)), [[0, 60], [60, 60]]);
  assert.deepEqual((await plan('report from five to six, emails')).blocks, [['Report', 0, 60], ['Emails', 60, 60]], 'there is room behind it: as it was said');
  p = await plan('report from six to seven, then emails'); assert.deepEqual(p.blocks.map((b) => b[0]), ['-', 'Report', 'Emails'], '"then" is an order'); assert.match(p.text, /more than two hours/);
});
test('Time Plan: a time range goes with what is done in it, and a time said last is not lost', async () => {
  for (const [said, lang, want] of [
    ['六点到七点写报告', 'zh', '空闲 60, 六点到七点写报告 60'], ['我想从六点到七点写报告，回邮件', 'zh', '回邮件 60, 从六点到七点写报告 60'], ['六點到七點，寫報告', 'zh-Hant', '空閒 60, 六點到七點寫報告 60'], ['回邮件，六点到七点写报告', 'zh', '回邮件 60, 六点到七点写报告 60'],
    ['from six to seven write the report', 'en', 'Free 60, From six to seven write the report 60'], ['report, from six to seven', 'en', 'Free 60, Report from six to seven 60'],
    ['report, at six', 'en', 'Free 60, Report at six 60'], ['emails, at six, call Sam', 'en', 'Emails 60, At six call Sam 60'], ['call Sam at six, at seven', 'en', 'Free 60, Call Sam at six 60'],
  ]) {
    const a = open('two-hour-plan', { lang, says: [said] }); await a.start(); await a.tap();
    assert.equal(a.kept.plan.blocks.map((b) => `${b.title} ${b.min}`).join(', '), want, said);
  }
});
