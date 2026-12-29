// The apps that come with CanUEven (glassapps/included): what they understand, what they work out,
// and that every screen fits on the glasses in both languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs, { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Converter } from 'opencc-js';
import { checkShapes } from '../glassapps/picture.mjs';
import { tryApp } from '../glassapps/trial.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { exampleDriver } from '../connectors/example.mjs';
import { eventsAnswer } from '../connectors/events.mjs';
import { standInConnectors } from './glassapps/connectors.mjs';
import { open, aboutOf, codeOf, INCLUDED, aFewAtATime, clocksOf } from './fixtures/glassapp.mjs';

const IDS = fs.readdirSync(INCLUDED, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const inBox = (x) => JSON.parse(JSON.stringify(x));                        // what comes out of another context, to compare it
const clock = (ms) => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

// Whatever stands in included/ goes through the checks below; these have to be there. One name on each line.
const THERE = [
  'big-climb',
  'coffee-round',
  'day-board',
  'door-run',
  'draw-this',
  'fair-split',
  'fair-talk',
  'far-windows',
  'focus-tree',
  'fridge-shelf',
  'friend-sky',
  'habits',
  'last-time',
  'look-up',
  'meeting-pilot',
  'mind-reader',
  'money-tank',
  'my-week',
  'next-meeting',
  'paper-kites',
  'promises',
  'ready-together',
  'score',
  'spin-it',
  'three-cards',
  'two-hour-plan',
  'work-bars',
];
test('they are all there, each with a name to say and one sentence', () => {
  assert.deepEqual(THERE.filter((id) => !IDS.includes(id)), []);
  for (const id of IDS) {
    const about = aboutOf(id);
    assert.equal(about.kind, 'glasses'); assert.match(about.name, /^[A-Z][A-Za-z]+( [A-Z][A-Za-z]+)?$/); assert.ok(about.about.length > 20 && about.about.length < 100); assert.ok(Array.isArray(about.uses));
    assert.ok(codeOf(id).length < 60000, id);
    assert.doesNotMatch(codeOf(id), /\p{Extended_Pictographic}/u, `${id}: the glasses draw no emoji`);
  }
});

test('any touch in any order draws a screen that fits, in both languages', async () => {
  let seed = 7; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const said = ['chicken 75, potatoes 40 minutes and beans 8, eat at half past nine', 'London', 'I just fed the baby', '474,552', '14 June 1988', 'one lamp, two shoes, three oranges, a very long name of a thing nobody owns, five', 'send Priya the budget by Friday', '伦敦', '鸡75分钟，土豆四十分钟', '周五前把预算发给小李', '', 'hm'];
  for (const id of IDS) for (const lang of ['en', 'zh', 'zh-Hant']) {
    const a = open(id, { lang, says: Array.from({ length: 200 }, () => said[random(said.length)]) });
    await a.start();
    for (let i = 0; i < 400; i += 1) { const what = random(9); if (what < 4) await a.tap(); else if (what < 6) await a.many('down', 1); else if (what < 8) await a.many('up', 1); else await a.wait([0.1, 3, 45, 700][random(4)]); }
    const again = open(id, { lang, kept: a.kept, at: new Date(a.now) });
    await again.start();                                                   // what it kept can be read again
  }
});

// ---- one set of numbers (glassapps/api.md): the apps for work look like the screens of CanUEven
const WORK = ['day-board', 'meeting-pilot', 'my-week', 'next-meeting', 'two-hour-plan', 'work-bars'], [FROM, TO] = ['// ---- The numbers every screen', '\n// ----\n'];
const kitOf = (id) => { const code = codeOf(id), at = code.indexOf(FROM); return at < 0 ? '' : code.slice(at, code.indexOf(TO, at)); };
test('the apps for work are drawn with one set of numbers: the same lines in each, three steps of light, few sizes, nothing outside the edges', async () => {
  for (const id of WORK) { assert.ok(kitOf(id).length > 1000, id); assert.equal(kitOf(id), kitOf(WORK[0]), `${id}: the lines are changed in all six apps, or in none`); }
  let seed = 5; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const said = ['write the report, answer mails and call Sam', 'website, tax return', 'budget next hiring', 'ask about the garden', '30 minutes', '', '写报告，回邮件，给小李打电话', '下周五前准备好季度财务报告和幻灯片'];
  /** What is wrong with a shape, if anything. In a group only the light counts: its place is the group's. */
  const wrong = (x, inside) => {
    if (x.group) return x.group.map((y) => wrong(y, true)).find(Boolean) ?? '';
    for (const k of ['line', 'fill', 'light']) if (x[k] !== undefined && ![0, 1, 4, 15].includes(x[k])) return `${k} ${x[k]}`;
    if (inside) return '';
    if (x.text === undefined) return x.circle && x.circle[1] + x.circle[2] > 250 ? 'below 250' : (x.path ?? []).some((v, i) => (i % 2 ? v > 250 : v < 16 || v > 560)) ? 'outside the edges' : '';
    const [left, y] = x.at, up = (x.size * 1.22 * ((x.lines ?? 1) - 1)) / 2;
    if (![20, 24, 36, 60, 96, 120].includes(x.size)) return `size ${x.size}`;
    return y - x.size / 2 < 4 || (up === 0 && y + x.size / 2 > 250) ? `height ${y}` : left < 16 || left > 560 ? `place ${left}` : '';
  };
  for (const id of WORK) for (const lang of ['en', 'zh', 'zh-Hant']) for (const connected of aboutOf(id).uses.length ? [true, false] : [false]) {
    let now = +new Date(2026, 11, 22, 9); const example = exampleDriver({ now: () => now });
    const a = open(id, { lang, at: new Date(now), says: Array.from({ length: 200 }, () => said[random(said.length)]), use: connected ? async (tool, args, t) => { now = t; return (await example.call(tool, args)).data; } : null });
    await a.start();
    for (let i = 0; i < 150; i += 1) { const what = random(9); if (what < 4) await a.tap(); else if (what < 6) await a.down(); else if (what < 8) await a.up(); else await a.wait([0.1, 3, 45, 700][random(4)]); }
    for (const s of a.drawn) for (const x of s.shapes) assert.equal(wrong(x), '', `${id} ${lang}: ${JSON.stringify(x)}`);
  }
});

test('three spaces that keep two things of a line apart arrive on the glasses; any other gap is one space', () => {
  assert.deepEqual(checkShapes([{ text: 'Plan   1/3\n\n of  all', at: [16, 18] }]).shapes.map((s) => s.text), ['Plan   1/3 of all']);
  for (const id of fs.readdirSync(INCLUDED)) assert.doesNotMatch(JSON.stringify(JSON.parse(readFileSync(new URL(`${id}/sample.json`, INCLUDED), 'utf8')).zh), /\b[AP]M\b/, `${id}: a Chinese picture says AM or PM`);
  const { en } = JSON.parse(readFileSync(new URL('two-hour-plan/sample.json', INCLUDED), 'utf8')); assert.ok(en.shapes.some((s) => s.text === 'Plan   1/3'));
});

// ---- in the real locked box, with the example calendar and to-do list
test('all of them run in the locked box, in every language, and nothing is cut off', async () => {
  const says = { 'two-hour-plan': ['write the report, answer mails and call Sam', '写报告，回邮件，给小李打电话'], 'fair-talk': ['Anna, Ben and Carla', '小李、小王和老张'], 'work-bars': ['website, tax return', '网站，报税'],
    'ready-together': ['chicken 75, potatoes 40, beans 8', '鸡七十五分钟，土豆四十分钟'], 'look-up': ['London', '上海'], 'last-time': ['I just watered the plants', '刚刚浇了花'], 'mind-reader': ['14 June 1988', '一九八八年六月十四号'], 'next-meeting': ['ask about the garden', '问问花园的事'], promises: ['send Priya the budget by Friday', '周五前把预算发给小李'] };
  await aFewAtATime(IDS.flatMap((id) => ['en', 'zh', 'zh-Hant'].map((lang, n) => [id, lang, n])), async ([id, lang, n]) => {
    const example = exampleDriver(), say = { say: says[id]?.[Math.min(n, 1)] ?? '' };
    const r = await tryApp({ code: codeOf(id), about: aboutOf(id), lang, steps: [say, 'tap', say, 'tap', { wait: 3000 }, 'down', 'up', say, 'tap', say, 'tap', 'down', 'down', 'tap'], answers: { listen: '', use: async (c, tool, args) => (await example.call(tool, args)).data } });
    assert.deepEqual([r.error, r.warnings], ['', []], `${id} ${lang}`); assert.ok(r.screens.length > 3, id);
    assert.ok(r.screens.some((s) => / {3}\S/.test(s.lines.at(-1))), 'what the touches do stands apart');
    for (const s of r.screens) assert.equal(s.pages, 1, `${id}: a swipe is for the app, not for more lines:\n${s.lines.join('\n')}`);
  });
});
test('someone who reads Traditional characters gets them, and may say them', async () => {
  const ctx = { cfg: {}, script: Converter({ from: 'cn', to: 'tw' }), hears: async (pcm) => pcm.toString(), encrypted: true, mark: '' }, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'showcase-'));
  const runner = makeRunner({ store: makeGlassStore(dir), limits: { saidMs: 20000 } }), { view } = await runner.open('ready-together', { lang: 'zh-Hant', ctx: { ...ctx, script: async (t) => ctx.script(t) } });
  try { assert.match(view.lines.join('\n'), /一起上桌[^]*雞75分鐘/); assert.doesNotMatch(view.lines.join('\n'), /钟|鸡/); } finally { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); }
  const a = open('ready-together', { lang: 'zh-Hant', says: ['雞七十五分鐘，馬鈴薯四十分鐘，七點半吃飯'] }); await a.start(); await a.tap(); assert.match(a.text, /馬鈴薯 {2}40[^]*19:30/);
});

