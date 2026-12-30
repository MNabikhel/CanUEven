// Repairs of how answers end, decline and are said: each with a stand-in in this process, and the real page
// where it is what a person reads that counts.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import './fixtures/stays-open.mjs';
import { runPage } from './page.mjs';
import { makeProvider, anthropic } from '../providers.mjs';
import { readToolStream } from '../workiq.mjs';
import basics from '../features/basics.mjs';
import touch from '../features/touch.mjs';

const servers = [];
async function serve(handler) {
  const s = http.createServer((req, res) => { const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => handler(req, res, Buffer.concat(parts).toString())); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  servers.push(s);
  return `http://127.0.0.1:${s.address().port}`;
}
after(() => servers.forEach((s) => { s.closeAllConnections(); s.close(); }));
const json = (res, o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
const sse = (res, events) => { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.end(events.map((e) => (typeof e === 'string' ? `data: ${e}\n\n` : `${e.type ? `event: ${e.type}\n` : ''}data: ${JSON.stringify(e)}\n\n`)).join('')); };
const question = { system: 's', history: [{ role: 'user', content: 'hi' }] };
const piece = (delta, finish = null) => ({ choices: [{ delta, finish_reason: finish }] });

async function openAi(answer) {
  const url = await serve((req, res) => (req.method === 'GET' ? json(res, { id: 'gpt-x' }) : answer(res)));
  return makeProvider({ PROVIDER: 'openai', OPENAI_API_KEY: 'made-up-key', OPENAI_BASE_URL: `${url}/v1`, LLM_MODEL: 'gpt-x' });
}

test('a stream that ends early is not taken for the whole answer', async () => {
  let events;
  const p = await openAi((res) => sse(res, events));
  events = [piece({ content: 'The answer is' })];
  await assert.rejects(p.ask({ ...question, onProgress: () => {} }), { message: 'OpenAI stopped in the middle of its reply.' });
  for (const end of [['[DONE]'], [piece({}, 'stop')]]) {          // either of the two says that it is all there
    events = [piece({ content: 'Four.' }), ...end];
    assert.equal((await p.ask({ ...question, onProgress: () => {} })).message.content, 'Four.');
  }
  await assert.rejects(readToolStream([Buffer.from('data: {"type":"message.delta","content":"The answer is"}\n\n')]), /ended early/);
});

test('OpenAI: a refusal and a left-out answer are said as Claude\'s are', async () => {
  let reply, events;
  const p = await openAi((res) => (events ? sse(res, events) : json(res, reply)));
  const told = async (more) => { const r = await p.ask({ ...question, ...more }); assert.equal(r.refused, true); assert.equal(r.message.content, '(OpenAI declined to answer that.)'); };
  reply = { choices: [{ message: { role: 'assistant', content: null, refusal: "I can't help with that." }, finish_reason: 'stop' }] };
  await told();
  reply = { choices: [{ message: { role: 'assistant', content: 'Half of' }, finish_reason: 'content_filter' }] };
  await told();
  events = [piece({ refusal: "I can't " }), piece({ refusal: 'help.' }), piece({}, 'stop'), '[DONE]'];
  await told({ onProgress: () => {} });
  events = [piece({ content: 'Half of' }), piece({}, 'content_filter'), '[DONE]'];
  await told({ onProgress: () => {} });
});

test('the reason in a reply that says it went well and holds an error is kept', async () => {
  const p = await openAi((res) => json(res, { error: { message: 'The model crashed (made up).' } }));
  for (const more of [{}, { onProgress: () => {} }]) await assert.rejects(p.ask({ ...question, ...more }), { message: 'OpenAI could not answer: The model crashed (made up).' });
});

test('Claude: a stream that ends early is said in plain words, not the library\'s', async () => {
  let events;
  const url = await serve((req, res) => (req.method === 'GET' ? json(res, { type: 'model', id: 'claude-x' }) : sse(res, events)));
  const p = anthropic({ wanted: 'claude-x', maxTokens: 100, apiKey: 'made-up-key', baseURL: url });
  const start = { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-x', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } };
  for (const sent of [[{ type: 'ping' }], [start, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'The answer is' } }]]) {
    events = sent;
    await assert.rejects(p.ask({ ...question, onProgress: () => {} }), { message: 'Anthropic stopped in the middle of its reply.' });
  }
});

test('the time to load a model counts toward the time for the answer', async () => {
  let loaded = false;
  const url = await serve((req, res) => {
    if (req.url === '/api/v1/models') return json(res, { models: [{ type: 'llm', key: 'm', loaded_instances: loaded ? [{ id: 'm' }] : [] }] });
    if (req.url === '/api/v1/chat') return setTimeout(() => { loaded = true; json(res, { output: [] }); }, 4000);
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });                 // an answer that never ends
    const t = setInterval(() => res.write(`data: ${JSON.stringify(piece({ content: 'la ' }))}\n\n`), 100);
    res.on('close', () => clearInterval(t));
  });
  const p = makeProvider({ LLM_URL: `${url}/v1`, ANSWER_MS: '3000', ANSWER_MOST_MS: '6000' }), t0 = Date.now();
  await assert.rejects(p.ask({ ...question, onProgress: () => {} }), { slow: true });
  assert.ok(Date.now() - t0 < 8000, `${Date.now() - t0} ms`);
});

