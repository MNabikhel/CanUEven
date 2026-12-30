// The local model provider against a stand-in for LM Studio. The stand-in answers the way
// the real LM Studio (0.4) was seen to: it loads a model at its first use, with the context
// length the request names; it refuses a load there is no memory for; it asks for an API
// token only when told to; and while it swaps models it answers 500 with an error page.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import './fixtures/stays-open.mjs';
import { openAiCompatible } from '../providers.mjs';
import { serverAnswers } from '../lmstudio.mjs';

const PAGE = '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Error</title>\n</head>\n<body>\n<pre>Internal Server Error</pre>\n</body>\n</html>\n';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const GB = 2 ** 30;
const chat = (key, more = {}) => ({ type: 'llm', key, display_name: key.split('/').pop(), size_bytes: 2 * GB, max_context_length: 32768, loaded_instances: [], capabilities: {}, ...more });

const lm = {};
function reset(more = {}) {
  Object.assign(lm, {
    models: [chat('test/model')], seen: [], fail: 0, loadMs: 0, loadDoneAt: 0,
    token: '',                       // with one set, every request must carry it
    roomFor: Infinity,               // the longest context there is memory for
    old: false,                      // an LM Studio from before its own chat address existed
    own: 4096,                       // the context LM Studio picks when the request names none
    job: null, catalogue: ['google/gemma-4-e4b'],
    finish: '',                      // the finish_reason of an answer ('length': cut off by the length limit)
    reads: Infinity,                 // the longest request the model can read, in letters
    tooLong: null,                   // how it is refused then: (json, res) => ..., or null for LM Studio's way
    refuse: null,                    // the body of a 400 that every question gets
    events: null,                    // server-sent events to answer a streamed question with
  }, more);
}
reset();
const find = (id) => lm.models.find((m) => m.key === id || m.loaded_instances.some((i) => i.id === id));
function loadNow(m, room) {
  if (room > lm.roomFor || !lm.models.includes(m)) return false;     // not there any more: a request of an earlier check that was called off can still come to its end here
  for (const other of lm.models) if (other !== m) other.loaded_instances = [];      // one model loaded this way at a time
  m.loaded_instances = [{ id: m.key, config: { context_length: room } }];
  return true;
}

const server = http.createServer((req, res) => {
  let text = '';
  req.on('data', (c) => { text += c; });
  req.on('end', async () => {
    const json = (o, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const asked = text ? JSON.parse(text) : {};
    lm.seen.push({ url: req.url, asked, at: Date.now(), said: asked.messages?.at(-1).content ?? asked.input });
    if (lm.token && req.headers.authorization !== `Bearer ${lm.token}`) return json({ error: { message: 'An LM Studio API token is required', type: 'unauthorized' } }, 401);
    if (req.url === '/api/v1/models') return json({ models: lm.models });
    if (req.url === '/api/v1/models/unload') {
      const m = find(asked.instance_id);
      if (!m?.loaded_instances.length) return json({ error: { type: 'model_not_found', message: 'not loaded' } }, 404);
      m.loaded_instances = [];
      return json({ instance_id: asked.instance_id });
    }
    if (req.url === '/api/v1/models/download') {
      if (lm.old) return json({ error: 'Unexpected endpoint or method. (POST /api/v1/models/download)' }, 404);
      if (find(asked.model)) return json({ status: 'already_downloaded' });
      if (!lm.catalogue.includes(asked.model)) return json({ error: { type: 'model_not_found', message: `${asked.model} not found - it either does not exist or you do not have permission to read it` } }, 404);
      lm.job = { job_id: 'job_1', status: 'downloading', total_size_bytes: 64457, model: asked.model };
      return json({ job_id: 'job_1', status: 'downloading', total_size_bytes: 64457, started_at: '2026-12-17T19:42:48.116Z' });
    }
    if (req.url.startsWith('/api/v1/models/download/status/')) {
      if (!lm.job || !req.url.endsWith(lm.job.job_id)) return json({ error: { type: 'job_not_found', message: 'no such job' } }, 404);
      const { model, ...status } = lm.job;
      return json(status);
    }
    const letters = asked.messages ? asked.messages.reduce((n, m) => n + (typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? '')).length, 0) : String(asked.input ?? '').length;
    if (letters > lm.reads && asked.max_output_tokens !== 1) return lm.tooLong ? lm.tooLong(json, res) : json({ error: 'The number of tokens to keep from the initial prompt is greater than the context length. Try to load the model with a larger context length, or provide a shorter input' }, 400);
    if (req.url === '/api/v1/chat') {
      if (lm.old) return json({ error: 'Unexpected endpoint or method. (POST /api/v1/chat)' }, 404);
      const m = find(asked.model);
      if (!m) return json({ error: { type: 'model_not_found', message: `Model ${asked.model} not found in downloaded models` } }, 404);
      await sleep(lm.loadMs);
      if (!m.loaded_instances.length && !loadNow(m, asked.context_length ?? lm.own)) {
        return json({ error: { type: 'model_load_failed', message: `Failed to load LLM '${m.key}': Error: Model loading was stopped due to insufficient system resources.` } }, 500);
      }
      lm.loadDoneAt = Date.now();
      return json({ model_instance_id: m.key, output: asked.integrations ? [{ type: 'message', content: 'At three.' }] : [], stats: {} });
    }
    if (req.method === 'GET' && req.url.startsWith('/v1/models/')) return json({ id: 'test/model' });   // a cloud service's check of its model
    // the OpenAI-style address: a model that is not in memory is loaded with LM Studio's own context
    const m = find(asked.model);
    if (m && !m.loaded_instances.length) { await sleep(lm.loadMs); loadNow(m, lm.own); lm.loadDoneAt = Date.now(); }
    if (asked.messages.at(-1).content === 'Hi' && asked.max_tokens === 1) return json({ choices: [{ message: { role: 'assistant', content: '' } }] });
    if (lm.fail > 0) { lm.fail--; res.writeHead(500, { 'Content-Type': 'text/html' }); return res.end(PAGE); }
    if (lm.refuse) return json(lm.refuse, 400);
    if (asked.stream && lm.events) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      return res.end(`${lm.events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')}data: [DONE]\n\n`);
    }
    json({ choices: [{ message: { role: 'assistant', content: 'Paris.' }, ...(lm.finish ? { finish_reason: lm.finish } : {}) }] });
  });
});
const port = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(server.address().port)));
test.after(() => server.close());
const provider = (more = {}) => openAiCompatible({ name: 'LM Studio', cloud: false, url: `http://127.0.0.1:${port}/v1`, wanted: '', maxTokens: 100, retryMs: 30, context: 16384, ...more });
const question = { system: 'Be brief.', history: [{ role: 'user', content: 'Capital of France?' }] };
const room = (key = 'test/model') => find(key).loaded_instances[0]?.config.context_length ?? 0;
const sent = (url) => lm.seen.filter((s) => s.url === url);

