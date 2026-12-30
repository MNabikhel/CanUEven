// The sealed way in use: the same answers as in plain for all that the phone's page asks, a phone that goes away in the
// middle, two phones, Work IQ, and rubbish at the door (sealed.mjs, glasses/line.js).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { register } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sodium from 'libsodium-wrappers';
import { FEATURES } from '../features/index.mjs';
import { HELLO, ASK, headOf } from '../glasses/seal.js';
import { savedCode, makeSeal } from '../sealed.mjs';
import { watched, watchEnv, sound, KEY } from './fixtures/watch.mjs';
import { held } from './helpers.mjs';
import { phone, fetchAs } from './fixtures/listener.mjs';

const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const codeOf = (w, key = KEY) => savedCode(path.join(w.dir, '.bridge-seal'), key);
const JSONS = { 'Content-Type': 'application/json' };
const until = async (what, yes) => { for (let i = 0; i < 100; i++) { if (await yes()) return; await new Promise((r) => { setTimeout(r, 100); }); } throw new Error(`never: ${what}`); };
// one bridge for the checks that need nothing of their own; not shared() of watch.mjs, whose "start over" comes in the open: that is closed after the first sealed connection
const ends = []; let one = null; after(async () => { for (const end of ends) await end(); });
const ours = () => (one ??= watched({ after: (end) => ends.push(end) }));

// The question that waits for news is open for 25 s when there is none, longer than any other: a limit on the sealed way that is shorter would cut
// it off each time. This one wait is real; it begins with the first check and is looked at by the last one, so the others go on meanwhile.
let news = null;
const waitForNews = async () => {
  const w = await watched({ after: (end) => ends.push(end) }), p = await phone(w.port, codeOf(w)), from = Date.now(), r = await p.ask('do/stage-wait');
  return { status: r.status, said: await r.json(), took: Date.now() - from };
};

test('everything the page of the phone asks for is answered sealed as it is in plain', async (t) => {
  news = waitForNews().catch((e) => ({ failed: String(e) }));
  // stage-wait answers after 25 s when nothing waits. Here that one wait is over after half a second: long after the head of an answer could have been sent
  const soon = `data:text/javascript,${encodeURIComponent('const wait = setTimeout; globalThis.setTimeout = (f, ms, ...args) => wait(f, ms === 25000 ? 500 : ms, ...args);')}`;
  const env = { NODE_OPTIONS: `${watchEnv('').NODE_OPTIONS} --import=${soon}` }, [one, two] = await Promise.all([watched(t, { env }), watched(t, { env })]), plain = fetchAs(one.port), sealed = (await phone(two.port, codeOf(two))).ask;
  const post = (body = '{}', headers = JSONS) => ({ method: 'POST', body, headers });
  const asks = [
    ['health'], ['nothing-here'], ['ask-text', post('{"text":"What is two plus two?"}')], ['ask-text?stream=live', post('{"text":"What is two plus two?"}')], ['ask-text', post('{"text":')], ['ask-text', post('text=x', { 'Content-Type': 'text/plain' })],
    ['ask-again', post()], ['ask-audio', post(sound(), {})], ['ask-audio', post(Buffer.alloc(32000 * 40), {})], [`hear?id=${'ab'.repeat(12)}&from=0`, post(sound(), {})], ['hear/forget', post()], ['reset', post()], ['do/none', post()],
    ...FEATURES.flatMap((f) => Object.keys(f.phone ?? {})).map((a) => a.split(' ')).map(([method, name]) => [`do/${name}`, method === 'GET' ? undefined : post()]),
  ];
  assert.ok(asks.length > 60, 'all of them');
  const shape = (o) => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'open').map(([k, v]) => [k, shape(v)])) : typeof o === 'number' ? 0 : typeof o === 'string' ? o.replace(/[0-9a-f]{12,}|\d+/g, '0') : o);
  const read = async (r) => { const text = (await r.text()).replace(/"turn":"\w+"/g, '"turn":""'); let what = text; try { what = shape(JSON.parse(text)); } catch { what = text.replace(/\d+/g, '0').split('\n'); what = what.length > 2 ? [what[0], what.at(-2)] : what; } return { status: r.status, type: r.headers.get('content-type'), what }; };
  for (const [route, init] of asks) {
    const [a, b] = await Promise.all([sealed(route, init).then(read), plain(`/k/${KEY}/${route}`, init).then(read)]);
    assert.deepEqual(a, b, route);
  }
});

