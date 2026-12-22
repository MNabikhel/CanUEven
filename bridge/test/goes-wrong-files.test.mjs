// The files CanUEven writes, when something has gone wrong with them: damaged, cut off, half
// written, or written by a newer version.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';

const folder = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-goes-wrong-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };

const LIST = `app({ start(g) { g.show('has ' + g.load('all', []).length); } });`;
for (const [lang, says, after] of [['en', /could not be read.*not deleted/s, /has 0/], ['zh', /读不出来.*没有删除/s, /has 0/]]) {
  test(`what an app had saved is damaged: the glasses say so before it starts empty (${lang})`, async (t) => {
    const dir = folder(t), store = makeGlassStore(dir, { included: folder(t) }), id = store.save('', { name: 'My List' }, LIST), ctx = { cfg: {}, script: async (x) => x };
    fs.writeFileSync(path.join(dir, id, 'data.json'), '{"all":["fifty entries"');                 // cut off
    const runner = makeRunner({ store, connectors: () => null }); t.after(() => runner.end());
    const text = (view) => (view.lines ?? []).join(' ').replace(/(?<=[\u3000-\u9fff]) (?=[\u3000-\u9fff])/g, '');
    const first = await runner.open(id, { lang, ctx });
    assert.match(text(first.view), says);
    const next = await runner.touch(first.view.id, { what: 'tap', n: first.view.n }, ctx);
    assert.match(text(next), after, 'a tap goes on to the app');
    runner.close(first.view.id);
    assert.doesNotMatch(text((await runner.open(id, { lang, ctx })).view), says, 'said once');
  });
}
