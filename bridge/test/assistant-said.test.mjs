// The sentences of the two reviews of the assistant: polite words change nothing, a question carries nothing out,
// and what was not done is named. One table: the sentence, what is done, and what the answer says.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { forget } from '../assistant/index.mjs';
import { nothingDone } from '../assistant/nothing.mjs';
import { setUse } from '../assistant/allowed.mjs';
import { SAID } from '../glassapps/runner.mjs';
SAID.ms = 20000;   // not about slowness: a busy computer must not fail these

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-said-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
const say = async (text) => {
  forget();
  const zh = /\p{Script=Han}/u.test(text), ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, tools: true, typed: true,
    about: null, mark: '', zone: '', folder, appsFolder: folder, talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE' };
  ctx.later = () => ctx;
  const hit = await featureFor(text, ctx);
  if (!hit) return { did: [], reply: nothingDone(text) };
  const r = await hit.feature.run(hit.asked, ctx), t = r.tool, all = [...(t?.kind === 'did' ? t.also ?? [] : t ? [t] : []), ...(r.also ?? []).map((a) => a.tool)];
  return { reply: r.reply, did: all.flatMap((x) => (x.kind === 'timer' ? (x.timers ?? [x]).map((y) => `${x.do} ${y.seconds ?? ''} ${y.label ?? ''}`.trim()) : x.kind === 'list' ? [`${x.do} ${(x.items ?? x.off).join(', ')}`] : [x.kind])) };
};
const two = ['start 600 pasta', 'start 360 eggs'], both = ['add 牛奶', 'start 600'];
const TABLE = [
  ['stick bread on my to-do list and give me ten minutes', ['add bread', 'start 600']],
  ['put bread on my todo list and set a timer for five minutes', ['add bread', 'start 300']], ['Would you mind adding milk to my list', ['add milk']],
  ['Set a timer for five, no, ten minutes and add milk to my list', ['start 600', 'add milk']], ['give me a minute and a half', ['start 90']],
  ['set a timer for ten minutes for the pasta and another one for six minutes for the eggs', two],
  ['昨天提醒我给小明打电话，然后计时两分钟', ['start 120'], /没有做：提醒我|没有做：昨天提醒我/], ['计时两分钟，然后昨天提醒我给小明打电话', ['start 120'], /没有做/],
  ['昨天提醒我给小明打电话', [], /这件事我没有做/], ['请你帮我计时十分钟', ['start 600']],
  // a question carries nothing out
  ['Should I add milk to my list and set a timer for ten minutes?', []], ['Do I need to set a timer for one minute and add bread to my list?', []],
  ['Why did you set a timer for ten minutes and add milk to my list', []], ['How do I set a timer for five minutes and add milk to my list', []],
  ['Did you set a timer and add milk to my list', []], ['Does it make sense to set a timer for ten minutes and add milk to my list', []],
  ['Tell me whether I should set a timer for ten minutes and add milk to my list', []],
  ['为什么要计时十分钟然后把牛奶加到清单', []], ['怎么把牛奶加到清单', []], ['我需要把牛奶加到清单然后计时十分钟吗', []],
  // polite openings
  ['请你把牛奶加到清单然后计时十分钟', both], ['麻烦你把牛奶加到清单', ['add 牛奶']], ['我需要你帮我把牛奶加到清单', ['add 牛奶']],
  ['我想让你帮我设一个十分钟的计时器', ['start 600']], ['给我五分钟', ['start 300']], ['give me five minutes', ['start 300']],
  ['I need you to set a timer for ten minutes', ['start 600']], ['Can you please go ahead and add milk', [], /did not do that/],
  // two timers
  ['ten minutes on the pasta, six on the eggs', two], ['set a timer for ten minutes for the pasta and another for five', ['start 600 pasta', 'start 300']],
  ['timer for the pasta for ten minutes and the eggs for six', two],
  // the rest is named
  ['昨天提醒我给小王打电话，把牛奶加到清单', ['add 牛奶'], /没有做：昨天提醒我给小王打电话/],
  ['Set a timer for ten minutes, no, twelve, and add milk to my list', ['start 720', 'add milk']],
  ['set a timer for one hour and twenty minutes', ['start 4800']], ['add fish and chips to my list', ['add fish and chips']],
];
test('the sentences of the reviews', async () => {
  const bad = [];
  for (const [text, did, says] of TABLE) {
    const r = await say(text);
    if (JSON.stringify(r.did) !== JSON.stringify(did) || (says && !says.test(r.reply)) || (!says && /Not done|没有做/.test(r.reply))) bad.push(`${text} -> ${JSON.stringify(r.did)} ${r.reply}`);
  }
  assert.deepEqual(bad, []);
});
test('promises that run on keep their own words', async () => {
  for (const x of ['I promised Priya to call the bank and send her the slides by Friday', 'I promised Priya to check the figures and email them by Friday', 'I promised Priya to tidy up and order a cake by Friday']) {
    const r = await say(x);
    assert.doesNotMatch(r.reply, /Not done/, x); assert.match(r.reply, /Fri/, x);
  }
});
test('a promise with "and send" in it keeps its day', async () => {
  const r = await say('I promised Anna to draft and send the slides by Friday');
  assert.match(r.reply, /Draft and send the slides/);
  assert.match(r.reply, /Fri/);
});
test('one part switched off: the other is done, and that one is named with the reason', async () => {
  for (const [off, text, did, says] of [
    ['own:timers', 'Put rice on my list and give me ten minutes', ['add rice'], /Not done: set a timer for ten minutes\. Switched off for the assistant: Timers/],
    ['own:lists', 'Set a timer for ten minutes and add rice to my list', ['start 600'], /Not done: add rice to my list\. Switched off for the assistant: Checklists/],
    ['own:timers', '把米加到清单然后计时十分钟', ['add 米'], /没有做：计时十分钟。“计时”对助手已关闭/]]) {
    setUse(folder, off, false);
    const r = await say(text);
    setUse(folder, off, true);
    assert.deepEqual(r.did, did, text); assert.match(r.reply, says, text);
  }
});

test('"remind me at 11 to order gloves" is one order, not cut at "order"', async () => {
  const { notUsed } = await import('../assistant/nothing.mjs');
  assert.deepEqual(notUsed('remind me tonight at 11 to order gloves', { reply: 'ok', tool: { kind: 'reminders', do: 'set', label: 'order gloves' } }), []);
});