// ---- Ready Together
test('Ready Together hears dishes and minutes, however they are said', () => {
  const at = +new Date(2026, 11, 22, 17, 0), { inside } = open('ready-together', { inside: ['understand'] });
  for (const [said, dishes, eat = ''] of [
    ['chicken 75, potatoes 40, beans 8', 'Chicken 75 Potatoes 40 Beans 8'], ['Chicken 75 potatoes 40 beans 8.', 'Chicken 75 Potatoes 40 Beans 8'], ["We're having lasagna for 45 minutes and garlic bread for 12, and we eat at 7.", 'Lasagna 45 Garlic bread 12', '19:00'], ['Rice takes 20 minutes.', 'Rice 20'], ['chicken, 75 minutes, potatoes, 40 minutes.', 'Chicken 75 Potatoes 40'],
    ['The chicken takes an hour and a half, the rice needs twenty five minutes and the beans take eight.', 'Chicken 90 Rice 25 Beans 8'], ['mac and cheese 20, salad 10', 'Mac and cheese 20 Salad 10'], ['Roast beef 1 hour 15 minutes, carrots half an hour', 'Roast beef 75 Carrots 30'],
    ['75 minutes for the chicken, 40 minutes for the potatoes', 'Chicken 75 Potatoes 40'], ['chicken 75, beans 8, eat at half past six', 'Chicken 75 Beans 8', '18:30'], ["We're making lasagna 45 minutes and garlic bread 12 minutes, and we want to eat at 7.", 'Lasagna 45 Garlic bread 12', '19:00'],
    ['Dinner at 7:15, rice 20', 'Rice 20', '19:15'], ['rice 20, ready by quarter to eight', 'Rice 20', '19:45'], ['chicken at 180 degrees 75 minutes', 'Chicken 75'], ['what a nice day', ''], ['rice 20, eat at seven thirty', 'Rice 20', '19:30'], ['rice 20, eat at ten to seven', 'Rice 20', '18:50'], ['rice 20 and we eat at twenty past seven', 'Rice 20', '19:20'], ['rice 20, eat at half six', 'Rice 20', '18:30'], ['rice 20, we want to eat in two hours', 'Rice 20', '19:00'], ['rice 20, eat at 8pm', 'Rice 20', '20:00'], ['rice 20, eat at midnight', 'Rice 20', '0:00'], ['rice 20, lunch at noon', 'Rice 20', '12:00'],
    ['chicken at 200 for 45 minutes', 'Chicken 45'], ['Chicken 75 minutes at 180', 'Chicken 75'], ['beans 8 to 10 minutes', 'Beans 10'], ['beans 8-10 minutes, rice 20', 'Beans 10 Rice 20'], ['Chicken 1 hour, 15 minutes, beans 8', 'Chicken 75 Beans 8'], ['rice for 4 people 20 minutes', 'Rice 20'], ['stew three quarters of an hour', 'Stew 45'], ['stew an hour and a quarter', 'Stew 75'],
    ['米饭二十分钟，六点三刻吃饭', '米饭 20', '18:45'], ['米饭二十分钟，中午一点吃饭', '米饭 20', '13:00'], ['米饭二十分钟，晚上十二点半吃饭', '米饭 20', '0:30'], ['鱼一刻钟', '鱼 15'], ['米饭二十分钟，两个小时后吃饭', '米饭 20', '19:00'],
    ['鸡75分钟，土豆40分钟，青菜8分钟', '鸡 75 土豆 40 青菜 8'], ['三文鱼二十分钟，米饭半个小时，六点半吃饭', '三文鱼 20 米饭 30', '18:30'], ['牛肉一个半小时，晚上七点开饭', '牛肉 90', '19:00'],
    // the minutes of a clock time stay with it, and "吃饭" is no dish
    ['土豆四十分钟，七点二十分吃饭', '土豆 40', '19:20'], ['土豆四十分钟，七点二十吃饭', '土豆 40', '19:20'], ['土豆四十分钟，七点四十五吃饭', '土豆 40', '19:45'], ['土豆四十分钟，六点五十开饭', '土豆 40', '18:50'], ['土豆40分钟，7点20分吃饭', '土豆 40', '19:20'], ['土豆四十分钟，七点二十上桌', '土豆 40', '19:20'], ['米饭二十分钟，七点二十左右吃饭', '米饭 20', '19:20'], ['米饭二十分钟，七点半吃饭', '米饭 20', '19:30'],
  ]) {
    const got = inside.understand(said, at);
    assert.equal(got.dishes.map((d) => `${d.name} ${d.min}`).join(' '), dishes, said); assert.equal(got.eat ? clock(got.eat) : '', eat, said);
  }
});
test('Ready Together: everything is done at the same moment, and a late start moves the rest', async () => {
  const a = open('ready-together', { says: ['chicken 75, potatoes 40, beans 8, eat at half past six'] });
  await a.start(); await a.tap(); assert.match(a.text, /> Go/); assert.match(a.text, /Eat at 18:30/);
  await a.tap(); assert.match(a.text, /Next: chicken in 15 min/);
  assert.deepEqual(a.reminders.map((r) => clock(r.when)), ['17:15', '17:50', '18:22']);
  await a.wait(15); assert.match(a.text, /NOW: start chicken/);
  await a.wait(6); assert.match(a.text, /Dinner moves to 18:36/);
  await a.tap(); assert.match(a.text, /Eat at 18:36[\s\S]*Next: potatoes in 35 min/); assert.deepEqual(a.reminders.map((r) => clock(r.when)), ['17:56', '18:28']);
  await a.up(); assert.match(a.text, /Eat at 18:46/);
  await a.tap(); assert.match(a.text, /already\?/, 'a stray tap starts nothing'); await a.down(); assert.match(a.text, /Next: potatoes/);
  const again = open('ready-together', { kept: a.kept, at: new Date(a.now) }); await again.start(); assert.match(again.text, /Eat at 18:46[\s\S]*Next: potatoes/, 'closing it loses nothing');
  await a.wait(45); await a.tap(); await a.wait(33); assert.match(a.text, /NOW: start beans/); await a.tap(); assert.match(a.text, /Everything is on/); await a.wait(9); assert.match(a.text, /Enjoy/);
  await a.tap(); assert.match(a.text, /Say each dish/); assert.equal(a.reminders.length, 0);
});
test('Ready Together: one dish can be put right or taken away', async () => {
  const a = open('ready-together', { says: ['chicken 75, beans 80', 'beans 8', 'take it off', 'hm'] });
  await a.start(); await a.tap(); await a.many('up', 2); assert.match(a.text, /> Beans {2}80/); await a.tap(); assert.match(a.text, /Beans {2}8 min/);
  await a.many('up', 9); await a.tap(); assert.doesNotMatch(a.text, /Chicken/); assert.match(a.text, /Beans/);
});
test('Ready Together: with more than eight dishes the longest stay, and it says which were left out', async () => {
  const a = open('ready-together', { says: ['beans 8, peas 5, rice 20, carrots 25, gravy 10, soup 30, corn 12, sprouts 15, turkey 180'] });
  await a.start(); await a.tap(); assert.match(a.text, /Eight dishes are the most\. Left out:\s+Peas/);
  await a.tap(); assert.match(a.text, /Turkey {2}180/); assert.equal(a.kept.plan.going ?? false, false, 'reading that screen starts nothing');
});
test('Ready Together: correcting a dish keeps the dish', async () => {
  for (const [said, is] of [['No, 50 minutes', 'Beans  50'], ['it takes 50 minutes', 'Beans  50'], ['make it 50', 'Beans  50'], ['beans without skin 40', 'Beans without skin  40'], ['8 to 10', 'Beans  10']]) {
    const a = open('ready-together', { says: ['chicken 75, beans 8', said] }); await a.start(); await a.tap(); await a.many('up', 2); await a.tap(); assert.ok(a.text.includes(is), `${said}: ${a.text}`);
  }
});
test('Ready Together: minutes more or less, a dish taken out, and "not that"', async () => {
  const try1 = async (first, said, lang) => { const a = open('ready-together', { lang, says: [first, said] }); await a.start(); await a.tap(); await a.many('up', 2); await a.tap(); return a.text; };
  for (const [said, is] of [['5 more minutes', 'Beans  13'], ['add 5 minutes', 'Beans  13'], ['2 minutes less', 'Beans  6'], ['50 minutes not 40', 'Beans  50']]) assert.ok((await try1('chicken 75, beans 8', said)).includes(is), said);
  for (const said of ['delete this one', 'remove that one', 'take this one out']) { const is = await try1('chicken 75, beans 8', said); assert.doesNotMatch(is, /Beans|Delete|Remove|Take/, said); assert.match(is, /Chicken/, said); }
  assert.match(await try1('鸡75分钟，豆角8分钟', '再加五分钟', 'zh'), /豆角 {2}13/);
});
test('Ready Together: the example says what it is, and is not kept until it is started', async () => {
  const a = open('ready-together', { says: ['rice 20'] }); await a.start(); await a.down(); assert.match(a.text, /^EXAMPLE/); assert.equal(a.kept.plan ?? null, null);
  await a.many('down', 1); await a.tap(); assert.doesNotMatch(a.text, /EXAMPLE|Roast/); assert.match(a.text, /Rice/);
});
test('Ready Together: two dishes that start together share a reminder', async () => {
  const a = open('ready-together', { says: ['rice 20, fish 20, eat at 6'] });
  await a.start(); await a.tap(); await a.tap(); assert.equal(a.reminders.length, 1); assert.match(a.reminders[0].text, /rice, fish/);
});

