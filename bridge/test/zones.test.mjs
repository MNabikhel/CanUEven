// The bands of day and night (features/sure/bands.mjs, glasses/zones.js): which sentences ask for them and which
// stay what they were, the clocks with their changes, and the screen with its swipes. Every moment here is fixed,
// and only rules that have not changed for many years are used: an older Node.js carries older ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sure, { workOut, withBands } from '../features/sure.mjs';
import { clocksOf } from '../features/sure/bands.mjs';
import { wall, fullHour, fairHours, nextFair, hourText } from '../glasses/zones.js';
import { makeTools } from '../glasses/index.js';
import { pieces } from '../glasses/display.js';
import { pixelsOf, LINES } from '../glasses/text.js';

const HOUR = 3600000, DAY = 24 * HOUR, at = (iso) => Date.parse(iso);
const NOW = at('2026-12-21T15:24:10Z');                                      // Monday, 16:24 in Berlin
const ask = async (text, { now = NOW, zone = 'Europe/Berlin' } = {}) => withBands(text, await workOut(text, { now, zone }), { now, zone });
const names = (got) => got.zones.places.map((p) => p.name || 'here');
const place = (zone, from = NOW - 3 * DAY, to = NOW + 9 * DAY) => ({ clocks: clocksOf(zone, from, to) });

test('the clocks hold every change in the time that can be reached', () => {
  const spring = clocksOf('Europe/London', at('2027-03-24T00:00:00Z'), at('2027-04-05T00:00:00Z'));
  assert.deepEqual(spring.slice(1), [[at('2027-03-28T01:00:00Z'), 60]]); assert.equal(spring[0][1], 0);
  const autumn = clocksOf('America/New_York', at('2027-11-03T11:00:00Z'), at('2027-11-15T11:00:00Z'));
  assert.deepEqual(autumn.map(([, m]) => m), [-240, -300]); assert.equal(autumn[1][0], at('2027-11-07T06:00:00Z'));
  assert.deepEqual(clocksOf('Asia/Tokyo', NOW, NOW + 30 * DAY), [[NOW, 540]]);
});

test('a swipe lands on a full hour, also over a change of the clocks', () => {
  const london = place('Europe/London', at('2027-03-24T00:00:00Z'), at('2027-04-05T00:00:00Z'));
  const on = fullHour(london, at('2027-03-28T00:30:00Z'));
  assert.equal(on, at('2027-03-28T01:00:00Z')); assert.equal(wall(london, on).min, 120, '1 am is followed by 2 am');
  assert.equal(fullHour(london, on, true), at('2027-03-28T00:00:00Z'));
  const nepal = place('Asia/Kathmandu');                                     // 5:45 ahead: its own full hours
  assert.equal(wall(nepal, fullHour(nepal, NOW)).min % 60, 0);
});

test('the hours that are fair everywhere are those from 8 in the morning to 9 in the evening on every clock', () => {
  const two = [place('Europe/Berlin'), place('Asia/Tokyo')];
  const [from, to] = nextFair(two, NOW)[0];
  assert.deepEqual([wall(two[0], from).min, wall(two[0], to).min, wall(two[1], to).min], [8 * 60, 13 * 60, 21 * 60]);
  assert.deepEqual(fairHours([place('Europe/London'), place('Asia/Tokyo'), place('America/Los_Angeles')], NOW, NOW + 3 * DAY), []);
  assert.equal(hourText(0, false, true), '12 am'); assert.equal(hourText(750, false), '12:30 pm'); assert.equal(hourText(960, true, true), '下午4点');
});

test('the time in a city brings the bands; the words stay those of the exact answer', async () => {
  for (const said of ['What time is it in Tokyo?', 'Can you tell me what time it is in Tokyo right now?', "What's the time in Tokyo, please?", 'Tokyo time']) {
    const got = await ask(said);
    assert.equal(got.text, '12:24 am in Tokyo, Japan\nTomorrow, Tuesday, 22 December 2026', said);
    assert.deepEqual(names(got), ['here', 'Tokyo'], said);
    assert.equal(got.zones.answer, got.text); assert.equal(got.zones.head, ''); assert.equal(got.zones.at, undefined);
    assert.equal(got.zones.now, NOW); assert.ok(got.zones.reach[0] < NOW - DAY && got.zones.reach[1] > NOW + 7 * DAY);
  }
  const zh = await ask('东京现在几点？');
  assert.match(zh.text, /东京/); assert.deepEqual(names(zh), ['here', '东京']);
});

