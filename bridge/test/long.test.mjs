// Long ones, through the running bridge: a conversation that has grown past what the model can read,
// and an answer that takes longer than the usual time. The model is a stand-in that refuses a long
// request the way LM Studio and Claude do, and writes as slowly as a check asks it to. The limits
// are set to seconds here (ANSWER_MS, ANSWER_MOST_MS), with wide margins for a busy computer.
import { SORT } from '../assistant/meant.mjs';
import test, { before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { watched } from './fixtures/watch.mjs';

const KEY = 'test-key-0123456789abcdefghijklmn';
const SOFT = 3000, MOST = 6000;            // the usual time, and the longest
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const letters = (messages) => messages.reduce((n, m) => n + (typeof m.content === 'string' ? m.content : m.content.map((p) => p.text ?? '').join('')).length, 0);
// room: how many letters of conversation the model can read (a picture does not count).
// write: instead of the reply, an async function that writes the answer piece by piece.
/** A stand-in for the model, one for each bridge: so what one is asked, and how slowly it writes, is no business of the others. */
function standIn() {
const lm = { requests: [], room: 5000, reply: 'Four.', write: null, refused: 0 };
const fake = http.createServer((req, res) => {
  let body = ''; req.on('data', (d) => { body += d; }); req.on('end', async () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url === '/api/v1/models') return out(200, { models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }], capabilities: { vision: true } }] });
    const claude = req.url.startsWith('/v1/messages');
    if (!claude && req.url !== '/v1/chat/completions') return out(404, {});
    const asked = JSON.parse(body); lm.requests.push(asked);
    const size = letters(asked.messages) + (claude ? String(asked.system).length : 0);
    if (size > lm.room) {
      lm.refused++;
      return out(400, claude ? { type: 'error', error: { type: 'invalid_request_error', message: `prompt is too long: ${size} tokens > ${lm.room} maximum` } }
        : { error: 'The number of tokens to keep from the initial prompt is greater than the context length.' });
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const send = claude ? (obj) => res.write(`event: ${obj.type}\ndata: ${JSON.stringify(obj)}\n\n`) : (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
    const piece = (text, thinking = false) => (claude ? send({ type: 'content_block_delta', index: 0, delta: thinking ? { type: 'thinking_delta', thinking: text } : { type: 'text_delta', text } })
      : send({ choices: [{ delta: thinking ? { reasoning_content: text } : { content: text } }] }));
    if (claude) {
      send({ type: 'message_start', message: { id: 'msg', type: 'message', role: 'assistant', model: asked.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
      send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
    }
    const fail = (message) => res.write(`event: error\ndata: ${JSON.stringify({ error: { message } })}\n\n`);
    if (lm.write) await lm.write({ piece, fail, gone: () => res.destroyed }); else piece(lm.reply);
    if (res.destroyed) return;
    if (claude) { send({ type: 'content_block_stop', index: 0 }); send({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 1 } }); send({ type: 'message_stop' }); res.end(); }
    else res.end('data: [DONE]\n\n');
  });
});
return { lm, fake };
}

/** Words one after another for ms (Infinity: until the bridge hangs up), a tenth of a second apart. */
const words = async ({ piece, gone }, ms, { thinking = false, word = 'la ' } = {}) => { for (const end = Date.now() + ms; Date.now() < end && !gone();) { piece(word, thinking); await sleep(100); } };
const never = async ({ gone }) => { while (!gone()) await sleep(100); };

const dirs = [], bridges = [], fakes = [];
async function startBridge(cloud = false) {
  const { lm, fake } = standIn(); fakes.push(fake);
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  const at = `http://127.0.0.1:${fake.address().port}`, env = cloud ? { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up', ANTHROPIC_BASE_URL: at } : { LLM_URL: `${at}/v1` };
  const port = await freePort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-long-'));
  dirs.push(dir);
  const child = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.mjs')], { env: cleanEnv({
    SETTINGS_FILE: path.join(dir, 'none.env'), DATA_DIR: dir, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, STT_CMD: `"${process.execPath}" -e 0`,
    START_LM_STUDIO: '0', OPEN_BROWSER: '0', ANSWER_MS: String(SOFT), ANSWER_MOST_MS: String(MOST), ...env }) });
  bridges.push(child);
  let log = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { log += d; });
  const url = (route) => `http://127.0.0.1:${port}/k/${KEY}/${route}`;
  const post = (route, body) => fetch(url(route), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const events = async (route, body) => (await (await post(route, body)).text()).trim().split('\n').map((l) => JSON.parse(l));
  const it = {
    lm, post, ask: async (text) => (await events('ask-text?stream=live', { text })).at(-1),
    again: async (how, turn) => (await events('ask-again?stream=live', { how, turn })).at(-1),
    fresh: async () => { await post('reset', {}); Object.assign(lm, { room: 5000, reply: 'Four.', write: null, refused: 0 }); lm.requests.length = 0; },
  };
  for (let i = 0; i < 100; i++) { try { if ((await fetch(url('health'))).ok) return it; } catch { /* not up yet */ } await sleep(100); }
  throw new Error(`bridge did not start:\n${log}`);
}