// ---- Look Up. The heights and directions were compared with the library astronomy-engine 2.1.19
// for 2,000 moments and five cities: at most 0.17 degrees apart. A few of its answers stay here.
test('Look Up finds the sky where it is', () => {
  const { inside } = open('look-up', { inside: ['look', 'cityIn'] });
  for (const [city, when, id, high, wind] of JSON.parse(fs.readFileSync(new URL('./fixtures/sky.json', import.meta.url), 'utf8'))) {
    const s = inside.look(id, Date.parse(when), inside.cityIn(city));
    assert.ok(Math.abs(s.high - high) < 0.3 && Math.abs(((s.wind - wind + 540) % 360) - 180) * Math.cos((high * Math.PI) / 180) < 0.3, `${id} over ${city}: ${s.high} ${s.wind}, not ${high} ${wind}`);
  }
});
test('Look Up: a sentence with no app open draws once, a named planet too', async () => {
  for (const [lang, said] of [['en', 'What can I see in the sky tonight'], ['en', 'Where is Mars in the sky'], ['zh', '金星现在在哪里']]) {
    const a = open('look-up', { lang, at: new Date(Date.UTC(2026, 11, 22, 22, 0)), kept: { city: 'London' } });
    assert.ok(await a.said(said, {}), said);
    assert.equal(a.drawn.length, 1, said);
  }
});
test('Look Up knows the city in what was said', () => {
  const { inside } = open('look-up', { inside: ['cityIn'] });
  for (const [said, city] of [['London.', 'London'], ["I'm near New York City", 'New York'], ['São Paulo', 'Sao Paulo'], ['St. Louis', 'Saint Louis'], ['我在北京', 'Beijing'], ['東京', 'Tokyo'], ['紐約', 'New York'], ['Zürich', 'Zurich'], ['München', 'Munich'], ['Edin Borov.', 'Edinburgh'], ['NYC', 'New York'], ['Malmö', 'Malmo'], ['雪梨', 'Sydney'], ['紐奧良', 'New Orleans'], ['聖地牙哥', 'San Diego'], ['Little Snoring', null], ['What time is it', null], ['Yorkshire', null]]) assert.equal(inside.cityIn(said)?.en ?? null, city, said);
  // cities that used to be taken for one that sounds alike: known by their own names now
  for (const [said, city] of [['Hanover', 'Hanover'], ['Genoa', 'Genoa'], ['Bologna', 'Bologna'], ['Nantes', 'Nantes'], ['Darwin', 'Darwin'], ['Haifa', 'Haifa'], ['Lusaka', 'Lusaka'], ['Santos', 'Santos'], ['汉诺威', 'Hanover'], ['熱那亞', 'Genoa'], ['博洛尼亚', 'Bologna'], ['南特', 'Nantes'], ['達爾文', 'Darwin'], ['海法', 'Haifa'], ['盧薩卡', 'Lusaka'], ['桑托斯', 'Santos']]) { const got = inside.cityIn(said); assert.deepEqual([got?.en, got?.guess ?? false], [city, false], said); }
});
test('Look Up: a city that is only guessed from its sound is asked about before it is taken or kept', async () => {
  const at = new Date(Date.UTC(2026, 11, 22, 22, 0));
  const a = open('look-up', { at, says: ['Edin Borov', 'Edin Borov'] });
  await a.start(); await a.tap(); assert.match(a.text, /Did you mean Edinburgh\?[^]*Tap: yes {3}Swipe: no/); assert.equal(a.kept.city, undefined);
  await a.wait(5); assert.match(a.text, /Did you mean Edinburgh\?/, 'the question stays');
  await a.down(); assert.match(a.text, /Say the big city/); assert.equal(a.kept.city, undefined);
  await a.tap(); await a.tap(); assert.equal(a.kept.city, 'Edinburgh'); assert.match(a.text, /Up now/);
  const b = open('look-up', { at, lang: 'zh', kept: { city: 'London' }, says: ['Edin Borov'] });
  await b.start(); await b.tap(); assert.match(b.text, /是爱丁堡吗？[^]*轻点：是/); await b.up(); assert.doesNotMatch(b.text, /爱丁堡/); assert.equal(b.kept.city, 'London');
});
test('Look Up: by day it shows tonight, in the dark what is up now, and a town in the far north has no night in June', async () => {
  // the times it says are the computer's, and these are a computer's in London
  const zone = process.env.TZ; process.env.TZ = 'Europe/London';
  try {
    const a = open('look-up', { at: new Date(Date.UTC(2026, 11, 22, 13, 0)), says: ['London'] });
    await a.start(); assert.match(a.text, /Say the big city/); await a.tap(); assert.match(a.text, /sun is still up/); assert.match(a.text, /Up then: .*Saturn/); await a.down(); assert.match(a.text, /Look (north|south|east|west)/); assert.equal(a.kept.city, 'London');
    const b = open('look-up', { at: new Date(Date.UTC(2026, 11, 22, 22, 0)), kept: { city: 'London' } });
    await b.start(); assert.match(b.text, /Up now: The Moon/); await b.many('down', 40); assert.match(b.text, /Place: London/);
    const dawn = open('look-up', { at: new Date(Date.UTC(2026, 11, 22, 7, 20)), kept: { city: 'London' } }); await dawn.start(); assert.match(dawn.text, /The sun rises at[\s\S]*Up now: .*Venus, Jupiter/);
    const oslo = open('look-up', { at: new Date(Date.UTC(2026, 5, 21, 10, 0)), kept: { city: 'Oslo' } }); await oslo.start(); assert.match(oslo.text, /not get dark/); assert.doesNotMatch(oslo.text, /Up now: .*Venus/);
    const c = open('look-up', { at: new Date(Date.UTC(2026, 5, 21, 22, 0)), kept: { city: 'Reykjavik' } }); await c.start(); assert.match(c.text, /does not get dark/);
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
});

// ---- Last Time
test('Last Time: two taps note it, a stray one is taken back, and it never gives advice', async () => {
  const a = open('last-time', { says: ["I've just fed the baby.", 'took the pill', 'I fed the baby'] });
  await a.start(); await a.tap(); assert.match(a.text, /^Fed the baby\nNot noted yet/); await a.tap(); assert.match(a.text, /Noted: today 17:00/);
  await a.tap(); await a.wait(130); assert.match(a.text, /> Fed the baby\n\s+2 h 10 min ago, today 17:00/);
  await a.tap(); await a.tap(); assert.match(a.text, /Noted: today 19:10/); await a.down(); assert.match(a.text, /2 h 10 min ago/, 'taken back');
  await a.up(); await a.up(); assert.match(a.text, /Did you do it today 19:00\?/); await a.tap(); assert.deepEqual(a.kept.things[0].times.map(clock), ['19:00', '17:00']);
  await a.tap(); await a.down(); await a.tap(); assert.match(a.text, /^Took the pill/); await a.down(); assert.doesNotMatch(a.text, /pill/, 'never done, never kept');
  await a.many('down', 1); await a.tap(); assert.match(a.text, /^Fed the baby/, 'the same thing said again is found');
});

test('Last Time hears the time, other words for the same thing, questions and a "not"', () => {
  const now = +new Date(2026, 11, 22, 17, 0), { inside } = open('last-time', { inside: ['understand', 'meaning'] });
  const is = (said) => { const u = inside.understand(said, now); return u.not ? 'not' : `${u.asks ? '? ' : ''}${u.name}${u.time === -1 ? ' vague' : u.time ? ` ${new Date(u.time).getDate()}. ${clock(u.time)}` : ''}`; };
  for (const [said, want] of [['Took the pill an hour ago.', 'Took the pill 22. 16:00'], ['I fed the baby 20 minutes ago', 'Fed the baby 22. 16:40'], ['Took the pill at eight.', 'Took the pill 22. 8:00'], ['Took the pill at 8:30 this morning', 'Took the pill 22. 8:30'], ['took the pill at half past nine last night', 'Took the pill 21. 21:30'], ['I took the pill at 6 pm', 'Took the pill 21. 18:00'], ['Took the pill this morning', 'Took the pill this morning vague'],
    ["I didn't take the pill", 'not'], ['我没吃药', 'not'], ['When did I last take the pill?', '? Take the pill'], ['Did I feed the baby?', '? Feed the baby'], ['我两个小时前吃了药', '吃了药 22. 15:00'], ['我八点吃了药', '吃了药 22. 8:00'], ['我上次什么时候吃药？', '? 吃药'], ['Watered the plants.', 'Watered the plants']]) assert.equal(is(said), want, said);
  for (const [a, b, same] of [['Took the pill', 'taken my pills', true], ['Water the plants', 'Watered the plants', true], ['吃了药', '吃药', true], ['Took vitamin', 'took vitamin A', false], ['I gave Grandma her evening blood pressure tablet number one', 'I gave Grandma her evening blood pressure tablet number two', false], ['Fed the cat', 'Fed the baby', false]]) assert.equal(inside.meaning(a) === inside.meaning(b), same, `${a} / ${b}`);
});
test('Last Time: a wrong time can still be taken away later, and undo gives back exactly what was there', async () => {
  const times = Array.from({ length: 30 }, (_, i) => +new Date(2026, 11, 22, 16) - i * 3600000), a = open('last-time', { kept: { things: [{ name: 'Fed the baby', times: [...times] }] } });
  await a.start(); await a.tap(); await a.tap(); await a.down(); assert.deepEqual(a.kept.things[0].times, times);
  await a.tap(); await a.wait(3); await a.many('down', 2); assert.match(a.text, /> Take back/); await a.tap(); await a.many('up', 1); await a.tap(); assert.match(a.text, /Last noted: today 17:00/); await a.up(); assert.equal(a.kept.things[0].times[0], times[0]);
});

// ---- the times people say, in Last Time
const TUE = '2026-12-22 17:00', stamp = (t) => { const d = new Date(t), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`; };
const moment = (s) => { const [y, mo, d, h, m] = s.match(/\d+/g).map(Number); return new Date(y, mo - 1, d, h, m); };
/** What Last Time hears: "name | time"; "now", "?" (it asks when that was), or how long ago on the same day. */
const lastTime = open('last-time', { inside: ['understand', 'meaning'] }).inside;
const heardAs = (said, now) => { const u = lastTime.understand(said, +now); return `${u.name} | ${u.time === -1 ? '?' : !u.time ? 'now' : stamp(u.time)}`; };
/** Each: [the clock, the name that is wanted, { what was said: the time that is wanted }]. "8:20" is that time today. */
function timesHeard(all) {
  const wrong = [];
  for (const [clockIs, name, said] of all) for (const [when, want] of Object.entries(said)) {
    const now = moment(clockIs), full = want === '?' || want === 'now' || want.length > 5 ? want : `${clockIs.slice(0, 10)} ${want}`, got = heardAs(when, now);
    if (got !== `${name || (want === '?' ? got.split(' | ')[0] : '')} | ${full}`) wrong.push(`${clockIs}  ${when}  ->  ${got}, not ${name} | ${full}`);
  }
  assert.deepEqual(wrong, []);
}
test('Last Time: a time said in English is the time that is noted, under the plain name', () => timesHeard([
  [TUE, 'Fed the baby', {
    'fed the baby 2 hours and 10 minutes ago': '14:50', 'I fed the baby an hour and ten minutes ago': '15:50', 'fed the baby 1 hour 20 minutes ago': '15:40', 'fed the baby two hours and ten minutes ago': '14:50', 'fed the baby 2 h 10 min ago': '14:50', 'fed the baby about 1 hour, 5 minutes ago': '15:55',
    'fed the baby an hour and a half ago': '15:30', 'fed the baby one and a half hours ago': '15:30', 'fed the baby 1.5 hours ago': '15:30', 'fed the baby half an hour ago': '16:30', 'fed the baby a quarter of an hour ago': '16:45', 'fed the baby three quarters of an hour ago': '16:15', 'fed the baby forty-five minutes ago': '16:15', 'fed the baby twenty five minutes ago': '16:35', 'fed the baby nineteen minutes ago': '16:41', 'fed the baby an hour or so ago': '16:00', 'An hour ago I fed the baby': '16:00',
    'fed the baby two days ago at 8 pm': '2026-12-20 20:00', 'fed the baby three days ago': '2026-12-19 17:00', 'fed the baby a month ago': '2026-11-22 17:00', 'fed the baby a day and a half ago': '2026-12-21 05:00' }],
  [TUE, 'Took the pill', {
    'took the pill at ten past eight': '08:10', 'took the pill at twenty past eight': '08:20', 'took the pill at eight twenty': '08:20', 'took the pill at noon': '12:00', 'took the pill at midday': '12:00', 'took the pill at 12 noon': '12:00', 'took the pill at midnight': '00:00', 'took the pill at 8.20 this morning': '08:20', 'took the pill at 8:20': '08:20', 'took the pill at 8.20': '08:20', 'took the pill at 8 20': '08:20', 'took the pill at 0820': '08:20',
    'took the pill at half past eight': '08:30', 'took the pill at half eight': '08:30', 'took the pill at quarter past eight': '08:15', 'took the pill at a quarter past eight': '08:15', 'took the pill at quarter to nine': '08:45', 'took the pill at a quarter to nine': '08:45', 'took the pill at ten to nine': '08:50', 'took the pill at twenty-five to nine': '08:35', 'took the pill at five minutes to nine': '08:55', 'took the pill at five minutes past nine': '09:05', 'took the pill at ten to noon': '11:50', 'took the pill at quarter to one': '12:45',
    'took the pill at eight oh five': '08:05', 'took the pill at eight forty-five': '08:45', 'took the pill at eight forty five': '08:45', 'took the pill at ten fifteen': '10:15', 'took the pill at eleven': '11:00', "took the pill at eight o'clock": '08:00', 'took the pill at eight o’clock in the morning': '08:00',
    'took the pill at 8 am': '08:00', 'took the pill at 8 a.m.': '08:00', 'took the pill at 8am today': '08:00', 'took the pill at 3 pm': '15:00', 'took the pill at 3 in the afternoon': '15:00', 'took the pill at 12 pm': '12:00', 'took the pill at 12 am': '00:00', 'took the pill at 8 p.m.': '2026-12-21 20:00', 'took the pill at 8 p.m. yesterday': '2026-12-21 20:00', 'took the pill yesterday at 8 pm': '2026-12-21 20:00', 'Yesterday I took the pill at 8 pm': '2026-12-21 20:00', 'yesterday at 8 pm I took the pill': '2026-12-21 20:00', 'took the pill at 8 yesterday morning': '2026-12-21 08:00', 'took the pill yesterday morning at 8': '2026-12-21 08:00', 'took the pill at eight in the evening': '2026-12-21 20:00', 'took the pill at 15:10': '15:10', 'took the pill at 20:15': '2026-12-21 20:15', 'took the pill at nineteen thirty': '2026-12-21 19:30', 'took the pill at 08:20': '08:20',
    'This morning at 8 I took the pill': '08:00', 'At eight I took the pill': '08:00', 'took the pill 8:20 this morning': '08:20', 'took the pill 3 pm': '15:00', 'took the pill half past eight': '08:30', 'took the pill last night at 11': '2026-12-21 23:00', 'took the pill at 12 last night': '00:00', 'took the pill last night at half past midnight': '00:30', 'took the pill last night at one': '01:00', 'took the pill at 2 at night': '02:00', 'took the pill around eight': '08:00',
    'took the pill the day before yesterday at 9 am': '2026-12-20 09:00', 'took the pill last Friday at 8 pm': '2026-12-18 20:00', 'took the pill at 8 pm on Friday': '2026-12-18 20:00', 'took the pill on Friday evening at 7:30': '2026-12-18 19:30', 'took the pill Tuesday at 9': '09:00', 'took the pill last Tuesday at 9 am': '2026-12-15 09:00', 'took the pill on Friday': '2026-12-18 12:00', 'took the pill yesterday evening': '2026-12-21 20:00' }],
  [TUE, 'Fed the baby and changed him', { 'fed the baby at 8 and changed him': '08:00' }],
]));
test('Last Time: a time said in Chinese is the time that is noted, under the plain name', () => timesHeard([
  [TUE, '喂了宝宝', { '二十分钟前喂了宝宝': '16:40', '两小时十分钟前喂了宝宝': '14:50', '1小时20分钟前喂了宝宝': '15:40', '1 小时 20 分钟前喂了宝宝': '15:40', '一个小时零五分钟前喂了宝宝': '15:55', '一个半小时前喂了宝宝': '15:30', '半小时前喂了宝宝': '16:30', '半个小时以前喂了宝宝': '16:30', '半个钟头前喂了宝宝': '16:30', '一刻钟前喂了宝宝': '16:45', '三刻钟前喂了宝宝': '16:15', '大概一个小时之前喂了宝宝': '16:00', '喂了宝宝，二十分钟前': '16:40', '廿分钟前喂了宝宝': '16:40', '一百二十分钟前喂了宝宝': '15:00' }],
  [TUE, '吃了药', {
    '四十五分钟前吃了药': '16:15', '八点二十分吃了药': '08:20', '早上八点四十五分吃了药': '08:45', '昨天二十一点吃了药': '2026-12-21 21:00', '八点零五分吃了药': '08:05', '八点〇五分吃了药': '08:05', '八点零五吃了药': '08:05', '八点五分吃了药': '08:05', '八点二十吃了药': '08:20', '八点二十五吃了药': '08:25', '八点二〇吃了药': '08:20', '八点半吃了药': '08:30', '八点一刻吃了药': '08:15', '八点三刻吃了药': '08:45', '差五分九点吃了药': '08:55', '九点差五分吃了药': '08:55', '差一刻九点吃了药': '08:45', '八点过五分吃了药': '08:05', '八点钟吃了药': '08:00', '八点整吃了药': '08:00', '八点左右吃了药': '08:00', '在八点吃了药': '08:00', '八点的时候吃了药': '08:00', '早八点吃了药': '08:00', '十点十分吃了药': '10:10', '十一点吃了药': '11:00', '十二点吃了药': '12:00', '两点吃了药': '14:00', '下午两点吃了药': '14:00', '下午三点二十吃了药': '15:20', '中午十二点半吃了药': '12:30', '中午一点吃了药': '13:00', '中午吃了药': '12:00', '今天中午吃了药': '12:00', '凌晨两点吃了药': '02:00', '零点十分吃了药': '00:10', '一点吃了药': '13:00', '今天早上八点吃了药': '08:00', '今早八点吃了药': '08:00', '8点20吃了药': '08:20', '8点20分吃了药': '08:20', '8:20吃了药': '08:20', '8：20吃了药': '08:20', '20:15吃了药': '2026-12-21 20:15',
    '晚上八点吃了药': '2026-12-21 20:00', '昨晚十一点吃了药': '2026-12-21 23:00', '昨晚十二点吃了药': '00:00', '昨晚一点吃了药': '01:00', '昨天晚上九点半吃了药': '2026-12-21 21:30', '昨天我八点二十吃了药': '2026-12-21 20:20', '前天早上八点吃了药': '2026-12-20 08:00', '前天晚上吃了药': '2026-12-20 20:00', '大前天早上八点吃了药': '2026-12-19 08:00', '上周五吃了药': '2026-12-18 12:00', '上周五晚上八点吃了药': '2026-12-18 20:00', '上上周五早上吃了药': '2026-12-11 08:00', '两天前晚上八点吃了药': '2026-12-20 20:00', '昨天早上吃了药': '2026-12-21 08:00', '三天前吃了药': '2026-12-19 17:00', '一个月前吃了药': '2026-11-22 17:00', '两个礼拜前吃了药': '2026-12-08 17:00' }],
  [TUE, '浇了花', { '二十五天前浇了花': '2026-11-27 17:00' }],
  [TUE, '餵了寶寶', { '二十分鐘前餵了寶寶': '16:40', '兩個小時又十分鐘前餵了寶寶': '14:50', '一個半小時前餵了寶寶': '15:30', '半個鐘頭前餵了寶寶': '16:30', '我兩點四十五分餵了寶寶': '14:45', '早上八點一刻餵了寶寶': '08:15', '昨晚十點半餵了寶寶': '2026-12-21 22:30', '上禮拜五晚上八點餵了寶寶': '2026-12-18 20:00', '上個星期五餵了寶寶': '2026-12-18 12:00', '八點的時候餵了寶寶': '08:00' }],
]));
test('Last Time: every minute from 1 to 59, in words of both languages', () => {
  const ONES = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty'.split(' '), HAN = '一二三四五六七八九', now = moment(TUE);
  const en = (n) => (n < 20 ? ONES[n - 1] : `${TENS[Math.floor(n / 10) - 2]}${n % 10 ? ` ${ONES[n % 10 - 1]}` : ''}`), zh = (n) => `${n < 10 ? '' : n < 20 ? '十' : `${HAN[Math.floor(n / 10) - 1]}十`}${n % 10 ? HAN[n % 10 - 1] : ''}`, wrong = [];
  for (let n = 1; n < 60; n += 1) {
    const before = stamp(+now - n * 60000), past = stamp(moment(`2026-12-22 08:${n}`)), to = stamp(+moment('2026-12-22 09:00') - n * 60000);
    for (const [said, want] of [[`took the pill ${en(n)} minutes ago`, before], [`took the pill at ${en(n)} past eight`, past], [`took the pill at ${en(n)} to nine`, to], [`took the pill at eight ${n < 10 ? 'oh ' : ''}${en(n)}`, past], [`took the pill at 8:${String(n).padStart(2, '0')}`, past]]) { const got = heardAs(said, now); if (got !== `Took the pill | ${want}`) wrong.push(`${said} -> ${got}`); }
    for (const [said, want] of [[`${zh(n)}分钟前吃了药`, before], [`${zh(n).replace(/^二$/, '两')}分鐘前吃了药`, before], [`八点${zh(n)}分吃了药`, past], [`八點${n < 10 ? '零' : ''}${zh(n)}吃了药`, past], [`${n}分钟前吃了药`, before]]) { const got = heardAs(said, now); if (got !== `吃了药 | ${want}`) wrong.push(`${said} -> ${got}`); }
  }
  assert.deepEqual(wrong, []);
});
test('Last Time: around midnight, at the turn of the year and in February, a time is never in the future', () => {
  timesHeard([
    ['2026-12-22 00:05', 'Took the pill', { 'took the pill at 11 pm': '2026-12-21 23:00', 'took the pill at eleven': '2026-12-21 23:00', 'took the pill at midnight': '00:00', 'took the pill ten minutes ago': '2026-12-21 23:55', 'took the pill tonight at 8': '2026-12-21 20:00', 'took the pill last night at 11': '2026-12-21 23:00', 'took the pill last night at 12': '00:00', 'took the pill at noon': '2026-12-21 12:00', 'took the pill at five to twelve': '2026-12-21 23:55' }],
    ['2026-12-22 00:10', '吃了药', { '晚上十一点吃了药': '2026-12-21 23:00', '今晚八点吃了药': '2026-12-21 20:00', '零点吃了药': '00:00', '昨晚十二点吃了药': '00:00', '十一点五十吃了药': '2026-12-21 23:50', '二十分钟前吃了药': '2026-12-21 23:50' }],
    ['2026-12-22 23:55', 'Took the pill', { 'took the pill at 11 pm': '23:00', 'took the pill at midnight': '00:00', 'took the pill tonight at 8': '20:00', 'took the pill at ten to twelve': '23:50', 'took the pill at five past twelve': '12:05' }],
    ['2026-12-22 23:55', '吃了药', { '今晚八点吃了药': '20:00', '晚上十一点半吃了药': '23:30', '昨晚一点吃了药': '01:00' }],
    ['2027-01-01 00:20', 'Took the pill', { 'took the pill at 11 pm': '2026-12-31 23:00', 'took the pill an hour ago': '2026-12-31 23:20', 'took the pill yesterday morning': '2026-12-31 08:00', 'took the pill a year ago': '2026-01-01 00:20' }],
    ['2027-03-31 12:00', 'Changed the filter', { 'changed the filter a month ago': '2027-02-28 12:00' }], ['2028-03-01 09:00', '换了滤芯', { '昨天早上八点换了滤芯': '2028-02-29 08:00', '一天前换了滤芯': '2028-02-29 09:00' }], ['2028-03-31 09:00', '换了滤芯', { '一个月前换了滤芯': '2028-02-29 09:00' }],
    ['2026-12-25 17:00', 'Changed the sheets', { 'changed the sheets last Friday': '2026-12-18 12:00', 'changed the sheets on Friday at 9 am': '09:00', 'changed the sheets last Friday at 9 am': '2026-12-18 09:00' }], ['2026-12-25 17:00', '换了床单', { '上周五换了床单': '2026-12-18 12:00', '周五早上九点换了床单': '09:00' }], ['2026-12-26 17:00', '换了床单', { '上周五换了床单': '2026-12-18 12:00', '周五换了床单': '2026-12-25 12:00' }],
    [TUE, '', { 'took the pill today at 9 pm': '?', 'took the pill this morning at 11 pm': '?', '今天晚上九点吃了药': '?', '这周五早上吃了药': '?' }],
  ]);
  for (const hour of [0, 3, 8, 12, 17, 23]) for (let h = 0; h < 25; h += 1) for (const said of [`took it at ${h}:30`, `took it today at ${h}`, `took it last night at ${h}`, `昨晚${h}点吃了药`, `今天${h}点半吃了药`, `${h}点吃了药`]) { const now = +new Date(2027, 0, 1, hour, 5); assert.ok(lastTime.understand(said, now).time <= now, `${hour}:05 ${said}`); }
});
test('Last Time: a number that is no time leaves the name as it is, and it is asked about now', () => timesHeard([
  'Took 2 pills', 'Drank it at one go', 'Did it at one time', 'Ate one apple', 'Read about 8 pages', 'Won 3 to 2', 'Ran 5 miles', 'Ran a mile in 8:20', 'Moved the clock back', "Read today's paper", 'Took vitamin B12', 'Slept eight hours', 'Fed the twins', 'Read the Sunday paper', 'Watched 24', 'Took the 8 pm pill',
  '吃了二十片药', '买了三斤苹果', '喝了一点水', '跑了三点五公里', '提了三点建议', '喝了下午茶', '吃了中午饭', '吃了早饭', '锁了前门', '看了周报', '吃了早上的药', '做了十个俯卧撑', '喝了半杯水', '吃了八点的药', '吃了十分之一',
].map((name) => [TUE, name, { [name]: 'now' }])));
test('Last Time: a time that is not clear is asked about, and never taken as now', () => timesHeard([[TUE, '', Object.fromEntries([
  'took the pill a few minutes ago', 'took the pill a couple of hours ago', 'took the pill this morning', 'took the pill last night', 'took the pill yesterday', 'took the pill tonight', 'took the pill at night', 'took the pill in the morning', 'took the pill after eight', 'took the pill before 9', 'took the pill between 8 and 9', 'took the pill at 7 or 8', 'took the pill at 25:10', 'took the pill at eight seventy', 'took the pill at lunchtime', 'took the pill last month', 'took the pill on 3 December', 'took the pill on December 3rd', 'took the pill on the 3rd', 'took the pill two hours before dinner', 'took the pill 1 hour 20 ago', 'took the pill at ten five', 'took the pill 99999999 weeks ago', 'slept from 10 pm to 6 am',
  '几分钟前吃了药', '十几分钟前吃了药', '二十多分钟前吃了药', '两三个小时前吃了药', '半个多小时前吃了药', '前几天吃了药', '前两天吃了药', '今早吃了药', '昨晚吃了药', '前天吃了药', '晚上吃了药', '下午吃了药', '上个月换了滤芯', '去年换了滤芯', '八点多吃了药', '快八点吃了药', '八点以后吃了药', '八点前吃了药', '二十五点吃了药', '十二月三号吃了药', '12月3日吃了药', '半夜吃了药', '早些时候吃了药', '九千九百九十九年前吃了药', '這個週末換了床單',
].map((said) => [said, '?']))]]));
test('Last Time: what is on the list is found again, also when its name holds a time or an old gap', async () => {
  const times = Array.from({ length: 12 }, (_, i) => +moment(TUE) - (i + 1) * 86400000), kept = (...names) => ({ things: names.map((name) => ({ name, times: [...times] })) });
  for (const [name, said, shown] of [['喂了宝宝', '二十分钟前喂了宝宝', /今天 16:40做的吗/], ['餵了寶寶', '八點二十分餵了寶寶', /今天 8:20做的吗/], ['给宝宝 喂了奶', '给宝宝八点二十喂了奶', /今天 8:20做的吗/], ['Fed the baby', 'fed the baby 2 hours and 10 minutes ago', /today 14:50\?/], ['Took the pill at night', 'took the pill at night', /do it now\?/], ['Took the pill at noon', 'I took the pill at noon', /today 12:00\?/]]) {
    const a = open('last-time', { lang: /[a-z]/i.test(said) ? 'en' : 'zh', kept: kept(name), says: [said] }); await a.start(); await a.down(); await a.tap(); assert.match(a.text, shown, said); await a.tap(); assert.deepEqual(a.kept.things.map((t) => [t.name, t.times.length]), [[name, 13]], said);
  }
  const both = open('last-time', { kept: kept('Took the pill at noon', 'Took the pill'), says: ['took the pill at noon'] }); await both.start(); await both.many('down', 2); await both.tap(); await both.tap(); assert.deepEqual(both.kept.things.map((t) => t.times.length), [12, 13], 'the plain name first');
  const ask = open('last-time', { says: ['took the pill after eight'] }); await ask.start(); await ask.tap(); assert.match(ask.text, /When was that\?/); assert.equal(ask.kept.things, undefined);
});
test('Last Time and Promises where the clocks change', () => {
  for (const [place, days] of [['Europe/Berlin', [[2026, 2, 29], [2026, 9, 25]]], ['America/New_York', [[2026, 2, 8], [2026, 10, 1]]]]) {
    const back = clocksOf(place);
    try {
      const { understand } = open('last-time', { inside: ['understand'] }).inside, promise = open('promises', { inside: ['understand'] }).inside;
      for (const [y, m, d] of days) {
        const noon = new Date(y, m, d, 12), next = new Date(y, m, d + 1, 8), is = (said, now, want) => assert.equal(stamp(understand(said, +now).time), stamp(want), `${place} ${stamp(now)} ${said}`);
        for (const [said, long] of [['took it 11 hours ago', 11], ['十二小时前吃了药', 12], ['took it 10 hours and 30 minutes ago', 10.5]]) assert.equal(+noon - understand(said, +noon).time, long * 3600000, `${place} ${said}`);
        is('took it at 8', noon, new Date(y, m, d, 8)); is('took it yesterday at 9 pm', next, new Date(y, m, d, 21)); is('took it three days ago', next, new Date(y, m, d - 2, 8)); is('昨晚十一点吃了药', noon, new Date(y, m, d - 1, 23)); is('一周前吃了药', noon, new Date(y, m, d - 7, 12)); is('took it at midnight', noon, new Date(y, m, d));
        // the hour that comes twice: the newest one that is over. Said as the clock shows it, so it holds in any zone
        for (let now = +new Date(y, m, d); now < +noon; now += 15 * 60000) { const t = now - 10 * 60000, h = new Date(t); assert.equal(understand(`took it at ${String(h.getHours()).padStart(2, '0')}:${String(h.getMinutes()).padStart(2, '0')}`, now).time, t, `${place} ${stamp(now)}`); }
        const due = (said, now) => promise.understand(said, now).due; assert.equal(due('send it tomorrow', new Date(y, m, d - 1, 23, 55)), stamp(noon).slice(0, 10)); assert.equal(due('三天内交报告', new Date(y, m, d - 1, 0, 5)), stamp(new Date(y, m, d + 2)).slice(0, 10)); assert.equal(due('send it in one week', new Date(y, m, d - 3)), stamp(new Date(y, m, d + 4)).slice(0, 10));
      }
    } finally { back(); }
  }
});

// ---- Score
test('Score follows the rules of each game', () => {
  const { inside } = open('score', { inside: ['rally', 'tennis', 'RULES'] }), play = (s) => [...s].map(Number), { rally, tennis, RULES } = inside;
  const table = (s, first = 0) => rally(play(s), first, RULES.table);
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => table('0'.repeat(n)).serve), [0, 0, 1, 1, 0]);
  const tens = '01'.repeat(10); assert.deepEqual(['', '0', '01'].map((s) => table(tens + s).serve), [0, 1, 0]); assert.deepEqual(inBox(table(`${tens}00`).past), ['12-10']);
  assert.equal(table('0'.repeat(11)).serve, 1); assert.ok(table('0'.repeat(11)).ends); assert.ok(table('0'.repeat(33)).over);
  const decider = '0'.repeat(22) + '1'.repeat(22); assert.ok(table(`${decider}00000`).ends); assert.ok(!table(`${decider}000001`).ends);
  assert.ok(!table(`${decider}0000011111`).ends, 'ends change once in the last game');
  const badminton = (s) => rally(play(s), 0, RULES.badminton); assert.equal(badminton('1').serve, 1); assert.equal(badminton('01').right, false); assert.deepEqual(inBox(badminton(`${'01'.repeat(29)}1`).past), ['29-30']);
  const G = '0000', H = '1111', sixes = (G + H).repeat(6);
  assert.deepEqual(inBox(tennis(play(G), 0).g), [1, 0]); assert.equal(tennis(play(G), 0).serve, 1); assert.ok(tennis(play(G), 0).ends);
  assert.deepEqual(inBox(tennis(play(G.repeat(6)), 0).past), ['6-0']); assert.equal(tennis(play(sixes), 0).tie, true);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => tennis(play(sixes + '01'.repeat(3).slice(0, n)), 0).serve), [0, 1, 1, 0, 0, 1]); assert.ok(tennis(play(`${sixes}010101`), 0).ends);
  const tie = tennis(play(`${sixes}0000000`), 0); assert.deepEqual([inBox(tie.past), inBox(tie.sets), tie.serve], [['7-6'], [1, 0], 1]); assert.ok(tennis(play(G.repeat(12)), 0).over);
});
test('Score: one swipe that arrives twice counts once, closing loses nothing, undo asks first', async () => {
  const a = open('score'); await a.start(); await a.tap(); await a.down(); await a.many('up', 3); assert.match(a.text, /US {2}3 {2}: {2}0 {2}THEM[\s\S]*We serve/);
  const zh = open('score', { lang: 'zh' }); await zh.start(); assert.match(zh.text, /网球或板式网球/, 'padel has one name');
  await a.down(); assert.match(a.text, /3 {2}: {2}0/, 'too soon after the last'); await a.wait(0.1); await a.down(); assert.match(a.text, /3 {2}: {2}1/);
  const b = open('score', { kept: a.kept, at: new Date(a.now + 60000) }); await b.start(); assert.match(b.text, /3 {2}: {2}1/);
  await b.tap(); assert.match(b.text, /Take back the last point \(theirs\)/); await b.up(); assert.match(b.text, /3 {2}: {2}1/); await b.tap(); await b.tap(); assert.match(b.text, /3 {2}: {2}0/);
  await b.wait(0.1); await b.up(); await b.tap(); await b.down(); assert.match(b.text, /Throw this match away/); await b.up(); assert.match(b.text, /4 {2}: {2}0/); assert.equal(b.kept.match.points, '0000');
  const two = open('score'); await two.start(); await two.tap(); await two.up(); await two.up(); assert.match(two.text, /0 {2}: {2}0/, 'the swipe that chose who serves is no point');
  const late = open('score', { kept: a.kept, at: new Date(a.now + 5 * 3600000) }); await late.start(); assert.match(late.text, /Go on with this match/);
});

// ---- Mind Reader
test('Mind Reader is right every time', async () => {
  const { inside, start } = open('mind-reader', { inside: ['TRICKS', 'dateIn', 'thingsIn', 'numberIn'] }), now = new Date(2026, 11, 22); await start(); const day = (s) => { const d = inside.dateIn(s, now); return d && `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  for (const [said, is] of [['June 14th, 1988.', '1988-6-14'], ['the 14th of June 1988', '1988-6-14'], ["It's the twenty first of May nineteen ninety four", '1994-5-21'], ['14 June 88', '1988-6-14'], ['Maybe June 14, 1988', '1988-6-14'], ['Mary, 14 June 1988', '1988-6-14'], ["That's an easy one, June 14, 1988", '1988-6-14'], ['June fourteenth nineteen oh five', '1905-6-14'], ['06/14/1988', '1988-6-14'], ['14.6.1988', '1988-6-14'], ['6/7/1988', null], ['June twentieth nineteen ninety', '1990-6-20'], ['两千零四年六月四号', '2004-6-4'], ['六月十四号，一九八八年', '1988-6-14'], ['14 June 1988', '1988-6-14'], ['March 3rd, 2001.', '2001-3-3'], ['1st of March, 2001', '2001-3-1'], ['March 3rd two thousand and four', '2004-3-3'], ['1988年6月14日', '1988-6-14'], ['一九八八年十二月二十一日', '1988-12-21'], ['30 February 1990', null], ['June 14th', null], ['June 14, 2030', null], ['hello', null]]) assert.equal(day(said), is, said);
  assert.deepEqual(inBox(inside.thingsIn('One, lamp, two, shoes, a red umbrella and the cat.')), ['lamp', 'shoes', 'red umbrella', 'cat']);
  assert.deepEqual(inBox(inside.thingsIn('lamp shoe orange')), ['lamp', 'shoe', 'orange']); assert.equal(inside.thingsIn('Lamp Shoes Umbrella Orange Bicycle Piano Candle Spoon Window Cat').length, 10);
  for (let n = 10; n < 100; n += 1) assert.match(inside.TRICKS[2](`${n ** 3}`.replace(/\B(?=(\d{3})+$)/g, ','), now).body?.join() ?? '', new RegExp(`\\* ${n} \\*`));
  assert.ok(inside.TRICKS[2]('123,456', now).bad); for (const [heard, n] of [['470,552', 78], ['4752', 78], ['474,553', 78]]) assert.equal(inside.TRICKS[2](heard, now).hero, `${n}`, `${heard}: one digit misheard or left out`); for (const [said, n] of [['four seven four five five two', 474552], ['四十五。', 45], ['四七四五五二', 474552], ['四十七万四千五百五十二', 474552], ['four oh five two two four', 405224], ['45, no, 46', 46], ['47', 47]]) assert.equal(inside.numberIn(said), n, said);
  assert.deepEqual(inBox(inside.thingsIn('1. Lamp 2. Shoe 3. Orange')), ['Lamp', 'Shoe', 'Orange']); assert.deepEqual(inBox(inside.thingsIn('number one lamp number two shoe number three three oranges')), ['lamp', 'shoe', 'three oranges']);
  for (let n = 35; n < 100; n += 1) {
    const s = inside.TRICKS[3](`${n}.`, now).body.slice(0, 4).map((r) => r.split('  -  ').map(Number)), sum = (x) => x.reduce((p, q) => p + q, 0);
    assert.equal(new Set(s.flat()).size, 16);
    for (const line of [...s, ...[0, 1, 2, 3].map((c) => s.map((r) => r[c])), s.map((r, i) => r[i]), s.map((r, i) => r[3 - i]), [s[0][0], s[0][3], s[3][0], s[3][3]]]) assert.equal(sum(line), n);
  }
  const a = open('mind-reader', { says: ['14th of June 1988', '22 December 1990'] }); await a.start(); await a.tap(); await a.tap(); assert.match(a.text, /\*\*\* Tuesday \*\*\*[\s\S]*Turns 39 in 174 days/); await a.tap(); assert.match(a.text, /birthday today/);
});

