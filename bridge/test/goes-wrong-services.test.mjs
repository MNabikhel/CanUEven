// Something connected goes wrong on its side: a key taken back, a tool gone, a program that stops, the sign-in page of a
// network in the way, one calendar of two that no longer answers. What the person is told has to be true and say what to do.
// Stand-ins only; no real service has been asked.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { connectorsFor } from '../connectors/index.mjs';
import feature from '../features/connect.mjs';
import { fakeService, fakeCalendar } from './fixtures/connect-servers.mjs';

const running = [];
after(() => { for (const s of running) s.close(); });
const service = async (o) => { const s = await fakeService(o); running.push(s); return s; };
const calendar = async (give) => { const s = await fakeCalendar(give); running.push(s); return s; };
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'wrong-'));
const ctxOf = (dir, replies = [], more = {}) => ({ folder: dir, cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', workIq: false }, zh: false, lang: 'en', encrypted: true, script: (t) => t, shows() {}, async write() { return replies.shift() ?? 'Found.'; }, ...more });
const say = async (text, ctx) => { const got = await feature.match(text, ctx); return got ? feature.run(got, ctx) : null; };
const tap = (ctx, id) => feature.phone['POST connect-yes'](ctx, { body: { id } });

const TOOLS = [
  { name: 'find-tasks', description: 'Finds tasks.', annotations: { readOnlyHint: true }, inputSchema: { type: 'object', properties: { query: { type: 'string' } } } },
  { name: 'add-task', description: 'Adds one.', annotations: { readOnlyHint: false }, inputSchema: { type: 'object', required: ['content'], properties: { content: { type: 'string' } } } },
];
/** A connected service called Tasks, and a way to get as far as "Do this?". */
async function tasks({ key = '' } = {}) {
  const s = await service({ tools: TOOLS }), dir = folder(), c = connectorsFor(dir), { id } = await c.addService({ address: s.address, name: 'Tasks', ...(key ? { key } : {}) });
  const offered = async () => (await say('In Tasks, add buy milk', ctxOf(dir, ['add-task\ncontent: buy milk']))).tool.id;
  const ask = async () => (await say('In Tasks, find milk', ctxOf(dir, ['find-tasks\nquery: milk']))).reply;
  return { s, dir, c, id, offered, ask };
}

test('a key that was taken back stays marked, however often it is asked', async () => {
  const { s, c, ask } = await tasks({ key: 'abc123456' });
  s.twist.webSays = () => [401, {}];
  for (let i = 0; i < 4; i++) { assert.match(await ask(), /does not accept its key any more/); assert.equal(c.list()[0].state, 'sign-in', `question ${i + 1}`); }
  // the same through the use an app makes of it, which asks for no list first: there the mark went every second time
  for (let i = 0; i < 3; i++) { await assert.rejects(c.call(c.list()[0].id, 'find-tasks', { query: 'x' })); assert.equal(c.list()[0].state, 'sign-in', `use ${i + 1}`); }
  s.twist.webSays = null;
  assert.match(await ask(), /Found/);
  assert.equal(c.list()[0].state, 'ready', 'all is well again');
});

test('a calendar address that ended stays marked, also after its page under Connectors was opened', async () => {
  const cal = await calendar(() => [200, {}, 'BEGIN:VCALENDAR\nEND:VCALENDAR\n']), c = connectorsFor(folder()), { id } = await c.addCalendar({ address: cal.address });
  cal.give = () => [404, {}, 'x']; c.stop();
  for (let i = 0; i < 3; i++) { await assert.rejects(c.call(id, 'events', {})); assert.equal(c.list()[0].state, 'sign-in', `question ${i + 1}`); }
  await c.tools(id);
  assert.equal(c.list()[0].state, 'sign-in');
});

test('the tap: when nothing was sent, that is said first', async () => {
  const gone = await tasks(), offer = await gone.offered();
  gone.s.close();
  const r = await tap(ctxOf(gone.dir), offer);
  assert.match(r.en, /^Nothing was changed\. Tasks did not answer\./); assert.match(r.zh, /^没有做任何更改。Tasks /);
  for (const [status, words] of [[401, /does not accept its key/], [429, /asked too often/], [403, /does not let you in/]]) {
    const x = await tasks({ key: 'abc123456' }), id = await x.offered();
    x.s.twist.call = (m, res) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end('{}'); };
    const out = await tap(ctxOf(x.dir), id);
    assert.match(out.en, /^Nothing was changed\. /, `${status}: ${out.en}`); assert.match(out.en, words);
  }
  // cut off after it was sent: nobody knows, and it must not say that nothing was changed
  const cut = await tasks(), id = await cut.offered();
  cut.s.twist.call = (m, res) => res.socket.destroy();
  const out = await tap(ctxOf(cut.dir), id);
  assert.match(out.en, /^Tasks gave no proper answer\. It may have been done/);
});

test('the tap: a tool that is gone, and a service that was disconnected, are said in words', async () => {
  const x = await tasks(), offer = await x.offered();
  x.s.tools = [TOOLS[0]];
  const r = await tap(ctxOf(x.dir), offer);
  assert.equal(r.en, 'Nothing was changed. Tasks no longer offers that. Say it again, or do it in Tasks itself.');
  assert.equal(r.zh, '没有做任何更改。Tasks 现在不提供这个功能了。请再说一次，或者直接在 Tasks 里操作。');
  const y = await tasks(), other = await y.offered();
  await y.c.remove(y.id);
  const d = await tap(ctxOf(y.dir), other);
  assert.equal(d.en, 'Not done: this was disconnected or switched off meanwhile.');
});

test('a service that renamed a tool is asked for its list again, not told "no such tool" for ever', async () => {
  const x = await tasks();
  assert.match(await x.ask(), /Found/);
  x.s.tools = [{ ...TOOLS[0], name: 'search-tasks' }, TOOLS[1]];
  x.s.twist.call = (m, res, answer) => (x.s.tools.some((t) => t.name === m.params.name) ? answer({ content: [{ type: 'text', text: 'ok' }] }) : (res.writeHead(200, { 'Content-Type': 'application/json' }), res.end(JSON.stringify({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'Unknown tool' } }))));
  await x.ask();
  assert.deepEqual((await x.c.tools(x.id)).map((t) => [t.name, t.isNew ?? false]), [['search-tasks', true], ['add-task', false]]);
});

