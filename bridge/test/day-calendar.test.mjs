// The calendar on the first screen of the glasses (features/day.mjs, day-said.mjs, glasses/dayask.js, the tick in panel/connect.js):
// off until the wearer's yes, read quietly after it, gone at once with "hide my day". Everything here is made up.
import './helpers.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import day, { FILE } from '../features/day.mjs';
import { daySaid } from '../features/day-said.mjs';
import { simplifier } from '../features/chinese.mjs';
import { featureFor } from '../features/index.mjs';
import { connectorsFor, makeConnectors } from '../connectors/index.mjs';
import { setUse } from '../assistant/allowed.mjs';
import dayask from '../glasses/dayask.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { fakeCalendar } from './fixtures/connect-servers.mjs';
import { together } from './fixtures/together.mjs';
import { watched } from './fixtures/watch.mjs';

const MIN = 60000, HOUR = 60 * MIN, real = Date.now;
let ahead = 0;                                                              // the clock of this file: a check can put it on
Date.now = () => real() + ahead;
// the phone stands where it is noon now, so that "in an hour" and "two hours ago" are always today there
const behind = new Date(real()).getUTCHours() - 12, ZONE = behind === 0 ? 'Etc/GMT' : `Etc/GMT${behind > 0 ? '+' : '-'}${Math.abs(behind)}`;
const stamp = (n) => new Date(n).toISOString().replace(/[-:]|\.\d+/g, ''), second = (n) => Math.floor(n / 1000) * 1000;
/** [title, start, minutes, where, more lines] */
const ics = (...events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events.flatMap(([title, at, minutes, where = '', ...more], i) => ['BEGIN:VEVENT', `UID:${i}-${title}`, `SUMMARY:${title}`, `DTSTART:${stamp(at)}`, `DTEND:${stamp(at + minutes * MIN)}`, ...(where ? [`LOCATION:${where}`] : []), ...more, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
const gives = (...events) => () => [200, { 'Content-Type': 'text/calendar' }, ics(...events)];
const folder = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'day-calendar-')); t.after(() => { ahead = 0; day.forget('everything'); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }); return dir; };
const ctxOf = (dir, more = {}) => ({ folder: dir, encrypted: false, zone: ZONE, zh: false, lang: 'en', tools: true, desk: false, typed: true, timers: [], alarms: [], has: [], script: async (s) => s, cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', workIq: false }, ...more });
const look = (dir, more) => day.phone['GET day'](ctxOf(dir, more), { query: new URLSearchParams({ zone: ZONE }) });
const say = (text, dir, more) => day.run(daySaid(text), ctxOf(dir, more));
const tick = (dir, on) => day.pc['POST day-show'](ctxOf(dir), { body: { on } });
const told = (got) => got.calendars.length > 0, oldest = (got) => Math.min(...got.calendars.map((c) => c.readAt));
const titles = (got) => got.pieces.filter((p) => p.kind === 'meeting').map((p) => p.title);
/** Past the five minutes for which a calendar is held in memory by its driver, and past what the day holds. */
const later = (ms = 6 * MIN) => { ahead += ms; };
async function calendar(t, dir, name, give) { const web = await fakeCalendar(give); t.after(() => web.close()); const c = connectorsFor(dir), id = (await c.addCalendar({ address: web.address, name })).id; return { web, c, id: id ?? c.find('calendar').find((x) => x.name === name).id }; }

test('no calendar is read before the yes, and none after "hide my day" or without the tick', async (t) => {
  const dir = folder(t), { web } = await calendar(t, dir, 'Work', gives(['Budget review', second(real()) + HOUR, 30, 'Room 4 https://x.example/abc'], ['Early call', second(real()) - 2 * HOUR, 30], ['Next week', second(real()) + 7 * 24 * HOUR, 30]));
  const quiet = async (why) => { later(); const n = web.asked, got = await look(dir); assert.equal(web.asked, n, why); assert.deepEqual([told(got), got.pieces, got.missing], [false, [], []], why); };
  await quiet('nobody said yes');
  const { tool, reply } = await say('show my day on the first screen', dir);
  assert.match(reply, /title and place[\s\S]*every five minutes from: Work,[\s\S]*Wi-Fi to the phone/); assert.deepEqual(tool.names, ['Work']);
  await quiet('the card alone is no yes');
  await day.phone['POST day-no'](ctxOf(dir), { body: { id: tool.id } });
  assert.equal((await day.phone['POST day-yes'](ctxOf(dir), { body: { id: tool.id } })).ok, false, 'the card was put away');
  assert.equal((await day.phone['POST day-yes'](ctxOf(dir), { body: {} })).ok, false, 'a yes to no card');
  await quiet('said no');
  const again = (await say('show my day on the first screen', dir)).tool;
  for (let i = 0; i < 2; i++) assert.deepEqual(await day.phone['POST day-yes'](ctxOf(dir), { body: { id: again.id } }), { ok: true });
  later(); const n = web.asked, at = Date.now(), got = await look(dir);
  assert.equal(web.asked, n + 1); assert.equal(told(got), true); assert.ok(oldest(got) >= at && oldest(got) <= Date.now()); assert.deepEqual(got.missing, []);
  assert.deepEqual(titles(got), ['Early call', 'Budget review'], 'what is over today too, and nothing of next week');
  const { start, ...rest } = got.pieces[1]; assert.deepEqual(rest, { kind: 'meeting', title: 'Budget review', end: start + 30 * MIN, where: 'Room 4', allDay: false, from: got.calendars[0].id });
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, FILE), 'utf8')), { calendars: true });
  const off = await say('hide my day', dir); assert.deepEqual([off.reply, off.tool.do], ['Your calendar is no longer on the first screen.', 'gone']);
  assert.ok(!fs.existsSync(path.join(dir, FILE))); await quiet('hidden');
  assert.equal(day.pc['GET day-show'](ctxOf(dir)).on, false); await tick(dir, true); assert.equal(day.pc['GET day-show'](ctxOf(dir)).on, true);
  later(); assert.equal(told(await look(dir)), true); await tick(dir, false); await quiet('the tick is off');
  // damaged, it is no yes
  fs.writeFileSync(path.join(dir, FILE), '{ "calendars": tr'); await quiet('a damaged file');
  fs.writeFileSync(path.join(dir, FILE), '{ "calendars": "yes" }'); await quiet('only true is a yes');
});

