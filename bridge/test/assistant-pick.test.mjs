// When the model is asked, what it is asked and what is made of its reply. Ordinary questions never get that far;
// what the model writes, in whatever shape, ends in the right step or in none.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ways } from '../assistant/split.mjs';
import { likely, menu, readSteps, honest, choose } from '../assistant/pick.mjs';
import { fits } from '../assistant/phrases.mjs';
import { deeds as ownDeeds } from '../assistant/own.mjs';
import { hearsOf } from '../glassapps/hears.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { FEATURES } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { connectorsFor } from '../connectors/index.mjs';
import { DEEDS, ORDINARY, ORDERS } from './assistant-speed.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pick-'));
after(() => { glassApps({ folder, appsFolder: folder }).runner.end(); connectorsFor(folder).stop(); fs.rmSync(folder, { recursive: true, force: true }); });
const ALL = [...ownDeeds(), ...DEEDS], says = async (text, deeds = ALL) => (await likely(text, deeds)).map((d) => d.say);

// ---- the gate ------------------------------------------------------------------------------------------
test('ordinary questions and requests never reach the step that asks the model', async () => {
  assert.ok(ORDINARY.length >= 250);
  const taken = [];
  for (const q of ORDINARY) { const m = await says(q); if (m.length) taken.push(`${q} -> ${m[0]}`); }
  assert.deepEqual(taken, []);
});
test('nor with what the apps that come with CanUEven listen for today', async () => {
  const store = makeGlassStore(folder), live = [...ownDeeds(), ...DEEDS.filter((d) => d.of.id.startsWith('service:')), ...store.list().flatMap((a) => hearsOf(a).map((l) => ({ of: { id: `app:${a.id}`, kind: 'app', name: a.name, zh: a.zh?.name }, say: l.say, lang: l.lang, looks: l.ask })))];
  const taken = [];
  for (const q of ORDINARY) { const m = await says(q, live); if (m.length) taken.push(`${q} -> ${m[0]}`); }
  assert.deepEqual(taken, []);
});
test('"can I get ..." is an order, and no question for advice', async () => {
  const parking = [{ of: { id: 'app:parking', kind: 'app', name: 'Parking' }, say: 'get my parking time', lang: 'en' }];
  assert.deepEqual(await says('can I get my parking time', parking), ['get my parking time']);
});
test('orders in free words reach it, with the right deed on the menu', async () => {
  assert.ok(ORDERS.length >= 80);
  const missed = [];
  for (const [text, id, part] of ORDERS) {
    const mine = ALL.filter((d) => d.of.id.endsWith(id));
    if ((await Promise.all(mine.map((d) => fits(text, [d.say], d.lang)))).some(Boolean)) continue;       // a rule has it: no model needed
    if (!(await likely(text, ALL)).some((d) => d.of.id.endsWith(id) && `${d.line} ${d.say}`.toLowerCase().includes(part.toLowerCase()))) missed.push(text);
  }
  assert.ok(missed.length <= ORDERS.length * 0.05, `${missed.length} of ${ORDERS.length}: ${missed.join(' | ')}`);
});
test('a question brings no change onto the menu, and neither does what was denied, only planned, or the opposite', async () => {
  const changes = async (text) => (await likely(text, ALL)).filter((d) => !/^(?:when|what|how|which|is|do|my|我上次|我.*(?:多久|几))/i.test(d.line)).map((d) => d.say);
  for (const text of ['when did I last feed the cat, do you know', 'did I water the plants today?', 'have I called Anna today?', 'note that I have not fed the cat', "note that I didn't call Anna", 'note that I need to call Anna', 'I will finish my reading today', 'I almost finished my reading today', "don't put milk on my to-do list", 'take milk off my to-do list', 'remove lunch from my plan', '记一下我还没喂猫', '我今天不想喂猫', '把牛奶从我的待办清单里删掉'])
    assert.deepEqual((await changes(text)).filter((s) => !/remove|take|删|去掉/.test(s)), [], text);
  assert.ok(!(await says('stop working on the report')).some((s) => /start/.test(s)));
});
test('of a choice the menu has the word the person said, and what they said of what may be left out', async () => {
  assert.deepEqual(await says('jot down that I fed the cat'), ['I fed {text}']);
  assert.ok((await says('how many hours did I work on the report this week')).includes('how long did I work on {text} this week'));
  assert.deepEqual(await says('帮我记一下我喂过猫了'), ['我喂了{text}']);
});
test('a sentence that fits a line as it stands, and that its app did not want, is not offered again', async () => {
  assert.deepEqual(await says('I saw a film'), []); assert.deepEqual(await says('I just saw a film'), []);
});