// ---- Next Meeting
const T = (h, m = 0) => +new Date(2026, 11, 22, h, m), event = (title, start, end, where = '') => ({ title, start, end, allDay: false, day: '', time: '', until: '', where });
test('Next Meeting without a calendar says so at once, and shows nothing made up', async () => {
  for (const [lang, says, how, again] of [['en', /^No calendar connected yet/, /open Connectors in CanUEven/, /Still no calendar[^]*Tap: look again/], ['zh', /^还没有连接日历/, /打开 CanUEven 的“连接”，\s*添加你的日历/, /还是没有日历[^]*轻点：再看一次/]]) {
    const a = open('next-meeting', { lang }); await a.start(); assert.match(a.text, says); assert.match(a.text, how); await a.down(); assert.match(a.text, says); await a.tap(); assert.match(a.text, again); assert.deepEqual([a.hints.length, a.home, a.used.length], [0, null, 2]);
  }
  let there = false; const b = open('next-meeting', { use: async () => { if (!there) throw Object.assign(new Error('None.'), { code: 'not-connected' }); return { events: [event('Budget', T(18), T(19))] }; } });
  await b.start(); there = true; await b.tap(); assert.match(b.text, /In 1 h\nBudget/); assert.equal(b.home.text, 'Budget, 18:00'); there = false; await b.wait(6); assert.match(b.text, /No calendar connected/); assert.equal(b.home, null, 'and its line goes too');
});
test('Next Meeting counts down, says what is left, and brings back what was said', async () => {
  const events = [event('Budget (7)', T(17, 10), T(17, 40), 'Room 4'), event('Design review', T(17, 40), T(18, 30))], kept = {}, use = async () => ({ events, more: 0 });
  const a = open('next-meeting', { kept, use, says: ['Tom waits for legal.'] });
  await a.start(); assert.match(a.text, /In 10 min\nBudget \(7\)\n17:10 - 17:40, Room 4\nStraight after: Design review/);
  assert.match(a.text, /Tap: add a note {3}Swipe: next/); await a.wait(15); assert.match(a.text, /NOW {3}25 min left/); await a.wait(20); assert.match(a.text, /5 min left: who does what/);
  await a.tap(); assert.match(a.text, /^Budget \(7\), for next time\n"Tom waits for legal"\nTap: keep {3}Swipe: say it again/); assert.equal(kept.notes, undefined, 'nothing is kept before the yes'); await a.tap(); assert.match(a.text, /FOR NEXT TIME: "Tom waits for legal"/); await a.wait(5); assert.match(a.text, /Design review/);
  const next = open('next-meeting', { kept, use: async () => ({ events: [event('Budget (8)', T(17, 5), T(17, 30))] }), at: new Date(T(17)) }); assert.doesNotMatch(JSON.stringify(kept), /budget/i, 'nothing of the calendar is written down'); Object.values(kept.notes)[0][0].on = T(17) - 7 * 86400000; await next.start(); assert.match(next.text, /LAST TIME: "Tom waits for legal"/);
});
test('Next Meeting: free means free, whole days are named, and an old reading says so', async () => {
  let fail = false; const use = async () => { if (fail) throw Object.assign(new Error('No answer.'), { code: 'failed' }); return { events: [event('Standup', T(17, 5), T(17, 30)), event('Workshop', T(17, 15), T(19)), event('Dinner', T(20), T(21)), { ...event('Sam birthday', T(24), T(48)), allDay: true }] }; };
  const a = open('next-meeting', { use }); await a.start(); assert.match(a.text, /Standup[\s\S]*At the same time: Workshop\nThen free for 1 h/); fail = true; await a.wait(12); assert.match(a.text, /last read at 17:00/);
  const b = open('next-meeting', { use: async () => ({ events: [{ ...event('Sam birthday', T(24), T(48)), allDay: true }, event('Constructor', T(17, 5), T(18))] }) }); await b.start(); assert.match(b.text, /Constructor/); assert.doesNotMatch(b.text, /LAST TIME/); await b.wait(75); assert.match(b.text, /No meetings[\s\S]*All day, tomorrow: Sam birthday/);
  const far = 'Building 7, second floor, meeting room Lakeview', p = open('next-meeting', { use: async () => ({ events: [{ ...event('Budget', T(17, 25), T(17, 55)), where: far }, event('Review', T(18, 30), T(19))] }) }); await p.start();
  const place = p.screen.shapes.find((x) => x.text === far); assert.equal(place?.lines, 2, 'the whole place, on lines of its own'); assert.ok(p.text.replace(/\s+/g, ' ').includes(far), p.text); assert.match(p.screen.bottom, /^Tap: add a note /);
});
const asCalendar = (events) => async (tool, args, now) => eventsAnswer(events, args, { now });       // as a real one: it leaves out what was over by then
const said = (a) => Object.values(a.kept.notes ?? {}).map((l) => l.map((n) => n.text));
test('Next Meeting: with meetings back to back, the note goes to the one that has just ended, and the line below names it', async () => {
  const events = [event('Budget with Priya', T(10), T(10, 45)), event('Client call', T(10, 45), T(11, 30)), event('Design review', T(14), T(15))], use = asCalendar(events), kept = {};
  const a = open('next-meeting', { use, kept, at: new Date(T(10, 50)), says: ['Priya sends the plan', '', 'Priya sends the plan on Friday'] });
  await a.start(); assert.match(a.text, /Client call[^]*Tap: note on Budget with Priya {3}Swipe: next/, 'opened only after its end, too'); await a.tap(); await a.up(); assert.match(a.text, /"Priya sends the plan"/, 'nothing said again: the first words are still there'); await a.down(); assert.match(a.text, /plan on Friday"/); await a.tap();
  assert.match(a.text, /Budget with Priya\n[^]*FOR NEXT TIME: "Priya sends the plan on Friday"/, 'it is seen where it went'); await a.wait(0.1); assert.match(a.text, /Client call/); assert.doesNotMatch(a.text, /Friday/);
  await a.down(); assert.match(a.text, /Design review[^]*Tap: add a note/); await a.up(); assert.match(a.text, /Client call[^]*Tap: add a note/, 'swiped to: the tap is for the one shown'); await a.say('ask for the date'); await a.tap(); assert.match(a.text, /Client call[^]*FOR NEXT TIME: "ask for the date"/);
  await a.up(); assert.match(a.text, /Budget with Priya[^]*Tap: note on Budget/); await a.down(); const late = open('next-meeting', { use, kept, at: new Date(T(10, 56)) }); await late.start(); assert.match(late.text, /Client call[^]*Tap: add a note/, 'after ten minutes the tap is for the present one');
  assert.doesNotMatch(JSON.stringify(kept), /budget|client/i);
});
test('Next Meeting: of overlapping ones the last to end is asked about, and a long name is cut to fit', async () => {
  const long = 'WWW Quarterly planning workshop with everybody', use = asCalendar([event(long, T(9), T(10, 40)), event('Stand-up', T(10), T(10, 35)), event('Focus time', T(10, 30), T(12))]);
  for (const [lang, says] of [['en', /^Tap: note on WWW \S.*\.\.\. {3}Swipe: next$/], ['zh', /^轻点：给“WWW .*\.\.\.”记一句 {3}滑动：下一个$/]]) { const a = open('next-meeting', { use, lang, at: new Date(T(10, 43)) }); await a.start(); assert.match(a.text, /Focus time/); assert.match(a.screen.bottom, says); }
});
test('Next Meeting: a second note stays beside the first, a third lets the oldest go, "delete it" takes the newest after a yes, and a note of an earlier version still loads', async () => {
  const use = async () => ({ events: [event('Budget', T(17, 5), T(17, 30))] }), a = open('next-meeting', { use, says: ['one', 'two', 'three', 'Delete it.', 'delete it'] });
  await a.start(); for (const n of ['one', 'two', 'three']) { await a.tap(); assert.match(a.text, new RegExp(`"${n}"`)); await a.tap(); } assert.deepEqual(said(a), [['three', 'two']]); assert.match(a.text, /YOUR NOTE: "three"\n"two"/);
  await a.tap(); assert.match(a.hints.at(-1), /or "delete it"/); assert.match(a.text, /delete this note\?\n"three"\nTap: delete {3}Swipe: leave it/); await a.down(); assert.deepEqual(said(a), [['three', 'two']]); await a.tap(); await a.tap(); assert.deepEqual(said(a), [['two']]);
  const [key] = Object.keys(a.kept.notes), old = open('next-meeting', { use, kept: { notes: { [key]: { text: 'Tom waits', on: T(9), about: 'x' } } }, says: ['ask Tom'] }); await old.start(); assert.match(old.text, /LAST TIME: "Tom waits"/); await old.tap(); await old.tap(); assert.deepEqual(said(old), [['ask Tom', 'Tom waits']]);
  const none = open('next-meeting', { use, says: ['delete it'] }); await none.start(); await none.tap(); assert.match(none.text, /There is no note/); await none.down(); assert.match(none.text, /Budget/);
  for (const [lang, words] of [['en', ['Delete.', 'Remove it', 'delete the note', 'Delete this note!']], ['zh', ['删除', '删除它。', '把它删掉', '删掉这一句']], ['zh-Hant', ['刪除', '刪掉它']]]) for (const word of words) {
    const b = open('next-meeting', { lang, use, kept: { notes: { [key]: [{ text: 'Tom waits', on: T(9), about: 'x' }] } }, says: [word] }); await b.start(); await b.tap(); assert.match(b.text, /\?|？/, word); assert.match(b.text, /"Tom waits"/, word);
  }
  const line = open('next-meeting', { use, kept: a.kept, says: ['delete the old slides'] }); await line.start(); await line.tap(); assert.match(line.text, /"delete the old slides"\nTap: keep/, 'a note that only begins like it');
});
test('Next Meeting leaves the meetings of today on the first screen, each until it starts, and looks nothing up for it', async () => {
  const a = open('next-meeting', { hour12: true, use: asCalendar([event('Team lunch', T(16), T(18)), event('Coffee with Priya', T(18, 30), T(19)), event('A dinner with a name that is much too long for a line', T(20), T(21)), event('Dentist', T(33), T(34))]) });
  await a.start(); assert.equal(a.home.text, 'Coffee with Priya, 6:30 PM'); assert.equal(a.used.length, 1);
  assert.deepEqual(a.home.then.map((x) => x.until), [T(20)]); assert.match(a.home.then[0].text, /^A dinner with a name .*\.\.\., 8:00 PM$/);
  const none = open('next-meeting', { use: asCalendar([event('Dentist', T(33), T(34))]) }); await none.start(); assert.equal(none.home, null, 'only what is today');
});
test('Next Meeting on the first screen: not over plain Wi-Fi when that is ticked, and a made-up calendar says so', async () => {
  const at = Date.now(); if (new Date(at + 120000).getDate() !== new Date(at).getDate()) return;      // in the last two minutes of a day nothing of today is left
  for (const kind of ['calendar', 'example']) {
    let only = false; const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'next-')), stand = standInConnectors(); stand.connected[0].kind = kind; stand.find = stand.list;
    const connectors = { ...stand, call: async () => ({ data: { events: [{ title: 'Coffee', start: at + 90000, end: at + 200000, allDay: false, where: '' }] }, text: '' }), mayShow({ encrypted }) { if (only && !encrypted) throw Object.assign(new Error('only encrypted'), { code: 'not-encrypted' }); } };
    const ctx = { cfg: {}, script: async (t) => t, hears: async () => '', encrypted: true, mark: '' }, runner = makeRunner({ store: makeGlassStore(dir), connectors: () => connectors, limits: { saidMs: 20000 } });
    try {
      let { view } = await runner.open('next-meeting', { lang: 'en', ctx }); const till = async (ok) => { for (let i = 0; i < 400 && !ok(view); i += 1) { await new Promise((r) => { setTimeout(r, 25); }); view = await runner.look(view.id, -1, ctx); } assert.ok(ok(view), JSON.stringify(view.lines)); };
      await till((v) => v.asks); view = await runner.touch(view.id, { what: 'tap', n: view.n, seen: 5000 }, ctx); await till((v) => v.home);
      const { text } = await runner.home(ctx); if (kind === 'example') assert.match(text, /^Sample: Coffee, /); else assert.match(text, /^Coffee, \d/);
      only = true; assert.equal(await runner.home({ ...ctx, encrypted: false }), null); assert.match((await runner.home(ctx)).text, /Coffee/);
    } finally { runner.end(); fs.rmSync(dir, { recursive: true, force: true }); }
  }
});
test('Next Meeting: a no and an error are shown as a sentence, with a way to try again', async () => {
  let no = true; const a = open('next-meeting', { use: async () => { if (no) throw Object.assign(new Error('You said no.'), { code: 'said-no' }); return { events: [] }; } });
  await a.start(); assert.match(a.text, /You said no\.[\s\S]*Tap: look again/); no = false; await a.tap(); assert.match(a.text, /No meetings/);
});

