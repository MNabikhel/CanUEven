// A week of use: the clock is moved (set back, a phone or computer that slept), with a clock of
// its own, so nothing here depends on the date or on how fast the machine is.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { makeTools } from '../glasses/index.js';
import { calendarDriver } from '../connectors/calendar.mjs';
import { makeConnectors } from '../connectors/index.mjs';
import { fakeCalendar } from './fixtures/connect-servers.mjs';
import { openAiCompatible } from '../providers.mjs';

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