test('a yes taken back while the calendar is read: what comes in is not shown', async (t) => {
  let let1; const dir = folder(t), { web, id, c } = await calendar(t, dir, 'Work', gives(['Budget review', second(real()) + HOUR, 30]));
  const slowly = async (change) => { await tick(dir, true); later(); const call = c.call; c.call = async (...a) => { await new Promise((r) => { let1 = r; }); return call.apply(c, a); }; const got = look(dir); while (!let1) await new Promise((r) => setTimeout(r, 5)); await change(); let1(); let1 = null; c.call = call; return got; };
  for (const [why, change] of [['hidden', () => say('hide my day', dir)], ['forgotten', () => day.forget('everything')], ['switched off', () => setUse(dir, `service:${id}`, false)]]) {
    const got = await slowly(change); assert.deepEqual([told(got), got.pieces, got.missing], [false, [], []], why);
  }
  assert.ok(web.asked);
});

test('only an encrypted connection, the switches of the assistant and the one under Connectors hold', async (t) => {
  const dir = folder(t), { web, c, id } = await calendar(t, dir, 'Work', gives(['Budget review', second(real()) + HOUR, 30])), other = await calendar(t, dir, 'Home', gives(['Dentist', second(real()) + 2 * HOUR, 30]));
  await tick(dir, true); assert.deepEqual(titles(await look(dir)), ['Budget review', 'Dentist']);
  c.set({ encryptedOnly: true });
  const open = await look(dir); assert.deepEqual([told(open), open.pieces, open.missing], [false, [], []], 'read a moment ago, and still not over plain Wi-Fi');
  assert.deepEqual(titles(await look(dir, { encrypted: true })), ['Budget review', 'Dentist']);
  await tick(dir, false); const refused = await say('show my day on the first screen', dir); assert.equal(refused.tool, undefined); assert.match(refused.reply, /only over an encrypted connection/);
  c.set({ encryptedOnly: false }); await tick(dir, true);
  setUse(dir, `service:${id}`, false); later(); let n = web.asked; assert.deepEqual(titles(await look(dir)), ['Dentist']); assert.equal(web.asked, n, 'switched off for the assistant: not read');
  setUse(dir, `service:${id}`, true); await c.setTool(id, 'events', false); later(); n = web.asked; assert.deepEqual(titles(await look(dir)), ['Dentist']); assert.equal(web.asked, n, 'switched off under Connectors: not read');
  await c.setTool(other.id, 'events', false); const none = await look(dir); assert.deepEqual([told(none), none.missing], [false, []], 'that is no failure: the page lets go');
  await tick(dir, false); assert.match((await say('show my day on the first screen', dir)).reply, /switched off/);
});

