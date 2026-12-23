// What docs/security.md says about how long something is held, and who can read what is on the disk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import builder from '../features/builder.mjs';
import { watched } from './fixtures/watch.mjs';

test('"Build this as an app?" waits for its tap for a short time, and then the wish is dropped', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const ctx = { lang: 'en', text: 'can you make me a lap counter', maker: {} };
  const offered = async () => (await builder.run({ do: 'offer', wish: 'a lap counter' }, ctx)).tool.ticket;
  const justAnswer = (ticket) => builder.phone['POST builder-ask'](ctx, { body: { ticket, text: ctx.text } });
  const soon = await offered();
  t.mock.timers.tick(4 * 60000);
  assert.deepEqual(await justAnswer(soon), { ok: true });
  const late = await offered();
  t.mock.timers.tick(10 * 60000);
  assert.deepEqual(await justAnswer(late), { late: true }, 'ten minutes later it is still held');
});

test('.env and .bridge-token that somebody made by hand are made readable by this user only', { skip: process.platform === 'win32' }, async (t) => {
  const files = ['.env', '.bridge-token'];
  const w = await watched(t, {
    before: (dir) => {
      fs.writeFileSync(path.join(dir, '.env'), '# made by hand\nOPENAI_API_KEY=sk-made-up-key-by-hand-0123456789\n');
      fs.writeFileSync(path.join(dir, '.bridge-token'), 'made-up-token-0123456789abcdefghij\n');
      for (const f of files) fs.chmodSync(path.join(dir, f), 0o644);
    },
  });
  for (const f of files) assert.equal((fs.statSync(path.join(w.dir, f)).mode & 0o777).toString(8), '600', f);
});

test('a key or a code left half saved by a stop is removed at the next start', async (t) => {
  const w = await watched(t, {
    before: (dir) => {
      fs.writeFileSync(path.join(dir, '.env.new'), 'OPENAI_API_KEY=sk-made-up-half-saved-0123456789\n');
      fs.writeFileSync(path.join(dir, '.bridge-token.new'), 'made-up-half-saved-code-0123456789\n');
    },
  });
  for (const f of ['.env.new', '.bridge-token.new']) assert.ok(!fs.existsSync(path.join(w.dir, f)), `${f} is still there`);
});
