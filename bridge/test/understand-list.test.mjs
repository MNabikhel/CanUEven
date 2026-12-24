// Everyday sentences about shopping and to-do lists, by family. In each family about half must change
// nothing: questions, refusals, talk to other people, what already happened.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { noteThing } from '../features/thread.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'understand-list-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));

// lines: what is on the list on the display; behind: a list is there, but not on the display;
// held: a list kept from before Work IQ went off is on the display; last: what was last done to the list
async function say(text, { lines = null, done = [], behind = false, held = false, last = null } = {}) {
  const zh = /[\u3400-\u9fff]/u.test(text);
  let about = lines && { kind: 'list', title: zh ? '清单' : 'List', at: 0, items: lines.map((t) => ({ text: t, done: done.includes(t) })) };
  if (held) about = { kind: 'list', held: true, title: '', at: 0, items: [] };
  if (about && last) about.last = { kind: 'list', at: Date.now(), ...last };
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, here: true, tools: true, typed: false,
    about, has: about || behind ? ['list'] : [], mark: '', zone: 'UTC', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE', last: null, lastDeed: last ? { at: Date.now(), kinds: ['list'] } : null };
  ctx.later = (extra) => ({ ...ctx, ...extra });
  const hit = await featureFor(text, ctx);
  return hit ? hit.feature.run(hit.asked, ctx) : null;
}
/** The tool that would change a list, or null: showing it changes nothing, nor does a question that waits for a tap. */
const changed = (got) => (got?.tool?.kind === 'list' && got.tool.do !== 'show' ? got.tool : null);
const same = async (all, opts) => { for (const words of all) assert.equal(changed(await say(words, opts)), null, words); };

// ---- "oh and we need lemons too", after an order for a list that is not on the display ----
const ordered = () => noteThing({ feature: 'basics', tools: [{ kind: 'list', do: 'add', items: ['milk'] }] }, { about: null, has: [] });

test('after an order for a list, "and ... too" adds the thing and not the words around it', async () => {
  for (const [words, item] of [
    ['oh and we need lemons too', 'lemons'], ['and we should get lemons too', 'lemons'], ['and we want lemons too', 'lemons'], ['and we also need to grab lemons too', 'lemons'],
    ['and we could do with lemons too', 'lemons'], ['and we have to buy lemons too', 'lemons'], ['oh and get lemons too', 'lemons'], ['and grab some lemons too', 'lemons'],
    ['oh and we need a ladder too', 'ladder'], ['oh and call mum too', 'call mum'], ['oh lemons too', 'lemons'], ['also lemons', 'lemons'], ['and some lemons as well', 'lemons'],
    ['哦对了还要柠檬', '柠檬'], ['我们还要买柠檬', '柠檬'], ['还有柠檬也要', '柠檬'], ['对了还要鸡蛋', '鸡蛋'], ['另外还要鸡蛋', '鸡蛋'],
  ]) {
    ordered();
    assert.deepEqual((await say(words, { behind: true }))?.tool?.items, [item], words);
  }
});

test('after an order for a list, talk that begins with "and" adds nothing', async () => {
  for (const words of [
    'and they need lemons too', 'and we saw lemons too', 'and we had lemons too', "and we don't need lemons too", 'and we need to talk too', 'and we need to leave too',
    'and the kids too', 'oh and mum too', 'and we were there too', 'and she wants lemons too', 'and we need a break too', 'and he got lemons too', 'and it is raining too',
    'oh and that was nice too', 'and we bought lemons too', 'and do we need lemons too?', '还要我去开会', '他们还要柠檬', '还要再等等', '还要你帮忙',
  ]) {
    ordered();
    assert.equal(changed(await say(words, { behind: true })), null, words);
  }
});
