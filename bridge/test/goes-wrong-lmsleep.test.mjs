// LM Studio quitting, updating or putting the model away while something is asked of it, and the computer
// asleep when a reminder comes due: what the person is told. A made-up LM Studio stands in; nothing leaves
// this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import './fixtures/stays-open.mjs';
import { makeProvider } from '../providers.mjs';
import { makeTools } from '../glasses/index.js';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';

/** A made-up LM Studio. chat(res) writes the answer; list: the status of its model list, 0 for no answer at all. */
async function lmStudio(t, { chat = null, list = 200 } = {}) {
  const lm = { chat, list };
  const server = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
      if (req.url === '/v1/chat/completions') return lm.chat(res, out);
      if (req.url === '/api/v1/chat') return lm.native(res, out);
      if (!lm.list) return;
      if (lm.list !== 200) return out(lm.list, 'Service Unavailable');
      out(200, { models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }] }] });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  lm.env = { LLM_URL: `http://127.0.0.1:${server.address().port}/v1` };
  return lm;
}
const stream = (...events) => (res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  res.end(events.map((e) => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join(''));
};
const piece = (content, finish) => ({ choices: [{ delta: { content }, ...(finish ? { finish_reason: finish } : {}) }] });
const ask = (lm, extra = {}) => makeProvider({ ...lm.env, ...extra }).ask({ system: 's', history: [{ role: 'user', content: 'hello' }], onProgress: () => {} });

test('a reply that just ends, with no end mark, is not taken for the whole answer', async (t) => {
  const lm = await lmStudio(t, { chat: stream(piece('The quick brown ')) });
  await assert.rejects(ask(lm), /^Error: The model server stopped in the middle of its reply\.$/);
  // either mark is enough: a server that leaves one of them out is not turned away
  lm.chat = stream(piece('All of it.', 'stop'));
  assert.equal((await ask(lm)).message.content, 'All of it.');
  lm.chat = stream(piece('All of it.'), '[DONE]');
  assert.equal((await ask(lm)).message.content, 'All of it.');
});

test('a reply over Work IQ that just ends, before LM Studio says it is finished, is not taken for the whole answer', async (t) => {
  const events = (...list) => (res) => { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.end(list.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')); };
  const lm = await lmStudio(t, {});
  const workIq = { server: 'workiq', tools: ['ask'] }, said = { type: 'message.delta', content: 'The quick brown ' };
  const over = () => makeProvider(lm.env).ask({ system: 's', history: [{ role: 'user', content: 'hello' }], onProgress: () => {}, workIq });
  lm.native = events({ type: 'chat.start' }, said);
  await assert.rejects(over(), /^Error: The model server stopped in the middle of its reply\.$/);
  lm.native = events(said, { type: 'chat.end', result: { output: [{ type: 'message', content: 'The quick brown fox.' }] } });
  assert.equal((await over()).message.content, 'The quick brown fox.');
});

test('LM Studio starting or updating is not called a computer with no model', async (t) => {
  const lm = await lmStudio(t, { list: 503, chat: (res, out) => out(503, 'Service Unavailable') });
  const wait = /starting or updating.*Wait a minute/;
  await assert.rejects(makeProvider(lm.env).model(), wait);
  await assert.rejects(ask(lm), wait);
  await assert.rejects(ask(lm, { LLM_MODEL: 'm' }), wait);
  lm.list = 200;
  await assert.rejects(makeProvider(lm.env).ask({ system: 's', history: [{ role: 'user', content: 'hi' }] }), wait);
});

test('an LM Studio that takes the request and says nothing is not called a slow model', { timeout: 30000 }, async (t) => {
  const lm = await lmStudio(t, { list: 0 });
  await assert.rejects(makeProvider(lm.env).model(), /not answering.*starting or updating.*Wait a minute/);
});

test('a model put away or crashed in the middle is said in plain words', async (t) => {
  const lm = await lmStudio(t);
  const failsWith = (message) => { lm.chat = stream(piece('Half'), { error: { message } }); return ask(lm); };
  await assert.rejects(failsWith('Model unloaded.'), /^Error: LM Studio put the model away before the answer was finished\. Try again/);
  await assert.rejects(failsWith('The model has crashed without additional information. (Exit code: null)'), /^Error: The model in LM Studio stopped working\. Try again/);
  const refuses = (error) => { lm.chat = (res, out) => out(400, { error }); return ask(lm); };
  await assert.rejects(refuses('Model was unloaded while the request was still in queue..'), /^Error: LM Studio put the model away/);
  await assert.rejects(refuses('Something else.'), /answered 400: Something else\./);
});

/** The glasses page's tools, with a computer that can be asleep and a clock that is moved by hand. */
function page() {
  const it = { shown: '', clock: Date.now(), awake: true, asks: 0 };
  const due = it.clock + 60000, wire = async (answer) => { if (!it.awake) throw new Error("Can't reach the computer."); return answer; };
  const tools = makeTools({
    draw: (t) => { it.shown = t; }, home: (t) => { it.shown = t || 'HOME'; }, current: () => it.shown, now: () => it.clock, free: () => true,
    get: (name) => { if (name === 'app-reminders') it.asks++; return wire({ reminders: [{ id: 'r', at: due }] }); }, post: () => wire({ name: 'Tea', text: 'Tea is ready', lang: 'en' }),
  });
  it.pass = async (minutes) => { for (let i = 0; i < minutes * 4; i++) { it.clock += 15000; tools.tick(); await new Promise((r) => setImmediate(r)); } };
  return it;
}

test('a reminder that came due while the computer slept for long is still shown when it wakes', async () => {
  const p = page();
  await p.pass(0.25);
  p.awake = false; await p.pass(45);
  assert.doesNotMatch(p.shown, /Tea is ready/);
  p.awake = true; await p.pass(2);
  assert.match(p.shown, /Tea is ready/);
});

test('a page opened while the computer sleeps asks for the reminders again when it is back', async () => {
  const p = page();
  p.awake = false; await p.pass(3);
  p.awake = true; await p.pass(2);
  assert.match(p.shown, /Tea is ready/);
});

test('the reminders are asked for once a minute, not at every tick', async () => {
  const p = page();
  await p.pass(5);
  assert.ok(p.asks <= 6, `asked ${p.asks} times in five minutes`);
  const q = page();
  q.awake = false; await q.pass(2);
  q.awake = true; await q.pass(5);
  assert.ok(q.asks <= 8, `asked ${q.asks} times in seven minutes`);
});

test('a reminder that comes late says when it was due', async (t) => {
  const folder = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'wrong-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
  let clock = Date.now();
  const store = makeGlassStore(folder(), { included: folder() }), runner = makeRunner({ store, now: () => clock, limits: { saidMs: 20000 } });
  t.after(() => runner.end());
  const ctx = { cfg: {}, script: async (x) => x, encrypted: true, mark: '' };
  const set = async (name, minutes, text) => {
    const id = store.save('', { name }, `app({ start(g) { g.remind(g.now() + ${minutes * 60000}, '${text}'); g.show('ok'); } });`), had = runner.reminders().length;
    await runner.open(id, { lang: 'en', ctx });
    for (let i = 0; i < 400 && runner.reminders().length === had; i++) await new Promise((r) => setTimeout(r, 20));
    return runner.reminders().at(-1);
  };
  const first = await set('One', 30, 'Call Ana'), second = await set('Two', 60, 'Stretch');
  clock = first.at + 20000;
  assert.equal((await runner.due(first.id, ctx)).text, 'Call Ana', 'on time: only its own words');
  clock = second.at + 40 * 60000;
  const late = (await runner.due(second.id, ctx)).text, was = new Date(second.at), two = (n) => String(n).padStart(2, '0');
  assert.match(late, /^\(Due .*\) Stretch$/);
  assert.ok(late.includes(`${two(was.getHours())}:${two(was.getMinutes())}`), late);
  // The answer can be lost on the way (the computer dozes off while sending it). The page then asks
  // again a minute or more later, and the reminder has to be there still.
  const third = await set('Three', 90, 'Water');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  clock = third.at;
  await runner.due(third.id, ctx);
  t.mock.timers.tick(7 * 60000);
  assert.equal((await runner.due(third.id, ctx)).name, 'Three');
  t.mock.timers.reset();
});
