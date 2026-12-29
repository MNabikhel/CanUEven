// "My Week wants to look at your calendar": the question an app's first look needs a yes for, as a picture. Every word of
// it has to be seen before a tap can be a yes, so it is drawn only when all of it fits; else the words are shown, in pages.
import { wrapDots } from '../glasses/text.js';

import { L, T, sign, SIGN, lineOf } from '../glasses/lens.js';

const Z = L.size, SIGN_AT = { ...SIGN, y: 56 }, TOP = 104, ROOM = L.wide - 20;
/** Broken here, not by the painter, which would cut what is too long. The letters of the phone can be a little wider than those of the glasses. */
const broken = (text, size, room) => wrapDots(text, (room * 17.4) / size, 99);
/** icon: a name out of paint.js. head: the question. body: sentences. last: nothing is painted below it. -> shapes, or null when it is too much for one picture. */
export function questionShapes({ icon, head, body, last = L.last }) {
  const top = [[Z.title, 1], [Z.text, 2], [Z.small, 3]].map(([size, most]) => ({ size, most, lines: broken(head, size, L.right - L.sign - 10) })).find((t) => t.lines.length <= t.most);
  if (!top) return null;
  for (const size of [Z.text, Z.small]) {
    const lines = body.flatMap((b) => broken(b, size, ROOM)), high = lineOf(size);
    if (lines.length * high > last - TOP) continue;
    const step = Math.min(high + 6, (last - TOP) / lines.length);
    return [...sign(icon, false, L.on, SIGN_AT), ...top.lines.map((text, i) => T(text, L.sign, SIGN_AT.y + (i - (top.lines.length - 1) / 2) * lineOf(top.size), top.size, { bold: true })),
      ...lines.map((text, i) => T(text, L.left, TOP + step * (i + 0.5), size))];
  }
  return null;
}
