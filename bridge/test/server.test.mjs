// Starts the real bridge against a fake LM Studio and checks access control, privacy guards and model choice.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makePages, asServed } from '../pages.mjs';
import { stillRunning, cleanEnv as withoutShellSettings } from './helpers.mjs';
import { freePort } from './fixtures/port.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, '..', 'server.mjs');
const KEY = 'test-key-0123456789abcdefghijklmn';
const SECRET_QUESTION = 'what is the secret project codename';
// The bridge also reads a settings file. The tests give it an empty one of their own, so a
// tester's own settings can't change what is tested and the tests can't change theirs.
const settingsFile = path.join(os.tmpdir(), `g2-server-test-${process.pid}.env`);
const sttEnvLog = path.join(os.tmpdir(), `g2-server-test-stt-env-${process.pid}.json`);   // what the speech command was given
const internetLog = path.join(os.tmpdir(), `g2-server-test-internet-${process.pid}.txt`);  // connections the bridge tried to make off this computer
// A run that was stopped leaves these behind, and process numbers come round again: each starts empty.
for (const file of [settingsFile, sttEnvLog, internetLog]) fs.rmSync(file, { force: true });
// A data folder of their own too: with none set, the bridge would keep its short-lived files in
// this project's own folder, which on the owner's computer is the one the app uses.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-server-test-'));
const cleanEnv = withoutShellSettings({ SETTINGS_FILE: settingsFile, DATA_DIR: dataDir, STT_CHINESE: '', PROVIDER: '', OPENAI_API_KEY: '', OPENAI_BASE_URL: '', ANTHROPIC_API_KEY: '', MAX_TOKENS: '', SYSTEM: '', REMOTE_URL: '', SHOW_THINKING: '', ALLOWED_HOSTS: '', STT_MODEL: '', STT_LANGUAGE: '', FORGET_AFTER_MIN: '' });

// ---- fake LM Studio -----------------------------------------------------------------
const lm = { requests: [], reply: { content: 'Four.' }, authRequired: false, stream: null, ignoreStream: false, aborted: false, refuse: false, holdMs: 0, reasoning: null };
const fake = http.createServer((req, res) => {
  const body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', () => {
    const out = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (lm.authRequired && req.headers.authorization !== 'Bearer lm-token') return out(401, { error: 'auth' });
    if (req.url === '/api/v1/models') return out(200, { models: [
      { type: 'embedding', key: 'text-embedding-nomic-embed-text-v1.5', loaded_instances: [] },
      { type: 'llm', key: 'not-loaded-model', loaded_instances: [] },
      { type: 'llm', key: 'google/gemma-3-1b', loaded_instances: [{ id: 'google/gemma-3-1b' }], ...(lm.reasoning ? { capabilities: { reasoning: lm.reasoning } } : {}) },
    ] });
    if (req.url === '/v1/chat/completions') {
      const asked = JSON.parse(Buffer.concat(body).toString());
      lm.requests.push(asked);
      // a model server whose error repeats the question, as a broken prompt template can
      if (lm.refuse) return out(400, { error: `Error rendering prompt near "${asked.messages.at(-1).content}"` });
      if (asked.stream && lm.stream && !lm.ignoreStream) {                // [delta, pause in ms, finish_reason?], sent as server-sent events
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.on('close', () => { if (!res.writableEnded) lm.aborted = true; });
        (async () => {
          for (const [delta, pause, finish] of lm.stream) {
            if (res.destroyed) return;
            res.write(`data: ${JSON.stringify({ choices: [{ delta, ...(finish ? { finish_reason: finish } : {}) }] })}\n\n`);
            await new Promise((r) => setTimeout(r, pause));
          }
          res.end('data: [DONE]\n\n');
        })();
        return;
      }
      const answer = () => out(200, { choices: [{ message: { role: 'assistant', ...lm.reply } }] });
      if (lm.holdMs) {                                                    // a slow plain answer: notes a hang-up, and lets no timer keep the checks waiting
        const t = setTimeout(answer, lm.holdMs);
        res.on('close', () => { clearTimeout(t); if (!res.writableEnded) lm.aborted = true; });
        return;
      }
      return answer();
    }
    out(404, { error: 'not found' });
  });
});


function request(port, method, urlPath, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        const text = Buffer.concat(parts).toString();
        let data = null; try { data = JSON.parse(text); } catch { /* not JSON */ }
        resolve({ status: res.statusCode, headers: res.headers, text, json: data });
      });
    });
    r.on('error', reject);
    r.end(body);
  });
}

// Loaded into a bridge before its own code: a line of code as something --import takes.
const preload = (code) => ['--import', `data:text/javascript,${encodeURIComponent(code)}`];
// a copy that runs looks every second whether it was started again; here ten times a second
const LOOKS_OFTEN = preload('const every = setInterval; globalThis.setInterval = (f, ms, ...args) => every(f, ms === 1000 ? 100 : ms, ...args);');

let bridge, port, bridgeLog = '';
const k = (route) => `/k/${KEY}/${route}`;
const asPhone = (p) => ({ Host: `192.168.1.20:${p}` });     // how a request from another device looks
const onPc = (p) => ({ Host: `localhost:${p}` });           // how a browser on the PC itself looks
const lines = (text) => text.trim().split('\n').map((l) => JSON.parse(l));

/** Waits until the shared bridge has said this, after the first `since` letters of what it said. What it prints comes through a pipe:
 *  it can be here later than the answer to a request, or than the end of another program. */
async function bridgeSays(words, since = 0, why = undefined) {
  for (let i = 0; i < 800 && !words.test(bridgeLog.slice(since)); i++) await new Promise((r) => setTimeout(r, 25));
  assert.match(bridgeLog.slice(since), words, why);
}

