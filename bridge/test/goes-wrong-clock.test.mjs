// The clock is wrong, or is changed while CanUEven runs: set back or forward, a computer that
// thinks it is another year, a certificate that looks out of date because of it.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { freePort } from './fixtures/port.mjs';
import { cleanEnv, stopped } from './helpers.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { openAiCompatible, anthropic } from '../providers.mjs';
import { runPage } from './page.mjs';
import steps from '../features/steps.mjs';
import { fetchProgram } from '../app/window.mjs';
import { calendarDriver } from '../connectors/calendar.mjs';
import { checkForUpdate } from '../update.mjs';
import { retryLater } from '../lib.mjs';

// what these checks expect to be said has nothing to do with a proxy of the computer that runs them (goes-wrong-proxy.test.mjs)
for (const name of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY']) { delete process.env[name]; delete process.env[name.toLowerCase()]; }
import { makeConnectors } from '../connectors/index.mjs';
import { makeTools } from '../glasses/index.js';
import { bigDigits } from '../glasses/blocks.js';

const folders = [], runners = [], servers = [];
const folder = () => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'clock-')); folders.push(f); return f; };
after(() => { for (const r of runners) r.end(); for (const s of servers) { s.closeAllConnections(); s.close(); } for (const f of folders) fs.rmSync(f, { recursive: true, force: true }); });
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** What comes, or something else when it takes longer than this; no wait is left over that would keep this file open. */
const within = (ms, what, instead) => { let over; return Promise.race([what, new Promise((r) => { over = setTimeout(r, ms, instead); })]).finally(() => clearTimeout(over)); };
/** From now on the computer's clock reads this much differently: set(ms). times: time also passes so much faster, for the clock,
 *  for the one that only goes forward and for waits of up to a second. The longer ones are how long an app may take before it is
 *  called stuck: they stay as they are, so a busy computer breaks none of them. */
function clockOf(t, times = 1) {
  const real = Date.now.bind(Date), ran = performance.now.bind(performance), wait = globalThis.setTimeout, from = real(), ranFrom = ran();
  let skew = 0;
  t.mock.method(Date, 'now', () => from + Math.round((real() - from) * times) + skew);
  if (times > 1) {
    t.mock.method(performance, 'now', () => ranFrom + (ran() - ranFrom) * times);
    t.mock.method(globalThis, 'setTimeout', (f, ms, ...rest) => wait(f, ms <= 1000 ? ms / times : ms, ...rest));
  }
  return { set(ms) { skew = ms; }, real };
}
const COUNTS = `app({ start(g) { this.n = 0; g.show('n0'); }, tick(g) { g.show('n' + (++this.n)); } });`;
const countOf = (view) => Number(/n(\d+)/.exec((view.lines ?? []).join())?.[1]);

test('the computer clock set back an hour does not freeze an app on the glasses', async (t) => {
  const clock = clockOf(t, 10);
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
  runners.push(runner);
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  const id = store.save('', { name: 'Count' }, COUNTS);
  let { view } = await runner.open(id, { lang: 'en', ctx });
  const look = async (ms) => { const got = await within(ms, runner.look(view.id, view.n, ctx), null); if (got) view = got; return got; };
  const count = () => countOf(view);
  for (let i = 0; i < 20 && !(count() >= 2); i++) await look(3000);
  assert.ok(count() >= 2, 'it counts');
  clock.set(-3600e3);
  const from = count(), began = clock.real();
  while (count() < from + 3 && clock.real() - began < 9000) await look(9000);
  assert.ok(count() >= from + 3, `still counting after the clock went back: ${from} -> ${count()}`);
});

test('the computer clock set back a day does not keep an old "can not be reached" about a cloud service', async (t) => {
  const clock = clockOf(t);
  const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(req.url === '/v1/models' ? { data: [{ id: 'gpt-x' }] } : { id: 'gpt-x' })); });
  servers.push(server);
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const { port } = server.address();
  await new Promise((r) => { server.close(r); });
  const ai = openAiCompatible({ name: 'OpenAI', cloud: true, url: `http://127.0.0.1:${port}/v1`, apiKey: 'sk-made-up', wanted: 'gpt-x', maxTokens: 100 });
  await assert.rejects(ai.model(), /Can't reach OpenAI/);
  await new Promise((r) => { server.listen(port, '127.0.0.1', r); });
  clock.set(-86400e3);
  const passed = performance.now.bind(performance);
  t.mock.method(performance, 'now', () => passed() + 31000);              // half a minute later, as time really passes
  assert.equal((await ai.model()).id, 'gpt-x');
});

