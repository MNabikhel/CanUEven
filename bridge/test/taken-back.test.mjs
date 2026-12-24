// Found by lane-people, each by two testers: a wish taken back in the same breath was built, "No, put it back how it
// was" was sent to the builder as a new change, and a traditional Chinese wearer was answered in simplified.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wishFor, offerFor, changeFor } from '../builder/wish.mjs';

test('a wish taken back in the same breath builds nothing', () => {
  for (const t of ['make me an app that, um, no, never mind', 'make me an app that counts, never mind', 'make me an app, actually forget it',
    'build me a habit tracker, no, never mind', '给我做一个应用，算了', '給我做一個應用，算了吧', '给我做一个记录喝水的应用，还是算了']) {
    assert.equal(wishFor(t), null, t); assert.equal(offerFor(t), '', t);
  }
  for (const t of ['make me an app that reminds me to never mind the gap', 'make me an app that tells me to forget it and breathe', '给我做一个提醒我别算了的应用']) assert.ok(wishFor(t), t);
});

test('"no, put it back" goes back, it is not a new change', () => {
  for (const t of ['No, put it back how it was', 'no put it back', 'No, put it back the way it was', 'No, undo that', 'nope, change it back', '不，改回去', '不对，恢复原来的样子', '算了，撤销']) {
    assert.deepEqual(changeFor(t, { current: 'a', open: true }), { id: 'a', undo: true }, t);
  }
  assert.ok(!changeFor('no, make it bigger', { current: 'a', open: true })?.undo);
});

test('"there is no app called ..." on the glasses is in traditional Chinese for who speaks it', async () => {
  const { default: apps } = await import('../features/glassapps.mjs');
  const { default: fs } = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-script-'));
  const trad = (t) => t.replace(/没/g, '沒').replace(/应/g, '應').replace(/个/g, '個');
  const got = await apps.run({ do: 'none', said: '體重' }, { zh: true, lang: 'zh-Hant', dataDir: dir, cfg: { dataDir: dir }, script: async (t) => trad(t), tools: false });
  assert.match(got.reply, /沒有叫“體重”的應用/);
  if (got.tool) assert.match(got.tool.note, /沒有叫/);
});

test('the card before the first yes says it can take several requests that are charged, and it fits', async () => {
  const fs = await import('node:fs'), { wrap, LINE_WIDTH } = await import('../glasses/text.js');
  for (const file of ['glasses/builder.js', 'features/builder.mjs']) {
    const covers = [...fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').matchAll(/covers: '([^']*)'/g)].map((m) => m[1]);
    assert.equal(covers.length, 3, file);
    for (const [i, t] of covers.entries()) {
      assert.match(t, [/several paid requests/, /发几次.*收费/, /發幾次.*收費/][i], file);
      assert.ok(wrap(t, LINE_WIDTH, 9).length <= 2, `two lines: ${t}`);
    }
  }
  const costs = fs.readFileSync(new URL('../builder/model.mjs', import.meta.url), 'utf8');
  assert.match(costs, /several requests/);
});
