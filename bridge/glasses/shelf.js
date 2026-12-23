// The list of apps as a picture: the names down the left side, and beside them the sign, the name and the
// line of the one a tap opens. The words are ordinary text, so a swipe moves at once; only the small sign
// follows as a picture. Every box stays where it is from one screen to the next, so that nothing flickers.
import { picture } from './pick.js';
import { linesThatFit } from './paint.js';
import { cutDots, wrapDots, pixelsOf } from './text.js';
import { LINE } from './draw.js';

export const ROWS = 8;                       // lines of the list that fit between the top line and the touches
const LEFT = 16, BESIDE = 232;

/** The line about the chosen one, in four lines at most. A Chinese comma does not begin one. */
function lines(words) {
  const all = linesThatFit(words, (t) => pixelsOf(t) <= 320);
  return [...all.slice(0, 3), ...(all.length > 3 ? [all.slice(3).join(' ')] : [])].map((l) => cutDots(l, 320)).join('\n');
}

/** rows: the lines of the list, the chosen one already marked. icon: a name out of paint.js, or else the letter. */
export function shelf({ top, rows, icon = '', letter = '', name, about, bottom, words }) {
  const sign = [{ circle: [42, 42, 40], line: 15, width: 3 }, icon ? { icon, at: [42, 42], size: 44, width: 3 } : { text: letter, at: [42, 44], size: 36, bold: true, align: 'center' }];
  const text = (x, y, w, lines, words, dim) => ({ x, y, w, h: lines * LINE + 2, text: words, ...(dim ? { dim } : {}) });
  return {
    words,
    texts: [text(LEFT, 4, 544, 1, cutDots(top), true), text(LEFT, 36, 208, ROWS, rows.join('\n')),
      text(336, 59, 224, 2, wrapDots(name, 216, 2).join('\n')), text(BESIDE, 144, 328, 4, lines(about), true), text(LEFT, 256, 544, 1, bottom, true)],
    pictures: [picture(BESIDE, 44, 84, 84, sign)],
  };
}
/** A name in the list, with the mark before the chosen one. */
export const row = (name, chosen) => `${chosen ? '> ' : '    '}${cutDots(name, 180)}`;