test('a clock so wrong that certificates fail: the date and time are named, not the internet connection', async (t) => {
  let code = '';
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed', { cause: Object.assign(new Error('certificate'), { code }) }); });
  for (code of ['CERT_NOT_YET_VALID', 'CERT_HAS_EXPIRED']) {
    const ai = openAiCompatible({ name: 'OpenAI', cloud: true, url: 'https://api.openai.example/v1', apiKey: 'sk-made-up', wanted: 'gpt-x', maxTokens: 100 });
    await assert.rejects(ai.model(), /date and time on the computer/);
    await assert.rejects(checkForUpdate({ current: '0.1.0' }), /date and time on the computer/);
    const claude = anthropic({ wanted: 'claude-x', maxTokens: 100, apiKey: 'sk-ant-made-up' });
    await assert.rejects(claude.model(), /date and time on the computer/);
  }
  // what a company network does to the traffic is something else
  code = 'SELF_SIGNED_CERT_IN_CHAIN';
  await assert.rejects(checkForUpdate({ current: '0.1.0' }), /company network/);
});

/** The tools of the phone page with a clock of their own. */
function phone(more = {}) {
  const got = { drawn: [], t: new Date(2026, 11, 22, 12, 0, 0).getTime() };
  got.tools = makeTools({ draw: (s) => got.drawn.push(typeof s === 'string' ? s : (s.words ?? s).toString()), home: () => {}, now: () => got.t, ...more });
  got.pass = (s) => { for (let i = 0; i < s; i++) { got.t += 1000; got.tools.tick(); } };
  got.screen = () => got.drawn.at(-1) ?? '';
  return got;
}
const HOUR = 3600e3;

