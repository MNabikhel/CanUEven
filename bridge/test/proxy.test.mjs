// The computer's proxy (proxy.mjs): used for updates, the speech model and cloud services, and for nothing else.
// Checked with a stand-in proxy and a certificate made for this check; never tried on a company network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import './fixtures/stays-open.mjs';
import { netFetch, proxyFor, readAddress, isNear, fromWindows, fromMac, proxyWords, following } from '../proxy.mjs';
import { openAiCompatible, anthropic } from '../providers.mjs';
import { checkForUpdate } from '../update.mjs';

const NAMES = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'NODE_USE_ENV_PROXY'].flatMap((n) => [n, n.toLowerCase()]);
function env(t, settings) {
  const before = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));
  for (const n of NAMES) delete process.env[n];
  Object.assign(process.env, settings);
  t.after(() => { for (const n of NAMES) { if (before[n] === undefined) delete process.env[n]; else process.env[n] = before[n]; } });
}

let tlsPair = null, own = null;
try {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-proxy-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=service.example', '-addext', 'subjectAltName=DNS:service.example,DNS:other.example,DNS:api.openai.com,DNS:api.anthropic.com,DNS:raw.githubusercontent.com', '-keyout', path.join(dir, 'k'), '-out', path.join(dir, 'c')], { stdio: 'ignore' });
  tlsPair = { key: fs.readFileSync(path.join(dir, 'k')), cert: fs.readFileSync(path.join(dir, 'c')) };
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=proxy', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', path.join(dir, 'pk'), '-out', path.join(dir, 'pc')], { stdio: 'ignore' });
  own = { key: fs.readFileSync(path.join(dir, 'pk')), cert: fs.readFileSync(path.join(dir, 'pc')) };
  fs.rmSync(dir, { recursive: true, force: true });
} catch { /* no openssl: the checks that need a certificate are skipped */ }
const skip = tlsPair ? false : 'openssl is not here';

const listen = (server) => new Promise((done) => server.listen(0, '127.0.0.1', () => done(server.address().port)));
/** A stand-in proxy. how: a status it answers with, 'slow', 'cut', or nothing: it passes on to the stand-in service. */
async function standIn(t, how, serve = (req, res) => res.end('ok')) {
  const asked = [], sockets = new Set();
  const service = https.createServer(tlsPair ?? {}, serve), servicePort = await listen(service);
  const proxy = http.createServer((req, res) => { asked.push(`plain ${req.url}`); res.writeHead(500); res.end(); });
  proxy.on('connection', (s) => { sockets.add(s); s.on('error', () => {}); });
  proxy.on('connect', (req, client, head) => {
    asked.push(req.url);
    asked.auth = req.headers['proxy-authorization'];
    if (how === 'slow') return;
    if (typeof how === 'number') return client.end(`HTTP/1.1 ${how} No\r\nProxy-Authenticate: Basic\r\nContent-Length: 0\r\n\r\n`);
    const out = net.connect(servicePort, '127.0.0.1', () => { client.write('HTTP/1.1 200 OK\r\n\r\n'); out.write(head); client.pipe(out); out.pipe(client); });
    sockets.add(out); out.on('error', () => client.destroy()); client.on('error', () => out.destroy());
  });
  const port = await listen(proxy);
  t.after(() => { for (const s of sockets) s.destroy(); proxy.close(); service.closeAllConnections(); service.close(); });
  return { asked, url: `http://someone:pass-word@127.0.0.1:${port}`, seams: { env: { HTTPS_PROXY: `http://someone:pass-word@127.0.0.1:${port}` }, ca: tlsPair?.cert } };
}
const clean = (e) => { for (let x = e; x; x = x.cause) assert.doesNotMatch(`${x.message} ${x.stack}`, /pass-word|someone|127\.0\.0\.1:\d/); return true; };

test('this computer, the home network and LM Studio never go through a proxy', async () => {
  const set = { env: { HTTPS_PROXY: 'http://proxy.invalid:1', HTTP_PROXY: 'http://proxy.invalid:1', ALL_PROXY: 'http://proxy.invalid:1' }, platform: 'linux' };
  for (const host of ['localhost', '127.0.0.1', '[::1]', '10.0.0.5', '192.168.1.20', '172.20.0.1', '100.100.1.1', 'nas', 'printer.local', 'box.lan', 'x.home.arpa', '[fe80::1]', '[fd00::5]']) assert.equal(await proxyFor(`https://${host}/x`, set), null, host);
  assert.equal(await proxyFor('http://api.openai.com/v1', set), null, 'an http address does not go through it');
  assert.equal(isNear('huggingface.co'), false);
  assert.equal((await proxyFor('https://huggingface.co/x', set)).port, 1);
  assert.equal(await proxyFor('https://huggingface.co/x', { env: { HTTPS_PROXY: 'http://proxy.invalid:1', NO_PROXY: '.co' }, platform: 'linux' }), null);
  // these, and nothing else, ask for it (copilot.mjs hands it to GitHub's program)
  const uses = fs.readdirSync(new URL('..', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.mjs') && !/node_modules|^test/.test(f) && /from '\.\.?\/proxy\.mjs'/.test(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')));
  // (assistant/sight.mjs makes no request: it only hears what became of the one after a tap)
  assert.deepEqual(uses.map((f) => f.replaceAll('\\', '/')).sort(), ['assistant/sight.mjs', 'copilot.mjs', 'lib.mjs', 'providers.mjs', 'speech-get.mjs', 'update.mjs']);
});

