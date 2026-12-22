// A service that hangs holds nobody for long: after a while the glasses say it is slow, then it ends with what to do, and
// a change that may have gone through is said to be unsure and never sent again. On a Chinese display, in Chinese.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeConnectors, connectorsFor } from '../connectors/index.mjs';
import connect, { chineseError } from '../features/connect.mjs';
import { fakeService } from './fixtures/connect-servers.mjs';

const running = [];
after(() => { for (const s of running) s.close(); });
const service = async (o) => { const s = await fakeService(o); running.push(s); return s; };
const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'slow-'));
const SHORT = { slowMs: 100, limitMs: 600 };

for (const era of ['new', 'old']) {
  test(`a service (${era}er standard) that hangs: first "slow", then an end; a change is unsure and sent once`, async () => {
    const s = await service({ era }), dir = folder(), c = makeConnectors(dir, SHORT), { id } = await c.addService({ address: s.address, name: 'Tasks' });
    let sent = 0;
    s.twist.call = () => { sent++; };                                        // it takes the request and never answers
    const told = [];
    let at = Date.now();
    await assert.rejects(c.call(id, 'find-tasks', { query: 'x' }, { onSlow: (n) => told.push([n, Date.now() - at]) }),
      (e) => e.code === 'slow' && /Tasks[^\n]*(slow|too long)[^\n]*Try again/.test(e.message) && !/may have been done/.test(e.message));
    assert.ok(Date.now() - at >= 500 && Date.now() - at < 2000, `${Date.now() - at} ms`);
    assert.equal(told.length, 1);
    assert.equal(told[0][0], 'Tasks');
    at = Date.now();
    let failure;
    await assert.rejects(c.call(id, 'add-task', { content: 'milk' }, { confirm: async () => true }), (e) => { failure = e.message; return /may have been done all the same[^\n]*look in Tasks/.test(e.message); });
    assert.equal(sent, 2, 'one look-up and one change: nothing is repeated');
    assert.match(chineseError(failure), /它可能还是执行了/);
    c.stop();
  });
}

test('a list of tools that does not come ends too', async () => {
  const s = await service(), dir = folder(), { id } = await makeConnectors(dir).addService({ address: s.address, name: 'Tasks' });
  const hung = makeConnectors(dir, SHORT);
  s.twist.list = () => {};
  await assert.rejects(hung.tools(id), (e) => e.code === 'slow', 'the list of tools');
  hung.stop();
});

test('what a connector says when it fails is Chinese on a Chinese display', () => {
  for (const said of ['Tasks is slow and did not answer. Try again in a few minutes.', 'Tasks did not do that. Look in Tasks.', 'Tasks could not do that. It said: nothing', 'Tasks is asked too often. Wait a few minutes, then try again.', 'Something nobody has translated.']) {
    assert.match(chineseError(said), /[\u4e00-\u9fff]/, said);
    assert.doesNotMatch(chineseError(said), /Try again|did not|could not|translated/, said);
  }
});

test('a change that was received and answered with nothing is unsure, not a plain failure', async () => {
  for (const empty of [(m, res) => { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.end(); }, (m, res, answer) => answer()]) {
    const s = await service(), c = makeConnectors(folder()), { id } = await c.addService({ address: s.address, name: 'Tasks' });
    s.twist.call = empty;
    await assert.rejects(c.call(id, 'add-task', { content: 'milk' }, { confirm: async () => true }), /may have been done all the same/);
    c.stop();
  }
});

test('after a tap on a Chinese display, what comes back is Chinese words', async () => {
  const s = await service(), dir = folder(), c = connectorsFor(dir), { id } = await c.addService({ address: s.address, name: 'Tasks' });
  const ctx = { folder: dir, encrypted: true, zh: true, tools: true, cfg: { provider: { cloud: false }, workIq: false }, script: async (t) => t };
  const gone = await connect.phone['POST connect-yes'](ctx, { body: { id: 'nothing' } });
  assert.match(gone.zh, /[\u4e00-\u9fff]/);
  s.twist.call = (m, res) => res.destroy();
  const plan = await c.plan(id, 'add-task', { content: 'milk' });
  const told = chineseError(await c.call(id, 'add-task', { content: 'milk' }, { confirm: async () => true }).catch((e) => e.message));
  assert.ok(plan.mark);
  assert.match(told, /它可能还是执行了/);
  assert.doesNotMatch(told, /before|look|answer/);
});
