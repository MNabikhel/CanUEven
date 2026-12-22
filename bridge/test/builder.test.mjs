// "Make me an app that ...": what is taken for a wish, what the model is told and what never leaves,
// how a reply is read and tried, the corrections, the one question, versions, and the model that builds.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { wishFor, changeFor } from '../builder/wish.mjs';
import { IDEAS } from '../builder/ideas.mjs';
import { instructions, firstMessage, readReply } from '../builder/prompt.mjs';
import { checkApp } from '../builder/check.mjs';
import { makeMaker } from '../builder/maker.mjs';
import { makeBuilder, buildChanges, builderView, bestOf, costOf, ADVICE } from '../builder/model.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeTools } from '../glasses/index.js';
import { LINES, LINE_WIDTH, widthOf } from '../glasses/text.js';
import { cleanEnv } from './helpers.mjs';

const COUNTER = `app({
  start(g) { this.n = g.load('n') || 0; this.draw(g); },
  draw(g) { g.show({ top: 'Water today', body: 'Glasses: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },
});`;
const reply = (name = 'Water Count', code = COUNTER, uses = '') => `NAME: ${name}\nABOUT: Counts glasses of water\n${uses}\`\`\`js\n${code}\n\`\`\``;
const EVENTS = { id: 'example', name: 'My calendar', tools: [{ name: 'events', title: 'Events', about: 'The events of some days: { events: [{ title, start, end, allDay, place }] }', reads: true, on: true, args: [{ name: 'days', type: 'integer', needed: false, about: '' }] },
  { name: 'add_event', title: 'Add an event', about: 'Adds an event', reads: false, on: true, args: [{ name: 'title', type: 'string', needed: true, about: '' }] }] };
const until = async (fn, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('that did not happen in time'); await new Promise((r) => setTimeout(r, 25)); } };

// ---- what is said ----
test('a wish for an app is one, for the glasses or for the computer; a question is not', () => {
  for (const [said, where] of [['Make me an app that shows my next two meetings', 'glasses'], ['Can you build an app that counts my push-ups?', 'glasses'], ['create a ping pong game', 'computer'], ['给我做一个记俯卧撑的应用', 'glasses'], ['Make a ping pong game on my glasses', 'glasses'], ['build a drawing app', 'computer']]) assert.equal(wishFor(said)?.where, where, said);
  for (const said of ['How do I make an app?', 'make a cake', 'What is the best app for running?', 'Make a packing list for a weekend at the beach', 'Set a timer for ten minutes', '怎么做应用？']) assert.equal(wishFor(said), null, said);
  assert.equal(wishFor('make me an app')?.unclear, true);
  for (const i of IDEAS) for (const lang of ['en', 'zh', 'zh-Hant']) assert.ok(i[lang], 'every idea in three scripts');
  assert.equal(IDEAS.length, 12);
});
test('a change names its app, or is about the one that was open; an ordinary sentence is neither', () => {
  const names = [{ id: 'a1', name: 'Next Up' }, { id: 'b2', name: 'Tip Helper' }];
  assert.equal(changeFor('change Next Up so that it shows three meetings', { names })?.id, 'a1');
  assert.equal(changeFor('make the text shorter', { names, current: 'b2' })?.id, 'b2');
  assert.equal(changeFor('undo that', { names, current: 'b2' })?.undo, true);
  for (const said of ['make the text shorter', 'undo that', 'open Next Up', 'what is the next train?']) assert.equal(changeFor(said, { names, current: '' }), null, said);
  for (const said of ['Why is the sky blue?', 'set a timer for five minutes', 'What is a tip?']) assert.equal(changeFor(said, { names, current: 'a1' }), null, said);
});

