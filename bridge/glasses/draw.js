// Drawn screens for the tools: text and pictures together, for what is poor in words.
//
// A tool's screen() may answer, instead of lines of text, an object
//   words      the same thing as lines of text. Shown where pictures cannot be, and read out by a
//              screen reader: it has to say all that the picture says
//   texts      [{ x, y, w, h, text, dim }]  at most 7. A line is 27 high; about 11 wide for a letter
//   pictures   [{ x, y, w, h, key, draw }]  draw() answers a picture (raster.js) that is w by h.
//              It is called only when key has changed, so put into key all that the picture shows
// display.js puts it on the glasses. What the glasses allow, measured in Even's simulator 0.9.5
// and read in Even's documentation (November 2026):
//   - the display is 576 by 288. One image is at most 288 by 144, and a page has at most 4. A
//     bigger picture is cut into such pieces for you: 576 by 144, 288 by 288 and 576 by 288 work.
//   - one image after another, at least a tenth of a second apart. The whole display takes about
//     0.8 s over Bluetooth, so one piece about 0.2 s. Only the pieces that have changed are sent:
//     give what changes often (the seconds) a picture of its own, and keep to one piece a second.
//   - black hides the text behind it. A new arrangement of texts and pictures redraws the whole
//     page, with a flicker: keep the places the same from one screen to the next.
import { makePicture, digits, DIM, HALF, BRIGHT } from './raster.js';
import { cut } from './text.js';
import { paint, toGrey, WIDTH, HEIGHT } from './paint.js';

export const LINE = 27;                    // from one line of text to the next, in pixels
const LEFT = 8, WIDE = 560;

/** Texts above and under pictures: top and bottom are lists of lines. */
export function around(top, pictures, bottom, { y = 6, under = 288 - 6 - bottom.length * LINE } = {}) {
  const block = (lines, at, dim) => (lines.length ? [{ x: LEFT, y: at, w: WIDE, h: lines.length * LINE + 2, text: lines.join('\n'), dim }] : []);
  return { texts: [...block(top, y, false), ...block(bottom, under, true)], pictures };
}

/** A time in digits that are read at a glance ("4:59", "1:04:59"), with lines above and under it, and a word beside it. */
export function bigTime(time, { top = [], bottom = [], words, dim = false, beside = '' }) {
  const parts = time.split(':'), high = parts.length > 2 ? 96 : 120, level = dim ? HALF : BRIGHT;
  // the hours and minutes, and the seconds with their colon: only the pictures that change are sent
  const pieces = parts.map((p, i) => (i ? `:${p}` : p));
  let x = LEFT;
  const room = 288 - 12 - (top.length + bottom.length) * LINE, y = 6 + top.length * LINE + Math.max(0, Math.round((room - high) / 2));
  const pictures = pieces.map((text) => {
    const { w, h } = size(text, high), at = { x, y, w, h, key: `${text}/${high}/${level}`, draw: () => digits(text, high, level) };
    x += w + Math.round(high * 0.09);
    return at;
  });
  const screen = around(top, pictures, bottom);
  if (beside) screen.texts.push({ x: x + 6, y: y + high - LINE - 2, w: 80, h: LINE + 2, text: beside });
  return { words, ...screen };
}
const sizes = new Map();
function size(text, high) {
  const key = `${text.replace(/\d/g, '0')}/${high}`;
  if (!sizes.has(key)) { const { w, h } = digits(text, high); sizes.set(key, { w, h }); }
  return sizes.get(key);
}

export const MOST_BARS = 7;
/** Bars, longest first or in the order given: rows [{ name, value, text }], text is the value as it is shown. */
export function bars(rows, { top = [], bottom = [], words }) {
  const h = rows.length * LINE, w = 240, y = 6 + top.length * LINE + 3;
  const low = Math.min(0, ...rows.map((r) => r.value)), high = Math.max(0, ...rows.map((r) => r.value)), span = high - low || 1;
  const at = (v) => ((v - low) / span) * (w - 2);
  const draw = () => {
    const picture = makePicture(w, h);
    rows.forEach((r, i) => {
      const from = Math.min(at(r.value), at(0)), to = Math.max(at(r.value), at(0));
      picture.box(Math.round(from), i * LINE + 5, Math.max(2, Math.round(to - from)), LINE - 10, r.value === high ? BRIGHT : HALF);
    });
    return picture;
  };
  const { texts } = around(top, [], bottom);
  return {
    words,
    texts: [...texts, { x: LEFT, y, w: 171, h: h + 2, text: rows.map((r) => cut(r.name, 17)).join('\n') }, { x: 432, y, w: 140, h: h + 2, text: rows.map((r) => cut(r.text, 12)).join('\n') }],
    pictures: [{ x: 180, y, w, h, key: JSON.stringify(rows.map((r) => r.value)), draw }],
  };
}

