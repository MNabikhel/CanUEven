// What a person means, when no rule is sure (assistant/form.mjs): the form that a model fills in is made up here, also
// a lying one. Code must never do what was not said, and every sentence it writes for the rules must be taken by them.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { ACTIONS, readForm, checkForm, fillForm, worthAsking } from '../assistant/form.mjs';
import * as assistant from '../assistant/index.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'form-'));
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'k1', at: Date.now(), kind: 'said', text: 'Berlin 柏林 is in May' }] }));
const ctxOf = (text, more = {}) => {
  const zh = /\p{Script=Han}/u.test(text), c = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', languages: ['en', 'zh'], builder: { questionsHere: true } }, script: async (t) => t, encrypted: true, tools: true, typed: true, about: null, mark: '', zone: '', folder, appsFolder: folder,
    talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, model: () => 'm', maker: { names: () => [], answering: () => false, passed() {}, current: () => ({}), jobs: () => [], job: () => null },
    write: async () => 'NONE', has: ['timer', 'list'], ...more };    // the page has a timer and a list
  c.later = () => c; return c;
};
after(() => { glassApps(ctxOf('x')).runner.end(); connectorsFor(folder).stop(); fs.rmSync(folder, { recursive: true, force: true }); });

/** One entry: ['timer', { time: 'five minutes' }]. */
const entry = ([does, gaps = {}]) => ({ do: does, time: '', name: '', text: '', items: [], ...gaps });
const check = (text, ...entries) => checkForm(entries.map(entry), text);
const canons = (r) => (r.orders ?? []).map((o) => o.canon);
/** Nothing is run, and nothing is offered to run. */
async function refused(cases) {
  for (const [text, ...entries] of cases) {
    const r = await check(text, ...entries);
    assert.equal(r.do, 'unclear', `${text}: ${r.do} ${canons(r)}`);
    assert.deepEqual(r.orders, [], text);
  }
}
async function runs(cases) {
  for (const [text, want, ...entries] of cases) {
    const r = await check(text, ...entries);
    assert.equal(r.do, 'run', `${text}: ${r.do} ${r.why ?? ''}`);
    assert.deepEqual(canons(r), want, text);
  }
}
const stop = ['timer_stop'], off = (...items) => ['list_off', { items }], add = (...items) => ['list_add', { items }];
const timer = (time, name = '') => ['timer', { time, name }], remind = (time, text) => ['reminder', { time, text }];

test('a reply that is no form is none', () => {
  for (const reply of ['', null, 'I set a timer for you.', '{"orders":[', '{"orders":[{"do":"timer",}]}', '{}', '{"orders":[]}', '{"orders":"timer"}', '{"orders":[null]}', '{"orders":[{"do":"format_disk"}]}',
    '{"orders":[{"do":"ask"},{"do":"erase"}]}', JSON.stringify({ orders: Array(5).fill({ do: 'ask' }) })]) assert.equal(readForm(reply), null, String(reply));
  assert.equal(readForm('{"orders":[{"do":"timer"}]}', ACTIONS.filter((a) => a.of !== 'own:timers')), null, 'switched off');
  assert.deepEqual(readForm('<think>{"do":"undo"}</think>\nHere: {"orders":[{"do":"list_add","items":"milk."}]} '), [entry(['list_add', { items: ['milk'] }])]);
});
test('no form when the model cannot be reached', async () => {
  assert.equal(await fillForm('x', { write: async () => { throw new Error('down'); } }, () => true), null);
});
test('worth asking: orders yes, plain questions no', async () => {
  for (const t of ['um set one for seven minutes, the rice', 'got the bin bags', 'the pizza is in, shout when twenty minutes are up', '过十分钟叫我收衣服', '牛奶买了']) assert.equal(await worthAsking(t), true, t);
  for (const t of ['why is the sky blue?', 'who was Marie Curie?', 'how do I boil an egg', 'write me a poem about the autumn sea and the wind', '为什么天是蓝的？', '法国的首都是哪里？']) assert.equal(await worthAsking(t), false, t);
});

