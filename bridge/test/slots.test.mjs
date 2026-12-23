// "When can we meet?": the free times between what is in the calendars (features/connect-slots.mjs),
// and the screen they are read out from (glasses/slots.js). The calendars are made up and every
// "now" is written down, with its own time zone: the clock of the computer that runs this does not count.
// The last check runs the file again on computers that stand elsewhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import feature, { calendarRequest } from '../features/connect.mjs';
import { slotsRequest, slotsAgain, slotsAnswer, slotsOver, wallClock } from '../features/connect-slots.mjs';
import { featureFor } from '../features/index.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { eventsAnswer } from '../connectors/events.mjs';
import slotsTool, { slotShapes } from '../glasses/slots.js';
import { linesThatFit } from '../glasses/paint.js';
import { LINES, LINE_WIDTH, PASS, pixelsOf, widthOf } from '../glasses/text.js';
import { fakeCalendar } from './fixtures/connect-servers.mjs';
import { cleanEnv } from './helpers.mjs';

const ELSEWHERE = process.env.SLOTS_ELSEWHERE === '1';       // this is the second run, on a computer in another zone
const MIN = 60000, HOUR = 60 * MIN, BERLIN = 'Europe/Berlin', NEW_YORK = 'America/New_York';
const ms = (text) => { const n = Date.parse(text); assert.ok(/(?:Z|[+-]\d\d:\d\d)$/.test(text) && !Number.isNaN(n), text); return n; };
/** 10:00 on a Monday in Berlin, where it is winter: the week of 11 to 17 January 2027. */
const NOW = ms('2027-01-11T10:00+01:00');
const at = (day, time) => ms(`2027-01-${day}T${time}+01:00`);
const PRIVATE = 'Geheimtreffen';                            // in the title of every meeting: it must turn up nowhere
let count = 0;
const meeting = (start, end) => ({ title: `${PRIVATE} ${++count}`, start, end, allDay: false, where: `${PRIVATE} street` });
/** On that day of January 2027 in Berlin. */
const busy = (day, from, to) => meeting(at(day, from), at(day, to));
/** A whole day is midnight to midnight on the computer's own clock, wherever the phone is. to: the day after the last one. */
const wholeDay = (title, from, to) => ({ title, start: new Date(`${from}T00:00`).getTime(), end: new Date(`${to}T00:00`).getTime(), allDay: true, where: '' });
const allWeek = (from, to, days = [11, 12, 13, 14, 15, 16, 17]) => days.map((d) => busy(d, from, to));

/** Stand-ins for the connectors. each: { name, events } or { name, fails: true }; more goes with the answer (old). */
function calendarsOf(each) {
  const asked = [];
  return { asked, find: (what) => (what === 'calendar' ? each.map((c, i) => ({ id: `c${i}`, name: c.name ?? 'Calendar', kind: c.kind ?? 'calendar' })) : []),
    async call(id, tool, args) {
      const c = each[Number(id.slice(1))]; asked.push({ id, tool, args });
      if (c.fails) throw Object.assign(new Error('It did not answer.'), { status: 502, code: 'unreachable' });
      return { data: { ...eventsAnswer(c.events, args), ...(c.old ? { old: c.old } : {}) } };
    } };
}
const ctxOf = ({ zh = false, zone = BERLIN, hour12 = !zh, ...more } = {}) => ({ zh, lang: zh ? 'zh' : 'en', zone, hour12, encrypted: true, script: async (t) => t, write() { throw new Error('the model was asked'); }, keepInTalk() { throw new Error('it became part of the conversation'); }, ...more });
/** A sentence, or a request, answered: { reply, tool }. What must hold for every answer is looked at here. */
async function ask(said, events = [], { now = NOW, each = null, ...more } = {}) {
  const asked = typeof said === 'string' ? slotsRequest(said) : said, zh = typeof said === 'string' && /[一-龥]/.test(said), ctx = ctxOf({ zh, ...more });
  assert.equal(asked?.do, 'slots', `not understood: ${said}`);
  const cals = calendarsOf(each ?? [{ events }]), got = await slotsAnswer(cals, asked, ctx, { now, slow: 'slow' });
  assert.ok(got.tool.kind === 'slots' && got.reply, said); assert.doesNotMatch(JSON.stringify(got), new RegExp(PRIVATE), 'a title of a meeting left the computer');
  const need = asked.minutes || (got.tool.slots.length ? got.tool.slots[0].at[1] - got.tool.slots[0].at[0] : 60), all = (each ?? [{ events }]).flatMap((c) => c.events ?? []).filter((e) => !e.allDay);
  assert.ok(got.tool.slots.length <= 9);
  got.starts = got.tool.slots.map((s) => startOf(s, ctx.zone));
  for (const [i, start] of got.starts.entries()) {
    const slot = got.tool.slots[i], name = `${said}: ${slot.day} ${slot.time}`;
    assert.ok(start >= now + 15 * MIN, `${name} is too soon`);
    if (!all.length || all.length < 100) for (const e of all) assert.ok(e.end <= e.start || e.end <= start || e.start >= start + need * MIN, `${name} is taken`);
    assert.ok(slot.at[0] >= slot.window[0] && slot.at[1] <= slot.window[1] && slot.at[1] - slot.at[0] === need, `${name} is outside the hours`);
    assert.ok(slot.busy.every(([a, b]) => a >= slot.window[0] && b <= slot.window[1] && b >= a), `${name}: a bar outside its day`);
  }
  const again = await slotsAnswer(calendarsOf(each ?? [{ events: [...events].reverse() }]), asked, ctx, { now, slow: 'slow' });
  assert.deepEqual(again.tool, got.tool, 'the same calendar and question give the same answer');
  return { ...got, cals };
}
/** When an offered time is, from the words that are read out ("Thursday 14 January") and its minute, by the clock of the zone. */
function startOf(slot, zone) {
  const en = slot.about.match(/(\d+) (January|February|March|April|May|June|July|August|September|October|November|December)/), zh = slot.about.match(/(\d+)月(\d+)日/);
  const month = en ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(en[2].slice(0, 3)) / 3 + 1 : Number(zh[1]), day = Number(en ? en[1] : zh[2]);
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const wall = Date.UTC(2027, month - 1, day, 0, slot.at[0]);
  for (let off = -14 * 60; off <= 14 * 60; off += 15) {
    const p = Object.fromEntries(f.formatToParts(wall - off * MIN).map((x) => [x.type, Number(x.value)]));
    if (p.month === month && p.day === day && p.hour * 60 + p.minute === slot.at[0]) return wall - off * MIN;
  }
  throw new Error(`no such time: ${slot.about}`);
}
/** "11 10:30": the day of the month and the time, in the order they are offered. */
const offered = ({ tool }) => tool.slots.map((s) => `${s.about.match(/月(\d+)日/)?.[1] ?? s.about.match(/\d+/)[0]} ${Math.floor(s.at[0] / 60)}:${String(s.at[0] % 60).padStart(2, '0')}`);
const onDays = (got) => [...new Set(offered(got).map((x) => x.split(' ')[0]))];

