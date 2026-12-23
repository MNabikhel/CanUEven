// Bigger letters for answers. A text container of the glasses has one size of letter and the SDK has
// no setting for it (TextContainerProperty), so a big page of an answer is painted as a picture
// (paint.js, display.js): the question above it and the touches below stay ordinary text. While the
// answer is being written, and where the glasses take no picture, the same page stands there in words.
// The choice is kept on the phone.
import { linesThatFit } from './paint.js';
import { region, wideOf } from './pick.js';
import { L, T } from './lens.js';
import { cutDots } from './text.js';
import { LINE } from './draw.js';

export const letters = { big: false };
const SIZE = L.size.title, HIGH = 42, FROM = 38;                    // one line of big letters, and where the first begins
export const BIG_LINES = 5;

const fits = (t) => wideOf(t, SIZE) <= L.wide;
/** A word that is longer than a line (an address on the web), in parts that fit. */
function broken(word) {
  if (fits(word)) return word;
  const parts = [''];
  for (const ch of word) { if (parts.at(-1) && !fits(parts.at(-1) + ch)) parts.push(''); parts[parts.length - 1] += ch; }
  return parts.join(' ');
}
/** An answer as pages of big letters: each at most BIG_LINES lines, each line short enough to be painted whole. */
export function bigPages(text) {
  const lines = String(text ?? '').trim().split('\n').flatMap((part) => (part.trim() ? linesThatFit(part.replace(/[^\s\u2e80-\u9fff\uff00-\uffef]+/g, broken), fits) : ['']));
  const pages = [];
  let page = [];
  for (const line of lines) {
    if (page.length === BIG_LINES) { pages.push(page); page = []; }
    if (page.length || line) page.push(line);
  }
  if (page.length) pages.push(page);
  return pages.length ? pages.map((p) => p.join('\n').trimEnd()) : [''];
}

/** What cardScreen (card.js) answers, as a drawn screen (draw.js). */
export function bigScreen({ top, main, bottom }) {
  const lines = main.split('\n'), line = (y, text, more) => ({ x: L.left, y, w: 552, h: LINE + 2, text, dim: true, ...more });
  return {
    big: true,                                                        // app.html: the phone keeps the whole answer as text
    words: [top, main, bottom].join('\n'), page: `${top}\n${main}`,
    texts: [line(4, cutDots(top)), { x: L.left, y: FROM, w: 552, h: lines.length * LINE + 2, text: main, dim: false, under: true }, line(L.foot, bottom)],
    pictures: [region(0, FROM - 2, 576, BIG_LINES * HIGH + 4, lines.map((t, i) => T(t, L.left, FROM + HIGH * i + HIGH / 2, SIZE, { room: L.wide })))],
  };
}

const KEY = 'canueven-letters';
/** What the phone kept: in the Even app, and in this page's own storage in case the Even app does not keep it. */
export async function loadLetters(bridge) {
  let kept = '';
  try { kept = await Promise.race([bridge.getLocalStorage(KEY), new Promise((r) => { setTimeout(() => r(''), 2000).unref?.(); })]); } catch {}
  try { kept ||= localStorage.getItem(KEY); } catch {}
  letters.big = kept === 'big';
}
/** Sets the size and keeps it. Answers whether it is another one than before. */
export function setLetters(bridge, big) {
  const was = letters.big, kept = big ? 'big' : 'normal';
  letters.big = Boolean(big);
  try { localStorage.setItem(KEY, kept); } catch {}
  Promise.resolve().then(() => bridge.setLocalStorage(KEY, kept)).catch(() => {});
  return was !== letters.big;
}
