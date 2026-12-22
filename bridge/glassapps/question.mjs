// "My Week wants to look at your calendar": the question an app's first look needs a yes for, as a picture. Every word of
// it has to be seen before a tap can be a yes, so it is drawn only when all of it fits; else the words are shown, in pages.
import { wrapDots } from '../glasses/text.js';

const AT = 30, TOP = 104, WIDE = 520;
/** Broken here, not by the painter, which would cut what is too long. The letters of the phone can be a little wider than those of the glasses. */
const broken = (text, size, room) => wrapDots(text, (room * 17.4) / size, 99);
/** icon: a name out of paint.js. head: the question. body: sentences. -> shapes, or null when it is too much for one picture. */
export function questionShapes({ icon, head, body }) {
  const top = [[30, 1], [26, 2], [22, 3]].map(([size, most]) => ({ size, most, lines: broken(head, size, WIDE - 84) })).find((t) => t.lines.length <= t.most);
  if (!top) return null;
  for (const [size, high] of [[20, 26], [18, 23], [17, 21]]) {
    const lines = body.flatMap((b) => broken(b, size, WIDE).map((text, i) => ({ text, first: !i })));
    if (lines.length * high > 252 - TOP) continue;
    const step = Math.min(high + 6, (252 - TOP) / lines.length);
    return [{ icon, at: [60, 52], size: 68, width: 4, light: 13 }, ...top.lines.map((text, i) => ({ text, at: [114, 52 + (i - (top.lines.length - 1) / 2) * top.size * 1.2], size: top.size, bold: true })),
      ...lines.map(({ text }, i) => ({ text, at: [AT, TOP + step * (i + 0.5)], size, light: 12 }))];
  }
  return null;
}
