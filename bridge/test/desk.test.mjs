// Texts for the computer (features/desk.mjs): what is written, what waits where, who may read it, and when it is gone.
// Everything here is made up; the model is a stand-in.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped, lookAgain } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { watched } from './fixtures/watch.mjs';
import desk, { MOST, LONGEST, invented, readDraft, askDraft, askChange, deskSaw, deskBefore } from '../features/desk.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), KEY = 'test-key-0123456789abcdefghijklmn', SECRET = 'marmalade';

// ---- the feature alone ----------------------------------------------------------------------
let replies = [], wrote = [];
const zhIn = (s) => /[\u4e00-\u9fff]/.test(s);
const context = (text = '', more = {}) => ({ text, zh: zhIn(text), lang: zhIn(text) ? 'zh' : 'en', aside: false, before: deskBefore(more.aside ? [] : more.talk?.(), more.turn), about: null, folder: path.join(os.tmpdir(), 'canueven-none'), cfg: { provider: {}, workIq: null },
  script: async (t) => t, talk: () => [], kept: () => false, write: async (o) => { wrote.push(o); const r = replies.length > 1 ? replies.shift() : replies[0]; return typeof r === 'function' ? r() : r ?? ''; }, ...more });
async function ask(text, more) {
  const ctx = context(text, more), asked = await desk.match(text, ctx);
  assert.ok(asked, `not understood: ${text}`);
  const got = await desk.run(asked, ctx);
  deskSaw({ feature: 'desk', asked, ...got }, ctx);
  return got;
}
const press = (name, body, more) => desk.phone[`POST ${name}`](context('', more), { body });
const pc = (name, body) => desk.pc[`POST ${name}`](context(), { body });
const waiting = () => pc('desk').texts;
beforeEach(() => { desk.forget('everything'); replies = []; wrote = []; });

test('a reply is written from the words alone, read first, and is on the computer only after the tap', async () => {
  replies = ['Yes, but only from March.'];
  const { reply, tool } = await ask('Write a reply to Priya: yes, but only from March', { talk: () => [{ role: 'user', content: 'my salary' }, { role: 'assistant', content: 'is secret' }] });
  assert.equal(tool.do, 'draft'); assert.equal(tool.to, 'Priya'); assert.equal(tool.text, 'Yes, but only from March.'); assert.equal(tool.check, undefined);
  assert.match(reply, /Not sent/);
  assert.doesNotMatch(JSON.stringify(wrote), /salary|secret/, 'the conversation is not given to it'); assert.match(wrote[0].want, /only from March/);
  assert.deepEqual(waiting(), []);
  assert.deepEqual(await press('desk-put', { id: tool.id }), { ok: true }); assert.deepEqual(await press('desk-put', { id: tool.id }), { ok: true });
  assert.deepEqual(waiting().map(({ text, kind, to, from }) => ({ text, kind, to, from })), [{ text: 'Yes, but only from March.', kind: 'draft', to: 'Priya', from: '' }], 'a tap that came twice puts it there once');
  assert.deepEqual(await press('desk-off', { id: tool.id }), { ok: true }); assert.deepEqual(waiting(), []);
  assert.deepEqual(await press('desk-put', { id: tool.id }), { ok: true }, 'and back again');
});

test('"shorter" and "friendlier" change the draft on the display', async () => {
  replies = ['Yes, I can do that, but only from March.', 'Yes, from March.', 'Yes, gladly, from March!'];
  const { tool } = await ask('Write a reply to Priya: yes, but only from March'), about = { kind: 'desk', step: 'draft', id: tool.id };
  const shorter = await ask('shorter', { about });
  assert.equal(shorter.tool.id, tool.id); assert.equal(shorter.tool.text, 'Yes, from March.'); assert.equal(shorter.tool.changed, true);
  assert.match(wrote[1].want, /shorter[\s\S]*Yes, I can do that/);
  assert.equal((await ask('friendlier', { about })).tool.text, 'Yes, gladly, from March!');
  assert.equal((await ask('put it on my computer', { about })).tool.do, 'there');
  assert.equal(waiting()[0].text, 'Yes, gladly, from March!');
  assert.equal(desk.match('shorter', context('shorter')), null, 'with no draft there it is not ours');
});

test('a name without what it should say: the glasses ask, and the words that follow are written', async () => {
  const { reply, tool } = await ask('Write a reply to Priya');
  assert.equal(tool.do, 'ask'); assert.match(reply, /What should it say to Priya/); assert.equal(wrote.length, 0);
  replies = ['See you there.'];
  const got = await press('desk-write', { id: tool.id, text: 'see you there' });
  assert.equal(got.tool.text, 'See you there.'); assert.equal(got.tool.to, 'Priya');
  assert.match((await press('desk-write', { id: 'nothing', text: 'x' })).reply, /no longer has it/);
  assert.equal((await press('desk-put', { id: (await ask('Write a reply to Tom')).tool.id })).ok, false, 'nothing written yet');
});

