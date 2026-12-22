// The drawn screens of the list, the steps, the quiz and a talk. The words are ordinary text, there
// at once; the small pictures (a tick, a number, a large line) follow and lie over them. Each scene
// answers a drawn screen (draw.js) and says in words what the picture says. Where nothing can be
// painted (canPaint in pick.js) a tool shows those words instead.
import { cutDots, wrapDots } from './text.js';
import { LINE } from './draw.js';
import { picture, dotShapes, linesOfBold } from './pick.js';

const EDGE = 256;                          // the line that says what the touches do
const text = (x, y, w, lines, dim = false) => ({ x, y, w, h: lines.length * LINE + 2, text: lines.join('\n'), dim });
const large = (words, x, y, size, room, lines = 1, more = {}) => ({ text: words, at: [x, y], size, bold: true, room, lines, ...more });
/** The largest of the sizes in which the words fit on so many lines, or 0. */
export function sizeFor(words, room, sizes) {
  return sizes.find(([size, lines]) => linesOfBold(words, size, room) <= lines) ?? [0, 0];
}
const ring = (x, y, r, on, line = 7) => ({ circle: [x, y, r], ...(on ? { fill: 5 } : {}), line, width: 2 });
const tick = (x, y, k, light) => ({ path: [x - 6 * k, y + k, x - 2 * k, y + 5 * k, x + 7 * k, y - 5 * k], line: light, width: 3 * k });

/** The list: the chosen line large between the one before it and those after it. more: "and 2 more". */
export function listScene({ title, count, before, chosen, after, more, mark, keys, words }) {
  const rowOf = (i) => (i ? cutDots(i.text, 490) : ' '), [size, lines] = sizeFor(chosen.text, 490, [[30, 1], [21, 2]]);
  return {
    words,
    texts: [text(8, 4, 420, [cutDots(title, 410)], true), text(436, 4, 132, [count], true), text(64, 40, 504, [rowOf(before)], true),
      text(64, 88, 504, [cutDots(chosen.text, 490)]), text(64, 134, 504, [0, 1, 2].map((n) => rowOf(after[n])), true),
      text(8, EDGE - LINE, 560, [[more, mark].filter(Boolean).join('   ') || ' ', keys], true)],
    pictures: [
      picture(0, 72, 576, 56, [{ box: [2, 2, 572, 52], round: 14, line: 6, width: 2 }, ring(34, 28, 15, chosen.done, 15), ...(chosen.done ? [tick(34, 28, 1.4, 15)] : []),
        large(chosen.text, 66, 29, size || 21, 490, lines || 2, { light: chosen.done ? 9 : 15 })]),
      picture(16, 38, 36, 32, before ? [ring(18, 16, 11, before.done), ...(before.done ? [tick(18, 16, 1, 9)] : [])] : []),
      picture(16, 134, 36, LINE * 3, after.slice(0, 3).flatMap((i, n) => [ring(18, 14 + n * LINE, 11, i.done), ...(i.done ? [tick(18, 14 + n * LINE, 1, 9)] : [])])),
    ],
  };
}

const SIDE = 96, BESIDE = 120, WIDE = 448;
/** One step: its number large, its words large where they fit, a dot for each step. null: too long for this, show the words. */
export function stepScene({ at, of, title, step, foot, words }) {
  const room = EDGE + LINE - 40 - foot.length * LINE, lines = wrapDots(step, WIDE - 8, 99), high = Math.min(144, room);
  if (lines.length * LINE > room) return null;
  const [size, most] = sizeFor(step, WIDE - 12, [[36, 2], [30, 3], [26, 4]]), tall = size && size * 1.22 * most <= high;
  return {
    words, page: at,                       // a page of its own for each step: its text is there before the picture
    texts: [text(8, 4, 340, [cutDots(title, 330)], true), text(BESIDE, 40, WIDE, lines), text(8, EDGE - (foot.length - 1) * LINE, 560, foot, true)],
    pictures: [picture(8, 40, SIDE, SIDE, [{ circle: [48, 48, 45], line: 8, width: 3 }, { text: String(at), at: [48, 50], size: at > 9 ? 48 : 60, bold: true, align: 'center' }]),
      ...(tall ? [picture(BESIDE, 40, 456, high, [large(step, 0, Math.min(high / 2, 48 + ((most - 1) * size) / 3), size, WIDE - 12, most)])] : []),
      ...(of > 1 ? [picture(352, 6, 216, 20, dotShapes(at - 1, of, 216))] : [])],
  };
}