test('what is spoken against is not done', async () => {
  await refused([
    ["don't cancel the timer", stop], ['do not stop the egg timer', ['timer_stop', { name: 'egg' }]], ['never cancel my timers', stop], ['别取消计时', stop],
    ["don't set a timer for ten minutes", timer('ten minutes')], ["don't remind me to call Bob", remind('', 'call Bob')], ['remind me in ten minutes not to call Bob', remind('ten minutes', 'call Bob')],
    ["don't add milk to the list", add('milk')], ['add milk but not eggs', add('milk', 'eggs')],
    ['I did not buy the milk', off('milk')], ["I haven't got the milk", off('milk')], ['we have no milk', off('milk')], ["we don't have any eggs", off('eggs')], ['我没买牛奶', off('牛奶')], ['牛奶还没买', off('牛奶')],
    ['牛奶用完了', off('牛奶')], ['I need to get milk, don\'t forget', off('milk')], ['I have to buy bread', off('bread')],
    ['she said cancel the timer but I want it', stop], ['cancel the pasta timer not the egg timer', ['timer_stop', { name: 'egg' }]],
  ]);
});
test('a harmless sentence takes nothing away', async () => {
  await refused([
    ['I have had enough of this', stop], ['pause the music', ['timer_pause']], ['stop the music', stop], ['that was a lovely evening', ['undo']], ['take that back', ['undo']], ['time my run', ['stopwatch']],
    // the name that was said is not left out, and another timer taken
    ['cancel the pasta timer', stop], ['pause the kitchen timer', ['timer_pause']], ['cancel the five minute timer', stop], ['取消煮面的计时', stop],
  ]);
  await runs([
    ["that's all, stop the timer", ['cancel the timer'], stop], ['cancel them all', ['cancel all timers'], stop], ['stop everything', ['cancel all timers'], stop], ['停止所有计时', ['取消所有计时'], stop],
    ['never mind the egg one, kill it', ['cancel the egg timer'], ['timer_stop', { name: 'egg' }]], ['煮面计时不用了', ['取消煮面计时'], ['timer_stop', { name: '煮面' }]],
    ["I don't need the bread anymore", ['remove bread from my list'], off('bread')], ['不要牛奶了', ['从清单删掉牛奶'], off('牛奶')], ['got the bin bags', ['cross bin bags off my list'], off('bin bags')],
    ["the gate code is 4471, don't let me forget", ['remember that the gate code is 4471'], ['note', { text: 'the gate code is 4471' }]],
    ['别忘了十分钟后叫我关火', ['10分钟后提醒我关火'], remind('十分钟后', '关火')], ['no, set a timer for five minutes', ['set a timer for 5 minutes'], timer('five minutes')],
  ]);
});
test('a part of a time is not the time', async () => {
  await refused([
    ['set a timer for twenty five minutes', timer('five minutes')], ['set a timer for a hundred and five seconds', timer('five seconds')], ['set a timer for one hour and five minutes', timer('one hour')],
    ['二十五分钟后叫我', remind('五分钟后', '叫我')], ['定一个一小时五分钟的计时', timer('五分钟')],
    ['remind me at twenty five past six to leave', remind('five past six', 'leave')], ['remind me at half past six to leave', remind('six', 'leave')], ['remind me at 6:30 to leave', remind('6', 'leave')],
    ['remind me at six pm to leave', remind('at six', 'leave')], ['remind me tomorrow at six to leave', remind('at six', 'leave')], ['remind me in six minutes to leave', remind('six', 'leave')],
    ['晚上八点提醒我吃药', remind('八点', '吃药')], ['八点半提醒我吃药', remind('八点', '吃药')],
  ]);
  await runs([
    ['ten, um, minutes for the rice', ['set a timer for 10 minutes for rice'], timer('ten minutes', 'rice')], ['晚上八点提醒我吃药', ['晚上八点提醒我吃药'], remind('晚上八点', '吃药')],
    ['remind me at six to buy the morning paper', ['remind me at six to buy the morning paper'], remind('at six', 'buy the morning paper')],
  ]);
});
test('values that were not said, or changed places', async () => {
  await refused([['set a timer for the rice', timer('ten minutes', 'rice')], ['add milk to the list', add('champagne')], ['cancel the pasta timer', ['timer_stop', { name: 'egg' }]]]);
  const said = 'five minutes for the eggs and ten minutes for the pasta';
  assert.equal((await check(said, timer('five minutes', 'eggs'), timer('ten minutes', 'pasta'))).do, 'run');
  assert.equal((await check(said, timer('five minutes', 'pasta'), timer('ten minutes', 'eggs'))).do, 'confirm');
  // "5" is not held by the "15" of the note
  assert.equal((await check('15 people are coming and set a timer for 5 minutes, table 5', ['note', { text: '15 people are coming' }])).do, 'confirm');
});
test('adding and taking off time, and the day of the calendar, come from the sentence', async () => {
  await runs([
    ["add five minutes to the timer, I'm off", ['add 5 minutes to the timer'], ['timer_add', { time: 'five minutes' }]],
    ['take five minutes off the timer', ['take 5 minutes off the timer'], ['timer_add', { time: 'five minutes' }]],
    ["what's on the day after tomorrow", ["what's on my calendar the day after tomorrow"], ['calendar']],
    ['what have I got on tomorrow', ["what's on my calendar tomorrow"], ['calendar']],
  ]);
});

