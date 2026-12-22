// Text for a small display: what fits on a line, breaking and cutting, and the time as a clock.
// Every screen of a tool has to fit on the display. Text that does not fit makes the glasses
// scroll it on a swipe, and the swipe then never reaches the page (measured in the simulator).

// A Chinese, Japanese or Korean character takes the room of two Latin letters.
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
export const LINE_WIDTH = 44;              // Latin letters that surely fit on one line
export const LINES = 9;                    // lines that surely fit on the display
export const widthOf = (s) => [...s].reduce((n, ch) => n + (WIDE.test(ch) ? 2 : 1), 0);

// How wide a letter is on the display, in its dots: measured in Even's simulator 0.9.5, where a line
// is 560 dots. widthOf counts letters and is always on the safe side; for a text that is read
// from the display, pixelsOf gets about a quarter more words on a line.
const DOTS = [[4, "l'!:"], [5, ' iIj,.;'], [6, 't"()'], [7, 'fr1[]'], [9, 'Jk'], [10, 'cesz-LEFT'], [12, 'GBCDHKNOPQRU02345678?9Z'], [13, 'AVXY'], [15, 'w%&'], [16, 'mMW']];
const dots = new Map(DOTS.flatMap(([n, letters]) => [...letters].map((ch) => [ch, n])));
export const LINE_PIXELS = 540;
export const pixelsOf = (s) => [...s].reduce((n, ch) => n + (dots.get(ch) ?? (WIDE.test(ch) ? 20 : ch < '\u0250' ? 11 : 16)), 0);
export function cut(s, width = LINE_WIDTH) {
  s = String(s ?? '');
  if (widthOf(s) <= width) return s;
  let out = '', n = 0;
  for (const ch of s) { const w = WIDE.test(ch) ? 2 : 1; if (n + w > width - 3) break; out += ch; n += w; }
  return `${out.trimEnd()}...`;
}
/** A text over at most `most` lines, broken between words where there are any. */
export function wrap(s, width = LINE_WIDTH, most = 3) {
  const lines = [''];
  for (const word of String(s ?? '').match(/[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]+\s*|\s+|./gu) ?? []) {
    if (widthOf(lines.at(-1) + word.trimEnd()) > width && lines.at(-1)) lines.push('');
    lines[lines.length - 1] += lines.at(-1) ? word : word.trimStart();
  }
  const kept = lines.slice(0, most).map((l) => cut(l.trimEnd(), width));
  if (lines.length > most) kept[most - 1] = cut(lines.slice(most - 1).join(''), width);
  return kept.filter(Boolean);
}
/** Lines on the display with the last ones always at the bottom, so that they do not jump about. */
export const page = (top, foot) => [...top, ...Array(Math.max(0, LINES - top.length - foot.length)).fill(''), ...foot];
export function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds)), two = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

/** What a tool's tap answers when the tap belongs to the page (index.js). */
export const PASS = 'pass';

/** The words of a tool in the language of the question; English when it has none in that one. */
export const inLanguage = (words, lang) => words[lang] ?? words.en;

/** What close() and hushed() of a tool answer when it is to stay on the display (index.js). */
export const STAY = 'stay';