test('a draft made shorter after it was put takes the old one\'s place, and one that was dropped stays away', async () => {
  replies = ['Yes, but only from March.', 'From March.']; const { tool: { id } } = await ask('Write a reply to Priya: yes, but only from March'), about = { kind: 'desk', step: 'draft', id };
  await press('desk-put', { id }); await ask('shorter', { about }); await press('desk-put', { id }); assert.deepEqual(waiting().map((x) => x.text), ['From March.']);
  assert.deepEqual(await press('desk-off', { id }), { ok: true }); assert.deepEqual(await press('desk-off', { id }), { ok: true }, 'asked twice, because the first answer was lost');
  await press('desk-put', { id }); pc('desk-copied', { id: waiting()[0].id }); assert.match((await press('desk-off', { id })).en, /not on your computer/);
  let done; replies = [() => new Promise((r) => { done = r; })];
  const { tool } = await ask('Write a reply to Priya'), writing = press('desk-write', { id: tool.id, text: 'yes' }); for (let i = 0; i < 1000 && !done; i++) await new Promise((r) => setImmediate(r));
  await press('desk-drop', { id: tool.id }); done('Yes.'); assert.equal((await writing).why, 'late'); assert.equal((await press('desk-put', { id: tool.id })).ok, false);
  const next = (await ask('Write a reply to Tom')).tool; replies = ['Fine.']; await press('desk-write', { id: next.id, text: 'fine' });
  await ask('Put that on my computer', { aside: true }); assert.equal(waiting()[0].text, 'Fine.', '"that" is the draft that was just written');
});

test('a day or a number nobody said is asked for again, and stays only with a line that says so', async () => {
  replies = ['Yes, from 3 March.', 'Yes, from March.'];
  assert.equal((await ask('Write a reply to Priya: yes, but only from March')).tool.text, 'Yes, from March.'); assert.match(wrote[1].want, /Do not write these[^\n]*3/);
  replies = ['Yes, on Friday.'];
  const { tool, reply } = await ask('Write a reply to Priya: yes'); assert.match(tool.check, /Friday/); assert.match(reply, /did not say it/);
  for (const [said, text, odd = []] of [['yes, but only from March', '可以，但要从三月开始'], ['see you at nine on Monday', '星期一九点见'], ['周一三点见', 'See you on Monday at 3'], ['at nine', 'at 9:00'], ['I owe him 130', 'I owe you 30', ['30']],
    ['at five pm', 'at 17:00'], ['at half past nine', 'at 9:30'], ['明天二十三号', 'tomorrow, the 23rd'.replace('rd', '')], ['twenty-five people', '25 people'], ['yes', '早一点来，一起吃饭'], ['yes', '下午一点见', ['一点']], ['yes', 'You may come, one of us is there.'], ['yes', 'See you at nine.', ['nine']],
    ['Sunday', '星期天见，星期日见'], ['1,000 euros', '1000 euros'], ['the day after tomorrow', '后天']]) assert.deepEqual(invented(said, text), odd, `${said} -> ${text}`);
  assert.deepEqual(invented('three days from March', '3 days from March'), []); assert.deepEqual(invented('yes', 'Yes, at 14:30 on Monday'), ['14:30', 'Monday']);
  assert.deepEqual(invented('周五见', '星期五见。'), []); assert.deepEqual(invented('可以', '可以，星期五见。'), ['星期五']); assert.deepEqual(invented('三月开始', '从3月开始'), []);
});

test('only the message is left of what a model writes', () => {
  for (const [from, to] of [['Here is the message:\n\n"Yes, from March."', 'Yes, from March.'], ['Subject: Hello\n\nYes.', 'Yes.'], ['**Yes**, sure.', 'Yes, sure.'], ['Yes.\n\nBest regards,\n[Your Name]', 'Yes.'],
    ['好的，以下是回复：\n“可以，从三月开始。”', '可以，从三月开始。'], ['He said "yes" and "no".', 'He said "yes" and "no".'], ['', ''], ['Sure, I can do that.', 'Sure, I can do that.'], ['Here is my number: 12', 'Here is my number: 12'], ['Thanks', 'Thanks'], ['See you.\nThanks', 'See you.\nThanks']]) assert.equal(readDraft(from), to, from);
  assert.match(askDraft({ form: 'email', to: '王老师', words: '明天不来' }).want, /邮件.*王老师/); assert.match(askDraft({ words: '明天不来', in: 'en' }).want, /in English/);
  assert.match(askChange({ how: 'mandarin', draft: { words: 'yes', text: 'Yes.' } }).system, /你替/);
});

test('"put that" takes the last answer: of the conversation, or of a service, which stays marked', async () => {
  const talk = () => [{ role: 'user', content: 'q' }, { role: 'assistant', content: 'Bananas.' }];
  assert.equal((await ask('Put that on my computer', { talk })).tool.do, 'there');
  await ask('Put that on my computer', { talk }); assert.equal(waiting().length, 1, 'said twice, it is there once');
  const saw = (o) => deskSaw(o, context());
  saw({ feature: 'connect', asked: { do: 'day' }, reply: 'Dentist at nine.' });
  const got = await ask('把这个放到我的电脑上', { aside: true, talk });
  assert.equal(got.tool.text, '', 'what a service said does not travel a second time'); assert.equal(waiting()[0].text, 'Dentist at nine.'); assert.equal(waiting()[0].from, 'connected');
  saw({ feature: 'basics', reply: 'Here is your list.', tool: { kind: 'list', title: 'Packing', items: ['Socks', 'Soap'] } });
  await ask('Put that on my computer', { aside: true }); assert.equal(waiting()[0].text, 'Packing\n- Socks\n- Soap');
  saw({ feature: 'connect', reply: 'Do this?', tool: { kind: 'connect' } });
  assert.match((await ask('Put that on my computer', { aside: true, talk })).reply, /no answer/, 'a question to the wearer is not an answer, and an older answer is not meant');
  assert.match((await ask('Put that on my computer')).reply, /no answer/); assert.equal(waiting().length, 3);
});

