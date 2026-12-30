// "Cancel my 9:30 alarm": a reminder for a time of day has no other name, so it is stopped by that time.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FEATURES, featureFor } from '../features/index.mjs';
import timerTool from '../glasses/timer.js';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'stop-at-time-'));
after(() => fs.rmSync(folder, { recursive: true, force: true }));
fs.writeFileSync(path.join(folder, 'remembered.json'), JSON.stringify({ on: true, encryptedOnly: true, items: [] }));
// a Wednesday, 08:00 UTC
const NOW = Date.UTC(2026, 11, 23, 8, 0);
const at = (day, h, m) => Date.UTC(2026, 11, day, h, m);
const alarm = (h, m, label = '') => ({ seconds: 3600, label, left: 600, at: true, clock: h * 60 + m });
const kept = (day, h, m, label = '') => ({ id: `${day}-${h}-${m}-${label}`.replace(/\W/g, ''), at: at(day, h, m), label });

async function say(text, { timers = [], reminders = [], typed = false, more = {} } = {}) {
  const zh = /[\u3400-\u9fff]/u.test(text);
  fs.writeFileSync(path.join(folder, 'reminders.json'), JSON.stringify({ items: reminders }));
  const ctx = { text, zh, lang: zh ? 'zh' : 'en', cfg: { provider: { cloud: false, name: 'LM Studio' }, llmUrl: 'http://127.0.0.1:1234/v1', builder: {} }, script: async (t) => t, encrypted: true, here: true, tools: true, typed,
    about: null, timers, has: timers.length ? ['timer'] : [], mark: '', zone: 'UTC', folder, appsFolder: path.join(folder, 'apps'), talk: () => [], keepInTalk() {}, stay() {}, features: FEATURES, apps: () => 0, maker: { names: () => [], answering: () => false, passed() {}, jobs: () => [], current: () => ({}) }, write: async () => { throw new Error(`the AI was asked: ${text}`); }, last: null, ...more };
  ctx.later = (extra) => ({ ...ctx, ...extra });
  const real = Date.now;
  Date.now = () => NOW;
  try {
    const hit = await featureFor(text, ctx);
    return hit ? await hit.feature.run(hit.asked, ctx) : null;
  } finally { Date.now = real; }
}
const stops = (got, ...clock) => assert.deepEqual(got?.tool, { kind: 'timer', do: 'stop', clock }, JSON.stringify(got));

const SENTENCES = ['cancel my 9:30 alarm', 'cancel timer 930', 'cancel my alarm for 930', 'cancel the 9:30 reminder', 'can you stop the 9:30 timer please', 'turn off the alarm at 9:30',
  'cancel the alarm for half past nine', '取消九点半的闹钟', '把九点半的闹钟取消', '关掉九点半的提醒', '取消九點半的鬧鐘', '取消9:30的闹钟'];

test('the one thing set for that time is stopped, and nothing else', async () => {
  const timers = [alarm(9, 30), alarm(10, 0), { seconds: 570, label: '', left: 100 }];
  for (const words of SENTENCES) for (const typed of [false, true]) stops(await say(words, { timers, typed }), 570);
  stops(await say('cancel my 9 o\'clock alarm', { timers: [alarm(21, 0)] }), 1260);
  stops(await say('cancel my 9 pm alarm', { timers: [alarm(9, 0), alarm(21, 0)] }), 1260);
  stops(await say('取消晚上九点半的闹钟', { timers: [alarm(9, 30), alarm(21, 30)] }), 1290);
  for (const words of ['九点半的闹钟取消', '把九点半那个闹钟关了', '不要九点半的闹钟了', 'switch off my 9:30 a.m. alarm']) stops(await say(words, { timers }), 570);
  stops(await say('cancel my 9:30 alarm', { more: { alarms: [alarm(9, 30)] }, typed: true }), 570);
});

test('nothing is set for that time: said here, and nothing is stopped', async () => {
  for (const timers of [[], [alarm(10, 0)], [{ seconds: 600, label: 'pasta', left: 100 }]]) {
    for (const words of ['cancel my 9:30 alarm', 'cancel timer 930', 'cancel my alarm for 930']) assert.deepEqual(await say(words, { timers }), { reply: 'Nothing is set for 9:30.' }, words);
    assert.deepEqual(await say('取消九点半的闹钟', { timers }), { reply: '没有设在 9:30 的提醒。' });
  }
  assert.deepEqual(await say('cancel my 9:30 pm alarm', { timers: [alarm(9, 30)] }), { reply: 'Nothing is set for 9:30 PM.' });
  assert.deepEqual(await say('cancel tomorrow\'s 9:30 alarm', { timers: [alarm(9, 30)] }), { reply: 'Nothing is set for 9:30 tomorrow.' });
});