test('the made-up calendar is never read nor shown, and a yes does not outlive the last calendar', async (t) => {
  const dir = folder(t), c = connectorsFor(dir), calls = [], call = c.call; c.call = (...a) => { calls.push(a[0]); return call.apply(c, a); };
  await c.addExample();
  assert.equal((await say('show my day on the first screen', dir)).tool?.kind, 'plug', 'says what to do'); await assert.rejects(async () => tick(dir, true), /Connect your calendar first/);
  assert.deepEqual(day.says(ctxOf(dir)), [], 'not offered either');
  fs.writeFileSync(path.join(dir, FILE), '{ "calendars": true }'); assert.deepEqual([told(await look(dir)), calls], [false, []]);
  const { id } = await calendar(t, dir, 'Work', gives(['Budget review', second(real()) + HOUR, 30])); assert.deepEqual(titles(await look(dir)), ['Budget review']); assert.deepEqual(calls, [id]);
  assert.equal(day.says(ctxOf(dir))[0].en, 'Hide my day');
  await c.remove(id); assert.ok(!fs.existsSync(path.join(dir, FILE))); await calendar(t, dir, 'Another', gives(['Dentist', second(real()) + HOUR, 30])); assert.equal(told(await look(dir)), false, 'connected later: asked anew');
});

test('a quiet read changes neither what a yes is compared with nor the count of questions', async (t) => {
  const dir = folder(t); let text = 'Buy tea', done = 0;
  const tool = (name, properties, readOnlyHint) => ({ name, annotations: { readOnlyHint }, inputSchema: { type: 'object', properties } });
  const driver = () => ({ stop() {}, tools: async () => [tool('list_tasks', {}, true), tool('update_task', { id: { type: 'string' }, note: { type: 'string' } }, false)], async call(name) { if (name === 'update_task') { done++; return { text: 'ok', data: {} }; } return { text: '', data: { tasks: [{ id: 'task-1', title: text }] } }; } });
  const make = async () => { const c = makeConnectors(folder(t), { drivers: { example: driver } }); await c.addExample(); await c.setTool('example', 'update_task', true).catch(() => {}); return c; };
  const c = await make(), change = (saw) => c.call('example', 'update_task', { id: 'task-1', note: 'x' }, { confirm: async () => true, saw });
  await c.call('example', 'list_tasks');
  const { saw } = await c.plan('example', 'update_task', { id: 'task-1', note: 'x' }); assert.equal(saw.length, 1, 'there is something to compare');
  await c.call('example', 'list_tasks', {}, { quiet: true }); await change(saw); assert.equal(done, 1, 'the yes given before is still good');
  text = 'Sell the house'; await c.call('example', 'list_tasks', {}, { quiet: true });
  await assert.rejects(change((await c.plan('example', 'update_task', { id: 'task-1', note: 'x' })).saw), (e) => e.code === 'changed', 'the person was shown something else'); assert.equal(done, 1);
  for (const confirm of [undefined, async () => true]) await assert.rejects(c.call('example', 'update_task', { id: 'task-1' }, { quiet: true, confirm }), (e) => e.code === 'needs-yes'); assert.equal(done, 1, 'nothing is changed quietly');
  const d = await make(); for (let i = 0; i < 25; i++) await d.call('example', 'list_tasks', {}, { quiet: true });
  for (let i = 0; i < 30; i++) await d.call('example', 'list_tasks'); await assert.rejects(d.call('example', 'list_tasks'), /too often/, 'the thirty questions of a minute are all there');
  for (let i = 0; i < 5; i++) await d.call('example', 'list_tasks', {}, { quiet: true }); await assert.rejects(d.call('example', 'list_tasks', {}, { quiet: true }), /too often/, 'and the quiet ones have a limit too');
  // and the day does read that way
  const { c: mine } = await calendar(t, dir, 'Work', gives(['Budget review', second(real()) + HOUR, 30])), how = [], call = mine.call; mine.call = (...a) => { how.push(a[3]); return call.apply(mine, a); };
  await tick(dir, true); await look(dir); assert.deepEqual(how.map((o) => o.quiet), [true]);
});

