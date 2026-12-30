// "Make me an app that ...": what is taken for a wish, what the model is told and what never leaves,
// how a reply is read and tried, the corrections, the one question, versions, and the model that builds.
//
// What takes time here is the trial of an app: some twelve runs, a second of computing. Who really runs it:
//   checkApp and inTime below, and a maker with check: null     each time
//   the other makers, and the bridges                           once for each app: the very same trial has the same outcome (fixtures/trials-once.mjs)
// For that, maker.mjs is loaded after the stand-in has been put in its place; check.mjs, loaded before, keeps the real trial.
// The same stand-in holds on to the engine of the locked boxes (fixtures/engine.mjs), here and in the bridges: a box that does run starts sooner.
import './fixtures/trials-once.mjs';
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { needsInternet, wishFor, whereFor, changeFor } from '../builder/wish.mjs';
import { IDEAS, ideasFor } from '../builder/ideas.mjs';
import { instructions, firstMessage, readReply } from '../builder/prompt.mjs';
import { readProblems, checkApp } from '../builder/check.mjs';
import { makeBuilder, buildChanges, builderView, bestOf, costOf, ADVICE } from '../builder/model.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeTools } from '../glasses/index.js';
import { LINES, LINE_WIDTH, pixelsOf, widthOf, twelve } from '../glasses/text.js';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { writeText } from '../lib.mjs';

const TRIALS = process.env.TRIALS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-trials-'));       // one memory for the makers here and for the bridges, which get this environment
process.on('exit', () => { try { fs.rmSync(TRIALS, { recursive: true, force: true }); } catch { /* a bridge that is ending still has one open */ } });
const { makeMaker } = await import('../builder/maker.mjs'), { tryApp: tryOnce } = await import('./fixtures/trial-once.mjs');

const COUNTER = `app({
  start(g) { this.n = g.load('n') || 0; this.draw(g); },
  draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [288, 120], size: 120, align: 'center' }], words: 'Glasses: ' + this.n, bottom: 'Tap: one more' }); },
  tap(g) { this.n++; g.save('n', this.n); this.draw(g); },
});`, SHORTER = COUNTER.replace("'Glasses: '", "'Now '"), NAME = 'Water Count', ABOUT = 'Counts glasses of water';
const reply = (name = NAME, code = COUNTER, uses = '') => `NAME: ${name}\nABOUT: ${ABOUT}\n${uses}\`\`\`js\n${code}\n\`\`\``;
const EVENTS = { id: 'example', name: 'My calendar', tools: [{ name: 'events', title: 'Events', about: 'The events of some days: { events: [{ title, start, end, allDay, place }] }', reads: true, on: true, args: [{ name: 'days', type: 'integer', needed: false, about: '' }] },
  { name: 'add_event', title: 'Add an event', about: 'Adds an event', reads: false, on: true, args: [{ name: 'title', type: 'string', needed: true, about: '' }] }] };
/** Work IQ was last on more than a day ago: what CanUEven reads of it at its next start. */
const aDayOn = (dir) => { fs.mkdirSync(path.join(dir, '.local'), { recursive: true }); fs.writeFileSync(path.join(dir, '.local', 'workiq-on-at'), String(Date.now() - 25 * 3600 * 1000)); };
const until = async (fn, ms = 120000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('that did not happen in time'); await new Promise((r) => setTimeout(r, 25)); } };

// ---- what is said ----
test('a wish for an app is one, for the glasses or for the computer; a question is not', () => {
  for (const [said, where] of [['Make me an app that shows my next two meetings', 'glasses'], ['Can you build an app that counts my push-ups?', 'glasses'], ['create a ping pong game', 'computer'], ['给我做一个记俯卧撑的应用', 'glasses'], ['Make a ping pong game on my glasses', 'glasses'], ['build a drawing app', 'computer']]) assert.equal(wishFor(said)?.where, where, said);
  for (const said of ['How do I make an app?', 'make a cake', 'What is the best app for running?', 'Make a packing list for a weekend at the beach', 'Set a timer for ten minutes', '怎么做应用？']) assert.equal(wishFor(said), null, said);
  assert.equal(wishFor('make me an app')?.unclear, true);
  // one's own numbers and habits are for the glasses, whatever they are about; what is drawn, played or typed is for the computer
  for (const s of ['Log my blood pressure and show a graph', 'Track my weight and show a graph', 'app that logs my blood pressure and shows a graph', 'Help me practice piano every day', 'app to help me practise the piano every day', 'Remind me to take a picture every day', 'app that reminds me to take a photo every day', 'Count my typing breaks', '记录钢琴练习', '应用，记录我的钢琴练习', '記錄鋼琴練習的應用']) assert.equal(whereFor(s), 'glasses', s);
  for (const s of ['a piano', 'an app to play the piano', 'a piano I can practise on', 'a typing tutor that counts my mistakes', 'a drawing app', 'an app that tracks my run on a map', 'a photo editor', 'help me draw a picture', 'a typing game that counts my words', '弹钢琴的应用', '画画', 'a page with charts from a spreadsheet']) assert.equal(whereFor(s), 'computer', s);
  for (const said of ['Make me an app that\'s a tea timer', 'make an app that’s for counting laps', 'I want an app that\'s a tea timer']) assert.equal(wishFor(said)?.where, 'glasses', said);
  for (const i of IDEAS) for (const lang of ['en', 'zh', 'zh-Hant']) assert.ok(i[lang], 'every idea in three scripts');
  assert.equal(IDEAS.length, 4);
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
  assert.match(m, /calendar \| events/); assert.match(m, /Only looks\./); assert.match(m, /Changes something\./); assert.match(m, /you decide/);
  assert.match(firstMessage({ wish: 'x' }), /none is connected/);
  const off = { ...EVENTS, tools: EVENTS.tools.map((t) => ({ ...t, on: t.name === 'events' })) };
  assert.doesNotMatch(firstMessage({ wish: 'x', connected: [off] }), /add_event/, 'a tool that is switched off is not named');
});
test('a reply is read as it was asked for, and as small models write it', () => {
  const r = readReply(reply('Next Up', COUNTER, 'USES: example | events | to show your meetings\nUSES: example | add_event: to add one\n'));
  assert.deepEqual(r.about, { kind: 'glasses', name: 'Next Up', about: 'Counts glasses of water', uses: [{ connector: 'example', tools: ['events', 'add_event'], why: 'to show your meetings; to add one' }] });
  assert.equal(readReply(`<think>app({ no })</think>\n**NAME:** Water\n\`\`\`javascript\n${COUNTER}\n\`\`\`\nHope it helps!`).about.name, 'Water');
  assert.equal(readReply(COUNTER, { wish: 'an app that counts water' }).about.name, 'Counts water');
  assert.match(readReply(reply('X', `// takes <think> out\n${COUNTER.replace("'Glasses: '", "'<think>a</think>' + 'Glasses: '")}`)).code, /<think>a<\/think>/, 'the marks of thinking inside the code stay');
  assert.equal(readReply('QUESTION: Which sport?').question, 'Which sport?');
  assert.match(readReply('CANNOT: There is no weather here.').cannot, /weather/);
  assert.ok(readReply('Here is an idea!').problem);
});

// ---- the trial ----
const SLOW = /half a second|does not come back|took too long/;
/** checkApp, once more when the clock broke it off: a busy computer can be too slow for a trial, and no app given to this one takes long by itself. */
const inTime = async (what) => { const r = await checkApp(what); return SLOW.test(r.problems.join()) ? checkApp(what) : r; };
const about = (uses = []) => ({ kind: 'glasses', name: 'Try', about: '', uses });
test('an app that works passes, and its first screen is the preview', async () => {
  const r = await inTime({ code: COUNTER, about: about() });
  assert.deepEqual([r.problems, r.broken], [[], false]);
  assert.ok(r.preview[0].words === 'Glasses: 0' && r.preview[0].shapes[0].text === '0');
});
test('faults are found: broken code, an endless loop, a missing value, a dead touch, the internet, a change nobody asked for', async () => {
  const use = [{ connector: 'example', tools: ['events'], why: '' }], both = [{ connector: 'example', tools: ['events', 'add_event'], why: '' }];
  const shows = (what, more = '') => `app({ start(g) { g.show(${what}); }, ${more} });`;
  const all = await Promise.all([
    [`app({ start(g) { g.show('a' }); `, true, /./], [`app({ start(g) { while (true) {} } });`, true, /loop/], [shows(`'You: ' + this.name`), true, /undefined/],
    [shows(`{ body: 'Hello', bottom: 'Tap: next' }`), false, /tap changed nothing/], [`app({ async start(g) { g.show('x'); await fetch('https://example.com'); } });`, true, /fetch/],
    [shows(`{ body: 'Hi' }`, `async tap(g) { const e = await g.use('example', 'events', {}); g.show(String(e.events.length)); }`), true, /USES/],
    [`app({ async start(g) { g.show('Wait'); try { await g.use('example', 'add_event', { title: 'x', start: '2027-01-01T10:00' }); } catch { } g.show('Done'); } });`, false, /before the wearer touched/, both],
    [`app({ async start(g) { g.show('Wait'); const r = await g.use('example', 'events', {}); g.show(String(r.events.length)); } });`, false, /when the answer was no/, use],
  ].map(async ([code, broken, says, uses]) => [await (says.source === 'loop' ? checkApp : inTime)({ code, about: about(uses), connected: [EVENTS] }), broken, says, code]));
  for (const [r, broken, says, code] of all) { assert.match(r.problems.join('\n'), says, code); assert.equal(r.broken, broken, code); }
});

// ---- the maker ----
/** The trial of builder/check.mjs, as the maker runs it. Most checks below let the same few apps be written again and again:
 *  each is really run once, under one name, since none of these shows its own. */
