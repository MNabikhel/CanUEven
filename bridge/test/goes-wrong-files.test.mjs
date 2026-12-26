// The files CanUEven writes, when something has gone wrong with them: damaged, cut off, half
// written, or written by a newer version.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { makeGlassStore } from '../glassapps/store.mjs';
import { makeRunner } from '../glassapps/runner.mjs';
import kept from '../features/kept.mjs';
import { cardStore } from '../features/cards.mjs';
import { makeStore } from '../connectors/store.mjs';
import { makeStore as makeStore2 } from '../apps.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const folder = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-goes-wrong-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };

const LIST = `app({ start(g) { g.show('has ' + g.load('all', []).length); } });`;
for (const [lang, says, after] of [['en', /could not be read.*not deleted/s, /has 0/], ['zh', /读不出来.*没有删除/s, /has 0/]]) {
  test(`what an app had saved is damaged: the glasses say so before it starts empty (${lang})`, async (t) => {
    const dir = folder(t), store = makeGlassStore(dir, { included: folder(t) }), id = store.save('', { name: 'My List' }, LIST), ctx = { cfg: {}, script: async (x) => x };
    fs.writeFileSync(path.join(dir, id, 'data.json'), '{"all":["fifty entries"');                 // cut off
    const runner = makeRunner({ store, connectors: () => null, limits: { saidMs: 20000 } }); t.after(() => runner.end());
    const text = (view) => (view.lines ?? []).join(' ').replace(/(?<=[\u3000-\u9fff]) (?=[\u3000-\u9fff])/g, '');
    const first = await runner.open(id, { lang, ctx });
    assert.match(text(first.view), says);
    const next = await runner.touch(first.view.id, { what: 'tap', n: first.view.n }, ctx);
    assert.match(text(next), after, 'a tap goes on to the app');
    runner.close(first.view.id);
    assert.doesNotMatch(text((await runner.open(id, { lang, ctx })).view), says, 'said once');
  });
}

test('what a newer CanUEven wrote into a kept file is still there after the next change', async (t) => {
  const dir = folder(t), read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), write = (f, d) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), JSON.stringify(d)); };
  write('remembered.json', { version: 9, tags: ['a'], on: true, items: [{ id: 'x', text: 'one', at: 1, colour: 'red' }] });
  kept.pc['POST kept-switch']({ folder: dir }, { body: { encryptedOnly: true } });
  assert.deepEqual([read('remembered.json').version, read('remembered.json').tags, read('remembered.json').items[0].colour], [9, ['a'], 'red']);

  write('cards/aaaaaaaaaaaa.json', { version: 9, title: 'Fruit', cards: [{ front: 'apple', back: 'pomme', box: 2, due: '2026-01-01', hint: 'red' }] });
  const cards = cardStore(dir);
  cards.mark('aaaaaaaaaaaa', 'apple', true);
  cards.save({ id: 'aaaaaaaaaaaa', title: 'Fruit', cards: [['apple', 'pomme'], ['pear', 'poire']] });
  assert.deepEqual([read('cards/aaaaaaaaaaaa.json').version, read('cards/aaaaaaaaaaaa.json').cards[0].hint], [9, 'red']);

  write('connectors.json', { version: 9, groups: ['home'], list: [{ id: 'a', kind: 'new-kind', name: 'A' }] });
  makeStore(dir).change((d) => { d.cloudOk = 'x'; });
  assert.deepEqual([read('connectors.json').version, read('connectors.json').groups, read('connectors.json').cloudOk], [9, ['home'], 'x']);
});

test('CanUEven stopped while the version before was being set aside: the one before that still comes back', (t) => {
  const dir = folder(t), store = makeGlassStore(dir, { included: folder(t) }), id = store.save('', { name: 'A' }, 'one');
  store.save(id, { name: 'B' }, 'two');
  fs.mkdirSync(path.join(dir, id, 'before', '000002'));                                            // as far as it got: the code, not about.json
  fs.writeFileSync(path.join(dir, id, 'before', '000002', 'app.js'), 'two');
  store.undo(id);
  assert.deepEqual([store.get(id).name, store.code(id)], ['A', 'one']);
});

