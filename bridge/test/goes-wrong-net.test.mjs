// The network goes wrong: no internet, or a hotel or company network that answers every address with its own sign-in
// page. Each check: the page is never kept as anything, and the person is told what it is and what to do.
import './fixtures/no-proxy.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanEnv, stopped } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';
import { makeProvider } from '../providers.mjs';
import { checkForUpdate, updateSource } from '../update.mjs';
import { isWebPage, speechModelProblem } from '../lib.mjs';
import { calendarDriver } from '../connectors/calendar.mjs';
import { makeConnectors } from '../connectors/index.mjs';
import { serviceClient } from '../connectors/service.mjs';
import { renew } from '../connectors/signin.mjs';
import { fetchModel, MODEL } from '../speech.mjs';
import { reason, codeFrom } from '../app/fetch-parts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAGE = '<!DOCTYPE html>\n<html><head><title>Hotel Wi-Fi</title></head><body><form>Room number</form></body></html>';
const SIGN_IN = /sign-?in page|until you sign in/i, WHAT_NOW = /open any website in your browser/i;
const temp = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goes-wrong-net-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const says = async (promise, ...wanted) => assert.rejects(promise, (e) => { for (const w of wanted) assert.match(e.message, w); return true; });
/** A server that answers what answer(request) gives: [status, headers, body]. */
async function server(t, answer) {
  const s = http.createServer((q, r) => { const [status, headers, body] = answer(q); r.writeHead(status, headers); r.end(body); });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  t.after(() => { s.closeAllConnections(); s.close(); });
  return `http://127.0.0.1:${s.address().port}`;
}
const page = (status = 200) => [status, { 'content-type': 'text/html; charset=utf-8' }, PAGE];
const redirect = [302, { location: 'http://10.0.0.1/login' }, ''];

