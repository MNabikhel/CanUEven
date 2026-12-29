// A sentence for an app that is not open: which lines about.json may have, what fits them, what the app gets and
// may do, and that nothing lasts before it is wanted and everything goes back when it is taken back.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore, checkAbout } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import { mayHear, checkHears, hearsOf, whatFits, sentenceOf } from '../glassapps/hears.mjs';
import { readReply } from '../builder/prompt.mjs';

const folders = [], runners = [];
const folder = () => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'hears-')); folders.push(f); return f; };
after(() => { for (const r of runners) r.end(); for (const f of folders) fs.rmSync(f, { recursive: true, force: true }); });
const same = async (t) => t;

// ---- lines and sentences ------------------------------------------------------------------------------
test('a line needs a word of its own, and brackets and gaps that fit together', () => {
  for (const bad of ['I {text}', 'I my {text}', 'I [ate] {text}', '(I|we) {text}', '我{text}', '我了{text}', '{text} {name} ate', 'ate (b', 'ate b)', '(a|) ate', 'ate {food}', 'ate {text} [with] {name}', 'ate {text} and {text}', 'ate [{text}]', 'ate, {text}', `ate ${'x'.repeat(130)}`, '']) assert.throws(() => checkHears({ en: [bad] }), undefined, bad);
  assert.throws(() => checkHears({ en: Array.from({ length: 9 }, () => 'ate {text}') }), /8 lines/);
  assert.throws(() => checkHears(['ate {text}']));
  assert.deepEqual(checkHears({ en: [' I  ate {text} ', { say: 'what did I eat', ask: true, more: 1 }, { say: 'eaten', ask: 1 }], zh: [] }), { en: ['I ate {text}', { say: 'what did I eat', ask: true }, 'eaten'] });
  const once = checkAbout({ name: 'X', hears: { en: ['ate {text}'] } });
  assert.deepEqual(checkAbout(once), once);
  assert.equal('hears' in checkAbout({ name: 'X' }), false);
});