// ---- Chinese characters ------------------------------------------------------------------
/** The strokes of a character out of the computer's short form: lists of points, 0 to 1 across and down. */
export function readStrokes(short) {
  const n = (c) => { const v = c.charCodeAt(0); return (v > 92 ? v - 36 : v - 35) / 90; };
  return String(short ?? '').split(' ').filter(Boolean).map((s) => (s.match(/../g) ?? []).map(([x, y]) => [n(x), n(y)]));
}
/** Draws a character in a square. upTo: how many strokes are written so far; the last of them is
 *  the brightest and has a dark dot where it begins, and those to come are faint. */
export function character(picture, strokes, x, y, side, { upTo = strokes.length, guide = false } = {}) {
  const place = (points) => points.map(([a, b]) => [x + a * side, y + b * side]);
  const thick = Math.max(3, side * 0.062), step = upTo < strokes.length || guide;
  if (guide) {
    const end = side - 1, mid = side / 2;
    for (const line of [[[1, 1], [end, 1], [end, end], [1, end], [1, 1]], [[mid, 1], [mid, end]], [[1, mid], [end, mid]]]) picture.line(line.map(([a, b]) => [x + a, y + b]), 1, 1);
  }
  strokes.forEach((s, i) => { if (i >= upTo) picture.line(place(s), thick, DIM); });
  strokes.forEach((s, i) => { if (i < upTo) picture.line(place(s), thick, !step || i === upTo - 1 ? BRIGHT : HALF); });
  if (step && upTo) picture.dot(...place(strokes[upTo - 1])[0], thick * 0.28, 0);
  return picture;
}

// ---- any words, large ----------------------------------------------------------------------
/** Words as large as fit, in the phone's own letters (any alphabet the phone has). null where there is no canvas. */
export function bigWords(text, w, most) {
  const pen = globalThis.document?.createElement?.('canvas')?.getContext?.('2d', { willReadFrequently: true });
  if (!pen) return null;
  const font = (px) => `600 ${px}px system-ui, sans-serif`;
  let px = 96, lines;
  const fits = () => {
    pen.font = font(px);
    lines = [''];
    for (const word of text.match(/\S+\s*/gu) ?? []) {
      if (lines.at(-1) && pen.measureText((lines.at(-1) + word).trimEnd()).width > w - 8) lines.push('');
      lines[lines.length - 1] += word;
    }
    return lines.length * px * 1.25 <= most && lines.every((l) => pen.measureText(l.trimEnd()).width <= w - 8);
  };
  while (!fits() && px > 24) px -= 4;
  const h = Math.min(most, Math.ceil((lines.length * px * 1.25) / 2) * 2);
  pen.canvas.width = w; pen.canvas.height = h;
  pen.fillStyle = '#000'; pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#fff'; pen.font = font(px); pen.textBaseline = 'middle';
  const rtl = /[\u0590-\u08ff]/.test(text);
  pen.direction = rtl ? 'rtl' : 'ltr'; pen.textAlign = 'left';
  lines.forEach((l, i) => { const line = l.trimEnd(); pen.fillText(line, 2, (i + 0.5) * px * 1.25); });       // 2 is the left edge, whichever way the letters run
  const { data } = pen.getImageData(0, 0, w, h), picture = makePicture(w, h);
  for (let i = 0; i < picture.light.length; i++) picture.light[i] = data[i * 4] >> 4;
  return picture;
}

/** A picture made of plain shapes (paint.js), as a drawn screen: what an app hands to g.draw. The bottom
 *  line is a text of the glasses, below the picture. canvas(): a canvas to paint on. */
export function painted(shapes, { words, bottom = '', canvas = () => document.createElement('canvas') }) {
  const h = bottom ? 256 : HEIGHT;
  let made = null;                         // painted once, for the glasses and the phone
  const draw = () => {
    if (made) return made;
    const c = Object.assign(canvas(), { width: WIDTH, height: HEIGHT }), pen = c.getContext('2d', { willReadFrequently: true });
    paint(pen, shapes);
    made = { w: WIDTH, h, light: toGrey(pen, 0, 0, WIDTH, h).map((v) => Math.round(v / 17)) };
    return made;
  };
  return { words, texts: bottom ? [{ x: 8, y: 256, w: 560, h: 32, text: bottom, dim: true }] : [], pictures: [{ x: 0, y: 0, w: WIDTH, h, key: JSON.stringify(shapes), draw }] };
}