test('a question asked while the model is being loaded waits for the load to finish', async () => {
  reset({ loadMs: 300 });
  const p = provider();
  const loading = p.load();
  await sleep(30);
  const { message } = await p.ask(question);
  await loading;
  assert.equal(message.content, 'Paris.');
  assert.deepEqual(lm.seen.filter((s) => s.said).map((s) => s.said), ['Hi', 'Capital of France?']);
  assert.ok(sent('/v1/chat/completions')[0].at >= lm.loadDoneAt, 'the question reached the model server only after the load was done');
});

test('a question that was stopped no longer waits for a model that does not come into memory; the load itself goes on', async () => {
  const stray = []; const note = (e) => stray.push(e); process.on('unhandledRejection', note);
  const within = (p) => Promise.race([p.then(() => 'answered', (e) => e.message), sleep(500).then(() => 'still waiting')]);
  for (const own of [false, true]) {                                     // own: the question starts the load itself
    reset({ loadMs: 1500 }); const p = provider(), stop = new AbortController(), load = own ? null : p.load(); let listening = 0;
    for (const [name, by] of [['addEventListener', 1], ['removeEventListener', -1]]) { const was = stop.signal[name]; stop.signal[name] = function (...a) { listening += by; return was.apply(this, a); }; }
    const asked = p.ask({ ...question, cancel: stop.signal }); await sleep(100); stop.abort();
    assert.equal(await within(asked), 'The question was cancelled.');
    assert.equal(await within(p.ask({ ...question, cancel: AbortSignal.abort() })), 'The question was cancelled.', 'stopped before it came');
    const { message } = await p.ask(question); await load;                // the load was not cut off: the next one waits for it
    assert.equal(message.content, 'Paris.'); assert.deepEqual(lm.seen.filter((s) => s.said).map((s) => s.said), ['Hi', 'Capital of France?']);
    assert.ok(listening <= 0, 'nothing is left listening');
    // a load that fails after the question was stopped is nobody's error, and is told to the next one
    reset({ loadMs: 300, roomFor: -1 }); const q = provider(), off = new AbortController(), gone = q.ask({ ...question, cancel: off.signal }); await sleep(50); off.abort();
    const e = await gone.catch((x) => x); assert.deepEqual([e.message, e.noLoad], ['The question was cancelled.', undefined], 'not taken for a model that cannot be loaded');
    await q.load().catch(() => {}); await sleep(50);                     // it tries three times: to its end, or the last try comes in the next round
  }
  process.off('unhandledRejection', note); assert.deepEqual(stray, []);
});

