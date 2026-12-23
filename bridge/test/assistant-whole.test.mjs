// A sentence is done as a whole: every part of it is done, or said as not done, or asked about; a question
// changes nothing; and no name of a timer holds another order, a question or a take-back.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor, featureRoute } from '../features/index.mjs';
import { timerRequest } from '../features/timers.mjs';
import { nothingDone } from '../assistant/nothing.mjs';
import { forget } from '../assistant/index.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { setUse } from '../assistant/allowed.mjs';
import { takenBack, onlyAsks } from '../assistant/whole.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-whole-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
const say = async (text, there = {}) => {
  forget();
  const zh = /\p{Script=Han}/u.test(text), ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, tools: true, typed: true,
    about: null, mark: '', zone: '', folder, appsFolder: folder, talk: () => [], keepInTalk() {}, stay() {}, ...there, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE' };
  ctx.later = () => ctx;
  const hit = await featureFor(text, ctx);
  if (!hit) return null;
  const r = await hit.feature.run(hit.asked, ctx), t = r.tool, all = [...(t?.kind === 'did' ? t.also ?? [] : t ? [t] : []), ...(r.also ?? []).map((a) => a.tool)];
  return { reply: r.reply, did: all.flatMap((x) => (x.kind === 'timer' ? (x.timers ?? [x]).map((y) => `${x.do} ${y.seconds ?? ''} ${y.label ?? ''}`.trim()) : x.kind === 'list' ? [`${x.do} ${(x.items ?? x.off).join(', ')}`] : [x.kind])) };
};

