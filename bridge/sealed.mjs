// The computer's side of the sealed way (glasses/seal.js, glasses/line.js): the codes a phone scans, who may come in
// with them, and a sealed request turned into one that server.mjs answers like any other. What it is good for, and
// what not: docs/security.md, "The same Wi-Fi".
import fs from 'node:fs';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import sodium from 'libsodium-wrappers';
import { readText, writeText, tokenOk, shut, AT_START } from './lib.mjs';
import { HELLO, HEAD, headIn, keysOf, sealer, opener, joined, bytesOf, objectOf } from './glasses/seal.js';

await sodium.ready;
const s = sodium, b64 = (b) => s.to_base64(b), random = (n) => b64(s.randombytes_buf(n)), hash = (text) => crypto.createHash('sha256').update(text).digest('base64url');
const ID = 10, WORD = 16;                                    // characters: which computer's page, and the word that works once
const TWICE_MS = 10 * 60 * 1000;                               // two phones with one word this close together: one of them is a stranger
const HOLD_MS = 3000;                                        // so long a phone that came with the word alone waits before anything is done for it
const MOST_CLAIMS = 12, MOST_LINES = 200, MOST_ASKED = 20000, MOST_HELLO = 4096, LINE_MS = 24 * 3600 * 1000;

const fresh = (token, plainOff) => {
  const { publicKey, privateKey } = s.crypto_kx_keypair();
  return { form: 1, of: hash(token), public: b64(publicKey), private: b64(privateKey), access: random(16), id: random(ID).slice(0, ID), word: random(WORD).slice(0, WORD), plainOff, claims: [] };
};
/** Is this what fresh() made, and for this key? (null: for any) */
const good = (o, token) => o?.form === 1 && (token === null || o.of === hash(token)) && [o.public, o.private].every((k) => /^[\w-]{43}$/.test(k)) && /^[\w-]{22}$/.test(o.access)
  && /^[\w-]{10}$/.test(o.id) && /^[\w-]{16}$/.test(o.word) && typeof o.plainOff === 'boolean' && Array.isArray(o.claims) && o.claims.every((c) => c?.word && c.access && Number.isFinite(c.at));
const reading = (file, tries) => { try { return { there: true, o: JSON.parse(readText(file, tries)) }; } catch (e) { return { there: e.code !== 'ENOENT' && e.code !== 'ENOTDIR', o: null, shut: shut(e) }; } };

/** The part of an address that a phone scans, from what the file holds; '' when there is no file for this key yet. */
const codeOf = (o) => `/k/${o.id}${o.word}/#${b64(joined(s.from_base64(o.public), s.from_base64(o.access)))}`;
export function savedCode(file, token) { const { o } = reading(file); return good(o, token) ? codeOf(o) : ''; }

/** file: bridge/.bridge-seal. token: the bridge key; another one makes everything new, so deleting .bridge-token ends every
 *  code. wasThere: the key is an old one, which phones may know from an old code. given: the key was handed in from outside:
 *  what belongs to the key in the file is then left alone. log: what the window is told. */
