// Our own tools in an order of several parts, and moving around: each part goes to the feature that exists, more ways
// to say it lead there too, and a sentence that is one order or an ordinary question is never taken apart.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import kept from '../features/kept.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { setUse } from '../assistant/allowed.mjs';
import { byRule, deeds, PHRASES } from '../assistant/own.mjs';
import * as assistant from '../assistant/index.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-own-')), folder = path.join(root, 'on'), bare = path.join(root, 'bare');
for (const d of [folder, bare]) fs.mkdirSync(d);
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'k1', at: Date.now(), kind: 'said', text: 'I parked on level 3' }] }));
let model = 0;
const ctxOf = (text, more = {}) => {
  const zh = /\p{Script=Han}/u.test(text), c = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', languages: ['en', 'zh'], builder: { questionsHere: true } }, script: async (t) => t, encrypted: true, tools: true, typed: true, about: null, mark: '', zone: '', folder, appsFolder: folder,
    talk: () => [], keepInTalk() { throw new Error('nothing found may enter the conversation'); }, stay() {}, features: FEATURES, apps: () => 0, model: () => 'm', maker: { names: () => [], answering: () => false, passed() {}, current: () => ({}), jobs: () => [], job: () => null },
    write: async () => { model++; return 'NONE'; }, ...more };
  c.later = () => c; return c;
};
after(() => { glassApps(ctxOf('x')).runner.end(); for (const d of [folder, bare]) connectorsFor(d).stop(); fs.rmSync(root, { recursive: true, force: true }); });
const plan = (text, more) => assistant.planEarly(text, ctxOf(text, more));
/** The parts as [the tool, what it does], from what was planned and from the result. */
async function order(text, more) {
  const p = await plan(text, more);
  assert.ok(p, text);
  const r = await assistant.run(p, ctxOf(text, more));
  assistant.seen(String(r.tool?.id));
  return { of: p.steps.map((s) => s.ways[0].of.id.slice(4)), ways: p.steps.map((s) => s.ways[0]), tool: r.tool, reply: r.reply, also: (r.tool.also ?? []).map((t) => `${t.kind}.${t.do}${t.label ? `:${t.label}` : ''}`), open: r.tool.open && `${r.tool.open.kind}.${r.tool.open.do ?? ''}` };
}
const alone = async (text, more) => { model = 0; const ctx = ctxOf(text, more), hit = await featureFor(text, ctx); return hit && { by: hit.feature.name, ...(await hit.feature.run(hit.asked, ctx)) }; };

