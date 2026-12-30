// How the speech models are fetched, the standard one and "Hears better", and nothing else: netFetch (proxy.mjs), and
// two things more.
//
// What stopped it is noted: which server, and with what code. huggingface.co hands the large files on to another
// server, and "fetch failed" does not say which of the two could not be reached.
//
// A certificate that Node.js does not know is looked for among those the operating system trusts, as a browser does: a
// company that checks encrypted connections signs them with its own. The certificate is checked in every case, and
// one that neither knows is refused. It is asked only after Node.js said no, so that nothing changes elsewhere.
import { execFile } from 'node:child_process';
import tls from 'node:tls';
import { netFetch, isNear } from './proxy.mjs';
import { withoutSecrets } from './settings.mjs';

const HOPS = 10, MOVED = [301, 302, 303, 307, 308];
const UNKNOWN = /^(?:UNABLE_TO_GET_ISSUER_CERT(?:_LOCALLY)?|UNABLE_TO_VERIFY_LEAF_SIGNATURE|SELF_SIGNED_CERT_IN_CHAIN|DEPTH_ZERO_SELF_SIGNED_CERT)$/;
const THEIRS = /(?:^|\.)(?:huggingface\.co|hf\.co)$/;
const NOT_VALID = /^(?:CERT_|ERR_TLS_CERT_|INVALID_(?:CA|PURPOSE)$|PATH_LENGTH_EXCEEDED$)/;

/** Can this Node.js say what the operating system trusts? From 22.15 on, and 23.10. */
export const canLookUp = () => typeof tls.getCACertificates === 'function';
// Asked by a second Node.js: on a company's Mac the answer can take from seconds to minutes (nodejs/node#63313), and
// whoever asks stands still until it is there. Asked here, Home, the glasses and every question would wait with it.
const LOOK_MS = 5 * 60 * 1000;             // a download waits this long for it; the next one finds the answer
const READ = "const { getCACertificates: get } = require('node:tls'), system = get('system'); process.stdout.write(JSON.stringify(system.length ? [...new Set([...get('default'), ...system])] : []))";
let asked = null;                          // once per start
/** What Node.js trusts and what the system does, or null. */
function lookUp() {
  return asked ??= new Promise((done) => {
    if (!canLookUp()) return done(null);
    const failed = () => { asked = null; done(null); };
    try {
      const child = execFile(process.execPath, [...process.execArgv, '--input-type=commonjs', '-e', READ], { env: withoutSecrets(process.env), windowsHide: true, maxBuffer: 2 ** 26 }, (e, out) => {
        process.off('exit', end);
        try { const all = JSON.parse(out); done(all.length ? all : null); } catch { failed(); }
      });
      const end = () => child.kill();
      process.once('exit', end);
    } catch { failed(); }
    return undefined;
  });
}

/** The code of an error, wherever in it that stands; a code never holds an address or a folder. */
export function codeOf(error) {
  for (let e = error, i = 0; e && i < 5; e = e.cause, i++) {
    if (typeof e.code === 'string' && /^[A-Z][A-Z0-9_]+$/.test(e.code)) return e.code;
    if (e.name === 'TimeoutError' || /the download stopped/.test(e.message)) return 'ETIMEDOUT';
  }
  return 'CONNECTION_LOST';
}
/** What the proxy answered instead of a connection, or 0. Node.js told to use the proxy itself (NODE_USE_ENV_PROXY) says it only in words. */
function proxyStatus(error) {
  for (let e = error, i = 0; e && i < 5; e = e.cause, i++) { const n = e.proxyStatus ?? /Proxy response \((\d+)\)/.exec(e.message)?.[1]; if (n) return Number(n); }
  return 0;
}
/** What the proxy did, as a kind for lib.mjs and a code for IT, or null: the proxy is not what stopped it.
 *  handed: it had let huggingface.co through, so it is there and works. */
function byProxy(e, code, handed) {
  const status = proxyStatus(e);
  if (status) return [status === 407 ? 'sign-in' : status >= 500 && status !== 511 ? 'no way' : 'refused', `PROXY_REFUSED, HTTP ${status}`];
  if (e.proxyKind !== 'dead') return e.proxyKind ? [e.proxyKind, code] : null;
  const { at, code: why } = e.proxyDid ?? {};
  if (at === 'connected') return ['no way', `PROXY_CONNECTED, ${why}`];
  if (at === 'asked') return [handed ? 'no way' : 'dead', `PROXY_NO_ANSWER, ${why}`];
  return ['dead', why ? `${code}, ${why}` : code];
}

