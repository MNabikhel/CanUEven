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

// ---- lane-overheard: askedScene and what only it uses, from here to the end of the file ----------------------
import { pixelsOf } from './text.js';
import { linesThatFit } from './paint.js';
/** What somebody asked the wearer, in the words that were heard, and under it the sentence out of the wearer's own
 *  papers, word for word (captions.js). Two arrangements:
 *    with place   the question small in a place of its own, the sentence under it in another. The question comes first,
 *                 bright, with nothing under it; the sentence then fills the second place, and the question does not move
 *    without      nothing in the papers: the question large, with what followed it
 *  A question that is too long shows its last lines, a sentence that is too long comes in parts (askedParts): "..." says
 *  so each time. Every line is broken here, once, for the text and for the picture that lies over it. */
const SUPPORT = 4;                         // the light of supporting words; 5 if that is too dark on real glasses (docs/lanes/design/spec.md)
const ASKED_WIDE = 544, DOTS = 28, high = (size) => size * 1.22;   // from edge to edge; the room of "..."; from one line to the next
const linesAt = (words, size, room = ASKED_WIDE) => linesThatFit(words, (t) => linesOfBold(t, size, room) === 1).flatMap((line) => {
  const out = [''];                        // one word wider than the display (an address on the web) is broken where the line ends
  if (/[\s\u2e80-\uffef]/.test(line) || (pixelsOf(line) * size) / 17 <= room) return [line];
  for (const ch of line) { if ((pixelsOf(out.at(-1) + ch) * size) / 17 > room) out.push(''); out[out.length - 1] += ch; }
  return out;
});
const lastOf = (words, size, most) => { const all = linesAt(words, size); if (all.length <= most) return all; const some = linesAt(words, size, ASKED_WIDE - DOTS).slice(-most); return [`...${some[0]}`, ...some.slice(1)]; };
const firstOf = (words, size, most) => { const all = linesAt(words, size); if (all.length <= most) return all; const some = linesAt(words, size, ASKED_WIDE - DOTS).slice(0, most); return [...some.slice(0, -1), `${some.at(-1)}...`]; };
/** A sentence as what fits under the question at once: [{ size, lines, whole }]. Nothing of it is left out. */
export function askedParts(sentence) {
  for (const [size, most] of [[36, 2], [24, 3]]) { const lines = linesAt(sentence, size); if (lines.length <= most) return [{ size, lines, whole: true }]; }
  const all = linesAt(sentence, 24, ASKED_WIDE - DOTS), parts = [];
  while (all.length) parts.push(all.splice(0, 3));
  return parts.map((lines, n) => ({ size: 24, lines: lines.map((l, i) => `${n && !i ? '...' : ''}${l}${n < parts.length - 1 && i === lines.length - 1 ? '...' : ''}`), whole: false }));
}
/** The last two lines of a question, as they stand over a sentence. */
export const askedLines = (words) => lastOf(words, 24, 2);
/** place: the arrangement with room for a sentence. part: one of askedParts, or null. source, also: a line each, or ''. */
export function askedScene({ top, asked, after = '', place, part = null, source = '', also = '', keys, words }) {
  const block = (lines, size, y, light, bold) => lines.map((l, i) => ({ text: l, at: [0, y + high(size) * (i + 0.5)], size, light, ...(bold ? { bold } : {}) }));
  const box = (y, lines, most, dim) => text(16, y, 552, [...lines, ...Array(most - lines.length).fill(' ')], dim), head = text(16, 4, 552, [cutDots(top)]), foot = text(16, EDGE, 552, [keys], true);
  if (!place) {
    const large = linesAt(asked, 36), size = large.length <= 3 ? 36 : 24, lines = size === 36 ? large : lastOf(asked, 24, 5), more = after ? firstOf(after, 24, 2) : [];
    return { words, page: 'asked alone', texts: [head, box(36, lines, 5), box(180, more, 2, true), foot],
      pictures: [picture(16, 36, ASKED_WIDE, 214, [...block(lines, size, 0, 15, true), ...block(more, 24, high(size) * lines.length + 8, SUPPORT)])] };
  }
  const said = part?.lines ?? (after ? firstOf(after, 24, 3) : []), under = (part && !part.whole ? 3 : said.length) * high(part?.size ?? 24) + 6;   // the parts of one sentence have the name at the same height
  const sheet = { path: [9, 1, 2, 1, 2, 19, 15, 19, 15, 7, 9, 1, 9, 7, 15, 7], line: SUPPORT, width: 2 };
  return { words, page: 'asked', texts: [head, box(36, askedLines(asked), 2, true), box(106, said, 3), box(194, [source, also].filter(Boolean), 2, true), foot],
    pictures: [picture(16, 38, ASKED_WIDE, 62, block(askedLines(asked), 24, 0, part ? SUPPORT : 15)),
      picture(16, 106, ASKED_WIDE, 144, [...block(said, part?.size ?? 24, 0, part ? 15 : SUPPORT, Boolean(part)),
        ...(source ? [{ group: [sheet], at: [0, under + 2] }, { text: source, at: [26, under + 12], size: 20, light: SUPPORT, room: 518 }] : []),
        ...(also ? [{ text: also, at: [26, under + 37], size: 20, light: SUPPORT, room: 518 }] : [])])] };
}
