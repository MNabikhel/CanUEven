import test from 'node:test';
import assert from 'node:assert/strict';
import takeback, { noteOrder } from '../features/takeback.mjs';

test('"scrap that" right after a line was added to a list takes it back', async () => {
  noteOrder({ feature: 'basics', tools: [{ kind: 'list', do: 'add', items: ['milk'] }] }, { about: null, has: [] });
  const ctx = { tools: true, about: { kind: 'list', last: { kind: 'list', did: 'add', at: 5 } }, has: ['list'], lang: 'en' };
  const asked = takeback.match('scrap that', ctx);
  assert.ok(asked, 'not left to the model');
  assert.deepEqual((await takeback.run(asked, ctx)).tool, { kind: 'list', do: 'undo' });
  takeback.forget();
});
