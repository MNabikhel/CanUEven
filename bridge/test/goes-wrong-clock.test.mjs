// The clock is wrong, or is changed while CanUEven runs: set back or forward, a computer that
// thinks it is another year, a certificate that looks out of date because of it.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { openAiCompatible, anthropic } from '../providers.mjs';
import { checkForUpdate } from '../update.mjs';

const folders = [], runners = [], servers = [];
const folder = () => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'clock-')); folders.push(f); return f; };
after(() => { for (const r of runners) r.end(); for (const s of servers) { s.closeAllConnections(); s.close(); } for (const f of folders) fs.rmSync(f, { recursive: true, force: true }); });
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** From now on the computer's clock reads this much differently: set(ms). */
function clockOf(t) {
  const real = Date.now.bind(Date);
  let skew = 0;
  t.mock.method(Date, 'now', () => real() + skew);
  return { set(ms) { skew = ms; }, real };
}

test('the computer clock set back an hour does not freeze an app on the glasses', async (t) => {
  const clock = clockOf(t);
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, connectors: () => null });
  runners.push(runner);
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  const id = store.save('', { name: 'Count' }, `app({ start(g) { this.n = 0; g.show('n0'); }, tick(g) { g.show('n' + (++this.n)); } });`);
  let { view } = await runner.open(id, { lang: 'en', ctx });
  const look = async (ms) => { const got = await Promise.race([runner.look(view.id, view.n, ctx), sleep(ms).then(() => null)]); if (got) view = got; return got; };
  const count = () => Number(/n(\d+)/.exec((view.lines ?? []).join())?.[1]);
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
  for (const code of ['CERT_NOT_YET_VALID', 'CERT_HAS_EXPIRED']) {
    t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed', { cause: Object.assign(new Error('certificate'), { code }) }); });
    const ai = openAiCompatible({ name: 'OpenAI', cloud: true, url: 'https://api.openai.example/v1', apiKey: 'sk-made-up', wanted: 'gpt-x', maxTokens: 100 });
    await assert.rejects(ai.model(), /date and time on the computer/);
    await assert.rejects(checkForUpdate({ current: '0.1.0' }), /date and time on the computer/);
    const claude = anthropic({ wanted: 'claude-x', maxTokens: 100, apiKey: 'sk-ant-made-up' });
    await assert.rejects(claude.model(), /date and time on the computer/);
  }
  // what a company network does to the traffic is something else
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed', { cause: { code: 'SELF_SIGNED_CERT_IN_CHAIN' } }); });
  await assert.rejects(checkForUpdate({ current: '0.1.0' }), /company network/);
});
