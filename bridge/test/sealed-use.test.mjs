// The sealed way in use: the same answers as in plain for all that the phone's page asks, a phone that goes away in the
// middle, two phones, Work IQ, and rubbish at the door (sealed.mjs, glasses/line.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sodium from 'libsodium-wrappers';
import { FEATURES } from '../features/index.mjs';
import { HELLO, ASK, headOf } from '../glasses/seal.js';
import { savedCode, makeSeal } from '../sealed.mjs';
import { watched, sound, KEY } from './fixtures/watch.mjs';
import { phone, fetchAs } from './fixtures/listener.mjs';

const bridge = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const codeOf = (w, key = KEY) => savedCode(path.join(w.dir, '.bridge-seal'), key);
const JSONS = { 'Content-Type': 'application/json' };
const until = async (what, yes) => { for (let i = 0; i < 100; i++) { if (await yes()) return; await new Promise((r) => { setTimeout(r, 100); }); } throw new Error(`never: ${what}`); };

test('everything the page of the phone asks for is answered sealed as it is in plain', async (t) => {
  const [one, two] = await Promise.all([watched(t), watched(t)]), plain = fetchAs(one.port), sealed = (await phone(two.port, codeOf(two))).ask;
  const post = (body = '{}', headers = JSONS) => ({ method: 'POST', body, headers });
  const asks = [
    ['health'], ['nothing-here'], ['ask-text', post('{"text":"What is two plus two?"}')], ['ask-text?stream=live', post('{"text":"What is two plus two?"}')], ['ask-text', post('{"text":')], ['ask-text', post('text=x', { 'Content-Type': 'text/plain' })],
    ['ask-again', post()], ['ask-audio', post(sound(), {})], ['ask-audio', post(Buffer.alloc(32000 * 40), {})], [`hear?id=${'ab'.repeat(12)}&from=0`, post(sound(), {})], ['hear/forget', post()], ['reset', post()], ['do/none', post()],
    ...FEATURES.flatMap((f) => Object.keys(f.phone ?? {})).map((a) => a.split(' ')).map(([method, name]) => [`do/${name}`, method === 'GET' ? undefined : post()]),
  ];
  assert.ok(asks.length > 60, 'all of them');
  const shape = (o) => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'open').map(([k, v]) => [k, shape(v)])) : typeof o === 'number' ? 0 : typeof o === 'string' ? o.replace(/[0-9a-f]{12,}|\d+/g, '0') : o);
  const read = async (r) => { const text = (await r.text()).replace(/"turn":"\w+"/g, '"turn":""'); let what = text; try { what = shape(JSON.parse(text)); } catch { what = text.replace(/\d+/g, '0').split('\n'); what = what.length > 2 ? [what[0], what.at(-2)] : what; } return { status: r.status, type: r.headers.get('content-type'), what }; };
  for (const [route, init] of asks) {                                       // (stage-wait answers after half a minute when nothing waits)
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

test('a request that is cut off or full of rubbish does nothing, and tells nobody anything', async (t) => {
  const w = await watched(t), p = await phone(w.port, codeOf(w)), plain = fetchAs(w.port);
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

test('nothing in the page of the phone asks the computer past glasses/line.js', () => {
  const files = ['app.html', ...fs.readdirSync(path.join(bridge, 'glasses')).filter((f) => f.endsWith('.js') && f !== 'line.js').map((f) => `glasses/${f}`)];
  for (const f of files) assert.doesNotMatch(fs.readFileSync(path.join(bridge, f), 'utf8'), /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/, f);
});