// ---- sentences ----------------------------------------------------------------------------------
const OURS = [                                                // [sentence, when, minutes (0: not said), part of the day]
  ['Find an hour this week', /^this week$/, 60, ''], ['When am I free tomorrow?', /^tomorrow$/, 0, ''], ['When do I have 30 minutes on Friday?', /friday$/, 30, ''], ['When can we meet next week?', /^next week$/, 0, ''],
  ['Shall we find an hour this week?', /^this week$/, 60, ''], ['Find half an hour tomorrow morning', /tomorrow/, 30, 'morning'], ['find me two hours next week', /^next week$/, 120, ''], ['Can you find an hour and a half this week', /^this week$/, 90, ''],
  ['When are we free on Friday afternoon?', /friday/, 0, 'afternoon'], ['When can we talk tomorrow', /^tomorrow$/, 0, ''], ['When do we have time next week?', /^next week$/, 0, ''], ['When will I be free this afternoon?', /afternoon/, 0, 'afternoon'],
  ['When am I free?', /^$/, 0, ''], ['When can we meet', /^$/, 0, ''], ['Find 20 minutes today', /^today$/, 20, ''], ['When am I free this weekend?', /weekend/, 0, ''], ['Find an hour tonight', /tonight/, 60, 'evening'],
  ['Hey, when am I free next Tuesday?', /next tuesday/, 0, ''], ['When do I have an hour in the next three days', /next three days/, 60, ''], ['Find a quarter of an hour today', /^today$/, 15, ''], ['When could we meet the day after tomorrow?', /day after tomorrow/, 0, ''], ['When am I available on December 24th?', /december 24th/, 0, ''],
  ['Find five minutes today', /^today$/, 15, ''], ['Find six hours next week', /^next week$/, 240, ''],         // no shorter than 15 minutes, no longer than four hours
  ['这周哪里能空出一小时？', /^这周$/, 60, ''], ['我明天什么时候有空？', /^明天$/, 0, ''], ['我们下周什么时候可以见面', /^下周$/, 0, ''], ['我周五下午什么时候有半小时？', /周五/, 30, 'afternoon'], ['帮我找一小时，这周', /^这周$/, 60, ''], ['下周我哪天有空？', /^下周$/, 0, ''],
  ['我们明天什么时候可以聊半小时', /^明天$/, 30, ''], ['这周什么时候我有一个半小时？', /^这周$/, 90, ''], ['我后天上午什么时候有空？', /后天/, 0, 'morning'], ['我周末什么时候有时间', /周末/, 0, ''], ['明天帮我找四十五分钟', /^明天$/, 45, ''],
  ['這週哪裡能空出一小時？', /^这周$/, 60, ''], ['我明天什麼時候有空？', /^明天$/, 0, ''], ['我們下週什麼時候能見面？', /^下周$/, 0, ''], ['我週五下午什麼時候有半小時？', /周五/, 30, 'afternoon'], ['幫我找一個小時，這週', /^这周$/, 60, ''], ['我們明天什麼時候可以開會？', /^明天$/, 0, ''],
];
// what a wearer said in the simulator, and what nobody means of a calendar
const ALSO_OURS = [['Is there a free hour tomorrow?', 60], ['Any gaps tomorrow?', 0], ['When are you and I free this week?', 0], ["What's a good time to meet this week?", 0], ['What time works for me tomorrow?', 0], ['When can we have a meeting this week?', 0], ['Can we meet for an hour next week?', 60],
  ['How about an hour this week?', 60], ["I'm looking for an hour this week", 60], ["Check when I'm free on Thursday", 0], ['Find an hour early next week', 60], ['Find 45 minutes between 2 and 5 tomorrow', 45], ['Find one hour with the design team on Wednesday morning', 60],
  ['看看我这周什么时候有空', 0], ['查一下我周四什么时候有空', 0], ['下周什么时候方便见面', 0], ['我们下周哪天方便', 0], ['我明天有没有空', 0], ['我今天下午还有时间吗', 0], ['这几天哪天有空', 0], ['我下一个空档是什么时候', 0], ['帮我找一下这周一小时的空闲时间', 60], ['这周能不能找一小时', 60], ['我们约个时间吧', 0], ['我們星期四幾點能見', 0]];
const NOT_OURS = [
  'When can I speak?', 'When can we talk?', 'When will we be free?', 'When should I get together with my ex?', 'How about a coffee?', 'Can we meet?', 'What time works?', 'When do I have a meeting this week?', 'Is there a free museum tomorrow?', "When I'm free, what should I do?", 'Any news today?', '我什么时候有会', '明天有空吗', '这个怎么样', '随便',
  'Is the museum free on Friday?', 'When is the museum free?', 'Am I free at 3?', 'Find a restaurant for this week', 'Find my keys', 'Find an hourglass', 'Find an hour-long podcast', 'Find 30 minutes of cardio exercises', 'When are you free tomorrow?', 'When do I have dinner with Sam tomorrow?', 'When do I have to pay taxes?',
  'When am I free to leave the country?', 'How do I find an hour a day to read?', 'What are free radicals?', 'When can I retire?', 'Is parking free tomorrow?', 'How long is an hour?', 'When can we travel to Mars?', 'When can I meet the president?', 'When was I free?', 'What can we do in an hour?',
  '我什么时候能退休？', '博物馆周五免费吗？', '他明天什么时候有空？', '找一家餐厅', '找一小时的播客', '一小时有多少秒？', '我什么时候有时间学中文', '博物館週五有空位嗎？', '你明天什麼時候有空？', '我們什麼時候能登上火星？',
];
const LOCAL = { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', workIq: false };
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'slots-'));
/** A request as server.mjs makes it, for the features as a whole. */
const request = (dir, text, more) => { const zh = /[一-龥]/.test(text); return { ...ctxOf({ zh }), folder: dir, cfg: LOCAL, text, typed: true, talk: () => [], ...more }; };
const pick = async (text, dir, more) => (await featureFor(text, request(dir, text, more))) ?? null;
const answered = async (text, dir, more) => { const ctx = request(dir, text, more), got = await feature.match(text, ctx); return got ? feature.run(got, ctx) : null; };

test('a question for free times is recognised, in English and both Chinese scripts', () => {
  for (const [text, when, minutes, part] of OURS) {
    const got = slotsRequest(text);
    assert.equal(got?.do, 'slots', text); assert.match(got.when, when, text); assert.equal(got.minutes, minutes, text); assert.equal(got.part, part, text);
  }
});

test('the other ways a wearer asked for the same', () => {
  for (const [text, minutes] of ALSO_OURS) { const r = slotsRequest(text); assert.equal(r?.do, 'slots', text); assert.equal(r.minutes, minutes, text); }
  const r = slotsRequest('Find 45 minutes between 2 and 5 tomorrow'); assert.deepEqual([r.after, r.before], [840, 1020]);
  assert.equal(slotsRequest('When can I have lunch with Priya this week?').part, 'noon');
});

test('an ordinary question stays one, also a near miss', () => {
  assert.ok(OURS.length + NOT_OURS.length >= 70 && NOT_OURS.length * 3 >= OURS.length);
  for (const text of [...NOT_OURS, '', '   ', 'find', `Find an hour ${'this week '.repeat(40)}`, null]) assert.equal(slotsRequest(text), null, String(text));
});

