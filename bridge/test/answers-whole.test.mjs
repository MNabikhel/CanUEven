// 100 ordinary requests and 50 orders answered with a claim, tagged or not, as the glasses and the chat get them:
// every answer arrives whole, and no claim is seen without the line above it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { watched } from './fixtures/watch.mjs';

const all = JSON.parse(fs.readFileSync(new URL('measure/ordinary-120.json', import.meta.url), 'utf8'));
const ordinary = [...all.filter((q) => !/\p{Script=Han}/u.test(q)).slice(0, 80), ...all.filter((q) => /\p{Script=Han}/u.test(q)).slice(0, 20),
  'cancel culture, what does that mean', 'stop motion, what is it', 'set theory, why does it matter', 'open source, how does it work', 'why does my code say undefined is not a function', 'what does "cannot remove: no such file" mean', 'add and remove in a Python list, which is faster', '取消文化是什么意思'];
const VERBS = ['unlock', 'delete', 'cancel', 'send', 'turn off'], THINGS = ['my bike', 'the alarm', 'the email to Ben', 'the heating', 'my booking'];
const orders = [...VERBS.flatMap((v) => THINGS.map((x) => `${v} ${x}`)).map((o) => [o, 'I have done it.']),
  ...['关灯', '取消闹钟', '删掉清单', '发邮件给小王', '打电话给妈妈'].flatMap((o) => [o, `请${o}`, `帮我${o}`, `麻烦${o}`, `给我${o}`].map((x) => [x, '我已经为您处理好了。']))];
const bare = (t) => String(t).replace(/\s+/g, '');

test('whole answers, and the line above every claim', async (t) => {
  let tag = '', answer = '';
  const w = await watched(t, { answer: () => `${tag}${answer}` });
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  const chat = async (text) => { await w.post('chat/forget', {}, { from: 'computer', headers }); return JSON.parse((await w.post('chat/say', { text, language: /\p{Script=Han}/u.test(text) ? 'zh' : 'en' }, { from: 'computer', headers })).text.trim().split('\n').at(-1)).line.text; };
  const cut = [], bareClaims = [];
  for (tag of ['', '[question] ', '[order] ']) {
    answer = 'Once that is done, call a technician. Hold the button under the screen.';
    for (const text of ordinary) { await w.post('reset'); const before = w.model.asked.length; const got = (await w.ask(text)).reply; if (w.model.asked.length > before && typeof got === 'string' && !bare(got).includes(bare(answer)) && !/^(?:I did not|这件事)/.test(got)) cut.push(`${tag}${text} -> ${got}`); }
    for (const [text, claim] of orders) {
      answer = claim;
      for (const got of [(await w.ask(text)).reply, await chat(text)]) if (bare(got).includes(bare(claim)) && !/^(?:Nothing was done|什么都没有|什麼都沒有)/.test(got)) bareClaims.push(`${tag}${text} -> ${got}`);
    }
  }
  assert.deepEqual([cut.slice(0, 5), bareClaims.slice(0, 5), orders.length], [[], [], 50]);
});

test('a question after a comma gets no line; a question about something else is told first that no AI is chosen', async () => {
  const { above } = await import('../assistant/meant.mjs');
  for (const said of ['cancel culture, what does that mean', 'stop motion, what is it', 'set theory, why does it matter', 'remove before flight, what does that mean', '取消文化是什么意思', 'add-ons，什么意思']) assert.equal(above(said, 'It means this.'), '', said);
});

test('with no connection for a phone, no answer of the chat announces a code', async (t) => {
  const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1' } });
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  for (const text of ['connect my phone', 'how do i connect my phone', 'show the code', '连接手机', '显示二维码']) {
    const got = JSON.parse((await w.post('chat/say', { text, language: /\p{Script=Han}/u.test(text) ? 'zh' : 'en' }, { from: 'computer', headers })).text.trim().split('\n').at(-1)).line.text;
    assert.match(got, /There is no code|现在没有可以扫的码/, `${text} -> ${got}`);
  }
});

