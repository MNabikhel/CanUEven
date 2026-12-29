// Chinese sentences that went wrong when testers used CanUEven for a day, and their nearest neighbours that must stay as they were:
// "帮我记着…" without a comma, an order to delete that is taken back, and Traditional characters on every screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor } from '../features/index.mjs';
import { keptAfterAll } from '../features/reminders.mjs';
import { FILE } from '../features/kept.mjs';
import { claimsDeed } from '../assistant/meant.mjs';
import { withHold, keys } from '../glasses/menu.js';
import { watched } from './fixtures/watch.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'chinese-said-')), LIST = { kind: 'list', title: '购物清单', at: 0, items: ['牛奶', '鸡蛋', '面包'].map((text) => ({ text, done: false })) };
fs.mkdirSync(path.join(folder, 'kept'), { recursive: true }); fs.writeFileSync(path.join(folder, FILE), JSON.stringify({ on: true, items: [] }));
test.after(() => fs.rmSync(folder, { recursive: true, force: true }));
/** What the rules make of a sentence: { name, tool, reply }, or null where the AI gets it. */
const said = async (text, about = null) => {
  const ctx = { text, zh: true, lang: 'zh', tools: true, typed: false, folder, cfg: { provider: {} }, has: ['timer', 'list'], about, script: async (t) => t, talk: () => [] };
  const got = await featureFor(text, ctx); return got && { name: got.feature.name, ...(await got.feature.run(got.asked, ctx)) };
};

test('"帮我记着…" is offered as a note, as "帮我记住…" is; what is no thing to keep stays with the AI', async () => {
  for (const [text, keeps] of [['帮我记着钥匙在抽屉里', '钥匙在抽屉里'], ['幫我記著鑰匙在抽屜裡', '鑰匙在抽屜裡'], ['记着牛奶在冰箱里', '牛奶在冰箱里'], ['請幫我記著車停在三樓', '車停在三樓'], ['帮我记着点心在柜子里', '点心在柜子里'], ['帮我记着小陈喜欢喝点红茶', '小陈喜欢喝点红茶']]) {
    const got = await said(text); assert.equal(got?.name, 'kept', text); assert.match(got.reply, /要记下这个吗/, text); assert.ok(got.reply.includes(keeps), got.reply);
  }
  for (const text of ['帮我记着点时间', '记着单词的方法有哪些', '他还记着那件事', '记着别人名字的方法是什么', '记着', '帮我记着了吗', '你还记着我的生日吗', '记着带伞有用吗', '记着，下次别这样', '记着别迟到', '帮我记着明天三点开会']) assert.notEqual((await said(text))?.name, 'kept', text);
});

test('"好，记下来" does not offer the word 好 as a note', async () => {
  for (const text of ['好，记下来', '好的，记下来吧', '好的，記下來', '好，记住', '是的，记下来', '對，記一下', '行，记下来']) assert.notEqual((await said(text))?.tool?.do, 'keep', text);
  for (const text of ['牛奶在门口，记下来', '好，记住钥匙在抽屉里']) assert.equal((await said(text))?.tool?.do, 'keep', text);
});

test('an answer that claims to have noted something is not left standing; one that only talks about notes is', () => {
  for (const reply of ['我已经记住了：钥匙在抽屉里。', '已记住', '已为你记录：钥匙在抽屉里。', '我已经记住了。', '已经记住了，钥匙在抽屉里。', '我已经帮你记下了，钥匙在抽屉里。', '我已經記住了：鑰匙在抽屜裡。', '已為你記錄：鑰匙在抽屜裡。']) assert.equal(claimsDeed('帮我记着钥匙在抽屉里', reply), true, reply);
  for (const [text, reply] of [['钥匙放在哪里好？', '放在固定的地方，你就记住了。'], ['讲讲图灵', '历史已经记住了他的名字。'], ['讲讲图灵', '他的成就已被记录在书中。'], ['介绍一下日记', '很多人已经记录了自己的生活。'], ['我记不住单词怎么办', '等你已经记住了，再学新的。']]) assert.equal(claimsDeed(text, reply), false, reply);
});

test('an order to delete that is taken back with "don\'t delete" does nothing', async () => {
  for (const text of ['把鸡蛋删掉，不行，别删', '把面包删掉，不，别删', '把酱油删掉，等等，别删', '把苹果去掉，还是别去掉了', '把香蕉删掉，先别删', '把葱划掉，不要划', '把牛奶删掉，别删了', '把大米勾掉，别勾', '把酱油去掉，不对，别去掉', '把雞蛋刪掉，不行，別刪', '把醬油劃掉，還是別劃了', '取消计时器，等等，别取消', '停止計時，別停']) {
    assert.equal(keptAfterAll(text), 'all', text); const got = await said(text, LIST); assert.equal(got?.name, 'takeback', text); assert.equal(got.tool, undefined, text);
  }
  // the opposite: these still delete, or are about something else
  for (const text of ['把鸡蛋删掉', '把鸡蛋删掉，不要了', '把鸡蛋删掉，等等，还有牛奶', '把鸡蛋删掉，别删牛奶', '把鸡蛋删掉，不对，删牛奶', '取消计时器，不用了', '加鸡蛋，别删牛奶', '停止计时，别的那个']) assert.notEqual(keptAfterAll(text), 'all', text);
  assert.deepEqual((await said('把鸡蛋删掉', LIST)).tool.off, ['鸡蛋']);
});