test('what a service said to one side is not "that" for the other, stays marked, and goes with every clearing', async () => {
  const PC = { turn: 'c0123456789a' }, put = (more) => ask('Put that on my computer', more);
  deskSaw({ feature: 'connect', reply: 'Dentist at nine.' }, context());
  deskSaw({ feature: 'connect', reply: 'Choir at eight.' }, context('', PC));
  await put(PC); assert.equal((await put()).tool.text, ''); assert.deepEqual(waiting().map((x) => [x.text, x.from]), [['Dentist at nine.', 'connected'], ['Choir at eight.', 'connected']]);
  for (const why of ['idle', 'new', 'settings', 'everything']) {
    for (const side of [{}, PC]) deskSaw({ feature: 'connect', reply: 'Dentist at nine.' }, context('', side));
    desk.forget(why); for (const side of [{}, PC]) assert.match((await put(side)).reply, /no answer/, why);
  }
  for (const side of [{}, PC]) { deskSaw({ feature: 'connect', reply: 'Dentist at nine.' }, context('', side)); assert.match((await put({ ...side, cfg: { provider: {}, workIq: {} } })).reply, /Work IQ is on/); }
});

test('their own words are put there as they are, without the model', async () => {
  await ask('Put on my computer: Call Tom, 5 pm!'); assert.equal(waiting()[0].text, 'Call Tom, 5 pm!'); assert.equal(waiting()[0].kind, 'own');
  await ask('放到我的电脑上：买牛奶'); assert.equal(waiting()[0].text, '买牛奶'); assert.equal(wrote.length, 0);
});

test('while Work IQ is on only their own words are put there, and no draft is written', async () => {
  const more = () => ({ cfg: { provider: {}, workIq: {} }, talk: () => [{ role: 'assistant', content: 'From the mail.' }] });
  replies = ['x'];
  const { tool } = await ask('Write a reply to Priya: yes');
  for (const said of ['Put that on my computer', 'Write a reply to Priya: yes', 'Write a reply to Priya', '放到我的电脑上']) if (said !== '放到我的电脑上') assert.match((await ask(said, more())).reply, /Work IQ is on/);
  assert.equal((await press('desk-put', { id: tool.id }, more())).ok, false); assert.match((await press('desk-write', { id: tool.id, text: 'x' }, more())).reply, /Work IQ/);
  assert.equal(wrote.length, 1); assert.deepEqual(waiting(), []);
  await ask('Put on my computer: call Tom', more()); assert.equal(waiting().length, 1);
  assert.equal(desk.says(more()).length, 1); assert.equal(desk.says(context()).length, 3);
});

test('a limit on number and length: nothing is dropped silently', async () => {
  for (let i = 0; i < MOST; i++) await ask(`Put on my computer: text ${i}`);
  replies = ['Yes.']; const { tool } = await ask('Write a reply to Priya: yes'), full = await press('desk-put', { id: tool.id });
  assert.equal(full.ok, false); assert.match(full.en, /already/); assert.ok(full.zh); assert.match((await ask('Put on my computer: one more')).reply, /already/);
  assert.equal(waiting().length, MOST); assert.equal(waiting()[0].text, `text ${MOST - 1}`, 'the newest first');
  pc('desk-copied', { id: waiting()[0].id }); assert.deepEqual(await press('desk-put', { id: tool.id }), { ok: true }, 'the draft was not lost');
  desk.forget('everything'); assert.match((await ask(`Put on my computer: ${'word '.repeat(LONGEST / 4)}`)).reply, /too long/); assert.equal(waiting().length, 0);
});

test('copied, it is gone; for a short time it can be put back; after that not', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await ask('Put on my computer: one'); await ask('Put on my computer: two');
  const { id } = waiting()[1];
  assert.deepEqual(pc('desk-copied', { id }), { ok: true }); assert.deepEqual(waiting().map((x) => x.text), ['two']);
  assert.deepEqual(pc('desk-copied', { id }), { ok: true }); assert.deepEqual(pc('desk-back', { id }), { ok: true });
  assert.deepEqual(waiting().map((x) => x.text), ['two', 'one'], 'in its old place');
  pc('desk-copied', { id }); t.mock.timers.tick(20001); assert.deepEqual(pc('desk-back', { id }), { ok: false }); assert.deepEqual(pc('desk-copied', { id: 'x' }), { ok: false });
});

