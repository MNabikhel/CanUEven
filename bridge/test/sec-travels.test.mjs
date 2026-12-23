// What leaves the computer (docs/security.md, "In two minutes" and "What travels where"). Each check here failed
// once.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeEngine } from '../chat/engine.mjs';
import * as understand from '../chat/understand.mjs';
import * as help from '../chat/help.mjs';

test('the chat: a sentence typed for this computer is not sorted by a cloud service chosen a moment later', async () => {
  const book = help.load(fs.readFileSync(new URL('../chat/help.md', import.meta.url), 'utf8'));
  let where = 'here';
  const written = [], sorted = async ({ system, user }) => { written.push({ where, sent: `${system}\n${user}` }); return '{"none":true}'; };
  const hands = {
    settings: async () => ({ provider: 'lmstudio' }), health: async () => ({ llm: { ok: true } }), where: () => where, mark: () => ({ where }),
    feature: async (method, name) => (name === 'connect' ? { list: [{ id: 'c1', name: 'Quittenbart diary' }] } : {}),
    // the person saves Settings while the glasses' rules still look at the sentence
    rules: async () => { where = 'claude'; return null; },
    write: sorted, ask: async (text, { came }) => { assert.notEqual(came.where, where); throw Object.assign(new Error('The AI was changed meanwhile. Send it again.'), { status: 409, said: true }); },
    log: () => {}, forgetAfterMs: () => 60000,
  };
  const engine = makeEngine({ hands, understand, help: { find: help.find, words: help.words, book } });
  await assert.rejects(engine.say({ text: 'my landlord Hagelzucker has not answered' }), /changed meanwhile/);
  assert.deepEqual(written, [], 'neither the sentence nor the names of what is connected go to the service');
});
