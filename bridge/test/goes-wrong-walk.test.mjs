// Something goes wrong in the middle of a walk through the wearer's own paper (features/walk.mjs, glasses/steps.js):
// the paper is deleted, replaced or damaged, or steps of the AI's were begun since. Every paper here is made up.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import walk from '../features/walk.mjs';
import steps from '../features/steps.mjs';
import { makeTools } from '../glasses/index.js';

const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
beforeEach(() => walk.forget('everything'));
const PAPER = 'Closing the shop\n\n1. Lock the front door.\n2. Boil the cloths.\n3. Set the alarm. The code is 4471.';
function own() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-walk-wrong-')), file = path.join(folder, 'papers', '000000000001.txt'); dirs.push(folder);
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, `${JSON.stringify({ name: 'closing.txt', title: '', kind: 'text', pages: 1, note: '', added: 1, chars: PAPER.length })}\n${PAPER}`);
  return { folder, file, cfg: { provider: {}, llmUrl: 'http://127.0.0.1:1234/v1' }, lang: 'en', zh: false, tools: false, script: async (t) => t, write: async () => '1. Get the jack.\n2. Loosen the nuts.\n3. Lift the car.' };
}
/** The glasses, and a question as the page sends it: with what is on the display, the tool that comes back shown. */
function setUp(ctx) {
  const drawn = [], g = { ctx };
  g.tools = makeTools({ draw: (s) => drawn.push(s), say: () => {}, home: () => drawn.push(''), now: () => 1_000_000, post: async (name, body) => walk.phone[`POST ${name}`]?.(ctx, { body }) });
  Object.defineProperty(g, 'screen', { get: () => { const s = drawn.at(-1); return typeof s === 'string' ? s : s.words; } });
  g.ask = async (text, feature = walk) => {
    g.tools.away(); Object.assign(ctx, { text, about: g.tools.about });
    const want = await feature.match(text, ctx);
    if (!want) return null;
    const got = await feature.run(want, ctx);
    if (got.tool) g.tools.take({ ...got.tool, lang: 'en' }); else g.tools.goBack();
    return got;
  };
  return g;
}
const walking = async () => { const g = setUp(own()); await g.ask('Walk me through closing the shop'); g.tools.down(); assert.match(g.screen, /^2 of 3[\s\S]*Boil the cloths/); return g; };

test('"where was I?" never shows again what a deleted or replaced paper said', async () => {
  for (const [how, spoil] of [['deleted', (f) => fs.rmSync(f)], ['changed', (f) => fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('4471', '9902'))]]) {
    for (const onDisplay of [true, false]) {
      walk.forget('everything');
      const g = await walking(), where = `${how}, ${onDisplay ? 'on the display' : 'left'}`;
      if (!onDisplay) g.tools.close();
      spoil(g.ctx.file);
      const got = await g.ask('Where was I?');
      assert.match(got.reply, /not here any more, or it was changed/, where);
      assert.match(g.screen, /not here any more, or it was changed/, where);
      assert.equal(g.tools.note, '', `${where}: no line about it stays`);
      g.tools.down(); assert.doesNotMatch(g.screen, /Boil|4471/, `${where}: a swipe does not bring it back`);
    }
  }
});

test('"where was I?" does not throw away steps of the AI that were begun since, for an older paper', async () => {
  const g = await walking();
  await g.ask('Walk me through changing a tyre', steps);
  g.tools.down(); g.tools.down(); assert.match(g.screen, /^3 of 3[\s\S]*Lift the car/);
  g.tools.close();
  const got = await g.ask('Where was I?');
  assert.match(g.screen, /^3 of 3[\s\S]*Lift the car/);
  assert.doesNotMatch(got.reply, /Lock the front door/, 'the phone does not say other steps than the glasses show');
  // asked for by name, the paper is what they get
  await g.ask('continue with my closing checklist'); assert.match(g.screen, /^2 of 3[\s\S]*Boil the cloths/);
});

test('after steps of the AI that are over, "where was I?" is the paper again', async () => {
  const g = await walking();
  await g.ask('Walk me through changing a tyre', steps);
  for (let i = 0; i < 3; i++) g.tools.down();
  g.tools.tap();
  await g.ask('Where was I?'); assert.match(g.screen, /^2 of 3[\s\S]*Boil the cloths/);
});

test('a paper that is damaged is not said to be no paper at all', async () => {
  const g = await walking(); g.tools.close();
  fs.writeFileSync(g.ctx.file, '\0\0garbage');
  assert.match((await g.ask('Where was I?')).reply, /1 paper could not be read: look under My things/);
  const { reply } = await g.ask('Walk me through my closing checklist');
  assert.match(reply, /1 paper could not be read: look under My things/);
  assert.doesNotMatch(reply, /no paper or note of yours|add your instructions/);
  Object.assign(g.ctx, { zh: true, lang: 'zh' });
  assert.match((await g.ask('带我一步一步做我的打烊清单')).reply, /有 1 份文件无法读取/);
});
