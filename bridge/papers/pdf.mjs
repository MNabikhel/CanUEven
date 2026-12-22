// Reads the text out of a PDF file, page by page, without a package.
//
// A PDF holds drawing instructions, not text: "with font F1, at this place, draw glyphs 36 and
// 72". This file finds the pages, runs the instructions that draw text, turns glyph numbers into
// characters with the tables in the file, and puts the pieces back into lines and paragraphs by
// where they stand on the page. Nothing in a PDF is ever run, and no address in it is opened.
//
// It runs in a thread of its own with a time limit (see read.mjs): a PDF can be broken, huge or
// made to do harm. What it cannot read it says, so that the owner does not believe a paper can
// be searched when it cannot.
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { glyphText, BASE_ENCODINGS, HELVETICA, TIMES } from './glyphs.mjs';

const MOST_STREAM = 30 * 1024 * 1024;      // bytes one compressed part may unpack to
const MOST_IN_ALL = 300 * 1024 * 1024;     // and all of them together
const MOST_PAGES = 3000;
const MOST_TEXT = 4_000_000;               // characters

// ---- the objects of a PDF -------------------------------------------------------------
class Name { constructor(name) { this.name = name; } }
class Ref { constructor(num, gen) { this.num = num; this.gen = gen; } }
class Op { constructor(op) { this.op = op; } }
class Stream { constructor(dict, bytes) { this.dict = dict; this.bytes = bytes; } }
// dictionaries are Maps, arrays are arrays, strings are Buffers
const END = Symbol('end');
const isDict = (v) => v instanceof Map;
const nameOf = (v) => (v instanceof Name ? v.name : '');

const SPACE = new Uint8Array(256), DELIM = new Uint8Array(256);
for (const c of [0, 9, 10, 12, 13, 32]) SPACE[c] = 1;
for (const c of '()<>[]{}/%') DELIM[c.charCodeAt(0)] = 1;
const latin = (buf, from, to = buf.length) => { const a = Math.max(0, Math.min(from, buf.length)); return buf.latin1Slice(a, Math.max(a, Math.min(to, buf.length))); };
const hexOf = (c) => (c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1);