test('several cities, three at most, and what is not shown is said', async () => {
  const two = await ask('What time is it in London and Tokyo?');
  assert.equal(two.text, 'Here: 4:24 pm, Mon\nLondon: 3:24 pm, Mon\nTokyo: 12:24 am, Tue'); assert.deepEqual(names(two), ['here', 'London', 'Tokyo']);
  const four = await ask('What time is it in London, New York, Tokyo and Paris?');
  assert.deepEqual(names(four), ['here', 'London', 'New York', 'Tokyo']);
  assert.match(four.text, /\nThree cities at most: left out Paris$/); assert.equal(four.zones.head, 'Three cities at most: left out Paris');
  assert.deepEqual(names(await ask('What time is it here and in Tokyo?')), ['here', 'Tokyo']);
  assert.deepEqual(names(await ask('东京和伦敦现在几点')), ['here', '东京', '伦敦']);
  assert.deepEqual(names(await ask('What time is it in Boston, Massachusetts and Tokyo?')), ['here', 'Boston', 'Tokyo']);
  const one = await ask('What time is it in Tokyo and Atlantis?');
  assert.deepEqual(names(one), ['here', 'Tokyo']); assert.match(one.text, /I do not know the clocks of Atlantis/);
});

test('a name that is not known, or that two places go by, is said and never replaced', async () => {
  for (const [said, want] of [
    ['What time is it in Atlantis?', 'I do not know the clocks of Atlantis'], ['What time is it in Paris, Texas?', 'I do not know the clocks of Paris, Texas'],
    ['What time is it in Springfield?', 'Springfield can be many places: say which'], ['What time is it in Georgia?', 'Georgia can be the country or the US state: say which'],
    ['When is it morning in San Jose?', 'San Jose can be in California or in Costa Rica: say which'], ['When can I call Washington?', 'Washington can be the city (Washington DC) or the US state: say which'],
    ['华盛顿现在几点', '华盛顿可以是首都华盛顿特区或华盛顿州，请说清楚'], ['火星那边现在几点', '我不知道火星的时间，请说一个大城市'],
  ]) { const got = await ask(said); assert.equal(got.text, want, said); assert.equal(got.zones, undefined, said); assert.equal(got.plain, true); }
  const two = await ask('What time is it in Paris, Texas and Tokyo?');
  assert.deepEqual(names(two), ['here', 'Tokyo'], 'not the Paris in France');
});

test('when is it morning there: the line stands where that morning begins', async () => {
  const got = await ask('When is it morning in New York?', { now: at('2026-12-21T21:30:00Z') });     // 4:30 pm there
  assert.equal(got.text, 'Morning in New York: 6 am to 12 pm\nHere: 12 pm to 6 pm, tomorrow');
  assert.equal(got.zones.at, at('2026-12-22T11:00:00Z'));
  const now = await ask('When is it morning in New York?');                                          // 10:24 am there
  assert.equal(now.text, 'It is morning in New York now: 10:24 am\nUntil 12 pm there, 6 pm here'); assert.equal(now.zones.at, undefined);
  assert.equal((await ask('When is it noon in Tokyo?')).text, 'Noon in Tokyo: 4 am here, tomorrow');
  assert.match((await ask('Can you tell me when it is night in Sydney?')).text, /^It is night in Sydney now: 2:24 am\n/);
  assert.equal((await ask('纽约什么时候是早上？', { now: at('2026-12-21T21:30:00Z') })).text, '纽约的早上：早上6点到中午12点\n这里：明天中午12点到晚上6点');
  // the night in which the clocks of London go forward: its morning begins at 6 by the new time
  assert.equal((await ask('When is it morning in London?', { now: at('2027-03-27T20:00:00Z'), zone: 'UTC' })).zones.at, at('2027-03-28T05:00:00Z'));
});

