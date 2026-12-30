// Promises of docs/security.md that were broken once, watched from outside.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { makeGlassStore } from '../glassapps/store.mjs';
import { watched, shared, fakeModel, sound, KEY as WATCHED } from './fixtures/watch.mjs';
import { FILES } from './fixtures/fake-model.mjs';
import { runPage, drawn } from './page.mjs';

const KEY = 'sk-made-up-key';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, holds) => { for (const end = Date.now() + 15000; !(await holds()); await wait(20)) if (Date.now() > end) throw new Error(`It did not happen: ${what}`); };
const onPc = { from: 'computer', headers: { 'Content-Type': 'application/json' } };
const js = { headers: { 'Content-Type': 'application/json' } };
const choose = async (w, more) => { const r = await w.post('settings', { model: 'made-up/model', cloudOk: true, ...more }, onPc); assert.equal(r.status, 200, r.text); };
const service = async (t) => { const far = await fakeModel(); t.after(() => far.close()); return far; };
/** A model that holds back its answer to the question with "first" in it, until go(). */
function held() { let go; const gate = new Promise((r) => { go = r; }); return { go, answer: async (q) => { if (/first/i.test(q)) await gate; return 'Four.'; } }; }

test('a question that was asked of LM Studio, and waits its turn, does not go to the cloud service chosen meanwhile', async (t) => {
  const far = await service(t), h = held();
  const w = await watched(t, { marks: ['Quastelhof'], env: { OPENAI_BASE_URL: far.url }, answer: h.answer });
  const first = w.ask('What was the first bridge?'); await until('the first question is being answered', () => w.model.asked.length);
  const second = w.ask('Who built Quastelhof?'); await wait(300);
  await choose(w, { provider: 'openai', apiKey: KEY }); h.go();
  const [, refused] = await Promise.all([first, second]);
  assert.ok(!far.got('Quastelhof'), 'it was asked of LM Studio');
  assert.match(JSON.stringify(refused), /settings were just changed/);
});

test('nor when the service is switched while its speech is being turned into text', async (t) => {
  const far = await service(t); let go; const gate = new Promise((r) => { go = r; }); let got = false;
  const stt = http.createServer(async (req, res) => { for await (const c of req) void c; got = true; await gate; res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ text: 'Who built Quastelhof?' })); });
  await new Promise((r) => stt.listen(0, '127.0.0.1', r)); t.after(() => { stt.closeAllConnections(); stt.close(); });
  const w = await watched(t, { marks: ['Quastelhof'], env: { OPENAI_BASE_URL: far.url, STT_URL: `http://127.0.0.1:${stt.address().port}/v1` } });
  const loud = Buffer.alloc(32000); for (let i = 16000; i < loud.length; i += 2) loud.writeInt16LE(Math.round(8000 * Math.sin(i / 20)), i);
  const asked = w.post('ask-audio', loud, { headers: { 'Content-Type': 'application/octet-stream' } });
  await until('the speech is with the speech program', () => got);
  await choose(w, { provider: 'openai', apiKey: KEY }); go();
  const r = await asked;
  assert.ok(!far.got('Quastelhof'), 'it was said while LM Studio was chosen');
  assert.match(r.text, /settings were just changed/);
});

test('from a page that still names another AI, nothing goes to the company chosen since: typed, spoken, for a list, by an app', async (t) => {
  const far = await service(t); let app;
  const w = await watched(t, { env: { OPENAI_BASE_URL: far.url }, heard: 'Who built Quastelhof?', before: (dir) => {
    app = makeGlassStore(path.join(dir, 'apps')).save('', { name: 'Probe', uses: [], stays: false }, "app({ start(g) { g.show('open'); }, async tap(g) { try { g.show(await g.ask('about Quastelhof')); } catch (e) { g.show(e.message); } } });");
  } });
  const from = (shown) => ({ headers: { 'Content-Type': 'application/json', 'X-Tools': Buffer.from('{}').toString('base64'), ...(shown ? { 'X-CanUEven-Shown': shown } : {}) } });
  const { view } = (await w.post('do/app-open', { id: app, lang: 'en' }, from('here'))).json; let n = view.n;
  await choose(w, { provider: 'openai', apiKey: KEY });
  for (const shown of ['here', 'Anthropic']) {
    const page = from(shown), says = /Your AI is OpenAI now\. Ask again to send this there\./;
    for (const [what, r] of [['typed', await w.post('ask-text', { text: 'Who built Quastelhof?' }, page)], ['spoken', await w.post('ask-audio', sound(), page)], ['a list', await w.post('ask-text', { text: 'Make a packing list for a trip to Quastelhof' }, page)]]) { assert.match(r.text, says, what); assert.equal(r.status, 409, `${what}: then the page looks again`); }
    assert.match((await w.post('ask-text', { text: '谁建了 Quastelhof 这座塔？' }, page)).text, /现在回答的是 OpenAI。请再问一次，才会发过去。/);
    await w.post('do/app-touch', { s: view.id, n, what: 'tap', seen: 5000 }, page); let seen;
    await until('the app says so', async () => { seen = (await w.get(`do/app-look?s=${view.id}&n=-1`, page)).json; n = (seen.view ?? seen).n; return says.test(JSON.stringify(seen).replaceAll('\\n', ' ').replaceAll('","', ' ')); });
    assert.match((await w.post('ask-text', { text: 'Set a timer for 5 minutes' }, page)).text, /"kind":"timer"/, 'what no AI is needed for is done');
  }
  assert.equal(far.asked.length, 0, 'the company was asked nothing');
  for (const [i, shown] of ['OpenAI', ''].entries()) { assert.match((await w.post('ask-text', { text: 'Who built Quastelhof?' }, from(shown))).text, /Four/); assert.equal(far.asked.length, i + 1); }
});

