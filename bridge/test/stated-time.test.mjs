// "The ribs take 50 minutes" only says how long something takes: the timer is offered to be tapped, and nothing is
// started before. "The stew could do with another quarter of an hour" is for the stew's timer that runs.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import meant from '../glasses/meant.js';
import { watched } from './fixtures/watch.mjs';
import { makeTools } from '../glasses/index.js';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'stated-time-'));
const ctxFor = (text, timers = []) => {
  const zh = /\p{Script=Han}/u.test(text);
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', typed: false, tools: true, about: timers.length ? { kind: 'timer', timers } : null, has: timers.length ? ['timer'] : [], timers, zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true, here: false, cancel: null, folder, appsFolder: path.join(folder, 'apps'), features: FEATURES,
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'x', write: async () => { throw new Error('No model is asked here.'); } };
  ctx.later = () => ctx;
  return ctx;
};
const { runner } = glassApps(ctxFor(''));
after(() => { runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });

async function say(text, timers) {
  const ctx = ctxFor(text, timers), got = await featureFor(text, ctx, FEATURES);
  return got ? got.feature.run(got.asked, ctx) : null;
}
const changes = (got) => got?.tool?.kind === 'timer' && got.tool.do !== 'show';
/** The one tap, with the real code of the card: what the sentence it asks does. */
async function tap(got, timers) {
  const asked = [], it = meant.create({ open: () => true, ask: (s) => asked.push(s) });
  it.take(got.tool);
  assert.equal(asked.length, 0);
  it.tap();
  return say(asked[0], timers);
}
const running = (label) => [{ label, seconds: 1200, left: 600 }, { label: /\p{Script=Han}/u.test(label) ? '米饭' : 'rice', seconds: 900, left: 500 }];

const STATED = [
  ['炖排骨要50分钟', 3000, '炖排骨'], ['发面要90分钟', 5400, '发面'], ['排骨得炖一个小时', 3600, '排骨'], ['鸡蛋要煮8分钟', 480, '鸡蛋'],
  ['the ribs take 50 minutes', 3000, 'ribs'], ['the dough needs 90 minutes', 5400, 'dough'], ['the pasta wants 10 minutes', 600, 'pasta'],
];
for (const [said, seconds, name] of STATED) {
  test(`"${said}" starts nothing and offers the timer with one tap`, async () => {
    const got = await say(said);
    assert.equal(got?.tool?.kind, 'meant', JSON.stringify(got?.tool));
    assert.equal(got.tool.offers.length, 1);
    assert.ok(got.tool.offers[0].label.includes(name), got.tool.offers[0].label);
    const started = await tap(got);
    assert.deepEqual([started.tool.kind, started.tool.do, started.tool.seconds, started.tool.label], ['timer', 'start', seconds, name]);
  });
}
test('with another timer running, a statement does not change it either', async () => {
  for (const said of ['炖排骨要50分钟', 'the ribs take 50 minutes']) assert.equal((await say(said, running('tea'))).tool?.kind, 'meant', said);
});
test('two things stated: each has its tap', async () => {
  const got = await say('eggs need 6 minutes and rice needs 12 minutes');
  assert.equal(got.tool.kind, 'meant');
  assert.deepEqual(got.tool.offers.map((o) => o.label), ['6 min timer: eggs', '12 min timer: rice']);
});

// neither a timer nor a card for one
const NOTHING = [
  'do the ribs take 50 minutes', 'the ribs take 50 minutes?', 'how long do the ribs take', 'the ribs took 50 minutes yesterday', 'the dough does not need 90 minutes',
  'the drive takes 50 minutes', '炖排骨要50分钟吗？', '炖排骨要多少分钟', '炖排骨不要50分钟', '昨天炖排骨要50分钟', '路上要50分钟', '他说发面要90分钟',
];
test('a question, a refusal, the past or a journey: no timer and no card', async () => {
  const wrong = [];
  for (const text of NOTHING) { const got = await say(text); if (changes(got) || got?.tool?.kind === 'meant') wrong.push([text, got.tool]); }
  assert.deepEqual(wrong, []);
});

test('an order starts it as before', async () => {
  for (const text of ['10 minutes for the eggs', 'eggs 10 minutes', '煮面10分钟', '鸡蛋10分钟', 'I need 10 minutes', '发面90分钟计时', 'the dough needs 90 minutes, set a timer', 'set a timer, the ribs take 50 minutes', '给炖排骨定个50分钟的计时器']) {
    const got = await say(text);
    assert.deepEqual([got?.tool?.kind, got?.tool?.do], ['timer', 'start'], text);
  }
});

const MORE = [
  ['the stew could do with another quarter of an hour', 'stew', 900], ['the stew needs another quarter of an hour', 'stew', 900], ['another quarter of an hour on the stew', 'stew', 900],
  ['stew another half an hour', 'stew', 1800], ['the stew could do with another five minutes', 'stew', 300], ['汤再一刻钟', '汤', 900], ['汤再炖一刻钟', '汤', 900], ['再给汤一刻钟', '汤', 900],
];
for (const [said, label, seconds] of MORE) {
  test(`"${said}" makes that running timer longer, and no other`, async () => {
    const { tool } = (await say(said, running(label))) ?? {};
    assert.deepEqual([tool?.kind, tool?.do, tool?.seconds, tool?.name], ['timer', 'add', seconds, label], JSON.stringify(tool));
  });
}
test('with no such timer running, "another quarter of an hour" starts and offers nothing', async () => {
  const wrong = [];
  for (const [said] of MORE) for (const timers of [[], [{ label: /\p{Script=Han}/u.test(said) ? '米饭' : 'rice', seconds: 900, left: 500 }]]) {
    const got = await say(said, timers);
    if (got?.tool?.kind === 'meant' || got?.tool?.do === 'start' || (got?.tool?.name && got.tool.do === 'add')) wrong.push([said, timers.length, got.tool]);
  }
  for (const said of ['the stew could do with another quarter of an hour?', 'the stew does not need another quarter of an hour', '汤要再一刻钟吗？']) if (changes(await say(said, running(/\p{Script=Han}/u.test(said) ? '汤' : 'stew')))) wrong.push([said]);
  assert.deepEqual(wrong, []);
});

test('"不要再一刻钟了" about a running timer changes nothing', async (t) => {
  const w = await watched(t, { answer: 'MODEL' });
  for (const said of ['汤不要再一刻钟了', '汤不用再加一刻钟了', '不要再加五分钟了', '汤别再延长十分钟']) {
    const tools = makeTools({ draw() {}, kinds: [(await import('../glasses/timer.js')).default], post: async () => ({}) });
    const say = async (text) => { tools.away(); const got = await w.ask(text, { query: 'zone=UTC', headers: { 'x-tools': Buffer.from(JSON.stringify({ about: tools.about, has: tools.has, timers: tools.timers })).toString('base64') } }); if (got.tool && got.tool.kind === 'timer') tools.take(got.tool); };
    await say('定一个二十分钟的汤计时器'); const before = tools.timers.map((x) => [x.label, x.seconds]); await say(said);
    assert.deepEqual(tools.timers.map((x) => [x.label, x.seconds]), before, said);
    assert.ok(tools.timers[0].left <= 1200, said);
  }
});
