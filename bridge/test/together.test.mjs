// "Build it with me": the app stays the subject, one tap covers its changes until it is closed, a sentence that only
// might be about it gets one card, and nothing leaves for a company before a tap or a yes.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import builder from '../features/builder.mjs';
import { together, makeTogether, QUIET_MS } from '../builder/together.mjs';
import { FEATURES, featureFor } from '../features/index.mjs';

const APP = { id: 'a1', name: 'Push-Ups' };
function world({ cloud = true, building = [] } = {}) {
  const begun = [], provider = { cloud };
  const maker = { answering: () => '', jobs: () => building, job: () => null, names: () => [APP], current: () => ({ id: '', open: false }), news: () => ({ state: 'ready' }), passed() {}, look() {}, expect() {}, waits: () => 0,
    atOnce: async () => null, marked: () => false, canUndo: () => true, recipeChange: () => null, begin: (words, how) => (begun.push([words, how]), { id: how.id || 'n1' }) };
  const ctx = (about = { kind: 'builder', id: APP.id }, more = {}) => ({ maker, lang: 'en', zh: false, tools: true, text: '', about, features: [], cfg: { builder: { provider, service: cloud ? 'openai' : '' } }, ...more });
  const say = async (text, about, more) => { const c = ctx(about, { ...more, text }), got = await builder.match(text, c); return got ? { got, ...(await builder.run(got, c)) } : null; };
  const tap = (ticket, about) => builder.phone['POST builder-start'](ctx(about), { body: { ticket } });
  return { maker, begun, say, tap, ctx, provider };
}
beforeEach(() => builder.forget('new'));

test('one tap covers the changes to that app: the first is asked about, the next ones are built, and what was said before goes along', async () => {
  const w = world();
  together.start(APP.id);
  const first = await w.say('change Push-Ups so that it counts days in a row');
  assert.equal(first.tool.do, 'offer'); assert.equal(first.tool.covers, true); assert.equal(first.tool.name, 'Push-Ups'); assert.equal(first.tool.to, 'OpenAI');
  assert.match(first.reply, /Send to OpenAI for Push-Ups\?[\s\S]*Your words about it go there until you close it\. It can take several paid requests\./);
  assert.equal(w.begun.length, 0, 'nothing is sent before the tap');
  assert.ok((await w.tap(first.tool.ticket)).id);
  assert.equal(w.begun[0][1].tapped, true);
  const second = await w.say('change Push-Ups so that it cheers at the goal');
  assert.equal(second.tool.do, 'watch'); assert.equal(w.begun[1][1].tapped, true);
  assert.deepEqual(w.begun[1][1].earlier, [first.got.change]);
  const third = await w.say('change Push-Ups so that it shows my password');
  assert.equal(third.tool.do, 'offer', 'what sounds private is asked about each time');
  assert.equal(w.begun.length, 2);
});

test('a spoken yes on the card is the tap, a spoken no sends nothing', async () => {
  const w = world();
  for (const [said, builds] of [['yes', 1], ['不要', 0], ['no thank you', 0]]) {
    builder.forget('new'); w.begun.length = 0;
    together.start(APP.id);
    const { tool } = await w.say('change Push-Ups so that it counts days in a row');
    const got = await w.say(said, { kind: 'builder', offer: tool.ticket });
    assert.equal(w.begun.length, builds, said);
    if (builds) { assert.equal(got.tool.do, 'watch'); assert.equal(got.tool.request, tool.wish); }
    else assert.equal((await w.tap(tool.ticket)).late, true, `${said}: the card is gone`);
  }
});

test('the session ends: that is it, a new conversation, ten quiet minutes, another company; then the card again', async () => {
  const w = world();
  const covered = async () => { builder.forget('new'); together.allow(APP.id, 'OpenAI', w.provider); };
  await covered();
  assert.match((await w.say("that's it")).reply, /Kept\. Say "open Push-Ups" any time\./);
  assert.equal(together.id(), '');
  await covered(); builder.forget('everything'); assert.equal(together.id(), '');
  await covered();
  const other = await w.say('change Push-Ups so that it is green', { kind: 'builder', id: APP.id }, { cfg: { builder: { provider: { cloud: true }, service: 'anthropic' } } });
  assert.equal(other.tool.do, 'offer');
  let at = 0; const t = makeTogether({ now: () => at });
  t.allow('x', 'OpenAI', 1); at = QUIET_MS - 1; assert.equal(t.allowed('x', 'OpenAI', 1), true); at = QUIET_MS; assert.equal(t.allowed('x', 'OpenAI', 1), false);
  t.allow('x', 'OpenAI', 1); t.closed('x'); t.opened('x'); assert.equal(t.id(), 'x', 'opened again at once: not closed');
  t.closed('x'); assert.equal(t.id(), ''); assert.equal(t.allowed('x', 'OpenAI', 1), false);
});

test('only perhaps about the app: one card; plain asides and what another feature takes pass on', async () => {
  for (const cloud of [true, false]) {
    const w = world({ cloud }); builder.forget('new'); together.start(APP.id);
    for (const said of ['could it show my best day?', 'add a goal', 'what could we add?', 'make the numbers bigger', '加上每天的目标']) {
      const got = await w.say(said);
      // (a change the builder knows as one is made at once on this computer)
      assert.ok(got?.tool?.do === 'offer' ? got.tool.name === 'Push-Ups' : !cloud && got?.tool?.do === 'watch', said);
    }
    for (const said of ['what is the capital of France?', 'thank you', 'my password is hunter2', 'who won the game']) assert.equal(await w.say(said), null, said);
    if (cloud) assert.equal(w.begun.length, 0, 'nothing is sent');
    const taken = { name: 'basics', match: () => ({}) };
    assert.equal(await w.say('what time is it, can we go', { kind: 'builder', id: APP.id }, { features: [taken] }), null);
  }
});