test('when to call: the hours that are fair here and there', async () => {
  const got = await ask('What is a good time to call Tokyo?');
  assert.equal(got.text, 'Call Tokyo: 8 am to 1 pm here, tomorrow\nThere: Tokyo 4 pm to 9 pm'); assert.equal(got.zones.at, at('2026-12-22T07:00:00Z'));
  assert.equal((await ask('When can I call someone in New York?')).text, 'Now is good to call New York\nUntil 9 pm here\nThere now: New York 10:24 am');
  assert.match((await ask('Is it a good time to call Tokyo now?')).text, /^Not now: Tokyo 12:24 am\nCall Tokyo: /);
  assert.match((await ask('When can I call London, Tokyo and Los Angeles?')).text, /^No hour suits you and London, Tokyo and Los Angeles\n/);
  assert.match((await ask('什么时候给东京打电话合适')).text, /^适合给东京打电话：这里明天早上8点到下午1点\n那边：东京下午4点到晚上9点$/);
  for (const said of ['When can I call Mum?', 'What is a good time to call the bank?', 'When should I call my sister back?', 'When can I call John?', '什么时候给妈妈打电话合适']) assert.equal(await ask(said), null, said);
});

test('an ordinary question stays one', async () => {
  const ordinary = ['Why is the sky blue?', 'What time is it in Spanish?', 'What time is it in Chinese?', 'When is Midnight in Paris?', 'When is morning sickness worst?', 'What time does the store open in Tokyo?', 'What time is the game in New York?',
    'How do I say good morning in Japanese?', 'When is it too late to call?', 'What time is it on the west bank?', 'When was the Night of the Long Knives in Germany?', 'What is the weather in Tokyo?', 'What time is it in the morning when the birds start?',
    '超市现在几点开门', '现在去几点的电影', '东京有什么好玩的', '他那边现在几点', '北京的早上有什么好吃的'];
  for (const said of ordinary) assert.equal(await ask(said), null, said);
  // said sentences of another part of CanUEven, when they are there: some are sums, which stay as they were
  const file = new URL('fixtures/talk.jsonl', import.meta.url), more = { now: NOW, zone: 'Europe/Berlin' };
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)).filter((l) => l.s === 'question')) {
    const hit = await workOut(line.say, more);
    assert.equal(await withBands(line.say, hit, more), hit, line.say);
  }
});

test('sure: the bands open only where a screen has tools, in the characters that are read, and after "and in Paris?"', async () => {
  const talk = [], ctx = { lang: 'en', zone: 'Europe/Berlin', mark: '', tools: true, script: async (t) => t, talk: () => talk, keepInTalk: (q, a) => talk.push({ role: 'user', content: q }, { role: 'assistant', content: a }) };
  const say = async (text, more = {}) => { const c = { ...ctx, ...more, text }, asked = await sure.match(text, c); return asked && sure.run(asked, c); };
  const first = await say('What time is it in Tokyo?');
  assert.equal(first.tool.kind, 'zones'); assert.match(first.reply, /in Tokyo, Japan\n[^]*\(worked out\)$/);
  assert.equal((await say('and in Paris?')).tool.places[1].name, 'Paris');
  assert.match((await say('and in Atlantis?')).reply, /^I do not know the clocks of Atlantis$/);
  assert.equal((await say('What time is it in Tokyo?', { tools: false })).tool, undefined);
  assert.equal((await say('What time is it?')).tool, undefined);
  const hant = await say('东京现在几点？', { lang: 'zh-Hant', script: async (t) => t.replace(/东/g, '東') });
  assert.equal(hant.tool.places[1].name, '東京'); assert.match(hant.tool.answer, /東京/);
  // the line that names what cannot be shown is in the same characters as the heading, or the picture gives way to text
  const marked = (await say('东京和亚特兰蒂斯现在几点？', { lang: 'zh-Hant', script: async (t) => `*${t}` })).tool;
  assert.ok(marked.must?.length && marked.must.every((l) => l.startsWith('*')), JSON.stringify([marked.head, marked.must]));
  sure.forget();
});