test('what the calendar answers already is not taken away from it', () => {
  // every sentence written down in the checks of the calendar, whichever way it stands there
  const file = fs.readFileSync(new URL('connect.test.mjs', import.meta.url), 'utf8'), said = [...file.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map((m) => (m[1] ?? m[2]).replace(/\\(.)/g, '$1')).filter((s) => calendarRequest(s));
  assert.ok(new Set(said).size > 40, `only ${new Set(said).size} were found`);
  for (const text of said) assert.equal(slotsRequest(text), null, text);
});

test('no other feature takes these sentences, and none of the others comes here', async () => {
  const dir = folder(); await connectorsFor(dir).addExample();
  for (const [text] of OURS) { const got = await pick(text, dir); assert.deepEqual([got?.feature.name, got?.asked.do], ['connect', 'slots'], text); }
  feature.forget('new');
  for (const text of NOT_OURS) assert.notEqual((await pick(text, dir))?.asked?.do, 'slots', text);
});

// ---- between the meetings -------------------------------------------------------------------------
test('three days first, then more in order of time; on the full or half hour, nine to six, Monday to Friday', async () => {
  const got = await ask('Find an hour this week', [busy(11, '12:00', '13:00'), busy(13, '09:00', '16:00')]);
  assert.deepEqual(offered(got).slice(0, 3), ['11 10:30', '12 9:00', '13 16:30']);
  const rest = got.starts.slice(3); assert.deepEqual(rest, [...rest].sort((a, b) => a - b), 'in order of time');
  assert.ok(got.tool.slots.every((s) => s.at[0] % 30 === 0 && s.window[0] === 540 && s.window[1] === 1080)); assert.ok(onDays(got).every((d) => Number(d) <= 15));
  for (const a of got.starts) for (const b of got.starts) assert.ok(a === b || Math.abs(a - b) >= 2 * HOUR || busyBetween(a, b), 'several starts in one gap are two hours apart');
  function busyBetween(a, b) { return [at(11, '12:00'), at(13, '09:00')].some((x) => x > Math.min(a, b) && x < Math.max(a, b)); }
  const nothingSaid = await ask('When am I free?', [busy(11, '09:00', '18:00')]); assert.deepEqual(offered(nothingSaid).slice(0, 3), ['12 9:00', '13 9:00', '14 9:00'], 'today and the next six days');
});

test('overlapping, back to back, over midnight and without length', async () => {
  const day = (...events) => ask('When am I free tomorrow?', events);
  // one inside another, and one that overlaps: 9:30 to 13:00
  assert.deepEqual(offered(await day(busy(12, '09:30', '12:00'), busy(12, '10:00', '10:30'), busy(12, '11:30', '13:00'))), ['12 13:30', '12 15:30']);
  // nothing fits between two that touch
  assert.deepEqual(offered(await day(busy(12, '09:00', '12:00'), busy(12, '12:00', '15:30'))), ['12 16:00']);
  // the evening before until 10:00, and one that begins at 17:00 and goes on over midnight
  assert.deepEqual(offered(await day(meeting(at(11, '22:00'), at(12, '10:00')), meeting(at(12, '12:30'), at(13, '02:00')))), ['12 10:30']);
  // a reminder without length blocks nothing
  assert.deepEqual(offered(await day(busy(12, '09:00', '09:00'), busy(12, '09:30', '09:30'), busy(12, '11:00', '18:00'))), ['12 9:00']);
});

test('ten minutes stay free around a meeting when something still fits, and the quarter hour is the last choice', async () => {
  const day = (...events) => ask('When am I free tomorrow?', [...events, busy(12, '14:00', '18:00')]);
  assert.deepEqual(offered(await day(busy(12, '08:00', '10:00'))), ['12 10:30', '12 12:30'], 'not at ten, right after the last one');
  assert.deepEqual(offered(await day(busy(12, '08:00', '10:00'), busy(12, '11:00', '14:00'))), ['12 10:00'], 'nothing else fits: without the ten minutes');
  assert.deepEqual(offered(await day(busy(12, '08:00', '10:05'), busy(12, '11:25', '14:00'))), ['12 10:15'], 'no full or half hour in it');
});

test('an event of three days blocks them; one of three whole days only gives them its name', async () => {
  assert.deepEqual(onDays(await ask('Find an hour this week', [meeting(at(12, '08:00'), at(14, '20:00'))])), ['11', '15']);
  const got = await ask('Find an hour this week', [wholeDay('Trade fair', '2027-01-12', '2027-01-15')]);
  assert.deepEqual(offered(got).slice(0, 3), ['11 10:30', '12 9:00', '13 9:00']);
  const named = got.tool.slots.filter((s) => /all day: Trade fair/.test(s.about)).map((s) => s.about.match(/\d+/)[0]); assert.deepEqual([...new Set(named)], ['12', '13'].concat(onDays(got).includes('14') ? ['14'] : []));
  assert.ok(got.tool.slots.every((s) => /^(?:11|15)$/.test(s.about.match(/\d+/)[0]) !== /Trade fair/.test(s.about)));
  assert.match((await ask('我明天什么时候有空？', [wholeDay('展会', '2027-01-12', '2027-01-13')])).tool.slots[0].about, /全天：展会/);
});

test('now in the middle of a meeting; today late; Saturday evening', async () => {
  const now = at(11, '10:40'), today = await ask('When am I free today?', [busy(11, '10:00', '11:30')], { now });
  assert.deepEqual(offered(today), ['11 12:00', '11 14:00', '11 16:00']);
  assert.deepEqual(offered(await ask('Find an hour today', [busy(11, '17:45', '18:30')], { now: at(11, '15:14') })), ['11 15:30']);
  assert.deepEqual(offered(await ask('Find an hour today', [busy(11, '17:45', '18:30')], { now: at(11, '15:44') })), ['11 16:00']);
  const late = await ask('Find an hour today', [], { now: at(11, '16:50') }); assert.equal(late.tool.slots.length, 0); assert.match(late.tool.big, /^No free hour today/); assert.match(late.tool.under, /^Longest gap: 55 minutes, today 5:05 PM/);
  const over = await ask('Find an hour today', [], { now: at(11, '19:30') }); assert.equal(over.tool.slots.length, 0); assert.doesNotMatch(over.reply, /Any time works|Longest gap/);
  for (const text of ['Find an hour this week', '这周哪里能空出一小时？']) { const sat = await ask(text, [], { now: at(16, '19:00') }); assert.equal(sat.tool.slots.length, 0, text); assert.doesNotMatch(sat.reply, /Any time works|什么时候都行|Longest gap|最长/, text); }
  assert.deepEqual(onDays(await ask('When am I free this weekend?', [busy(16, '10:00', '18:00')], { now: at(16, '09:00') })), ['17'], 'ten to six, when the weekend was asked for');
  assert.deepEqual((await ask('When am I free on Saturday?', [busy(16, '10:00', '12:00')])).tool.slots[0].window, [600, 1080]);
});

test('parts of the day have hours of their own', async () => {
  for (const [text, window] of [['When am I free tomorrow morning?', [480, 720]], ['When am I free tomorrow afternoon?', [720, 1080]], ['When am I free tomorrow evening?', [1080, 1320]], ['我明天上午什么时候有空？', [480, 720]], ['我明天晚上什么时候有空？', [1080, 1320]]]) assert.deepEqual((await ask(text, [busy(13, '09:00', '10:00'), busy(12, '07:00', '07:30')])).tool.slots[0].window, window, text);
});

test('a full week, and the longest gap in it', async () => {
  const full = await ask('Find an hour this week', allWeek('08:00', '19:00')); assert.equal(full.tool.slots.length, 0); assert.match(full.tool.big, /^No free hour this week/); assert.doesNotMatch(full.reply, /Longest gap/);
  const gap = [...allWeek('08:00', '19:00', [11, 12, 14, 15]), busy(13, '08:00', '11:20'), busy(13, '12:00', '19:00')], got = await ask('Find an hour this week', gap);
  assert.match(got.tool.big, /^No free hour this week/); assert.match(got.tool.under, /^Longest gap: 40 minutes, Wed 11:20 AM/); assert.match(got.reply, /No free hour this week[^]*40 minutes, Wed 11:20 AM/);
  const zh = await ask('这周哪里能空出一小时？', gap); assert.match(zh.tool.big, /^这周没有一小时的空档/); assert.match(zh.tool.under, /^最长的空档：40分钟，周三 11:20/);
});

test('nothing in the calendar: any time works', async () => {
  const got = await ask('Find an hour this week'); assert.match(got.reply, /^Nothing in your calendar this week\. Any time works\./); assert.equal(got.tool.slots.length, 0);
  assert.match((await ask('这周哪里能空出一小时？')).reply, /^这周日历上没有安排，什么时候都行。/);
});

test('250 events in a week: what could not be read is not offered, and that is said', async () => {
  const many = Array.from({ length: 250 }, (_, i) => { const start = at(18, '00:00') + Math.floor(i / 50) * 24 * HOUR + (i % 50) * 25 * MIN; return meeting(start, start + 5 * MIN); });
  const got = await ask('Find an hour next week', many); assert.equal(got.tool.slots.length, 0); assert.match(got.reply, /Not all of your calendar could be read/);
  assert.ok(got.cals.asked.every((a) => a.args.most === 100 && a.args.days <= 7), 'a call for each week');
  // the week before it was read, and is offered
  const both = await ask('Find an hour in the next 14 days', [...many, busy(12, '09:00', '12:00')]); assert.ok(both.tool.slots.length > 0); assert.ok(onDays(both).every((d) => Number(d) < 18), offered(both).join()); assert.match(both.tool.notes, /Not all of your calendar could be read/);
});

test('as many days as were said', async () => {
  const events = [busy(11, '08:00', '18:00'), busy(12, '08:00', '18:00'), busy(13, '08:00', '18:00')];
  for (const [text, last] of [['When am I free in the next four days?', 14], ['When am I free in the next 4 days?', 14], ['When am I free in the next few days?', 14], ['When am I free in the next 10 days?', 20], ['When am I free in the next two weeks?', 24], ['我两周内什么时候有空？', 24], ['我最近几天什么时候有空？', 14]]) {
    const got = await ask(text, events); assert.equal(offered(got)[0], '14 9:00', text); assert.ok(onDays(got).every((d) => Number(d) <= last), `${text}: ${onDays(got)}`);
  }
});

test('never more than fourteen days', async () => {
  const got = await ask('Find four hours next month', [meeting(ms('2027-02-24T09:00+01:00'), ms('2027-02-24T10:00+01:00')), meeting(ms('2027-02-01T08:00+01:00'), ms('2027-02-13T20:00+01:00'))]);
  assert.equal(got.tool.slots.length, 0, offered(got).join()); assert.match(got.reply, /two weeks/);
  assert.ok(got.cals.asked.every((a) => a.args.from <= '2027-02-15'));
});

test('made-up calendars, looked at in the simplest way: nothing taken is offered, and nothing is missed', async () => {
  let seed = 7; const dice = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let round = 0; round < 60; round++) {
    const events = Array.from({ length: 4 + dice(26) }, () => { const start = at(11, '07:00') + dice(5) * 24 * HOUR + dice(48) * 15 * MIN; return meeting(start, start + (dice(12)) * 15 * MIN); }), minutes = [15, 30, 60, 90, 120][dice(5)], now = NOW + dice(300) * MIN;
    const got = await ask({ ...slotsRequest('Find an hour this week'), minutes }, events, { now }), days = new Set();
    for (let d = 0; d < 5; d++) for (let q = 0; q <= 36 - minutes / 15; q++) { const s = at(11, '09:00') + d * 24 * HOUR + q * 15 * MIN; if (s >= now + 15 * MIN && events.every((e) => e.end <= e.start || e.end <= s || e.start >= s + minutes * MIN)) days.add(d); }
    assert.equal(got.tool.slots.length > 0, days.size > 0, `round ${round}, ${minutes} minutes: ${offered(got).join()}`);
    const first = offered(got).slice(0, 3).map((x) => x.split(' ')[0]); if (new Set(onDays(got)).size >= 3) assert.equal(new Set(first).size, 3, `round ${round}: ${offered(got).join()}`);
  }
});