test('a cloud service behind a sign-in page: not "ready", and each question says what stands in between', async (t) => {
  let answer;
  t.mock.method(globalThis, 'fetch', async (input) => {
    if (answer === 'certificate') throw new TypeError('fetch failed', { cause: Object.assign(new Error('x'), { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' }) });
    assert.match(String(input?.url ?? input), /^https:\/\/api\.(openai|anthropic)\.com\//);
    return new Response(answer[2] || null, { status: answer[0], headers: answer[1] });
  });
  const question = { system: 's', history: [{ role: 'user', content: 'hi' }] };
  for (const [env, company] of [[{ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up' }, 'OpenAI'], [{ PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up' }, 'Anthropic']]) {
    for (answer of [page(), redirect, page(511), 'certificate']) {
      const ai = makeProvider(env);
      for (const call of [() => ai.model({ retry: true }), () => ai.ask(question), () => ai.ask({ ...question, onProgress: () => {} }), () => ai.choices()]) {
        await says(call(), WHAT_NOW, new RegExp(company));
      }
    }
  }
});

test('checking for an update behind a sign-in page says what it is', async (t) => {
  for (const answer of [page(), redirect, page(511)]) {
    const at = await server(t, () => answer);
    await says(checkForUpdate({ current: '0.4.0', source: updateSource({ UPDATE_TEST_SOURCE: at }) }), SIGN_IN, WHAT_NOW);
  }
});

test('a sign-in page is not a calendar: said when connecting it, and the copy of before goes on answering', async (t) => {
  let answer = page();
  const at = await server(t, () => answer), dir = temp(t);
  await says(makeConnectors(dir).addCalendar({ address: `${at}/cal.ics` }), SIGN_IN, /open any website in your browser/i, /calendar/);
  assert.equal(makeConnectors(dir).list().length, 0);
  let now = Date.now();
  const calendar = calendarDriver({ connection: { secret: { address: `${at}/cal.ics` } }, now: () => now });
  answer = [200, { 'content-type': 'text/calendar' }, 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n'];
  assert.equal((await calendar.call('events', {})).failed, false);
  for (answer of [page(), redirect, page(511)]) {
    now += 10 * 60000;
    assert.equal((await calendar.call('events', {})).failed, false, `yesterday's copy, not "no calendar" (${answer[0]})`);
  }
  answer = page();
  await says(calendarDriver({ connection: { secret: { address: `${at}/cal.ics` } } }).call('events', {}), /sign-in page, sign in there/, /calendar/);
});

test('a connected service behind a sign-in page is not called a wrong address only, and keeps its sign-in', async (t) => {
  let answer = page();
  const at = await server(t, () => answer);
  for (answer of [page(), redirect]) await says(serviceClient(`${at}/mcp`, { name: 'Tasks' }).tools(), /sign in to this network in your browser/i);
  const auth = { server: { token: `${at}/token`, resource: at }, client: { id: 'x' }, keys: { refresh: 'made-up' } };
  for (answer of [page(), redirect, page(511)]) await assert.rejects(renew(`${at}/mcp`, auth, { name: 'Tasks' }), (e) => e.code === 'unreachable' && !/run out/.test(e.message), `answer ${answer[0]}`);
});

test('the app parts: a sign-in page in place of a part is named as that', () => {
  const [what, todo] = reason(codeFrom('npm error code EINTEGRITY\nnpm error sha512 integrity checksum failed'));
  assert.match(what, SIGN_IN);
  assert.match(todo, WHAT_NOW);
});

test('the better speech model: a sign-in page is not kept, and is named', async (t) => {
  const folder = temp(t);
  await says(fetchModel(folder, { model: { ...MODEL, from: 'x/', files: [{ name: 'vocab.txt', bytes: 5, sha256: 'x' }] }, get: async () => new Response(PAGE, { status: 200, headers: { 'content-type': 'text/html' } }) }), /web page/);
  assert.deepEqual(fs.readdirSync(folder), []);
});

test('the standard speech model behind a sign-in page: nothing of the page is kept, and it says to sign in, again and again', { timeout: 90000 }, async (t) => {
  const dir = temp(t), flag = path.join(dir, 'portal'), port = await freePort(), key = 'made-up-key-0123456789';
  fs.writeFileSync(flag, '');
  const child = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'fixtures', 'goes-wrong-portal.mjs')).href, path.join(here, '..', 'server.mjs')], {
    env: cleanEnv({ DATA_DIR: dir, PORTAL_FLAG: flag, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: key, OPEN_BROWSER: '0', START_LM_STUDIO: '0', LLM_URL: `http://127.0.0.1:${await freePort()}/v1` }),
  });
  t.after(() => stopped(child));
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  const call = async (route, init) => (await fetch(`http://127.0.0.1:${port}/k/${key}/${route}`, init)).json();
  const pause = () => new Promise((r) => setTimeout(r, 200));
  const failed = async () => {
    for (let i = 0; i < 200; i++) {
      try { const h = await call('health'); if (!h.stt.ok && !h.stt.loading && h.stt.error) return h.stt.error; } catch { /* not up yet */ }
      await pause();
    }
    throw new Error(`no word about the speech model:\n${log}`);
  };
  const kept = (at = path.join(dir, 'models')) => (fs.existsSync(at) ? fs.readdirSync(at, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? kept(path.join(at, e.name)) : [path.join(at, e.name)])) : []);
  const tone = Buffer.alloc(64000);
  for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  const speak = () => call('ask-audio', { method: 'POST', body: tone });
  for (let i = 0; i < 3; i++) {
    if (i) await speak();
    const why = await failed();
    assert.match(why, SIGN_IN, `try ${i + 1}`);
    assert.match(why, WHAT_NOW);
    assert.doesNotMatch(why, /JSON|Unexpected|<|restart the computer/);
    assert.deepEqual(kept(), [], 'the page is not kept as a file of the model');
  }
  fs.rmSync(flag);                                                        // signed in (the stand-in has no model, so it says it is down)
  const before = fs.readFileSync(`${flag}.log`, 'utf8').length;
  await speak();
  assert.doesNotMatch(await failed(), /could not be opened|sign-in page/);
  assert.ok(fs.readFileSync(`${flag}.log`, 'utf8').length > before, 'it is asked for again');
});

// A company that blocks a site often answers with a page too. That is not to be called only a sign-in page.
const IT = /ask IT/;
test('a page in place of an answer: a block page is thought of too, with who to ask', async (t) => {
  const at = await server(t, () => page());
  await says(checkForUpdate({ current: '0.4.0', source: updateSource({ UPDATE_TEST_SOURCE: at }) }), /block page/, IT);
  t.mock.method(globalThis, 'fetch', async () => new Response(PAGE, { status: 200, headers: { 'content-type': 'text/html' } }));
  await says(makeProvider({ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up' }).model(), IT, WHAT_NOW);
  const speech = speechModelProblem('a web page arrived', 'm', { isDefault: true });
  assert.match(speech, /block page/);
  assert.match(speech, IT);
});

test('a certificate that is not in order, on a company network: ask IT, not only "sign in"', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('fetch failed', { cause: Object.assign(new Error('x'), { code: 'SELF_SIGNED_CERT_IN_CHAIN' }) }); });
  await says(makeProvider({ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up' }).model(), IT, WHAT_NOW);
  // no proxy is set here, and GitHub was reached: "check the internet" would send IT to look for the wrong thing
  await assert.rejects(checkForUpdate({ current: '0.4.0' }), { message: 'GitHub could not prove who it is, so nothing was sent. On hotel Wi-Fi, open any website in your browser and sign in. On a company network, ask IT.' });
});

test('an address of your own that gives a web page is not called a sign-in page', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(PAGE, { status: 200, headers: { 'content-type': 'text/html' } }));
  for (const env of [{ PROVIDER: 'openai', OPENAI_API_KEY: 'sk-made-up', OPENAI_BASE_URL: 'https://example.com' }, { PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'sk-ant-made-up', ANTHROPIC_BASE_URL: 'https://example.com' }]) {
    await assert.rejects(makeProvider(env).model(), (e) => !/in place of|sign-in page/.test(e.message), env.PROVIDER);
  }
});

test('the better speech model: a refusal that comes as a web page is still a refusal', async (t) => {
  for (const [status, wanted] of [[403, /403/], [404, /Could not locate/]]) {
    await says(fetchModel(temp(t), { model: { ...MODEL, from: 'x/', files: [{ name: 'vocab.txt', bytes: 5, sha256: 'x' }] }, get: async () => new Response(PAGE, { status, headers: { 'content-type': 'text/html' } }) }), wanted);
  }
});

test('sign-in pages that begin with a script or a title are web pages too', () => {
  for (const start of ['<script>location="http://10.0.0.1/"</script>', '<title>Sign in</title>', '<body onload="x()">', '<?xml version="1.0"?>\n<!DOCTYPE html>']) assert.ok(isWebPage(start), start);
  for (const start of ['<unk>\n<s>\n', '{"a":"<html>"}', '#version: 0.2']) assert.ok(!isWebPage(start), start);
});

test('a service that moved for good is not called a sign-in page', async (t) => {
  let status = 301;
  const at = await server(t, () => [status, { location: 'https://new.example.com/mcp' }, '']);
  for (status of [301, 308]) await assert.rejects(serviceClient(`${at}/mcp`, { name: 'Tasks' }).tools(), (e) => !e.page && /address/.test(e.message));
  for (status of [302, 307]) await assert.rejects(serviceClient(`${at}/mcp`, { name: 'Tasks' }).tools(), (e) => e.page === true);
});
