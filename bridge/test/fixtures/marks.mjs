// Finding a made-up word again, in whatever way it was written down: as it is, in any case, inside JSON or an address,
// as Windows text (two bytes a letter), or as base64. Not in something compressed or encrypted.
const plain = (mark) => [...new Set([mark, JSON.stringify(mark).slice(1, -1), encodeURIComponent(mark), [...mark].map((c) => (c > '~' ? `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}` : c)).join('')])].map((s) => s.toLowerCase());
/** The middle of the mark's base64, for each of the three places it can start at. */
const base64 = (mark) => [0, 1, 2].map((n) => { const b = Buffer.concat([Buffer.alloc(n), Buffer.from(mark)]); return b.subarray(0, b.length - b.length % 3).toString('base64').slice(n ? 4 : 0); }).filter((s) => s.length >= 8);
const known = new Map(), waysOf = (mark) => { if (!known.has(mark)) known.set(mark, { plain: plain(mark), base64: base64(mark) }); return known.get(mark); };

/** Those of the marks that stand in data: a text, or bytes. */
export function marksIn(data, marks) {
  const bytes = typeof data === 'string' ? Buffer.from(data) : Buffer.isBuffer(data) ? data : ArrayBuffer.isView(data) ? Buffer.from(data.buffer, data.byteOffset, data.byteLength) : Buffer.from(String(data));
  const text = bytes.toString('utf8'), low = text.toLowerCase(), wide = bytes.includes(0) ? [bytes, bytes.subarray(1)].map((b) => b.toString('utf16le').toLowerCase()) : [];
  return marks.filter((m) => { const w = waysOf(m); return w.plain.some((s) => low.includes(s)) || wide.some((t) => t.includes(m.toLowerCase())) || w.base64.some((s) => text.includes(s) || text.includes(s.replaceAll('+', '-').replaceAll('/', '_'))); });
}