test('a 500 from the local model server is tried once more', async () => {
  reset({ fail: 1 });
  const { message } = await provider().ask(question);
  assert.equal(message.content, 'Paris.');
  assert.equal(sent('/v1/chat/completions').length, 2);
});

test('an error the model server sends as plain text is shown without brackets and quotes', async () => {
  reset({ refuse: { error: 'No models loaded. Please load a model.' } });
  await assert.rejects(provider().ask(question), /^Error: The model server answered 400: No models loaded\. Please load a model\.$/);
  reset({ refuse: { error: { message: 'No models loaded.' } } });
  await assert.rejects(provider().ask(question), /^Error: The model server answered 400: No models loaded\.$/);
});

test('a model that crashed or was put away is not a server that takes no form', async () => {
  const schema = { name: 'deed', schema: { type: 'object' } }, never = async (body) => { reset({ refuse: body }); const e = await provider().ask({ ...question, schema }).catch((x) => x); return [e.noForm, e.never]; };
  assert.deepEqual(await never({ error: 'The model has crashed without additional information.' }), [true, false]);
  assert.deepEqual(await never({ error: { message: 'Model unloaded.' } }), [true, false]);
  assert.deepEqual(await never({ error: "'response_format' is not supported" }), [true, true]);
});

test("an error page from the model server is reported in words, without its markup", async () => {
  reset({ fail: 2 });
  await assert.rejects(provider().ask(question), (e) => {
    assert.equal(e.message, 'The model server answered 500: Internal Server Error');
    return true;
  });
  assert.equal(sent('/v1/chat/completions').length, 2, 'tried twice, not more');
});

test('an answer cut off by the length limit is marked as cut off, streamed or not', async () => {
  reset({ finish: 'length' });
  assert.equal((await provider().ask(question)).message.stopped, 'length');
  reset({ finish: 'stop' });
  assert.equal('stopped' in (await provider().ask(question)).message, false);
  reset({ events: [{ choices: [{ delta: { content: 'The capital of France is' } }] }, { choices: [{ delta: {}, finish_reason: 'length' }] }] });
  const { message } = await provider().ask({ ...question, onProgress: () => {} });
  assert.equal(message.content, 'The capital of France is');
  assert.equal(message.stopped, 'length');
});

test('an error the model server sends in the middle of its reply is reported, not shown as the answer', async () => {
  reset({ events: [{ choices: [{ delta: { content: 'The cap' } }] }, { error: { message: 'out of memory' } }] });
  await assert.rejects(provider().ask({ ...question, onProgress: () => {} }), /^Error: The model server stopped in the middle of its reply: out of memory$/);
});

test('with Work IQ through its program, a cut-off answer is marked and an error in the middle is reported', async () => {
  const lookUp = { offered: async () => [], call: async () => '' };      // offers no look-ups: the model answers by itself
  const viaProgram = { ...question, workIq: { via: 'program' }, lookUp };
  reset({ finish: 'length' });
  assert.equal((await provider().ask(viaProgram)).message.stopped, 'length');
  reset({ finish: 'stop' });
  assert.equal('stopped' in (await provider().ask(viaProgram)).message, false);
  reset({ events: [{ choices: [{ delta: { content: 'The capital of France is' } }] }, { choices: [{ delta: {}, finish_reason: 'length' }] }] });
  assert.equal((await provider().ask({ ...viaProgram, onProgress: () => {} })).message.stopped, 'length');
  reset({ events: [{ choices: [{ delta: { content: 'The cap' } }] }, { error: { message: 'out of memory' } }] });
  await assert.rejects(provider().ask({ ...viaProgram, onProgress: () => {} }), /^Error: The model server stopped in the middle of its reply: out of memory$/);
});