/** A question: each answer a line of its own, with its letter in a circle; the chosen one is lit. */
export function questionScene({ head, ask, choices, at, keys, page, words }) {
  const lines = wrapDots(ask, 552, 3), top = 40 + lines.length * LINE + 8, high = Math.min(40, Math.floor((EDGE - 4 - top) / choices.length), Math.floor(144 / choices.length)), r = Math.min(15, high / 2 - 1);
  return {
    words, page,
    texts: [text(8, 4, 560, [cutDots(head)], true), text(8, 36, 560, lines), ...choices.map((c, i) => text(64, top + Math.round(i * high + (high - LINE) / 2), 504, [cutDots(c, 490)])), text(8, EDGE, 560, [keys], true)],
    pictures: [picture(8, top, 48, high * choices.length, choices.flatMap((c, i) => {
      const y = high * i + high / 2, on = i === at;
      return [{ circle: [24, y, r], line: on ? 15 : 6, width: 2, ...(on ? { fill: 15 } : {}) }, { text: 'ABCD'[i], at: [24, y + 1], size: 20, bold: true, align: 'center', light: on ? 0 : 9 }];
    }))],
  };
}
/** Right or wrong: a large tick or cross beside what the answer is. */
export function answerScene({ head, right, lines, keys, page, words }) {
  const S = 128;
  return {
    words, page,
    texts: [text(8, 4, 560, [cutDots(head)], true), text(168, 72, 400, lines.flatMap((l) => wrapDots(l, 390, 2)).slice(0, 6)), text(8, EDGE, 560, [keys], true)],
    pictures: [picture(16, 72, S, S, [{ circle: [64, 64, 60], line: right ? 15 : 7, width: 4 }, { icon: right ? 'check' : 'cross', at: [64, 64], size: 84, width: 9, light: right ? 15 : 11 }])],
  };
}
/** The end of a quiz: the score in a ring that is as full as the score, beside what can be done next. */
export function scoreScene({ title, score, of, lines, keys, words }) {
  const S = 136, c = S / 2;
  return {
    words, page: 'end',
    texts: [text(8, 4, 560, [cutDots(title)], true), text(168, 44, 400, lines.slice(0, 7)), text(8, EDGE, 560, [keys], true)],
    pictures: [picture(16, 56, S, S, [{ circle: [c, c, 60], line: 3, width: 8 }, ...(score ? [score === of ? { circle: [c, c, 60], line: 15, width: 8 } : { arc: [c, c, 60, 0, (360 * score) / of], line: 15, width: 8 }] : []),
      { text: `${score}/${of}`, at: [c, c + 2], size: 44, bold: true, align: 'center' }])],
  };
}

/** A talk under way: the time that is left large, the next point large under it, those after it small. */
export function talkScene({ time, late, count, now, done, next, mic, keys, words }) {
  const [size, lines] = sizeFor(now, 548, [[34, 1], [28, 2]]);
  return {
    words,
    texts: [text(300, 14, 268, [cutDots(count, 258)], true), text(8, 14, 288, [time]), text(8, 84, 560, wrapDots(now, 548, 2)), text(8, 160, 560, [0, 1].map((n) => (next[n] ? cutDots(next[n], 548) : ' ')), true),
      text(8, EDGE - LINE, 560, [cutDots(mic, 548), keys], true)],
    pictures: [picture(0, 4, 288, 64, [large(time, 8, 34, sizeFor(time, 272, [[46, 1], [36, 1], [28, 1]])[0] || 24, 272, 1, { light: late ? 15 : 12 })]),
      picture(0, 76, 576, 72, [large(now, 8, 37, size || 28, 548, lines || 2, { light: done ? 8 : 15 })])],
  };
}
