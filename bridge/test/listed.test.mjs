// "npm test" names every check file one by one, so a new one that is not named never runs, and
// nobody notices: the run stays green.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('every check file in test stands in "npm test", and every one named there exists', () => {
  const named = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts.test.split(/\s+/).filter((w) => w.endsWith('.test.mjs'));
  const there = fs.readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.test.mjs')).map((f) => `test/${f}`);
  assert.deepEqual(there.filter((f) => !named.includes(f)), [], 'written but never run: add to the "test" line of bridge/package.json');
  assert.deepEqual(named.filter((f) => !there.includes(f)), [], 'named in "npm test" but not there');
});