test('an app is really on the disk before it takes the old one\'s place, so that a power cut leaves no empty file', (t) => {
  const dir = folder(t), store = makeGlassStore(dir, { included: folder(t) }), pages = makeStore2(folder(t)), real = fs.writeFileSync, unflushed = [];
  t.mock.method(fs, 'writeFileSync', function (file, data, options) { if (!options?.flush) unflushed.push(path.basename(String(file))); return real.call(this, file, data, options); });
  store.keep(store.save('', { name: 'A' }, 'one'), { a: 1 });
  pages.save('abcdefabcdef', { name: 'P' }, '<p>x</p>');
  assert.deepEqual(unflushed, []);
});

test('a half written settings file or key, left when CanUEven was stopped, is gone after the next start', async (t) => {
  const dir = folder(t), port = await freePort(), left = ['.env.new', '.bridge-token.new', '.bridge-seal.new'];
  for (const f of left) fs.writeFileSync(path.join(dir, f), 'OPENAI_API_KEY=made-up-key-that-was-being-removed\n');
  const bridge = spawn(process.execPath, [path.join(here, '..', 'server.mjs')], { env: cleanEnv({ DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', LLM_URL: 'http://127.0.0.1:9/v1', STT_CMD: `"${process.execPath}" "${path.join(here, 'fixtures', 'fake-stt.mjs')}"` }), stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => stopped(bridge));
  let log = ''; for (const out of [bridge.stdout, bridge.stderr]) out.on('data', (d) => { log += d; });
  for (let i = 0; i < 300 && !log.includes('CanUEven is running') && bridge.exitCode === null; i++) await new Promise((r) => { setTimeout(r, 100); });
  assert.match(log, /CanUEven is running/);
  assert.deepEqual(left.filter((f) => fs.existsSync(path.join(dir, f))), []);
});

test('an earlier version that cannot be looked at for a moment is not written over by the next change', (t) => {
  const dir = folder(t), store = makeGlassStore(dir, { included: folder(t) }), id = store.save('', { name: 'A' }, 'one');
  store.save(id, { name: 'B' }, 'two');
  const about = path.join(dir, id, 'before', '000001', 'about.json'), { existsSync, statSync } = fs;
  t.mock.method(fs, 'existsSync', (f) => f !== about && existsSync(f));                              // a virus scanner has it
  t.mock.method(fs, 'statSync', (f, o) => { if (f === about) throw Object.assign(new Error('held'), { code: 'EPERM' }); return statSync(f, o); });
  assert.throws(() => store.save(id, { name: 'C' }, 'three'), /could not be opened/);
  t.mock.restoreAll();
  assert.equal(fs.readFileSync(path.join(dir, id, 'before', '000001', 'app.js'), 'utf8').trim(), 'one');
});

test('the undone version could only be deleted in part: the next \'undo\' goes on to the one before', (t) => {
  const dir = folder(t), store = makeGlassStore(dir, { included: folder(t) }), id = store.save('', { name: 'A' }, 'one');
  store.save(id, { name: 'B' }, 'two'); store.save(id, { name: 'C' }, 'three');
  const used = path.join(dir, id, 'before', '000002'), real = fs.rmSync;
  t.mock.method(fs, 'rmSync', (f, o) => { if (f !== used) return real(f, o); real(path.join(used, 'app.js')); throw Object.assign(new Error('held'), { code: 'EBUSY' }); });
  assert.throws(() => store.undo(id));
  t.mock.restoreAll();
  store.undo(id);
  assert.deepEqual([store.get(id).name, store.code(id).trim()], ['A', 'one']);
});

test('deleted before anyone was told it was damaged: nobody is told that it is kept aside', (t) => {
  const dir = folder(t), store = makeGlassStore(dir, { included: folder(t) }), id = store.save('', { name: 'A' }, 'one');
  for (const gone of [() => store.forgetKept(id), () => store.remove(id)]) {
    fs.writeFileSync(path.join(dir, id, 'data.json'), 'cut off');
    store.kept(id);                                                       // a spoken sentence looked, and showed nothing of it
    gone();
    assert.equal(store.toldAside(id), false);
  }
});
