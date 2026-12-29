// The computer page's dead ends: no AI chosen, no list, an app that waits for words.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs, { readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { shared, watched } from './fixtures/watch.mjs';

// one bridge without an AI for all that need nothing else, each with a new conversation
const NONE = { env: { LLM_URL: 'http://127.0.0.1:1/v1' } }, noAi = shared(NONE);
const says = async (t, options) => {
  const w = await (t ? watched(t, options) : noAi());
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

/** LM Studio is on this computer and was opened once. script: what its command does here. */
const installed = (script = 'exit 1') => (dir) => { const bin = path.join(dir, '..', 'home', '.lmstudio', 'bin'); fs.mkdirSync(bin, { recursive: true }); fs.writeFileSync(path.join(bin, process.platform === 'win32' ? 'lms.exe' : 'lms'), process.platform === 'win32' ? '' : `#!/bin/sh\n${script}\n`, { mode: 0o755 }); };
/** A server that answers every request alike, or as answer(request) says. */
async function answers(t, answer) {
  const server = http.createServer((req, res) => { req.resume(); const [status, body] = answer(req); res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); }); t.after(() => { server.closeAllConnections(); server.close(); });
  return `http://127.0.0.1:${server.address().port}/v1`;
}
const NOBODY = 'http://127.0.0.1:1/v1', NONE_CHOSEN = /No AI is chosen|none is chosen|There is no AI yet|没有选|沒有選|还没有 AI|還沒有 AI/;
/** What is not there now, how it comes about, and what is said to a question, to the same in Chinese, to "why does it not work?", and the button under it */
const NOT_NOW = [
  ['its server is off', async () => ({ before: installed(), env: { LLM_URL: NOBODY } }), /it is not answering: .*press Start LM Studio's server/, /没有回应：.*启动 LM Studio 的服务器/, /^LM Studio's server is off/, ['home.start-lm']],
  ['it has no model', async (t) => ({ before: installed(), env: { LLM_URL: await answers(t, (req) => (req.url === '/api/v1/models' ? [200, { models: [] }] : [404, {}])) } }), /^LM Studio has no chat model yet/, /^LM Studio 里还没有聊天模型/, /^LM Studio has no chat model yet/, ['home.get-model']],
  ['its model is gone', async (t) => ({ before: installed(), env: { LLM_MODEL: 'made-up/old', LLM_URL: await answers(t, (req) => (req.url === '/api/v1/models' ? [200, { models: [{ type: 'llm', key: 'made-up/new', loaded_instances: [] }] }] : [404, {}])) } }), /^LM Studio no longer has the model/, /^LM Studio 里已经没有/, /^LM Studio no longer has the model/, ['answers.from']],
  ['it asks for a token', async (t) => ({ before: installed(), env: { LLM_URL: await answers(t, () => [401, { error: { message: 'An LM Studio API token is required' } }]) } }), /^LM Studio asks for an API token/, /^LM Studio 要求 API 令牌/, /^LM Studio asks for an API token/, ['answers.from']],
  ['a company refuses the key', async (t) => { const url = await answers(t, () => [401, { error: { message: 'Incorrect API key provided.', code: 'invalid_api_key' } }]); return { env: { PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up-0123456789abcdefghij', OPENAI_BASE_URL: url }, also: [url] }; }, /^OpenAI did not accept the API key/, /OpenAI 没有接受这个 API 密钥/, /^OpenAI did not accept the API key/, ['key-refused', 'answers.from']],
  ['a company cannot be reached', async () => ({ env: { PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up-0123456789abcdefghij', OPENAI_BASE_URL: NOBODY }, also: [NOBODY] }), /^Can't reach OpenAI/, /连不上 OpenAI/, /^Can't reach OpenAI/, []],
];
for (const [what, made, en, zh, why, button] of NOT_NOW) test(`an AI was chosen, and ${what}: that is said, not that none is chosen, and no help about something else`, async (t) => {
  const say = await says(t, await made(t));
  for (const at of [{ screen: 'home' }, { screen: 'try', trying: true }]) for (const [text, wanted] of [['why is the sky blue?', en], ['tell me a joke', en], ['天空为什么是蓝色的？', zh], ['why does it not work?', why]]) {
    const line = await say(text, at), shown = `${at.screen}: ${text}: ${JSON.stringify(line)}`;
    assert.match(line.text, wanted, shown); assert.doesNotMatch(line.text, NONE_CHOSEN, shown);
    assert.ok(!line.needsAi && !JSON.stringify(line.choose ?? []).includes('home.choose'), shown);
    if (text !== 'why does it not work?') assert.deepEqual((line.choose ?? []).map((c) => c.do.values.id), button, shown);
  }
});

test('a refused key, and "how do I put in a new key?": the reason, then the steps, and not that none is chosen', async (t) => {
  const url = await answers(t, () => [401, { error: { message: 'Incorrect API key provided.', code: 'invalid_api_key' } }]);
  const line = await (await says(t, { env: { PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up-0123456789abcdefghij', OPENAI_BASE_URL: url }, also: [url] }))('How do I put in a new key?', { screen: 'home' });
  assert.match(line.text, /^OpenAI did not accept the API key\..*\nMake a key on the company's website/); assert.doesNotMatch(line.text, NONE_CHOSEN);
  assert.deepEqual([line.show?.place, line.choose[0].do], ['answers.key', { action: 'help.show', values: { id: 'key-refused' } }]);
});

test('LM Studio is starting: that is said, and that there is nothing to press', { skip: process.platform === 'win32' && 'its command is a shell script here' }, async (t) => {
  const w = await watched(t, { before: installed('sleep 20'), env: { LLM_URL: NOBODY } }), pc = { from: 'computer', headers: { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' } };
  w.post('start-lm-studio', {}, pc).catch(() => {});
  for (let i = 0; i < 50 && !(await w.get('lmstudio', pc)).json.starting; i++) await new Promise((r) => { setTimeout(r, 100); });
  for (const [text, language, wanted] of [['why is the sky blue?', 'en', /^LM Studio is starting its server/], ['why does it not work?', 'en', /^LM Studio is starting its server/], ['天空為什麼是藍色的？', 'zh-Hant', /^LM Studio 正在電腦上啟動/]]) assert.match(JSON.parse((await w.post('chat/say', { text, language, at: { screen: 'home' } }, pc)).text.trim().split('\n').at(-1)).line.text, wanted, text);
});

test('the model did not fit into the memory: the chat says so in the words of the screens, not in those of LM Studio', async (t) => {
  const url = await answers(t, (req) => (req.url === '/api/v1/models' ? [200, { models: [{ type: 'llm', key: 'made-up/big', loaded_instances: [] }] }] : req.method === 'POST' ? [400, { error: { message: 'Failed to load model "made-up/big". Error: insufficient system resources' } }] : [404, {}]));
  const w = await watched(t, { before: installed(), env: { LLM_URL: url } }), headers = { Origin: `http://localhost:${w.port}`, 'Content-Type': 'application/json' };
  const say = async (text, language) => { const got = JSON.parse((await w.post('chat/say', { text, language, at: { screen: 'home' } }, { from: 'computer', headers })).text.trim().split('\n').at(-1)); return got.error ?? got.line.text; };
  assert.match(await say('天空為什麼是藍色的？', 'zh-Hant'), /LM Studio 載入不了這個模型.*程式/, 'the words of the screens in Traditional characters too');
  assert.match(await say('why is the sky blue?', 'en'), /^LM Studio could not load the model\. Choose a smaller one/);
  assert.match(await say('天空为什么是蓝色的？', 'zh'), /LM Studio 加载不了这个模型/);
  assert.match(await say('why does it not work?', 'en'), /^LM Studio could not load the model/);
});

test('once an AI was chosen, nothing leads to the choice on Home, which is not there then: the way is Settings', async (t) => {
  for (const options of [{ before: installed(), env: { LLM_URL: NOBODY } }, {}]) {
    const say = await says(t, options), off = Boolean(options.env);
    for (const text of ['How do I choose an AI?', 'choose an AI', 'set up the ai', 'which ai to use', 'which AI is this?', 'what is lm studio?', 'where do I start?', '选择 AI']) {
      const line = await say(text, { screen: 'home' }), leads = [line.show?.place, ...(line.choose ?? []).map((c) => c.do?.values?.id)];
      assert.ok(!leads.some((place) => /^home\.(?:choose|lm-get|key|key-use|use-cloud)$/.test(place)), `${text}: ${leads}`);
      if (off && /choose|选择/.test(text)) assert.ok(leads.includes('answers.from') && leads.includes('home.start-lm'), `${text}: ${leads}`);
    }
    assert.equal((await say('set up the ai', { screen: 'home' })).show.place, 'answers.from');
  }
  assert.equal((await (await says(t, NONE))('How do I choose an AI?', { screen: 'home' })).show.place, 'home.choose', 'with none chosen it is there');
});

test('an answer that breaks off in the middle: why, and one press asks again', async (t) => {
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    if (req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ data: [{ id: 'made-up' }] })); }
    if (!JSON.parse(body).stream) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ choices: [{ message: { content: '{}' } }] })); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: 'The sky is blue because' } }] })}\n\n`); setTimeout(() => res.destroy(), 200);
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); }); t.after(() => { server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}/v1`, say = await says(t, { env: { PROVIDER: 'openai', LLM_MODEL: 'made-up', OPENAI_API_KEY: 'sk-made-up-0123456789abcdefghij', OPENAI_BASE_URL: url }, also: [url] });
  for (const [text, says_, again] of [['why is the sky blue?', /^OpenAI stopped in the middle of its reply\./, 'Ask again'], ['天空为什么是蓝色的？', /^OpenAI 回答到一半就停了/, '再问一次']]) {
    const line = await say(text, { screen: 'home' });
    assert.match(line?.text ?? 'no line: only an error', says_); assert.deepEqual(line.choose, [{ label: again, say: text }]);
  }
});
