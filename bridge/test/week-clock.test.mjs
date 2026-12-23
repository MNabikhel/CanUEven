// A week of use: the clock is moved (set back, a phone or computer that slept), with a clock of
// its own, so nothing here depends on the date or on how fast the machine is.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { makeTools } from '../glasses/index.js';
import { calendarDriver } from '../connectors/calendar.mjs';
import { exampleDriver } from '../connectors/example.mjs';
import { makeConnectors } from '../connectors/index.mjs';
import { fakeCalendar } from './fixtures/connect-servers.mjs';
import { openAiCompatible } from '../providers.mjs';
import { Worker } from 'node:worker_threads';
import { LIMITS } from '../glassapps/box.mjs';

const HOUR = 3600000;
/** The tools of the glasses with a clock that can be moved. */
function phone() {
  const got = { drawn: [], t: new Date(2027, 0, 15, 12, 0, 0).getTime() };
  got.tools = makeTools({ draw: (s) => got.drawn.push(s), home: () => {}, now: () => got.t });
  got.pass = (s) => { for (let i = 0; i < s; i++) { got.t += 1000; got.tools.tick(); } };
  Object.defineProperty(got, 'screen', { get: () => got.drawn.at(-1) });
  return got;
}
const timer = { kind: 'timer', do: 'start', seconds: 300, label: 'pasta', lang: 'en' };
const focus = { kind: 'focus', do: 'start', work: 25, rest: 5, lang: 'en' };