test('several calendars: each is read once, one event in two of them is one, and what is no meeting is left out', async (t) => {
  const dir = folder(t), at = second(real()) + HOUR, midnight = () => { const d = new Date(Date.now() - behind * HOUR); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + behind * HOUR; };
  const one = await calendar(t, dir, 'Work', gives(['Budget review', at, 30], ['Focus', at + HOUR, 30, '', 'TRANSP:TRANSPARENT'], ['On call', at - 30 * HOUR, 48 * 60], ['After midnight', midnight() + 24.5 * HOUR, 30], ['Tomorrow at nine', midnight() + 33 * HOUR, 30], ['Yesterday', midnight() - 2 * HOUR, 30], ['First thing', midnight() + 5 * MIN, 10]));
  const two = await calendar(t, dir, 'Home', gives(['Budget review', at, 30, 'Room 4'], ['', at + 2 * HOUR, 30]));
  await tick(dir, true); later(); let calls = 0; const call = one.c.call; one.c.call = (...a) => { calls++; return call.apply(one.c, a); };
  const [got, same] = await Promise.all([look(dir), look(dir)]); assert.equal(calls, 2, 'two pages at once: one look at each'); assert.deepEqual(same.pieces, got.pieces);
  for (let i = 0; i < 40; i++) await look(dir); assert.equal(calls, 2, 'one that asks often');
  assert.deepEqual(got.pieces.map((p) => [p.title, p.where, p.allDay]), [['On call', '', true], ['First thing', '', false], ['Budget review', 'Room 4', false], ['', '', false], ['After midnight', '', false]]);
  day.forget('everything'); await look(dir); assert.equal(calls, 4, 'forgotten, and read anew'); assert.ok(fs.existsSync(path.join(dir, FILE)), 'the yes is a setting and stays');
  assert.ok(two.web.asked);
});

test('a calendar that fails or hangs is named, and the others are shown', async (t) => {
  const dir = folder(t), now = second(real()), a = await calendar(t, dir, 'Work', gives(['Budget review', now + HOUR, 30])), b = await calendar(t, dir, 'Home', gives(['Dentist', now + 2 * HOUR, 30]));
  await tick(dir, true); const first = await look(dir); assert.deepEqual(titles(first), ['Budget review', 'Dentist']);
  const bad = () => [500, {}, 'Budget review went wrong'];
  // a copy of ten minutes ago is an answer, with its age
  b.web.give = bad; later(10 * MIN); const copy = await look(dir); assert.deepEqual([titles(copy), told(copy), copy.missing], [['Budget review', 'Dentist'], true, []]); assert.ok(Date.now() - oldest(copy) >= 10 * MIN, 'to the minute, not "just now"');
  later(2 * HOUR); const part = await look(dir); assert.deepEqual([told(part), titles(part), part.missing], [true, ['Budget review'], [b.id]]);
  a.web.give = bad; later(2 * HOUR); const none = await look(dir); assert.deepEqual([told(none), none.pieces, none.missing], [false, [], [a.id, b.id]]); assert.doesNotMatch(JSON.stringify(none), /Budget|Dentist/);
  // one that never answers takes three seconds, not more, and what it said within the hour stands
  ahead = 0; day.forget('everything'); a.web.give = gives(['Budget review', now + HOUR, 30]); await look(dir); const call = a.c.call; let stopped = false;
  a.c.call = (id, name, args, o) => (id === b.id ? new Promise((_, no) => { o.signal.addEventListener('abort', () => { stopped = true; no(new Error('Dentist')); }); }) : call.call(a.c, id, name, args, o));
  later(2 * MIN); const from = real(), slow = await look(dir), took = real() - from; assert.ok(took >= 2900 && took < 6000, String(took)); assert.ok(stopped, 'and is not waited for any longer');
  assert.deepEqual([told(slow), titles(slow), slow.missing], [true, ['Budget review', 'Dentist'], []]); assert.ok(Date.now() - oldest(slow) >= 2 * MIN, 'as old as its oldest part');
  const n = real(); await look(dir); assert.ok(real() - n < 1000, 'not asked again at once');
});