/** The longer list, or null. known.late: it was not here in time, or the download was given up meanwhile. */
async function longer(look, signal, known) {
  let timer, late;
  const over = new Promise((r) => { late = () => r('late'); timer = setTimeout(late, LOOK_MS); signal?.addEventListener('abort', late); });
  if (signal?.aborted) late();
  known.looking = true;
  const got = await Promise.race([look(), over]);
  known.looking = false; known.late = got === 'late';
  clearTimeout(timer); signal?.removeEventListener('abort', late);
  return known.late ? null : got;
}
/** One request. known.ca: the longer list, for the rest of this download, once it was needed. */
async function ask(url, init, known, look) {
  if (known.ca) return netFetch(url, init, { ca: known.ca });
  try { return await netFetch(url, init); } catch (e) {
    const ca = UNKNOWN.test(codeOf(e)) ? await longer(look, init.signal, known) : null;
    if (!ca) throw e;
    const r = await netFetch(url, init, { ca });
    known.ca = ca;
    return r;
  }
}

/** The same answer; note(error) hears of a connection that breaks while the file is on its way, came() of each piece, end() of its end. */
function watched(r, { note, came, end }) {
  if (!r.ok || !r.body) { end(); return r; }
  const reader = r.body.getReader();
  let over = false;
  return new Response(new ReadableStream({
    async pull(c) {
      try {
        const { done, value } = await reader.read();
        if (over) return;
        if (done) { end(); c.close(); } else { came(); c.enqueue(value); }
      } catch (e) { if (!over) { end(); note(e); c.error(e); } }
    },
    cancel(why) { over = true; end(); return reader.cancel(why); },
  }), { status: r.status, statusText: r.statusText, headers: r.headers });
}

/** A fetch for one download of a speech model. Its .met is what stopped it, the first thing that did, or null:
 *  { server, handed, from, kind, code, proxyKind, lookUp }. server: a name only. handed: huggingface.co had answered, and named that
 *  server. from: that server is not one of Hugging Face's, and this one sent the download there: most likely a page of the
 *  network's own. kind: "proxy", "unknown" (a certificate nobody here knows), "invalid" (one that is not in order, or for
 *  another name), "refused", "page", "busy", "cut" (it broke off on the way) or "gone" (not reached).
 *  onQuiet({ server, looking }): nothing arrived for quietMs; said once. looking: because the certificates are being read.
 *  look: what lookUp does, for a check. */
export function speechFetch({ onQuiet = null, quietMs = 60000, look = lookUp } = {}) {
  const known = { ca: null }, waiting = new Map();                         // a request on its way -> the server it is at
  let timer = null, told = !onQuiet;
  const came = () => {
    clearTimeout(timer);
    if (told || !waiting.size) return;
    timer = setTimeout(() => { told = true; const at = [...waiting.values()]; onQuiet({ server: at.find((name) => name !== 'huggingface.co') ?? at[0], looking: Boolean(known.looking) }); }, quietMs);
    timer.unref?.();
  };
  async function get(input, init = {}) {
    let now = String(input?.url ?? input), headers = init.headers, server = new URL(now).hostname, from = server;
    const first = server, me = Symbol('request'), at = (name) => { server = name; if (THEIRS.test(name)) from = name; waiting.set(me, name); came(); };
    const end = () => { waiting.delete(me); came(); };
    const note = (kind, code, more) => { get.met ??= { server, handed: server !== first, ...(server === from ? {} : { from }), kind, code, ...more }; };
    const failed = (e, broke) => {
      if (init.signal?.aborted && !/the download stopped/.test(init.signal.reason?.message)) return;     // the person changed their mind
      const code = codeOf(e), proxy = byProxy(e, code, server !== first);
      if (proxy) note('proxy', proxy[1], { proxyKind: proxy[0] });
      else note(broke ? 'cut' : UNKNOWN.test(code) ? 'unknown' : NOT_VALID.test(code) ? 'invalid' : 'gone', code, { lookUp: known.late ? 'late' : canLookUp() });
    };
    at(server);
    for (let hop = 0; hop <= HOPS; hop++) {
      let r;
      try { r = await ask(now, { ...init, headers, redirect: 'manual' }, known, look); } catch (e) { end(); failed(e, false); throw e; }
      const to = MOVED.includes(r.status) && r.headers.get('location');
      if (!to) {
        if ([401, 403, 407, 451].includes(r.status)) note('refused', `HTTP ${r.status}`);
        else if (r.status === 429 || (r.status >= 500 && r.status !== 511)) note('busy', `HTTP ${r.status}`);
        else if (r.status === 511 || (r.ok && /^text\/html/i.test(r.headers.get('content-type') ?? ''))) note('page', `HTTP ${r.status}, text/html`);
        came();
        return watched(r, { note: (e) => failed(e, true), came, end });
      }
      await r.body?.cancel().catch(() => {});
      const next = new URL(to, now);
      // a file never comes from an address without encryption, or from this network: that is a page of the network's own
      if (now.startsWith('https:') && (next.protocol !== 'https:' || isNear(next.hostname))) { end(); note('page', `HTTP ${r.status}`); throw new Error('a web page arrived'); }
      if (next.origin !== new URL(now).origin) { headers = new Headers(headers); headers.delete('authorization'); }
      now = String(next); at(next.hostname);
    }
    end();
    note('gone', 'TOO_MANY_REDIRECTS');
    throw new TypeError('fetch failed');
  }
  get.met = null;
  return get;
}
