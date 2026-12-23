// Chinese as people say it (features/chinese/): each wish reaches its feature, each question stays a question.
// The sentences are in fixtures/chinese/<area>.json: [{ "s": "...", "want": "basics:start", "has": { "seconds": 120 } }],
// want "" for a sentence that is nobody's: an ordinary question. has: fields of what was asked for.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES, featureFor } from '../features/index.mjs';
import { meaning } from '../features/talk.mjs';
import { timerRequest } from '../features/timers.mjs';
import takeback, { noteOrder } from '../features/takeback.mjs';
import { connectorsFor } from '../connectors/index.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-chinese-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const folder = path.join(root, 'kept');
fs.mkdirSync(folder);
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, items: [] }));
await connectorsFor(folder).addExample();
const maker = { answering: () => '', current: () => ({ id: '', open: false }), names: () => [], jobs: () => [], job: () => null, news: () => ({ state: 'gone' }), look() {}, passed() {} };

// without the layers for loose talk (features/talk.mjs, assistant.mjs; their own tests): these files hold the rules
// that know a wish word for word, and features/chinese/
const RULES = FEATURES.filter((f) => !f.talks);
async function taken(s) {
  const got = await featureFor(s, { text: s, zh: true, lang: 'zh', typed: true, tools: true, folder, appsFolder: path.join(root, 'apps'), script: (t) => t, about: null, cfg: { workIq: false }, maker, later: () => ({ lang: 'zh', script: (t) => t, folder, appsFolder: path.join(root, 'apps'), cfg: { workIq: false } }) }, RULES);
  return got ? { who: `${got.feature.name}:${got.asked.kind ? `${got.asked.kind}.` : ''}${got.asked.do}`, asked: got.asked } : { who: '', asked: {} };
}
const dir = fileURLToPath(new URL('./fixtures/chinese/', import.meta.url));
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  test(`said in Chinese: ${file.replace('.json', '')}`, async () => {
    const wrong = [];
    for (const { s, want, has = {} } of JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))) {
      const got = await taken(s);
      const miss = Object.entries(has).filter(([k, v]) => JSON.stringify(got.asked[k] ?? got.asked.app?.[k]) !== JSON.stringify(v));
      if (got.who !== want || miss.length) wrong.push(`${s} -> ${got.who || '(a question)'} ${miss.length ? JSON.stringify(got.asked) : ''}, wanted ${want || '(a question)'} ${JSON.stringify(has)}`);
    }
    assert.deepEqual(wrong, []);
  });
}

test('times of the calendar are said the Chinese way on a phone with twelve hours', async () => {
  for (const [lang, s] of [['zh', '我明天有什么行程'], ['zh-Hant', '我明天有什麼行程'], ['zh', '我什么时候有空'], ['zh', '帮我准备下一个会议'], ['zh', '我的下一个会议是什么']]) {
    const ctx = { text: s, zh: true, lang, typed: true, tools: true, hour12: true, encrypted: true, folder, appsFolder: path.join(root, 'apps'), script: (t) => t, cfg: { workIq: false }, maker, mark: '', keepInTalk: () => () => {}, talk: () => [], kept: () => false, stay() {}, shows() {} };
    ctx.later = () => ctx;
    const got = await featureFor(s, ctx), { reply } = await got.feature.run(got.asked, ctx);
    assert.doesNotMatch(reply, /\d ?[AP]M\b/, s);
  }
});

test('撤回 after a new timer says it was taken back', () => {
  const about = { kind: 'timer', timers: [{ seconds: 600, label: '', left: 599 }], last: { kind: 'timer', did: 'start', label: '', at: Date.now() } };
  assert.equal(meaning('撤回', { about, has: ['timer'], last: null, apps: [], calendar: false }).reply, '已撤回。');
});

test('一下 is not the name of a timer', () => {
  assert.deepEqual(timerRequest('看一下提醒'), { kind: 'timer', do: 'show' });
});

test('the same through 撤回 of the order just given', async () => {
  const timer = { kind: 'timer', do: 'start', seconds: 600 }, ctx = { tools: true, zh: true, lang: 'zh', has: [], about: null };
  noteOrder({ feature: 'basics', tools: [timer] }, ctx);
  const now = { ...ctx, has: ['timer'], about: { kind: 'timer', timers: [{}], last: { kind: 'timer', did: 'start', at: Date.now() } } };
  assert.equal((await takeback.run(takeback.match('撤回', now), now)).reply, '已撤回。');
});
