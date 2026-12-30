// Why a speech model does not arrive, said exactly, and the certificates it is fetched with. Real HTTPS servers on this
// computer with a made-up authority stand in for huggingface.co and the server it hands the files on to
// (fixtures/network.mjs). Never tried in a real company network, or with the certificates a Mac or Windows really keeps.
import './fixtures/no-proxy.mjs';
import './fixtures/network.mjs';
import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { authority } from './fixtures/authority.mjs';
import { freePort } from './fixtures/port.mjs';
import { speechFetch } from '../speech-get.mjs';
import { netFetch } from '../proxy.mjs';
import { speechModelProblem, isRefusal } from '../lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), HUB = 'huggingface.co', CDN = 'us.aws.cdn.hf.co', BLOCK = 'block.example', KEY = 'made-up-key-0123456789';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'canueven-get-')), at = (name) => path.join(tmp, name);
const company = authority(tmp), other = company && authority(tmp, 'Another authority');
const skip = company ? false : 'openssl is not here';
const servers = [], children = [];
after(() => { for (const c of children) c.kill(); for (const s of servers) { s.closeAllConnections?.(); s.close(); } fs.rmSync(tmp, { recursive: true, force: true }); });
const listen = (server) => { servers.push(server); return new Promise((done) => { server.listen(0, '127.0.0.1', () => done(server.address().port)); }); };
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** huggingface.co and the server it hands the large files on to, with a query as the real ones have. way.now: what the second does. */
const way = { now: 'sends', blocked: '', block: 200 };
const answer = (req, res) => {
  if (req.headers.host === BLOCK) { res.writeHead(way.block, { 'content-type': 'text/html' }); return res.end('<!doctype html><html>Not allowed</html>'); }
  if (req.headers.host === way.blocked) { res.writeHead(302, { location: `https://${BLOCK}/?user=somebody` }); return res.end(); }
  if (req.headers.host === HUB && /\.onnx$/.test(req.url)) { res.writeHead(302, { location: `https://${CDN}/xet/file?Signature=secret` }); return res.end(); }
  if (req.headers.host === CDN && way.now === 'refuses') { res.writeHead(403, { 'content-type': 'text/html' }); return res.end('<html>no</html>'); }
  if (req.headers.host === CDN && way.now === 'page') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html><html>Not allowed</html>'); }
  if (req.headers.host === CDN && way.now === 'leads away') { res.writeHead(302, { location: 'http://block.example/?user=somebody' }); return res.end(); }
  if (req.headers.host === CDN && way.now === 'breaks off') { res.writeHead(200, { 'content-length': '1000' }); res.write('half'); return setTimeout(() => res.destroy(), 30); }
  return res.end('{"a":1}');
};
const ports = company && {
  signed: await listen(https.createServer(company.sign([HUB, CDN, BLOCK]), answer)),
  wrongName: await listen(https.createServer(company.sign(['somebody.example']), answer)),
};
const FILE = `https://${HUB}/Xenova/whisper-base/resolve/main/onnx/x.onnx`;
let trusted = null;                          // what "the operating system" trusts; null: this Node.js cannot ask it
const network = (t, places, trusts) => {
  process.env.NETWORK = JSON.stringify(places);
  const real = tls.getCACertificates;
  trusted = trusts;
  if (trusts === null) delete tls.getCACertificates; else tls.getCACertificates ??= () => [];
  t.after(() => { delete process.env.NETWORK; if (real) tls.getCACertificates = real; else delete tls.getCACertificates; Object.assign(way, { now: 'sends', blocked: '', block: 200 }); });
};
const tryIt = async (init, more = trusted ? { look: async () => [...tls.rootCertificates, ...trusted] } : {}) => {
  const get = speechFetch(more);
  try { const r = await get(FILE, init); return { status: r.status, text: await r.text(), met: get.met }; } catch (e) { return { error: e, met: get.met }; }
};

test('a certificate the operating system trusts and Node.js does not: only the speech model gets through', { skip }, async (t) => {
  network(t, { [HUB]: ports.signed, [CDN]: ports.signed }, [fs.readFileSync(company.file, 'utf8')]);
  const got = await tryIt();
  assert.equal(got.status, 200, String(got.error?.cause)); assert.equal(got.text, '{"a":1}'); assert.equal(got.met, null);
  // updates and cloud services (netFetch), and everything else (fetch), trust what they trusted before
  for (const ask of [netFetch, fetch]) await assert.rejects(ask(`https://${HUB}/x`), (e) => /SELF_SIGNED|UNABLE_TO/.test(e.cause.code));
});