const app = (hears) => ({ included: true, hears: checkHears(hears) });
test('a sentence fits a line as a whole, with polite words, an end mark and traditional characters', async () => {
  const a = app({ en: ['I [just] (watered|took) {text}', { say: 'when did I last {text}', ask: true }, 'I promised {name} {text}', 'point for {name}', 'I did {number} push-ups'], zh: ['我[刚|刚刚](浇|喂)了{text}', '我[刚]给{name}打了电话', { say: '我上次{text}是什么时候', ask: true }, '我做了{number}个俯卧撑'] });
  for (const [said, want] of [
    ['I just watered the plants.', { text: 'the plants' }], ['OK, so I watered the plants!', { text: 'the plants' }], ['I TOOK the pill, thank you', { text: 'the pill' }],
    ['When did I last water the plants?', { ask: true, text: 'water the plants' }], ['I promised Anna the report by Friday', { text: 'Anna the report by Friday' }],
    ['Point for me.', { name: 'me' }], ['I did twenty-five push-ups', { number: 25 }], ['I did 1,000 push-ups', { number: 1000 }],
    ['我刚刚浇了花。', { text: '花' }], ['我剛餵了貓', { text: '貓' }], ['我刚给志伟打了电话', { name: '志伟' }], ['我上次洗车是什么时候？', { ask: true, text: '洗车' }], ['我做了二十个俯卧撑', { number: 20 }],
  ]) { const f = await whatFits(said, a, { script: same }); assert.ok(f, said); const { say, ...found } = f.found; assert.ok(say); assert.deepEqual(found, { ask: false, ...want }, said); assert.doesNotMatch(f.words, /[.?。？!]$/); }
  for (const no of ['I just watered the plants?', 'I took the wrong train, what now', 'I took the train. What now', 'I just moved to Berlin', 'Why I watered the plants', 'point for', '我刚浇了花吗', '我浇了花没有', 'I did many push-ups', 'I watered', '', 'I watered ' + 'x '.repeat(90)]) assert.equal(await whatFits(no, a), null, no);
});
test('a comma or colon before or inside a gap is a space, and "now" stays where something is moved to it', async () => {
  const a = app({ en: ['note for my next meeting {text}', 'plan {text}', 'move {text}', 'I did {number} push-ups', 'point for {name}'], zh: ['记一下{text}'] });
  for (const [said, gaps] of [
    ['Note for my next meeting: ask about dates', { text: 'ask about dates' }], ['Plan email ten minutes, then the report', { text: 'email ten minutes, then the report' }], ['Plan, the report.', { text: 'the report' }],
    ['I did: twenty push-ups', { number: 20 }], ['记一下：买牛奶、鸡蛋', { text: '买牛奶、鸡蛋' }], ['Move the call to now', { text: 'the call to now' }], ['Move it to right now.', { text: 'it to right now' }],
    ['Plan the report now', { text: 'the report' }], ['Move the call, right now', { text: 'the call' }],
  ]) { const f = await whatFits(said, a, { script: same }); assert.ok(f, said); const { say, ask, ...found } = f.found; assert.deepEqual(found, gaps, said); }
  for (const no of ['Plan the report. Then the email', 'Plan the report; then the email', 'point for Anna, Ben and Cleo']) assert.equal(await whatFits(no, a), null, no);
});
test('a plan, a request or a second order is not noted as done', async () => {
  const real = (id) => ({ ...JSON.parse(fs.readFileSync(new URL(`../glassapps/included/${id}/about.json`, import.meta.url), 'utf8')), included: true });
  const [last, work, sky, promises] = ['last-time', 'work-bars', 'friend-sky', 'promises'].map(real);
  for (const [app, no] of [[last, '我要吃药了'], [last, '我想吃药了'], [last, '可以吃药了'], [last, '要吃药了'], [last, '该吃药了'], [last, '我要喂猫了'], [last, '我要浇了花'], [last, '我想我喂了猫'], [last, '帮我喂了猫'], [last, '请帮我浇了花'],
    [work, '我想停止工作'], [work, '我要停止工作了'], [sky, '我想给妈妈打电话了'], [sky, '我想见了小明'],
    [promises, 'I promised Anna to call her, remind me at five'], [promises, 'I promised Tom a story, tell me one'], [promises, 'I promised Tom to tell him a joke, give me one'], [promises, 'I promised Anna a call: and then set a timer'], [promises, '我答应了安娜给她打电话，提醒我五点']]) assert.equal(await whatFits(no, app, { script: same }), null, no);
  for (const [app, yes] of [[work, '请开始做报告'], [work, '帮我停止工作'], [promises, 'I promised Anna to tell me the truth'], [promises, 'I promised Anna the report, by Friday']]) assert.ok(await whatFits(yes, app, { script: same }), yes);
});
test('a sentence as speech really writes it: fillers, "I\'ve", a left-out "I", marks, digits and words', async () => {
  const a = app({ en: ['I [just] (watered|fed|took|gave|saw) {text}', 'I promised {text}', { say: 'when did I last {text}', ask: true }, 'one point for {name}', 'I called {name}'], zh: ['我[刚](浇|喂)了{text}', { say: '我上次{text}是什么时候', ask: true }, '{name}得一分', '开始做{text}'] });
  for (const [said, words] of [
    ["I've just watered the plants", 'I just watered the plants'], ['I’ve already fed the cat.', 'I fed the cat'], ['I have fed the cat', 'I fed the cat'], ["I've taken my pill", 'I took my pill'], ['I have just given the dog a bath', 'I just gave the dog a bath'],
    ['just watered the plants', 'I just watered the plants'], ['Just fed the cat!', 'I just fed the cat'], ['Yeah, I watered the plants', 'I watered the plants'], ['So... I watered the plants', 'I watered the plants'], ['Alright I watered the plants', 'I watered the plants'],
    ['I, um, just watered, uh, the plants', 'I just watered the plants'], ['"I watered the plants."', 'I watered the plants'], ['- I watered the plants,', 'I watered the plants'], ['I watered the plants, by the way', 'I watered the plants'], ['I watered the plants, okay.', 'I watered the plants'],
    ['I just promised Anna to call', 'I promised Anna to call'], ['I called Dr. Smith just now', 'I called Dr Smith'], ["When'd I last water the plants?", 'when did I last water the plants'], ['Can you tell me when did I last water the plants', 'when did I last water the plants'],
    ['1 point for Anna', '1 point for Anna'], ['One point for player 2', 'One point for player 2'], ['安娜得1分', '安娜得1分'],
    ['嗯我刚浇了花', '我刚浇了花'], ['那个我刚浇了花', '我刚浇了花'], ['好的，我刚浇了花啦', '我刚浇了花'], ['刚浇了花', '我刚浇了花'], ['刚刚浇了花', '我浇了花'], ['我已经浇了花', '我浇了花'], ['我刚才喂了猫。谢谢你', '我刚喂了猫'], ['請問我上次浇花是什么时候呢？', '我上次浇花是什么时候'], ['现在开始做报告', '开始做报告'],
  ]) assert.equal((await whatFits(said, a, { script: same }))?.words, words, said);
});
test('a sentence told to get an answer is not for an app, unless the app is asked', async () => {
  const a = app({ en: ['I (took|fed|washed|promised) {text}', { say: 'when did I last {text}', ask: true }], zh: ['我(吃|换|浇)了{text}', '我答应了{text}'] });
  for (const no of ['I took the wrong train', 'I took the pill what should I do', 'I took the pill and feel sick', 'I took the pill but it hurts', 'I washed my phone help', 'I fed the dog chocolate is that dangerous', 'I took two pills by mistake', 'I promised Anna something and now I regret it', 'I took a photo can you look at it', '我吃了很多怎么办', '我吃了药还是不舒服', '我换了灯泡但是还不亮', '我換了手機怎麼傳照片', '我吃了太多']) assert.equal(await whatFits(no, a), null, no);
  for (const yes of ['I took the pain killers', 'I promised Anna to show her how to cook', 'I fed the cat and the dog', 'When did I last do what I should do?', '我吃了止痛药', '我浇了很多花', '我答应了安娜教她怎么做饭']) assert.ok(await whatFits(yes, a), yes);
});
test('marks in a line are only marks, and an odd sentence takes no time', async () => {
  const a = app({ en: ['a* ate {text}', '[very] [very] [very] [very] (big|big big) thing {text}'] });
  assert.equal(await whatFits('aaa ate bread', a), null); assert.ok(await whatFits('a* ate bread', a));
  const t = Date.now(); await whatFits('very big '.repeat(22), a); assert.ok(Date.now() - t < 500);
});
test('a sentence made for a line fits that line again', async () => {
  const a = app({ en: ['I [just] (watered|fed) {text}', 'I promised {name} {text}'], zh: ['我[刚](浇|喂)了{text}'] });
  for (const l of hearsOf(a)) { const s = sentenceOf(l, { text: l.lang === 'zh' ? '花' : 'the plants, twice', name: 'Anna' }); assert.equal((await whatFits(s, a)).found.say, l.say); }
  assert.equal(sentenceOf(hearsOf(a)[1], { text: 'x' }), '');
});