// ---- a conversation longer than the model's context ---------------------------------------
const turns = (...sizes) => sizes.flatMap((n, i) => [{ role: 'user', content: `q${i} `.padEnd(n, 'x') }, { role: 'assistant', content: `a${i}` }]);
const asks = () => lm.seen.filter((s) => s.asked.messages || (s.asked.input && s.asked.max_output_tokens !== 1));   // not the one word that loads a model
const told = (s) => s.asked.messages.slice(1).map((m) => (typeof m.content === 'string' ? m.content.slice(0, 2) : m.content.map((p) => p.type).join('+')));
const LAST = { role: 'user', content: 'and now?' };
const PLAIN = 'That is too much for the model to read at once. Ask something shorter, or give the model a longer context length in LM Studio.';
const inStream = (said, before = []) => (_json, res) => { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.end([...before.map((delta) => ({ choices: [{ delta }] })), { error: { message: said } }].map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')); };

test('when the conversation is too long for the model, its oldest turns are left out until the rest fits', async () => {
  const history = [...turns(900, 100, 100), LAST], onProgress = () => {};
  const code = (message, status = 400) => (json) => json({ error: { message } }, status);
  for (const tooLong of [null, code("This model's maximum context length is 1000 tokens. However, your messages resulted in 1200 tokens."), code('Your input exceeds the context window of this model. Please adjust your input and try again.'),
    code('the request exceeds the available context size, try increasing it'), inStream('Trying to keep the first 5012 tokens when context the overflows. However, the model is loaded with context length of only 4096 tokens, which is not enough.')]) {
    reset({ reads: 400, tooLong });
    const { message, left } = await provider().ask({ system: 's', history, onProgress, needs: 1 });
    assert.equal(message.content, 'Paris.'); assert.equal(left, 2); assert.deepEqual(asks().map(told), [['q0', 'a0', 'q1', 'a1', 'q2', 'a2', 'an'], ['q1', 'a1', 'q2', 'a2', 'an']]);
  }
  reset({ reads: 1e5 });
  assert.equal('left' in await provider().ask({ system: 's', history, needs: 1 }), false, 'nothing is left out while it fits');
  // a caller that did not say so gets nothing left out: for an app, the first message is the wish
  reset({ reads: 400 });
  await assert.rejects(provider().ask({ system: 's', history }), /answered 400: The number of tokens to keep/); assert.equal(asks().length, 1);
  // a picture stands with the first question, and goes along
  reset({ reads: 400 });
  const seen = structuredClone(history); seen[0].content = [{ type: 'image_url', image_url: { url: 'data:,' } }, { type: 'text', text: 'x'.repeat(900) }];
  await provider().ask({ system: 's', history: seen, needs: 1 });
  assert.deepEqual(told(asks().at(-1)), ['image_url+text', 'a1', 'q2', 'a2', 'an']);
});

test('when even the question is too long, that is said in plain words; and what is needed is never left out', async () => {
  reset({ reads: 50 });
  const long = { role: 'user', content: 'y'.repeat(300) };
  await assert.rejects(provider().ask({ system: 's', history: [...turns(20, 20), long], needs: 1 }), { message: PLAIN });
  assert.deepEqual(asks().map((s) => told(s).length), [5, 3, 1], 'once for each turn, and no more');
  reset({ reads: 50 });
  await assert.rejects(provider().ask({ system: 's', history: [...turns(20, 100), LAST], needs: 3 }), { message: PLAIN });
  assert.deepEqual(asks().map((s) => told(s).length), [5, 3]);
  reset({ reads: 50, tooLong: (json) => json({ error: { message: 'maximum context length', code: 'context_length_exceeded' } }, 400) });
  await assert.rejects(provider({ cloud: true, name: 'OpenAI', wanted: 'test/model', url: `http://127.0.0.1:${port}/v1` }).ask({ system: 's', history: [long], needs: 1 }), { message: 'That is too much for OpenAI to read at once. Ask something shorter.' });
});

test('an answer that fills the room itself is not asked for again; one that only thought gets one more try', async () => {
  const history = [...turns(30, 30, 30), LAST], full = 'Reached context length of 4096 tokens with model (arch: llama), which does not currently support mid-generation context overflow.';
  reset({ reads: 0, tooLong: inStream(full, [{ content: 'A long' }, { content: ' answer' }]) });
  let shown = '';
  await assert.rejects(provider().ask({ system: 's', history, onProgress: (p) => { shown = p.answer; }, needs: 1 }), (e) => e.tooLong && /stopped in the middle/.test(e.message));
  assert.equal(shown, 'A long answer'); assert.equal(asks().length, 1);
  reset({ reads: 0, tooLong: inStream(full, [{ reasoning_content: 'Hm.' }]) });
  await assert.rejects(provider().ask({ system: 's', history, onProgress: () => {}, needs: 1 }), { message: PLAIN });
  assert.deepEqual(asks().map((s) => told(s).length), [7, 1]);
});

test('stopped while it is asked again with less, it stops', async () => {
  const cancel = new AbortController();
  reset({ reads: 0, tooLong: (json) => { if (asks().length === 2) { cancel.abort(); return; } json({ error: 'greater than the context length' }, 400); } });
  await assert.rejects(provider().ask({ system: 's', history: [...turns(30, 30, 30), LAST], onProgress: () => {}, cancel: cancel.signal, needs: 1 }), { message: 'The question was cancelled.' });
  assert.equal(asks().length, 2);
});

test('with Work IQ, too, the oldest turns make room: for the question, and for what was found', async () => {
  const history = [...turns(900, 100), LAST];
  reset({ reads: 600 });
  const native = await provider().ask({ system: 's', history, workIq: { server: 'workiq', tools: ['ask'] }, needs: 1 });
  assert.equal(native.message.content, 'At three.'); assert.equal(native.left, 2);
  // through its program: the conversation fits, and with what was found it does not
  let asked = 0;
  const lookUp = { offered: async () => [{ name: 'ask', parameters: {} }], call: async () => { asked++; lm.events = null; return 'f'.repeat(1400); } };
  reset({ reads: 3000 });
  const wants = { choices: [{ delta: { tool_calls: [{ index: 0, id: 'c1', function: { name: 'ask', arguments: '{}' } }] } }] };
  lm.events = [wants];
  const onProgress = () => {};
  const got = await provider().ask({ system: 's', history: [...turns(1500, 100), LAST], workIq: { via: 'program' }, lookUp, needs: 1, onProgress });
  assert.equal(got.message.content, 'Paris.'); assert.equal(got.left, 2); assert.equal(asked, 1, 'nothing is looked up twice');
  assert.deepEqual(asks().map((s) => s.asked.messages.slice(1).map((m) => m.role[0]).join('')), ['uauau', 'uauauat', 'uauat']);
});

// ---- loading with enough room -------------------------------------------------------------
test('the model is loaded with room for a long request, through LM Studio\'s own chat address', async () => {
  reset();
  assert.equal(await provider().load(), 'test/model');
  assert.equal(room(), 16384);
  const [load] = sent('/api/v1/chat');
  assert.deepEqual(load.asked, { model: 'test/model', input: 'Hi', max_output_tokens: 1, store: false, context_length: 16384 }, 'one word, nothing kept, and the room asked for');
  assert.equal(sent('/v1/chat/completions').length, 0);
});

test('never more room than the model allows, and LM Studio\'s own choice when the settings say so', async () => {
  reset({ models: [chat('test/model', { max_context_length: 4096 })] });
  await provider().load();
  assert.equal(room(), 4096);

  reset();
  await provider({ context: 0 }).load();
  assert.equal(room(), 4096, "LM Studio's own setting");
  assert.equal('context_length' in sent('/api/v1/chat')[0].asked, false, 'no context length is named at all');
});

test('a computer without the memory for that room gets a smaller one, not a failure', async () => {
  reset({ roomFor: 8192 });
  await provider().load();
  assert.equal(room(), 8192);
  assert.deepEqual(sent('/api/v1/chat').map((s) => s.asked.context_length), [16384, 8192]);

  reset({ roomFor: 4096 });
  await provider().load();
  assert.equal(room(), 4096, "and LM Studio's own when even that does not fit");
  assert.deepEqual(sent('/api/v1/chat').map((s) => s.asked.context_length), [16384, 8192, undefined]);
});

test('a model that cannot be loaded at all says why', async () => {
  reset({ roomFor: 0 });
  await assert.rejects(provider().load(), /The model server answered 500: Failed to load LLM 'test\/model'.*insufficient system resources/);
});

test('a model that is in memory already is left as it is', async () => {
  reset();
  loadNow(find('test/model'), 4096);                                     // loaded by the owner in LM Studio
  lm.seen = [];
  await provider().load();
  assert.equal(room(), 4096);
  assert.deepEqual(lm.seen.map((s) => s.url), ['/api/v1/models'], 'only looked at');
});

test('asked to, it is put away and loaded again with the room', async () => {
  reset();
  loadNow(find('test/model'), 4096);
  await provider().load({ again: true });
  assert.equal(room(), 16384);
  assert.deepEqual(sent('/api/v1/models/unload').map((s) => s.asked), [{ instance_id: 'test/model' }]);
  await provider().load({ again: true });                                 // not in memory: an ordinary load
  reset();
  await provider().load({ again: true });
  assert.equal(sent('/api/v1/models/unload').length, 0, 'nothing to put away');
  assert.equal(room(), 16384);
});

test('two loads asked for at once are one load', async () => {
  reset({ loadMs: 100 });
  const p = provider();
  const [a, b] = await Promise.all([p.load(), p.load()]);
  assert.equal(a, 'test/model'); assert.equal(b, 'test/model');
  assert.equal(sent('/api/v1/chat').length, 1);
});

test('a question to a model that is not in memory loads it with the room first', async () => {
  reset();                                                                // e.g. LM Studio put it away after an idle hour
  const { message } = await provider().ask(question);
  assert.equal(message.content, 'Paris.');
  assert.equal(room(), 16384, "not LM Studio's own 4096, which asking would have given it");
  assert.deepEqual(lm.seen.filter((s) => s.said).map((s) => s.url), ['/api/v1/chat', '/v1/chat/completions']);
});

test('an LM Studio from before its own chat address is asked the older way', async () => {
  reset({ old: true });
  assert.equal(await provider().load(), 'test/model');
  assert.equal(room(), 4096);
  assert.deepEqual(lm.seen.filter((s) => s.said).map((s) => s.url), ['/api/v1/chat', '/v1/chat/completions']);
});

test('with nothing chosen, a model too big for this computer is passed over', async () => {
  reset({ models: [chat('big/one', { size_bytes: 20 * GB }), chat('fits/fine', { size_bytes: 5 * GB })] });
  assert.equal((await provider({ memory: 16 * GB }).model()).id, 'fits/fine');
  assert.equal((await provider().model()).id, 'big/one', 'memory unknown: the first, as before');
  assert.equal((await provider({ memory: 16 * GB, wanted: 'big/one' }).model()).id, 'big/one', 'a model the owner chose is never second-guessed');
});

// ---- thinking -------------------------------------------------------------------------------
test('a model that can think is asked to skip it only when the answer should come quickly', async () => {
  const thinker = chat('test/model', { capabilities: { reasoning: { allowed_options: ['off', 'on'], default: 'on' } } });
  reset({ models: [thinker] });
  await provider().ask({ ...question, think: false });
  assert.equal(sent('/v1/chat/completions')[0].asked.reasoning_effort, 'none');

  reset({ models: [chat('test/model', { capabilities: thinker.capabilities })] });
  await provider().ask(question);                                         // thinking wanted (the default for whoever does not say)
  assert.equal('reasoning_effort' in sent('/v1/chat/completions')[0].asked, false);

  reset();                                                                // a model that never thinks: nothing extra is sent
  await provider().ask({ ...question, think: false });
  assert.equal('reasoning_effort' in sent('/v1/chat/completions')[0].asked, false);

  reset({ models: [chat('test/model', { capabilities: { reasoning: { allowed_options: ['on'], default: 'on' } } })] });
  await provider().ask({ ...question, think: false });                    // it always thinks: asking it not to could fail
  assert.equal('reasoning_effort' in sent('/v1/chat/completions')[0].asked, false);

  reset({ models: [chat('test/model', { capabilities: { reasoning: { allowed_options: ['low', 'medium', 'high'], default: 'medium' } } })] });
  await provider().ask({ ...question, think: false });                    // it can only think less: the least it takes
  assert.equal(sent('/v1/chat/completions')[0].asked.reasoning_effort, 'low');
});

// ---- the API token ---------------------------------------------------------------------------
test('LM Studio that asks for no token: none is needed, and the screens are told so', async () => {
  reset();
  const seen = await provider().look();
  assert.equal(seen.server, true);
  assert.equal(seen.token, 'none');
  assert.equal(seen.models, 1);
  assert.deepEqual(seen.model, { id: 'test/model', loaded: false, name: 'model', context: 0, maxContext: 32768, sizeBytes: 2 * GB, canThink: false });
  assert.equal((await provider({ apiKey: 'left-over' }).look()).token, 'none', 'a saved token changes nothing when LM Studio does not ask');
});

test('LM Studio that asks for a token: needed, refused or accepted, with what to do', async () => {
  reset({ token: 'sk-lm-right' });
  let seen = await provider().look();
  assert.equal(seen.token, 'needed');
  assert.equal(seen.code, 'token');
  assert.match(seen.problem, /asks for an API token, because Require Authentication is switched on.*Switch that off.*or create a token there \(Manage Tokens\) and paste it in Settings/);
  await assert.rejects(provider().model(), (e) => e.code === 'token');

  seen = await provider({ apiKey: 'sk-lm-wrong' }).look();
  assert.equal(seen.token, 'refused');
  assert.match(seen.problem, /did not accept the saved API token/);

  seen = await provider({ apiKey: 'sk-lm-right' }).look();
  assert.equal(seen.token, 'accepted');
  assert.equal(seen.problem, '');
  assert.equal(seen.model.id, 'test/model');
});

test('a cloud service that refuses the key is asked once, not at every status poll', async () => {
  reset({ token: 'the-right-key' });
  const cloud = openAiCompatible({ name: 'OpenAI', cloud: true, url: `http://127.0.0.1:${port}/v1`, apiKey: 'sk-wrong', wanted: 'gpt-x', maxTokens: 100 });
  for (let i = 0; i < 3; i++) await assert.rejects(cloud.model(), /OpenAI did not accept the API key/);
  assert.equal(lm.seen.length, 1);
});

test('a passing failure seen by the status screens does not refuse the next question', async () => {
  // A stand-in OpenAI that is busy at the first check and fine after it.
  let checks = 0;
  const openai = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      res.writeHead(req.url.startsWith('/v1/models/') && checks++ === 0 ? 503 : 200, { 'Content-Type': 'application/json' });
      res.end(req.url.startsWith('/v1/models/') ? (checks === 1 ? 'busy' : JSON.stringify({ id: 'gpt-x' }))
        : JSON.stringify({ choices: [{ message: { role: 'assistant', content: 'hi' }, finish_reason: 'stop' }] }));
    });
  });
  const at = await new Promise((r) => openai.listen(0, '127.0.0.1', () => r(openai.address().port)));
  try {
    const cloud = openAiCompatible({ name: 'OpenAI', cloud: true, url: `http://127.0.0.1:${at}/v1`, apiKey: 'k', wanted: 'gpt-x', maxTokens: 100 });
    await assert.rejects(cloud.model(), /503/);
    await assert.rejects(cloud.model(), /503/);                 // the status screens still keep the failure
    assert.equal(checks, 1);
    assert.equal((await cloud.ask({ system: 's', history: [{ role: 'user', content: 'q' }] })).message.content, 'hi');
    assert.equal(checks, 2);                                     // a question checks again
  } finally { openai.close(); }
});