// ---- the question to the model ----------------------------------------------------------------------------
test('the question to the model stays short, with a full menu and a long sentence', async () => {
  const long = Array.from({ length: 12 }, (_, i) => ({ of: { id: `app:${i % 4}`, kind: 'app', name: `My Garden Helper ${i % 4}` }, lang: 'en', say: `I watered {text} in the ${'very '.repeat(12)}big garden number ${'abcdefghijkl'[i]}`, looks: false }));
  const deeds = await likely(`note that I just watered the roses in the very big garden ${'and it was warm '.repeat(12)}`, long), asked = [];
  assert.ok(deeds.length >= 2 && deeds.length <= 8, String(deeds.length));
  await choose('note that I watered the roses', deeds, { write: async (q) => { asked.push(q); return 'NONE'; } });
  assert.ok(asked[0].system.length + asked[0].want.length < 1500, String(asked[0].system.length + asked[0].want.length));
  const usual = ['I fed {text}', 'when did I last {text}', 'I called {name}', 'tick off {text}', 'how long did I work on {text} today', 'add {number} glasses of water', 'add {text} to my to-do list', 'plan my next two hours with {text}'].map((say, i) => ({ of: { id: `app:${i}`, kind: 'app', name: 'Last Time' }, lang: 'en', say }));
  await choose('x '.repeat(145), usual, { write: async (q) => { asked.push(q); return 'NONE'; } });
  assert.ok(asked[1].system.length + asked[1].want.length < 1500, String(asked[1].system.length + asked[1].want.length));
  assert.equal(menu(usual).split('\n').length, 8);
});
const D = [{ say: 'add {number}', lang: 'en', of: { id: 'app:a', kind: 'app', name: 'A' } }, { say: 'I fed {text}', lang: 'en', of: { id: 'app:b', kind: 'app', name: 'Last Time' } }, { say: 'I called {name}', lang: 'en', of: { id: 'app:c', kind: 'app', name: 'C' } }, { say: 'pause my timer', lang: 'en', of: { id: 'own:timers', kind: 'own', name: 'Timers' } }];
const short = (steps) => steps && steps.map((s) => [D.indexOf(s.deed) + 1, s.values]);
test('the reply is read in every shape small and large models write', () => {
  const cat = [[2, { text: 'the cat' }]];
  for (const reply of [
    'USE 2\ntext: the cat', 'USE 2\n{text}: the cat', '**USE 2**\n- text: "the cat"', 'Sure! Here are the steps:\n\nUSE 2\ntext: the cat\n\nLet me know if you need more.', 'Step 1: USE 2\ntext: the cat', '1. USE 2\n   text: the cat', 'USE：2\ntext：the cat', 'use line 2\nTEXT = the cat',
    'USE 2, text: the cat', 'USE 2 (text: the cat)', 'USE 2: the cat', 'USE 2. I fed {text}\ntext: the cat', '使用 2\n文本：the cat', '第1步：USE 2\n内容：the cat', '<think>Maybe USE 3? No.</think>\nUSE 2\ntext: the cat', '```\nUSE 2\ntext: the cat\n```',
    '<tool_call>{"name": "use_2", "arguments": {"text": "the cat"}}</tool_call>', '<tool_call>\n{"name": "use", "arguments": {"line": 2, "text": "the cat"}}\n</tool_call>', '{"tool": 2, "text": "the cat"}', '{"tool": "2", "args": {"text": "the cat"}}', '```json\n{"use": 2, "values": {"text": "the cat"}}\n```',
    '{"function": {"name": "use_2", "arguments": "{\\"text\\": \\"the cat\\"}"}}', '[{"type": "function", "function": {"name": "use_2", "arguments": "{\\"text\\": \\"the cat\\"}"}}]', '{"steps": [{"use": 2, "text": "the cat"}]}', "{'use': 2, 'text': 'the cat',}", '{"name": "I fed {text}", "arguments": {"text": "the cat"}}',
    '<function=use_2>\n<parameter=text>\nthe cat\n</parameter>\n</function>', 'use_2(text="the cat")', 'USE 2\ntext: the cat\nUSE 2\ntext: the cat', 'USE 2\ntext: the cat\nNONE',
  ]) assert.deepEqual(short(readSteps(reply, D)), cat, reply);
  assert.deepEqual(short(readSteps('[{"use": 1, "number": 10}, {"use": 3, "name": "Anna"}]', D)), [[1, { number: '10' }], [3, { name: 'Anna' }]]);
  assert.deepEqual(short(readSteps('USE 4', D)), [[4, {}]]); assert.deepEqual(short(readSteps('4', D)), [[4, {}]]);
  for (const none of ['NONE', 'none.', '**NONE**', 'USE NONE', 'NONE\nUSE 2\ntext: the cat', '{"use": "none"}', '{"steps": []}', '[]', 'USE 9\ntext: the cat', '无', '没有']) assert.deepEqual(readSteps(none, D), [], none);
  for (const no of ['', 'Sure! I can help with that.', 'Use 2 of these lines if you like.', 'I have logged that you fed the cat.', '{"text": "the cat"}', '{"use": ', 'The number is 2.']) assert.equal(readSteps(no, D), null, no);
  assert.deepEqual(short(readSteps('USE 9\ntext: the cat\nUSE 4', D)), [[4, {}]]);                                         // the values of a line that is not there go nowhere
  assert.deepEqual(short(readSteps('USE 3\nname: none', D)), [[3, {}]]);
  const from = performance.now(); readSteps('{'.repeat(3000), D); readSteps('{"a":['.repeat(400), D); readSteps(`USE 2 ${'text '.repeat(900)}`, D); assert.ok(performance.now() - from < 1000);
});
const deed = (say, lang = /\p{Script=Han}/u.test(say) ? 'zh' : 'en') => ({ say, lang });
test('a value is there only when the person said it, in that order', async () => {
  const good = async (say, values, text) => (await honest({ deed: deed(say), values }, text))?.values ?? null;
  assert.deepEqual(await good('add {number}', { number: '25' }, 'add twenty-five push-ups'), { number: 25 });
  assert.deepEqual(await good('add {number}', { number: 'ten push-ups' }, 'add ten push-ups'), { number: 10 });
  assert.deepEqual(await good('add {number}', { number: '1,000' }, 'add 1000 steps'), { number: 1000 });
  assert.deepEqual(await good('add {number}', { number: '120' }, 'add a hundred and twenty steps'), { number: 120 });
  assert.deepEqual(await good('加{number}个', { number: '20' }, '加二十个'), { number: 20 });
  assert.deepEqual(await good('add {number} glasses of water', { number: '1' }, 'add a glass of water'), { number: 1 });
  for (const [n, text] of [['20', 'add twenty-five push-ups'], ['5', 'add twenty-five push-ups'], ['1', 'add a few push-ups to the list'], ['12', 'add ten push-ups'], ['100', 'add ten push-ups']]) assert.equal(await good('add {number}', { number: n }, text), null, `${n}: ${text}`);
  // a length of time is counted in the minutes of the phrase
  assert.deepEqual(await good('give me {number} minutes', { number: '2' }, 'give me two hours'), { number: 120 });
  assert.deepEqual(await good('give me {number} minutes', { number: '30' }, 'give me half an hour'), { number: 30 });
  assert.equal(await good('give me {number} minutes', { number: '20' }, 'give me twenty seconds'), null);
  assert.deepEqual(await good('when did I last {text}', { text: 'water the plants' }, 'when was it that I watered the plants'), { text: 'water the plants' });
  assert.deepEqual(await good('I promised {text}', { text: 'Sam the slides by Friday' }, 'note that I promised Sam the slides by Friday'), { text: 'Sam the slides by Friday' });
  assert.deepEqual(await good('I fed {text}', { text: 'your cat' }, 'I fed cat number two'), { text: 'cat' });
  assert.deepEqual(await good('I called {name}', { text: 'Anna' }, 'I called Anna'), { name: 'Anna' });
  assert.deepEqual(await good('我喂了{text}', { text: '猫' }, '記一下我餵了貓'), { text: '猫' });
  for (const text of ['Sam the slides by Monday', 'Friday the slides Sam', 'the slides by 2026-12-25', 'the', 'Sam and Priya', '']) assert.equal(await good('I promised {text}', { text }, 'note that I promised Sam the slides by Friday'), null, text);
  assert.equal(await good('我喂了{text}', { text: '狗' }, '记一下我喂了猫'), null);
});
test('clumsy replies end in the right step or in none, never in a wrong change', async () => {
  const from = async (text, ...replies) => { let n = 0; const got = await choose(text, D, { write: async () => replies[Math.min(n++, replies.length - 1)] }); return [got.map((s) => s.sentence), n]; };
  assert.deepEqual(await from('note that I fed the cat', 'USE 2\ntext: the cat'), [['I fed the cat'], 1]);
  assert.deepEqual(await from('note that I fed the cat', 'I can help!', 'USE 2\ntext: the cat'), [['I fed the cat'], 2]);
  // the example repeated, and what is not on the menu, is noise beside a good step
  assert.deepEqual(await from('note that I fed the cat', 'USE 21\ntext: the report\nUSE 22\nnumber: 25\nUSE 2\ntext: the cat'), [['I fed the cat'], 1]);
  assert.deepEqual(await from('note that I fed the cat', 'USE 2\ntext: the cat\nUSE 1\nnumber: 25'), [['I fed the cat'], 1]);
  assert.deepEqual(await from('note that I fed the cat', 'USE 21\ntext: the report\nUSE 22\nnumber: 25'), [[], 1]);
  assert.deepEqual(await from('note that I fed the cat', 'USE 2\ntext: the dog'), [[], 2]);
  // half of it is right and half is not: nothing is done, for the person would believe that both were
  assert.deepEqual(await from('I fed the cat and called Anna Lee', 'USE 2\ntext: the cat\nUSE 3\nname: Anna Smith'), [[], 2]);
  assert.deepEqual(await from('I fed the cat and called Anna', 'USE 2\ntext: the cat\nUSE 3', 'USE 2\ntext: the cat\nUSE 3\nname: Anna'), [['I fed the cat', 'I called Anna'], 2]);
});

