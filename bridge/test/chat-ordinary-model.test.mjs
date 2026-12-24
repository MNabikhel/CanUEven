// With an AI ready, an ordinary request that shares a word with a control is the AI's: no screen is opened for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { walkTo } from '../chat/walk-to.mjs';
import { aboutUs } from '../chat/ours.mjs';

test('no screen is opened by itself for an ordinary request', () => {
  const all = JSON.parse(fs.readFileSync(new URL('fixtures/ordinary-120.json', import.meta.url), 'utf8'));
  assert.equal(all.length, 120);
  assert.deepEqual(all.filter((q) => walkTo(q) && aboutUs(q)), []);
});