test('"forget everything" takes all of it; a new conversation or other settings only the drafts', async () => {
  await ask('Put on my computer: apples'); await ask('Put on my computer: pears'); replies = ['Yes.'];
  const { tool } = await ask('Write a reply to Priya: yes'), { id } = waiting()[0];
  desk.forget('idle'); assert.equal((await press('desk-put', { id: tool.id })).ok, true, 'a pause does not take a draft');
  await press('desk-off', { id: tool.id });
  desk.forget('new'); assert.equal((await press('desk-put', { id: tool.id })).ok, false); assert.equal(waiting().length, 2);
  const held = desk.held(context(), 'everything'); assert.match(held.en, /2 texts/); assert.doesNotMatch(JSON.stringify(held), /apples|pears/); assert.equal(held.memory, true);
  pc('desk-copied', { id }); desk.forget('everything');
  assert.deepEqual(waiting(), []); assert.deepEqual(pc('desk-back', { id }), { ok: false }); assert.equal(desk.held(context(), 'everything'), null);
});

test('a draft still being written when everything is forgotten does not come back', async () => {
  let done; replies = [() => new Promise((r) => { done = r; })];
  const asking = ask('Write a reply to Priya: yes'); for (let i = 0; i < 1000 && !done; i++) await new Promise((r) => setImmediate(r));
  desk.forget('everything'); done('Yes.');
  const { tool, reply } = await asking; assert.equal(tool, undefined); assert.doesNotMatch(reply, /Yes\./);
});

test('why the model refused does not travel on: it can repeat the words', async () => {
  const failing = { write: async (o) => { throw new Error(`bad request: ${o.want}`); } };
  await assert.rejects(ask('Write a reply to Priya: marmalade', failing), (e) => !/marmalade/.test(e.message) && /did not write/.test(e.message));
  await assert.rejects(ask('Write a reply to Priya: marmalade', { write: async () => { throw Object.assign(new Error('not reachable'), { code: 'unreachable' }); } }), /not reachable/);
});

test('a refusal is no answer: "that" stays what it was', async () => {
  deskSaw({ feature: 'connect', reply: 'Dentist at nine.' }, context());
  deskSaw({ feature: 'kept', reply: 'Not kept: that was too long ago. Say it once more.' }, context('', { aside: true }));
  await ask('Put that on my computer', { aside: true }); assert.equal(waiting()[0].text, 'Dentist at nine.');
});

test('a message that was cut off or too long is not shown as a draft, and "shorter" keeps what was added', async () => {
  replies = [''];
  assert.match((await ask('Write a reply to Priya: yes')).reply, /whole message/); assert.equal(wrote[0].whole, true);
  replies = ['word '.repeat(400)]; assert.equal((await ask('Write a reply to Priya: yes')).tool, undefined);
  replies = ['Yes.', 'Yes. I am away on Monday.', 'Away Monday, yes.'];
  const { tool } = await ask('Write a reply to Priya: yes'), about = { kind: 'desk', step: 'draft', id: tool.id };
  await ask('add that I am away on Monday', { about });
  const shorter = await ask('shorter', { about });
  assert.match(wrote.at(-1).want, /yes[^\n]*away on Monday/); assert.equal(shorter.tool.text, 'Away Monday, yes.'); assert.equal(shorter.tool.check, undefined);
});

test('"Changed." is not said when nothing changed or "shorter" came back longer', async () => {
  replies = ['Yes, from March.', 'Yes, from March.', 'Yes, but I really can only do it from March.'];
  const { tool } = await ask('Write a reply to Priya: yes, from March'), about = { kind: 'desk', step: 'draft', id: tool.id };
  for (const said of ['friendlier', 'shorter']) {
    const got = await ask(said, { about });
    assert.equal(got.tool.text, 'Yes, from March.'); assert.equal(got.tool.changed, undefined); assert.match(got.tool.note, /Not changed/);
  }
});

test('"send it" on a draft: CanUEven sends nothing, and the model is not asked', async () => {
  replies = ['Yes.'];
  const { tool } = await ask('Write a reply to Priya: yes'), about = { kind: 'desk', step: 'draft', id: tool.id };
  for (const said of ['send it', 'Send it to Priya.', 'OK, send the message now', '发送吧', '把它发给小李']) {
    const got = await ask(said, { about });
    assert.match(got.reply, /sends nothing|不会发送/, said); assert.equal(got.tool.text, 'Yes.');
  }
  assert.equal(wrote.length, 1); assert.deepEqual(waiting(), []);
  assert.equal((await ask('send it to my computer', { about })).tool.do, 'there');
});

test('taken off after the ten minutes, it is a draft again; once it is gone, that is said', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  replies = ['Yes.'];
  const { tool: { id } } = await ask('Write a reply to Priya: yes');
  await press('desk-put', { id }); t.mock.timers.tick(11 * 60000);
  assert.deepEqual(await press('desk-off', { id }), { ok: true }); assert.deepEqual(await press('desk-put', { id }), { ok: true });
  pc('desk-copied', { id: waiting()[0].id }); desk.forget('everything');
  assert.match((await press('desk-off', { id })).en, /not on your computer/);
});

test('the same words are there once; new words have a new name for the page; "Put it back" never makes six', async () => {
  replies = ['Yes, but only from March.', 'From March.'];
  const { tool: { id } } = await ask('Write a reply to Priya: yes, but only from March'), about = { kind: 'desk', step: 'draft', id };
  await press('desk-put', { id }); const before = waiting()[0].id;
  await ask('shorter', { about }); await press('desk-put', { id });
  assert.notEqual(waiting()[0].id, before); assert.deepEqual(pc('desk-copied', { id: before }), { ok: false });
  await ask('Put on my computer: From March.'); assert.equal(waiting().length, 1);
  const gone = waiting()[0].id; pc('desk-copied', { id: gone });
  for (let i = 0; i < MOST; i++) await ask(`Put on my computer: text ${i}`);
  assert.deepEqual(pc('desk-back', { id: gone }), { ok: false, why: 'full' }); assert.equal(waiting().length, MOST);
});