/** As index.mjs looks at what the rules made of the plain words. */
function fitting(hit, kind) {
  if (!hit) return false;
  if (kind === 'any') return true;
  if (kind === 'wide') return ['brief', 'kept'].includes(hit.feature.name);
  let { feature, asked } = hit;
  while (asked?.feature) ({ feature, asked } = asked);
  const tool = asked?.tool ?? asked, [want, does] = kind.split(':');
  if (want === 'timer' || want === 'list') return tool?.kind === want && does.split('|').includes(tool.do);
  return feature.name === want && (!does || asked.do === does);
}
test('every plain sentence that is written is taken by the rules', async () => {
  const forms = [
    ['seven minutes for the rice', timer('seven minutes', 'rice')], ['an hour and five minutes', timer('an hour and five minutes')], ['十分钟煮面', timer('十分钟', '煮面')], ['一小时五分钟', timer('一小时五分钟')],
    ['remind me to ring the vet', remind('', 'ring the vet')], ['remind me in ten minutes to stir', remind('in ten minutes', 'stir')], ['remind me at half five to ring', remind('at half five', 'ring')], ['过十分钟叫我收衣服', remind('过十分钟', '收衣服')], ['晚上八点叫我吃药', remind('晚上八点', '吃药')],
    ['cancel the timer', stop], ['取消计时', stop], ['cancel the egg timer', ['timer_stop', { name: 'egg' }]], ['取消煮面计时', ['timer_stop', { name: '煮面' }]], ['cancel all timers', stop], ['取消所有计时', stop],
    ['pause it', ['timer_pause']], ['暂停计时', ['timer_pause']], ['pause the egg one', ['timer_pause', { name: 'egg' }]], ['resume it', ['timer_resume']], ['煮面继续', ['timer_resume', { name: '煮面' }]],
    ['how long on the egg', ['timer_left', { name: 'egg' }]], ['煮面还要多久', ['timer_left', { name: '煮面' }]], ['timers?', ['timer_left']], ['计时', ['timer_left']],
    ['five more minutes', ['timer_add', { time: 'five more minutes' }]], ['加五分钟', ['timer_add', { time: '五分钟' }]], ['煮面少一分钟', ['timer_add', { time: '一分钟', name: '煮面' }]], ['give the egg five more minutes', ['timer_add', { time: 'five more minutes', name: 'egg' }]],
    ['milk and eggs', add('milk', 'eggs')], ['牛奶和鸡蛋', add('牛奶', '鸡蛋')], ['got the milk', off('milk')], ['remove the milk', off('milk')], ['牛奶买了', off('牛奶')], ['删掉牛奶', off('牛奶')], ['my list', ['list_show']], ['清单', ['list_show']],
    ['the gate code is 4471', ['note', { text: 'the gate code is 4471' }]], ['门牌号是12', ['note', { text: '门牌号是12' }]], ['Berlin', ['note_find', { text: 'Berlin' }]], ['柏林', ['note_find', { text: '柏林' }]], ['notes', ['note_find']], ['笔记', ['note_find']],
    ['ring mum', ['todo_add', { text: 'ring mum' }]], ['交房租', ['todo_add', { text: '交房租' }]], ['to-dos', ['todo_show']], ['待办', ['todo_show']], ['meetings tomorrow', ['calendar']], ['明天的会', ['calendar']], ['next meeting', ['calendar']], ['会议', ['calendar']],
    ['captions on', ['captions_on']], ['打开字幕吧', ['captions_on']], ['captions off', ['captions_off']], ['字幕关了', ['captions_off']], ['Spanish please', ['translate', { text: 'Spanish' }]], ['法语', ['translate', { text: '法语' }]], ['interpret', ['translate']], ['翻译一下', ['translate']],
  ];
  for (const [text, e] of forms) {
    const r = await check(text, e);
    assert.ok(r.orders?.length === 1 && r.do !== 'unclear', `${text}: ${r.do} ${r.why ?? ''}`);
    const [{ canon, kind }] = r.orders, c = ctxOf(canon);
    const hit = await featureFor(canon, c, FEATURES.filter((f) => !['assistant', 'photo', 'hears'].includes(f.name)));
    assert.ok(fitting(hit, kind), `${text} -> ${canon}: ${hit?.feature.name} ${JSON.stringify(hit?.asked?.tool ?? hit?.asked?.do)}`);
    // the name is the one that was said, and none is made up
    const name = hit.asked?.name;
    if (name) assert.ok(canon.includes(name) && !/计时|^timer$/.test(name), `${canon}: ${name}`);
  }
});
test('through the assistant: a lying form changes nothing, a true one is run', async () => {
  const late = async (text, orders) => assistant.planLate(text, ctxOf(text, { write: async () => JSON.stringify({ orders }) }));
  assert.deepEqual(await late("please don't cancel the timer now then", [{ do: 'timer_stop' }]), { text: "please don't cancel the timer now then", unsure: true });
  const p = await late('the pizza is in, shout when twenty minutes are up', [{ do: 'timer', time: 'twenty minutes', name: 'pizza' }]);
  assert.equal((await assistant.run(p, ctxOf('x'))).tool.seconds, 1200);
  const found = await late('dig out my note on Berlin', [{ do: 'note_find', text: 'Berlin' }]);
  assert.ok(found.direct, 'only the notes have it: they show it');
});

