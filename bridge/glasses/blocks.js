// Pictures made of text: the glasses' font has solid blocks (█ and the lower ones, ▁ to ▇) that
// are all equally wide, and an ideographic space of the same width (measured in the simulator).
// Drawn like this, a picture is an ordinary text update: small, and as quick as any other.
const EMPTY = '\u3000', STEPS = '▁▂▃▄▅▆▇█';

const DIGITS = {
  0: ['###', '# #', '# #', '# #', '###'], 1: [' # ', '## ', ' # ', ' # ', '###'], 2: ['###', '  #', '###', '#  ', '###'], 3: ['###', '  #', '###', '  #', '###'],
  4: ['# #', '# #', '###', '  #', '  #'], 5: ['###', '#  ', '###', '  #', '###'], 6: ['###', '#  ', '###', '# #', '###'], 7: ['###', '  #', '  #', '  #', '  #'],
  8: ['###', '# #', '###', '# #', '###'], 9: ['###', '# #', '###', '  #', '###'], ':': [' ', '#', ' ', '#', ' '],
};
/** Digits and colons, five lines tall: large enough to read at a glance. Seven characters
 *  ("1:05:00") are the most that fit next to each other. */
export const bigDigits = (text) => [0, 1, 2, 3, 4].map((row) => [...text].map((ch) => (DIGITS[ch]?.[row] ?? '').replaceAll('#', '█').replaceAll(' ', EMPTY)).join('  ').trimEnd());
/** And back: the digits those five lines draw, for someone who hears them. '' when they are something else. */
export function digitsIn(five) {
  const cells = five.map((row) => row.split('  ')), many = Math.max(...cells.map((c) => c.length)), drawn = (rows) => rows.map((r) => (r ?? '').replaceAll('█', '#').replaceAll(EMPTY, ' ').trimEnd()).join('/');
  const read = Array.from({ length: many }, (_, i) => Object.keys(DIGITS).find((ch) => drawn(DIGITS[ch]) === drawn(cells.map((c) => c[i]))));
  return read.includes(undefined) ? '' : read.join('');
}

/** A hill that rises and sinks: full from 0 to 1. Always the same number of lines. */
export function hill(full, rows = 5, columns = 21) {
  const heights = Array.from({ length: columns }, (_, i) => {
    const x = (i - (columns - 1) / 2) / (columns / 2);
    return Math.round((0.1 + 0.9 * full) * Math.exp(-3.2 * x * x) * rows * STEPS.length);
  });
  return Array.from({ length: rows }, (_, row) => heights.map((h) => {
    const here = h - (rows - 1 - row) * STEPS.length;
    return here <= 0 ? EMPTY : STEPS[Math.min(STEPS.length, here) - 1];
  }).join('').replace(/\u3000+$/, ''));
}

/** Shows what the glasses show on a page. A picture needs a typewriter font there, in which a
 *  block is as wide as a plain space; everything else keeps the page's own font. */
export function mirror(element, text) {
  const picture = /[▁-█]/.test(text);
  element.style.fontFamily = picture ? 'ui-monospace, Menlo, Consolas, "DejaVu Sans Mono", monospace' : '';
  element.textContent = picture ? text.replaceAll(EMPTY, ' ') : text;
}
