// "Which one should stop?" stands with the cursor on one that was asked about, and "I have not cancelled it" stops nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';
import { featureFor, FEATURES } from '../features/index.mjs';

const kinds = await Promise.all(['timer'].map(async (n) => (await import(`../glasses/${n}.js`)).default));

const setUp = () => {
  const g = { drawn: [], t: 1_000_000 };
  g.tools = makeTools({ draw: (s) => g.drawn.push(s), say: () => {}, home: () => {}, now: () => g.t });
  g.start = (seconds, label) => g.tools.take({ kind: 'timer', do: 'start', seconds, label, lang: 'en' });
  g.say = (more) => g.tools.take({ kind: 'timer', lang: 'en', ...more });
  g.pass = (s) => { for (let i = 0; i < s; i++) { g.t += 1000; g.tools.tick(); } };
  g.left = () => { g.say({ do: 'show' }); return ['tea', 'eggs', 'pasta', 'chicken soup', 'potato salad', 'pills', 'rice'].filter((n) => g.screen.toLowerCase().includes(n)); };
  Object.defineProperty(g, 'screen', { get: () => g.drawn.at(-1) });
  return g;
};

test('the cursor of "Which one should stop?" is on one that was asked about, so the tap stops that one', () => {
  for (const [said, meant] of [['chicken', 'Chicken soup'], ['potato', 'potato salad'], ['soup', 'Chicken soup']]) {
    const g = setUp();
    g.start(60, 'Tea'); g.start(120, 'Eggs'); g.start(180, 'Pasta'); g.start(900, meant);
    g.say({ do: 'stop', name: said });
    assert.match(g.screen, /Which one should stop\?/, said);
    g.tools.tap();
    assert.deepEqual(g.left(), ['tea', 'eggs', 'pasta'], said);
  }
});

test('of two with the same name, and after "no, the other one", the cursor is on one of those meant', () => {
  const g = setUp();
  g.start(60, 'Tea'); g.start(500, 'pills'); g.start(900, 'pills');
  g.say({ do: 'stop', name: 'pills' }); g.tools.tap();
  assert.deepEqual(g.left(), ['tea', 'pills']);
  assert.equal(g.screen.match(/pills/gi).length, 1);
  g.start(30, 'rice');
  g.say({ do: 'add', name: 'pills', seconds: 60 });
  g.say({ do: 'pause', name: 'tea' }); g.say({ do: 'other' }); g.tools.tap();
  assert.deepEqual(g.left(), ['tea', 'pills', 'rice'], 'a tap on a list that pauses stops nothing');
});

test('the one asked about rings while the list is open: a later tap stops no other', () => {
  const g = setUp();
  g.start(600, 'Tea'); g.start(700, 'Eggs'); g.start(5, 'potato salad');
  g.say({ do: 'stop', name: 'potato' });
  g.pass(6); g.tools.tap(); g.pass(1); g.tools.tap();
  assert.deepEqual(g.left().filter((n) => n !== 'potato salad'), ['tea', 'eggs']);
});

test('"I have not cancelled it" stops nothing', async () => {
  const timers = [{ label: '', seconds: 3600, left: 500, at: true, clock: 23 * 60 }];
  const say = async (text) => {
    const zh = true, ctx = { text, zh, lang: 'zh', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, here: true, tools: true, typed: false,
      about: { kind: 'timer', timers }, timers, has: ['timer'], mark: '', zone: 'UTC', folder: '.', appsFolder: '.', talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE', last: null };
    ctx.later = (more) => ({ ...ctx, ...more });
    const hit = await featureFor(text, ctx);
    return hit ? hit.feature.run(hit.asked, ctx) : null;
  };
  for (const words of ['我没有取消十一点的闹钟', '我沒有取消十一點的鬧鐘', '我还没取消十一点的闹钟', '我没把闹钟关掉', '我没有取消闹钟', '我沒有取消', '我还没清空清单', '我没有清空清单']) {
    const got = await say(words);
    assert.ok(!['stop', 'change'].includes(got?.tool?.do), `${words}: ${JSON.stringify(got)}`);
  }
  for (const words of ['没用的计时器取消掉', '还没好，取消计时', '取消十一点的闹钟', '把闹钟关掉']) assert.equal((await say(words))?.tool?.do, 'stop', words);
});

test("a reminder named in full is stopped at once, also while others run", async (t) => {
  const w = await watched(t, { answer: 'MODEL' });
  for (const [make, stop] of [['十分钟后提醒我刷牙', '取消刷牙的提醒'], ['十分鐘後提醒我刷牙', '取消刷牙的提醒'], ['十分钟后提醒我去刷牙', '取消刷牙的提醒'], ['十分钟后提醒我要刷牙', '取消刷牙的提醒'], ['定一个十分钟后刷牙的提醒', '取消刷牙的提醒'], ['remind me in 10 minutes to brush teeth', 'cancel the brush teeth reminder'], ['remind me in 10 minutes to brush my teeth', 'cancel the brush my teeth reminder']]) {
    const drawn = [], tools = makeTools({ draw: (s) => drawn.push(s), kinds, post: async () => ({}) });
    const say = async (text) => {
      tools.away();
      const got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } });
      if (got.tool && !['reminders', 'meant'].includes(got.tool.kind)) tools.take(got.tool);
    };
    await say(make); await say('set a timer for 5 minutes'); await say(stop);
    assert.equal(tools.timers.length, 1, `${make} / ${stop}: ${drawn.at(-1)}`);
  }
});