// ---- clocks ------------------------------------------------------------------------------------------
test('the nights of summer time, in Berlin and in New York', async () => {
  for (const [zone, now, evening, morning, sunday] of [
    [BERLIN, '2027-03-26T12:00+01:00', '2027-03-27T22:00+01:00', '2027-03-28T11:00+02:00', '28'], [BERLIN, '2027-10-29T12:00+02:00', '2027-10-30T22:00+02:00', '2027-10-31T11:00+01:00', '31'],
    [NEW_YORK, '2027-03-12T12:00-05:00', '2027-03-13T22:00-05:00', '2027-03-14T11:00-04:00', '14'], [NEW_YORK, '2027-11-05T12:00-04:00', '2027-11-06T22:00-04:00', '2027-11-07T11:00-05:00', '7'],
  ]) {
    const name = `${zone} ${now}`, got = await ask('When am I free this weekend?', [meeting(ms(evening), ms(morning))], { now: ms(now), zone });
    const that = offered(got).filter((x) => x.startsWith(`${sunday} `)); assert.equal(that.sort((a, b) => a.length - b.length)[0], `${sunday} 11:30`, name);
    const slot = got.tool.slots[offered(got).indexOf(`${sunday} 11:30`)]; assert.deepEqual(slot.busy, [[600, 660]], `${name}: the bar`); assert.equal(startOf(slot, zone), ms(morning) + 30 * MIN, name);
    // the Monday after it, with a meeting at nine by the new clock
    const monday = ms(morning) + 22 * HOUR; assert.match((await ask('When am I free on Monday?', [meeting(monday, monday + HOUR)], { now: ms(now), zone })).tool.slots[0].time, /^10:30 AM$/, name);
    const clock = wallClock(zone); for (const day of [new Date(ms(evening)), new Date(ms(morning)), new Date(ms(morning) + 24 * HOUR)].map((d) => d.toISOString().slice(0, 10))) for (let m = 180; m < 1440; m += 15) { const t = clock.at(day, m); assert.deepEqual([clock.day(t), clock.minute(t)], [day, m], `${name}: ${day} ${m}`); }
  }
});

test('a phone far from the computer, where it can be another day already', async () => {
  // wherever this computer stands, one of these is eight or more hours away from it, to the east or to the west
  for (const [zone, off, now] of [['Asia/Tokyo', '+09:00', '2027-01-12T08:30'], ['America/Los_Angeles', '-08:00', '2027-01-12T08:30'], ['Pacific/Auckland', '+13:00', '2027-01-12T08:30'], ['Asia/Tokyo', '+09:00', '2027-01-12T00:30'], ['America/Los_Angeles', '-08:00', '2027-01-12T23:30'], ['Pacific/Honolulu', '-10:00', '2027-01-12T12:10']]) {
    const there = (day, time) => ms(`2027-01-${day}T${time}${off}`), name = `${zone} ${now}`, o = { now: ms(`${now}${off}`), zone };
    const events = [meeting(there(12, '08:00'), there(12, '13:00')), meeting(there(13, '08:00'), there(13, '15:00')), meeting(there(13, '17:15'), there(13, '19:00')), wholeDay('Trade fair', '2027-01-13', '2027-01-14')];
    const tomorrow = await ask('When am I free tomorrow?', events, o); assert.deepEqual(offered(tomorrow), ['13 15:30'], name); assert.equal(tomorrow.starts[0], there(13, '15:30'), name); assert.equal(tomorrow.tool.slots[0].day, 'Tomorrow');
    assert.match(tomorrow.tool.slots[0].about, /Wednesday 13 January, all day: Trade fair/, name); assert.deepEqual(tomorrow.tool.slots[0].busy, [[540, 900], [1035, 1080]], name);
    const after = await ask('When am I free the day after tomorrow?', events, o); assert.equal(offered({ tool: after.tool })[0] ?? '14 9:00', '14 9:00', name); assert.doesNotMatch(JSON.stringify(after.tool), /Trade fair/, name);
    if (!now.endsWith('23:30')) { const today = await ask('When am I free today?', events, o); assert.equal(offered(today)[0], '12 13:30', name); assert.equal(today.tool.slots[0].day, 'Today', name); }
    const next = await ask('When am I free next week?', [meeting(there(22, '16:00'), there(22, '18:00')), meeting(there(18, '09:00'), there(18, '10:00'))], o), days = onDays(next); assert.ok(days.every((d) => Number(d) >= 18 && Number(d) <= 22), `${name}: ${days}`); assert.equal(offered(next)[0], '18 10:30', name);
  }
});

