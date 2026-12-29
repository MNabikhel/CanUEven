// How the speech models are fetched, the standard one and "Hears better", and nothing else: netFetch (proxy.mjs), and
// two things more.
//
// What stopped it is noted: which server, and with what code. huggingface.co hands the large files on to another
// server, and "fetch failed" does not say which of the two could not be reached.
//
// A certificate that Node.js does not know is looked for among those the operating system trusts, as a browser does: a
// company that checks encrypted connections signs them with its own. The certificate is checked in every case, and
// one that neither knows is refused. It is asked only after Node.js said no, so that nothing changes elsewhere.
import tls from 'node:tls';
import { netFetch, isNear } from './proxy.mjs';

const HOPS = 10, MOVED = [301, 302, 303, 307, 308];
const UNKNOWN = /^(?:UNABLE_TO_GET_ISSUER_CERT(?:_LOCALLY)?|UNABLE_TO_VERIFY_LEAF_SIGNATURE|SELF_SIGNED_CERT_IN_CHAIN|DEPTH_ZERO_SELF_SIGNED_CERT)$/;
const NOT_VALID = /^(?:CERT_|ERR_TLS_CERT_|INVALID_(?:CA|PURPOSE)$|PATH_LENGTH_EXCEEDED$)/;

/** Can this Node.js say what the operating system trusts? From 22.15 on, and 23.10. */
export const canLookUp = () => typeof tls.getCACertificates === 'function';
/** What Node.js trusts and what the system does, or null. Node.js reads the system's once per start. */
function lookUp() {
  try {
    const system = canLookUp() ? tls.getCACertificates('system') : [];
    return system.length ? [...new Set([...tls.getCACertificates('default'), ...system])] : null;
  } catch { return null; }
}

/** The code of an error, wherever in it that stands; a code never holds an address or a folder. */
export function codeOf(error) {
  for (let e = error, i = 0; e && i < 5; e = e.cause, i++) {
    if (typeof e.code === 'string' && /^[A-Z][A-Z0-9_]+$/.test(e.code)) return e.code;
    if (e.name === 'TimeoutError' || /the download stopped/.test(e.message)) return 'ETIMEDOUT';
  }
  return 'CONNECTION_LOST';
}
// Node.js told to use the proxy itself (NODE_USE_ENV_PROXY) says its no only in words
const proxyNo = (error) => { for (let e = error, i = 0; e && i < 5; e = e.cause, i++) if (/Proxy response \(\d+\)/.test(e.message)) return true; return false; };

/** One request. known.ca: the longer list, for the rest of this download, once it was needed. */
async function ask(url, init, known) {
  if (known.ca) return netFetch(url, init, { ca: known.ca });
  try { return await netFetch(url, init); } catch (e) {
    const ca = UNKNOWN.test(codeOf(e)) ? lookUp() : null;
    if (!ca) throw e;
    const r = await netFetch(url, init, { ca });
    known.ca = ca;
    return r;
  }
}

/** The same answer; note(error) hears of a connection that breaks while the file is on its way. */
function watched(r, note) {
  if (!r.ok || !r.body) return r;
  const reader = r.body.getReader();
  let over = false;
  return new Response(new ReadableStream({
    async pull(c) {
      try {
        const { done, value } = await reader.read();
        if (over) return;
        if (done) c.close(); else c.enqueue(value);
      } catch (e) { if (!over) { note(e); c.error(e); } }
    },
    cancel(why) { over = true; return reader.cancel(why); },
  }), { status: r.status, statusText: r.statusText, headers: r.headers });
}

/** A fetch for one download of a speech model. Its .met is what stopped it, the first thing that did, or null:
 *  { server, handed, kind, code, proxyKind, lookUp }. server: a name only. handed: huggingface.co had answered, and named that
 *  server. kind: "proxy", "unknown" (a certificate nobody here knows), "invalid" (one that is not in order, or for
 *  another name), "refused", "page", "busy", "cut" (it broke off on the way) or "gone" (not reached). */
export function speechFetch() {
  const known = { ca: null };
  async function get(input, init = {}) {
    let now = String(input?.url ?? input), headers = init.headers, server = new URL(now).hostname;
    const first = server;
    const note = (kind, code, more) => { get.met ??= { server, handed: server !== first, kind, code, ...more }; };
    const failed = (e, broke) => {
      if (init.signal?.aborted && !/the download stopped/.test(init.signal.reason?.message)) return;     // the person changed their mind
      const code = codeOf(e), proxyKind = e.proxyKind ?? (proxyNo(e) ? 'refused' : '');
      if (proxyKind) note('proxy', proxyKind === 'refused' ? 'PROXY_REFUSED' : code, { proxyKind });
      else note(broke ? 'cut' : UNKNOWN.test(code) ? 'unknown' : NOT_VALID.test(code) ? 'invalid' : 'gone', code, { lookUp: canLookUp() });
    };
    for (let hop = 0; hop <= HOPS; hop++) {
      let r;
      try { r = await ask(now, { ...init, headers, redirect: 'manual' }, known); } catch (e) { failed(e, false); throw e; }
      const to = MOVED.includes(r.status) && r.headers.get('location');
      if (!to) {
        if ([401, 403, 407, 451].includes(r.status)) note('refused', `HTTP ${r.status}`);
        else if (r.status === 429 || (r.status >= 500 && r.status !== 511)) note('busy', `HTTP ${r.status}`);
        else if (r.status === 511 || (r.ok && /^text\/html/i.test(r.headers.get('content-type') ?? ''))) note('page', `HTTP ${r.status}, text/html`);
        return watched(r, (e) => failed(e, true));
      }
      await r.body?.cancel().catch(() => {});
      const next = new URL(to, now);
      // a file never comes from an address without encryption, or from this network: that is a page of the network's own
      if (now.startsWith('https:') && (next.protocol !== 'https:' || isNear(next.hostname))) { note('page', `HTTP ${r.status}`); throw new Error('a web page arrived'); }
      if (next.origin !== new URL(now).origin) { headers = new Headers(headers); headers.delete('authorization'); }
      now = String(next); server = next.hostname;
    }
    note('gone', 'TOO_MANY_REDIRECTS');
    throw new TypeError('fetch failed');
  }
  get.met = null;
  return get;
}