class Lexer {
  constructor(buf, at = 0, end = buf.length) { this.buf = buf; this.at = at; this.end = end; this.depth = 0; }
  skip() {
    const { buf, end } = this;
    while (this.at < end) {
      const c = buf[this.at];
      if (SPACE[c]) this.at++;
      else if (c === 37) { while (this.at < end && buf[this.at] !== 10 && buf[this.at] !== 13) this.at++; }
      else break;
    }
  }
  /** The next object, an Op for a bare word, or END. refs: "12 0 R" is a reference (not in drawing instructions). */
  next(refs = true) {
    this.skip();
    const { buf, end } = this;
    if (this.at >= end) return END;
    const c = buf[this.at];
    if (c === 47) return this.name();
    if (c === 40) return this.string();
    if (c === 60) {
      if (buf[this.at + 1] === 60) { this.at += 2; return this.dict(refs); }
      return this.hex();
    }
    if (c === 91) {
      this.at++;
      if (++this.depth > 100) throw new Error('nested too deeply');
      const out = [];
      for (;;) {
        this.skip();
        if (this.at >= end) break;
        if (buf[this.at] === 93) { this.at++; break; }
        const v = this.next(refs);
        if (v === END) break;
        if (!(v instanceof Op)) out.push(v);
        else if (v.op === '>>' || v.op === 'endobj') break;               // a bracket was left out
      }
      this.depth--;
      return out;
    }
    if (c === 62 && buf[this.at + 1] === 62) { this.at += 2; return new Op('>>'); }
    if (DELIM[c]) { this.at++; return new Op(String.fromCharCode(c)); }
    if ((c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46) return this.number(refs);
    const from = this.at;
    while (this.at < end && !SPACE[buf[this.at]] && !DELIM[buf[this.at]]) this.at++;
    const word = buf.latin1Slice(from, this.at);
    return word === 'true' ? true : word === 'false' ? false : word === 'null' ? null : new Op(word);
  }
  number(refs) {
    const { buf, end } = this, from = this.at;
    while (this.at < end && !SPACE[buf[this.at]] && !DELIM[buf[this.at]]) this.at++;
    const word = buf.latin1Slice(from, this.at);
    if (refs && /^\d+$/.test(word)) {                                      // "12 0 R"?
      let p = this.at;
      while (p < end && SPACE[buf[p]]) p++;
      const g = p;
      while (p < end && buf[p] >= 48 && buf[p] <= 57) p++;
      if (p > g && p - g < 6) {
        const gen = Number(buf.latin1Slice(g, p));
        while (p < end && SPACE[buf[p]]) p++;
        if (buf[p] === 82 && (p + 1 >= end || SPACE[buf[p + 1]] || DELIM[buf[p + 1]])) { this.at = p + 1; return new Ref(Number(word), gen); }
      }
    }
    const plain = word.match(/^[+-]*(\d*\.?\d*)/);
    const n = Number(plain?.[1] || 0);
    if (!plain?.[1] && !/^[+-]?\.?$/.test(word)) return new Op(word);
    if (plain[0].length < word.length && /[A-Za-z]/.test(word[plain[0].length])) this.at = from + plain[0].length;   // "0Tc": a space was left out
    return word.startsWith('-') ? -n : n;
  }
  name() {
    const { buf, end } = this;
    const from = ++this.at;
    while (this.at < end && !SPACE[buf[this.at]] && !DELIM[buf[this.at]]) this.at++;
    const raw = buf.latin1Slice(from, this.at);
    return new Name(raw.includes('#') ? raw.replace(/#([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))) : raw);
  }
  string() {
    const { buf, end } = this, out = [];
    let depth = 1; this.at++;
    while (this.at < end) {
      let c = buf[this.at++];
      if (c === 40) depth++;
      else if (c === 41) { if (--depth === 0) break; }
      else if (c === 92) {
        c = buf[this.at++];
        if (c >= 48 && c <= 55) {
          let n = c - 48;
          for (let i = 0; i < 2 && buf[this.at] >= 48 && buf[this.at] <= 55; i++) n = n * 8 + buf[this.at++] - 48;
          out.push(n & 255); continue;
        }
        if (c === 13) { if (buf[this.at] === 10) this.at++; continue; }
        if (c === 10) continue;
        c = c === 110 ? 10 : c === 114 ? 13 : c === 116 ? 9 : c === 98 ? 8 : c === 102 ? 12 : c;
      } else if (c === 13) { if (buf[this.at] === 10) this.at++; c = 10; }
      out.push(c);
    }
    return Buffer.from(out);
  }
  hex() {
    const { buf, end } = this, out = [];
    let high = -1; this.at++;
    while (this.at < end) {
      const c = buf[this.at++];
      if (c === 62) break;
      const h = hexOf(c);
      if (h < 0) continue;
      if (high < 0) high = h; else { out.push(high * 16 + h); high = -1; }
    }
    if (high >= 0) out.push(high * 16);
    return Buffer.from(out);
  }
  dict(refs) {
    if (++this.depth > 100) throw new Error('nested too deeply');
    const out = new Map();
    for (;;) {
      const key = this.next(refs);
      if (key === END || (key instanceof Op && (key.op === '>>' || key.op === 'endobj' || key.op === 'stream'))) break;
      if (!(key instanceof Name)) continue;
      const value = this.next(refs);
      if (value === END) break;
      if (value instanceof Op) { if (value.op === '>>') break; continue; }
      out.set(key.name, value);
    }
    this.depth--;
    return out;
  }
}

let hurt = false;                          // a compressed part was damaged in the middle
// ---- unpacking -----------------------------------------------------------------------
function inflate(bytes) {
  const limit = { maxOutputLength: MOST_STREAM, finishFlush: zlib.constants.Z_SYNC_FLUSH };
  try { return zlib.inflateSync(bytes, limit); } catch (e) {
    if (e.code === 'ERR_BUFFER_TOO_LARGE') throw tooBig();
  }
  // damaged at the end, or without its two bytes in front: take what can be had
  try { return zlib.inflateRawSync(bytes.subarray(2), limit); } catch { /* below */ }
  try { return zlib.inflateRawSync(bytes, limit); } catch { /* below */ }
  hurt = true;
  let low = 0, high = bytes.length, best = Buffer.alloc(0);               // the longest front part that unpacks
  for (let i = 0; i < 24 && low < high; i++) {
    const mid = (low + high + 1) >> 1;
    try { best = zlib.inflateSync(bytes.subarray(0, mid), limit); low = mid; } catch { high = mid - 1; }
  }
  return best;
}
const tooBig = () => Object.assign(new Error('too big'), { say: 'tooBig' });

function lzw(bytes, early) {
  const out = []; let size = 0;
  let table = [], width = 9, prev = null, bits = 0, n = 0;
  const reset = () => { table = Array.from({ length: 258 }, (_, i) => (i < 256 ? Uint8Array.of(i) : null)); width = 9; prev = null; };
  reset();
  for (const b of bytes) {
    bits = (bits << 8 | b) & 0xffffff; n += 8;
    if (n < width) continue;
    const code = (bits >> (n - width)) & ((1 << width) - 1);
    n -= width;
    if (code === 256) { reset(); continue; }
    if (code === 257) break;
    let entry = table[code];
    if (!entry) {
      if (!prev) break;
      entry = new Uint8Array(prev.length + 1); entry.set(prev); entry[prev.length] = prev[0];
    }
    out.push(entry); size += entry.length;
    if (size > MOST_STREAM) throw tooBig();
    if (prev && table.length < 4096) { const add = new Uint8Array(prev.length + 1); add.set(prev); add[prev.length] = entry[0]; table.push(add); }
    prev = entry;
    const at = table.length + (early ? 1 : 0);
    width = at >= 2048 ? 12 : at >= 1024 ? 11 : at >= 512 ? 10 : 9;
  }
  return Buffer.concat(out);
}
function ascii85(bytes) {
  const out = []; let group = [];
  const flush = (len) => {
    const pad = group.length;
    while (group.length < 5) group.push(84);
    const n = group.reduce((a, d) => a * 85 + d, 0);
    for (let i = 0; i < len; i++) out.push(Math.floor(n / 256 ** (3 - i)) & 255);
    group = []; void pad;
  };
  for (const c of bytes) {
    if (c === 126) break;
    if (out.length > MOST_STREAM) throw tooBig();
    if (c === 122 && !group.length) { out.push(0, 0, 0, 0); continue; }
    if (c < 33 || c > 117) continue;
    group.push(c - 33);
    if (group.length === 5) flush(4);
  }
  if (group.length > 1) flush(group.length - 1);
  return Buffer.from(out);
}
function runLength(bytes) {
  const out = []; let size = 0;
  for (let i = 0; i < bytes.length;) {
    const n = bytes[i++];
    if (n === 128) break;
    const part = n < 128 ? bytes.subarray(i, i += n + 1) : Buffer.alloc(257 - n, bytes[i++]);
    out.push(part); size += part.length;
    if (size > MOST_STREAM) throw tooBig();
  }
  return Buffer.concat(out);
}
function unpredict(data, predictor, colors, bits, columns) {
  if (!(predictor > 1)) return data;
  const step = Math.max(1, (colors * bits) >> 3), row = (colors * bits * columns + 7) >> 3;
  if (!(row > 0) || row > 1e7) return data;
  if (predictor === 2) {
    if (bits === 8) for (let r = 0; r + row <= data.length; r += row) for (let i = step; i < row; i++) data[r + i] = (data[r + i] + data[r + i - step]) & 255;
    return data;
  }
  const rows = Math.ceil(data.length / (row + 1)), out = Buffer.alloc(rows * row);
  for (let r = 0; r < rows; r++) {
    const kind = data[r * (row + 1)], from = r * (row + 1) + 1, to = r * row;
    for (let i = 0; i < row && from + i < data.length; i++) {
      const a = i >= step ? out[to + i - step] : 0, b = r ? out[to + i - row] : 0, c = r && i >= step ? out[to + i - row - step] : 0;
      let add = 0;
      if (kind === 1) add = a; else if (kind === 2) add = b; else if (kind === 3) add = (a + b) >> 1;
      else if (kind === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[to + i] = (data[from + i] + add) & 255;
    }
  }
  return out;
}

// ---- a PDF that is locked, but opens without a password -----------------------------------
// Many papers (from banks, insurers, employers) are scrambled with an empty password, so that every
// reader opens them. A paper that asks for a password is not opened: only its owner knows it.
const PAD = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex');
const md5 = (...parts) => { const h = crypto.createHash('md5'); for (const p of parts) h.update(p); return h.digest(); };
const sha = (bits, ...parts) => { const h = crypto.createHash(`sha${bits}`); for (const p of parts) h.update(p); return h.digest(); };
function rc4(key, data) {                                                  // not in every Node.js build any more
  const s = new Uint8Array(256), out = Buffer.alloc(data.length);
  for (let i = 0; i < 256; i++) s[i] = i;
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; }
  for (let n = 0, i = 0, j = 0; n < data.length; n++) {
    i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]];
    out[n] = data[n] ^ s[(s[i] + s[j]) & 255];
  }
  return out;
}
function aes(key, data) {
  if (data.length < 32) return Buffer.alloc(0);
  const body = data.subarray(16, data.length - (data.length % 16));
  const d = crypto.createDecipheriv(`aes-${key.length * 8}-cbc`, key, data.subarray(0, 16)).setAutoPadding(false);
  const out = Buffer.concat([d.update(body), d.final()]), pad = out.at(-1);
  return pad >= 1 && pad <= 16 ? out.subarray(0, out.length - pad) : out;
}
function hash2B(password, salt, more) {                                    // the 2017 standard's own mixing (revision 6)
  let k = sha(256, password, salt, more);
  for (let i = 0; ; i++) {
    const one = Buffer.concat([password, k, more]), k1 = Buffer.concat(Array(64).fill(one));
    const c = crypto.createCipheriv('aes-128-cbc', k.subarray(0, 16), k.subarray(16, 32)).setAutoPadding(false);
    const e = Buffer.concat([c.update(k1), c.final()]);
    k = sha([256, 384, 512][e.subarray(0, 16).reduce((a, b) => a + b, 0) % 3], e);
    if (i >= 63 && e.at(-1) <= i - 31) return k.subarray(0, 32);
  }
}
/** How to unscramble: (bytes, num, gen, isString) -> bytes. Throws { say: 'password' } when one is needed. */
function unlock(dict, id, get) {
  const v = get(dict.get('V')) || 0, r = get(dict.get('R')) || 0, locked = () => Object.assign(new Error('locked'), { say: 'password' });
  if (nameOf(get(dict.get('Filter'))) !== 'Standard' || ![1, 2, 4, 5].includes(v)) throw locked();
  const O = get(dict.get('O')), U = get(dict.get('U')), none = Buffer.alloc(0);
  if (!Buffer.isBuffer(O) || !Buffer.isBuffer(U)) throw locked();
  let key, way = { str: 'RC4', stm: 'RC4' };
  if (v >= 4) {
    const cf = get(dict.get('CF')), of = (n) => { const f = nameOf(get(dict.get(n))) || 'Identity'; return f === 'Identity' ? 'None' : ({ V2: 'RC4', AESV2: 'AES', AESV3: 'AES3' })[nameOf(get(get(cf?.get(f))?.get('CFM')))] ?? 'None'; };
    way = { str: of('StrF'), stm: of('StmF') };
  }
  if (v === 5) {
    const mix = (salt) => (r >= 6 ? hash2B(none, salt, none) : sha(256, salt)), UE = get(dict.get('UE'));
    if (!Buffer.isBuffer(UE) || !mix(U.subarray(32, 40)).equals(U.subarray(0, 32))) throw locked();
    const d = crypto.createDecipheriv('aes-256-cbc', mix(U.subarray(40, 48)), Buffer.alloc(16)).setAutoPadding(false);
    key = Buffer.concat([d.update(UE.subarray(0, 32)), d.final()]);
  } else {
    const n = v === 1 ? 5 : Math.min(16, Math.max(5, (get(dict.get('Length')) || (v === 4 ? 128 : 40)) >> 3)), P = Buffer.alloc(4);
    P.writeInt32LE((get(dict.get('P')) || 0) | 0);
    key = md5(PAD, O.subarray(0, 32), P, id, ...(r >= 4 && get(dict.get('EncryptMetadata')) === false ? [Buffer.from('ffffffff', 'hex')] : []));
    if (r >= 3) for (let i = 0; i < 50; i++) key = md5(key.subarray(0, n));
    key = key.subarray(0, n);
    let check;
    if (r === 2) check = rc4(key, PAD);
    else { check = rc4(key, md5(PAD, id)); for (let i = 1; i <= 19; i++) check = rc4(key.map((b) => b ^ i), check); }
    if (!U.subarray(0, check.length).equals(check)) throw locked();
  }
  return (bytes, num, gen, isString) => {
    const how = isString ? way.str : way.stm;
    if (how === 'None') return bytes;
    if (how === 'AES3') return aes(key, bytes);
    const own = md5(key, Buffer.from([num, num >> 8, num >> 16, gen, gen >> 8]), ...(how === 'AES' ? [Buffer.from('sAlT')] : [])).subarray(0, Math.min(16, key.length + 5));
    return how === 'AES' ? aes(own, bytes) : rc4(own, bytes);
  };
}

// ---- the file ------------------------------------------------------------------------
class Pdf {
  constructor(buf) {
    this.buf = buf; this.where = new Map(); this.cache = new Map(); this.packs = new Map(); this.trailer = new Map(); this.secret = null; this.unpacked = 0;
    let ok = false;
    try { this.readTables(); ok = this.pagesFound(); } catch (e) { if (e.say) throw e; }
    if (!ok) { this.scan(); ok = this.pagesFound(); }
    if (!ok) throw Object.assign(new Error('no pages'), { say: 'broken' });
  }
  pagesFound() {
    this.secret = null; this.cache.clear(); this.packs.clear();
    const enc = this.trailer.get('Encrypt'), dict = this.get(enc);
    if (isDict(dict)) {
      const id = this.get(this.get(this.trailer.get('ID'))?.[0]);
      const secret = unlock(dict, Buffer.isBuffer(id) ? id : Buffer.alloc(0), (x) => this.get(x));
      this.cache.clear(); this.packs.clear();
      this.secret = secret; this.secretNum = enc instanceof Ref ? enc.num : -1;
    }
    const pages = this.get(this.get(this.trailer.get('Root'))?.get?.('Pages'));
    return isDict(pages) && (this.pages = this.listPages()).length > 0;
  }
  /** The tables that say where each object is, the newest first. */
  readTables() {
    const tail = latin(this.buf, Math.max(0, this.buf.length - 2048)), at = [...tail.matchAll(/startxref\s+(\d+)/g)].at(-1);
    if (!at) throw new Error('no table');
    const base = Math.max(0, this.buf.subarray(0, 1024).indexOf('%PDF-'));  // some files have a few bytes in front, not counted
    const todo = [Number(at[1])], seen = new Set();
    while (todo.length) {
      const pos = todo.shift();
      if (seen.has(pos) || !(pos >= 0)) continue;
      seen.add(pos);
      const lex = new Lexer(this.buf, pos + (latin(this.buf, pos, pos + 20).match(/^\s*(?:xref|\d+\s+\d+\s+obj)/) ? 0 : base));
      const first = lex.next(false);
      let dict;
      if (first instanceof Op && first.op === 'xref') {
        for (;;) {
          const start = lex.next(false);
          if (!(typeof start === 'number')) { if (!(start instanceof Op) || start.op !== 'trailer') throw new Error('bad table'); break; }
          const count = lex.next(false);
          if (!(count >= 0) || count > 5e6) throw new Error('bad table');
          for (let i = 0; i < count; i++) {
            const off = lex.next(false), gen = lex.next(false), kind = lex.next(false);
            if (!(kind instanceof Op)) throw new Error('bad table');
            if (kind.op === 'n' && !this.where.has(start + i)) this.where.set(start + i, { at: off, gen });
            else if (kind.op === 'f' && !this.where.has(start + i)) this.where.set(start + i, null);
          }
        }
        dict = lex.next();
        if (!isDict(dict)) throw new Error('bad table');
        if (typeof dict.get('XRefStm') === 'number') todo.unshift(dict.get('XRefStm'));
      } else {
        const got = this.objectAt(lex.at - String(first).length, null);
        if (!(got?.value instanceof Stream)) throw new Error('bad table');
        dict = got.value.dict;
        const data = this.unpack(got.value, true), W = dict.get('W'), index = dict.get('Index') ?? [0, dict.get('Size')];
        if (!Array.isArray(W) || W.some((w) => !(w >= 0 && w <= 8))) throw new Error('bad table');
        const size = W[0] + W[1] + W[2]; let p = 0;
        const num = (w) => { let n = 0; for (let i = 0; i < w; i++) n = n * 256 + data[p++]; return n; };
        for (let k = 0; k + 1 < index.length; k += 2) for (let i = 0; i < index[k + 1] && p + size <= data.length; i++) {
          const kind = W[0] ? num(W[0]) : 1, a = num(W[1]), b = num(W[2]), n = index[k] + i;
          if (this.where.has(n)) continue;
          this.where.set(n, kind === 1 ? { at: a, gen: b } : kind === 2 ? { pack: a, index: b } : null);
        }
      }
      for (const [k, v] of dict) if (!this.trailer.has(k)) this.trailer.set(k, v);
      if (typeof dict.get('Prev') === 'number') todo.push(dict.get('Prev'));
    }
    this.base = base;
  }
  /** Every "12 0 obj" in the file: number -> { at, gen }. */
  objectsSeen() {
    const out = new Map();
    for (const m of this.buf.latin1Slice().matchAll(/(?:^|[\s>])(\d{1,10})\s+(\d{1,5})\s+obj\b/g)) out.set(Number(m[1]), { at: m.index + m[0].search(/\d/), gen: Number(m[2]) });
    return out;
  }
  /** The tables are missing or wrong: look for the objects themselves. The last one of each number counts. */
  scan() {
    this.trailer = new Map(); this.cache.clear(); this.packs.clear(); this.secret = null; this.base = 0;
    const text = this.buf.latin1Slice(), packs = [];
    this.where = this.objectsSeen();
    for (const m of text.matchAll(/\btrailer\b/g)) {
      const dict = new Lexer(this.buf, m.index + 7).next();
      if (isDict(dict)) for (const [k, v] of dict) this.trailer.set(k, v);
    }
    const inPacks = new Map();
    for (const [num, w] of this.where) {
      const head = latin(this.buf, w.at, w.at + 400);
      if (/\/Type\s*\/XRef\b/.test(head)) { const d = this.objectAt(w.at, null)?.value?.dict; if (d) for (const k of ['Root', 'Encrypt', 'ID']) if (d.has(k)) this.trailer.set(k, d.get(k)); }
      if (/\/Type\s*\/ObjStm\b/.test(head)) packs.push(num);
    }
    if (isDict(this.get(this.trailer.get('Encrypt')))) { try { this.pagesFound(); } catch (e) { if (e.say) throw e; } }   // the packs are scrambled too
    for (const num of packs) try { this.pack(num)?.nums.forEach((n, index) => { if (!this.where.has(n)) inPacks.set(n, { pack: num, index }); }); } catch (e) { if (e.say) throw e; }
    for (const [n, w] of inPacks) this.where.set(n, w);
    if (!isDict(this.get(this.trailer.get('Root')))) {
      for (const n of this.where.keys()) { const v = this.get(new Ref(n, 0)); if (isDict(v) && nameOf(this.get(v.get('Type'))) === 'Catalog') this.trailer.set('Root', new Ref(n, 0)); }
    }
  }
  /** The object written at this place: { num, gen, value }. */
  objectAt(at, secret = this.secret) {
    const lex = new Lexer(this.buf, at), num = lex.next(false), gen = lex.next(false), word = lex.next(false);
    if (typeof num !== 'number' || !(word instanceof Op) || word.op !== 'obj') return null;
    let value = lex.next();
    if (value instanceof Op || value === END) return { num, gen, value: null };
    if (isDict(value)) {
      lex.skip();
      const s = lex.at;
      if (latin(this.buf, s, s + 6) === 'stream') {
        let from = s + 6;
        if (this.buf[from] === 13) from++;
        if (this.buf[from] === 10) from++;
        let length = value.get('Length');
        if (length instanceof Ref) length = length.num === num ? -1 : this.get(length);
        let to = from + length;
        if (!(length >= 0) || to > this.buf.length || !/^\s*endstream/.test(latin(this.buf, to, to + 20))) {
          to = this.buf.indexOf('endstream', from);
          if (to < 0) to = this.buf.length;
          else { if (this.buf[to - 1] === 10) to--; if (this.buf[to - 1] === 13) to--; }
        }
        value = new Stream(value, this.buf.subarray(from, to));
      }
    }
    if (secret && num !== this.secretNum) value = this.open(value, num, gen, secret);
    return { num, gen, value };
  }
  open(value, num, gen, secret) {
    if (Buffer.isBuffer(value)) return secret(value, num, gen, true);
    if (Array.isArray(value)) return value.map((v) => this.open(v, num, gen, secret));
    if (isDict(value)) return new Map([...value].map(([k, v]) => [k, this.open(v, num, gen, secret)]));
    if (value instanceof Stream) {
      if (nameOf(value.dict.get('Type')) === 'XRef') return value;
      const own = [value.dict.get('Filter')].flat().some((f) => nameOf(f) === 'Crypt');
      return new Stream(this.open(value.dict, num, gen, secret), own ? value.bytes : secret(value.bytes, num, gen, false));
    }
    return value;
  }
  pack(num) {
    if (this.packs.has(num)) return this.packs.get(num);
    this.packs.set(num, null);
    const w = this.where.get(num), s = w && !w.pack ? this.fetch(num, w) : null;
    if (!(s instanceof Stream)) return null;
    const data = this.unpack(s), n = Math.min(this.get(s.dict.get('N')) || 0, 1e6), first = this.get(s.dict.get('First')) || 0;
    const lex = new Lexer(data), nums = [], at = [];
    for (let i = 0; i < n; i++) { const a = lex.next(false), b = lex.next(false); if (typeof a !== 'number' || typeof b !== 'number') break; nums.push(a); at.push(first + b); }
    const got = { nums, at, data };
    this.packs.set(num, got);
    return got;
  }
  fetch(num, w) {
    let got = this.objectAt(w.at);
    if (got?.num !== num && this.base) got = this.objectAt(w.at + this.base);
    if (got && got.num !== num) got = null;
    if (!got) {                                                            // the table is wrong about this one: look for it
      this.spare ??= this.objectsSeen();
      const seen = this.spare.get(num);
      got = seen && seen.at !== w.at ? this.objectAt(seen.at) : null;
    }
    return got?.num === num ? got.value : null;
  }
  /** What a value is, following references. */
  get(v) {
    for (let i = 0; v instanceof Ref; i++) {
      if (i > 30) return null;
      const { num } = v;
      if (this.cache.has(num)) { v = this.cache.get(num); continue; }
      const w = this.where.get(num);
      this.cache.set(num, null);                                          // an object that refers to itself
      let value = null;
      if (w?.pack !== undefined) {
        const pack = this.pack(w.pack), k = pack ? (pack.nums[w.index] === num ? w.index : pack.nums.indexOf(num)) : -1;
        if (k >= 0) { value = new Lexer(pack.data, pack.at[k]).next(); if (value instanceof Op || value === END) value = null; }
      } else if (w) value = this.fetch(num, w);
      this.cache.set(num, value);
      v = value;
    }
    return v ?? null;
  }
  /** The bytes of a stream. '' when it is a picture's own format. */
  unpack(stream) {
    let data = stream.bytes;
    const filters = [this.get(stream.dict.get('Filter') ?? stream.dict.get('F'))].flat().map((f) => nameOf(this.get(f))).filter(Boolean);
    const params = [this.get(stream.dict.get('DecodeParms') ?? stream.dict.get('DP'))].flat().map((p) => this.get(p));
    filters.forEach((f, i) => {
      const p = isDict(params[i]) ? params[i] : new Map(), n = (k, d) => { const x = this.get(p.get(k)); return typeof x === 'number' ? x : d; };
      const after = (d) => unpredict(d, n('Predictor', 1), n('Colors', 1), n('BitsPerComponent', 8), n('Columns', 1));
      if (f === 'FlateDecode' || f === 'Fl') data = after(inflate(data));
      else if (f === 'LZWDecode' || f === 'LZW') data = after(lzw(data, n('EarlyChange', 1)));
      else if (f === 'ASCII85Decode' || f === 'A85') data = ascii85(data);
      else if (f === 'ASCIIHexDecode' || f === 'AHx') data = new Lexer(Buffer.concat([Buffer.from('<'), data, Buffer.from('>')])).hex();
      else if (f === 'RunLengthDecode' || f === 'RL') data = runLength(data);
      else if (f !== 'Crypt') data = Buffer.alloc(0);
    });
    this.unpacked += data.length;
    if (this.unpacked > MOST_IN_ALL) throw tooBig();
    return data;
  }
  listPages() {
    const out = [], seen = new Set(), root = this.get(this.trailer.get('Root'));
    const walk = (ref, from, depth) => {
      if (ref instanceof Ref) { if (seen.has(ref.num)) return; seen.add(ref.num); }
      const node = this.get(ref);
      if (!isDict(node) || depth > 60 || out.length >= MOST_PAGES) return;
      const resources = node.get('Resources') ?? from, kids = this.get(node.get('Kids'));
      if (Array.isArray(kids) && nameOf(this.get(node.get('Type'))) !== 'Page') for (const k of kids) walk(k, resources, depth + 1);
      else out.push({ node, resources });
    };
    walk(root?.get?.('Pages'), null, 0);
    return out;
  }
}

// ---- fonts ---------------------------------------------------------------------------
const fromUtf16 = (b) => { let s = ''; for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode(b[i] << 8 | b[i + 1]); return s; };
const code = (b) => b.reduce((n, x) => n * 256 + x, 0);

/** A table from character codes to text (or to glyph numbers), as written in the file. */
function readCmap(data) {
  const lex = new Lexer(data), map = new Map(), sizes = [];
  let stack = [], left = 2e5;
  for (let t; (t = lex.next(false)) !== END;) {
    if (!(t instanceof Op)) { stack.push(t); if (stack.length > 5000) stack.shift(); continue; }
    if (/^begin(bf|cid|codespace)/.test(t.op)) stack = [];
    else if (t.op === 'endcodespacerange') for (let i = 0; i + 1 < stack.length; i += 2) { if (Buffer.isBuffer(stack[i]) && Buffer.isBuffer(stack[i + 1])) sizes.push({ bytes: stack[i].length, from: stack[i], to: stack[i + 1] }); }
    else if (t.op === 'endbfchar') for (let i = 0; i + 1 < stack.length; i += 2) { if (Buffer.isBuffer(stack[i]) && Buffer.isBuffer(stack[i + 1])) map.set(code(stack[i]), fromUtf16(stack[i + 1])); }
    else if (t.op === 'endbfrange') for (let i = 0; i + 2 < stack.length; i += 3) {
      const [a, b, to] = stack.slice(i, i + 3);
      if (!Buffer.isBuffer(a) || !Buffer.isBuffer(b)) continue;
      const from = code(a), last = Math.min(code(b), from + 65535);
      if (Array.isArray(to)) to.forEach((v, k) => { if (Buffer.isBuffer(v) && from + k <= last) map.set(from + k, fromUtf16(v)); });
      else if (Buffer.isBuffer(to)) {
        const text = fromUtf16(to), head = text.slice(0, -1), end = text.charCodeAt(text.length - 1);
        for (let k = 0; from + k <= last && left-- > 0; k++) map.set(from + k, head + String.fromCharCode(end + k));
      }
    }
    if (t.op.startsWith('end')) stack = [];
  }
  return { map, sizes };
}

/** glyph number -> character, from the character table inside a TrueType font. */
function glyphsOfTrueType(data) {
  const out = new Map();
  try {
    let tables = data.readUInt16BE(4), cmap = 0;
    for (let i = 0; i < tables; i++) if (latin(data, 12 + i * 16, 16 + i * 16) === 'cmap') cmap = data.readUInt32BE(20 + i * 16);
    if (!cmap) return out;
    tables = data.readUInt16BE(cmap + 2);
    const subs = [];
    for (let i = 0; i < tables; i++) subs.push({ plat: data.readUInt16BE(cmap + 4 + i * 8), enc: data.readUInt16BE(cmap + 6 + i * 8), at: cmap + data.readUInt32BE(cmap + 8 + i * 8) });
    const add = (g, c) => { if (g && c >= 32 && !out.has(g)) out.set(g, String.fromCodePoint(c)); };
    for (const { at } of subs.filter((s) => s.plat === 0 || (s.plat === 3 && s.enc !== 0))) {
      const format = data.readUInt16BE(at);
      if (format === 4) {
        const n = data.readUInt16BE(at + 6) / 2;
        for (let s = 0; s < n; s++) {
          const end = data.readUInt16BE(at + 14 + s * 2), start = data.readUInt16BE(at + 16 + n * 2 + s * 2), delta = data.readUInt16BE(at + 16 + n * 4 + s * 2), ro = at + 16 + n * 6 + s * 2, range = data.readUInt16BE(ro);
          for (let c = start; c <= end && c < 0xffff; c++) {
            let g = c;
            if (range) { g = data.readUInt16BE(ro + range + (c - start) * 2); if (!g) continue; }
            add((g + delta) & 0xffff, c);
          }
        }
      } else if (format === 12) {
        const n = Math.min(data.readUInt32BE(at + 12), 20000);
        for (let s = 0; s < n; s++) {
          const start = data.readUInt32BE(at + 16 + s * 12), end = data.readUInt32BE(at + 20 + s * 12), g = data.readUInt32BE(at + 24 + s * 12);
          for (let c = start; c <= end && c - start < 70000 && c < 0x110000; c++) add(g + c - start, c);
        }
      }
    }
  } catch { /* a damaged font: what was found so far */ }
  return out;
}

// Chinese, Japanese and Korean fonts can be written in a national code instead of glyph numbers.
const NATIONAL = [[/^(GBK|GBKp|GBK2K|GBpc|GB)-?EUC|^GBK/, 'gb18030'], [/^(ETen|B5pc|HKscs|ETenms)-?B5|^B5pc/, 'big5'], [/RKSJ/, 'shift_jis'], [/^KSC/, 'euc-kr'], [/^EUC-/, 'euc-jp']];
const twoByte = (dec) => (b) => { try { return dec.decode(b); } catch { return ''; } };

/** What a font does with the bytes of a string: chars(bytes) -> [{ text, width (of 1 em), space }]. */
function makeFont(pdf, dict) {
  const get = (v) => pdf.get(v), sub = nameOf(get(dict.get('Subtype'))), out = { unknown: 0 };
  let to = null;
  const tu = get(dict.get('ToUnicode'));
  if (tu instanceof Stream) try { to = readCmap(pdf.unpack(tu)); } catch (e) { if (e.say) throw e; }
  if (to && !to.map.size) to = null;

  if (sub === 'Type0') {
    const child = get(get(dict.get('DescendantFonts'))?.[0]) ?? new Map(), enc = get(dict.get('Encoding'));
    const encName = nameOf(enc), desc = get(child.get('FontDescriptor'));
    const widths = new Map(), W = get(child.get('W')), dw = get(child.get('DW'));
    if (Array.isArray(W)) for (let i = 0; i < W.length;) {
      const a = get(W[i]), b = get(W[i + 1]);
      if (Array.isArray(b)) { b.forEach((w, k) => widths.set(a + k, get(w))); i += 2; }
      else { const w = get(W[i + 2]); for (let c = a; c <= b && c - a < 70000; c++) widths.set(c, w); i += 3; }
    }
    const widthOf = (cid) => { const w = widths.get(cid); return (typeof w === 'number' ? w : typeof dw === 'number' ? dw : 1000) / 1000; };
    const national = NATIONAL.find(([re]) => re.test(encName))?.[1], ucs = /UCS2|UTF16/.test(encName);
    let glyphs = null;
    const file = !to && isDict(desc) ? get(desc.get('FontFile2')) : null;
    if (file instanceof Stream && !national && !ucs) {
      glyphs = glyphsOfTrueType(pdf.unpack(file));
      const own = get(child.get('CIDToGIDMap'));
      if (own instanceof Stream) { const m = pdf.unpack(own), by = new Map(); for (let c = 0; c * 2 + 1 < m.length; c++) { const g = glyphs.get(m[c * 2] << 8 | m[c * 2 + 1]); if (g) by.set(c, g); } glyphs = by; }
    }
    const decode = national ? twoByte(new TextDecoder(national)) : null;
    const lead = (b) => (national === 'shift_jis' ? (b >= 0x81 && b <= 0x9f) || b >= 0xe0 : b >= 0x81);
    const inner = enc instanceof Stream ? readCmap(pdf.unpack(enc)).sizes : to?.sizes ?? [];
    const oneByte = !national && !ucs && !encName.startsWith('Identity') && inner.length > 0 && inner.every((s) => s.bytes === 1);
    out.chars = (b) => {
      const got = [];
      for (let i = 0; i < b.length;) {
        const size = oneByte ? 1 : national && !lead(b[i]) ? 1 : 2, part = b.subarray(i, i + size), c = code(part);
        i += size;
        let text = to?.map.get(c);
        if (text === undefined) text = ucs ? fromUtf16(part) : decode ? decode(part) : glyphs?.get(c);
        if (text === undefined) { out.unknown++; text = '\ufffd'; }
        got.push({ text, width: national ? (size === 1 ? 0.5 : 1) : ucs && !widths.size ? 1 : widthOf(c), space: size === 1 && c === 32 });
      }
      return got;
    };
    out.vertical = encName.endsWith('-V');
    return out;
  }

  const base = nameOf(get(dict.get('BaseFont'))).replace(/^[A-Z]{6}\+/, ''), desc = get(dict.get('FontDescriptor')), enc = get(dict.get('Encoding'));
  const flags = isDict(desc) ? get(desc.get('Flags')) || 0 : 0, embedded = isDict(desc) && ['FontFile', 'FontFile2', 'FontFile3'].some((k) => desc.has(k));
  const symbol = /^Symbol/i.test(base) ? 'Symbol' : /Dingbats/i.test(base) ? 'ZapfDingbats' : '';
  const baseName = enc instanceof Name ? enc.name : isDict(enc) ? nameOf(get(enc.get('BaseEncoding'))) : '';
  const table = [...(BASE_ENCODINGS[symbol || baseName] ?? (sub === 'TrueType' ? BASE_ENCODINGS.WinAnsiEncoding : BASE_ENCODINGS.StandardEncoding))];
  const differs = isDict(enc) ? get(enc.get('Differences')) : null, strange = new Set();
  if (Array.isArray(differs)) {
    let at = 0;
    for (const d of differs.map(get)) {
      if (typeof d === 'number') { at = d; continue; }
      if (!(d instanceof Name) || at > 255) continue;
      const text = glyphText(d.name);
      if (text !== undefined) { table[at] = text; strange.delete(at); } else { table[at] = undefined; strange.add(at); }
      at++;
    }
  }
  // a part of a font with codes of its own and no word on what they mean: nothing to go by, unless it is TrueType
  if (!to && !enc && embedded && !symbol && (flags & 4)) {
    const file = get(desc.get('FontFile2')), glyphs = file instanceof Stream ? symbolCodes(pdf.unpack(file)) : null;
    if (glyphs?.size) for (let c = 0; c < 256; c++) table[c] = glyphs.get(c) ?? table[c];
  }
  const first = get(dict.get('FirstChar')) || 0, W = get(dict.get('Widths')), missing = isDict(desc) ? get(desc.get('MissingWidth')) : 0;
  const matrix = sub === 'Type3' ? get(dict.get('FontMatrix'))?.map?.(get) : null, unit = matrix && matrix[0] ? Math.abs(matrix[0]) : 0.001;
  const own = /courier|mono|consol/i.test(base) ? () => 600 : (c) => (/times|serif|roman|georgia|garamond/i.test(base) && !/sans/i.test(base) ? TIMES : HELVETICA)[c - 32] ?? 556;
  out.chars = (b) => Array.from(b, (c) => {
    let text = to?.map.get(c);
    if (text === undefined) text = table[c];
    if (text === undefined || (sub === 'Type3' && !to && strange.has(c))) { out.unknown++; text = c < 32 && !strange.has(c) ? '' : '\ufffd'; }
    const w = Array.isArray(W) ? get(W[c - first]) : undefined;
    return { text, width: (typeof w === 'number' ? w : Array.isArray(W) ? missing || 0 : own(c)) * unit, space: c === 32 };
  });
  return out;
}
/** character code -> text for a TrueType font with its own codes (its table for "symbols", 0xF000 on). */
function symbolCodes(data) {
  const out = new Map(), byGlyph = glyphsOfTrueType(data);
  try {
    const tables = data.readUInt16BE(4); let cmap = 0;
    for (let i = 0; i < tables; i++) if (latin(data, 12 + i * 16, 16 + i * 16) === 'cmap') cmap = data.readUInt32BE(20 + i * 16);
    for (let i = 0; cmap && i < data.readUInt16BE(cmap + 2); i++) {
      const at = cmap + data.readUInt32BE(cmap + 8 + i * 8);
      if (data.readUInt16BE(at) === 0) for (let c = 32; c < 256; c++) { const t = byGlyph.get(data[at + 6 + c]); if (t) out.set(c, t); }
    }
  } catch { /* what was found so far */ }
  return out;
}

// ---- drawing instructions ----------------------------------------------------------------
const times = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];