// ---- Promises
test('Promises works out the day (this is a Tuesday)', () => {
  const now = new Date(2026, 11, 22, 17), { inside } = open('promises', { inside: ['understand'] });
  for (const [said, text, due] of [
    ["I'll send Priya the budget by Friday.", 'Send Priya the budget', '2026-12-25'], ['By Friday send Priya the budget', 'Send Priya the budget', '2026-12-25'], ['call the school tomorrow', 'Call the school', '2026-12-23'], ['Call mum tomorrow morning', 'Call mum (morning)', '2026-12-23'],
    ['I said I would book the room for next Tuesday', 'Book the room', '2026-12-29'], ['pay the bill in two weeks', 'Pay the bill', '2027-01-05'], ['finish the report by the end of the month', 'Finish the report', '2026-12-31'], ['send it on January 8th', 'Send it', '2027-01-08'], ['send it by the 8th of January', 'Send it', '2027-01-08'],
    ['book Sunday lunch', 'Book Sunday lunch', ''], ['water the plants', 'Water the plants', ''], ['ask Tom before Friday', 'Ask Tom', '2026-12-24'], ['send the slides next week', 'Send the slides', '2027-01-01'], ['send the slides Friday next week', 'Send the slides', '2027-01-01'], ['give Ana 3 books by Monday', 'Give Ana 3 books', '2026-12-28'],
    ["send Priya today's notes by Friday", "Send Priya today's notes", '2026-12-25'], ["Prepare for tomorrow's meeting", "Prepare for tomorrow's meeting", ''], ['send the March 15 report to Tom', 'Send the March 15 report to Tom', ''], ['send it by the 25th of next month', 'Send it', '2027-01-25'], ['send it by the end of next week', 'Send it', '2027-01-01'], ['send it by end of day', 'Send it', '2026-12-22'],
    ['turn the heating on', 'Turn the heating on', ''], ['visit mum this weekend', 'Visit mum', '2026-12-26'], ['renew the passport in three months', 'Renew the passport', '2027-03-22'], ['下周末去看妈妈', '去看妈妈', '2027-01-02'], ['下个月底交报告', '交报告', '2027-01-31'], ['下个月25号交报告', '交报告', '2027-01-25'], ['发本周日程给小李', '发本周日程给小李', ''], ['去3号楼拿钥匙', '去3号楼拿钥匙', ''], ['把明天的会议取消', '把明天的会议取消', ''],
    ['下周交报告', '交报告', '2027-01-01'], ['十二月二十五号交报告', '交报告', '2026-12-25'], ['明天请假', '请假', '2026-12-23'], ['周五请客', '请客', '2026-12-25'], ['要求退款', '要求退款', ''], ['在线付款', '在线付款', ''], ['周五前把预算发给小李', '把预算发给小李', '2026-12-25'], ['明天给学校打电话。', '给学校打电话', '2026-12-23'], ['下周三交报告', '交报告', '2026-12-30'], ['1月8号之前付账单', '付账单', '2027-01-08'], ['三天内回复老张', '回复老张', '2026-12-25'],
  ]) { const zh = open('promises', { lang: /[a-z]/i.test(said) ? 'en' : 'zh', inside: ['understand'] }); assert.deepEqual(inBox(zh.inside.understand(said, now)), { text, due }, said); }
  assert.equal(inside.understand('   ', now).text, '');
});
test('Promises: the days people say, on any day of the week and at the end of a month', () => {
  const all = { en: open('promises', { inside: ['understand'] }).inside, zh: open('promises', { lang: 'zh', inside: ['understand'] }).inside }, wrong = [];
  for (const [clockIs, text, said] of [
    ['2026-12-25 10:00', '发给他', { '这周五发给他': '2026-12-25', '本周五之前发给他': '2026-12-25', '周五发给他': '2027-01-01', '下周五发给他': '2027-01-01', '下下周五发给他': '2027-01-08' }], ['2026-12-25 10:00', '發給他', { '這週五發給他': '2026-12-25' }], ['2026-12-20 10:00', '发给他', { '这周日发给他': '2026-12-20', '下周日发给他': '2026-12-27' }], ['2026-12-25 10:00', 'Send it', { 'send it this Friday': '2026-12-25', 'send it on Friday': '2027-01-01' }],
    ['2026-12-22 10:00', '交报告', { '下下周一交报告': '2027-01-04', '下下個禮拜一交报告': '2027-01-04', '下下周交报告': '2027-01-08', '下下周末交报告': '2027-01-09', '下下个月底交报告': '2027-02-28', '下下个月五号交报告': '2027-02-05', '二十五天后交报告': '2027-01-16', '两个礼拜后交报告': '2027-01-05', '两星期内交报告': '2027-01-05', '一百天后交报告': '2027-04-01', '100天后交报告': '2027-04-01', '廿五号交报告': '2026-12-25', '半个月后交报告': '2027-01-06', '半年后交报告': '2027-06-22', '一年后交报告': '2027-12-22', '2027年1月8日交报告': '2027-01-08', '二月二十九日交报告': '2028-02-29', '大后天交报告': '2026-12-25' }],
    ['2026-01-31 10:00', '交报告', { '一个月后交报告': '2026-02-28', '一個月後交报告': '2026-02-28', '三个月内交报告': '2026-04-30', '下个月底交报告': '2026-02-28', '十三个月后交报告': '2027-02-28' }], ['2028-01-31 23:55', '交报告', { '一个月后交报告': '2028-02-29', '明天交报告': '2028-02-01' }], ['2027-12-31 23:55', '交报告', { '二月二十九号交报告': '2028-02-29', '明天交报告': '2028-01-01', '1月8号交报告': '2028-01-08' }], ['2028-02-29 00:05', '交报告', { '今天交报告': '2028-02-29', '一年后交报告': '2029-02-28', '月底交报告': '2028-02-29' }],
    ['2026-01-31 10:00', 'Send it', { 'send it in one month': '2026-02-28', 'send it in twenty days': '2026-02-20', 'send it in twenty-five days': '2026-02-25', 'send it within fifteen days': '2026-02-15', 'send it in 100 days': '2026-05-11', 'send it in a year': '2027-01-31', 'send it on February 29': '2028-02-29', 'send it by 8 January 2027': '2027-01-08', 'send it on January 8th, 2027': '2027-01-08', "send it in two weeks' time": '2026-02-14' }],
    ['2026-12-22 10:00', '买5号电池', { '买5号电池': '' }], ['2026-12-22 10:00', '两三天内交报告', { '两三天内交报告': '' }], ['2026-12-22 10:00', '买二十斤苹果', { '买二十斤苹果': '' }], ['2026-12-22 10:00', '十几天后交报告', { '十几天后交报告': '' }],
  ]) for (const [words, due] of Object.entries(said)) { const got = all[/[a-z]/i.test(words) ? 'en' : 'zh'].understand(words, moment(clockIs)); if (got.text !== text || got.due !== due) wrong.push(`${clockIs} ${words} -> ${got.text} ${got.due}, not ${text} ${due}`); }
  assert.deepEqual(wrong, []);
});
test('Promises: a week from a day is that day a week later', () => {
  const now = +new Date(2026, 11, 23, 15, 0), heard = (s) => inBox(open('promises', { inside: ['understand'] }).inside.understand(s, new Date(now)));
  for (const [said, due] of [['send the report a week from Friday', '2027-01-01'], ['send the report a week from today', '2026-12-30'], ['send the report a week tomorrow', '2026-12-31'], ['send the report a week on Monday', '2027-01-04'], ['send the report two weeks from today', '2027-01-06']]) assert.deepEqual(heard(said), { text: 'Send the report', due }, said);
});
test('Promises: a day of the month that this month does not have is kept for the next one that does', () => {
  const { inside } = open('promises', { inside: ['understand'] });
  for (const [clockIs, said, due] of [['2027-04-10 10:00', 'send it by the 31st', '2027-05-31'], ['2027-01-31 10:00', 'send it on the 30th', '2027-03-30'], ['2027-02-10 10:00', 'send it by the 29th', '2027-03-29']]) assert.equal(inside.understand(said, moment(clockIs)).due, due, said);
});
const theirs = (...list) => ({ items: list.map(([text, due = '']) => ({ text, due })) });
test('Promises: one tap keeps it and shows it in the list, and from its menu it goes into the to-do list with its day', async () => {
  const a = open('promises', { says: ['send Priya the budget by Friday'], use: async () => ({ added: {} }) });
  await a.start(); await a.tap(); assert.match(a.text, /Send Priya the budget\nby Fri 25 Dec, in 3 days/); assert.equal(a.kept.items, undefined); await a.up(); assert.match(a.text, /Sat 26 Dec/); await a.down();
  await a.tap(); assert.equal(a.kept.items.length, 1); assert.match(a.text, /> Send Priya the budget\n.*in 3 days\nNOTED/); assert.deepEqual(a.reminders.map((r) => [clock(r.when), r.text]), [['9:00', 'Today: Send Priya the budget']]);
  await a.wait(0.1); assert.doesNotMatch(a.text, /NOTED/, 'the stamp goes by itself');
  await a.tap(); assert.match(a.text, /^Send Priya the budget\n> Done\n   Another day\n   Into my to-do list\n   Delete it\n   Back/); await a.many('down', 2); await a.tap();
  assert.deepEqual(inBox(a.used), [{ connector: 'todos', tool: 'add_todo', args: { text: 'Send Priya the budget', due: '2026-12-25' } }]); assert.match(a.text, /ADDED/); await a.wait(0.1); assert.match(a.text, /in your to-dos/);
  await a.tap(); assert.doesNotMatch(a.text, /Into my/, 'not twice'); await a.tap(); assert.match(a.text, /Done\. Well kept/); assert.equal(a.kept.items.length, 0); assert.equal(a.reminders.length, 0); await a.down(); assert.equal(a.kept.items.length, 1); assert.match(a.text, /> Send Priya/);
  const b = open('promises', { kept: a.kept, at: new Date(2026, 11, 28, 9) }); await b.start(); await b.down(); assert.match(b.text, /3 days late/);
});
test('Promises: what is late or due today stands on the first screen, under the row for a new one', async () => {
  const late = ['Send Priya the budget', '2026-12-20'], older = ['Pay the bill', '2026-12-19'], today = ['Call the school', '2026-12-22'], far = ['Send the report', '2026-12-30'], none = ['Water the plants'];
  const first = async (list, lang = 'en') => { const a = open('promises', { lang, kept: theirs(...list) }); await a.start(); return a; };
  let a = await first([far, today, ['Book the room', '2026-12-22'], late, none]); assert.match(a.text, /> \+ Make a promise\n {3}Send Priya the budget\n {6}2 days late\n {3}\+2 today\nTap: talk {3}Down: open it/); assert.deepEqual(a.kept.items.at(-1).text, 'Water the plants');
  await a.down(); assert.match(a.text, /> Send Priya the budget/); await a.many('tap', 2); assert.doesNotMatch(JSON.stringify(a.kept.items), /Priya/, 'three touches, and it is done');
  a = await first([late, older, today]); assert.match(a.text, /Pay the bill\n {6}3 days late\n {3}\+1 late, \+1 today/);
  a = await first([late, far]); assert.match(a.text, /2 days late\nTap/); a = await first([['Call', '2026-12-21']]); assert.match(a.text, /1 day late/); a = await first([today, far]); assert.match(a.text, /Call the school\n {6}today\nTap: talk {3}Down: open it/);
  a = await first([far, none]); assert.match(a.text, /> Make a promise\n {3}Send the report\n {3}Water the plants\nTap: talk {3}Swipe: your promises/);
  a = await first([late, today, today], 'zh'); assert.match(a.text, /> \+ 许个承诺\n[^]*晚了2天\n {3}今天还有2个\n轻点：说话 {3}下滑：打开/);
  a.say('明天给妈妈打电话'); await new Promise(setImmediate); assert.match(a.text, /给妈妈打电话/, 'a tap there still makes a new one');
});
test('Promises: without a to-do list none is offered, and no way leads to a page about one', async () => {
  const a = open('promises', { says: ['call the school'] }), seen = []; const go = async (what) => { await a[what](); seen.push(a.text); };
  await a.start(); for (const what of ['tap', 'tap', 'tap', 'down', 'down', 'down', 'down', 'up', 'up', 'tap', 'down', 'tap', 'tap', 'down', 'tap', 'up', 'tap']) await go(what);
  assert.equal(a.kept.items.length, 1); assert.equal(a.used.length, 0); assert.match(seen[2], /> Done\n {3}Another day\n {3}Delete it\n {3}Back/); assert.doesNotMatch(seen.join('\n'), /to-do|Connectors/i);
  assert.doesNotMatch(codeOf('promises'), /Connectors/);
});