test('the settings of Windows and macOS are read; a script and SOCKS are not run', async () => {
  const win = (enable, server, extra = '') => `\r\nHKEY_CURRENT_USER\\...\\Internet Settings\r\n    ProxyEnable    REG_DWORD    ${enable}\r\n    ProxyServer    REG_SZ    ${server}\r\n    ProxyOverride    REG_SZ    *.corp.example;<local>\r\n${extra}`;
  assert.deepEqual(fromWindows(win('0x1', 'proxy.example:8080')), { address: 'proxy.example:8080', except: ['*.corp.example', '<local>'] });
  assert.equal(fromWindows(win('0x1', 'http=a:1;https=b:2')).address, 'b:2');
  assert.equal(fromWindows(win('0x0', 'a:1')), null);
  assert.deepEqual(fromWindows(win('0x0', 'a:1', '    AutoConfigURL    REG_SZ    http://wpad.example/p.pac\r\n')), { unsupported: 'script' });
  const mac = '<dictionary> {\n  ExceptionsList : <array> {\n    0 : *.local\n    1 : internal.example\n  }\n  HTTPSEnable : 1\n  HTTPSPort : 3128\n  HTTPSProxy : proxy.example\n}\n';
  assert.deepEqual(fromMac(mac), { address: 'proxy.example:3128', except: ['*.local', 'internal.example'] });
  assert.deepEqual(fromMac('  ProxyAutoConfigEnable : 1\n'), { unsupported: 'script' });
  const ask = async () => mac;
  assert.equal((await proxyFor('https://huggingface.co', { env: {}, platform: 'darwin', ask })).host, 'proxy.example');
  assert.equal(await proxyFor('https://a.internal.example', { env: {}, platform: 'darwin', ask }), null);
  assert.equal((await proxyFor('https://huggingface.co', { env: { HTTPS_PROXY: 'http://own:2' }, platform: 'darwin', ask })).host, 'own', 'the variables first');
});

test('through it: CONNECT only, the certificate is the service’s and is checked, gzip is unpacked, a redirect goes on', { skip }, async (t) => {
  const p = await standIn(t, null, (req, res) => {
    if (req.url === '/go') { res.writeHead(302, { location: 'https://other.example/there' }); return res.end(); }
    let body = ''; req.on('data', (d) => { body += d; });
    req.on('end', () => { res.writeHead(200, { 'content-encoding': 'gzip' }); res.end(zlib.gzipSync(JSON.stringify({ url: req.url, host: req.headers.host, auth: req.headers.authorization ?? null, proxy: req.headers['proxy-authorization'] ?? null, body }))); });
  });
  const r = await netFetch('https://service.example/secret?q=1', { method: 'POST', headers: { Authorization: 'Bearer made-up' }, body: 'a question' }, p.seams);
  assert.deepEqual(await r.json(), { url: '/secret?q=1', host: 'service.example', auth: 'Bearer made-up', proxy: null, body: 'a question' });
  assert.deepEqual(p.asked.slice(), ['service.example:443']);
  const on = await (await netFetch('https://service.example/go', { headers: { Authorization: 'Bearer made-up' } }, p.seams)).json();
  assert.deepEqual([on.host, on.auth], ['other.example', null], 'the key does not go on to another address');
  // a certificate that is not trusted (a proxy that opens the encryption): refused
  await assert.rejects(netFetch('https://service.example/x', undefined, { env: p.seams.env }), (e) => clean(e) && /SELF_SIGNED|CERT|VERIFY/.test(e.cause.code) && !e.proxyKind);
  await assert.rejects(netFetch('https://wrong.example/x', undefined, p.seams), (e) => /ALTNAME/.test(e.cause.code));
});