test('a zone nobody knows is the computer\'s own', async () => {
  const clock = wallClock(''), now = new Date(2027, 0, 11, 10).getTime();
  assert.deepEqual([clock.day(now), clock.minute(now)], ['2027-01-11', 600]);
  const got = await slotsAnswer(calendarsOf([{ events: [{ ...meeting(now + 2 * HOUR, now + 3 * HOUR) }] }]), slotsRequest('Find an hour today'), ctxOf({ zone: 'Mars/Olympus' }), { now }); assert.equal(offered(got)[0], '11 10:30');
});

// ---- going on ---------------------------------------------------------------------------------------------
test('"not on Friday", "only mornings": the new rule joins the earlier ones', async () => {
  // of both weeks only Wednesday, Thursday and Friday have room, so a Friday that slipped in would be seen
  const cal = () => calendarsOf([{ events: allWeek('07:00', '22:00', [11, 12, 18, 19]) }]);
  for (const said of [['Find an hour this week', 'not on Friday', 'only mornings', 'half an hour is enough', 'and next week?', 'any time'], ['这周哪里能空出一小时？', '不要周五', '只要上午', '半小时就够', '那下周呢？', '什么时候都行'], ['這週哪裡能空出一小時？', '不要週五', '只要上午', '半小時就夠', '那下週呢？', '什麼時候都行']]) {
    const ctx = ctxOf({ zh: said[0] !== 'Find an hour this week' }), steps = []; let asked = slotsRequest(said[0]), now = NOW;
    for (const [i, text] of said.entries()) {
      if (i) asked = slotsAgain(text, now += MIN);
      assert.equal(asked?.do, 'slots', text); const got = await slotsAnswer(cal(), asked, ctx, { now }); steps.push({ asked, got, days: onDays(got).map(Number), windows: [...new Set(got.tool.slots.map((s) => String(s.window)))] });
    }
    const [first, friday, mornings, half, next, any] = steps;
    assert.ok(first.got.tool.slots.length && first.days.includes(15) && friday.days.join() === '13,14', `${said[1]}: ${friday.days}`);
    assert.deepEqual(mornings.windows, ['480,720'], said[2]); assert.ok(!mornings.days.includes(15), said[2]); assert.equal(mornings.asked.minutes, 60);
    assert.equal(half.got.tool.slots[0].at[1] - half.got.tool.slots[0].at[0], 30, said[3]); assert.deepEqual(half.windows, ['480,720'], said[3]); assert.ok(!half.days.includes(15), said[3]);
    assert.ok(next.days.length && next.days.every((d) => d === 20 || d === 21), `${said[4]}: ${next.days}`); assert.deepEqual(next.windows, ['480,720'], said[4]); assert.equal(next.asked.minutes, 30);
    assert.deepEqual(any.windows, ['540,1080'], said[5]); assert.ok(any.days.every((d) => d === 20 || d === 21), `${said[5]}: ${any.days}`); assert.equal(any.asked.minutes, 30);
  }
  // a day that is asked for after it did not suit
  await slotsAnswer(cal(), slotsRequest('Find an hour this week'), ctxOf(), { now: NOW }); await slotsAnswer(cal(), slotsAgain('not on Friday', NOW), ctxOf(), { now: NOW });
  const friday = await slotsAnswer(cal(), slotsAgain('What about Friday?', NOW), ctxOf(), { now: NOW }); assert.ok(!friday.tool.slots.length ? /Nothing in your calendar/.test(friday.reply) : onDays(friday).join() === '15', friday.reply);
});

test('it goes on for five minutes, and not after another question', async () => {
  await ask('Find an hour this week'); assert.equal(slotsAgain('not on Friday', NOW + 4 * MIN + 59000)?.do, 'slots'); assert.equal(slotsAgain('not on Friday', NOW + 5 * MIN + 1000), null);
  for (const text of ['What is the capital of France?', 'Why not on Friday?', '法国的首都是哪里？', 'and Paris?', '']) assert.equal(slotsAgain(text, NOW), null, text);
  for (const text of ['Book it', '帮我约上', '幫我約上']) assert.equal(slotsAgain(text, NOW)?.do, 'alter', text);
  slotsOver(); for (const text of ['not on Friday', 'Book it', '半小时就够']) assert.equal(slotsAgain(text, NOW), null, text);
  // through all the features
  const dir = folder(); await connectorsFor(dir).addExample();
  const said = async (text) => { const ctx = request(dir, text), got = await featureFor(text, ctx); return got?.feature === feature ? { do: got.asked.do, ...(await feature.run(got.asked, ctx)) } : got?.feature.name ?? null; };
  for (const text of ['not on Friday', 'only mornings', 'half an hour is enough', 'and next week?', 'any time', '不要周五', '只要上午', '半小时就够', '那下周呢？', '什么时候都行']) {
    assert.notEqual((await said(text))?.do, 'slots', `${text}: nothing was asked before`);
    assert.equal((await said('Find an hour this week')).do, 'slots'); assert.equal((await said(text)).do, 'slots', text);
    await said('What is the capital of France?'); assert.notEqual((await said(text))?.do, 'slots', `${text}: another question came between`);
    feature.forget('new');
  }
  await said('Find an hour next week'); assert.match((await said('Book it')).reply, /only look at your calendar/); await said('我下周什么时候有空？'); assert.match((await said('帮我约上')).reply, /只能查看你的日历/);
  await said('Find an hour next week'); await said('Set a timer for ten minutes'); assert.notEqual((await said('not on Friday'))?.do, 'slots', 'a timer is another question too');
});

// ---- calendars that do not answer ----------------------------------------------------------------------------
test('one of several is silent, all are silent, an old copy, the made-up one', async () => {
  const events = [busy(12, '09:00', '12:00')], half = { each: [{ name: 'Home', events }, { name: 'Work', fails: true }] };
  const en = await ask('Find an hour this week', [], half); assert.ok(en.tool.slots.length); assert.match(en.tool.notes, /Work did not answer, so check first\./); assert.match(en.reply, /Work did not answer/);
  assert.match((await ask('这周哪里能空出一小时？', [], half)).tool.notes, /“Work”没有回应，请先核对。/);
  const none = await ask('Find an hour this week', [], { each: [{ name: 'Home', events: [] }, { name: 'Work', fails: true }] }); assert.doesNotMatch(none.reply, /Any time works/, 'the silent one may be full'); assert.match(none.reply, /Work did not answer/);
  await assert.rejects(slotsAnswer(calendarsOf([{ name: 'Home', fails: true }, { name: 'Work', fails: true }]), slotsRequest('Find an hour this week'), ctxOf(), { now: NOW }), /did not answer/);
  assert.match((await ask('Find an hour this week', [], { each: [{ events, old: 80 }] })).tool.notes, /As of 8:40 AM/); assert.match((await ask('这周哪里能空出一小时？', [], { each: [{ events, old: 80 }] })).tool.notes, /截至 8:40/);
  assert.match(JSON.stringify((await ask('Find an hour this week', [], { each: [{ events, kind: 'example' }] })).tool), /Sample/); assert.match(JSON.stringify((await ask('这周哪里能空出一小时？', [], { each: [{ events, kind: 'example' }] })).tool), /示例/);
});