const SAID = {
  put: ['show my day on the first screen', 'Can you show my day on the first screen, please?', 'put my calendar on the home screen', "show what's next on the first screen", 'show me my next meeting on the first screen', 'I want my day on the first screen', 'I want to see my day on the first screen', '在首页显示我的日程', '把我的日程放到首页', '在首頁顯示我的行程', '首页显示日程'],
  away: ['hide my day', 'Hide my day.', 'please hide my calendar', 'stop showing my day', 'take my day off the first screen', 'turn off my day', "don't show my day any more", 'no longer show my day', '隐藏我的日程', '隱藏我的行程', '把日程从首页拿掉', '别在首页显示我的日程了', '我不想在首页看到我的日程了', '不想在首页看到日程了', '我不想再在首页看到我的日程', '我不要在首页显示日程了', '我不想在首頁看到我的行程了'],
  keep: ["don't hide my day", '别隐藏我的日程'],
  leave: ["don't show my day", "don't show my day on the first screen", "I don't want to see my day on the first screen", '首页不要显示我的日程', "I don't want my day on the first screen", '不要在首页显示我的日程', '不要顯示我的行程', '我不想在首页看到我的日程'],
  how: ['how do I hide my day?', 'how can I show my day on the first screen', '怎么隐藏我的日程？', '怎么在首页显示日程？', '隐藏日程怎么说'],
  nothing: ['show my day', 'what is on my day?', 'is my day on the first screen?', 'I had to hide my day from my boss', 'he said hide my day', 'did you hide my day?', 'should I hide my day', 'hide my day tomorrow', '提醒我隐藏我的日程', 'hide my day and set a timer for five minutes', 'remove my meetings', 'clear my calendar', 'cancel my meetings', 'hide the timer', 'show my list on the first screen', '显示我的日程', '取消我的会议', '我昨天把日程隐藏了', '首页能显示我的日程吗？'],
};
test('a hundred birthdays leave room for the one meeting, a moment without an end is passed on, and too many to read is said', async (t) => {
  const dir = folder(t), now = second(real()), whole = Array.from({ length: 120 }, (_, i) => [`Birthday ${i}`, now, 60]), body = ics(['Budget review', now + HOUR, 30], ['Pick up the children', now + 2 * HOUR, 0], ...whole), day1 = stamp(now).slice(0, 8);
  const { web, id } = await calendar(t, dir, 'Work', () => [200, { 'Content-Type': 'text/calendar' }, body.replace(/(SUMMARY:Birthday[^]*?)DTSTART:\S+(\r?\n)DTEND:\S+/g, `$1DTSTART;VALUE=DATE:${day1}$2DURATION:P1D`)]);
  await tick(dir, true); const got = await look(dir); assert.deepEqual(titles(got), ['Budget review', 'Pick up the children']); assert.equal(got.pieces[1].end, got.pieces[1].start);
  web.give = gives(...Array.from({ length: 501 }, (_, i) => [`Call ${i}`, now + i * MIN, 1])); later(2 * HOUR); assert.deepEqual([(await look(dir)).missing, (await look(dir)).pieces], [[id], []], 'not half of a day as if it was all');
});