// ---- the words for the model, and its reply ----
test('the model gets the rules, the wish and the names of tools; not what a connector is called by whom or holds', () => {
  assert.match(instructions(), /g\.show/);
  const m = firstMessage({ wish: 'my next two meetings', connected: [EVENTS], asked: { question: 'Which calendar?', answer: '' } });
  assert.match(m, /example \| events/); assert.match(m, /Only looks\./); assert.match(m, /Changes something\./); assert.match(m, /you decide/);
  assert.match(firstMessage({ wish: 'x' }), /none is connected/);
  const off = { ...EVENTS, tools: EVENTS.tools.map((t) => ({ ...t, on: t.name === 'events' })) };
  assert.doesNotMatch(firstMessage({ wish: 'x', connected: [off] }), /add_event/, 'a tool that is switched off is not named');
});
test('a reply is read as it was asked for, and as small models write it', () => {
  const r = readReply(reply('Next Up', COUNTER, 'USES: example | events | to show your meetings\nUSES: example | add_event: to add one\n'));
  assert.deepEqual(r.about, { kind: 'glasses', name: 'Next Up', about: 'Counts glasses of water', uses: [{ connector: 'example', tools: ['events', 'add_event'], why: 'to show your meetings' }] });
  assert.equal(readReply(`<think>app({ no })</think>\n**NAME:** Water\n\`\`\`javascript\n${COUNTER}\n\`\`\`\nHope it helps!`).about.name, 'Water');
  assert.equal(readReply(COUNTER, { wish: 'an app that counts water' }).about.name, 'Counts water');
  assert.match(readReply(reply('X', `// takes <think> out\n${COUNTER.replace("'Glasses: '", "'<think>a</think>' + 'Glasses: '")}`)).code, /<think>a<\/think>/, 'the marks of thinking inside the code stay');
  assert.equal(readReply('QUESTION: Which sport?').question, 'Which sport?');
  assert.match(readReply('CANNOT: There is no weather here.').cannot, /weather/);
  assert.ok(readReply('Here is an idea!').problem);
});

// ---- the trial ----
const about = (uses = []) => ({ kind: 'glasses', name: 'Try', about: '', uses });
test('an app that works passes, and its first screen is the preview', async () => {
  const r = await checkApp({ code: COUNTER, about: about() });
  assert.deepEqual([r.problems, r.broken], [[], false]);
  assert.ok(r.preview.join('\n').includes('Glasses: 0'));
});
test('faults are found: broken code, an endless loop, a missing value, a dead touch, the internet, a change nobody asked for', async () => {
  const use = [{ connector: 'example', tools: ['events'], why: '' }], both = [{ connector: 'example', tools: ['events', 'add_event'], why: '' }];
  const shows = (what, more = '') => `app({ start(g) { g.show(${what}); }, ${more} });`;
  const all = await Promise.all([
    [`app({ start(g) { g.show('a' }); `, true, /./], [`app({ start(g) { while (true) {} } });`, true, /loop/], [shows(`'You: ' + this.name`), false, /undefined/],
    [shows(`{ body: 'Hello', bottom: 'Tap: next' }`), false, /tap changed nothing/], [`app({ async start(g) { g.show('x'); await fetch('https://example.com'); } });`, true, /fetch/],
    [shows(`{ body: 'Hi' }`, `async tap(g) { const e = await g.use('example', 'events', {}); g.show(String(e.events.length)); }`), true, /USES/],
    [`app({ async start(g) { g.show('Wait'); try { await g.use('example', 'add_event', { title: 'x', start: '2027-01-01T10:00' }); } catch { } g.show('Done'); } });`, false, /before the wearer touched/, both],
    [`app({ async start(g) { g.show('Wait'); const r = await g.use('example', 'events', {}); g.show(String(r.events.length)); } });`, false, /when the answer was no/, use],
  ].map(async ([code, broken, says, uses]) => [await checkApp({ code, about: about(uses), connected: [EVENTS] }), broken, says, code]));
  for (const [r, broken, says, code] of all) { assert.match(r.problems.join('\n'), says, code); assert.equal(r.broken, broken, code); }
});

