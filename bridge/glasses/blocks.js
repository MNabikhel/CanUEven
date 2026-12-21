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

/** For a screen with a typewriter font (the mirror on the phone): there a block is as wide as a plain space. */
export const forTypewriter = (text) => (/[▁-█]/.test(text) ? text.replaceAll(EMPTY, ' ') : text);
