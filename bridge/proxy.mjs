// The computer's own proxy, for three things only: updates (GitHub), the speech model (huggingface.co) and the chosen
// cloud service. Each of those calls netFetch; everything else (LM Studio, the home network, the phone, Work IQ,
// connected services, page apps) uses fetch as before and never comes here. There is no switch for the whole program.
//
// With no proxy, netFetch is fetch, with the same arguments. Through a proxy only https goes, by CONNECT: the proxy
// sees the name of the computer asked, never the address after it, a question or a key, and the certificate is that
// computer's, checked as ever. A proxy that says no is final: nothing is tried another way.
//
// Which proxy: HTTPS_PROXY, ALL_PROXY or HTTP_PROXY, with NO_PROXY. When none of them is set, the one set by hand in
// Windows or macOS settings, which is only read. An automatic proxy script (PAC) is not run, and SOCKS is not spoken.
// The proxy's address, name and password are in no error, log or answer from here.
import { AsyncLocalStorage } from 'node:async_hooks';
import { execFile } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';
import zlib from 'node:zlib';

const HOPS = 10, CONNECT_MS = 15000, IDLE_MS = 300000;   // as long as fetch waits for the next piece

/** What a person reads when the proxy is what stopped it. */
export const proxyWords = (kind, name) => (kind === 'unread'
  ? `The proxy address set on this computer cannot be read, so ${name} was not reached. Check the proxy setting, or ask IT.`
  : kind === 'refused'
  ? `The proxy on this network did not let CanUEven reach ${name}, so nothing was sent. CanUEven does not go around it: IT decides.`
  : `The proxy set on this computer did not answer, so ${name} was not reached. Check the proxy setting, or ask IT.`);
const failed = (code, kind) => Object.assign(new TypeError('fetch failed', { cause: Object.assign(new Error(code), { code }) }), kind ? { proxyKind: kind } : {});

