// Every new app takes part by itself: what the model that builds is told about `hears`, how its lines are read and
// tried, that none of it can cost the person the app, and three included apps that hear.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HEARS_PART, instructions, firstMessage, readReply } from '../builder/prompt.mjs';
import { checkApp } from '../builder/check.mjs';
import { changeFor } from '../builder/wish.mjs';
import { makeMaker } from '../builder/maker.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner, SAID as WAIT } from '../glassapps/runner.mjs';
import { trySaid } from '../glassapps/trial.mjs';
import { whatFits } from '../glassapps/hears.mjs';
import { namedIn } from '../assistant/apps.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';

const folders = [], runners = [], same = async (t) => t;
after(() => { for (const r of runners) r.end(); for (const f of folders) fs.rmSync(f, { recursive: true, force: true }); });
function place(more = {}, limits = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-')); folders.push(dir);
  const store = makeGlassStore(dir, more), runner = makeRunner({ store, limits: { saidMs: 20000, ...limits } }); runners.push(runner);
  const say = async (id, text, { lang = 'en', named = false } = {}) => { const f = await whatFits(text, store.get(id), { named, script: same }); return f && runner.say(id, f.words, f.found, { lang, named, hour12: false, ctx: { cfg: {}, script: same, encrypted: true } }); };
  return { dir, store, runner, say };
}
const LINES = 'HEARS: add {number}\nHEARS: 加{number}个\nASKS: how many have I done\nASKS: 我做了多少个\n';
const SAID = "said(g, words, found) { const n = g.load('n', 0) + (found.ask ? 0 : found.number); if (!found.ask) g.save('n', n); return g.lang === 'en' ? `${n} so far` : `一共${n}个`; },";
const app = (said = SAID, title = 'Push-ups') => `app({ start(g) { this.n = g.load('n', 0); this.draw(g); }, draw(g) { g.show({ top: '${title}', body: this.n + ' so far', bottom: 'Tap: one more' }); }, tap(g) { this.n++; g.save('n', this.n); this.draw(g); }, ${said} });`;
const reply = (lines = LINES, code = app()) => `NAME: Push-ups\nABOUT: Counts push-ups\n${lines}\`\`\`js\n${code}\n\`\`\``;
const read = (lines, code) => readReply(reply(lines, code)).about.hears;