test('more than one at that time: asked which', async () => {
  for (const timers of [[alarm(9, 30), alarm(21, 30)], [alarm(9, 30, 'call Sam'), alarm(9, 30, 'lock up')]]) {
    const got = await say('cancel my 9:30 alarm', { timers });
    assert.deepEqual(got.tool.clock, [...new Set(timers.map((t) => t.clock))], JSON.stringify(got));
    assert.match(got.reply, /^More than one is set for 9:30\. Choose the one to stop:/);
  }
  const got = await say('cancel my 9:30 alarm', { reminders: [kept(23, 9, 30, 'Call Sam'), kept(23, 21, 30, 'Lock up')] });
  assert.equal(got.tool, undefined);
  assert.match(got.reply, /More than one is set for 9:30\. Nothing was changed\.\n.*9:30\nCall Sam\n.*21:30\nLock up\nSay it again with am or pm\./);
  const same = await say('cancel my 9:30 am alarm', { reminders: [kept(23, 9, 30, 'Call Sam'), kept(23, 9, 30, 'Lock up')] });
  assert.match(same.reply, /Say the words of the one you mean, for example: cancel the Call Sam reminder/);
  assert.equal((await say('cancel the Call Sam reminder', { reminders: [kept(23, 9, 30, 'Call Sam'), kept(23, 9, 30, 'Lock up')] })).tool?.kind, 'reminders');
});

test('a reminder kept on the computer: today\'s by its time, another day\'s when the day is said or it is the only one', async () => {
  const removes = (got, words) => { assert.equal(got?.tool?.kind, 'reminders', JSON.stringify(got)); assert.match(got.tool.text, words); assert.equal(got.tool.count, 1); };
  const reminders = [kept(23, 9, 30, 'Today'), kept(24, 9, 30, 'Thursday'), kept(25, 9, 30, 'Friday')];
  for (const typed of [false, true]) {
    removes(await say('cancel my 9:30 alarm', { reminders, typed }), /Today/);
    removes(await say('cancel my 9:30 alarm tomorrow', { reminders, typed }), /Thursday/);
    removes(await say('cancel Friday\'s 9:30 reminder', { reminders, typed }), /Friday/);
    removes(await say('取消明天九点半的闹钟', { reminders, typed }), /Thursday/);
  }
  removes(await say('cancel my 9:30 alarm', { reminders: [kept(25, 9, 30, 'Friday')] }), /Friday/);
  const two = await say('cancel my 9:30 alarm', { reminders: reminders.slice(1) });
  assert.equal(two.tool, undefined);
  assert.match(two.reply, /Say it again with the day/);
  // one on the glasses today comes before one for another day
  stops(await say('cancel my 9:30 alarm', { timers: [alarm(9, 30)], reminders: reminders.slice(1) }), 570);
});

test('what names no time of day is as before', async () => {
  const timers = [alarm(9, 30), { seconds: 600, label: 'Room 930', left: 100 }];
  assert.deepEqual((await say('cancel timer 930', { timers }))?.tool, { kind: 'timer', do: 'stop', name: 'Room 930' });
  assert.deepEqual((await say('cancel the 10 minute timer', { timers }))?.tool, { kind: 'timer', do: 'stop', length: 600, timer: true });      // timer: true: never the alarm of 9:30
  for (const words of ['cancel one alarm', 'stop timer 2', 'cancel the 9:30 meeting reminder', 'cancel my alarm', '取消九点半的会议提醒', 'cancel 2 alarms', '取消两个闹钟', '九点半的会议取消']) assert.equal((await say(words, { timers }))?.tool?.clock, undefined, words);
});

test('the glasses say the time of day of a reminder, and stop the one meant by it', () => {
  let shown = '';
  const tool = timerTool.create({ now: () => Date.now(), open: () => true, isOpen: () => true, leave() {}, tell: (t) => { shown = t; return true; }, takeOver() {}, waiting: () => '' });
  const later = (min) => { const d = new Date(Date.now() + min * 60000); d.setSeconds(0, 0); return d; };
  const [a, b] = [later(60), later(120)], clock = (d) => d.getHours() * 60 + d.getMinutes();
  tool.take({ kind: 'timer', do: 'start', lang: 'en', timers: [a, b].map((d) => ({ seconds: 3600, label: '', at: d.getTime(), clock: clock(d) })) });
  tool.take({ kind: 'timer', do: 'start', lang: 'en', seconds: 600, label: 'rice' });
  assert.deepEqual(tool.about().timers.map((t) => t.clock), [undefined, clock(a), clock(b)]);
  tool.take({ kind: 'timer', do: 'stop', lang: 'en', clock: [clock(b)] });
  assert.match(shown, /stopped/);
  assert.deepEqual(tool.about().timers.map((t) => t.clock), [undefined, clock(a)]);
});