test('a computer that thinks it is another year: "remind me at three" is still up at three on the phone', () => {
  for (const year of [2019, 2035]) {
    const p = phone(), computer = new Date(year, 2, 5, 12, 0, 0).getTime(), at = new Date(year, 2, 5, 15, 0, 0).getTime();
    p.tools.take({ kind: 'timer', do: 'start', seconds: (at - computer) / 1000, at, clock: 15 * 60, label: 'call home' });
    assert.match(p.screen(), /15:00|3:00 PM/, `${year}: shown as the time of day`);
    p.t += 3 * HOUR - 2000; p.tools.tick();
    assert.doesNotMatch(p.screen(), /Time's up/);
    p.pass(4);
    assert.match(p.screen(), /Time's up/, `${year}: up at three`);
  }
});

test("an app's reminder comes after the right time although the computer's date is years off", async () => {
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
  runners.push(runner);
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  const id = store.save('', { name: 'Remind' }, `app({ start(g) { g.remind(g.now() + 10 * 60000, 'tea is ready'); g.show('ok'); } });`);
  await runner.open(id, { lang: 'en', ctx });
  for (let i = 0; i < 600 && !runner.reminders().length; i++) await sleep(50);
  // as the phone gets it from a computer that thinks it is 2035, or 2019: the moment is years away, how long from now is right
  const { view } = await runner.open(id, { lang: 'en', ctx });
  const waiting = view.reminders, text = await runner.due(waiting[0].id, ctx);
  assert.ok(Math.abs(waiting[0].in - 10 * 60000) < 10000, `how long from now is sent along: ${waiting[0].in}`);
  for (const year of [2019, 2035]) {
    const sent = waiting.map((r) => ({ ...r, at: new Date(year, 0, 1).getTime() }));
    const p = phone({ get: async () => ({ reminders: sent }), post: async () => text });
    p.tools.tick(); await sleep(50);
    p.pass(9 * 60); await sleep(50); p.pass(2);
    assert.doesNotMatch(p.screen(), /tea is ready/, `${year}: not before its time`);
    p.pass(2 * 60); await sleep(50); p.pass(2);
    assert.match(p.screen(), /tea is ready/, `${year}`);
  }
});

test('the phone clock set back an hour does not stop a timer or a focus session', () => {
  const p = phone();
  p.tools.take({ kind: 'timer', do: 'start', seconds: 300, label: 'egg' });
  p.pass(60);
  p.t -= HOUR;
  p.pass(2);
  assert.ok(p.screen().includes(bigDigits('4:00')[0]) && p.screen().includes(bigDigits('4:00')[2]), `still counting down from where it was: ${p.screen()}`);
  p.pass(4 * 60);
  assert.match(p.screen(), /Time's up/);
  const f = phone();
  f.tools.take({ kind: 'focus', do: 'start', work: 25, rest: 5 });
  f.pass(60);
  f.t -= HOUR;
  f.pass(24 * 60 + 5);
  assert.match(f.screen(), /rest/i, 'the rest begins after 25 minutes of work');
});

test("the phone page says so when the computer's date or time is wrong, and only then", async () => {
  const ready = { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: false } };
  const [wrong, right] = await Promise.all([Date.UTC(2019, 0, 1), Date.now() + 60000].map((now) => runPage({ healthAfterStarting: { ...ready, now } })));
  assert.match(wrong.elements['c-clock']?.textContent ?? '', /date or time .*computer.*phone/i);
  assert.equal(wrong.elements['c-clock'].hidden, false);
  assert.notEqual(right.elements['c-clock']?.hidden, false, 'a minute apart is not worth a word');
  const server = fs.readFileSync(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(server, /h\.now = Date\.now\(\)/, 'the computer sends its time with the status');
});

test("the computer's clock set forward while steps are being written does not cut them short", async (t) => {
  const clock = clockOf(t);
  let goOn, whole = '1. Loosen the nuts.\n2. Lift the car.\n';
  const write = ({ enough }) => new Promise((resolve) => {
    enough(whole);
    goOn = () => { const cut = enough(whole + '3. Take the wheel off.\n'); resolve(cut ? whole : whole + '3. Take the wheel off.\n4. Put the new one on.\n'); };
  });
  const got = await steps.run({ kind: 'steps', do: 'make', topic: 'changing a tyre' }, { tools: true, write, zh: false, text: 'walk me through changing a tyre' });
  clock.set(3600e3);
  goOn();
  await sleep(20);
  const more = steps.phone['GET steps-more']({}, { query: new URLSearchParams({ id: got.tool.id }) });
  assert.equal(more.broken, false, 'all of it arrived');
  assert.equal(more.steps.length, 4);
});

test("the computer's clock set forward during a first download does not call the download stuck", async (t) => {
  const clock = clockOf(t), root = folder(), dir = path.join(root, 'node_modules', 'electron');
  fs.mkdirSync(dir, { recursive: true });
  // a piece arrives, and the rest when this check says so
  const goOn = path.join(root, 'go on');
  fs.copyFileSync(new URL('./fixtures/fake-electron/install.js', import.meta.url), path.join(dir, 'rest.js'));
  fs.writeFileSync(path.join(dir, 'install.js'), `const fs = require('node:fs'); fs.writeFileSync(require('node:path').join(process.env.TMPDIR, 'electron.part'), 'x'.repeat(1000));
    const wait = setInterval(() => { if (fs.existsSync(process.env.GO_ON)) { clearInterval(wait); require('./rest.js'); } }, 20);`);
  const every = globalThis.setInterval;
  let looks = 0, arrived = 0;
  t.mock.method(globalThis, 'setInterval', (look) => every(() => {
    look(); looks++;
    if (arrived && looks === arrived + 1) clock.set(3600e3);              // a new computer setting its clock by itself
    if (arrived && looks === arrived + 4) fs.writeFileSync(goOn, '');     // looked at three times since then, and nothing new had come
  }, 20));
  const env = { ...process.env, FAKE_FETCH: 'works', FAKE_FETCH_INTO: dir, GO_ON: goOn };
  assert.deepEqual(await fetchProgram({ dir, local: path.join(root, '.local'), env, onProgress: () => { arrived ||= looks + 1; } }), { ok: true });
  assert.ok(looks >= arrived + 4, 'the clock was set while it waited');
});

test('the computer clock set back a day, with the bridge running: the answer still streams, and the conversation is still forgotten when idle', async (t) => {
  const asked = [], dir = folder(), clockFile = path.join(dir, 'clock');
  const setClock = (ms) => fs.writeFileSync(clockFile, String(ms));
  let shown = '';                                                         // what has come of the first answer
  const comes = async (word) => { for (let i = 0; i < 1500 && !shown.includes(word); i++) await sleep(20); };
  const lm = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', async () => {
      if (req.url === '/v1/models') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"data":[{"id":"a-model"}]}'); }
      if (req.url !== '/v1/chat/completions') { res.writeHead(404); return res.end(); }
      const q = JSON.parse(body);
      asked.push(q.messages.length);
      const piece = (content) => res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      piece('One, ');
      if (asked.length === 1) { await comes('One'); setClock(-86400e3); await sleep(350); piece('two, '); await comes('two'); }      // what comes within 300 ms of the last line is shown with the next
      piece('three.');
      return res.end('data: [DONE]\n\n');
    });
  });
  servers.push(lm);
  await new Promise((r) => { lm.listen(0, '127.0.0.1', r); });
  const port = await freePort();
  const KEY = 'made-up-key-made-up-key-1234';
  const bridge = spawn(process.execPath, ['--import', new URL('./fixtures/no-internet.mjs', import.meta.url).href, '--import', new URL('./fixtures/set-clock.mjs', import.meta.url).href, fileURLToPath(new URL('../server.mjs', import.meta.url))], {
    env: cleanEnv({ NO_INTERNET_LOG: path.join(dir, 'internet'), TEST_CLOCK_FILE: clockFile, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'),
      OPEN_BROWSER: '0', START_LM_STUDIO: '0', LLM_URL: `http://127.0.0.1:${lm.address().port}/v1`, STT_CMD: 'x', FORGET_AFTER_MIN: '10' }),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let said = '';
  bridge.stdout.on('data', (d) => { said += d; });
  bridge.stderr.on('data', (d) => { said += d; });
  t.after(() => stopped(bridge));
  const at = (p) => `http://127.0.0.1:${port}/k/${KEY}/${p}`;
  for (let i = 0; ; i++) { try { if ((await fetch(at('health'))).ok) break; } catch (e) { if (i > 300 || (bridge.exitCode ?? bridge.signalCode) !== null) throw new Error(`the bridge did not start: ${e.cause?.code} ${said}`); } await sleep(200); }
  const ask = async (text, stream = '') => fetch(at(`ask-text${stream}`), { method: 'POST', headers: { 'Content-Type': 'application/json', Connection: 'close' }, body: JSON.stringify({ text }) });
  for await (const some of (await ask('tell me about otters', '?stream=1')).body.pipeThrough(new TextDecoderStream())) shown += some;
  const lines = shown.trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(lines.some((l) => /two/.test(l.answer ?? '')), `the answer was still shown as it came: ${JSON.stringify(lines)}`);
  await (await ask('set a timer for five minutes')).text();             // not for the model: the idle time goes on
  setClock(-86400e3 + 10 * 60000 + 1000);                               // more than the idle time passes
  await (await ask('why is that')).text();
  assert.equal(asked.at(-1), asked[0], 'nothing of the old conversation goes to the model');
});