test('a model that declines in words does not become a list', async () => {
  const ctx = (reply) => ({ zh: false, text: 'make a list', mark: '', write: async () => reply, script: async (t) => t });
  const asked = { kind: 'list', do: 'make', topic: 'locks' };
  for (const no of ["I'm sorry, but I can't help with that.", 'I cannot provide that list.', '抱歉，我无法帮忙。']) {
    const r = await basics.run(asked, ctx(no));
    assert.equal(r.tool, undefined, no); assert.match(r.reply, /declined to make that list/);
  }
  assert.equal((await basics.run(asked, ctx('- Sorry card\n- Flowers'))).tool.items.length, 2);
});

test('the end of a sentence from Help can be a thank-you', async () => {
  const pcm = Buffer.alloc(32000);
  for (let i = 4000; i < 12000; i++) pcm.writeInt16LE(i % 2 ? 8000 : -8000, i * 2);
  const r = await touch.phone['POST touch-hear']({ hear: async () => ({ text: ' Thank you.' }), cfg: { languages: ['en'] } }, { body: pcm });
  assert.equal(r.heard, 'Thank you.');
});

// ---- what a person reads ----
const zh = { ok: true, languages: ['zh'], chinese: 'simplified' };
const state = (llm, more = {}) => ({ say: { ok: Boolean(llm.ok), llm, stt: zh, workIq: { on: false }, ...more } });
const steps = (text) => new Function(`return async (page) => { ${text} }`)();

test('glasses in Chinese: no credit, and a question while LM Studio starts, are said in Chinese', async () => {
  const none = state({ ok: false, code: 'no credit', error: 'The OpenAI account is out of credit. Add credit at OpenAI, or choose LM Studio in Settings. After adding credit, ask your question again.' });
  await runPage({ health: [none], recheckMs: 60000, steps: steps(`await page.until('in Chinese', () => /^还没有就绪：OpenAI 账户没有余额了/.test(page.drawn().at(-1) ?? ''));`) }).then((r) => assert.equal(r.failed, null));
  const asked = 'LM Studio is starting its server on the computer. This can take a minute. Ask again in a moment.';
  const starting = state({ ok: false, code: 'unreachable', starting: true, error: 'LM Studio is starting its server on the computer. This can take a minute, and there is nothing to press.' });
  const r = await runPage({ health: [starting, starting, starting, starting, state({ ok: true, model: 'm' })], askError: asked, recheckMs: 500, steps: steps(`
    await page.until('starting', () => /^还没有就绪/.test(page.drawn().at(-1) ?? ''));
    window.askText('hello');
    await page.until('told in Chinese', () => page.drawn().some((t) => t.includes('请过一会儿再问')));
    await page.until('ready again', () => /已就绪/.test(page.drawn().at(-1)));`) });
  assert.equal(r.failed, null);
});

test('phone: it is not said to be ready while a model is loading', async () => {
  const loading = { say: { ok: true, llm: { ok: true, model: 'm', loading: true }, stt: { ok: true }, workIq: { on: false } } };
  const r = await runPage({ health: [loading], recheckMs: 100, steps: steps(`
    await page.wait(600);
    if (document.getElementById('st').textContent === 'Ready.') throw new Error('it says Ready.');`) });
  assert.equal(r.failed, null);
});

// The check files run side by side. A port the system picked and got back (listen(0), then close) can be gone
// when the bridge comes: another check file, or a connection, has taken it. fixtures/port.mjs has a stretch per file.
test('every check that starts a bridge takes its port from fixtures/port.mjs', () => {
  let looked = 0;
  for (const name of fs.readdirSync(new URL('.', import.meta.url)).filter((n) => n.endsWith('.mjs'))) {
    const code = fs.readFileSync(new URL(name, import.meta.url), 'utf8');
    for (const [, port] of code.matchAll(/\bPORT: (?:String\()?([a-z]\w*)\b(?![.(])/g)) {
      if (port === 'undefined' || port === 'await') continue;
      looked++;
      assert.match(code, new RegExp(`\\b${port} = (await )?freePort\\(\\)`), `${name}: PORT is "${port}", which does not come from freePort()`);
    }
  }
  assert.ok(looked > 20, `only ${looked} places found`);
});
