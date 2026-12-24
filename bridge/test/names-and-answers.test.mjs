// Who said how long something takes is no part of its name. And a reply the model calls an answer to a question is
// shown, whatever its words are like; the plain form of an order is still never shown.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { watched } from './fixtures/watch.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'names-answers-'));
const ctxFor = (text) => {
  const zh = /\p{Script=Han}/u.test(text);
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', typed: false, tools: true, about: null, has: [], timers: [], zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true, here: false, cancel: null, folder, appsFolder: path.join(folder, 'apps'), features: FEATURES,
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'x', write: async () => { throw new Error('No model is asked here.'); } };
  ctx.later = () => ctx;
  return ctx;
};
const { runner } = glassApps(ctxFor(''));
after(() => { runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });
/** What a sentence does: null when the features leave it to the model. */
async function say(text) {
  const ctx = ctxFor(text), got = await featureFor(text, ctx, FEATURES);
  const done = got ? await got.feature.run(got.asked, ctx) : null;
  return done && { reply: done.reply, tool: done.tool };
}

// [with who said it, the same without]
const SAME = [
  ['妈妈说米饭要20分钟', '米饭要20分钟'], ['王阿姨说排骨要50分钟', '排骨要50分钟'], ['老公说米饭要20分钟', '米饭要20分钟'], ['我妈说鸡蛋要煮8分钟', '鸡蛋要煮8分钟'],
  ['听奶奶说，发面要90分钟', '发面要90分钟'], ['食谱上说炖排骨要50分钟', '炖排骨要50分钟'], ['隔壁王阿姨讲排骨得炖一个小时', '排骨得炖一个小时'], ['媽媽說米飯要20分鐘', '米飯要20分鐘'],
  ['Mum says the rice needs 20 minutes', 'the rice needs 20 minutes'], ['Dad reckons the ribs take 50 minutes', 'the ribs take 50 minutes'], ['my wife told me the dough needs 90 minutes', 'the dough needs 90 minutes'],
  ['Sarah said that the pasta takes 10 minutes', 'the pasta takes 10 minutes'], ['according to the packet, the rice takes 12 minutes', 'the rice takes 12 minutes'], ["mum's recipe says the stew takes 2 hours", 'the stew takes 2 hours'],
];
for (const [with_, without] of SAME) {
  test(`"${with_}" offers what "${without}" offers`, async () => {
    const bare = await say(without);
    assert.equal(bare?.tool?.kind, 'meant', without);
    assert.deepEqual(await say(with_), bare);
  });
}
// the words of a speaker inside the food's name: it keeps its name
const NAMES = [
  ['老婆鸡汤要煮40分钟', '老婆鸡汤'], ['老干妈炒饭要10分钟', '老干妈炒饭'], ['外婆菜要蒸5分钟', '外婆菜'], ['妈妈的汤要煮50分钟', '妈妈的汤'], ['奶奶的红烧肉要炖一个小时', '奶奶的红烧肉'],
  ["Mum's stew takes 2 hours", "Mum's stew"], ["Uncle Ben's rice takes 10 minutes", "Uncle Ben's rice"], ["dad's soup needs 30 minutes", "dad's soup"], ['the chef special stew takes 40 minutes', 'chef special stew'],
];
for (const [said, name] of NAMES) {
  test(`"${said}" keeps the whole name`, async () => {
    const got = await say(said);
    assert.equal(got?.tool?.offers?.length, 1, JSON.stringify(got));
    assert.ok(got.tool.offers[0].label.endsWith(name), got.tool.offers[0].label);
  });
}
test('somebody else\'s words about no food, the past, a question or a refusal: no timer and no card', async () => {
  const wrong = [];
  for (const text of ['他说发面要90分钟', '她说米饭要20分钟', 'he says the rice takes 20 minutes', 'I think the rice takes 20 minutes', '昨天妈妈说米饭要20分钟', 'yesterday mum said the rice takes 20 minutes',
    '妈妈说米饭不要20分钟', 'mum says the rice does not need 20 minutes', '妈妈说米饭要多少分钟', 'did mum say the rice takes 20 minutes?', '听说米饭要20分钟吗？', '老板说会议要30分钟', 'mum says the drive takes 50 minutes', '妈妈说路上要50分钟', 'dad says hello']) {
    const got = await say(text);
    if (got?.tool && (got.tool.kind === 'meant' || got.tool.do !== 'show')) wrong.push([text, got.tool]);
  }
  assert.deepEqual(wrong, []);
});