test('"What do you know about me?" names a draft that waits and a text that can be put back', async () => {
  replies = ['Yes.'];
  await ask('Write a reply to Priya: yes');
  assert.match(desk.held(context(), 'all').en, /draft/);
  desk.forget('everything'); await ask('Put on my computer: apples'); pc('desk-copied', { id: waiting()[0].id });
  assert.match(desk.held(context(), 'all').en, /put back/);
});

test('"send it" in other words, also after the tap, never reaches the model', async () => {
  replies = ['Yes.'];
  const { tool } = await ask('Write a reply to Priya: yes'), about = { kind: 'desk', step: 'draft', id: tool.id };
  for (const said of ['send her the message', 'send it tonight', 'email it', 'text it to her']) assert.match((await ask(said, { about })).reply, /sends nothing/, said);
  await ask('put it on my computer', { about });
  assert.match((await ask('send it')).reply, /send it yourself/);
  assert.equal(wrote.length, 1);
});

test('the same words to two people are two texts, and a name it goes to is not "invented"', async () => {
  replies = ['Hi April, yes.'];
  const one = (await ask('Write a reply to April: yes')).tool; assert.equal(one.check, undefined);
  const two = (await ask('Write a reply to Tom: yes')).tool;
  await press('desk-put', { id: one.id }); await press('desk-put', { id: two.id });
  assert.deepEqual(waiting().map((x) => x.to), ['Tom', 'April']);
  await press('desk-drop', { id: two.id }); assert.deepEqual(waiting().map((x) => x.to), ['April'], 'dropped after a lost answer: off the computer too');
});

test('a timer set in between does not take what "that" means; "shorter" after the tap says how', async () => {
  deskSaw({ feature: 'connect', reply: 'Dentist at nine.' }, context());
  deskSaw({ feature: 'basics', reply: 'Timer set.', tool: { kind: 'timer', do: 'start' } }, context('', { aside: true }));
  await ask('Put that on my computer', { aside: true }); assert.equal(waiting()[0].text, 'Dentist at nine.');
  assert.match((await ask('shorter', { about: { kind: 'desk', step: 'there', id: 'x' } })).reply, /swipe down/);
  assert.match((await ask('send it')).reply, /send it yourself/); assert.equal(wrote.length, 0);
});

test('an order that sounds like sending is written like any draft, and says first that it was not sent', async () => {
  replies = ['Yes, but only from March.'];
  const { tool, reply } = await ask('Send Priya a message saying yes, but only from March');
  assert.equal(tool.do, 'draft'); assert.equal(tool.unsent, true); assert.match(reply, /^Not sent\. Draft for Priya\./); assert.deepEqual(waiting(), []);
  assert.match((await ask('text Tom that I am late', { cfg: { provider: {}, workIq: {} } })).reply, /^Not sent\./);
  const theirs = context('Send Priya a message saying hi', { sends: () => true });
  assert.equal(desk.match(theirs.text, theirs), null, 'a service that can really send takes it');
});

test('every short way to say "send it" is answered here, and stories are not messages', async () => {
  replies = ['Yes.'];
  const { tool } = await ask('Write a reply to Priya: yes'), about = { kind: 'desk', step: 'draft', id: tool.id };
  for (const said of ['send', 'send that one', 'go ahead and send it', '发吧', '帮我发一下']) assert.match((await ask(said, { about })).reply, /sends nothing|不会发送/, said);
  assert.equal(wrote.length, 1);
  for (const said of ['告诉小白兔的故事', '告诉老虎和狮子的区别', '告诉小王子的结局', '告诉阿根廷的首都', '告诉小学数学里的分数', 'Tell Einstein that time is absolute. How does he answer?', 'Send aliens a message: what should it say?']) assert.equal(desk.match(said, context(said)), null, said);
  for (const said of ['告诉小李我晚点到', '告诉小王：会议改了']) assert.ok(desk.match(said, context(said))?.send, said);
});

