// "GET day" (features/day.mjs): what the computer tells the first screen of the glasses about the saved reminders.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureRoute, featureFor } from '../features/index.mjs';
import { ownAnswer, besideCalendar } from '../features/day.mjs';
import connect from '../features/connect.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { together } from './fixtures/together.mjs';

const HOUR = 3600000, ask = (folder, more = {}) => featureRoute('phone', 'GET', 'day')({ folder, encrypted: true, ...more }, { query: new URLSearchParams(), body: null });
function folder(t, { on = true, encryptedOnly = false, items = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-day-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on, encryptedOnly, items: [] }));
  if (items) fs.writeFileSync(path.join(dir, 'reminders.json'), typeof items === 'string' ? items : JSON.stringify({ items }));
  return dir;
}
const item = (id, inHours, label = 'Call Sam') => ({ id, at: Date.now() + inHours * HOUR, label, lang: 'en' });

test('the reminders of today go to the first screen, those of other days and those that are over do not', async (t) => {
  const r = await ask(folder(t, { items: [item('a', -1), item('b', 2), item('c', 24 * 3)] }));
  assert.equal(r.pieces.length, 1); assert.deepEqual([r.pieces[0].kind, r.pieces[0].title], ['reminder', 'Call Sam']); assert.ok(Math.abs(r.pieces[0].start - Date.now() - 2 * HOUR) < 5000);
  assert.equal(r.pieces[0].from, 'reminders'); assert.deepEqual([r.calendars, r.missing], [[], []]); assert.ok(Math.abs(r.now - Date.now()) < 5000);
});

test('with notes off there are none, and one for encrypted connections only stays away from a page without one', async (t) => {
  assert.deepEqual((await ask(folder(t, { on: false, items: [item('a', 2)] }))).pieces, []);
  const dir = folder(t, { encryptedOnly: true, items: [item('a', 2)] });
  assert.deepEqual((await ask(dir, { encrypted: false })).pieces, []); assert.equal((await ask(dir)).pieces.length, 1);
});

test('the mark of the reminders changes with them and with the switches, is the same in both answers, and holds no word', async (t) => {
  const dir = folder(t, { items: [item('a', 2)] }), file = path.join(dir, 'reminders.json'), due = (more = {}) => featureRoute('phone', 'GET', 'reminders-due')({ folder: dir, encrypted: true, ...more }, { query: new URLSearchParams(), body: null });
  const both = async (more) => { const one = (await ask(dir, more)).mark, two = (await due(more)).mark; assert.equal(one, two); assert.ok(one); assert.doesNotMatch(one, /Sam/); return one; };
  const had = await both(); assert.equal(await both(), had, 'the same while nothing changes');
  fs.writeFileSync(file, JSON.stringify({ items: [item('a', 2), item('b', 3)] })); const more = await both(); assert.notEqual(more, had);
  fs.writeFileSync(file, JSON.stringify({ items: [item('a', 2), item('b', 4)] })); fs.utimesSync(file, 1, 1); const moved = await both(); assert.notEqual(moved, more, 'as many, but another time');
  fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on: true, encryptedOnly: true, items: [] })); assert.equal(await both(), moved); assert.notEqual(await both({ encrypted: false }), moved);
  fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on: false, encryptedOnly: false, items: [] })); assert.notEqual(await both(), moved);
  fs.rmSync(file); fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on: true, encryptedOnly: false, items: [] })); assert.notEqual(await both(), moved);
});

test('a damaged file is named as missing, without a word out of it, and nothing is written', async (t) => {
  const dir = folder(t, { items: '{"items": [ "Call Sam" ' }), before = fs.readdirSync(dir), r = await ask(dir);
  assert.deepEqual([r.pieces, r.missing], [[], ['reminders']]); assert.doesNotMatch(JSON.stringify(r), /Sam/); assert.deepEqual(fs.readdirSync(dir), before);
});

// ---- "What is next?" and "What do I have tomorrow?": one's own reminders and timers ----------------------------------------
const NOW = new Date(2026, 11, 29, 14, 0, 20).getTime(), at = (day, h, m = 0) => new Date(2026, 11, day, h, m).getTime(), left = (t) => Math.round((t - NOW) / 1000);
const said = (dir, more = {}) => ({ folder: dir, encrypted: true, tools: true, cfg: {}, lang: more.zh ? 'zh' : 'en', script: (t) => t, timers: [], ...more });
const SAVED = [{ id: 'a', at: at(30, 9), label: 'Call Sam' }, { id: 'b', at: at(29, 18), label: 'Bins' }];
const PAGE = [{ label: 'pills', seconds: 3600, left: left(at(29, 15)) - 1, at: true }, { label: 'rice', seconds: 1200, left: 600 }, { label: 'Bins', seconds: 9999, left: left(at(29, 18)), at: true }];