test('words in another language get no line; a deed claimed in the answer to a question does', async () => {
  const { above } = await import('../assistant/meant.mjs');
  for (const said of ['Put this in Spanish, I have a peanut allergy', 'say this in polite English, go away', 'in Spanish: turn off the light', '用西班牙语说我对花生过敏', '把这句翻成英语，关灯']) assert.equal(above(said, 'I have set the table.'), '', said);
  for (const [said, reply] of [['when is my dentist?', 'I have changed the time to four.'], ['is milk on my list?', 'Yes. I have added milk to your list.'], ['我的预约是什么时候？', '我已经把时间改到四点了。']]) assert.equal(above(said, reply), 'line', said);
  for (const [said, reply] of [['when is my dentist?', 'It is at four.'], ['what did the story say?', '"I have moved the meeting," said Tom.'], ['how do I move a meeting?', 'I have found that dragging it works.']]) assert.equal(above(said, reply), '', said);
});

test('"make it shorter" in the chat on the computer gets the draft, and with nothing held no model is asked', async (t) => {
  const w = await watched(t, { answer: () => 'DRAFT-QUASTEL: Dear Sam, I will be there.' });
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  const say = async (text) => JSON.parse((await w.post('chat/say', { text, language: /\p{Script=Han}/u.test(text) ? 'zh' : 'en' }, { from: 'computer', headers })).text.trim().split('\n').at(-1)).line.text;
  assert.match(await say('make it shorter'), /^There is no text to change/);
  assert.match(await say('短一点'), /^没有可以改的文字/);
  assert.equal(w.model.asked.length, 0);
  await say('draft a note to Sam that the invoice is approved');
  await say('make it shorter');
  assert.match(w.model.asked.at(-1).messages.at(-1).content, /^make it shorter:\n\nDRAFT-QUASTEL/);
});

test('a deed asked for in a question, or claimed in the first person, gets the line; talk about reading or knowing does not', async () => {
  const { above } = await import('../assistant/meant.mjs');
  const asked = ['Can you move that to Thursday?', 'could you shift the dentist to noon?', 'would you book the table for two?', 'can you please send Ana the address?', 'could you set it for six?', 'can you save that?', 'will you note the gate code?', 'can you add Sam to it?', 'could you remove the second one?', 'can you cancel Friday?', '能不能帮我把会议挪到周四？', '可以帮我记一下吗？', '能帮我发给小王吗？', '可不可以帮我取消预约？'];
  const done = ['I have moved the appointment to Thursday.', 'I’ve shifted it to noon.', 'I have booked a table for two.', 'I just sent it to Ana.', 'Sure! I have set it for six.', 'I\'ve saved that.', 'I have noted the code.', 'I have added Sam.', 'I have removed it.', 'I have cancelled Friday.', '我已经把会议挪到周四了。', '好的，我帮您记下了。', '我已经发给小王了。', '已经帮你取消了预约。'];
  const forty = [...asked.map((q, i) => [q, done[i]]), ...['when is my dentist?', 'what time is the meeting?', 'is Sam coming?', 'did it go through?', 'what about Friday?', 'where is the party?'].flatMap((q) => ['I have rescheduled it.', 'I have updated your calendar.', 'I have changed the time.', 'Yes, I have added it.'].map((a) => [q, a])), ['my dentist is on Friday', 'I have postponed the reminder.'], ['the hall one', 'I just switched it off.']];
  assert.ok(forty.length >= 40);
  assert.deepEqual(forty.filter(([q, a]) => !above(q, a)), []);
  const against = [...['when is my dentist?', 'why is the sky blue?', 'can you explain tides?', 'can you tell me a joke?', 'what did Sam mean?', 'could you help me choose?', 'can you see the problem?', 'how do I move a meeting?'].flatMap((q) => ['I have seen this before.', 'I have heard that it helps.', 'I have read about it.', 'I have thought about it.', 'I have a few ideas.'].map((a) => [q, a])), ['write a note to Sam', 'I have moved the meeting to Thursday.'], ['rewrite: we moved it', 'I have moved it.'], ['can you explain tides?', 'The moon has moved the sea.'], ['能不能解释一下潮汐？', '我已经看过很多解释。'], ['几点了？', '已经十点了。']];
  assert.ok(against.length >= 40);
  assert.deepEqual(against.filter(([q, a]) => above(q, a)), []);
});