// ---- the maker ----
function workshop(replies, { connected = [], cloud = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-builder-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') });
  const asked = [], dropped = [], faults = new Map(), left = [...replies];
  const provider = { cloud, ask: async (q) => { asked.push(structuredClone(q.history)); const r = left.shift(); if (r instanceof Error) throw r; return { model: 'made-up', usage: { in: 1e4, out: 5e3 }, message: { content: r }, ...(r === 'REFUSED' ? { refused: true } : {}) }; } };
  const runner = { open: async () => {}, close() {}, openNow: () => [], drop: (id) => dropped.push(id), fault: (id) => faults.get(id) ?? null };
  let queue = Promise.resolve();
  const maker = makeMaker({ store, runner, builder: () => ({ provider, service: 'anthropic' }), connected: async () => connected, inTurn: (fn) => (queue = queue.then(fn)) });
  const settled = (id) => until(() => { const n = maker.news(id); return n.state !== 'building' && n; });
  return { dir, store, maker, asked, dropped, faults, settled, runner };
}
test('a wish becomes a saved app; a fault goes back to the model and is corrected', async () => {
  const w = workshop([reply('Water Count', COUNTER.replace("'Glasses: ' + this.n", "'Glasses: ' + this.count")), reply()]);
  const { id } = w.maker.begin('count my water');
  assert.equal((await w.settled(id)).state, 'ready');
  assert.equal(w.asked.length, 2); assert.match(w.asked[1].at(-1).content, /undefined/);
  const a = w.maker.list()[0];
  assert.equal(a.name, 'Water Count'); assert.equal(a.request, 'count my water'); assert.ok(a.preview.length); assert.equal(w.store.code(id), COUNTER);
});
test('a model that never gets it right builds nothing, and a change that fails leaves the app as it was', async () => {
  const bad = reply('Bad', 'app({ start(g) { nothing.here(); } });');
  const w = workshop([bad, bad, bad, bad, reply(), bad, bad, bad, bad]);
  assert.equal((await w.settled(w.maker.begin('one').id)).state, 'failed'); assert.equal(w.asked.length, 4); assert.equal(w.store.list().length, 0);
  const { id } = w.maker.begin('two'); await w.settled(id);
  w.maker.begin('make it worse', { id });
  const n = await w.settled(id); assert.deepEqual([n.state, n.change], ['failed', true]); assert.equal(w.store.code(id), COUNTER);
});
test('one question at most: the answer goes to the model, a second question gets "decide yourself", and a bare wish asks without a model', async () => {
  const w = workshop(['QUESTION: Which sport?', 'QUESTION: And how many players?', reply('Score')]);
  const { id } = w.maker.begin('keep score');
  assert.equal((await w.settled(id)).question, 'Which sport?');
  w.maker.expect(id); assert.equal(w.maker.answering(), id);
  w.maker.answer(id, 'badminton'); assert.equal(w.maker.answering(), '');
  assert.equal((await w.settled(id)).state, 'ready'); assert.match(w.asked[1][0].content, /badminton/); assert.match(w.asked[2].at(-1).content, /decide yourself/);
  const v = workshop([reply()]), job = v.maker.begin('app', { unclear: true });
  assert.equal(v.maker.news(job.id).state, 'asking'); assert.equal(v.asked.length, 0);
  v.maker.answer(job.id, ''); assert.equal(v.maker.news(job.id).state, 'gone', 'nothing was said about it: nothing is built');
});
test('a change is a new version that can be undone, what the app kept stays, and an open one is closed first', async () => {
  const w = workshop([reply(), reply('Water Count', COUNTER.replace('one more', 'more'))]);
  const { id } = w.maker.begin('count my water'); await w.settled(id); w.store.keep(id, { n: 3 });
  assert.equal(w.maker.currentId(), id, 'the app just built is the one "make it shorter" is about');
  w.maker.begin('shorter', { id }); assert.equal((await w.settled(id)).change, true);
  assert.match(w.asked[1][0].content, /Water today/); assert.doesNotMatch(JSON.stringify(w.asked), /"n":3/);
  assert.ok(w.dropped.includes(id)); assert.match(w.store.code(id), /Tap: more/); assert.deepEqual(w.store.kept(id), { n: 3 });
  w.maker.undo(id); assert.equal(w.store.code(id), COUNTER);
});
test('after a real mistake the model hears where, never the message', async () => {
  const w = workshop([reply(), reply()]);
  const { id } = w.maker.begin('count'); await w.settled(id);
  w.faults.set(id, { message: 'TypeError: cannot read Dinner with Priya', line: 2, what: 'start', at: 1 });
  w.maker.repair(id); await w.settled(id);
  assert.match(w.asked[1][0].content, /TypeError in start, line 2/); assert.doesNotMatch(JSON.stringify(w.asked), /Priya/);
});
test('stopped, declined, cannot, and deleted while it was being changed', async () => {
  const w = workshop(['CANNOT: There is no weather here.', 'REFUSED', reply(), reply()]);
  let n = await w.settled(w.maker.begin('weather').id); assert.deepEqual([n.state, n.cannot, n.error], ['failed', true, 'There is no weather here.']);
  n = await w.settled(w.maker.begin('something').id); assert.match(n.error, /declined/);
  const { id } = w.maker.begin('water'); await w.settled(id);
  w.maker.begin('x', { id }); w.store.remove(id);
  assert.equal((await w.settled(id)).state, 'failed'); assert.equal(w.store.list().length, 0);
  const gone = w.maker.begin('y'); w.maker.drop(gone.id); await new Promise((r) => setTimeout(r, 50)); assert.equal(w.store.list().length, 0);
});

// ---- the model that builds ----
test('a cloud service builds only after a key and a yes, and never while Work IQ is on', () => {
  const local = { cloud: false }, key = 'made-up-key';
  assert.throws(() => buildChanges({ provider: 'anthropic' }, {}), /API key/);
  assert.throws(() => buildChanges({ provider: 'anthropic', apiKey: key }, {}), /Tick the box/);
  assert.throws(() => buildChanges({ provider: 'constructor' }, {}), /Choose/);
  assert.deepEqual(buildChanges({ provider: 'anthropic', apiKey: key, model: 'claude-opus-5-6', cloudOk: true }, {}), { BUILD_PROVIDER: 'anthropic', BUILD_MODEL: 'claude-opus-5-6', ANTHROPIC_API_KEY: key });
  const env = { BUILD_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: key };
  assert.equal(makeBuilder({}, local).provider, local); assert.equal(makeBuilder(env, local).provider.cloud, true);
  const work = makeBuilder(env, local, { workIq: true }); assert.equal(work.provider, local); assert.match(work.problem, /Work IQ is on/);
  assert.equal(makeBuilder({ BUILD_PROVIDER: 'openai' }, local).provider, local, 'a missing key does not keep CanUEven from starting');
  assert.doesNotMatch(JSON.stringify(builderView(env, makeBuilder(env, local))), /made-up-key/);
  assert.equal(bestOf('openai', ['gpt-6.2-sol', 'other']), 'gpt-6.2-sol'); assert.equal(bestOf('openai', ['other']), '');
  assert.ok(costOf('anthropic', 'claude-opus-5-6', { in: 10000, out: 5000 }).includes('14')); assert.match(ADVICE.points.map((p) => p[0]).join(), /leaves this computer.*costs/);
});

// ---- on the glasses ----
function glasses(news) {
  const drawn = [], posts = [], asks = []; let clock = 1e6;
  const tools = makeTools({ draw: (t) => drawn.push(t), now: () => clock, get: async (route) => (!route.startsWith('builder-news') ? {} : news.length > 1 ? news.shift() : news[0]), post: async (n, b) => { posts.push([n, b]); }, ask: (t) => asks.push(t), hear: async () => false, deaf() {} });
  const pass = async (s) => { for (let i = 0; i < s; i++) { clock += 1000; tools.tick(); await new Promise((r) => setTimeout(r, 2)); } };
  return { tools, drawn, posts, asks, pass, on: () => drawn.at(-1) };
}
test('the glasses say how far it is, what could not be built, and "ready"; a tap opens it', async () => {
  const g = glasses([{ id: 'a', state: 'building', step: 'writing', request: 'count my water' }, { id: 'a', state: 'building', step: 'trying', request: 'count my water' }, { id: 'a', state: 'ready', name: 'Water Count' }]);
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1); assert.match(g.on(), /count my water/);
  g.tools.close(); assert.equal(g.tools.open, ''); await g.pass(3); assert.match(g.tools.note, /Trying it out/);
  await g.pass(5); assert.match(g.on(), /"Water Count" is ready\.\n\nTap: open/); g.tools.tap(); assert.deepEqual(g.asks, ['open Water Count']);
  const c = glasses([{ id: 'b', state: 'building', step: 'writing', request: 'weather' }, { id: 'b', state: 'failed', cannot: true, error: 'There is no weather here.' }]);
  c.tools.take({ kind: 'builder', do: 'watch', id: 'b', lang: 'en' }); await c.pass(5); assert.match(c.on(), /cannot be built[^]*no weather/);
});
test('the question: a tap goes to the microphone, a double tap says "you decide"; in Mandarin everything fits too', async () => {
  const long = 'What should the quiz be about, and how many questions should it ask you each time you open it, and shall it keep the score?';
  const g = glasses([{ id: 'a', state: 'asking', question: long }]);
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1);
  assert.match(g.on(), /Tap: answer {3}Double tap: you decide/); assert.deepEqual(g.posts, [['builder-asked', { id: 'a' }]]); assert.equal(g.tools.tap(), false);
  g.tools.close(); assert.deepEqual(g.posts.at(-1), ['builder-decide', { id: 'a' }]);
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const n of [{ state: 'asking', question: long }, { state: 'asking', open: true, question: '这个应用要做什么？' }, { state: 'ready', name: 'A name that is really forty letters long' }, { state: 'failed', error: long.repeat(3) }, { state: 'failed', change: true, name: 'X', error: long.repeat(3) }, { state: 'building', step: 'fixing', request: long.repeat(3) }, { state: 'gone' }]) {
    const t = glasses([{ id: 'a', ...n }]); t.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang }); await t.pass(1);
    const lines = t.on().split('\n'); assert.ok(lines.length <= LINES && lines.every((l) => widthOf(l) <= LINE_WIDTH), `${lang} ${n.state}: ${t.on()}`);
  }
});

