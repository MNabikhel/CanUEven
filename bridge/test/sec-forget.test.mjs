// Forgetting, as docs/security.md promises it, with the real bridge running and watched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { watched, watchEnv } from './fixtures/watch.mjs';

/** A computer that slept: the clock is an hour on, and no timer has had its turn yet. sleep() does it. */
function sleeper(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sleeper-')), flag = path.join(dir, 'slept'), hook = path.join(dir, 'clock.mjs');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(hook, `import fs from 'node:fs';\nconst real = Date.now;\nDate.now = () => real() + (fs.existsSync(${JSON.stringify(flag)}) ? 3600000 : 0);\n`);
  return { options: `--import=${pathToFileURL(hook).href}`, sleep: () => fs.writeFileSync(flag, '') };
}

test('a sentence typed on the computer after it slept past the idle time finds the conversation forgotten', async (t) => {
  const clock = sleeper(t), marks = ['Quastelhof'];
  const log = path.join(os.tmpdir(), `sec-forget-${process.pid}.jsonl`);
  t.after(() => fs.rmSync(log, { force: true }));
  const watch = watchEnv(log, marks);
  const w = await watched(t, { marks, env: { ...watch, NODE_OPTIONS: `${watch.NODE_OPTIONS} ${clock.options}` } });
  const headers = { origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  const say = async (text) => (await w.post('chat/say', { text, language: 'en', zone: '', at: {} }, { from: 'computer', headers })).text;
  await w.ask('I stayed at Quastelhof');
  assert.match(await say('what do you know about me?'), /Your last question and its answer are remembered/);
  clock.sleep();
  assert.match(await say('what do you know about me?'), /No questions are remembered/);
});
