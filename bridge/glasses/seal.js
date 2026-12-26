// How the phone and the computer hide from each other's network what they say: used by both sides (line.js on the
// phone, sealed.mjs on the computer). All of the cryptography is libsodium's, put together as its handbook says:
// crypto_kx agrees on two keys, one for each direction; crypto_kdf makes a key of its own from them for every
// request and every reply; crypto_secretstream seals the pieces, so that none can be changed, left out, repeated
// or cut off at the end; sodium_pad hides the exact length. Nothing here is a cipher of our own.
//
// What it is good for, and what not: docs/security.md, "The same Wi-Fi".
//
// On the wire. A request:  form, kind, who (hello: the phone's public key; ask: the connection), number, stream
//              A reply:    stream
//              A stream:   its header, then pieces, each with its length in front; the last one is marked as the last
export const FORM = 1, HELLO = 0, ASK = 1;
export const WHO = { [HELLO]: 32, [ASK]: 16 }, HEAD = { [HELLO]: 34, [ASK]: 22 };   // bytes before the stream
const HEADER = 24, OVER = 17, PIECE = 1 << 16, MOST_PIECE = PIECE + 4096 + OVER;     // OVER: what sealing adds to a piece
const SMALL = 1024, BIG = 4096;                                                     // lengths are rounded up to these
const enc = new TextEncoder(), dec = new TextDecoder();
export const bytesOf = (o) => enc.encode(JSON.stringify(o)), objectOf = (b) => JSON.parse(dec.decode(b));

export function joined(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const number = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };
const numberIn = (b, at) => new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(at);

export const headOf = (kind, who, n = 0) => (kind === HELLO ? joined([FORM, kind], who) : joined([FORM, kind], who, number(n)));
/** What stands before the stream: { kind, who, n, head, rest }, or null when it is nothing of ours. */
export function headIn(body) {
  const kind = body[1];
  if (body[0] !== FORM || !(kind in HEAD) || body.length < HEAD[kind]) return null;
  const end = HEAD[kind];
  return { kind, who: body.subarray(2, 2 + WHO[kind]), n: kind === ASK ? numberIn(body, end - 4) : 0, head: body.subarray(0, end), rest: body.subarray(end) };
}

/** The keys of request number n: from the two keys the connection agreed on, one for each direction. */
export const keysOf = (s, toComputer, toPhone, n) => ({
  ask: s.crypto_kdf_derive_from_key(32, n, 'CUEasks_', toComputer), tell: s.crypto_kdf_derive_from_key(32, n, 'CUEtells', toPhone),
});

// the state of a stream lies in libsodium's own memory, and its JavaScript side does not give that back
const free = (s, state) => { try { s.libsodium._free(state); } catch { /* another build of it: a few bytes stay */ } };

/** Seals: push(bytes, last) gives what to send. with: what the first piece is tied to (the head of the request). */
export function sealer(s, key, tied = null) {
  let { state, header } = s.crypto_secretstream_xchacha20poly1305_init_push(key), first = true;
  const one = (bytes, last) => {
    const sealed = s.crypto_secretstream_xchacha20poly1305_push(state, s.pad(bytes, bytes.length < SMALL ? SMALL : BIG), first ? tied : null,
      last ? s.crypto_secretstream_xchacha20poly1305_TAG_FINAL : s.crypto_secretstream_xchacha20poly1305_TAG_MESSAGE);
    const out = first ? joined(header, number(sealed.length), sealed) : joined(number(sealed.length), sealed);
    first = false;
    return out;
  };
  return {
    push(bytes, last = false) {
      if (state === null) throw new Error('This stream has ended.');
      const out = [];
      let at = 0;
      for (; bytes.length - at > PIECE; at += PIECE) out.push(one(bytes.subarray(at, at + PIECE), false));
      out.push(one(bytes.subarray(at), last));
      if (last) { free(s, state); state = null; }
      return joined(...out);
    },
    drop() { if (state !== null) { free(s, state); state = null; } },
  };
}

/** Opens: take(bytes) gives the pieces that are whole by now. Anything that is not as it was sealed throws, and
 *  from then on nothing more is opened. ended: the piece marked as the last one was there. */
export function opener(s, key, tied = null) {
  let state = null, rest = new Uint8Array(0), first = true, over = false;
  const no = () => { over = true; self.drop(); throw new Error('That was not sealed by the other side.'); };
  const self = {
    ended: false,
    take(bytes) {
      if (over) no();
      if (self.ended) { if (bytes.length) no(); return []; }
      rest = rest.length ? joined(rest, bytes) : bytes;
      if (!state) {
        if (rest.length < HEADER) return [];
        state = s.crypto_secretstream_xchacha20poly1305_init_pull(rest.subarray(0, HEADER), key); rest = rest.subarray(HEADER);
      }
      const out = [];
      while (rest.length >= 4) {
        const length = numberIn(rest, 0);
        if (length < OVER || length > MOST_PIECE) no();
        if (rest.length < 4 + length) break;
        const got = s.crypto_secretstream_xchacha20poly1305_pull(state, rest.subarray(4, 4 + length), first ? tied : null);
        if (!got) no();
        rest = rest.subarray(4 + length); first = false;
        try { out.push(s.unpad(got.message, got.message.length % BIG ? SMALL : BIG)); } catch { no(); }
        if (got.tag === s.crypto_secretstream_xchacha20poly1305_TAG_FINAL) { self.ended = true; self.drop(); if (rest.length) no(); break; }
      }
      return out;
    },
    drop() { if (state !== null) { free(s, state); state = null; } },
  };
  return self;
}