async function trial({ about, ...what }) {
  const got = await inTime({ ...what, about: { ...about, name: NAME, about: ABOUT }, run: tryOnce });
  return got.about ? { ...got, about: { ...got.about, name: about.name, about: about.about } } : got;
}
/** For checks of who is asked, what is marked and which version is there: no trial at all. */
const FINE = async () => ({ problems: [], broken: false, preview: [] });
// check: null leaves the maker its own
function workshop(replies, { connected = [], looksUp, cloud = true, check = trial } = {}, now = Date.now, log = () => {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-builder-')), store = makeGlassStore(dir, { included: path.join(dir, 'none') });
  const asked = [], dropped = [], faults = new Map(), left = [...replies];
  const provider = { cloud, ask: async (q) => { asked.push(structuredClone(q.history)); const r = left.shift(); if (r instanceof Error) throw r; return { model: 'made-up', usage: { in: 1e4, out: 5e3 }, message: { content: r }, ...(r === 'REFUSED' ? { refused: true } : {}) }; } };
  const runner = { open: async () => {}, close() {}, openNow: () => [], drop: (id, { keep = false } = {}) => dropped.push(keep ? [id, true] : id), fault: (id) => faults.get(id) ?? null };
  let queue = Promise.resolve();
  const w = { builder: () => ({ provider, service: 'anthropic' }) };
  const maker = makeMaker({ store, runner, now, log, builder: () => w.builder(), connected: async () => connected, looksUp, ...(check && { check }), inTurn: (fn) => (queue = queue.then(fn)) });
  // these checks press for their builds; the one below on a sentence alone does not
  const begin = maker.begin; maker.begin = (request, how = {}) => begin(request, { tapped: true, ...how }); w.unpressed = begin;
  const settled = (id) => until(() => { const n = maker.news(id); return n.state !== 'building' && n; });
  return Object.assign(w, { dir, store, maker, asked, dropped, faults, settled, runner, provider });
}
test('a wish becomes a saved app; a fault goes back to the model and is corrected', async () => {
  const w = workshop([reply('Water Count', COUNTER.replace("'Glasses: ' + this.n", "'Glasses: ' + this.count")), reply()], { check: null });               // with the trial the maker brings itself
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
test('a small model that never gets a screen is told to be too small; one that nearly did it asks for other words, and so does a cloud service', async () => {
  const none = 'I would write an app like this.', nearly = reply('Nearly', "app({ async start(g) { g.show('One'); await null; nothing.here(); } });");
  const why = async (answers, cloud = false) => { const w = workshop(answers); w.provider.cloud = cloud; return (await w.settled(w.maker.begin('count laps').id)).why; };
  assert.match(await why([none, none, none, none]), /too small for this app\. On the computer, open Apps and choose a stronger model/);
  assert.match(await why([none, nearly, none, none]), /Say it in other words/); assert.match(await why([none, none, none, none], true), /Say it in other words/);
});
test('with a service connected that may know it, a wish for the weather goes to the model', async () => {
  const w = workshop([reply()], { looksUp: () => true }); const { id } = w.maker.begin('shows the weather'); assert.equal((await w.settled(id)).state, 'ready'); assert.equal(w.asked.length, 1);
});
test('live scores, the weather and prices are refused before a model is asked; what the wearer says themselves is not', () => {
  for (const [wish, needs] of [['shows live football scores', 'scores'], ['an app that shows me the NBA results', 'scores'], ['the weather for my walk', 'weather'], ['tells me if it will rain', 'weather'], ['shows the bitcoin price', 'prices'], ['the latest gold price', 'prices'], ['stock market', 'prices'], ['显示今天的天气', 'weather'], ['看足球比分', 'scores'], ['查匯率', 'prices']]) assert.equal(needsInternet(wish), needs, wish);
  for (const wish of ['keeps the score of our tennis game', 'count my water', 'a diary for the weather', 'a quiz about the weather', 'compares the prices I say', 'a scoreboard for two teams', 'shows how long my tea has been steeping', '记录每天的天气', '比分牌', 'splits a bill']) assert.equal(needsInternet(wish), '', wish);
  const w = workshop([]);
  assert.throws(() => w.maker.begin('shows the weather'), (e) => e.status === 400 && /no internet, so it cannot show the weather\. Ask for one that works with what you say/.test(e.message));
  assert.throws(() => w.maker.begin('看足球比分', { lang: 'zh' }), /显示不了实时比分/); assert.equal(w.asked.length, 0); assert.equal(w.maker.jobs().length, 0);
  const { id } = w.maker.begin('an app', { unclear: true }); assert.throws(() => w.maker.answer(id, 'live scores'), /no internet/); assert.equal(w.maker.job(id).state, 'asking', 'and something else can be asked for');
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
  v.maker.answer(job.id, ''); assert.equal(v.maker.news(job.id).state, 'stopped', 'nothing was said about it: nothing is built');
});
test('a change that is waiting for an answer says so, not that it is being made', async () => {
  const w = workshop([reply(), 'QUESTION: Which sport?']);
  const { id } = w.maker.begin('count my water'); await w.settled(id);
  w.maker.begin('make it count sport', { id }); await until(() => w.maker.job(id)?.state === 'asking');
  for (const ask of [() => w.maker.begin('shorter', { id }), () => w.maker.undo(id), () => w.maker.remove(id)]) assert.throws(ask, /waiting for your answer/);
});
test('a change is a new version that can be undone, what the app kept stays, and an open one is closed first', async () => {
  const w = workshop([reply(), reply(NAME, SHORTER)]);
  const { id } = w.maker.begin('count my water'); await w.settled(id); w.store.keep(id, { n: 3 });
  assert.equal(w.maker.current().id, id, 'the app just built is the one "make it shorter" is about');
  w.maker.begin('shorter', { id }); assert.equal((await w.settled(id)).change, true);
  assert.match(w.asked[1][0].content, /Glasses: /); assert.doesNotMatch(JSON.stringify(w.asked), /"n":3/);
  assert.equal(w.store.code(id), SHORTER); assert.deepEqual(w.store.kept(id), { n: 3 });
  w.maker.undo(id); assert.equal(w.store.code(id), COUNTER);
});
test('the day after Work IQ, a repair shows its words first, sends them once for the press, and asks again the next time', async () => {
  const { holdsBack, looksWith } = await import('../builder/stays.mjs'), { default: builder } = await import('../features/builder.mjs');
  const w = workshop([reply(), reply(), reply()]), shown = [];
  const { id } = w.maker.begin('count'); await w.settled(id);
  holdsBack(() => true);
  looksWith((body, words) => { if (body?.look === 'yes') return true; shown.push(words); throw Object.assign(new Error('look'), { status: 409 }); });
  const repair = async (body) => { w.faults.set(id, { message: 'TypeError: x', line: 2, what: 'tap' }); await builder.pc['POST own-apps-repair']({ maker: w.maker }, { body: { id, ...body } }); await w.settled(id); };
  try {
    await assert.rejects(repair(), /look/); assert.equal(w.asked.length, 1, 'nothing sent'); assert.match(shown[0], /Correct the mistake/);
    await repair({ look: 'yes' }); assert.equal(w.asked.length, 2, 'sent once');
    const wish = w.maker.begin('draw my levels', { tapped: true }).id, no = await w.settled(wish); assert.deepEqual([no.state, no.kind, w.asked.length], ['failed', 'today', 2], 'refused, and the screen Apps knows why'); w.maker.stop(wish);
    await assert.rejects(repair(), /look/); assert.equal(w.asked.length, 2);
  } finally { holdsBack(() => false); looksWith(() => false); }
});

test('after a real mistake the model hears where, never the message', async () => {
  const w = workshop([reply(), reply()]);
  const { id } = w.maker.begin('count'); await w.settled(id);
  w.faults.set(id, { message: 'TypeError: cannot read Dinner with Priya', line: 2, what: 'start', at: 1 });
  w.maker.repair(id); await w.settled(id);
  assert.match(w.asked[1][0].content, /TypeError in start, line 2/); assert.doesNotMatch(JSON.stringify(w.asked), /Priya/);
});
test('stopped, declined, cannot, and deleted while it was being changed', async () => {
  const w = workshop(['CANNOT: There is no weather here.', 'REFUSED', reply(), reply(), reply(), reply()]);
  let n = await w.settled(w.maker.begin('when the tram comes').id); assert.deepEqual([n.state, n.cannot, n.why], ['failed', true, 'There is no weather here.']);
  n = await w.settled(w.maker.begin('something').id); assert.match(n.why, /declined/);
  const { id } = w.maker.begin('water'); await w.settled(id);
  w.maker.begin('x', { id }); w.store.remove(id);
  assert.equal((await w.settled(id)).state, 'failed'); assert.equal(w.store.list().length, 0);
  const gone = w.maker.begin('y'); w.maker.drop(gone.id);
  const next = w.maker.begin('z'); await w.settled(next.id); assert.deepEqual(w.store.list().map((a) => a.id), [next.id], 'its turn came after the one that was dropped');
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
  assert.ok(costOf('anthropic', 'claude-opus-5-6', { in: 10000, out: 5000 }).includes('14')); assert.match(ADVICE.leaves, /description.*code.*made-up data.*connectors.*Never what is in your calendar/); assert.match(ADVICE.costs, /cents.*your own API account/);
});

test('nothing reaches a cloud service that builds, unless a press started it', async () => {
  const w = workshop([reply()]), job = w.unpressed('count my water');
  assert.equal((await w.settled(job.id)).state, 'failed'); assert.equal(w.asked.length, 0);
});

// ---- on the glasses ----
function glasses(news) {
  const drawn = [], posts = [], asks = [], g = {}; let clock = 1e6;
  const tools = makeTools({ draw: (t) => drawn.push(t), now: () => clock, get: async (route) => (!route.startsWith('builder-news') ? {} : g.news ? g.news(route) : news.length > 1 ? news.shift() : news[0]), post: async (n, b) => { posts.push([n, b]); if (n === 'app-open') throw new Error('not in this check'); }, ask: (t) => asks.push(t), hear: async () => false, deaf() {} });
  const pass = async (s) => { for (let i = 0; i < s; i++) { clock += 1000; tools.tick(); await new Promise((r) => setTimeout(r, 2)); } };
  return Object.assign(g, { tools, drawn, posts, asks, pass, on: () => drawn.at(-1) });
}
test('the glasses say how far it is, what could not be built, and "ready"; a tap opens it', async () => {
  const g = glasses([{ id: 'a', state: 'building', step: 'writing', request: 'count my water' }, { id: 'a', state: 'building', step: 'trying', request: 'count my water' }, { id: 'a', state: 'ready', name: 'Water Count' }]);
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1); assert.match(g.on(), /count my water/);
  g.tools.close(); assert.equal(g.tools.open, ''); await g.pass(3); assert.match(g.tools.note, /Trying it out/);
  await g.pass(5); assert.match(g.on(), /"Water Count" is ready\.\n\nTap: open/); g.tools.tap(); await g.pass(1);
  assert.deepEqual(g.posts.find(([n]) => n === 'app-open')?.[1], { id: 'a', lang: 'en', hour12: twelve(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone }, 'opened by its id'); assert.deepEqual(g.asks, [], 'its name is not said as a question');
  const c = glasses([{ id: 'b', state: 'building', step: 'writing', request: 'weather' }, { id: 'b', state: 'failed', cannot: true, why: 'There is no weather here.' }]);
  c.tools.take({ kind: 'builder', do: 'watch', id: 'b', lang: 'en' }); await c.pass(5); assert.match(c.on(), /cannot be built[^]*no weather/);
});
test('a double tap that was meant for "Building your app" does not put away "ready", which came in that moment', async () => {
  const g = glasses([{ id: 'a', state: 'building', step: 'writing', request: 'count my water' }, { id: 'a', state: 'ready', name: 'Water Count' }]);
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); while (!/is ready/.test(g.on())) await g.pass(1);
  g.tools.close(); assert.equal(g.tools.open, 'builder'); await g.pass(1); g.tools.close(); assert.equal(g.tools.open, '', 'a second later it closes');
});
test('an answer about the app that got lost on the way does not keep "ready" from coming: it is asked for again', async () => {
  let clock = 1e6, asked = 0, on = '';
  const lost = [], get = (route, ms = 330000) => (!route.startsWith('builder-news') ? Promise.resolve({}) : asked++ ? Promise.resolve({ id: 'a', state: 'ready', name: 'Water Count' }) : new Promise((_, no) => { lost.push({ at: clock + ms, no }); }));
  const tools = makeTools({ draw: (t) => { on = t; }, now: () => clock, get, post: async () => ({}), ask() {} });
  tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' });
  for (let i = 0; i < 25; i++) { clock += 1000; for (const l of lost) if (clock >= l.at) l.no(new Error('The computer took too long.')); tools.tick(); await new Promise((r) => { setImmediate(r); }); }
  assert.match(on, /"Water Count" is ready/);
});
test('the question: a tap goes to the microphone, a double tap says "you decide"; in Mandarin everything fits too', async () => {
  const long = 'What should the quiz be about, and how many questions should it ask you each time you open it, and shall it keep the score?';
  const g = glasses([{ id: 'a', state: 'asking', question: long }]);
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1);
  assert.match(g.on(), /Tap: answer {3}Double tap: you decide/); assert.deepEqual(g.posts, [['builder-asked', { id: 'a' }]]); await g.pass(1); assert.equal(g.tools.tap(), false);
  g.tools.close(); assert.deepEqual(g.posts.at(-1), ['builder-decide', { id: 'a' }]);
  for (const lang of ['en', 'zh', 'zh-Hant']) for (const n of [{ state: 'asking', question: long }, { state: 'asking', open: true, question: '这个应用要做什么？' }, { state: 'ready', name: 'A name that is really forty letters long' }, { state: 'failed', why: long.repeat(3) }, { state: 'failed', change: true, name: 'X', why: long.repeat(3) }, { state: 'building', step: 'fixing', request: long.repeat(3) }, { state: 'gone' }]) {
    const t = glasses([{ id: 'a', ...n }]); t.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang }); await t.pass(1);
    const lines = t.on().split('\n'); assert.ok(lines.length <= LINES && lines.every((l) => widthOf(l) <= LINE_WIDTH), `${lang} ${n.state}: ${t.on()}`);
  }
});