// ---- through the bridge ----
const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'builder-check-key-0123456789', CLOUD_KEY = 'made-up-cloud-key';
let bridge, port, dir, server; const seen = []; let answers = [];
const page = (route, body) => fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, ...(await r.json()) }));
before(async () => {
  // LM Studio, OpenAI and Anthropic in one: every request is written down
  server = http.createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null, who = req.headers['anthropic-version'] ? 'anthropic' : req.headers.authorization?.includes(CLOUD_KEY) ? 'openai' : 'local';
    if (body && !(body.max_tokens === 1)) seen.push({ who, url: req.url, raw });
    const send = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    if (/\/models\//.test(req.url)) return send({ id: 'claude-opus-5-6', type: 'model', display_name: 'Claude Opus 5.6', created_at: '2026-01-01T00:00:00Z' });
    if (/models/.test(req.url)) return send(req.url.startsWith('/api') ? { models: [{ type: 'llm', key: 'local-model', loaded_instances: [{ id: 'local-model', config: { context_length: 32768 } }], max_context_length: 32768 }] } : { data: [{ id: who === 'local' ? 'local-model' : 'gpt-6.3-astra', created: 1 }] });
    if (!body) { res.statusCode = 404; return send({}); }
    const building = /smart glasses\. The wearer/.test(raw), text = building ? answers.shift() ?? reply() : 'An ordinary answer.';
    if (!body.stream) return send({ choices: [{ message: { content: text }, finish_reason: 'stop' }] });
    res.setHeader('Content-Type', 'text/event-stream');
    const event = (o) => res.write(`${o.type ? `event: ${o.type}\n` : ''}data: ${JSON.stringify(o)}\n\n`);
    if (who === 'anthropic') {
      event({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 5000, output_tokens: 1 } } });
      event({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); event({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }); event({ type: 'content_block_stop', index: 0 });
      event({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 4000 } }); event({ type: 'message_stop' }); return res.end();
    }
    event({ choices: [{ delta: { content: text } }] }); event({ choices: [{ delta: {}, finish_reason: 'stop' }] });
    if (body.stream_options?.include_usage) event({ choices: [], usage: { prompt_tokens: 5000, completion_tokens: 4000 } });
    res.end('data: [DONE]\n\n');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${server.address().port}`;
  port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-builder-bridge-'));
  bridge = spawn(process.execPath, [path.join(here, '../server.mjs')], { env: cleanEnv({ DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `${at}/v1`, OPENAI_BASE_URL: `${at}/v1`, ANTHROPIC_BASE_URL: at, STT_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', START_LM_STUDIO: '0' }), stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; bridge.stdout.on('data', (d) => { out += d; }); bridge.stderr.on('data', (d) => { out += d; }); bridge.said = () => out;
  await until(async () => { if (bridge.exitCode !== null) throw new Error(`bridge did not start:\n${out}`); return fetch(`http://127.0.0.1:${port}/k/${KEY}/pc`).then((r) => r.ok, () => false); });
});
after(() => { bridge?.kill(); server?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('said to the glasses: built here, opened by name, changed with "make the text shorter", undone', async () => {
  answers = [reply(), reply('Water Count', COUNTER.replace('Water today', 'Water'))];
  const r = await page('ask-text', { text: 'Make me an app that counts glasses of water' });
  assert.deepEqual([r.tool.kind, r.tool.do], ['builder', 'watch']);
  const ready = () => until(async () => { const n = await page(`do/builder-news?id=${r.tool.id}`); assert.notEqual(n.state, 'failed', n.error); return n.state === 'ready' && n; });
  assert.equal((await ready()).name, 'Water Count');
  const open = await page('ask-text', { text: 'open Water Count' }); assert.match(open.reply, /Glasses: 0/);
  await page('do/app-close', { s: open.tool.view.id });
  assert.equal((await page('ask-text', { text: 'make the text shorter' })).tool.id, r.tool.id); assert.equal((await ready()).change, true);
  assert.match((await page('ask-text', { text: 'open Water Count' })).reply, /^Water\n/);
  assert.match((await page('ask-text', { text: 'undo that' })).reply, /as it was/); assert.match((await page('ask-text', { text: 'open Water Count' })).reply, /^Water today\n/);
  assert.ok(seen.every((s) => s.who === 'local'), 'nothing went to a cloud service');
});
test('the next thing said answers the question; a game that moves is still a page on the computer', async () => {
  answers = ['QUESTION: Which sport?', reply('Score')];
  const r = await page('ask-text', { text: 'make me an app that keeps score' });
  await until(async () => (await page(`do/builder-news?id=${r.tool.id}`)).state === 'asking'); await page('do/builder-asked', { id: r.tool.id });
  await page('ask-text', { text: 'badminton' }); await until(async () => (await page(`do/builder-news?id=${r.tool.id}`)).state === 'ready');
  assert.match(seen.at(-1).raw, /badminton/);
  assert.match((await page('ask-text', { text: 'create a ping pong game' })).reply, /on the computer/);
});
for (const [service, model] of [['anthropic', 'claude-opus-5-6'], ['openai', 'gpt-6.3-astra']]) {
  test(`${service} builds when chosen on Apps: descriptions go there, questions stay here, and the cost is shown`, async () => {
    const no = await page('settings', { build: { provider: service, model, apiKey: CLOUD_KEY } }); assert.equal(no.status, 400); assert.match(no.error, /Tick the box/);
    const yes = await page('settings', { build: { provider: service, model, apiKey: CLOUD_KEY, cloudOk: true } }); assert.equal(yes.status, 200, yes.error);
    seen.length = 0; answers = [reply(`Cloud ${service}`)];
    const { id } = await page('pc/own-apps-build', { request: 'count my water', where: 'glasses' });
    await until(async () => { const n = await page(`do/builder-news?id=${id}`); assert.notEqual(n.state, 'failed', n.error); return n.state === 'ready'; });
    assert.deepEqual(seen.filter((s) => /smart glasses\. The wearer/.test(s.raw)).map((s) => s.who), [service]);
    const shown = await page('pc/own-apps'), a = shown.apps.find((x) => x.id === id);
    assert.equal(a.model, model); assert.match(a.cost, /cents/); assert.equal(shown.builder.company, service === 'openai' ? 'OpenAI' : 'Anthropic');
    await page('ask-text', { text: 'Why is the sky blue?' }); assert.equal(seen.at(-1).who, 'local', 'a question stays on this computer');
    assert.doesNotMatch(JSON.stringify(shown) + bridge.said(), new RegExp(CLOUD_KEY)); assert.doesNotMatch(bridge.said(), /count my water|glasses of water/, 'the wish is not logged');
    await page('settings', { build: { provider: '' } });
  });
}
test('the screen Apps is for this computer only', async () => {
  const r = await fetch(`http://127.0.0.1:${port}/k/${KEY}/pc/own-apps`, { headers: { 'X-Forwarded-For': '10.0.0.9' } }); assert.equal(r.status, 404);
});