// ---- what someone who wore them for an evening stumbled over
test('The evening of the wearer: what was misunderstood is understood', async () => {
  const now = new Date(2026, 11, 22, 17), last = open('last-time', { inside: ['understand', 'meaning'] }).inside;
  for (const [a, b] of [['Gave the dog his tablet', 'Give the dog his tablet'], ['Took the pill', 'take the pill'], ['Fed the cat', 'feed the cat'], ['Had a shower', 'have a shower'], ['Made the bed', 'make the bed']]) assert.equal(last.meaning(a), last.meaning(b), a);
  for (const [said, name, days, hour] of [['I changed the sheets last Sunday', 'Changed the sheets', 2, 12], ['I changed the filter three weeks ago', 'Changed the filter', 21, 17], ['watered the plants on Saturday evening', 'Watered the plants', 3, 20], ['I called mum yesterday evening', 'Called mum', 1, 20], ['上周日换了床单', '换了床单', 2, 12], ['两周前换了滤芯', '换了滤芯', 14, 17]]) {
    const u = last.understand(said, +now), d = new Date(u.time); assert.equal(u.name, name, said); assert.deepEqual([new Date(2026, 11, 22 - days).toDateString(), hour], [d.toDateString(), d.getHours()], said);
  }
  const cook = (s) => { const x = open('ready-together', { inside: ['understand'] }).inside.understand(s, +now); return inBox(x.dishes).map((d) => `${d.name} ${d.min}`).join(', ') + (x.eat ? ` @${clock(x.eat)}` : ''); };
  assert.equal(cook('Roast beef two and a quarter hours, yorkshire puddings half an hour'), 'Roast beef 135, Yorkshire puddings 30');
  assert.equal(cook('Gravy a couple of minutes, sprouts 10 to 12 minutes'), 'Gravy 2, Sprouts 12');
  assert.equal(cook('Beef 90 minutes, then it has to rest for ten minutes'), 'Beef 100');
  assert.equal(open('ready-together', { inside: ['understand'] }).inside.understand('beans 8, dinner at one in the afternoon', +new Date(2026, 11, 22, 0, 46)).eat, +new Date(2026, 11, 22, 13));
  for (const [said, text, due] of [["I promised my mum I'd call her on Sunday", 'Call my mum', '2026-12-27'], ['I promised Tom that I will fix his bike', "Fix Tom's bike", ''], ['I promised Tom to send the report by Friday', 'Send the report (Tom)', '2026-12-25'], ['pay the rent on the first of January', 'Pay the rent', '2027-01-01'], ['send it by the fifteenth', 'Send it', '2027-01-15'], ['send the first draft', 'Send the first draft', ''], ['我答应妈妈周日给她打电话', '给妈妈打电话', '2026-12-27'], ['我答应给学校打电话', '给学校打电话', '']])
    assert.deepEqual(inBox(open('promises', { inside: ['understand'] }).inside.understand(said, now)), { text, due }, said);
  // a computer far from the city asked about; one in Shanghai is near enough to Sydney for clock times
  const zone = process.env.TZ; process.env.TZ = 'Europe/London';
  try {
    const far = open('look-up', { at: new Date(Date.UTC(2026, 11, 22, 1, 0)), says: ['Where can I see Jupiter from Sydney?'] }); await far.start(); await far.tap(); assert.match(far.text, /sets in \d+:\d\d h/); assert.doesNotMatch(far.text, /at \d/, 'the time of a computer elsewhere says nothing there'); assert.match(far.text, /Jupiter/);
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
});
test('Promises: one that is kept can still be moved and deleted, and what was deleted comes back', async () => {
  const a = open('promises', { says: ['send the budget by Friday'] }); await a.start(); await a.many('tap', 3);
  await a.down(); assert.match(a.text, /> Another day/); await a.tap(); await a.up(); await a.tap(); assert.equal(a.kept.items[0].due, '2026-12-26'); assert.equal(a.kept.items.length, 1); assert.match(a.text, /> Send the budget/); assert.deepEqual(a.reminders.map((r) => new Date(r.when).getDate()), [26]);
  const had = structuredClone(a.kept.items); await a.tap(); await a.many('up', 2); assert.match(a.text, /> Delete it/); await a.tap(); assert.equal(a.kept.items.length, 0); assert.equal(a.reminders.length, 0); assert.match(a.text, /^Deleted\nSend the budget\nTap: my list {3}Down: bring it back/);
  await a.down(); assert.deepEqual(a.kept.items, had); assert.equal(a.reminders.length, 1); assert.match(a.text, /> Send the budget/);
  await a.tap(); await a.up(); assert.match(a.text, /> Back/); await a.tap(); assert.match(a.text, /> Send the budget/); assert.deepEqual(a.kept.items, had);
});
test('Promises: one tap too many right after "Done" or "Deleted" does not take the way back away', async () => {
  for (const [ups, words] of [[0, /Done/], [2, /Deleted/]]) {
    const a = open('promises', { says: ['send the budget by Friday'] }); await a.start(); await a.tap(); await a.tap(); await a.wait(1); await a.tap(); await a.many('up', ups);
    await a.tap(); await a.tap(); assert.match(a.text, words); assert.match(a.text, /Down: /); await a.down(); assert.equal(a.kept.items.length, 1); assert.match(a.text, /> Send the budget/);
    await a.tap(); await a.many('up', ups); await a.tap(); await a.wait(1 / 60); await a.tap(); assert.doesNotMatch(a.text, /Down: (bring|not)/, 'a tap a second later goes on');
  }
});
test('Look Up: the lit side of the moon looks at the sun, on the map and in the view, north, south and at the equator', async () => {
  const moon = (shapes) => { const i = shapes.findIndex((s, k) => s.circle && s.fill === 2 && shapes[k + 1]?.group); return i < 0 ? null : Math.cos((shapes[i + 1].turn * Math.PI) / 180); };
  // on the map west is on the right. In the view the sun is left or right of the moon by the shorter way round
  for (const [city, when, map, view] of [['Singapore', Date.UTC(2026, 2, 25, 12), 1, -1], ['Sydney', Date.UTC(2026, 2, 25, 9), 1, -1], ['London', Date.UTC(2026, 2, 25, 20), 1, 1], ['Quito', Date.UTC(2026, 5, 22, 0), 1, 1]]) {
    const a = open('look-up', { at: new Date(when), kept: { city } }); await a.start();
    assert.ok(moon(a.screen.shapes) * map > 0, `${city}, map: ${moon(a.screen.shapes)}`);
    for (let i = 0; i < 9 && !/The Moon[\s\S]*lit/.test(a.text); i += 1) await a.down();
    assert.ok(moon(a.screen.shapes) * view > 0, `${city}, view: ${moon(a.screen.shapes)}`);
  }
});
test('Look Up: no stars are drawn while the sun is up', async () => {
  const count = async (at) => { const a = open('look-up', { at: new Date(at), kept: { city: 'Reykjavik' } }); await a.start(); return a.screen.shapes.length; };
  assert.ok(await count(Date.UTC(2026, 5, 22, 23)) < 25); assert.ok(await count(Date.UTC(2026, 11, 22, 22)) > 60);
});
test('a picture stays the same within a minute: each change is sent to the glasses by radio', async () => {
  const at = new Date(2026, 11, 22, 17, 0, 5), dinner = open('ready-together', { at, says: ['chicken 75, beans 8, eat at half past nine'] }); await dinner.start(); await dinner.tap();
  const meeting = open('next-meeting', { at, use: async () => ({ events: [{ title: 'Talk', start: +new Date(2026, 11, 22, 16, 30), end: +new Date(2026, 11, 22, 18, 0), where: '', allDay: false }] }) }); await meeting.start();
  for (const a of [dinner, meeting]) { const seen = new Set(); for (let i = 0; i < 40; i += 1) { await a.wait(1 / 60); seen.add(JSON.stringify(a.screen.shapes)); } assert.ok(seen.size <= 2, `${seen.size} pictures`); }
});
test('Ready Together: "already?" is no longer asked once the dish is due', async () => {
  const a = open('ready-together', { says: ['rice 20, fish 10, eat at 17:40'], at: new Date(2026, 11, 22, 17, 0) }); await a.start(); await a.tap(); await a.tap(); await a.tap(); assert.match(a.text, /already\?/);
  for (let i = 0; i < 30; i += 1) await a.wait(1); assert.match(a.text, /NOW/);
});
test('All of them open on a picture, and draw every screen', async () => {
  for (const id of IDS) for (const lang of ['en', 'zh']) { const a = open(id, { lang }); await a.start(); assert.ok(a.screen.shapes?.length > 3, id); assert.doesNotMatch(fs.readFileSync(new URL(`../glassapps/included/${id}/app.js`, import.meta.url), 'utf8').replace(/: g\.show\(\{ top, body, bottom \}\)/, ''), /g\.show/, `${id}: a screen of text only`); }
});

test('An app that heard nothing says so: no included app stays on the screen it had', async () => {
  const day = (h, title) => ({ title, start: +new Date(2026, 11, 22, h), end: +new Date(2026, 11, 22, h, 30), allDay: false, day: '2026-12-22', time: `${h}:00`, until: `${h}:30`, where: '' });
  const use = async (tool) => (tool === 'events' ? { events: [day(16, 'Design review'), day(18, 'Lunch with Sam')], more: 0 } : { todos: [] });
  const ways = ['tap', 'up', 'down'].flatMap((a) => [[a], ...['tap', 'up', 'down'].flatMap((b) => [[a, b], ...['tap', 'up', 'down'].map((c) => [a, b, c])])]), silent = [], spoken = new Set(), noExample = [];
  for (const id of IDS) for (const lang of ['en', 'zh']) for (const way of ways) {
    const a = open(id, { lang, use, hour12: true }); await a.start();
    for (const [i, touch] of way.entries()) {
      const before = a.text, asked = a.hints.length; await a[touch](); await a.wait(0);
      if (a.hints.length === asked || i < way.length - 1) continue;
      spoken.add(id); if (a.text === before && !asked) silent.push(`${id} ${lang}: ${way.join(', ')}`);
      if (!/["“「：:]/.test(a.hints.at(-1))) noExample.push(`${id} ${lang}: ${a.hints.at(-1)}`);
    }
  }
  assert.ok(spoken.size >= 7, [...spoken].join()); assert.deepEqual([...new Set(silent)], []); assert.deepEqual([...new Set(noExample)], [], 'each question comes with something to say');
});
test('What an app leaves for the first screen: until when, and nothing any more once it is over', async () => {
  const tree = open('focus-tree', { hour12: true }); await tree.start(); assert.equal(tree.home, null); await tree.tap();
  assert.equal(tree.home.text, 'until 5:25 PM'); assert.equal(+tree.home.until, +new Date(2026, 11, 22, 17, 25));
  await tree.wait(18); await tree.tap(); assert.deepEqual(tree.home, { text: 'Paused, 7 minutes left', until: null }); await tree.wait(10); await tree.tap(); assert.equal(tree.home.text, 'until 5:35 PM');
  await tree.wait(8); assert.equal(tree.home, null);
  const dinner = open('ready-together', { says: ['chicken 75, potatoes 40, beans 8, eat at half past six'] }); await dinner.start(); await dinner.tap(); assert.equal(dinner.home, null, 'not before it was started');
  assert.match(dinner.text, /now 17:00/); await dinner.tap(); assert.equal(dinner.home.text, 'eat at 18:30'); assert.ok(dinner.screen.shapes.some((s) => s.text === 'eat 18:30'), 'which time it is, is said');
  await dinner.up(); assert.equal(dinner.home.text, 'eat at 18:40');
});
test('Ready Together: nothing heard keeps the plan, and the next tap asks for the same thing', async () => {
  const a = open('ready-together', { says: ['chicken 75, potatoes 40', ''] }); await a.start(); await a.tap(); await a.many('up', 2); await a.tap(); assert.match(a.text, /did not hear anything\. Tap to try again/);
  await a.say('potatoes 45'); assert.match(a.text, /Potatoes  45 min/); assert.match(a.text, /Chicken  75 min/);
  await a.say(''); await a.down(); assert.match(a.text, /Chicken  75 min/); assert.doesNotMatch(a.text, /EXAMPLE/);
});
test('Promises: a no to the question adds nothing, and says only that', async () => {
  const a = open('promises', { says: ['call the school'], use: () => { throw Object.assign(new Error('You said no to that.'), { code: 'said-no' }); } }); await a.start(); await a.many('tap', 3); await a.many('down', 2); await a.tap();
  assert.match(a.text, /Nothing was added\./); assert.doesNotMatch(a.text, /said no/);
});

test('Last Time: what is not surely one time asks when it was', () => {
  const at = +new Date(2026, 11, 22, 17), last = open('last-time', { inside: ['understand'] }).inside, wrong = [];
  for (const said of ['10 to 15 minutes ago fed the baby', 'took the pill two or three hours ago', 'took the pill more than an hour ago', 'called the pharmacy at 911', 'took the pill at 101']) { const u = last.understand(said, at); if (u.time !== -1) wrong.push(`${said} -> ${u.name} ${clock(u.time)}`); }
  for (const [said, hour] of [['fed the baby at like eight', 8], ['fed the baby at approximately 3', 15], ['took the pill at 820 this morning', 8], ['took the pill at 1600', 16], ['walked the dog at 730', 7]]) { const u = last.understand(said, at); if (new Date(u.time).getHours() !== hour) wrong.push(`${said} -> ${u.name} ${u.time}`); }
  assert.deepEqual(wrong, []);
});