/** Runs the instructions and hands every string drawn to put({ text, x, y, end, size }). */
function run(pdf, data, resources, put, state, depth = 0) {
  const get = (v) => pdf.get(v), res = get(resources), lex = new Lexer(data);
  const part = (kind, name) => get(get(res?.get?.(kind))?.get?.(name));
  const saved = []; let args = [], tm = [1, 0, 0, 1, 0, 0], line = tm, s = state;
  const n = (i) => (typeof args[i] === 'number' ? args[i] : 0);
  const next = (x, y) => { line = times([1, 0, 0, 1, x, y], line); tm = line; };
  const show = (bytes) => {
    if (!Buffer.isBuffer(bytes) || !s.font) return;
    if (bytes.length > 200000) bytes = bytes.subarray(0, 200000);           // no line of text is that long
    let text = '', startM = null, adv = 0;
    const flush = () => {
      if (!startM) return;
      const m = startM, ux = m[0], uy = m[1], long = Math.hypot(ux, uy) || 1, high = Math.hypot(m[2], m[3]) || long;
      const c = ux / long, d = uy / long;
      // along the direction of writing, and across it: a page can be turned
      put({ text, x: m[4] * c + m[5] * d, y: -m[4] * d + m[5] * c, w: adv, size: s.size * high, turn: Math.round(Math.atan2(uy, ux) * 60) });
      text = ''; startM = null; adv = 0;
    };
    for (const ch of s.font.chars(bytes)) {
      const m = times([s.wide, 0, 0, 1, 0, s.rise], times(tm, s.ctm));
      const w = (ch.width * s.size + s.charGap + (ch.space ? s.wordGap : 0)) * s.wide;
      const long = Math.hypot(m[0], m[1]) / (Math.abs(s.wide) || 1);
      startM ??= m;
      text += ch.text;
      // a gap put after every letter belongs to the word: the visible width is what counts for the last one
      adv += w * long;
      tm = s.font.vertical ? times([1, 0, 0, 1, 0, -s.size], tm) : times([1, 0, 0, 1, w, 0], tm);
    }
    adv -= s.charGap * s.wide * (startM ? Math.hypot(startM[0], startM[1]) / (Math.abs(s.wide) || 1) : 0);
    flush();
  };
  for (let steps = 0, t; (t = lex.next(false)) !== END;) {
    if (!(t instanceof Op)) { args.push(t); if (args.length > 200) args.shift(); continue; }
    if (++steps > 5e6) throw tooBig();
    switch (t.op) {
      case 'q': if (saved.length < 1000) saved.push(s); s = { ...s }; break;
      case 'Q': if (saved.length) s = saved.pop(); break;
      case 'cm': s = { ...s, ctm: times(args.slice(-6).map((_, i, a) => (typeof a[i] === 'number' ? a[i] : 0)).concat([1, 0, 0, 1, 0, 0]).slice(0, 6), s.ctm) }; break;
      case 'BT': tm = line = [1, 0, 0, 1, 0, 0]; break;
      case 'Tf': {
        const name = nameOf(args.at(-2)); s = { ...s, size: typeof args.at(-1) === 'number' ? args.at(-1) : 1 };
        const dict = part('Font', name);
        if (isDict(dict)) { if (!pdf.fonts.has(dict)) pdf.fonts.set(dict, makeFont(pdf, dict)); s.font = pdf.fonts.get(dict); }
        else s.font = pdf.fallback ??= makeFont(pdf, new Map([['Subtype', new Name('Type1')], ['BaseFont', new Name('Helvetica')], ['Encoding', new Name('WinAnsiEncoding')]]));
        break;
      }
      case 'Tc': s = { ...s, charGap: n(0) }; break;
      case 'Tw': s = { ...s, wordGap: n(0) }; break;
      case 'Tz': s = { ...s, wide: n(0) / 100 || 1 }; break;
      case 'TL': s = { ...s, leading: n(0) }; break;
      case 'Ts': s = { ...s, rise: n(0) }; break;
      case 'Td': next(n(0), n(1)); break;
      case 'TD': s = { ...s, leading: -n(1) }; next(n(0), n(1)); break;
      case 'Tm': if (args.length >= 6) { args = args.slice(-6); tm = line = [n(0), n(1), n(2), n(3), n(4), n(5)]; } break;
      case 'T*': next(0, -s.leading); break;
      case 'Tj': show(args.at(-1)); break;
      case "'": next(0, -s.leading); show(args.at(-1)); break;
      case '"': s = { ...s, wordGap: n(0), charGap: n(1) }; next(0, -s.leading); show(args.at(-1)); break;
      case 'TJ': for (const a of Array.isArray(args.at(-1)) ? args.at(-1) : []) {
        if (typeof a === 'number') tm = times(s.font?.vertical ? [1, 0, 0, 1, 0, -a / 1000 * s.size] : [1, 0, 0, 1, -a / 1000 * s.size * s.wide, 0], tm);
        else show(a);
      } break;
      case 'Do': {
        const x = part('XObject', nameOf(args.at(-1)));
        if (x instanceof Stream && nameOf(get(x.dict.get('Subtype'))) === 'Image') pdf.pictures = true;
        else if (x instanceof Stream && depth < 12) drawForm(pdf, x, resources, put, s, depth);
        break;
      }
      case 'BI': {                                                        // a picture in the middle of the instructions
        pdf.pictures = true;
        const text = latin(data, lex.at, Math.min(data.length, lex.at + 4000)), id = text.search(/\bID[\s]/);
        if (id < 0) break;
        let at = lex.at + id + 3;
        for (;;) {
          at = data.indexOf('EI', at);
          if (at < 0) { at = data.length; break; }
          if (SPACE[data[at - 1]] && (at + 2 >= data.length || SPACE[data[at + 2]]) && !/[^\t\n\r -~]/.test(latin(data, at + 2, at + 12))) { at += 2; break; }
          at += 2;
        }
        lex.at = at;
        break;
      }
      default:
    }
    args = [];
  }
}
function drawForm(pdf, form, resources, put, state, depth) {
  if (pdf.formsDrawn++ > 20000) return;
  const m = pdf.get(form.dict.get('Matrix'))?.map?.((v) => pdf.get(v));
  run(pdf, pdf.unpack(form), form.dict.get('Resources') ?? resources, put, { ...state, ctm: Array.isArray(m) && m.length === 6 ? times(m, state.ctm) : state.ctm }, depth + 1);
}

