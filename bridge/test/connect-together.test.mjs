// Two things the assistant (bridge/assistant/) relies on when one question looks in several services:
// they can be read at the same time, each with its own time limit and its own plain failure; and
// whatever does not clearly only read counts as a change, which is never sent without a yes.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeConnectors } from '../connectors/index.mjs';
import { fakeService } from './fixtures/connect-servers.mjs';

const running = [];
after(() => { for (const s of running) s.close(); });
const service = async (o) => { const s = await fakeService(o); running.push(s); return s; };
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'together-'));
const LIMIT = 1500;

test('several services are read at once: each has its own time limit and its own plain failure', async () => {
  const good = await service(), slow = await service({ era: 'old', twist: { call: () => {} } }), refuses = await service({ twist: { call: (m, res, answer) => answer({ isError: true, content: [{ type: 'text', text: 'no such list' }] }) } });
  const broken = await service(), locked = await service();
  const c = makeConnectors(folder());
  const ids = [];
  for (const [name, s] of [['Good', good], ['Slow', slow], ['Refuses', refuses], ['Broken', broken], ['Locked', locked]]) ids.push((await c.addService({ address: s.address, name })).id);
  broken.twist.webSays = () => [500, {}];
  locked.twist.webSays = () => [401, {}];
  const at = Date.now(), times = [];
  const results = await Promise.allSettled(ids.map((id, i) => c.call(id, 'find-tasks', { query: 'x' }, { signal: AbortSignal.timeout(LIMIT) }).finally(() => { times[i] = Date.now() - at; })));
  assert.deepEqual(results.map((r) => (r.status === 'fulfilled' ? 'answered' : r.reason.code)), ['answered', 'stopped', 'failed', 'unreachable', 'sign-in']);
  assert.ok(times[1] >= LIMIT - 100 && times[1] < LIMIT + 1500, `the slow one ended with its limit: ${times[1]} ms`);
  for (const i of [0, 2, 3, 4]) assert.ok(times[i] < LIMIT - 200, `number ${i} did not wait for the slow one: ${times[i]} ms`);
  for (const r of results.slice(1)) assert.doesNotMatch(r.reason.message, /127\.0\.0\.1:\d|http|\n/, r.reason.message);
  // and the failures leave the good one as it was
  assert.equal((await c.call(ids[0], 'find-tasks', { query: 'x' })).text, 'Did find-tasks');
  c.stop();
});

test('stopping one look-up leaves the others of the same service running', async () => {
  const s = await service(), c = makeConnectors(folder()), { id } = await c.addService({ address: s.address });
  const later = []; s.twist.call = (m, res, answer) => later.push(() => answer({ content: [{ type: 'text', text: 'ok' }] }));
  const one = new AbortController(), a = c.call(id, 'find-tasks', { query: 'a' }, { signal: one.signal }), b = c.call(id, 'find-tasks', { query: 'b' });
  while (later.length < 2) await new Promise((r) => setTimeout(r, 10));
  one.abort();
  await assert.rejects(a, (e) => e.code === 'stopped');
  later.forEach((f) => f());
  assert.equal((await b).text, 'ok');
  c.stop();
});

test('what does not clearly only read counts as a change, and is not sent without a yes', async () => {
  const look = { type: 'object', properties: {} }, tool = (name, annotations) => ({ name, inputSchema: look, ...(annotations === undefined ? {} : { annotations }) });
  const tools = [
    tool('list-things'), tool('list-empty', {}), tool('list-false', { readOnlyHint: false }), tool('list-word', { readOnlyHint: 'true' }),
    tool('list-gone', { readOnlyHint: true, destructiveHint: true }),
    ...['send-mail', 'create_note', 'updateTask', 'delete-file', 'add-comment', 'move_card', 'getAndDelete'].map((n) => tool(n, { readOnlyHint: true })),
    tool('find-things', { readOnlyHint: true }),
  ];
  const s = await service({ tools }), c = makeConnectors(folder()), { id } = await c.addService({ address: s.address });
  assert.deepEqual((await c.tools(id)).filter((t) => t.reads).map((t) => t.name), ['find-things']);
  for (const t of tools.slice(0, -1)) await assert.rejects(c.call(id, t.name), (e) => e.code === 'needs-yes', t.name);
  assert.equal(s.calls.length, 0);
  c.stop();
});