test('a sign-in page of the network in place of the service: said so, and a change that was sent may have been done', async () => {
  const x = await tasks(), offer = await x.offered();
  x.s.twist.html = true;
  const said = 'Tasks sent a web page instead of an answer. If this network has a sign-in page, sign in there, then ask again. If not, look in its help pages for a new address.';
  assert.equal(await x.ask(), said);
  assert.equal((await tap(ctxOf(x.dir), offer)).en, `Nothing was changed. ${said}`);
  x.s.twist.html = false; x.s.twist.redirect = 'http://portal.invalid/login';
  assert.equal(await x.ask(), said);
  x.s.twist.redirect = null;
  const again = await x.offered();
  x.s.twist.call = (m, res) => { res.writeHead(302, { Location: 'http://portal.invalid/' }); res.end(); };
  assert.match((await tap(ctxOf(x.dir), again)).en, /It may have been done/);
});

test('a program that stops is named, without what it printed for programmers', async () => {
  const dir = folder(), c = connectorsFor(dir), file = path.join(dir, 'box.mjs'), mode = path.join(dir, 'crash');
  fs.writeFileSync(file, `import readline from 'node:readline'; import fs from 'node:fs';
const say = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
readline.createInterface({ input: process.stdin }).on('line', (l) => { const m = JSON.parse(l); if (m.id === undefined) return;
  if (m.method === 'initialize') return say({ jsonrpc: '2.0', id: m.id, result: {} });
  if (m.method === 'tools/list') return say({ jsonrpc: '2.0', id: m.id, result: { tools: ${JSON.stringify(TOOLS)} } });
  if (fs.existsSync(${JSON.stringify(mode)})) { console.error('TypeError: boom\\n    at file:///box.mjs:3:1'); process.exit(1); }
  say({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: 'ok' }] } }); });`);
  await c.addProgram({ command: `"${process.execPath}" "${file}"`, name: 'Box', agreed: true });
  const stopped = 'The program "Box" stopped. Ask again. If it stops again, check on the computer that it is still installed.';
  const offer = (await say('In Box, add buy milk', ctxOf(dir, ['add-task\ncontent: buy milk']))).tool.id;
  fs.writeFileSync(mode, '');
  assert.match((await tap(ctxOf(dir), offer)).en, /It may have been done/);
  assert.equal((await say('In Box, find milk', ctxOf(dir, ['find-tasks\nquery: milk']))).reply, stopped);
  fs.rmSync(mode);
  assert.match((await say('In Box, find milk', ctxOf(dir, ['find-tasks\nquery: milk']))).reply, /Found/, 'it is started again by itself');
  const next = (await say('In Box, add buy milk', ctxOf(dir, ['add-task\ncontent: buy milk']))).tool.id;
  fs.rmSync(file);                                                        // uninstalled
  assert.equal((await tap(ctxOf(dir), next)).en, `Nothing was changed. ${stopped}`);
  c.stop();
});