export function makeSeal({ file, token, wasThere, given = false, log = () => {}, now = () => Date.now() }) {
  const { there, o, shut: closed } = reading(file, AT_START), mine = good(o, token);
  // a new code in its place would end the code of every phone. Without this file alone, old codes that others can read on the Wi-Fi would work again
  if (closed) throw new Error(`The file with the code for the phone cannot be opened: ${file}. Close other programs that use it, then start CanUEven again. If that does not help, delete that file and also .bridge-token beside it, always both, and then scan the new code on Home with every phone.`);
  const state = mine ? o : fresh(token, !wasThere || (there && !good(o, null)));   // a damaged file: an old code stays closed
  let keeps = mine || !(there && given), saved = mine;
  const lines = new Map();                                     // connections, by their id: only in memory, so a restart ends them all
  let changedAt = 0;

  function save(must = false) {
    if (!keeps) return;
    try { writeText(file, `${JSON.stringify(state, null, 1)}\n`); saved = true; } catch (e) { if (must) throw e; log('the file .bridge-seal could not be saved: after the next start the phone may have to scan again'); }
  }
  const end = (claim) => { state.claims = state.claims.filter((c) => c !== claim); for (const [id, l] of lines) if (l.claim === claim) lines.delete(id); };

  /** May this phone come in? { access? } for yes, with what it needs next time; null for no. */
  function letIn({ access, word }) {
    const given = String(access ?? ''), used = state.claims.find((c) => c.word === hash(String(word))), open = tokenOk(word, state.id + state.word);
    const bySecret = tokenOk(given, state.access), claim = given && !bySecret ? state.claims.find((c) => tokenOk(hash(given), c.access)) : null;
    if (!bySecret && !claim && !open) { if (used && !given && now() - used.at < TWICE_MS) { end(used); save(); log('two phones came with the same code, so neither was let in. Scan the new code on Home.'); } return null; }
    // somebody came with this word alone, and now the phone that has all of the code
    if (bySecret && used && now() - used.at < TWICE_MS) end(used);
    let mine = claim, gives;
    if (!bySecret && !claim) {
      gives = random(16);
      mine = { word: hash(String(word)), access: hash(gives), at: now() };
      state.claims = [...state.claims, mine].slice(-MOST_CLAIMS);
    }
    const spent = open, first = !state.plainOff;
    if (spent) { state.word = random(WORD).slice(0, WORD); changedAt = now(); }
    state.plainOff = true;
    if (spent || first || gives) save();
    if (first) log('a phone is connected with the new code. Old codes no longer work.');
    if (gives) log("this phone's app leaves out a part of the code: it was let in with a key of its own");
    return { claim: mine, ...(gives ? { access: gives } : {}) };
  }

  const nothing = (res, code = 404) => { res.writeHead(code, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); res.end(code === 404 ? 'not found' : 'no'); };
  const plain = { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

  function hello(at, res) {
    let asked;
    const keys = s.crypto_kx_server_session_keys(s.from_base64(state.public), s.from_base64(state.private), at.who), reader = opener(s, keys.sharedRx, at.head);
    try { const pieces = reader.take(at.rest); if (!reader.ended) return nothing(res); asked = objectOf(joined(...pieces)); } finally { reader.drop(); }
    const may = letIn(asked ?? {});
    let answer = {};
    if (may) {
      const own = s.crypto_kx_keypair(), next = s.crypto_kx_server_session_keys(own.publicKey, own.privateKey, at.who), id = random(16);
      s.memzero(own.privateKey);
      for (const [old, l] of lines) if (now() - l.usedAt > LINE_MS) lines.delete(old);
      while (lines.size >= MOST_LINES) lines.delete([...lines].sort((a, b) => a[1].usedAt - b[1].usedAt)[0][0]);
      lines.set(id, { toComputer: next.sharedRx, toPhone: next.sharedTx, asked: new Set(), usedAt: now(), claim: may.claim, waitUntil: may.access ? now() + HOLD_MS : 0 });
      answer = { id, key: b64(own.publicKey), ...(may.access ? { access: may.access } : {}) };
    }
    res.writeHead(200, plain);
    res.end(sealer(s, keys.sharedTx).push(bytesOf(answer), true));
    return Boolean(may);
  }

  /** A sealed request (POST /s). answer(req, res) gets what was inside, as a request and a reply like any other.
   *  oldCode(): somebody came with a code that does not work. most: how many bytes may be inside. */
  async function serve(req, res, { answer, oldCode, most }) {
    const body = await wholeOf(req, most, (start) => {
      const at = headIn(start);
      return !at ? 0 : at.kind === HELLO ? MOST_HELLO : lines.has(b64(at.who)) ? most : 0;
    });
    if (body === 'long') return nothing(res, 413);
    const at = body && headIn(body);
    if (!at) return nothing(res);
    if (at.kind === HELLO) {
      let came = false;
      try { came = hello(at, res); } catch { if (!res.headersSent) nothing(res); }
      if (!came) oldCode();
      return undefined;
    }
    const line = lines.get(b64(at.who));
    if (!line || now() - line.usedAt > LINE_MS || line.asked.size >= MOST_ASKED) { lines.delete(b64(at.who)); return nothing(res); }
    const keys = keysOf(s, line.toComputer, line.toPhone, at.n), reader = opener(s, keys.ask, at.head);
    let pieces, about;
    try { pieces = reader.take(at.rest); if (!reader.ended) throw new Error('cut off'); about = objectOf(pieces.shift()); } catch { reader.drop(); return nothing(res, 400); }
    // the same bytes a second time (kept by a listener, or sent twice by the phone): done once, never again
    if (line.asked.has(at.n)) return nothing(res, 409);
    line.asked.add(at.n); line.usedAt = now();
    const wait = /^health(?:\?|$)/.test(about.route) ? 0 : line.waitUntil - now();
    if (wait > 0) { await new Promise((r) => setTimeout(r, wait)); if (res.destroyed) return undefined; if (!lines.has(b64(at.who))) return nothing(res); }
    return answer(inside(req, res, about, joined(...pieces)), new Reply(res, sealer(s, keys.tell), plain));
  }

  return {
    code: () => codeOf(state),
    /** Is this the word of a page that may be opened? Its code is no secret: also one that was used. */
    opens: (word) => word?.length === ID + WORD && tokenOk(word.slice(0, ID), state.id),
    door: () => state.public,
    plainOff: () => state.plainOff, changedAt: () => changedAt,
    /** Only by the copy that runs. Throws when the folder cannot be written. */
    keep() { if (!saved) save(true); },
    serve,
  };
}

/** All of a request; 'long' when it is too long, null when it is cut off or not ours by its first bytes.
 *  ours(start): how many bytes it may have, by those; 0 when it is not ours. */
function wholeOf(req, most, ours) {
  return new Promise((done) => {
    const parts = []; let size = 0, may = 0, over = false;     // may: 0 until its first bytes are looked at
    const no = (why = null) => { parts.length = 0; over = true; done(why); };
    req.on('data', (c) => {
      if (over) return;
      parts.push(c); size += c.length;
      if (size > most) { no('long'); return; }
      if (!may && size >= HEAD[HELLO] && !(may = ours(new Uint8Array(Buffer.concat(parts))))) { no(); return; }
      if (may && size > may) no();
    });
    req.on('end', () => done(may && !over ? new Uint8Array(Buffer.concat(parts)) : null));
    req.on('error', () => done(null)); req.on('close', () => done(null));
  });
}

// What a request says about where it comes from is read from the one that really came, never from what is inside
const FROM_INSIDE = ['content-type', 'x-page', 'x-tools', 'x-canueven-shown'], NOT_OUTSIDE = [...FROM_INSIDE, 'content-length', 'transfer-encoding', 'accept', 'accept-encoding', 'range', 'if-none-match'];
function inside(req, res, about, body) {
  const headers = { ...req.headers };
  for (const name of NOT_OUTSIDE) delete headers[name];
  for (const [name, value] of Object.entries(about.headers ?? {})) if (FROM_INSIDE.includes(name.toLowerCase())) headers[name.toLowerCase()] = String(value);
  const made = Readable.from(body.length ? [Buffer.from(body)] : [], { objectMode: false });
  made.on('error', () => {});                                // nobody may be listening, and then it would end CanUEven
  return Object.assign(made, { method: about.method === 'POST' ? 'POST' : 'GET', url: String(about.route ?? ''), headers, socket: req.socket, sealed: true });
}

/** A reply that is sealed on its way out: as much of Node's own as server.mjs uses. */
class Reply extends EventEmitter {
  constructor(res, seal, headers) {
    super();
    Object.assign(this, { headersSent: false, writableEnded: false, res, seal, plain: headers });
    res.on('close', () => { seal.drop(); this.emit('close'); });
    res.on('error', () => {});
  }
  get destroyed() { return this.res.destroyed; }
  writeHead(status, headers = {}) {
    this.headersSent = true;
    this.res.writeHead(200, this.plain);
    this.#out(bytesOf({ status, type: Object.entries(headers).find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? 'text/plain' }));
    return this;
  }
  flushHeaders() { if (!this.headersSent) this.writeHead(200); }
  write(data) { if (this.writableEnded) return false; this.flushHeaders(); return this.#out(Buffer.from(data)); }
  end(data = '') {
    if (this.writableEnded) return this;
    this.flushHeaders(); this.#out(Buffer.from(data), true); this.writableEnded = true; this.res.end();
    return this;
  }
  #out(bytes, last = false) { return this.res.destroyed ? false : this.res.write(this.seal.push(new Uint8Array(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength), last)); }
}