test('a page that is open hears at once that another AI was chosen, with the question it keeps open', async (t) => {
  const far = await service(t), w = await watched(t, { env: { OPENAI_BASE_URL: far.url } });
  for (const to of [{ provider: 'openai', apiKey: KEY }, { provider: 'lmstudio' }]) {
    let came = null; const open = w.get('do/stage-wait').then((r) => { came = r.json; });
    await wait(300); assert.equal(came, null, 'nothing is new');
    const at = Date.now(); await choose(w, to); await open;
    assert.deepEqual(came, { settings: true }); assert.ok(Date.now() - at < 5000);
  }
});

test('a page that missed the change hears of it when it asks next, and reads the true reason whatever it wants', async (t) => {
  const far = await service(t), w = await watched(t, { env: { OPENAI_BASE_URL: far.url } }), page = (shown) => ({ headers: { 'Content-Type': 'application/json', 'X-CanUEven-Shown': shown } });
  const before = await w.post('ask-text?turn=turn00001', { text: 'Who built Quastelhof?' }, page('here')); assert.match(before.text, /Four/);
  await choose(w, { provider: 'openai', apiKey: KEY });
  assert.deepEqual((await w.get('do/stage-wait', page('here'))).json, { settings: true });
  let more = null; const open = w.get('do/stage-wait', page('OpenAI')).then((r) => { more = r.json; }); await wait(300); assert.equal(more, null, 'a page that knows is told nothing');
  for (const [say, reads] of [['Write a message to Anna that I am late', /Your AI is OpenAI now\. Ask again to send this there\./], ['给安娜写一条信息，说我会晚到', /现在回答的是 OpenAI。请再问一次，才会发过去。/]]) assert.match((await w.post('ask-text', { text: say }, page('here'))).text, reads);
  assert.match((await w.post('ask-again', { how: 'shorter', turn: 'turn00001' }, page('here'))).text, /forgotten/, 'an answer that is gone cannot be sent by asking again');
  assert.equal(far.asked.length, 0); w.close?.(); await Promise.race([open, wait(10)]);
});

