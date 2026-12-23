// Every sentence that timers, reminders and taking back tell the wearer to say works when it is said.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { featureFor } from '../features/index.mjs';

const SOURCES = ['features/timers.mjs', 'features/reminders.mjs', 'features/takeback.mjs', 'features/calledoff.mjs', 'talk/timer.mjs', 'talk/list.mjs'];
const SUGGESTED = /(?:for example:?|say:|say “|例如[：“]|请说[：“])\s*([a-z0-9\u4e00-\u9fff“][^'`"”}$()?|\\]{3,80}?)(?=[.。”'`"])/g;

test('each suggested sentence is taken by the computer itself, not left to the model', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'said-'));
  const said = new Set(['stop all timers and reminders', 'cancel all timers', 'show my timers', '取消所有计时器和提醒']);
  for (const file of SOURCES) for (const [, one] of fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').matchAll(SUGGESTED)) if (!/===|^wish$/.test(one)) said.add(one.trim());
  assert.ok(said.size > 15, [...said].join(' | '));
  for (const one of ['忘掉这个', 'open Home By', '打开 Home By']) said.delete(one);     // of a note on the display, and an app that is installed
  const timers = [{ seconds: 600, label: 'pasta', left: 500 }, { seconds: 600, label: '煮面', left: 500 }];
  const left = [];
  for (const text of said) {
    const zh = /[\u4e00-\u9fff]/.test(text);
    const ctx = { text, zh, lang: zh ? 'zh-Hans' : 'en', typed: true, tools: true, about: { kind: 'timer', timers }, has: ['timer', 'list'], timers, apps: [{ id: 'home-by', name: 'Home By' }], cfg: {}, folder, zone: 'UTC', script: (t) => t };
    const got = await featureFor(text, ctx);
    if (!got) { left.push(text); continue; }
    if (/(?:timers and reminders|计时器和提醒)$/.test(text)) assert.equal((await got.feature.run(got.asked, got.ctx ?? ctx)).tool?.do, 'stop', text);
  }
  assert.deepEqual(left, [], `of ${said.size}`);
  fs.rmSync(folder, { recursive: true, force: true });
});