let local, claude, others, lm;              // others: a second pair, so that the slow ones run side by side. lm: the stand-in of local
before(async () => {
  let more; [local, claude, ...more] = await Promise.all([startBridge(), startBridge(true), startBridge(), startBridge(true)]);
  others = more; lm = local.lm;
});
after(async () => { await Promise.all(bridges.map(stopped)); for (const f of fakes) { f.close(); f.closeAllConnections(); } for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

/** What the model was sent last, without the instruction. */
const talk = (b = local) => b.lm.requests.at(-1).messages.filter((m) => m.role !== 'system').map((m) => m.content);
const LONG = (n) => `Letter ${n}: ${'the rent is due on the first of the month. '.repeat(28)}What does it say?`;   // about 1,200 letters

// ---- more than the model can read ---------------------------------------------------------
test('long questions, then short ones: each is answered, and the oldest turns make room', async () => {
  await local.fresh();
  for (const n of [1, 2, 3, 4, 5]) assert.equal((await local.ask(LONG(n))).reply, 'Four.', `long question ${n}`);
  for (const q of ['Which city is number 1?', 'And number 2?']) assert.equal((await local.ask(q)).reply, 'Four.', q);
  assert.ok(lm.refused > 0, 'the stand-in did refuse');
  assert.ok(letters(lm.requests.at(-1).messages) <= lm.room);
  assert.doesNotMatch(talk().join(), /Letter 1:/);
  assert.match(talk().join(), /Letter 5:[\s\S]*Which city[\s\S]*And number 2/);
  const before = lm.refused;
  await local.ask('And 3?');
  assert.equal(lm.refused, before, 'what had no room is forgotten, so it is not sent again');
});

for (const [name, bridge] of [['LM Studio', () => local], ['Claude ("prompt is too long")', () => claude]]) {
  test(`${name}: More and Shorter on a long conversation`, async () => {
    const b = bridge(), { lm } = b; await b.fresh(); lm.room = 9000;
    for (const n of [1, 2, 3, 4]) await b.ask(LONG(n));
    lm.reply = 'The moon is a big rock that goes around the Earth.';
    const { turn } = await b.ask('what is the moon');
    lm.room = letters(lm.requests.at(-1).messages) - SORT.length + 100;              // with the request for more, it is over
    const was = lm.refused;
    lm.reply = 'It has craters.';
    const more = await b.again('more', turn);
    assert.equal(more.reply, 'It has craters.', JSON.stringify(more));
    assert.ok(lm.refused > was);
    assert.match(talk(b).join(), /what is the moon/);
    lm.reply = 'A rock.';
    assert.equal((await b.again('shorter', turn)).reply, 'A rock.');
    lm.reply = 'Yes.';
    assert.equal((await b.ask('why')).reply, 'Yes.');
    assert.deepEqual(talk(b).slice(-3, -1), ['what is the moon', 'A rock.']);
  });
}

test('Claude: a long conversation, then a short question', async () => {
  await claude.fresh();
  for (const n of [1, 2, 3, 4, 5]) assert.equal((await claude.ask(LONG(n))).reply, 'Four.', `long question ${n}`);
  assert.equal((await claude.ask('Which city?')).reply, 'Four.');
  assert.ok(claude.lm.refused > 0);
});

test('a question that is too long all by itself is said so, and the next one is answered', async () => {
  await local.fresh();
  await local.ask('what is the moon');
  lm.room = 1000;
  assert.match((await local.ask(LONG(1))).error, /too much for the model to read at once/);
  assert.equal((await local.ask('why')).reply, 'Four.');
});

test('the model runs out of room in the middle of its answer: what was read stays', async () => {
  await local.fresh(); await local.ask('what is the sun');
  lm.write = async ({ piece, fail }) => { piece('The moon is a rock'); await sleep(100); fail('context size has been exceeded'); };
  assert.equal((await local.ask('what is the moon')).reply, 'The moon is a rock...');
  lm.write = null; await local.ask('why');
  assert.deepEqual(talk().slice(0, 2), ['what is the moon', 'The moon is a rock...'], 'the older turns made room');
});

const PICTURE = 'data:image/jpeg;base64,/9j/AAAA';
test('questions about a picture, after long ones: the picture still goes along', async () => {
  await local.fresh();
  assert.ok((await (await local.post('do/photo', { picture: PICTURE })).json()).id);
  lm.reply = 'A water bill.';
  for (const q of [LONG(1), LONG(2), LONG(3), LONG(4), 'What does this say?', 'Who sent it?']) {
    const r = await local.ask(q);
    assert.match(r.reply ?? '', /A water bill/, JSON.stringify(r));
    assert.match(JSON.stringify(talk()[0]), /image_url/);
  }
  assert.ok(lm.refused > 0, 'the stand-in did refuse');
  await local.post('do/photo-done', {});
});

// ---- longer than the usual time -------------------------------------------------------------
// Three rows side by side, and in a row one check after the other: two of them have a pair of bridges, the third its own.
describe('longer than the usual time', { concurrency: 3 }, () => {
describe('still writing, or silent', { concurrency: 1 }, () => {
test('a model that is still writing, or thinking, past the usual time is allowed to finish', async () => {
  await Promise.all(others.map(async (b) => {
    await b.fresh();
    b.lm.write = async (to) => { await words(to, SOFT + 800, { thinking: true }); to.piece('Done.'); };
    assert.equal((await b.ask('think about it')).reply, 'Done.');
    b.lm.write = async (to) => { await words(to, SOFT + 800); to.piece('end'); };
    assert.match((await b.ask('tell me a long one')).reply, /^la la .*end$/);
  }));
});

test('a model that says nothing is stopped at the usual time, and the next question is answered', async () => {
  await Promise.all(others.map(async (b) => {
    await b.fresh();
    b.lm.write = never;
    const t0 = Date.now();
    assert.match((await b.ask('hello')).error, /took too long to answer/);
    assert.ok(Date.now() - t0 >= SOFT - 100);
    b.lm.write = null;
    assert.equal((await b.ask('again')).reply, 'Four.');
    assert.equal(talk(b).length, 1);
  }));
});
});

describe('stopped in the middle', { concurrency: 1 }, () => {
test('an answer that stops coming, or never ends, is stopped, and what was written stays, marked as unfinished', async () => {
  await Promise.all([local, claude].map(async (b) => {
    for (const write of [async (to) => { to.piece('The moon is a rock'); await never(to); }, (to) => words(to, Infinity)]) {
      await b.fresh(); b.lm.write = write;
      const r = await b.ask('what is the moon');
      assert.match(r.reply ?? '', /^(The moon is a rock|la la .*la)\.\.\.$/, JSON.stringify(r));
      b.lm.write = null; await b.ask('why');
      assert.deepEqual(talk(b).slice(0, 2), ['what is the moon', r.reply]);
    }
  }));
});

test('"More" that stops coming: what was written is added to the answer', async () => {
  await local.fresh(); lm.reply = 'The moon is a big rock.';
  const { turn } = await local.ask('what is the moon');
  lm.write = async (to) => { to.piece('It has craters and'); await never(to); };
  assert.equal((await local.again('more', turn)).reply, 'It has craters and...');
  lm.write = null; await local.ask('why');
  assert.equal(talk()[1], 'The moon is a big rock.\n\nIt has craters and...');
});

test('an answer about a picture that stops coming stays on the glasses', async () => {
  await local.fresh();
  assert.ok((await (await local.post('do/photo', { picture: PICTURE })).json()).id);
  lm.write = async (to) => { to.piece('A water bill for'); await never(to); };
  const r = await local.ask('What does this say?');
  assert.match(r.reply ?? '', /^A water bill for\.\.\./, JSON.stringify(r));
  await local.post('do/photo-done', {});
});
});

test('LM Studio that quits while the model loads: it is not said that the model could not be loaded, and it is tried again once it is back', async (t) => {
  let mode = 'hang';
  const handler = (req, res) => { req.resume(); req.on('end', () => {
    const out = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/api/v1/models') return out({ models: [{ type: 'llm', key: 'm', loaded_instances: mode === 'loaded' ? [{ id: 'm' }] : [] }] });
    if (mode === 'hang') return;                                             // loading
    mode = 'loaded'; out({ output: [] });
  }); };
  const listen = (port) => new Promise((r) => { const s = http.createServer(handler); s.listen(port, '127.0.0.1', () => r(s)); });
  const port = await freePort(); let lm = await listen(port);      // one of this file's own: it is bound again below
  t.after(() => { lm.closeAllConnections(); lm.close(); });
  const w = await watched(t, { env: { LLM_URL: `http://127.0.0.1:${port}/v1` } });
  const health = async () => (await w.get('health')).json;
  assert.equal((await health()).llm.loading, true);                          // the phone asks, and the load starts
  lm.closeAllConnections(); lm.close();
  for (const end = Date.now() + 15000; (await health()).llm.code !== 'unreachable';) { assert.ok(Date.now() < end, 'it is seen to be gone'); await new Promise((r) => setTimeout(r, 50)); }
  mode = 'ready'; lm = await listen(port);
  for (const end = Date.now() + 15000; mode !== 'loaded';) { assert.ok(Date.now() < end, 'loaded without waiting five minutes'); const h = await health(); assert.notEqual(h.llm.code, 'not loaded'); await new Promise((r) => setTimeout(r, 100)); }
});
});