test('a question about two things changes nothing', async () => {
  for (const q of ['Should I add milk to my list and set a timer for ten minutes?', 'Do I need to set a timer for one minute and add bread to my list?',
    'Should I move my report to tomorrow and set a timer for ten minutes?', '我需要把牛奶加到清单然后计时十分钟吗']) assert.equal(await say(q), null, q);
  assert.deepEqual((await say('Can you add milk to my list and set a timer for ten minutes?')).did, ['add milk', 'start 600']);
});
test('a take-back puts the order right, and is never a name', async () => {
  for (const [text, did] of [['Put milk on my list and give me ten minutes for the pasta, no, twelve', ['add milk', 'start 720 pasta']],
    ['Set a timer for ten minutes, sorry, I mean five, and add milk to my list', ['start 300', 'add milk']],
    ['设一个五分钟的计时器，不对，十分钟，然后把牛奶加到清单', ['start 600', 'add 牛奶']]]) assert.deepEqual((await say(text)).did, did, text);
  for (const text of ['别设计时器，把牛奶加到清单', '计时十分钟，然后别把面包加到清单', 'Add ten to Push-ups and set a timer for one minute, no wait, forget the push-ups']) {
    const r = await say(text); assert.deepEqual(r.did, [], text); assert.match(r.reply, /nothing was done|什么都没有做/i, text);
  }
});
test('what is not understood beside an order is named', async () => {
  for (const [text, did, left] of [['Give me 25 minutes for my report now and move it to this afternoon', ['start 1500 report'], /Not done: move it to this afternoon/],
    ['Move the report to tomorrow and give me 25 minutes for it', ['start 1500'], /Not done: Move the report to tomorrow/],
    ['Set a timer for ten minutes and clear my shopping list', ['start 600'], /Not done: clear my shopping list/],
    ['Set a timer for ten minutes and remove milk from my list', ['start 600'], /Not done: remove milk from my list/],
    ['计时十分钟，再把牛奶从清单删掉', ['start 600'], /没有做：把牛奶从清单删掉/],
    ...['reply to Anna', 'forward that email', 'turn off the lights', 'tell Sam I am late', 'schedule a meeting with Anna', 'move my dentist appointment'].map((x) => [`set a timer for five minutes and ${x}`, ['start 300'], new RegExp(`Not done: ${x}`)]),
    ['open my flying app and add milk to my list', ['add milk'], /Not done: open my flying app/],
    ['remind me yesterday to call Sam and add milk to my list', ['add milk'], /When\?[^]*Not done: remind me yesterday/],
    ['Set a ten minute timer for the pasta, and what is on my calendar tomorrow', ['start 600 pasta'], /Not done: what is on my calendar/]]) {
    const r = await say(text); assert.deepEqual(r.did, did, text); assert.match(r.reply, left, text);
  }
  // the question about the time and what was not done are one row, not two failures
  const rows = (await say('remind me yesterday to call Sam and add milk to my list')).reply.split('\n');
  assert.equal(rows.findIndex((l) => l.startsWith('When?')) + 1, rows.findIndex((l) => l.startsWith('Not done:')));
  // in the morning: said late in the day, "at five" is tomorrow's and is answered differently
  const real = Date.now; Date.now = () => new Date(2026, 11, 22, 8, 0).getTime();
  try {
    const r = await say('Set a timer for the pasta, add milk to my list, and remind me at five to call Priya');
    assert.match(r.reply, /How long for the pasta\?/); assert.equal(r.did[0], 'add milk'); assert.equal(r.did.length, 2);
  } finally { Date.now = real; }
});
test('two named timers are two', async () => {
  for (const text of ['Start the pasta timer for ten minutes and the egg timer for five', 'Start a pasta timer for ten minutes and an egg timer for five']) assert.deepEqual((await say(text)).did, ['start 600 pasta', 'start 300 egg'], text);
  assert.deepEqual((await say('Give me ten minutes for the pasta and five for the eggs')).did, ['start 600 pasta', 'start 300 eggs']);
});
test('a timer\'s name never holds another order, a question or a take-back', () => {
  for (const x of ['report and then move it to tomorrow', 'pasta and what is on my calendar', 'pasta, no, twelve']) assert.equal(timerRequest(`set a timer for ten minutes for ${x}`), null, x);
  assert.equal(timerRequest('set a timer for ten minutes for fish and chips').label, 'fish and chips');
});
test('an order nobody knows says that nothing was done', () => {
  for (const x of ['stop focusing and set a timer for five minutes', 'open my flying app and add milk to my list', 'show my camping list and add milk to my list']) assert.ok(nothingDone(x), x);
});
test('a question for an app, said with an order, is answered by the app', async () => {
  await say('I promised Anna the slides');
  for (const text of ['What did I promise Anna and set a timer for one minute', 'set a timer for one minute and what did I promise Anna']) {
    const r = await say(text); assert.deepEqual(r.did, ['start 60'], text); assert.match(r.reply, /The slides/, text);
  }
});
test('a polite order is one, and "don\'t stop" keeps running', async () => {
  assert.equal(onlyAsks('Would it be possible to add milk to my list and set a timer for one minute'), false);
  assert.equal(takenBack('set a timer for five minutes and don\'t stop the music'), null);
  assert.equal(takenBack('add sorry cards to my list and set a timer for one minute'), null);
});
test('"把花再加两分钟" is one order about a timer', async () => {
  const r = await say('把花再加两分钟'); assert.ok(!r || !/没有做/.test(r.reply));
});
test('two lists named are two parts', async () => {
  for (const text of ['put bread on my to-do list and milk on my shopping list', 'add bread to my to-do list, and milk to my shopping list']) assert.deepEqual((await say(text)).did, ['add bread', 'add milk'], text);
  assert.deepEqual((await say('add bread on my to-do list and milk on my shopping list and eggs on my grocery list')).did, ['add bread', 'add milk', 'add eggs']);
  assert.deepEqual((await say('把面包加到待办清单和牛奶加到购物清单')).did, ['add 面包', 'add 牛奶']);
});
test('a calendar that is switched off is named, beside the order that is done', async (t) => {
  await connectorsFor(folder).addExample();
  setUse(folder, 'service:example', false);
  t.after(async () => { setUse(folder, 'service:example', true); await connectorsFor(folder).remove('example'); });
  for (const [text, did, off] of [['Set a ten minute timer for the pasta, and what is on my calendar tomorrow', ['start 600 pasta'], /Switched off for the assistant: Calendar\./],
    ['设一个十分钟的计时器，明天我的日历上有什么', ['start 600'], /“日历”对助手已关闭/]]) {
    const r = await say(text); assert.deepEqual(r.did, did, text); assert.match(r.reply, off, text);
  }
});
test('an order and a line to take off the list: both are done, when there is a list', async () => {
  for (const [text, item] of [['Set a timer for ten minutes and remove milk from my list', 'milk'], ['take the milk off my list and set a timer for ten minutes', 'milk'], ['计时十分钟，再把牛奶从清单删掉', '牛奶']]) {
    const r = await say(text, { has: ['list'] });
    assert.deepEqual([...r.did].sort(), [`change ${item}`, 'start 600'].sort(), text); assert.doesNotMatch(r.reply, /Not done|没有做/, text);
  }
  assert.match((await say('Set a timer for ten minutes and clear my shopping list', { has: ['list'] })).reply, /Not done: clear my shopping list/);
});
test('a "don\'t" of its own is left out and the rest is done; else nothing, and it is said why', async () => {
  for (const [text, did] of [["add eggs to my list, don't add milk, and set a timer for one minute", ['add eggs', 'start 60']],
    ["set a timer for one minute, but don't add milk to my list", ['start 60']], ["add eggs to my list but don't set a timer", ['add eggs']],
    ['计时十分钟，别把面包加到清单', ['start 600']], ['把鸡蛋加到清单，但是不要设计时器', ['add 鸡蛋']]]) {
    const r = await say(text); assert.deepEqual(r.did, did, text); assert.doesNotMatch(r.reply, /don't|took something back|别|不要/, text);
  }
  for (const text of ["don't add milk to my list, set a timer for one minute", "set a timer for one minute, don't add milk, eggs", "set a timer for one minute, don't add it to my list",
    "set a timer for one minute, don't add milk or set another", '别设计时器，把牛奶加到清单', '计时十分钟，然后别把面包加到清单']) {
    const r = await say(text); assert.deepEqual(r.did, [], text); assert.match(r.reply, /^(?:You said don't\. Nothing was done\.|你说了不要。什么都没有做。)$/, text);
  }
});
test('every thing said for the list is added', async () => {
  for (const [text, did] of [['add to my list, umbrellas, and, and the tickets for the Jorvik', 'add umbrellas, tickets for the Jorvik'],
    ['add to my list, a smoke alarm, and, and a tube of sealant', 'add smoke alarm, tube of sealant'],
    ['add umbrellas to my list, and, and the tickets for the Jorvik', 'add umbrellas, tickets for the Jorvik'],
    ['put a smoke alarm on my list and a tube of sealant', 'add smoke alarm, tube of sealant']]) assert.deepEqual((await say(text)).did, [did], text);
  assert.equal(await say('add milk to my list, and a timer for ten minutes'), null);       // never a line "a timer"
});
test('a timer with no length and a remark: how long is asked', async () => {
  for (const [text, reply] of [["Start a timer, she's gone down for her nap.", /How long for the timer\?/], ['Set a timer for the roast, it just went in', /How long for the roast\?/], ['开一个计时器，她睡午觉了', /要计时多久/]]) {
    const r = await say(text); assert.deepEqual(r.did, [], text); assert.match(r.reply, reply, text);
  }
});
test('two orders said without a comma: both happen', async () => {
  for (const [text, did] of [['计时十分钟把牛奶加到清单', ['add 牛奶', 'start 600']], ['十分钟计时把牛奶加到清单', ['add 牛奶', 'start 600']], ['设一个十分钟的计时器把牛奶加到清单', ['add 牛奶', 'start 600']],
    ['把牛奶加到清单计时十分钟', ['add 牛奶', 'start 600']], ['set a timer for ten minutes add milk to my list', ['add milk', 'start 600']], ['add milk to my list set a timer for ten minutes', ['add milk', 'start 600']]]) {
    const r = await say(text); assert.deepEqual([...r.did].sort(), [...did].sort(), text); assert.doesNotMatch(r.reply, /Not done|没有做/, text);
  }
});
test('a timer and a reminder for another day, in one sentence: both', async (t) => {
  const kept = (on) => featureRoute('pc', 'POST', 'kept-switch')({ folder }, { body: { on } });
  kept(true); t.after(() => kept(false));
  for (const text of ['set a timer for five minutes and remind me tomorrow at nine to call Sam', 'remind me tomorrow at nine to call Sam and set a timer for five minutes']) {
    const r = await say(text); assert.match(r.reply, /call Sam/i, text); assert.doesNotMatch(r.reply, /too far ahead/, text); assert.ok(r.did.includes('start 300'), text);
  }
});
