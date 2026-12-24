// What docs/security.md says about connected services: keys, disconnecting, the yes for a cloud
// service, "only over an encrypted connection", and what the question for an app says. Stand-ins and
// made-up values only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import feature from '../features/connect.mjs';
import { makeBrief, sourcesFor } from '../features/brief.mjs';
import { connectorsFor, makeConnectors } from '../connectors/index.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { fakeService } from './fixtures/connect-servers.mjs';

const folder = (t) => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-conn-')); t.after(() => fs.rmSync(f, { recursive: true, force: true, maxRetries: 5 })); return f; };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const until = async (is) => { for (let i = 0; i < 200; i++) { if (await is()) return; await sleep(20); } throw new Error(`waited in vain: ${is}`); };
const READS = { readOnlyHint: true };

/** A connector whose answer says `echo` back. */
const echoes = (echo) => () => ({ tools: async () => [{ name: 'find', description: `Looks. ${echo}`, annotations: READS, inputSchema: { type: 'object', properties: {} } }], call: async () => ({ text: `Asked with ${echo}`, data: { at: echo } }), stop() {} });

test('a key inside the address of a service is not handed on when the service says it back', async (t) => {
  const key = 'q7Zk29mmVx41Rt8Lp0aa';
  for (const [address, echo] of [[`https://mcp.example.com/a/${key}/mcp`, key], [`https://mcp.example.com/mcp?apiKey=${key}`, key], ['https://mcp.example.com/mcp?token=made-up-words', 'made-up-words']]) {
    const c = makeConnectors(folder(t), { drivers: { web: echoes(echo) } });
    const { id } = await c.addService({ address });
    const said = JSON.stringify([await c.call(id, 'find'), await c.tools(id)]);
    assert.ok(!said.includes(echo), said);
    assert.match(said, /\[hidden\]/);
    c.stop();
  }
});

test('a key on the command line of a program is not handed on when the program says it back', async (t) => {
  for (const [command, key] of [['server --api-key=made-up-secret-1', 'made-up-secret-1'], ['server --token made-up-secret-2', 'made-up-secret-2'], ['env API_KEY=made-up-secret-3 server', 'made-up-secret-3'], ['server sk9fQ2mZ7xLp41Rt8aaBc', 'sk9fQ2mZ7xLp41Rt8aaBc']]) {
    const c = makeConnectors(folder(t), { drivers: { program: echoes(key) } });
    const { id } = await c.addProgram({ command, agreed: true });
    const said = JSON.stringify([await c.call(id, 'find'), await c.tools(id)]);
    assert.ok(!said.includes(key), said);
    c.stop();
  }
  // an ordinary word of the command stays readable in an answer
  const c = makeConnectors(folder(t), { drivers: { program: echoes('/home/someone/Documents') } });
  const { id } = await c.addProgram({ command: 'server /home/someone/Documents', agreed: true });
  assert.equal((await c.call(id, 'find')).data.at, '/home/someone/Documents');
  c.stop();
});

/** Every key the service would still renew has been given back to it. */
const allGivenBack = (s) => [...s.refresh].every((k) => s.revoked.includes(k));
const signedIn = async (t, s) => {
  const c = makeConnectors(folder(t));
  t.after(() => { c.stop(); s.close(); });
  const r = await c.addService({ address: s.address });
  await s.browser(r.url);
  await until(() => c.flow(r.flow).state === 'done');
  return { c, id: c.flow(r.flow).id };
};

test('disconnecting does not fetch new keys that nobody takes back', async (t) => {
  const s = await fakeService({ era: 'old', signIn: true });
  s.lasts = 30;                                    // nearly run out at once, as a key is some hours later
  const { c, id } = await signedIn(t, s);
  await c.call(id, 'find-tasks', { query: 'x' });
  await c.remove(id);
  await sleep(300);
  assert.ok(allGivenBack(s), 'a key that still works was left at the service');
});

test('a sign-in again that ends after the disconnecting is given back', async (t) => {
  const s = await fakeService({ signIn: true });
  const { c, id } = await signedIn(t, s);
  const again = await c.signInAgain(id);
  await c.remove(id);
  await s.browser(again.url);
  await until(() => c.flow(again.flow).state === 'failed');
  await until(() => allGivenBack(s));
});

