// An app that runs out of time while it is told something: that is said, and the sentence does not go on as an ordinary
// question. Here the app never finishes; on a slow computer its usual work can take that long.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { SAID } from '../glassapps/runner.mjs';
import { whatFits } from '../glassapps/hears.mjs';
import { openBox } from '../glassapps/box.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'hears-slow-'));
const ctxFor = (text) => {
  const zh = /\p{Script=Han}/u.test(text), ctx = { text, zh, lang: zh ? 'zh' : 'en', typed: false, tools: true, about: null, zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true, here: false, cancel: null, folder, appsFolder: path.join(folder, 'apps'),
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'MODEL', write: async () => { throw new Error('No model is asked here.'); } };
  ctx.later = () => ctx;
  return ctx;
};
const { store, runner } = glassApps(ctxFor(''));
const code = store.code.bind(store), usual = SAID.ms;
SAID.ms = 60000;                  // only the work inside the box is cut off here, not how long this computer takes to answer
after(() => { SAID.ms = usual; runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });

/** slow: how many tries of Last Time never finish, so that its box cuts them off on any computer. */
async function said(text, slow = 0) {
  let tries = 0;
  store.code = (id) => (id === 'last-time' && tries++ < slow ? 'app({ start(g) {}, said(g) { for (;;) {} } });' : code(id));
  try {
    const ctx = ctxFor(text), got = await featureFor(text, ctx);
    return got ? { who: got.feature.name, ...await got.feature.run(got.asked, ctx) } : { who: '', reply: '' };
  } finally { store.code = code; }
}
const asked = async () => (await said('when did I last water the plants?')).reply;
const ALWAYS = 99;

test('too slow twice: it says so, names the app, and nothing is noted', async () => {
  const before = await asked();
  for (const [text, words] of [['I just watered the plants', /^Last Time took too long\. Say it again\.$/], ['我刚浇了花', /^“.+”.*请再说一次。$/]]) {
    const got = await said(text, ALWAYS);
    assert.equal(got.who, 'hears', `${text} went to ${got.who || 'the model'}: ${got.reply}`);
    assert.match(got.reply, words);
    assert.equal(got.tool, undefined);
  }
  assert.equal(await asked(), before);
});

test('too slow once: it is tried once more by itself, and noted once', async () => {
  const got = await said('I just watered the plants', 1);
  assert.equal(got.tool?.kind, 'app', got.reply);
  assert.match(await asked(), /today|just/i);
});

test('too slow only for the picture after "undo": it is taken back all the same, and the glasses say so in words', async () => {
  const about = store.get('last-time'), was = store.kept('last-time');
  for (const [text, words] of [['I just watered the plants', 'Taken back'], ['我刚浇了花', '已撤回']]) {
    const ctx = ctxFor(text), fits = await whatFits(text, about, ctx), it = await runner.say('last-time', fits.words, fits.found, { lang: ctx.lang, ctx, sentence: text });
    assert.equal((await it.commit()).ok, true); assert.notDeepEqual(store.kept('last-time'), was);
    store.code = () => 'app({ start(g) {}, said(g) { for (;;) {} } });';
    try {
      const { ok, view } = await it.undo();
      assert.equal(ok, true); assert.deepEqual(store.kept('last-time'), was, 'as before');
      assert.equal(view.picture, undefined); assert.ok(view.lines.includes(words), view.lines.join('\n')); assert.match(view.lines[0], /^(?:Last Time|\p{Script=Han}+)$/u);
    } finally { store.code = code; }
  }
});

test('as one of two orders: that order is said to have taken too long, and no model is asked', async () => {
  const got = await said('I just watered the plants and set a timer for five minutes', ALWAYS);
  assert.notEqual(got.who, '', 'the sentence went on as a question');
  assert.match(JSON.stringify(got), /Last Time took too long/);
});

const timers = (got) => [got.tool, ...(got.tool?.also ?? []), ...(got.also ?? []).map((a) => a.tool)].filter((t) => t?.kind === 'timer').map((t) => `${t.do} ${t.seconds} ${t.label}`);
const lines = (got) => [got.tool, ...(got.tool?.also ?? [])].filter((t) => t?.kind === 'list').flatMap((t) => t.items ?? []);