// ---- from pieces to lines and paragraphs ---------------------------------------------------
const HAN = /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;
const joinWith = (a, b) => (HAN.test(a.at(-1) ?? '') && HAN.test(b[0] ?? '') ? '' : ' ');

/** The lines of a page in the order they were drawn: { text, x, y, end, size, cells }. */
function toLines(pieces) {
  const lines = []; let now = null;
  for (const p of pieces) {
    if (!p.text) continue;
    const size = p.size || 1;
    // the same letters once more in (nearly) the same place: a shadow, or bold made by drawing twice
    if (now && p.text.trim() && now.last.some((l) => l.text === p.text && Math.abs(l.x - p.x) < size * 0.12 && Math.abs(l.y - p.y) < size * 0.12)) continue;
    const same = now && p.turn === now.turn && Math.abs(p.y - now.y) < Math.max(size, now.size) * 0.45 && p.x > now.end - Math.max(size, now.size) * 1.2 && p.x < now.end + 2000;
    if (!same) {
      if (!p.text.trim()) continue;
      now = { text: p.text, x: p.x, y: p.y, end: p.x + p.w, size, turn: p.turn, last: [p] };
      lines.push(now);
      continue;
    }
    // a small raised number behind a word is the mark of a footnote: "2,500" and a 1 are not 25001
    if (size < now.size * 0.85 && p.y > now.y + now.size * 0.1 && /^\s*\d{1,3}\s*$/.test(p.text) && /\S$/.test(now.text)) { now.text += p.text.trim().replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]); now.end = Math.max(now.end, p.x + p.w); continue; }
    const gap = p.x - now.end, em = Math.min(size, now.size) || 1;
    // "4.2" and, further on, its clause: the lines after it start below the clause, not below the number
    if (gap > em * 0.18 && now.start === undefined && p.text.trim() && NUMBERED.test(now.text.trim())) { now.text = `${now.text.trim()} `; now.start = p.x; }
    else if (gap > em * 1.8 && p.text.trim() && now.text.trim()) now.text = `${now.text.trimEnd()}   `;                  // the next cell of a table
    else if (gap > em * 0.18 && !/\s$/.test(now.text) && !/^\s/.test(p.text) && !(HAN.test(now.text.at(-1)) && HAN.test(p.text[0]))) now.text += ' ';
    now.text += p.text;
    if (p.text.trim()) { if (size > now.size * 0.8) { if (size > now.size) now.y = p.y; now.size = Math.max(now.size, size); } now.end = Math.max(now.end, p.x + p.w); }
    now.last.push(p); if (now.last.length > 6) now.last.shift();
  }
  for (const l of lines) l.text = l.text.replace(/[\u00a0\t\r\n\u2000-\u200a]/g, ' ').replace(/[\u00ad\u200b-\u200d\ufeff\u0000-\u0008\u000b\u000e-\u001f]/g, '').replace(/ {4,}/g, '   ').trim();
  return lines.filter((l) => l.text && !/^[•●▪■◦·‣\s]+$/u.test(l.text));                // a bullet drawn apart from its line says nothing
}
/** Pieces of one row drawn at different times (a table drawn column by column, a form's fields) go together. */
function rows(lines) {
  const out = [];
  for (const l of lines) {
    const mate = l.field && out.find((o) => o.turn === l.turn && Math.abs(o.y - l.y) < Math.max(o.size, l.size) * 0.6);
    if (mate) { mate.text = mate.x <= l.x ? `${mate.text} ${l.text}` : `${l.text} ${mate.text}`; mate.end = Math.max(mate.end, l.end); mate.x = Math.min(mate.x, l.x); } else out.push(l);
  }
  return out;
}