/** This computer, the home network, a name without a dot: never through a proxy, whatever it says. */
export function isNear(host) {
  const h = String(host).toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (h === 'localhost' || /\.(localhost|local|lan|home|internal|home\.arpa|ts\.net)$/.test(h) || /(^|\.)fritz\.box$/.test(h) || (!h.includes('.') && !h.includes(':'))) return true;
  if (/^\d+(\.\d+){3}$/.test(h)) {
    const [a, b] = h.split('.').map(Number);
    return a === 0 || a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127);
  }
  return h === '::1' || h === '::' || /^(fe[89ab]|f[cd])[0-9a-f]*:/.test(h) || h.startsWith('::ffff:');
}
const listed = (host, port, entries) => entries.some((entry) => {
  if (entry === '*') return true;
  if (entry.includes('*')) return new RegExp(`^${entry.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(host);
  const [, name, only] = entry.match(/^(.*?)(?::(\d+))?$/), end = name.replace(/^\./, '');
  return Boolean(end) && (!only || only === port) && (host === end || host.endsWith(`.${end}`));
});
const list = (text) => String(text ?? '').toLowerCase().split(/[\s,;]+/).filter(Boolean);

/** "http://name:word@host:port", or "host:port", as what to connect to. null: not a proxy this can use. */
export function readAddress(text) {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `http://${text}`);
    if (!['http:', 'https:'].includes(u.protocol) || !u.hostname) return null;
    // a "#", "?" or "/" in a name or password cuts the address short, and a piece of it would be looked up as a computer
    if (/[#?/\\].*@/.test(text.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')) || u.hash || u.search || u.pathname !== '/') return null;
    const auth = u.username ? `Basic ${Buffer.from(`${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}`).toString('base64')}` : '';
    return { host: u.hostname.replace(/^\[|\]$/g, ''), port: Number(u.port || (u.protocol === 'https:' ? 443 : 80)), tls: u.protocol === 'https:', auth };
  } catch { return null; }
}

// ---- what Windows or macOS has in its settings (read, never written) ---------------------------
/** What `reg query` printed for the person's Internet Settings. */
export function fromWindows(text) {
  const value = (name) => String(text).match(new RegExp(`^\\s*${name}\\s+REG_\\w+[ \\t]*(.*?)\\s*$`, 'mi'))?.[1] ?? '';
  const script = Boolean(value('AutoConfigURL'));
  if (!/^0x0*1$/i.test(value('ProxyEnable'))) return script ? { unsupported: 'script' } : null;
  const server = value('ProxyServer');
  const address = server.includes('=') ? server.match(/(?:^|;)\s*https=([^;]+)/i)?.[1] : server;
  if (!address) return server ? { unsupported: 'socks' } : script ? { unsupported: 'script' } : null;
  return { address: address.trim(), except: list(value('ProxyOverride')) };
}
/** What `scutil --proxy` printed. */
export function fromMac(text) {
  const value = (name) => String(text).match(new RegExp(`^\\s*${name}\\s*:[ \\t]*(.*?)\\s*$`, 'm'))?.[1] ?? '';
  if (value('HTTPSEnable') === '1' && value('HTTPSProxy')) {
    const except = String(text).match(/ExceptionsList\s*:\s*<array>\s*\{([^}]*)\}/)?.[1] ?? '';
    return { address: `${value('HTTPSProxy')}:${value('HTTPSPort') || 80}`, except: list([...except.matchAll(/^\s*\d+\s*:\s*(\S+)/gm)].map((m) => m[1]).join(' ')) };
  }
  if (value('ProxyAutoConfigEnable') === '1') return { unsupported: 'script' };
  return value('SOCKSEnable') === '1' ? { unsupported: 'socks' } : null;
}
// reg.exe and scutil are handed none of the keys in the environment; one that cannot be started tells nothing
const bare = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => /^(?:SystemRoot|windir|PATH|TEMP|TMP|HOME|USERPROFILE|LANG)$/i.test(name)));
const run = (file, args) => new Promise((done) => {
  try { execFile(file, args, { env: bare(), timeout: 2000, windowsHide: true, encoding: 'utf8' }, (e, out) => done(e ? '' : out)); } catch { done(''); }
});
let seen = null;                              // { at, got }: the settings are asked once a minute at most
async function systemProxy(platform, ask) {
  const system = process.env;
  if (platform !== 'win32' && platform !== 'darwin') return null;
  if (ask === run && seen && Date.now() - seen.at < 60000) return seen.got;
  const got = (async () => (platform === 'darwin' ? fromMac(await ask('/usr/sbin/scutil', ['--proxy']))
    : fromWindows(await ask(path.join(system.SystemRoot || system.SYSTEMROOT || 'C:\\Windows', 'System32', 'reg.exe'), ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings']))))();
  if (ask === run) seen = { at: Date.now(), got };
  return got;
}

// SOCKS is a kind CanUEven does not speak. Anything else that cannot be read is a mistake in the setting: nothing is
// sent past it.
const use = (address) => readAddress(address) ?? (/^socks/i.test(address) ? { unsupported: 'socks' } : { broken: true });

/** The proxy this address goes through: { host, port, tls, auth }, { unsupported } where one is set that cannot be
 *  used (the request then goes as it always did), { broken } where it cannot be read (nothing is sent), or null. */
export async function proxyFor(url, { env = process.env, platform = process.platform, ask = run, ca } = {}) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, ''), port = u.port || '443';
  if (u.protocol !== 'https:' || isNear(host)) return null;
  const value = (name) => String(env[name.toLowerCase()] || env[name] || '').trim();
  const named = value('HTTPS_PROXY') || value('ALL_PROXY') || value('HTTP_PROXY');
  // Node.js told to use the variables itself: then fetch does it, as before (with certificates of our own it is not fetch that asks)
  if (named && !ca && env.NODE_USE_ENV_PROXY === '1' && (value('HTTPS_PROXY') || value('HTTP_PROXY'))) return null;
  if (listed(host, port, list(value('NO_PROXY')))) return null;
  if (named) return use(named);
  const set = await systemProxy(platform, ask);
  if (!set || set.unsupported) return set;
  if (listed(host, port, set.except.filter((e) => e !== '<local>'))) return null;
  return use(set.address);
}

// ---- what became of one request -----------------------------------------------------------------
/** For the tap on "Send" (assistant/sight.mjs): following.run(seen, ...) notes in seen what happened to the request
 *  made inside it: gone (it was written to a connection that stood), status, and theirs (the company replied). */
export const following = new AsyncLocalStorage();
/** The company's answers are data; a page (a sign-in, a block, a proxy's "bad gateway") or plain text is somebody else's. */
export function replied(seen, status, type) {
  seen.status = status;
  if ((status < 300 || status >= 400) && /json|event-stream/i.test(type ?? '')) seen.theirs = true;
}

// ---- through it ---------------------------------------------------------------------------------
/** A connection to host:port without a proxy, encrypted with that computer, its certificate checked against ca. */
function straight(host, port, signal, ca) {
  return new Promise((done, fail) => {
    const socket = tls.connect({ host, port, servername: net.isIP(host) ? '' : host, ca, rejectUnauthorized: true });
    let over = false;
    const end = (error) => {
      if (over) return;
      over = true;
      clearTimeout(quiet); signal?.removeEventListener('abort', stop);
      if (error) { socket.destroy(); fail(error); } else done(socket);
    };
    const stop = () => end(signal.reason);
    const quiet = setTimeout(() => end(failed('ETIMEDOUT')), CONNECT_MS);
    socket.on('error', (e) => end(failed(e.code || 'ERR_TLS'))); socket.on('secureConnect', () => end());
    if (signal?.aborted) return stop();
    signal?.addEventListener('abort', stop);
    return undefined;
  });
}

/** A connection to host:port through the proxy, encrypted with that computer and checked as ever. */
function tunnel(proxy, host, port, signal, ca) {
  return new Promise((done, fail) => {
    const to = `${host.includes(':') ? `[${host}]` : host}:${port}`;
    let req, socket = null, over = false;
    const end = (error, value) => {
      if (over) return;
      over = true;
      clearTimeout(quiet); signal?.removeEventListener('abort', stop);
      if (error) { req?.destroy(); socket?.destroy(); fail(error); } else done(value);
    };
    const stop = () => end(signal.reason);
    // how far it came, for who wants to say it exactly (speech-get.mjs): "none", "asked" (the proxy was reached and has
    // not answered) or "connected" (it said yes). A code and a number only: the error itself names the proxy.
    let at = 'none';
    const dead = (code, why) => Object.assign(failed(code, 'dead'), { proxyDid: { at, code: /^[A-Z][A-Z0-9_]+$/.test(why) ? why : 'CONNECTION_LOST' } });
    const quiet = setTimeout(() => end(dead('PROXY_UNREACHABLE', 'ETIMEDOUT')), CONNECT_MS);
    if (signal?.aborted) return stop();
    signal?.addEventListener('abort', stop);
    try {
      req = (proxy.tls ? https : http).request({ host: proxy.host, port: proxy.port, method: 'CONNECT', path: to, agent: false, headers: { Host: to, ...(proxy.auth ? { 'Proxy-Authorization': proxy.auth } : {}) },
        // an https proxy's certificate is checked against the proxy's own name, not the one in the Host line
        ...(proxy.tls ? { servername: net.isIP(proxy.host) ? '' : proxy.host, ...(ca ? { ca } : {}) } : {}) });
    } catch (e) { return end(dead('PROXY_UNREACHABLE', e.code)); }
    req.on('error', (e) => end(dead('PROXY_UNREACHABLE', e.code)));
    req.on('socket', (s) => s.once(proxy.tls ? 'secureConnect' : 'connect', () => { at = 'asked'; }));
    req.on('connect', (res, raw) => {
      socket = raw;
      raw.on('error', (e) => end(dead('ECONNRESET', e.code)));
      if (res.statusCode !== 200) return end(Object.assign(failed('PROXY_REFUSED', 'refused'), { proxyStatus: res.statusCode }));
      at = 'connected';
      const secure = tls.connect({ socket: raw, servername: /^[\d.]+$|:/.test(host) ? undefined : host, host, ...(ca ? { ca } : {}) }, () => end(null, secure));
      secure.on('error', (e) => end(/CERT|SELF_SIGNED|UNABLE_TO_VERIFY|LEAF_SIGNATURE|ALTNAME/.test(e.code ?? '') ? failed(e.code) : dead(e.code || 'ERR_TLS', e.code)));
    });
    req.end();
    return undefined;
  });
}

/** A Node stream as the body of an answer. Our own, not Readable.toWeb: on Node 20 that one can close a body that
 *  was already given up a second time, which throws where nothing can catch it and ends the whole program. */
function bodyOf(stream) {
  let over = false;
  return new ReadableStream({
    start(c) {
      const end = (error) => {
        if (over) return;
        over = true;
        if (error) c.error(error); else c.close();
      };
      stream.on('data', (piece) => {
        if (over) return;
        c.enqueue(new Uint8Array(piece));
        if (c.desiredSize <= 0) stream.pause();
      });
      stream.on('end', () => end());
      stream.on('error', end);
      stream.on('close', () => end(stream.readableEnded ? undefined : new TypeError('terminated')));      // cut short is an error
    },
    pull() { stream.resume(); },
    cancel() { over = true; stream.destroy(); },
  }, new ByteLengthQueuingStrategy({ highWaterMark: 65536 }));
}

/** One request over that connection (proxy null: without one), answered as fetch answers it. */
async function once(url, { method = 'GET', headers, body, signal }, proxy, ca, idle = IDLE_MS) {
  const u = new URL(url), host = u.hostname.replace(/^\[|\]$/g, ''), port = Number(u.port || 443);
  const socket = await (proxy ? tunnel(proxy, host, port, signal, ca) : straight(host, port, signal, ca));
  const sent = Object.fromEntries(new Headers(headers));
  sent['accept-encoding'] ??= 'gzip, deflate';
  sent.accept ??= '*/*';
  if (body != null) sent['content-length'] = String(Buffer.byteLength(body));
  return new Promise((done, fail) => {
    const req = http.request({ createConnection: () => socket, host, port, method, path: `${u.pathname}${u.search}`, headers: { host: u.host, connection: 'close', ...sent } });
    let res = null;
    const stop = () => { res?.destroy(signal.reason); req.destroy(); fail(signal.reason); };
    signal?.addEventListener('abort', stop);
    socket.once('close', () => signal?.removeEventListener('abort', stop));
    // nothing at all for this long: a stalled download ends. A slow answer that still sends is not touched.
    socket.setTimeout(idle, () => {
      const stalled = failed('ETIMEDOUT');
      res?.destroy(stalled); req.destroy(); fail(stalled);
    });
    req.on('error', (e) => fail(failed(e.code || 'ECONNRESET')));
    const seen = method === 'POST' ? following.getStore() : null;
    req.on('response', (got) => {
      res = got;
      if (seen) replied(seen, res.statusCode, res.headers['content-type']);
      res.on('error', () => {});                    // said by the body, where there is one
      const kind = String(res.headers['content-encoding'] ?? '').toLowerCase();
      const unpack = kind === 'gzip' ? zlib.createGunzip() : kind === 'br' ? zlib.createBrotliDecompress() : kind === 'deflate' ? zlib.createInflate() : null;
      let stream = res;
      if (unpack) { res.on('error', (e) => unpack.destroy(e)); res.on('aborted', () => unpack.destroy(new Error('terminated'))); stream = res.pipe(unpack); }
      const empty = [204, 205, 304].includes(res.statusCode) || method === 'HEAD';
      if (empty) res.resume();
      const answer = new Headers();
      for (let i = 0; i < res.rawHeaders.length; i += 2) answer.append(res.rawHeaders[i], res.rawHeaders[i + 1]);
      done(new Response(empty ? null : bodyOf(stream), { status: res.statusCode, headers: answer }));
    });
    if (seen) seen.gone = true;                  // the connection through the proxy stands, and the request goes on it
    if (body != null) req.write(body);
    req.end();
  });
}

/** fetch, through the computer's proxy where one is set for this address. init.redirect as for fetch.
 *  seams.ca: the certificates to check against instead of Node.js's own list. Only the speech models have one
 *  (speech-get.mjs), which follows an answer that points elsewhere itself. env, platform and ask (for proxyFor) and idle (a waiting time) are for the checks. */
export async function netFetch(input, init, seams = {}) {
  const url = typeof input === 'string' || input instanceof URL ? String(input) : input.url;
  let proxy = await proxyFor(url, seams);
  if (proxy?.broken) throw failed('PROXY_ADDRESS', 'unread');
  if (!proxy || proxy.unsupported) return seams.ca && url.startsWith('https:') ? once(url, init ?? {}, null, seams.ca, seams.idle) : init === undefined ? fetch(input) : fetch(input, init);
  const how = init?.redirect ?? 'follow', body = init?.body;
  if (body != null && typeof body !== 'string' && !(body instanceof Uint8Array)) throw failed('PROXY_BODY', 'dead');
  let now = url, headers = init?.headers, method = init?.method ?? 'GET', sent = body;
  for (let hop = 0; hop <= HOPS; hop++) {
    const r = await once(now, { method, headers, body: sent, signal: init?.signal }, proxy, seams.ca, seams.idle);
    if (how === 'manual' || ![301, 302, 303, 307, 308].includes(r.status) || !r.headers.get('location')) return r;
    await r.body?.cancel().catch(() => {});
    if (how === 'error') throw Object.assign(new TypeError('fetch failed', { cause: new Error('unexpected redirect') }));
    const next = new URL(r.headers.get('location'), now);
    if (next.protocol !== 'https:' || isNear(next.hostname)) throw failed('REDIRECT_REFUSED');     // not on into this computer or home
    if (next.origin !== new URL(now).origin) { headers = new Headers(headers); headers.delete('authorization'); headers.delete('x-api-key'); headers.delete('cookie'); }
    if (r.status === 303 || ((r.status === 301 || r.status === 302) && method === 'POST')) { method = 'GET'; sent = undefined; }
    now = String(next);
    proxy = await proxyFor(now, seams);
    if (proxy?.broken) throw failed('PROXY_ADDRESS', 'unread');
    if (!proxy || proxy.unsupported) return fetch(now, { ...init, method, headers, body: sent });
  }
  throw failed('TOO_MANY_REDIRECTS');
}