test('page and computer: OpenAI is chosen in the middle of a turn that needs two requests: nothing of it reaches OpenAI, and the next question does', async (t) => {
  // the computer listens along here, with a made-up speech model (fixtures/fake-speech-hook.mjs)
  const hook = (name) => `--import=${new URL(`./fixtures/${name}`, import.meta.url).href}`, far = await service(t);
  const w = await watched(t, { env: { OPENAI_BASE_URL: far.url, STT_CMD: undefined, BETTER_HEARING: '1', FAKE_SPEECH: 'call shivawn', NODE_OPTIONS: `${hook('watch-hook.mjs')} ${hook('fake-speech-hook.mjs')}` }, before: (dir) => {
    const at = path.join(dir, 'models', 'sensevoice-small'); fs.mkdirSync(at, { recursive: true }); for (const f of FILES) fs.writeFileSync(path.join(at, f.name), f.text);
  } });
  const openai = { provider: 'openai', apiKey: KEY, model: 'made-up/model', cloudOk: true };
  const common = `const choose = async () => { const r = await reach('settings', { from: 'localhost', method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(page.opts.openai) }); if (!r.ok) throw new Error(await r.text()); };
    const named = () => page.until('the page names OpenAI', () => document.title === 'CanUEven (cloud AI)'), speak = async () => { page.tap(); await page.until('listening', () => /^Listening/.test(page.last())); page.audio([...new Uint8Array(Int16Array.from({ length: 32000 }, (_, i) => (Math.floor(i / 2400) % 3 === 2 ? 0 : Math.round(Math.sin(i / 5) * 8000))).buffer)]); };
    await page.until('ready', () => /Local AI ready/.test(page.last()));`;
  const ends = `await page.until('the end of it', () => !/Thinking|Listening/.test(page.last()) && !document.getElementById('s').disabled); await askText('What is a harbour?'); await page.until('the next one is answered', () => /Four\\./.test(page.last()));`;
  const ways = {
    // the end of a sentence of Help: its sound is turned into text, and then the whole is asked
    'do/touch-hear': `await askText('help'); await page.until('help', () => /Double tap/.test(page.last()));
      for (let i = 0; !/> How do I say in Mandarin/.test(page.last()); i++) { if (i > 60) throw new Error(page.last()); const was = page.last(); if (/> With other people/.test(was)) page.tap(); else page.swipeDown(); await page.until('a move', () => page.last() !== was); await page.wait(60); }
      await speak(); page.after = async (route) => { if (route !== 'do/touch-hear') return; page.after = null; await choose(); await named(); }; page.tap();`,
    // saving the settings clears what the computer has of a recording: the page is asked for all of it
    'ask-audio': `await speak(); await page.until('the words', () => /shivawn/i.test(page.last())); await choose(); page.after = async (route) => { if (!route.startsWith('ask-audio')) return; page.after = null; await named(); }; page.tap();`,
  };
  for (const [first, steps] of Object.entries(ways)) {
    await choose(w, { provider: 'lmstudio' }); far.asked.length = 0;
    const r = await runPage({ computer: `http://127.0.0.1:${w.port}/k/${WATCHED}/`, openai, steps: `async (page) => { ${common} ${steps} ${ends} }` });
    assert.equal(r.fetches.filter((f) => f.route.startsWith(first)).length > 0, true, first);
    assert.doesNotMatch(JSON.stringify(far.asked), /shivawn/i, `${first}: it was said while the page named the AI on this computer`);
    assert.match(drawn(r).join(), /Your AI is OpenAI now\. Ask again to send this there\./, `${first}: and the glasses say why`);
    assert.match(JSON.stringify(far.asked), /harbour/, `${first}: the next question goes`);
  }
});

test('a wish for an app that waits for another one is not sent to a company chosen meanwhile', async (t) => {
  const far = await service(t), h = held();
  const w = await watched(t, { marks: ['Quastelhof'], env: { OPENAI_BASE_URL: far.url }, answer: h.answer });
  assert.equal((await w.post('apps', { request: 'the first game' }, onPc)).status, 200);
  await until('the first app is being built', () => w.model.asked.length);
  assert.equal((await w.post('apps', { request: 'a Quastelhof quiz' }, onPc)).status, 200);
  const r = await w.post('settings', { build: { provider: 'openai', apiKey: KEY, cloudOk: true } }, onPc); assert.equal(r.status, 200, r.text);
  h.go();
  await until('the second one is settled', async () => (await w.get('apps', onPc)).json.apps.some((a) => a.state === 'failed'));
  assert.ok(!far.got('Quastelhof'), 'it was wished while nothing left the computer');
});

test('a wish said into the glasses is not sent to a company chosen while its speech was being turned into text', async (t) => {
  const far = await service(t); let go; const gate = new Promise((r) => { go = r; }); let got = false;
  const stt = http.createServer(async (req, res) => { for await (const c of req) void c; got = true; await gate; res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ text: 'Make me an app that counts Quastelhof laps' })); });
  await new Promise((r) => stt.listen(0, '127.0.0.1', r)); t.after(() => { stt.closeAllConnections(); stt.close(); });
  const w = await watched(t, { marks: ['Quastelhof'], env: { OPENAI_BASE_URL: far.url, STT_URL: `http://127.0.0.1:${stt.address().port}/v1` } });
  const loud = Buffer.alloc(32000); for (let i = 16000; i < loud.length; i += 2) loud.writeInt16LE(Math.round(8000 * Math.sin(i / 20)), i);
  const asked = w.post('ask-audio', loud, { headers: { 'Content-Type': 'application/octet-stream', 'X-Tools': Buffer.from('{}').toString('base64') } });
  await until('the speech is with the speech program', () => got);
  const r = await w.post('settings', { build: { provider: 'openai', apiKey: KEY, cloudOk: true } }, onPc); assert.equal(r.status, 200, r.text);
  go(); await asked;
  await until('the wish is settled', async () => (await w.get('pc/own-apps', onPc)).json.jobs.some((j) => j.state === 'failed'));
  assert.ok(!far.got('Quastelhof'), 'it was said while nothing left the computer');
});