test('through it, what became of one request is told: whether it went, and whether the service itself replied', { skip }, async (t) => {
  const p = await standIn(t, null, (req, res) => {
    if (req.url === '/drop') { req.on('data', () => req.socket.destroy()); return; }
    req.resume();
    req.on('end', () => { res.writeHead(req.url === '/page' ? 502 : 429, { 'content-type': req.url === '/page' ? 'text/html' : 'application/json' }); res.end('{}'); });
  });
  const after = async (address, seams = p.seams) => {
    const seen = {};
    await following.run(seen, () => netFetch(address, { method: 'POST', body: 'a question' }, seams)).then((r) => r.text(), () => {});
    return seen;
  };
  assert.deepEqual(await after('https://service.example/data'), { gone: true, status: 429, theirs: true });
  assert.deepEqual(await after('https://service.example/page'), { gone: true, status: 502 });
  assert.deepEqual(await after('https://service.example/drop'), { gone: true });
  const refused = await standIn(t, 403);
  assert.deepEqual(await after('https://service.example/data', refused.seams), {});
});

test('403 and 407 are final, a dead or slow proxy is said, and none is named', { skip }, async (t) => {
  for (const status of [403, 407, 502]) {
    const p = await standIn(t, status);
    await assert.rejects(netFetch('https://service.example/x', undefined, p.seams), (e) => clean(e) && e.proxyKind === 'refused');
    assert.equal(p.asked.length, 1);
  }
  await assert.rejects(netFetch('https://service.example/x', undefined, { env: { HTTPS_PROXY: 'http://someone:pass-word@127.0.0.1:1' } }), (e) => clean(e) && e.proxyKind === 'dead');
  const slow = await standIn(t, 'slow');
  await assert.rejects(netFetch('https://service.example/x', { signal: AbortSignal.timeout(200) }, slow.seams), { name: 'TimeoutError' });
});

test('a download cut off in the middle is an error, not a short file', { skip }, async (t) => {
  const p = await standIn(t, null, (req, res) => { res.writeHead(200, { 'content-length': '1000' }); res.write('half'); setTimeout(() => res.destroy(), 50); });
  const r = await netFetch('https://service.example/model', undefined, p.seams);
  await assert.rejects(r.arrayBuffer());
});

test('the cloud services and the update say what the proxy did, once, and never go around it', { skip }, async (t) => {
  const p = await standIn(t, 403);
  env(t, { HTTPS_PROXY: p.url });
  // nothing may leave but by the proxy: a request made directly is written down here and fails, as on a network that only has the proxy
  const direct = [], real = globalThis.fetch;
  globalThis.fetch = (to) => { direct.push(String(to)); return Promise.reject(new TypeError('fetch failed')); };
  t.after(() => { globalThis.fetch = real; });
  const openai = (await openAiCompatible({ name: 'OpenAI', cloud: true, url: 'https://api.openai.com/v1', apiKey: 'sk-test', wanted: 'gpt-x', maxTokens: 100 }).look()).problem;
  assert.equal(openai, proxyWords('refused', 'OpenAI'));
  const before = p.asked.length;
  await assert.rejects(anthropic({ wanted: '', maxTokens: 100, apiKey: 'sk-ant-test', checkMs: 2000 }).choices(), { message: proxyWords('refused', 'Anthropic') });
  assert.equal(p.asked.length - before, 1, 'the library does not try a refusal again');
  const asked = p.asked.length;
  await assert.rejects(anthropic({ wanted: 'claude-sonnet-5', maxTokens: 100, apiKey: 'sk-ant-test', checkMs: 2000 }).ask({ system: '', history: [{ role: 'user', content: 'hi' }] }), { message: proxyWords('refused', 'Anthropic') });
  assert.equal(p.asked.length - asked, 1, 'one question, one try');
  await assert.rejects(checkForUpdate({ current: '0.5.0' }), { message: proxyWords('refused', 'GitHub') });
  assert.ok(p.asked.every((a) => !a.startsWith('plain')));
  assert.deepEqual(direct, [], 'no request went around the proxy');
});

test('LM Studio is asked directly while a proxy is set', async (t) => {
  const lm = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ data: [{ id: 'local-model' }] })); });
  const port = await listen(lm);
  t.after(() => lm.close());
  env(t, { HTTPS_PROXY: 'http://127.0.0.1:1', HTTP_PROXY: 'http://127.0.0.1:1', ALL_PROXY: 'http://127.0.0.1:1' });
  const got = await openAiCompatible({ name: 'LM Studio', cloud: false, url: `http://127.0.0.1:${port}/v1`, wanted: '', maxTokens: 100 }).look();
  assert.doesNotMatch(String(got.problem ?? ''), /proxy/);
});