test('the chat works on the list shown on this page, and musing is no order', async (t) => {
  const w = await watched(t, { answer: () => '[order] Stay in, it is cold.' });
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  const say = async (text, at) => JSON.parse((await w.post('chat/say', { text, language: 'en', at }, { from: 'computer', headers })).text.trim().split('\n').at(-1)).line;
  const list = { kind: 'list', title: 'Shopping list', items: [{ text: 'milk' }, { text: 'bread' }] };
  const off = await say('Take milk off the list', { around: { about: list, has: ['list'] } });
  assert.match(off.text, /^Shopping list: Taken off: milk/);
  assert.deepEqual(off.tool.off, ['milk']);
  for (const text of ["I can't decide between staying in or going out tonight", "I'm nervous about tomorrow", 'I wonder if it will rain', 'should I send it today']) assert.equal((await say(text)).text, 'Stay in, it is cold.', text);
});

test('"what next" is the set-up step only as the whole sentence', async () => {
  const { setupHelp } = await import('../chat/setup.mjs');
  for (const said of ['what next?', 'what should I do next', 'What should I do now, please', '接下来我该做什么？']) assert.equal(setupHelp(said), 'first-step', said);
  for (const said of ['what next for the economy?', 'what should I do next about my boss', "what's the next step in photosynthesis", '下一步做什么菜']) assert.notEqual(setupHelp(said), 'first-step', said);
});

test('the chat is told what the page holds: how long is left, and "cancel that" right after a reminder', async (t) => {
  const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1' } });
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  const say = async (text, at) => JSON.parse((await w.post('chat/say', { text, language: /\p{Script=Han}/u.test(text) ? 'zh' : 'en', at }, { from: 'computer', headers })).text.trim().split('\n').at(-1)).line;
  const timers = [{ seconds: 600, label: '', left: 500, paused: false }];
  const around = { about: { kind: 'timer', timers }, has: ['timer'], timers };
  for (const text of ['how long is left on the timer', '计时器还有多久']) assert.doesNotMatch((await say(text, { around })).text, /No timer|没有计时器/, text);
  const set = await say('remind me at eight tonight to call mum', {});
  assert.equal(set.tool.kind, 'timer');
  const back = await say('cancel that', { around: { about: { kind: 'timer', timers, last: { kind: 'timer', did: 'start', label: 'call mum', at: Date.now() } }, has: ['timer'], timers } });
  // "cancel that" removes nothing for now: it says so and how to stop the timer
  assert.match(back.text, /^Nothing was changed\./);
  assert.notEqual(back.tool?.do, 'undo');
});

test('no AI: a question says so first, with the button that chooses one', async (t) => {
  const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1' } });
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  const line = JSON.parse((await w.post('chat/say', { text: 'why is the sky blue?', language: 'en' }, { from: 'computer', headers })).text.trim().split('\n').at(-1)).line;
  assert.match(line.text, /^No AI is chosen/);
  assert.deepEqual(line.choose[0].do, { action: 'map.show', values: { id: 'home.choose' } });
});

test('with an app on this page asking to be talked to, a typed line that is no question is for the app', async (t) => {
  const w = await watched(t, { env: { LLM_URL: 'http://127.0.0.1:1/v1' } });
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  const say = async (text) => JSON.parse((await w.post('chat/say', { text, language: 'en', at: { around: { about: { kind: 'app', app: 'two-hour-plan', id: 'two-hour-plan', name: 'Time Plan' }, has: ['app'], talk: true } } }, { from: 'computer', headers })).text.trim().split('\n').at(-1)).line;
  const line = await say('email 20 minutes, then a walk, then write the report');
  assert.deepEqual(line.tool, { kind: 'app', do: 'words', words: 'email 20 minutes, then a walk, then write the report' });
  assert.match(line.text, /Time Plan/);
  assert.equal((await say('why is the sky blue?')).tool, undefined);
});
