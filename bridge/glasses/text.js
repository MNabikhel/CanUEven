// Text for a small display: what fits on a line, breaking and cutting, and the time as a clock.
// Every screen of a tool has to fit on the display. Text that does not fit makes the glasses
// scroll it on a swipe, and the swipe then never reaches the page (measured in the simulator).
import { NOT_FIRST, NOT_LAST } from './paint.js';

// A Chinese, Japanese or Korean character takes the room of two Latin letters.
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
export const LINE_WIDTH = 44;              // a line, in letters of a good width: an "i" is less than one, an "m" more
export const LINES = 9;                    // lines that surely fit on the display

// How wide a letter is on the display, in its dots: measured in Even's simulator 0.9.5, where a line
// is 560 dots. widthOf says it in letters, so that a line is as long as the display is wide.
const DOTS = [[4, "l'!:"], [5, ' iIj,.;'], [6, 't"()'], [7, 'fr1[]'], [9, 'Jk'], [10, 'cesz-LEFT'], [12, 'GBCDHKNOPQRU02345678?9Z'], [13, 'AVXY'], [15, 'w%&'], [16, 'mMW']];
const dots = new Map(DOTS.flatMap(([n, letters]) => [...letters].map((ch) => [ch, n])));
export const LINE_PIXELS = 540;
export const pixelsOf = (s) => [...s].reduce((n, ch) => n + (dots.get(ch) ?? (WIDE.test(ch) ? 20 : ch < '\u0250' ? 11 : 16)), 0);
export const widthOf = (s) => (pixelsOf(s) * LINE_WIDTH) / LINE_PIXELS;
export function cut(s, width = LINE_WIDTH) {
  s = String(s ?? '');
  if (widthOf(s) <= width) return s;
  let out = '', n = 0;
  for (const ch of s) { n += widthOf(ch); if (n > width - widthOf('...')) break; out += ch; }
  return `${out.trimEnd()}...`;
}
/** The pieces a line may be broken between, with a comma, a full stop or a closing mark kept on the piece before it, and an
 *  opening one on the piece after it: the rule of paint.js, so that no line begins with "，". fits(piece): short enough for a line. */
export function held(pieces, fits) {
  const out = [];
  for (const piece of pieces) {
    const last = out.at(-1);
    if (last && !/\s$/.test(last) && !/^\s/.test(piece) && (NOT_FIRST.test(piece) || NOT_LAST.test(last)) && fits((last + piece).trimEnd())) out[out.length - 1] += piece;
    else out.push(piece);
  }
  return out;
}
/** A text over at most `most` lines, broken between words where there are any. */
export function wrap(s, width = LINE_WIDTH, most = 3) {
  const lines = [''];
  for (const word of held(String(s ?? '').match(/[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]+\s*|\s+|./gu) ?? [], (t) => widthOf(t) <= width)) {
    if (widthOf(lines.at(-1) + word.trimEnd()) > width && lines.at(-1)) lines.push('');
    lines[lines.length - 1] += lines.at(-1) ? word : word.trimStart();
  }
  const kept = lines.slice(0, most).map((l) => cut(l.trimEnd(), width));
  if (lines.length > most) kept[most - 1] = cut(lines.slice(most - 1).join(''), width);
  return kept.filter(Boolean);
}
/** The same by the dots on the display: for a text beside a picture, or one that may use the whole line. */
export function cutDots(s, dots = LINE_PIXELS) {
  s = String(s ?? '').trimEnd();
  if (pixelsOf(s) <= dots) return s;
  let out = '', n = pixelsOf('...');
  for (const ch of s) { n += pixelsOf(ch); if (n > dots) break; out += ch; }
  return `${out.trimEnd()}...`;
}
export function wrapDots(s, dots = LINE_PIXELS, most = 3) {
  const lines = [''];
  for (const word of held(String(s ?? '').match(/[^\s\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]+\s*|\s+|./gu) ?? [], (t) => pixelsOf(t) <= dots)) {
    if (pixelsOf(lines.at(-1) + word.trimEnd()) > dots && lines.at(-1)) lines.push('');
    lines[lines.length - 1] += lines.at(-1) ? word : word.trimStart();
  }
  const kept = lines.slice(0, most).map((l) => cutDots(l, dots));
  if (lines.length > most) kept[most - 1] = cutDots(lines.slice(most - 1).join(''), dots);
  return kept.filter(Boolean);
}
/** The line with the touches, and at its right end one that is always the same ("Double tap: close"); alone when there is no room. */
export function atTheEnd(line, last) {
  const free = LINE_PIXELS - pixelsOf(line) - pixelsOf(last);
  return free < 15 ? line : `${line}${' '.repeat(Math.floor(free / 5))}${last}`;
}
/** Lines on the display with the last ones always at the bottom, so that they do not jump about. */
export const page = (top, foot) => [...top, ...Array(Math.max(0, LINES - top.length - foot.length)).fill(''), ...foot];
/** A screen of a tool in two: what is read, and the line that says what the touches do. The page puts that one
 *  dim at the lower edge, always at the same place. null when the last line is something else. */
const TOUCHES = /(?:^|\s{2,})(?:Double tap|Tap|Swipe(?: up| down)?|Up|Down|Hold|点[一两]下|點[一兩]下|轻点|輕點|滑动|滑動|上滑|下滑|按住)[:：]/;
export function parted(text) {
  const lines = String(text).split('\n'), foot = lines.pop();
  if (!lines.length || !TOUCHES.test(foot)) return null;
  while (lines.length > 1 && !lines.at(-1).trim()) lines.pop();
  return { body: lines.join('\n'), foot };
}
export function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds)), two = (n) => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

/** Does the phone (or the computer) write the time with twelve hours? */
export const twelve = () => new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12 ?? false;
/** The time of day, written the same everywhere: "15:07", or "3:07 PM" where the phone does so. short: "3:07". */
export function timeText(date, { hour12 = twelve(), short = false } = {}) {
  const d = new Date(date), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
  return hour12 ? `${h % 12 || 12}:${m}${short ? '' : h < 12 ? ' AM' : ' PM'}` : `${h}:${m}`;
}

/** What a tool's tap answers when the tap belongs to the page (index.js). */
export const PASS = 'pass';

/** The words of a tool in the language of the question; English when it has none in that one. */
export const inLanguage = (words, lang) => words[lang] ?? words.en;

/** What close() and hushed() of a tool answer when it is to stay on the display (index.js). */
export const STAY = 'stay';

/** Of the lines an app left for the first screen, the one that holds now, or null: { text, until, then: [{ text, until }] }. until 0: it stays. */
export function nextLine(line, now) {
  let at = line;
  while (at?.until && at.until <= now) { const [first, ...then] = at.then ?? []; at = first ? { ...at, ...first, then } : null; }
  return at ?? null;
}
