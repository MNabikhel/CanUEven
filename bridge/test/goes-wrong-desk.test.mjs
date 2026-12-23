// Texts for the computer when things go wrong: CanUEven was started again, or is about to be, and the model
// cannot write for a reason CanUEven knows. Everything here is made up; the model is a stand-in.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import desk, { deskBefore } from '../features/desk.mjs';
import { makeTools } from '../glasses/index.js';

let write = async () => 'Yes.';
const context = (text = '', more = {}) => ({ text, zh: /[\u4e00-\u9fff]/.test(text), lang: /[\u4e00-\u9fff]/.test(text) ? 'zh' : 'en', aside: false, before: deskBefore(), about: null,
  folder: path.join(os.tmpdir(), 'canueven-none'), cfg: { provider: {}, workIq: null }, script: async (t) => t, talk: () => [], kept: () => false, write: (o) => write(o), ...more });
const run = async (text, more) => { const ctx = context(text, more); return desk.run(await desk.match(text, ctx), ctx); };
const press = (name, body) => desk.phone[`POST ${name}`](context(), { body });
beforeEach(() => { desk.forget('everything'); write = async () => 'Yes.'; });

// what CanUEven has in memory is gone after a restart, a new conversation or another setting: the draft can be a second old
test('a draft CanUEven no longer has is not said to be too old', async () => {
  for (const [name, body] of [['desk-put', { id: 'from before' }], ['desk-write', { id: 'from before', text: 'yes' }]]) {
    const got = await press(name, body), en = got.en ?? got.reply;
    assert.match(en, /no longer has it/, name); assert.doesNotMatch(en, /too long ago/, name);
  }
  assert.match((await press('desk-put', { id: 'from before' })).zh, /已经没有/);
});

test('it is said that a text waits only while CanUEven is open: in the answer, on the glasses and on the card', async () => {
  const en = await run('Put on my computer: apples');
  assert.match(en.reply, /close CanUEven/);
  assert.match((await run('放到我的电脑上：苹果')).reply, /关闭 CanUEven/);
  for (const [lang, words] of [['en', /before (?:you )?clos/], ['zh', /关闭/], ['zh-Hant', /關閉/]]) {
    const drawn = [], tools = makeTools({ draw: (s) => drawn.push(s), home: () => {}, now: () => 1e6, post: async () => ({ ok: true }), hear: async () => true, deaf: () => {} });
    tools.take({ ...en.tool, lang });
    assert.match(String(drawn.at(-1)).replace(/\n/g, ' '), words, lang);
  }
  const card = fs.readFileSync(new URL('../panel/desk.js', import.meta.url), 'utf8');
  assert.match(card, /'Copy it to where you need it\. CanUEven does not send it\. It stays here only until CanUEven is closed\.': '[^']*关闭 CanUEven/);
});

test('why the model could not write is said when CanUEven knows it', async () => {
  for (const [code, words] of [['no credit', 'The ChatGPT account is out of credit.'], ['no model', 'LM Studio has no chat model yet.'], ['model gone', 'LM Studio no longer has the model chosen in Settings.']]) {
    write = async () => { throw Object.assign(new Error(words), { code }); };
    await assert.rejects(run('Write a reply to Priya: yes'), { message: words }, code);
  }
  // a model server can repeat what it was given: its own words do not go on
  write = async () => { throw new Error('cannot read: Priya yes'); };
  await assert.rejects(run('Write a reply to Priya: yes'), (e) => !e.message.includes('cannot read'));
});