test('one order, or an ordinary question, is never taken apart', async () => {
  const one = ['remind me at three to call Sam and send the slides', 'add milk and eggs to my list', 'Put milk, eggs and bread on my shopping list', 'Set timers for five and ten minutes', 'Set a timer for five minutes and thirty seconds', 'Set a timer for an hour and a half',
    'Make a shopping list for pasta and salad', 'Make a packing list with socks, shirts and a toothbrush', 'Quiz me on France and Germany', 'Remember that Priya likes tea and hates coffee', 'Remember that the key is with Ann, and the code is 4711', 'What time is it in Paris and Tokyo?', 'What is 5 and 6?',
    'What is the capital of France and why?', 'How do I boil an egg and how long does it take?', 'How do you say thank you in Spanish and French?', 'Compare calories of rice and bread', 'Teach me ten Spanish words and phrases', 'Walk me through changing a tyre and checking the oil',
    'Start a focus session with 50 minutes and a 10 minute break', 'Focus for 25 minutes and a 5 minute break', 'Help me decide between tea and coffee', 'Let me practise asking for a raise and more holidays', 'What do I know about Priya and Sam?', 'In my papers, what does it say about rent and deposit?',
    'Set a timer for ten minutes and add eggs to the pan', 'Put the chicken in the oven and wait an hour', 'Is it true that cats sleep all day and hunt at night?', 'Write a poem about my list and my cat', 'Show me the difference between a list and a table', 'Tell me about timers and clocks',
    'Bake it for 20 minutes, then 10 minutes for the crust, is that right?', 'What happens if I stop everything and start again?', 'Remind me in ten minutes to stir and taste the soup', 'Remind me at noon to eat, drink and rest', 'Can you explain the 25 minutes for work and 5 minutes for rest rule?',
    'I have 25 minutes for lunch and a meeting at two', 'Where did I put my keys and wallet?', 'Why do we need sleep, and what is REM?', 'Who was Marie Curie and what did she discover?', 'Give me ten ideas for dinner and a dessert', 'What can you do and how do you work?',
    '把牛奶和鸡蛋加到清单', '把牛奶，鸡蛋，面包加到购物清单', '三点提醒我给小李打电话，发文件', '提醒我十分钟后关火，然后吃饭', '法国的首都是哪里，为什么？', '为什么天是蓝的，海也是蓝的？', '设两个计时器：五分钟煮蛋，十分钟煮面', '记住小李喜欢茶，不喜欢咖啡', '比较米饭和面包的热量', '写一首关于清单，计时器和猫的诗',
    '怎么煮鸡蛋，要多久？', '苹果和梨，哪个更健康？', '给我五分钟的食谱，要简单', '番茄炒蛋怎么做，然后怎么调味？', '考考我法国和德国', '今天天气怎么样，适合跑步吗？', '水煮十分钟，然后加盐'];
  for (const text of one) assert.equal(await plan(text), null, text);
  assert.equal(model, 0);
});
test('timers and lists in one order, with new ways to say them', async () => {
  for (const [text, also] of [
    ['Put milk on my shopping list and give me 25 minutes for the report', ['list.add', 'timer.start:report']], ['Wake me in 20 minutes and put milk on my list', ['timer.start:Wake up', 'list.add']],
    ['Write milk on my list, then give me half an hour for the taxes', ['list.add', 'timer.start:taxes']], ['Add milk to my groceries and 25 minutes for the report', ['list.add', 'timer.start:report']],
    ['Give me an hour for the report for Priya and put milk on my list', ['timer.start:report for Priya', 'list.add']],
    ['给我二十五分钟写报告，把牛奶放进购物清单', ['timer.start:写报告', 'list.add']], ['把牛奶加到清单，然后给我半小时看书', ['list.add', 'timer.start:看书']],
  ]) { const r = await order(text); assert.deepEqual(r.also, also, text); assert.doesNotMatch(r.reply, /glasses|眼镜/, text); }
  assert.equal((await order('Put milk on my list and give me 25 minutes for the report')).reply, 'Checklists: milk\nTimers: Timer 25:00, report');
});
test('every tool takes part, and what fills the display opens last', async () => {
  for (const [text, of, open] of [
    ['Set a timer for five minutes and start captions', 'captions', 'captions.start'], ['Start a focus session and put milk on my list', 'timers', 'focus.start'], ['Start a breathing exercise and put milk on my list', 'timers', 'breathe.start'],
    ['Show the clock and put milk on my list', 'drawn', 'clock.'], ['Go back to my list, then set a timer for five minutes', 'lists', 'list.show'], ['Show my timers and put milk on my list', 'timers', 'timer.show'], ['Interpret Spanish and set a timer for five minutes', 'interpreter', 'interpreter.start'],
    ['What can you do, and set a timer for five minutes', 'help', 'touch.help'], ['Help me decide about the job offer and set a timer for five minutes', 'practice', 'decide.'], ['停止计时，打开我的清单', 'lists', 'list.show'], ['五分钟计时，开始字幕', 'captions', 'captions.start'],
  ]) { const r = await order(text); assert.ok(r.of.includes(of), text); assert.equal(r.open, open, text); }
  for (const [text, of, says] of [
    ['Where did I park, and set a timer for ten minutes', 'notes', /level 3/], ['Show my notes and set a timer for five minutes', 'notes', /level 3/], ['Show my papers and put milk on my list', 'papers', /no papers yet/], ['Open my cards and put milk on my list', 'cards', /No cards are kept/],
    ['Open my talk and set a timer for ten minutes', 'talks', /no talks yet/], ['Set a timer for five minutes and stop captions', 'captions', /Captions are off/], ['What is 15 plus 8 and put milk on my list', 'sums', /15 \+ 8 = 23/],
    ['Wake me at 7 and put milk on my list', 'timers', /can't wake you/],
  ]) { const r = await order(text); assert.ok(r.of.includes(of), text); assert.match(r.reply, says, text); }
  const r = await order('Wake me at 7 and put milk on my list'); assert.equal(r.tool.lines[0].no, true); assert.deepEqual(r.also, ['list.add']);
});
test('moving around by itself: straight to the tool, without the model', async () => {
  for (const [text, tool] of [
    ['take me to my timer', 'timer.show'], ['my timers', 'timer.show'], ['back to the pasta timer', 'timer.show'], ['stop everything', 'timer.stop'], ['pause everything', 'timer.pause'], ['start focusing', 'focus.start'], ['back to my focus session', 'focus.show'],
    ['my shopping list', 'list.show'], ["what's on my list", 'list.show'], ['take me back to my list', 'list.show'], ['go to my notes', 'kept.show'], ['back to my talk', 'stage.goOn'],
    ['回到计时器', 'timer.show'], ['停止一切', 'timer.stop'], ['我要专注', 'focus.start'], ['我的清单', 'list.show'], ['清单上有什么', 'list.show'], ['我的笔记', 'kept.show'],
    // and what the features take by themselves
    ['show my list', 'list.show'], ['show my timers', 'timer.show'], ['go back to my timer', 'timer.show'], ['stop the timer', 'timer.stop'], ['pause the timer', 'timer.pause'], ['start focus', 'focus.start'], ['start captions', 'captions.start'],
  ]) { const r = await alone(text); assert.equal(r?.tool && `${r.tool.kind}.${r.tool.do}`, tool, text); assert.equal(model, 0, text); }
  for (const [text, says] of [['start my practice', /No cards are kept/], ['开始练习', /还没有保存的卡片/], ['open my papers', /no papers yet/], ['打开我的文件', /还没有文件/]]) assert.match((await alone(text)).reply, says, text);
  assert.equal((await byRule('back to the pasta timer', ctxOf('x'), () => true, { whole: true }).then((w) => w.go())).tool.name, 'pasta');
});
test('a length of time in a question or a wish for something else starts no timer', async () => {
  for (const text of ['25 minutes for the report?', '给我五分钟的食谱', '给我五分钟解释一下量子力学', 'give me 20 minute recipes for dinner', 'give me ten minutes of rain sounds']) assert.equal(await byRule(text, ctxOf(text), () => true), null, text);
});
test('"it" is what the part before was about', async () => {
  const way = (text, how) => byRule(text, ctxOf(text), () => true, how), label = async (w) => (await w.go()).tool.label;
  assert.equal((await way('put the report on my list')).about, 'report'); assert.equal((await way('give me ten minutes for the pasta')).about, 'pasta'); assert.equal((await way('show my list')).about, 'my list'); assert.equal((await way('暂停计时')).about, '计时器');
  assert.equal(await label(await way('give me 25 minutes for it now', { it: 'report' })), 'report');
  assert.equal(await label(await way('give me 25 minutes for it now')), '');          // never a timer called "it"
  const r = await order('Show my list and add milk to it'); assert.deepEqual(r.also, ['list.add']);
});
test('switched off: the timers\' switch is also that of reminders, focus and breathing', async () => {
  const all = ['Set a timer for five minutes and put milk on my list', 'Remind me in ten minutes to stir and put milk on my list', 'Remind me at three to call Sam and put milk on my list', 'Give me 25 minutes for the report and put milk on my list', 'Start a focus session and put milk on my list', 'Stop the focus session and put milk on my list', 'Start a breathing exercise and put milk on my list', '给我二十五分钟写报告，把牛奶加到清单'];
  for (const text of all) assert.ok(await plan(text), text);
  setUse(folder, 'own:timers', false);
  try { for (const text of all) assert.equal(await plan(text), null, text); } finally { setUse(folder, 'own:timers', true); }
  setUse(folder, 'own:notes', false);
  try { assert.equal(await plan('Show my notes and set a timer for five minutes'), null); } finally { setUse(folder, 'own:notes', true); }
});
test('to try a sentence leaves nothing behind', async () => {
  const files = () => fs.readdirSync(folder).sort().map((f) => [f, fs.statSync(path.join(folder, f)).mtimeMs]), before = files(), split = 'Put milk on my list and show my notes';
  await kept.phone['POST kept-seen'](ctxOf('x'), { body: { id: 'k1' } });
  assert.ok(await plan(split));
  assert.equal((await kept.match('forget that', ctxOf('forget that')))?.do, 'forgetLast');
  // sent on to the AI by a tap: not answered from the notes a second time
  const on = 'What do I know about the key and what is REM?';
  assert.ok(await kept.match(on, ctxOf(on))); await kept.phone['POST kept-ask'](ctxOf('x'), { body: { text: on } });
  assert.equal(await plan(on), null); assert.equal(await kept.match(on, ctxOf(on)), null);
  assert.deepEqual(files(), before);
});
test('notes are off, or the screen opens no tools: it says so in words', async () => {
  const r = await order('Show my notes and set a timer for five minutes', { folder: bare, appsFolder: bare });
  assert.equal(r.tool.lines[0].no, true); assert.deepEqual(r.also, ['timer.start']);
  assert.match((await alone('Show my list and set a timer for five minutes', { tools: false })).reply, /Opens on the glasses/);
});
test('what the model may pick from is short and has no double', () => {
  const all = deeds().map((d) => `${d.lang} ${d.say}`);
  assert.equal(new Set(all).size, all.length); assert.ok(all.length < PHRASES.reduce((n, p) => n + p.en.length + p.zh.length, 0) / 2);
});