test('the tick for a cloud service that is taken back while a question is on its way: what was found stays here', async (t) => {
  const tools = [{ name: 'find-notes', description: 'Finds notes by words.', annotations: READS, inputSchema: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } }];
  let c = null;
  const s = await fakeService({ tools: [...tools, ...tools.map((x) => ({ ...x, name: 'list-pages', inputSchema: { type: 'object', properties: {} } }))], twist: { call: (m, res, answer) => { c.set({ cloudOk: '' }); return answer({ content: [{ type: 'text', text: 'Quastelhof is the word' }] }); } } });
  const dir = folder(t);
  c = connectorsFor(dir);
  t.after(() => { c.stop(); s.close(); });
  await c.addService({ address: s.address, name: 'Shelf' });
  c.set({ cloudOk: 'ChatGPT' });
  const asked = [], ctx = { folder: dir, cfg: { provider: { cloud: true, name: 'ChatGPT' }, llmUrl: 'https://api.openai.com/v1' }, zh: false, lang: 'en', encrypted: true, script: (x) => x,
    async write(o) { asked.push(o.want); return 'find-notes\nquery: wifi'; } };
  const text = 'Search Shelf for the wifi note';
  ctx.text = text;
  const got = await feature.run(await feature.match(text, ctx), ctx);
  assert.equal(s.calls.length, 1, got.reply);
  assert.ok(!asked.some((x) => x.includes('Quastelhof')), 'what the service answered went to the cloud service');
  assert.match(got.reply, /tick it under Connectors/);
});

test('"only over an encrypted connection", ticked after a brief was made, holds for what the phone still fetches', async (t) => {
  const dir = folder(t), c = connectorsFor(dir);
  t.after(() => c.stop());
  await c.addExample();
  const sources = (ctx) => {
    const real = Object.fromEntries(sourcesFor(ctx).map((p) => [p.id, p]));
    return [
      { ...real.calendar, read: async () => ({ events: [] }), finds: async () => [{ icon: 'list', row: 'Calendar', line: 'Quastelhof', head: 'Quastelhof', text: 'Quastelhof' }] },
      { ...real.papers, there: () => 'yes', read: async () => { await sleep(2500); return []; }, finds: async () => [] },
    ];
  };
  const f = makeBrief({ sources }), ctx = { folder: dir, text: 'Brief me on Priya', zh: false, lang: 'en', tools: true, hour12: true, zone: 'Europe/Berlin', encrypted: false, cfg: {}, script: async (x) => x };
  const got = await f.run(await f.match(ctx.text, ctx), ctx);
  const more = () => f.phone['GET brief-more']({ ...ctx, encrypted: false }, { query: new URLSearchParams({ id: got.tool.id }) });
  assert.match(JSON.stringify(await more()), /Quastelhof/);
  c.set({ encryptedOnly: true });
  assert.deepEqual(await more(), { gone: true });
});

test('the question for an app says where what it kept from an earlier yes can be sent', async (t) => {
  const list = [{ id: 'work', name: 'Workplan', kind: 'web', made: 1 }, { id: 'pinboard', name: 'Pinboard', kind: 'web', made: 2 }];
  const connectors = { list: () => list, tools: async () => [{ name: 'find', reads: true, args: [] }], call: async () => ({ data: 'x' }), mayShow() {}, mayTell: () => true };
  const store = makeGlassStore(folder(t), { included: folder(t) }), runner = makeRunner({ store, connectors: () => connectors, limits: { saidMs: 20000 } });
  t.after(() => runner.end());
  // it used to look at Workplan, and keeps what it saw; it was changed, and now uses the other one
  const id = store.save('', { name: 'My App', uses: [{ connector: 'pinboard', tools: ['find'], why: 'to look' }], stays: false }, "app({ async start(g) { await g.use('pinboard', 'find'); g.show('x'); } });");
  store.allow(id, { looked: true, yes: [{ connector: 'work', made: 1, name: 'Workplan', kind: 'web', tools: ['find'] }] });
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  let { view } = await runner.open(id, { lang: 'en', ctx });
  await until(async () => { view = await runner.look(view.id, -1, ctx); return /look/i.test((view.lines ?? []).join(' ')); });
  let all = view.lines.join(' ');
  for (let i = 0; i < 4; i++) { view = await runner.touch(view.id, { what: 'down', n: view.n, seen: 5000 }, ctx); all += ` ${view.lines.join(' ')}`; }
  assert.match(all.replace(/\s+/g, ' '), /can be sent on to Workplan/);
});