test('with LOG_TEXT=1, an error that repeats what a tool was given is not printed', async (t) => {
  const bad = http.createServer(async (req, res) => { let body = ''; for await (const c of req) body += c; if (req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ data: [{ id: 'made-up/model' }] })); } res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { message: `cannot read this: ${body}` } })); });
  await new Promise((r) => bad.listen(0, '127.0.0.1', r)); t.after(() => { bad.closeAllConnections(); bad.close(); });
  const b = await watched(t, { marks: ['Quastelhof'], env: { LOG_TEXT: '1', LLM_URL: `http://127.0.0.1:${bad.address().port}/v1` } });
  const tool = (await b.ask('Let me practise telling my boss about the budget')).tool;
  const r = await b.post('do/practice-reply', { about: 'Quastelhof', lang: 'en', since: tool?.since, role: 'the boss', talk: [{ me: 'Quastelhof' }] }, js);
  assert.match(r.text, /cannot read this.*Quastelhof/i, 'the one who asked gets the reason, with the words in it');
  assert.doesNotMatch(b.printed(), /Quastelhof/);
});

// both only ask, and change nothing: one bridge with an address for use away from home
const reachable = shared({ env: { REMOTE_URL: 'https://my-mac.example.net' } });
test('a page of another website is not listened to, even with the key; the pages of CanUEven are', async () => {
  const w = await reachable();
  const send = (route, headers) => w.post(route, { text: 'What is one and one?' }, { headers: { 'Content-Type': 'text/plain', ...headers } });
  for (const Origin of ['https://evil.example', `http://localhost:${w.port + 1}`, 'https://my-mac.example.net:8443', `http://my-mac.example.net:${w.port + 1}`, 'null']) {
    assert.equal((await send('ask-text', { Origin })).status, 403, Origin);
    assert.equal((await send('do/kept-yes', { Origin })).status, 403, Origin);
  }
  assert.deepEqual(w.model.asked, []);
  for (const headers of [{}, { Origin: `http://192.168.1.20:${w.port}` }, { Origin: 'https://my-mac.example.net' },
    { Origin: 'https://proxy.example.net', 'X-Forwarded-Host': 'proxy.example.net' }, { Origin: 'https://proxy.example.net', 'Sec-Fetch-Site': 'same-origin' }]) {
    assert.equal((await send('ask-text', headers)).status, 200, JSON.stringify(headers));
  }
});

test('a name under ALLOWED_HOSTS is its own at the usual port only: at another port it is another website', async (t) => {
  const w = await watched(t, { env: { ALLOWED_HOSTS: 'my-mac.example.net' } });
  const send = async (Origin) => (await w.post('ask-text', { text: 'What is one and one?' }, { headers: { 'Content-Type': 'text/plain', Origin } })).status;
  assert.equal(await send('https://my-mac.example.net'), 200);
  for (const other of ['https://my-mac.example.net:8443', `http://my-mac.example.net:${w.port + 1}`, 'https://other.example.net']) assert.equal(await send(other), 403, other);
});

test('a page of another website cannot read either, also with the key; opening CanUEven still works', async () => {
  const w = await reachable();
  const own = `http://192.168.1.20:${w.port}`;                       // what the stand-in phone calls it
  const read = async (route, headers) => (await w.get(route, { headers })).status;
  for (const headers of [
    { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'no-cors', 'Sec-Fetch-Dest': 'image' },
    { 'Sec-Fetch-Site': 'same-site', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty', Origin: `http://localhost:${w.port + 1}` },
    { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'iframe' },
    { Origin: 'https://evil.example' }, { Referer: 'https://evil.example/a-page' }, { Origin: 'null' },
  ]) {
    for (const route of ['health', 'do/photo', '']) assert.equal(await read(route, headers), 403, `${route} ${JSON.stringify(headers)}`);
  }
  for (const headers of [
    {},                                                                                        // no browser, or one that says nothing
    { 'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' },  // typed, or from the scanned code
    { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' },   // a link to it
    { 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', Origin: 'https://proxy.example.net' },
    { Referer: `${own}/k/x/` }, { Origin: 'https://my-mac.example.net' }, { Referer: 'https://my-mac.example.net/k/x/' },
    { Referer: 'https://elsewhere.example/', Accept: 'text/html,application/xhtml+xml' },     // over plain http a link says only this
  ]) {
    assert.equal(await read('', headers), 200, JSON.stringify(headers));
  }
});