test('an https proxy is checked by its own name, not by the name of the service behind it', { skip }, async (t) => {
  for (const [pair, right] of [[own, true], [tlsPair, false]]) {
    const asked = [];
    const proxy = https.createServer(pair);
    proxy.on('connect', (req, client) => { asked.push(req.headers['proxy-authorization']); client.end('HTTP/1.1 403 No\r\n\r\n'); });
    proxy.on('tlsClientError', () => {});
    const port = await listen(proxy);
    t.after(() => proxy.close());
    await assert.rejects(netFetch('https://service.example/x', undefined, { env: { HTTPS_PROXY: `https://someone:pass-word@127.0.0.1:${port}` }, ca: [tlsPair.cert, own.cert] }), (e) => e.proxyKind === (right ? 'refused' : 'dead'));
    assert.equal(asked.length, right ? 1 : 0, 'the password goes to no one who cannot prove who they are');
  }
});

test('a setting that cannot be read sends nothing, and a program that cannot be started breaks nothing', async (t) => {
  for (const HTTPS_PROXY of ['http://someone:pa#ss@proxy.invalid:8080', 'http://someone:pa%ss@proxy.invalid:8080', 'proxy.invalid:99999', 'http://someone:12#x@proxy.invalid:8080', 'someone:12?x@proxy.invalid:8080', 'http://someone:12/x@proxy.invalid:8080', 'http://someone:12#x']) {
    assert.equal(readAddress(HTTPS_PROXY), null, `nothing of it is taken for a computer's name: ${HTTPS_PROXY}`);
    await assert.rejects(netFetch('https://service.example/x', undefined, { env: { HTTPS_PROXY } }), (e) => e.proxyKind === 'unread' && !/pa.ss|invalid/.test(`${e.message} ${e.cause.message}`), HTTPS_PROXY);
  }
  assert.deepEqual(await proxyFor('https://service.example', { env: { ALL_PROXY: 'socks5h://proxy.invalid:1' } }), { unsupported: 'socks' });
  const before = process.env.SystemRoot;
  process.env.SystemRoot = new URL(import.meta.url).pathname;
  t.after(() => { if (before === undefined) delete process.env.SystemRoot; else process.env.SystemRoot = before; });
  assert.equal(await proxyFor('https://service.example', { env: {}, platform: 'win32' }), null);
  for (const host of ['fritz.box', 'nas.fritz.box', 'pc.tail1.ts.net']) assert.ok(isNear(host), host);
});

test('an empty address in the settings is no proxy, not the next line', () => {
  const out = '    ProxyEnable    REG_DWORD    0x1\r\n    ProxyServer    REG_SZ    \r\n    ProxyOverride    REG_SZ    <local>\r\n';
  assert.equal(fromWindows(out), null);
  assert.equal(fromMac('  HTTPSEnable : 1\n  HTTPSProxy : \n  HTTPSPort : 8080\n'), null);
});

test('a download that stops sending ends; a slow one that still sends does not', { skip }, async (t) => {
  const p = await standIn(t, null, (req, res) => {
    res.writeHead(200);
    res.write('a');
    if (req.url === '/stalls') return;
    let n = 0;
    const each = setInterval(() => { res.write('a'); if (++n === 8) { clearInterval(each); res.end(); } }, 100);
  });
  const seams = { ...p.seams, idle: 500 };
  await assert.rejects((await netFetch('https://service.example/stalls', undefined, seams)).arrayBuffer());
  assert.equal(await (await netFetch('https://service.example/slow', undefined, seams)).text(), 'aaaaaaaaa');
});

test('a body given up early, or cut short, ends nothing but itself', { skip }, async (t) => {
  const p = await standIn(t, null, (req, res) => {
    if (req.url === '/cut') { res.writeHead(200); res.write('half'); return void setTimeout(() => res.socket.destroy(), 30); }
    const packed = req.url === '/packed';
    res.writeHead(200, packed ? { 'content-encoding': 'gzip' } : {});
    res.end(packed ? zlib.gzipSync('a'.repeat(3e6)) : 'a'.repeat(3e6));
  });
  for (const at of ['/plain', '/packed']) {
    await (await netFetch(`https://service.example${at}`, undefined, p.seams)).body.cancel();           // at once
    const reader = (await netFetch(`https://service.example${at}`, undefined, p.seams)).body.getReader();
    await reader.read();
    await reader.cancel();                                                                                // in the middle
    assert.equal((await (await netFetch(`https://service.example${at}`, undefined, p.seams)).text()).length, 3e6);
  }
  await assert.rejects((await netFetch('https://service.example/cut', undefined, p.seams)).text());
  await new Promise((done) => setTimeout(done, 200));                                                     // anything thrown late shows now
});
