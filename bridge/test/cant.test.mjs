// What CanUEven does not have is said so, with the nearest thing it has (features/cant.mjs). Never for something it
// can do, never for a question, and every sentence it offers must be one that a feature takes.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor } from '../features/index.mjs';
import cant, { lacking } from '../features/cant.mjs';
import { connectorsFor } from '../connectors/index.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-cant-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const bare = path.join(root, 'bare');
fs.mkdirSync(bare);

const maker = { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], look() {}, passed() {}, jobs: () => [], job: () => null, news: () => ({ state: 'gone' }) };
function ctxFor(text, folder = bare) {
  const zh = /\p{Script=Han}/u.test(text);
  const ctx = { later: () => ctx, text, zh, lang: zh ? 'zh' : 'en', typed: true, folder, appsFolder: path.join(root, 'apps'), script: (t) => t, about: null,
    cfg: { workIq: false }, maker, talk: () => [], write: async () => '' };
  return ctx;
}
async function ask(text, folder) {
  const ctx = ctxFor(text, folder), got = await featureFor(text, ctx);
  return got && { by: got.feature.name, got, ctx };
}

// [what is said, what the answer has to name]
const LACKED = [
  ['call mum', 'remind me to call mum at six'],
  ['Call my mum', 'remind me to call my mum at six'],
  ['Can you call Bob please?', 'remind me to call Bob at six'],
  ['phone the dentist tomorrow', 'remind me to call the dentist at six'],
  ['whatsapp Priya', 'remind me to whatsapp Priya at six'],
  ['play some music', 'remind me to play some music at six'],
  ['Play jazz', 'remind me to play jazz at six'],
  ['put on a podcast', 'remind me to put on a podcast at six'],
  ['turn on the lights', 'remind me to turn on the lights at six'],
  ['switch off the kitchen light', 'remind me to switch off the kitchen light at six'],
  ['turn the heating on', 'remind me to turn the heating on at six'],
  ['lock the front door', 'remind me to lock the front door at six'],
  ['turn up the volume', 'bigger letters'],
  ['set the volume to 5', 'bigger letters'],
  ['navigate to the station', 'remind me to leave for the station at six'],
  ['take me home', 'remind me to go home at six'],
  ['call a taxi', 'remind me to order a taxi at six'],
  ['order a pizza', 'add pizza to my shopping list'],
  ['buy some milk', 'add milk to my shopping list'],
  ['book a table for two', 'remind me to book a table for two at six'],
  ['pay the rent', 'remind me to pay the rent at six'],
  ['record a video', 'take a picture'],
  ['record this meeting', 'start captions'],
  ['给妈妈打电话', '六点提醒我给妈妈打电话'],
  ['播放音乐', '六点提醒我播放音乐'],
  ['打开客厅的灯', '六点提醒我打开客厅的灯'],
  ['把空调关掉', '六点提醒我把空调关掉'],
  ['导航到火车站', '六点提醒我出发去火车站'],
  ['订一个披萨', 'x'],
  ['点外卖', '把外卖加到购物清单'],
  ['音量调大一点', '字大一点'],
  ['录视频', '拍一张照片'],
  ['打電話給媽媽', '六点提醒我给妈妈打电话'],
  ['打開客廳的燈', '六点提醒我打开客厅的灯'],
];
LACKED.splice(LACKED.findIndex(([s]) => s === '订一个披萨'), 1, ['订一张机票', '六点提醒我订机票']);

const NOT_CAUGHT = [
  'how do I call an option?', 'What is a call option', 'call option meaning', 'Call of Duty tips', 'Call Me by Your Name', 'call it a day',
  'How do I turn on the lights in Excel?', 'why do lights flicker?', 'who can call my mum?', 'play chess with me', 'play the role of a barista',
  'order these numbers', 'buy some time', 'order a new one', 'call center jobs pay well', 'order of operations', 'book a summary of Dune', 'what is a good pizza to order?', 'navigate the conversation about salary',
  'take me through the steps', 'take me to the next step', 'text editor recommendations', 'message me the steps', 'send me a poem',
  'how do I pay less tax', 'Should I buy a house or rent?', 'write an email to Priya about Friday', 'remind me to call mum at six',
  'add pizza to my shopping list', 'take a picture', 'start captions', 'bigger letters', 'set a timer for five minutes',
  'how long does it take to drive home', 'turn that into a list', 'play it by ear is a saying, explain it',
  '怎么给妈妈打电话', '打电话的礼仪', '什么是看涨期权', '怎么打开灯', '导航是什么意思', '帮我写一封邮件给小王', '六点提醒我给妈妈打电话', '把牛奶加到购物清单', '字大一点',
];

test('what is not there is said, with the nearest thing that is', async () => {
  for (const [said, offered] of LACKED) {
    const hit = await ask(said);
    assert.equal(hit?.by, 'cant', `${said}: ${hit?.by}`);
    const { reply, still, tool } = await hit.got.feature.run(hit.got.asked, hit.ctx);
    assert.ok(reply.startsWith(/\p{Script=Han}/u.test(said) ? '这个我还没法做。' : "I can't do that yet. "), reply);
    assert.ok(reply.includes(offered), `${said}: ${reply}`);
    assert.equal(still, true);
    assert.equal(tool, undefined, 'nothing is done');
  }
});

test('every sentence it offers is one that a feature takes', async () => {
  for (const [said] of LACKED) {
    const hit = await ask(said), { reply } = await hit.got.feature.run(hit.got.asked, hit.ctx);
    for (const [, offered] of reply.matchAll(/["“]([^"”]+)["”]/g)) {
      const next = await ask(offered);
      assert.ok(next && !['cant', 'assistant'].includes(next.by), `${said} -> ${offered}: ${next?.by}`);
    }
  }
});

test('a question, and what CanUEven can do, is never refused', async () => {
  for (const said of NOT_CAUGHT) {
    assert.equal(lacking(said), null, said);
    assert.notEqual((await ask(said))?.by, 'cant', said);
  }
});

test('what another feature does with the same words stays its own', async () => {
  for (const said of ['send an email to Priya', 'take a photo', '帮我给小王发短信']) assert.ok((await ask(said)) && (await ask(said)).by !== 'cant', said);
});

test('where something connected could do it, nothing new is said', async () => {
  const home = path.join(root, 'home'), tasks = path.join(root, 'tasks');
  const connected = async (folder, id) => {
    fs.mkdirSync(folder);
    const c = connectorsFor(folder), real = c.list;
    c.list = () => [...real(), { id, name: id, kind: 'web', state: 'ready' }];
  };
  await connected(home, 'home');
  await connected(tasks, 'todoist');
  const takes = (said, folder) => cant.match(said, ctxFor(said, folder));
  assert.equal(await takes('turn on the lights', home), null);
  assert.ok(await takes('call mum', home));
  assert.ok(await takes('turn on the lights', tasks));
  const own = path.join(root, 'own');
  await connected(own, 'my-server.example');
  assert.equal(await takes('call mum', own), null);
});