// ---- what is told and read ----
test('the part about sentences is short, and its own example works', async () => {
  assert.ok(HEARS_PART.length + 2 < 900, `${HEARS_PART.length}`);
  for (const short of [true, false]) assert.ok(instructions({ short }).includes(HEARS_PART));
  assert.doesNotMatch(instructions(), /recipe|mayHear/);
  const lines = HEARS_PART.match(/^(?:HEARS|ASKS): .+$/gm).join('\n'), said = HEARS_PART.slice(HEARS_PART.indexOf('  said('), HEARS_PART.indexOf('\n  },') + 5);
  const { about, code } = readReply(reply(`${lines}\n`, app(said)));
  assert.equal(about.hears.en.length + about.hears.zh.length, 4); assert.deepEqual(await trySaid({ code, about }), []);
});
test('lines are read leniently, and a bad one costs nothing but itself', () => {
  assert.deepEqual(read(LINES), { en: ['add {number}', { say: 'how many have I done', ask: true }], zh: ['加{number}个', { say: '我做了多少个', ask: true }] });
  assert.deepEqual(read('- **HEARS:** "add {Number}."\nhears (zh)： 加{number}个。\nASKS: how many today?\n'), { en: ['add {number}', { say: 'how many today', ask: true }], zh: ['加{number}个'] });
  assert.deepEqual(read('HEARS: add {number} | 加{number}个 | (note|log) {text}\n'), { en: ['add {number}', '(note|log) {text}'], zh: ['加{number}个'] });
  assert.deepEqual(read('HEARS: add {number}\nHEARS: {text}\nHEARS: add {count}\nHEARS: add (a | b\nHEARS: add {number}\n'), { en: ['add {number}'] });
  for (const none of ['', 'HEARS: none\n', 'HEARS:\n', 'HEARS: {text}\nRECIPE: daily\n']) { const r = readReply(reply(none)); assert.equal(r.about.hears, undefined, none); assert.ok(r.code); assert.equal('recipe' in r.about, false); }
  assert.equal(read(Array.from({ length: 12 }, (_, i) => `HEARS: add${i} {number}\n`).join('')).en.length, 8);
  const t = Date.now(); read(`HEARS: ${'(|['.repeat(120)}\n`); assert.ok(Date.now() - t < 300);
});
test('a change shows the model the lines that are there', () => {
  const m = firstMessage({ wish: 'bigger', current: { name: 'P', about: 'x', uses: [], code: app(), hears: read(LINES) } });
  assert.match(m, /ABOUT: x\nHEARS: add \{number\}\nASKS: how many have I done\nHEARS: 加\{number\}个\nASKS: 我做了多少个\n```js/);
});

// ---- the trial ----
test('each way in which said() goes wrong is found, and the lines go, not the app', async () => {
  const about = readReply(reply()).about;
  for (const [said, why] of [
    ['said(g, words, found) { return this.list.length; },', /line 1|cannot/], ['said(g) { },', /answers nothing/], ['', /no said/], ['said() { return false; },', /answers false/],
    ["said(g, words, found) { return found.count + ' so far'; },", /undefined/], ["async said(g) { return await g.ask('x'); },", /not open/], ['said() { for (;;); },', /pause|come back/],
    ["said(g, words, found) { const n = g.load('n', 0) + 1; g.save('n', n); return n + ' so far'; },", /only look/],
  ]) {
    const r = await checkApp({ code: app(said), about });
    assert.equal(r.broken, false, said); assert.match(r.problems.join(' '), why, said); assert.ok(r.preview);
    assert.equal(r.about.hears?.en?.some((l) => typeof l === 'string') ?? false, /only look/.test(why.source), said);
  }
  const good = await checkApp({ code: app(), about }); assert.deepEqual(good.problems, []); assert.deepEqual(good.about.hears, about.hears);
});

// ---- from the wish to the sentence ----
function workshop(replies, limits) {
  const at = place({}, limits), asked = [], provider = { cloud: false, ask: async ({ history }) => { asked.push(history.at(-1).content); return { model: 'm', message: { content: replies.length > 1 ? replies.shift() : replies[0] } }; } };
  let line = Promise.resolve();
  const maker = makeMaker({ store: at.store, runner: at.runner, builder: () => ({ provider, service: 'lmstudio' }), inTurn: (fn) => (line = line.then(fn, fn)) });
  const made = async (wish, more) => { const { id } = maker.begin(wish, more); for (let i = 0; i < 600 && ['building', 'asking'].includes(maker.news(id).state); i++) await new Promise((r) => setTimeout(r, 50)); assert.equal(maker.news(id).state, 'ready', maker.news(id).why); return id; };
  return { ...at, maker, made, asked, replies };
}
test('a new app takes part when it is named, a change brings its own lines, and undo the old ones', async () => {
  const w = workshop([reply()]), id = await w.made('count my push-ups'), is = w.store.get(id);
  assert.equal(w.asked.length, 1); assert.ok(is.hears); assert.equal(is.recipe, undefined);
  const { app: named, rest } = namedIn('add ten to Push-ups', [is]); assert.equal(named.id, id);
  assert.equal(await w.say(id, rest), null, 'not because the phrase fits');
  const it = await w.say(id, rest, { named: true }); assert.equal(it.said, '10 so far'); assert.ok((await it.commit()).ok); assert.deepEqual(w.store.kept(id), { n: 10 });
  assert.equal((await w.say(id, '我做了多少个？', { named: true, lang: 'zh' })).said, '一共10个');
  w.replies[0] = reply('HEARS: note {number}\n'); await w.made('it hears "note ten"', { id });
  assert.deepEqual(w.store.get(id).hears, { en: ['note {number}'] });
  w.maker.undo(id); assert.deepEqual(w.store.get(id).hears, is.hears); w.maker.redo(id); assert.deepEqual(w.store.get(id).hears, { en: ['note {number}'] });
});
test('a mistake in said() goes to the repair; when that does not help the app is there without the lines', async () => {
  const bad = reply(LINES, app('said(g) { return this.list.length; },')), w = workshop([bad, reply()]);
  assert.ok(w.store.get(await w.made('count')).hears); assert.equal(w.asked.length, 2); assert.match(w.asked[1], /said\(g, words, found\) does not work for the line "add \{number\}"/);
  const v = workshop([bad]), is = v.store.get(await v.made('count')); assert.equal(is.hears, undefined); assert.ok(v.asked.length <= 3, 'the same thing is not asked for again and again');
});
test('teaching an older app: the sentence CanUEven tells the person is one the builder takes', () => {
  const names = [{ id: 'a', name: 'Tea Log' }, { id: 'b', name: '喝水' }];
  for (const [said, id, change] of [['change Tea Log so that it hears "add one cup"', 'a', 'it hears "add one cup"'], ['Change Tea Log so that it hears add ten.', 'a', 'it hears add ten'], ['change Tea Log so that it hears: add ten', 'a', 'it hears: add ten'],
    ['修改喝水，让它听懂“加一杯”。', 'b', '让它听懂“加一杯”'], ['修改喝水，讓它聽懂加一杯', 'b', '讓它聽懂加一杯'], ['修改Tea Log，让它听懂“加一杯”', 'a', '让它听懂“加一杯”']]) assert.deepEqual(changeFor(said, { names }), { id, change }, said);
});

// ---- three included apps ----
test('no line of the three included apps fails on made-up words', async () => {
  const { store } = place();
  for (const id of ['focus-tree', 'ready-together', 'look-up']) {
    const kept = id === 'look-up' ? { city: 'London' } : id === 'ready-together' ? { plan: { eat: Date.now() + 5400000, going: true, dishes: [{ name: 'Rice', min: 20 }] } } : {};
    assert.ok(store.get(id).hears.en && store.get(id).hears.zh);
    assert.deepEqual((await trySaid({ code: store.code(id), about: store.get(id), kept })).filter((b) => !/only look/.test(b.error)), [], id);
  }
});
test('Focus Tree: starts one for any time, leaves one that grows alone, and counts today', async () => {
  const { store, say, runner } = place(), id = 'focus-tree', t = Date.now();
  const it = await say(id, 'Start focus tree for 25 minutes.'); assert.match(it.view.picture.words, /25 minutes left/); assert.deepEqual(store.kept(id), {});
  const done = await it.commit(); assert.equal(store.kept(id).run.minutes, 25); assert.ok(Math.abs(runner.reminders()[0].at - t - 25 * 60000) < 20000); assert.match(done.view.home.text, /until/);
  const { start } = store.kept(id).run, again = await say(id, 'plant a tree for forty minutes'); assert.equal(again.changes, false, 'one grows already');
  assert.equal(store.kept(id).run.start, start); assert.ok((await it.undo()).ok); assert.equal(store.kept(id).run ?? null, null); assert.equal(runner.reminders().length, 0);
  assert.equal(await say(id, 'plant a tree for 900 minutes'), null);
  assert.equal((await say(id, 'How many trees did I grow today?')).said, 'No tree yet today. Each focus time plants one tree');
  store.keep(id, { forest: { all: 3, next: 101, list: [{ t: t - 9 * 86400000, m: 25, s: 5 }, { t: t - 1000, m: 25, s: 6 }, { t: t - 500, m: 45, s: 7 }, { t: t - 400, m: 5, s: 8, stump: true }] } });
  assert.match((await say(id, 'how many trees did I grow today')).said, /^2 trees\. Today, 1 h 10/); assert.match((await say(id, '我今天种了几棵树？', { lang: 'zh' })).said, /2 棵树.*今天/);
  assert.match((await say(id, 'how many trees did I plant this week')).said, /^2 trees\. This week/);
  assert.match((await say(id, '种一棵二十五分钟的树', { lang: 'zh' })).view.picture.words, /25/);
});
test('Focus Tree: one that is stopped half grown leaves a stump, is not counted as a tree, and grows on after "undo"', async () => {
  const { store, say, runner } = place(), id = 'focus-tree', start = Date.now() - 10 * 60000, trees = async () => (await say(id, 'how many trees did I grow today')).said;
  assert.equal(await say(id, 'stop the focus tree'), null, 'none grows');
  store.keep(id, { run: { start, minutes: 25, seed: 6 } });
  const it = await say(id, 'stop the focus tree'); assert.equal(it.less, true); assert.match(it.view.picture.words, /A little stump stays/); assert.equal(store.kept(id).run.start, start, 'nothing before the tap');
  assert.ok((await it.commit()).ok); assert.equal(store.kept(id).run ?? null, null); assert.equal(runner.reminders().length, 0);
  assert.deepEqual(store.kept(id).forest.list.map((t) => [t.m, t.stump]), [[10, true]]); assert.match(await trees(), /^No tree yet today/); assert.equal(await say(id, 'stop the focus tree'), null);
  assert.ok((await it.undo()).ok); const { run, forest } = store.kept(id); assert.deepEqual([run.start, run.paused ?? null, forest?.list?.length ?? 0], [start, null, 0]);
});
test('Ready Together: about the dinner that is planned, and not its business without one', async () => {
  const { store, say, runner } = place(), id = 'ready-together', eat = Date.now() + 90 * 60000;
  assert.equal(await say(id, 'when do we eat?'), null); assert.equal(await say(id, 'dinner 10 minutes later'), null);
  store.keep(id, { plan: { eat, going: true, dishes: [{ name: 'Chicken', min: 75 }, { name: 'Beans', min: 8 }] } });
  assert.match((await say(id, 'When do we eat?')).said, /^Eat at \d+:\d\d\. Next: start chicken at \d+:\d\d$/);
  const it = await say(id, 'Dinner ten minutes later'); assert.equal(store.kept(id).plan.eat, eat); assert.ok((await it.commit()).ok);
  assert.equal(store.kept(id).plan.eat, eat + 600000); assert.deepEqual(runner.reminders().map((r) => Math.round((r.at - eat) / 60000)), [-65, 2]);
  assert.match((await say(id, '晚饭推迟十分钟', { lang: 'zh' })).said, /开饭。接下来/);
});
// What is in the sky depends on the hour: each moment is set, never the one the checks happen to run at.
const at = (iso) => ({ skew: Date.parse(iso) - Date.now() });
test('Look Up: the sky from the place it knows, and nothing before it knows one', async () => {
  const { store, say } = place({}, at('2026-12-22T22:00:00Z')), id = 'look-up';
  assert.equal(await say(id, 'what can I see in the sky tonight?'), null);
  store.keep(id, { city: 'Madrid' });
  const it = await say(id, 'What can I see in the sky tonight?'); assert.ok(it.view.picture.shapes.length > 20); assert.match(it.said, /\bup\b|sky|sun/i); assert.doesNotMatch(it.said, /Swipe/);
  assert.match((await say(id, 'where is Jupiter tonight')).said, /Jupiter/); assert.match((await say(id, '今晚能看到木星吗？', { lang: 'zh' })).said, /木星/);
  assert.equal(await say(id, 'where is Mars'), null); assert.equal(it.changes, false);
});

test('Look Up by day, at dawn and where it stays light: the sun is spoken of, not an empty sky', async () => {
  for (const [when, city, words] of [['2026-12-22T12:00:00Z', 'Madrid', /sun is still up\. It sets/i], ['2026-12-22T07:15:00Z', 'Madrid', /sun rises/i], ['2026-06-21T12:00:00Z', 'Reykjavik', /sun|dark/i], ['2026-06-21T23:30:00Z', 'Reykjavik', /sun|dark|light/i]]) {
    const { store, say } = place({}, at(when)); store.keep('look-up', { city });
    const it = await say('look-up', 'What can I see in the sky tonight?');
    assert.match(it.said, words, `${city} ${when}: ${it.said}`); assert.ok(it.view.picture.shapes.length > 5, `${city} ${when}`);
  }
});

test('said to CanUEven itself: the right app does it, by name or by its own words', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-')); folders.push(dir);
  const ctxOf = (text) => { const zh = /\p{Script=Han}/u.test(text), c = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: { questionsHere: true } }, script: same, encrypted: true, tools: true, typed: true, about: null, mark: '', zone: '', folder: dir, appsFolder: dir, talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { jobs: () => [], names: () => [], answering: () => false, passed() {}, current: () => ({}) }, write: async () => 'NONE' }; c.later = () => c; return c; };
  const say = async (text) => { const ctx = ctxOf(text), hit = await featureFor(text, ctx); return hit && { by: hit.feature.name, ...(await hit.feature.run(hit.asked, ctx)) }; };
  const { store, runner } = glassApps(ctxOf('x')); runners.push(runner);
  const { about, code } = readReply(reply()), id = store.save('', { ...about, stays: false }, code);
  assert.match((await say('Add ten to Push-ups')).reply, /10 so far/); assert.deepEqual(store.kept(id), { n: 10 });
  assert.match((await say('Open Push-ups and add five')).reply, /15 so far/); assert.deepEqual(store.kept(id), { n: 15 });
  await say('add ten'); assert.deepEqual(store.kept(id), { n: 15 }, 'nobody named it');
  assert.match((await say('Start focus tree for 25 minutes')).reply, /25 minutes left/); assert.equal(store.kept('focus-tree').run.minutes, 25);
  assert.match((await say('How many trees did I grow today?')).reply, /No tree yet today/);
  assert.match((await say('开始专注树25分钟')).reply, /25|24/);
  store.keep('look-up', { city: 'Madrid' }); assert.ok((await say('What can I see in the sky tonight?')).reply);
});

// The other checks give an app 20 s for a sentence, so that they do not measure how busy the computer is. This one keeps the real wait.
test('an app gets 1.5 s for a sentence, and one that takes longer is ended', async () => {
  assert.equal(WAIT.ms, 1500);
  const slow = SAID.replace("const n =", "if (found.number === 99) { const end = Date.now() + 2500; while (Date.now() < end); } const n =");
  const { made, say } = workshop([reply(LINES, app(slow))], { saidMs: undefined, turnMs: 10000 });
  const id = await made('count my push-ups'), began = Date.now();
  assert.ok(await say(id, 'add 3', { named: true }), 'a quick one is answered'); const from = Date.now();
  assert.equal(await say(id, 'add 99', { named: true }), null);
  assert.ok(Date.now() - from >= 1400, `the wait that is used when a check gives none: ${Date.now() - from} ms (${began})`);
});
