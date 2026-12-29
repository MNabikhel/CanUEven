// The computer page's dead ends: no AI chosen, no list, an app that waits for words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shared } from './fixtures/watch.mjs';

// one bridge without an AI for all of them, each with a new conversation
const noAi = shared({ env: { LLM_URL: 'http://127.0.0.1:1/v1' } });
const says = async () => {
  const w = await noAi();
  const headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  return async (text, at = {}) => JSON.parse((await w.post('chat/say', { text, language: /\p{Script=Han}/u.test(text) ? 'zh' : 'en', at }, { from: 'computer', headers })).text.trim().split('\n').at(-1)).line;
};
const list = { kind: 'list', title: 'Shopping list', items: [{ text: 'milk' }, { text: 'eggs' }] };

test('no AI: a list on this page is changed, and with none nothing is said about deleting CanUEven', async () => {
  const say = await says();
  for (const text of ['remove milk', 'take milk off my list', 'take eggs off my shopping list']) assert.equal((await say(text, { around: { list } })).tool?.kind, 'list', text);
  for (const text of ['remove milk', 'take milk off my list']) assert.match((await say(text)).text, /there is no list/, text);
});

test('no AI: a question says so first, with the button that chooses one', async () => {
  const line = await (await says())('why is the sky blue?');
  assert.match(line.text, /^No AI is chosen/);
  assert.deepEqual(line.choose[0].do, { action: 'map.show', values: { id: 'home.choose' } });
});

test('with no connection for a phone, no code is announced', async () => {
  assert.doesNotMatch((await (await says())('connect my phone')).text, /Here is the code/);
});

test('a line typed for the app that asks to be talked to goes to it, a question does not', async () => {
  const say = await says(), at = { screen: 'try', around: { talk: 'Time Plan' } };
  const text = 'email 20 minutes, then a walk, then write the report';
  assert.deepEqual((await say(text, at)).tool, { kind: 'app', do: 'words', words: text });
  assert.equal((await say('why is the sky blue?', at)).tool, undefined);
});

test('on another screen than Try it, a line is never given to the app behind', async () => {
  const say = await says();
  for (const screen of ['home', 'settings']) assert.equal((await say('write a poem about the sea', { screen, around: { talk: 'Time Plan' } })).tool, undefined, screen);
});

test('removing a phone, a password or photos is not answered as a list sentence', async () => {
  const say = await says();
  for (const text of ['remove the phone', 'remove password', 'delete photos', 'remove code', 'delete account', '删掉手机', '删掉密码', '把照片删了']) assert.doesNotMatch((await say(text)).text, /there is no list|还没有清单/, text);
});

test('the Try it screen knows "Tap: talk" in both Chinese scripts', () => {
  assert.match(readFileSync(new URL('../panel/look.js', import.meta.url), 'utf8'), /轻点：说话\|輕點：說話/);
});

test('typed, "add stamps as well" goes to the list that is open', async () => {
  const say = await says();
  for (const [text, item] of [['Could you add stamps as well please', 'stamps'], ['add jam too', 'jam'], ['Could you add jam as well please', 'jam'], ['add jam', 'jam'], ['加果酱', '果酱']]) {
    const line = await say(text, { around: { list } });
    assert.equal(line.tool?.kind, 'list', text);
    assert.match(JSON.stringify(line.tool), new RegExp(item), text);
  }
  for (const text of ['add salt', 'add jam too']) assert.equal((await say(text)).tool, undefined, text);
});
