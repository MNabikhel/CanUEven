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
/** Right or wrong: the question stays, dim; the right answer is the largest thing, beside a tick or a cross. yours: "You said: Saturn", or ''. */
export function answerScene({ head, ask, right, said, answer, yours, keys, page, words }) {
  const asked = wrapDots(ask, 552, 2), [size, lines] = sizeFor(answer, 456, [[46, 1], [34, 2], [27, 3]]), top = 96;
  return {
    words, page,
    texts: [text(8, 4, 560, [cutDots(head), ...asked], true), text(112, top, 456, [said]), text(112, top + 30, 456, wrapDots(answer, 446, 3)), ...(yours ? [text(112, top + 126, 456, [cutDots(yours, 446)], true)] : []), text(8, EDGE, 560, [keys], true)],
    pictures: [picture(16, top + 36, 80, 72, [{ circle: [40, 36, 32], line: right ? 15 : 7, width: 3 }, { icon: right ? 'check' : 'cross', at: [40, 36], size: 44, width: 5, light: right ? 15 : 11 }]),
      picture(112, top + 28, 456, 92, [large(answer, 2, 46, size || 27, 452, lines || 3)])],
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

/** A stretch of time as a ring that empties: share is what is left of it, 0 to 1. big and small stand inside, title large beside it, lines under that. */
export function ringScene({ share, big = '', small = '', icon = '', title, lines = [], dim = false, keys, words, page = 'ring' }) {
  const S = 208, c = S / 2, [size, most] = sizeFor(title, 328, [[36, 1], [32, 2], [26, 3]]), part = Math.max(0, Math.min(1, share)), light = dim ? 7 : 15;
  return {
    words, page,
    texts: [text(240, 50, 328, wrapDots(title, 318, 3)), ...(lines.length ? [text(240, 150, 328, lines.slice(0, 3).map((l) => cutDots(l, 318)), true)] : []), text(8, EDGE, 560, [keys], true)],
    pictures: [picture(12, 24, S, S, [{ circle: [c, c, 90], line: 3, width: 12 }, ...(part >= 1 ? [{ circle: [c, c, 90], line: light, width: 12 }] : part ? [{ arc: [c, c, 90, 360 * (1 - part), 360], line: light, width: 12 }] : []),
      ...(icon ? [{ icon, at: [c, c], size: 84, width: 5, light: 13 }] : [{ text: big, at: [c, c - (small ? 12 : 0)], size: big.length > 3 ? 48 : 72, bold: true, align: 'center', room: 156, light: dim ? 9 : 15 }, ...(small ? [{ text: small, at: [c, c + 42], size: 24, align: 'center', light: 11, room: 120 }] : [])])]),
    picture(240, 44, 328, 104, [large(title, 2, 52, size || 26, 322, most || 3)])],
  };
}

/** Something the wearer said or was told, large, beside a sign. top: a dim line over it, note: one under it. null: too long for this, show the words. */
export function saidScene({ icon, light = 15, top, said, note = '', keys, page, words }) {
  const [size, lines] = sizeFor(said, 448, [[36, 1], [32, 2], [28, 3], [24, 4]]), plain = wrapDots(said, 440, 99);
  if (!size || plain.length > 4 || /\n/.test(said)) return null;
  return {
    words, page,
    texts: [text(8, 4, 560, [cutDots(top)], true), text(112, 66, 456, plain), ...(note ? [text(112, 196, 456, wrapDots(note, 446, 2), true)] : []), text(8, EDGE, 560, [keys], true)],
    pictures: [picture(16, 76, 80, 80, [{ circle: [40, 40, 36], line: light > 10 ? 9 : 5, width: 3 }, { icon, at: [40, 40], size: 46, width: 4, light }]), picture(112, 56, 456, 130, [large(said, 2, 65, size, 452, lines)])],
  };
}

const ROW = 48, ROWS_FROM = 20, LIGHT = { done: 15, back: 6, not: 11 };
/** The picture of what became of several orders (the `did` card of the assistant): a row for each, at most four,
 *  { icon, words, state: 'done' | 'back' | 'not' | 'asks' | 'asking' | 'opens' }. at: the row that is chosen, -1 for none.
 *  The glasses take four pictures on a page: the signs stand in one narrow column at each side, the words between
 *  them are text. */
export function severalScene({ rows, at = -1, keys, words }) {
  const high = rows.length * ROW, mid = (i) => i * ROW + ROW / 2;
  return {
    words,
    texts: [...rows.map((r, i) => text(64, ROWS_FROM + mid(i) - 14, 448, [cutDots(r.words, 440)], at >= 0 && i !== at)), text(8, EDGE, 560, [keys], true)],
    pictures: [
      picture(4, ROWS_FROM, 56, high, rows.flatMap((r, i) => [...(i === at ? [{ box: [2, i * ROW + 3, 52, ROW - 6], round: 12, line: 6, width: 2 }] : []),
        ...(r.icon ? [{ icon: r.icon, at: [28, mid(i)], size: 26, light: LIGHT[r.state] ?? 11 }] : [{ circle: [28, mid(i), 5], fill: 13 }])])),
      picture(520, ROWS_FROM, 48, high, rows.map((r, i) => (r.state === 'done' ? tick(24, mid(i), 1.5, 15) : r.state === 'not' ? { icon: 'cross', at: [24, mid(i)], size: 24, light: 11 }
        : { box: [13, mid(i) - 11, 22, 22], round: 5, line: 6, width: 2 }))),
    ],
  };
}
