import test, { after } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { connectorsFor } from '../connectors/index.mjs';
import { fakeCalendar } from './fixtures/connect-servers.mjs';
import assert from 'node:assert/strict';
import { readCalendar } from '../connectors/ics.mjs';
import { eventsAnswer } from '../connectors/events.mjs';
import { withShared } from '../connectors/shared.mjs';
import connect, { calendarRequest, daysOf, connectedTodos } from '../features/connect.mjs';

test('a list in pieces is read to its end', async () => {
  const tool = { name: 'find-tasks', inputSchema: { properties: { filter: {}, limit: {}, cursor: {} } }, annotations: {} };
  const d = withShared('todoist', {
    tools: async () => [tool],
    call: async (name, args) => ({ data: args.cursor ? { tasks: [{ id: '2', content: 'late one', dueDate: '2026-01-01' }], hasMore: false } : { tasks: [{ id: '1', content: 'a' }], hasMore: true, nextCursor: 'x' }, failed: false }),
  });
  const { data } = await d.call('todos', {}, {});
  assert.deepEqual(data.todos.map((t) => t.text), ['late one', 'a']);
  assert.equal(data.more, undefined);
});

test('next weekend is a day of the calendar', () => {
  assert.ok(calendarRequest('what is on my calendar next weekend'));
  assert.ok(calendarRequest('下周末日历上有什么'));
  assert.deepEqual(daysOf('next weekend', new Date('2026-12-22T10:00').getTime()), { from: '2027-01-02', days: 2 });   // a Tuesday
});

test('an event marked free leaves the time free, and keeps its mark to the answer', () => {
  const c = readCalendar('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:20261223T090000\r\nDTEND:20261223T100000\r\nSUMMARY:Holiday cover\r\nTRANSP:TRANSPARENT\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');
  const [e] = c.events(new Date('2026-12-23T00:00').getTime(), new Date('2026-12-24T00:00').getTime());
  assert.equal(e.open, true);
  assert.equal(eventsAnswer([e], { from: '2026-12-23', days: 1 }).events[0].open, true);
});

const at = (ms) => { const d = new Date(ms), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`; };

test('a to-do with a time said after it goes to the list, not to the model', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunt-'));
  const c = connectorsFor(dir); await c.addExample();
  for (const tail of ['by Friday', 'tomorrow morning', 'on the 28th', 'before Christmas', 'next week']) {
    const got = await connectedTodos.match(`add milk to my to-do list ${tail}`, { folder: dir, cfg: {} });
    assert.ok(got?.changes, tail);
    assert.match(got.task, /^milk /, tail);
  }
});

test('the next appointment is the whole day when nothing has a time, and a calendar says whose time it is', async () => {
  let text = ''; const s = await fakeCalendar(() => [200, {}, text]), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hunt-'));
  text = `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART;VALUE=DATE:${at(Date.now() + 86400000)}\r\nSUMMARY:Inventory day\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
  await connectorsFor(dir).addCalendar({ address: s.address });
  const ctx = { folder: dir, zone: 'Pacific/Kiritimati', encrypted: true, cfg: { provider: {} }, script: (t) => t };
  const { reply } = await connect.run(calendarRequest('when is my next appointment'), ctx);
  assert.match(reply, /Inventory day/);
  assert.match(reply, /Times are the computer's/);
  s.close();
});
