import { filled } from './word.mjs';

// Reads a text file: finds out which characters its bytes stand for, and takes the marks out of Markdown.

/** The text in these bytes, or null when they are not text. Files saved by Notepad and by old
 *  programs do not say how they are written: UTF-8 is tried first, then the usual Chinese and
 *  Western ways, by what the bytes look like. */
export function decodeText(buf) {
  const as = (label, b = buf, fatal = false) => new TextDecoder(label, { fatal }).decode(b);
  if (buf[0] === 0xff && buf[1] === 0xfe) return as('utf-16le');
  if (buf[0] === 0xfe && buf[1] === 0xff) return as('utf-16be');
  const head = buf.subarray(0, 4000);
  let zeros = [0, 0]; head.forEach((b, i) => { if (!b) zeros[i % 2]++; });
  if (zeros[1] > head.length * 0.2 && zeros[0] < head.length * 0.02) return as('utf-16le');
  if (zeros[0] > head.length * 0.2 && zeros[1] < head.length * 0.02) return as('utf-16be');
  if (zeros[0] + zeros[1] > 0 || head.filter((b) => b < 9 || (b > 13 && b < 27)).length > head.length * 0.01) return null;   // a picture, a program
  try { return as('utf-8', buf, true); } catch { /* not UTF-8, or not all of it */ }
  const loose = as('utf-8'), lost = (loose.match(/\ufffd/g) ?? []).length, good = (loose.match(/[^\x00-\x7f\ufffd]/g) ?? []).length;
  if (good > lost * 4) return loose;                                       // a few broken bytes in it
  let pairs = 0, single = 0, low = 0;                                      // Chinese letters are two bytes, the first one high
  for (let i = 0; i < Math.min(buf.length, 200000); i++) {
    if (buf[i] < 0x80) continue;
    const next = buf[i + 1] ?? 0;
    if (buf[i] >= 0x81 && buf[i] <= 0xfe && (next >= 0xa1 || (next >= 0x40 && next <= 0x7e && buf[i + 2] !== 0x20))) { pairs++; if (next < 0x80) low++; i++; } else single++;
  }
  const letters = buf.reduce((n, b) => n + ((b | 32) >= 97 && (b | 32) <= 122 ? 1 : 0), 0);
  if (pairs > 4 && single < pairs * 0.05 && (low < pairs * 0.8 || !letters) && pairs * 2 > letters * 0.05) {
    for (const label of low > pairs * 0.12 ? ['big5', 'gb18030'] : ['gb18030', 'big5']) try { return as(label, buf, true); } catch { /* the next */ }
  }
  // letters mostly above 0xBF, one beside the other: Russian. Signs like ³ and ¿ inside words: Polish, Czech
  const high = buf.reduce((n, b) => n + (b >= 0xc0 ? 1 : 0), 0), west = as('windows-1252');
  if (high > letters) return as('windows-1251');
  return /\p{Ll}[³¹¿¾¼]|[³¹¿¾¼]\p{Ll}/u.test(west) ? as('windows-1250') : west;
}

function withoutComments(text) {
  let out = '', at = 0;
  for (let from; (from = text.indexOf('<!--', at)) >= 0;) { const to = text.indexOf('-->', from); if (to < 0) break; out += text.slice(at, from); at = to + 3; }
  return out + text.slice(at);
}
/** Markdown as it reads: the words without the marks. Lists, headings and tables keep their lines. */
export function plainMarkdown(text) {
  return withoutComments(text)
    .replace(/^---\r?\n(?:[ \t]*(?:[\w-]{1,40}:.*|- .*|#.*)?\r?\n){1,60}?---\r?\n/, '')                          // the notes some programs put in front
    .replace(/^[ \t]*(?:```|~~~).*$/gm, '')
    .replace(/^[ \t]*\|?(?:[ \t]*:?-{2,}:?[ \t]*\|)+[ \t]*(?::?-{2,}:?)?[ \t]*$/gm, '\u0000')     // the line under the head of a table
    .replace(/\n\u0000/g, '')
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row) => filled(row.split('|').map((c) => c.trim())).join('   '))
    .replace(/^[ \t]*(?:-[ \t]*){3,}$|^[ \t]*(?:\*[ \t]*){3,}$|^[ \t]*(?:_[ \t]*){3,}$|^=+[ \t]*$/gm, '')
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+(.*)$/gm, (_, words) => `\n${words.trimEnd().replace(/(?<!#)#+$/, '').trimEnd()}\n`)
    .replace(/^[ \t]*(?:>[ \t]?)+/gm, '')
    .replace(/^([ \t]*)[*+-][ \t]+\[( |x|X)\][ \t]+/gm, (_, s, x) => `${s}${x === ' ' ? '☐' : '☑'} `)
    .replace(/^([ \t]*)[*+-][ \t]+/gm, '$1• ')
    .replace(/!\[([^\]\n]{0,300})\]\([^)\n]{0,1000}\)/g, '$1')
    .replace(/\[([^\]\n]{1,300})\](?:\([^)\s]{0,1000}(?:[ \t]{1,9}"[^"\n]{0,300}")?\)|\[[^\]\n]{0,200}\])/g, '$1')
    .replace(/(\*\*|__)(?=\S)([\s\S]{0,500}?\S)\1/g, '$2')
    .replace(/(^|[^\w*])\*(?=[^\s*])([^*\n]*[^\s*])\*(?![\w*])/g, '$1$2')
    .replace(/(^|[^\w_])_(?=[^\s_])([^_\n]*[^\s_])_(?![\w_])/g, '$1$2')
    .replace(/~~(?=\S)(.*?\S)~~/g, '$1')
    .replace(/`+([^`\n]+)`+/g, '$1')
    .replace(/<\/?(?:br|p|b|i|em|strong|u|sub|sup|div|span|details|summary)\b[^>\n]{0,300}>/gi, ' ')
    .replace(/\\([\\`*_{}[\]()#+.!|~>-])/g, '$1');
}

/** Lines of a text that was broken at a fixed width (an e-mail, an old text file) go back together. */
export function unwrapped(text) {
  const lines = text.split('\n'), lengths = lines.map((l) => l.trimEnd().length).filter((n) => n > 0).sort((a, b) => a - b);
  const long = lengths[Math.floor(lengths.length * 0.9)] ?? 0;
  if (long < 50 || long > 100 || lengths.at(-1) > long + 25) return text;
  const wrapped = lengths.filter((n) => n > long * 0.75).length >= lengths.length * 0.4, out = [];
  lines.forEach((l, i) => {
    const before = lines[i - 1];
    // after the end of a sentence nothing is gained by joining, and a line like "Alarm code: 4471" stays one of its own
    const goesOn = i > 0 && before.trim() && l.trim() && !/[.!?:;。！？：；]$/.test(before.trimEnd()) && !/^\s*[^:：]{2,30}[:：]\s/u.test(l)
      && (/^\s*[^\p{Lu}]/u.test(l) || /,$/.test(before.trimEnd()) || (wrapped && /\p{Ll}$/u.test(before.trimEnd()))) && before.trimEnd().length + (l.trim().split(/\s/)[0].length) + 1 > long * 0.95 && !/^\s*(?:[•*–—☐☑-]\s|\(?\w{1,3}[.)]\s)/u.test(l) && !/^\s{2,}/.test(l) && !/ {3}/.test(l);
    if (goesOn) out.push(' ', l.trim()); else out.push(i ? '\n' : '', l);
  });
  return out.join('');
}