// ---- on the glasses (a stand-in canvas; nothing is painted here)
function worn(sent) {
  const pen = { font: '', measureText: (t) => ({ width: (pixelsOf(t) * parseFloat(pen.font.match(/([\d.]+)px/)[1])) / 17 }) };
  globalThis.document ??= { createElement: () => ({ getContext: () => pen }) };
  const it = { now: sent.now, text: '', scene: null };
  it.tools = makeTools({ draw: (text, full, picture, scene) => Object.assign(it, { text, scene: scene ?? null }), home: () => { it.scene = null; }, current: () => it.text, now: () => it.now });
  it.head = () => it.scene.texts[0].text;
  it.row = (i) => it.scene.texts[i + 1].text;
  it.shapes = () => it.scene.pictures[0].key;
  return it;
}
function fits(s, note) {
  assert.ok(s.texts.length <= 7, note); assert.ok(s.pictures.flatMap(pieces).length <= 4, `${note}: too many images`);
  for (const p of [...s.texts, ...s.pictures]) assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 576 && p.y + p.h <= 288, `${note}: ${JSON.stringify(p)}`);
  for (const t of s.texts) { const lines = t.text.split('\n'); assert.ok(lines.length * 27 <= t.h, note); for (const l of lines) assert.ok(pixelsOf(l) <= t.w, `${note}: "${l}" in ${t.w}`); }
  s.texts.forEach((a, i) => s.texts.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h - 2 <= b.y || b.y + b.h - 2 <= a.y, `${note}: ${JSON.stringify([a, b])}`)));
  assert.ok(JSON.parse(s.pictures[0].key).length <= 600, `${note}: more shapes than the painter takes`);
}

test('the screen: a band for each place, a swipe takes all of them an hour, and everything fits', async () => {
  for (const [said, n] of [['What time is it in Tokyo?', 2], ['What time is it in London and Tokyo?', 3], ['What time is it in London, New York, Buenos Aires and Paris?', 4], ['东京和伦敦现在几点', 3], ['什么时候给东京打电话合适', 2], ['When is it morning in Tokyo?', 2]]) {
    const got = await ask(said), lang = /\p{Script=Han}/u.test(said) ? 'zh' : 'en', g = worn(got.zones);
    assert.equal(g.tools.take({ ...got.zones, lang }), true);
    assert.equal(g.scene.texts.length, n + 2, said); fits(g.scene, said);
    for (let i = 0; i < 30; i++) { g.tools.down(); fits(g.scene, `${said}, later ${i}`); }
    for (let i = 0; i < 60; i++) { g.tools.up(); fits(g.scene, `${said}, earlier ${i}`); }
    assert.equal(g.tools.tap(), false, 'a tap is left to the page, to ask on');
    g.tools.close(); assert.equal(g.scene, null);
  }
  const got = await ask('What time is it in Tokyo?'), g = worn(got.zones);
  g.tools.take({ ...got.zones, lang: 'en' });
  assert.equal(g.row(0), 'Here\n4:24 pm Mon'); assert.equal(g.row(1), 'Tokyo\n12:24 am Tue'); assert.match(g.head(), /^Now +Good to call: 8 am to 1 pm$/);
  assert.match(g.text, /^12:24 am in Tokyo, Japan\nTomorrow, Tuesday, 22 December 2026\nHere: 4:24 pm Mon, day\nTokyo: 12:24 am Tue, night\n/);
  const shapes = g.shapes();
  g.tools.down(); assert.equal(g.row(0), 'Here\n5:00 pm Mon'); assert.equal(g.row(1), 'Tokyo\n1:00 am Tue'); assert.match(g.head(), /^In 36 min /); assert.notEqual(g.shapes(), shapes);
  g.tools.up(); assert.match(g.head(), /^Now /, 'back over now, the line is at now again');
  g.tools.up(); assert.equal(g.row(0), 'Here\n4:00 pm Mon'); assert.match(g.head(), /^24 min ago /);
});

test('more ways to ask are not left to the model', async () => {
  for (const [said, want] of [
    ['什么时候适合给东京打电话', ['here', '东京']], ['什麼時候適合給東京打電話？', ['here', '东京']], ['什么时候可以打给东京', ['here', '东京']],
    ['现在给伦敦打电话合适吗？', ['here', '伦敦']], ['Can I call Tokyo now?', ['here', 'Tokyo']], ['When is a good time to call Tokyo from here?', ['here', 'Tokyo']],
    ["What's the local time in Tokyo and Delhi?", ['here', 'Tokyo', 'Delhi']], ['What time is it in Tokyo and London today?', ['here', 'Tokyo', 'London']],
  ]) { const got = await ask(said); assert.ok(got?.zones, said); assert.deepEqual(names(got), want, said); }
  for (const said of ['Can I call Mum now?', 'Can I call you now?', '现在给妈妈打电话合适吗', '什么时候可以打给客服', 'Time in Range', 'The time in Lieu']) assert.equal(await ask(said), null, said);
});