test('a certificate is checked all the same: one nobody here knows, one for another name', { skip }, async (t) => {
  network(t, { [HUB]: ports.signed, [CDN]: ports.wrongName }, [fs.readFileSync(other.file, 'utf8')]);
  const unknown = await tryIt();
  assert.deepEqual({ ...unknown.met, code: '' }, { server: HUB, handed: false, kind: 'unknown', code: '', lookUp: true }); assert.match(unknown.met.code, /SELF_SIGNED|UNABLE_TO/);
  trusted = [fs.readFileSync(company.file, 'utf8')];
  const wrong = await tryIt();
  assert.deepEqual(wrong.met, { server: CDN, handed: true, kind: 'invalid', code: 'ERR_TLS_CERT_ALTNAME_INVALID', lookUp: true });
});

test('a Node.js that cannot ask the operating system goes on as before, and says so', { skip }, async (t) => {
  network(t, { [HUB]: ports.signed, [CDN]: ports.signed }, null);
  const { met } = await tryIt();
  assert.equal(met.kind, 'unknown'); assert.equal(met.lookUp, false);
  assert.match(speechModelProblem('fetch failed', 'm', { isDefault: true, met }), /This Node\.js is too old .* install the LTS version from https:\/\/nodejs\.org/);
});

test('no code of CanUEven switches the check of certificates off, or changes it for the whole program', () => {
  const root = path.join(here, '..'), files = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => /\.(?:mjs|cjs|js)$/.test(f) && !/node_modules|^(?:test|data|local)[\\/]/.test(f));
  assert.ok(files.length > 100);
  const has = (words) => files.filter((f) => words.test(fs.readFileSync(path.join(root, f), 'utf8'))).map((f) => f.replaceAll('\\', '/'));
  assert.deepEqual(has(/rejectUnauthorized:(?!\s*true)|NODE_TLS_REJECT_UNAUTHORIZED|setDefaultCACertificates|checkServerIdentity/), []);
  assert.deepEqual(has(/getCACertificates/), ['speech-get.mjs']);
  assert.deepEqual(has(/speech-get\.mjs'/), ['server.mjs']);
});

test('which of the two servers stopped it, and how: a name and a code, never an address', { skip }, async (t) => {
  const trusts = [fs.readFileSync(company.file, 'utf8')], both = { [HUB]: ports.signed, [CDN]: ports.signed };
  for (const [places, now, wanted] of [
    [{ [HUB]: 'ENOTFOUND' }, 'sends', [HUB, false, 'gone', 'ENOTFOUND']],
    [{ [HUB]: ports.signed, [CDN]: 'ENOTFOUND' }, 'sends', [CDN, true, 'gone', 'ENOTFOUND']],
    [{ [HUB]: ports.signed, [CDN]: 'ECONNRESET' }, 'sends', [CDN, true, 'gone', 'ECONNRESET']],
    [both, 'refuses', [CDN, true, 'refused', 'HTTP 403']],
    [both, 'page', [CDN, true, 'page', 'HTTP 200, text/html']],
    [both, 'leads away', [CDN, true, 'page', 'HTTP 302']],
  ]) {
    network(t, places, trusts); way.now = now;
    const { met } = await tryIt();
    assert.deepEqual([met.server, met.handed, met.kind, met.code], wanted);
    assert.doesNotMatch(JSON.stringify(met) + speechModelProblem('x', 'm', { met }), /Signature|secret|somebody|xet|\?/);
  }
  network(t, both, trusts); way.now = 'breaks off';
  const { met } = await tryIt();
  assert.deepEqual([met.server, met.kind], [CDN, 'cut']);
  // the person changed their mind: that is no fault of the network
  assert.equal((await tryIt({ signal: AbortSignal.abort(new Error('the choice was taken back')) })).met, null);
});

test('through a proxy: the same certificates, no way around it, and the server it did not let through is named', { skip }, async (t) => {
  const { asked, port, refuse } = await standInProxy();
  t.after(() => { delete process.env.HTTPS_PROXY; });
  // straight, nothing can be reached: what arrives came through the proxy
  network(t, { [HUB]: 'ENOTFOUND', [CDN]: 'ENOTFOUND' }, [fs.readFileSync(company.file, 'utf8')]);
  process.env.HTTPS_PROXY = `http://somebody:word@127.0.0.1:${port}`;
  assert.equal((await tryIt()).status, 200);
  assert.ok(asked.includes(`${HUB}:443`) && asked.includes(`${CDN}:443`));
  refuse(CDN, 403); asked.length = 0;
  const { met } = await tryIt();
  assert.deepEqual([met.server, met.kind, met.code, met.proxyKind], [CDN, 'proxy', 'PROXY_REFUSED, HTTP 403', 'refused']);
  assert.equal(asked.filter((x) => x === `${CDN}:443`).length, 1, 'asked once');
  assert.match(speechModelProblem('fetch failed', 'm', { met, proxyKind: met.proxyKind }), /did not let CanUEven reach us\.aws\.cdn\.hf\.co, .*IT decides\. Once it is allowed/);
});
test('what a proxy did is said exactly: no, a sign-in, no way there, and only one that is not there is "did not answer"', { skip }, async (t) => {
  const { port, refuse } = await standInProxy(), trusts = [fs.readFileSync(company.file, 'utf8')];
  t.after(() => { delete process.env.HTTPS_PROXY; });
  network(t, { [HUB]: 'ENOTFOUND', [CDN]: 'ENOTFOUND' }, trusts);
  process.env.HTTPS_PROXY = `http://somebody:word@127.0.0.1:${port}`;
  const noWay = /^The proxy on this network answered, but no connection to us\.aws\.cdn\.hf\.co came about through it\. .* tries again/;
  for (const [how, kind, code, words] of [
    [407, 'sign-in', 'PROXY_REFUSED, HTTP 407', /asks for a name and a password before it lets CanUEven reach us\.aws\.cdn\.hf\.co, .* Once it is allowed/],
    [502, 'no way', 'PROXY_REFUSED, HTTP 502', noWay], [503, 'no way', 'PROXY_REFUSED, HTTP 503', noWay], [504, 'no way', 'PROXY_REFUSED, HTTP 504', noWay],
    ['hangs up', 'no way', 'PROXY_NO_ANSWER, ECONNRESET', noWay],
    ['says yes and hangs up', 'no way', 'PROXY_CONNECTED, ECONNRESET', noWay],
  ]) {
    refuse(CDN, how);
    const { met } = await tryIt(), said = speechModelProblem('fetch failed', 'm', { met, proxyKind: met.proxyKind });
    assert.deepEqual([met.server, met.kind, met.proxyKind, met.code.replace(/EPIPE|ECONNABORTED/, 'ECONNRESET')], [CDN, 'proxy', kind, code]);
    assert.match(said, words); assert.doesNotMatch(said, /somebody|word@|127\.0/);
    assert.equal(isRefusal('fetch failed', met.proxyKind), how === 407, 'only a no is final');
  }
  process.env.HTTPS_PROXY = 'http://127.0.0.1:1';
  const { met } = await tryIt();
  assert.deepEqual([met.server, met.proxyKind, met.code], [HUB, 'dead', 'PROXY_UNREACHABLE, ECONNREFUSED']);
});

test("a network that sends the download to a page of its own: the server to allow is Hugging Face's, not that page's", { skip }, async (t) => {
  for (const from of [HUB, CDN]) for (const [block, code, final] of [[200, 'HTTP 200, text/html', false], [403, 'HTTP 403', true], [0, 'ENOTFOUND', false]]) {
    network(t, { [HUB]: ports.signed, [CDN]: ports.signed, [BLOCK]: block ? ports.signed : 'ENOTFOUND' }, [fs.readFileSync(company.file, 'utf8')]);
    Object.assign(way, { blocked: from, block });
    const { met } = await tryIt(), said = speechModelProblem('x', 'm', { met });
    assert.deepEqual([met.server, met.from, met.code], [BLOCK, from, code]);
    assert.ok(said.includes(`${from} sent the download on to ${BLOCK}, a server that CanUEven does not know`) && said.includes(`ask IT whether ${from} is allowed`), said);
    assert.equal(/Once it is allowed/.test(said), final); assert.doesNotMatch(said, /somebody|\?/);
  }
});

test('certificates that take long to read: that is said, not that the certificate is not among them', { skip }, async (t) => {
  network(t, { [HUB]: ports.signed, [CDN]: ports.signed }, []);
  const { met } = await tryIt({ signal: AbortSignal.any([AbortSignal.abort(new Error('fetch failed: the download stopped'))]) });
  assert.equal(met.code, 'ETIMEDOUT');                                    // given up before it began
  const stop = new AbortController(), look = () => { stop.abort(new Error('fetch failed: the download stopped')); return new Promise(() => {}); };
  const late = (await tryIt({ signal: stop.signal }, { look })).met;
  assert.deepEqual([late.kind, late.lookUp], ['unknown', 'late']);
  assert.match(speechModelProblem('x', 'm', { met: late }), /still looking among the certificates this computer trusts.* tries again/);
});
/** A proxy on this computer that leads to the servers above; for the one in refuse(name, how) it answers with that status, or hangs up. */
async function standInProxy() {
  const asked = [], proxy = http.createServer();
  proxy.on('connect', (req, client, head) => {
    asked.push(req.url);
    client.on('error', () => {});
    if (req.url === `${no}:443`) {
      if (typeof way === 'number') return client.end(`HTTP/1.1 ${way} No\r\nContent-Length: 0\r\n\r\n`);
      if (way === 'hangs up') return client.destroy();
      client.write('HTTP/1.1 200 OK\r\n\r\n');
      return client.once('data', () => client.destroy());
    }
    const out = net.connect(ports.signed, '127.0.0.1', () => { client.write('HTTP/1.1 200 OK\r\n\r\n'); out.write(head); client.pipe(out); out.pipe(client); });
    out.on('error', () => client.destroy()); client.on('close', () => out.destroy());
    return undefined;
  });
  let no = '', way = 403;
  return { asked, port: await listen(proxy), refuse: (name, how = 403) => { no = name; way = how; } };
}

// ---- what a person reads: the start window and Home --------------------------------------------------------------------
const load = (file) => ['--import', pathToFileURL(path.join(here, 'fixtures', file)).href];
async function bridge(places, env = {}, more = []) {
  const port = await freePort(), dir = fs.mkdtempSync(at('data-')), file = path.join(dir, 'network.json');
  const b = { log: '', network: (now) => fs.writeFileSync(file, JSON.stringify(now)) };
  b.network(places);
  const child = spawn(process.execPath, [...load('network.mjs'), ...load('fake-transformers-hook.mjs'), ...more, path.join(here, '..', 'server.mjs')], {
    env: { ...process.env, NODE_OPTIONS: '', NODE_EXTRA_CA_CERTS: '', NETWORK_FILE: file, FAKE_ASR_FAIL: 'fetch', DATA_DIR: dir, SETTINGS_FILE: path.join(dir, 'none.env'), PORT: String(port), HOST: '127.0.0.1', BRIDGE_TOKEN: KEY, OPEN_BROWSER: '0', START_LM_STUDIO: '0', LLM_URL: `http://127.0.0.1:${await freePort()}/v1`, ...env },
  });
  children.push(child);
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { b.log += d; });
  b.call = async (route, init) => (await fetch(`http://127.0.0.1:${port}/k/${KEY}/${route}`, init)).json();
  b.home = async () => (await b.call('health')).stt;
  b.until = async (words) => { for (const end = Date.now() + 60000; Date.now() < end; await wait(100)) { if (words.test(b.log)) return; if ((child.exitCode ?? child.signalCode) !== null) break; } throw new Error(`waited in vain for ${words}:\n${b.log}`); };
  b.speak = () => { const tone = Buffer.alloc(64000); for (let i = 0; i < 32000; i++) tone.writeInt16LE(Math.floor(i / 8000) % 2 ? 0 : Math.round(Math.sin(i / 5) * 8000), i * 2); return b.call('ask-audio', { method: 'POST', body: tone }); };
  return b;
}
const lines = (b, words) => b.log.match(new RegExp(words, 'g'))?.length ?? 0;