test('plain Wi-Fi, Work IQ, no calendar, all of them away: the sentences there were', async (t) => {
  const dir = folder(), text = 'Find an hour next week';
  assert.match((await answered(text, dir)).reply, /^I can't see your calendar\./); assert.match((await answered('我们下周什么时候可以见面', dir)).reply, /^看不到你的日历/);
  let status = 200; const server = await fakeCalendar(() => [status, { 'Content-Type': 'text/calendar' }, 'BEGIN:VCALENDAR\nVERSION:2.0\nEND:VCALENDAR\n']); t.after(() => server.close());
  await connectorsFor(dir).addCalendar({ address: server.address });
  assert.match((await answered(text, dir)).reply, /^Nothing in your calendar next week/);
  for (const said of [text, 'not on Friday', 'Book it', '我们下周什么时候可以见面']) assert.equal(await answered(said, dir, { cfg: { ...LOCAL, workIq: true } }), null, `${said}: with Work IQ on it is not ours`);
  connectorsFor(dir).set({ encryptedOnly: true }); const plain = await answered(text, dir, { encrypted: false });
  assert.match(plain.reply, /only over an encrypted connection/); assert.equal(plain.tool, undefined); assert.match((await answered('我们下周什么时候可以见面', dir, { encrypted: false })).reply, /加密/); assert.match((await answered(text, dir)).reply, /^Nothing in your calendar/);
  // the same calendar, on a computer that has just started, with the server gone wrong
  const other = folder(); for (const f of fs.readdirSync(dir)) fs.copyFileSync(path.join(dir, f), path.join(other, f)); status = 500;
  const away = await answered(text, other); assert.match(away.reply, /did not give the calendar/); assert.equal(away.tool, undefined);
});

test('a calendar that never answers does not keep anybody waiting', { skip: ELSEWHERE }, async (t) => {
  const dir = folder(), ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:1\nDTSTART:20200101T060000Z\nDTEND:20200101T063000Z\nRRULE:FREQ=DAILY\nSUMMARY:${PRIVATE}\nEND:VEVENT\nEND:VCALENDAR\n`; let hangs = false;
  const good = await fakeCalendar(() => [200, { 'Content-Type': 'text/calendar' }, ics]), slow = http.createServer((req, res) => { if (hangs) return; res.writeHead(200, { 'Content-Type': 'text/calendar' }); res.end(ics); });
  await new Promise((r) => { slow.listen(0, '127.0.0.1', r); }); t.after(() => { good.close(); slow.closeAllConnections(); slow.close(); });
  await connectorsFor(dir).addCalendar({ address: good.address, name: 'Home' }); await connectorsFor(dir).addCalendar({ address: `http://127.0.0.1:${slow.address().port}/private-0123456789/basic.ics`, name: 'Work' });
  const other = folder(), alone = folder(); for (const d of [other, alone]) for (const f of fs.readdirSync(dir)) fs.copyFileSync(path.join(dir, f), path.join(d, f));
  await connectorsFor(alone).remove(connectorsFor(alone).list().find((c) => c.name === 'Home').id); hangs = true;
  const awake = setInterval(() => {}, 1000), began = Date.now(), [{ reply, tool }, none] = await Promise.all([other, alone].map((d) => answered('Find an hour next week', d))).finally(() => clearInterval(awake)), took = Date.now() - began;
  assert.ok(took < 9500, `it took ${took} ms`); assert.ok(tool.slots.length > 0); assert.match(reply, /Work did not answer, so check first/); assert.doesNotMatch(JSON.stringify([reply, tool]), new RegExp(PRIVATE));
  assert.match(none.reply, /could not be read.*slow to answer/); assert.equal(none.tool, undefined);
  const awake2 = setInterval(() => {}, 1000), then = Date.now(); await answered('Find an hour next week', other).finally(() => clearInterval(awake2)); assert.ok(Date.now() - then < 4000, 'the next sentence does not wait eight seconds again');
});

// ---- what is said and seen ---------------------------------------------------------------------------------------
test('the reply has the day, the date and the time as the phone writes it', async () => {
  const events = [busy(11, '08:00', '18:00'), busy(12, '08:00', '18:00'), busy(13, '08:00', '18:00'), busy(14, '08:00', '13:45'), busy(15, '08:00', '09:45')];
  const en = await ask('Find an hour this week', events); assert.match(en.reply, /^Thursday 14 January,? 2:00 PM\nFriday 15 January,? 10:00 AM(?:\n|$)/); assert.deepEqual([en.tool.slots[0].day, en.tool.slots[0].time], ['Thu', '2:00 PM']); assert.match(en.tool.slots[0].title, /^An hour, (?:between )?9(?::00)?(?: AM)? (?:and|to) 6(?::00)?(?: PM)?$/);
  const zh = await ask('这周哪里能空出一小时？', events); assert.match(zh.reply, /^1月14日 ?星期四 ?14:00\n1月15日 ?星期五 ?10:00/); assert.deepEqual([zh.tool.slots[0].day, zh.tool.slots[0].time], ['周四', '14:00']); assert.match(zh.tool.slots[0].title, /^一小时空档，9点到18点$/);
  assert.equal((await ask('Find an hour this week', events, { hour12: false })).tool.slots[0].time, '14:00');
});

/** The tool as the page holds it: { it, open }. */
function worn(tool) { let opened = 0; const it = slotsTool.create({ open: () => { opened++; return true; } }); it.take(tool); assert.equal(opened, 1); return it; }
/** How wide a text is painted, as in scenes.test.mjs: a little more than Chromium measures in Noto Sans and Segoe UI, bold letters too. */
const wide = (text, size) => (pixelsOf(text) * size) / 17;
/** [left, top, right, bottom] of a shape, and whether something of its words is left out or pressed together. */
function around(s) {
  if (s.box) { const half = s.line === undefined ? 0 : (s.width ?? 2) / 2, [x, y, w, h] = s.box; return { edges: [x - half, y - half, x + w + half, y + (h ?? s.thick) + half], whole: true }; }
  assert.ok(typeof s.text === 'string', `a shape this check does not know: ${Object.keys(s)}`);
  const room = s.room ?? Infinity, most = s.lines ?? 1, all = linesThatFit(s.text, (t) => wide(t, s.size) <= room), lines = all.slice(0, most), w = Math.min(room, Math.max(0, ...lines.map((l) => wide(l, s.size)))), x = s.align === 'right' ? s.at[0] - w : s.at[0], half = ((lines.length - 1) * s.size * 1.22 + s.size) / 2;
  return { edges: [x, s.at[1] - half, x + w, s.at[1] + half], whole: all.length <= most && all.every((l) => wide(l, s.size) <= room) };
}
const TRADITIONAL = Object.fromEntries([...'這週們什麼時沒歷曆點間會對請應檔長數讀'].map((c, i) => [[...'这周们什么时没历历点间会对请应档长数读'][i], c]));
test('nobody said an hour: half an hour is offered when no hour is free', async () => {
  const day = [busy(12, '08:00', '15:00'), busy(12, '15:45', '19:00')], got = await ask('When am I free tomorrow?', day);
  assert.deepEqual(offered(got), ['12 15:00']); assert.match(got.tool.slots[0].title, /^Half an hour, /); assert.match(got.reply, /No free hour, so half an hour\./);
  const said = await ask('Find an hour tomorrow', day); assert.equal(said.tool.slots.length, 0); assert.match(said.tool.under, /45 minutes, tomorrow 3 ?:?0?0? ?PM/);
  const none = await ask('Find two hours tomorrow', [busy(12, '08:00', '15:00'), busy(12, '16:45', '19:00')]); assert.equal(none.tool.big, 'No two hours free tomorrow'); assert.match(none.tool.under, /^Longest gap: 1 h 45 min, tomorrow/);
  assert.equal((await ask('Find an hour tomorrow', allWeek('08:00', '19:00'))).tool.under, 'Full from 9 AM to 6 PM.');
  assert.equal((await ask('我明天什么时候有空？', [busy(12, '08:00', '13:00')], { hour12: true })).tool.slots[0].title, '一小时空档，上午9点到下午6点');
});

test('what else was said while the times are shown', async () => {
  const again = async (then, first = 'Find an hour this week') => { slotsOver(); await ask(first, [busy(12, '09:00', '10:00')]); return slotsAgain(then, NOW + 1000); };
  for (const said of ["Friday doesn't work", "I can't do Friday", 'Friday is out']) assert.deepEqual((await again(said)).not, ['friday'], said);
  for (const said of ['周五我没空', '别周五']) assert.deepEqual((await again(said, '这周找一个小时')).not, ['周五'], said);
  assert.equal((await again('After three')).after, 900); assert.equal((await again('Not before ten')).after, 600); assert.equal((await again('午饭后', '这周找一个小时')).after, 720); assert.equal((await again('要两个小时', '这周找一个小时')).minutes, 120);
  assert.equal((await again('Anything on Thursday?')).when, 'on thursday'); assert.equal((await again('下周怎么样', '这周找一个小时')).when, '下周');
  for (const said of ['Send an invite to Priya', '帮我订周四', '发个邀请']) assert.equal((await again(said))?.do, 'alter', said);
  for (const said of ['lunch', "I can't sleep", '怎么样', 'what is three plus three']) assert.equal(await again(said), null, said);
  // the day that was left out stays out, and that is said
  slotsOver(); await ask('Find an hour this week', [busy(12, '09:00', '10:00')]); const no = slotsAgain('not on Friday', NOW + 1000); assert.doesNotMatch((await ask(no, [busy(12, '09:00', '10:00')])).tool.notes, /Without/);
  const next = slotsAgain('and next week?', NOW + 2000), got = await ask(next, [busy(19, '09:00', '10:00')]); assert.match(got.tool.notes, /Without Friday\./); assert.ok(!onDays(got).includes('22'));
  slotsOver();
});

test('the times come back after a question, for five minutes; closed is closed', async () => {
  const { tool } = await ask('Find an hour this week', [busy(12, '09:00', '10:00')]); let now = 0; const it = slotsTool.create({ open: () => true, now: () => now });
  assert.ok(!it.comesBack()); it.take({ ...tool, lang: 'en' }); it.down(); it.away?.(); assert.ok(it.comesBack()); assert.match(it.screen(), /2\/\d/); now = 6 * 60000; assert.ok(!it.comesBack()); now = 0; it.close(); assert.ok(!it.comesBack());
});

test('a long name of a calendar leaves the warning on the one line there is', async () => {
  const each = [{ name: 'Home', events: [busy(12, '09:00', '10:00')] }, { name: 'A calendar with a very long name indeed, for everyone', fails: true }], got = await ask('Find an hour with Priya this week', [], { each });
  assert.match(got.tool.notes, /did not answer, so check first\.$/); assert.ok(widthOf(got.tool.notes) <= LINE_WIDTH + 8 || !/yours|own calendar/.test(got.tool.notes)); assert.match(got.reply, /Only your own calendar/);
});

test('the longest words in all three languages stay on the drawn screen and in nine lines', async () => {
  const longest = [busy(11, '08:00', '18:00'), busy(12, '08:00', '10:20'), busy(13, '08:00', '10:20'), wholeDay('International trade fair for household goods and kitchens', '2027-01-12', '2027-01-16')], full = allWeek('08:00', '19:00'), one = [...allWeek('08:00', '19:00', [11, 12, 14, 15]), busy(13, '08:00', '10:00'), busy(13, '12:50', '19:00')];
  const crowd = Array.from({ length: 250 }, (_, i) => meeting(at(12, '00:00') + i * 5 * MIN, at(12, '00:00') + i * 5 * MIN + 60000));
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const zh = lang !== 'en', more = { zh, script: async (t) => (lang === 'zh-Hant' ? t.replace(/./gu, (c) => TRADITIONAL[c] ?? c) : t) }, say = (en, z) => (zh ? z : en), week = say('Find three and a half hours this week', '这周哪里能空出三个半小时？'), hour = say('Find an hour this week', '这周哪里能空出一小时？');
    for (const [text, events, o] of [[hour, longest], [say('Find an hour and a half tomorrow afternoon', '帮我找一个半小时，明天下午'), longest], [week, full], [week, one], [hour, []], [hour, [], { now: at(16, '19:00') }], [hour, crowd], [hour, longest, { each: [{ name: 'Home', events: longest }, { name: 'Work', fails: true }] }], [hour, longest, { each: [{ events: longest, old: 90 }] }], [hour, longest, { each: [{ events: longest, kind: 'example' }] }], [hour, full, { each: [{ name: 'Home', events: full }, { name: 'Work', fails: true }] }]]) {
      const { tool } = await ask(text, events, { ...more, ...o }), it = worn({ ...tool, lang });
      for (let i = 0; i < Math.max(1, tool.slots.length); i++, it.down()) {
        const { shapes, bottom, words } = it.picture(), name = `${lang}: ${words}`; assert.ok(shapes.length && bottom, name);
        for (const s of shapes) {
          const { edges: [left, top, right, low], whole } = around(s); assert.ok(left >= 16 && right <= 560.5 && top >= 0 && low <= 250, `${JSON.stringify(s)} is painted at ${[left, top, right, low].map(Math.round)}`);
          if (s.text !== undefined) { assert.ok([36, 24, 20].includes(s.size), JSON.stringify(s)); if (!/all day|全天/.test(s.text)) assert.ok(whole, `there is no room for: ${s.text}`); }
        }
        for (const [n, a] of shapes.entries()) for (const b of shapes.slice(n + 1)) if (a.text || b.text) { const [p, q] = [around(a).edges, around(b).edges]; assert.ok(p[2] <= q[0] || q[2] <= p[0] || p[3] <= q[1] || q[3] <= p[1], `one over the other: ${a.text ?? 'bar'} / ${b.text ?? 'bar'}`); }
        for (const shown of [words, it.screen()]) { const lines = shown.split('\n'); assert.ok(lines.length <= LINES, `${lines.length} lines: ${shown}`); assert.ok(tool.slots.length === 0 || lines.every((l) => widthOf(l) <= LINE_WIDTH + 1), shown); }
        if (!tool.slots.length) assert.ok(it.screen().split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(widthOf(l) / LINE_WIDTH)), 0) <= LINES, it.screen());
      }
    }
  }
});