// ---- who takes part ---------------------------------------------------------------------------------------
const HEARS = { en: ['I ate {text}', { say: 'what did I eat', ask: true }] };
const EATS = `app({ start(g) { g.show('start'); },
  said(g, words, found) {
    if (found.text === 'nothing') return false;
    const list = g.load('list', []);
    if (found.text === 'forever') for (;;);
    if (found.text === 'late') return new Promise(() => {});
    if (found.text === 'wrong') throw new Error('x');
    if (found.text === 'silence') { g.save('list', [1]); return true; }
    if (found.text === 'shut') { const codes = []; try { g.close(); } catch (e) { codes.push(e.code); }
      return Promise.all(['ask', 'listen', 'use'].map((k) => g[k]('calendar', 'events').catch((e) => codes.push(e.code)))).then(() => { g.show(codes.join(' ')); }); }
    if (!found.ask) { list.push(found.text); g.remind(g.now() + 3600000, found.text); g.home('ate ' + found.text); }
    g.save('list', list);
    g.draw({ shapes: [{ text: list.join(' '), at: [288, 100], size: 40 }], words: 'Eaten: ' + list.join(' '), bottom: 'mine' });
  } });`;
function set({ recipe = { kind: 'daily', fields: {} }, code = EATS, connectors = () => null, more = {}, limits = { saidMs: 20000 } } = {}) {
  const dir = folder(), store = makeGlassStore(dir, { included: path.join(dir, 'none') }), runner = makeRunner({ store, connectors, limits }); runners.push(runner);
  const id = store.save('', { name: 'Eats', stays: false, hears: HEARS, ...(recipe ? { recipe } : {}), ...more }, code);
  const ctx = { cfg: {}, script: same, encrypted: true };
  const say = async (text, c = ctx) => { const f = await whatFits(text, store.get(id)); return f && runner.say(id, f.words, f.found, { ctx: c }); };
  return { dir, store, runner, id, ctx, say, file: path.join(dir, id, 'data.json') };
}
test('an app whose code a model wrote is not asked unless it is named, whatever its file says', async () => {
  const { store, id, runner, ctx } = set({ recipe: '' });
  assert.ok(store.get(id).hears); assert.equal(mayHear(store.get(id)), false); assert.deepEqual(hearsOf(store.get(id)), []);
  assert.equal(await whatFits('I ate bread', store.get(id)), null);
  assert.equal(await runner.say(id, 'I ate bread', { ask: false, text: 'bread' }, { ctx }), null);
  // the assistant may, when the person named the app; this feature never says so
  const f = await whatFits('I ate bread', store.get(id), { named: true }); assert.equal(f.found.text, 'bread'); assert.ok(await runner.say(id, f.words, f.found, { ctx, named: true }));
  for (const odd of ['yes', 1, {}]) assert.equal(mayHear(store.get(id), { named: odd }), false);
  assert.doesNotMatch(fs.readFileSync(new URL('../features/hears.mjs', import.meta.url), 'utf8'), /\bnamed\b/);
  assert.equal(mayHear({ recipe: true }), false); assert.equal(mayHear({ included: true, broken: true }), false);
  const { about } = readReply('NAME: Eats\nABOUT: x\nUSES: none\nHEARS: I ate {text}\nRECIPE: daily\n```js\napp({ start(g) { g.show("x"); }, said() {} });\n```');
  assert.deepEqual(about.hears, { en: ['I ate {text}'] }); assert.equal('recipe' in about, false, 'never from a model'); assert.equal(mayHear(about), false);
});
test('a new version written by a model no longer hears, and going back to the old one does', () => {
  const { store, id } = set();
  assert.ok(mayHear(store.get(id)));
  store.save(id, { name: 'Eats', about: 'changed' }, EATS);
  assert.equal(mayHear(store.get(id)), false); assert.equal(store.get(id).hears, undefined);
  store.undo(id); assert.ok(mayHear(store.get(id)) && store.get(id).hears);
});
test('a line that cannot be used keeps no app from opening', () => {
  const { store, id, dir } = set(), f = path.join(dir, id, 'about.json');
  fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), hears: { en: ['{text}'] } }));
  assert.equal(store.get(id).name, 'Eats'); assert.deepEqual(hearsOf(store.get(id)), []);
});

