// A picture for the glasses, drawn by code: lines, boxes and circles in 16 levels of light.
// It needs no canvas and no fonts, so it looks the same on every phone and can be checked anywhere: for bars and
// the strokes of Chinese characters. Everything else is painted (paint.js).
//
// Light: 0 is off (nothing to see: the glasses are clear there), 15 the brightest. The three steps are
// those of lens.js: the part that is still empty, what is less important, and what counts.
import { L } from './lens.js';
export const DIM = L.track, HALF = L.quiet, BRIGHT = L.on;

export function makePicture(w, h) {
  const light = new Uint8ClampedArray(w * h);
  /** Lays a level over the pixels of a box, where cover(x, y) says how much of each is covered (0 to 1). */
  const lay = (x0, y0, x1, y1, level, cover) => {
    const right = Math.min(w, Math.ceil(x1)), bottom = Math.min(h, Math.ceil(y1));
    for (let y = Math.max(0, Math.floor(y0)); y < bottom; y++) {
      for (let x = Math.max(0, Math.floor(x0)); x < right; x++) {
        const c = Math.max(0, Math.min(1, cover(x + 0.5, y + 0.5)));
        if (c) light[y * w + x] = Math.round(light[y * w + x] * (1 - c) + level * c);
      }
    }
  };
  const picture = {
    w, h, light,
    /** A line through points [[x, y], ...], this thick, with round ends. */
    line(points, thick, level = BRIGHT) {
      const r = thick / 2, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
      const parts = points.length > 1 ? points.slice(1).map((b, i) => [points[i], b]) : [[points[0], points[0]]];
      lay(Math.min(...xs) - r - 1, Math.min(...ys) - r - 1, Math.max(...xs) + r + 1, Math.max(...ys) + r + 1, level, (x, y) => {
        let near = Infinity;
        for (const [[ax, ay], [bx, by]] of parts) {
          const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy;
          const t = long ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)) : 0;
          near = Math.min(near, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
        }
        return r + 0.5 - Math.sqrt(near);
      });
      return picture;
    },
    box(x, y, wide, high, level = BRIGHT) { lay(x, y, x + wide, y + high, level, () => 1); return picture; },
    dot(x, y, r, level = BRIGHT) { return picture.line([[x, y]], r * 2, level); },
    /** A ring, or the first part of one (0 to 1), clockwise from the top. */
    ring(x, y, r, thick, part = 1, level = BRIGHT) {
      const steps = Math.max(1, Math.round(72 * Math.min(1, part)));
      if (part <= 0) return picture;
      return picture.line(Array.from({ length: steps + 1 }, (_, i) => {
        const a = (i / steps) * Math.min(1, part) * 2 * Math.PI;
        return [x + r * Math.sin(a), y - r * Math.cos(a)];
      }), thick, level);
    },
  };
  return picture;
}

/** A part of a picture as the glasses take it: two pixels in a byte, the left one first. */
export function gray4(picture, x0 = 0, y0 = 0, w = picture.w, h = picture.h) {
  const row = Math.ceil(w / 2), out = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) out[y * row + (x >> 1)] |= (picture.light[(y0 + y) * picture.w + x0 + x] ?? 0) << (x & 1 ? 0 : 4);
  }
  return out;
}
