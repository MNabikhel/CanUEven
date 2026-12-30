// The apps that come with CanUEven as people met them in an ordinary week, part c: what went wrong for them, step by step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { open, hears } from './fixtures/glassapp.mjs';

const at = new Date(2026, 11, 22, 17, 0), ago = (hours) => +at - hours * 3600000;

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
test('Ready Together: the line below says that a swipe down takes back the start, once something is started', async () => {
  const min = 60000, dinner = () => ({ plan: { eat: +at + 90 * min, going: true, dishes: [{ name: 'Roast chicken', min: 75 }, { name: 'Potatoes', min: 40 }] } });
  for (const [lang, back, undo] of [['en', /Down: back$/, /Down: undo start$/], ['zh', /下滑：返回$/, /下滑：撤回开始$/]]) {
    const a = open('ready-together', { at: new Date(+at + 15 * min), lang, kept: dinner() }), on = () => a.kept.plan.dishes.map((d) => Boolean(d.on)); await a.start();
    await a.tap(); assert.deepEqual(on(), [true, false]); assert.match(a.text, undo);
    await a.wait(35); await a.tap(); assert.deepEqual(on(), [true, true]); assert.match(a.text, undo, 'everything is on');
    await a.down(); assert.deepEqual(on(), [true, false], 'the start made last');
    const none = open('ready-together', { at, lang, kept: dinner() }); await none.start(); assert.match(none.text, back);
  }
});
test('Ready Together: looking back at the list leaves the dinner running, and a change there moves its reminders', async () => {
  const min = 60000, eat = +at + 90 * min, dinner = () => ({ plan: { eat, going: true, dishes: [{ name: 'Roast chicken', min: 75 }, { name: 'Potatoes', min: 40 }, { name: 'Beans', min: 8 }] } }), waits = (a) => a.reminders.map((x) => (x.when - +at) / min);
  const a = open('ready-together', { at, kept: dinner(), says: ['potatoes 50'] }); await a.start(); assert.deepEqual(waits(a), [15, 50, 82]); assert.match(a.text, /Down: back$/);
  await a.down(); assert.match(a.text, /> Go: /, 'one tap goes back to the plan'); assert.deepEqual(waits(a), [15, 50, 82], 'nothing is called off'); assert.equal(a.home?.text, 'eat at 18:30'); assert.equal(a.kept.plan.going, true);
  const again = open('ready-together', { at, kept: structuredClone(a.kept) }); await again.start(); assert.match(again.text, /Next: roast chicken in 15 min/, 'closed there, it still runs');
  await a.tap(); assert.match(a.text, /Next: roast chicken in 15 min/); assert.equal(a.kept.plan.eat, eat);
  // a change in the list counts at once
  await a.down(); await a.many('up', 3); assert.match(a.text, /> Potatoes/); await a.tap(); assert.deepEqual(waits(a), [15, 40, 82], 'the potatoes take longer');
  await a.up(); await a.tap(); await a.up(); assert.equal(a.home?.text, 'eat at 18:30', 'not while the time is being chosen'); await a.tap(); assert.equal(a.home?.text, 'eat at 18:35'); assert.deepEqual(waits(a), [20, 45, 87], 'dinner five minutes later');
  // "New dinner" is what ends it
  await a.many('down', 2); assert.match(a.text, /> Start again/); await a.tap(); assert.deepEqual(waits(a), []); assert.equal(a.home, null); assert.equal(a.kept.plan.going, false);
  // the start has come while the list was looked at: Go shows it, and does not move the dinner by itself
  const late = open('ready-together', { at, kept: dinner() }); await late.start(); await late.down(); await late.wait(20); await late.tap(); assert.match(late.text, /NOW: start roast chicken/); assert.equal(late.kept.plan.eat, eat);
});

// ---- found when the whole change was read once more
test('Last Time: a question about somebody notes no dose, also without a question mark', async () => {
  const pill = () => ({ things: [{ name: 'Took the pill', times: [ago(26)] }] });
  const told = async (said, kept) => { const a = open('last-time', { at, says: [said], kept }); await a.start(); if (kept) await a.down(); await a.tap(); return a; };
  for (const said of ['did Tom take the pill', 'did you take the pill', 'did the baby take her medicine', 'has Tom taken the pill', 'did Mum have her medicine']) {
    for (const kept of [undefined, pill()]) { const before = structuredClone(kept?.things ?? []), a = await told(said, kept); await a.tap(); assert.deepEqual(a.kept.things ?? [], before, `${said}\n${a.text}`); }
    assert.ok(!(await hears('last-time', said, { at, kept: {} }))?.mine, `closed: ${said}`);
  }
  for (const said of ['took the pill', 'did the dishes', 'did the laundry and fed the cat', 'did my yoga and had a shower']) { const a = await told(said); if (!a.kept.things?.length) await a.tap(); assert.equal(a.kept.things?.length, 1, `${said}\n${a.text}`); }
  const a = await told('did I take the pill', pill()); assert.match(a.text, /1 day|26 h|yesterday/i); assert.deepEqual(a.kept.things, pill().things);
});
test('Last Time: a tap after a question notes nothing, also when it was asked in the open app', async () => {
  for (const [lang, name, question] of [['en', 'Took my pill', 'when did I last take my pill'], ['en', 'Fed the cat', 'did I feed the cat?'], ['zh', '吃了药', '我上次什么时候吃了药'], ['zh-Hant', '吃了藥', '我上次什麼時候吃了藥']]) {
    const things = [{ name, times: [ago(8)] }], a = open('last-time', { at, lang, kept: { things: structuredClone(things) }, says: [question] });
    await a.start(); await a.down(); await a.tap();
    assert.match(a.text, /8 h ago|8小时前/, question); assert.match(a.screen.bottom, /^(?:Tap: my list|轻点：列表)$/, question); assert.doesNotMatch(a.text, /Did you|是现在做的吗/, question);
    await a.tap(); assert.deepEqual(a.kept.things, things, 'one tap leads to the list'); assert.match(a.screen.bottom, /^(?:Tap: open|轻点：打开)/);
    await a.tap(); assert.match(a.screen.bottom, /^(?:Tap: yes|轻点：是)/); await a.tap(); assert.equal(a.kept.things[0].times.length, 2, 'from the list it can still be noted');
  }
  for (const [lang, name, question] of [['en', 'Took my pill', 'Um, when did I last take my pill?'], ['en', 'Took my pill', 'so did I take my pill'], ['en', 'Took my pill', 'I took my pill?'], ['zh', '吃了药', '吃药了？'], ['zh', '吃了药', '吃药了么']]) {
    const things = [{ name, times: [ago(8)] }], a = open('last-time', { at, lang, kept: { things: structuredClone(things) }, says: [question] });
    await a.start(); await a.down(); await a.tap(); assert.match(a.text, /8 h ago|8小时前/, question); assert.doesNotMatch(a.text, /Did you|是现在做的吗/, question);
    await a.tap(); assert.deepEqual(a.kept.things, things, question);
  }
  // asked with the app closed: a tap on the answer leads to that entry in the list, not to another one behind it
  const things = [{ name: 'Fed the cat', times: [ago(1)] }, { name: 'Took my pill', times: [ago(8)] }], a = open('last-time', { at, kept: { things: structuredClone(things) } });
  await a.said('when did I last take my pill', { ask: true }); assert.match(a.text, /^Took my pill\n8 h ago/); await a.tap(); assert.match(a.text, /> Took my pill/); assert.deepEqual(a.kept.things, things);
});