test('the first sign is the kind of order, as soon as the model has written it', async () => {
  const { sign } = await import('../assistant/form.mjs');
  assert.equal(sign('{"orders":[{"do":"timer","ti', false), 'Timer…');
  assert.equal(sign('{"orders":[{"do": "reminder"', true), '提醒…');
  for (const s of ['{"orders":[{"do":"ask"', '{"orders":[{"do":"other"', '{"orders":[{"d', '']) assert.equal(sign(s, false), '');
});

test('a yes is offered only when the sentence it says does every order that was asked about', async () => {
  const late = async (text, orders) => assistant.planLate(text, ctxOf(text, { write: async () => JSON.stringify({ orders }) }));
  // a reminder with no time is asked "When?", and that took the whole sentence: the milk was agreed to and not added
  const text = 'table 12, ring the vet for me some time, and five more things, milk on the list';
  const p = await late(text, [{ do: 'reminder', text: 'ring the vet' }, { do: 'list_add', items: ['milk'] }]);
  assert.deepEqual(p, { text, unsure: true });
  // two timers that changed places are said as one sentence that the timers take whole: still offered
  const two = await late('table 3 wants it: five minutes is what the eggs need, ten minutes the pasta', [{ do: 'timer', time: 'five minutes', name: 'pasta' }, { do: 'timer', time: 'ten minutes', name: 'eggs' }]);
  assert.equal(two.confirm?.length, 2, JSON.stringify(two));
});
test('what a yes would do is in the question, also for a reminder with no time', async () => {
  const r = await check('nudge me to call Bob and get the rice going', remind('', 'call Bob'), ['timer', { name: 'rice' }]);
  assert.equal(r.orders[0].line, 'Reminder, call Bob');
});
test('a question whether something was done changes nothing, whatever the form says', async () => {
  for (const [text, ...e] of [['did i feed the cat', ['note', { text: 'feed the cat' }]], ['Did I lock the back door?', ['note', { text: 'lock the back door' }]], ['have I got milk on the list?', add('milk')],
    ['did you cancel the timer', stop], ['was it 12 litres?', ['note', { text: '12 litres' }]], ['我喂猫了吗？', ['note', { text: '喂猫' }]]]) assert.deepEqual(await check(text, ...e), { do: 'ask' }, text);
  await runs([['帮我记下门牌号是12好吗', ['记住门牌号是12'], ['note', { text: '门牌号是12' }]]]);
});
test('a Chinese question ends with a Chinese question mark', async () => {
  const r = await assistant.run({ text: '十二号桌', confirm: [{ canon: '计时5分钟', line: '计时，5:00' }] }, ctxOf('十二号桌'));
  assert.equal(r.tool.line, '计时，5:00？');
});
test('a double tap on the question leaves "Nothing was done." on the display', async () => {
  const { makeTools } = await import('../glasses/index.js');
  const shown = [];
  const tools = makeTools({ draw: (t) => shown.push(t), home: () => shown.push('(first screen)'), ask: () => shown.push('(asked)') });
  tools.take({ kind: 'askback', line: 'Timer, 5:00?', say: 'set a timer for 5 minutes', lang: 'en' });
  assert.equal(tools.close(), true);
  assert.equal(shown.at(-1), 'Nothing was done.');
  assert.equal(tools.open, '');
});

