// A picture for the glasses, drawn by code: lines, boxes and circles in 16 levels of light.
// It needs no canvas and no fonts, so it looks the same on every phone and can be checked anywhere.
//
// Light: 0 is off (nothing to see: the glasses are clear there), 15 the brightest. In the
// simulator everything from 9 up looks the same, so use steps far apart: DIM, HALF, BRIGHT.
export const DIM = 2, HALF = 5, BRIGHT = 15;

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
      const r = thick / 2, parts = points.length > 1 ? points.slice(1).map((b, i) => [points[i], b]) : [[points[0], points[0]]];
      const x0 = Math.max(0, Math.floor(Math.min(...points.map((p) => p[0])) - r - 1)), y0 = Math.max(0, Math.floor(Math.min(...points.map((p) => p[1])) - r - 1));
      const x1 = Math.min(w, Math.ceil(Math.max(...points.map((p) => p[0])) + r + 1)), y1 = Math.min(h, Math.ceil(Math.max(...points.map((p) => p[1])) + r + 1));
      const wide = Math.max(0, x1 - x0), near = new Float64Array(wide * Math.max(0, y1 - y0)).fill(Infinity);   // the square of the distance to the nearest piece
      // each piece looks only at the pixels around itself: a ring or a large digit is drawn many times as fast
      for (const [[ax, ay], [bx, by]] of parts) {
        const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy;
        const right = Math.min(x1, Math.ceil(Math.max(ax, bx) + r + 1)), bottom = Math.min(y1, Math.ceil(Math.max(ay, by) + r + 1));
        for (let py = Math.max(y0, Math.floor(Math.min(ay, by) - r - 1)); py < bottom; py++) {
          for (let px = Math.max(x0, Math.floor(Math.min(ax, bx) - r - 1)); px < right; px++) {
            const x = px + 0.5, y = py + 0.5, t = long ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)) : 0;
            const u = x - ax - t * dx, v = y - ay - t * dy, far = u * u + v * v, at = (py - y0) * wide + px - x0;
            if (far < near[at]) near[at] = far;
          }
        }
      }
      lay(x0, y0, x1, y1, level, (x, y) => r + 0.5 - Math.sqrt(near[(Math.floor(y) - y0) * wide + Math.floor(x) - x0]));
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

// ---- digits --------------------------------------------------------------------------
// Each is lines in a box 10 wide and 20 high. Drawn here because a phone's fonts all differ.
const arc = (x, y, rx, ry, from, to) => Array.from({ length: 17 }, (_, i) => {          // degrees, clockwise from the top
  const a = ((from + ((to - from) * i) / 16) * Math.PI) / 180;
  return [x + rx * Math.sin(a), y - ry * Math.cos(a)];
});
const DIGITS = {
  0: [[...arc(5, 5, 5, 5, -90, 90), ...arc(5, 15, 5, 5, 90, 270), [0, 5]]],
  1: [[[1.5, 3.5], [6, 0], [6, 20]]],
  2: [[...arc(5, 5, 5, 5, -80, 110), [0, 20], [10, 20]]],
  3: [[...arc(5, 4.8, 4.5, 4.8, -75, 180), ...arc(5, 14.8, 5, 5.2, 0, 255)]],
  4: [[[7.5, 20], [7.5, 0], [0, 14], [10, 14]]],
  5: [[[9, 0], [1.2, 0], [0.6, 8.6], ...arc(4.8, 13.6, 5.2, 6.4, -35, 235)]],
  6: [[[7.5, 0], [1.2, 10.5]], arc(5, 14, 5, 6, 0, 360)],
  7: [[[0, 0], [10, 0], [3.5, 20]]],
  8: [arc(5, 4.7, 4.3, 4.7, 0, 360), arc(5, 14.7, 5, 5.3, 0, 360)],
  9: [arc(5, 6, 5, 6, 0, 360), [[8.8, 9.5], [2.5, 20]]],
};
/** Digits and colons this high, as a picture of their own; a space leaves the room of a digit. */
export function digits(text, high = 120, level = BRIGHT) {
  const thick = Math.max(3, Math.round(high * 0.1)), one = (high - thick) / 20;
  const digit = one * 10 + thick, gap = Math.round(thick * 0.9), colon = thick * 1.6;
  const wide = [...text].reduce((n, ch) => n + (ch === ':' ? colon : digit) + gap, 0) - gap;
  const picture = makePicture(2 * Math.ceil(wide / 2), high);
  let x = 0;
  for (const ch of text) {
    if (ch === ':') for (const y of [0.32, 0.68]) picture.dot(x + colon / 2, high * y, thick * 0.7, level);
    for (const line of DIGITS[ch] ?? []) picture.line(line.map(([a, b]) => [x + thick / 2 + a * one, thick / 2 + b * one]), thick, level);
    x += (ch === ':' ? colon : digit) + gap;
  }
  return picture;
}