test('a sentence about the screen comes to the builder before the other features, and a question is not lost', async () => {
  const w = world(); together.start(APP.id);
  for (const said of ['put the name on top', 'no, the other one', 'what could we add?', 'can you make the numbers bigger?']) {
    const got = await featureFor(said, w.ctx(undefined, { text: said, features: undefined, script: (t) => t }), FEATURES);
    assert.equal(got?.feature.name, 'builder', said);
  }
});

test('not liking it offers to put it back; nothing is undone without a tap', async () => {
  const w = world(); together.start(APP.id);
  const got = await w.say("I don't like it");
  assert.equal(got.tool.kind, 'meant'); assert.equal(got.tool.offers[0].say, 'undo that');
});

test('while it is built, how long is answered with the time so far, and stop over an answer says how', async () => {
  const job = { id: APP.id, state: 'building', step: 'writing', startedAt: Date.now() - 65000, name: 'Push-Ups', request: 'x' };
  const w = world({ building: [job] }); together.start(APP.id);
  assert.match((await w.say('how long will it take?')).reply, /1:05 so far/);
  assert.match((await w.say('stop', null)).reply, /stop building the app/);
});

test('"what do you know about me?" counts what is held, and forgetting drops it', () => {
  const w = world(); together.start(APP.id); together.remember(APP.id, 'add a goal');
  assert.match(builder.held(w.ctx(), 'ask').en, /shaping/);
  builder.forget('everything');
  assert.equal(builder.held(w.ctx(), 'ask'), null);
});

test('under the tap, a sentence that does not clearly speak of the app is asked about; everyday talk gets no card', async () => {
  const w = world();
  const covered = () => { builder.forget('new'); together.allow(APP.id, 'OpenAI', w.provider); };
  for (const said of ['it should be done by Friday', 'it should rain tomorrow', 'hide the key under the mat', 'make it quick, we are late', 'use the stairs instead', '把它放在桌子上', '去掉鱼刺']) {
    covered(); await w.say(said);
    assert.equal(w.begun.length, 0, said);
  }
  for (const said of ['which is bigger, an elephant or a whale?', 'is the moon smaller than the earth?', 'how do you make it', 'I need a bigger suitcase', 'can we get pizza tonight', 'maybe we should leave now', 'let me think about it', 'give it to me straight', 'it looks like rain',
    '大象和鲸鱼哪个大一点', '这个数字是什么意思', '我的屏幕碎了怎么办', '把灯换成暖色', '给我显示天气', '明天再加一件衣服', '换成人民币是多少钱']) {
    covered(); assert.equal(await w.say(said), null, said);
  }
});

test('typed in the computer chat, or with another app open, it is not about this app; "done" with a card up ends it', async () => {
  const w = world(); together.allow(APP.id, 'OpenAI', w.provider);
  assert.equal(await w.say('add a goal', null, { desk: true }), null);
  assert.equal(await w.say('add a goal', { kind: 'app', id: 'other' }), null);
  const { tool } = await w.say('change Push-Ups so that it shows my password');
  await w.say('done', { kind: 'builder', offer: tool.ticket });
  assert.equal(together.allowed(APP.id, 'OpenAI', w.provider), false);
});

test('after "just answer" the sentence is not offered again', async () => {
  const w = world(); together.start(APP.id);
  const { tool } = await w.say('change Push-Ups so that it shows my password');
  await builder.phone['POST builder-ask'](w.ctx(), { body: { ticket: tool.ticket, text: 'change Push-Ups so that it shows my password' } });
  assert.equal(await w.say('change Push-Ups so that it shows my password'), null);
});

test('"gold 30" heard for "goal 30" counts while the counter is on the display, and nowhere else', async () => {
  const { recipeFor, changedRecipe } = await import('../builder/recipes.mjs');
  const counter = recipeFor('count my glasses of water, goal 8', 'en');
  const w = world({ cloud: false });
  w.maker.names = () => [APP];
  w.maker.current = () => ({ id: APP.id, open: true });
  w.maker.recipeChange = (id, said) => changedRecipe(counter, said, 'en');
  const onShow = { kind: 'app', id: APP.id, app: APP.id, name: APP.name };
  const change = async (text, about) => (await builder.match(text, w.ctx(about, { text })))?.change;
  for (const [said, want] of [['gold 30', 'goal 30'], ['Gold 20.', 'goal 20'], ['go 30', 'goal 30']]) assert.equal(await change(said, onShow), want, said);
  for (const said of ['gold 30 is the price', 'the gold 30', 'go to 30', 'cold 30', 'call 30', 'gold']) assert.notEqual((await change(said, onShow))?.startsWith?.('goal'), true, said);
  for (const about of [null, { kind: 'timer' }, { kind: 'app', id: 'other' }]) assert.notEqual(await change('gold 30', about), 'goal 30');
  w.maker.recipeChange = () => null;                                        // an app that takes no goal
  assert.equal(await change('gold 30', onShow), undefined);
});
