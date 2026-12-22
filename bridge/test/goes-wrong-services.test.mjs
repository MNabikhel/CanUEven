// Something connected goes wrong on its side: a key taken back, a tool gone, a program that stops, the sign-in page of a
// network in the way, one calendar of two that no longer answers. What the person is told has to be true and say what to do.
// Stand-ins only; no real service has been asked.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
