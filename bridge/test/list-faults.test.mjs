// Six things that lists did wrong. Each is said on the phone and typed into the computer's chat.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';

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