test('hours, lengths and days that were once read wrongly', async () => {
  const dayAndHour = (got) => got.tool.slots.map((s) => [s.about.match(/\d+ \w+$|\d+月\d+日/)[0], s.at[0] / 60]);
  // an hour beside "tonight" is one of the evening
  const late = [busy(11, '18:30', '20:00')];
  for (const said of ['When are we free after 8 tonight?', '我今晚八点以后什么时候有空']) assert.equal((await ask(said, late)).tool.slots[0].at[0], 1230, said);
  assert.equal(slotsRequest('find an hour before 9 tonight').before, 1260); assert.equal(slotsRequest('我今晚十二点以前什么时候有空').before, 1440); assert.equal(slotsRequest('find an hour after 8 am tomorrow').after, 480);
  // a length in two pieces is one; more than four hours is not promised in silence; "one or two" is none
  for (const [said, minutes] of [['Find 1 hour 30 minutes tomorrow', 90], ['find two hours and 30 minutes tomorrow', 150], ['帮我找一小时三十分钟', 90], ['find 5 hours tomorrow', 240]]) assert.equal(slotsRequest(said).minutes, minutes, said);
  assert.match((await ask('find 5 hours tomorrow', allWeek('13:00', '18:00'))).reply, /Four hours is the most/); assert.equal(slotsRequest('找一两个小时'), null);
  // "Friday next week" is one day, and "next Tuesday or Wednesday" are both of next week
  for (const said of ['When can we meet on Friday next week?', '我下周的周五什么时候有空']) assert.deepEqual([...new Set(dayAndHour(await ask(said, allWeek('09:00', '10:00').map((e) => ({ ...e, start: e.start + 7 * 24 * HOUR, end: e.end + 7 * 24 * HOUR })))).map(([d]) => d))], [/我/.test(said) ? '1月22日' : '22 January'], said);
  assert.deepEqual([...new Set(dayAndHour(await ask('我们下周三或周四什么时候能见面', [busy(20, '12:00', '13:00')])).map(([d]) => d))], ['1月20日', '1月21日']);
  assert.ok(dayAndHour(await ask('When can we meet by tomorrow morning?', [busy(11, '12:00', '13:00')])).every(([d, h]) => d !== '12 January' || h < 12), 'by tomorrow morning is not tomorrow afternoon');
  assert.match((await ask('Find an hour this week', [], { now: at(17, '10:00') })).reply, /No working hours are left this week/, 'a Sunday was not named');
  // a place, a statement and a shop's hours
  for (const said of ['我们可以在哪里见面？', '我有半小时', '我只有五分钟时间', '我找到时间了', 'When are we open on Sunday?']) assert.equal(slotsRequest(said), null, said);
});

