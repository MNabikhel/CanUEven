// What a first-day tester found in Chinese, in both scripts: an app's own shown phrase, emptying a list, words that take
// back, forgetting by description, lines named after the list, and talk of the past that must start nothing.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as OpenCC from 'opencc-js';
import { FEATURES, featureFor } from '../features/index.mjs';

const tw = OpenCC.Converter({ from: 'cn', to: 'tw' }), cn = OpenCC.Converter({ from: 'tw', to: 'cn' });
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'first-day-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [{ id: 'a', at: Date.now(), kind: 'said', text: '我的车停在三楼' }] }));

async function say(text, { trad = false, has = ['list'], shown = false } = {}) {
  const ctx = { text, zh: true, lang: trad ? 'zh-Hant' : 'zh', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => (trad ? tw(t) : cn(t)), encrypted: true, tools: true, typed: true,
    about: shown ? { kind: 'list', title: '清单', items: [{ text: '牛奶' }, { text: '鸡蛋' }] } : null, has, mark: '', zone: '', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE' };
  ctx.later = (more) => ({ ...ctx, ...more });
  const hit = await featureFor(text, ctx);
  if (!hit) return null;
  return { by: hit.feature.name, ...(await hit.feature.run(hit.asked, ctx)) };
}
const both = (text) => [[text, false], [tw(text), true]];

test('every included app opens with the phrase its page shows, also one whose name is a question', async () => {
  const included = new URL('../glassapps/included/', import.meta.url);
  for (const id of fs.readdirSync(included)) {
    const { zh } = JSON.parse(fs.readFileSync(new URL(`${id}/about.json`, included), 'utf8'));
    for (const [text, trad] of [...both(`打开${zh.name}`), [tw(`开启${zh.name}`), true]]) assert.equal((await say(text, { trad }))?.tool?.app?.id, id, text);
  }
  for (const [text, trad] of both('怎么打开几点下班')) assert.equal(await say(text, { trad }), null, text);
});

test('a list that is held but not shown is emptied; a question about it does nothing', async () => {
  for (const words of ['清空购物清单', '清空清单', '把清单全部删掉']) for (const [text, trad] of both(words)) assert.equal((await say(text, { trad }))?.tool?.clear, true, text);
  for (const words of ['怎么清空清单', '清单清空了吗', '我删掉清单了']) for (const [text, trad] of both(words)) assert.equal(await say(text, { trad }), null, text);
});

test('more words that take back', async () => {
  for (const words of ['刚刚那个收回', '收回刚刚那个', '复原']) for (const [text, trad] of both(words)) assert.equal((await say(text, { trad }))?.by, 'takeback', text);
});

test('forgetting by description and asking what is noted', async () => {
  for (const words of ['忘掉我的车停在哪里', '忘记我停车的位置', '忘记刚刚记的事']) for (const [text, trad] of both(words)) { const got = await say(text, { trad }); assert.ok(got === null ? words.includes('刚刚') : got.tool?.do === 'forget', `${text} ${JSON.stringify(got)}`); }
  for (const [text, trad] of both('记事里有什么')) assert.equal((await say(text, { trad }))?.tool?.do, 'show', text);
});

test('a line named after the list is that line', async () => {
  for (const words of ['删掉清单上的鸡蛋', '把清单上的鸡蛋删了', '删掉清单里的鸡蛋']) for (const [text, trad] of both(words)) assert.deepEqual((await say(text, { trad, shown: true }))?.tool?.off, ['鸡蛋'], text);
  assert.deepEqual((await say('删掉清单上的牛奶', { shown: true })).tool.off, ['牛奶']);
});

test('talk of what was done earlier starts and changes nothing', async () => {
  for (const words of ['我昨天设了一个十分钟的计时器', '我已经设了十分钟的计时器了', '我昨天定过十分钟的闹钟', '刚才计时了五分钟', '我设过一个十分钟的计时器', '昨天我煮蛋计时了十分钟', '已经把鸡蛋从清单删掉了', '我刚才把牛奶加到清单里了']) {
    for (const [text, trad] of both(words)) assert.equal(await say(text, { trad, shown: true }), null, text);
  }
  for (const [text, trad] of both('刚才说错了，计时五分钟')) assert.equal((await say(text, { trad }))?.tool?.do, 'start', text);
});