test('the lowest line says "Hold: talk" in the characters of the rest of it', () => {
  for (const line of ['輕點：暫停   上下滑：加減1分鐘   點兩下：關閉', '輕點：繼續   上滑：加1分鐘   點兩下：刪除', keys('zh-Hant', 'tick', 'more', 'back')]) assert.match(withHold(line), /按住：說話/, line);
  for (const line of ['轻点：暂停   上下滑：加减1分钟   点两下：关闭', keys('zh', 'tick', 'more', 'back')]) assert.match(withHold(line), /按住：说话/, line);
  assert.match(withHold(keys('en', 'tick', 'move', 'back')), /Hold: talk/);
});

test('with Traditional characters chosen, the list and the interpreter are sent in them; with Simplified they are not', async (t) => {
  const { default: OpenCC } = await import('opencc-js').then((m) => ({ default: m })), turn = OpenCC.Converter({ from: 'cn', to: 'tw' });
  const simplifiedIn = (v) => { const all = JSON.stringify(v, (k, x) => (['asked', 'heard', 'own', 'listening', 'intro', 'code', 'type', 'online'].includes(k) ? undefined : x)); return [...all].filter((c) => turn(c) !== c && !/[台里后只面发干系复]/u.test(c)).join(''); };
  const w = await watched(t, { env: { STT_CHINESE: 'traditional' } });
  for (const [text, want] of [['把牛奶加到購物清單', null], ['購物清單：牛奶、雞蛋和麵包', '購物清單'], ['行李清單：牙刷、充電器', '行李清單'], ['西班牙語翻譯', null], ['日語翻譯', null], ['打開翻譯', null]]) {
    const got = await w.ask(text); assert.ok(got.tool, `${text}: ${JSON.stringify(got)}`); assert.equal(simplifiedIn(got.tool), '', `${text}: ${JSON.stringify(got.tool)}`); if (want) assert.equal(got.tool.title, want);
  }
  assert.match((await w.ask('日語翻譯')).tool.them.note, /小模型翻譯日語效果較差/);
  const plain = await watched(t, { env: { STT_CHINESE: 'simplified' } });
  assert.equal((await plain.ask('购物清单：牛奶、鸡蛋和面包')).tool.title, '购物清单'); assert.equal((await plain.ask('西班牙语翻译')).tool.them.name, '西班牙语');
  assert.equal((await w.ask('packing list: socks, tent')).tool.title, 'Packing list');
});

test('a line by its number, some of a thing, and "don\'t delete" while a list is open', async () => {
  for (const [text, change, lines] of [['删掉第二个', 'off', ['鸡蛋']], ['去掉第二个', 'off', ['鸡蛋']], ['把第三个删掉', 'off', ['面包']], ['打勾第二个', 'tick', ['鸡蛋']], ['划掉第三个', 'tick', ['面包']], ['删掉第一个', 'off', ['牛奶']], ['删掉最后一个', 'off', ['面包']]]) assert.deepEqual((await said(text, LIST))?.tool?.[change], lines, text);
  const none = await said('删掉第五个', LIST); assert.ok(!none?.tool?.off?.some((x) => LIST.items.some((i) => i.text === x)), JSON.stringify(none));
  for (const [text, item] of [['加两个苹果', '两个苹果'], ['加两瓶水', '两瓶水'], ['加三个鸡蛋', '三个鸡蛋']]) assert.deepEqual((await said(text, LIST))?.tool?.items ?? (await said(text, LIST))?.tool?.add, [item], text);
  for (const text of ['加两分钟', '加两分', '加五等于几', '加三个小时', '加两个人进群', '加一个按钮', '加十个俯卧撑', '加两个按钮', '加两个玩家']) { const got = await said(text, LIST); assert.ok(got?.tool?.kind !== 'list', `${text}: ${JSON.stringify(got)}`); }
  for (const text of ['鸡蛋别删', '牛奶别去掉', '别把牛奶删了', '不要把鸡蛋删掉', '把酱油去掉，不对，别去掉']) { const got = await said(text, LIST); assert.equal(got?.tool, undefined, text); assert.doesNotMatch(got?.reply ?? '', /清单上没有/, text); }
});

test('"我改主意了" behind an order is no line of the list: what was to be added is not, and what was to go goes', async () => {
  for (const text of ['加苹果，我改主意了', '加苹果，算了', '再加香蕉，我改变主意了', '加蘋果，我改主意了', '把苹果加到清单，我改主意了', '把苹果加到购物清单，我改主意了', '把蘋果加到購物清單，我改主意了', '购物清单：苹果，我改主意了', '定五分钟计时器，我改主意了']) {
    const got = await said(text, LIST); assert.ok(got, text); assert.equal(got.tool, undefined, `${text}: ${JSON.stringify(got)}`);
  }
  // behind an order to remove or stop it is the reason, as it is in English
  for (const text of ['把鸡蛋删掉，我改主意了', '我改主意了，把鸡蛋删掉', '删掉鸡蛋，我改变主意了']) assert.deepEqual((await said(text, LIST))?.tool, { kind: 'list', do: 'change', off: ['鸡蛋'] }, text);
  assert.equal((await said('停止计时，我改主意了')).tool.do, 'stop');
  // alone, or in talk about it, it is for the AI; and what only looks like it is a line as before
  for (const text of ['我改主意了', '他改主意了怎么办', '怎么让他改主意']) assert.equal(await said(text, LIST), null, text);
  assert.deepEqual((await said('把鸡蛋换成豆腐', LIST)).tool.swap, [{ from: '鸡蛋', to: '豆腐' }]);
  assert.deepEqual((await said('加苹果', LIST)).tool.add, ['苹果']);
});
