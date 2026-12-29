// The way from this page to the computer. Every request of the page goes through ask(), which looks like fetch.
//
// The code on the computer opens /k/<word>/#<key>. The part behind # stays in the phone: a browser never sends it.
// With such a code everything is sealed (seal.js), and nothing is ever sent unsealed instead, whatever goes wrong.
// An app that leaves the part behind # out gets a key of its own for the word, which works once.
// An old code (/k/<the bridge key>/) and the computer itself go on in plain, as before.
import { HELLO, ASK, headOf, keysOf, sealer, opener, joined, bytesOf, objectOf } from './seal.js';

const HELLO_MS = 20000, OLD = 404, TWICE = 409;
export const CANNOT = 'This phone cannot hide what it sends, so nothing was sent. Scan the code again. If this stays, update the phone.';
const same = (r) => r;
/** Waits for it, but not longer than the person does. */
const unlessStopped = (wait, signal) => (!signal ? wait : new Promise((done, fail) => {
  const stop = () => fail(signal.reason);
  if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true });
  wait.then(done, fail).finally(() => signal.removeEventListener('abort', stop));
}));

/** s: libsodium. server: the computer's public key. access: what lets this phone in; none: it is asked for with
 *  the word. keep(access): told what the computer gave. at: where sealed requests go. */
export function sealedLine({ s, server, access = '', word, at, fetch = globalThis.fetch, keep = same }) {
  let line = null;                                            // the connection, or the promise of it

  async function hello() {
    const mine = s.crypto_kx_keypair(), head = headOf(HELLO, mine.publicKey);
    const first = s.crypto_kx_client_session_keys(mine.publicKey, mine.privateKey, server);
    const body = joined(head, sealer(s, first.sharedTx, head).push(bytesOf({ word, ...(access ? { access } : {}) }), true));
    const r = await fetch(at, { method: 'POST', body, signal: AbortSignal.timeout(HELLO_MS) });
    if (r.status !== 200) return null;
    const reader = opener(s, first.sharedRx), [piece] = reader.take(new Uint8Array(await r.arrayBuffer()));
    if (!reader.ended) throw new Error('cut off');
    const got = objectOf(piece);
    if (!got.id) return null;                                 // an old code, or a word that was used
    if (got.access) keep(access = got.access);
    const { sharedTx, sharedRx } = s.crypto_kx_client_session_keys(mine.publicKey, mine.privateKey, s.from_base64(got.key));
    s.memzero(mine.privateKey);
    return { id: s.from_base64(got.id), toComputer: sharedTx, toPhone: sharedRx, n: 0 };
  }
  const connected = () => (line ??= hello().then((l) => { if (!l) line = null; return l; }, (e) => { line = null; throw e; }));

  /** Like fetch. The route, the headers, the kind of request and its body are all inside. */
  return async function ask(route, init = {}, again = true) {
    const was = connected(), on = await unlessStopped(was, init.signal);
    if (!on) return new Response('', { status: OLD });
    const n = ++on.n, head = headOf(ASK, on.id, n), keys = keysOf(s, on.toComputer, on.toPhone, n), out = sealer(s, keys.ask, head);
    const { method = 'GET', headers = {}, body = null } = init;
    const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : body;
    const about = out.push(bytesOf({ route, method, headers }), !bytes);
    const r = await fetch(at, { method: 'POST', body: joined(head, about, ...(bytes ? [out.push(bytes, true)] : [])), signal: init.signal });
    // The computer does not know this connection (it was started again): it opened nothing and did nothing, so once more
    if (r.status === OLD && again) { if (line === was) line = null; return ask(route, init, false); }
    // It has had this one: the phone sent it again by itself after the connection broke. It may be done; only the answer is lost
    if (r.status === TWICE) throw Object.assign(new Error('it had arrived'), { arrived: true });
    if (r.status !== 200) return new Response('', { status: r.status });   // nobody sealed these words: they are not shown
    return opened(r, opener(s, keys.tell));
  };
}

/** The reply as the page knows it, opened piece by piece while it arrives. One that is cut off or changed fails. */
async function opened(r, open) {
  const reader = r.body?.getReader?.(), whole = reader ? null : new Uint8Array(await r.arrayBuffer());
  let told = false;
  const more = async () => {                                  // the next pieces; null: that was all
    for (;;) {
      if (open.ended) return null;
      const { value, done } = reader ? await reader.read() : { value: told ? null : whole, done: told };
      told = true;
      if (done) { open.drop(); throw new Error('cut off'); }
      const pieces = open.take(value);
      if (pieces.length) return pieces;
    }
  };
  const [first, ...rest] = await more(), { status, type } = objectOf(first);
  const body = new ReadableStream({
    start(c) { for (const p of rest) if (p.length) c.enqueue(p); if (open.ended) c.close(); },
    async pull(c) {
      try {
        for (let some = false; !some && !open.ended;) for (const p of await more() ?? []) if (p.length) { c.enqueue(p); some = true; }
        if (open.ended) c.close();
      } catch (e) { open.drop(); c.error(e); }
    },
    cancel(why) { open.drop(); return reader?.cancel(why); },
  });
  return new Response(body, { status, headers: { 'Content-Type': type } });
}

// ---- this page's own way -------------------------------------------------------------------------------------
const place = globalThis.location, KEPT = 'canueven-line';
const word = place?.pathname?.match(/^\/k\/([\w-]+)\//)?.[1] ?? '';
const door = globalThis.document?.querySelector?.('meta[name="canueven-door"]')?.content ?? '';     // only a page opened with a new code has it
const behind = place?.hash?.match(/^#([\w-]{64})$/)?.[1] ?? '';

/** Is what this page sends sealed? */
const sealed = Boolean(door || behind);

async function start() {
  const s = (await import('./sodium.js')).default;
  await s.ready;
  const all = behind && s.from_base64(behind), server = all ? all.subarray(0, 32) : s.from_base64(door);
  let access = all ? s.to_base64(all.subarray(32)) : '';
  // what the computer gave for the word: for this page when it is loaded again, and gone with it
  if (!all) try { const was = JSON.parse(sessionStorage.getItem(KEPT)); if (was?.word === word) access = was.access; } catch { /* nothing kept */ }
  const keep = (given) => { try { sessionStorage.setItem(KEPT, JSON.stringify({ word, access: given })); } catch { /* a reload needs a new code then */ } };
  return sealedLine({ s, server, access, word, at: '/s', keep });
}
let line = null;                                              // made once; one that failed is not kept: a file may not have arrived
const toComputer = () => (line ??= start().catch((e) => { line = null; throw e; }));
if (sealed) toComputer().catch(() => {});

let old = false;                                              // the computer has said that this plain page's code is old
export async function ask(route, init) {
  if (!sealed) {
    // Words are not sent in the open to a computer that refuses them: once it did, it is asked without them first
    if (old && init?.body && (await fetch('health', { headers: init.headers, signal: init.signal })).status === OLD) return new Response('', { status: OLD });
    const r = await fetch(route, init);
    if (route === 'health') old = r.status === OLD;
    return r;
  }
  let go;
  try { go = await toComputer(); } catch { return new Response(JSON.stringify({ error: CANNOT }), { status: 503, headers: { 'Content-Type': 'application/json' } }); }
  return go(route, init);
}