// Each has a computer of its own, so they run side by side; what all of them share, the servers above, stays as it is.
describe('the start window and Home', { concurrency: 3 }, () => {
test('the start window says why it did not arrive, once for each cause, and when it is here', { skip }, async () => {
  const b = await bridge({ [HUB]: ports.signed, [CDN]: 'ENOTFOUND' }, { SYSTEM_CA: company.file });
  await b.until(/For IT or a helper/);
  const why = 'huggingface.co answered, but it hands the file on to us.aws.cdn.hf.co, and that server could not be reached. The internet works here, so a company network or a security program probably blocks that server: ask IT to allow *.hf.co as well.';
  assert.ok(b.log.includes(why), b.log); assert.ok((await b.home()).error.includes(why));
  assert.deepEqual((await b.home()).forIt, { server: CDN, code: 'ENOTFOUND', node: process.versions.node }, 'for the text Home copies for IT: names only');
  assert.ok(b.log.includes(`For IT or a helper: server us.aws.cdn.hf.co, code ENOTFOUND, Node.js ${process.versions.node}. Needed: huggingface.co and *.hf.co\n`), b.log);
  assert.doesNotMatch(b.log, /Signature|secret|fetch failed/);
  for (let i = 0; i < 3; i++) await b.speak();                            // each question tries again
  assert.equal(lines(b, 'NOT READY'), 1); assert.equal(lines(b, 'Downloading the speech model'), 1); assert.equal(lines(b, 'Fetching what is missing'), 0);
  b.network({ [HUB]: ports.signed, [CDN]: 'ECONNRESET' });
  await b.speak();
  await b.until(/code ECONNRESET/);
  b.network({ [HUB]: ports.signed, [CDN]: 'ENOTFOUND' });
  await b.speak(); await wait(300);
  assert.equal(lines(b, 'NOT READY'), 2, 'a cause that stands there already is not said again');
  b.network({ [HUB]: ports.signed, [CDN]: ports.signed });
  await b.speak();
  await b.until(/Speech-to-text: ready\./);
  assert.equal((await b.home()).ok, true); assert.equal((await b.home()).forIt, undefined);
});

test('a company certificate: known to the computer it arrives, unknown the window and Home name it', { skip }, async () => {
  const places = { [HUB]: ports.signed, [CDN]: ports.signed };
  const [known, unknown] = await Promise.all([bridge(places, { SYSTEM_CA: company.file }), bridge(places, { SYSTEM_CA: other.file })]);
  await known.until(/Speech-to-text: ready\./); assert.doesNotMatch(known.log, /NOT READY/);
  await unknown.until(/For IT or a helper: server huggingface\.co, code (?:SELF_SIGNED|UNABLE_TO)/);
  const { error } = await unknown.home();
  assert.match(error, /the certificate shown for huggingface\.co is not known to this computer's Node\.js/); assert.match(error, /never goes on without this check/); assert.doesNotMatch(error, /onnect to the internet/);
  assert.ok(unknown.log.includes(error));
});

test('the certificates Linux keeps are really read', { skip: skip || (process.platform !== 'linux' && 'only on Linux can a check add one for itself') || (!tls.getCACertificates && 'this Node.js cannot') }, async () => {
  const b = await bridge({ [HUB]: ports.signed, [CDN]: ports.signed }, { SSL_CERT_FILE: company.file });
  await b.until(/Speech-to-text: ready\.|NOT READY/); assert.doesNotMatch(b.log, /NOT READY/);
});

test('where Node.js itself goes through the proxy, the certificates change nothing about that', { skip: skip || (!process.allowedNodeEnvironmentFlags.has('--use-env-proxy') && 'this Node.js cannot') }, async () => {
  const { asked, port, refuse } = await standInProxy(), blocked = { [HUB]: 'ENOTFOUND', [CDN]: 'ENOTFOUND' };
  const env = { SYSTEM_CA: company.file, HTTPS_PROXY: `http://127.0.0.1:${port}`, NODE_USE_ENV_PROXY: '1' };
  const b = await bridge(blocked, env);
  await b.until(/Speech-to-text: ready\.|NOT READY/); assert.doesNotMatch(b.log, /NOT READY/); assert.ok(asked.includes(`${CDN}:443`));
  refuse(HUB);                                                            // its no is final there too
  const no = await bridge(blocked, env);
  await no.until(/server huggingface\.co, code PROXY_REFUSED, HTTP 403/); assert.match(no.log, /The proxy on this network did not let CanUEven reach huggingface\.co/);
});

test('the window speaks Chinese on a computer in Chinese', { skip: skip || (process.platform !== 'linux' && 'the language of the computer can only be set for a check on Linux') }, async () => {
  const b = await bridge({ [HUB]: ports.signed, [CDN]: 'ENOTFOUND' }, { SYSTEM_CA: company.file, LC_ALL: 'zh_CN.UTF-8' });
  await b.until(/给 IT 或帮忙的人看：服务器 us\.aws\.cdn\.hf\.co，代码 ENOTFOUND/);
  assert.match(b.log, /语音识别：还不能用。语音识别模型（约 77 MB）.*请让 IT 部门也允许访问 \*\.hf\.co/);
});

test('a refusal by the second server is final and named', { skip }, async () => {
  let refuses = true;                                                     // a second server of its own
  const second = await listen(https.createServer(company.sign([CDN]), (req, res) => { if (refuses) res.writeHead(403, { 'content-type': 'text/html' }); res.end(refuses ? '<html>no</html>' : '{"a":1}'); }));
  const b = await bridge({ [HUB]: ports.signed, [CDN]: second }, { SYSTEM_CA: company.file });
  await b.until(/server us\.aws\.cdn\.hf\.co, code HTTP 403/);
  refuses = false;
  await b.speak();
  assert.match((await b.home()).error, /hands the file on to us\.aws\.cdn\.hf\.co, and there the download was refused .* Once it is allowed, start CanUEven again/);
  assert.doesNotMatch(b.log, /Speech-to-text: ready/, 'not asked again');
});

test('while the certificates are read, which can take minutes on a company Mac, Home and the questions go on', { skip }, async () => {
  const b = await bridge({ [HUB]: ports.signed, [CDN]: ports.signed }, { SYSTEM_CA: company.file, SYSTEM_CA_MS: '9000', SOONER: '10' });
  // (the minute until the window says something is 6 s here: the look among the certificates begins within them, also on a busy computer, and is not over yet)
  await b.until(/CanUEven is running|Downloading the speech model/);
  let worst = 0;
  for (const end = Date.now() + 60000; Date.now() < end && !/Speech-to-text: ready\./.test(b.log);) { const from = Date.now(); await b.home().catch(() => {}); worst = Math.max(worst, Date.now() - from); await wait(50); }
  assert.match(b.log, /Speech-to-text: ready\./); assert.ok(worst < 2500, `Home waited ${worst} ms`);
  assert.match(b.log, /CanUEven is looking among the certificates this computer trusts\. On a company computer that can take some minutes\./);
  assert.doesNotMatch(b.log, /NOT READY|Nothing has arrived/);
});

// the wait until it tries again, five minutes and longer, is over when the check has written the file GO: the timer rings, and the
// clock is as much further. No other wait is made shorter: cut to half a second, the look among the certificates came too late on a busy computer
const NEXT_TRY = `import fs from 'node:fs'; const clock = Date.now, wait = setTimeout; let ahead = 0; Date.now = () => clock() + ahead;
globalThis.setTimeout = (f, ms, ...more) => {
  if (!(ms > 300000)) return wait(f, ms, ...more);                         // the next try comes after 301 s; 300 s are the limit of the look among the certificates
  const look = setInterval(() => { if (fs.existsSync(process.env.GO)) { clearInterval(look); ahead += ms; f(...more); } }, 20);
  return look;
};`;

test('it is tried again by itself, with no screen open and no question; a proxy that could not get there once is no refusal', { skip }, async () => {
  const { port, refuse, asked } = await standInProxy(), go = at('next-try');
  refuse(CDN, 502);
  const b = await bridge({}, { SYSTEM_CA: company.file, HTTPS_PROXY: `http://127.0.0.1:${port}`, GO: go }, ['--import', `data:text/javascript,${encodeURIComponent(NEXT_TRY)}`]);
  await b.until(/server us\.aws\.cdn\.hf\.co, code PROXY_REFUSED, HTTP 502/);
  refuse(''); asked.length = 0; fs.writeFileSync(go, '');
  await b.until(/Speech-to-text: ready\./);
  assert.ok(asked.length); assert.equal(lines(b, 'NOT READY'), 1);
});

test('a server that takes the connection and sends nothing: the window says so after a minute', { skip }, async () => {
  const mute = await listen(net.createServer((s) => { s.on('error', () => {}); servers.push({ close: () => s.destroy() }); }));
  const b = await bridge({ [HUB]: mute }, { SYSTEM_CA: company.file, SOONER: '60' });
  await b.until(/Nothing has arrived from huggingface\.co for a minute\. .*\n  For IT or a helper: server huggingface\.co, code NOTHING_YET/);
});
});