// ---- through the bridge ----
const here = path.dirname(fileURLToPath(import.meta.url)), ONCE = ['--import', new URL('./fixtures/trials-once.mjs', import.meta.url).href], KEY = 'builder-check-key-0123456789', CLOUD_KEY = 'made-up-cloud-key';
let bridge, port, dir, server; const seen = []; let answers = [];
// a wish from the screen Apps says, as the page does, that its field was never open while Work IQ was on
const asSent = (route, body) => (/^(apps(\/\w+\/change)?|pc\/own-apps-(build|change))$/.test(route) && body ? { stays: false, since: Date.now() + 1, ...body } : body);
const page = (route, body) => fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(asSent(route, body)) }).then(async (r) => ({ status: r.status, ...(await r.json()) }));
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
  server.keepAliveTimeout = 120000;                                        // after Node's own 5 s, a bridge that a busy computer held up would ask on a connection just closed
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${server.address().port}`;
  port = await freePort();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-builder-bridge-'));
  bridge = spawn(process.execPath, [...ONCE, path.join(here, '../server.mjs')], { env: cleanEnv({ DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `${at}/v1`, OPENAI_BASE_URL: `${at}/v1`, ANTHROPIC_BASE_URL: at, STT_URL: 'http://127.0.0.1:1/v1', OPEN_BROWSER: '0', START_LM_STUDIO: '0' }), stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; bridge.stdout.on('data', (d) => { out += d; }); bridge.stderr.on('data', (d) => { out += d; }); bridge.said = () => out;
  await until(async () => { if (bridge.exitCode !== null) throw new Error(`bridge did not start:\n${out}`); return fetch(`http://127.0.0.1:${port}/k/${KEY}/pc`).then((r) => r.ok, () => false); });
});
after(() => { bridge?.kill(); server?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('said to the glasses: built here, opened by name, changed with "make the text shorter", undone', async () => {
  answers = [reply(), reply(NAME, SHORTER)];
  const r = await page('ask-text', { text: 'Make me an app that counts glasses of water and draws a wave' });
  assert.deepEqual([r.tool.kind, r.tool.do], ['builder', 'watch']);
  const ready = () => until(async () => { const n = await page(`do/builder-news?id=${r.tool.id}`); assert.notEqual(n.state, 'failed', n.why); return n.state === 'ready' && n; });
  assert.equal((await ready()).name, 'Water Count');
  const open = await page('ask-text', { text: 'open Water Count' }); assert.match(open.reply, /Glasses: 0/);
  await page('do/app-close', { s: open.tool.view.id });
  assert.equal((await page('ask-text', { text: 'make the text shorter' })).tool.id, r.tool.id); assert.equal((await ready()).change, true);
  assert.match((await page('ask-text', { text: 'open Water Count' })).reply, /Now 0/);
  assert.match((await page('ask-text', { text: 'undo that' })).reply, /as it was/); assert.match((await page('ask-text', { text: 'open Water Count' })).reply, /Glasses: 0/);
  assert.ok(seen.every((s) => s.who === 'local'), 'nothing went to a cloud service');
});
test('the next thing said answers the question; a game that moves is still a page on the computer', async () => {
  answers = ['QUESTION: Which sport?', reply()];
  const r = await page('ask-text', { text: 'make me an app that keeps score' });
  await until(async () => (await page(`do/builder-news?id=${r.tool.id}`)).state === 'asking'); await page('do/builder-asked', { id: r.tool.id });
  await page('ask-text', { text: 'badminton' }); await until(async () => (await page(`do/builder-news?id=${r.tool.id}`)).state === 'ready');
  assert.match(seen.at(-1).raw, /badminton/);
  assert.match((await page('ask-text', { text: 'create a ping pong game' })).reply, /on the computer/);
});
/** What was asked of a model, without the "Hi" that loads it and the game that an earlier check left to be made. */
const asked = () => seen.filter((s) => !/"input":"Hi"|You build small web apps/.test(s.raw)).map((s) => s.raw.slice(0, 300));
test('"build me a habit tracker" is asked first: nothing goes to a model before the tap, and "just answer" sends the sentence on', async () => {
  const building = () => seen.filter((s) => /smart glasses\. The wearer/.test(s.raw)).length;
  seen.length = 0; answers = [reply('Habit Tracker'), reply('Never')];
  const r = await page('ask-text', { text: 'Build me a habit tracker' });
  assert.match(r.reply, /^Build this as an app\?\na habit tracker$/); assert.deepEqual([r.tool.kind, r.tool.do], ['builder', 'offer']);
  assert.deepEqual(asked(), [], 'nothing leaves before the tap');
  const { id } = await page('do/builder-start', { ticket: r.tool.ticket }); assert.ok(id);
  const news = await until(async () => { const n = await page(`do/builder-news?id=${id}`); assert.notEqual(n.state, 'failed', n.why); return n.state === 'ready' && n; });
  assert.equal(building(), 1); assert.equal(news.name, 'Habit Tracker'); assert.equal(asked().length, 1, 'nor was anything on its way before it');
  // "stop", a moment too late: the app is there, and both ways of stopping say so; it is not forgotten by saying it
  for (const route of ['do/builder-stop', 'pc/own-apps-drop']) {
    const late = await page(route, { id });
    assert.deepEqual([late.status, late.finished, late.name, late.change], [200, true, 'Habit Tracker', false], route);
  }
  assert.equal((await page(`do/builder-news?id=${id}`)).state, 'ready');
  assert.equal((await page('do/builder-start', { ticket: r.tool.ticket })).late, true, 'one tap, one app');
  // double tap: the AI gets the same sentence, once
  const no = (await page('ask-text', { text: 'Build me a mood tracker' })).tool; await page('do/builder-ask', { ticket: no.ticket, text: no.ask });
  const said = await page('ask-text', { text: no.ask }); assert.equal(said.reply, 'An ordinary answer.'); assert.equal(said.tool, undefined);
  assert.equal((await page('do/builder-start', { ticket: no.ticket })).late, true); assert.equal(building(), 1);
  assert.equal((await page('ask-text', { text: 'Build me a mood tracker' })).tool.do, 'offer', 'said once more, it is offered once more');
  assert.match((await page('ask-text', { text: '做一个喝水记录器' })).reply, /^要做成应用吗？\n/);
  // what was said before the settings were changed goes to no model by itself: it can be from the time Work IQ was on
  assert.equal((await page('do/builder-ask', { ticket: 'not-there-any-more', text: 'Build me a mood tracker' })).late, true); assert.equal((await page('ask-text', { text: 'Build me a mood tracker' })).tool.do, 'offer');
});
test('"delete this app" asks, "stop" ends what is being made, and a reminder never reaches the AI', async () => {
  const open = await page('ask-text', { text: 'open Habit Tracker' });
  const gone = await page('ask-text', { text: 'Delete this app' }); assert.deepEqual([gone.tool.kind, gone.tool.do, gone.tool.name], ['app', 'delete', 'Habit Tracker']);
  await page('do/app-close', { s: open.tool.view.id }); await page('ask-text', { text: 'Why is the sky blue?' });
  assert.match((await page('ask-text', { text: 'Delete this app' })).reply, /^Which app\? Say its name, like: delete .+\.$/, 'another answer came between: no app is looked at');
  const asking = async (text) => { answers = ['QUESTION: Which one?']; const { tool } = await page('ask-text', { text }); await until(async () => (await page(`do/builder-news?id=${tool.id}`)).state === 'asking'); return tool.id; };
  await asking('make me an app that keeps score'); assert.equal((await page('ask-text', { text: 'stop building the app' })).reply, 'Stopped. No app is built.');
  await asking('make me an app that keeps score'); assert.equal((await page('ask-text', { text: 'stop building the score app' })).reply, 'Stopped. No app is built.', 'by what it is about');
  assert.equal((await page('ask-text', { text: 'stop building the app' })).reply, 'No app is being built right now.');
  await page('ask-text', { text: 'open Habit Tracker' }); await asking('change Habit Tracker so that it counts by two'); assert.equal((await page('ask-text', { text: 'Stop changing the app' })).reply, 'Stopped. Habit Tracker is as it was.');
  seen.length = 0;
  for (const text of ['Remind me at 3 pm to call home', 'remind me tomorrow to call Sam', 'Remind me to call home', 'Wake me at 7', 'wake me up', '下午三点提醒我打电话回家', '七点叫我起床']) { const got = await page('ask-text', { text }); assert.ok(got.reply, `${text}: ${JSON.stringify(got)}`); }
  assert.deepEqual(asked(), [], 'none of them reached a model');
});
for (const [service, model] of [['anthropic', 'claude-opus-5-6'], ['openai', 'gpt-6.3-astra']]) {
  test(`${service} builds when chosen on Apps: descriptions go there, questions stay here, and the cost is shown`, async () => {
    const no = await page('settings', { build: { provider: service, model, apiKey: CLOUD_KEY } }); assert.equal(no.status, 400); assert.match(no.error, /Tick the box/);
    const yes = await page('settings', { build: { provider: service, model, apiKey: CLOUD_KEY, cloudOk: true } }); assert.equal(yes.status, 200, yes.error);
    seen.length = 0; answers = [reply()];
    const { id } = await page('pc/own-apps-build', { request: 'count my water and draw a wave', where: 'glasses' });
    await until(async () => { const n = await page(`do/builder-news?id=${id}`); assert.notEqual(n.state, 'failed', n.why); return n.state === 'ready'; });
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
test('a connections file that cannot be read takes neither the list of apps nor a new wish with it', async () => {
  const file = path.join(dir, 'kept', 'connectors.json'); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, '{"half');
  try {
    const shown = await page('pc/own-apps'); assert.equal(shown.status, 200, shown.error); assert.ok(Array.isArray(shown.apps)); assert.deepEqual([shown.connectors, shown.has], [[], []]);
    answers = [reply()]; const { id, error } = await page('pc/own-apps-build', { request: 'count my water and draw a wave', where: 'glasses' }); assert.ok(id, error);
    await until(async () => { const n = await page(`do/builder-news?id=${id}`); assert.notEqual(n.state, 'failed', n.why); return n.state === 'ready'; });
    assert.equal(fs.readFileSync(file, 'utf8'), '{"half', 'the file is left as it was');
  } finally { fs.rmSync(file, { force: true }); }
});

// ---- what two reviews found ----
test('things in the kitchen, words and parking are not wishes for an app', () => {
  for (const said of ['I need a tool to open this jar', 'Make me something to eat', 'Create something that rhymes with orange', 'I want an application for a parking permit', 'I need a game to play with my kids in the car', '我需要一个工具来修水管', '给我做一个工具箱多少钱', '帮我做一个应用题']) assert.equal(wishFor(said), null, said);
  for (const said of ['I want an app that counts my steps', 'I need a tool on my glasses that counts laps', 'Make something for my glasses that shows the time', '我想要一个应用，提醒我喝水', '做一个眼镜上的小工具，记俯卧撑']) assert.equal(wishFor(said)?.where, 'glasses', said);
});
test('an ordinary sentence is not taken for a change, whatever was open; what is about the app is one', () => {
  const names = [{ id: 'a1', name: 'Next Up' }, { id: 'b2', name: 'Promises' }, { id: 'c3', name: 'Score' }];
  const other = ['Fix this sentence: me and him goes home', 'Change that to French', 'Add 15 and 27', "It doesn't matter", 'Call it a day', 'Let it be', 'Have the Romans ever been to Ireland', 'It is too hot in here', 'Fix the text: me and him goes home', 'Show the time in Tokyo', '时间太晚了',
    '把这句话翻译成英文', '把灯关掉', '应该怎么去火车站', '增加肌肉的方法', '加上税是多少', '它太难了', 'Make promises you can keep', 'Update the score to 3-2', 'In score, what does crescendo mean', 'Have promises ever been broken in politics', 'Go back'];
  for (const said of other) for (const open of [false, true]) assert.equal(changeFor(said, { names, current: 'a1', open }), null, `${said} (${open ? 'open' : 'closed'})`);
  for (const said of ['Show the time', 'Sort the numbers 3 1 2', 'Make the list of planets', 'Make this text more polite', '不要显示时间', 'Make it shorter', 'Remove red wine from a carpet', 'Add a pinch of salt']) assert.equal(changeFor(said, { names, current: 'a1' }), null, said);
  for (const said of ['Make it shorter', 'Make the text shorter', 'Add a second timer', 'Show only the first meeting', 'The title should be in French', 'Let it count down', 'Leave out the time', '不要显示时间', '让它短一点', '把文字改短一点', '加一个倒计时']) assert.equal(changeFor(said, { names, current: 'a1', open: true })?.change !== undefined, true, said);
  for (const said of ['Make the text shorter', 'The app should also show the place', '把文字改短一点']) assert.equal(changeFor(said, { names, current: 'a1' })?.id, 'a1', said);
  assert.equal(changeFor('change the Score app so that it counts by two', { names })?.id, 'c3'); assert.equal(changeFor('change Promises so that the newest is first', { names })?.id, 'b2'); assert.equal(changeFor('把Promises改成只显示一条', { names })?.id, 'b2');
  for (const [said, what] of [['undo that', 'undo'], ['go back to the version before', 'undo'], ['redo that', 'redo'], ['put the change back', 'redo'], ['恢复修改', 'redo']]) assert.equal(changeFor(said, { names, current: 'a1' })?.[what], true, said);
});
test('a question of an app waits for its answer only while it is on the display', () => {
  let t = 1e6; const w = workshop([], {}, () => t), job = w.maker.begin('app', { unclear: true });
  w.maker.expect(job.id); t += 60000; assert.equal(w.maker.answering(), job.id);
  t += 60000; assert.equal(w.maker.answering(), '', 'nobody has looked at it for two minutes');
  w.maker.expect(job.id); w.maker.expect(job.id, false); assert.equal(w.maker.answering(), '', 'something else is on the display');
});
test('the app looked at last is meant only until something else is said', async () => {
  const w = workshop([reply()]), { id } = w.maker.begin('water'); await w.settled(id);
  assert.equal(w.maker.current().id, id); w.maker.passed(); assert.equal(w.maker.current().id, '');
  w.runner.openNow = () => [{ session: 's', app: id }]; assert.deepEqual(w.maker.current(), { id, open: true }, 'an open one is meant all the same');
  w.maker.passed(); assert.equal(w.maker.current().id, '', 'an answer is on the display over it'); w.maker.look(id); assert.equal(w.maker.current().id, id);
});
test('a finished app that cannot be saved that second waits in memory and is saved a little later; stop ends that, and a full disk is said at once', async (t) => {
  const w = workshop([reply(), reply(NAME, SHORTER), reply('Two'), reply('三', COUNTER.replace('Glasses: ', '杯数：').replace('Tap: one more', '轻点：加一')), reply('Four')]), lines = [], file = (id, f) => path.join(w.dir, id, f);
  const inTurn = ((queue) => (fn) => (queue = queue.then(fn)))(Promise.resolve()), runner = { open: async () => {}, close() {}, openNow: () => [], drop() {}, fault: () => null };
  const maker = makeMaker({ store: w.store, runner, builder: () => w.builder(), inTurn, log: (...a) => lines.push(a.join(' ')), again: 50, told: (e) => e.message, check: FINE,
    writable: (id) => { for (const f of ['app.js', 'about.json']) writeText(file(id, f), fs.readFileSync(file(id, f), 'utf8')); } });
  const begin = (wish, how) => maker.begin(wish, { tapped: true, from: 'glasses', ...how }).id, settled = (id) => until(() => { const n = maker.news(id); return n.state !== 'building' && n; }), waits = (id) => until(() => { const n = maker.news(id); return /^Not saved yet|^还没保存/.test(n.request) && n; });
  // a held file is tried five times more, 200 ms apart, before the maker hears of it (replaceFile in update.mjs): counted here, not waited for
  const really = Atomics.wait; t.mock.method(Atomics, 'wait', (...a) => (busy && a[3] === 200 ? 'timed-out' : really.apply(Atomics, a)));
  const rename = fs.renameSync; let busy = true, refused = 0; const held = t.mock.method(fs, 'renameSync', (from, to) => { if (busy && String(to).startsWith(w.dir) && ++refused) throw Object.assign(new Error('EBUSY: rename'), { code: 'EBUSY', syscall: 'rename' }); return rename(from, to); });
  const one = begin('count my water'); let now = await waits(one);
  assert.match(now.request, /another program may be using its file/); assert.deepEqual([now.state, now.drawn], ['building', undefined]); assert.ok(pixelsOf(now.request) * 21 / 17.5 < 2 * 306 * 0.9, 'both lines of the picture hold it');
  busy = false; assert.equal((await settled(one)).state, 'ready'); assert.equal(w.store.code(one), COUNTER);
  // a change: no second copy of the version before it, so that "undo" goes back to it and there is nothing behind it
  busy = true; begin('shorter', { id: one }); await waits(one); refused = 0; await until(() => refused > 12); busy = false;           // tried twice more at least
  assert.equal((await settled(one)).state, 'ready'); assert.equal(w.store.code(one), SHORTER); maker.undo(one); assert.equal(w.store.code(one), COUNTER); assert.equal(w.store.get(one).canUndo, false);
  busy = true; const two = begin('two'); await waits(two); maker.drop(two); busy = false; await inTurn(() => {}); assert.equal(maker.news(two).state, 'stopped'); assert.equal(w.store.list().length, 1);
  held.mock.restore(); const write = fs.writeFileSync; let full = true, stopped = 0; t.mock.method(fs, 'writeFileSync', (to, ...rest) => { if (full && String(to).startsWith(w.dir) && ++stopped) throw Object.assign(new Error('ENOSPC: write'), { code: 'ENOSPC', syscall: 'write' }); return write(to, ...rest); });
  // a full disk is said at once, and not tried again
  const three = begin('数一数', { lang: 'zh' }); now = await settled(three); assert.deepEqual([now.state, now.request, stopped], ['failed', '数一数', 1]); maker.forget('everything'); full = false;
  assert.equal(w.store.list().length, 1);
  full = true; const four = begin('four'); now = await settled(four); full = false; assert.deepEqual([now.state, now.request], ['failed', 'four']); assert.match(now.why, /^The disk is full\./);
  assert.equal(w.asked.length, 5, 'the model was asked once for each'); assert.doesNotMatch(lines.join('\n').replace(/\|.*/g, ''), /water|数一数|four/);
});
test('an undone change can be put back; reminders stay; an undo that is refused touches nothing', async () => {
  const w = workshop([reply(), reply(NAME, SHORTER)]);
  const { id } = w.maker.begin('count my water'); await w.settled(id);
  assert.throws(() => w.maker.undo(id), /no earlier version/); assert.deepEqual(w.dropped, []);
  w.maker.begin('shorter', { id }); await w.settled(id); assert.deepEqual(w.dropped, [[id, true]], 'closed, its reminders kept');
  w.maker.undo(id); assert.equal(w.store.code(id), COUNTER); assert.equal(w.maker.list()[0].canRedo, true);
  w.maker.redo(id); assert.equal(w.store.code(id), SHORTER); assert.equal(w.maker.list()[0].canRedo, false); w.maker.undo(id); assert.equal(w.store.code(id), COUNTER);
});
test('two changes undone come back one at a time, and the newest is not lost', async () => {
  const two = COUNTER.replace('one more', 'two'), three = COUNTER.replace('one more', 'three');
  const w = workshop([reply(), reply('Water Count', two), reply('Water Count', three)], { check: FINE });
  const { id } = w.maker.begin('count my water'); await w.settled(id);
  for (const wish of ['two', 'three']) { w.maker.begin(wish, { id }); await w.settled(id); }
  w.maker.undo(id); w.maker.undo(id); assert.equal(w.store.code(id), COUNTER);
  w.maker.redo(id); assert.equal(w.store.code(id), two); assert.equal(w.maker.list()[0].canRedo, true);
  w.maker.redo(id); assert.equal(w.store.code(id), three); assert.equal(w.maker.list()[0].canRedo, false);
  w.maker.undo(id); assert.equal(w.store.code(id), two, 'and they can be undone again');
});
test('what goes wrong is not in the log in words, and a wish made under Work IQ never goes to a cloud service', async () => {
  const said = [], w = workshop([new Error('Invalid prompt: count my\nsecret water')], {}, undefined, (line, text) => said.push([line, text]));
  await w.settled(w.maker.begin('count my secret water').id);
  assert.ok(said.length); assert.doesNotMatch(said.map((s) => s[0]).join('\n'), /secret/); assert.doesNotMatch(said.map((s) => s.join(' ')).join(''), /\n/);
  const v = workshop([]), here = []; let on = true;
  const local = { cloud: false, ask: async (q) => { here.push(q); on = false; return { model: 'local', message: { content: here.length < 2 ? 'Hm.' : reply() } }; } };
  v.builder = () => (on ? { provider: local, service: 'lmstudio', workIq: true } : { provider: v.provider, service: 'anthropic' });
  await v.settled(v.maker.begin('count').id); assert.equal(here.length, 2); assert.equal(v.asked.length, 0);
});
test('an app may name a kind of thing, as the ones that came with CanUEven do', async () => {
  const code = `app({ async start(g) { g.show('Wait'); try { const r = await g.use('calendar', 'events', { days: 1 }); g.show({ body: r.events[0] ? r.events[0].title : 'Nothing' }); } catch (e) { g.show(e.message); } } });`;
  const r = await inTime({ code, about: about([{ connector: 'calendar', tools: ['events'], why: '' }]), connected: [EVENTS] }); assert.deepEqual(r.problems, []);
  assert.match((await inTime({ code, about: about([{ connector: 'calendar', tools: ['events'], why: '' }]), connected: [] })).problems.join(), /not there/);
  assert.match(firstMessage({ wish: 'x', connected: [EVENTS] }), /calendar \| events/);
});
test('a long empty reply is read quickly', () => {
  for (const s of ['\n'.repeat(120000), ' '.repeat(120000) + '\n', 'const a = 1;\n'.repeat(9000), 'NAME:'.repeat(20000), `NAME: ${' '.repeat(100000)}x`, '* '.repeat(60000)]) { const t = performance.now(); readReply(`x${s}y`); assert.ok(performance.now() - t < 700, `${JSON.stringify(s.slice(0, 12))} took ${Math.round(performance.now() - t)} ms`); }
});
test('a failed build reaches the glasses through the page as it is, and does not hold up the next', async () => {
  // as in app.html: an answer with "error" is a request that failed
  const g = glasses([]), news = { a: { id: 'a', state: 'failed', why: 'There is no weather here.', cannot: true }, b: { id: 'b', state: 'ready', name: 'B' } };
  const w = workshop(['CANNOT: There is no weather here.']); const { id } = w.maker.begin('when the tram comes'); const n = await w.settled(id);
  assert.equal(n.error, undefined, 'the page takes "error" for a request that failed'); assert.match(n.why, /no weather/);
  g.news = (route) => { const k = route.at(-1); if (k === 'x') throw new Error('gone'); return news[k]; };
  for (const k of ['x', 'a', 'b']) g.tools.take({ kind: 'builder', do: 'watch', id: k, lang: 'en' });
  await g.pass(8); assert.match(g.drawn.join('\n'), /no weather/);
});
test('a question that nobody answered comes back, and an app lost with a restart is said', async () => {
  const g = glasses([{ id: 'a', state: 'asking', question: 'Which sport?' }]);
  g.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await g.pass(1); g.tools.away(); await g.pass(20);
  assert.equal(g.tools.open, ''); await g.pass(90); assert.equal(g.tools.open, 'builder'); assert.match(g.on(), /Which sport/);
  const l = glasses([{ id: 'a', state: 'building', step: 'writing' }, { id: 'a', state: 'gone' }]);
  l.tools.take({ kind: 'builder', do: 'watch', id: 'a', lang: 'en' }); await l.pass(1); l.tools.close(); await l.pass(8); assert.match(l.on(), /not being built any more/);
});
test('LM Studio on another network does not build either, unless it was allowed', () => {
  assert.throws(() => makeBuilder({ BUILD_PROVIDER: 'lmstudio', PROVIDER: 'openai', LLM_URL: 'https://models.example.com/v1' }, { cloud: true }), /not on this PC/);
  assert.equal(makeBuilder({ BUILD_PROVIDER: 'lmstudio', PROVIDER: 'openai', LLM_URL: 'https://models.example.com/v1', ALLOW_REMOTE: '1' }, { cloud: true }).own, true);
});
test('through the bridge: "never mind" ends the question, a question stays a question, a bare wish offers "never mind"', async () => {
  const r = await page('ask-text', { text: 'make me an app' });
  assert.equal((await page(`do/builder-news?id=${r.tool.id}`)).open, true); await page('do/builder-asked', { id: r.tool.id });
  seen.length = 0; assert.match((await page('ask-text', { text: 'What is the capital of Peru?' })).reply, /ordinary answer/); assert.equal((await page(`do/builder-news?id=${r.tool.id}`)).state, 'asking');
  await page('do/builder-asked', { id: r.tool.id }); assert.match((await page('ask-text', { text: 'Never mind.' })).reply, /No app is built/); assert.equal((await page(`do/builder-news?id=${r.tool.id}`)).state, 'stopped');
  assert.ok(seen.every((s) => !/smart glasses\. The wearer/.test(s.raw)));
  // a change of an app that came with CanUEven becomes a new one, and that is the one to watch
  answers = [reply()]; const c = await page('ask-text', { text: 'change the Mind Reader app so that it is shorter' }); assert.match(c.tool.id, /^[0-9a-f]{12}$/);
  await until(async () => (await page(`do/builder-news?id=${c.tool.id}`)).state === 'ready');
});

test('"open Tea Timer" opens the app of that name, not the timer; without such an app nothing changes', async () => {
  const { FEATURES, featureFor } = await import('../features/index.mjs'), { byName } = await import('../features/glassapps.mjs');
  const { makeGlassStore: store } = await import('../glassapps/store.mjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'names-'));
  store(dir).save('', { kind: 'glasses', name: 'Tea Timer', about: '', uses: [] }, COUNTER); store(dir).save('', { kind: 'glasses', name: 'Geo Quiz', about: '', uses: [] }, COUNTER); store(dir).save('', { kind: 'glasses', name: '泡茶計時器', about: '', uses: [] }, COUNTER); store(dir).save('', { kind: 'glasses', name: 'Timer', about: '', uses: [] }, COUNTER);
  const ctx = { appsFolder: dir, typed: true, cfg: {}, script: async (t) => t.replace('計時', '计时'), features: FEATURES }, order = FEATURES.filter((f) => ['app', 'basics'].includes(f.name));
  assert.ok(order.indexOf(byName) < order.findIndex((f) => f.name === 'basics'));
  for (const said of ['open Tea Timer', 'Open tea timer.', '打开 Geo Quiz', 'open the tea timer please', 'can you open Tea Timer', 'show Tea Timer', 'open my Tea Timer app', '打开泡茶計時器', '请打开泡茶计时器', 'open Timer']) { const { feature, asked } = await featureFor(said, ctx, order); assert.equal(feature, byName, said); assert.equal(asked.do, 'open'); }
  for (const said of ['show the timer', 'open the kitchen timer', 'start a quiz about birds', 'how long is the timer?']) assert.equal(await byName.match(said, ctx), null, said);
  fs.rmSync(dir, { recursive: true, force: true });
});
test('drawn screens: the four examples the model gets run as they are, and what cannot be read is found', async () => {
  const { EXAMPLES, instructions } = await import('../builder/prompt.mjs'), { drawingProblems } = await import('../builder/drawing.mjs');
  const parts = EXAMPLES.split(/The wish: /).slice(1);
  assert.equal(parts.length, 4); assert.ok(instructions().endsWith(EXAMPLES)); assert.doesNotMatch(instructions(), /\r/, 'one kind of line ending, also from a copy that git fetched on Windows'); assert.match(instructions({ short: true }), /# A complete answer\n\nThe wish: "a tea timer[\s\S]*\n```$/);
  for (const wish of ['I say what I spend', '我说名字，它记下来']) assert.match(instructions({ short: true, wish }), /# A complete answer\n\nThe wish: "the wines I taste[\s\S]*\n```\s*$/, 'the one that listens, for a wish to tell something');
  assert.ok(instructions({ short: true, wish: 'I say it' }).length < 27000, 'small models read it too');
  const example = [{ id: 'x', name: 'Example', kind: 'example', tools: (await (await import('../connectors/example.mjs')).exampleDriver({ now: Date.now }).tools()).map((t) => ({ name: t.name, about: t.description, reads: t.name === 'events', on: true, args: Object.entries(t.inputSchema.properties ?? {}).map(([name, a]) => ({ name, type: a.type, needed: Boolean(t.inputSchema.required?.includes(name)), about: '' })) })) }];
  for (const part of parts) {
    const r = readReply(part), seen = await inTime({ code: r.code, about: r.about, connected: example, draws: true });
    assert.deepEqual(seen.problems, [], r.about.name); assert.ok(seen.preview[0].shapes.length >= 2 && seen.preview[0].words && seen.preview[0].bottom);   // two: late in the day "Day Left" has only its moon and "Nothing more today"
  }
  const t = (text, at, more) => ({ text, at, size: 30, ...more });
  assert.match(drawingProblems([t('Coffee with Priya', [20, 100]), t('In 24 minutes', [40, 104])]).over, /over each other/);
  assert.deepEqual(drawingProblems([t('Coffee with Priya', [20, 100]), { box: [0, 60, 400, 80], fill: 0 }, t('In 24 minutes', [40, 104])]), {}, 'cleared in between');
  assert.match(drawingProblems([t('A title that is far too long for one line of it', [200, 100])]).off, /right edge/);
  assert.deepEqual(drawingProblems([t('A title that is far too long for one line of it', [200, 100], { room: 340, lines: 2 })]), {});
  assert.match(drawingProblems([t('tiny', [20, 100], { size: 12 })]).small, /18 or more/);
  assert.match(drawingProblems([{ group: [t('tiny', [0, 0], { size: 20 })], at: [90, 90], scale: 0.5 }]).small, /size 10/);
  assert.match(drawingProblems([{ box: [0, 0, 500, 200], fill: 15 }]).bright, /dazzles/);
});
test('an app that only shows text is told to draw by a cloud model, not by a small one, and a touch on a drawing is watched', async () => {
  const about = { kind: 'glasses', name: 'X', about: 'x', uses: [] }, text = "app({ start(g) { g.show('one'); } });";
  assert.match((await inTime({ code: text, about, draws: true, run: tryOnce })).problems.join(), /Draw its main screen/); assert.deepEqual((await inTime({ code: text, about, run: tryOnce })).problems, []);      // the same runs both times
  const dead = "app({ start(g) { g.draw({ shapes: [{ text: '1', at: [90, 90], size: 60 }], bottom: 'Tap: next', words: 'one' }); } });";
  assert.match((await inTime({ code: dead, about })).problems.join(), /a tap changed nothing/);
});
test('what is no fault is not sent back: a line that ends in dots, an answer that comes with the next second, touches quicker than anyone\'s', async () => {
  const about = { kind: 'glasses', name: 'X', about: 'x', uses: [] }, say = (t, b) => `g.draw({ shapes: [{ text: String(${t}), at: [90, 90], size: 60 }], bottom: ${b}, words: String(${t}) })`;
  const code = `app({ start(g) { this.n = g.load('n', 0); ${say('this.n', "'Tap: next'")}; }, tap(g) { this.wait = true; g.remind(g.now() + 9e5, 'x'); g.save('n', ++this.n); ${say("'One moment'", "'Looking...'")}; }, tick(g) { if (this.wait) { this.wait = false; ${say('this.n', "'Tap: next'")}; } } });`;
  assert.deepEqual((await inTime({ code, about, draws: true })).problems, []);
  assert.match((await inTime({ code: code.replace('tick(g)', 'never(g)'), about })).problems.join(), /still says that the app is busy/);
});
test('drawing: what is covered, unreadable, below the floor or dazzling is found; what only looks like it is not', async () => {
  const { drawingProblems: bad } = await import('../builder/drawing.mjs'), { checkShapes } = await import('../glassapps/picture.mjs');
  const of = (shapes) => Object.keys(bad(shapes)).join(), t = (text, at, more) => ({ text, at, size: 40, ...more });
  assert.equal(of([{ box: [0, 0, 200, 100], fill: 9 }, t('Hi', [20, 50], { light: 9 })]), 'hidden');
  assert.equal(of([t('Hi', [20, 50]), { box: [0, 0, 200, 100], fill: 2 }]), 'hidden');
  assert.equal(of([{ box: [0, 0, 200, 100], fill: 2 }, t('Hi', [20, 50])]), '');
  assert.equal(of([{ box: [0, 0, 100, 100], fill: 15 }, t('Hi', [20, 50], { light: 0 })]), '');
  assert.equal(of([t('88', [20, 240], { size: 90 })]), 'off');
  assert.equal(of([{ group: [t('88', [20, 30], { size: 60 })], at: [0, 220] }]), 'off');
  assert.equal(of([{ area: [0, 0, 576, 0, 576, 250, 0, 250] }]), 'bright');
  assert.equal(of([{ arc: [288, 128, 120, 0, 360], fill: 15 }]), 'bright');
  assert.equal(of([{ arc: [288, 128, 120, 0, 40], fill: 15 }]), '');
  assert.equal(of([t('Old', [20, 50]), { area: [0, 0, 300, 0, 300, 100, 0, 100], fill: 0 }, t('New', [20, 50])]), '');
  assert.equal(of([t('Same', [20, 50], { light: 4 }), t('Same', [22, 52])]), '');
  assert.equal(of([t('Faint', [20, 50], { light: 5 }), { path: [0, 0, 90, 0], line: 3 }]), 'dim');
  assert.equal(of([t('Faint', [20, 50], { light: 5 }), { group: [{ icon: 'cup', at: [90, 90] }] }]), '');
  assert.match(checkShapes([{ text: '🎉', at: [9, 9] }]).odd.join(), /cannot draw, such as emoji/);
});

// ---- Work IQ: what was made or changed while it was on never goes to a cloud service ----
const LOCAL_ONE = (w, said) => ({ cloud: false, ask: async ({ history }) => { said.push(history); return { message: { content: reply() }, model: 'here' }; } });
test('Work IQ: an app made while it was on is changed only by the model on this computer, also afterwards, after an undo and after a restart', async () => {
  const w = workshop([]), here = [], local = LOCAL_ONE(w, here), cloud = w.provider;
  assert.equal(cloud.cloud, true, 'the stand-in is a cloud service');
  w.builder = () => ({ provider: local, service: 'lmstudio', workIq: true, local });
  const { id } = w.maker.begin('count the secret Acme project'); await w.settled(id);
  assert.equal(w.store.get(id).stays, true); assert.equal(w.maker.list()[0].stays, true);
  w.builder = () => ({ provider: cloud, service: 'anthropic', workIq: false, local });           // off again, a cloud service builds
  w.maker.begin('bigger', { id }); await w.settled(id);
  w.maker.undo(id); w.maker.redo(id); w.maker.undo(id); w.faults.set(id, { message: 'TypeError: x', line: 2, what: 'tap' }); w.maker.repair(id); await w.settled(id);
  assert.equal(here.length, 3); assert.equal(w.asked.length, 0, 'nothing went to the cloud service'); assert.equal(w.store.get(id).stays, true);
  w.builder = () => ({ provider: cloud, service: 'anthropic', workIq: false, local: null });      // and no model here at all
  assert.throws(() => w.maker.begin('smaller', { id }), (e) => e.code === 'stays' && e.status === 409 && /On this computer/.test(e.message));
  assert.throws(() => w.maker.begin('the words of a try that failed', { stays: true }), { code: 'stays' });
  assert.equal(w.asked.length, 0); assert.equal(w.maker.jobs().length, 0);
});
test('Work IQ: the mark comes with a change made while it is on, holds for versions from before, and for an app nobody knows about', async () => {
  const w = workshop([reply(), reply(), reply()], { check: FINE }), here = [], local = LOCAL_ONE(w, here), off = () => ({ provider: w.provider, service: 'anthropic', local });
  w.builder = off;
  const { id } = w.maker.begin('count my water'); await w.settled(id);
  assert.equal(w.store.get(id).stays, false); w.maker.begin('bigger', { id }); await w.settled(id); assert.equal(w.asked.length, 2);
  w.builder = () => ({ provider: local, service: 'lmstudio', workIq: true, local });
  w.maker.begin('say Acme', { id }); await w.settled(id); assert.equal(w.store.get(id).stays, true);
  w.builder = off;
  w.maker.undo(id); assert.equal(w.store.get(id).stays, true); w.maker.undo(id); assert.equal(w.store.get(id).stays, true);
  const unknown = w.store.save('', { kind: 'glasses', name: 'Old one', about: '', uses: [] }, COUNTER);
  w.maker.begin('bigger', { id: unknown }); await w.settled(unknown);
  assert.equal(w.asked.length, 2); assert.equal(here.length, 2);
});
test('Work IQ: switched on in the middle of a build, a correction does not go to the cloud service any more', async () => {
  const w = workshop([reply('Bad', 'app({ start(g) { nothing.here(); } });'), reply()]), here = [], local = LOCAL_ONE(w, here);
  const ask = w.provider.ask;
  w.builder = () => ({ provider: w.provider, service: 'anthropic', local });
  w.provider.ask = async (...a) => { const r = await ask(...a); w.builder = () => ({ provider: local, service: 'lmstudio', workIq: true, local }); return r; };
  const { id } = w.maker.begin('count my water'); await w.settled(id);
  assert.equal(w.asked.length, 1); assert.equal(here.length, 1); assert.equal(w.store.get(id).stays, true);
});
test('Work IQ: pages on the computer keep the mark through a change and an undo, and those from before get it', async () => {
  const { makeStore } = await import('../apps.mjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-')), pages = makeStore(dir), id = 'a'.repeat(12), old = 'b'.repeat(12);
  pages.save(id, { name: 'Pong', stays: false }, '<p>1'); pages.save(id, { name: 'Pong', stays: true }, '<p>2', true); pages.save(id, { name: 'Pong', stays: false }, '<p>3', true);
  assert.equal(pages.get(id).stays, true);
  pages.save(id, { name: 'Pong', stays: false }, '<p>4'); pages.save(id, { name: 'Pong', stays: true }, '<p>5', true); pages.undo(id);
  assert.equal(pages.get(id).stays, true); assert.equal(pages.html(id), '<p>4');
  pages.save(old, { name: 'Old' }, '<p>'); pages.markUnknown(); assert.equal(pages.get(old).stays, true); assert.equal(pages.get(old).name, 'Old');
  fs.rmSync(dir, { recursive: true, force: true });
});
test('Work IQ: "the model on this computer" is on this very computer, or there is none', async () => {
  const { makeBuilder } = await import('../builder/model.mjs'), local = { cloud: false }, cloud = { cloud: true };
  assert.equal(makeBuilder({ PROVIDER: 'lmstudio' }, local).local, local);
  assert.equal(makeBuilder({ PROVIDER: 'lmstudio', LLM_URL: 'http://192.168.1.9:1234/v1' }, local).local, null);
  assert.equal(makeBuilder({ PROVIDER: 'openai', OPENAI_API_KEY: 'x' }, cloud).local, null);
  assert.equal(makeBuilder({ PROVIDER: 'lmstudio', BUILD_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'x' }, local).local, local);
  assert.equal(makeBuilder({ PROVIDER: 'openai', OPENAI_API_KEY: 'x', BUILD_PROVIDER: 'lmstudio' }, cloud).local.cloud, false);
});

/** A whole bridge between two stand-ins: LM Studio on this computer, and OpenAI. Each keeps what it was sent. */
async function twoModels(settings) {
  const http = await import('node:http'), { spawn } = await import('node:child_process'), { cleanEnv } = await import('./helpers.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-two-')), kids = [];
  const model = async (id, says) => {
    const sent = [], server = http.createServer(async (req, res) => {
      let body = ''; for await (const c of req) body += c;
      res.setHeader('content-type', 'application/json');
      if (req.method === 'GET') { res.end(JSON.stringify({ data: [{ id }], id })); return; }
      if (!/chat.completions/.test(req.url)) { res.statusCode = 404; res.end('{}'); return; }
      sent.push(body); res.end(JSON.stringify({ model: id, choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: (it.says ?? says)(body) } }] }));
    }), it = { sent, says: null };
    server.keepAliveTimeout = 120000; await new Promise((r) => server.listen(0, '127.0.0.1', r)); kids.push(() => { server.closeAllConnections(); server.close(); });
    return Object.assign(it, { url: `http://127.0.0.1:${server.address().port}/v1` });
  };
  const says = (body) => (/one complete HTML file/.test(body) ? `<!doctype html><html><head><title>Page ${body.length}</title></head><body><p>hi</p><script>let a = 1;</script></body></html>` : reply());
  const lm = await model('here-model', says), cloud = await model('gpt-6.3-astra', says), key = 'try-key-0123456789abcdefgh', port = await freePort();
  const { fileURLToPath } = await import('node:url'), file = fileURLToPath(new URL('../server.mjs', import.meta.url));
  async function start(env, args = []) {
    const child = spawn(process.execPath, [...ONCE, ...args, file], { env: cleanEnv({ DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), HOST: '127.0.0.1', PORT: String(port), BRIDGE_TOKEN: key, OPEN_BROWSER: '0', STT_CMD: 'x', LLM_URL: lm.url, OPENAI_API_KEY: 'sk-test', OPENAI_BASE_URL: cloud.url, ...env }) });
    let out = ''; child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
    await until(async () => (await fetch(`http://127.0.0.1:${port}/k/${key}/health`).catch(() => null))?.ok).catch(() => { throw new Error(out); });
    return { stop: () => stopped(child), log: () => out };
  }
  const call = async (name, body) => { if (/^(apps(\/\w+\/change)?|pc\/own-apps-(build|change))$/.test(name) && body) body = { stays: false, since: Date.now() + 1, ...body };   // as the page sends it
    const r = await fetch(`http://127.0.0.1:${port}/k/${key}/${name}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  return { dir, lm, cloud, start, call, url: (name) => `http://127.0.0.1:${port}/k/${key}/${name}`, end: () => { for (const k of kids) k(); fs.rmSync(dir, { recursive: true, force: true }); }, settings };
}
/** One such bridge for the checks that need the same settings: LM Studio answers, OpenAI builds, and Work IQ was last on more than
 *  a day ago. Each check gets it with everything said forgotten, and with nothing asked of either model yet. */
let ours = null;
async function weBuildAtOpenAI() {
  const w = await (ours ??= (async () => { const it = await twoModels(); aDayOn(it.dir); it.run = await it.start({ PROVIDER: 'lmstudio', BUILD_PROVIDER: 'openai' }); return it; })());
  await w.call('ask-text', { text: 'Forget everything' }); for (const m of [w.lm, w.cloud]) { m.says = null; m.sent.length = 0; }
  /** A wish, with the tap on its card; the model that builds then asks something. -> its id */
  w.wish = async (text) => {
    w.cloud.says = () => 'QUESTION: Which one is it?';
    const { tool } = await w.call('ask-text', { text }); assert.equal(tool?.do, 'offer', text);
    const { id } = await w.call('do/builder-start', { ticket: tool.ticket }); await until(async () => (await w.call(`do/builder-news?id=${id}`)).state === 'asking'); return id;
  };
  /** What the company was sent, but for the greeting that tries the service. One more wish goes there first: what was on its way before that has arrived by then. */
  w.reached = async () => {
    await w.call('pc/own-apps-drop', { id: await w.wish('make me an app that reminds me of my LAST HERONS') });
    const sent = w.cloud.sent.filter((s) => !/"max_tokens":1,/.test(s)), rest = sent.filter((s) => !s.includes('LAST HERONS')); assert.equal(sent.length, rest.length + 1, 'that wish did get there'); return rest;
  };
  return w;
}
after(async () => { const w = await ours?.catch(() => null); await w?.run.stop().catch(() => {}); w?.end(); });
test('Work IQ, the whole program: apps and pages made while it was on never reach the cloud service that builds later', async () => {
  const w = await twoModels(), SECRET = 'Zanzibar merger';
  const app = async (id) => until(async () => { const l = await w.call('pc/own-apps'); return !l.jobs.some((j) => j.id === id) && l.apps.find((a) => a.id === id); });
  const page = async (id) => until(async () => (await w.call('apps')).apps.find((a) => a.id === id && a.state === 'ready'));
  // a page from before there were marks: the start with Work IQ on marks it
  const old = 'c'.repeat(12); fs.mkdirSync(path.join(w.dir, 'apps')); fs.writeFileSync(path.join(w.dir, 'apps', `${old}.json`), JSON.stringify({ name: SECRET, request: SECRET, model: 'x' })); fs.writeFileSync(path.join(w.dir, 'apps', `${old}.html`), `<html><body>${SECRET}</body></html>`);
  let run = await w.start({ PROVIDER: 'lmstudio', WORK_IQ: '1', LOG_TEXT: '1' });
  try {
    const a = (await w.call('pc/own-apps-build', { request: `count days to the ${SECRET}`, where: 'glasses' })).id; assert.equal((await app(a)).stays, true);
    const p = (await w.call('apps', { request: `a page about the ${SECRET}` })).id; assert.equal((await page(p)).stays, true);
    await run.stop();
    // and one more such page, put back later: each start with Work IQ on marks what has no mark
    const back = 'd'.repeat(12); for (const end of ['json', 'html']) fs.copyFileSync(path.join(w.dir, 'apps', `${old}.${end}`), path.join(w.dir, 'apps', `${back}.${end}`));
    fs.writeFileSync(path.join(w.dir, 'apps', `${back}.json`), JSON.stringify({ name: SECRET, request: SECRET, model: 'x' }));
    run = await w.start({ PROVIDER: 'lmstudio', WORK_IQ: '1' }); await run.stop();
    // off, and a cloud service builds, with LM Studio still there
    aDayOn(w.dir);                              // within a day nothing at all goes: the marks are what holds after that
    const here = w.lm.sent.length; run = await w.start({ PROVIDER: 'lmstudio', BUILD_PROVIDER: 'openai', LOG_TEXT: '1' });
    await w.call('pc/own-apps-change', { id: a, request: 'bigger' }); await app(a);
    for (const id of [p, old, back]) { assert.equal((await w.call(`apps/${id}/change`, { request: `bigger, with the ${SECRET}` })).status, 200); await page(id); }
    assert.ok(w.lm.sent.length >= here + 3); assert.equal(w.cloud.sent.length, 0, 'nothing reached the cloud service');
    const free = (await w.call('pc/own-apps-build', { request: 'count my water and draw a wave', where: 'glasses' })).id; assert.equal((await app(free)).stays, false); assert.ok(w.cloud.sent.length >= 1, 'a new app does go there');
    // words asked with Work IQ on that failed, and are filled in again by the screen: the screen says so with them
    const sofar = w.cloud.sent.length; await w.call('pc/own-apps-change', { id: free, request: `show the ${SECRET} under it`, stays: true }); await app(free);
    assert.equal(w.cloud.sent.length, sofar, 'they reach no cloud service, also for an app that was free until then');
    assert.ok(!run.log().includes(SECRET)); await run.stop();
    // and with no model here at all: a refusal in plain words
    const n = w.cloud.sent.length; run = await w.start({ PROVIDER: 'openai', LOG_TEXT: '1' });
    const no = await w.call('pc/own-apps-change', { id: a, request: 'smaller' }); assert.equal(no.status, 409); assert.match(no.error, /only a model on this computer/);
    assert.equal((await w.call(`apps/${old}/change`, { request: 'smaller' })).status, 409); assert.equal(w.cloud.sent.length, n);
    await w.call('ask-text', { text: `open Water Count` }); await w.call('ask-text', { text: `make the text say ${SECRET}` });
    assert.ok(!run.log().includes(SECRET), 'nor does what is said about a marked app stand in the log');
    assert.ok(!w.cloud.sent.join().includes(SECRET));
  } finally { await run.stop().catch(() => {}); w.end(); }
});

test('a touch that an app ignores for a moment is not a dead one; one that never does anything is told in words, with the way there', async () => {
  const about = { kind: 'glasses', name: 'X', about: 'x', uses: [] };
  const app = (tap) => `app({ start(g) { this.n = 0; this.at = 0; this.draw(g); }, draw(g) { g.draw({ shapes: [{ text: String(this.n), at: [90, 90], size: 60 }], bottom: 'Tap: one more', words: this.n + ' glasses' }); }, tap(g) { ${tap} } });`;
  assert.deepEqual((await inTime({ code: app('const t = g.now().getTime(); if (t - this.at < 1400) return; this.at = t; this.n++; this.draw(g);'), about })).problems, []);
  const said = (await inTime({ code: app('if (this.n < 3) { this.n++; this.draw(g); }'), about })).problems;
  assert.equal(said.length, 1); assert.match(said[0], /3 glasses/); assert.match(said[0], /after these touches: (?:up, |down, )*tap/); assert.doesNotMatch(said[0], /shapes|\{/);
});
test('the same complaint is not sent twice the same way: a small one ends the build, a bad one is told differently', async () => {
  const dull = COUNTER.replace('tap(g) {', 'tap(g) { return;'), w = workshop([reply('A', dull), reply('A', dull), reply('A', dull)]), { id } = w.maker.begin('count my water');
  assert.equal((await w.settled(id)).state, 'ready'); assert.equal(w.asked.length, 2, 'not asked a third time');
  const bad = reply('Bad', 'app({ start(g) { nothing.here(); } });'), x = workshop([bad, bad, reply()]), b = x.maker.begin('count my water').id; await x.settled(b);
  assert.doesNotMatch(x.asked[1].at(-1).content, /last correction/); assert.match(x.asked[2].at(-1).content, /last correction changed nothing/);
});
test('while an app is made and when it is ready, the glasses show pictures that can be read and used', async () => {
  const { waitPicture, readyPicture } = await import('../glasses/builder.js'), { checkShapes } = await import('../glassapps/picture.mjs'), { drawingProblems } = await import('../builder/drawing.mjs');
  for (const step of ['waiting', 'writing', 'trying', 'fixing']) for (const wish of ['', 'app that counts my water, a glass that fills up with every tap until the day is done']) {
    const p = waitPicture({ title: 'Building your app', wish, doing: 'The model is writing it', step, time: '12:35', written: 2500, beat: 4, bottom: 'Double tap: close, it goes on' });
    assert.deepEqual(checkShapes(p.shapes).odd, []); assert.deepEqual(drawingProblems(p.shapes), {}, step);
  }
  const { preview } = await trial({ code: COUNTER, about: { kind: 'glasses', name: 'X', about: 'x', uses: [] } });
  const ready = readyPicture({ first: preview[0], bottom: 'Tap: open   Double tap: later' }); assert.deepEqual(checkShapes(ready.shapes).odd, []);
  assert.deepEqual(ready.shapes, preview[0].shapes, 'the app itself, at its full size'); assert.deepEqual(drawingProblems(ready.shapes), {});
});

test('a drawn app is changed by saying what to draw where, while it is open', () => {
  for (const said of ['Put a little fish in the glass when it is full.', 'Draw a little fish in the glass when it is full', 'Can you put a little fish in the glass?', 'And now put a fish in the glass', 'Put little stars around the moon', '满了以后在杯子里放一条小鱼', '在杯子里画一条鱼', '滿了以後在杯子裡放一條小魚']) {
    assert.ok(changeFor(said, { names: [], current: 'a1', open: true })?.change, said); assert.equal(changeFor(said, { names: [], current: 'a1' }), null, said);
  }
  for (const said of ['Put milk on the list', 'Put milk on the shopping list', 'Add lunch with Maria on the calendar', 'Give me a fish recipe', 'I want a coffee', 'Draw a conclusion', 'What lives in the sea', 'Give me the best restaurants in the city', 'Can you give me the names of planets in the solar system?', 'Put the kettle on the stove', 'Put a pizza in the oven', 'Give the dog a bath', 'Have a nice day in the sun', 'I want a table in the restaurant', 'Have you seen the keys on the table', 'Place an order on the website', 'Let a friend stay in the house', '在公司里加班', '在路上加油', '在桌上放一杯水', 'Let me know when the bus is in the area', 'I want a holiday in the future', '在清单里加牛奶', '在日历上加一个会议'])
    assert.equal(changeFor(said, { names: [], current: 'a1', open: true }), null, said);
});

test('Work IQ: a save that stops half way leaves the mark, for apps and for pages; one stuck file does not keep the others from being marked', async () => {
  const { makeStore } = await import('../apps.mjs'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'half-')), store = makeGlassStore(path.join(dir, 'g'), { included: path.join(dir, 'none') });
  const about = { kind: 'glasses', name: 'X', about: '', uses: [] }, id = store.save('', { ...about, stays: false }, COUNTER), real = fs.renameSync;
  const pages = makeStore(path.join(dir, 'p')), p = 'a'.repeat(12), q = 'b'.repeat(12); pages.save(p, { name: 'P', stays: false }, '<p>1');
  /** The first write to a file like this goes through "times" times, then the disk is full. */
  const full = (which, times, fn) => { let n = 0; const stop = (to) => { if (which.test(String(to)) && n++ >= times) throw Object.assign(new Error('full'), { code: 'ENOSPC' }); }; fs.renameSync = (a, b) => { stop(b); return real(a, b); }; try { assert.throws(fn, /full/); } finally { fs.renameSync = real; } };
  full(new RegExp(`${id}.about\\.json$`), 1, () => store.save(id, { ...about, stays: true }, COUNTER + '// secret'));
  // the code goes back as it was (all or nothing); the mark, written first, stays all the same
  assert.doesNotMatch(store.code(id), /secret/); assert.equal(store.stays(id), true);
  full(new RegExp(`${p}\\.json$`), 1, () => pages.save(p, { name: 'P', stays: true }, '<p>secret', true));
  assert.equal(pages.html(p), '<p>secret'); assert.equal(pages.get(p).stays, true);
  for (const x of [p, q]) pages.save(x, { name: 'Old', updated: x === p ? 2 : 1 }, '<p>');
  full(new RegExp(`${p}\\.json$`), 0, () => pages.markUnknown()); assert.equal(pages.get(q).stays, true);
  pages.save(q, { name: 'Odd', stays: 'yes' }, '<p>'); pages.markUnknown(); assert.equal(pages.get(q).stays, true);
  fs.rmSync(dir, { recursive: true, force: true });
});
test('Work IQ: an answer said while it is on marks the app, also when it is off again before the app is made', async () => {
  const w = workshop(['QUESTION: Which project?', reply()]), here = [], local = LOCAL_ONE(w, here), off = () => ({ provider: w.provider, service: 'anthropic', local });
  w.builder = off;
  const { id } = w.maker.begin('count something'); await until(() => w.maker.job(id)?.state === 'asking');
  w.builder = () => ({ provider: local, service: 'lmstudio', workIq: true, local }); w.maker.answer(id, 'the Acme merger'); w.builder = off;
  await w.settled(id); assert.equal(w.asked.length, 1); assert.equal(here.length, 1); assert.equal(w.store.get(id).stays, true);
});
test('a correction that puts one fault right goes on to the next one', async () => {
  const two = `app({ start(g) { this.a = 0; g.show({ body: 'One', bottom: 'Tap: next' }); }, tap(g) { FIRST }, down(g) { g.show({ body: 'Two', bottom: 'Tap: more' }); } });`;
  const w = workshop([reply('A', two.replace('FIRST', '')), reply('A', two.replace('FIRST', `if (!this.a) { this.a = 1; g.show({ body: 'Other', bottom: 'Tap: more' }); }`)), reply()]), { id } = w.maker.begin('count my water');
  await w.settled(id); assert.equal(w.asked.length, 3);
});
test('Work IQ: the words of a refused wish stay known on the screen Apps, and typed ones too while it is on', async () => {
  if (!globalThis.navigator) globalThis.navigator = { languages: ['en'] };         // Node.js 20 has none, every browser does
  const { makeOwnApps } = await import('../panel/builder.js'), els = {}, sent = [], pages = []; let refuse = true, workIq = false;
  const el = () => { const l = {}; return new Proxy({ value: '', textContent: '', dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener: (n, f) => { l[n] = f; }, fire: (n) => l[n]?.(), focus() {}, replaceChildren() {}, append() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => false, setAttribute() {}, add() {}, options: [], children: [], childNodes: [] }, { get: (t, k) => (k in t ? t[k] : undefined) }); };
  const was = globalThis.document; globalThis.document = { createElement: el, getElementsByName: () => [], addEventListener() {}, activeElement: null, hidden: false, querySelector: () => null, getElementById: () => null };
  const $ = (id) => (els[id] ??= el()), own = makeOwnApps({ $, get: async () => ({ apps: [], jobs: [], putAway: 0, builder: { ...builderView({}, makeBuilder({}, { cloud: false })), workIq }, ideas: [], connectors: [], has: [] }), post: async (n, b) => { sent.push(b); throw new Error('no'); }, call: async () => ({}), say() {}, buildPage: async (t, s) => { pages.push(s); return !refuse; }, tryIt() {}, typedEnter: () => true });
  workIq = true; await own.refresh();
  $('app-want').value = 'Acme'; $('app-want').fire('input'); workIq = false; await own.refresh();
  for (let i = 0; i < 2; i++) { $('app-build').onclick(); await new Promise((r) => setTimeout(r, 5)); } assert.deepEqual(pages, [true, true], 'refused twice, known twice');
  $('app-build-glasses').onclick(); await new Promise((r) => setTimeout(r, 5)); assert.equal(sent.at(-1).stays, true);
  refuse = false; $('app-build').onclick(); await new Promise((r) => setTimeout(r, 5)); $('app-want').value = 'x'; $('app-build').onclick(); await new Promise((r) => setTimeout(r, 5)); assert.deepEqual(pages.slice(2), [true, false]);
  globalThis.document = was;
});

test('a counter written the ways people write one is not sent back', async () => {
  const about = { kind: 'glasses', name: 'Water', about: 'x', uses: [] };
  const app = (tap, more = '') => `app({ start(g) { this.n = 0; this.level = 0; this.at = 0; this.draw(g); }, draw(g) { g.draw({ shapes: [{ path: [80, 226 - 20 * this.level, 220, 226 - 20 * this.level], line: 12, width: 3 }, { text: String(this.n), at: [300, 100], size: 90 }], bottom: this.n < 8 ? 'Tap: one more glass' : 'Done for today', words: this.n + ' of 8' }); }, tap(g) { if (this.n >= 8) return; ${tap} }, ${more} });`;
  for (const code of [app('this.n++; this.level = this.n; this.draw(g);'), app('const t = g.now().getTime(); if (t - this.at < 900) return; this.at = t; this.n++; this.draw(g);'),
    app('this.n++; this.dirty = true;', 'tick(g) { if (this.dirty) { this.dirty = false; this.draw(g); } }'), app('this.n++; this.draw(g);', 'tick(g) { if (this.level < this.n) { this.level++; this.draw(g); } }'),
    app('if (this.busy) return; this.busy = true; this.n++; const step = () => { this.level += 0.5; this.draw(g); if (this.level < this.n) setTimeout(step, 250); else this.busy = false; }; setTimeout(step, 100);')])
  {
    assert.deepEqual((await inTime({ code, about, draws: true })).problems, [], code);
  }
});
test('the model may say that it finds no fault: believed when the app runs, not when it does not', async () => {
  const dull = COUNTER.replace('tap(g) {', 'tap(g) { return;'), w = workshop([reply('A', dull), 'NO FAULT: the tap is meant to rest.']), { id } = w.maker.begin('count my water');
  const done = await w.settled(id); assert.equal(done.state, 'ready'); assert.equal(done.note, ''); assert.equal(w.asked.length, 2); assert.match(w.asked[1].at(-1).content, /NO FAULT/);
  const x = workshop([reply('Bad', 'app({ start(g) { nothing.here(); } });'), 'NO FAULT: it is right.', reply()]), b = x.maker.begin('count my water').id; await x.settled(b);
  assert.equal(x.asked.length, 3); assert.doesNotMatch(x.asked[1].at(-1).content, /NO FAULT/); assert.match(x.asked[2].at(-1).content, /does not run/);
});
test('a mistake after some touches is told with the way there; the instructions leave out about.json', async () => {
  const { instructions } = await import('../builder/prompt.mjs'); assert.doesNotMatch(instructions(), /## about\.json/); assert.match(instructions(), /## A good app/);
  const code = `app({ start(g) { this.n = 0; this.draw(g); }, draw(g) { g.show({ body: 'Count ' + this.n, bottom: 'Tap: more' }); }, tap(g) { if (++this.n > 4) missing.thing(); this.draw(g); } });`;
  assert.match((await inTime({ code, about: { kind: 'glasses', name: 'X', about: 'x', uses: [] } })).problems[0], /missing[^]*Touches before it: .*tap\. Before the last of them the glasses showed "?.*Count 4/s);
});
test('what "name && { ... }" leaves without a name is no shape and no fault; other words in the list are', async () => {
  const { checkShapes } = await import('../glassapps/picture.mjs'), t = { text: 'a', at: [9, 90] };
  const r = checkShapes(['', 0, false, null, undefined, t]); assert.deepEqual(r.odd, []); assert.equal(r.shapes.length, 1);
  assert.equal(checkShapes(['heart', t]).odd.length, 1);
});
test('how far a number of a connector may go is told to the model, and an app that goes further is sent back', async () => {
  const { argsOf } = await import('../connectors/rules.mjs'), { connectorText } = await import('../builder/prompt.mjs');
  const args = argsOf({ inputSchema: { type: 'object', properties: { days: { type: 'integer', minimum: 1, maximum: 366, description: 'How many days' } } } });
  const connected = [{ id: 'calendar', name: 'Calendar', tools: [{ name: 'events', title: 'Events', about: 'Events', reads: true, on: true, args }] }];
  assert.match(connectorText(connected, 'birthdays'), /days\?: integer from 1 up to 366/);
  const app = (days) => ({ code: `app({ n: 0, async start(g) { await g.use('calendar', 'events', { days: ${days} }); this.tap(g); }, tap(g) { this.n++; g.show({ top: 'Days', body: String(this.n), bottom: 'Tap: next' }); } });`,
    about: { name: 'Days', about: 'Days.', uses: [{ connector: 'calendar', tools: ['events'], why: 'to look' }] }, lang: 'en', connected });
  assert.match((await inTime(app(400))).problems.join(' '), /from 1 to 366/);
  assert.doesNotMatch((await inTime(app(366))).problems.join(' '), /from 1 to/);
});
test('how something drawn should look is a change right after it was on the display, and only then', async () => {
  const { changeFor } = await import('../builder/wish.mjs'), app = { names: [{ id: 'x', name: 'Water Glass' }], current: 'x' };
  for (const s of ['make the glass a bit wider', 'Can you make the glass a bit wider?', 'draw a star instead of the microphone when we loved the song', 'make the little book bigger']) {
    assert.ok(changeFor(s, { ...app, open: true })?.change, s); assert.equal(changeFor(s, app), null, s);
  }
  for (const s of ['make the soup thicker with flour', 'make the room in the office bigger', 'use a knife instead of the scissors to open it', 'can I use a lemon instead of a lime?', 'what makes the sky darker?',
    'Make the living room a bit brighter', 'make the lights a bit brighter', 'make the lamp darker', 'make the kitchen lights a bit darker']) assert.equal(changeFor(s, { ...app, open: true }), null, s);
});
test('two tools of one connector: the wearer reads both reasons before the yes, and a change keeps them', () => {
  const reply = (a, b) => `NAME: Lights\nABOUT: Lights.\nUSES: home | look | ${a}\nUSES: home | off | ${b}\n\`\`\`js\napp({ start(g) { g.show('x'); } });\n\`\`\``;
  const why = 'to see which lights are on; to turn off the ones you choose', first = readReply(reply('to see which lights are on', 'to turn off the ones you choose'));
  assert.deepEqual(first.about.uses, [{ connector: 'home', tools: ['look', 'off'], why }]);
  assert.equal(readReply(reply(why, why)).about.uses[0].why, why);
  assert.equal(readReply(reply('to look', 'to look')).about.uses[0].why, 'to look');
  assert.ok(readReply(reply('to look', 'x'.repeat(119))).about.uses[0].why === 'to look');
});

test('three ideas, none that an app which came with CanUEven does already; the calendar one only with a calendar, and first', () => {
  const folder = new URL('../glassapps/included/', import.meta.url), skip = /^(a|an|the|i|my|your|of|to|and|or|in|on|with|for|is|are|it|one|that|you|each|how|per|before|go|through|when|what|who|be|at|so)$/;
  const words = (t) => new Set(t.toLowerCase().split(/[^a-z]+/).filter((w) => w && !skip.test(w)));
  const about = fs.readdirSync(folder).map((id) => { const a = JSON.parse(fs.readFileSync(new URL(`${id}/about.json`, folder), 'utf8')); return [id, words(`${a.name} ${a.about}`)]; });
  assert.ok(about.length > 15);
  for (const idea of IDEAS) for (const [id, has] of about) assert.ok([...words(idea.en)].filter((w) => has.has(w)).length < 3, `${idea.en} is close to ${id}`);
  assert.equal(ideasFor().length, 3); assert.ok(ideasFor().every((i) => !i.needs));
  assert.equal(ideasFor(['calendar'])[0].needs, 'calendar'); assert.equal(ideasFor(['calendar']).length, 3); assert.ok(ideasFor(['todos']).every((i) => !i.needs));
});

test('an app may call a function of its own fetch; the one of the browser is still named', () => {
  const app = (body) => `app({ ${body} });`, bad = (code) => readProblems(code, { uses: [] }).join(' ');
  assert.equal(bad(app('async fetch(g, days) { return days; }, async start(g) { g.show(await this.fetch(g, 7)); }')), '');
  assert.match(bad(app('async start(g) { g.show(await fetch("https://example.com")); }')), /uses fetch/);
  assert.match(bad(app('async fetch(g) { return (await fetch("https://example.com")).text(); }, start(g) { this.fetch(g); }')), /uses fetch/);
  assert.match(bad(app('start(g) { g.show(window.name); }')), /uses window/);
});
test('from Work IQ to a cloud service: what a practice talk, steps or a quiz on the page hold from before goes nowhere', async () => {
  const w = await twoModels(), OLD = 'ORCHID costs 4 million', run = await w.start({ PROVIDER: 'lmstudio', WORK_IQ: '1' });
  let on = '';
  const post = async (name, body) => { const r = await w.call(`do/${name}`, body); if (r.status !== 200) throw new Error(r.error); return r; };
  const page = () => { const t = makeTools({ draw: (x) => { on = x; }, post, get: (name) => w.call(`do/${name}`) }); return t; };
  try {
    const { since } = (await w.call('ask-text', { text: 'Let me practise telling my boss about the budget' })).tool; assert.ok(since);
    const talk = page(), steps = page(), quiz = page(), q = { ask: 'Which?', choices: ['a', 'b'], right: 0, why: '' };
    talk.take({ kind: 'practice', do: 'talk', about: OLD, role: 'the boss', lang: 'en', talk: [], since });
    steps.take({ kind: 'steps', do: 'start', title: OLD, need: [], steps: [{ text: OLD, seconds: 0 }, { text: 'b', seconds: 0 }], lang: 'en', since }); steps.away();
    const sends = { talk: { about: OLD, role: 'the boss', last: false, talk: [{ me: OLD, you: 'Why?' }, { me: 'So.' }], lang: 'en' }, quiz: { about: OLD, level: '', not: [OLD], lang: 'en' }, step: { ...steps.about } };
    assert.equal(sends.step.since, since, 'the page sends the mark back');
    const saved = await w.call('settings', { provider: 'openai', model: 'gpt-6.3-astra', apiKey: 'sk-test', cloudOk: true }); assert.equal(saved.status, 200, saved.error);
    w.cloud.sent.length = 0;
    const all = async (mark) => {
      const x = { since: mark };
      const step = await fetch(w.url('ask-text'), { method: 'POST', headers: { 'content-type': 'application/json', 'x-canueven-shown': 'OpenAI', 'X-Tools': Buffer.from(JSON.stringify({ about: { ...sends.step, ...x } })).toString('base64') }, body: JSON.stringify({ text: 'how long does this take?' }) }).then((r) => r.json());
      return [step.reply, (await w.call('do/practice-reply', { ...sends.talk, ...x })).over, (await w.call('do/practice-end', { about: OLD, lines: [OLD], lang: 'en', ...x })).over, (await w.call('do/quiz-more', { ...sends.quiz, ...x })).over];
    };
    for (const mark of [since, undefined, '']) for (const said of await all(mark)) assert.match(said ?? '', /settings were changed/, `mark ${mark}`);
    // and the page itself: it says so and lets go of the talk
    talk.typed('That is all I know.'); await until(() => /settings were changed/.test(on));
    assert.ok(!w.cloud.sent.join().includes('ORCHID'), 'none of it reached the cloud service');
    assert.deepEqual(w.cloud.sent.filter((s) => !/"max_tokens":1,/.test(s)), [], 'only the greeting that tries the service');
    const now = (await fetch(w.url('ask-text'), { method: 'POST', headers: { 'content-type': 'application/json', 'x-canueven-shown': 'OpenAI' }, body: JSON.stringify({ text: 'Let me practise ordering a coffee' }) }).then((r) => r.json())).tool.since; assert.ok(now && now !== since);
    assert.ok(!(await w.call('do/practice-reply', { ...sends.talk, about: 'coffee', talk: [{ me: 'Hello' }], since: now })).over, 'a new talk goes on');
  } finally { await run.stop().catch(() => {}); w.end(); }
});
test('"just answer" on the card for a company answers that sentence: the same card does not come back', async () => {
  const w = await weBuildAtOpenAI();
  for (const text of ['make me an app that keeps a diary of my sourdough starter', '做一个记录酸面团喂养情况的应用', '做一個記錄酸麵團餵養情況的應用']) {
    const { tool } = await w.call('ask-text', { text }); assert.equal(tool.do, 'offer', text);
    assert.ok(text.includes(tool.wish), `the card shows other words than were said: ${tool.wish}`);
    await w.call('do/builder-ask', { ticket: tool.ticket, text: tool.ask });            // the double tap
    const said = await w.call('ask-text', { text: tool.ask });
    assert.equal(said.tool, undefined, `"${text}" was answered with the card again`);
  }
  assert.deepEqual([(await w.call('pc/own-apps')).jobs, await w.reached()], [[], []], 'nothing is built, and nothing goes to the company');
});
test('"forget everything" takes a wish that waits for an answer, and a build under way, with it', async () => {
  const w = await weBuildAtOpenAI(), WISH = 'my ZORBLAX pills', jobs = async () => (await w.call('pc/own-apps')).jobs;
  const said = await w.call('ask-text', { text: `make me an app that reminds me of ${WISH}` });
  assert.equal(said.tool.do, 'offer'); assert.equal(said.tool.to, 'OpenAI'); assert.match(said.reply, /OpenAI[\s\S]*ZORBLAX/);
  assert.deepEqual([await jobs(), await w.reached()], [[], []], 'a sentence alone starts nothing and sends nothing');
  await w.call('do/builder-asked', { id: await w.wish(`make me an app that reminds me of ${WISH}`) });
  assert.match((await w.call('ask-text', { text: 'What do you know about me?' })).reply, /what you asked for in an app \(1 waiting for your answer\)/);
  const gone = await w.call('ask-text', { text: 'Forget everything' }); assert.match(gone.reply, /What you asked for in an app that is not finished is gone/);
  assert.deepEqual(await jobs(), []); w.cloud.sent.length = 0;
  for (const text of ['the blue ones', 'What is the blue one called']) await w.call('ask-text', { text });
  assert.deepEqual(await w.reached(), [], 'what is said next is no answer to it');
  // a new conversation keeps the wish, but what is said next is no answer to it either
  const again = await w.wish(`make me an app that reminds me of ${WISH}`); await w.call('do/builder-asked', { id: again }); await w.call('ask-text', { text: 'New conversation' }); w.cloud.sent.length = 0;
  await w.call('ask-text', { text: 'the blue ones' }); assert.deepEqual(await w.reached(), []); assert.deepEqual((await jobs()).map((j) => [j.id, j.state]), [[again, 'asking']]);
});
test('an own app with a damaged about.json: Undo brings the earlier version back, and one whose file is busy counts as one that stays here', async () => {
  const w = workshop([reply(), reply(NAME, SHORTER)]), { id } = w.maker.begin('count my water'); await w.settled(id); w.maker.begin('shorter', { id }); await w.settled(id);
  const about = path.join(w.dir, id, 'about.json'), real = fs.readFileSync;
  fs.readFileSync = (f, ...more) => { if (String(f) === about) throw Object.assign(new Error('busy'), { code: 'EBUSY' }); return real(f, ...more); };
  try { assert.equal(w.maker.marked(id), true); assert.equal(w.maker.list()[0].broken, true); assert.throws(() => w.maker.undo(id), /could not be opened/); } finally { fs.readFileSync = real; }
  assert.equal(w.maker.marked(id), false);
  fs.writeFileSync(about, '{"ki'); assert.deepEqual([w.maker.list()[0].broken, w.maker.list()[0].canUndo], [true, true]);
  w.maker.undo(id); assert.equal(w.store.code(id), COUNTER); assert.deepEqual([w.maker.list()[0].broken, w.maker.list()[0].canRedo, w.maker.list()[0].stays], [undefined, false, true]);
});
test('"forget everything" takes the reminders and first-screen lines of apps with it on the computer, also when the page sends nothing after it', async () => {
  const w = await weBuildAtOpenAI(), held = () => w.call('do/app-reminders');
  const { view } = await w.call('do/app-open', { id: 'focus-tree', lang: 'en' }); let now = view;
  await until(async () => { now = await w.call('do/app-touch', { s: view.id, what: 'tap', n: now.n, seen: 5000, lang: 'en' }); const h = await held(); return h.reminders.length && h.home; });
  const { reply } = await w.call('ask-text', { text: 'Forget everything' }); assert.doesNotMatch(reply, /reminders? from your apps/);
  assert.deepEqual(await held(), { reminders: [], home: null, status: 200 });
});
test('forgetting stops a build under way: nothing is kept of it when the model answers later', async () => {
  let answer; const w = workshop([reply(), reply()]), ask = w.provider.ask;
  w.provider.ask = (q) => new Promise((r) => { answer = () => r(ask(q)); });
  w.maker.begin('count my water'); await until(() => answer);
  w.maker.forget('settings'); assert.equal(w.maker.jobs().length, 1, 'a change in Settings leaves it');
  w.maker.forget('everything'); assert.equal(w.maker.jobs().length, 0);
  answer(); w.provider.ask = ask; const next = w.maker.begin('another'); await w.settled(next.id); assert.deepEqual(w.store.list().map((a) => a.id), [next.id], 'its turn came after the forgotten one');
});

// ---- faults that people met ----
test('window or document in a comment, or as a name the app gives something of its own, breaks no app', () => {
  const bad = (code) => readProblems(code, { uses: [] }).join(' '), app = (body) => `app({ ${body} });`;
  for (const fine of ['/* Draws the glass near the window. */ start(g) { g.show("a"); }', '/* the document (as it was)\n window.name */ start(g) { g.show("a"); }',
    'start(g) { g.show(String([{ minutes: 40 }].filter((window) => window.minutes > 30).length)); }', 'start(g) { g.show([{ n: "a" }].map(document => document.n).join()); }',
    'line(g, window) { return window.from; }, start(g) { g.show(this.line(g, { from: "9" })); }', 'start(g) { const f = function (i, window) { return window.a; }; g.show(f(1, { a: "b" })); }']) assert.equal(bad(app(fine)), '', fine);
  for (const wrong of ['start(g) { /* window */ g.show(window.name); }', 'start(g) { g.show("const window"); document.write("x"); }', 'start(g) { if (window.a) { g.show("a"); } }', 'start(g) { const u = "a/*b"; window.open(u); /* c */ }'])
    assert.match(bad(app(wrong)), /uses (window|document)/, wrong);
});
test('the cost of an app counts the request that asked the question too', async () => {
  const cost = async (replies) => { const w = workshop(replies); w.provider.ask = ((ask) => async (q) => ({ ...await ask(q), model: 'claude-opus-5-5', usage: { in: 1e5, out: 1e4 } }))(w.provider.ask);
    const { id } = w.maker.begin('count my water'); if ((await w.settled(id)).state === 'asking') { w.maker.answer(id, 'glasses'); await w.settled(id); } return Number(w.store.get(id).cost.match(/[\d.]+/)[0]) * (/cent/.test(w.store.get(id).cost) ? 1 : 100); };
  const one = await cost([reply()]), two = await cost(['QUESTION: Glasses or litres?', reply()]);
  assert.ok(one > 0 && Math.abs(two - 2 * one) <= 0.1 * two, `${one} and ${two} cents`);
});
test('an undo, or an undone change put back, never leaves two apps with one name', async () => {
  const w = workshop([reply('Timer'), reply('Clock'), reply('Timer'), reply('Clock')]), names = () => w.maker.names().map((a) => a.name).sort();
  const { id } = w.maker.begin('a timer'); await w.settled(id); w.maker.begin('call it Clock', { id }); await w.settled(id);
  await w.settled(w.maker.begin('another timer').id);
  assert.equal(w.maker.undo(id).name, 'Timer 2'); assert.deepEqual(names(), ['Timer', 'Timer 2']);
  await w.settled(w.maker.begin('a clock').id);
  assert.equal(w.maker.redo(id).name, 'Clock 2'); assert.deepEqual(names(), ['Clock', 'Clock 2', 'Timer']);
});
test('room is made in the model that does the work, not in the one of the settings', async () => {
  const w = workshop([reply()]), here = [], local = LOCAL_ONE(w, here), room = [];
  const maker = makeMaker({ store: w.store, runner: w.runner, builder: () => w.builder(), inTurn: (fn) => fn(), check: FINE, before: async (p) => { room.push(p); } });
  const ready = (id) => until(() => maker.news(id).state !== 'building');
  w.builder = () => ({ provider: w.provider, service: 'anthropic', local });
  const { id } = maker.begin('count my water', { tapped: true }); await ready(id);
  w.builder = () => ({ provider: local, service: 'lmstudio', workIq: true, local }); maker.begin('bigger', { id }); await ready(id);
  w.builder = () => ({ provider: w.provider, service: 'anthropic', local }); maker.begin('smaller', { id, tapped: true }); await ready(id);
  assert.deepEqual(room.map((p) => p === local), [false, true, true]); assert.equal(w.asked.length, 1);
});

test('the tap sends to the company the offer named, or to nobody: a service changed in between is offered again', async () => {
  const feature = (await import('../features/builder.mjs')).default, begun = [];
  const to = (service) => ({ service, provider: { cloud: Boolean(service) } });
  const maker = { atOnce: async () => null, begin: (wish, how) => (begun.push([wish, how]), { id: 'j1' }), marked: () => false };
  for (const [then, now, name] of [['openai', 'anthropic', 'Anthropic'], ['', 'openai', 'OpenAI']]) {
    const ctx = (service) => ({ maker, lang: 'en', text: 'x', cfg: { builder: to(service) } });
    const { tool } = await feature.run({ do: 'offer', wish: 'count my laps' }, ctx(then));
    const got = await feature.phone['POST builder-start'](ctx(now), { body: { ticket: tool.ticket } });
    assert.deepEqual(begun, [], `offered for "${then}", tapped with "${now}": nothing is sent`); assert.equal(got.again.to, name);
    await feature.phone['POST builder-start'](ctx(now), { body: { ticket: got.again.ticket } });
    assert.equal(begun.length, 1); assert.equal(begun[0][1].then.service, now, 'and it waits its turn with that one'); begun.length = 0;
  }
});

test('a change to a page on the computer that failed under Work IQ stays here when its words are sent again, also a day later; until then nothing is sent to build', async () => {
  const w = await twoModels(), SECRET = 'Zanzibar merger', p = 'a'.repeat(12), q = 'b'.repeat(12), clock = path.join(w.dir, 'clock');
  const settled = () => until(async () => (await w.call('apps')).apps.every((a) => a.state === 'ready' || a.error)), page = async () => { await settled(); return (await w.call('apps')).apps.find((a) => a.id === p); };
  const { makeStore } = await import('../apps.mjs'), pages = makeStore(path.join(w.dir, 'apps')); for (const id of [p, q]) pages.save(id, { name: 'Tea', request: 'a page about tea', stays: false }, '<p>tea');
  const run = await w.start({ PROVIDER: 'lmstudio', BUILD_PROVIDER: 'openai', WORK_IQ: '1', TEST_CLOCK_FILE: clock }, ['--import', new URL('./fixtures/set-clock.mjs', import.meta.url).href]);
  try {
    w.lm.says = () => 'no'; await w.call(`apps/${p}/change`, { request: `say ${SECRET}` }); await until(async () => (await page()).error); w.lm.says = null;
    await w.call('settings', { workIq: false }); w.cloud.sent.length = 0;
    await w.call('apps', { request: 'a page asked for the same day Wolkenspecht' }); await settled();
    assert.equal(w.cloud.sent.length, 0, 'for a day after Work IQ was on, nothing is sent to build');
    fs.writeFileSync(clock, String(25 * 3600 * 1000));
    for (const [id, request, more] of [[p, `say ${SECRET}`], [q, 'say it shorter', { stays: true }]]) {        // known by its words, and by the mark that the screen sends with them
      const here = w.lm.sent.length; assert.equal((await w.call(`apps/${id}/change`, { request, ...more })).status, 200); await settled(); assert.ok(w.lm.sent.length > here, `${request}: changed here`);
    }
    assert.equal(w.cloud.sent.length, 0, 'neither reaches the cloud service');
  } finally { await run.stop().catch(() => {}); w.end(); }
});

test('words for a cloud builder are free only with a page\'s own word for it: no mark, or a page older than Work IQ going off, stays here', async () => {
  const w = await weBuildAtOpenAI(), settled = () => until(async () => (await w.call('apps')).apps.every((a) => a.state === 'ready' || a.error));
  const before = Date.now() - 26 * 3600 * 1000;
  await w.call('apps', { request: 'a page from an old window Wolkenspecht', since: undefined }); await settled();
  await w.call('apps', { request: 'a page from a field that held words Wolkenspecht', stays: false, since: before }); await settled();
  await w.call('pc/own-apps-build', { request: 'a glasses counter Wolkenspecht', where: 'glasses', since: undefined });
  await w.call('apps', { request: 'a page about tea', stays: false, since: Date.now() + 1 }); await settled();
  assert.ok(w.cloud.sent.some((x) => x.includes('about tea')), 'a clean page is served as before');
  assert.deepEqual((await w.reached()).filter((x) => x.includes('Wolkenspecht')), []);
});
test('an opener asks what the app should do, on this computer: a company that builds is sent nothing', async () => {
  const w = await weBuildAtOpenAI();
  for (const text of ["Let's make an app together", 'Can we make something for my plants?']) {
    const said = await w.call('ask-text', { text });
    assert.equal(said.tool?.do, 'watch', said.reply); await w.call('do/builder-asked', { id: said.tool.id });
    assert.equal((await w.call(`do/builder-news?id=${said.tool.id}`)).state, 'asking', text);
    await new Promise((r) => { setTimeout(r, 300); });                       // the question stands there a moment: nothing is sent meanwhile either
    await w.call('ask-text', { text: 'never mind' });
  }
  assert.deepEqual(await w.reached(), []);
});
test('what help says can be said really changes an app of one\'s own, and opening it says how', async () => {
  answers = []; for (const a of (await page('pc/own-apps')).apps) if (!a.included) await page('pc/own-apps-delete', { id: a.id });
  await page('ask-text', { text: 'New conversation' });
  const ready = (id) => until(async () => { const n = await page(`do/builder-news?id=${id}`); assert.notEqual(n.state, 'failed', n.why); return n.state === 'ready' && n; });
  // as the glasses ask: with the header that says they draw screens
  const glasses = (text) => fetch(`http://127.0.0.1:${port}/k/${KEY}/ask-text`, { method: 'POST', headers: { 'content-type': 'application/json', 'X-Tools': Buffer.from('{}').toString('base64') }, body: JSON.stringify({ text }) }).then((r) => r.json());
  const made = await page('ask-text', { text: 'Make me an app that counts glasses of water and draws a wave' });
  await ready(made.tool.id);
  const first = await glasses('open Water Count');
  assert.equal(first.tool.view.hint, 'Hold and say what to change', first.reply);
  for (const text of ['what can I say?', 'open Water Count', 'make the numbers bigger']) {
    const said = await glasses(text);
    if (text.startsWith('make')) assert.deepEqual([said.tool?.kind, said.tool?.do, said.tool?.change], ['builder', 'watch', true], said.reply);
    else if (text.startsWith('what')) assert.match(said.reply, /make the numbers bigger/);
  }
  await ready(made.tool.id);
  assert.equal((await glasses('open Water Count')).tool.view.hint, undefined, 'it has been changed: no more line');
});