// ---- nothing lasts before commit, and all of it goes back ----------------------------------------------------
test('nothing lasts before commit; undo puts back every byte, the reminders and the line on the first screen', async () => {
  const { store, runner, say, file, id, ctx } = set();
  const first = await say('I ate bread');
  assert.equal(first.changes, true); assert.equal(first.looks, false);
  assert.equal(first.view.picture.bottom, 'Tap: open   Up: undo'); assert.match(first.view.lines.at(-1), /Up: undo/);
  assert.equal(fs.existsSync(file), false); assert.deepEqual(runner.reminders(), []); assert.equal(await runner.home(ctx), null);
  assert.deepEqual(await first.undo(), { ok: false });                    // nothing to take back yet
  const done = await first.commit();
  assert.ok(done.ok); assert.equal(done.view.reminders.length, 1); assert.equal(done.view.home.text, 'ate bread');
  const bytes = fs.readFileSync(file, 'utf8'); assert.deepEqual(store.kept(id), { list: ['bread'] });
  assert.equal(await first.commit(), done);                                // once
  const reminders = runner.reminders(), second = await say('I ate jam');
  await second.commit(); assert.equal(runner.reminders().length, 1); assert.deepEqual(store.kept(id).list, ['bread', 'jam']);
  const [a, b] = await Promise.all([second.undo(), second.undo()]);
  assert.equal(a, b); assert.equal(a.view.picture.words, 'Eaten: bread'); assert.equal(a.view.picture.bottom, 'Taken back');
  assert.equal(fs.readFileSync(file, 'utf8'), bytes); assert.deepEqual(runner.reminders(), reminders); assert.equal((await runner.home(ctx)).text, 'ate bread');
  await first.undo(); assert.equal(fs.existsSync(file), false); assert.deepEqual(runner.reminders(), []); assert.equal(await runner.home(ctx), null);
});
test('a look saves nothing, not even when the app tries', async () => {
  const { say, file } = set(), it = await say('What did I eat?');
  assert.equal(it.looks, true); assert.equal(it.changes, false); assert.equal(it.view.picture.bottom, 'Tap: open');
  assert.ok((await it.commit()).ok); assert.equal(fs.existsSync(file), false); assert.deepEqual(await it.undo(), { ok: false });
});
test('not mine, a mistake, no picture, too long: null, and nothing is left behind', async () => {
  const { say, file } = set({ limits: {} });   // the real wait: "too long" is one of them
  for (const what of ['nothing', 'wrong', 'silence', 'forever', 'late']) { const t = Date.now(); assert.equal(await say(`I ate ${what}`), null, what); assert.ok(Date.now() - t < 9000, what); }
  assert.equal(fs.existsSync(file), false);
  const none = set({ code: `app({ start(g) { g.show('x'); } });` }); assert.equal(await none.say('I ate bread'), null);
});
test('inside said nobody can be asked and the app cannot close', async () => {
  const { say } = set({ more: { uses: [{ connector: 'calendar', tools: ['events'], why: 'x' }] }, connectors: () => ({ mayShow() {}, list: () => [] }) });
  assert.match((await say('I ate shut')).view.lines.join('\n'), /not-now not-now not-now not-now/);
});
test('said may answer a sentence, with or without a picture; and what would be less is told', async () => {
  const { say, store, id } = set({ code: `app({ start(g) { g.show('x'); }, said(g, words, { ask, text }) {
    if (ask) return 'Bread:  2 h 10\\nthis week' + 'x'.repeat(300);
    const v = { empty: { a: [] }, shorter: { a: [1], b: 1 }, gone: { a: [1, 2] }, inside: { a: [1, 2], b: 1, c: [{ d: [] }] }, same: { a: [3, 4], b: 0, c: [{ d: [2] }] }, more: { a: [1, 2, 3], b: 1, c: [{ d: [1] }], e: 1 } }[text];
    g.save('v', v); g.show('done'); return true; } });` });
  store.keep(id, { v: { a: [1, 2], b: 1, c: [{ d: [1] }] } });
  const look = await say('what did I eat'); assert.ok(look.said.startsWith('Bread: 2 h 10 this week')); assert.equal(look.said.length, 200); assert.match(look.view.lines.join(' '), /Bread: 2 h 10/); assert.equal(look.less, false);
  for (const [what, less] of [['empty', true], ['shorter', true], ['gone', true], ['inside', true], ['same', false], ['more', false]]) { const it = await say(`I ate ${what}`); assert.equal(it.less, less, what); assert.equal(it.said, ''); }
});
test('the same app is open: it is closed at commit, not before, and what it kept meanwhile is not lost', async () => {
  const { say, runner, id, ctx, store } = set({ code: EATS.replace("g.show('start');", "g.show('start'); }, tap(g) { g.save('list', [...g.load('list', []), 'tap']); g.show('tapped');") });
  const { view } = await runner.open(id, { ctx }), tapped = await runner.touch(view.id, { what: 'tap', n: view.n, seen: 1000 }, ctx);
  const it = await say('I ate bread'); assert.equal(it.view.picture.words, 'Eaten: tap bread');
  assert.equal(runner.openNow().length, 1);
  await it.commit(); assert.equal(runner.openNow().length, 0); assert.equal((await runner.look(view.id, tapped.n, ctx)).gone, true);
  assert.deepEqual(store.kept(id).list, ['tap', 'bread']);
  const again = await runner.open(id, { ctx }); await runner.touch(again.view.id, { what: 'tap', n: again.view.n, seen: 1000 }, ctx);
  assert.deepEqual(await it.undo(), { ok: false });                        // used since: what was done there stays
  const late = await say('I ate jam'); await runner.touch(again.view.id, { what: 'tap', n: 99, seen: 1000 }, ctx);
  assert.deepEqual(await late.commit(), { ok: false });
});
test('an app that has looked at something connected: over plain Wi-Fi nothing runs and the screen says so', async () => {
  let open = false;
  const { say, store, id, file, ctx } = set({ connectors: () => ({ mayShow() { if (!open) throw new Error('no'); }, list: () => [] }) });
  store.allow(id, { looked: true, yes: [] });
  const it = await say('I ate bread', { ...ctx, encrypted: false });
  assert.equal(it.sealed, true); assert.match(it.view.lines.join(' '), /Nothing was noted.*encrypted/s); assert.equal((await it.commit()).ok, false); assert.equal(fs.existsSync(file), false);
  open = true; assert.equal((await say('I ate bread')).sealed, false);
});
test('while Work IQ is on, what was said marks the app at commit', async () => {
  const { say, store, id } = set(), it = await say('I ate bread', { cfg: { workIq: {} }, script: same, encrypted: true });
  assert.equal(store.knowsWork(id), false); await it.commit(); assert.equal(store.knowsWork(id), true);
});
test('the app is deleted meanwhile: nothing is written', async () => {
  const { say, store, id, dir } = set(), it = await say('I ate bread');
  store.remove(id); assert.deepEqual(await it.commit(), { ok: false }); assert.equal(fs.existsSync(path.join(dir, id)), false);
});