test('two dates that share a weekday are told apart, and an old copy names its day', async () => {
  const { tool } = await ask('find an hour in the next two weeks', [...allWeek('09:00', '18:00'), busy(19, '09:00', '10:00')]);
  assert.deepEqual(tool.slots.slice(0, 3).map((s) => s.day), ['Mon 18', 'Tue 19', 'Wed 20']);
  assert.match((await ask('Find an hour this week', [], { each: [{ name: 'Work', events: [busy(12, '09:00', '10:00')], old: 20 * 60 }] })).reply, /As of yesterday 2:00 PM/);
});

test('"and Friday?" after next week is that Friday, and a wish for a note is not a wish to book', async () => {
  const again = async (first, then) => { slotsOver(); await ask(first, [busy(12, '09:00', '10:00')]); return slotsAgain(then, NOW + 1000); };
  assert.equal((await again('when can we meet next week', 'what about Friday?')).when, '下周五');
  for (const said of ['put that in my notes', 'add it to 5', 'book total']) assert.equal(await again('find an hour this week', said), null, said);
  for (const said of ['book it', 'schedule that for Friday at 3', 'put it in my calendar', '帮我约上']) assert.equal((await again('find an hour this week', said))?.do, 'alter', said);
  slotsOver();
});

test('a full fortnight in another zone is worked out at once, with one look at the calendar', async () => {
  const events = Array.from({ length: 14 }, (_, d) => Array.from({ length: 6 }, (_, i) => meeting(at(11, '09:00') + d * 24 * HOUR + i * 90 * MIN, at(11, '09:00') + d * 24 * HOUR + i * 90 * MIN + 85 * MIN))).flat(), before = performance.now();
  const { cals } = await ask('find an hour in the next two weeks', events, { zone: BERLIN });
  assert.ok(performance.now() - before < 3000); assert.equal(cals.asked.length, 1, 'one question, one look at a calendar');
});

test('three at a time, "2/9" after the title; a swipe stays at the end, a tap is for the microphone', async () => {
  const { tool } = await ask('Find half an hour this week', [busy(12, '12:00', '13:00')]); assert.equal(tool.slots.length, 9);
  const it = worn({ ...tool, lang: 'en' }), rows = () => it.picture().shapes.filter((s) => s.size === 36), texts = () => it.picture().shapes.filter((s) => s.text !== undefined).map((s) => s.text), bright = () => rows().findIndex((r) => r.light === 15);
  assert.match(texts()[0], /^Half an hour, /); assert.ok(texts().includes('1/9')); assert.equal(rows().length, 3); assert.equal(bright(), 0); assert.deepEqual(rows().map((r) => r.light < 15), [false, true, true]);
  assert.match(it.picture().bottom, /Tap: talk\s+Swipe: move/); const start = rows()[0].text; it.up(); assert.equal(rows()[bright()].text, start, 'nothing above the first');
  it.down(); assert.ok(texts().includes('2/9')); assert.equal(bright(), 1); it.down(); const page = rows().map((r) => r.text); it.down(); assert.ok(texts().includes('4/9')); assert.equal(bright(), 0); assert.ok(rows().every((r) => !page.includes(r.text)), 'the next three');
  for (let i = 0; i < 12; i++) it.down(); assert.ok(texts().includes('9/9')); assert.doesNotMatch(it.picture().bottom, /Swipe/); assert.match(it.picture().bottom, /Tap: talk/); assert.equal(it.tap(), PASS);
  it.up(); assert.ok(texts().includes('8/9'));
  assert.ok(!it.picture().shapes.some((s) => s.circle), 'no dots'); assert.ok(!texts().some((t) => /Swipe|Tap/.test(t)), 'the touch line stands apart');
  // the bars: the time that is offered stands out from what is taken and from what is empty
  const [slot] = tool.slots, bars = slotShapes({ ...tool, slots: [{ ...slot, busy: [[600, 660]] }], at: 0, title: slot.title }).filter((s) => s.box); assert.equal(bars.length, 3); assert.equal(bars.at(-1).fill, 15); assert.ok(bars[0].fill < bars[1].fill && bars[1].fill < 15);
  for (const lang of ['zh', 'zh-Hant']) { const z = worn({ ...tool, lang }); assert.match(z.picture().bottom, lang === 'zh' ? /轻点：说话\s+滑动：移动/ : /輕點：說話\s+滑動：移動/); }
  const none = worn({ ...(await ask('Find an hour this week', allWeek('08:00', '19:00'))).tool, lang: 'en' }); none.down(); none.up(); assert.equal(none.tap(), PASS); assert.doesNotMatch(none.picture().bottom, /Swipe/); assert.ok(none.words().length > 0);
});

// ---- all of it once more, on a computer that stands somewhere else ---------------------------------------------------
test('the same on a computer in Los Angeles, Berlin and Shanghai', { skip: ELSEWHERE }, async (t) => {
  const run = (zone, args) => new Promise((done, no) => {
    const env = cleanEnv({ TZ: zone, SLOTS_ELSEWHERE: '1', NODE_TEST_CONTEXT: undefined, NODE_OPTIONS: undefined }), p = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); p.on('error', no); p.on('close', (code) => done({ code, out }));
  });
  await Promise.all([['America/Los_Angeles', 480], ['Europe/Berlin', -60], ['Asia/Shanghai', -480]].map(async ([zone, off]) => {
    // where the system does not let a program be told another zone (Windows, perhaps), there is nothing to see
    const { out: there } = await run(zone, ['-p', 'new Date(Date.UTC(2027, 0, 11)).getTimezoneOffset()']);
    if (Number(there) !== off) { assert.equal(process.platform, 'win32', `TZ=${zone} was not taken: ${there}`); t.diagnostic(`TZ=${zone} is not taken here: left out`); return; }
    const { code, out } = await run(zone, ['--test-reporter=tap', fileURLToPath(import.meta.url)]);
    assert.equal(code, 0, `${zone}:\n${out.split('\n').filter((l) => /^\s*not ok|^\s+error:/.test(l)).join('\n')}`);
  }));
});

test('many notes under "no free time" get a third line, and what is above moves up', () => {
  const shapes = (notes) => slotShapes({ slots: [], at: 0, title: '', big: 'No hour free', under: '', notes }), note = (s) => s.at(-1);
  const long = 'Family calendar did not answer, so check first. As of yesterday 11:00 PM. Only two weeks were looked at. Only your own calendar was looked at.';
  assert.equal(note(shapes(long)).lines, 3); assert.equal(note(shapes('Only two weeks were looked at.')).lines, 2); assert.ok(shapes(long)[0].at[1] < shapes('x')[0].at[1]);
});
