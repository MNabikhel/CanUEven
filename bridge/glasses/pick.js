// One thing at a time out of a few, for the apps and for Help: a sign, its name large, a line about it, and "3/9" at the
// top for where one is. The words are ordinary text and there at once; the picture lies over them. Also the way for a tool
// to paint a picture with paint.js.
import { paint, toGrey, linesThatFit, FONT, WIDTH, HEIGHT } from './paint.js';
import { cutDots, wrapDots, pixelsOf } from './text.js';
import { LINE } from './draw.js';
import { L, T, quiet, sign, lineOf } from './lens.js';

let pen;
/** A canvas to paint on, or null: then a tool answers its words. */
const canvas = () => { if (!pen) { const c = globalThis.document?.createElement?.('canvas'); if (c?.getContext) { c.width = WIDTH; c.height = HEIGHT; pen = c.getContext('2d', { willReadFrequently: true }); } } return pen ?? null; };
export const canPaint = () => Boolean(canvas());
/** How wide the painter writes bold words of this size; without a canvas a careful guess. */
export function wideOf(words, size, weight = 700) {
  const c = canvas();
  if (!c) return (pixelsOf(words) * size) / 17;
  c.font = `${weight} ${size}px ${FONT}`; return c.measureText(String(words)).width;
}
/** A time of day as the largest thing of a screen: its digits large, and what says morning or afternoon small and quiet
 *  right beside them, on the side where the language writes it: "9:12 AM", "上午 9:12". The same on every screen. */
export function clockShapes(time) {
  const [, before = '', digits, after = ''] = /^([上下]午)?(.+?)(?: ([AP]M))?$/.exec(time), edge = L.left - L.ink.hero, gap = 12, low = before ? 110 : 114;   // both end on the line the digits stand on
  const x = before ? Math.round(L.left + wideOf(before, L.size.title)) + gap : edge, half = before || after;
  const all = [T(digits, x, 96, L.size.hero, { room: L.right - x }), ...(half ? [quiet(half, before ? L.left : Math.round(x + wideOf(digits, L.size.hero)) + gap, low, L.size.title)] : [])];
  return before ? all.reverse() : all;
}
/** On how many lines it breaks them. */
export const linesOfBold = (words, size, room) => linesThatFit(String(words), (t) => wideOf(t, size) <= room).length;
/** Would the painter end one of these texts in "…"? It makes a long one a little smaller first, as here. A picture that
 *  would cut a warning or the next step short is not used: the words are shown instead. */
export const cutsShort = (shapes) => shapes.some((s) => {
  if (s.text === undefined || !s.room) return false;
  let size = s.size;
  while (size * 0.93 >= Math.max(18, s.size * 0.74)) size *= 0.93;
  return linesThatFit(String(s.text), (t) => wideOf(t, size, s.bold ? 700 : 500) <= s.room).length > (s.lines ?? 1);
});
/** Shapes (paint.js) as a picture for draw.js; 0, 0 is the picture's own corner. */
export function painted(w, h, shapes) {
  paint(canvas(), shapes);
  return { w, h, light: toGrey(canvas(), 0, 0, w, h).map((v) => v >> 4) };
}
/** The place and the key of one, for a drawn screen. */
export const picture = (x, y, w, h, shapes) => ({ x, y, w, h, key: JSON.stringify(shapes), draw: () => painted(w, h, shapes) });

/** A part of the display as a picture: the shapes keep their places on the whole of it. */
export const region = (x, y, w, h, shapes) => picture(x, y, w, h, [{ group: shapes, at: [-x, -y] }]);

/** title and count: the quiet top line, "Apps   3/9". icon: a name out of paint.js. bottom: the touches. */
export function pickOne({ title, count, icon, name, about, bottom, words }) {
  const room = L.right - L.sign, sized = (t, sizes) => sizes.find(([size, lines]) => linesOfBold(t, size, room) <= lines) ?? sizes.at(-1), [size, lines] = sized(name, [[L.size.title, 1], [L.size.text, 2], [L.size.small, 2]]), [small, most] = sized(about, [[L.size.text, 3], [L.size.small, 4]]);
  const rows = Math.min(most, linesOfBold(about, small, room)), first = 152;
  const top = `${cutDots(title, 530 - pixelsOf(count))}   ${count}`, line = (y, text, more) => ({ x: L.left, y, w: 552, h: LINE + 2, text, dim: true, ...more });
  return {
    words,
    texts: [line(4, top), line(L.foot, bottom), { x: L.sign, y: 74, w: 440, h: 4 * LINE + 2, text: [cutDots(name, 430), '', ...wrapDots(about, 430, 2)].join('\n'), dim: false, under: true }],
    pictures: [region(0, 40, 576, 210, [...sign(icon || 'star', false, L.on), T(name, L.sign, L.row, size, { bold: true, room, lines }), quiet(about, L.sign, first + ((rows - 1) * lineOf(small)) / 2, small, { room, lines: most })])],
  };
}