test('a person or a firm "over there" is no city', async () => {
  for (const said of ['老板那边现在几点', '妈妈那边几点了', '公司那边现在几点', '我朋友那边现在几点', '客户那边现在几点了', '老家那边几点']) assert.equal(await ask(said), null, said);
});

test('every name that is not shown can be seen on the glasses', async () => {
  const got = await ask('What time is it in Tokyo, Atlantis and Narnia?');
  assert.equal(got.zones.head, 'Not shown: Atlantis, Narnia');
  const five = await ask('What time is it in Atlantis, London, New York, Tokyo and Paris?');
  assert.equal(five.zones.head, 'Not shown: Atlantis, Paris');
  assert.equal((await ask('东京、伦敦、纽约、巴黎和火星那边现在几点')).zones.head, '没有显示：火星、巴黎');
  assert.match((await ask('东京和亚特兰蒂斯现在几点')).text, /\n我不知道亚特兰蒂斯的时间，请说一个大城市$/);
  for (const said of ['去东京和伦敦几点', '东京和那个几点', '超市和公司现在几点']) assert.equal(await ask(said), null, said);
  assert.equal((await ask('When can we call the US?')).text, 'The US has several clocks: say a city');
});

test('words for glasses without pictures fit the screen, and say each place once', async () => {
  for (const said of ['What time is it in London and Tokyo?', 'What time is it in London, New York, Tokyo and Paris?', 'Is it a good time to call London, Tokyo and Los Angeles now?', 'When is a good time to call London, New York and Paris?', '纽约、伦敦、东京和巴黎现在几点']) {
    const got = await ask(said), lang = /\p{Script=Han}/u.test(said) ? 'zh' : 'en', g = worn(got.zones);
    g.tools.take({ ...got.zones, lang });
    const lines = g.text.split('\n');
    assert.ok(lines.length <= LINES, `${said}: ${lines.length} lines\n${g.text}`);
    if (/What time|现在几点/.test(said)) assert.equal(lines.filter((l) => /^(?:London|伦敦)/.test(l)).length, 1, g.text);
  }
});

test('a long answer is broken into lines, not cut off, on glasses without pictures', async () => {
  for (const [said, end, lang] of [['When can I call New York and San Francisco?', /San Francisco 8 am to 12 pm/, 'en'], ['什么时候给伦敦、纽约和旧金山打电话合适', /旧金山早上8点到中午12点/, 'zh']]) {
    const got = await ask(said), g = worn(got.zones);
    g.tools.take({ ...got.zones, lang });
    assert.match(g.text.replace(/\n/g, lang === 'en' ? ' ' : ''), end, g.text);
    assert.ok(g.text.split('\n').length <= LINES, g.text);
    for (const line of g.text.split('\n').slice(0, -1)) assert.ok(pixelsOf(line) <= 560, line);
  }
});

test('a screen about another moment goes on counting down to it', async () => {
  const got = await ask('What is a good time to call Tokyo?'), g = worn(got.zones);
  g.tools.take({ ...got.zones, lang: 'en' });
  const head = g.head();
  g.now += 2 * HOUR; g.tools.tick();
  assert.notEqual(g.head(), head, 'the time until then stood still');
  assert.match(g.text, /^Call Tokyo: /);
});

test('"it is morning there now, 10:24" is not left standing once it is later', async () => {
  const got = await ask('When is it morning in New York?'), g = worn(got.zones);
  g.tools.take({ ...got.zones, lang: 'en' });
  assert.match(g.head(), /^It is morning in New York now: 10:24 am/);
  g.now += 2 * HOUR; g.tools.tick();
  assert.doesNotMatch(g.head(), /10:24/);
});

test('one moon and one sun a day, also in the night the clocks are changed', async () => {
  for (const [zone, now] of [['America/New_York', '2027-11-06T22:00:00Z'], ['Europe/London', '2027-03-27T18:00:00Z']]) {
    const got = await ask('What time is it in Tokyo?', { now: at(now), zone }), g = worn(got.zones);
    g.tools.take({ ...got.zones, lang: 'en' });
    for (let i = 0; i < 6; i++) g.tools.down();
    const icons = JSON.parse(g.shapes()).filter((s) => s.icon === 'moon' && s.at[1] < 60);
    assert.equal(icons.length, 1, `${zone}: ${JSON.stringify(icons)}`);
  }
});