test('a phone that goes away in the middle: the model stops, and CanUEven goes on', async (t) => {
  let asked = 0, stopped = 0;
  const slow = http.createServer((req, res) => {
    if (req.method === 'GET') { res.writeHead(200, JSONS); res.end(JSON.stringify(req.url.startsWith('/api') ? { models: [{ type: 'llm', key: 'm', loaded_instances: [{ id: 'm' }] }] } : { data: [{ id: 'm' }] })); return; }
    asked++; req.resume(); res.on('close', () => { stopped++; });
    res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Once upon ' } }] })}\n\n`);
  });
  await new Promise((r) => { slow.listen(0, '127.0.0.1', r); });
  t.after(() => { slow.closeAllConnections(); slow.close(); });
  const w = await watched(t, { env: { LLM_URL: `http://127.0.0.1:${slow.address().port}/v1`, LLM_MODEL: 'm' } }), p = await phone(w.port, codeOf(w));
  const gone = new AbortController(), r = await p.ask('ask-text?stream=live', { method: 'POST', headers: JSONS, body: '{"text":"tell me a story about a hill"}', signal: gone.signal });
  const reader = r.body.getReader(); let seen = '';
  while (!seen.includes('Once upon')) seen += Buffer.from((await reader.read()).value).toString();
  assert.equal(asked, 1); assert.equal(stopped, 0);
  gone.abort();
  await assert.rejects(async () => { for (;;) if ((await reader.read()).done) return; }, 'the page does not take the half for all of it');
  await until('the model is stopped', () => stopped === 1);
  assert.equal((await p.ask('health')).status, 200);
});

test('a phone that sends a request again by itself after the connection broke: it is done once, and the page hears that it had arrived', async (t) => {
  const w = await ours(), plain = fetchAs(w.port); let twice = false;
  const p = await phone(w.port, codeOf(w), { fetch: async (...a) => { if (twice) await plain(...a); return plain(...a); } });
  assert.equal((await p.ask('health')).status, 200);
  const asked = () => w.model.asked.filter((a) => JSON.stringify(a).includes('a hill')).length;
  twice = true;
  await assert.rejects(p.ask('ask-text', { method: 'POST', headers: JSONS, body: '{"text":"tell me about a hill"}' }), (e) => e.arrived === true);
  assert.equal(asked(), 1); twice = false;
  assert.equal((await p.ask('health')).status, 200, 'the connection goes on');
});

test('a request that is cut off or full of rubbish does nothing, and tells nobody anything', async (t) => {
  const w = await ours(), p = await phone(w.port, codeOf(w)), plain = fetchAs(w.port);
  let sent; const tap = await phone(w.port, codeOf(w), { fetch: (at, init = {}) => { if (at === '/s') sent = Buffer.from(init.body); return plain(at, init); } });
  assert.equal((await tap.ask('health')).status, 200);
  const last = sent, n = w.model.asked.length, next = Buffer.from(last); next.writeUInt32BE(2, 18);
  await sodium.ready;
  const strange = sodium.randombytes_buf(32), id = sodium.randombytes_buf(16);
  const rubbish = [Buffer.alloc(0), Buffer.from('x'), Buffer.from('hello, are you CanUEven?'), Buffer.alloc(5000, 1), Buffer.from(headOf(HELLO, strange)), Buffer.concat([headOf(HELLO, strange), sodium.randombytes_buf(200)]), Buffer.concat([headOf(ASK, id, 1), sodium.randombytes_buf(200)])];
  for (const body of rubbish) { const r = await plain('/s', { method: 'POST', body }); assert.equal(r.status, 404, String(body.length)); assert.equal(await r.text(), 'not found'); }
  for (const method of ['GET', 'PUT', 'DELETE']) { const r = await plain('/s', { method }); assert.equal(r.status, 404); assert.equal(await r.text(), 'not found'); }
  assert.equal((await fetchAs(w.port, 'somebody.example')('/s', { method: 'POST', body: last })).status, 421, 'by a name');
  for (const body of [last.subarray(0, last.length - 1), next, Buffer.concat([last, Buffer.from([0])])]) assert.notEqual((await plain('/s', { method: 'POST', body })).status, 200);
  // the connection ends in the middle of the body
  await new Promise((done) => { const s = net.connect(w.port, '127.0.0.1', () => { s.write(`POST /s HTTP/1.1\r\nHost: 192.168.1.20:${w.port}\r\nContent-Length: 9999\r\n\r\n`); s.write(last); setTimeout(() => s.destroy(), 100); }); s.on('close', done); });
  assert.equal((await plain('/s', { method: 'POST', body: Buffer.alloc(9 << 20, 1) }).catch(() => ({ status: 413 }))).status >= 400, true);
  assert.equal((await p.ask('health')).status, 200); assert.equal((await tap.ask('health')).status, 200);
  assert.equal(w.model.asked.length, n);
  assert.doesNotMatch(w.printed(), /Error|at .*\.mjs/);
});

