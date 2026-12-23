// One wording for "not done", on the glasses, in the chat and on the computer's screens.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const FILES = ['glasses/did.js', 'chat/assistant.mjs', 'panel/chat.js', 'panel/chat-words.js', 'panel/settings-words.js', 'assistant/say.mjs'];
test('not done has one wording', () => {
  const bad = FILES.flatMap((file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').split('\n')
    .flatMap((line, i) => (/(?:没有|沒有)(?:执行|執行)[：。]|Not done\.(?!\*)/u.test(line) ? [`${file}:${i + 1}`] : [])));
  assert.deepEqual(bad, []);
});