// ---- the reply to a question ----------------------------------------------------------------
const PAGE = { has: ['timer', 'list'], timers: [{ label: 'eggs', seconds: 600 }] };
const page = { headers: { 'x-tools': Buffer.from(JSON.stringify(PAGE)).toString('base64') } };
// [asked, the answer]: each would get the plain forms, and each answer is like one
const ANSWERS = [
  ['帮我想一句提醒我别熬夜的话', '身体是自己的，记得提醒我早点睡。'], ['帮我想一句提醒我别熬夜的话', '提醒我别熬夜'], ['帮我想一句提醒我喝水的话', '记得提醒我喝一口水'],
  ['帮我想一句提醒我别熬夜的话', '下午5点提醒我关火'], ['I need a nice line to remind me to sleep', 'Remind me to put the phone down.'], ['I need a nice line to remind me to sleep', 'remind me at 10 that tomorrow needs me rested'],
];
/** The pieces of a streamed reply, as the phone sees them, and its last one. */
const lines = (r) => r.text.split('\n').filter(Boolean).map((l) => JSON.parse(l.replace(/^data: /, '')));

test('an answer to a question is shown, whole and streamed', async (t) => {
  let line = '';
  const w = await watched(t, { answer: () => line });
  for (const [text, answer] of ANSWERS) {
    line = `[question] ${answer}`;
    const got = (await w.post('ask-text', { text }, page)).json;
    assert.ok(w.model.asked.at(-1).messages.at(-1).content.includes('[order]'), `${text}: the forms were asked for, or this checks nothing`);
    assert.ok(got.reply.includes(answer.replace(/。$/, '')), `${text} <- ${answer}: ${got.reply}`);
    assert.doesNotMatch(got.reply, /^(?:这件事我没有做。|I did not do that\.)$/u);
    assert.notEqual(got.tool?.kind, 'timer');
    const streamed = await w.post('ask-text?stream=1', { text }, page);
    assert.ok(streamed.text.includes(answer.replace(/。$/, '')), `${text} <- ${answer}: ${streamed.text}`);
  }
});

test('the form of an order is never shown as an answer, whole or streamed', async (t) => {
  let line = '';
  const w = await watched(t, { answer: () => line });
  const text = 'we have run out of milk, sort it';
  for (const wrote of ['[order] add cream to my shopping list', 'add cream to my shopping list', '[order] 提醒我喝cream', '提醒我喝cream', '下午5点提醒我喝cream', '[order] none', '[question] none', 'none']) {
    line = wrote;
    for (const route of ['ask-text', 'ask-text?stream=1']) {
      const r = await w.post(route, { text }, page);
      assert.doesNotMatch(r.text, /cream|\bnone"|\[order\]|\[question\]/, `${wrote} at ${route}`);
      assert.match(r.text, /I did not do that/, `${wrote} at ${route}`);
      assert.ok(!r.json?.tool || r.json.tool.kind === 'meant', `${wrote}: ${r.text}`);
    }
  }
});

test('talk and plain questions: the request and the answer are as they were', async (t) => {
  const answer = '可以这样说：提醒我别熬夜。';
  const w = await watched(t, { answer: `[question] ${answer}` });
  for (const text of ['昨天我很晚才睡', '鸡蛋要煮几分钟？', 'why does milk go off']) {
    const got = (await w.post('ask-text', { text }, page)).json;
    assert.equal(got.reply, answer, text);
    assert.equal(got.tool, undefined, text);
    assert.equal(w.model.asked.at(-1).messages.at(-1).content.includes('[order]'), false, text);
  }
});
