// Six things that lists did wrong. Each is said on the phone and typed into the computer's chat.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { noteThing } from '../features/thread.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'list-faults-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
const WAYS = ['ask', 'chat'];

// lines: what is on the list on the display; behind: a list is there, but not on the display
async function say(text, { lines = null, behind = false, way = 'ask', more = {} } = {}) {
  const zh = /[\u3400-\u9fff]/u.test(text), about = lines && { kind: 'list', title: zh ? '清单' : 'List', at: 0, items: lines.map((t) => ({ text: t, done: false })) };
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, here: true, tools: true, typed: way === 'chat',
    about, has: about || behind ? ['list'] : [], mark: '', zone: 'UTC', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE', last: null, ...more };
  ctx.later = (extra) => ({ ...ctx, ...extra });
  const hit = await featureFor(text, ctx);
  return hit ? hit.feature.run(hit.asked, ctx) : null;
}

test('"we are out of butter" takes nothing off and puts butter on', async () => {
  for (const lines of [['we need lemons'], ['lemons'], ['we need lemons', 'eggs']]) {
    for (const words of ['we are out of butter', 'oh we are out of butter', 'we are running low on butter', 'we are all out of butter']) {
      assert.deepEqual((await say(words, { lines }))?.tool, { kind: 'list', do: 'change', add: ['butter'] }, `${words} on ${lines}`);
    }
  }
  for (const words of ['we are off to the shops', 'we are out of the house', 'she is out of town', 'we are out of time']) {
    assert.equal((await say(words, { lines: ['we need lemons'] }))?.tool, undefined, words);
  }
});

test('"oh and we need lemons too" after an order for a list adds lemons, and 还要买面包 adds 面包', async () => {
  noteThing({ feature: 'basics', tools: [{ kind: 'list', do: 'add', items: ['milk'] }] }, { about: null, has: [] });
  for (const way of WAYS) for (const [words, item] of [['oh and we need lemons too', 'lemons'], ['and we also need some lemons as well', 'lemons'], ['also we need batteries too', 'batteries'],
    ['还要买面包', '面包'], ['還要買麵包', '麵包'], ['还有买两盒牛奶', '两盒牛奶']]) {
    const got = await say(words, { behind: true, way });
    assert.deepEqual(got?.tool?.items, [item], `${way}: ${words} ${JSON.stringify(got)}`);
  }
  // nothing that everybody buys, or nothing to buy at all: left as it was said
  for (const [words, item] of [['还要买车', '买车'], ['and the oat milk too', 'oat milk']]) assert.deepEqual((await say(words, { behind: true }))?.tool?.items, [item], words);
});