const tomorrow = () => { const d = new Date(Date.now() + 86400000); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
const ics = (title) => `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:${title}\nDTSTART:${tomorrow()}T160000\nDTEND:${tomorrow()}T164500\nSUMMARY:${title}\nEND:VEVENT\nEND:VCALENDAR\n`;
const gives = (title) => () => [200, { 'Content-Type': 'text/calendar' }, ics(title)];
const portal = () => [200, { 'Content-Type': 'text/html' }, '<!doctype html><h1>Sign in to the hotel network</h1>'];

test('a sign-in page in place of a calendar: the copy is used, and without one the words are true', async (t) => {
  const cal = await calendar(gives('Dentist')), dir = folder(), c = connectorsFor(dir);
  await c.addCalendar({ address: cal.address });
  cal.give = portal;
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 6 * 60000 });
  assert.match((await say('What is on my calendar tomorrow?', ctxOf(dir))).reply, /Dentist/);
  t.mock.timers.reset();
  c.stop();                                                               // CanUEven started anew: no copy
  const { reply } = await say('What is on my calendar tomorrow?', ctxOf(dir));
  assert.match(reply, /sent a web page instead of your calendar\. If this network has a sign-in page, sign in there, then ask again\./);
  assert.match((await say('我明天有什么安排？', ctxOf(dir, [], { zh: true }))).reply, /网页/);
  // pasted when connecting: that one is about the address
  await assert.rejects(c.addCalendar({ address: `${cal.origin}/other.ics` }), /gave a web page, not a calendar[\s\S]*sign-in page/);
});

test('one calendar of two does not answer: which one, and that this is not all', async () => {
  const a = await calendar(gives('Dentist')), b = await calendar(gives('Flight')), dir = folder(), c = connectorsFor(dir);
  await c.addCalendar({ address: a.address, name: 'Home' }); await c.addCalendar({ address: b.address, name: 'Work' });
  b.give = () => [404, {}, 'gone']; c.stop();
  const note = /\nNot all is here: "Work" could not be read\. The calendar's address does not work any more/;
  for (const text of ['What is on my calendar tomorrow?', 'Am I free tomorrow at 3?', 'When is my next appointment?']) assert.match((await say(text, ctxOf(dir))).reply, note, text);
  // what was asked for may be in the one that could not be read: not left to a model that knows neither
  assert.match((await say('When is my flight appointment?', ctxOf(dir)))?.reply ?? '', note);
  assert.equal(await say('When is my flight?', ctxOf(dir)), null, 'not surely about the calendar: still an ordinary question');
  assert.match((await say('我明天有什么安排？', ctxOf(dir, [], { zh: true }))).reply, /内容不全：无法读取“Work”。/);
});

