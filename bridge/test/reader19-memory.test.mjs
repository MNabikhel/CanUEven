import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { watched } from './fixtures/watch.mjs';

const on = (d) => { fs.mkdirSync(`${d}/kept/memory`, { recursive: true }); fs.writeFileSync(`${d}/kept/memory/settings.json`, '{"on":true,"keep":"year"}'); };

for (const [name, second] of [['"you got that wrong"', 'you got that wrong']]) {
  test(`${name} takes a remembered line off the disk without a tap`, async (t) => {
    const w = await watched(t, { marks: ['Quastelhof'], before: on });
    await w.ask('my sister Anna is a vet at Quastelhof');
    assert.equal(w.files('Quastelhof').length, 1, 'it was remembered');
    const r = await w.ask(second, { tap: false });
    assert.equal(w.files('Quastelhof').length, 1, `deleted without a tap; the reply was: ${r.reply}`);
  });
}
