// One thing at a time out of a few, for the apps and for Help: a large sign, its name, a line about it, and
// a dot for each to show where one is. The words are ordinary text and there at once; the sign and the
// dots are two small pictures that follow. Also the way for a tool to paint a picture with paint.js.
import { paint, toGrey, linesThatFit, FONT, WIDTH, HEIGHT } from './paint.js';
import { cutDots, wrapDots, pixelsOf } from './text.js';
import { LINE } from './draw.js';

let pen;
/** A canvas to paint on, or null: then a tool answers its words. */
const canvas = () => { if (!pen) { const c = globalThis.document?.createElement?.('canvas'); if (c?.getContext) { c.width = WIDTH; c.height = HEIGHT; pen = c.getContext('2d', { willReadFrequently: true }); } } return pen ?? null; };
export const canPaint = () => Boolean(canvas());
/** On how many lines the painter breaks bold words of this size; without a canvas a careful guess. */
export function linesOfBold(words, size, room) {
  const c = canvas();
  if (c) c.font = `700 ${size}px ${FONT}`;
  return linesThatFit(String(words), (t) => (c ? c.measureText(t).width : (pixelsOf(t) * size) / 17) <= room).length;
}
/** Shapes (paint.js) as a picture for draw.js; 0, 0 is the picture's own corner. */
export function painted(w, h, shapes) {
  paint(canvas(), shapes);
  return { w, h, light: toGrey(canvas(), 0, 0, w, h).map((v) => v >> 4) };
}
/** The place and the key of one, for a drawn screen. */
export const picture = (x, y, w, h, shapes) => ({ x, y, w, h, key: JSON.stringify(shapes), draw: () => painted(w, h, shapes) });

/** A row of dots, the one we are at large and bright. */
export function dotShapes(at, of, wide = 288, high = 20) {
  const gap = Math.min(20, (wide - 16) / Math.max(1, of)), from = wide / 2 - ((of - 1) * gap) / 2;
  return Array.from({ length: of }, (_, i) => ({ circle: [from + i * gap, high / 2, i === at ? 6 : 3], fill: i === at ? 15 : 5 }));
}

const SIDE = 120, LEFT = 156;
/** top: a dim line. icon: a name out of paint.js, or a letter is drawn. at, of: which one, of how many. bottom: the touches. */
export function pickOne({ top, icon = '', letter = '', name, about, at, of, bottom, words }) {
  const box = { box: [2, 2, SIDE - 4, SIDE - 4], round: 26, line: 7, width: 3 }, mid = SIDE / 2;
  const sign = [box, icon ? { icon, at: [mid, mid], size: 72, width: 4 } : { text: letter || '?', at: [mid, mid + 2], size: 64, bold: true, align: 'center' }];
  return {
    words,
    texts: [{ x: 8, y: 4, w: 560, h: LINE + 2, text: cutDots(top), dim: true }, { x: LEFT, y: 66, w: 412, h: LINE + 2, text: cutDots(name, 400) },
      { x: LEFT, y: 66 + LINE + 6, w: 412, h: 3 * LINE + 2, text: wrapDots(about, 400, 3).join('\n'), dim: true }, { x: 8, y: 256, w: 560, h: LINE + 2, text: bottom, dim: true }],
    pictures: [picture(16, 58, SIDE, SIDE, sign), ...(of > 1 ? [picture(144, 216, 288, 20, dotShapes(at, of))] : [])],
  };
}