test('a server that is off, and an LM Studio with no chat model', async () => {
  const off = openAiCompatible({ name: 'LM Studio', cloud: false, url: 'http://127.0.0.1:9/v1', wanted: '', maxTokens: 100 });
  const seen = await off.look();
  assert.equal(seen.server, false);
  assert.match(seen.problem, /LM Studio's server isn't answering on the computer/);
  assert.doesNotMatch(seen.problem, /127\.0\.0\.1/);                     // what to do, not an address
  assert.equal(seen.code, 'unreachable');                                // the screen offers its Start button on this
  await assert.rejects(off.model(), (e) => e.code === 'unreachable' && /Developer tab/.test(e.message));
  // anywhere the bridge cannot start it (another computer), the address is what helps;
  // 0.0.0.0 stands in for one, as it fails at once and is not a name the Start button accepts
  const far = openAiCompatible({ name: 'LM Studio', cloud: false, url: 'http://0.0.0.0:9/v1', wanted: '', maxTokens: 100 });
  assert.match((await far.look()).problem, /Can't reach the model server at http:\/\/0\.0\.0\.0:9\/v1\. Check that it is running on that computer/);

  reset({ models: [{ type: 'embedding', key: 'nomic-embed', loaded_instances: [] }] });
  const none = await provider().look();
  assert.equal(none.server, true);
  assert.equal(none.code, 'no model');
  assert.equal(none.models, 0);
  assert.match(none.problem, /LM Studio has no chat model yet\. Home offers to download one/);
});

test('a model server that tries to pass a request on to another address is refused, and the other address gets nothing', async () => {
  const got = [];
  const elsewhere = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      got.push(`${req.method} ${req.url} ${req.headers.authorization ?? ''}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'gpt-x', models: [chat('far/model', { loaded_instances: [{ id: 'far/model' }] })], choices: [{ message: { role: 'assistant', content: 'answered from elsewhere' } }] }));
    });
  });
  // passes on the paths in "moving", with the status in "code"; answers the model list itself otherwise
  const pass = { code: 307, moving: [] };
  const passing = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      if (pass.moving.some((p) => req.url.startsWith(p))) { res.writeHead(pass.code, { Location: `http://127.0.0.1:${elsewhere.address().port}${req.url}` }); return res.end('moved'); }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ models: [chat('test/model', { loaded_instances: [{ id: 'test/model', config: { context_length: 4096 } }] })] }));
    });
  });
  const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
  await listen(elsewhere);
  const at = `http://127.0.0.1:${await listen(passing)}/v1`;
  const local = `The model server at ${at} tried to pass CanUEven's request on to another address, so it was not sent. Set LLM_URL in bridge/.env to the model server's own address.`;
  try {
    for (const code of [307, 308]) {
      pass.code = code;
      const lmStudio = openAiCompatible({ name: 'LM Studio', cloud: false, url: at, wanted: '', maxTokens: 100, retryMs: 30, apiKey: 'lm-token' });
      pass.moving = ['/v1/chat/completions'];                       // the question
      await assert.rejects(lmStudio.ask(question), (e) => e.message === local && e.code !== 'unreachable', `${code}: question`);
      await assert.rejects(lmStudio.ask({ ...question, onProgress: () => {} }), { message: local }, `${code}: streamed question`);
      pass.moving = ['/api/v1/models'];                             // the model list
      await assert.rejects(lmStudio.model(), { message: local }, `${code}: model`);
      assert.deepEqual(await lmStudio.list(), [], `${code}: list`);
      const seen = await lmStudio.look();
      assert.deepEqual([seen.server, seen.problem, seen.code], [true, local, ''], `${code}: look`);
      // a cloud service: its key is not carried there either
      const cloud = openAiCompatible({ name: 'OpenAI', cloud: true, url: at, apiKey: 'sk-made-up', wanted: 'gpt-x', maxTokens: 100 });
      pass.moving = ['/v1/models'];
      assert.equal(await serverAnswers(at), true, `${code}: a server that passes the request on still answers`);
      const said = "OpenAI tried to pass CanUEven's request on to another address, so it was not sent. Check OPENAI_BASE_URL in bridge/.env, or leave it empty.";
      await assert.rejects(cloud.model(), { message: said }, `${code}: cloud check`);
      await assert.rejects(cloud.choices(), { message: said }, `${code}: cloud list`);
      pass.moving = ['/v1/chat/completions'];                       // its check passes; the question is sent on
      const asking = openAiCompatible({ name: 'OpenAI', cloud: true, url: at, apiKey: 'sk-made-up', wanted: 'gpt-x', maxTokens: 100 });
      await assert.rejects(asking.ask(question), { message: said }, `${code}: cloud question`);
    }
    assert.deepEqual(got, [], 'nothing reached the other address');
  } finally { passing.close(); elsewhere.close(); }
});

