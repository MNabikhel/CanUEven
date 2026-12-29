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

// English with a Chinese word in it: features/chinese/clock.mjs took "remind me" at its start for its own and lost the time
const inEnglish = async (s, more = {}) => {
  const got = await featureFor(s, { text: s, zh: false, lang: 'en', typed: true, tools: true, zone: 'UTC', folder, appsFolder: path.join(root, 'apps'), script: (t) => t, about: null, cfg: { workIq: false }, maker, later: () => ({ lang: 'en', script: (t) => t, folder, appsFolder: path.join(root, 'apps'), cfg: { workIq: false } }), kept: () => true, before: null, ...more }, RULES);
  return got ? { who: `${got.feature.name}:${got.asked.do}`, asked: got.asked } : { who: '', asked: {} };
};
test('an English reminder with a Chinese word in it keeps its time and its words', async () => {
  for (const [s, who, has] of [
    ['remind me in ten minutes to buy 牛奶', 'basics:start', { seconds: 600, label: 'buy 牛奶', remind: true }], ['remind me to buy 牛奶 in ten minutes', 'basics:start', { seconds: 600, label: 'buy 牛奶' }],
    ['remind me in an hour to buy 雞蛋', 'basics:start', { seconds: 3600, label: 'buy 雞蛋' }], ['remind me at 3pm to call 妈妈', 'basics:clock', { h: 3, half: 'pm', label: 'call 妈妈' }],
    ['remind me at five to call 媽媽', 'basics:clock', { h: 5, label: 'call 媽媽' }], ['remind me tonight at eight to call 妈妈', 'basics:clock', { h: 8, half: 'pm', label: 'call 妈妈' }],
    ['remind me tomorrow at 3pm to call 妈妈', 'reminders:set', { day: { plus: 1 }, label: 'call 妈妈' }], ['remind me on Thursday at nine to call 妈妈', 'reminders:set', { label: 'call 妈妈' }],
    ['remind me that 妈妈 likes tea', 'kept:keep', {}], ['remind me to buy 牛奶', 'basics:when', {}],
    // asked politely in Chinese first
    ['请 remind me at 3pm to call 妈妈', 'basics:clock', { h: 3, half: 'pm', label: 'call 妈妈' }], ['麻煩 remind me tomorrow at 3pm to call 媽媽', 'reminders:set', { day: { plus: 1 }, label: 'call 媽媽' }], ['帮我 remind me in ten minutes to call mum', 'basics:start', { seconds: 600, label: 'call mum' }],
    // the time said in Chinese goes on being read
    ['remind me 三点 to call mum', 'basics:clock', { h: 3 }], ['remind me 下午三点 to call mum', 'basics:clock', { h: 3, half: 'pm' }],
  ]) {
    const got = await inEnglish(s);
    assert.equal(got.who, who, s);
    for (const [k, v] of Object.entries(has)) assert.deepEqual(got.asked[k], v, `${s}: ${k}`);
  }
  for (const s of ['do not remind me at 3pm to call 妈妈', "don't remind me to call 妈妈", 'did you remind me to buy 牛奶?', 'remind me what 牛奶 means', 'remind me how to say 牛奶']) assert.equal((await inEnglish(s)).who, '', s);
});
test('a reminder with a Chinese name is moved by it in an English sentence', async () => {
  const about = { kind: 'timer', timers: [{ seconds: 600, label: 'call 妈妈', left: 599, at: true, clock: 900 }] };
  const { who, asked } = await inEnglish('move the 妈妈 reminder to four', { about });
  assert.deepEqual([who, asked.name, asked.found?.length, asked.when?.time?.h], ['reminders:move', '妈妈', 1, 4]);
  // written the other way than it was set
  assert.equal((await inEnglish('move the 媽媽 reminder to four', { about })).asked.found?.length, 1);
  for (const s of ['do not move the 妈妈 reminder to four', 'did you move the 妈妈 reminder to four?']) assert.notEqual((await inEnglish(s, { about })).who, 'reminders:move', s);
});