// ---- the feature --------------------------------------------------------------------------------------------
import feature from '../features/hears.mjs';
import { glassApps } from '../features/glassapps.mjs';
/** Two apps that hear, and the ctx a feature gets. The store and runner of features/glassapps.mjs are made once. */
const shared = folder(), ctxOf = (more = {}) => { const c = { cfg: {}, script: same, encrypted: true, lang: 'en', zh: false, appsFolder: shared, folder: shared, ...more }; c.later = () => c; return c; };
test('one app: done at run and not at match; a tap on undo that arrives twice is done once', async () => {
  const ctx = ctxOf(), { store, runner } = glassApps(ctx); runners.push(runner);
  const id = store.save('', { name: 'Eats', stays: false, hears: HEARS, recipe: { kind: 'daily', fields: {} } }, EATS);
  assert.equal(await feature.match('I ate nothing', ctx), null); assert.equal(await feature.match('How much bread should I eat?', ctx), null);
  const asked = await feature.match('I ate bread', ctx); assert.deepEqual(store.kept(id), {});
  const { reply, tool } = await feature.run(asked, ctx);
  assert.equal(reply, 'Eaten: bread'); assert.equal(tool.do, 'visit'); assert.ok(tool.ticket); assert.deepEqual(store.kept(id), { list: ['bread'] });
  const undo = feature.phone['POST app-undo'], [a, b] = await Promise.all([1, 2].map(() => undo(ctx, { body: { ticket: tool.ticket } })));
  assert.ok(a.ok && a === b); assert.deepEqual(store.kept(id), {});
  assert.deepEqual(await undo(ctx, { body: { ticket: 'x' } }), { ok: false });
  const look = await feature.run(await feature.match('what did I eat', ctx), ctx); assert.equal(look.tool.ticket, '');
  store.remove(id);
});
test('a sentence that takes something away is written only after a tap, and asked again when what is kept changed', async () => {
  const ctx = ctxOf(), { store, runner } = glassApps(ctx); runners.push(runner);
  const id = store.save('', { name: 'Eats', stays: false, hears: { en: ['I ate {text}'] }, recipe: { kind: 'daily', fields: {} } }, `app({ start(g) { g.show('start'); }, said(g, words, found) { g.save('list', g.load('list', []).filter((x) => x !== found.text)); g.show('Left: ' + g.load('list', []).join(' ')); return true; } });`);
  store.keep(id, { list: ['bread', 'jam'] });
  const said = () => feature.match('I ate bread', ctx).then((m) => feature.run(m, ctx)), pick = feature.phone['POST app-said'];
  const { tool, reply } = await said();
  assert.equal(tool.do, 'visit'); assert.equal(tool.asks, true); assert.match(tool.view.lines.at(-1), /^Tap: do it {3}Double tap: don't$/); assert.deepEqual(tool.view.lines.filter(Boolean).slice(1, -1), ['Do this?', '"I ate bread"', 'After a tap: Left: jam'], 'a question, not what reads as done'); assert.match(reply, /nothing is changed yet/); assert.deepEqual(store.kept(id), { list: ['bread', 'jam'] });
  assert.deepEqual(await feature.phone['POST app-undo'](ctx, { body: { ticket: tool.ticket } }), { ok: false });
  const [a, b] = await Promise.all([1, 2].map(() => pick(ctx, { body: { ticket: tool.ticket } })));
  assert.equal(a, b); assert.equal(a.tool.asks, undefined); assert.match(a.tool.view.lines.at(-1), /^Tap: open {3}Up: undo$/); assert.deepEqual(store.kept(id), { list: ['jam'] });
  assert.ok((await feature.phone['POST app-undo'](ctx, { body: { ticket: a.tool.ticket } })).ok); assert.deepEqual(store.kept(id), { list: ['bread', 'jam'] });
  const again = (await said()).tool; store.keep(id, { list: ['bread', 'jam', 'tea'] });
  const fresh = await pick(ctx, { body: { ticket: again.ticket } });
  assert.equal(fresh.tool.asks, true, 'the tap was for what was shown'); assert.deepEqual(store.kept(id), { list: ['bread', 'jam', 'tea'] });
  await pick(ctx, { body: { ticket: fresh.tool.ticket } }); assert.deepEqual(store.kept(id), { list: ['jam', 'tea'] });
  store.remove(id);
});
test('two apps fit: nothing is done before the tap on one of them, and then once', async () => {
  const ctx = ctxOf(), { store } = glassApps(ctx), ids = ['One', 'Two'].map((name) => store.save('', { name, stays: false, hears: HEARS, recipe: { kind: 'daily', fields: {} } }, EATS));
  const { tool } = await feature.run(await feature.match('I ate bread', ctx), ctx);
  assert.equal(tool.do, 'list'); assert.equal(tool.note, 'Which one?'); for (const a of tool.apps) assert.doesNotMatch(a.about, /Eaten|bread/, 'what the app is for, not what would be noted'); assert.deepEqual(tool.apps.map((a) => a.name).sort(), ['One', 'Two']); for (const id of ids) assert.deepEqual(store.kept(id), {});
  const pick = feature.phone['POST app-said'], one = tool.apps.find((a) => a.name === 'One'), body = { ticket: one.ticket };
  const [a, b] = await Promise.all([pick(ctx, { body }), pick(ctx, { body })]);
  assert.equal(a, b); assert.equal(a.tool.do, 'visit'); assert.deepEqual(store.kept(one.id), { list: ['bread'] }); assert.deepEqual(store.kept(ids.find((i) => i !== one.id)), {});
  feature.forget('everything'); assert.match((await pick(ctx, { body })).reply, /too long/);
  for (const id of ids) store.remove(id);
});

test('an order to be reminded or woken reaches no app, whatever words follow it', async () => {
  const apps = fs.readdirSync(new URL('../glassapps/included/', import.meta.url)).map((id) => ({ id, ...JSON.parse(fs.readFileSync(new URL(`../glassapps/included/${id}/about.json`, import.meta.url))), included: true })).filter((a) => a.hears);
  for (const said of ['提醒我喝水', '到时候提醒我出门', '记得要给我回信', '别忘了把书给我了', 'Remind me Anna owes me money', 'Please remind me to add eggs to the fridge', 'Wake me at seven']) for (const app of apps) assert.equal(await whatFits(said, app), null, `${app.id}: ${said}`);
});