// ---- the whole program ----------------------------------------------------------------------
let port, bridge, log = '', model = 'Bananas are rich in potassium.';
const bodies = [], dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-desk-'));
const lm = http.createServer((req, res) => {
  let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => {
    if (req.url.includes('chat')) bodies.push(b);
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(req.url.includes('chat') ? { choices: [{ message: { role: 'assistant', content: model }, finish_reason: 'stop' }] } : { data: [{ id: 'm' }] }));
  });
});
function request(method, route, body, { phone = false, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: `/k/${KEY}/${route}`, headers: { Host: `${phone ? '192.168.1.20' : 'localhost'}:${port}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers } }, (res) => {
      let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => { let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ } resolve({ status: res.statusCode, text, json }); });
    });
    r.on('error', reject); r.end(body && JSON.stringify(body));
  });
}
const say = async (text, about) => (await request('POST', 'ask-text', { text }, { phone: true, headers: about ? { 'X-Tools': Buffer.from(JSON.stringify({ about })).toString('base64') } : {} })).json;
const own = () => ({ headers: { Origin: `http://localhost:${port}` } });
const list = async () => (await request('POST', 'pc/desk', {}, own())).json.texts;
before(async () => {
  await new Promise((r) => lm.listen(0, '127.0.0.1', r)); port = await freePort();
  bridge = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: cleanEnv({ SETTINGS_FILE: path.join(dataDir, 'none.env'), DATA_DIR: dataDir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LOG_TEXT: '1', LLM_MODEL: 'm', LLM_URL: `http://127.0.0.1:${lm.address().port}/v1` }) });
  for (const out of [bridge.stdout, bridge.stderr]) out.on('data', (d) => { log += d; });
  for (let i = 0; i < 200; i++) { try { if ((await request('GET', 'health')).status === 200) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error(`bridge did not start:\n${log}`);
});
after(async () => { if (bridge) await stopped(bridge); lm.close(); lm.closeAllConnections(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('from the sentence to Copy: read, made shorter, put there by a tap, seen by this computer', async () => {
  model = `Yes, with ${SECRET}, but only from March.`;
  const { tool } = await say(`Write a reply to Priya: yes with ${SECRET} but only from March`);
  assert.equal(tool.do, 'draft'); assert.deepEqual(await list(), []);
  model = `Yes, ${SECRET} from March.`;
  const shorter = await say('shorter', { kind: 'desk', step: 'draft', id: tool.id });
  assert.equal(shorter.tool?.text, model); assert.match(bodies.at(-1), /shorter/);
  assert.equal((await say('shorter')).reply, 'There is no answer yet.', 'the draft is not in the conversation');
  assert.deepEqual((await request('POST', 'do/desk-put', { id: tool.id }, { phone: true })).json, { ok: true });
  const [item] = await list(); assert.equal(item.text, model); assert.equal(item.to, 'Priya');
  assert.deepEqual((await request('POST', 'pc/desk-copied', { id: item.id }, own())).json, { ok: true }); assert.deepEqual(await list(), []);
});

test('"put that on my computer" after an answer of the model, which stays what the next question is about', async () => {
  model = 'Bananas are rich in potassium.'; await say('What are bananas rich in?');
  assert.equal((await say('Put that on my computer')).tool.do, 'there'); assert.equal((await list())[0].text, model);
  await say('What is 12 times 13?'); await say('Set a timer for five minutes');
  await say('Put on my computer: my own words'); assert.equal((await list())[0].text, 'my own words');
});

test('only a page of this computer reads the texts: not the phone, not another web page', async () => {
  for (const name of ['desk', 'desk-copied', 'desk-back']) {
    assert.equal((await request('POST', `pc/${name}`, {}, { phone: true })).status, 404, `${name}, with the phone's secret`);
    assert.equal((await request('POST', `do/${name}`, {}, { phone: true })).status, 404, name);
    for (const Origin of ['https://example.com', 'null', 'http://127.0.0.1:1']) assert.equal((await request('POST', `pc/${name}`, {}, { headers: { Origin } })).status, 403, Origin);
    assert.equal((await request('POST', `pc/${name}`, {}, { headers: { Origin: 'http://evil.example', Host: 'evil.example' } })).status >= 400, true);
    assert.notEqual((await request('GET', `pc/${name}`)).status, 200);
  }
  for (const r of [await request('GET', 'health'), await request('GET', 'health', undefined, { phone: true })]) assert.doesNotMatch(r.text, /my own words|marmalade/);
  assert.match((await say('What do you know about me?')).reply, /for you to copy on the computer/);
});

test('nothing of it is in a file or in the log, and "forget everything" empties the card', async () => {
  await say(`Put on my computer: ${SECRET} again`); assert.ok((await list()).some((x) => x.text.includes(SECRET)));
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const [f, held] of lookAgain(() => walk(dataDir).map((x) => [x, fs.readFileSync(x)]))) assert.ok(!held.includes(SECRET), f);
  assert.match(log, /-> desk/, 'LOG_TEXT is on, and only the feature is named'); assert.ok(!log.includes(SECRET)); assert.ok(!log.includes('my own words')); assert.ok(!log.includes('Priya'));
  await say('Forget everything'); assert.deepEqual(await list(), []);
});

/** A sentence typed in the chat of this computer's page. */
const typed = async (text) => JSON.parse((await request('POST', 'chat/say', { text, language: 'en', at: { screen: 'home' } }, own())).text.trim().split('\n').at(-1)).line;
const PUT = 'Put that on my computer', newest = async () => { const [t] = await list(); return t && (t.from ? [t.text, t.from] : t.text); };

test('said on the glasses "that" is what the glasses were answered; typed on the computer, what its page was', async () => {
  await say('Forget everything'); assert.equal((await typed(PUT)).tool, undefined); assert.equal((await say(PUT)).tool, undefined);
  model = 'Paris.'; await typed('What is the capital of France?');
  assert.match((await say(PUT)).reply, /no answer to put/, 'the glasses were answered nothing: not what the computer was'); assert.deepEqual(await list(), []);
  model = 'Bananas are yellow.'; await say('Which color are bananas?');
  model = 'Rome.'; await typed('What is the capital of Italy?');
  assert.equal((await say(PUT)).tool.text, 'Bananas are yellow.'); assert.equal(await newest(), 'Bananas are yellow.');
  assert.equal((await typed(PUT)).tool.do, 'there'); assert.equal(await newest(), 'Rome.');
  // what is beside the conversation on the one side takes nothing from the other
  await typed('Set a timer for five minutes'); await request('POST', 'pc/desk-copied', { id: (await list())[1].id }, own());
  assert.equal((await say(PUT)).tool.text, 'Bananas are yellow.'); assert.equal(await newest(), 'Bananas are yellow.', 'said again, it is the same again');
  // the page with the drawn glasses is this computer's; the glasses' own page is not, also in the simulator on this computer
  model = 'Madrid.'; await request('POST', 'ask-text', { text: 'What is the capital of Spain?' }, own());
  model = 'Lisbon.'; await request('POST', 'ask-text', { text: 'What is the capital of Portugal?' }, { headers: { ...own().headers, 'X-Page': 'abcd1234' } });
  await typed(PUT); assert.equal(await newest(), 'Madrid.'); await say(PUT); assert.equal(await newest(), 'Lisbon.');
  await say('Forget everything');
});

test('with no answer on its own side the computer\'s page tells how one from the glasses comes there, the same whether there is one or not', async () => {
  await say('Forget everything'); const none = (await typed(PUT)).text;
  assert.match(none, /no answer here/); assert.match(none, /say "Put that on my computer" to the glasses/);
  model = `Bananas are ${SECRET}.`; await say('Which color are bananas?');
  assert.equal((await typed(PUT)).text, none, 'that the glasses were answered is not told'); assert.deepEqual(await list(), []);
  assert.match((await typed('放到我的电脑上')).text, /对眼镜说“放到我的电脑上”/);
  await say('Forget everything'); assert.doesNotMatch((await say(PUT)).reply, /to the glasses/, 'on the glasses it is not said');
});

test('the last answer of the glasses is still "that" after many questions on the computer, and goes with the conversation', async () => {
  const many = async () => { model = 'Rome.'; for (let i = 0; i < 6; i++) await typed(`What is the capital of country ${i}?`); };
  const bananas = async () => { model = `Bananas are ${SECRET}.`; await say('Which color are bananas?'); await many(); };
  const holds = async () => (await request('GET', 'holding')).json.questions;
  await say('Forget everything'); await bananas(); assert.equal(await holds(), 6, 'and it is counted with what is held');
  assert.match((await typed('What do you know about me?')).text, /last 6 questions/);
  await bananas(); await say(PUT); assert.equal(await newest(), `Bananas are ${SECRET}.`);
  for (const gone of ['New conversation', 'Forget everything']) { await bananas(); await say(gone); assert.match((await say(PUT)).reply, /no answer/, gone); assert.equal(await holds(), 0, gone); }
  // two phones: what has left the conversation is only for the one that asked
  const phone = async (id, text) => (await request('POST', 'ask-text', { text }, { headers: { ...own().headers, 'X-Page': id } })).json;
  for (const [id, finds] of [['bbbb2222', false], ['aaaa1111', true]]) { model = `Bananas are ${SECRET}.`; await phone('aaaa1111', 'Which color are bananas?'); await many(); assert.equal(JSON.stringify(await phone(id, PUT)).includes(SECRET), finds, id); await say('Forget everything'); }
  await bananas(); await say('What color is the sea?'); await many(); await say(PUT); assert.equal(await newest(), 'Rome.', 'a newer one took its place');
  await say('Forget everything');
});

test('"shorter" on the glasses, a draft, five texts and a new conversation: each side keeps to its own', async () => {
  model = 'Bananas are yellow and grow in warm places.'; await say('What about bananas?');
  model = 'Rome.'; await typed('What is the capital of Italy?');
  model = 'Bananas are yellow.'; await say('Shorter'); await say(PUT); assert.equal(await newest(), 'Bananas are yellow.');
  model = 'Yes, from March.'; const { tool } = await typed('Write a reply to Priya: yes, from March'); assert.equal(tool.do, 'draft');
  await say(PUT); assert.equal(await newest(), 'Bananas are yellow.', 'the draft stands on the computer');
  await typed(PUT); assert.equal(await newest(), 'Yes, from March.');
  for (const n of ['one', 'two', 'three']) await say(`Put on my computer: ${n}`);
  model = 'Four.'; await say('What is two and two?'); assert.match((await say(PUT)).reply, /already/); model = 'Rome.'; await typed('Which city has the Forum?');
  await request('POST', 'pc/desk-copied', { id: (await list())[0].id }, own()); await say(PUT); assert.equal(await newest(), 'Four.');
  await say('New conversation'); for (const x of await list()) await request('POST', 'pc/desk-copied', { id: x.id }, own());
  assert.match((await say(PUT)).reply, /no answer/); assert.match((await typed(PUT)).text, /no answer/); assert.deepEqual(await list(), []);
});

test('a connected service: each side has what it was told, with its name, and none of it travels again', async (t) => {
  const w = await watched(t, { answer: 'Paris.' }), page = { from: 'computer', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${w.port}` } };
  const type = async (text) => JSON.parse((await w.post('chat/say', { text, language: 'en', at: { screen: 'home' } }, page)).text.trim().split('\n').at(-1)).line, there = async () => (await w.post('pc/desk', {}, page)).json.texts;
  assert.equal((await w.post('pc/connect-example', {}, page)).status, 200);
  const told = (await w.ask('What is on my calendar tomorrow?')).reply; assert.match(told, /Sample/);
  await type('What is the capital of France?'); const got = await w.ask(PUT);
  assert.equal(got.tool.text, ''); let [item] = await there(); assert.equal(item.text, told); assert.ok(item.from, 'marked as from a service');
  await w.post('pc/desk-copied', { id: item.id }, page);
  await type('What is on my calendar tomorrow?'); await w.ask('What is the capital of France?');
  const line = await type(PUT); assert.equal(line.tool.text, ''); [item] = await there(); assert.match(item.text, /Sample/); assert.ok(item.from);
  assert.equal(w.model.got('Sample'), false, 'and the model has none of it');
});

test('with Work IQ on neither side puts an answer there, and none is left when it is switched off', async (t) => {
  const w = await watched(t, { answer: 'The offer is 4 million.', env: { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" "${path.join(here, 'fixtures', 'fake-workiq.mjs')}"` } }), page = { from: 'computer', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${w.port}` } }, simulator = { from: 'computer', headers: { ...page.headers, 'X-Page': 'abcd1234' } };
  const type = async (text) => JSON.parse((await w.post('chat/say', { text, language: 'en', at: { screen: 'home' } }, page)).text.trim().split('\n').at(-1)).line;
  assert.match((await type('How high is the offer?')).text, /4 million/); assert.match((await w.ask('How high is the offer?', simulator)).reply, /4 million/);
  assert.match((await type(PUT)).text, /Work IQ is on/); assert.match((await w.ask(PUT, simulator)).reply, /Work IQ is on/);
  assert.equal((await w.post('settings', { workIq: false }, page)).status, 200);
  assert.match((await type(PUT)).text, /no answer/); assert.match((await w.ask(PUT, simulator)).reply, /no answer/);
  assert.deepEqual((await w.post('pc/desk', {}, page)).json.texts, []);
});

test('on a draft "No, I said April" is about the draft; behind a newer answer nothing is', async () => {
  model = 'Yes, from March.'; const { tool } = await say('Write a reply to Priya: yes, from March'), about = { kind: 'desk', step: 'draft', id: tool.id };
  model = 'Yes, from April.'; const got = await say('No, I said April', about);
  assert.equal(got.tool?.text, 'Yes, from April.'); assert.match(bodies.at(-1), /April/);
});

test('with LOG_TEXT=1 a model server that repeats the words in its error does not get them into the log', async (t) => {
  const w = await watched(t, { marks: ['Quastelhof'], env: { LOG_TEXT: '1' }, answer: () => { throw new Error('x'); } });
  w.model.close();
  const echo = http.createServer((req, res) => { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => { res.writeHead(req.url.includes('chat') ? 400 : 200, { 'Content-Type': 'application/json' }); res.end(req.url.includes('chat') ? JSON.stringify({ error: { message: `cannot read: ${b}` } }) : JSON.stringify({ data: [{ id: 'made-up/model' }] })); }); });
  await new Promise((r) => echo.listen(w.model.port, '127.0.0.1', r)); t.after(() => { echo.closeAllConnections(); echo.close(); });
  const answer = await w.ask('Write a reply to Priya: yes, at Quastelhof');
  assert.doesNotMatch(JSON.stringify(answer), /Quastelhof/);
  await w.stop(); w.stays('Quastelhof');
});

test('a question of the app builder that waits does not take words for the computer', async () => {
  model = 'Which game?'; await say('Make an app for the glasses');
  const got = await say('Put on my computer: marmalade, call Bob');
  assert.equal(got.tool?.kind, 'desk', got.reply); assert.ok(!log.includes('call Bob'));
});

test('watched from outside: the words are never printed, never written down, given to no program and sent nowhere', async (t) => {
  const w = await watched(t, { marks: ['Quastelhof', 'Zwetschgenmus'], env: { LOG_TEXT: '1' }, answer: 'Yes, at Quastelhof.' });
  const json = { 'Content-Type': 'application/json' }, mine = { from: 'computer', headers: { ...json, Origin: `http://localhost:${w.port}` } }, all = async () => (await w.post('pc/desk', {}, mine)).json.texts.map((x) => x.text);
  const { tool } = await w.ask('Write a reply to Priya: yes, at Quastelhof', { query: 'stream=1' }).then((r) => (typeof r === 'string' ? JSON.parse(r.trim().split('\n').at(-1)) : r));
  await w.post('do/desk-put', { id: tool.id }, { headers: json }); await w.ask('Put on my computer: buy Zwetschgenmus');
  assert.deepEqual(await all(), ['buy Zwetschgenmus', 'Yes, at Quastelhof.']);
  const [{ id }] = (await w.post('pc/desk', {}, mine)).json.texts;
  await w.post('pc/desk-copied', { id }, mine); await w.post('pc/desk-back', { id }, mine); await w.post('pc/desk-copied', { id }, mine);
  assert.deepEqual(await all(), ['Yes, at Quastelhof.']);
  await w.stop();                                                          // closing writes nothing down either
  w.stays('Quastelhof'); w.stays('Zwetschgenmus', { model: false });
});
