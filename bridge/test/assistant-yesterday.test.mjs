// "计时十分钟，昨天提醒我开会": the timer is set, and the rest is named as not done, on every way in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watched } from './fixtures/watch.mjs';

test('the timer is set and yesterday is named', async (t) => {
  const w = await watched(t, { answer: '好的。' }), headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' }, bad = [];
  for (const q of ['计时十分钟，昨天提醒我开会', '计时十分钟,昨天提醒我开会', '计时十分钟 昨天提醒我开会', '计时十分钟，昨天提醒我开会。', '帮我计时十分钟，昨天提醒我开个会']) {
    const got = await w.ask(q, { headers: { 'X-Tools': '1' } }), all = JSON.stringify([got.tool, got.also]);
    if (!/"seconds":600/.test(all) || !/没有做/.test(`${got.reply}`)) bad.push(`ask ${q} -> ${got.reply} ${all}`);
    const res = await w.post('chat/say', { text: q, language: 'zh' }, { from: 'computer', headers });
    const line = JSON.stringify(JSON.parse(res.text.trim().split('\n').at(-1)).line);
    if (!/"seconds":600/.test(line) || !/没有做/.test(line)) bad.push(`chat ${q} -> ${line}`);
  }
  assert.deepEqual(bad, []);
});
