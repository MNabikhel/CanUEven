// Six repairs, each said on the phone and typed into the computer's chat.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import { reminderRequest } from '../features/reminders.mjs';
import { timerRequest, withColon } from '../features/timers.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'six-repairs-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
const WAYS = ['ask', 'chat'];

// lines: what is on the list on the display; timers: the names of those that run
async function say(text, { lines = null, timers = null, way = 'ask' } = {}) {
  const zh = /[\u3400-\u9fff]/u.test(text);
  const about = lines ? { kind: 'list', title: zh ? '清单' : 'List', at: 0, items: lines.map((t) => ({ text: t, done: false })) }
    : timers ? { kind: 'timer', timers: timers.map((label) => ({ seconds: 600, label, left: 500, paused: false })) } : null;
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, here: true, tools: true, typed: way === 'chat',
    about, has: about ? [about.kind] : [], timers: timers ? about.timers : [], mark: '', zone: 'UTC', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => 'NONE', last: null };
  ctx.later = (extra) => ({ ...ctx, ...extra });
  const hit = await featureFor(text, ctx);
  return hit ? hit.feature.run(hit.asked, ctx) : null;
}

test('"remind me to call mum at 1530" is for half past three, and a number of the thing stays', async () => {
  for (const [s, want] of [['remind me to call mum at 1530', 'remind me to call mum at 15:30'], ['remind me to call mum at 0930.', 'remind me to call mum at 09:30.'], ['remind me to call at 1530 please', 'remind me to call at 15:30 please'],
    ['remind me tomorrow to ring the vet at 1700', 'remind me tomorrow to ring the vet at 17:00'], ['remind me to lock the shed at 2245 tonight', 'remind me to lock the shed at 22:45 tonight']]) assert.equal(withColon(s), want, s);
  for (const s of ['remind me to set the oven to 200', 'remind me to set the oven at 2000', 'remind me to read page 930', 'remind me to call 1530', 'remind me to run the microwave at 1000', 'remind me to sell the shares at 1500', 'remind me to read about the fire at 1666',
    'remind me to read about the flood at 1953', 'remind me to call Sam at 930', 'remind me to call the flat at 1200', 'remind me to leave at 1530 sharp at 5 pm', 'remind me to knock at 2400', 'remind me to meet Jo at 1530 Baker Street']) assert.equal(withColon(s), s, s);
  assert.deepEqual(timerRequest('remind me to call mum at 1530'), { kind: 'timer', do: 'clock', h: 15, m: 30, half: 'exact', day: '', label: 'call mum' });
  assert.deepEqual(reminderRequest('remind me to call mum at 1530 tomorrow').time, { h: 15, m: 30, half: 'exact' });
  for (const way of WAYS) assert.equal((await say('remind me to call mum at 1530', { way }))?.reply.startsWith('When?'), false, way);
});

test('"we are out of milk, add bread" adds both to the list', async () => {
  for (const way of WAYS) {
    for (const s of ['we are out of milk, add bread', "we're out of milk and add bread", 'we are out of milk, please get some bread too']) {
      const got = await say(s, { lines: ['eggs'], way });
      assert.deepEqual(got?.tool, { kind: 'list', do: 'change', add: ['milk', 'bread'] }, `${way} ${s}`);
    }
    for (const s of ['we are out of milk, call a plumber', 'we are out of milk, sadly', 'we are out of milk, clear the list', 'we are out of milk, add it up', 'we are out of milk, get the car', 'we are out of milk, add bread and call a plumber', 'we are out of milk, do not add bread']) {
      assert.equal((await say(s, { lines: ['eggs'], way }))?.tool, undefined, `${way} ${s}`);
    }
  }
});

test('帮我加一个任务预算30分钟 is left to the AI, and a clear thing to do still goes on the list', async () => {
  for (const way of WAYS) {
    for (const s of ['帮我加一个任务预算30分钟', '幫我加一個任務預算30分鐘', '加一个任务时长两小时', '新建一个任务优先级高', '加一个任务，预计半小时', '添加一个任务预算']) assert.equal((await say(s, { way }))?.tool, undefined, `${way} ${s}`);
    for (const [s, task] of [['加一个任务给老板回邮件', '给老板回邮件'], ['帮我加一个任务做预算', '做预算'], ['加一个任务预算会议纪要发给老板', '预算会议纪要发给老板'], ['加一个任务时间表发给老板', '时间表发给老板'], ['加一个任务跑步30分钟', '跑步30分钟']]) {
      assert.deepEqual((await say(s, { way }))?.tool?.items, [task], `${way} ${s}`);
    }
  }
});
