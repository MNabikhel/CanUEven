// A window left open while something was added or changed elsewhere takes away and overwrites nothing it never showed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import kept from '../features/kept.mjs';
import cards from '../features/cards.mjs';
import papers, { listPapers } from '../features/papers.mjs';

const folder = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-windows-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return { folder: d }; };

test('"Delete all cards" takes the sets the window showed, not one added since', async (t) => {
  const ctx = folder(t), save = (title) => cards.pc['POST cards-save'](ctx, { body: { title, text: 'a = b\nc = d' } });
  await save('French'); const shown = (await save('Spanish')).sets.map((s) => s.id);
  await save('Added elsewhere');
  const after = await cards.pc['POST cards-delete'](ctx, { body: { ids: shown } });
  assert.deepEqual(after.sets.map((s) => s.title), ['Added elsewhere']);
});

test('"Delete all papers" takes the papers the window showed, not one added since', async (t) => {
  const ctx = { ...folder(t), settings: { provider: 'lmstudio' } }, add = (name) => papers.pc['POST papers-paste'](ctx, { body: { name, text: `${name}: the notice period is one month.` } });
  const names = () => listPapers(ctx);
  await add('First'); await add('Second');
  const shown = names().map((p) => p.id);
  await add('Third');
  assert.deepEqual(await papers.pc['POST papers-clear'](ctx, { body: { ids: shown } }), { left: 1 });
  assert.deepEqual(names().map((p) => p.name), ['Third']);
});

test('a note saved from a window that shows an older text does not overwrite the newer one', async (t) => {
  const ctx = folder(t);
  kept.pc['POST kept-switch'](ctx, { body: { on: true } });
  kept.pc['POST kept-save'](ctx, { body: { text: 'Locker code is 1111' } });
  const get = async () => (await kept.pc['GET kept'](ctx)).items[0];
  const { id } = await get();
  kept.pc['POST kept-save'](ctx, { body: { id, text: 'Locker code is 2222', was: 'Locker code is 1111' } });
  assert.throws(() => kept.pc['POST kept-save'](ctx, { body: { id, text: 'Locker code is 1111, row B', was: 'Locker code is 1111' } }), /changed somewhere else/);
  assert.equal((await get()).text, 'Locker code is 2222');
});