test('without a calendar the reminders of the glasses, the saved ones and the timers answer, in order of time and none twice', (t) => {
  const dir = folder(t, { items: SAVED }), ctx = said(dir, { timers: PAGE });
  assert.equal(ownAnswer(ctx, { do: 'day', when: 'today' }, NOW), 'Today, Tuesday 29 December\n14:10  Timer: rice\n15:00  pills\n18:00  Bins\nNo calendar is connected.');
  assert.equal(ownAnswer(ctx, { do: 'day', when: 'tonight' }, NOW), 'Today, Tuesday 29 December\n18:00  Bins\nNo calendar is connected.');
  assert.equal(ownAnswer(ctx, { do: 'day', when: 'tomorrow' }, NOW), 'Tomorrow, Wednesday 30 December\n9:00  Call Sam\nNo calendar is connected.');
  assert.match(ownAnswer(ctx, { do: 'day', when: 'this week' }, NOW), /^Today[^]*18:00 {2}Bins\n\nTomorrow, Wednesday 30 December\n9:00 {2}Call Sam\n/);
  assert.equal(ownAnswer(ctx, { do: 'next', when: '' }, NOW), 'Timer: rice\nin 10 min, 14:10\n\nAfter that:\n15:00 pills\nNo calendar is connected.');
  assert.equal(ownAnswer(said(dir), { do: 'next', when: '' }, NOW), 'Bins\nToday, Tuesday 29 December, 18:00\n\nAfter that:\nTomorrow, Wednesday 30 December, 9:00 Call Sam\nNo calendar is connected.');
  assert.equal(ownAnswer(said(dir, { zh: true, timers: PAGE }), { do: 'next', when: '' }, NOW), '计时：rice\n10 分钟后，14:10\n\n之后：\n15:00 pills\n还没有连接日历。');
  assert.match(ownAnswer(said(dir, { timers: [{ label: 'rice', seconds: 1200, left: 600, paused: true }] }), { do: 'day', when: 'today' }, NOW), /18:00 {2}Bins\npaused {2}Timer: rice\n/, 'one that is paused has no time');
});