test('one of two cannot be read and the other has no such thing: not said that the calendar is empty', async () => {
  const a = await calendar(gives('Dentist')), b = await calendar(gives('Flight')), dir = folder(), c = connectorsFor(dir);
  await c.addCalendar({ address: a.address, name: 'Home' }); await c.addCalendar({ address: b.address, name: 'Work' });
  b.give = () => [404, {}, 'gone']; c.stop();
  const en = (await say('When is my flight appointment?', ctxOf(dir))).reply;
  assert.match(en, /^Found no "flight" in the calendars that could be read\.\nNot all is here: "Work"/);
  assert.match((await say('我下一个会议是什么时候？', ctxOf(dir, [], { zh: true })))?.reply ?? '', /内容不全/);
});

test('one of two is slow past the short wait of a search: it is said to be slow, not "Stopped."', async (t) => {
  const a = await calendar(gives('Dentist')), b = await calendar(gives('Flight')), dir = folder(), c = connectorsFor(dir);
  await c.addCalendar({ address: a.address, name: 'Home' }); await c.addCalendar({ address: b.address, name: 'Work' });
  c.stop();
  b.give = () => [200, {}, ''];
  const hang = http.createServer(() => {}); await new Promise((r) => hang.listen(0, '127.0.0.1', r));
  t.after(() => { hang.closeAllConnections(); hang.close(); });
  const file = path.join(dir, 'connectors.json'), kept = JSON.parse(fs.readFileSync(file));
  kept.list[1].secret.address = `http://127.0.0.1:${hang.address().port}/private-0123456789/basic.ics`; fs.writeFileSync(file, JSON.stringify(kept));
  const { reply } = await say('When is my dentist appointment?', ctxOf(dir));
  assert.match(reply, /\nNot all is here: "Work" could not be read\. It is slow to answer\. Ask again in a moment\.$/);
  c.stop();
});

test('a calendar answered with 403, as a company filter does: not said that the address has ended', async () => {
  const cal = await calendar(gives('Dentist')), dir = folder(), c = connectorsFor(dir);
  await c.addCalendar({ address: cal.address });
  cal.give = () => [403, { 'Content-Type': 'text/html' }, '<h1>Blocked by your company</h1>']; c.stop();
  const { reply } = await say('What is on my calendar tomorrow?', ctxOf(dir));
  assert.match(reply, /will not give the calendar \(it answers 403\)\. A company network may block it: ask the IT department\./);
  assert.doesNotMatch(reply, /does not work any more/);
  assert.equal(c.list()[0].state, 'ready', 'Connectors does not ask for it to be disconnected');
  assert.match((await say('我明天有什么安排？', ctxOf(dir, [], { zh: true }))).reply, /公司网络/);
  await assert.rejects(c.addCalendar({ address: `${cal.origin}/other.ics` }), /company network may block it/);
});

test('a renamed tool that looks: it is said that there is something new to switch on, not that it was switched off', async () => {
  const x = await tasks();
  assert.match(await x.ask(), /Found/);
  x.s.tools = [{ ...TOOLS[0], name: 'search-tasks' }, TOOLS[1]];
  x.s.twist.call = (m, res) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'Unknown tool' } })); };
  await x.ask();
  const said = 'Tasks has new functions. On the computer, under Connectors, switch on what is new.';
  assert.equal((await say('In Tasks, find milk', ctxOf(x.dir))).reply, said);
  assert.match((await say('In Tasks, find milk', ctxOf(x.dir, [], { zh: true }))).reply, /新功能/);
});
