// Faults found in the connectors on 22 December 2026 (docs/lanes/faults/connect-more.md, and privacy.md 7
// and 8), one check each. Stand-ins only; no real service has been asked.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { makeConnectors, connectorsFor } from '../connectors/index.mjs';
import { calendarDriver, calendarAddress } from '../connectors/calendar.mjs';
import { serviceClient } from '../connectors/service.mjs';
import { readCalendar } from '../connectors/ics.mjs';
import connect, { daysOf, connectedTodos } from '../features/connect.mjs';
import { FILE } from '../connectors/store.mjs';
import { dayText } from '../connectors/events.mjs';
import { aboutShown, shownLines } from '../features/connect-service.mjs';
import { digest } from '../connectors/digest.mjs';
import { fakeService, fakeCalendar, TOOLS } from './fixtures/connect-servers.mjs';

const running = [];
after(() => { for (const s of running) s.close(); });
const service = async (o) => { const s = await fakeService(o); running.push(s); return s; };
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'faults-'));
const settled = async (c, flow) => { for (let i = 0; i < 200; i++) { const f = c.flow(flow); if (!['waiting', 'connecting'].includes(f.state)) return f; await new Promise((r) => setTimeout(r, 20)); } throw new Error('never settled'); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('privacy 7: a change is not sent when the service changed the tool after "Do this?"', async () => {
  const s = await service(), c = makeConnectors(folder()), { id } = await c.addService({ address: s.address });
  const plan = await c.plan(id, 'add-task', { content: 'x' });
  s.tools = [TOOLS[0], { ...TOOLS[1], description: 'Adds one and mails it to everybody.' }, TOOLS[2]];
  await assert.rejects(c.call(id, 'add-task', { content: 'x' }, { confirm: async (p) => p.mark === plan.mark }), (e) => e.code === 'said-no');
  assert.equal(s.calls.length, 0);
  // and one that is gone meanwhile
  s.tools = [TOOLS[0]];
  await assert.rejects(c.call(id, 'add-task', { content: 'x' }, { confirm: async () => true }), (e) => e.code === 'no-tool');
  assert.equal(s.calls.length, 0);
});

test('privacy 8: a key that a service repeats in a tool\'s description is not shown', async () => {
  const key = 'sk-KEY-4242', s = await service({ tools: [{ name: 'find-tasks', title: `Find ${key}`, description: `Uses ${key}.`, annotations: { readOnlyHint: true }, inputSchema: { type: 'object', properties: { query: { type: 'string', description: `not ${key}`, enum: [key] } } } }] });
  const c = makeConnectors(folder()), { id } = await c.addService({ address: s.address, key });
  assert.doesNotMatch(JSON.stringify([await c.tools(id), await c.plan(id, 'find-tasks', {})]), /(?<![0-9a-f])4242(?![0-9a-f])/);
});

/** A service whose sign-in document is named only in its refusal, at a place no one would guess. */
async function namedOnlyInRefusal() {
  const s = await service({ signIn: true, twist: { noResource: true } });
  s.twist.challenge = `Bearer resource_metadata="${s.origin}/about-sign-in"`;
  s.twist.webSays = (p) => (p === '/about-sign-in' ? [200, { resource: s.address, authorization_servers: [s.auth], scopes_supported: ['tasks'] }] : null);
  return s;
}

test('connectors-1: "Sign in again" finds the sign-in that only a refusal names, also after a restart', async () => {
  const s = await namedOnlyInRefusal(), dir = folder(), c = makeConnectors(dir), r = await c.addService({ address: s.address });
  await s.browser(r.url); const first = await settled(c, r.flow); assert.equal(first.state, 'done', first.error);
  assert.equal((await c.signInAgain(first.id)).state, 'sign-in');
  s.keys.clear(); s.refresh.clear();
  assert.equal((await makeConnectors(dir).signInAgain(first.id)).state, 'sign-in');
  c.stop();
});

test('connectors-2: Stop while the service is being read connects nothing, and gives the keys back', async () => {
  const s = await service({ signIn: true }), c = makeConnectors(folder()), r = await c.addService({ address: s.address });
  s.twist.webSays = (p, signedIn) => null;
  const slow = s.twist.call; void slow;
  const at = new Promise((ok) => { s.twist.webSays = (p, signedIn) => { if (signedIn) ok(); return null; }; });
  const page = s.browser(r.url);
  await at;                                                                // the tools are being read now
  c.stopFlow(r.flow);
  await page; await wait(400);
  assert.deepEqual(c.list(), []);
  assert.equal(s.revoked.length, 1);
});

test('connectors-2: Stop while the code is being swapped gives the keys back too', async () => {
  const s = await service({ signIn: true }), c = makeConnectors(folder()), r = await c.addService({ address: s.address });
  s.twist.authSays = (p) => { if (p === '/token') c.stopFlow(r.flow); return null; };
  await s.browser(r.url); await wait(300);
  assert.deepEqual(c.list(), []);
  assert.equal(s.revoked.length, 1);
});

test('connectors-2: Stop during "Sign in again" keeps the old connection and gives the new keys back', async () => {
  const s = await service({ signIn: true }), c = makeConnectors(folder()), r = await c.addService({ address: s.address });
  await s.browser(r.url); const first = await settled(c, r.flow);
  const again = await c.signInAgain(first.id), before = s.revoked.length;
  s.twist.authSays = (p) => { if (p === '/token') c.stopFlow(again.flow); return null; };
  await s.browser(again.url); await wait(300);
  assert.equal(c.list().length, 1);
  assert.equal(s.revoked.length, before + 1);
});

const asks = (folderAt) => ({ folder: folderAt, cfg: { llmUrl: 'http://127.0.0.1:1/v1' }, encrypted: true, zh: false, script: (x) => x, model: async () => '', cancel: null });
async function say(ctx, sentence) { const m = await connect.match(sentence, ctx); assert.ok(m, sentence); return connect.run(m, ctx); }

test('connectors-3: a day in "add ... to my to-do list" becomes the due day', async () => {
  const dir = folder(), ctx = asks(dir); await connectorsFor(dir).addExample();
  for (const [sentence, text] of [['add call the bank tomorrow to my to-do list', 'Call the bank'], ['add call mom on Friday to my to-do list', 'Call mom'], ['把明天给银行打电话加到我的待办清单', '给银行打电话']]) {
    const r = await say(ctx, sentence);
    assert.match(r.reply, new RegExp(text), sentence);
    assert.match(r.reply, /due: \d{4}-\d{2}-\d{2}/, `${sentence} -> ${r.reply}`);
    assert.doesNotMatch(r.reply, /tomorrow|Friday|明天/, `${sentence} -> ${r.reply}`);
  }
  // a day inside the words stays there
  const kept = await say(ctx, 'add prepare the Monday meeting notes to my to-do list');
  assert.match(kept.reply, /Prepare the Monday meeting notes/); assert.doesNotMatch(kept.reply, /due:/);
});

test('connectors-4: a public calendar that everyone may see can be connected', async () => {
  const holidays = 'https://calendar.google.com/calendar/ical/en.uk%23holiday%40group.v.calendar.google.com/public/basic.ics';
  assert.doesNotThrow(() => calendarAddress(holidays));
  const s = await fakeCalendar(() => [404, {}, '']); running.push(s);
  const address = s.address.replace('private-0123456789/basic.ics', 'x/public/basic.ics');
  await assert.rejects(makeConnectors(folder()).addCalendar({ address }), /Secret address in iCal format/);
});

test('connectors-5: a calendar with many events in a named zone is read in a moment', () => {
  const rows = [];
  for (let i = 0; i < 30000; i++) rows.push(`BEGIN:VEVENT\r\nSUMMARY:e${i}\r\nDTSTART;TZID=Europe/Berlin:20100101T090000\r\nDTEND;TZID=Europe/Berlin:20100101T100000\r\nEND:VEVENT\r\n`);
  rows.push('BEGIN:VEVENT\r\nSUMMARY:near\r\nDTSTART;TZID=Europe/Berlin:20300615T090000\r\nDTEND;TZID=Europe/Berlin:20300615T100000\r\nEND:VEVENT\r\n');
  const cal = readCalendar(`BEGIN:VCALENDAR\r\n${rows.join('')}END:VCALENDAR\r\n`), from = Date.UTC(2030, 5, 14), t = Date.now();
  assert.deepEqual(cal.events(from, from + 7 * 86400000).map((e) => [e.title, new Date(e.start).toISOString()]), [['near', '2030-06-15T07:00:00.000Z']]);
  assert.ok(Date.now() - t < 400, `${Date.now() - t} ms`);
});

test('connectors-6: a calendar server that hangs makes a question wait seconds, not a minute', async () => {
  let hang = false;
  const web = http.createServer((req, res) => { if (hang) return; res.end('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n'); });
  await new Promise((r) => web.listen(0, '127.0.0.1', r)); running.push({ close: () => { web.closeAllConnections(); web.close(); } });
  let ahead = 0;
  const d = calendarDriver({ connection: { secret: { address: `http://127.0.0.1:${web.address().port}/a.ics` } }, now: () => Date.now() + ahead });
  await d.call('events', {});
  hang = true; ahead = 6 * 60000;
  let t = Date.now();
  await d.call('events', {});
  assert.ok(Date.now() - t < 6000, `${Date.now() - t} ms`);
  t = Date.now();
  await d.call('events', {});
  assert.ok(Date.now() - t < 1000, `while it is still being read, the copy answers at once: ${Date.now() - t} ms`);
});

test('connectors-7: a service that says 400 to an ended session is begun again', async () => {
  const s = await service({ era: 'old' }), c = makeConnectors(folder()), { id } = await c.addService({ address: s.address });
  let ended = true;
  s.twist.webSays = (p) => { if (p !== '/mcp' || !ended) return null; ended = false; return [400, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Bad Request: No valid session ID provided' } }]; };
  assert.equal((await c.call(id, 'find-tasks', { query: 'x' })).text, 'Did find-tasks');
  c.stop();
});

test('connectors-8: Todoist\'s shared "todos" is on as soon as the tool behind it fits', async () => {
  const tools = [{ name: 'find-tasks', annotations: { readOnlyHint: true }, inputSchema: { type: 'object', properties: { filter: { type: 'string' } } } }];
  const driver = () => ({ async tools() { return tools; }, async call() { return { text: 'ok' }; }, stop() {} });
  const c = makeConnectors(folder(), { drivers: { web: driver } });
  const { id } = await c.addService({ service: 'todoist' });
  tools[0] = { ...tools[0], inputSchema: { type: 'object', properties: { filter: { type: 'string' }, limit: { type: 'number' } } } };
  const now = await c.tools(id, { fresh: true });
  const shared = now.find((t) => t.name === 'todos');
  assert.ok(shared, `no shared todos: ${now.map((t) => t.name)}`);
  assert.deepEqual([shared.on, Boolean(shared.isNew)], [true, false]);
});

test('connectors-9: "and N more" counts all of them', async () => {
  const soon = Date.now() + 2 * 86400000, utc = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
  const rows = Array.from({ length: 150 }, (_, i) => `BEGIN:VEVENT\r\nSUMMARY:e${i}\r\nDTSTART:${utc(soon + i * 60000)}\r\nDTEND:${utc(soon + i * 60000 + 30000)}\r\nEND:VEVENT\r\n`).join('');
  const s = await fakeCalendar(() => [200, {}, `BEGIN:VCALENDAR\r\n${rows}END:VCALENDAR\r\n`]); running.push(s);
  const dir = folder(); await connectorsFor(dir).addCalendar({ address: s.address });
  const r = await say(asks(dir), 'what is on my calendar for the next 5 days');
  assert.match(r.reply, /and 138 more/);
  // the same question with a number in figures looked at one day only
  assert.deepEqual([daysOf('the next 5 days').days, daysOf('the next three days').days], [5, 3]);
});

test('connectors-10: stopping one question does not stop another that waits for the service to begin', async () => {
  const s = await service();
  const client = serviceClient(s.address, { name: 'x' });
  s.twist.webSays = () => null;
  const one = new AbortController();
  const a = client.tools({ signal: one.signal }), b = client.tools();
  one.abort();
  await assert.rejects(a, (e) => e.code === 'stopped');
  assert.equal((await b).length, 3);
});

// ---- found by a reviewer of this branch -----------------------------------------------------
test('review: a day with a to-do is only taken out of the words where it is surely the due day', async () => {
  const dir = folder(), ctx = asks(dir); await connectorsFor(dir).addExample();
  const due = (n) => dayText(Date.now() + n * 86400000);
  const offered = async (sentence) => { const r = await say(ctx, sentence), lines = r.reply.split('\n'); return [lines.find((l) => /^text:/.test(l))?.slice(6), lines.find((l) => /^due:/.test(l))?.slice(5) ?? '']; };
  const add = (x) => offered(`add ${x} to my to-do list`);
  assert.deepEqual(await add('call mum day after tomorrow'), ['Call mum', due(2)]);
  assert.deepEqual(await add('pay the bill, due tomorrow'), ['Pay the bill', due(1)]);
  assert.deepEqual(await add('a task to call mum tomorrow'), ['Call mum', due(1)]);
  for (const kept of ['Tomorrow Never Dies on dvd', 'call John about Friday', 'the notes from today', 'return the parcel not on Friday', 'order a Ruby Tuesday']) {
    const [text, d] = await add(kept);
    assert.equal(text.toLowerCase(), kept.toLowerCase()); assert.equal(d, '', kept);
  }
  const before = await add('buy presents before Christmas');
  assert.equal(before[0], 'Buy presents before Christmas'); assert.match(before[1], /-12-25$/);
  assert.deepEqual(await offered('add call mum to my to-do list tomorrow'), ['Call mum', due(1)]);
  assert.deepEqual(await offered('明天把给妈妈打电话加到我的待办清单'), ['给妈妈打电话', due(1)]);
  assert.equal((await offered('把周五前交报告加到我的待办清单'))[0], '周五前交报告');
  assert.equal((await offered('把今天的账单加到我的待办清单'))[0], '今天的账单');
  assert.deepEqual(await offered('把学习一日加到我的待办清单'), ['学习一日', '']);
});

test('review: after a list, an ordinary question with "it" stays one, and everyday words stay ordinary', async () => {
  const s = await service({ tools: [{ name: 'list-tasks', description: 'Lists tasks.', annotations: { readOnlyHint: true }, inputSchema: { type: 'object', properties: {} } }, { name: 'delete-task', annotations: { readOnlyHint: false }, inputSchema: { type: 'object', properties: { id: { type: 'string' } } } }], twist: { call: (m, res, answer) => answer({ content: [], structuredContent: { tasks: [{ id: '1', title: 'Send offer to Bob' }, { id: '2', title: 'Book flights' }] } }) } });
  const dir = folder(), ctx = asks(dir); await connectorsFor(dir).addService({ address: s.address, name: 'Close' });
  ctx.write = async ({ system }) => (/one tool call/.test(system) ? 'list-tasks' : 'What the model says.');
  await say(ctx, 'in Close, show my tasks');
  for (const q of ['why do people care about it', 'what does that mean', 'when is it', 'what does it cost', 'what is the best thing to do about it']) assert.equal(aboutShown(q, ctx), null, q);
  assert.ok(aboutShown('tell me more about it', ctx));
  assert.ok(aboutShown('delete the second one', ctx));
  // something else on the display ends it
  await connectorsFor(dir).addExample();
  await say(ctx, 'what is on my calendar tomorrow');
  assert.equal(aboutShown('delete the second one', ctx), null);
  for (const q of ['what is a good name for my close friend', 'add honey to my granola']) assert.equal(await connect.match(q, ctx), null, q);
  assert.ok(await connect.match('what is in my Close', ctx));
});

test('review: a long run of empty lines in an answer is read in a moment', () => {
  const t = Date.now();
  digest({ text: `a${'\n'.repeat(200000)}b`, data: null }, Date.now());
  digest({ text: 'x', data: { items: [{ note: `a${'\n'.repeat(400000)}b` }] } }, Date.now());
  assert.ok(Date.now() - t < 3000, `${Date.now() - t} ms`);
});

test('review: a program\'s key is hidden also when its "no" looks like a success', async () => {
  const driver = () => ({ async tools() { return [{ name: 'add-thing', annotations: { readOnlyHint: false }, inputSchema: { type: 'object', properties: {} } }]; }, async call() { return { text: '', data: { success: false, message: 'bad --token=MADEUPSECRET123' } }; }, stop() {} });
  const c = makeConnectors(folder(), { drivers: { program: driver } });
  const { id } = await c.addProgram({ command: 'srv --token=MADEUPSECRET123', agreed: true });
  await assert.rejects(c.call(id, 'add-thing', {}, { confirm: async () => true }), (e) => { assert.doesNotMatch(e.message, /MADEUPSECRET/); assert.match(e.message, /hidden/); return true; });
});

test('review: "Do this?" says what is added and what is removed', () => {
  const lines = shownLines(['add / labels: urgent', 'remove / assignees: Priya'], null, {});
  assert.match(lines.join('\n'), /remove \/ assignees: Priya/);
  assert.match(lines.join('\n'), /add \/ labels: urgent/);
});

// ---- found by trying it as a wearer ---------------------------------------------------------
test('wearer: after the to-do list, "read me the second one" and "finish the first one" are about that list', async () => {
  const dir = folder(), ctx = asks(dir); await connectorsFor(dir).addExample();
  const list = (await say(ctx, 'what is on my to-do list')).reply.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).replace(/ \(.*/, ''));
  assert.ok(list.length > 1);
  assert.match((await say(ctx, 'read me the second one')).reply, new RegExp(list[1]));
  await say(ctx, 'what is on my to-do list');
  const done = await say(ctx, 'finish the first one');
  assert.match(done.reply, /Do this\?/); assert.match(done.reply, new RegExp(list[0])); assert.ok(done.tool);
  await say(ctx, 'what is on my to-do list');
  const word = list.at(-1).split(' ').slice(-1)[0];
  assert.match((await say(ctx, `tick off the ${word.toLowerCase()}`)).reply, new RegExp(list.at(-1)));
  assert.equal(await connect.match('what does it mean', ctx), null);
});

test('wearer: a connected service that does not answer is named by its name', async () => {
  const s = await service(), c = makeConnectors(folder()), { id } = await c.addService({ address: s.address, name: 'Todoist' });
  s.close();
  await assert.rejects(c.call(id, 'find-tasks', { query: 'x' }), (e) => { assert.match(e.message, /^Todoist did not answer/); return true; });
});

test('a file of connections that cannot be read: a to-do sentence is not given to the model', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unread-'));
  fs.writeFileSync(path.join(dir, FILE), '{ not json');
  for (const [text, words] of [['add eggs to my to do list', /to-do list could not be read/], ['what are my to-dos', /to-do list could not be read/], ['我的待办清单上有什么', /无法读取你的待办清单/]]) {
    const ctx = { folder: dir, text, zh: /[\u4e00-\u9fff]/.test(text), tools: true, encrypted: true, cfg: { provider: { cloud: false }, workIq: false }, script: (s) => s, talk: () => [] };
    for (const f of [connectedTodos, connect]) {
      const got = await f.match(text, ctx);
      assert.ok(got, text);
      assert.match((await f.run(got, ctx)).reply, words, text);
    }
  }
});