test('beside a calendar, a phone in another time zone: its day can be another one, so the day is named', (t) => {
  const ctx = said(folder(t, { items: [{ id: 'a', at: Date.UTC(2026, 11, 31, 1), label: 'Call Sam' }] })), now = Date.UTC(2026, 11, 29, 20), here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const got = besideCalendar({ ...ctx, zone: here === 'Asia/Tokyo' ? 'America/New_York' : 'Asia/Tokyo' }, { do: 'day', when: 'tomorrow' }, now);
  assert.match(got, /^Your reminders, by your phone's clock:\nTomorrow, \w+ \d+ December\n\d+:00 {2}Call Sam$/);
});

test('with nothing there it is said plainly, and the computer does not claim to know what runs on the glasses', (t) => {
  const ctx = said(folder(t, { items: null })), desk = said(ctx.folder, { desk: true });
  assert.match(ownAnswer(ctx, { do: 'next', when: '' }, NOW), /^No reminder or timer is set\.\nSay "remind me at three to call Sam", or connect your calendar/);
  assert.match(ownAnswer(ctx, { do: 'day', when: 'tomorrow' }, NOW), /^No reminder or timer tomorrow, Wednesday 30 December\.\n/);
  assert.match(ownAnswer(said(ctx.folder, { zh: true }), { do: 'next', when: '' }, NOW), /^现在没有提醒，也没有计时。\n/);
  for (const who of [desk, said(ctx.folder, { tools: false })]) { const got = ownAnswer(who, { do: 'next', when: '' }, NOW); assert.match(got, /^This computer has no reminder\.\nWhat runs on your glasses is not seen here\./); assert.doesNotMatch(got, /timer/); }
});

test('the switches of the notes hold as in the list of reminders, and with timers off for the assistant none are read', (t) => {
  const off = said(folder(t, { on: false, items: SAVED })), shut = said(folder(t, { encryptedOnly: true, items: SAVED }), { encrypted: false });
  for (const [ctx, why] of [[off, /not shown, and do not ring/], [shut, /only over an encrypted connection/]]) for (const got of [ownAnswer(ctx, { do: 'day', when: 'tomorrow' }, NOW), ownAnswer(ctx, { do: 'next', when: '' }, NOW), besideCalendar(ctx, { do: 'day', when: 'tomorrow' }, NOW)]) { assert.match(got, why); assert.doesNotMatch(got, /Sam|No reminder/); }
  assert.match(ownAnswer({ ...shut, timers: PAGE }, { do: 'day', when: 'today' }, NOW), /15:00 {2}pills[^]*encrypted connection/, 'what runs on the glasses is theirs');
  assert.match(besideCalendar({ ...shut, encrypted: true }, { do: 'day', when: 'tomorrow' }, NOW), /Call Sam/);
  const broken = said(folder(t, { items: '{"items": [ "Call Sam" ' })); assert.match(ownAnswer(broken, { do: 'next', when: '' }, NOW), /^The file with your reminders cannot be read/);
  const none = said(folder(t, { items: SAVED })); fs.writeFileSync(path.join(none.folder, 'assistant.json'), JSON.stringify({ off: ['own:timers'] }));
  assert.equal(besideCalendar(none, { do: 'day', when: 'tomorrow' }, NOW), '');
});

test('who is asked: a question about the day or what is next, not one of something open, of a talk with the AI, or of the world', async (t) => {
  const dir = folder(t, { items: [item('a', 30)] }), who = async (text, more = {}) => { const got = await featureFor(text, said(dir, { text, typed: true, appsFolder: path.join(dir, 'apps'), zh: /[\u3400-\u9fff]/u.test(text), cfg: { workIq: false }, maker: { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], jobs: () => [], job: () => null, look() {}, passed() {}, news: () => ({ state: 'gone' }) }, ...more })), asked = got?.asked.asked ?? got?.asked; return Boolean(asked?.own); };
  for (const text of ['What is next?', "what's next", 'What do I have next?', 'What do I have today?', 'so what have I got tomorrow then', 'Can you tell me what I have tomorrow please?', '接下来有什么？', '接下來有什麼？']) assert.equal(await who(text), true, text);
  for (const text of ["what's next in the news", 'What is next for Europe?', 'what do I have to do to renew a passport', 'What do I have in common with a banana?', "I don't want to know what is next", 'any meetings tomorrow?', 'am I free tomorrow', '接下来三天天气怎么样', '我明天有会吗']) assert.equal(await who(text), false, text);
  for (const more of [{ about: { kind: 'steps', title: 'Pancakes', steps: ['Mix.', 'Cook.'], at: 1 } }, { about: { kind: 'app', app: 'a1', id: 'a1', name: 'Counter' } }, { about: { kind: 'list', title: '', at: 0, items: [] } }, { has: ['stage'] }, { last: { text: 'How do I bake bread?', answered: true } }, { cfg: { workIq: true } }]) assert.equal(await who('what is next?', more), false, JSON.stringify(more));
});

test('with a calendar the reminders of the day stand under it, and a question that names the calendar is answered as before', async (t) => {
  const dir = folder(t, { items: [] }), when = new Date(); when.setDate(when.getDate() + 1); when.setHours(9, 0, 0, 0);
  fs.writeFileSync(path.join(dir, 'reminders.json'), JSON.stringify({ items: [{ id: 'a', at: when.getTime(), label: 'Call Sam' }] }));
  await connectorsFor(dir).addExample();
  const say = async (text) => { const ctx = said(dir, { text, zh: /[\u3400-\u9fff]/u.test(text), cfg: { provider: { cloud: false, name: 'LM Studio' } } }); return (await connect.run(await connect.match(text, ctx), ctx)).reply; };
  assert.match(await say('What do I have tomorrow?'), /^Tomorrow, [^]*made up\.\n\nYour reminders:\n9:00 {2}Call Sam$/);
  assert.match(await say('and tomorrow?'), /Your reminders:\n9:00 {2}Call Sam$/);
  assert.match(await say('我明天有什么安排？'), /你的提醒：\n9:00 {2}Call Sam$/);
  for (const text of ['What is on my calendar tomorrow?', 'do I have any meetings tomorrow', 'am I free tomorrow', 'What is next?', '我明天有什么会议']) assert.doesNotMatch(await say(text), /Call Sam|reminder|提醒/, text);
});