test('two phones, sealed: what waits for a tap on one is left alone by the other', async (t) => {
  const w = await watched(t, { answer: 'From the model.', before: (dir) => { fs.mkdirSync(path.join(dir, 'kept'), { recursive: true }); fs.writeFileSync(path.join(dir, 'kept', 'remembered.json'), '{"on":true,"items":[]}'); } });
  const a = await phone(w.port, codeOf(w)), b = await phone(w.port, codeOf(w)), tools = { 'X-Tools': Buffer.from('{}').toString('base64') };
  const note = await a.json('ask-text', { text: 'remember that I parked on level 3' }, { 'X-Page': 'aaaaaaaa', ...tools });
  await b.json('reset', {}, { 'X-Page': 'bbbbbbbb' });
  assert.deepEqual(await a.json('do/kept-yes', { id: note.tool.id }, { 'X-Page': 'aaaaaaaa' }), { ok: true });
});

test('Work IQ gives nothing to a phone on the same Wi-Fi, also when it comes sealed', async (t) => {
  const w = await watched(t, { env: { WORK_IQ: '1', WORK_IQ_VIA: 'program', WORK_IQ_CMD: `"${process.execPath}" -e 0`, REMOTE_URL: 'https://pc.example.com' } }), p = await phone(w.port, codeOf(w));
  assert.equal((await p.json('health')).workIq.needsEncryption, true);
  for (const [route, body] of [['ask-text', '{"text":"when is my next meeting?"}'], ['ask-audio', sound()], ['do/kept-ask', '{}']]) {
    const r = await p.ask(route, { method: 'POST', headers: body[0] === '{' ? JSONS : {}, body }), text = await r.text();
    assert.match(text, /encrypted/, route); assert.doesNotMatch(text, /Four/);
  }
  assert.equal(w.model.asked.length, 0);
  assert.equal((await w.get('pc', { from: 'computer' })).json.phoneSeenAt, 0, 'and it does not count as connected');
  const along = await w.post('pc/along', {}, { from: 'computer', headers: JSONS });
  assert.equal(along.json?.glasses?.way, 'encrypted', `what is pasted on Home never goes over the Wi-Fi, so Home does not say so: ${along.text}`);
});

test('an old key goes on in the open until the first sealed connection, and a run with a key of its own spoils nothing', async (t) => {
  const w = await watched(t), file = path.join(w.dir, '.bridge-seal'), plain = fetchAs(w.port), old = `/k/${KEY}/health`;
  assert.equal((await (await plain(old)).json()).open, true, 'a phone from before the update goes on, and its page says that it is open');
  const saved = fs.readFileSync(file, 'utf8'), other = 'own-key-0123456789abcdefghijklmnop';
  const passing = makeSeal({ file, token: other, wasThere: true, given: true }); passing.keep();
  assert.equal(fs.readFileSync(file, 'utf8'), saved, 'the key was handed in: the file belongs to another one');
  assert.equal(passing.plainOff(), false);
  assert.equal((await (await phone(w.port, codeOf(w))).json('health')).open, undefined);
  assert.equal((await plain(old)).status, 404, 'from the first sealed connection on, no longer');
  // a new bridge key: every code that was handed out is over
  const next = makeSeal({ file, token: other, wasThere: false }); next.keep();
  assert.equal(next.plainOff(), true); assert.equal(codeOf(w), ''); assert.notEqual(next.code(), codeOf(w, KEY));
});

