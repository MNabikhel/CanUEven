// Drawn screens for the tools: text and pictures together, for what is poor in words.
//
// A tool's screen() may answer, instead of lines of text, an object
//   words      the same thing as lines of text. Shown where pictures cannot be, and read out by a
//              screen reader: it has to say all that the picture says
//   texts      [{ x, y, w, h, text, dim, under }]  at most 7. A line is 27 high; about 11 wide for a letter.
//              under: a picture will cover it. It is there with a new page, and not sent again after that
//   pictures   [{ x, y, w, h, key, draw }]  draw() answers a picture (raster.js) that is w by h.
//              It is called only when key has changed, so put into key all that the picture shows
//   page       (may be left out) another value makes a new page of it: the texts are there before the pictures
// display.js puts it on the glasses. What the glasses allow, measured in Even's simulator 0.9.5
// and read in Even's documentation (November 2026):
//   - the display is 576 by 288. One image is at most 288 by 144, and a page has at most 4. A
//     bigger picture is cut into such pieces for you: 576 by 144, 288 by 288 and 576 by 288 work.
//   - one image after another, at least a tenth of a second apart. The whole display takes about
//     0.8 s over Bluetooth, so one piece about 0.2 s. Only the pieces that have changed are sent:
//     give what changes often (the seconds) a picture of its own, and keep to one piece a second.
//   - black hides the text behind it. A new arrangement of texts and pictures redraws the whole
//     page, with a flicker: keep the places the same from one screen to the next.
import { makePicture, DIM, HALF, BRIGHT } from './raster.js';
import { glued, keepCompany, seen } from './text.js';
import { oneLine } from './card.js';

export const LINE = 27;                    // from one line of text to the next, in pixels
const LEFT = 16, WIDE = 552;

/** Texts above and under pictures: top and bottom are lists of lines. */
export function around(top, pictures, bottom, { y = 6, under = 288 - 6 - bottom.length * LINE } = {}) {
  const block = (lines, at, dim) => (lines.length ? [{ x: LEFT, y: at, w: WIDE, h: lines.length * LINE + 2, text: lines.join('\n'), dim }] : []);
  return { texts: [...block(top, y, false), ...block(bottom, under, true)], pictures };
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
    texts: [...texts, { x: LEFT, y, w: 163, h: h + 2, text: rows.map((r) => oneLine(seen(r.name), 160)).join('\n') }, { x: 428, y, w: 140, h: h + 2, text: rows.map((r) => oneLine(seen(r.text), 138)).join('\n') }],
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
  // Chinese and Japanese break between any two characters, but not before a comma; other writing at its spaces
  const words = glued(text.match(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uff60]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uff60]+\s*|\s+/gu) ?? []);
  const fits = () => {
    pen.font = font(px);
    const rows = [[]], room = (line) => pen.measureText(line).width <= w - 8;
    for (const word of words) {
      if (rows.at(-1).length && !room((rows.at(-1).join('') + word).trimEnd())) rows.push([]);
      rows.at(-1).push(word);
    }
    lines = keepCompany(rows, room).map((row) => row.join(''));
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