test('the computer clock set back a day: the calendar is read again, not taken from before as if it were new', async (t) => {
  let title = 'Dentist';
  const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/calendar' }); res.end(`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:20261223T160000\r\nDTEND:20261223T164500\r\nSUMMARY:${title}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`); });
  servers.push(server);
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  let now = new Date(2026, 11, 22, 12).getTime();
  const driver = calendarDriver({ connection: { secret: { address: `http://127.0.0.1:${server.address().port}/a.ics` } }, now: () => now });
  t.after(() => driver.stop());
  assert.match((await driver.call('events', { from: '2026-12-23', days: 1 })).text, /Dentist/);
  title = 'Haircut';
  now -= 86400e3;
  assert.match((await driver.call('events', { from: '2026-12-23', days: 1 })).text, /Haircut/);
});

test('clocks that agree: the line about the clock does not stand in the way of "Everything works", and an answer read late is no wrong clock', async () => {
  const ready = () => ({ ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: false }, now: Date.now() });
  const [right, late] = await Promise.all([runPage({ healthAfterStarting: ready() }), runPage({ healthAfterStarting: ready(), healthLateBy: HOUR })]);
  // the summary says "Everything works" only when every line of the list is "ok", the one that is not shown too
  assert.equal(right.elements['c-clock']?.className, 'ok');
  assert.equal(late.elements['c-clock']?.className, 'ok', 'the phone slept between the question and the answer');
});