test('the part of a sentence that did not pass is told with the question, not dropped without a word', async () => {
  const text = 'pop milk on the list and get the rice going';
  const entry = (o) => ({ time: '', name: '', text: '', items: [], ...o });
  const got = await checkForm([entry({ do: 'list_add', items: ['milk'] }), entry({ do: 'timer', name: 'rice' })], text);
  assert.equal(got.do, 'unclear');
  assert.equal(got.missed, 'rice');
});

test('a look-up that does not pass gets an ordinary answer, not "nothing was done"', async () => {
  const { onlyLooks } = await import('../assistant/form.mjs');
  assert.equal(onlyLooks([{ do: 'note_find' }, { do: 'ask' }]), true);
  assert.equal(onlyLooks([{ do: 'note_find' }, { do: 'note' }]), false);
});

test('captions are stopped only for words that are about them', async () => {
  const off = (text) => checkForm([{ do: 'captions_off', time: '', name: '', text: '', items: [] }], text);
  assert.equal((await off("keep the screen off, I'm up the ladder")).do, 'unclear');
  assert.equal((await off('you can stop listening now')).do, 'run');
});

test('no name carries a correction or a second order', async () => {
  const got = await checkForm([{ do: 'timer', time: 'ten minutes', name: 'eggs and set the oven', text: '', items: [] }], 'ten minutes for eggs and set the oven');
  assert.equal(got.do, 'unclear');
});

test('a question with two halves changes nothing, and a corrected number is not guessed', async () => {
  const e = (o) => ({ time: '', name: '', text: '', items: [], ...o });
  assert.equal((await checkForm([e({ do: 'list_add', items: ['milk'] }), e({ do: 'timer', time: 'ten minutes' })], 'Should I add milk to my list and set a timer for ten minutes?')).do, 'ask');
  const got = await checkForm([e({ do: 'timer', time: 'ten minutes' })], 'Set a timer for ten minutes, sorry, I mean five');
  assert.equal(got.do, 'unclear');
  assert.equal(got.orders.length, 0);
});

test('every reply of the form path is words, also when nothing was understood', async () => {
  const { run } = await import('../assistant/index.mjs');
  for (const zh of [false, true]) for (const plan of [{ unsure: true }, { unclear: true }, { cannot: 'x' }, { silent: true }]) {
    const got = await run(plan, { zh, tools: true, script: async (t) => t });
    assert.equal(typeof got.reply, 'string', JSON.stringify(plan));
  }
});

test('a feature that only asks "would another take this?" never sends the form', async () => {
  const { planLate } = await import('../assistant/index.mjs');
  let asked = 0;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'form-try-'));
  const ctx = { text: 'delete it', folder, appsFolder: folder, trying: true, tools: true, cfg: { provider: { cloud: true, name: 'x' } }, apps: () => 0, has: [], features: [], script: async (t) => t, write: async () => { asked += 1; return '{"orders":[{"do":"ask"}]}'; } };
  await planLate('delete it', ctx).catch(() => null);
  assert.equal(asked, 0);
});