before(async () => {
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  port = await freePort();
  // --import takes a URL: a bare Windows path (C:\...) would be read as a URL scheme
  bridge = spawn(process.execPath, ['--import', pathToFileURL(path.join(here, 'fixtures', 'no-internet.mjs')).href, ...LOOKS_OFTEN, serverFile], {
    env: {
      ...cleanEnv, NO_INTERNET_LOG: internetLog, PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LOG_TEXT: '', ALLOW_REMOTE: '',
      LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, LLM_MODEL: '', LLM_API_KEY: '', STT_URL: '',
      STT_CMD: `"${process.execPath}" "${path.join(here, 'fixtures', 'fake-stt.mjs')}"`,
      FAKE_STT_ENV_LOG: sttEnvLog, STT_API_KEY: 'made-up-stt-key-1234',
    },
  });
  bridge.stdout.on('data', (d) => { bridgeLog += d; });
  bridge.stderr.on('data', (d) => { bridgeLog += d; });
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, 'GET', k('health'), { headers: onPc(port) })).status === 200) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('bridge did not start:\n' + bridgeLog);
});
after(() => { bridge?.kill(); fake.close(); fs.rmSync(settingsFile, { force: true }); fs.rmSync(sttEnvLog, { force: true }); fs.rmSync(internetLog, { force: true }); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('another device gets nothing without the bridge key', async () => {
  for (const p of ['/', '/health', '/sdk.js', '/ask-text', '/k/wrong-key/', '/k/wrong-key/health', `/k/${KEY.slice(0, -1)}/`]) {
    const r = await request(port, 'GET', p, { headers: asPhone(port) });
    assert.equal(r.status, 404, p);
    assert.equal(r.text, 'not found', p);
  }
  const post = await request(port, 'POST', '/ask-text', { headers: asPhone(port), body: JSON.stringify({ text: 'hi' }) });
  assert.equal(post.status, 404);
  assert.equal(lm.requests.length, 0);
});

test('a phone that opens the page with a missing, old or wrong key is told to scan the new code, and learns nothing else', async () => {
  const browser = { ...asPhone(port), Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' };
  const open = (p, more = {}) => request(port, more.method ?? 'GET', p, { headers: { ...browser, ...more.headers } });
  const said = new Set();
  for (const p of ['/k/', '/k', '/k//', '/k/wrong-key/', '/k/wrong-key', `/k/${KEY.slice(0, -1)}/`, '/k/wrong-key/?a=1']) {
    const r = await open(p);
    assert.equal(r.status, 404, p);
    assert.match(r.text, /This code is old\. Scan the new one on your computer\./, p);
    assert.match(r.text, /请扫描电脑上的新二维码/, p);
    said.add(r.text);
  }
  assert.equal(said.size, 1, 'the same answer, whether the key is missing, old or wrong');
  const [text] = said;
  // fixed words: nothing of this computer, of the key or of the state, nothing that runs or leads anywhere
  assert.doesNotMatch(text, /CanUEven|localhost|127\.0\.0\.1|192\.168|\/k\/|https?:|\d+\.\d+\.\d+|model|LM Studio|<script|<a\b|<link|<form|<img|href=|src=|\bon\w+=/i);
  assert.ok(!text.includes(KEY.slice(0, 8)) && !text.includes(os.hostname()), 'no key and no name of the computer');
  // every other address without the key, and everything that is not a browser opening the page
  for (const p of ['/', '/health', '/sdk.js', '/panel', '/k/wrong-key/health', '/k/wrong-key/panel', '/k/wrong-key/index.html', '/kk/', '/t/abcdefghijklmnopqrstuvwxyz/']) assert.equal((await open(p)).text, 'not found', p);
  for (const more of [{ headers: { Accept: '*/*' } }, { headers: { Accept: 'application/json' } }, { method: 'HEAD' }]) assert.doesNotMatch((await open('/k/wrong-key/', more)).text, /code is old/, JSON.stringify(more));
  assert.equal((await open('/k/wrong-key/', { method: 'POST' })).text, 'not found');
  // the name of the computer is looked at first
  const elsewhere = await open('/k/wrong-key/', { headers: { Host: 'look-alike.example' } });
  assert.equal(elsewhere.status, 421); assert.doesNotMatch(elsewhere.text, /code is old/);
  // and with the right key nothing changes
  assert.equal((await open(k(''))).status, 200);
});

test('with the key, the phone gets the app page, the SDK and the status', async () => {
  const page = await request(port, 'GET', k(''), { headers: asPhone(port) });
  assert.equal(page.status, 200);
  assert.match(page.text, /CanUEven/);
  assert.equal(page.headers['cache-control'], 'no-store');
  assert.equal(page.headers['access-control-allow-origin'], undefined);   // no cross-site access
  const sdk = await request(port, 'GET', k('sdk.js'), { headers: asPhone(port) });
  assert.equal(sdk.status, 200);
  assert.match(sdk.headers['content-type'], /javascript/);
  const h = (await request(port, 'GET', k('health'), { headers: asPhone(port) })).json;
  assert.equal(h.ok, true);
  assert.equal(h.llm.model, 'google/gemma-3-1b');
  assert.equal(h.stt.mode, 'command');
  const bare = await request(port, 'GET', `/k/${KEY}`, { headers: asPhone(port) });
  assert.equal(bare.status, 302);
  // a page on another website that knows the key still may not read the answers or ask
  const foreign = { ...asPhone(port), Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' };
  for (const [method, route] of [['GET', 'health'], ['OPTIONS', 'ask-text']]) {
    const r = await request(port, method, k(route), { headers: foreign });
    assert.deepEqual(Object.keys(r.headers).filter((h) => h.startsWith('access-control-')), [], `${method} ${route}`);
  }
});

/** A request as a browser makes it, with the bytes as they came. */
const bytesOf = (route, headers) => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port, path: k(route), headers }, (res) => {
    const parts = []; res.on('data', (c) => parts.push(c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
  }).on('error', reject);
});
// (two files of a part of the app: glasses/line.js fetches them when it needs them)
const SODIUM = { 'glasses/sodium.js': 'libsodium-wrappers', 'glasses/sodium-core.js': 'libsodium' };
const onDisk = (address) => (SODIUM[address] ? asServed(address, fs.readFileSync(fileURLToPath(import.meta.resolve(SODIUM[address])))) : fs.readFileSync(path.join(here, '..', ...(address === 'sdk.js' ? ['node_modules/@evenrealities/even_hub_sdk/dist/index.js'] : [address]))));

test('pages and scripts are sent compressed to a browser that takes it, and answers never are', async () => {
  for (const route of ['', 'sdk.js', 'glasses/index.js']) {
    const small = await bytesOf(route, { ...asPhone(port), 'Accept-Encoding': 'gzip, deflate' }), plain = await bytesOf(route, asPhone(port));
    assert.equal(small.headers['content-encoding'], 'gzip', route); assert.equal(small.headers.vary, 'Accept-Encoding');
    assert.ok(small.body.length < plain.body.length / 2, route);
    assert.deepEqual(gunzipSync(small.body), plain.body, route);
    for (const takes of ['identity', 'gzip;q=0', 'br']) assert.equal((await bytesOf(route, { ...asPhone(port), 'Accept-Encoding': takes })).headers['content-encoding'], undefined, takes);
  }
  const health = await bytesOf('health', { ...asPhone(port), 'Accept-Encoding': 'gzip' });
  const asked = await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json', 'Accept-Encoding': 'gzip' }, body: JSON.stringify({ text: 'What is two plus two?' }) });
  for (const r of [health, asked]) { assert.equal(r.status, 200); assert.equal(r.headers['content-encoding'], undefined); assert.equal(r.headers['cache-control'], 'no-store'); }
});

test('each page names all the scripts it needs at once, by version; scripts go out packed and the browser keeps none', async () => {
  for (const [route, headers] of [['', asPhone(port)], ['panel', onPc(port)]]) {
    const page = await bytesOf(route, headers), html = page.body.toString();
    assert.equal(page.headers['cache-control'], 'no-store', 'the page itself is asked for each time');
    const [, version] = html.match(/["']\.\/v\/([0-9a-f]{16})\//), ahead = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]);
    // what a browser would find, import by import: the same script under two addresses would run twice
    // needed: before the page can start, not one that import() fetches when the script gets there
    const found = new Set(), needed = new Set(), look = async (address, now) => {
      if (found.has(address) && (!now || needed.has(address))) return;
      found.add(address);
      if (now) needed.add(address);
      const r = await bytesOf(address, { ...headers, 'Accept-Encoding': 'gzip' });
      assert.equal(r.status, 200, address); assert.equal(r.headers['cache-control'], 'no-store', address);
      assert.equal(r.headers['content-encoding'], 'gzip', address);
      const body = gunzipSync(r.body);
      assert.deepEqual(body, onDisk(address.replace(`v/${version}/`, '')), address);
      for (const [, later, to] of body.toString().matchAll(/(?:^(?:import|export)\b(?!\()[^'"]*?(?:from )?|\bimport(\()\s*)'(\.[^']+)'/gm)) await look(path.posix.join(path.posix.dirname(address), to), now && !later);
    };
    for (const [, , to] of html.replace(/<link rel="modulepreload"[^>]*>/g, '').matchAll(/(?:from |src=)(['"])([^'"]+\.js)\1/g)) { assert.ok(to.startsWith(`./v/${version}/`), to); await look(to.slice(2), true); }
    assert.ok(needed.size >= 5); assert.deepEqual([...ahead].sort(), [...needed].sort(), route);
  }
  const old = await bytesOf('v/0123456789abcdef/glasses/index.js', asPhone(port));
  assert.equal(old.headers['cache-control'], 'no-store', 'a version from before a restart: the script as it is now'); assert.deepEqual(old.body, onDisk('glasses/index.js'));
  const [, mine] = (await bytesOf('panel', onPc(port))).body.toString().match(/v\/([0-9a-f]{16})\//);
  for (const route of ['panel.js', 'panel/index.js', 'health', 'glasses/none.js', 'glasses/../server.js']) assert.equal((await bytesOf(`v/${mine}/${route}`, asPhone(port))).status, 404, route);
});

test('a script that changes has another address, and a page that is open keeps the scripts it came with', () => {
  const dir = fs.mkdtempSync(path.join(dataDir, 'pages-')), at = (f) => path.join(dir, f), req = { headers: {} };
  fs.writeFileSync(at('app.html'), '<head></head><script type="module">import "./one.js";</script>');
  fs.writeFileSync(at('one.js'), "import './two.js'; const later = () => import('./three.js');"); fs.writeFileSync(at('two.js'), '1'); fs.writeFileSync(at('three.js'), '1');
  const pages = makePages((address) => at(address)), open = () => pages.page(req, at('app.html')).body.toString(), versionOf = (html) => html.match(/v\/(\w+)\/one\.js/)[1];
  const first = open(), was = versionOf(first);
  assert.equal(versionOf(open()), was, 'nothing changed: the browser has them all');
  assert.doesNotMatch(first, /three/, 'what is fetched only when needed is not fetched ahead');
  fs.writeFileSync(at('two.js'), '2');
  assert.equal(pages.script(req, 'two.js', was).body.toString(), '1', 'not half of one version and half of another');
  assert.equal(pages.script(req, 'two.js').body.toString(), '2');
  const now = versionOf(open()); assert.notEqual(now, was);
  assert.equal(pages.script(req, 'two.js', now).body.toString(), '2');
  fs.writeFileSync(at('three.js'), '2'); assert.notEqual(versionOf(open()), now, 'also one that is fetched later');
});

test('the bridge key is made on first start, readable only by this user, and kept', async () => {
  // Every other bridge here is given its key. This one makes its own, in a folder of its own,
  // so the real bridge/.bridge-token is never read or written.
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-key-test-'));
  assert.ok(dataDir.startsWith(os.tmpdir()), dataDir);
  const keyFile = path.join(dataDir, '.bridge-token');
  let child;
  const start = async () => {
    const p = await freePort();
    child = spawn(process.execPath, [serverFile], { env: {
      ...cleanEnv, DATA_DIR: dataDir, SETTINGS_FILE: path.join(dataDir, 'settings.env'), BRIDGE_TOKEN: '', PORT: String(p), HOST: '127.0.0.1',
      LOG_TEXT: '', ALLOW_REMOTE: '', LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, LLM_MODEL: '', LLM_API_KEY: '', STT_URL: '', STT_CMD: 'x',
    } });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const exited = new Promise((r) => child.on('exit', r));
    for (let i = 0; i < 100; i++) {
      const key = fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8').trim() : '';
      try { if (key && (await request(p, 'GET', `/k/${key}/health`, { headers: onPc(p) })).status === 200) return { port: p, exited }; } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('bridge did not start:\n' + out);
  };
  try {
    const first = await start();
    const saved = fs.readFileSync(keyFile, 'utf8');
    const key = saved.trim();
    assert.match(key, /^[A-Za-z0-9_-]{32}$/);
    if (process.platform !== 'win32') assert.equal(fs.statSync(keyFile).mode & 0o777, 0o600, 'only this user may read the key');
    assert.equal((await request(first.port, 'GET', `/k/${key}/health`, { headers: onPc(first.port) })).status, 200);
    const other = (key[0] === 'A' ? 'B' : 'A') + key.slice(1);
    assert.equal((await request(first.port, 'GET', `/k/${other}/health`, { headers: onPc(first.port) })).status, 404);
    child.kill(); await first.exited; child = null;

    const second = await start();
    assert.equal(fs.readFileSync(keyFile, 'utf8'), saved, 'a restart keeps the same key, so the phone keeps working');
    assert.equal((await request(second.port, 'GET', `/k/${key}/health`, { headers: onPc(second.port) })).status, 200);
    child.kill(); await second.exited; child = null;
  } finally {
    child?.kill();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test('a look-alike domain name is refused (DNS rebinding)', async () => {
  const r = await request(port, 'GET', k('health'), { headers: { Host: 'evil.example' } });
  assert.equal(r.status, 421);
  // Someone who typed the computer's name is told which address to use, in plain words
  assert.match(r.text, /number address/);
  assert.match(r.text, /Away from this Wi-Fi/);
  assert.ok(!r.text.includes(KEY), 'the refusal never shows the key');
  assert.ok(!r.text.includes('evil.example'), 'nor the name it was sent');
});

test('this PC gets nothing without the key either', async () => {
  // A proxy or tunnel on the PC makes every visitor look local, so being local opens nothing.
  for (const p of ['/', '/health', '/pc', '/qr.svg', '/panel', '/settings']) {
    const r = await request(port, 'GET', p, { headers: onPc(port) });
    assert.equal(r.status, 404, p);
    assert.equal(r.headers.location, undefined, p);
  }
});

test("the app's own screen, the QR code and the settings are only for a browser on this PC", async () => {
  const screen = await request(port, 'GET', k('panel'), { headers: onPc(port) });
  assert.equal(screen.status, 200);
  assert.match(screen.text, /CanUEven/);
  assert.match(screen.headers['content-security-policy'], /default-src 'none'/, 'the screen may load nothing from outside the bridge');
  assert.doesNotMatch(screen.text, /https?:\/\/[^"]*\.(js|css|woff2?)\b/, 'no scripts, styles or fonts from the internet');
  assert.equal((await request(port, 'GET', k('panel.js'), { headers: onPc(port) })).status, 200);
  assert.equal((await request(port, 'GET', k('settings'), { headers: onPc(port) })).status, 200);
  for (const headers of [asPhone(port), { ...onPc(port), 'X-Forwarded-For': '203.0.113.9' }, { ...onPc(port), Forwarded: 'for=203.0.113.9' }]) {
    for (const route of ['panel', 'panel.js', 'settings']) assert.equal((await request(port, 'GET', k(route), { headers })).status, 404, route);
    for (const route of ['settings', 'simulator', 'start-lm-studio']) {
      const r = await request(port, 'POST', k(route), { headers: { ...headers, 'Content-Type': 'application/json' }, body: '{"showThinking":true}' });
      assert.equal(r.status, 404, route);
    }
  }

  const info = await request(port, 'GET', k('pc'), { headers: onPc(port) });
  assert.equal(info.status, 200);
  assert.ok(Array.isArray(info.json.targets));
  for (const t of info.json.targets) { assert.ok(t.label && t.step); assert.equal(t.url, undefined, 'the page gets labels, the QR image carries the address'); }
  assert.ok(info.json.phoneSeenAt > 0, 'earlier requests from another device were noticed');
  // Home names the port and the kind of computer, for the firewall note people can show IT
  assert.equal(info.json.port, port);
  assert.equal(info.json.platform, process.platform);
  // this bridge listens to 127.0.0.1 only: no Wi-Fi code that could never work, and the start window says why
  assert.equal(info.json.localOnly, true);
  assert.deepEqual(info.json.targets.filter((t) => t.kind === 'wifi' || t.kind === 'vpn'), []);
  await bridgeSays(/For the phone: {2}none\. CanUEven listens only to this computer/);
  assert.doesNotMatch(bridgeLog, /Same Wi-Fi/);
  const qr = await request(port, 'GET', k('qr.svg'), { headers: onPc(port) });
  if (info.json.targets.length) { assert.equal(qr.status, 200); assert.match(qr.headers['content-type'], /svg/); assert.match(qr.text, /^<svg /); }
  assert.equal((await request(port, 'GET', k('qr.svg?t=99'), { headers: onPc(port) })).status, 404);
  assert.equal(typeof info.json.simulator.available, 'boolean');
  for (const headers of [asPhone(port), { ...onPc(port), 'X-Forwarded-For': '203.0.113.9' }]) {
    assert.equal((await request(port, 'GET', k('pc'), { headers })).status, 404);
    assert.equal((await request(port, 'GET', k('qr.svg'), { headers })).status, 404);
  }
});

test('when CanUEven has stopped, its screen says how to start it again', async () => {
  const js = (await request(port, 'GET', k('panel.js'), { headers: onPc(port) })).text;
  assert.doesNotMatch(js, /The bridge answered|bridge isn't answering/, 'no inner part names or bare status numbers');
  assert.match(js, /CanUEven has stopped\. Double-click the start file again and leave its window open\./);
  assert.match(js, /Something went wrong \(code \$\{r\.status\}\)\. Close this page and use the one the start file opens\./);
  // the start files the screen names are the ones a person has
  const setup = fs.readFileSync(path.join(here, '..', 'panel', 'setup.js'), 'utf8');
  for (const name of ['mac-start.command', 'windows-start.bat', 'linux-start.sh']) {
    assert.match(setup, new RegExp(name.replace('.', '\\.')));
    assert.ok(fs.existsSync(path.join(here, '..', '..', name)), name);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8'), /key to this bridge/);
});

test("the screen asks again for its status only once the last answer is in, so a slow LM Studio isn't asked over and over", async () => {
  // The screen's start section, run with a pretend clock and stand-ins that answer slowly:
  // a health check that waits on a busy LM Studio takes about 10 s against a 6 s gap.
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
  const start = panel.slice(panel.indexOf('// ---- start'));
  let now = 0;
  const timers = [];
  const later = (fn, ms) => { timers.push({ at: now + ms, fn }); };
  const repeat = (fn, ms) => { const tick = () => { Promise.resolve().then(fn).catch(() => {}); later(tick, ms); }; later(tick, ms); };
  const runs = { pc: 0, health: 0, apps: 0 }, busy = { pc: 0, health: 0, apps: 0 }, most = { pc: 0, health: 0, apps: 0 };
  const slow = (name, ms, failEvery) => async () => {
    const n = ++runs[name];
    most[name] = Math.max(most[name], ++busy[name]);
    await new Promise((r) => later(r, ms));
    busy[name]--;
    if (failEvery && n % failEvery === 0) throw new Error('drawing went wrong');   // a fault must not stop the next refresh
  };
  const page = { apps: { hidden: false } };
  const AsyncFunction = (async () => {}).constructor;
  new AsyncFunction('lens', 'go', 'location', 'refreshPc', 'refreshHealth', 'refreshApps', '$', 'watching', 'inScreen', 'setTimeout', 'setInterval', start)(
    () => {}, () => {}, { hash: '' }, slow('pc', 4000, 2), slow('health', 10000), slow('apps', 3000), (id) => page[id], '', (text) => text, later, repeat);
  const runUntil = async (end) => {
    for (;;) {
      await new Promise((r) => setImmediate(r));
      timers.sort((a, b) => a.at - b.at);
      if (!timers.length || timers[0].at > end) break;
      const t = timers.shift();
      now = t.at;
      t.fn();
    }
    now = end;
  };
  await runUntil(60000);
  assert.deepEqual(most, { pc: 1, health: 1, apps: 1 }, 'never two of the same refresh at once');
  assert.ok(runs.health >= 3, `health asked ${runs.health} times in a minute`);
  assert.ok(runs.pc >= 6, `the PC's status, which failed every other time, asked ${runs.pc} times in a minute`);
  // the Apps list is asked for only while that screen is open (or an app is being built)
  page.apps.hidden = true;
  await runUntil(66000);
  const apps = runs.apps;
  await runUntil(90000);
  assert.equal(runs.apps, apps);
});

test("a screen reader hears the screen's notes once, when they change", () => {
  // the place they are read out from is always on the page, outside every screen that can be hidden
  const html = fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8');
  const end = html.slice(html.lastIndexOf('</section>'), html.indexOf('</main>'));
  assert.match(end, /<p id="say" class="sr-only" role="status"><\/p>/);
  assert.match(html, /\.sr-only \{[^}]*position: absolute/);
  // note() run against a small stand-in for the page
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
  const part = panel.slice(panel.indexOf('const wrote ='), panel.indexOf('\n', panel.indexOf('const news ='))) + '\n' + panel.slice(panel.indexOf('function note('), panel.indexOf('const lens ='));
  const el = (role) => ({ hidden: true, textContent: '', className: '', hasAttribute: (n) => n === 'role' && Boolean(role) });
  const page = { say: el(), 'app-note': el(), 'sim-note': el(), saved: el('status') };
  const note = new Function('$', `${part}; return note;`)((id) => page[id]);
  note('app-note', 'The model is building it.');
  assert.equal(page.say.textContent, 'The model is building it.');
  note('sim-note', 'The simulator is not installed for this kind of computer.', 'bad');
  assert.equal(page.say.textContent, 'The simulator is not installed for this kind of computer.');
  page.say.textContent = '';
  note('sim-note', 'The simulator is not installed for this kind of computer.', 'bad');
  assert.equal(page.say.textContent, '', 'the same words written again stay quiet');
  note('saved', 'Saved.', 'good');
  assert.equal(page.say.textContent, '', 'a note that is a live region itself is not read twice');
  note('app-note', '');
  assert.equal(page.say.textContent, '');
  assert.equal(page['app-note'].hidden, true);
  // the headline is a live region: it is written only when its words change
  assert.match(panel, /of \[\[\$\('headline'\), now\.title\], \[\$\('lead'\), now\.lead\]\]\) news\(el, text\)/);
  const news = new Function(`${part}; return news;`)(); let writes = 0; const headline = { set textContent(v) { writes++; } };
  for (const words of ['Starting...', 'Starting...', 'Ready.', 'Ready.']) news(headline, words);
  assert.equal(writes, 2, 'the same words are not written again');
  assert.match(panel, /setAttribute\('aria-busy', 'true'\)[^]*finally \{ \$\('lens'\)\.setAttribute\('aria-busy', 'false'\)/);
});

test('a Settings screen left open over an update does not offer the version that is installed by now', () => {
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), code = panel.slice(panel.indexOf('function drawUpdate('), panel.indexOf('async function loadUpdate('));
  const draw = (upd) => {
    const page = {}, $ = (id) => (page[id] ??= {});
    new Function('$', 'note', 'upd', 'found', `let updDoing = '', updError = ''; ${code}; drawUpdate();`)($, (id, text) => { $(id).textContent = text; }, upd, { latest: '9.9.9', newer: true });
    return page;
  };
  const before = draw({ version: '9.9.8' }), after = draw({ version: '9.9.9' });
  assert.ok(!before['update-get'].hidden); assert.equal(before['update-note'].textContent, 'Version 9.9.9 is available.');
  assert.equal(after['update-get'].hidden, true); assert.equal(after['update-note'].textContent, 'This is the newest version.');
});

test('a download of a new version that fails says why at once, and can be started again', async () => {
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8'), code = panel.slice(panel.indexOf('function drawUpdate('), panel.indexOf("$('update-check').addEventListener"));
  const page = {}, $ = (id) => (page[id] ??= {}), WHY = 'GitHub could not be reached. Check your internet connection.';
  let fail, tick;
  const update = new Function('$', 'note', 'call', 'post', 'setInterval', 'clearInterval', `let upd = { version: '9.9.8' }, found = { latest: '9.9.9', newer: true }, updDoing = '', updError = ''; ${code}; return updateStep;`)(
    $, (id, text) => { $(id).textContent = text; }, async () => ({ version: '9.9.8', busy: true, count: { done: 272, total: 455 } }), () => new Promise((_, no) => { fail = no; }), (f) => { tick = f; return 1; }, () => {});
  const over = update('download'); await tick();
  assert.match(page['update-note'].textContent, /272 of 455/); assert.equal(page['update-get'].disabled, true);
  fail(new Error(WHY)); await over;
  assert.equal(page['update-note'].textContent, WHY); assert.equal(page['update-get'].disabled, false); assert.equal(page['update-check'].disabled, false);
});

test("Home's standing notes are shown without being read out each time the screen opens", async () => {
  // drawCode, refreshPc and note() run against a small stand-in for the page, as the screen opens
  const panel = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
  const part = (from, to) => panel.slice(panel.indexOf(from), panel.indexOf(to));
  const code = panel.slice(panel.indexOf('const wrote ='), panel.indexOf('\n', panel.indexOf('const news ='))) + '\n' + part('function drawCode(', "$('way').onchange") + part('async function refreshPc(', "$('start-lm').onclick")
    + part('function note(', 'const lens =');
  const el = () => ({ hidden: true, textContent: '', className: '', value: '0', disabled: false, hasAttribute: () => false });
  const open = async (data) => {
    const page = { say: el(), 'fw-note': el(), 'vpn-note': el(), 'sim-note': el(), qr: el(), step1: el(), way: el(), version: el(), sim: el(), 'phone-way': el() };
    const run = new Function('$', 'call', 'drawStatus', 'phoneWay', `let pc; const drawWays = () => drawCode(); ${code}; return refreshPc;`)(
      (id) => page[id], async () => data, () => {}, () => '');
    await run();
    return page;
  };
  const wifi = { label: 'Same Wi-Fi', step: 'Scan the code.', kind: 'wifi' };
  for (const platform of ['win32', 'darwin']) {
    const page = await open({ version: '1', port: 45217, platform, targets: [wifi], simulator: { available: false } });
    assert.match(page['fw-note'].textContent, /firewall may be stopping it\. CanUEven listens on port 45217\./);
    assert.equal(page['fw-note'].hidden, false);
    assert.equal(page['sim-note'].textContent, 'The simulator is not installed for this kind of computer.');
    assert.equal(page.say.textContent, '', 'nothing is read out before anything is pressed');
  }
  // the program Windows asks about is Node.js with the browser, Electron with CanUEven's own window
  const win = await open({ version: '1', port: 45217, platform: 'win32', targets: [wifi], simulator: { available: true } });
  assert.match(win['fw-note'].textContent, /When Windows asks about Node\.js or Electron[^]*pressed Cancel[^]*tick Private for Node\.js or Electron\. On a company computer, IT may need to allow it\.$/);
  assert.match((await open({ version: '1', port: 45217, platform: 'darwin', targets: [wifi], simulator: { available: true } }))['fw-note'].textContent, /did not allow node or Electron when the Mac asked: System Settings, Network, Firewall, Options\.$/);
  assert.doesNotMatch((await open({ version: '1', port: 45217, platform: 'linux', targets: [wifi], simulator: { available: true } }))['fw-note'].textContent, /Windows|Mac/);
});

test('the line a screen reader hears from cannot stretch the screen into an empty page', () => {
  // It is taken out of the flow of the page. Left to the whole window, it can sit below everything, and the
  // window can then be scrolled past the whole app to an empty page. The part with the screens has to hold it. Seen in Chromium; no browser runs in these checks, so
  // this reads the rule itself.
  const html = fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
  const main = html.match(/\n\s*main \{([^}]*)\}/);
  assert.ok(main, 'the rule for the part with the screens');
  assert.match(main[1], /position:\s*relative/, 'this part holds the lines that are taken out of the flow');
  const inMain = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.match(inMain, /class="sr-only"/, 'the line is inside that part');
});

test('opening or reloading a screen by its name in the address leaves the menu in sight', () => {
  // The address ends in the screen's name (#settings), and a browser scrolls to the part of the page with
  // that name: the screen, which in a narrow window sits below the whole menu. The room asked for above
  // each screen makes that scroll end at the very top. Seen in Chromium; this reads the rule itself.
  const html = fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
  const screen = html.match(/\n\s*\.screen \{([^}]*)\}/);
  assert.ok(screen, 'the rule for every screen');
  assert.match(screen[1], /scroll-margin-top:\s*100vh/);
  const names = [...html.matchAll(/<section class="screen" id="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(names, ['home', 'try', 'apps', 'things', 'connectors', 'settings'], 'the names the address can end in are the screens themselves');
});

test("the room kept clear for Settings' Save bar is kept only on Settings, so Try it opens at its top", () => {
  const html = fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
  assert.match(html, /#settings :is\([^{}]*\{ scroll-margin-bottom: calc\(var\(--chat-h, 0px\) \+ 120px\)/, 'Settings keeps a field reached with Tab clear of its Save bar');
  // as scroll padding of the whole page it also moved screens that have no Save bar, and the page when the chat's field was used
  assert.doesNotMatch(html, /scroll-padding/);
});

test('the screen links to the guides it names and promises only what CanUEven does', () => {
  const html = fs.readFileSync(path.join(here, '..', 'panel.html'), 'utf8');
  const js = fs.readFileSync(path.join(here, '..', 'panel.js'), 'utf8');
  // A guide is opened with one click, not hunted for by its file name. (An empty address is this page once more.)
  const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  assert.ok(hrefs.includes('mark.svg'), 'the sign in the tab, from this computer');
  for (const h of hrefs.filter((x) => x && x !== 'mark.svg')) assert.match(h, /^https:\/\/(github\.com\/MNabikhel\/CanUEven\/|hub\.evenrealities\.com|lmstudio\.ai\/$|github\.com\/modelscope\/FunASR\/blob\/main\/MODEL_LICENSE$|huggingface\.co\/(FunAudioLLM|istupakov)\/)/, h);
  assert.ok(hrefs.includes('https://github.com/MNabikhel/CanUEven/blob/HEAD/README.md#from-anywhere'));
  assert.ok(hrefs.includes('https://github.com/MNabikhel/CanUEven/blob/HEAD/docs/work-iq.md'));
  assert.match(fs.readFileSync(path.join(here, '..', '..', 'README.md'), 'utf8'), /^### From anywhere$/m, 'the link lands on a heading');
  // The speech model with a licence of its own: who made it, the licence and what it says stand where it is chosen.
  assert.match(html, /id="better-hearing"[\s\S]*243 MB[\s\S]*for reference and learning purposes only[\s\S]*MODEL_LICENSE[\s\S]*SenseVoice Small, made by FunAudioLLM \(Alibaba Group\)[\s\S]*id="after-pause"/);
  // The screen is in a browser, where "this folder" points at nothing.
  assert.doesNotMatch(html + js, /this folder/);
  // LM Studio's server is started once, at start, or by the button: never again by itself.
  assert.doesNotMatch(js, /starts it by itself/);
  assert.match(html, /id=\"own-window\"[\s\S]{0,500}Used from the next start/);
  // On the Apps screen "the app" is the one being built, so say that the rest can still be used.
  assert.match(js, /You can keep using CanUEven\./);
});

test('a typed question goes to the loaded chat model, not the embedding model', async () => {
  lm.requests.length = 0; lm.reply = { content: 'Four.' };
  const r = await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: SECRET_QUESTION }) });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { heard: SECRET_QUESTION, reply: 'Four.' });
  assert.equal(lm.requests[0].model, 'google/gemma-3-1b');
  assert.equal(lm.requests[0].messages[0].role, 'system');
  assert.equal(lm.requests[0].messages.at(-1).content, SECRET_QUESTION);
  assert.equal(lm.requests[0].stream, false);
});

test("a reasoning model's thinking is not shown", async () => {
  lm.reply = { content: '<think>\nLet me work this out step by step...\n</think>\n\nIt is four.' };
  const r = await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'what comes after three?' }) });
  assert.equal(r.json.reply, 'It is four.');
  lm.reply = { content: 'Four.' };
});

test('show thinking: the reply arrives live, thinking first, and the final answer has no thinking in it', async () => {
  lm.requests.length = 0;
  // well over the 300 ms in which one line at most goes to the page: a busy computer brings the pieces closer together
  lm.stream = [[{ role: 'assistant', reasoning_content: 'The user asks about France.' }, 1000], [{ content: 'Par' }, 350], [{ content: 'is.' }, 0]];
  const r = await request(port, 'POST', k('ask-text?stream=1'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'capital of France?' }) });
  lm.stream = null;
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /ndjson/);
  const events = lines(r.text);
  assert.deepEqual(events[0], { heard: 'capital of France?' });
  assert.deepEqual(events[1], { question: true }, 'no order: nothing is done for it, so it may be asked again when the answer is lost');
  assert.deepEqual(events[2], { thinking: 'The user asks about France.' });
  assert.deepEqual(events[3], { answer: 'Par' });
  assert.deepEqual(events.at(-1), { done: true, heard: 'capital of France?', reply: 'Paris.' });
  assert.equal(lm.requests[0].stream, true);
  // the next question's history holds the answer only
  lm.reply = { content: 'ok' };
  await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'next' }) });
  assert.doesNotMatch(JSON.stringify(lm.requests.at(-1).messages), /The user asks about France/);
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

test('the line a length limit broke off is no card and no step', async () => {
  const ask = (text) => request(port, 'POST', k('ask-text?stream=1'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
  lm.stream = [[{ content: 'apple = manzana\nbread = pan\nwater = ag' }, 0], [{}, 0, 'length']];
  const cards = await ask('Teach me five Spanish words');
  lm.stream = [[{ content: 'Change a tyre\nNeed: jack\n1. Park on flat ground.\n2. Loosen the nuts.\n3. Put the new' }, 0], [{}, 0, 'length']];
  const steps = await ask('Walk me through changing a tyre');
  lm.stream = null;
  assert.doesNotMatch(lines(cards.text).at(-1).reply, /water = ag\b/);
  assert.match(lines(cards.text).at(-1).reply, /bread = pan/);
  assert.doesNotMatch(JSON.stringify(lines(steps.text).at(-1)), /Put the new/);
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

test('an answer cut off by the length limit ends with "...", so it is not taken for the whole answer', async () => {
  lm.stream = [[{ content: 'The capital of France is' }, 0], [{}, 0, 'length']];
  const r = await request(port, 'POST', k('ask-text?stream=1'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'capital of France?' }) });
  lm.stream = [[{ reasoning_content: 'Still thinking about France' }, 0], [{}, 0, 'length']];
  const thoughtOnly = await request(port, 'POST', k('ask-text?stream=1'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'and of Spain?' }) });
  lm.stream = null;
  assert.equal(lines(r.text).at(-1).reply, 'The capital of France is...');
  assert.doesNotMatch(lines(thoughtOnly.text).at(-1).reply, /\.\.\./, 'a note about the thinking is not an answer to mark');
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

test('an order is not said to be a plain question: its answer may be lost, and it may have been done', async () => {
  const r = await request(port, 'POST', k('ask-text?stream=1'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'set a timer for ten minutes' }) });
  const events = lines(r.text); assert.equal(events.at(-1).tool?.kind, 'timer', r.text); assert.ok(events.every((e) => !e.question), r.text);
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});
test('show thinking still works with a model server that cannot stream', async () => {
  lm.ignoreStream = true; lm.reply = { content: 'Four.' };
  const r = await request(port, 'POST', k('ask-text?stream=1'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'after three?' }) });
  lm.ignoreStream = false;
  assert.deepEqual(lines(r.text), [{ heard: 'after three?' }, { question: true }, { done: true, heard: 'after three?', reply: 'Four.' }]);
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

test('when the phone goes away mid-answer, the model is told to stop', async () => {
  lm.aborted = false;
  lm.stream = [[{ reasoning_content: 'thinking for a long time' }, 5000], [{ content: 'late' }, 0]];
  await new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method: 'POST', path: k('ask-text?stream=1'), headers: { ...asPhone(port), 'Content-Type': 'application/json' } }, (res) => {
      let got = '';
      res.on('data', (d) => { got += d; if (got.includes('thinking')) { res.destroy(); resolve(); } });   // hang up while the model is thinking
      res.on('end', () => reject(new Error('the reply ended before any thinking arrived: ' + got)));   // fail rather than wait forever
    });
    r.on('error', reject);
    r.end(JSON.stringify({ text: 'why is that so' }));
  });
  for (let i = 0; i < 30 && !lm.aborted; i++) await new Promise((r) => setTimeout(r, 100));
  lm.stream = null;
  assert.equal(lm.aborted, true);
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

test("the glasses' plain (not streamed) question is also stopped at the model when the phone goes away", async () => {
  lm.aborted = false;
  const n = lm.requests.length;
  lm.holdMs = 5000;
  try {
    const r = http.request({ host: '127.0.0.1', port, method: 'POST', path: k('ask-text?stream=auto'), headers: { ...asPhone(port), 'Content-Type': 'application/json' } });
    r.on('error', () => {});                                              // the hang-up below is the point
    r.end(JSON.stringify({ text: 'why is that so' }));
    for (let i = 0; i < 30 && lm.requests.length <= n; i++) await new Promise((res) => setTimeout(res, 100));
    assert.ok(lm.requests.length > n, 'the question reached the model');
    r.destroy();                                                          // hang up while the model is working on it
    for (let i = 0; i < 30 && !lm.aborted; i++) await new Promise((res) => setTimeout(res, 100));
  } finally { lm.holdMs = 0; }
  assert.equal(lm.aborted, true);
  assert.notEqual(lm.requests.at(-1).stream, true, 'the plain path the glasses use when thinking is not shown');
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

test('speech: silence is not sent to the model; speech is transcribed and answered', async () => {
  lm.requests.length = 0;
  const silent = await request(port, 'POST', k('ask-audio'), { headers: asPhone(port), body: Buffer.alloc(32000) });
  assert.equal(silent.json.heard, '');
  assert.match(silent.json.reply, /didn't hear/);
  assert.equal(lm.requests.length, 0);
  const tone = Buffer.alloc(64000);                         // half a second of sound, half a second of quiet, twice
  for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  const r = await request(port, 'POST', k('ask-audio'), { headers: asPhone(port), body: tone });
  assert.deepEqual(r.json, { heard: 'what comes after three', reply: 'Four.' });
  assert.equal(lm.requests.at(-1).messages.at(-1).content, 'what comes after three');
});

test("speech: the speech command is started without CanUEven's keys or the bridge key", async () => {
  fs.rmSync(sttEnvLog, { force: true });
  const tone = Buffer.alloc(64000);
  for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  const r = await request(port, 'POST', k('ask-audio'), { headers: asPhone(port), body: tone });
  assert.equal(r.json.heard, 'what comes after three');
  const names = JSON.parse(fs.readFileSync(sttEnvLog, 'utf8'));
  assert.ok(names.includes('FAKE_STT_ENV_LOG'), 'the rest of the environment is still passed on');
  for (const secret of ['BRIDGE_TOKEN', 'LLM_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'STT_API_KEY']) assert.ok(!names.includes(secret), secret);
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

// A bridge of its own, with its own data folder, for the checks that the recording never stays on disk.
async function ownBridge(sttCmd, before = () => {}, extraEnv = {}, args = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-speech-'));
  const temp = path.join(dir, '.local', 'tmp');
  before(temp);
  const p = await freePort();
  const child = spawn(process.execPath, [...args, serverFile], { env: {
    ...cleanEnv, ...extraEnv, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), PORT: String(p), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY,
    LOG_TEXT: '', ALLOW_REMOTE: '', LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, LLM_MODEL: '', LLM_API_KEY: '', STT_URL: '', STT_CMD: sttCmd,
  } });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const exited = new Promise((r) => child.on('exit', r));
  const wavs = () => { try { return fs.readdirSync(temp).filter((n) => n.endsWith('.wav')); } catch { return []; } };
  const done = async () => { child.kill(); await exited; fs.rmSync(dir, { recursive: true, force: true }); };
  for (let i = 0; i < 100; i++) {
    try { if ((await request(p, 'GET', k('health'), { headers: onPc(p) })).status === 200) return { dir, temp, port: p, child, exited, wavs, done }; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  await done();
  throw new Error('bridge did not start:\n' + out);
}
const testTone = () => {
  const tone = Buffer.alloc(64000);
  for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2);
  return tone;
};

test('speech: a recording left behind by a stopped bridge is removed at the next start, and nothing else', async () => {
  const b = await ownBridge('x', (temp) => {
    fs.mkdirSync(temp, { recursive: true });
    fs.writeFileSync(path.join(temp, 'g2-0000000000000000.wav'), 'RIFF');
    fs.writeFileSync(path.join(temp, 'keep.txt'), 'not a recording');
  });
  try {
    assert.deepEqual(fs.readdirSync(b.temp), ['keep.txt']);
  } finally { await b.done(); }
});

test('speech: when the bridge is stopped while the command is still listening, the recording and the command go too', { skip: process.platform === 'win32' && 'Windows ends a process without running its exit handlers, so this way of stopping it says nothing there' }, async () => {
  const fixture = `"${process.execPath}" "${path.join(here, 'fixtures', 'slow-stt.mjs')}"`;
  const pidFile = path.join(os.tmpdir(), `g2-slow-stt-${process.pid}.pid`);
  fs.rmSync(pidFile, { force: true });                                    // one left by a stopped run would name another program
  const b = await ownBridge(fixture, () => {}, { SLOW_STT_PID: pidFile });
  try {
    request(b.port, 'POST', k('ask-audio'), { headers: asPhone(b.port), body: testTone() }).catch(() => { /* the bridge goes away */ });
    for (let i = 0; i < 60 && !(b.wavs().length && fs.existsSync(pidFile)); i++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(b.wavs().length, 1, 'the recording is on disk while the command reads it');
    await new Promise((r) => setTimeout(r, 200));                         // the command has started
    b.child.kill('SIGTERM');
    await b.exited;
    assert.deepEqual(b.wavs(), []);
    const pid = Number(fs.readFileSync(pidFile, 'utf8'));
    for (let i = 0; i < 100 && stillRunning(pid); i++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(stillRunning(pid), false, 'the speech-to-text command was stopped with the bridge');
  } finally {
    try { process.kill(Number(fs.readFileSync(pidFile, 'utf8'))); } catch { /* gone, as it should be */ }
    fs.rmSync(pidFile, { force: true }); await b.done();
  }
});

test('speech: a recording whose question was given up while it waited is not listened to', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-given-up-')), [ran, went, go] = ['ran', 'went', 'go'].map((n) => path.join(dir, n)), stt = path.join(dir, 'stt.mjs');
  fs.writeFileSync(stt, `import fs from 'node:fs'; fs.appendFileSync(${JSON.stringify(ran)}, 'x'); while (!fs.existsSync(${JSON.stringify(go)})) await new Promise((r) => setTimeout(r, 20)); console.log('what is two and two');`);
  // the bridge notes each recording that has come whole (+), and each question that was given up (-)
  const b = await ownBridge(`"${process.execPath}" "${stt}"`, undefined, {}, preload(`import fs from 'node:fs'; import http from 'node:http';
    const on = (kind, what, note, is) => { const emit = kind.prototype.emit; kind.prototype.emit = function (name, ...args) { const got = emit.call(this, name, ...args); if (name === what && is(this)) fs.appendFileSync(${JSON.stringify(went)}, note); return got; }; };
    on(http.IncomingMessage, 'end', '+', (req) => req.url?.endsWith('/ask-audio')); on(http.ServerResponse, 'close', '-', (res) => res.req.url.endsWith('/ask-audio') && !res.writableEnded);`));
  const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
  const until = async (file, what) => { for (let i = 0; i < 400 && read(file) !== what; i++) await new Promise((r) => setTimeout(r, 25)); assert.equal(read(file), what); };
  const give = () => { const r = http.request({ host: '127.0.0.1', port: b.port, method: 'POST', path: k('ask-audio'), headers: asPhone(b.port) }); r.on('error', () => {}); r.end(testTone()); return r; };
  try {
    const first = give(); await until(ran, 'x');
    const second = give(); await until(went, '++');                     // waits for the first
    second.destroy(); first.destroy(); await until(went, '++--');
    const third = request(b.port, 'POST', k('ask-audio'), { headers: asPhone(b.port), body: testTone() }); await until(went, '++--+');
    assert.equal(read(ran), 'x', 'the first is still under way');
    fs.writeFileSync(go, '');
    assert.equal((await third).status, 200);
    assert.equal(read(ran), 'xx', 'the one that was under way, and the one still wanted');
  } finally { fs.writeFileSync(go, ''); await b.done(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('speech: a command that cannot even be started gives a message, and the recording is removed', async () => {
  const b = await ownBridge('""');
  try {
    const r = await request(b.port, 'POST', k('ask-audio'), { headers: asPhone(b.port), body: testTone() });
    assert.equal(r.status, 500);
    assert.equal(r.json.error, 'The speech-to-text command in STT_CMD could not be started. Check STT_CMD in bridge/.env.');
    assert.deepEqual(b.wavs(), []);
  } finally { await b.done(); }
});

test('speech: a command that is not on this computer is told in plain words, without the recording\'s path', async () => {
  const b = await ownBridge('nosuchwhisper -f');
  try {
    const r = await request(b.port, 'POST', k('ask-audio'), { headers: asPhone(b.port), body: testTone() });
    assert.equal(r.status, 500);
    assert.match(r.json.error, /^The speech-to-text command in STT_CMD was not found on this computer\./);
    assert.doesNotMatch(r.json.error, /g2-|\.wav|spawn|ENOENT/);
    assert.deepEqual(b.wavs(), []);
  } finally { await b.done(); }
});

test('an over-long recording is refused', async () => {
  const r = await request(port, 'POST', k('ask-audio'), { headers: asPhone(port), body: Buffer.alloc(3 * 1024 * 1024, 1) }).catch((e) => ({ status: 413, err: e.code }));
  assert.equal(r.status, 413);
});

test('what is sent to the interpreter does not come into the log, also when it cannot be read or the model fails', async () => {
  const send = (body) => request(port, 'POST', k('do/interpret-say'), { headers: { ...asPhone(port), 'content-type': 'application/json' }, body: Buffer.from(body) });
  const bad = await send('{"text": "zebrafinch');
  assert.equal(bad.status, 400); assert.deepEqual(bad.json, { error: 'That was not valid JSON.' });
  lm.reply = { content: 'zebrafinch' };
  await send(JSON.stringify({ text: 'zebrafinch is my secret', from: 'en', to: 'es' }));
  assert.equal((await send(JSON.stringify({ text: 'zebrafinch', from: 'en', to: 'xx' }))).status, 400);
  assert.doesNotMatch(bridgeLog, /zebrafinch/);
});

test('a recording longer than 30 seconds is refused by the bridge too; one that stops at 30 seconds is answered', async () => {
  lm.reply = { content: 'Four.' };
  const before = lm.requests.length;
  const long = Buffer.concat(Array(16).fill(testTone()));                   // 32 s
  const r = await request(port, 'POST', k('ask-audio'), { headers: asPhone(port), body: long });
  assert.equal(r.status, 413);
  assert.deepEqual(r.json, { error: 'That recording is longer than 30 seconds. Ask a shorter question.' }, 'the phone is told why');
  assert.equal(lm.requests.length, before, 'the model was not asked');
  assert.doesNotMatch(bridgeLog, /audio 32\.0s/, 'it was not transcribed');
  // The page stops at 30 s, but its last chunk of sound can run a little past.
  const thirty = Buffer.concat([...Array(15).fill(testTone()), Buffer.alloc(4096)]);
  const ok = await request(port, 'POST', k('ask-audio'), { headers: asPhone(port), body: thirty });
  assert.deepEqual(ok.json, { heard: 'what comes after three', reply: 'Four.' });
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

test('a question in Chinese asks the model for a Chinese answer; the note is not shown and not kept', async () => {
  const ask = (text) => request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
  lm.requests.length = 0; lm.reply = { content: 'Paris.' };
  await ask('What is the capital of France?');
  assert.equal(lm.requests[0].messages.at(-1).content, 'What is the capital of France?', 'an English question goes as it is');
  lm.reply = { content: '巴黎。' };
  const zh = await ask('法国的首都是哪里？');
  assert.equal(lm.requests[1].messages.at(-1).content, '法国的首都是哪里？（请用中文回答）');
  assert.deepEqual(zh.json, { heard: '法国的首都是哪里？', reply: '巴黎。' }, 'the wearer sees the question as asked');
  lm.reply = { content: 'Madrid.' };
  await ask('And of Spain?');
  assert.deepEqual(lm.requests[2].messages.slice(1).map((m) => m.content),
    ['What is the capital of France?', 'Paris.', '法国的首都是哪里？', '巴黎。', 'And of Spain?'], 'the conversation is kept without the note');
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

test("the model's Chinese answer is written in the characters chosen in Settings, also while it streams", async () => {
  const choose = (chinese) => request(port, 'POST', k('settings'), { headers: { ...onPc(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ chinese }) });
  const ask = (text, how = '') => request(port, 'POST', k(`ask-text${how}`), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
  try {
    assert.equal((await choose('traditional')).status, 200);
    lm.reply = { content: '今天天气很好。' };
    assert.equal((await ask('今天天气怎么样？')).json.reply, '今天天氣很好。');
    lm.stream = [[{ content: '今天天气' }, 1000], [{ content: '很好。' }, 0]];
    const streamed = lines((await ask('今天天气怎么样？', '?stream=1')).text);
    lm.stream = null;
    assert.deepEqual(streamed.filter((e) => e.answer).map((e) => e.answer), ['今天天氣', '今天天氣很好。']);
    assert.equal(streamed.at(-1).reply, '今天天氣很好。');
    lm.reply = { content: '新版本里的账号在台湾，版本里程碑和这个程序的文件不变。' };
    assert.equal((await ask('今天天气怎么样？')).json.reply, '新版本裡的帳號在台灣，版本里程碑和這個程序的文件不變。', 'characters are put right, words are left');
    lm.reply = { content: '他说“好”。' };
    assert.equal((await ask('今天天气怎么样？')).json.reply, '他說「好」。', 'the quotation marks of Traditional writing');
    lm.reply = { content: 'これは東京です。' };
    assert.equal((await ask('ここはどこ？')).json.reply, 'これは東京です。', 'Japanese is left as it is');
    assert.equal((await choose('simplified')).status, 200);
    lm.reply = { content: '今天天氣很好。' };
    assert.equal((await ask('今天天气怎么样？')).json.reply, '今天天气很好。');
    lm.reply = { content: '東京の天気は晴れです。' };
    assert.equal((await ask('東京の天気は？')).json.reply, '東京の天気は晴れです。', 'Japanese kanji are not made Simplified');
  } finally {
    lm.stream = null; lm.reply = { content: 'Four.' };
    await choose('simplified');
    await request(port, 'POST', k('reset'), { headers: asPhone(port) });
  }
});

test('reset forgets the conversation', async () => {
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
  lm.requests.length = 0;
  await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'first' }) });
  assert.equal(lm.requests[0].messages.length, 2);        // system + this question only
});

test('an empty answer is shown but not kept: the next question starts clean', async () => {
  const ask = (text) => request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
  lm.requests.length = 0; lm.reply = { content: '', reasoning_content: 'long thoughts' };
  const empty = await ask('Explain relativity');
  assert.match(empty.json.reply, /room for thinking/, 'the wearer is still told what happened');
  assert.match((await ask('请解释相对论')).json.reply, /^（模型把篇幅都用在思考上/, 'a question in Chinese gets the note in Chinese');
  lm.reply = { content: 'Four.' };
  await ask('What comes after three?');
  assert.deepEqual(lm.requests.at(-1).messages.map((m) => [m.role, m.role === 'system' ? '' : m.content]),
    [['system', ''], ['user', 'What comes after three?']], 'neither the unanswered question nor the note goes back to the model');
  await request(port, 'POST', k('reset'), { headers: asPhone(port) });
});

// Switching "Thinking" off helps only when LM Studio is asked by it to think, and the model can be
// asked to think less: otherwise the note says only what does help.
test('when the model only thought, the note names "Thinking" only where switching it off would help', async () => {
  const settings = (s) => request(port, 'POST', k('settings'), { headers: { ...onPc(port), 'Content-Type': 'application/json' }, body: JSON.stringify(s) });
  const ask = async (text) => (await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })).json.reply;
  const modelOnly = /in Settings, choose another model\.\)$/;
  lm.reply = { content: '', reasoning_content: 'long thoughts' };
  try {
    assert.match(await ask('Explain relativity'), modelOnly, 'a model that cannot be asked to think less');
    lm.reasoning = { allowed_options: ['off', 'on'], default: 'on' };
    assert.match(await ask('Explain relativity'), modelOnly, 'it is already off');
    assert.equal((await settings({ think: true })).status, 200);
    assert.match(await ask('Explain relativity'), /set "Thinking" to "Off", or choose another model/);
    assert.match(await ask('请解释相对论'), /把“思考”设为“关”，或换一个模型/);
    assert.equal((await settings({ showThinking: true })).status, 200);
    const shown = await ask('Explain relativity');
    assert.match(shown, /set "Thinking" to "Off", or choose another model/, 'the same when the thinking is shown');
    lm.reasoning = { allowed_options: ['on'], default: 'on' };
    assert.match(await ask('Explain relativity'), modelOnly, 'a model that always thinks');
  } finally {
    lm.reasoning = null; lm.reply = { content: 'Four.' };
    await settings({ think: false, showThinking: false });
    await request(port, 'POST', k('reset'), { headers: asPhone(port) });
  }
});

test('"set a timer" and the like come back as a tool for the glasses, with the same thing as text', async () => {
  const ask = async (text) => (await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })).json;
  lm.requests.length = 0;
  const timer = await ask('Set a timer for five minutes to boil the eggs');
  assert.deepEqual(timer.tool, { kind: 'timer', do: 'start', seconds: 300, label: 'boil the eggs', lang: 'en' });
  assert.match(timer.reply, /Timer 5:00/);
  assert.equal((await ask('五分钟计时')).tool.lang, 'zh');
  assert.deepEqual((await ask('Shopping list: milk and eggs')).tool.items, ['milk', 'eggs']);
  assert.equal(lm.requests.length, 0, 'none of these needs the model');

  lm.reply = { content: '1. Towel\n2. Sunscreen' };
  const list = await ask('make a packing list for the beach');
  assert.deepEqual([list.tool.title, list.tool.items, list.tool.mark], ['Packing list for the beach', ['Towel', 'Sunscreen'], '']);
  lm.reply = { content: 'Q: Which planet is red?\nA: Mars\nB: Venus\nC: Saturn\nRIGHT: A' };
  assert.equal((await ask('quiz me on the planets')).tool.questions[0].right, 0);
  lm.reply = { content: 'Sorry, no.' };
  const none = await ask('quiz me on the planets');
  assert.equal(none.tool, undefined); assert.match(none.reply, /could not write that quiz/);

  // a model that does not stop by itself is stopped once the list is long enough
  lm.stream = Array.from({ length: 400 }, (_, i) => [{ content: `- thing ${i}\n` }, 20]); lm.aborted = false;
  const t0 = Date.now(), long = await ask('make a packing list for the moon');
  assert.deepEqual([long.tool.items.length, long.tool.cut], [60, true], 'and the person is told that it was longer'); assert.ok(Date.now() - t0 < 5000, 'it does not wait for all 400 lines');
  for (let i = 0; i < 50 && !lm.aborted; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal(lm.aborted, true, 'the model is told to stop');
  lm.stream = null;

  // neither the request nor the tool becomes part of the conversation
  lm.requests.length = 0; lm.reply = { content: 'Four.' };
  await ask('what comes after three');
  assert.doesNotMatch(JSON.stringify(lm.requests), /planets|Towel/);
  const page = await request(port, 'GET', k('glasses/index.js'), { headers: asPhone(port) });
  assert.equal(page.status, 200); assert.match(page.headers['content-type'], /javascript/);
  assert.doesNotMatch(bridgeLog, /boil the eggs|Sunscreen|quiz me/);
});

test('practice on the glasses: the computer answers in the role, and neither words nor cards reach the log or the disk', async () => {
  const phone = async (name, body) => request(port, 'POST', k(`do/${name}`), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  lm.stream = null; lm.requests.length = 0; lm.reply = { content: 'Boss: Why now?' };
  const { since } = (await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'Let me practise ordering a coffee' }) })).json.tool; lm.requests.length = 0;   // the mark the talk came with
  const talk = [{ them: 'You wanted to see me?', me: 'SECRETWORD I want a raise' }];
  assert.deepEqual((await phone('practice-reply', { about: 'Asking for a raise', role: 'the boss', talk, lang: 'en', since })).json, { reply: 'Why now?' });
  assert.match(JSON.stringify(lm.requests), /SECRETWORD/);
  lm.refuse = true; assert.equal((await phone('practice-reply', { about: 'SECRETWORD', talk, since })).status, 500); lm.refuse = false;
  const broken = await phone('practice-reply', '{"about": SECRETWORD'); assert.equal(broken.status, 400); assert.doesNotMatch(JSON.stringify(broken.json), /SECRETWORD/);
  // a recording: silence is nothing, one that is too long is refused; the page's own screens on the computer are not for the phone
  const sound = (n) => request(port, 'POST', k('do/practice-hear'), { headers: { ...asPhone(port), 'Content-Type': 'application/octet-stream' }, body: Buffer.alloc(n) });
  assert.deepEqual((await sound(32000)).json, { heard: '' }); assert.equal((await sound(32000 * 32)).status, 413);
  assert.equal((await request(port, 'GET', k('pc/cards'), { headers: asPhone(port) })).status, 404);
  assert.equal((await phone('cards-save', { title: 'x', text: 'a = b' })).status, 404);
  // the model is told to stop when the phone goes away
  lm.stream = Array.from({ length: 200 }, () => [{ content: 'word ' }, 20]); lm.aborted = false;
  const leaving = http.request({ port, method: 'POST', path: k('do/practice-reply'), headers: { ...asPhone(port), 'Content-Type': 'application/json' } });
  leaving.on('error', () => {}); leaving.end(JSON.stringify({ about: 'x', talk, since }));
  await new Promise((r) => setTimeout(r, 300)); leaving.destroy();
  for (let i = 0; i < 50 && !lm.aborted; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal(lm.aborted, true); lm.stream = null;
  assert.doesNotMatch(bridgeLog, /SECRETWORD|Why now/);
});

test('when a question fails, the asker gets the reason and the log does not get the question', async () => {
  lm.refuse = true; const seen = bridgeLog.length;
  const r = await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: `${SECRET_QUESTION} about the merger` }) });
  lm.refuse = false;
  assert.equal(r.status, 500);
  assert.match(r.json.error, /^gemma-3-1b could not answer this\. Ask again\./);                // LM Studio's own words (its code, the template of the model) help nobody on the glasses
  await bridgeSays(/error: a question could not be answered[^\n]*\n/, seen);
  assert.doesNotMatch(bridgeLog, /about the merger/);
});

test('questions and replies are not written to the log', () => {
  assert.doesNotMatch(bridgeLog, new RegExp(SECRET_QUESTION));
  assert.doesNotMatch(bridgeLog, /Four\./);
  assert.match(bridgeLog, /typed \d+ chars/);
});

test('while it answers, the bridge connects to nothing outside this computer', async () => {
  // Typed, streamed and spoken questions have been answered above; the screens a person opens come on top.
  assert.equal((await request(port, 'GET', k('health'), { headers: asPhone(port) })).status, 200);
  for (const route of ['', 'health', 'settings', 'pc']) assert.equal((await request(port, 'GET', k(route), { headers: onPc(port) })).status, 200, route);
  const tried = fs.existsSync(internetLog) ? fs.readFileSync(internetLog, 'utf8').trim() : '';
  assert.equal(tried, '', `the bridge tried to reach: ${tried.split('\n').join(', ')}`);
});

test('an LM Studio that requires a token gives a clear message', async () => {
  lm.authRequired = true;
  const r = await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'hi' }) });
  lm.authRequired = false;
  assert.equal(r.status, 500);
  assert.match(r.json.error, /LM Studio asks for an API token, because Require Authentication is switched on in it/);
  assert.match(r.json.error, /Switch that off in LM Studio.*or create a token there \(Manage Tokens\) and paste it in Settings/);
});

test('a folder that cannot be used for the bridge key is told in plain words, not as a program error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-nofolder-test-'));
  try {
    const taken = path.join(dir, 'not-a-folder');
    fs.writeFileSync(taken, 'x');                                        // a file where the data folder should be
    const r = spawnSync(process.execPath, [serverFile], { env: {
      ...cleanEnv, DATA_DIR: taken, SETTINGS_FILE: path.join(dir, 'settings.env'), BRIDGE_TOKEN: '', PORT: '0', HOST: '127.0.0.1',
      LLM_URL: 'http://127.0.0.1:1234/v1', STT_URL: '', STT_CMD: 'x', ALLOW_REMOTE: '',
    }, encoding: 'utf8', timeout: 20000 });
    assert.equal(r.status, 1);
    const out = r.stdout + r.stderr;
    assert.match(out, /Refusing to start: CanUEven cannot use .*not-a-folder as its folder, because a file is in the way\. Move or rename that file/);
    assert.doesNotMatch(out, /at file:\/\//);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('refuses to start when the model server is on the internet', () => {
  const r = spawnSync(process.execPath, [serverFile], { env: { ...cleanEnv, PORT: '0', BRIDGE_TOKEN: KEY, LLM_URL: 'https://api.openai.com/v1', ALLOW_REMOTE: '', STT_URL: '' }, encoding: 'utf8', timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Refusing to start/);
  const s = spawnSync(process.execPath, [serverFile], { env: { ...cleanEnv, PORT: '0', BRIDGE_TOKEN: KEY, LLM_URL: 'http://127.0.0.1:1234/v1', STT_URL: 'https://api.example.com/v1', ALLOW_REMOTE: '' }, encoding: 'utf8', timeout: 20000 });
  assert.equal(s.status, 1);
  assert.match(s.stderr, /STT_URL/);
});

test('started a second time, it asks the copy already running to show its screen; another program on the port is named as such', async () => {
  // Below the running copy looks ten times a second (LOOKS_OFTEN), so the two real times are compared here: a second start waits for more than three looks
  const real = (file, what) => Number(fs.readFileSync(path.join(path.dirname(serverFile), file), 'utf8').match(what)?.[1]);
  assert.ok(real('app/again.mjs', /AGAIN_WAIT_MS = (\d+)/) > 3 * real('server.mjs', /setInterval\(answerSecondStart, (\d+)\)/), 'the running copy has time to answer');
  // A second start asks with a file, and one that is not new is not answered. The file gets the time of the program's own clock: the same
  // with a true clock, and with one that is set for all the checks (faketime), which the time of a file does not follow.
  const sameClock = preload("import fs from 'node:fs'; const write = fs.writeFileSync; fs.writeFileSync = (file, ...rest) => { write(file, ...rest); if (/started-again-\\d+$/.test(String(file))) { try { fs.utimesSync(file, new Date(), new Date()); } catch { /* the running copy has taken it already */ } } };");
  const run = (env, args = []) => new Promise((resolve) => {
    const c = spawn(process.execPath, [...sameClock, ...args, serverFile], { env: { ...cleanEnv, HOST: '127.0.0.1', LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, STT_URL: '', STT_CMD: 'x', LLM_MODEL: '', OPEN_BROWSER: '0', ...env } });
    let out = '';
    c.stdout.on('data', (d) => { out += d; });
    c.stderr.on('data', (d) => { out += d; });
    c.on('close', (code) => resolve({ code, out }));                      // closed: all it said is here
  });
  // Whatever else holds the port is sent nothing at all: above all not the bridge key, which
  // the last version sent to find out whether it was CanUEven.
  const heard = [];
  const silent = net.createServer((sock) => { heard.push('connection'); sock.on('data', (d) => heard.push(String(d))); });
  const answersAll = http.createServer((req, res) => { heard.push(req.url); res.end('<html><title>CanUEven</title></html>'); });
  answersAll.on('connection', () => heard.push('connection'));
  await Promise.all([silent, answersAll].map((s) => new Promise((r) => s.listen(0, '127.0.0.1', r))));
  const otherFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-again-test-'));
  const chosen = (p) => { const SETTINGS_FILE = path.join(otherFolder, `settings-${p}.env`); fs.writeFileSync(SETTINGS_FILE, `PORT=${p}\n`); return { SETTINGS_FILE, PORT: undefined, BRIDGE_TOKEN: KEY }; };
  // three at once, beside the starts below: each looks twenty times for an answer that does not come. Here that takes one second, not four; the running copy looks ten times in it
  const soon = preload('const wait = setTimeout; globalThis.setTimeout = (f, ms, ...args) => wait(f, ms === 200 ? 50 : ms, ...args);');
  const three = Promise.all([
    run(chosen(silent.address().port), soon),
    run(chosen(answersAll.address().port), soon),
    run({ ...chosen(port), DATA_DIR: otherFolder }, soon),     // the same port, a CanUEven in another folder
  ]);
  try {
    const ownRequest = path.join(dataDir, '.local', `started-again-${port}`);      // the running bridge's data folder
    // the same CanUEven again: the running copy is asked, through its data folder, and shows its screen
    const seen = bridgeLog.length;
    const again = await run({ PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '' });
    assert.equal(again.code, 0, again.out);
    assert.match(again.out, /CanUEven is already running/);
    assert.match(again.out, /If its screen does not come back by itself, copy this address/);
    assert.doesNotMatch(again.out, /opens again/, 'the running copy may be in its own window, which opens no browser');
    assert.ok(again.out.includes(`http://localhost:${port}/k/${KEY}/panel`));
    await bridgeSays(/CanUEven was started again/, seen, 'the running copy was asked');
    assert.equal(fs.existsSync(ownRequest), false);
    // a key of the person's own is given as it is, whatever is in it
    assert.ok((await run({ PORT: String(port), BRIDGE_TOKEN: 'made$$up$&key' })).out.includes('/k/made$$up$&key/panel'));
    // with OPEN_BROWSER=0 no browser is promised: only the address
    const noBrowser = await run({ PORT: String(port), BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0' });
    assert.equal(noBrowser.code, 0, noBrowser.out);
    assert.match(noBrowser.out, /CanUEven is already running in another window\. To see its screen, copy this address/);
    assert.doesNotMatch(noBrowser.out, /opens again/);
    assert.ok(noBrowser.out.includes(`http://localhost:${port}/k/${KEY}/panel`));
    // started by the app's window: the window's start screen says another copy is running
    const inWindow = await run({ PORT: String(port), BRIDGE_TOKEN: KEY, APP_WINDOW: '1' });
    assert.equal(inWindow.code, 1);
    assert.match(inWindow.out, /already in use/);
    const [taken, other, elsewhere] = await three;
    for (const r of [taken, other, elsewhere]) {
      assert.equal(r.code, 1, r.out);
      // said plainly, in words the app's window recognises (app/main.cjs)
      assert.match(r.out, /Another program on this computer is using the address CanUEven needs \(port \d+\)/);
      // the likeliest cause, and the file and the line for the other way: Settings cannot be opened here
      assert.match(r.out, /It may be a CanUEven that was started from another folder: close its start window/);
      const at = Number(/\(port (\d+)\)/.exec(r.out)[1]);
      assert.ok(r.out.includes(path.join(otherFolder, `settings-${at}.env`)), r.out);
      assert.match(r.out, new RegExp(`Or keep both: .*change the line that starts with PORT to PORT=${at + 1}, save, and start CanUEven again\\. Then scan the new code on Home`));
      assert.ok(r.out.split('\n').some((l) => /Refusing to start|already in use|needs Node/.test(l)));
      assert.doesNotMatch(r.out, /CanUEven is already running/);
    }
    assert.deepEqual(heard, [], 'nothing reached the other programs');
    assert.deepEqual(fs.readdirSync(path.join(otherFolder, '.local')), [], 'the unanswered request is taken back');
  } finally {
    await three; await Promise.all([silent, answersAll].map((s) => new Promise((r) => s.close(r))));
    fs.rmSync(otherFolder, { recursive: true, force: true });
  }
});

// ---- a start that cannot go on, in one sentence with the file and the line to change --------------------
const startOnce = (env, args = []) => new Promise((resolve) => {
  const c = spawn(process.execPath, [...args, serverFile], { env: { ...cleanEnv, HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: 'http://127.0.0.1:9/v1', STT_URL: '', STT_CMD: 'x', OPEN_BROWSER: '0', ...env }, timeout: 20000 }), got = { stdout: '', stderr: '' };
  for (const s of ['stdout', 'stderr']) c[s].on('data', (d) => { got[s] += d; });
  c.on('close', (status) => resolve({ status, ...got }));
});
test('a PORT that is no port, a HOST that is not here, and a port this computer keeps for itself are told in plain words', async () => {
  const all = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-refused-'));
  const own = () => { const dir = fs.mkdtempSync(path.join(all, 'one-')); return { dir, file: path.join(dir, 'settings.env') }; };       // a folder for each start: some run side by side
  const say = async (settings, env = {}, args = []) => {
    const { dir, file } = own(); fs.writeFileSync(file, settings);
    const r = await startOnce({ DATA_DIR: dir, SETTINGS_FILE: file, PORT: undefined, HOST: undefined, REMOTE_URL: undefined, ...env }, args), said = r.stderr.trim();
    assert.equal(r.status, 1, r.stdout + said); assert.match(said, /^Refusing to start: /); assert.equal(said.split('\n').length, 1, said); assert.ok(said.includes(file), said);
    return said;
  };
  // a stand-in for the refusal: what Windows answers for a number it keeps
  const kept = preload("import net from 'node:net'; net.Server.prototype.listen = function () { process.nextTick(() => this.emit('error', Object.assign(new Error('listen EACCES: permission denied 0.0.0.0:8787'), { code: 'EACCES' }))); return this; };");
  const onWindows = preload("Object.defineProperty(process, 'platform', { value: 'win32' });");
  try {
    await Promise.all(['abc', '99999', '8787.5', '-1'].map(async (wrong) => assert.match(await say(`PORT=${wrong}\n`), new RegExp(`PORT is "${wrong}", and it has to be a number from 1 to 65535\\. Correct the line that starts with PORT in `))));
    // Windows, where no settings file is there yet: Notepad would make it .env.txt
    const none = own();
    const [host, port, both, { stderr }] = await Promise.all([say('PORT=0\nHOST=192.0.2.7\n'), say('', {}, kept), say('PORT=18787\nREMOTE_URL=https://glasses.example.com\n', {}, kept),
      startOnce({ DATA_DIR: none.dir, SETTINGS_FILE: none.file, PORT: undefined }, [...kept, ...onWindows])]);
    assert.match(host, /HOST is "192\.0\.2\.7", and that is not an address of this computer now\. Correct the line that starts with HOST in /);
    assert.match(port, /does not let CanUEven use its address \(port 8787\)\..*add the line PORT=18787, save, and start CanUEven again\. Then scan the new code/);
    assert.match(both, /change the line that starts with PORT to PORT=28787,.*REMOTE_URL\) has to lead to the new number too/);
    assert.match(stderr, /make the text file .* with the line PORT=18787 in it \(in Notepad, choose "All files" when you save it, or its name gets \.txt at the end\), save, and start/);
    // typed before the start, or set on this computer: the settings file is not where to look
    const outside = async (env, args) => { const { dir, file } = own(); fs.writeFileSync(file, 'PORT=8787\n'); const r = await startOnce({ DATA_DIR: dir, SETTINGS_FILE: file, ...env }, args); assert.equal(r.status, 1, r.stdout + r.stderr); assert.ok(!r.stderr.includes(file), r.stderr); return r.stderr; };
    const [word, address, taken] = await Promise.all([outside({ PORT: 'abc' }), outside({ PORT: '0', HOST: '192.0.2.7' }), outside({ PORT: '18000' }, kept)]);
    assert.match(word, /PORT is "abc", .*from an environment variable of this computer, with the name PORT\. Remove that variable, then start/);
    assert.match(address, /HOST is "192\.0\.2\.7", .*with the name HOST\. Remove that variable, then start/);
    assert.match(taken, /change the environment variable PORT of this computer to 18787, and start CanUEven again\. Then scan/);
  } finally { fs.rmSync(all, { recursive: true, force: true }); }
});

test('a damaged key file gives a new key; a second start gives the address of the copy that runs, and never saves a key of its own', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-damaged-key-')), file = path.join(dir, '.bridge-token'), p = await freePort();
  const env = { ...cleanEnv, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), BRIDGE_TOKEN: '', PORT: String(p), HOST: '127.0.0.1', LLM_URL: 'http://127.0.0.1:9/v1', STT_URL: '', STT_CMD: 'x', OPEN_BROWSER: '0' };
  fs.writeFileSync(file, Buffer.alloc(33));
  let out = '';
  const running = spawn(process.execPath, [...LOOKS_OFTEN, serverFile], { env });
  for (const s of [running.stdout, running.stderr]) s.on('data', (d) => { out += d; });
  const again = (args = []) => new Promise((resolve) => {
    const c = spawn(process.execPath, [...args, serverFile], { env });
    let said = '';
    for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { said += d; });
    c.on('close', (code) => resolve({ code, said }));
  });
  try {
    for (let i = 0; i < 200 && !/App screen: .*\n/.test(out); i++) await new Promise((r) => setTimeout(r, 100));
    const key = fs.readFileSync(file, 'utf8').trim();
    assert.match(key, /^[\w-]{32}$/); assert.ok(out.includes(`http://localhost:${p}/k/${key}/panel`), out);
    assert.match(out, /was damaged, so there is a new key\. If a phone was connected before, scan the new code on Home\./);
    fs.rmSync(file);
    const gone = await again();
    assert.equal(gone.code, 1, gone.said); assert.match(gone.said, /already running, and the file with its key \(\.bridge-token\) is gone\. For a new key, close CanUEven/);
    assert.equal(fs.existsSync(file), false, 'only a copy that runs saves a key'); assert.doesNotMatch(gone.said, /\/k\//);
    // it looked before the running copy had saved its key: its first look finds none, the next one does
    fs.writeFileSync(file, key + '\n');
    const tooEarly = "import fs from 'node:fs'; const read = fs.readFileSync; let looked = false; fs.readFileSync = (file, ...rest) => { if (!looked && String(file).endsWith('.bridge-token')) { looked = true; throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' }); } return read(file, ...rest); };";
    const { code, said } = await again(['--import', `data:text/javascript,${encodeURIComponent(tooEarly)}`]);
    assert.equal(code, 0, said); assert.ok(said.includes(`/k/${key}/panel`), said);
  } finally {
    const ended = new Promise((r) => running.once('exit', r)); running.kill(); await ended;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a key file that cannot be opened stops the start with a plain sentence, and the key in it stays', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-held-key-')), file = path.join(dir, '.bridge-token'), key = 'made-up-key-of-the-phone-1234567';
  const env = { ...cleanEnv, DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'settings.env'), BRIDGE_TOKEN: '', PORT: String(await freePort()), HOST: '127.0.0.1', LLM_URL: 'http://127.0.0.1:9/v1', STT_URL: '', STT_CMD: 'x', OPEN_BROWSER: '0' };
  fs.writeFileSync(file, `${key}\n`);
  const hold = "import fs from 'node:fs'; const read = fs.readFileSync; fs.readFileSync = (file, ...rest) => { if (String(file).endsWith('.bridge-token')) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); return read(file, ...rest); };"
    + "let waited = 0; Atomics.wait = (a, at, is, ms) => { waited += ms; return 'timed-out'; }; process.on('exit', () => console.log('WAITED ' + waited));";   // a wait is counted, not sat out
  try {
    const c = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(hold)}`, serverFile], { env }); let said = '';
    for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { said += d; if (/App screen:/.test(said)) c.kill(); });
    const code = await new Promise((r) => { c.on('close', r); });
    assert.equal(fs.readFileSync(file, 'utf8'), `${key}\n`, 'every phone that was connected still is');
    assert.equal(code, 1, said); assert.match(said, /Refusing to start: The file with the key to CanUEven cannot be opened: .*Close other programs that use it, then start CanUEven again\./); assert.ok(!said.includes(key));
    assert.match(said, /WAITED 5000\b/, 'a program that holds it for a moment stops nothing');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a request to show the screen that a stopped second start left behind is cleared without opening anything', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-left-request-'));
  const p2 = await freePort();
  const left = path.join(dataDir, '.local', `started-again-${p2}`);
  fs.mkdirSync(path.dirname(left), { recursive: true });
  fs.writeFileSync(left, 'show\n');
  const old = new Date(Date.now() - 60_000);
  fs.utimesSync(left, old, old);
  let out = '';
  const b2 = spawn(process.execPath, [serverFile], { env: { ...cleanEnv, DATA_DIR: dataDir, PORT: String(p2), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, STT_URL: '', STT_CMD: 'x', LLM_MODEL: '' } });
  b2.stdout.on('data', (d) => { out += d; });
  b2.stderr.on('data', (d) => { out += d; });
  try {
    for (let i = 0; i < 100 && fs.existsSync(left); i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(fs.existsSync(left), false, 'cleared once the bridge listens');
    assert.doesNotMatch(out, /started again/, out);
  } finally { b2.kill(); fs.rmSync(dataDir, { recursive: true, force: true }); }
});

test('started again after a new version was installed, by an update or by unpacking the ZIP over it: it says to close the running copy only when that is still the old version', async () => {
  const run = async (more) => {
    const c = spawn(process.execPath, [serverFile], { env: {
      ...cleanEnv, HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`,
      STT_URL: '', STT_CMD: 'x', LLM_MODEL: '', OPEN_BROWSER: '0', CANUEVEN_UPDATED: '1', ...more,
    } });
    let out = '';
    for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; });
    return { code: await new Promise((resolve) => c.on('close', resolve)), out };
  };
  // the start file was opened twice at once: the other start runs the new version already
  for (const CANUEVEN_UPDATED of ['1', '']) {
    const same = await run({ PORT: String(port), CANUEVEN_UPDATED });
    assert.equal(same.code, 0, same.out);
    assert.match(same.out, /CanUEven is already running/);
    assert.doesNotMatch(same.out, /still the old one/);
  }

  // a stand-in for the version before: it takes the note, and says its version
  let answer = '{"version":"0.0.1"}';
  const old = http.createServer((req, res) => res.end(req.url === `/k/${KEY}/update` ? answer : ''));
  await new Promise((r) => old.listen(0, '127.0.0.1', r));
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-old-copy-')), note = path.join(folder, '.local', `started-again-${old.address().port}`);
  const asked = [], takes = setInterval(() => { try { const what = fs.readFileSync(note, 'utf8').trim(); if (what) { asked.push(what); fs.rmSync(note); } } catch { /* no note now */ } }, 100);
  try {
    for (const CANUEVEN_UPDATED of ['1', '']) {
      asked.length = 0;
      const { code, out } = await run({ PORT: String(old.address().port), DATA_DIR: folder, CANUEVEN_UPDATED, OPEN_BROWSER: '' });
      assert.equal(code, 1, out);
      assert.deepEqual(asked, ['here'], 'the old copy is not asked for its page: that would stand in front of the words, and look as if all were well');
      assert.match(out, /The new version is installed, but the copy that is running is still the old one\. Close CanUEven \(its start window too\), then start it again\./);
      assert.doesNotMatch(out, /To see its screen/);
    }
    // no version in the answer, and no update at this start: nothing is known, so nothing is claimed
    answer = ''; asked.length = 0;
    const { code, out } = await run({ PORT: String(old.address().port), DATA_DIR: folder, CANUEVEN_UPDATED: '', OPEN_BROWSER: '' });
    assert.equal(code, 0, out);
    assert.deepEqual(asked, ['here', 'show']);
    assert.match(out, /CanUEven is already running/);
  } finally {
    clearInterval(takes);
    await new Promise((r) => { old.close(r); old.closeAllConnections(); });
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test('says so plainly when LM Studio is not running', async () => {
  const deadPort = await freePort(), p2 = await freePort(), home = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-lmhome-'));
  const bin = path.join(home, '.lmstudio', 'bin'); fs.mkdirSync(bin, { recursive: true }); fs.writeFileSync(path.join(bin, process.platform === 'win32' ? 'lms.exe' : 'lms'), '');      // it is installed and was opened, only not running
  const b2 = spawn(process.execPath, [serverFile], { env: { ...cleanEnv, HOME: home, USERPROFILE: home, PORT: String(p2), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${deadPort}/v1`, STT_URL: '', STT_CMD: 'x', LLM_MODEL: '' } });
  try {
    let r;
    for (let i = 0; i < 100; i++) {
      try { r = await request(p2, 'POST', k('ask-text'), { headers: { ...asPhone(p2), 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'hi' }) }); break; } catch { await new Promise((res) => setTimeout(res, 100)); }
    }
    assert.equal(r.status, 500);
    assert.match(r.json.error, /LM Studio's server isn't answering on the computer/);
    const h = (await request(p2, 'GET', k('health'), { headers: onPc(p2) })).json;
    assert.equal(h.llm.code, 'unreachable');                             // shows the Start LM Studio's server button
  } finally { b2.kill(); fs.rmSync(home, { recursive: true, force: true }); }
});

test("why LM Studio's server could not be started is kept for this PC's screen, not for the phone", async () => {
  const deadPort = await freePort(), p2 = await freePort();
  // an empty home and PATH: no LM Studio here, and a developer's own lms is never run, nor LM Studio opened
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'g2-no-lms-'));
  const b2 = spawn(process.execPath, [serverFile], { env: { ...cleanEnv, PATH: empty, HOME: empty, USERPROFILE: empty, LM_STUDIO_WINDOW: '0', PORT: String(p2), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, LLM_URL: `http://127.0.0.1:${deadPort}/v1`, STT_URL: '', STT_CMD: 'x', LLM_MODEL: '' } });
  try {
    for (let i = 0; i < 100; i++) {
      try { if ((await request(p2, 'GET', k('health'), { headers: onPc(p2) })).status === 200) break; } catch { /* not up yet */ }
      await new Promise((res) => setTimeout(res, 100));
    }
    assert.equal((await request(p2, 'GET', k('lmstudio'), { headers: onPc(p2) })).json.startWhy, '');
    const started = (await request(p2, 'POST', k('start-lm-studio'), { headers: onPc(p2) })).json;
    assert.equal(started.running, false);
    assert.match(started.why, /LM Studio is not on this computer yet|has not been opened yet/);                // the second where a real one is in /Applications
    // the next look still says why, so the screen does not fall back to asking whether it is running
    assert.equal((await request(p2, 'GET', k('lmstudio'), { headers: onPc(p2) })).json.startWhy, started.why);
    // the reason can quote LM Studio's own program: it stays off the status the phone reads
    const health = (await request(p2, 'GET', k('health'), { headers: asPhone(p2) })).json;
    assert.ok(!JSON.stringify(health).includes(started.why));
    assert.equal((await request(p2, 'GET', k('lmstudio'), { headers: asPhone(p2) })).status, 404);
    // the server comes on (Home then only asks for the status), and goes off again: the old reason does not come back
    const up = http.createServer((q, s) => { s.setHeader('Content-Type', 'application/json'); s.end(JSON.stringify({ object: 'list', data: [{ id: 'm', type: 'llm', state: 'loaded' }] })); });
    await new Promise((res) => up.listen(deadPort, '127.0.0.1', res));
    try { assert.equal((await request(p2, 'GET', k('health'), { headers: onPc(p2) })).json.llm.ok, true); } finally { up.closeAllConnections(); await new Promise((res) => up.close(res)); }
    assert.equal((await request(p2, 'GET', k('lmstudio'), { headers: onPc(p2) })).json.startWhy, '');
  } finally { b2.kill(); fs.rmSync(empty, { recursive: true, force: true }); }
});

test('REMOTE_URL: an encrypted address for use away from the Wi-Fi is offered first; an unencrypted one is refused', async () => {
  const bad = spawnSync(process.execPath, [serverFile], { env: { ...cleanEnv, PORT: '0', BRIDGE_TOKEN: KEY, REMOTE_URL: 'http://glasses.example.com', STT_URL: '' }, encoding: 'utf8', timeout: 20000 });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /REMOTE_URL.*https/s);

  const p3 = await freePort();
  const b3 = spawn(process.execPath, [serverFile], { env: { ...cleanEnv, PORT: String(p3), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, REMOTE_URL: 'https://glasses.tail1234.ts.net/', LLM_URL: `http://127.0.0.1:${fake.address().port}/v1`, STT_URL: '', STT_CMD: 'x', LLM_MODEL: '' } });
  try {
    let info;
    for (let i = 0; i < 100; i++) {
      try { info = await request(p3, 'GET', k('pc'), { headers: onPc(p3) }); break; } catch { await new Promise((res) => setTimeout(res, 100)); }
    }
    assert.equal(info.json.targets[0].kind, 'remote');
    assert.match(info.json.targets[0].label, /glasses\.tail1234\.ts\.net/);
    assert.equal(info.json.localOnly, true, 'the encrypted address is still offered when the bridge listens to this computer only');
    assert.equal(info.json.targets.length, 1);
    // the phone arrives through the encrypted address: allowed with the key, nothing without
    const viaRemote = { Host: 'glasses.tail1234.ts.net', 'X-Forwarded-For': '100.101.102.103' };
    assert.equal((await request(p3, 'GET', k('health'), { headers: viaRemote })).status, 200);
    assert.equal((await request(p3, 'GET', '/', { headers: viaRemote })).status, 404);
    assert.equal((await request(p3, 'GET', k('pc'), { headers: viaRemote })).status, 404);
    assert.equal((await request(p3, 'GET', k('health'), { headers: { Host: 'other.tail1234.ts.net' } })).status, 421);
  } finally { b3.kill(); }
});

test('a file that was half written when CanUEven stopped is gone at the next start', async () => {
  const half = ['kept/connectors.json.123.new', 'kept/cards/aaaaaaaaaaaa.json.part', 'kept/my-words.txt.new', 'apps/bbbbbbbbbbbb.html.tmp'], all = [...half, 'kept/my-words.txt'];
  const b = await ownBridge('x', (temp) => { for (const f of all) { const at = path.join(temp, '..', '..', f); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, 'x'); } });
  try { assert.deepEqual(all.filter((f) => fs.existsSync(path.join(b.dir, f))), ['kept/my-words.txt']); } finally { await b.done(); }
});
test('a typed text over 4,000 characters is refused with a sentence that says so, never cut without a word', async () => {
  for (const [text, said] of [['a'.repeat(4001), /up to 4,000 characters are read at once/], ['长'.repeat(4001), /一次最多 4000 个字/]]) {
    const r = await request(port, 'POST', k('ask-text'), { headers: { ...asPhone(port), 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
    assert.equal(r.status, 400); assert.match(r.json.error, said);
  }
});