test('a cloud service that could not be reached is asked again after the computer slept, whose other clock stood still', async (t) => {
  const clock = clockOf(t), passed = performance.now();
  t.mock.method(performance, 'now', () => passed);
  let up = false;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (!up) throw new TypeError('fetch failed');
    return new Response(JSON.stringify(String(url).endsWith('/models') ? { data: [{ id: 'gpt-x' }] } : { id: 'gpt-x' }), { headers: { 'content-type': 'application/json' } });
  });
  const ai = openAiCompatible({ name: 'OpenAI', cloud: true, url: 'https://api.openai.example/v1', apiKey: 'sk-made-up', wanted: 'gpt-x', maxTokens: 100 });
  await assert.rejects(ai.model(), /Can't reach OpenAI/);
  up = true;
  clock.set(8 * HOUR);
  assert.equal((await ai.model()).id, 'gpt-x');
});

test("the computer's clock set back does not leave an app running that nobody looks at", async (t) => {
  const clock = clockOf(t, 10);
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
  runners.push(runner);
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  const [id, other] = ['Count', 'Looked at'].map((name) => store.save('', { name }, COUNTS));
  const { view } = await runner.open(id, { lang: 'en', ctx });
  let { view: seen } = await runner.open(other, { lang: 'en', ctx });
  clock.set(-86400e3);                                                    // and the page has gone away
  // the same app beside it, which somebody does look at, says how long that was
  for (const began = clock.real(); countOf(seen) < 9 && clock.real() - began < 30000;) seen = await within(3000, runner.look(seen.id, seen.n, ctx), seen);
  assert.ok(countOf(seen) >= 9, `the one that is looked at counts: ${countOf(seen)}`);
  const after = await runner.look(view.id, view.n, ctx);
  const count = countOf(after);
  assert.ok(count <= 5, `it stands still after a few seconds without the page: it counted to ${count}`);
});

test("the computer's clock set back does not keep 'too often' or a failed download for as long", async (t) => {
  let now = Date.now();
  const retry = retryLater({ waitMs: 5 * 60000, now: () => now });
  retry.failed('speech', 'no network');
  assert.equal(retry.blocked('speech'), 'no network');
  now -= 86400e3;
  assert.equal(retry.blocked('speech'), null);

  const connectors = makeConnectors(folder(), { now: () => now });
  await connectors.addExample();
  const read = () => connectors.call('example', 'todos', {}, { by: { app: 'busy' } });
  await assert.rejects(async () => { for (let i = 0; i < 200; i++) await read(); }, /too often/);
  now -= 86400e3;
  await read();
});

test("the computer's clock set back does not keep a tap good for the microphone", async (t) => {
  const clock = clockOf(t, 10);
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
  runners.push(runner);
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  const id = store.save('', { name: 'Later' }, `app({ start(g) { g.show('ready'); }, tap(g) { this.left = 2; g.show('tapped'); }, async tick(g) { if (this.left && !--this.left) await g.listen('Now'); } });`);
  let { view } = await runner.open(id, { lang: 'en', ctx });
  view = await runner.touch(view.id, { what: 'tap', n: view.n, seen: 1000 }, ctx);
  clock.set(-86400e3);                                                    // as much as a day later, by the computer's clock
  for (let i = 0; i < 20 && !view.asks; i++) view = await within(3000, runner.look(view.id, view.n, ctx), view);
  assert.ok(view.asks, 'it asks something');
  assert.equal(view.hear, '', 'the microphone waits for a tap of its own');
});

test("the computer's clock set back after a no does not stop the next tap from counting", async (t) => {
  const clock = clockOf(t);
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } });
  runners.push(runner);
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  const id = store.save('', { name: 'Ask' }, `app({ start(g) { g.show('ready'); }, async tap(g) { g.show('heard:' + await g.listen('Now')); } });`);
  let { view } = await runner.open(id, { lang: 'en', ctx });
  const tap = async () => { view = await runner.touch(view.id, { what: 'tap', n: view.n, seen: 1000 }, ctx); };
  await tap();
  assert.ok(view.hear, 'it listens after the tap');
  view = await runner.sound(view.id, { hear: view.hear, why: 'no' }, ctx);
  clock.set(-86400e3);
  await tap();
  assert.ok(view.hear, 'and after the next tap again');
});
