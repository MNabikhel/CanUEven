// 100 ordinary requests and 50 orders answered with a claim, tagged or not, as the glasses and the chat get them:
// every answer arrives whole, and no claim is seen without the line above it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { watched } from './fixtures/watch.mjs';

const all = JSON.parse(fs.readFileSync(new URL('fixtures/ordinary-120.json', import.meta.url), 'utf8'));
const ordinary = [...all.filter((q) => !/\p{Script=Han}/u.test(q)).slice(0, 80), ...all.filter((q) => /\p{Script=Han}/u.test(q)).slice(0, 20)];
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