test('a clock set back makes no timer and no focus session longer', () => {
  const g = phone();
  g.tools.take(timer); g.pass(10); g.t -= HOUR; g.pass(289);
  assert.doesNotMatch(g.screen, /Time's up!/);
  g.pass(3); assert.match(g.screen, /Time's up!/);

  const f = phone();
  f.tools.take(focus); f.pass(60); f.t -= HOUR; f.pass(60);
  assert.match(f.screen, /23 min left|24 min left/);

  const p = phone();                                                       // paused while the clock is set back
  p.tools.take(timer); p.pass(10); p.tools.tap(); p.t -= HOUR; p.pass(5); p.tools.tap(); p.pass(289);
  assert.doesNotMatch(p.screen, /Time's up!/);
  p.pass(3); assert.match(p.screen, /Time's up!/);
});

test('a focus round and its rest that both ended while the phone slept: no rest begins hours later', () => {
  const g = phone();
  g.tools.take(focus); g.pass(60); g.t += 8 * HOUR; g.tools.tick();
  assert.match(g.screen, /The rest is over[\s\S]*start round 2/);
  const short = phone();                                                   // slept for less than the rest: it rests
  short.tools.take(focus); short.pass(60); short.t += 27 * 60000; short.tools.tick();
  assert.match(short.screen, /Time to rest/);
});

test('a clock set back on the computer: the calendar is read again, not believed fresh until the clock catches up', async (t) => {
  let title = 'Old name';
  const ics = () => `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:a\r\nSUMMARY:${title}\r\nDTSTART:20270116T090000Z\r\nDTEND:20270116T100000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
  const web = await fakeCalendar(() => [200, {}, ics()]);
  t.after(() => web.close());
  let now = Date.UTC(2027, 0, 15, 12);
  const d = calendarDriver({ connection: { secret: { address: web.address } }, now: () => now });
  const titles = async () => (await d.call('events', { days: 3 })).data.events.map((e) => e.title);
  assert.deepEqual(await titles(), ['Old name']);
  title = 'New name'; now -= HOUR;
  assert.deepEqual(await titles(), ['New name']);
  assert.equal(web.asked, 2);
  await titles(); assert.equal(web.asked, 2);                              // and then fresh for five minutes as before
});

test('a clock set back does not lock an app out of a connector for as long as the jump', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'week-clock-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let now = Date.UTC(2027, 0, 15, 12);
  const c = makeConnectors(dir, { now: () => now });
  await c.addExample();
  const ask = () => c.call('example', 'todos', {}, { by: { app: 'busy' } });
  for (let i = 0; i < 30; i++) await ask();
  await assert.rejects(ask(), { code: 'too-many' });
  now -= HOUR;
  await ask();
});

test('a clock set back: a status of the model service is asked again, not repeated for as long as the jump', async (t) => {
  let works = false, now = Date.UTC(2027, 0, 15, 12);
  const web = http.createServer((req, res) => { res.writeHead(works ? 200 : 500, { 'Content-Type': 'application/json' }); res.end(works ? '{"id":"m"}' : '{}'); });
  await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
  t.after(() => { web.closeAllConnections(); web.close(); });
  t.mock.method(Date, 'now', () => now);
  const service = openAiCompatible({ name: 'Service', cloud: true, url: `http://127.0.0.1:${web.address().port}/v1`, apiKey: 'made-up', wanted: 'm', maxTokens: 100 });
  await assert.rejects(service.model());
  works = true;
  await assert.rejects(service.model(), 'a failure is remembered for a moment');
  now -= HOUR;
  assert.equal((await service.model()).id, 'm');
});

test("a clock set back does not stop an app's own timers for as long as the jump", async (t) => {
  const ahead = new SharedArrayBuffer(4);
  let beats = 0;
  const worker = new Worker(new URL('../glassapps/box-worker.mjs', import.meta.url), {
    workerData: { code: "app({ start(g) { setInterval(() => console.log('beat'), 100); } });", lang: 'en', kept: {}, trial: false, said: false, limits: { ...LIMITS, atOnce: { ...LIMITS.atOnce } }, ahead },
    env: {}, argv: [], execArgv: ['--import', new URL('./fixtures/moved-clock.mjs', import.meta.url).href],
  });
  t.after(() => worker.terminate());
  let heard = () => {};
  worker.on('message', (m) => { if (m.t === 'ready') worker.postMessage({ t: 'event', name: 'start', turn: 1, id: 1 }); if (m.t === 'log') { beats++; heard(); } });
  /** Waits for so many beats from now; a generous limit, so that a slow machine only takes longer. */
  const beat = (n) => new Promise((ok, no) => {
    const want = beats + n, slow = setTimeout(() => no(new Error('the timer stopped')), 15000);
    heard = () => { if (beats >= want) { clearTimeout(slow); heard = () => {}; ok(); } };
  });
  await beat(2);
  Atomics.store(new Int32Array(ahead), 0, -HOUR);
  await beat(3);
});

test('a focus round that ended while the display was busy still gets its rest; only a phone that slept does not', () => {
  let busy = false, t = new Date(2027, 0, 15, 12).getTime(), last = '';
  const tools = makeTools({ draw: (s) => { last = s; }, home: () => {}, now: () => t, free: () => !busy });
  const pass = (s) => { for (let i = 0; i < s; i++) { t += 1000; tools.tick(); } };
  tools.take(focus); tools.close(); busy = true; pass(33 * 60); busy = false; pass(1);   // captions were on for longer than the rest
  assert.match(last, /Time to rest/);

  const rung = phone();                                                    // behind a timer nobody stops
  rung.tools.take(focus); rung.tools.take(timer); rung.pass(33 * 60); rung.tools.tap(); rung.pass(1);
  assert.match(rung.screen, /Time to rest/);

  busy = false; tools.forget?.();
  const slept = phone();                                                   // busy when it ended, and then asleep all night
  let on = false;
  const two = makeTools({ draw: (s) => { last = s; }, home: () => {}, now: () => slept.t, free: () => !on });
  two.take(focus); two.close(); on = true; for (let i = 0; i < 26 * 60; i++) { slept.t += 1000; two.tick(); }
  slept.t += 8 * HOUR; on = false; two.tick();
  assert.match(last, /The rest is over/);
});

test('"at 23:30" from a computer whose summer time is an hour off stays 23:30 on the phone', () => {
  for (const [at, wanted] of [[new Date(2027, 0, 16, 0, 30), new Date(2027, 0, 15, 23, 30)], [new Date(2027, 0, 15, 23, 30), new Date(2027, 0, 16, 0, 30)]]) {
    const g = phone();
    g.tools.take({ kind: 'timer', do: 'start', lang: 'en', timers: [{ seconds: 60, label: '', at: at.getTime(), clock: wanted.getHours() * 60 + wanted.getMinutes() }] });
    g.t = wanted.getTime() - 2000; g.tools.tick();
    assert.doesNotMatch(g.tools.note || g.screen, /Time's up!/);
    g.pass(3); assert.match(g.screen, /Time's up!/);
  }
});

test("a clock set back after a quiet while does not delay an app's own timer by that while", async (t) => {
  const ahead = new SharedArrayBuffer(4);
  const code = "app({ start(g) { setTimeout(() => console.log('first'), 6000); setTimeout(() => console.log('quiet'), 100); }, tick(g) { setTimeout(() => console.log('second'), 5000); } });";
  const worker = new Worker(new URL('../glassapps/box-worker.mjs', import.meta.url), {
    workerData: { code, lang: 'en', kept: {}, trial: false, said: false, limits: { ...LIMITS, atOnce: { ...LIMITS.atOnce } }, ahead },
    env: {}, argv: [], execArgv: ['--import', new URL('./fixtures/moved-clock.mjs', import.meta.url).href],
  });
  t.after(() => worker.terminate());
  const logs = [];
  let heard = () => {};
  worker.on('message', (m) => { if (m.t === 'ready') worker.postMessage({ t: 'event', name: 'start', turn: 1, id: 1 }); if (m.t === 'log') { logs.push(m.line); heard(); } });
  const after = (n) => new Promise((ok, no) => {
    const slow = setTimeout(() => no(new Error(`only ${logs}`)), 30000);
    heard = () => { if (logs.length >= n) { clearTimeout(slow); heard = () => {}; ok(); } };
    heard();
  });
  await after(1);                                                          // 'quiet': nothing more happens for a while
  await new Promise((ok) => setTimeout(ok, 3000));
  Atomics.store(new Int32Array(ahead), 0, -HOUR);
  worker.postMessage({ t: 'event', name: 'tick', turn: 2, id: 2 });       // sets a timer of 5 s; 3 s are left of the first
  await after(3);
  assert.deepEqual(logs, ['quiet', 'first', 'second']);
});

test('a clock set back does not keep the conversation past its idle time', async (t) => {
  const sent = [];
  const model = http.createServer(async (req, res) => {
    const parts = []; for await (const c of req) parts.push(c);
    const json = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url.endsWith('/models')) return json({ data: [{ id: 'm' }] });
    if (!req.url.endsWith('/chat/completions')) { res.statusCode = 404; return res.end('{}'); }
    const ask = JSON.parse(Buffer.concat(parts));
    sent.push(JSON.stringify(ask.messages));
    if (!ask.stream) return json({ choices: [{ message: { role: 'assistant', content: 'Hola.' }, finish_reason: 'stop' }] });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.end('data: {"choices":[{"delta":{"content":"Hola."}}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
  });
  await new Promise((ok) => model.listen(0, '127.0.0.1', ok));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'week-clock-')), moved = path.join(dir, 'set-back'), port = await freePort();
  const clock = `import fs from 'node:fs'; const now = Date.now; Date.now = () => now() - (fs.existsSync(${JSON.stringify(moved)}) ? ${HOUR} : 0);`;
  const child = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(clock)}`, fileURLToPath(new URL('../server.mjs', import.meta.url))], { env: cleanEnv({
    SETTINGS_FILE: path.join(dir, 'none.env'), DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: 'week-clock-key-0123456789abcdef', LLM_URL: `http://127.0.0.1:${model.address().port}/v1`, STT_CMD: 'no-such-program', FORGET_AFTER_MIN: '0.07' }) });
  let out = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
  t.after(async () => { await stopped(child); model.closeAllConnections(); model.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 300 && !out.includes('Privacy:'); i++) await new Promise((r) => setTimeout(r, 100));
  const post = async (route, body) => (await fetch(`http://127.0.0.1:${port}/k/week-clock-key-0123456789abcdef/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  await post('ask-text', { text: 'My dog is called Rex.' });
  fs.writeFileSync(moved, '');
  assert.equal((await post('do/interpret-say', { from: 'en', to: 'es', text: 'Hello.' })).text, 'Hola.');   // not part of the conversation
  await new Promise((r) => setTimeout(r, 6000));                           // more than the idle time of 4 seconds
  await post('ask-text', { text: 'What is my dog called?' });
  assert.match(sent.at(-1), /dog called\?/);
  assert.doesNotMatch(sent.at(-1), /Rex/);
});

test('the example calendar has something just ahead late at night, and still after a week of running', async () => {
  let now = new Date(2027, 0, 15, 23, 50).getTime();
  const d = exampleDriver({ now: () => now });
  const events = async (days) => (await d.call('events', { days })).data.events;
  const [late] = await events(1);
  assert.ok(late && late.start > now && new Date(late.start).getDate() === 15, 'one that is still today');
  await d.call('add_event', { title: 'Mine', start: '2027-01-25T10:00' });
  now = new Date(2027, 0, 23, 9, 0).getTime();                             // the same program, more than a week on
  const [soon] = await events(1);
  assert.ok(soon && soon.start > now, 'still one just ahead');
  const week = (await events(7)).map((e) => e.title);
  assert.ok(week.includes('Team lunch') && week.includes('Mine'));
});
