// An app's screen as lines for the glasses: { top, body, bottom } becomes at most LINES lines of
// LINE_WIDTH, in pages when there is more. Whatever an app sends, this fits and can be drawn.
import { cut, wrap, widthOf, LINE_WIDTH, LINES } from '../glasses/text.js';

// Control characters, marks nobody sees, ones that turn the writing around, and what the
// glasses' font has no picture for: emoji and private characters.
const UNSEEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\uffff\ue000-\uf8ff\u{1f000}-\u{1faff}\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d17a}\u{e0000}-\u{10ffff}]/gu;
export const seen = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ').replace(UNSEEN, '').replace(/[\ud800-\udfff]/gu, '')
  .replace(/(\p{M}{3})\p{M}+/gu, '$1');                                      // a letter under a tower of accents
/** For a question that needs a yes: what the glasses cannot draw is marked, so that nothing goes unseen. */
export const exact = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(UNSEEN, '[?]').replace(/[\ud800-\udfff]/gu, '[?]').replace(/(\p{M}{3})\p{M}+/gu, '$1[?]');
export const oneLine = (s, width = LINE_WIDTH) => cut(seen(s).replace(/\s+/g, ' ').trim(), width);

/** The top line, and the one with what the touches do: "Tap: yes   Swipe: more" keeps the space between its parts. */
const keysLine = (s) => seen(s).trim().split(/\s{2,}/).map((p) => oneLine(p)).filter(Boolean).join('   ');
const LINE_BYTES = 105;                    // nine of these fit into the 999 bytes the glasses take
const bytes = (s) => Buffer.byteLength(s);
/** A line that is short on the display can still be too many bytes (letters of four bytes each). */
function light(s) {
  if (bytes(s) <= LINE_BYTES) return s;
  let out = '', n = 0;
  for (const ch of s) { n += bytes(ch); if (n > LINE_BYTES - 3) break; out += ch; }
  return `${out}...`;
}
/** The same as lines, with nothing left out. */
function lightly(s) {
  if (bytes(s) <= LINE_BYTES) return [s];
  const out = [];
  let line = '';
  for (const part of s.split(/(?<=\s)/)) {
    if (line && bytes(line + part) > LINE_BYTES) { out.push(line.trimEnd()); line = ''; }
    for (const ch of part) { if (bytes(line + ch) > LINE_BYTES) { out.push(line); line = ''; } line += ch; }
  }
  return [...out, line];
}
const LONG_WORD = new RegExp(`[^\\s\\u2e80-\\ua4cf\\uac00-\\ud7a3\\uf900-\\ufaff\\uff00-\\uff60]{${LINE_WIDTH - 4}}(?=\\S)`, 'gu');
/** Text or lines, broken to the width of the display; empty lines stay. Nothing is cut off. */
export function linesOf(body) {
  const parts = (Array.isArray(body) ? body : [body]).flatMap((p) => seen(p).split('\n'));
  const lines = parts.flatMap((p) => {
    const inset = p.match(/^ {0,4}/)[0], l = wrap(p.trim().replace(LONG_WORD, '$& '), LINE_WIDTH - inset.length, Infinity);
    return l.length ? l.map((x) => inset + x) : [''];
  });
  while (lines.length && !lines.at(-1)) lines.pop();
  while (lines.length && !lines[0]) lines.shift();
  return lines.flatMap(lightly);
}
/** Lines as pages; one never begins or ends with an empty line. */
export function pagesOf(lines, room) {
  const pages = [];
  for (let i = 0; i < lines.length;) {
    if (!lines[i]) { i++; continue; }
    const page = lines.slice(i, i + room);
    i += page.length;
    while (!page.at(-1)) page.pop();
    pages.push(page);
  }
  return pages.length ? pages : [[]];
}

/** The line with the touches alone, as it stands under a picture. tag: a word that has to be in it, or ''. */
export const under = (bottom, close, tag = '') => {
  const parts = [tag, ...(keysLine(bottom ?? '') || close).split('   ')].filter(Boolean);
  // too long: whole touches are left out from the end, rather than one of them cut in the middle
  while (parts.length > (tag ? 2 : 1) && (widthOf(parts.join('   ')) > LINE_WIDTH || bytes(parts.join('   ')) > LINE_BYTES)) parts.pop();
  return light(cut(parts.join('   '), LINE_WIDTH));
};

/** Would that line be cut? Measured before it is, so that one that only ends in "..." is not taken for a cut one. */
export const underIsCut = (bottom, tag = '') => {
  const whole = [tag, ...seen(bottom).trim().split(/\s{2,}/)].map((p) => p.replace(/\s+/g, ' ')).filter(Boolean).join('   ');
  return widthOf(whole) > LINE_WIDTH || bytes(whole) > LINE_BYTES;
};

/** One screen: { lines, page, pages }. tag: a word that has to stand at the end of the top line ("Sample"), or ''. mark: a line that has to stand under the body, or ''. */
export function layout({ top, body, bottom }, { page = 0, name = '', close = 'Double tap: close', more = 'Swipe: more', mark = '', note = '', follow = false, tag = '' } = {}) {
  const pages = pagesOf(linesOf(body), LINES - 2 - (mark ? 1 : 0) - (note ? 1 : 0));
  // a list with a mark on the chosen line: the page is the one with that line
  const on = pages.flatMap((p, i) => p.filter((l) => /^\s*[>▶►→]\s*\S/.test(l)).map(() => i)), marked = follow && on.length === 1;
  if (marked) page = on[0];
  page = Math.max(0, Math.min(page, pages.length - 1));
  const here = [...pages[page], ...(mark ? [oneLine(mark)] : []), ...(note ? [oneLine(note)] : [])], count = pages.length > 1 ? `${page + 1}/${pages.length}   ` : '';
  const said = top === null || top === undefined ? '' : cut(keysLine(top), LINE_WIDTH);      // "Look Up   0:51" keeps its gap
  const under = keysLine(bottom ?? '') || (count && (page < pages.length - 1 || !page) ? `${more}   ${close}` : close);
  // empty lines set the body apart while there is room for them
  const spare = LINES - 2 - here.length;
  return {
    page, pages: pages.length, marked,
    lines: [light(tag ? `${cut(said || oneLine(name), LINE_WIDTH - widthOf(tag) - 3)}   ${tag}` : said || oneLine(name)), ...(spare >= 1 ? [''] : []), ...here, ...(spare >= 2 ? [''] : []), light(`${count}${cut(under, LINE_WIDTH - widthOf(count))}`)],
  };
}
