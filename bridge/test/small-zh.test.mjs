// "撤回" right after a new timer says it was taken back; "看一下提醒" names no timer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { meaning } from '../features/talk.mjs';
import { timerRequest } from '../features/timers.mjs';
import takeback, { noteOrder } from '../features/takeback.mjs';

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