// ---- a first model ----------------------------------------------------------------------------
test('LM Studio is asked to download a model, and how far it is', async () => {
  reset({ models: [] });
  const p = provider();
  const begun = await p.fetchModel('google/gemma-4-e4b');
  assert.deepEqual(begun, { jobId: 'job_1' });
  assert.deepEqual(sent('/api/v1/models/download')[0].asked, { model: 'google/gemma-4-e4b' });
  assert.deepEqual(await p.fetched('job_1'), { state: 'downloading', got: 0, total: 64457, perSecond: 0 }, 'at first LM Studio only knows the size of the list of files');
  Object.assign(lm.job, { downloaded_bytes: 2.1e9, total_size_bytes: 6.33e9, bytes_per_second: 5e7 });
  assert.deepEqual(await p.fetched('job_1'), { state: 'downloading', got: 2.1e9, total: 6.33e9, perSecond: 5e7 });
  Object.assign(lm.job, { status: 'completed', downloaded_bytes: 6.33e9, bytes_per_second: undefined });
  assert.equal((await p.fetched('job_1')).state, 'completed');
});

test('a model that is here already, one the catalogue has dropped, and an LM Studio too old to be asked', async () => {
  reset();
  assert.deepEqual(await provider().fetchModel('test/model'), { done: true });
  await assert.rejects(provider().fetchModel('gone/model'), /LM Studio's catalogue has no "gone\/model" any more\. Download a chat model in LM Studio's Discover tab instead; any works\./);
  reset({ old: true });
  await assert.rejects(provider().fetchModel('google/gemma-4-e4b'), /too old to download a model when asked/);
});

test('a model that could not be loaded "for a context length" is not said to be a question that is too long', async () => {
  const said = (message) => (json) => json({ error: { message } }, 400), history = [LAST];
  for (const [message, tooLong] of [['Failed to load model: not enough memory for a context length of 32768', false], ['could not load the model with context size 8192', false], ['slot unavailable: n_keep >= n_ctx', true]]) {
    reset({ reads: 1, tooLong: said(message) });
    await assert.rejects(provider().ask({ system: 's', history, needs: 1 }), (e) => Boolean(e.tooLong) === tooLong, message);
  }
});

test('a cloud service that is chosen is only asked whether its model is there: no "Hi" goes to it', async (t) => {
  const seen = [], s = http.createServer((req, res) => { seen.push(`${req.method} ${req.url}`); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ id: 'gpt-made-up', data: [{ id: 'gpt-made-up' }] })); });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => s.close());
  const cloud = openAiCompatible({ name: 'OpenAI', cloud: true, url: `http://127.0.0.1:${s.address().port}/v1`, apiKey: 'made-up', wanted: 'gpt-made-up' });
  assert.equal(await cloud.load(), 'gpt-made-up');
  assert.ok(seen.length && seen.every((x) => x.startsWith('GET ')), seen.join(', '));
});