test('a timer that also fits a line of the slow app is set, alone and beside another order', async () => {
  const got = await said('put the kettle on a five minute timer', ALWAYS);
  assert.deepEqual(timers(got), ['start 300 kettle'], got.reply);
  assert.doesNotMatch(got.reply, /too long/);
  assert.deepEqual(timers(await said('换水定个五分钟计时器', ALWAYS)), ['start 300 ']);
  for (const slow of [ALWAYS, 0]) for (const text of ['add milk to my list and put the kettle on a five minute timer', 'put the kettle on a five minute timer and add milk to my list']) {
    const two = await said(text, slow);
    assert.deepEqual([timers(two), lines(two)], [['start 300 kettle'], ['milk']], `${text}: ${two.reply}`);
    assert.doesNotMatch(two.reply, /too long|Not done/);
  }
});

test('beside a timer or a list the slow app names its own part, and nothing that was done is asked for again', async () => {
  for (const text of ['I just watered the plants and put the kettle on a five minute timer', 'put the kettle on a five minute timer and I just watered the plants', 'I just watered the plants and set a timer for five minutes', 'set a timer for five minutes and I just watered the plants']) {
    const got = await said(text, ALWAYS);
    assert.equal(timers(got).length, 1, `${text}: ${got.reply}`);
    assert.match(got.reply, /^Last Time took too long\. Say this part again: I just watered the plants$/m, text);
    assert.doesNotMatch(got.reply, /Say it again/);
  }
  const zh = await said('我刚浇了花，把牛奶加到购物清单', ALWAYS);
  assert.deepEqual(lines(zh), ['牛奶']);
  assert.match(zh.reply, /花的时间太长。请再说一次这部分：我刚浇了花$/mu);
});

// The engine of the locked box is held compiled (glassapps/box.mjs, holdEngine), so that a sentence for an app does not wait for
// it each time. That may only save time: a box is as fresh and as shut as before. How much it saves is said, not required: that
// Node.js uses what is held is its own doing, and without it a box only takes as long as it used to.
/** What an app shows after its start; still: something that happens then, and a tap after it. */
async function shows(code, still = null) {
  let shown = null, wrong = null;
  const b = openBox({ code, limits: { loadMs: 60000, turnMs: 60000, startMs: 120000, answerMs: 120000 }, on: { show: (s) => { shown = s.body.join('\n'); }, failed: (f) => { wrong = f.message; }, ended: (why) => { wrong = why; } } });
  await b.ready; await b.event('start'); if (still) { await still(); await b.event('tap'); } b.end();
  assert.equal(wrong, null);
  return shown;
}

test('what one app does to its box is in no other: opened before it, beside it or after it', async (t) => {
  const times = []; for (let i = 0; i < 3; i++) { const from = performance.now(); await shows("app({ start(g) { g.show('hi'); } });"); times.push(`${Math.round(performance.now() - from)} ms`); }
  t.diagnostic(`three boxes, one after the other: ${times.join(', ')}`);
  const SPOIL = `globalThis.mark = 'left behind'; Array.prototype.mark = 'left behind'; Object.prototype.mark = 'left behind'; Math.max = () => 'left behind'; JSON.stringify.mark = 'left behind';
    const heap = []; app({ start(g) { g.save('mark', 'left behind'); for (let i = 0; i < 100; i++) heap.push(new Uint8Array(100000).fill(77)); g.show('spoilt ' + mark); } });`;
  const LOOK = `const look = (g) => g.show([typeof mark, [].mark, ({}).mark, Math.max(1, 2), JSON.stringify.mark, g.load('mark')].map(String).join(' ')); app({ start(g) { g.show('open'); look(g); }, tap(g) { g.show('tapped'); look(g); } });`;
  const clean = 'undefined undefined undefined 2 undefined null';
  let beside = null;
  assert.equal(await shows(SPOIL, async () => { beside = await shows(LOOK); }), 'spoilt left behind');
  assert.equal(beside, clean, 'beside it');
  assert.equal(await shows(LOOK), clean, 'after it');
  assert.equal(await shows(LOOK, async () => { assert.equal(await shows(SPOIL), 'spoilt left behind'); }), clean, 'open before it');
});