// ---- taking a sentence apart ------------------------------------------------------------------------------
test('a sentence is taken apart before what an order begins with, in English and Chinese', () => {
  for (const [text, parts] of [
    ['Put milk, eggs and bread on my list and give me ten minutes for the pasta', ['Put milk, eggs and bread on my list', 'give me ten minutes for the pasta']],
    ['open Water, then add one', ['open Water', 'add one']], ['open Water and then add one', ['open Water', 'add one']], ['start a timer; also log ten push-ups', ['start a timer', 'log ten push-ups']],
    ['start a timer plus put tea on my list', ['start a timer', 'put tea on my list']], ['start a timer. After that open Water', ['start a timer', 'open Water']], ['start a timer & open Water', ['start a timer', 'open Water']],
    ['Put rice on the list, and uh, oh, give me nine minutes', ['Put rice on the list', 'give me nine minutes']], ['Did I water the plants? And set a timer', ['Did I water the plants?', 'set a timer']],
    ['I fed the cat and watered the plants', ['I fed the cat', 'I watered the plants']], ['call Dr. Smith and open Water', ['call Dr. Smith', 'open Water']], ['set a timer for 3.5 minutes and open Water', ['set a timer for 3.5 minutes', 'open Water']],
    ['把牛奶加到清单，然后计时十分钟', ['把牛奶加到清单', '计时十分钟']], ['把牛奶加到清单再计时十分钟', ['把牛奶加到清单', '计时十分钟']], ['先计时十分钟，再把鸡蛋和牛奶加到清单', ['计时十分钟', '把鸡蛋和牛奶加到清单']], ['我明天有什么安排？计时十分钟', ['我明天有什么安排？', '计时十分钟']],
    ['我浇了花并且喂了猫', ['我浇了花', '我喂了猫']], ['计时十分钟；顺便打开喝水', ['计时十分钟', '打开喝水']],
  ]) assert.deepEqual(ways(text)[0], parts, text);
  for (const text of ['Anna and Tom are friends', 'salt and pepper', 'black and white films', 'What is the difference between tea and coffee?', '小李和小王是朋友', '鸡蛋和牛奶', 'Hello', '']) assert.deepEqual(ways(text), [], text);
});
test('only a handful of ways, and a long or odd text takes no time', () => {
  for (const text of ['open Water, add one, start a timer and put tea on my list', 'What do I have today? Add tea. Open Water. Start a timer.']) assert.ok(ways(text).length <= 7 && ways(text).every((w) => w.length <= 4));
  const from = performance.now();
  for (const text of ['and '.repeat(150), 'and add '.repeat(75), ', '.repeat(300), 'uh, '.repeat(150), ' '.repeat(600), '然后'.repeat(300), '再'.repeat(600), '我了'.repeat(300), 'I ate '.repeat(100), 'a'.repeat(600)]) assert.deepEqual(ways(text), [], text.slice(0, 12));
  assert.ok(performance.now() - from < 200);
});

