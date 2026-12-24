// An app that runs out of time while it is told something: that is said, and the sentence does not go on as an ordinary
// question. The limit is forced here; on a slow computer it is real.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor } from '../features/index.mjs';
import { glassApps } from '../features/glassapps.mjs';
import { SAID } from '../glassapps/runner.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'hears-slow-'));
const ctxFor = (text) => {
  const zh = /\p{Script=Han}/u.test(text), ctx = { text, zh, lang: zh ? 'zh' : 'en', typed: false, tools: true, about: null, zone: 'Europe/Berlin', since: 'x', aside: false, mark: '', encrypted: true, here: false, cancel: null, folder, appsFolder: path.join(folder, 'apps'),
    cfg: { provider: { cloud: false }, workIq: null, chinese: 'simplified' }, script: async (t) => t, talk: () => [], kept: () => false, keepInTalk() {}, stay() {}, forget() {}, apps: () => 0, builderView: () => ({}), model: async () => 'MODEL', write: async () => { throw new Error('No model is asked here.'); } };
  ctx.later = () => ctx;
  return ctx;
};
const { store, runner } = glassApps(ctxFor(''));
const usual = { ms: SAID.ms }, code = store.code.bind(store);
after(() => { runner.end(); fs.rmSync(folder, { recursive: true, force: true }); });

/** limits: what SAID.ms is at each try of the app, the last one from then on. */
async function said(text, limits = [usual.ms]) {
  let tries = 0;
  Object.defineProperty(SAID, 'ms', { configurable: true, get: () => limits[Math.min(tries++, limits.length - 1)] });
  try {
    const ctx = ctxFor(text), got = await featureFor(text, ctx);
    return got ? { who: got.feature.name, ...await got.feature.run(got.asked, ctx) } : { who: '', reply: '' };
  } finally { Object.defineProperty(SAID, 'ms', { configurable: true, writable: true, value: usual.ms }); }
}
const asked = async () => (await said('when did I last water the plants?')).reply;

test('too slow twice: it says so, names the app, and nothing is noted', async () => {
  const before = await asked();
  for (const [text, words] of [['I just watered the plants', /^Last Time took too long\. Say it again\.$/], ['我刚浇了花', /^“.+”.*请再说一次。$/]]) {
    const got = await said(text, [0]);
    assert.equal(got.who, 'hears', `${text} went to ${got.who || 'the model'}: ${got.reply}`);
    assert.match(got.reply, words);
    assert.equal(got.tool, undefined);
  }
  assert.equal(await asked(), before);
});

test('the same when the work of the app is cut off inside its box', async () => {
  store.code = (id) => (id === 'last-time' ? 'app({ start(g) {}, said(g) { for (;;) {} } });' : code(id));
  try {
    const got = await said('I just watered the plants');
    assert.equal(got.who, 'hears', `went to ${got.who || 'the model'}: ${got.reply}`);
    assert.match(got.reply, /took too long/);
  } finally { store.code = code; }
});

test('too slow once: it is tried once more by itself, and noted once', async () => {
  const got = await said('I just watered the plants', [0, usual.ms]);
  assert.equal(got.tool?.kind, 'app', got.reply);
  assert.match(await asked(), /today|just/i);
});

test('as one of two orders: that order is said to have taken too long, and no model is asked', async () => {
  const got = await said('I just watered the plants and set a timer for five minutes', [0]);
  assert.notEqual(got.who, '', 'the sentence went on as a question');
  assert.match(JSON.stringify(got), /Last Time took too long/);
});