test('the file with the code is held at the start: it is waited for, and never replaced by a new code', (t) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-seal-held-')), '.bridge-seal'), token = 'made-up-check-key-0123456789';
  try {
    makeSeal({ file, token, wasThere: false }).keep(); const before = fs.readFileSync(file, 'utf8'), code = savedCode(file, token);
    let waited = 0; t.mock.method(Atomics, 'wait', (a, at, is, ms) => { waited += ms; return 'timed-out'; });      // a wait is counted, not sat out
    const short = held(t, file, { times: 20, code: 'EBUSY' }); makeSeal({ file, token, wasThere: true }).keep(); short(); assert.equal(savedCode(file, token), code, 'two seconds'); assert.equal(waited, 2000);
    waited = 0; const never = held(t, file); assert.throws(() => makeSeal({ file, token, wasThere: true }), /cannot be opened: .*\.bridge-seal.*start CanUEven again.*delete that file and also \.bridge-token/s); never(); assert.equal(waited, 5000);
    assert.equal(fs.readFileSync(file, 'utf8'), before);
  } finally { fs.rmSync(path.dirname(file), { recursive: true, force: true }); }
});
test('a phone that comes from anywhere with a code from before is told that it will stop working, and so is the computer', async (t) => {
  const w = await watched(t, { env: { REMOTE_URL: 'https://pc.example.test' } }), away = fetchAs(w.port, 'pc.example.test'), near = fetchAs(w.port);
  const health = async (f) => (await f(`/k/${KEY}/health`)).json(), way = async () => (await w.get('pc', { from: 'computer' })).json.phoneWay;
  const far = await health(away);
  assert.equal(far.oldCode, true); assert.equal(far.open, undefined, 'it is encrypted'); assert.equal(await way(), 'old');
  const here = await health(near);
  assert.equal(here.oldCode, undefined, 'told once to scan'); assert.equal(here.open, true); assert.equal(await way(), 'open', 'the one that can be read along counts first');
  assert.equal((await w.get('health', { from: 'computer' })).json.oldCode, undefined, 'this computer keeps its own key');
  const p = await phone(w.port, codeOf(w), { host: 'pc.example.test' }), now = await p.json('health');
  assert.equal(now.oldCode, undefined); assert.equal(now.open, undefined); assert.equal(await way(), 'encrypted', 'the old code counts no more');
  assert.equal((await away(`/k/${KEY}/health`)).status, 404);
});

test('a file of libsodium that did not arrive is asked for again, and until then nothing is sent', async (t) => {
  // sodium.js is a name that only the server knows: the first two times it is asked for, it does not come
  register(`data:text/javascript,${encodeURIComponent(`let asked = 0;
    export const resolve = (name, from, next) => { if (name !== './sodium.js') return next(name, from); if (asked++ < 2) throw new Error('lost on the way'); return { url: ${JSON.stringify(import.meta.resolve('libsodium-wrappers'))}, shortCircuit: true }; };`)}`);
  const w = await ours(), sent = [], had = { location: Object.getOwnPropertyDescriptor(globalThis, 'location'), fetch: Object.getOwnPropertyDescriptor(globalThis, 'fetch') };
  t.after(() => { for (const [name, was] of Object.entries(had)) if (was) Object.defineProperty(globalThis, name, was); else delete globalThis[name]; });
  const [, pathname, hash] = codeOf(w).match(/^([^#]*)(#.*)$/), way = fetchAs(w.port);
  Object.defineProperty(globalThis, 'location', { value: { pathname, hash }, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'fetch', { value: (...a) => { sent.push(a[0]); return way(...a); }, configurable: true, writable: true });
  const line = await import('../glasses/line.js?a-page-of-its-own');
  const first = await line.ask('health');
  assert.equal(first.status, 503); assert.equal((await first.json()).error, line.CANNOT); assert.deepEqual(sent, []);
  await until('the page works', async () => (await line.ask('health')).status === 200);
  assert.deepEqual([...new Set(sent)], ['/s'], 'and never in the open');
});

test('nothing in the page of the phone asks the computer past glasses/line.js', () => {
  const files = ['app.html', ...fs.readdirSync(path.join(bridge, 'glasses')).filter((f) => f.endsWith('.js') && f !== 'line.js').map((f) => `glasses/${f}`)];
  for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(bridge, f), 'utf8'), /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/, f);
});

test('a question that is open for 25 seconds is not cut off on the sealed way', async () => {
  const { failed, status, took } = await (news ?? waitForNews());
  assert.equal(failed, undefined); assert.equal(status, 200); assert.ok(took > 24000, `answered after ${took} ms`);
});