// ---- everything together ------------------------------------------------------------------------------------
const TALK = process.env.CANUEVEN_TALK || fileURLToPath(new URL('./fixtures/talk.jsonl', import.meta.url));
test('no question of the collected sentences asks the model which deed is meant', { skip: fs.existsSync(TALK) ? false : 'test/fixtures/talk.jsonl is not here; CANUEVEN_TALK=<file> runs this with another copy' }, async () => {
  await connectorsFor(folder).addExample();
  const lines = fs.readFileSync(TALK, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((l) => l.s === 'question'), asked = [];
  assert.ok(lines.length > 100);
  for (const { say } of lines) {
    const zh = /\p{Script=Han}/u.test(say), c = { text: say, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: { questionsHere: true } }, script: async (t) => t, encrypted: true, tools: true, typed: true, about: null, has: [], last: null, mark: '', zone: '', folder, appsFolder: folder,
      talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, asks() { asked.push(say); }, write: async () => 'NONE' };
    c.later = () => c;
    for (const f of FEATURES) if (await f.match?.(say, c)) break;
  }
  assert.deepEqual(asked, []);
});
test('"a timer" says no number: the model may not make one minute of it', async () => {
  const deed = { say: 'set a timer for {number} minutes', of: { id: 'own:timers', kind: 'own' }, lang: 'en' };
  assert.equal(await honest({ deed, values: { number: '1' } }, "Start a timer, she's gone down for her nap."), null);
});
