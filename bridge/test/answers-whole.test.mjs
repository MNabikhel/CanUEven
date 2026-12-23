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