const NUMBERED = /^(?:[•●▪‣◦·*–—-]|\(?[0-9]{1,3}[.)]|\(?[a-z][.)]|\([ivx]+\)|[0-9]+(?:\.[0-9]+)+(?:\([a-z0-9]\))?\.?)$/u;
const BULLET = /^(?:[•●▪‣◦·*–—-]|\(?[0-9]{1,3}[.)]|\(?[a-z][.)]|\([ivx]+\)|[0-9]+(?:\.[0-9]+)+(?:\([a-z0-9]\))?\.?|第[一二三四五六七八九十百0-9]+[条條章节節]|[一二三四五六七八九十]+、|[（(][一二三四五六七八九十0-9]+[)）])(?:\s|$|(?<=[、）)条條章节節]))/u;
/** Lines that belong to one sentence are joined; a new paragraph, heading, row or bullet stays on a line of its own. */
function toParagraphs(lines, words) {
  if (!lines.length) return '';
  const out = [];
  let text = lines[0].text, before = null;
  // how far down the next line of the same paragraph usually is
  const steps = lines.slice(1).map((l, i) => (lines[i].y - l.y) / (lines[i].size || 1)).filter((d) => d > 0.8 && d < 3).sort((a, b) => a - b);
  const usual = steps.length ? steps[Math.floor(steps.length * 0.3)] : 1.2;
  const rights = lines.map((l) => l.end);
  for (let i = 1; i <= lines.length; i++) {
    const a = lines[i - 1], b = lines[i];
    if (!b) { out.push(text); break; }
    const down = (a.y - b.y) / (a.size || 1), room = Math.max(...rights.slice(Math.max(0, i - 6), i + 6).filter((_, k) => { const l = lines[Math.max(0, i - 6) + k]; return Math.abs(l.x - a.x) < a.size * 6 || Math.abs((l.start ?? l.x) - (a.start ?? a.x)) < a.size * 2; }), a.end) - a.end;
    const firstWord = b.text.split(' ')[0].length * a.size * 0.5;
    const goesOn = a.turn === b.turn && down > 0.5 && down < Math.max(usual * 1.35, 1.35) && Math.abs(a.size - b.size) < a.size * 0.12
      && (a.text.length >= 25 || /^\p{Ll}/u.test(b.text) || !/\p{Ll}/u.test(a.text + b.text) && a.text.length >= 10)                     // two short lines are a list or an address, unless the second plainly goes on
      && !BULLET.test(b.text) && !/ {3}/.test(a.text) && !/ {3}/.test(b.text)
      && b.x < (a.start ?? a.x) + a.size * 3.2 && b.x > a.x - a.size * (before === null || BULLET.test(a.text) ? 4 : 3)
      && room < Math.max(firstWord + a.size * 1.2, a.size * 2.5);                                                                        // the line was full: its next word had no room
    if (!goesOn) { out.push(text); text = down > usual * 1.35 || down < 0 ? `\n${b.text}` : b.text; before = null; continue; }
    before = a;
    const cut = text.match(/([\p{L}]{2,})[-\u2010]$/u), rest = b.text.match(/^\p{Ll}+/u);
    if (cut && rest) {                                                     // "agree-" "ment": one word, unless it is written with the hyphen elsewhere
      const whole = (cut[1] + rest[0]).toLowerCase(), hyphened = `${cut[1]}-${rest[0]}`.toLowerCase();
      text = ((words.has(hyphened) && !words.has(whole)) || /^(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)$/i.test(cut[1]) ? text : text.slice(0, -1)) + b.text;
    } else text += joinWith(text, b.text) + b.text;
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// "Page 3 of 6", "3/6", "- 3 -", 第3页
const PAGE_NUMBER = /(?:\b(?:page|seite|pagina|página|pg\.?|p\.)\s*)?\d{1,4}\s*(?:of|von|de|di|sur|van|\/)\s*\d{1,4}\b|\b(?:page|seite|pagina|página)\s*\d{1,4}\b|第\s*\d{1,4}\s*[页頁](?:\s*[，,/]?\s*共\s*\d{1,4}\s*[页頁])?/giu;
/** Headers and footers: a line that stands at the top or bottom of most pages is kept once, where it comes first.
 *  Only page numbers may differ: "Net pay: 2,311.40" at the foot of every payslip is not a footer. */
function withoutRunningLines(pages) {
  const full = pages.filter((p) => p.length);
  if (full.length < 3) return pages;
  const bare = (l) => (/^[-–—\s]*\d{1,4}[-–—\s]*$/.test(l.text) ? '#' : l.text.replace(PAGE_NUMBER, '#').replace(/\s+/g, ' ').trim());
  const key = (l) => `${bare(l)}|${Math.round(l.y / 4)}`, seen = new Map(), shown = new Set();
  const edge = (p) => { const ys = p.map((l) => l.y), top = Math.max(...ys), low = Math.min(...ys), room = (top - low) * 0.08; return p.filter((l) => l.y >= top - room || l.y <= low + room); };
  for (const p of full) for (const k of new Set(edge(p).map(key))) seen.set(k, (seen.get(k) ?? 0) + 1);
  const often = new Set([...seen].filter(([, n]) => n >= Math.max(3, full.length * 0.4)).map(([k]) => k));
  return pages.map((p) => {
    const at = new Set(p.length ? edge(p) : []);
    const left = p.filter((l) => { const k = key(l); if (!at.has(l) || !often.has(k)) return true; if (/^[#\s|·-]*$/.test(bare(l)) || shown.has(k)) return false; shown.add(k); return true; });
    return left.length ? left : p;
  });
}

/** The text of a PDF: { pages: [text], empty: [numbers of pages with pictures and no text], unreadable: [numbers],
 *  partly: [pages with some letters that could not be read, "[?]" in the text], damaged: [pages that may be incomplete] }. */
export function readPdf(buf) {
  if (buf.subarray(0, 1024).indexOf('%PDF-') < 0) throw Object.assign(new Error('not a PDF'), { say: 'broken' });
  const pdf = new Pdf(buf), got = [], empty = [], unreadable = [], partly = [], damaged = [];
  pdf.fonts = new Map(); pdf.formsDrawn = 0;
  let size = 0;
  for (const [i, { node, resources }] of pdf.pages.entries()) {
    const pieces = []; pdf.pictures = false; hurt = false;
    let where = pieces;
    const put = (p) => { if ((size += p.text.length) > MOST_TEXT) throw tooBig(); where.push(p); };
    const start = () => ({ ctm: [1, 0, 0, 1, 0, 0], font: null, size: 1, charGap: 0, wordGap: 0, wide: 1, leading: 0, rise: 0 });
    const fields = [];
    try {
      const contents = [pdf.get(node.get('Contents'))].flat().map((c) => pdf.get(c)).filter((c) => c instanceof Stream);
      run(pdf, Buffer.concat(contents.flatMap((c) => [pdf.unpack(c), Buffer.from('\n')])), resources, put, start());
    } catch (e) { if (e.say) throw e; hurt = true; }                      // a damaged page: what came before the damage
    try {
      for (const ref of pdf.get(node.get('Annots')) ?? []) {               // what was filled in on a form
        const a = pdf.get(ref);
        if (!isDict(a) || !['Widget', 'FreeText'].includes(nameOf(pdf.get(a.get('Subtype')))) || (pdf.get(a.get('F')) & 2)) continue;
        let look = pdf.get(pdf.get(a.get('AP'))?.get?.('N'));
        if (isDict(look)) look = pdf.get(look.get(nameOf(pdf.get(a.get('AS')))));
        const rect = pdf.get(a.get('Rect'))?.map?.((v) => pdf.get(v));
        if (!Array.isArray(rect)) continue;
        if (!(look instanceof Stream)) {                                     // filled in, and left to the reader to draw
          let from = a, value; for (let up = 0; isDict(from) && up < 8 && value === undefined; up++, from = pdf.get(from.get('Parent'))) value = pdf.get(from.get('V')) ?? undefined;
          if (!Buffer.isBuffer(value) || !value.length) continue;
          const text = (value[0] === 0xfe && value[1] === 0xff ? new TextDecoder('utf-16be').decode(value) : value.latin1Slice()).replace(/\s+/g, ' ').trim().slice(0, 5000), x = Math.min(rect[0], rect[2]), low = Math.min(rect[1], rect[3]), high = Math.abs(rect[3] - rect[1]);
          if (text) fields.push({ text, x, y: high > 24 ? low + high - 12 : low + (high - 10) / 2 + 2, end: x + text.length * 5, size: 10, turn: 0, field: true });
          continue;
        }
        const box = pdf.get(look.dict.get('BBox'))?.map?.((v) => pdf.get(v)) ?? [0, 0, 0, 0];
        where = [];
        drawForm(pdf, look, null, put, { ...start(), ctm: [1, 0, 0, 1, Math.min(rect[0], rect[2]) - box[0], Math.min(rect[1], rect[3]) - box[1]] }, 0);
        fields.push(...toLines(where).map((l) => ({ ...l, field: true })));
      }
    } catch (e) { if (e.say) throw e; }
    const lines = rows([...toLines(pieces), ...fields]), all = lines.map((l) => l.text).join('');
    const odd = (all.match(/[\ufffd\ue000-\uf8ff]/g) ?? []).length;
    if (hurt) damaged.push(i + 1);
    // right-to-left letters are stored in the order they are seen, which would be read backwards
    const letters = (all.match(/\p{L}/gu) ?? []).length, turned = (all.match(/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/g) ?? []).length;
    if (!all.trim()) { if (pdf.pictures) empty.push(i + 1); got.push([]); }
    else if (odd > all.length * 0.3 || turned > letters * 0.3) { unreadable.push(i + 1); got.push([]); }
    else {
      // a letter that cannot be read is marked, for "1250" could be hidden there; a lone sign of a font of symbols is a bullet or an icon
      const marked = lines.map((l) => ({ ...l, text: l.text.replace(/\ufffd+|[\ue000-\uf8ff]{2,}|(?<=[\p{L}\d])[\ue000-\uf8ff](?=[\p{L}\d])/gu, '[?]').replace(/[\ue000-\uf8ff]/g, ' ').replace(/^ +/, '') })).filter((l) => l.text);
      if (marked.some((l) => l.text.includes('[?]'))) partly.push(i + 1);
      got.push(marked);
    }
  }
  const pages = withoutRunningLines(got), words = new Set();
  for (const p of pages) for (const l of p) for (const w of l.text.toLowerCase().match(/\p{L}+(?:-\p{L}+)*/gu) ?? []) words.add(w);
  return { pages: pages.map((p) => toParagraphs(p, words)), empty, unreadable, partly, damaged };
}