test('with a calendar "what is next?" names one\'s own reminder that comes before the next appointment, and only then', async (t) => {
  const dir = folder(t, { items: [] }); await connectorsFor(dir).addExample();                 // its next one is never less than a minute away
  const say = async (text, timers) => { const ctx = said(dir, { text, timers, zh: /[\u3400-\u9fff]/u.test(text), cfg: { provider: { cloud: false, name: 'LM Studio' } } }); return (await connect.run(await connect.match(text, ctx), ctx)).reply; };
  const soon = { label: 'Bins', seconds: 60, left: 30, remind: true }, later = { ...soon, label: 'Late', left: 3 * 86400 }, rice = { label: 'rice', seconds: 60, left: 20 };
  assert.match(await say('What is next?', [soon, later, rice]), /^Your reminders:\n(?:Tomorrow, .+\n)?\d+:\d\d {2}Bins\n\n(?:Coffee with Priya|Call the plumber)\n/);
  assert.match(await say('What is next?', [soon, { ...soon, label: 'Pills', left: 40 }]), /Bins\nand 1 more\n\n/);
  assert.match(await say('接下来有什么？', [soon]), /^你的提醒：\n[^]*Bins\n\n/);
  for (const [text, timers] of [['What is next?', [later, rice]], ['When is my next meeting?', [soon]]]) assert.doesNotMatch(await say(text, timers), /reminder|Bins|Late|rice/, text);
});

test('in the chat on the computer "what\'s next?" after an answer of the AI is about that talk', async (t) => {
  const g = await together({ cloud: true }); t.after(() => g.close());
  const type = async (text) => { const r = await fetch(`${g.base}/k/${g.key}/chat/say`, { method: 'POST', headers: { 'Content-Type': 'application/json', origin: g.base, 'X-CanUEven': '1' }, body: JSON.stringify({ text, language: 'en', at: { screen: 'home' } }) }); return JSON.parse((await r.text()).trim().split('\n').at(-1)).line.text; };
  assert.match(await type("What's next?"), /^This computer has no reminder\./);
  await type('How do I bake bread?'); assert.equal(await type("What's next?"), 'An ordinary answer.');
});

test('"how about the day after?" is the day after the one that was shown, with a calendar and without', async (t) => {
  const g = await together(); t.after(() => g.close());
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false }); await g.say('remind me in two days at nine to call Sam'); await g.tap(); await g.pass(1);
  const days = [1, 2, 3].map((n) => { const d = new Date(); d.setDate(d.getDate() + n); return new RegExp(`${d.getDate()} ${d.toLocaleString('en', { month: 'long' })}`); });
  for (const own of [true, false]) {
    if (!own) await g.call('pc/connect-example', {});
    assert.match((await g.say('what do I have tomorrow?')).reply, days[0]);
    const next = (await g.say('how about the day after?')).reply; assert.match(next, days[1]); assert.match(next, /9:00 {2}Call Sam/);
    assert.match((await g.say('and the day after that?')).reply, days[2]);
    await g.say('Who wrote Hamlet?'); assert.equal((await g.say('and the day after?')).reply, 'An ordinary answer.', 'something else was asked in between');
  }
  assert.match((await g.say('我明天有什么事？')).reply, /明天/); assert.match((await g.say('那后一天呢？')).reply, /Call Sam/);
});

test('on the glasses, from the sentence to the display, and no model hears of a reminder', async (t) => {
  const g = await together({ cloud: true }); t.after(() => g.close());
  assert.match((await g.say('What is next?')).screen, /^No reminder or timer is set/);
  await g.call('pc/kept-switch', { on: true, encryptedOnly: false }); await g.say('remind me tomorrow at nine to call Sam'); await g.tap(); await g.pass(1);
  await g.say('set a rice timer for 40 minutes');
  assert.match((await g.say('What is next?')).reply, /^Timer: rice\nin (?:39|40) min, [^]*After that:\n[^]*9:00 Call Sam/);
  assert.match((await g.say('What do I have tomorrow?')).reply, /9:00 {2}Call Sam/); assert.match((await g.say('and tomorrow?')).reply, /9:00 {2}Call Sam/);
  assert.equal(g.sent.length, 0); await g.say('Who wrote Hamlet?'); assert.ok(g.sent.length); assert.ok(!g.sent.some((s) => /Sam|rice/.test(s.raw)));
});