test('one that is taken away goes at once, also while another does not answer; "hide my day" says that the reminders stay', async (t) => {
  const dir = folder(t), now = second(real()), a = await calendar(t, dir, 'Private', gives(['Clinic', now + HOUR, 30])), b = await calendar(t, dir, 'Work', gives(['Dentist', now + HOUR, 30])); b.web.give = () => [500, {}, '']; later(2 * HOUR); a.web.give = gives(['Clinic', now + 3 * HOUR, 30]);
  await tick(dir, true); let got = await look(dir); assert.deepEqual([titles(got), got.calendars.map((c) => c.id), got.missing], [['Clinic'], [a.id], [b.id]]);
  setUse(dir, `service:${a.id}`, false); got = await look(dir); assert.deepEqual([got.pieces, got.calendars, got.missing], [[], [], [b.id]]);
  fs.writeFileSync(path.join(dir, 'remembered.json'), JSON.stringify({ on: true, encryptedOnly: false, items: [] })); fs.writeFileSync(path.join(dir, 'reminders.json'), JSON.stringify({ items: [{ id: 'a', at: Date.now() + HOUR, label: 'Call Sam', lang: 'en' }] }));
  assert.equal((await say('hide my day', dir)).reply, 'Your calendar is no longer on the first screen. Your reminders stay there.'); assert.equal((await say('隐藏我的日程', dir, { zh: true, lang: 'zh' })).reply, '首页没有显示你的日历。提醒仍会显示。');
});

test('what a person says: an order, a refusal, a question and ordinary talk', async (t) => {
  await simplifier(); const dir = folder(t); await calendar(t, dir, 'Work', gives(['Budget review', second(real()) + HOUR, 30]));
  for (const [want, all] of Object.entries(SAID)) for (const text of all) {
    const zh = /[一-龥]/.test(text), ctx = ctxOf(dir, { text, zh, lang: zh ? 'zh' : 'en', talk: () => [] }), got = await featureFor(text, ctx);
    if (want === 'nothing') { assert.notEqual(got?.feature.name, 'day', text); continue; }
    assert.deepEqual([got?.feature.name, got?.asked.do], ['day', want], text);
    // what it does, when it is on and when it is not
    for (const on of [true, false]) {
      await tick(dir, on); const r = await got.feature.run(got.asked, ctx), is = day.pc['GET day-show'](ctx).on;
      const off = want === 'away' || (want === 'leave' && on);
      assert.equal(is, on && !off, text); assert.equal(r.tool?.do, want === 'put' && !on ? 'ask' : off ? 'gone' : undefined, text); assert.ok(r.reply, text);
    }
  }
  // a refusal puts the card away that is still open; and the chat on the computer has no card
  const { tool } = await say('show my day on the first screen', dir); await say("don't show my day", dir); assert.equal((await day.phone['POST day-yes'](ctxOf(dir), { body: { id: tool.id } })).ok, false);
  const desk = await say('show my day on the first screen', dir, { desk: true }); assert.equal(desk.tool, undefined); assert.match(desk.reply, /Connectors/);
});

test('the card fits the display in every language, and sends nothing before the tap', async () => {
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const names of [['Work'], ['Work', 'Family'], Array.from({ length: 9 }, (_, i) => `A calendar with a long name ${i}`), ['日'.repeat(40), 'Home']]) {
    const sent = []; let at = 0, open = false, answer = { ok: true };
    const tool = dayask.create({ now: () => at, open: () => { open = true; return true; }, leave: () => { open = false; }, redraw() {}, isOpen: () => open, tell: (s) => s, post: async (...a) => { sent.push(a); return answer; }, sure: async () => true });
    const fits = (why) => { const lines = tool.screen(); assert.ok(lines.length <= LINES, `${lang} ${why}: ${lines.length} lines`); for (const l of lines) assert.ok(widthOf(l) <= LINE_WIDTH, `${lang} ${why}: ${l}`); return lines.join('\n'); };
    const settle = () => new Promise((r) => setTimeout(r, 5));
    tool.take({ kind: 'dayask', do: 'ask', id: 'one', names, lang }); const card = fits('ask'); if (names.length < 3) assert.ok(card.includes(names[0].slice(0, 5)));
    if (names.length > 3) assert.match(card, /[2-9] more|另外 [2-9] 个|另外 [2-9] 個/, 'what has no room is counted');
    tool.tap(); await settle(); assert.deepEqual(sent, [], 'a tap that was meant for what was there before'); at += 1000; assert.ok(tool.asks()); tool.tap(); fits('busy'); await settle(); assert.deepEqual(sent, [['day-yes', { id: 'one' }]]); fits('done');
    tool.take({ kind: 'dayask', do: 'ask', id: 'two', names, lang }); tool.close(); await settle(); assert.deepEqual(sent.at(-1), ['day-no', { id: 'two' }]); fits('not');
    answer = { ok: false, en: 'Not done. Say it once more.', zh: '没有完成，请再说一次。' }; tool.take({ kind: 'dayask', do: 'ask', id: 'three', names, lang }); at += 1000; tool.tap(); await settle(); fits('over');
    assert.equal(tool.take({ kind: 'dayask', do: 'gone', text: 'Gone.', lang }), 'Gone.'); await settle(); assert.deepEqual(sent.at(-1), ['day-no', {}]);
  }
});

