// "Forget everything" means everything: timers, lists and steps live on the screen that shows them, so the computer
// marks each "forget everything", and a screen that sees a new mark, also one that was asleep, clears them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { runPage, drawn, LIST } from './page.mjs';
import { watched } from './fixtures/watch.mjs';
import { mayHear } from '../glassapps/hears.mjs';
import { mayTellApps } from '../assistant/allowed.mjs';

const ready = { ok: true, llm: { ok: true, model: 'stand-in', cloud: false }, stt: { ok: true }, workIq: { on: false } };

test('the computer marks "forget everything", and only that', async (t) => {
  const w = await watched(t), mark = async () => (await w.get('health')).json.wiped;
  assert.equal(await mark(), undefined);
  await w.ask('new conversation');
  assert.equal(await mark(), undefined);
  const said = await w.ask('forget everything');
  assert.equal(said.tool.do, 'forget');
  assert.ok(said.tool.wiped);
  assert.equal(await mark(), said.tool.wiped);
  await w.ask('forget everything');
  assert.notEqual(await mark(), said.tool.wiped);
  const last = await mark();
  assert.match(fs.readFileSync(path.join(w.dir, 'kept', 'forgot-at'), 'utf8'), /^\d+$/);    // a time, nothing else
  await w.stop();
  assert.equal((await (await watched(t, { dir: w.dir })).get('health')).json.wiped, last, 'after a restart the screens still learn of it');
});

test('a list on this screen goes when "forget everything" was said on another', async () => {
  const r = await runPage({ beatMs: 20, tool: LIST, health: [{ say: ready }, { say: ready }, { after: 2000, say: { ...ready, wiped: 'another-screen' } }], steps: async (page) => {
    await page.until('ready', () => page.drawn().at(-1)?.includes('ready'));
    window.askText('make a shopping list');
    await page.until('the list', () => page.drawn().at(-1).includes('milk'));
    await page.until('the list is gone', () => !page.drawn().at(-1).includes('milk'));
  } });
  assert.match(drawn(r).at(-1), /ready/);
});

// docs/security.md: which apps take a sentence without being opened, and that no cloud AI is told what apps listen for.
test('only apps that came with CanUEven or were made from its designs take a sentence unasked; a cloud AI is shown none', () => {
  assert.equal(mayHear({ included: true }), true);
  assert.equal(mayHear({ recipe: { kind: 'count' } }), true);
  assert.equal(mayHear({}), false);                                                   // its code is a model's
  assert.equal(mayHear({}, { named: true }), true);
  assert.equal(mayTellApps({ llmUrl: 'http://127.0.0.1:1234/v1', provider: { cloud: true, name: 'OpenAI' } }), false);
});

test('a mark that is gone clears the screen too: nobody can tell then what was asked for', async () => {
  const r = await runPage({ beatMs: 20, tool: LIST, health: [{ say: { ...ready, wiped: '17' } }, { say: { ...ready, wiped: '17' } }, { after: 2000, say: ready }], steps: async (page) => {
    await page.until('ready', () => page.drawn().at(-1)?.includes('ready'));
    window.askText('make a shopping list');
    await page.until('the list', () => page.drawn().at(-1).includes('milk'));
    await page.until('the list is gone', () => !page.drawn().at(-1).includes('milk'));
  } });
  assert.match(drawn(r).at(-1), /ready/);
});
