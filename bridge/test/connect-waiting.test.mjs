// "What is on my to-do list?" with nothing connected: the question waits (features/connect.mjs, glasses/plug.js), the
// computer's screen is sent to the button (panel/connect.js), and once it is connected a tap asks it. Everything runs
// against stand-ins on this computer (fixtures/connect-servers.mjs); no real service or account has been tried.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import feature, { waitingQuestion } from '../features/connect.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { calendarAddress } from '../connectors/calendar.mjs';
import { makeTools } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { calendarPaste } from '../panel/connect.js';
import { fakeService, fakeCalendar } from './fixtures/connect-servers.mjs';

const running = [];
after(() => { for (const s of running) s.close(); });
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'waiting-'));
const LOCAL = { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', workIq: false };
const ctxFor = (dir, text = '', more = {}) => ({ folder: dir, text, zh: /[\u4e00-\u9fff]/.test(text), lang: 'en', tools: true, cfg: LOCAL, encrypted: true, script: (s) => s, talk: () => [], ...more });
async function say(dir, text, more) { const ctx = ctxFor(dir, text, more), got = await feature.match(text, ctx); return got ? feature.run(got, ctx) : null; }
const phone = (dir, name, { body, t } = {}) => feature.phone[`${body ? 'POST' : 'GET'} ${name}`](ctxFor(dir), { body, query: new URLSearchParams(t ? { t } : {}) });
const wanted = (dir, page = 'a') => feature.pc['GET connect-wanted'](ctxFor(dir), { query: new URLSearchParams({ page }) });
const todoist = async (dir) => { const s = await fakeService(); running.push(s); return connectorsFor(dir).addService({ service: 'todoist', address: s.address, elder: true, name: 'Tasks' }); };
const calendar = async (dir) => { const s = await fakeCalendar(() => [200, { 'Content-Type': 'text/calendar' }, 'BEGIN:VCALENDAR\nEND:VCALENDAR\n']); running.push(s); return connectorsFor(dir).addCalendar({ address: s.address }); };

/** The glasses, wired to the computer's addresses. */
function glasses(dir) {
  let clock = 1000000;
  const drawn = [], asked = [], posts = [];
  const tools = makeTools({
    current: () => tools.note,                                   // the first screen shows its lines
    draw: (t) => drawn.push(t), now: () => clock, ask: (t) => asked.push(t), hear: async () => false, deaf() {},
    get: async (route) => { const [name, q] = route.split('?'); return phone(dir, name, { t: new URLSearchParams(q).get('t') }); },
    post: async (name, body) => { posts.push([name, body]); return phone(dir, name, { body }); },
  });
  const settle = () => new Promise((r) => setTimeout(r, 30));
  return { tools, drawn, asked, posts, screen: () => drawn.at(-1), async later(ms = 2000) { clock += ms; tools.tick(); await settle(); tools.tick(); }, async tap() { clock += 700; tools.tap(); await settle(); } };
}

test('question, tap, connected, tap: the question is asked, and nothing is looked up before', async () => {
  const dir = folder(), g = glasses(dir), r = await say(dir, 'What is on my to-do list?');
  assert.match(r.reply, /No to-do list is connected yet/);
  assert.deepEqual([r.tool.kind, r.tool.what, r.tool.question], ['plug', 'todos', 'What is on my to-do list?']);
  assert.deepEqual(await wanted(dir), { ok: true }, 'the computer is told nothing before the tap');
  g.tools.take({ ...r.tool, lang: 'en' });
  assert.match(g.screen(), /No to-do list yet[\s\S]*Connectors, then To-dos[\s\S]*keep your question[\s\S]*Tap: show it there {3}Double tap: not now/);
  await g.tap();
  assert.match(g.screen(), /Now on your computer/);
  const w = await wanted(dir);
  assert.deepEqual([w.kind, w.tap, w.waits, w.ticket, w.answered], ['todos', 1, true, r.tool.ticket, undefined]);
  assert.doesNotMatch(JSON.stringify(w), /to-do list\?/, 'the words of the question are not sent to the page');
  assert.deepEqual(await wanted(dir, 'b'), { ok: true }, 'one page at a time');
  // another question in between: it goes on waiting, and the first screen says so
  g.tools.away();
  assert.match(g.tools.note, /Waiting: to-do list/);
  const { id } = await todoist(dir);
  const before = g.drawn.length;
  await g.later(11000);
  assert.deepEqual([g.tools.open, g.drawn.length], ['', before], 'the news covers nothing');
  assert.match(g.tools.note, /Tasks is connected/);
  g.tools.down();
  assert.match(g.screen(), /Tasks is connected[\s\S]*"What is on my to-do list\?"[\s\S]*Tap: answer it {3}Double tap: close/);
  assert.equal((await wanted(dir)).answered, id);
  assert.deepEqual(g.asked, []);
  await g.tap();
  assert.deepEqual(g.asked, ['What is on my to-do list?']);
  assert.equal(g.tools.open, '');
});

test('the same for a calendar; a to-do list does not answer it, and it waits on', async () => {
  const dir = folder(), g = glasses(dir), r = await say(dir, 'What is on my calendar tomorrow?');
  assert.equal(r.tool.what, 'calendar');
  g.tools.take({ ...r.tool, lang: 'en' });
  await g.tap();
  await todoist(dir);
  await g.later();
  assert.match(g.screen(), /Now on your computer[\s\S]*Tasks is connected/);
  await calendar(dir);
  await g.later();
  assert.match(g.screen(), /Your calendar is connected[\s\S]*"What is on my calendar tomorrow\?"/);
});

test('"connect Todoist" without a question, in both languages, and only what is in the catalog', async () => {
  const dir = folder();
  for (const [text, what, name] of [['Connect Todoist', 'service', 'Todoist'], ['连接 Todoist', 'service', 'Todoist'], ['connect my calendar', 'calendar', ''], ['连接我的日历', 'calendar', ''], ['Connect my to-do list', 'todos', ''], ['连接待办清单', 'todos', ''], ['connect Google Calendar', 'calendar', '']]) {
    const r = await say(dir, text);
    assert.deepEqual([r.tool?.what, r.tool?.name, r.tool?.question], [what, name, ''], text);
  }
  assert.equal((await say(dir, 'How do I connect Todoist?')).tool, undefined, 'a question about how is answered in words');
  assert.equal((await say(dir, 'Connect Todoist', { tools: false })).tool, undefined, 'a screen without tools has the sentence');
  assert.equal((await say(dir, 'connect my calendar', { cfg: { ...LOCAL, workIq: true } })).tool, undefined);
  assert.equal((await say(dir, 'Connect Todoist', { cfg: { ...LOCAL, workIq: true } })).tool.name, 'Todoist');
  const g = glasses(dir), r = await say(dir, '连接 Todoist');
  g.tools.take({ ...r.tool, lang: 'zh' });
  assert.match(g.screen(), /连接 Todoist[\s\S]*电脑上：“连接”→“Todoist”/);
  assert.doesNotMatch(g.screen(), /问题/);
  await g.tap();
  assert.equal((await wanted(dir)).service, 'todoist');
  assert.equal((await wanted(dir)).waits, false);
});

test('an old ticket, a made-up one, a double tap and "forget everything" end it; after ten minutes it asks to ask again', async (t) => {
  const dir = folder(), first = (await say(dir, 'What is on my to-do list?')).tool, second = (await say(dir, 'What is on my calendar?')).tool;
  assert.deepEqual(await phone(dir, 'connect-state', { t: first.ticket }), { state: 'over' }, 'a newer one takes its place');
  assert.deepEqual(await phone(dir, 'connect-want', { body: { ticket: 'made-up', service: '../secrets' } }), { ok: false });
  assert.equal((await phone(dir, 'connect-state', { t: second.ticket })).state, 'waiting');
  assert.equal(waitingQuestion.held().memory, true);
  waitingQuestion.forget('idle');
  assert.ok(waitingQuestion.held(), 'the idle time does not end it');
  waitingQuestion.forget('everything');
  assert.equal(waitingQuestion.held(), null);
  assert.deepEqual(await phone(dir, 'connect-state', { t: second.ticket }), { state: 'over' });
  const g = glasses(dir), r = await say(dir, 'What is on my to-do list?');
  g.tools.take({ ...r.tool, lang: 'en' });
  await g.tap();
  g.tools.close(); await new Promise((ok) => setTimeout(ok, 30));
  assert.deepEqual(await wanted(dir), { ok: true });
  assert.deepEqual(await phone(dir, 'connect-state', { t: r.tool.ticket }), { state: 'over' });
  // ten minutes
  const late = await say(dir, 'What is on my to-do list?');
  await phone(dir, 'connect-want', { body: { ticket: late.tool.ticket } });
  const at = Date.now();
  t.mock.method(Date, 'now', () => at + 11 * 60000);
  assert.deepEqual(await phone(dir, 'connect-state', { t: late.tool.ticket }), { state: 'over' });
  assert.deepEqual(await wanted(dir), { ok: true });
  await todoist(dir);
  assert.equal((await phone(dir, 'connect-state', { t: late.tool.ticket })).state, 'late');
});

test('what the plug shows fits the display, in the three languages', async () => {
  const dir = folder(), r = await say(dir, 'What is on my to-do list?');
  for (const lang of ['en', 'zh', 'zh-Hant']) {
    const g = glasses(dir);
    g.tools.take({ ...r.tool, question: 'and the one after that '.repeat(12), lang });
    const lines = g.screen().split('\n');
    assert.ok(lines.length <= LINES && lines.every((l) => widthOf(l) <= LINE_WIDTH), g.screen());
    g.tools.close();
  }
});

test('a pasted address of a calendar is known; anything else is left alone, and the explanations are the computer\'s', () => {
  for (const [text, words] of [['https://calendar.google.com/calendar/ical/x%40y.com/private-0123/basic.ics', /Google calendar/], ['webcal://p01-caldav.icloud.com/published/2/abc', /iCloud/], ['https://outlook.live.com/owa/calendar/0/1/calendar.html', /Outlook/], ['https://example.com/team/feed.ics', /calendar address/]]) {
    const said = calendarPaste(text);
    assert.deepEqual([said.wrong, said.address], [false, text]);
    assert.match(said.say, words);
  }
  for (const text of ['buy milk', 'https://example.com/a/news.html', 'https://www.google.com/search?q=calendar.ics+help', 'see https://example.com/x.ics', 'https://mcp.example.com/mcp', 'https://www.icloud.com/photos']) assert.equal(calendarPaste(text), null, text);
  for (const text of ['https://calendar.google.com/calendar/u/0/r', 'https://outlook.live.com/calendar/0/view/month', 'https://www.icloud.com/calendar/']) {
    const said = calendarPaste(text);
    assert.equal(said.wrong, true, text);
    assert.throws(() => calendarAddress(text), (e) => e.message === said.say, text);
  }
});

test('a tap that may be the first half of Even\'s menu does nothing until it is surely a tap, and the question outlives "connect my calendar"', async () => {
  const dir = folder(), r = await say(dir, 'What is on my calendar tomorrow?'), posts = [];
  let clock = 1000000, answer;
  const tools = makeTools({ draw() {}, now: () => clock, ask() {}, hear: async () => false, deaf() {}, sure: () => new Promise((ok) => { answer = ok; }), get: async () => ({ state: 'waiting' }), post: async (name) => { posts.push(name); return { ok: true }; } });
  tools.take({ ...r.tool, lang: 'en' });
  clock += 700; tools.tap(); tools.untap(); answer(false);
  await new Promise((ok) => setTimeout(ok, 30));
  assert.deepEqual(posts, []);
  const again = await say(dir, 'connect my calendar');
  assert.deepEqual([again.tool.question, again.tool.keep], ['', true]);
  tools.take({ ...again.tool, lang: 'en' });
  assert.ok(tools.open);
});

test('no calendar: the glasses name what to press on the computer, and after the tap the key line offers only what works', async () => {
  const dir = folder(), r = await say(dir, 'What is on my calendar?'), g = glasses(dir);
  g.tools.take({ ...r.tool, lang: 'en' });
  const all = () => g.screen().replace(/\n/g, ' ');
  assert.match(all(), /No calendar is connected.*Connectors, then Your calendar, Connect/);
  await g.tap();
  assert.match(all(), /Connectors, then Your calendar, Connect.*Double tap: not now$/);
  assert.doesNotMatch(all(), /button is waiting/i);
});