test('through the whole server: the card, the yes, the day, and off again', async (t) => {
  const web = await fakeCalendar(gives(['Budget review', second(real()) + HOUR, 30, 'Room 4'])), g = await together(); t.after(async () => { await g.close(); web.close(); });
  assert.match((await g.say('show my day on the first screen')).screen, /No calendar is connected/); await g.doubleTap();
  assert.ok((await g.call('pc/connect-calendar', { address: web.address, name: 'Work' })).ok);
  const page = () => g.call(`do/day?zone=${encodeURIComponent(ZONE)}`);
  assert.match((await g.say('show my day on the first screen')).screen, /^Show your day on the first screen\?[\s\S]*Work[\s\S]*Tap: yes/); assert.equal(told(await page()), false);
  assert.match(await g.doubleTap(), /Nothing was changed/); assert.equal(told(await page()), false); await g.doubleTap();
  await g.say('在首页显示我的日程'); assert.match(await g.tap(), /首页会显示你的日程/); assert.deepEqual(titles(await page()), ['Budget review']); await g.tap();
  assert.equal((await g.say("don't hide my day")).reply, 'Nothing was changed. Your calendar is on the first screen. To take it off, say: hide my day.'); assert.equal(told(await page()), true);
  assert.equal((await g.say('hide my day')).screen, 'Your calendar is no longer on the first screen.'); assert.deepEqual([told(await page()), (await page()).pieces], [false, []]);
  const at = async () => (await g.call('health')).dayAt, was = await at(); await g.call('pc/day-show', { on: true }); const on = await at(); await g.call('pc/day-show', { on: false }); assert.ok(was < on && on < await at(), 'open pages hear that it changed');
  assert.equal(g.sent.length, 0, 'no model had a part in any of it');
});

test('no title is logged, saved or given to a model, also when the calendar fails', async (t) => {
  const web = await fakeCalendar(gives(['Quastelhof', second(real()) + HOUR, 30, 'Zwirbelsaal'])); t.after(() => web.close());
  const w = await watched(t, { marks: ['Quastelhof', 'Zwirbelsaal'] }), headers = { 'Content-Type': 'application/json' }, page = () => w.get(`do/day?zone=${encodeURIComponent(ZONE)}`).then((r) => r.json);
  assert.equal((await w.post('pc/connect-calendar', { address: web.address, name: 'Work' }, { from: 'computer', headers })).json.ok, true);
  assert.notEqual((await w.post('pc/day-show', { on: true }, { headers })).status, 200, 'the tick is for the computer alone'); assert.equal(told(await page()), false);
  assert.equal((await w.post('pc/day-show', { on: true }, { from: 'computer', headers })).status, 200);
  const got = await page(); assert.deepEqual(got.pieces.map((p) => [p.title, p.where]), [['Quastelhof', 'Zwirbelsaal']]);
  web.give = () => [500, {}, 'Quastelhof']; await w.post('do/day-no', {}, { headers }); await w.post('pc/day-show', { on: true }, { from: 'computer', headers }); await page(); await w.ask('hide my day');
  for (const mark of ['Quastelhof', 'Zwirbelsaal']) w.stays(mark, { also: [web.address], model: false });
  assert.ok(!w.writes().some((e) => /Quastelhof/.test(JSON.stringify(e)))); assert.ok(w.writes().some((e) => e.file.includes(FILE)), 'the one thing that is written: the yes');
});
