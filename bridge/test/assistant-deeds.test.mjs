// Deeds that were done unasked, or half: what was measured, kept from coming back.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { forget } from '../assistant/index.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'assistant-deeds-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
const say = async (text, there = {}) => {
  forget();
  const zh = /\p{Script=Han}/u.test(text), ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, tools: true, typed: true,
    about: null, mark: '', zone: '', folder, appsFolder: folder, talk: () => [], keepInTalk() {}, stay() {}, ...there, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE' };
  ctx.later = () => ctx;
  const hit = await featureFor(text, ctx);
  if (!hit) return { reply: '', did: [] };
  const r = await hit.feature.run(hit.asked, ctx), t = r.tool, all = [...(t?.kind === 'did' ? t.also ?? [] : t ? [t] : []), ...(r.also ?? []).map((a) => a.tool)];
  return { reply: r.reply, did: all.flatMap((x) => (x.kind === 'timer' ? (x.timers ?? [x]).map((y) => `${x.do} ${x.clock !== undefined ? `clock ${x.clock}` : y.seconds ?? ''}`) : x.kind === 'list' ? [`${x.do} ${(x.items ?? x.add ?? x.off ?? []).join(', ')}`] : [x.kind])) };
};

test('a time of day is never how long a timer runs, and a corrected alarm is still an alarm', async () => {
  for (const text of ['set an alarm for seven, no, half past seven', 'set an alarm for seven, actually half seven', 'set an alarm for half past seven no eight', 'set an alarm for half past seven, sorry, eight']) {
    const r = await say(text); assert.deepEqual(r.did, [], text); assert.match(r.reply, /For an alarm, use your phone/, text);
  }
  // early in the morning: "half past seven" is then the one that comes first; after it, this evening's
  const real = Date.now; Date.now = () => new Date(2026, 11, 22, 6, 0).getTime();
  try { assert.match((await say('set a timer for seven, no, half past seven')).did.join(), /^start clock (450|1170)$/);   } finally { Date.now = real; }            // whichever comes next
  const there = { about: { kind: 'timer', timers: [{ label: '', seconds: 600 }] }, has: ['timer'] };
  for (const text of ['make it half past seven', 'change it to quarter to eight']) assert.deepEqual((await say(text, there)).did, [], text);
  assert.deepEqual((await say('make it seven minutes', there)).did, ['set 420']);
});

test('"add" with only a number or a measure goes on no list', async () => {
  const there = { about: { kind: 'list', title: 'Shopping list', items: [{ text: 'milk' }] }, has: ['list'] };
  for (const text of ['add three hundred', 'another one eighty', 'and add two litres', 'add 300 grams']) {
    for (const where of [there, {}]) { const r = await say(text, where); assert.deepEqual(r.did, [], text); assert.match(r.reply, /^Add .+ to what\?$/, text); }
  }
  assert.doesNotMatch((await say('add two eggs', there)).reply, /to what/);
});

test('several sentences after a list order: every thing goes on', async () => {
  for (const [text, items] of [['add milk to my list and bread', 'milk, bread'], ['add milk to my list. And bread.', 'milk, bread'], ['Add eggs to my list. Bread. Butter.', 'eggs, Bread, Butter'],
    ['Add milk to my list. And add eggs. Also bread.', 'milk, eggs, bread'], ['I need milk and eggs on my list. And butter.', 'milk, eggs, butter']]) assert.deepEqual((await say(text)).did, [`add ${items}`], text);
  const after = { has: ['list'], last: { text: 'add milk to my list', answered: false } };
  assert.deepEqual((await say('and bread', after)).did, ['add bread']);
  assert.deepEqual((await say('and some bread and butter', after)).did, ['add bread, butter']);
  for (const text of ['and why is the sky blue', 'and water the plants']) assert.deepEqual((await say(text, after)).did, [], text);
});
test('a name that is given to somebody goes on no list', async () => {
  const there = { about: { kind: 'list', title: 'Shopping list', items: [{ text: 'milk' }] }, has: ['list'] };
  for (const text of ['call them the Smiths', 'and call them Bob', 'this is Sarah']) assert.deepEqual((await say(text, there)).did, [], text);
  const r = await say('add bread and call them the Smiths', there);
  assert.deepEqual(r.did, ['change bread']); assert.match(r.reply, /Not done: call them the Smiths\./);
});
